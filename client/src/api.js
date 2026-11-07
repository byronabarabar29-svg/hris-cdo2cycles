async function request(path, options) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  listJobs: () => request('/jobs'),
  createJob: (job) => request('/jobs', { method: 'POST', body: JSON.stringify(job) }),
  deleteJob: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),
};
