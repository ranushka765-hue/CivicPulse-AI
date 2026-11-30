import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { num } from '../lib/format.js';
import '../styles/components.css';

const NAV = [
  { to: '/admin-dashboard', icon: 'dashboard', label: 'Admin Dashboard' },
  { to: '/complaint-management', icon: 'list_alt', label: 'Complaint Queue' },
  { to: '/ai-intelligence', icon: 'psychology', label: 'AI Intelligence' },
  { to: '/intervention-simulator', icon: 'tune', label: 'Intervention Simulator' },
  { to: '/analytics', icon: 'monitoring', label: 'Analytics & Wards' },
];

const navClass = ({ isActive }) =>
  `flex items-center gap-gutter-sm px-3 py-2.5 rounded transition-colors duration-state-change ${
    isActive
      ? 'bg-navy-elevated text-on-navy border border-navy-border'
      : 'text-on-navy-muted hover:bg-navy-elevated hover:text-on-navy border border-transparent'
  }`;

function ApiStatus() {
  const { data, error, loading } = useApi((signal) => api.health(signal), []);
  const tone = loading ? 'text-on-navy-muted' : error ? 'text-light-error-container' : 'text-teal-accent';
  return (
    <div className="p-gutter-md m-gutter-md rounded bg-navy-elevated border border-navy-border flex flex-col gap-1">
      <div className={`flex items-center gap-1.5 ${tone}`}>
        <Icon name={error ? 'cloud_off' : 'cloud_done'} size={16} />
        <span className="font-label text-label-sm">
          {loading ? 'Checking API…' : error ? 'API unreachable' : 'API connected'}
        </span>
      </div>
      <span className="font-body text-body-md text-on-navy-muted">
        {error ? error.message : data ? `${num(data.complaints)} complaints · ${data.note}` : ' '}
      </span>
    </div>
  );
}

/** Command Centre shell (sidebar + top bar) shared by all admin screens. */
export default function ConsoleLayout({ title, subtitle, actions, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen flex">
      {open && <div className="cp-scrim lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside
        data-open={open}
        className="cp-sidebar bg-navy text-on-navy border-r border-navy-border lg:sticky lg:top-0 lg:h-screen lg:flex flex-col justify-between shrink-0 flex"
      >
        <div className="flex flex-col">
          <div className="px-gutter-lg py-5 border-b border-navy-border flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded bg-teal-accent/20 border border-teal-accent/40 flex items-center justify-center text-teal-accent">
              <Icon name="hub" size={20} />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-navy">CivicPulse AI</span>
              <span className="font-label text-label-sm text-teal-accent">Bhubaneswar Command</span>
            </div>
          </div>

          <nav aria-label="Command Centre" className="p-gutter-md flex flex-col gap-1">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={navClass} onClick={() => setOpen(false)}>
                {({ isActive }) => (
                  <>
                    <Icon name={n.icon} className={isActive ? 'text-teal-accent' : ''} />
                    <span className="font-label text-label-lg">{n.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="px-gutter-md pt-gutter-md mt-gutter-sm border-t border-navy-border flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-navy-muted px-3 pb-1">Public Portals</span>
            <a href="/" className="flex items-center gap-gutter-sm px-3 py-2 rounded text-on-navy-muted hover:bg-navy-elevated hover:text-on-navy transition-colors duration-state-change">
              <Icon name="home" />
              <span className="font-label text-label-md">Landing Page</span>
            </a>
            <NavLink to="/citizen-portal" className="flex items-center gap-gutter-sm px-3 py-2 rounded text-on-navy-muted hover:bg-navy-elevated hover:text-on-navy transition-colors duration-state-change">
              <Icon name="add_comment" />
              <span className="font-label text-label-md">Citizen Portal</span>
            </NavLink>
          </div>
        </div>

        <ApiStatus />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant text-light-primary shrink-0"
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-title text-title-md text-light-primary truncate">{title}</h1>
              {subtitle && <span className="font-label text-label-sm text-light-on-surface-variant truncate">{subtitle}</span>}
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container border border-light-outline-variant">
              <Icon name="science" size={14} className="text-light-secondary" />
              <span className="font-label text-label-sm text-light-on-surface-variant">Prototype · synthetic data</span>
            </span>
            {actions || (
              <Link to="/intervention-simulator" className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-tertiary text-light-on-tertiary hover:bg-light-primary-container transition-colors duration-state-change">
                <Icon name="bolt" size={16} />
                <span className="font-label text-label-md">Simulate Intervention</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">{children}</main>
      </div>
    </div>
  );
}
