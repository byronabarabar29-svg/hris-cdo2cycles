# CDO 2 Cycles Careers & HR Portal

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

The HR portal lives at http://localhost:5173/admin/login. Only accounts in the
`admins` collection can sign in.

## Smoke test

With MongoDB running and port 5000 free (stop `npm run dev` first):

```
npm run smoke
```

It starts the API, creates a temporary HR account, exercises auth, jobs,
applications and uploads, then deletes everything it created.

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
| POST | `/api/auth/login` | Sign in; access token + httpOnly refresh cookie | public |
| POST | `/api/auth/refresh` | Get a new access token from the refresh cookie | cookie |
| POST | `/api/auth/logout` | Clear the refresh cookie | public |
| GET | `/api/auth/me` | Current HR account | admin |
| GET | `/api/jobs?status=open\|closed` | List jobs with `applicantCount` | public |
| POST | `/api/jobs` | Create a job | admin |
| GET | `/api/jobs/:id` | Get a job | public |
| PUT / PATCH | `/api/jobs/:id` | Update a job | admin |
| DELETE | `/api/jobs/:id` | Delete a job (applications remain as history) | admin |
| POST | `/api/applications` | Apply (multipart, optional résumé + 3 attachments) | public |
| GET | `/api/applications?status=&q=&job=` | List applications + `counts` | admin |
| GET | `/api/applications/:id` | Get one application | admin |
| PUT / PATCH | `/api/applications/:id` | Change status and/or append an HR note | admin |
| DELETE | `/api/applications/:id` | Delete application and its files | admin |
| GET | `/api/applications/:id/resume` | Download résumé | admin |
| GET | `/api/applications/:id/files/:index` | Download attachment | admin |

All errors are `{ "message": "..." }`. Writes require
`Authorization: Bearer <accessToken>`; `client/src/api.js` handles tokens,
refresh and downloads.

`POST /api/applications` accepts `firstName`, `lastName`, `username`, `email`,
`phone`, `position`, `job` (optional job id), `note`, `consent` and up to four
files (`resume` plus `additionalFiles`). Files must be PDF, DOC or DOCX and at
most `MAX_UPLOAD_SIZE_MB` (default 5 MB). They are stored in `server/uploads/`
(gitignored) and only served through the authenticated download routes.

Access tokens last 15 minutes; the refresh cookie lasts 7 days. Logout clears
the browser cookie only — there is no server-side token revocation in this
version.

Most client pages still use local sample data; wiring them to these endpoints
is the next piece of work.
