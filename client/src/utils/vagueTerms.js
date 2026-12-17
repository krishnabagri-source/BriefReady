import { SAMPLE_ECOMMERCE_ANALYSIS, SAMPLE_ECOMMERCE_TEXT } from '../data/demoAnalysis';

const VAGUE_LEXICON = [
  {
    term: 'modern',
    reason: 'Subjective visual expectation without brand or reference guidelines.',
    question: 'Which 2–3 reference websites represent the "modern" aesthetic you have in mind?',
  },
  {
    term: 'simple',
    reason: '"Simple" often hides complex underlying workflows like auth, payments, or admin tools.',
    question: 'Which specific screens or actions should be included in the minimal v1 release?',
  },
  {
    term: 'quickly',
    reason: 'Urgency without a calendar date or priority trade-offs creates timeline ambiguity.',
    question: 'What exact target date are you aiming for, and which features can wait for v2?',
  },
  {
    term: 'fast',
    reason: 'Can refer to delivery speed or page-load performance SLAs.',
    question: 'Do you mean a fast delivery timeline, fast page load speeds, or both?',
  },
  {
    term: 'nice',
    reason: 'Aesthetic preference with no measurable design criteria.',
    question: 'Do you have a brand guide, color palette, or sample UI you want us to match?',
  },
  {
    term: 'scalable',
    reason: 'Scalability targets vary wildly between 100 users and 100,000 concurrent users.',
    question: 'What traffic volume and data growth do you expect in the first 12 months?',
  },
  {
    term: 'user-friendly',
    reason: 'Every stakeholder defines ease-of-use differently depending on user persona.',
    question: 'Who are the primary end users and what is their technical comfort level?',
  },
  {
    term: 'clean',
    reason: 'Visual preference that needs concrete layout or design system references.',
    question: 'Are there existing apps whose layout density and typography you like?',
  },
  {
    term: 'soon',
    reason: 'Relative timing rather than a firm milestone date.',
    question: 'Is there a specific event, campaign, or business deadline driving the launch?',
  },
  {
    term: 'basic',
    reason: '"Basic" can exclude or include essentials like search, notifications, or roles.',
    question: 'Which specific capabilities are must-haves vs nice-to-haves for launch?',
  },
  {
    term: 'seamless',
    reason: 'Marketing term that hides integration edge cases and error states.',
    question: 'Which third-party tools or existing workflows must connect together?',
  },
  {
    term: 'etc',
    reason: 'Open-ended phrasing leaves scope unbounded.',
    question: 'Can you list every remaining item you had in mind under "etc."?',
  },
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Finds exact substring matches of vague terms in the raw client text.
 */
export function findVagueMatches(rawText, customDetails = {}) {
  if (!rawText) return [];
  const matches = [];
  const termsMap = new Map();

  for (const entry of VAGUE_LEXICON) {
    termsMap.set(entry.term.toLowerCase(), entry);
  }
  for (const [term, detail] of Object.entries(customDetails || {})) {
    termsMap.set(term.toLowerCase(), {
      term,
      reason: detail.reason,
      question: detail.question,
    });
  }

  for (const [, entry] of termsMap.entries()) {
    const regex = new RegExp(`\\b(${escapeRegExp(entry.term)})\\b`, 'gi');
    let match;
    while ((match = regex.exec(rawText)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        matchedText: match[0],
        term: entry.term,
        reason: entry.reason,
        question: entry.question,
      });
    }
  }

  // Sort by start index and remove overlaps (prefer longer span)
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start >= cursor) {
      nonOverlapping.push(m);
      cursor = m.end;
    }
  }
  return nonOverlapping;
}

/**
 * Generates a clearly labelled Phase 1 demo analysis for any client request.
 * Ensures every sourceQuote is an exact substring of rawText.
 */
