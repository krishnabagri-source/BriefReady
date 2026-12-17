import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Trash2, ArrowRight, AlertCircle, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnalyzingLoader } from '../components/AnalyzingLoader';
import { SAMPLE_ECOMMERCE_TEXT } from '../data/demoAnalysis';
import { useBriefs } from '../context/BriefContext';
import './InputPage.css';

const MAX_CHARS = 5000;
const MIN_CHARS = 10;

export function InputPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    draft,
    updateDraftText,
    clearDraft,
    getBriefById,
    analyzeRequirements,
    isAnalyzing,
  } = useBriefs();

  const editingBriefId = searchParams.get('briefId') || null;
  const existingBrief = editingBriefId ? getBriefById(editingBriefId) : null;

  const [rawText, setRawText] = useState(() => {
    if (searchParams.get('sample') === '1') return SAMPLE_ECOMMERCE_TEXT;
    if (existingBrief?.rawText) return existingBrief.rawText;
    return draft.rawText || '';
  });

  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const hydratedBriefIdRef = useRef(existingBrief?.id || null);

  useEffect(() => {
    if (searchParams.get('sample') === '1') {
      setRawText(SAMPLE_ECOMMERCE_TEXT);
      updateDraftText(SAMPLE_ECOMMERCE_TEXT, null);
    } else if (
      existingBrief?.rawText &&
      hydratedBriefIdRef.current !== existingBrief.id
    ) {
      hydratedBriefIdRef.current = existingBrief.id;
      setRawText(existingBrief.rawText);
    }
  }, [searchParams, existingBrief, updateDraftText]);

  const handleChange = (value) => {
    setRawText(value);
    if (validationError) setValidationError('');
    if (apiError) setApiError('');
    updateDraftText(value, editingBriefId);
  };

  const handleLoadSample = () => {
    setRawText(SAMPLE_ECOMMERCE_TEXT);
    setValidationError('');
    setApiError('');
    updateDraftText(SAMPLE_ECOMMERCE_TEXT, editingBriefId);
    toast.success('Sample e-commerce request loaded');
  };

  const handleConfirmClear = () => {
    setRawText('');
    setValidationError('');
    setApiError('');
    clearDraft();
    setConfirmClearOpen(false);
    toast('Input cleared');
  };

  const runAnalysis = async () => {
    if (isAnalyzing) return;
    const trimmed = rawText.trim();

    if (!trimmed) {
      setValidationError('Please paste or type your client’s project request first.');
      return;
    }
    if (trimmed.length < MIN_CHARS) {
      setValidationError(`Please enter at least ${MIN_CHARS} characters so we can analyze it.`);
      return;
    }
    if (rawText.length > MAX_CHARS) {
      setValidationError(`Request exceeds the ${MAX_CHARS.toLocaleString()} character limit.`);
      return;
    }

    setApiError('');
    try {
      const saved = await analyzeRequirements(rawText, editingBriefId);
      toast.success(
        saved.analysis?.isDemo
          ? 'Demo analysis ready (no live AI key configured)'
          : 'AI analysis complete'
      );
      navigate(`/brief/${saved.id}/analyze`);
    } catch (err) {
      setApiError(err.message || 'Analysis failed. Your text is preserved—please retry.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runAnalysis();
  };

  return (
    <div className="animate-in">
      <StickyStepper
        currentStep="input"
        briefId={existingBrief?.id || null}
        completedSteps={existingBrief?.completedSteps || []}
      />

      <div className="input-page__header">
        <h1 className="input-page__title">What does your client want to build?</h1>
        <p className="input-page__sub">
          Paste the exact message, email, or chat note from your client. BriefReady preserves their original wording and highlights what needs clarification.
        </p>
      </div>

      {apiError && (
        <div
          className="card"
          role="alert"
          style={{
            padding: '14px 18px',
            marginBottom: 'var(--space-4)',
            borderColor: 'var(--status-missing-border)',
            backgroundColor: 'var(--status-missing-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--status-missing-text)' }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>{apiError}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={runAnalysis}>
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      )}

      {isAnalyzing ? (
        <AnalyzingLoader />
      ) : (
        <form className="card input-card" onSubmit={handleSubmit} noValidate>
          <div className="input-card__top-row">
            <label htmlFor="client-request-input" className="input-card__label">
              Client Request Message
            </label>
            <span className="input-card__autosave">
              {rawText.trim() ? 'Draft autosaved on this device' : 'Ready for input'}
            </span>
          </div>

          <textarea
            id="client-request-input"
            className={`input-card__textarea ${
              validationError ? 'input-card__textarea--error' : ''
            }`}
            placeholder="e.g. Build a modern e-commerce website with user login, payments and an admin dashboard."
            value={rawText}
            onChange={(e) => handleChange(e.target.value)}
            maxLength={MAX_CHARS + 200}
            aria-invalid={Boolean(validationError)}
            aria-describedby="input-char-counter input-validation-msg"
          />

          <div className="input-card__meta-row">
            {validationError && (
              <p id="input-validation-msg" className="input-card__error" role="alert">
                {validationError}
              </p>
            )}
            <span
              id="input-char-counter"
              className={`input-card__counter ${
                rawText.length > MAX_CHARS ? 'input-card__counter--over' : ''
              }`}
            >
              {rawText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
            </span>
          </div>

          <div className="input-card__actions">
            <div className="input-card__left-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLoadSample}
              >
                <Sparkles size={16} aria-hidden="true" />
                <span>Try sample e-commerce request</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                disabled={!rawText}
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            <button type="submit" className="btn btn-primary">
              <span>Analyze Requirements</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      <section className="input-principles" aria-label="BriefReady core principles">
        <div>
          <strong>Original wording preserved</strong>
          We never overwrite or alter your client&apos;s original message.
        </div>
        <div>
          <strong>Zero auto-assumptions</strong>
          Unknown timelines, budgets, or criteria stay marked Pending.
        </div>
        <div>
          <strong>You stay in control</strong>
          Review, edit, or remove any extracted requirement before exporting.
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear client request?"
        message="This will remove the text currently in the input box and clear your active draft."
        confirmLabel="Clear text"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
