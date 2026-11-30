import ConsoleLayout from '../components/ConsoleLayout.jsx';
import DataState from '../components/DataState.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { num, shortDate } from '../lib/format.js';

/** Real 30-day registered-vs-resolved line chart (SVG, no chart library). */
function TrendChart({ trend }) {
  const W = 600, H = 200, L = 40, R = 580, T = 20, B = 140;
  const maxY = Math.max(1, ...trend.flatMap((d) => [d.registered, d.resolved]));
  const x = (i) => L + (i * (R - L)) / Math.max(1, trend.length - 1);
  const y = (v) => B - (v / maxY) * (B - T);
  const line = (key) => trend.map((d, i) => `${x(i)},${y(d[key])}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 overflow-visible" role="img" aria-label="Complaints registered and resolved per day over the last 30 days">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={L} y1={y(maxY * f)} x2={R} y2={y(maxY * f)} stroke="#C5C6CF" strokeDasharray={f === 0 ? undefined : '4 4'} strokeWidth="1" />
          <text x="6" y={y(maxY * f) + 4} fill="#75777F" fontSize="11" fontFamily="Spline Sans Mono">{Math.round(maxY * f)}</text>
        </g>
      ))}
      <polyline fill="none" stroke="#75777F" strokeWidth="2" strokeDasharray="5 4" points={line('resolved')} />
      <polyline fill="none" stroke="#0053DB" strokeWidth="3" points={line('registered')} />
      {trend.map((d, i) => (i % 7 === 0 || i === trend.length - 1) && (
        <text key={d.date} x={x(i) - 14} y="165" fill="#44474E" fontSize="11" fontFamily="Radio Canada Big">{shortDate(d.date)}</text>
      ))}
    </svg>
  );
}

function Meters({ rows, tone = 'bg-light-tertiary' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex flex-col gap-gutter-md">
      {rows.map((r) => (
        <div key={r.name} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface">{r.name}</span>
            <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">{num(r.value)}</span>
          </div>
          <div className="cp-meter"><span className={tone} style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function Analytics() {
  const an = useApi((s) => api.analytics(s), []);
  const wards = useApi((s) => api.wards(s), []);
  const topWards = wards.data ? [...wards.data.wards].sort((a, b) => b.open - a.open).slice(0, 6) : [];

  return (
    <ConsoleLayout title="Municipal Analytics & Ward Trends" subtitle="Department performance, ward distribution and risk — computed live from the API">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-col">
            <h2 className="font-title text-title-md text-light-primary">Daily Registrations vs Resolutions (30 days)</h2>
            <span className="font-body text-body-md text-light-on-surface-variant">Counted from complaint timestamps in the database</span>
          </header>
          <DataState loading={an.loading} error={an.error} onRetry={an.reload} rows={4}>
            {an.data && (
              <>
                <TrendChart trend={an.data.trend_30d} />
                <div className="flex items-center gap-gutter-lg pt-gutter-xs border-t border-light-outline-variant">
                  <div className="flex items-center gap-2"><span className="w-3 h-1 bg-light-tertiary inline-block" /><span className="font-label text-label-md text-light-on-surface">Registered</span></div>
                  <div className="flex items-center gap-2"><span className="w-3 h-1 bg-light-outline inline-block" /><span className="font-label text-label-md text-light-on-surface-variant">Resolved</span></div>
                </div>
              </>
            )}
          </DataState>
        </section>

        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-col">
            <h2 className="font-title text-title-md text-light-primary">Department Backlog Past Assumed SLA</h2>
            <span className="font-body text-body-md text-light-on-surface-variant">Share of each department’s open complaints already older than the assumed SLA</span>
          </header>
          <DataState loading={an.loading} error={an.error} onRetry={an.reload} empty={an.data && an.data.department_performance.length === 0} emptyText="No department data yet.">
            {an.data && (
              <div className="flex flex-col gap-gutter-md">
                {an.data.department_performance.map((d) => {
                  const share = d.open ? d.overdue_open / d.open : 0;
                  const tone = share > 0.5 ? 'bg-light-error' : share > 0.25 ? 'bg-warning' : 'bg-light-secondary';
                  return (
                    <div key={d.department} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-light-on-surface">{d.department}</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {d.overdue_open}/{d.open} overdue · avg {d.avg_resolution_days ?? '—'} d
                        </span>
                      </div>
                      <div className="cp-meter"><span className={tone} style={{ width: `${share * 100}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            )}
          </DataState>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-primary">SLA Risk Distribution (open complaints)</h2>
          <DataState loading={an.loading} error={an.error} onRetry={an.reload} empty={an.data && an.data.sla_risk_distribution.length === 0} emptyText="No open complaints.">
            {an.data && <Meters rows={an.data.sla_risk_distribution} tone="bg-light-error" />}
          </DataState>
        </section>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-primary">Resolution Time Pattern (resolved complaints)</h2>
          <DataState loading={an.loading} error={an.error} onRetry={an.reload}>
            {an.data && <Meters rows={an.data.resolution_pattern} tone="bg-light-secondary" />}
          </DataState>
        </section>
      </div>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header>
          <h2 className="font-title text-title-md text-light-primary">Busiest Wards (open complaints)</h2>
          <span className="font-body text-body-md text-light-on-surface-variant">{wards.data ? wards.data.note : 'Illustrative wards'}</span>
        </header>
        <DataState loading={wards.loading} error={wards.error} onRetry={wards.reload} empty={wards.data && topWards.length === 0} emptyText="No ward data.">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {topWards.map((w) => {
              const top = Object.entries(w.by_category).sort((a, b) => b[1] - a[1])[0];
              return (
                <div key={w.ward} className="p-gutter-md rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-light-primary">{w.ward}</span>
                    <span className="font-body text-body-md text-light-on-surface-variant truncate">
                      {top ? `Most: ${top[0]}` : 'No complaints'} · {w.high_risk_open} high-risk · risk index {w.risk_index}
                    </span>
                  </div>
                  <span className="font-headline text-headline-sm text-light-tertiary tabular-nums">{w.open}</span>
                </div>
              );
            })}
          </div>
        </DataState>
      </section>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
        <div className="px-gutter-lg py-4 border-b border-light-outline-variant"><h2 className="font-title text-title-md text-light-primary">Category Comparison</h2></div>
        <div className="p-gutter-md">
          <DataState loading={an.loading} error={an.error} onRetry={an.reload}>
            {an.data && (
              <div className="overflow-x-auto">
                <table className="cp-table w-full border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>{['Category', 'Total', 'Open', 'High priority open', 'Avg days open'].map((h) => (
                      <th key={h} className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {an.data.category_comparison.map((c) => (
                      <tr key={c.category}>
                        <td className="px-gutter-md py-3 font-label text-label-lg text-light-on-surface">{c.category}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums">{num(c.total)}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums">{num(c.open)}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums">{num(c.high_priority_open)}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums">{c.avg_days_open ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataState>
          {an.data && <p className="mt-gutter-sm font-body text-body-md text-light-on-surface-variant">{an.data.note}</p>}
        </div>
      </section>
    </ConsoleLayout>
  );
}
