import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicHeader from '../components/PublicHeader.jsx';
import Icon from '../components/Icon.jsx';
import Pill from '../components/Pill.jsx';
import DataState from '../components/DataState.jsx';
import { api } from '../lib/api.js';
import { useApi } from '../hooks/useApi.js';
import { pct, statusTone } from '../lib/format.js';
import '../styles/components.css';
import './CitizenPortal.css';

const INITIAL = { title: '', category: '', ward: '', location: '', description: '', citizen_name: '' };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const clean = (v) => (v || '').split(/\s+/).filter(Boolean).join(' ');

/** Mirrors backend schemas.ComplaintCreate so users get instant feedback; the server remains the authority. */
function validate(f) {
  const e = {};
  const title = clean(f.title);
  const description = clean(f.description);
  const location = clean(f.location);
  if (title.length < 5 || title.length > 150) e.title = 'Title must be 5–150 characters.';
  if (!f.ward) e.ward = 'Select a ward.';
  if (location.length < 3 || location.length > 200) e.location = 'Location must be 3–200 characters.';
  if (description.length < 15 || description.length > 2000) e.description = 'Description must be 15–2000 characters.';
  if (clean(f.citizen_name).length > 80) e.citizen_name = 'Name must be at most 80 characters.';
  return e;
}

const inputBase =
  'w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-tertiary focus:ring-2 focus:ring-electric-accent/20 focus:outline-none transition-colors duration-state-change';

function Field({ label, error, hint, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-md text-light-on-surface">{label}</span>
      {children}
      {error ? (
        <span className="cp-field-error font-label text-label-md" role="alert">{error}</span>
      ) : (
        hint && <span className="font-body text-body-md text-light-on-surface-variant">{hint}</span>
      )}
    </label>
  );
}

function TriagePreview({ preview }) {
  if (preview.status === 'idle') {
    return (
      <p className="font-body text-body-md text-on-navy-muted">
        Choose a ward and describe the issue (at least 15 characters). CivicPulse AI will preview the predicted priority and SLA risk here.
      </p>
    );
  }
  if (preview.status === 'loading') {
    return (
      <div className="flex items-center gap-gutter-sm text-teal-accent" role="status">
        <span className="cp-spinner" />
        <span className="font-label text-label-md">Analysing…</span>
      </div>
    );
  }
  if (preview.status === 'error') {
    return <p className="font-body text-body-md text-light-error-container" role="alert">Preview unavailable: {preview.message}</p>;
  }
  const d = preview.data;
  return (
    <>
      <div className="grid grid-cols-2 gap-gutter-md">
        <div className="p-gutter-md rounded bg-navy-elevated border border-navy-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-navy-muted">Predicted Priority</span>
          <span className="font-headline text-headline-sm text-teal-accent">{d.priority.applied}</span>
        </div>
        <div className="p-gutter-md rounded bg-navy-elevated border border-navy-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-navy-muted">Assumed SLA Window</span>
          <span className="font-headline text-headline-sm text-on-navy tabular-nums">{d.sla.sla_days} days</span>
        </div>
        <div className="p-gutter-md rounded bg-navy-elevated border border-navy-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-navy-muted">Est. SLA Breach Risk</span>
          <span className="font-headline text-headline-sm text-on-navy tabular-nums">
            {pct(d.sla.probability)} <span className="font-label text-label-sm text-teal-accent">{d.sla.risk_level}</span>
          </span>
        </div>
        <div className="p-gutter-md rounded bg-navy-elevated border border-navy-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-navy-muted">Routed To</span>
          <span className="font-label text-label-lg text-on-navy">{d.classification.department}</span>
        </div>
      </div>

      <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-navy-border">
        <span className="font-label text-label-md text-on-navy">Detected Risk Signals</span>
        <div className="flex flex-wrap gap-gutter-xs">
          <span className="px-2.5 py-1 rounded-full bg-navy-elevated border border-navy-border text-on-navy font-label text-label-sm">
            Category: {d.classification.category} ({pct(d.classification.confidence)})
          </span>
          <span className="px-2.5 py-1 rounded-full bg-navy-elevated border border-navy-border text-on-navy font-label text-label-sm">
            Similar reports: {d.duplicates.related_count} ({d.duplicates.same_ward_count} in this ward)
          </span>
          {d.duplicates.recurring && (
            <span className="px-2.5 py-1 rounded-full bg-navy-elevated border border-navy-border text-teal-accent font-label text-label-sm">Recurring issue pattern</span>
          )}
          {d.priority.reasons.map((r) => (
            <span key={r} className="px-2.5 py-1 rounded-full bg-navy-elevated border border-navy-border text-teal-accent font-label text-label-sm">{r}</span>
          ))}
        </div>
        <p className="font-body text-body-md text-on-navy-muted">{d.disclaimer}</p>
      </div>
    </>
  );
}

