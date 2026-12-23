# CDO 2 Cycles Careers & HR Careers Portal

MERN stack: **M**ongoDB + **E**xpress + **R**eact (Vite) + **N**ode.

```
client/   React + Vite app (dev server on :5173, proxies /api to :5000)
server/   Express + Mongoose API (:5000)
```

## Setup

1. Install MongoDB locally, or create a free MongoDB Atlas cluster.
2. `npm run install:all`
3. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI`, two different
   long random JWT secrets, and the `ADMIN_*` values. On startup the server
   creates the HR account in the `admins` collection if it does not exist yet.
   Set `BOOTSTRAP_ADMIN=false` to disable this. Existing passwords are never
   overwritten.
4. `npm run dev` — runs the API and client together.

Open http://localhost:5173. API health check: http://localhost:5000/api/health.
The API needs MongoDB at startup and will exit with a clear error if it cannot
connect.

The HR Careers Portal lives at http://localhost:5173/admin/login. Only accounts in the
`admins` collection can sign in.

## Docker (production)

The production image builds the Vite client and runs Express as a single service.
Express serves the built client and the `/api/*` routes on the same origin. MongoDB
is external (provide your own MongoDB/Atlas URI).

1. Copy `server/.env.docker.example` to `server/.env` and fill in real values.
   - `MONGODB_URI` must point at your external MongoDB/Atlas instance.
   - `CLIENT_ORIGIN` must be the public browser origin (e.g. `https://careers.example.com`).
   - Set strong, distinct `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (32+ chars).
   - Set a strong `ADMIN_PASSWORD` (10+ chars, at least one letter and one number).
     The first Sudo account is only created when none exists yet.
2. Build and start:

   ```sh
   docker compose up --build -d
   ```

3. Open http://localhost:5000. API health check: http://localhost:5000/api/health.

Notes:
- Uploaded resumes/documents/profile photos are stored in MongoDB GridFS (bucket `uploads`), so the container needs no upload volume.
- The container runs as a non-root user. Do not bake `.env` secrets into the image.
- The app port is bound to `127.0.0.1` on purpose. Put Nginx/Caddy/Traefik with TLS in front and set `TRUST_PROXY=1` so Express only trusts that proxy's `X-Forwarded-For`. Never expose port 5000 directly: clients could spoof their IP and bypass rate limits.
- If deployed behind TLS termination/reverse proxy, `CLIENT_ORIGIN` should be the HTTPS origin.

## Sample jobs

With MongoDB running, seed a few motorcycle-dealership roles:

```
npm run seed --prefix server
```

The seed is idempotent: jobs whose titles already exist are skipped. HR staff
accounts are bootstrapped from `ADMIN_*` on server startup.

## Data models

| Collection | Purpose |
| ---------- | ------- |
| `users` | Applicant accounts (profile, credentials, contact details). |
| `admins` | HR staff accounts (Sudo, RST Admin, RST Staff), invite and email-change state. |
| `applications` | Job applications, status, HR timeline, GridFS file ids and review state. |
| `jobs` | Posted roles with department, location, type, status and `postedBy`. |
| `examattempts` | Server-graded exam attempts, answers, scores and review/retake state. |
| `referrals` | Applicant-submitted referrals with consent and rate-limited submission history. |

Notifications are not stored as a separate collection; the API derives them from
recent application, exam, job and staff activity.
Large list endpoints return a bounded page plus `total`, `page`, `limit`, and
`pages` metadata; pass `page` and `limit` query parameters to browse further.

Applicant data is personal data (Philippine Data Privacy Act): password hashes
are excluded from queries and JSON, uploads are validated by type and size and
stored in MongoDB GridFS, HR routes require an authenticated staff account, and
applying requires consent.
Exam answers are graded on the server; correct answers are only exposed through
HR review endpoints.

## API

All errors are `{ "message": "..." }`. Writes that require authentication use
`Authorization: Bearer <accessToken>`; `client/src/api.js` is an axios wrapper
that handles tokens, refresh and downloads.

Access tokens last 15 minutes and are kept in browser memory only. The refresh
token is an httpOnly, SameSite=Lax cookie, tracked by a hash on the account and
rotated on every refresh. Access tokens are bound to that server-tracked session,
so logout revokes access immediately. Password changes/resets and staff
deactivation invalidate all sessions for the account. Up to 10 browser sessions
are retained per account; logging in on an 11th device evicts the oldest session.

Access levels: **public** (no token), **cookie** (refresh cookie, no Bearer
token), **auth** (any signed-in account), **self/owner** (the account or
application owner, or staff), **staff** (any active HR account: Sudo, RST Admin
or RST Staff), **manager** (Sudo or RST Admin only).

### Health

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/health` | Health check | public |

### Auth

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| POST | `/api/auth/register` | Applicant sign-up; access token + refresh cookie | public |
| POST | `/api/auth/login` | Sign in (applicant or HR); access token + refresh cookie | public |
| POST | `/api/auth/refresh` | Get a new access token from the refresh cookie | cookie |
| POST | `/api/auth/logout` | Clear the refresh cookie | public |
| GET | `/api/auth/me` | Current account | auth |
| GET | `/api/auth/invite/:token` | Read a staff invite token | public |
| POST | `/api/auth/invite/accept` | Accept a staff invite | public |
| POST | `/api/auth/email/confirm` | Confirm a staff email change | public |
| POST | `/api/auth/forgot-password` | Request a password reset link | public |
| GET | `/api/auth/reset-password/:token` | Check a password reset token | public |
| POST | `/api/auth/reset-password` | Reset a password with a token | public |

### Users / applicants

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/users?page=1&limit=50` | List applicant accounts (paginated; max 100 per page) | staff |
| GET | `/api/users/:id` | Get an applicant profile | self/staff |
| PATCH / PUT | `/api/users/:id` | Update an applicant profile | self/staff |
| PATCH / PUT | `/api/users/:id/credentials` | Update applicant credentials | self/staff |
| GET | `/api/users/:id/photo` | Get a profile photo | self/staff |
| POST | `/api/users/:id/photo` | Upload a profile photo | self/staff |
| PATCH | `/api/users/:id/status` | Set applicant account status | manager |
| DELETE | `/api/users/:id` | Delete an applicant account | self/staff |

### Jobs

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/jobs?status=open\|closed` | List jobs with `applicantCount` | public |
| GET | `/api/jobs/:id` | Get a job | public |
| POST | `/api/jobs` | Create a job | manager |
| PATCH / PUT | `/api/jobs/:id` | Update a job | manager |
| DELETE | `/api/jobs/:id` | Delete a job (applications remain as history) | manager |

### Applications

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| POST | `/api/applications` | Apply (multipart, optional résumé + attachments) | public / optional auth |
| GET | `/api/applications/mine` | Current applicant’s applications | auth |
| POST | `/api/applications/mine/:id/files` | Add documents to the applicant’s own application | auth |
| PATCH | `/api/applications/mine/:id/position` | Update the applicant’s applied position | auth |
| GET | `/api/applications?status=&q=&job=&page=1&limit=50` | List applications + `counts` and pagination metadata (max 100 per page) | staff |
| GET | `/api/applications/:id` | Get one application | staff |
| PATCH / PUT | `/api/applications/:id` | Append an HR note | staff |
| POST | `/api/applications/:id/status` | Change status after confirming staff password; records a timeline entry | staff |
| DELETE | `/api/applications/:id` | Delete application and its files | manager |
| GET | `/api/applications/:id/resume` | Download résumé | owner/staff |
| GET | `/api/applications/:id/resume/preview` | Inline résumé preview | owner/staff |
| GET | `/api/applications/:id/files/:index` | Download attachment | owner/staff |
| GET | `/api/applications/:id/files/:index/preview` | Inline attachment preview | owner/staff |

`POST /api/applications` accepts `firstName`, `lastName`, `username`, `email`,
`phone`, `position`, `job` (optional job id), `note`, `consent`, optional
`source`, and up to four files (`resume` plus `additionalFiles`). Files must be
PDF, DOC or DOCX and at most `MAX_UPLOAD_SIZE_MB` (default 5 MB). They are
stored in MongoDB GridFS (bucket `uploads`) and only served through the
authenticated download/preview routes.

### Exams

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/exams/applications/:id` | Get the applicant exam state | applicant owner |
| POST | `/api/exams/applications/:id/start` | Start an exam attempt | applicant owner |
| POST | `/api/exams/applications/:id/submit` | Submit an exam attempt for server grading | applicant owner |
| POST | `/api/exams/applications/:id/approve-credentials` | Approve credentials for exam eligibility | staff |
| POST | `/api/exams/applications/:id/allow-exam` | Allow exam access | staff |
| GET | `/api/exams/applications/:id/credentials-review` | Get credential review details | staff |
| GET | `/api/exams/applications/:id/attempts` | List attempts for an application | staff |
| GET | `/api/exams/attempts?page=1&limit=50` | List exam attempts + summary counts (paginated; max 100 per page) | manager |
| GET | `/api/exams/attempts/:id/review` | Review an attempt with answer sheet | staff |
| POST | `/api/exams/attempts/:id/grant-retake` | Grant a retake | staff |

### HR, search, notifications and referrals

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/admins/me` | Current staff account | staff |
| PATCH | `/api/admins/me` | Update current staff account | staff |
| POST | `/api/admins/me/password` | Change current staff password | staff |
| POST | `/api/admins/me/email` | Request a staff email change | staff |
| GET | `/api/admins?page=1&limit=50` | List HR accounts (paginated; max 100 per page) | staff |
| GET | `/api/admins/:id` | Get an HR account | staff |
| POST | `/api/admins/invite` | Invite a staff account | manager |
| PATCH | `/api/admins/:id` | Update a staff account | manager |
| POST | `/api/admins/:id/resend-invite` | Resend a staff invite | manager |
| DELETE | `/api/admins/:id/invite` | Revoke a staff invite | manager |
| GET | `/api/search/people?q=` | Search applicants/employees by name (staff group for managers only; 2+ characters) | staff |
| GET | `/api/notifications` | List derived HR notifications (last 14 days) | staff |
| GET | `/api/notifications/summary` | Notification summary/counts | staff |
| POST | `/api/notifications/read` | Mark notifications as read | staff |
| GET | `/api/statistics?period=1m\|3m\|6m` | Hiring KPIs, funnel and weekly totals (default `6m`) | staff |
| POST | `/api/referrals` | Create an applicant referral | auth |

## Current product notes

- The careers, apply, login, applicant dashboard, HR, exam review and statistics
  pages are wired to the API.
- HR notifications are derived from recent activity and surfaced through the
  notification bell and notifications page.
- Exam question sets are server-owned and attempts are graded by the API; the
  current question bank still contains placeholder content in
  `server/data/exams.json` and should be replaced with role-specific questions
  before using exam results for hiring decisions.
