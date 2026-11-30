import { Link } from 'react-router-dom';
import ConsoleLayout from '../components/ConsoleLayout.jsx';
import DataState from '../components/DataState.jsx';
import Kpi from '../components/Kpi.jsx';
import Pill from '../components/Pill.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { atRisk, days, num, pct, riskTone } from '../lib/format.js';

const share = (part, total) => (total ? `${((part / total) * 100).toFixed(1)}% of total` : '—');

export default function AdminDashboard() {
  const dash = useApi((s) => api.dashboard(s), []);
  const queue = useApi((s) => api.listComplaints({ limit: 200 }, s), []);
  const wards = useApi((s) => api.wards(s), []);

  const t = dash.data && dash.data.totals;
  const watch = queue.data ? atRisk(queue.data.items).slice(0, 6) : [];
  const cluster = wards.data && wards.data.recurring_clusters[0];
  const maxDept = dash.data ? Math.max(1, ...dash.data.department_workload.map((d) => d.value)) : 1;

  return (
    <ConsoleLayout
      title="Admin Command Dashboard"
      subtitle={t ? `Live from the CivicPulse API · ${num(t.total)} complaints on record` : 'Live from the CivicPulse API'}
    >
      <section aria-label="Key municipal metrics">
        <DataState loading={dash.loading} error={dash.error} onRetry={dash.reload} rows={2}>
          {t && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                <Kpi label="Total Complaints" value={num(t.total)} icon="inbox" sub={`${Math.round(dash.data.data_notice.synthetic_share * 100)}% of records are synthetic`} />
                <Kpi label="Pending" value={num(t.pending)} icon="pending_actions" tone="tertiary" sub={share(t.pending, t.total)} />
                <Kpi label="Resolved" value={num(t.resolved)} icon="check_circle" tone="success" valueTone="text-success" sub={share(t.resolved, t.total)} />
                <Kpi label="Escalated" value={num(t.escalated)} icon="trending_up" tone="warning" valueTone="text-warning" sub={`${share(t.escalated, t.total)} · status = Escalated`} />
                <Kpi label="High-Priority (open)" value={num(t.high_priority_open)} icon="priority_high" tone="tertiary" sub="Open complaints marked High priority" />
                <Kpi dark label="Potential SLA Breaches" value={num(t.potential_sla_breaches)} icon="warning" sub="Open and High model risk, or already past the assumed SLA" />
              </div>
              <p className="mt-gutter-sm font-body text-body-md text-light-on-surface-variant">{dash.data.data_notice.text}</p>
            </>
          )}
        </DataState>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-4 border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col">
              <h2 className="font-title text-title-md text-light-primary">SLA Breach Watchlist</h2>
              <span className="font-body text-body-md text-light-on-surface-variant">
                Open complaints with High model risk or past the assumed SLA (from the 200 most recent)
              </span>
            </div>
            <Link to="/complaint-management?status=Pending" className="text-light-tertiary hover:underline font-label text-label-md shrink-0">
              View queue →
            </Link>
          </div>
          <div className="p-gutter-md">
            <DataState
              loading={queue.loading}
              error={queue.error}
              onRetry={queue.reload}
              empty={queue.data && watch.length === 0}
              emptyText="No open complaints currently flagged as at-risk."
            >
              <div className="overflow-x-auto">
                <table className="cp-table w-full border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      {['ID', 'Ward & Grievance', 'Breach Prob.', 'Age / SLA', 'Action'].map((h) => (
                        <th key={h} scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {watch.map((c) => (
                      <tr key={c.complaint_id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-primary tabular-nums">{c.complaint_id}</td>
                        <td className="px-gutter-md py-3.5">
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface">{c.title}</span>
                            <span className="font-body text-body-md text-light-on-surface-variant">{c.ward} • {c.category}</span>
                          </div>
                        </td>
                        <td className="px-gutter-md py-3.5"><Pill tone={riskTone(c.risk_level)} mono>{pct(c.sla_probability)}</Pill></td>
                        <td className="px-gutter-md py-3.5 font-mono text-mono-md tabular-nums">
                          <span className={c.days_open > c.sla_days ? 'text-light-error' : 'text-light-on-surface'}>{days(c.days_open)}</span>
                          <span className="text-light-outline"> / {c.sla_days} d</span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <Link to={`/intervention-simulator?complaint=${encodeURIComponent(c.complaint_id)}`} className="text-light-tertiary hover:underline font-label text-label-md">Simulate</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DataState>
          </div>
        </section>

        <section className="lg:col-span-4 bg-navy text-on-navy border border-navy-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-teal-accent">Recurring-Issue Cluster</span>
            <Icon name="hub" size={18} className="text-teal-accent" />
          </div>
          <DataState loading={wards.loading} error={wards.error} onRetry={wards.reload} empty={wards.data && !cluster} emptyText="No recurring clusters (3+ open reports at one location) right now." rows={2}>
            {cluster && (
              <>
                <h2 className="font-headline text-headline-sm text-on-navy">{cluster.ward} · {cluster.category}</h2>
                <p className="font-body text-body-md text-on-navy-muted">
                  {cluster.open_reports} open reports ({cluster.high_priority} high priority) at “{cluster.location}”. Same ward, category and location.
                </p>
                <div className="pt-gutter-sm border-t border-navy-border">
                  <Link to="/ai-intelligence" className="inline-flex items-center gap-1 text-teal-accent hover:underline font-label text-label-md">Inspect clusters & explainability →</Link>
                </div>
              </>
            )}
          </DataState>
        </section>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-primary">Open Workload by Department</h2>
          <DataState loading={dash.loading} error={dash.error} onRetry={dash.reload} empty={dash.data && dash.data.department_workload.length === 0} emptyText="No open complaints.">
            {dash.data && (
              <div className="flex flex-col gap-gutter-md">
                {dash.data.department_workload.map((d) => (
                  <div key={d.name} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-light-on-surface">{d.name}</span>
                      <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">{num(d.value)} open</span>
                    </div>
                    <div className="cp-meter"><span className="bg-light-tertiary" style={{ width: `${(d.value / maxDept) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </DataState>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-primary">Complaints by Category</h2>
          <DataState loading={dash.loading} error={dash.error} onRetry={dash.reload} empty={dash.data && dash.data.by_category.length === 0} emptyText="No complaints yet.">
            {dash.data && (
              <div className="flex flex-col gap-gutter-md">
                {dash.data.by_category.map((c) => (
                  <div key={c.name} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-light-on-surface">{c.name}</span>
                      <span className="font-mono text-mono-sm text-light-secondary tabular-nums">{num(c.value)}</span>
                    </div>
                    <div className="cp-meter"><span className="bg-light-secondary" style={{ width: `${(c.value / Math.max(1, dash.data.by_category[0].value)) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </DataState>
        </div>
      </section>
    </ConsoleLayout>
  );
}