export default function CitizenPortal() {
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState({ status: 'idle' });
  const [photo, setPhoto] = useState(null); // { name, url } - local preview only
  const [photoError, setPhotoError] = useState(null);
  const confirmRef = useRef(null);

  const meta = useApi((s) => api.meta(s), []);
  const wards = useApi((s) => api.wards(s), []);
  const recent = useApi(
    (s) => (form.ward ? api.listComplaints({ ward: form.ward, limit: 4 }, s) : Promise.resolve(null)),
    [form.ward],
  );

  const set = (name) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => (er[name] ? { ...er, [name]: undefined } : er));
  };

  // Live AI triage preview via the real POST /api/analyze (debounced, abortable).
  useEffect(() => {
    const description = clean(form.description);
    if (!form.ward || description.length < 15 || description.length > 2000) {
      setPreview({ status: 'idle' });
      return undefined;
    }
    const ctrl = new AbortController();
    setPreview({ status: 'loading' });
    const t = setTimeout(() => {
      api
        .analyze(
          { description, ward: form.ward, location: clean(form.location) || undefined, category: form.category || undefined },
          ctrl.signal,
        )
        .then((data) => setPreview({ status: 'ready', data }))
        .catch((err) => {
          if (err.name !== 'AbortError') setPreview({ status: 'error', message: err.message });
        });
    }, 600);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [form.description, form.ward, form.location, form.category]);

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  function onPhoto(e) {
    const file = e.target.files && e.target.files[0];
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) return setPhotoError('Please choose an image file.');
    if (file.size > MAX_PHOTO_BYTES) return setPhotoError('Image must be 5 MB or smaller.');
    setPhoto({ name: file.name, url: URL.createObjectURL(file) });
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSubmitError(null);
    setResult(null);
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const payload = {
      title: clean(form.title),
      description: clean(form.description),
      ward: form.ward,
      location: clean(form.location),
    };
    if (form.category) payload.category = form.category;
    if (clean(form.citizen_name)) payload.citizen_name = clean(form.citizen_name);

    setSubmitting(true);
    try {
      const res = await api.createComplaint(payload); // success is shown only if the backend returns 201
      setResult(res);
      setForm(INITIAL);
      setPhoto(null);
      recent.reload();
      setTimeout(() => confirmRef.current && confirmRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const catalogReady = meta.data && wards.data;
  const catalogError = meta.error || wards.error;

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-gutter-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md mb-gutter-xl">
          <div className="flex flex-col gap-1">
            <div className="inline-flex items-center gap-gutter-xs text-light-tertiary">
              <Icon name="edit_location_alt" />
              <span className="font-label text-label-md">Bhubaneswar Citizen Grievance Intake</span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-primary">Report a Civic Issue</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Submit a complaint with ward and location details. CivicPulse AI estimates priority and SLA risk automatically.
            </p>
          </div>
          <div className="inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-light-surface-container border border-light-outline-variant self-start">
            <Icon name="science" size={16} className="text-light-secondary" />
            <span className="font-label text-label-sm text-light-on-surface-variant">Prototype · synthetic ward data</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl shadow-sm">
            {catalogError && (
              <div className="mb-gutter-lg">
                <DataState error={catalogError} onRetry={() => { meta.reload(); wards.reload(); }} />
              </div>
            )}

            <form className="flex flex-col gap-gutter-lg" onSubmit={onSubmit} noValidate>
              <Field label="Complaint Title" error={errors.title}>
                <input
                  type="text"
                  value={form.title}
                  onChange={set('title')}
                  placeholder="e.g., Waterlogging near Rupali Square"
                  maxLength={150}
                  className={`${inputBase} ${errors.title ? 'cp-input-error' : ''}`}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <Field label="Issue Category" hint="Leave on automatic and the AI will classify it.">
                  <select value={form.category} onChange={set('category')} className={inputBase} disabled={!meta.data}>
                    <option value="">Let AI classify (recommended)</option>
                    {meta.data && meta.data.categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>

                <Field label="Ward" error={errors.ward}>
                  <select value={form.ward} onChange={set('ward')} className={`${inputBase} ${errors.ward ? 'cp-input-error' : ''}`} disabled={!wards.data}>
                    <option value="">{wards.loading ? 'Loading wards…' : 'Select ward'}</option>
                    {wards.data && wards.data.wards.map((w) => <option key={w.ward} value={w.ward}>{w.ward}</option>)}
                  </select>
                </Field>
              </div>

              <Field label="Landmark / Street Location" error={errors.location}>
                <div className="relative flex items-center">
                  <Icon name="location_on" className="text-light-outline absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={form.location}
                    onChange={set('location')}
                    placeholder="Enter nearest landmark or street"
                    maxLength={200}
                    className={`${inputBase} pl-10 ${errors.location ? 'cp-input-error' : ''}`}
                  />
                </div>
              </Field>

              <Field
                label="Detailed Description"
                error={errors.description}
                hint={`${clean(form.description).length}/2000 characters (minimum 15)`}
              >
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={set('description')}
                  placeholder="Describe severity, duration, and any safety hazards..."
                  maxLength={2000}
                  className={`${inputBase} ${errors.description ? 'cp-input-error' : ''}`}
                />
              </Field>

              <Field label="Your Name (optional)" error={errors.citizen_name} hint="Visible to municipal staff only; never shown in public lists.">
                <input type="text" value={form.citizen_name} onChange={set('citizen_name')} maxLength={80} className={`${inputBase} ${errors.citizen_name ? 'cp-input-error' : ''}`} />
              </Field>

              <div className="flex flex-col gap-2">
                <span className="font-label text-label-md text-light-on-surface">Photo Evidence (preview only)</span>
                <div className="cp-upload rounded-md p-gutter-md bg-light-surface-container-low flex flex-col sm:flex-row items-center gap-gutter-md">
                  {photo ? (
                    <img src={photo.url} alt="Selected evidence preview" className="cp-upload-preview rounded border border-light-outline-variant shrink-0" />
                  ) : (
                    <div className="cp-upload-empty shrink-0"><Icon name="add_photo_alternate" size={32} /></div>
                  )}
                  <div className="flex-1 flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-light-primary">{photo ? photo.name : 'No photo selected'}</span>
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      The current backend has no image-upload endpoint, so the photo is only previewed in your browser and is not submitted.
                    </span>
                    {photoError && <span className="cp-field-error font-label text-label-md" role="alert">{photoError}</span>}
                    <label className="inline-flex items-center gap-gutter-xs self-start mt-1 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-primary hover:bg-light-surface-container cursor-pointer transition-colors duration-state-change">
                      <Icon name="upload_file" size={16} />
                      <span className="font-label text-label-md">{photo ? 'Replace Photo' : 'Choose Photo'}</span>
                      <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
                    </label>
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="flex items-start gap-gutter-sm p-gutter-md rounded-md bg-light-error-container text-light-on-error-container" role="alert">
                  <Icon name="error" size={20} className="mt-0.5" />
                  <div className="flex flex-col gap-1">
                    <span className="font-title text-title-md">Complaint was not submitted</span>
                    <span className="font-body text-body-md">{submitError}</span>
                  </div>
                </div>
              )}

              <div className="pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md border-t border-light-outline-variant">
                <span className="font-body text-body-md text-light-on-surface-variant">Analysed by the CivicPulse SLA triage engine on submission</span>
                <button
                  type="submit"
                  disabled={submitting || !catalogReady}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-tertiary text-light-on-tertiary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-accent transition-colors duration-state-change disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting ? <span className="cp-spinner" /> : <Icon name="send" />}
                  <span className="font-label text-label-lg">{submitting ? 'Submitting…' : 'Submit Grievance'}</span>
                </button>
              </div>
            </form>

            {result && (
              <div ref={confirmRef} className="mt-gutter-lg p-gutter-md rounded-md bg-success-container text-on-success-container border border-success/30 flex items-start justify-between gap-gutter-md" role="status">
                <div className="flex items-start gap-gutter-sm">
                  <Icon name="check_circle" size={20} className="mt-0.5" />
                  <div className="flex flex-col gap-1">
                    <span className="font-title text-title-md">Complaint registered — {result.complaint_id}</span>
                    <span className="font-body text-body-md">
                      Routed to {result.complaint.department} · {result.complaint.priority} priority · estimated SLA breach risk{' '}
                      {pct(result.complaint.sla_probability)} ({result.complaint.risk_level}, experimental estimate).
                    </span>
                    <span className="font-body text-body-md">Keep this ID to track your complaint.</span>
                  </div>
                </div>
                <Link to={`/complaint-management?q=${encodeURIComponent(result.complaint_id)}`} className="shrink-0 underline font-label text-label-md">
                  View in Queue
                </Link>
              </div>
            )}
          </section>

          <aside className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <article className="bg-navy text-on-navy border border-navy-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <Icon name="psychology" size={20} className="text-teal-accent" />
                  <h2 className="font-title text-title-md text-on-navy">Live AI Triage Preview</h2>
                </div>
                <span className="font-mono text-mono-sm px-2 py-0.5 rounded-full bg-teal-accent/20 text-teal-accent">PRE-SUBMIT</span>
              </header>
              <TriagePreview preview={preview} />
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h3 className="font-title text-title-md text-light-primary">
                {form.ward ? `Recent reports in ${form.ward}` : 'Recent reports'}
              </h3>
              {!form.ward ? (
                <p className="font-body text-body-md text-light-on-surface-variant">Select a ward to see its most recent complaints.</p>
              ) : (
                <DataState
                  loading={recent.loading}
                  error={recent.error}
                  onRetry={recent.reload}
                  empty={recent.data && recent.data.items.length === 0}
                  emptyText="No complaints recorded for this ward yet."
                  rows={2}
                >
                  <div className="divide-y divide-light-outline-variant">
                    {recent.data && recent.data.items.map((c) => (
                      <div key={c.complaint_id} className="py-3 flex items-center justify-between gap-gutter-sm">
                        <div className="flex flex-col min-w-0">
                          <span className="font-mono text-mono-md text-light-primary tabular-nums">{c.complaint_id}</span>
                          <span className="font-body text-body-md text-light-on-surface-variant truncate">{c.title}</span>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <Pill tone={statusTone(c.status)}>{c.status}</Pill>
                          {c.is_synthetic && <span className="font-label text-label-sm text-light-outline">synthetic</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </DataState>
              )}
            </article>
          </aside>
        </div>
      </main>
    </div>
  );
}
