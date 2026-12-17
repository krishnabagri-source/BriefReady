import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { OriginalRequestPanel } from '../components/OriginalRequestPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BriefLoadingSkeleton } from '../components/BriefLoadingSkeleton';
import { useBriefs } from '../context/BriefContext';
import './ChecklistPage.css';

const GROUPS = ['Core', 'Frontend', 'Backend', 'Integrations', 'QA & Handoff'];

function DeliverableRow({
  item,
  index,
  total,
  onToggleCheck,
  onEdit,
  onMove,
  onRequestRemove,
  onDragStart,
  onDragOver,
  onDrop,
  isDragging,
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [group, setGroup] = useState(item.group || 'Core');
  const [notes, setNotes] = useState(item.notes || '');

  const handleSave = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onEdit(item.id, { title: title.trim(), group, notes: notes.trim() });
    setEditing(false);
  };

  return (
    <div
      className={`del-item ${isDragging ? 'del-item--dragging' : ''}`}
      draggable={!editing}
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDrop={() => onDrop(index)}
    >
      {editing ? (
        <form onSubmit={handleSave} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="del-edit-grid">
            <input
              type="text"
              className="checklist-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Deliverable title"
              required
            />
            <select
              className="checklist-select"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              aria-label="Deliverable group"
            >
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            className="checklist-input"
            placeholder="Optional notes or acceptance hint..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            aria-label="Deliverable notes"
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>
              <X size={14} /> Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              <Check size={14} /> Save
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="del-item__left">
            <span className="del-item__drag" title="Drag to reorder" aria-hidden="true">
              <GripVertical size={17} />
            </span>
            <input
              type="checkbox"
              className="del-item__check"
              checked={Boolean(item.completed)}
              onChange={() => onToggleCheck(item.id)}
              aria-label={`Mark ${item.title} complete`}
            />
            <div style={{ minWidth: 0 }}>
              <div className={`del-item__title ${item.completed ? 'del-item__title--done' : ''}`}>
                {item.title}
              </div>
              <div className="del-item__meta">
                <span className="del-group-tag">{item.group || 'Core'}</span>
                {item.source === 'ai_suggestion' && (
                  <span className="status-badge status-badge--unclear">
                    Approved AI suggestion
                  </span>
                )}
              </div>
              {item.notes && <p className="del-item__notes">{item.notes}</p>}
            </div>
          </div>

          <div className="del-item__actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={index === 0}
              onClick={() => onMove(index, -1)}
              aria-label={`Move ${item.title} up`}
              title="Move up"
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={index === total - 1}
              onClick={() => onMove(index, 1)}
              aria-label={`Move ${item.title} down`}
              title="Move down"
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${item.title}`}
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onRequestRemove(item)}
              aria-label={`Remove ${item.title}`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function ChecklistPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getBriefById, isLoadingBriefs, updateDeliverables } = useBriefs();

  const brief = getBriefById(id);
  const [newTitle, setNewTitle] = useState('');
  const [newGroup, setNewGroup] = useState('Core');
  const [newNotes, setNewNotes] = useState('');
  const [groupView, setGroupView] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const deliverables = brief?.analysis?.deliverables || [];

  const approvedList = useMemo(
    () => deliverables.filter((d) => d.source === 'confirmed' || d.approved),
    [deliverables]
  );

  const suggestedList = useMemo(
    () => deliverables.filter((d) => d.source === 'ai_suggestion' && !d.approved),
    [deliverables]
  );

  const groupedApproved = useMemo(() => {
    const map = new Map();
    for (const item of approvedList) {
      const g = item.group || 'Core';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(item);
    }
    return Array.from(map.entries());
  }, [approvedList]);

  if (!brief && isLoadingBriefs) {
    return <BriefLoadingSkeleton lines={4} />;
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

  const checkedCount = approvedList.filter((d) => d.completed).length;
  const totalApproved = approvedList.length;
  const progressPct = totalApproved > 0 ? Math.round((checkedCount / totalApproved) * 100) : 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || isSaving) return;
    setIsSaving(true);
    try {
      const item = {
        id: `del-${Date.now()}`,
        title: newTitle.trim(),
        group: newGroup,
        notes: newNotes.trim(),
        source: 'confirmed',
        approved: true,
        completed: false,
      };
      await updateDeliverables(
        brief.id,
        [...deliverables, item],
        `Added deliverable to "${brief.title}"`
      );
      setNewTitle('');
      setNewNotes('');
      toast.success('Deliverable added');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveSuggestion = async (itemId) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const next = deliverables.map((d) =>
        d.id === itemId ? { ...d, approved: true } : d
      );
      await updateDeliverables(brief.id, next, `Approved AI deliverable in "${brief.title}"`);
      toast.success('AI suggestion approved');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDismissSuggestion = async (itemId) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const next = deliverables.filter((d) => d.id !== itemId);
      await updateDeliverables(brief.id, next);
      toast('AI suggestion dismissed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleCheck = async (itemId) => {
    const next = deliverables.map((d) =>
      d.id === itemId ? { ...d, completed: !d.completed } : d
    );
    await updateDeliverables(brief.id, next);
  };

  const handleEditItem = async (itemId, updates) => {
    const next = deliverables.map((d) => (d.id === itemId ? { ...d, ...updates } : d));
    await updateDeliverables(brief.id, next, `Updated deliverable in "${brief.title}"`);
    toast.success('Deliverable updated');
  };

  const handleMoveApproved = async (approvedIndex, delta) => {
    const targetIdx = approvedIndex + delta;
    if (targetIdx < 0 || targetIdx >= approvedList.length) return;
    const reordered = [...approvedList];
    const [moved] = reordered.splice(approvedIndex, 1);
    reordered.splice(targetIdx, 0, moved);
    await updateDeliverables(brief.id, [...reordered, ...suggestedList]);
  };

  const handleDropApproved = async (dropIndex) => {
    if (dragIdx === null || dragIdx === dropIndex) {
      setDragIdx(null);
      return;
    }
    const reordered = [...approvedList];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(dropIndex, 0, moved);
    setDragIdx(null);
    await updateDeliverables(brief.id, [...reordered, ...suggestedList]);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const next = deliverables.filter((d) => d.id !== deleteTarget.id);
    await updateDeliverables(brief.id, next, `Removed deliverable from "${brief.title}"`);
    setDeleteTarget(null);
    toast.success('Deliverable removed');
  };

  return (
    <div className="animate-in">
      <StickyStepper
        currentStep="checklist"
        briefId={brief.id}
        completedSteps={brief.completedSteps || ['input', 'analyze']}
      />

      <OriginalRequestPanel rawText={brief.rawText} />

      <div className="checklist-head">
        <div>
          <h1 className="checklist-head__title">Deliverables Checklist</h1>
          <p className="checklist-head__sub">
            Built only from confirmed or user-approved requirements. Approve or dismiss AI-suggested extras below.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setGroupView((v) => !v)}
        >
          <Layers size={15} />
          <span>{groupView ? 'Switch to Reorderable List' : 'Group by Category'}</span>
        </button>
      </div>

      {/* Progress Bar */}
      <section className="card clarify-progress-card" aria-label="Deliverables progress">
        <div className="clarify-progress-row">
          <span className="clarify-progress-count">
            {checkedCount} of {totalApproved} deliverables checked ({progressPct}%)
          </span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {suggestedList.length} pending AI suggestion{suggestedList.length === 1 ? '' : 's'}
          </span>
        </div>
        <div
          className="clarify-bar-track"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="clarify-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </section>

      {/* Add Deliverable Form */}
      <section className="card checklist-add-card" aria-label="Add deliverable">
        <form className="checklist-add-form" onSubmit={handleAdd}>
          <input
            type="text"
            className="checklist-input"
            placeholder="Add a deliverable (e.g. Stripe webhook handler)..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            aria-label="New deliverable title"
          />
          <select
            className="checklist-select"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value)}
            aria-label="New deliverable category"
          >
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <input
            type="text"
            className="checklist-input"
            placeholder="Optional notes..."
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            aria-label="New deliverable notes"
          />
          <button type="submit" className="btn btn-primary" disabled={!newTitle.trim() || isSaving}>
            <Plus size={16} /> Add
          </button>
        </form>
      </section>

      {/* AI Suggestions awaiting user approval */}
      {suggestedList.length > 0 && (
        <section style={{ marginBottom: 'var(--space-6)' }} aria-label="AI suggested deliverables">
          <h2 className="checklist-section-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="var(--gold-700)" aria-hidden="true" />
              AI Suggestion – approve or dismiss ({suggestedList.length})
            </span>
          </h2>
          <div className="del-list">
            {suggestedList.map((item) => (
              <div key={item.id} className="del-item del-item--suggestion">
                <div className="del-item__left">
                  <div>
                    <div className="del-item__title">{item.title}</div>
                    <div className="del-item__meta">
                      <span className="status-badge status-badge--unclear">
                        AI suggestion – needs your approval
                      </span>
                    </div>
                  </div>
                </div>

                <div className="del-item__actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleApproveSuggestion(item.id)}
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDismissSuggestion(item.id)}
                  >
                    <X size={14} /> Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved Deliverables */}
      <section aria-label="Approved deliverables">
        <h2 className="checklist-section-title">
          <span>Approved Deliverables ({approvedList.length})</span>
        </h2>

        {approvedList.length === 0 ? (
          <div className="card" style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No approved deliverables yet. Add one above or approve an AI suggestion.
          </div>
        ) : groupView ? (
          groupedApproved.map(([groupName, items]) => (
            <div key={groupName} style={{ marginBottom: 'var(--space-4)' }}>
              <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                {groupName} ({items.length})
              </h3>
              <div className="del-list">
                {items.map((item) => {
                  const flatIdx = approvedList.findIndex((a) => a.id === item.id);
                  return (
                    <DeliverableRow
                      key={item.id}
                      item={item}
                      index={flatIdx}
                      total={approvedList.length}
                      onToggleCheck={handleToggleCheck}
                      onEdit={handleEditItem}
                      onMove={handleMoveApproved}
                      onRequestRemove={setDeleteTarget}
                      onDragStart={setDragIdx}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleDropApproved}
                      isDragging={dragIdx === flatIdx}
                    />
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          <div className="del-list">
            {approvedList.map((item, idx) => (
              <DeliverableRow
                key={item.id}
                item={item}
                index={idx}
                total={approvedList.length}
                onToggleCheck={handleToggleCheck}
                onEdit={handleEditItem}
                onMove={handleMoveApproved}
                onRequestRemove={setDeleteTarget}
                onDragStart={setDragIdx}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropApproved}
                isDragging={dragIdx === idx}
              />
            ))}
          </div>
        )}
      </section>

      <div className="clarify-footer-actions">
        <Link to={`/brief/${brief.id}/clarify`} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Clarify
        </Link>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate(`/brief/${brief.id}/export`)}
        >
          <span>Continue to Export</span>
          <ArrowRight size={16} />
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove deliverable?"
        message={`Remove "${deleteTarget?.title}" from the approved deliverables checklist?`}
        confirmLabel="Remove"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
