import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Pencil,
  Printer,
  RefreshCw,
  Save,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BriefLoadingSkeleton } from '../components/BriefLoadingSkeleton';
import { useBriefs } from '../context/BriefContext';
import {
  buildBriefMarkdown,
  buildBriefPlainText,
  buildEditableSections,
  exportBriefToPdf,
} from '../utils/pdfExporter';
import './ExportPage.css';

export function ExportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    getBriefById,
    isLoadingBriefs,
    updateBriefSections,
    analyzeRequirements,
    isAnalyzing,
  } = useBriefs();

  const brief = getBriefById(id);
  const [editing, setEditing] = useState(false);
  const [sections, setSections] = useState(() => buildEditableSections(brief));
  const [regenOpen, setRegenOpen] = useState(false);
  const [keepAnswered, setKeepAnswered] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (brief) {
      setSections(buildEditableSections(brief));
    }
  }, [brief]);

  if (!brief && isLoadingBriefs) {
    return <BriefLoadingSkeleton lines={5} />;
  }

  if (!brief) {
    return (
      <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
        <h2>Brief not found</h2>
        <Link to="/brief/new" className="btn btn-primary" style={{ marginTop: 14 }}>
          Create New Brief
        </Link>
      </div>
    );
  }

  const analysis = brief.analysis || {};
  const confirmed = analysis.confirmed || [];
  const unclear = analysis.unclear || [];
  const missing = analysis.missing || [];
  const questions = analysis.clarificationQuestions || [];
  const answeredQ = questions.filter((q) => q.status === 'answered');
  const pendingQ = questions.filter((q) => q.status !== 'answered');
  const warnings = analysis.scopeWarnings || [];
  const approvedDeliverables = (analysis.deliverables || []).filter(
    (d) => d.source === 'confirmed' || d.approved
  );

  const handleSaveChanges = async (markCompleted = false) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await updateBriefSections(brief.id, sections, markCompleted);
      setEditing(false);
      toast.success(markCompleted ? 'Brief saved & marked Completed' : 'Brief changes saved');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async (mode) => {
    const content =
      mode === 'markdown' ? buildBriefMarkdown(brief) : buildBriefPlainText(brief);
    try {
      await navigator.clipboard.writeText(content);
      toast.success(
        mode === 'markdown' ? 'Copied Markdown brief' : 'Copied plain text brief'
      );
    } catch {
      toast.error('Clipboard permission denied in this browser');
    }
  };

  const handleDownloadPdf = () => {
    exportBriefToPdf({
      ...brief,
      title: sections.projectTitle || brief.title,
      briefSections: sections,
    });
    toast.success('PDF downloaded');
  };

  const handleConfirmRegenerate = async () => {
    setRegenOpen(false);
    try {
      const updated = await analyzeRequirements(brief.rawText, brief.id, {
        keepAnsweredQuestions: keepAnswered,
      });
      setSections(buildEditableSections(updated));
      toast.success('Analysis regenerated');
      navigate(`/brief/${updated.id}/analyze`);
    } catch (err) {
      toast.error(err.message || 'Could not regenerate analysis');
    }
  };

  return (
    <div className="animate-in">
      <StickyStepper
        currentStep="export"
        briefId={brief.id}
        completedSteps={brief.completedSteps || ['input', 'analyze']}
      />

      <div className="export-toolbar">
        <div>
          <h1 style={{ fontSize: '1.55rem', fontWeight: 800 }}>
            Project Brief Editor &amp; Export
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.925rem' }}>
            Review all 14 sections, customize wording, and export a client-ready A4 PDF.
          </p>
        </div>

        <div className="export-toolbar__actions">
          {editing ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isSaving}
              onClick={() => handleSaveChanges(false)}
            >
              <Save size={15} /> {isSaving ? 'Saving…' : 'Save Changes'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} /> Edit
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopy('text')}
          >
            <Copy size={15} /> Copy Text
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopy('markdown')}
          >
            <FileText size={15} /> Copy Markdown
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={15} /> Print
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadPdf}
          >
            <Download size={15} /> Download PDF
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRegenOpen(true)}
            disabled={isAnalyzing}
          >
            <RefreshCw size={15} className={isAnalyzing ? 'analyzing-card__spin' : ''} />
            <span>Regenerate Analysis</span>
          </button>
        </div>
      </div>

      <article className="card brief-doc">
        <header className="brief-doc__banner">
          <div>
            <div className="brief-doc__wordmark">BriefReady • Plan Better. Build Smarter.</div>
            <h2 className="brief-doc__title">{sections.projectTitle}</h2>
            <div className="brief-doc__meta">
              {analysis.projectType || 'Project Brief'} • Completeness Guide:{' '}
              {analysis.completeness?.percentage ?? 0}% • Updated{' '}
              {new Date(brief.updatedAt || brief.createdAt).toLocaleDateString()}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm no-print"
            disabled={isSaving || brief.status === 'completed'}
            onClick={() => handleSaveChanges(true)}
          >
            <CheckCircle2 size={15} />{' '}
            {brief.status === 'completed' ? 'Completed' : 'Mark Brief Completed'}
          </button>
        </header>

        {/* 1. Project Title */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">1</span> Project Title
          </h3>
          {editing ? (
            <input
              type="text"
              className="brief-section__input"
              value={sections.projectTitle}
              onChange={(e) =>
                setSections((s) => ({ ...s, projectTitle: e.target.value }))
              }
            />
          ) : (
            <p className="brief-section__text">{sections.projectTitle}</p>
          )}
        </section>

        {/* 2. Original Client Request */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">2</span> Original Client Request
            <span className="orig-panel__tag">Preserved verbatim</span>
          </h3>
          <blockquote className="brief-section__quote">{brief.rawText}</blockquote>
        </section>

        {/* 3. Project Overview */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">3</span> Project Overview
          </h3>
          {editing ? (
            <textarea
              rows={3}
              className="brief-section__textarea"
              value={sections.overview}
              onChange={(e) => setSections((s) => ({ ...s, overview: e.target.value }))}
            />
          ) : (
            <p className="brief-section__text">{sections.overview}</p>
          )}
        </section>

        {/* 4. Objectives */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">4</span> Objectives
          </h3>
          {editing ? (
            <textarea
              rows={3}
              className="brief-section__textarea"
              value={sections.objectives}
              onChange={(e) => setSections((s) => ({ ...s, objectives: e.target.value }))}
            />
          ) : (
            <p className="brief-section__text">{sections.objectives}</p>
          )}
        </section>

        {/* 5. Confirmed Requirements */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">5</span> Confirmed Requirements ({confirmed.length})
          </h3>
          {confirmed.length === 0 ? (
            <p className="brief-section__text">None confirmed yet.</p>
          ) : (
            <ul className="brief-section__list">
              {confirmed.map((c) => (
                <li key={c.id} className="brief-section__list-item">
                  <div>
                    <strong>{c.title}</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {c.description}
                    </div>
                  </div>
                  <StatusBadge
                    status="confirmed"
                    customLabel={c.answeredByClient ? 'Answered by client' : 'Confirmed'}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 6. Unclear Requirements */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">6</span> Unclear Requirements ({unclear.length})
          </h3>
          {unclear.length === 0 ? (
            <p className="brief-section__text">No unclear items remaining.</p>
          ) : (
            <ul className="brief-section__list">
              {unclear.map((u) => (
                <li key={u.id} className="brief-section__list-item">
                  <div>
                    <strong>{u.title}</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {u.description}
                    </div>
                  </div>
                  <StatusBadge status="unclear" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 7. Missing Information */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">7</span> Missing Information ({missing.length})
          </h3>
          {missing.length === 0 ? (
            <p className="brief-section__text">No missing details flagged.</p>
          ) : (
            <ul className="brief-section__list">
              {missing.map((m) => (
                <li key={m.id} className="brief-section__list-item">
                  <div>
                    <strong>{m.title}</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {m.description}
                    </div>
                  </div>
                  <StatusBadge status="missing" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 8. Clarification Answers */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">8</span> Clarification Answers ({answeredQ.length})
          </h3>
          {answeredQ.length === 0 ? (
            <p className="brief-section__text">No clarification questions answered yet.</p>
          ) : (
            <ul className="brief-section__list">
              {answeredQ.map((q) => (
                <li key={q.id} className="brief-section__list-item">
                  <div>
                    <strong>{q.text}</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      Client answer: {q.answer}
                    </div>
                  </div>
                  <StatusBadge status="confirmed" customLabel="Answered by client" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 9. Pending Questions */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">9</span> Pending Questions ({pendingQ.length})
          </h3>
          {pendingQ.length === 0 ? (
            <p className="brief-section__text">No pending questions remaining.</p>
          ) : (
            <ul className="brief-section__list">
              {pendingQ.map((q) => (
                <li key={q.id} className="brief-section__list-item">
                  <span>{q.text}</span>
                  <StatusBadge status="pending" />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 10. Scope Warnings */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">10</span> Scope Warnings ({warnings.length})
          </h3>
          {warnings.length === 0 ? (
            <p className="brief-section__text">No scope warnings flagged.</p>
          ) : (
            <ul className="brief-section__list">
              {warnings.map((w) => (
                <li key={w.id} className="brief-section__list-item">
                  <div>
                    <strong>{w.message}</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {w.reason}
                    </div>
                  </div>
                  <StatusBadge
                    status={
                      w.severity === 'high'
                        ? 'missing'
                        : w.severity === 'medium'
                        ? 'unclear'
                        : 'pending'
                    }
                    customLabel={`${String(w.severity || 'medium').toUpperCase()}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 11. Approved Deliverables */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">11</span> Approved Deliverables (
            {approvedDeliverables.length})
          </h3>
          {approvedDeliverables.length === 0 ? (
            <p className="brief-section__text">No deliverables approved yet.</p>
          ) : (
            <ul className="brief-section__list">
              {approvedDeliverables.map((d) => (
                <li key={d.id} className="brief-section__list-item">
                  <span>
                    {d.completed ? '☑' : '☐'} <strong>{d.title}</strong>
                    {d.notes ? ` — ${d.notes}` : ''}
                  </span>
                  <span className="del-group-tag">{d.group || 'Core'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 12. Project Constraints */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">12</span> Project Constraints
          </h3>
          {editing ? (
            <textarea
              rows={2}
              className="brief-section__textarea"
              value={sections.constraints}
              onChange={(e) =>
                setSections((s) => ({ ...s, constraints: e.target.value }))
              }
              placeholder="Leave as 'Not specified' unless client confirmed constraints."
            />
          ) : (
            <p className="brief-section__text">{sections.constraints || 'Not specified'}</p>
          )}
        </section>

        {/* 13. Acceptance Criteria */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">13</span> Acceptance Criteria
          </h3>
          {editing ? (
            <textarea
              rows={2}
              className="brief-section__textarea"
              value={sections.acceptanceCriteria}
              onChange={(e) =>
                setSections((s) => ({ ...s, acceptanceCriteria: e.target.value }))
              }
              placeholder="Leave as 'Not specified' unless client confirmed acceptance criteria."
            />
          ) : (
            <p className="brief-section__text">
              {sections.acceptanceCriteria || 'Not specified'}
            </p>
          )}
        </section>

        {/* 14. Final Notes */}
        <section className="brief-section">
          <h3 className="brief-section__heading">
            <span className="brief-section__num">14</span> Final Notes
          </h3>
          {editing ? (
            <textarea
              rows={2}
              className="brief-section__textarea"
              value={sections.finalNotes}
              onChange={(e) => setSections((s) => ({ ...s, finalNotes: e.target.value }))}
            />
          ) : (
            <p className="brief-section__text">{sections.finalNotes || 'Not specified'}</p>
          )}
        </section>
      </article>

      <section className="card no-print" style={{ padding: 'var(--space-5)', marginTop: 'var(--space-5)' }} aria-label="Revision history">
        <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '10px' }}>
          Revision History ({(brief.revisions || []).length})
        </h3>
        {!brief.revisions || brief.revisions.length === 0 ? (
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            No revision entries recorded yet. Changes saved from Analyze, Clarify, Checklist, or Export will appear here.
          </p>
        ) : (
          <ul className="brief-section__list">
            {brief.revisions.slice(0, 10).map((rev) => (
              <li key={rev.id} className="brief-section__list-item">
                <div>
                  <strong>{rev.action}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {new Date(rev.timestamp).toLocaleString()}
                    {typeof rev.answeredCount === 'number'
                      ? ` • ${rev.answeredCount} answered, ${rev.pendingCount ?? 0} pending`
                      : ''}
                  </div>
                </div>
                {typeof rev.completenessPct === 'number' && (
                  <span className="del-group-tag">{rev.completenessPct}% complete</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={regenOpen}
        variant="gold"
        title="Regenerate analysis?"
        message={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>
              Re-running analysis may overwrite manual edits made to the brief sections and requirement cards.
            </span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={keepAnswered}
                onChange={(e) => setKeepAnswered(e.target.checked)}
              />
              <span>Keep my answered clarification questions</span>
            </label>
          </div>
        }
        confirmLabel="Regenerate Analysis"
        onConfirm={handleConfirmRegenerate}
        onCancel={() => setRegenOpen(false)}
      />
    </div>
  );
}
