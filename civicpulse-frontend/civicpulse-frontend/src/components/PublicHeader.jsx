import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';

const link = ({ isActive }) =>
  `font-label text-label-lg transition-colors duration-state-change ${
    isActive ? 'text-on-navy border-b-2 border-teal-accent pb-1' : 'text-on-navy-muted hover:text-on-navy'
  }`;

/** Top navigation for public pages (Stitch "Matched with LandingPage" header). */
export default function PublicHeader() {
  return (
    <header className="bg-navy text-on-navy border-b border-navy-border sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-gutter-lg py-4 flex items-center justify-between gap-gutter-md">
        {/* Plain <a>: "/" is the existing landing page and is owned by the host app. */}
        <a href="/" className="flex items-center gap-gutter-sm">
          <div className="w-9 h-9 rounded bg-teal-accent/20 border border-teal-accent/40 flex items-center justify-center text-teal-accent">
            <Icon name="hub" size={20} />
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-on-navy">CivicPulse AI</span>
            <span className="font-label text-label-sm text-teal-accent">Predict. Prioritize. Resolve.</span>
          </div>
        </a>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-lg">
          <a href="/" className="font-label text-label-lg text-on-navy-muted hover:text-on-navy transition-colors duration-state-change">Overview</a>
          <NavLink to="/citizen-portal" className={link}>Citizen Portal</NavLink>
          <NavLink to="/admin-dashboard" className={link}>Command Centre</NavLink>
          <NavLink to="/analytics" className={link}>Analytics</NavLink>
        </nav>

        <Link
          to="/admin-dashboard"
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-tertiary text-light-on-tertiary hover:bg-electric-accent transition-colors duration-state-change shrink-0"
        >
          <span className="font-label text-label-md whitespace-nowrap">Command</span>
          <Icon name="arrow_forward" size={16} />
        </Link>
      </div>
    </header>
  );
}
