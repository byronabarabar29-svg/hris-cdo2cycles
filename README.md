# CDO 2 Cycles Careers & HR Portal

MERN stack: **M**ongoDB + **E**xpress + **R**eact (Vite) + **N**ode.

```
client/   React + Vite app (dev server on :5173, proxies /api to :5000)
server/   Express + Mongoose API (:5000)
```

## Setup

1. Install MongoDB locally, or create a free MongoDB Atlas cluster.
2. `npm run install:all`
3. Edit `server/.env` (copy of `server/.env.example`) and set `MONGODB_URI` plus the JWT secrets.
4. Create an HR account: `npm run create-admin --prefix server`.
5. `npm run dev` — runs API and client together.

Open http://localhost:5173. API health check: http://localhost:5000/api/health

The API starts even when MongoDB is not running. Endpoints that need the
database return `503` with a clear message until MongoDB becomes reachable, and
the server retries the connection every 10 seconds. Registration and sign-in
require MongoDB.

The HR portal lives at http://localhost:5173/admin/login and signs in through the
same `/api/auth/login` endpoint. Only accounts with the `admin` role are allowed
in; other `/admin/*` pages redirect to that login screen without a session.

## API

| Method | Path            | Description    |
| ------ | --------------- | -------------- |
| GET    | /api/health     | Health check   |
| GET    | /api/jobs       | List jobs (optional `?status=open\|closed`) |
| POST   | /api/jobs       | Create a job (admin only) |
| GET    | /api/jobs/:id   | Get a job      |
| PUT    | /api/jobs/:id   | Update a job (admin only) |
| PATCH  | /api/jobs/:id   | Update a job (admin only) |
| DELETE | /api/jobs/:id   | Delete a job (admin only) |

Malformed Mongo IDs return `404` for the requested resource. Unknown fields in a
job body are ignored; `title` and `description` are required on create.

Job writes (`POST`, `PUT`, `DELETE`) require an admin access token:
`Authorization: Bearer <accessToken>`.

### Auth and users

| Method | Path                 | Description                                      |
| ------ | -------------------- | ------------------------------------------------ |
| POST   | /api/auth/register   | Apply / create an applicant account (multipart)  |
| POST   | /api/auth/login      | Sign in; returns an access token + refresh cookie |
| POST   | /api/auth/refresh    | Rotate the refresh cookie and get a new token     |
| POST   | /api/auth/logout     | Clear the refresh cookie                          |
| GET    | /api/auth/me         | Current signed-in user                            |
| GET    | /api/users           | List users (admin only)                           |
| GET    | /api/users/:id       | Get a user (self or admin)                        |
| PUT    | /api/users/:id       | Update profile fields (self or admin)             |
| PATCH  | /api/users/:id       | Update profile fields (self or admin)             |
| DELETE | /api/users/:id       | Delete a user (admin only)                        |

`/api/employees` is reserved for HR staff management and requires an admin
session. Its handlers return `501` until the feature is implemented.

`POST /api/auth/register` accepts `multipart/form-data` with `firstName`,
`lastName`, `username`, `email`, `password`, `phone`, `position`, `consent`,
`resume` (one file) and `additionalFiles` (up to three files). Files must be
PDF, DOC or DOCX and no larger than `MAX_UPLOAD_SIZE_MB` (default 5 MB).
