import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import Pill from './Pill.jsx';
import DataState from './DataState.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { dateTime, days, pct, priorityTone, riskTone, statusTone } from '../lib/format.js';

const STATUS_OPTIONS = ['Pending', 'In Progress', 'Escalated', 'Resolved'];

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-gutter-md py-2">
      <span className="font-label text-label-md text-light-on-surface-variant shrink-0">{label}</span>
      <span className="font-body text-body-md text-light-on-surface text-right">{children}</span>
    </div>
  );
}

/** Slide-over with the full complaint, AI recommendations and human approval of escalations. */
export default function ComplaintDrawer({ id, onClose, onChanged }) {
  const detail = useApi((s) => api.getComplaint(id, s), [id]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [nextStatus, setNextStatus] = useState('');

  const c = detail.data;
  useEffect(() => {
    if (c) setNextStatus(c.status);
  }, [c]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function run(body, okMessage) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api.patchComplaint(id, body); // only report success once the backend accepted it
      setNotice(okMessage);
      detail.reload();
      onChanged();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="cp-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="cp-drawer bg-light-surface-container-lowest border-l border-light-outline-variant shadow-xl flex flex-col" role="dialog" aria-label={`Complaint ${id}`}>
        <header className="px-gutter-lg py-4 border-b border-light-outline-variant flex items-center justify-between gap-gutter-md sticky top-0 bg-light-surface-container-lowest z-10">
          <div className="flex flex-col min-w-0">
            <span className="font-mono text-mono-md text-light-primary tabular-nums">{id}</span>
            <span className="font-title text-title-md text-light-primary truncate">{c ? c.title : 'Loading…'}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 inline-flex items-center justify-center rounded border border-light-outline-variant text-light-primary shrink-0">
            <Icon name="close" size={20} />
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          <DataState loading={detail.loading} error={detail.error} onRetry={detail.reload} rows={5}>
            {c && (
              <>
                <div className="flex flex-wrap gap-gutter-xs">
                  <Pill tone={statusTone(c.status)}>{c.status}</Pill>
                  <Pill tone={priorityTone(c.priority)}>{c.priority} priority</Pill>
                  {c.risk_level && <Pill tone={riskTone(c.risk_level)}>{c.risk_level} risk · {pct(c.sla_probability)}</Pill>}
                  {c.is_synthetic && <Pill tone="neutral">synthetic record</Pill>}
                </div>

                <p className="font-body text-body-md text-light-on-surface">{c.description}</p>

                <div className="divide-y divide-light-outline-variant border-y border-light-outline-variant">
                  <Row label="Category">{c.category}</Row>
                  <Row label="Department">{c.department}</Row>
                  <Row label="Ward / Location">{c.ward} — {c.location}</Row>
                  <Row label="Open for">{days(c.days_open)} (assumed SLA {c.sla_days} d)</Row>
                  <Row label="Assignment delay">{days(c.assignment_delay_days)}</Row>
                  <Row label="Department backlog">{c.department_backlog ?? '—'}</Row>
                  <Row label="Registered">{dateTime(c.created_at)}</Row>
                  {c.citizen_name && <Row label="Citizen (staff only)">{c.citizen_name}</Row>}
                </div>

                {(notice || actionError) && (
                  <div
                    role={actionError ? 'alert' : 'status'}
                    className={`p-gutter-md rounded-md font-body text-body-md ${actionError ? 'bg-light-error-container text-light-on-error-container' : 'bg-success-container text-on-success-container'}`}
                  >
                    {actionError || notice}
                  </div>
                )}

                <section className="flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-primary">Update status</h3>
                  <div className="flex gap-gutter-sm">
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="flex-1 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-md">
                      {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={busy || nextStatus === c.status}
                      onClick={() => run({ status: nextStatus }, `Status updated to ${nextStatus}.`)}
                      className="px-gutter-md py-2 rounded bg-light-tertiary text-light-on-tertiary font-label text-label-md disabled:opacity-50"
                    >
                      Update
                    </button>
                  </div>
                </section>

                <section className="flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-primary">AI recommendations</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">Recommendations only — nothing is applied until a person approves it.</p>
                  {c.analysis.recommendations.map((r) => (
                    <div key={r.action} className="p-gutter-md rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-lg text-light-primary">{r.action}</span>
                        <Pill tone={r.urgency === 'high' ? 'error' : r.urgency === 'medium' ? 'warning' : 'neutral'}>{r.urgency}</Pill>
                      </div>
                      <span className="font-body text-body-md text-light-on-surface-variant">{r.why}</span>
                    </div>
                  ))}
                </section>

                <section className="flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-primary">Escalations awaiting a decision</h3>
                  {c.escalations.length === 0 ? (
                    <p className="font-body text-body-md text-light-on-surface-variant">No escalations recorded for this complaint.</p>
                  ) : (
                    c.escalations.map((e) => (
                      <div key={e.id} className="p-gutter-md rounded border border-light-outline-variant flex flex-col gap-gutter-sm">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="font-label text-label-lg text-light-primary">{e.action}</span>
                          <Pill tone={e.state === 'Approved' ? 'success' : e.state === 'Dismissed' ? 'neutral' : 'warning'}>{e.state}</Pill>
                        </div>
                        <span className="font-body text-body-md text-light-on-surface-variant">{e.reason}</span>
                        {e.state === 'Recommended' && (
                          <div className="flex gap-gutter-sm">
                            <button type="button" disabled={busy} onClick={() => run({ escalation_id: e.id, escalation_decision: 'Approved' }, 'Escalation approved by you.')} className="px-gutter-md py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-md disabled:opacity-50">
                              Approve
                            </button>
                            <button type="button" disabled={busy} onClick={() => run({ escalation_id: e.id, escalation_decision: 'Dismissed' }, 'Escalation dismissed.')} className="px-gutter-md py-1.5 rounded border border-light-outline-variant text-light-primary font-label text-label-md disabled:opacity-50">
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </section>

                <section className="flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-light-primary">History</h3>
                  {c.history.length === 0 ? (
                    <p className="font-body text-body-md text-light-on-surface-variant">No history recorded.</p>
                  ) : (
                    <ol className="flex flex-col gap-gutter-xs">
                      {c.history.map((h, i) => (
                        <li key={i} className="font-body text-body-md text-light-on-surface-variant">
                          <span className="font-mono text-mono-sm text-light-outline">{dateTime(h.changed_at)}</span>{' '}
                          {h.field}: {h.old_value ? `${h.old_value} → ` : ''}{h.new_value}{h.note ? ` — ${h.note}` : ''}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            )}
          </DataState>
        </div>
      </aside>
    </>
  );
}
