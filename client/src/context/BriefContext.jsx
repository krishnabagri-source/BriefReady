import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDeviceId } from '../utils/deviceId';
import { storageAdapter } from '../services/storageAdapter';
import { buildDemoAnalysis, buildOfflineDemoChatReply } from '../utils/vagueTerms';
import {
  analyzeBriefApi,
  clarificationChatApi,
  submitClarificationsApi,
} from '../services/apiClient';

const BriefContext = createContext(null);

function appendRevision(existingRevisions, action, briefData) {
  const prev = Array.isArray(existingRevisions) ? existingRevisions : [];
  const questions = briefData?.analysis?.clarificationQuestions || [];
  const answeredCount = questions.filter((q) => q.status === 'answered').length;
  const pendingCount = questions.length - answeredCount;
  const safeAction = String(action || 'Updated brief').trim().slice(0, 160) || 'Updated brief';
  const entry = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action: safeAction,
    completenessPct: briefData?.analysis?.completeness?.percentage ?? 0,
    answeredCount,
    pendingCount,
  };
  return [entry, ...prev].slice(0, 25);
}

function computeBriefStatus(brief) {
  const questions = brief?.analysis?.clarificationQuestions || [];
  const pendingCount = questions.filter((q) => q.status !== 'answered').length;
  const isCompleted = brief?.status === 'completed' || (questions.length > 0 && pendingCount === 0);
  return {
    pendingCount,
    isCompleted,
    label: isCompleted ? 'Completed' : 'Pending',
  };
}

function applyLocalQuestionUpdate(brief, questionId, answerText, status) {
  const analysis = brief.analysis;
  if (!analysis) return brief;

  const isAnswered = status === 'answered' && Boolean(answerText?.trim());
  const cleanAnswer = isAnswered ? answerText.trim() : null;

  const updatedQuestions = (analysis.clarificationQuestions || []).map((q) => {
    if (q.id !== questionId) return q;
    return {
      ...q,
      answer: cleanAnswer,
      status: isAnswered ? 'answered' : 'pending',
      answeredBy: isAnswered ? 'client' : null,
    };
  });

  const baselineUnclear = analysis._baselineUnclear || analysis.unclear || [];
  const baselineMissing = analysis._baselineMissing || analysis.missing || [];
  const baseConfirmed = (analysis.confirmed || []).filter((c) => !c.answeredByClient);

  const answeredByRelatedId = new Map();
  for (const q of updatedQuestions) {
    if (q.status === 'answered' && q.relatedRequirementId) {
      answeredByRelatedId.set(q.relatedRequirementId, q);
    }
  }

  const nextConfirmed = [...baseConfirmed];
  const nextUnclear = [];
  const nextMissing = [];

  for (const item of baselineUnclear) {
    const q = answeredByRelatedId.get(item.id);
    if (q) {
      nextConfirmed.push({
        id: `clarified-${item.id}`,
        title: item.title,
        description: `Answered by client: ${q.answer}`,
        status: 'confirmed',
        sourceQuote: item.sourceQuote || '',
        answeredByClient: true,
      });
    } else {
      nextUnclear.push(item);
    }
  }

  for (const item of baselineMissing) {
    const q = answeredByRelatedId.get(item.id);
    if (q) {
      nextConfirmed.push({
        id: `clarified-${item.id}`,
        title: item.title,
        description: `Answered by client: ${q.answer}`,
        status: 'confirmed',
        sourceQuote: '',
        answeredByClient: true,
      });
    } else {
      nextMissing.push(item);
    }
  }

  const mappedIds = new Set([
    ...baselineUnclear.map((u) => u.id),
    ...baselineMissing.map((m) => m.id),
  ]);
  for (const q of updatedQuestions) {
    if (q.status === 'answered' && !mappedIds.has(q.relatedRequirementId)) {
      nextConfirmed.push({
        id: `clarified-${q.id}`,
        title: q.text,
        description: `Answered by client: ${q.answer}`,
        status: 'confirmed',
        sourceQuote: '',
        answeredByClient: true,
      });
    }
  }

  const totalQ = updatedQuestions.length || 1;
  const answeredCount = updatedQuestions.filter((q) => q.status === 'answered').length;
  const baseScore = analysis._basePercentage ?? analysis.completeness?.percentage ?? 25;
  const updatedPct = Math.min(
    95,
    Math.round(baseScore + (answeredCount / totalQ) * (95 - baseScore))
  );

  const pendingAfter = updatedQuestions.filter((q) => q.status !== 'answered').length;

  return {
    ...brief,
    status: updatedQuestions.length > 0 && pendingAfter === 0 ? 'completed' : 'pending',
    completedSteps: Array.from(
      new Set([...(brief.completedSteps || ['input', 'analyze']), 'clarify'])
    ),
    analysis: {
      ...analysis,
      _baselineUnclear: baselineUnclear,
      _baselineMissing: baselineMissing,
      _basePercentage: baseScore,
      confirmed: nextConfirmed,
      unclear: nextUnclear,
      missing: nextMissing,
      clarificationQuestions: updatedQuestions,
      completeness: {
        ...analysis.completeness,
        percentage: updatedPct,
        explanation: `${answeredCount} of ${updatedQuestions.length} clarification questions answered by client. Unanswered questions remain Pending.`,
      },
    },
  };
}

