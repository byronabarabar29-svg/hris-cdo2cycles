# CDO 2 Cycles Careers & HR Portal

MERN stack: **M**ongoDB + **E**xpress + **R**eact (Vite) + **N**ode.

```
client/   React + Vite app (dev server on :5173, proxies /api to :5000)
server/   Express + Mongoose API (:5000)
```

## Setup

1. Install MongoDB locally, or create a free MongoDB Atlas cluster.
2. `npm run install:all`
3. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, the two
   JWT secrets, and the `ADMIN_*` values. **No manual admin creation step is
   needed** — on startup the server creates the HR account in the `admins`
   collection from those variables (idempotent). Set `BOOTSTRAP_ADMIN=false` to
   disable this.
4. `npm run dev` — runs API and client together.

Open http://localhost:5173. API health check: http://localhost:5000/api/health

`npm run create-admin --prefix server` is still available to add another HR
account from the same `ADMIN_*` defaults (or interactive prompts). Existing
passwords are never overwritten on startup; `ADMIN_RESET_PASSWORD=true`
(development only) resets the bootstrapped account's password from the env.

The API starts even when MongoDB is not running. Endpoints that need the
database return `503` with a clear message until MongoDB becomes reachable.
Registration and sign-in require MongoDB unless the dev-only local admin is
enabled (`LOCAL_ADMIN_LOGIN=true`, ignored in production).

The HR portal lives at http://localhost:5173/admin/login and signs in through
the same `/api/auth/login` endpoint. Only accounts in the `admins` collection
(or the dev-only local admin) can enter `/admin/*`.

## Data models

| Collection | Purpose |
| ---------- | ------- |
| `users` | Applicant accounts (sign-in credentials and profile). |
| `admins` | HR staff accounts, separate from applicants, with `role: 'admin'`. |
| `applications` | Job applications, status, HR timeline and document paths. |
| `jobs` | Posted roles with department, location, type, status and applicant count. |

Applicant data is personal data (Philippine Data Privacy Act): password hashes
are excluded from queries and JSON, uploads are validated by type and size, and
HR routes require an admin access token.

## API

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| GET | /api/health | Health check | public |
| POST | /api/auth/register | Apply + create applicant account (multipart) | public |
| POST | /api/auth/login | Sign in; access token + httpOnly refresh cookie | public |
| POST | /api/auth/refresh | Rotate refresh cookie, get a new access token | cookie |
| POST | /api/auth/logout | Clear cookie and revoke refresh token | cookie |
| GET | /api/auth/me | Current signed-in account | signed in |
| GET | /api/jobs | List jobs (`?status=open\|closed`), with applicant counts | public |
| POST | /api/jobs | Create a job | admin |
| GET | /api/jobs/:id | Get a job | public |
| PUT / PATCH | /api/jobs/:id | Update a job | admin |
| DELETE | /api/jobs/:id | Delete a job (keeps applications as history) | admin |
| POST | /api/applications | Apply without creating a new account (multipart) | public |
| GET | /api/applications | List applications (`?status=&q=&job=&page=&limit=`) + status summary | admin |
| GET | /api/applications/mine | My applications | signed in |
| GET | /api/applications/:id | One application | owner or admin |
| PUT / PATCH | /api/applications/:id | Change status / append an HR note | admin |
| DELETE | /api/applications/:id | Delete application and its files | admin |
| GET | /api/applications/:id/resume | Download résumé | owner or admin |
| GET | /api/applications/:id/files/:index | Download an extra file | owner or admin |
| GET | /api/users | List users | admin |
| GET | /api/users/:id | Get a user | self or admin |
| PUT / PATCH | /api/users/:id | Update profile (role changes admin-only) | self or admin |
| DELETE | /api/users/:id | Delete user and uploaded files | admin |
| GET | /api/admins | List HR staff | admin |
| POST | /api/admins | Create HR staff account | admin |
| GET | /api/admins/:id | Get HR staff account | admin |
| PUT / PATCH | /api/admins/:id | Update HR staff account | admin |
| DELETE | /api/admins/:id | Delete HR staff account (never self/last admin) | admin |

`/api/employees` is an alias of `/api/admins`. Malformed Mongo IDs return
`404`; unknown fields in request bodies are ignored.

`POST /api/auth/register` and `POST /api/applications` accept
`multipart/form-data` with `firstName`, `lastName`, `username`, `email`,
`password` (register only), `phone`, `position`, `note`, `consent`, `resume`
(one file) and `additionalFiles` (up to three files). Files must be PDF, DOC or
DOCX and no larger than `MAX_UPLOAD_SIZE_MB` (default 5 MB). Registration also
creates the applicant's first `Application`.

Write routes require `Authorization: Bearer <accessToken>`. Access tokens carry
the account's collection (`accountType`), so refresh and logout revoke the
correct account. `client/src/api.js` handles tokens, refresh and downloads.
