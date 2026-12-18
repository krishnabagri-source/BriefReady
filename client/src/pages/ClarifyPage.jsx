import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BotMessageSquare,
  Clock,
  Info,
  LayoutList,
  Pencil,
  RefreshCw,
  SquareDot,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { OriginalRequestPanel } from '../components/OriginalRequestPanel';
import { ClarificationChat } from '../components/ClarificationChat';
import { StatusBadge } from '../components/StatusBadge';
import { BriefLoadingSkeleton } from '../components/BriefLoadingSkeleton';
import { useBriefs } from '../context/BriefContext';
import './ClarifyPage.css';

function QuestionCard({
  question,
  index,
  total,
  onSaveAnswer,
  onMarkPending,
}) {
  const isAnswered = question.status === 'answered';
  const [editing, setEditing] = useState(!isAnswered);
  const [customText, setCustomText] = useState(
    question.answer && !(question.options || []).includes(question.answer)
      ? question.answer
      : ''
  );

  const handleSelectChip = (option) => {
    onSaveAnswer(question.id, option);
    setEditing(false);
  };

  const handleSubmitCustom = (e) => {
    e.preventDefault();
    if (!customText.trim()) return;
    onSaveAnswer(question.id, customText.trim());
    setEditing(false);
  };

  const handlePendingClick = () => {
    onMarkPending(question.id);
    setEditing(true);
  };

  return (
    <article
      className={`card q-card ${isAnswered ? 'q-card--answered' : ''}`}
      aria-label={`Question ${index + 1}`}
    >
      <div className="q-card__head">
        <div>
          <div className="q-card__num">
            Question {index + 1} of {total}
          </div>
          <h2 className="q-card__text">{question.text}</h2>
        </div>

        <StatusBadge
          status={isAnswered ? 'confirmed' : 'pending'}
          customLabel={isAnswered ? 'Answered by client' : 'Pending'}
        />
      </div>

      {isAnswered && !editing ? (
        <div className="q-answered-box">
          <div>
            <strong>Client answer:</strong> {question.answer}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setCustomText(question.answer || '');
                setEditing(true);
              }}
            >
              <Pencil size={14} /> Edit answer
            </button>
          </div>
        </div>
      ) : (
        <>
          {Array.isArray(question.options) && question.options.length > 0 && (
            <div className="q-chips" role="group" aria-label="Quick answer options">
              {question.options.map((opt) => {
                const selected = isAnswered && question.answer === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`q-chip ${selected ? 'q-chip--selected' : ''}`}
                    onClick={() => handleSelectChip(opt)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          <form className="q-custom-form" onSubmit={handleSubmitCustom}>
            <label htmlFor={`custom-ans-${question.id}`} className="sr-only">
              Custom client answer
            </label>
            <input
              id={`custom-ans-${question.id}`}
              type="text"
              className="q-custom-input"
              placeholder="Or type the client's exact answer..."
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              maxLength={1000}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!customText.trim()}
            >
              Save Answer
            </button>
          </form>
        </>
      )}

      <div className="q-card__foot">
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {isAnswered
            ? 'Updates Confirmed requirements live.'
            : 'Unanswered questions stay Pending — never auto-assumed.'}
        </span>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={handlePendingClick}
          disabled={!isAnswered}
        >
          <Clock size={14} aria-hidden="true" />
          <span>Mark as Pending</span>
        </button>
      </div>
    </article>
  );
}

export function ClarifyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    getBriefById,
    isLoadingBriefs,
    saveQuestionAnswer,
    syncClarificationsWithAi,
    sendClarificationChat,
    applyApprovedChatUpdates,
    isSyncingClarifications,
  } = useBriefs();

  const brief = getBriefById(id);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'single' | 'chat'
  const [activeIndex, setActiveIndex] = useState(0);
  const [syncError, setSyncError] = useState('');

  if (!brief && isLoadingBriefs) {
    return <BriefLoadingSkeleton lines={4} />;
  }

  if (!brief) {
    return (
      <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
        <h2>Brief not found</h2>
        <p style={{ color: 'var(--text-muted)', margin: '8px 0 20px' }}>
          Please start a new brief or select one from History.
        </p>
        <Link to="/brief/new" className="btn btn-primary">
          Create New Brief
        </Link>
      </div>
    );
  }

  const questions = brief.analysis?.clarificationQuestions || [];
  const answeredCount = questions.filter((q) => q.status === 'answered').length;
  const totalCount = questions.length;
  const progressPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
  const safeIndex = Math.min(activeIndex, Math.max(0, totalCount - 1));

  const handleSaveAnswer = async (questionId, value) => {
    try {
      await saveQuestionAnswer(brief.id, questionId, value, 'answered');
      toast.success('Answer saved — brief updated');
    } catch (err) {
      toast.error(err?.message || 'Could not save clarification answer. Please retry.');
    }
  };

  const handleMarkPending = async (questionId) => {
    try {
      await saveQuestionAnswer(brief.id, questionId, null, 'pending');
      toast('Question marked as Pending');
    } catch (err) {
      toast.error(err?.message || 'Could not update question status. Please retry.');
    }
  };

  const handleSyncWithAi = async () => {
    setSyncError('');
    try {
      const updated = await syncClarificationsWithAi(brief.id);
      toast.success(
        updated?.analysis?.isDemo
          ? 'Clarifications synced (demo mode)'
          : 'Brief updated with AI clarification analysis'
      );
    } catch (err) {
      setSyncError(err.message || 'Could not sync clarifications.');
    }
  };

  return (
    <div className="animate-in">
      <StickyStepper
        currentStep="clarify"
        briefId={brief.id}
        completedSteps={brief.completedSteps || ['input', 'analyze']}
      />

      {brief.analysis?.isDemo && (
        <div className="demo-banner" role="status" style={{ marginBottom: 'var(--space-4)' }}>
          <div className="demo-banner__badge">
            <Info size={17} aria-hidden="true" />
            <span>Demo data – not real AI analysis</span>
          </div>
          <span>
            Client answers are saved live and never auto-resolved. Add an API key in server/.env for real AI re-analysis.
          </span>
        </div>
      )}

      <OriginalRequestPanel rawText={brief.rawText} />

      <div className="clarify-top">
        <div>
          <h1 className="clarify-top__title">Clarify Ambiguities &amp; Gaps</h1>
          <p className="clarify-top__sub">
            Answer what the client confirmed and keep unresolved questions Pending.
          </p>
        </div>

        <div className="clarify-view-toggle" role="group" aria-label="Question view mode">
          <button
            type="button"
            className={`clarify-view-btn ${viewMode === 'single' ? 'clarify-view-btn--active' : ''}`}
            onClick={() => setViewMode('single')}
          >
            <SquareDot size={15} /> One-at-a-time
          </button>
          <button
            type="button"
            className={`clarify-view-btn ${viewMode === 'list' ? 'clarify-view-btn--active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <LayoutList size={15} /> List view
          </button>
          <button
            type="button"
            className={`clarify-view-btn ${viewMode === 'chat' ? 'clarify-view-btn--active' : ''}`}
            onClick={() => setViewMode('chat')}
          >
            <BotMessageSquare size={15} /> AI Clarification Chat
          </button>
        </div>
      </div>

      <section className="card clarify-progress-card" aria-label="Clarification progress">
        <div className="clarify-progress-row">
          <span className="clarify-progress-count">
            {answeredCount} of {totalCount} answered
          </span>
          <div className="clarify-progress-stats">
            <span>Confirmed: {brief.analysis?.confirmed?.length || 0}</span>
            <span>Unclear: {brief.analysis?.unclear?.length || 0}</span>
            <span>Missing: {brief.analysis?.missing?.length || 0}</span>
            <span>
              Completeness guide: <strong>{brief.analysis?.completeness?.percentage || 0}%</strong>
            </span>
          </div>
        </div>
        <div className="clarify-bar-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="clarify-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </section>

      {syncError && (
        <div
          className="card"
          role="alert"
          style={{
            padding: '12px 16px',
            marginBottom: 'var(--space-4)',
            borderColor: 'var(--status-missing-border)',
            backgroundColor: 'var(--status-missing-bg)',
            color: 'var(--status-missing-text)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>{syncError}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSyncWithAi}>
            Retry Sync
          </button>
        </div>
      )}

      {viewMode === 'chat' ? (
        <ClarificationChat
          brief={brief}
          onSendMessage={(msg, history) => sendClarificationChat(brief.id, msg, history)}
          onApplyProposedUpdate={async (update) => {
            await applyApprovedChatUpdates(brief.id, [update]);
            toast.success('Clarification answer applied to brief');
          }}
        />
      ) : totalCount === 0 ? (
        <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
          <h2>No clarification questions generated</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
            You can review the analysis or proceed to the deliverables checklist.
          </p>
        </div>
      ) : viewMode === 'single' ? (
        <div>
          <QuestionCard
            key={questions[safeIndex].id}
            question={questions[safeIndex]}
            index={safeIndex}
            total={totalCount}
            onSaveAnswer={handleSaveAnswer}
            onMarkPending={handleMarkPending}
          />
          <div className="clarify-pager">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft size={16} /> Previous Question
            </button>
            <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              {safeIndex + 1} / {totalCount}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safeIndex >= totalCount - 1}
              onClick={() => setActiveIndex((i) => Math.min(totalCount - 1, i + 1))}
            >
              Next Question <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="clarify-list">
          {questions.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
              total={totalCount}
              onSaveAnswer={handleSaveAnswer}
              onMarkPending={handleMarkPending}
            />
          ))}
        </div>
      )}

      <div className="clarify-footer-actions">
        <Link to={`/brief/${brief.id}/analyze`} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Analyze
        </Link>

        <div className="clarify-footer-right">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleSyncWithAi}
            disabled={isSyncingClarifications}
          >
            <RefreshCw size={16} className={isSyncingClarifications ? 'analyzing-card__spin' : ''} />
            <span>{isSyncingClarifications ? 'Syncing with AI…' : 'Re-analyze with Answers'}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(`/brief/${brief.id}/checklist`)}
          >
            <span>Continue to Checklist</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
