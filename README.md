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
- Uploaded resumes/profile photos are stored in the `uploads` Docker volume mounted at `/app/server/uploads`.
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
| `users` | Applicant accounts (reserved for the applicant portal; not created by the current apply endpoint). |
| `admins` | HR staff accounts. |
| `applications` | Job applications, status, HR timeline and document filenames. |
| `jobs` | Posted roles with department, location, type, status and `postedBy`. |

Applicant data is personal data (Philippine Data Privacy Act): password hashes
are excluded from queries and JSON, uploads are validated by type and size,
HR routes require an admin access token, and applying requires consent.

## API

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | `/api/health` | Health check | public |
| POST | `/api/auth/register` | Applicant sign-up; access token + refresh cookie | public |
| POST | `/api/auth/login` | Sign in (applicant or HR); access token + httpOnly refresh cookie | public |
| POST | `/api/auth/refresh` | Get a new access token from the refresh cookie | cookie |
| POST | `/api/auth/logout` | Clear the refresh cookie | public |
| GET | `/api/auth/me` | Current account | auth |
| GET/PATCH | `/api/users/:id` | Applicant profile | self/admin |
| GET | `/api/jobs?status=open\|closed` | List jobs with `applicantCount` | public |
| POST | `/api/jobs` | Create a job | admin |
| GET | `/api/jobs/:id` | Get a job | public |
| PUT / PATCH | `/api/jobs/:id` | Update a job | admin |
| DELETE | `/api/jobs/:id` | Delete a job (applications remain as history) | admin |
| POST | `/api/applications` | Apply (multipart, optional résumé + 3 attachments) | public |
| GET | `/api/applications/mine` | Current applicant’s applications | auth |
| GET | `/api/applications?status=&q=&job=` | List applications + `counts` | admin |
| GET | `/api/applications/:id` | Get one application | admin |
| PUT / PATCH | `/api/applications/:id` | Append an HR note (status is set below) | admin |
| POST | `/api/applications/:id/status` | Change status after confirming the staff password; records a timeline entry | admin |
| DELETE | `/api/applications/:id` | Delete application and its files | admin |
| GET | `/api/applications/:id/resume` | Download résumé | admin |
| GET | `/api/applications/:id/resume/preview` | Inline résumé for HR preview | admin |
| GET | `/api/applications/:id/files/:index` | Download attachment | admin |
| GET | `/api/applications/:id/files/:index/preview` | Inline attachment for HR preview | admin |
| GET | `/api/admins`, `/api/admins/:id` | List/get HR accounts | admin |
| GET | `/api/statistics?period=1m\|3m\|6m` | Hiring KPIs, funnel and weekly totals | admin |

All errors are `{ "message": "..." }`. Writes require
`Authorization: Bearer <accessToken>`; `client/src/api.js` is an axios wrapper
that handles tokens, refresh and downloads.

`POST /api/applications` accepts `firstName`, `lastName`, `username`, `email`,
`phone`, `position`, `job` (optional job id), `note`, `consent` and up to four
files (`resume` plus `additionalFiles`). Files must be PDF, DOC or DOCX and at
most `MAX_UPLOAD_SIZE_MB` (default 5 MB). They are stored in `server/uploads/`
(gitignored) and only served through the authenticated download routes.

Access tokens last 15 minutes; the refresh cookie lasts 7 days. Logout clears
the browser cookie only — there is no server-side token revocation in this
version.

The careers, apply, login, applicant dashboard, HR and statistics pages are
wired to these endpoints. `AdminNotifications` and the practice exam still use
local sample data.
