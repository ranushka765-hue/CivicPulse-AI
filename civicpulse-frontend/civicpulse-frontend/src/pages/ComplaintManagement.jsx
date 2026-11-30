import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ConsoleLayout from '../components/ConsoleLayout.jsx';
import ComplaintDrawer from '../components/ComplaintDrawer.jsx';
import DataState from '../components/DataState.jsx';
import Pill from '../components/Pill.jsx';
import Icon from '../components/Icon.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { days, num, pct, priorityTone, riskTone, statusTone } from '../lib/format.js';

const PAGE_SIZE = 25;
const selectClass =
  'w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-tertiary';

export default function ComplaintManagement() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const category = sp.get('category') || '';
  const ward = sp.get('ward') || '';
  const priority = sp.get('priority') || '';
  const status = sp.get('status') || '';
  const page = Math.max(0, parseInt(sp.get('page') || '0', 10) || 0);

  const [text, setText] = useState(q);
  const [selected, setSelected] = useState(null);

  function update(patch, keepPage = false) {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || (k === 'page' && Number(v) === 0)) next.delete(k);
      else next.set(k, String(v));
    });
    if (!keepPage && !('page' in patch)) next.delete('page');
    setSp(next, { replace: true });
  }

  // Debounce the free-text search so we do not hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      if (text !== q) update({ q: text });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => setText(q), [q]);

  const meta = useApi((s) => api.meta(s), []);
  const wards = useApi((s) => api.wards(s), []);
  const list = useApi(
    (s) => api.listComplaints({ q, category, ward, priority, status, limit: PAGE_SIZE, offset: page * PAGE_SIZE }, s),
    [q, category, ward, priority, status, page],
  );

  const total = list.data ? list.data.total : 0;
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  const hasFilters = Boolean(q || category || ward || priority || status);

  return (
    <ConsoleLayout title="Complaint Management Queue" subtitle="Search, filter, and triage municipal grievances">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end">
        <label className="md:col-span-4 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Search Grievances</span>
          <div className="relative flex items-center">
            <Icon name="search" className="text-light-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={100}
              placeholder="Search ID, title, description or location..."
              className="w-full pl-10 pr-3.5 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-tertiary focus:ring-2 focus:ring-electric-accent/20 focus:outline-none"
            />
          </div>
        </label>

        <label className="md:col-span-2 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Category</span>
          <select className={selectClass} value={category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All Categories</option>
            {meta.data && meta.data.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <label className="md:col-span-2 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Ward</span>
          <select className={selectClass} value={ward} onChange={(e) => update({ ward: e.target.value })}>
            <option value="">All Wards</option>
            {wards.data && wards.data.wards.map((w) => <option key={w.ward} value={w.ward}>{w.ward}</option>)}
          </select>
        </label>

        <label className="md:col-span-1 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Priority</span>
          <select className={selectClass} value={priority} onChange={(e) => update({ priority: e.target.value })}>
            <option value="">All</option>
            {['High', 'Medium', 'Low'].map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>

        <label className="md:col-span-2 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Status</span>
          <select className={selectClass} value={status} onChange={(e) => update({ status: e.target.value })}>
            <option value="">All Statuses</option>
            {['Pending', 'In Progress', 'Escalated', 'Resolved'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>

        <div className="md:col-span-1 flex justify-end">
          <button type="button" disabled={!hasFilters} onClick={() => { setText(''); setSp({}, { replace: true }); }} className="w-full py-2 px-3 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-50">
            <span className="font-label text-label-md">Reset</span>
          </button>
        </div>
      </section>

      {(meta.error || wards.error) && <DataState error={meta.error || wards.error} onRetry={() => { meta.reload(); wards.reload(); }} />}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        <div className="px-gutter-lg py-3.5 border-b border-light-outline-variant flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant" aria-live="polite">
            {list.data ? `Showing ${num(from)}–${num(to)} of ${num(total)} records` : 'Loading records…'}
          </span>
          <span className="font-mono text-mono-sm text-light-tertiary">NEWEST FIRST</span>
        </div>

        <div className="p-gutter-md">
          <DataState
            loading={list.loading}
            error={list.error}
            onRetry={list.reload}
            empty={list.data && list.data.items.length === 0}
            emptyText={hasFilters ? 'No complaints match these filters.' : 'No complaints recorded yet.'}
            rows={6}
          >
            <div className="overflow-x-auto">
              <table className="cp-table w-full border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    {['Grievance ID', 'Ward & Title', 'Department', 'Priority', 'SLA Risk', 'Status'].map((h) => (
                      <th key={h} scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {list.data && list.data.items.map((c) => (
                    <tr key={c.complaint_id} onClick={() => setSelected(c.complaint_id)} className="hover:bg-light-surface-container-low cursor-pointer">
                      <td className="px-gutter-md py-3.5">
                        <button type="button" onClick={() => setSelected(c.complaint_id)} className="font-mono text-mono-md text-light-primary tabular-nums hover:underline">
                          {c.complaint_id}
                        </button>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">{c.title}</span>
                          <span className="font-body text-body-md text-light-on-surface-variant">{c.ward}</span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface">{c.department}</td>
                      <td className="px-gutter-md py-3.5"><Pill tone={priorityTone(c.priority)}>{c.priority}</Pill></td>
                      <td className="px-gutter-md py-3.5">
                        {c.risk_level ? (
                          <Pill tone={riskTone(c.risk_level)} mono>{pct(c.sla_probability)} · {days(c.days_open)}/{c.sla_days}d</Pill>
                        ) : (
                          <span className="font-mono text-mono-md text-light-outline">— · {days(c.days_open)}</span>
                        )}
                      </td>
                      <td className="px-gutter-md py-3.5"><Pill tone={statusTone(c.status)}>{c.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-gutter-md flex items-center justify-between">
              <button type="button" disabled={page === 0} onClick={() => update({ page: page - 1 }, true)} className="px-gutter-md py-2 rounded border border-light-outline-variant text-light-primary font-label text-label-md disabled:opacity-50">
                ← Previous
              </button>
              <span className="font-label text-label-md text-light-on-surface-variant">Page {page + 1} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
              <button type="button" disabled={to >= total} onClick={() => update({ page: page + 1 }, true)} className="px-gutter-md py-2 rounded border border-light-outline-variant text-light-primary font-label text-label-md disabled:opacity-50">
                Next →
              </button>
            </div>
          </DataState>
        </div>
      </section>

      {selected && <ComplaintDrawer id={selected} onClose={() => setSelected(null)} onChanged={list.reload} />}
    </ConsoleLayout>
  );
}
