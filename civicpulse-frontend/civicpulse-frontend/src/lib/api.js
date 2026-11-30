/**
 * CivicPulse API client. Talks ONLY to the real FastAPI backend.
 * Base URL comes from VITE_API_BASE_URL (see .env.example). No mock data, no silent fallbacks:
 * every failure is surfaced to the caller as an ApiError.
 */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null, fieldErrors = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }
}

/** Turn FastAPI's `detail` (string | pydantic error list) into a message + per-field errors. */
function parseDetail(detail, status) {
  if (typeof detail === 'string') return { message: detail, fieldErrors: {} };
  if (Array.isArray(detail)) {
    const fieldErrors = {};
    const parts = detail.map((d) => {
      const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : null;
      const msg = String(d.msg || 'Invalid value').replace(/^Value error, /, '');
      if (field && typeof field === 'string' && !(field in fieldErrors)) fieldErrors[field] = msg;
      return field ? `${field}: ${msg}` : msg;
    });
    return { message: parts.join(' • '), fieldErrors };
  }
  return { message: `Request failed (HTTP ${status})`, fieldErrors: {} };
}

function qs(params) {
  const sp = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

async function request(path, { method = 'GET', body, params, signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}${qs(params)}`, {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    throw new ApiError(
      `Cannot reach the backend at ${API_BASE}. Is it running, and is CORS enabled for this origin?`,
      { status: 0 },
    );
  }
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const { message, fieldErrors } = parseDetail(payload && payload.detail, res.status);
    throw new ApiError(message, { status: res.status, detail: payload && payload.detail, fieldErrors });
  }
  return payload;
}

export const api = {
  health: (signal) => request('/api/health', { signal }),
  meta: (signal) => request('/api/meta', { signal }),
  wards: (signal) => request('/api/wards', { signal }),
  dashboard: (signal) => request('/api/dashboard', { signal }),
  analytics: (signal) => request('/api/analytics', { signal }),
  listComplaints: (params, signal) => request('/api/complaints', { params, signal }),
  getComplaint: (id, signal) => request(`/api/complaints/${encodeURIComponent(id)}`, { signal }),
  createComplaint: (body) => request('/api/complaints', { method: 'POST', body }),
  analyze: (body, signal) => request('/api/analyze', { method: 'POST', body, signal }),
  patchComplaint: (id, body) => request(`/api/complaints/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  /** Planned endpoint (Civic Incident Intelligence Engine). May not exist on the current backend. */
  simulateIntervention: (body, signal) => request('/api/interventions/simulate', { method: 'POST', body, signal }),
};