export function BriefProvider({ children }) {
  const [deviceId] = useState(() => getDeviceId());
  const [briefs, setBriefs] = useState(() => storageAdapter.getBriefsLocal());
  const [storageMode, setStorageMode] = useState('local');
  const [isLoadingBriefs, setIsLoadingBriefs] = useState(true);
  const [activity, setActivity] = useState(() => storageAdapter.getActivity());
  const [draft, setDraft] = useState(() => storageAdapter.getDraft());
  const [settings, setSettings] = useState(() => storageAdapter.getSettings());
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSyncingClarifications, setIsSyncingClarifications] = useState(false);

  const refreshBriefs = useCallback(async () => {
    setIsLoadingBriefs(true);
    try {
      const res = await storageAdapter.fetchBriefs();
      setBriefs(res.briefs);
      setStorageMode(res.mode);
      return res;
    } finally {
      setIsLoadingBriefs(false);
    }
  }, []);

  useEffect(() => {
    refreshBriefs();
  }, [refreshBriefs]);

  const persistBrief = useCallback(async (briefObj, options = {}) => {
    const res = await storageAdapter.saveBrief(briefObj, options);
    setStorageMode(res.mode);
    setBriefs(storageAdapter.getBriefsLocal());
    return res.brief;
  }, []);

  const updateDraftText = useCallback((rawText, activeBriefId = null) => {
    setDraft((prev) =>
      storageAdapter.saveDraft({
        ...prev,
        rawText,
        activeBriefId: activeBriefId !== undefined ? activeBriefId : prev.activeBriefId,
      })
    );
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(storageAdapter.clearDraft());
  }, []);

  const logActivity = useCallback((type, title, briefId = null) => {
    const updated = storageAdapter.appendActivity({ type, title, briefId });
    setActivity(updated);
  }, []);

  const getBriefById = useCallback(
    (id) => briefs.find((b) => b.id === id) || storageAdapter.getBriefByIdLocal(id),
    [briefs]
  );

  const analyzeRequirements = useCallback(
    async (rawText, existingBriefId = null, { keepAnsweredQuestions = false } = {}) => {
      setIsAnalyzing(true);
      try {
        let analysis;
        let provider = 'demo';

        try {
          const response = await analyzeBriefApi(rawText);
          analysis = {
            ...response.analysis,
            isDemo: Boolean(response.meta?.isDemo),
            demoReason: response.meta?.isDemo ? 'NO_API_KEY' : null,
          };
          provider = response.meta?.provider || 'demo';
        } catch (err) {
          if (err.response) {
            const msg =
              err.response.data?.error?.message ||
              'Analysis failed on the server. Your text is preserved—please retry.';
            throw new Error(msg);
          }
          await new Promise((resolve) => setTimeout(resolve, 600));
          analysis = {
            ...buildDemoAnalysis(rawText),
            isDemo: true,
            demoReason: 'OFFLINE',
          };
        }

        const existing = existingBriefId ? storageAdapter.getBriefByIdLocal(existingBriefId) : null;
        const briefId = existing?.id || `brief-${Date.now()}`;

        if (keepAnsweredQuestions && existing?.analysis?.clarificationQuestions) {
          const prevAnswered = existing.analysis.clarificationQuestions.filter(
            (q) => q.status === 'answered'
          );
          if (prevAnswered.length > 0) {
            const answeredByText = new Map(
              prevAnswered.map((q) => [q.text.toLowerCase(), q.answer])
            );
            analysis.clarificationQuestions = (analysis.clarificationQuestions || []).map((q) => {
              const prevAns = answeredByText.get(q.text.toLowerCase());
              return prevAns
                ? { ...q, answer: prevAns, status: 'answered', answeredBy: 'client' }
                : q;
            });
          }
        }

        const briefRecord = {
          id: briefId,
          deviceId,
          rawText,
          title: analysis.projectTitle,
          status: 'pending',
          currentStep: 'analyze',
          completedSteps: ['input', 'analyze'],
          provider,
          analysis,
          briefSections: existing?.briefSections || {},
          revisions: appendRevision(
            existing?.revisions,
            existing ? 'Re-analyzed project brief' : 'Initial brief analysis created',
            { analysis }
          ),
          createdAt: existing?.createdAt || new Date().toISOString(),
        };

        const saved = await persistBrief(briefRecord, { isNew: !existing });
        storageAdapter.clearDraft();
        setDraft({ rawText: '', activeBriefId: null, updatedAt: null });
        logActivity(
          existing ? 'updated' : 'created',
          existing
            ? `Re-analyzed "${saved.title}"`
            : `New brief "${saved.title}" created`,
          saved.id
        );

        return saved;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [deviceId, logActivity, persistBrief]
  );

  const saveQuestionAnswer = useCallback(
    async (briefId, questionId, answerValue, status = 'answered') => {
      const target = getBriefById(briefId);
      if (!target) return null;

      const updatedBrief = applyLocalQuestionUpdate(target, questionId, answerValue, status);
      updatedBrief.revisions = appendRevision(
        target.revisions,
        status === 'answered'
          ? 'Answered clarification question'
          : 'Marked clarification question Pending',
        updatedBrief
      );
      const saved = await persistBrief(updatedBrief, { isNew: false });
      logActivity(
        'updated',
        status === 'answered'
          ? `Answered clarification in "${saved.title}"`
          : `Marked question Pending in "${saved.title}"`,
        saved.id
      );
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const syncClarificationsWithAi = useCallback(
    async (briefId) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis) return null;

      setIsSyncingClarifications(true);
      try {
        const answers = (target.analysis.clarificationQuestions || []).map((q) => ({
          questionId: q.id,
          questionText: q.text,
          relatedRequirementId: q.relatedRequirementId,
          answer: q.answer,
          status: q.status,
          answeredBy: q.answeredBy,
        }));

        let nextAnalysis;
        try {
          const response = await submitClarificationsApi({
            briefId: target.id,
            rawText: target.rawText,
            analysis: target.analysis,
            answers,
          });
          nextAnalysis = {
            ...response.analysis,
            isDemo: Boolean(response.meta?.isDemo),
            demoReason: response.meta?.isDemo ? 'NO_API_KEY' : null,
          };
        } catch (err) {
          if (err.response) {
            const msg =
              err.response.data?.error?.message ||
              'Could not sync clarifications with the server. Your answers are still saved locally.';
            throw new Error(msg);
          }
          nextAnalysis = {
            ...target.analysis,
            isDemo: true,
            demoReason: 'OFFLINE',
          };
        }

        const saved = await persistBrief({
          ...target,
          completedSteps: Array.from(new Set([...(target.completedSteps || []), 'clarify'])),
          analysis: nextAnalysis,
          revisions: appendRevision(target.revisions, 'Synced clarifications with AI', {
            analysis: nextAnalysis,
          }),
        }, { isNew: false });
        logActivity('updated', `Synced clarifications for "${saved.title}"`, saved.id);
        return saved;
      } finally {
        setIsSyncingClarifications(false);
      }
    },
    [getBriefById, logActivity, persistBrief]
  );

  const sendClarificationChat = useCallback(
    async (briefId, message, history = []) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis) {
        throw new Error('Brief not found.');
      }

      try {
        const response = await clarificationChatApi({
          briefId: target.id,
          rawText: target.rawText,
          analysis: target.analysis,
          message,
          history,
        });
        return {
          ...response.chat,
          isDemo: Boolean(response.meta?.isDemo),
        };
      } catch (err) {
        if (err.response) {
          const msg =
            err.response.data?.error?.message ||
            'Clarification assistant failed to respond. Please retry.';
          throw new Error(msg);
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
        return {
          ...buildOfflineDemoChatReply({
            rawText: target.rawText,
            analysis: target.analysis,
            message,
          }),
          isDemo: true,
          demoReason: 'OFFLINE',
        };
      }
    },
    [getBriefById]
  );

  const applyApprovedChatUpdates = useCallback(
    async (briefId, approvedUpdates) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis || !Array.isArray(approvedUpdates) || approvedUpdates.length === 0) {
        return null;
      }

      let working = target;
      for (const update of approvedUpdates) {
        if (update.questionId && update.proposedAnswer?.trim()) {
          working = applyLocalQuestionUpdate(
            working,
            update.questionId,
            update.proposedAnswer.trim(),
            'answered'
          );
        }
      }

      working.revisions = appendRevision(
        target.revisions,
        `Applied ${approvedUpdates.length} chat clarification update${approvedUpdates.length > 1 ? 's' : ''}`,
        working
      );
      const saved = await persistBrief(working, { isNew: false });
      logActivity('updated', `Applied clarification chat update in "${saved.title}"`, saved.id);
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const updateRequirementItem = useCallback(
    async (briefId, groupKey, itemId, updates) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis) return null;

      const list = target.analysis[groupKey] || [];
      const nextList = list.map((item) => (item.id === itemId ? { ...item, ...updates } : item));
      const saved = await persistBrief({
        ...target,
        analysis: {
          ...target.analysis,
          [groupKey]: nextList,
        },
      }, { isNew: false });
      logActivity('updated', `Edited item in "${saved.title}"`, saved.id);
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const deleteRequirementItem = useCallback(
    async (briefId, groupKey, itemId) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis) return null;

      const list = target.analysis[groupKey] || [];
      const nextList = list.filter((item) => item.id !== itemId);
      const saved = await persistBrief({
        ...target,
        analysis: {
          ...target.analysis,
          [groupKey]: nextList,
        },
      }, { isNew: false });
      logActivity('updated', `Removed item from "${saved.title}"`, saved.id);
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const updateDeliverables = useCallback(
    async (briefId, nextDeliverables, activityMsg = null) => {
      const target = getBriefById(briefId);
      if (!target || !target.analysis) return null;

      const saved = await persistBrief({
        ...target,
        completedSteps: Array.from(new Set([...(target.completedSteps || []), 'checklist'])),
        analysis: {
          ...target.analysis,
          deliverables: nextDeliverables,
        },
        revisions: activityMsg
          ? appendRevision(target.revisions, activityMsg, target)
          : target.revisions || [],
      }, { isNew: false });
      if (activityMsg) {
        logActivity('updated', activityMsg, saved.id);
      }
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const updateBriefSections = useCallback(
    async (briefId, sectionsPayload, markCompleted = false) => {
      const target = getBriefById(briefId);
      if (!target) return null;

      const nextTitle = sectionsPayload.projectTitle?.trim() || target.title;
      const saved = await persistBrief({
        ...target,
        title: nextTitle,
        status: markCompleted ? 'completed' : target.status,
        completedSteps: Array.from(new Set([...(target.completedSteps || []), 'export'])),
        briefSections: {
          ...(target.briefSections || {}),
          ...sectionsPayload,
        },
        revisions: appendRevision(
          target.revisions,
          markCompleted ? 'Marked brief Completed' : 'Edited brief sections',
          target
        ),
      }, { isNew: false });
      logActivity(
        'updated',
        markCompleted
          ? `Brief "${saved.title}" completed`
          : `Brief "${saved.title}" updated`,
        saved.id
      );
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const duplicateBrief = useCallback(
    async (briefId) => {
      const source = getBriefById(briefId);
      if (!source) return null;
      const copy = {
        ...structuredClone(source),
        id: `brief-${Date.now()}`,
        title: `${source.title} (Copy)`,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await persistBrief(copy, { isNew: true });
      logActivity('created', `Duplicated "${source.title}"`, saved.id);
      return saved;
    },
    [getBriefById, logActivity, persistBrief]
  );

  const deleteBrief = useCallback(
    async (briefId) => {
      const target = getBriefById(briefId);
      const res = await storageAdapter.deleteBrief(briefId);
      setBriefs(res.briefs);
      setStorageMode(res.mode);
      if (draft.activeBriefId === briefId) {
        clearDraft();
      }
      if (target) {
        logActivity('deleted', `Deleted "${target.title}"`, null);
      }
    },
    [clearDraft, draft.activeBriefId, getBriefById, logActivity]
  );

  const updateSettings = useCallback((partial) => {
    const next = storageAdapter.saveSettings(partial);
    setSettings(next);
    return next;
  }, []);

  const clearAllData = useCallback(async () => {
    await storageAdapter.clearAllDeviceData();
    setBriefs([]);
    setActivity([]);
    setDraft({ rawText: '', activeBriefId: null, updatedAt: null });
    setSettings({ displayName: '' });
  }, []);

  const stats = useMemo(() => {
    const totalBriefs = briefs.length;
    let completedBriefs = 0;
    let pendingClarifications = 0;
    let completenessSum = 0;

    for (const brief of briefs) {
      const info = computeBriefStatus(brief);
      if (info.isCompleted) completedBriefs += 1;
      pendingClarifications += info.pendingCount;
      completenessSum += brief?.analysis?.completeness?.percentage || 0;
    }

    const avgCompleteness = totalBriefs > 0 ? Math.round(completenessSum / totalBriefs) : 0;

    return {
      totalBriefs,
      completedBriefs,
      pendingClarifications,
      avgCompleteness,
    };
  }, [briefs]);

  useEffect(() => {
    const onStorage = () => {
      setBriefs(storageAdapter.getBriefsLocal());
      setActivity(storageAdapter.getActivity());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const storageStatus =
    storageMode === 'cloud' ? 'Saved to cloud' : 'Saved on this device only';

  const value = {
    deviceId,
    storageMode,
    storageStatus,
    isLoadingBriefs,
    briefs,
    activity,
    draft,
    settings,
    stats,
    isAnalyzing,
    isSyncingClarifications,
    refreshBriefs,
    getBriefById,
    updateDraftText,
    clearDraft,
    analyzeRequirements,
    saveQuestionAnswer,
    syncClarificationsWithAi,
    sendClarificationChat,
    applyApprovedChatUpdates,
    updateRequirementItem,
    deleteRequirementItem,
    updateDeliverables,
    updateBriefSections,
    duplicateBrief,
    deleteBrief,
    updateSettings,
    clearAllData,
    computeBriefStatus,
  };

  return <BriefContext.Provider value={value}>{children}</BriefContext.Provider>;
}

export function useBriefs() {
  const ctx = useContext(BriefContext);
  if (!ctx) throw new Error('useBriefs must be used within BriefProvider');
  return ctx;
}
