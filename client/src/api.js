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
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage can be disabled (private mode). The session still works for this page.
  }
}

export function clearAccessToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing to clear.
  }
}

async function request(path, options = {}) {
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

  if (res.status === 401) clearAccessToken();

  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload.message || `Request failed (${res.status})`);
  }

  return res.status === 204 ? null : res.json();
}

export const api = {
  register: (formData) =>
    request('/auth/register', { method: 'POST', body: formData }),
  login: (credentials) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: credentials.username,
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
  listUsers: () => request('/users'),
  listJobs: () => request('/jobs'),
  createJob: (job) => request('/jobs', { method: 'POST', body: JSON.stringify(job) }),
  deleteJob: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),
};
