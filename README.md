# CDO 2 Cycles Careers & HR Portal

MERN stack: **M**ongoDB + **E**xpress + **R**eact (Vite) + **N**ode.

```
client/   React + Vite app (dev server on :5173, proxies /api to :5000)
server/   Express + Mongoose API (:5000)
```

## Setup

1. Install MongoDB locally, or create a free MongoDB Atlas cluster.
2. `npm run install:all`
3. Edit `server/.env` (copy of `server/.env.example`) and set `MONGODB_URI`.
4. `npm run dev` — runs API and client together.

Open http://localhost:5173. API health check: http://localhost:5000/api/health

## API

| Method | Path            | Description    |
| ------ | --------------- | -------------- |
| GET    | /api/health     | Health check   |
| GET    | /api/jobs       | List jobs      |
| POST   | /api/jobs       | Create a job   |
| GET    | /api/jobs/:id   | Get a job      |
| PUT    | /api/jobs/:id   | Update a job   |
| DELETE | /api/jobs/:id   | Delete a job   |
