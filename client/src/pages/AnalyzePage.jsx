import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  GitBranch,
  Info,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { OriginalRequestPanel } from '../components/OriginalRequestPanel';
import { VagueTextHighlighter } from '../components/VagueTextHighlighter';
import { CompletenessRing } from '../components/CompletenessRing';
import { RequirementCard } from '../components/RequirementCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BriefLoadingSkeleton } from '../components/BriefLoadingSkeleton';
import { useBriefs } from '../context/BriefContext';
import './AnalyzePage.css';

const SEVERITY_CONFIG = {
  high: { status: 'missing', label: 'High Severity' },
  medium: { status: 'unclear', label: 'Medium Severity' },
  low: { status: 'pending', label: 'Low Severity' },
};

export function AnalyzePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getBriefById, isLoadingBriefs, updateRequirementItem, deleteRequirementItem } = useBriefs();

  const brief = getBriefById(id);
  const [deleteTarget, setDeleteTarget] = useState(null);

  if (!brief && isLoadingBriefs) {
    return <BriefLoadingSkeleton lines={4} />;
  }

  if (!brief) {
    return (
      <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
        <h2>Brief not found</h2>
        <p style={{ color: 'var(--text-muted)', margin: '8px 0 20px' }}>
          This brief may have been cleared from local browser storage.
        </p>
        <Link to="/brief/new" className="btn btn-primary">
          Create New Brief
        </Link>
      </div>
    );
  }

  const { analysis } = brief;
  const confirmed = analysis?.confirmed || [];
  const unclear = analysis?.unclear || [];
  const missing = analysis?.missing || [];
  const hiddenRequirements = analysis?.hiddenRequirements || [];
  const dependencies = analysis?.dependencies || [];
  const assumptions = analysis?.assumptions || [];
  const scopeWarnings = analysis?.scopeWarnings || [];

  const handleSaveItem = async (groupKey, itemId, updates) => {
    try {
      await updateRequirementItem(brief.id, groupKey, itemId, updates);
      toast.success('Requirement updated');
    } catch (err) {
      toast.error(err?.message || 'Could not save requirement update. Please retry.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRequirementItem(brief.id, deleteTarget.groupKey, deleteTarget.item.id);
      setDeleteTarget(null);
      toast.success('Item removed from brief');
    } catch (err) {
      toast.error(err?.message || 'Could not remove item. Please retry.');
    }
  };

  return (
    <div className="animate-in">
      <StickyStepper
        currentStep="analyze"
        briefId={brief.id}
        completedSteps={brief.completedSteps || ['input', 'analyze']}
      />

      {analysis?.isDemo && (
        <div className="demo-banner" role="status" style={{ marginBottom: 'var(--space-4)' }}>
          <div className="demo-banner__badge">
            <Info size={17} aria-hidden="true" />
            <span>Demo data – not real AI analysis</span>
          </div>
          <span>
            {analysis.demoReason === 'OFFLINE'
              ? 'Backend API is offline—running local demo analysis.'
              : 'No LLM API key is configured on the server. Add a key in server/.env for real AI analysis.'}
          </span>
        </div>
      )}

      <OriginalRequestPanel rawText={brief.rawText} />

      <div className="analyze-head">
        <div>
          <span className="analyze-head__eyebrow">
            {analysis?.projectType || 'Project Brief'}
          </span>
          <h1 className="analyze-head__title">{brief.title}</h1>
          {analysis?.summary && (
            <p className="analyze-head__summary">{analysis.summary}</p>
          )}
        </div>

        <div className="analyze-head__actions">
          <Link to={`/brief/new?briefId=${brief.id}`} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Edit Input</span>
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(`/brief/${brief.id}/clarify`)}
          >
            <span>Continue to clarification</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="analyze-grid">
        {/* Left Column: Highlighted Original Message + Completeness + Scope Warnings */}
        <div className="analyze-col">
          <VagueTextHighlighter
            rawText={brief.rawText}
            vagueTerms={analysis?.vagueTerms}
            vagueTermDetails={analysis?.vagueTermDetails}
            unclearItems={unclear}
            clarificationQuestions={analysis?.clarificationQuestions}
          />

          <CompletenessRing completeness={analysis?.completeness} />

          <section className="card warnings-card" aria-label="Scope warnings">
            <h3 className="warnings-card__title">
              <ShieldAlert size={18} color="var(--status-unclear-text)" aria-hidden="true" />
              <span>Scope Warnings ({scopeWarnings.length})</span>
            </h3>

            {scopeWarnings.length === 0 ? (
              <p className="req-group__empty">No immediate scope warnings flagged.</p>
            ) : (
              scopeWarnings.map((warn) => {
                const sev = SEVERITY_CONFIG[warn.severity] || SEVERITY_CONFIG.medium;
                return (
                  <article key={warn.id} className="warning-item">
                    <div className="warning-item__top">
                      <span className="warning-item__msg">{warn.message}</span>
                      <StatusBadge status={sev.status} customLabel={sev.label} />
                    </div>
                    <p className="warning-item__reason">{warn.reason}</p>
                  </article>
                );
              })
            )}
          </section>

          <section className="card warnings-card" aria-label="Hidden requirements">
            <h3 className="warnings-card__title">
              <Layers size={18} color="var(--gold-700)" aria-hidden="true" />
              <span>Hidden Requirements ({hiddenRequirements.length})</span>
            </h3>
            {hiddenRequirements.length === 0 ? (
              <p className="req-group__empty">No implicit technical or operational requirements detected.</p>
            ) : (
              hiddenRequirements.map((hid) => (
                <article key={hid.id} className="warning-item">
                  <div className="warning-item__top">
                    <span className="warning-item__msg">{hid.title}</span>
                    <StatusBadge status="unclear" customLabel="Implicit" />
                  </div>
                  <p className="warning-item__reason">{hid.description}</p>
                  {hid.why && (
                    <p className="warning-item__reason" style={{ color: 'var(--text-muted)' }}>
                      Why it matters: {hid.why}
                    </p>
                  )}
                </article>
              ))
            )}
          </section>

          <section className="card warnings-card" aria-label="Dependencies">
            <h3 className="warnings-card__title">
              <GitBranch size={18} color="var(--gold-700)" aria-hidden="true" />
              <span>Dependencies ({dependencies.length})</span>
            </h3>
            {dependencies.length === 0 ? (
              <p className="req-group__empty">No blocking dependencies flagged.</p>
            ) : (
              dependencies.map((dep) => (
                <article key={dep.id} className="warning-item">
                  <div className="warning-item__top">
                    <span className="warning-item__msg">{dep.item}</span>
                    <StatusBadge status="pending" customLabel="Dependency" />
                  </div>
                  <p className="warning-item__reason">
                    <strong>Depends on:</strong> {dep.dependsOn}
                  </p>
                  {dep.risk && <p className="warning-item__reason">Risk: {dep.risk}</p>}
                </article>
              ))
            )}
          </section>

          <section className="card warnings-card" aria-label="Assumptions for human review">
            <h3 className="warnings-card__title">
              <AlertTriangle size={18} color="var(--status-unclear-text)" aria-hidden="true" />
              <span>Assumptions for Human Review ({assumptions.length})</span>
            </h3>
            {assumptions.length === 0 ? (
              <p className="req-group__empty">No unconfirmed assumptions flagged.</p>
            ) : (
              assumptions.map((assump) => (
                <article key={assump.id} className="warning-item">
                  <div className="warning-item__top">
                    <span className="warning-item__msg">{assump.statement}</span>
                    <StatusBadge status="pending" customLabel="Needs Review" />
                  </div>
                  {assump.impact && (
                    <p className="warning-item__reason">Impact: {assump.impact}</p>
                  )}
                </article>
              ))
            )}
          </section>
        </div>

        {/* Right Column: Confirmed / Unclear / Missing Requirement Groups */}
        <div className="analyze-col">
          <section className="card req-group" aria-label="Confirmed requirements">
            <div className="req-group__head">
              <div className="req-group__title-row">
                <h3 className="req-group__title">Confirmed</h3>
                <StatusBadge status="confirmed" />
              </div>
              <span className="req-group__count">{confirmed.length}</span>
            </div>
            {confirmed.length === 0 ? (
              <p className="req-group__empty">
                No explicit confirmed requirements yet.
              </p>
            ) : (
              confirmed.map((item) => (
                <RequirementCard
                  key={item.id}
                  item={item}
                  onSave={(itemId, updates) => handleSaveItem('confirmed', itemId, updates)}
                  onRequestDelete={(target) =>
                    setDeleteTarget({ groupKey: 'confirmed', item: target })
                  }
                />
              ))
            )}
          </section>

          <section className="card req-group" aria-label="Unclear requirements">
            <div className="req-group__head">
              <div className="req-group__title-row">
                <h3 className="req-group__title">Unclear</h3>
                <StatusBadge status="unclear" />
              </div>
              <span className="req-group__count">{unclear.length}</span>
            </div>
            {unclear.length === 0 ? (
              <p className="req-group__empty">No unclear items remaining.</p>
            ) : (
              unclear.map((item) => (
                <RequirementCard
                  key={item.id}
                  item={item}
                  onSave={(itemId, updates) => handleSaveItem('unclear', itemId, updates)}
                  onRequestDelete={(target) =>
                    setDeleteTarget({ groupKey: 'unclear', item: target })
                  }
                />
              ))
            )}
          </section>

          <section className="card req-group" aria-label="Missing information">
            <div className="req-group__head">
              <div className="req-group__title-row">
                <h3 className="req-group__title">Missing</h3>
                <StatusBadge status="missing" />
              </div>
              <span className="req-group__count">{missing.length}</span>
            </div>
            {missing.length === 0 ? (
              <p className="req-group__empty">No missing items flagged.</p>
            ) : (
              missing.map((item) => (
                <RequirementCard
                  key={item.id}
                  item={item}
                  onSave={(itemId, updates) => handleSaveItem('missing', itemId, updates)}
                  onRequestDelete={(target) =>
                    setDeleteTarget({ groupKey: 'missing', item: target })
                  }
                />
              ))
            )}
          </section>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginTop: 'var(--space-6)',
        }}
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate(`/brief/${brief.id}/clarify`)}
        >
          <span>Continue to clarification</span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove requirement item?"
        message={`Remove "${deleteTarget?.item?.title}" from this brief? You can always re-run analysis from your preserved original request.`}
        confirmLabel="Delete item"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
