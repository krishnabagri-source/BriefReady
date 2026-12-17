import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BotMessageSquare,
  CheckCircle2,
  ClipboardList,
  Database,
  FileDown,
  Layers,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useBriefs } from '../context/BriefContext';
import './LandingPage.css';

const WORKFLOW_CARDS = [
  {
    step: '01',
    title: 'Paste Raw Client Input',
    desc: 'Capture the client’s original email or chat message verbatim—never overwritten or distorted.',
  },
  {
    step: '02',
    title: 'Structured AI Analysis',
    desc: 'Separate Confirmed facts from Unclear phrasing, Missing details, Hidden Requirements, Dependencies, and Assumptions.',
  },
  {
    step: '03',
    title: 'Interactive Clarification & AI Chat',
    desc: 'Use quick-select Q&A cards or the Clarification Assistant chat to resolve ambiguities while unanswered items stay Pending.',
  },
  {
    step: '04',
    title: 'Deliverables, History & Export',
    desc: 'Approve deliverables, track revision history in MongoDB or local device storage, and export a 14-section A4 PDF.',
  },
];

export function LandingPage() {
  const { isDark, toggleTheme } = useTheme();
  const { storageStatus, stats } = useBriefs();

  return (
    <div className="landing-shell">
      <header className="landing-nav">
        <div className="landing-nav__inner">
          <Link to="/" aria-label="BriefReady Home">
            <BrandLogo />
          </Link>

          <nav className="landing-nav__actions" aria-label="Landing navigation">
            <span className="landing-status-pill" title="Current persistence mode">
              <Database size={14} aria-hidden="true" />
              <span>{storageStatus}</span>
            </span>

            <button
              type="button"
              className="topbar__theme-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <Link to="/dashboard" className="btn btn-secondary btn-sm">
              Open Workspace
            </Link>
            <Link to="/brief/new" className="btn btn-primary btn-sm">
              Start New Brief
            </Link>
          </nav>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero__copy">
            <span className="landing-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <span>Plan Better. Build Smarter.</span>
            </span>
            <h1 className="landing-hero__title">
              Turn vague client requests into clear, approved project briefs.
            </h1>
            <p className="landing-hero__sub">
              BriefReady preserves your client&apos;s exact wording, exposes hidden requirements,
              dependencies, and scope risks, guides interactive clarification chat, and keeps every
              unanswered detail honestly marked <strong>Pending</strong>.
            </p>

            <div className="landing-hero__ctas">
              <Link to="/brief/new" className="btn btn-primary">
                <span>Create New Brief</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/brief/new?sample=1" className="btn btn-secondary">
                <Sparkles size={16} aria-hidden="true" />
                <span>Try Sample Request</span>
              </Link>
              <Link to="/dashboard" className="btn btn-navy">
                <span>Open Dashboard{stats.totalBriefs > 0 ? ` (${stats.totalBriefs})` : ''}</span>
              </Link>
            </div>
          </div>

          <aside className="card landing-preview" aria-label="BriefReady workflow preview">
            <div className="landing-preview__head">
              <span className="landing-preview__title">Zero Auto-Assumptions Guarantee</span>
              <span className="status-badge status-badge--confirmed">Human-in-the-loop</span>
            </div>

            <div className="landing-preview__sample">
              &ldquo;Build a modern e-commerce website with user login, payments and an admin dashboard.&rdquo;
            </div>

            <div className="landing-preview__rows">
              <div className="landing-preview__row">
                <CheckCircle2 size={16} color="var(--status-confirmed-text)" aria-hidden="true" />
                <span>
                  <strong>4 Confirmed</strong> with verbatim source quotes
                </span>
              </div>
              <div className="landing-preview__row">
                <ShieldAlert size={16} color="var(--status-unclear-text)" aria-hidden="true" />
                <span>
                  <strong>Hidden Requirements &amp; Dependencies</strong> surfaced before quoting
                </span>
              </div>
              <div className="landing-preview__row">
                <BotMessageSquare size={16} color="var(--gold-700)" aria-hidden="true" />
                <span>
                  <strong>AI Clarification Chat</strong> stages answers for your explicit approval
                </span>
              </div>
              <div className="landing-preview__row">
                <FileDown size={16} color="var(--text-secondary)" aria-hidden="true" />
                <span>
                  <strong>14-Section Brief &amp; A4 PDF</strong> with saved revision history
                </span>
              </div>
            </div>
          </aside>
        </section>

        <section className="landing-pillars" aria-label="Core capabilities">
          <article className="card landing-pillar">
            <div className="landing-pillar__icon">
              <Layers size={20} aria-hidden="true" />
            </div>
            <h2>Enhanced AI Intelligence</h2>
            <p>
              Extracts confirmed scope, flags subjective wording, identifies hidden technical
              requirements and dependencies, and separates unconfirmed assumptions for human review.
            </p>
          </article>

          <article className="card landing-pillar">
            <div className="landing-pillar__icon">
              <BotMessageSquare size={20} aria-hidden="true" />
            </div>
            <h2>AI Clarification Chatbot</h2>
            <p>
              Ask why requirements are risky, get suggested follow-ups, and turn confirmed client
              replies into brief updates with one click—never guessing missing answers.
            </p>
          </article>

          <article className="card landing-pillar">
            <div className="landing-pillar__icon">
              <ClipboardList size={20} aria-hidden="true" />
            </div>
            <h2>Persistence &amp; Revision History</h2>
            <p>
              Saves briefs, clarification answers, and revision snapshots to MongoDB when configured
              with automatic device-local fallback so work is never lost on refresh.
            </p>
          </article>
        </section>

        <section className="landing-steps" aria-label="How BriefReady works">
          <div className="landing-steps__head">
            <h2>How BriefReady Works</h2>
            <p>Designed for agencies, freelancers, and product engineers before writing a single line of code.</p>
          </div>
          <div className="landing-steps__grid">
            {WORKFLOW_CARDS.map((item) => (
              <div key={item.step} className="card landing-step-card">
                <span className="landing-step-card__num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <span>BriefReady — Clarity before code.</span>
        <div className="landing-footer__links">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/brief/new">New Brief</Link>
          <Link to="/history">History</Link>
          <Link to="/settings">Settings</Link>
        </div>
      </footer>
    </div>
  );
}
