import assert from 'node:assert/strict';
import fs from 'node:fs';

// Importing server.js starts the API (and loads server/.env via config/env.js).
const { env } = await import('../config/env.js');
await import('../server.js');
const { Admin } = await import('../models/Admin.js');
const { uploadDir } = await import('../middleware/upload.js');

await new Promise((resolve) => setTimeout(resolve, 500));

const suffix = Date.now().toString(36);
const credentials = { username: `smoke-${suffix}`, password: 'SmokeTest!2026' };
const email = `smoke-${suffix}@example.com`;

await Admin.deleteOne({ username: credentials.username });
await Admin.create({
  firstName: 'Smoke',
  lastName: 'Admin',
  username: credentials.username,
  email,
  password: credentials.password,
});

const base = `http://localhost:${env.port}/api`;
let token = '';
let jobId = '';
let applicationId = '';

async function call(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${base}${path}`, { ...options, headers });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, response };
}

function check(name, result, expectedStatus) {
  assert.equal(result.status, expectedStatus, `${name}: ${JSON.stringify(result.body)}`);
  console.log(`ok  ${name} (${result.status})`);
  return result.body;
}

function applicationForm({ consent = true, filename = 'resume.pdf' } = {}) {
  const form = new FormData();
  form.set('firstName', 'Juan');
  form.set('lastName', 'Dela Cruz');
  form.set('email', 'juan@example.com');
  form.set('phone', '0917 123 4567');
  form.set('position', 'Service Mechanic');
  form.set('job', jobId);
  form.set('note', 'Experienced with Yamaha engines.');
  if (consent) form.set('consent', 'yes');
  form.set('resume', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), filename);
  return form;
}

try {
  check('health', await call('/health'), 200);

  const loginResult = await call('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const login = check('login', loginResult, 200);
  assert.equal(login.user.role, 'admin');
  token = login.accessToken;

  const cookie = loginResult.response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'login should set a refresh cookie');
  const refreshed = await call('/auth/refresh', { method: 'POST', headers: { Cookie: cookie } });
  check('refresh', refreshed, 200);
  assert.ok(refreshed.body.accessToken);

  check('me', await call('/auth/me'), 200);
  check('bad job id', await call('/jobs/not-an-id'), 404);

  const job = check('create job', await call('/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Service Mechanic',
      department: 'Service',
      location: 'Cagayan de Oro City',
      type: 'full-time',
      description: 'Diagnose and repair Yamaha motorcycles.',
      status: 'open',
    }),
  }), 201);
  jobId = job._id;

  const jobs = check('list jobs', await call('/jobs?status=open'), 200);
  const listedJob = jobs.find((item) => item._id === jobId);
  assert.ok(listedJob);
  assert.equal(listedJob.applicantCount, 0);

  const filesBefore = new Set(fs.readdirSync(uploadDir));
  check('apply without consent', await call('/applications', {
    method: 'POST',
    body: applicationForm({ consent: false }),
  }), 400);
  assert.deepEqual(
    fs.readdirSync(uploadDir).filter((name) => !filesBefore.has(name)),
    [],
    'a rejected application should not leave uploaded files behind'
  );

  check('reject unsupported file', await call('/applications', {
    method: 'POST',
    body: applicationForm({ filename: 'resume.txt' }),
  }), 400);

  const application = check('apply', await call('/applications', {
    method: 'POST',
    body: applicationForm(),
  }), 201);
  applicationId = application._id;

  const listed = check('list applications', await call('/applications'), 200);
  assert.ok(listed.applications.some((item) => item._id === applicationId));
  assert.ok(listed.counts.total >= 1);

  check('update status', await call(`/applications/${applicationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'In review', note: 'Checking credentials.' }),
  }), 200);

  const resume = await call(`/applications/${applicationId}/resume`);
  check('download resume', resume, 200);
  assert.match(resume.response.headers.get('content-disposition') || '', /filename/i);

  check('unauthorized write', await call('/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bad-token' },
    body: '{}',
  }), 401);

  check('delete application', await call(`/applications/${applicationId}`, { method: 'DELETE' }), 204);
  applicationId = '';
  check('delete job', await call(`/jobs/${jobId}`, { method: 'DELETE' }), 204);
  jobId = '';
  check('logout', await call('/auth/logout', { method: 'POST' }), 204);
  console.log('All smoke tests passed.');
} catch (error) {
  console.error('Smoke test failed:', error.message);
  process.exitCode = 1;
} finally {
  if (applicationId) await call(`/applications/${applicationId}`, { method: 'DELETE' });
  if (jobId) await call(`/jobs/${jobId}`, { method: 'DELETE' });
  await Admin.deleteOne({ username: credentials.username });
  setTimeout(() => process.exit(process.exitCode || 0), 100);
}
