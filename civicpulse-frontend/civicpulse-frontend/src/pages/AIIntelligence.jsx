import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import ConsoleLayout from '../components/ConsoleLayout.jsx';
import DataState from '../components/DataState.jsx';
import Pill from '../components/Pill.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { atRisk, pct, riskTone } from '../lib/format.js';

/** Explainability bars from the backend's occlusion explanation (analysis.sla.factors). */
function FactorBars({ factors }) {
  const maxAbs = Math.max(0.001, ...factors.map((f) => Math.abs(f.impact)));
  return (
    <div className="flex flex-col gap-gutter-sm bg-light-surface-container-low p-gutter-md rounded border border-light-outline-variant">
      <span className="font-label text-label-md text-light-primary">Why the model rates this ticket as it does</span>
      <div className="flex flex-col gap-2">
        {factors.map((f) => {
          const up = f.impact > 0;
          return (
            <div key={f.factor} className="flex items-center gap-gutter-sm">
              <span className="font-body text-body-md text-light-on-surface w-44 shrink-0">{f.factor}</span>
              <div className="cp-meter flex-1" title={`Value ${f.value} vs typical ${f.typical}`}>
                <span className={up ? 'bg-light-error' : 'bg-light-secondary'} style={{ width: `${(Math.abs(f.impact) / maxAbs) * 100}%` }} />
              </div>
              <span className={`font-mono text-mono-sm tabular-nums w-16 text-right ${up ? 'text-light-error' : 'text-light-secondary'}`}>
                {up ? '+' : ''}{Math.round(f.impact * 100)} pts
              </span>
            </div>
          );
        })}
      </div>
      <span className="font-body text-body-md text-light-on-surface-variant">
        Each bar shows how many percentage points this factor moves the estimated breach probability versus a typical complaint (occlusion method).
      </span>
    </div>
  );
}

export default function AIIntelligence() {
  const queue = useApi((s) => api.listComplaints({ limit: 200 }, s), []);
  const wards = useApi((s) => api.wards(s), []);
  const top = useMemo(() => (queue.data ? atRisk(queue.data.items).slice(0, 3) : []), [queue.data]);
  const topKey = top.map((c) => c.complaint_id).join(',');
  const details = useApi(
    (s) => Promise.all(top.map((c) => api.getComplaint(c.complaint_id, s))),
    [topKey],
  );

  const loading = queue.loading || details.loading;
  const error = queue.error || details.error;
  const clusters = wards.data ? wards.data.recurring_clusters.slice(0, 5) : [];

  return (
    <ConsoleLayout title="AI Intelligence Centre" subtitle="SLA risk estimates, recurring clusters and explainability">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-light-primary">Highest SLA Risk Right Now</h2>
            <span className="font-mono text-mono-sm text-light-tertiary text-right">RANDOM FOREST · SYNTHETIC-TRAINED · EXPERIMENTAL</span>
          </div>

          <DataState
            loading={loading}
            error={error}
            onRetry={() => { queue.reload(); details.reload(); }}
            empty={queue.data && top.length === 0}
            emptyText="No open complaints are currently flagged as high risk or overdue."
            rows={4}
          >
            {details.data && details.data.map((c) => (
              <article key={c.complaint_id} className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
                <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">{c.complaint_id}</span>
                    <h3 className="font-title text-title-md text-light-primary">{c.title} — {c.ward}</h3>
                  </div>
                  <Pill tone={riskTone(c.analysis.sla.risk_level)} mono>{pct(c.analysis.sla.probability)} breach risk</Pill>
                </header>

                <FactorBars factors={c.analysis.sla.factors} />

                {c.analysis.priority.reasons.length > 0 && (
                  <ul className="flex flex-wrap gap-gutter-xs">
                    {c.analysis.priority.reasons.map((r) => (
                      <li key={r} className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">{r}</li>
                    ))}
                  </ul>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
                  <span className="font-body text-body-md text-light-secondary">Suggested: {c.analysis.recommendations[0].action}</span>
                  <Link to={`/intervention-simulator?complaint=${encodeURIComponent(c.complaint_id)}`} className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-tertiary text-light-on-tertiary hover:bg-light-primary-container transition-colors duration-state-change">
                    <span className="font-label text-label-md">Test in Simulator</span>
                  </Link>
                </footer>
              </article>
            ))}
          </DataState>
        </section>

        <section className="lg:col-span-5 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-primary">Recurring Clusters & Cascading Risk</h2>

          <DataState
            loading={wards.loading}
            error={wards.error}
            onRetry={wards.reload}
            empty={wards.data && clusters.length === 0}
            emptyText="No recurring clusters (3+ open reports at one location) right now."
            rows={3}
          >
            {clusters.map((k, i) => (
              <article
                key={`${k.ward}-${k.category}-${k.location}`}
                className={
                  i === 0
                    ? 'bg-navy text-on-navy border border-navy-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm'
                }
              >
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <Icon name="hub" size={20} className={i === 0 ? 'text-teal-accent' : 'text-light-tertiary'} />
                    <h3 className={`font-title text-title-md ${i === 0 ? 'text-on-navy' : 'text-light-primary'}`}>{k.ward} · {k.category}</h3>
                  </div>
                  <span className={`font-mono text-mono-sm px-2 py-0.5 rounded-full tabular-nums ${i === 0 ? 'bg-teal-accent/20 text-teal-accent' : 'bg-warning-container text-on-warning-container'}`}>
                    {k.open_reports} OPEN
                  </span>
                </header>
                <p className={`font-body text-body-md ${i === 0 ? 'text-on-navy-muted' : 'text-light-on-surface-variant'}`}>
                  {k.open_reports} open reports ({k.high_priority} high priority) at “{k.location}”. Same ward, category and location — a suspected recurring issue, not a confirmed single incident.
                </p>
              </article>
            ))}
          </DataState>

          <article className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm text-light-primary">
              <Icon name="account_tree" size={20} />
              <h3 className="font-title text-title-md">Possible Cascading Impacts</h3>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Cascading-impact estimates are not provided by the current backend API, so none are shown. This panel will populate once the incident-intelligence endpoints are available. No placeholder figures are displayed.
            </p>
          </article>
        </section>
      </div>
    </ConsoleLayout>
  );
}
