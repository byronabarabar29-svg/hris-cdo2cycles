/*
 * Thin wrapper around the Express API. Access tokens live in localStorage;
 * the refresh token is an httpOnly cookie set by /api/auth/login.
 */
const TOKEN_KEY = 'cdo2cycles.accessToken';

export function getAccessToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be disabled (private mode); the in-memory session still works.
  }
}

export function clearAccessToken() {
  setAccessToken(null);
}

async function request(path, options = {}, allowRefresh = true) {
  const { body, headers, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const token = getAccessToken();

  const finalHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...rest,
    headers: finalHeaders,
    body,
  });

  if (res.status === 401 && allowRefresh && !path.startsWith('/auth/')) {
    const original = await res.json().catch(() => ({}));
    clearAccessToken();
    try {
      const refreshed = await request('/auth/refresh', { method: 'POST' }, false);
      setAccessToken(refreshed.accessToken);
      return request(path, options, false);
    } catch {
      throw new Error(original.message || 'Please sign in again.');
    }
  }

  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload.message || `Request failed (${res.status})`);
  }

  return res.status === 204 ? null : res.json();
}

const json = (value) => JSON.stringify(value);

// Downloads need the Bearer header, so a plain <a href> will not work.
async function download(path, fallbackName) {
  const token = getAccessToken();
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload.message || `Download failed (${res.status})`);
  }

  const disposition = res.headers.get('content-disposition') || '';
  const suggested = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = suggested || fallbackName;
  link.click();
  // Revoke on the next tick so the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const api = {
  // Auth and applicants
  register: (formData) => request('/auth/register', { method: 'POST', body: formData }),
  login: (credentials) =>
    request('/auth/login', {
      method: 'POST',
      body: json({
        identifier: credentials.identifier ?? credentials.username ?? credentials.email,
        username: credentials.username,
        email: credentials.email,
        password: credentials.password,
      }),
    }),
  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      clearAccessToken();
    }
  },
  me: () => request('/auth/me'),
  refresh: () => request('/auth/refresh', { method: 'POST' }),

  // Users
  listUsers: (params = '') => request(`/users${params}`),
  getUser: (id) => request(`/users/${id}`),
  updateUser: (id, patch) => request(`/users/${id}`, { method: 'PATCH', body: json(patch) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // Jobs
  listJobs: (params = '') => request(`/jobs${params}`),
  getJob: (id) => request(`/jobs/${id}`),
  createJob: (job) => request('/jobs', { method: 'POST', body: json(job) }),
  updateJob: (id, patch) => request(`/jobs/${id}`, { method: 'PATCH', body: json(patch) }),
  deleteJob: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),

  // Applications
  createApplication: (formData) => request('/applications', { method: 'POST', body: formData }),
  listApplications: (params = '') => request(`/applications${params}`),
  myApplications: () => request('/applications/mine'),
  getApplication: (id) => request(`/applications/${id}`),
  updateApplication: (id, patch) => request(`/applications/${id}`, { method: 'PATCH', body: json(patch) }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
  downloadResume: (id) => download(`/applications/${id}/resume`, 'resume'),
  downloadAttachment: (id, index) => download(`/applications/${id}/files/${index}`, `attachment-${index}`),

  // HR staff (also available under /employees)
  listAdmins: (params = '') => request(`/admins${params}`),
  getAdmin: (id) => request(`/admins/${id}`),
  createAdmin: (admin) => request('/admins', { method: 'POST', body: json(admin) }),
  updateAdmin: (id, patch) => request(`/admins/${id}`, { method: 'PATCH', body: json(patch) }),
  deleteAdmin: (id) => request(`/admins/${id}`, { method: 'DELETE' }),
};
