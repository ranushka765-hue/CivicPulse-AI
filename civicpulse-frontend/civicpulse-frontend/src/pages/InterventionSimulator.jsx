import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ConsoleLayout from '../components/ConsoleLayout.jsx';
import DataState from '../components/DataState.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { atRisk, isOpen } from '../lib/format.js';

/** Flatten a nested response object into [path, value] rows so ANY real response can be shown faithfully. */
function flatten(obj, prefix = '') {
  return Object.entries(obj || {}).flatMap(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) return flatten(v, `${prefix}${k}.`);
    return [[`${prefix}${k}`, Array.isArray(v) ? JSON.stringify(v) : String(v)]];
  });
}

function ScenarioCard({ s }) {
  const title = s.label || s.scenario || s.id || 'Scenario';
  const rows = flatten(s).filter(([k]) => !['label', 'scenario', 'id'].includes(k));
  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
      <h3 className="font-title text-title-md text-light-primary">{title}</h3>
      <dl className="divide-y divide-light-outline-variant">
        {rows.map(([k, v]) => (
          <div key={k} className="py-1.5 flex items-start justify-between gap-gutter-md">
            <dt className="font-label text-label-sm text-light-on-surface-variant break-all">{k}</dt>
            <dd className="font-mono text-mono-sm text-light-on-surface text-right break-all">{v}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

export default function InterventionSimulator() {
  const [sp, setSp] = useSearchParams();
  const selected = sp.get('complaint') || '';
  const [run, setRun] = useState({ status: 'idle', data: null, error: null });

  const queue = useApi((s) => api.listComplaints({ limit: 200 }, s), []);
  const open = queue.data ? queue.data.items.filter(isOpen) : [];
  const flagged = new Set(queue.data ? atRisk(queue.data.items).map((c) => c.complaint_id) : []);
  const options = [...open].sort((a, b) => Number(flagged.has(b.complaint_id)) - Number(flagged.has(a.complaint_id)));

  async function simulate() {
    if (!selected) return;
    setRun({ status: 'loading', data: null, error: null });
    try {
      const data = await api.simulateIntervention({ complaint_id: selected });
      setRun({ status: 'ready', data, error: null });
    } catch (error) {
      setRun({ status: 'error', data: null, error });
    }
  }

  const missingEndpoint = run.error && (run.error.status === 404 || run.error.status === 405) && run.error.detail === 'Not Found';
  const scenarios = run.data && (Array.isArray(run.data.scenarios) ? run.data.scenarios : run.data.scenarios ? Object.values(run.data.scenarios) : null);

  return (
    <ConsoleLayout
      title="Intervention Simulator"
      subtitle={selected ? `Comparing intervention options for ${selected}` : 'Compare intervention options for an open complaint'}
      actions={
        <Link to="/ai-intelligence" className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded border border-light-outline-variant text-light-primary hover:bg-light-surface-container-low">
          <span className="font-label text-label-md">Back to AI Centre</span>
        </Link>
      }
    >
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-start gap-gutter-sm text-light-on-surface-variant">
          <Icon name="info" size={20} className="mt-0.5 text-light-tertiary" />
          <p className="font-body text-body-md">
            Compares four options — keep the current assignment, reassign to an available team, coordinate a multi-department response, or escalate to a supervisor.
            Results come only from <span className="font-mono text-mono-sm">POST /api/interventions/simulate</span>. Scenario figures are simulation estimates under stated assumptions, not ML predictions, and nothing is applied without human approval.
          </p>
        </div>

        <DataState loading={queue.loading} error={queue.error} onRetry={queue.reload} empty={queue.data && options.length === 0} emptyText="There are no open complaints to simulate." rows={1}>
          <div className="flex flex-col sm:flex-row gap-gutter-md sm:items-end">
            <label className="flex-1 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Open complaint (flagged at-risk first)</span>
              <select
                value={selected}
                onChange={(e) => { setSp(e.target.value ? { complaint: e.target.value } : {}, { replace: true }); setRun({ status: 'idle', data: null, error: null }); }}
                className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-tertiary focus:outline-none"
              >
                <option value="">Select a complaint…</option>
                {options.map((c) => (
                  <option key={c.complaint_id} value={c.complaint_id}>
                    {flagged.has(c.complaint_id) ? '⚠ ' : ''}{c.complaint_id} — {c.title.slice(0, 60)} ({c.ward})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={simulate}
              disabled={!selected || run.status === 'loading'}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-tertiary text-light-on-tertiary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change"
            >
              {run.status === 'loading' ? <span className="cp-spinner" /> : <Icon name="bolt" />}
              <span className="font-label text-label-lg">{run.status === 'loading' ? 'Simulating…' : 'Run simulation'}</span>
            </button>
          </div>
        </DataState>
      </section>

      {run.status === 'error' && (
        missingEndpoint ? (
          <div className="flex items-start gap-gutter-sm p-gutter-md rounded-md bg-warning-container text-on-warning-container" role="alert">
            <Icon name="construction" size={20} className="mt-0.5" />
            <div className="flex flex-col gap-1">
              <span className="font-title text-title-md">Simulation endpoint not available</span>
              <span className="font-body text-body-md">
                This backend does not expose <span className="font-mono text-mono-sm">/api/interventions/simulate</span> yet. No scenario numbers are shown because none were computed.
              </span>
            </div>
          </div>
        ) : (
          <DataState error={run.error} onRetry={simulate} />
        )
      )}

      {run.status === 'ready' && (
        <>
          {run.data.disclaimer && (
            <p className="font-body text-body-md text-light-on-surface-variant p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant">{run.data.disclaimer}</p>
          )}
          {scenarios ? (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-start">
              {scenarios.map((s, i) => <ScenarioCard key={s.scenario || s.id || i} s={s} />)}
            </section>
          ) : (
            <ScenarioCard s={{ label: 'Simulation response', ...run.data }} />
          )}
          <p className="font-body text-body-md text-light-on-surface-variant">
            Applying an escalation or reassignment requires human approval through the backend approval workflow; this screen does not apply anything.
          </p>
        </>
      )}
    </ConsoleLayout>
  );
}
