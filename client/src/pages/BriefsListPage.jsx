import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Download,
  ExternalLink,
  FileEdit,
  MessageSquareMore,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { StickyStepper } from '../components/StickyStepper';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BriefLoadingSkeleton } from '../components/BriefLoadingSkeleton';
import { useBriefs } from '../context/BriefContext';
import { exportBriefToPdf } from '../utils/pdfExporter';
import './BriefsListPage.css';

export function BriefsListPage({
  title = 'My Briefs',
  subtitle = 'All project briefs saved for this device.',
  showStepper = false,
}) {
  const navigate = useNavigate();
  const { briefs, isLoadingBriefs, duplicateBrief, deleteBrief, computeBriefStatus } = useBriefs();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    return briefs.filter((brief) => {
      const matchesQuery =
        !query.trim() ||
        brief.title.toLowerCase().includes(query.trim().toLowerCase()) ||
        brief.rawText.toLowerCase().includes(query.trim().toLowerCase());
      if (!matchesQuery) return false;

      if (statusFilter !== 'all') {
        const info = computeBriefStatus(brief);
        if (statusFilter === 'completed' && !info.isCompleted) return false;
        if (statusFilter === 'pending' && info.isCompleted) return false;
      }

      if (dateFilter !== 'all') {
        const updatedMs = new Date(brief.updatedAt || brief.createdAt).getTime();
        if (dateFilter === 'today') {
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          if (updatedMs < todayStart.getTime()) return false;
        } else if (dateFilter === '7d') {
          if (now - updatedMs > 7 * 24 * 60 * 60 * 1000) return false;
        } else if (dateFilter === '30d') {
          if (now - updatedMs > 30 * 24 * 60 * 60 * 1000) return false;
        }
      }

      return true;
    });
  }, [briefs, query, statusFilter, dateFilter, computeBriefStatus]);

  const handleDuplicate = async (id) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const copy = await duplicateBrief(id);
      if (copy) toast.success('Brief duplicated');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || busyId) return;
    setBusyId(deleteTarget.id);
    try {
      await deleteBrief(deleteTarget.id);
      setDeleteTarget(null);
      toast.success('Brief deleted');
    } finally {
      setBusyId(null);
    }
  };

  const handleReExport = (brief) => {
    exportBriefToPdf(brief);
    toast.success('PDF exported');
  };

  return (
    <div className="animate-in">
      {showStepper && <StickyStepper currentStep="history" clickableFuture />}

      <div className="list-page__head">
        <div>
          <h1 className="list-page__title">{title}</h1>
          <p className="list-page__sub">{subtitle}</p>
        </div>

        <Link to="/brief/new" className="btn btn-primary">
          <Plus size={17} aria-hidden="true" />
          <span>Create New Brief</span>
        </Link>
      </div>

      <div className="list-controls">
        <div className="list-search">
          <Search size={16} className="list-search__icon" aria-hidden="true" />
          <label htmlFor="brief-search-input" className="sr-only">
            Search briefs by project name
          </label>
          <input
            id="brief-search-input"
            type="search"
            className="list-search__input"
            placeholder="Search by project name or request text..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <label htmlFor="brief-date-filter" className="sr-only">
          Filter by date
        </label>
        <select
          id="brief-date-filter"
          className="list-filter"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>

        <label htmlFor="brief-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="brief-status-filter"
          className="list-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="pending">Has pending questions</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {isLoadingBriefs && briefs.length === 0 ? (
        <BriefLoadingSkeleton lines={4} />
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center' }}>
          <h2>{briefs.length === 0 ? 'No briefs saved yet' : 'No matching briefs'}</h2>
          <p style={{ color: 'var(--text-muted)', margin: '8px auto 20px', maxWidth: 420 }}>
            {briefs.length === 0
              ? 'Start by pasting a client request or loading the sample e-commerce prompt.'
              : 'Try adjusting your search keywords, date range, or status filter.'}
          </p>
          {briefs.length === 0 ? (
            <Link to="/brief/new" className="btn btn-primary">
              Create New Brief
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
                setDateFilter('all');
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="brief-cards">
          {filtered.map((brief) => {
            const info = computeBriefStatus(brief);
            return (
              <article key={brief.id} className="card brief-item">
                <div className="brief-item__info">
                  <h2 className="brief-item__title">{brief.title}</h2>
                  <p className="brief-item__preview">{brief.rawText}</p>
                  <div className="brief-item__meta">
                    <StatusBadge
                      status={info.isCompleted ? 'confirmed' : 'pending'}
                      customLabel={
                        info.isCompleted
                          ? 'Completed'
                          : `${info.pendingCount} pending question${info.pendingCount === 1 ? '' : 's'}`
                      }
                    />
                    <span>Completeness guide: {brief.analysis?.completeness?.percentage ?? 0}%</span>
                    <span>
                      Updated{' '}
                      {new Date(brief.updatedAt || brief.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="brief-item__actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(`/brief/${brief.id}/analyze`)}
                  >
                    <ExternalLink size={14} /> Open
                  </button>
                  {!info.isCompleted && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => navigate(`/brief/${brief.id}/clarify`)}
                    >
                      <MessageSquareMore size={14} /> Clarify
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(`/brief/${brief.id}/export`)}
                  >
                    <FileEdit size={14} /> Edit Brief
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleReExport(brief)}
                  >
                    <Download size={14} /> PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busyId === brief.id}
                    onClick={() => handleDuplicate(brief.id)}
                  >
                    <Copy size={14} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busyId === brief.id}
                    onClick={() => setDeleteTarget(brief)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this brief?"
        message={`"${deleteTarget?.title}" will be permanently removed.`}
        confirmLabel="Delete brief"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
