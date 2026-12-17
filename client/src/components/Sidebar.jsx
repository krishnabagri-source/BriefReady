import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  FilePlus2,
  FolderKanban,
  Clock,
  Settings,
  CheckCircle2,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useBriefs } from '../context/BriefContext';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: Home, end: true },
  { to: '/brief/new', label: 'Create New Brief', Icon: FilePlus2 },
  { to: '/briefs', label: 'My Briefs', Icon: FolderKanban },
  { to: '/history', label: 'History', Icon: Clock },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({ isOpen, onClose }) {
  const { isDark, toggleTheme } = useTheme();
  const { storageStatus } = useBriefs();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar__top">
          <div className="sidebar__brand-row">
            <NavLink to="/" onClick={onClose} aria-label="BriefReady Home">
              <BrandLogo />
            </NavLink>
            <button
              type="button"
              className="sidebar__close-btn"
              onClick={onClose}
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="sidebar__nav">
            {NAV_ITEMS.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar__bottom">
          <div className="sidebar__theme-row">
            <span id="sidebar-darkmode-label">Dark Mode</span>
            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              aria-labelledby="sidebar-darkmode-label"
              className={`switch-pill ${isDark ? 'switch-pill--on' : ''}`}
              onClick={toggleTheme}
            >
              <span className="switch-pill__thumb" />
            </button>
          </div>

          <div className="sidebar__storage-pill" title="Data persistence status">
            <CheckCircle2 size={18} className="sidebar__storage-icon" aria-hidden="true" />
            <span>{storageStatus}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
