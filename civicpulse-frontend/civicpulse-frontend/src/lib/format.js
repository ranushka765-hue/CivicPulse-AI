export const OPEN_STATUSES = ['Pending', 'In Progress', 'Escalated'];

export function pct(p) {
  return p === null || p === undefined || Number.isNaN(Number(p)) ? '—' : `${Math.round(Number(p) * 100)}%`;
}

export function num(n) {
  return n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN');
}

export function days(d) {
  return d === null || d === undefined ? '—' : `${Number(d).toFixed(1)} d`;
}

export function shortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function dateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Pill tone for a status / priority / risk value. */
export function statusTone(status) {
  return { Escalated: 'info', 'In Progress': 'warning', Pending: 'neutral', Resolved: 'success' }[status] || 'neutral';
}
export function priorityTone(priority) {
  return { High: 'error', Medium: 'warning', Low: 'neutral' }[priority] || 'neutral';
}
export function riskTone(level) {
  return { High: 'error', Moderate: 'warning', Low: 'success' }[level] || 'neutral';
}

export function isOpen(c) {
  return OPEN_STATUSES.includes(c.status);
}

/** Open complaints that are model-High-risk or already past the (assumed) SLA - mirrors the backend's own definition. */
export function atRisk(items) {
  return items
    .filter((c) => isOpen(c) && (c.risk_level === 'High' || c.days_open > c.sla_days))
    .sort((a, b) => (b.sla_probability ?? 0) - (a.sla_probability ?? 0) || b.days_open - a.days_open);
}