export function buildDemoAnalysis(rawText) {
  const trimmed = (rawText || '').trim();
  if (trimmed.toLowerCase() === SAMPLE_ECOMMERCE_TEXT.toLowerCase()) {
    return structuredClone(SAMPLE_ECOMMERCE_ANALYSIS);
  }

  const vagueMatches = findVagueMatches(trimmed);
  const uniqueVagueTerms = [...new Set(vagueMatches.map((m) => m.matchedText))];
  const vagueTermDetails = {};
  for (const m of vagueMatches) {
    vagueTermDetails[m.matchedText.toLowerCase()] = {
      reason: m.reason,
      question: m.question,
    };
  }

  // Extract first clause as confirmed core intent using exact substring
  const firstSentence = trimmed.split(/[.!?\n]/)[0].trim();
  const quoteSnippet = firstSentence.length > 90 ? firstSentence.slice(0, 90).trim() : firstSentence;

  const confirmed = quoteSnippet
    ? [
        {
          id: 'conf-custom-1',
          title: 'Primary client request stated',
          description: 'Core project direction captured directly from the client message.',
          status: 'confirmed',
          sourceQuote: quoteSnippet,
        },
      ]
    : [];

  const unclear = uniqueVagueTerms.map((term, index) => {
    const detail = vagueTermDetails[term.toLowerCase()] || {};
    return {
      id: `unc-custom-${index + 1}`,
      title: `Clarify meaning of "${term}"`,
      description: detail.question || `Clarify what "${term}" requires in concrete deliverables.`,
      status: 'unclear',
      sourceQuote: term,
      reason: detail.reason || 'Subjective or unbounded wording that needs measurable criteria.',
    };
  });

  if (unclear.length === 0 && quoteSnippet) {
    unclear.push({
      id: 'unc-custom-fallback',
      title: 'Feature depth & edge cases',
      description: 'Specific user flows, roles, and integrations are not detailed yet.',
      status: 'unclear',
      sourceQuote: quoteSnippet,
      reason: 'High-level descriptions need concrete user stories before estimating.',
    });
  }

  const missing = [
    {
      id: 'miss-custom-1',
      title: 'Target timeline & milestones',
      description: 'No launch deadline or phase schedule stated.',
      status: 'missing',
      why: 'Required to plan sprints and prioritize MVP scope.',
    },
    {
      id: 'miss-custom-2',
      title: 'Budget range',
      description: 'No budget constraints or engagement model specified.',
      status: 'missing',
      why: 'Determines architecture complexity and third-party tooling choices.',
    },
    {
      id: 'miss-custom-3',
      title: 'Content & asset ownership',
      description: 'Not specified who supplies copy, imagery, or existing data.',
      status: 'missing',
      why: 'Prevents delivery bottlenecks waiting on client materials.',
    },
    {
      id: 'miss-custom-4',
      title: 'Acceptance criteria',
      description: 'No measurable definition of done or browser/device targets.',
      status: 'missing',
      why: 'Ensures shared agreement at handoff.',
    },
  ];

  const scopeWarnings = [];
  if (uniqueVagueTerms.length > 0) {
    scopeWarnings.push({
      id: 'warn-custom-1',
      message: `Detected ${uniqueVagueTerms.length} subjective or unbounded term${uniqueVagueTerms.length > 1 ? 's' : ''}`,
      reason: `Terms like ${uniqueVagueTerms.map((t) => `"${t}"`).join(', ')} often hide unstated expectations and can lead to rework.`,
      severity: uniqueVagueTerms.length >= 2 ? 'high' : 'medium',
    });
  }
  scopeWarnings.push({
    id: 'warn-custom-2',
    message: 'Timeline, budget, and acceptance criteria are not specified',
    reason: 'Proceeding without these boundaries risks scope creep during build and review.',
    severity: 'medium',
  });

  const clarificationQuestions = [
    ...unclear.slice(0, 3).map((item, idx) => ({
      id: `q-custom-${idx + 1}`,
      relatedRequirementId: item.id,
      text: item.description,
      options: ['Standard MVP approach', 'Custom specification', 'Share examples later', 'Not sure'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    })),
    {
      id: 'q-custom-timeline',
      relatedRequirementId: 'miss-custom-1',
      text: 'What is your target launch timeline?',
      options: ['2–4 weeks', '1–2 months', '3+ months', 'Flexible'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
  ];

  const confirmedCategories = confirmed.length > 0 ? 1.5 : 0;
  const percentage = Math.round((confirmedCategories / 7) * 100);

  return {
    isDemo: true,
    projectTitle:
      quoteSnippet.length > 48 ? `${quoteSnippet.slice(0, 45).trim()}...` : quoteSnippet || 'Untitled Project Brief',
    projectType: 'Custom Software / Web Project',
    summary:
      'Demo preview generated locally from your client request. Connect the AI backend in Phase 2 for full contextual LLM requirement extraction.',
    confirmed,
    unclear,
    missing,
    hiddenRequirements: [
      {
        id: 'hid-custom-1',
        title: 'Error states, validation & responsive layout',
        description: 'Every interactive flow requires empty states, input validation, and mobile support.',
        why: 'Clients rarely spell out edge cases in initial project messages.',
      },
    ],
    dependencies: [
      {
        id: 'dep-custom-1',
        item: 'Production delivery schedule',
        dependsOn: 'Client confirmation of scope boundaries and content assets',
        risk: 'Unresolved ambiguities may trigger mid-sprint rework.',
      },
    ],
    assumptions: [
      {
        id: 'assump-custom-1',
        statement: 'Only v1 MVP features from the original message are in scope unless expanded during clarification.',
        impact: 'Prevents silent scope creep before sign-off.',
        needsHumanReview: true,
      },
    ],
    scopeWarnings,
    vagueTerms: uniqueVagueTerms,
    vagueTermDetails,
    clarificationQuestions,
    deliverables: confirmed.map((c, idx) => ({
      id: `del-custom-${idx + 1}`,
      title: c.title,
      source: 'confirmed',
      approved: true,
    })),
    completeness: {
      percentage,
      explanation:
        'Calculated across 7 essential categories (Goal, Scope, Features, Timeline, Budget, Content Ownership, Acceptance Criteria). Missing details are never counted as confirmed.',
      categories: [
        { name: 'Project Goal', status: confirmed.length > 0 ? 'confirmed' : 'missing' },
        { name: 'Core Features', status: 'unclear' },
        { name: 'Scope Boundaries', status: 'unclear' },
        { name: 'Timeline & Launch', status: 'missing' },
        { name: 'Budget Range', status: 'missing' },
        { name: 'Content Ownership', status: 'missing' },
        { name: 'Acceptance Criteria', status: 'missing' },
      ],
    },
  };
}

/**
 * Local fallback chat assistant when the backend API is unreachable.
 */
export function buildOfflineDemoChatReply({ analysis, message }) {
  const trimmed = (message || '').trim();
  const lower = trimmed.toLowerCase();
  const questions = analysis?.clarificationQuestions || [];
  const pendingQuestions = questions.filter((q) => q.status !== 'answered');
  const nextPending = pendingQuestions[0] || null;
  const unclear = analysis?.unclear || [];
  const missing = analysis?.missing || [];
  const hidden = analysis?.hiddenRequirements || [];
  const assumptions = analysis?.assumptions || [];

  const suggestedDetailsToConfirm = [
    ...pendingQuestions.slice(0, 2).map((q) => q.text),
    ...missing.slice(0, 2).map((m) => `Confirm ${m.title.toLowerCase()}`),
  ].slice(0, 4);

  if (/(explain|unclear|ambig|why|hidden|depend|assum|risk|conflict)/.test(lower)) {
    const parts = [];
    if (unclear.length > 0) {
      parts.push(
        `Unclear items: ${unclear.slice(0, 3).map((u) => `"${u.title}" (${u.reason})`).join('; ')}.`
      );
    }
    if (hidden.length > 0) {
      parts.push(`Hidden requirements: ${hidden.slice(0, 2).map((h) => h.title).join(', ')}.`);
    }
    if (assumptions.length > 0) {
      parts.push(`Assumption for review: ${assumptions[0].statement}`);
    }
    return {
      reply: parts.join(' ') || 'Core requirements are listed above; check remaining Pending questions.',
      followUpQuestion: nextPending ? nextPending.text : null,
      suggestedDetailsToConfirm,
      proposedUpdates: [],
    };
  }

  if (/(what.*ask|next|suggest|missing|help|start)/.test(lower)) {
    return {
      reply: nextPending
        ? `${pendingQuestions.length} question${pendingQuestions.length === 1 ? '' : 's'} remain Pending. Next suggested question: "${nextPending.text}"`
        : 'All clarification questions are answered! Proceed to the Deliverables Checklist or Export.',
      followUpQuestion: nextPending ? nextPending.text : null,
      suggestedDetailsToConfirm,
      proposedUpdates: [],
    };
  }

  if (trimmed.length >= 4 && nextPending && !/\?$/.test(trimmed)) {
    const remainingPending = pendingQuestions.filter((q) => q.id !== nextPending.id);
    return {
      reply: `Offline assistant staged an update for "${nextPending.text}" using your message. Click "Approve & Apply to Brief" below to save it as Confirmed (unanswered items stay Pending).`,
      followUpQuestion: remainingPending[0]?.text || null,
      suggestedDetailsToConfirm: remainingPending.slice(0, 3).map((q) => q.text),
      proposedUpdates: [
        {
          questionId: nextPending.id,
          questionText: nextPending.text,
          relatedRequirementId: nextPending.relatedRequirementId || '',
          proposedAnswer: trimmed,
          rationale: 'Matched your response in offline mode; awaiting your approval.',
        },
      ],
    };
  }

  return {
    reply: nextPending
      ? `Running in offline mode. Reply with a concrete decision for "${nextPending.text}" to stage an update for your approval.`
      : 'All clarification questions are currently answered.',
    followUpQuestion: nextPending ? nextPending.text : null,
    suggestedDetailsToConfirm,
    proposedUpdates: [],
  };
}
