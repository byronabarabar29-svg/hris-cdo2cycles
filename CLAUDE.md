# CDO 2 Cycles Careers & HR Careers Portal

MERN app for a Yamaha motorcycle dealership in Cagayan de Oro (PH): public careers site + HR Careers Portal.

```
client/   React 19 + Vite, plain CSS + Tailwind v4 via tokens only, Motion for animation (dev :5173, proxies /api -> :5000)
server/   Express 5 + Mongoose, ESM (:5000)  src/{config,models,controllers,routes,middleware}
```

## Commands
- `npm run install:all`: install root, server and client deps
- `npm run dev`: run API + client together (needs MongoDB; set `MONGODB_URI` in `server/.env`)
- `npm run build`: production build of the client
- No test suite or linter yet. Verify by building the client and hitting the API with curl.

## UI work
Read [DESIGN.md](DESIGN.md) before creating or changing any UI and follow it (tokens, components, accessibility, copy).
Never hard-code colors, spacing or font sizes; use the CSS variables in `client/src/index.css`.
Do not add a UI framework without being asked.
Visual spec: open `docs/design-reference/screenshots/{desktop,mobile}/` (colors, typography, spacing, radius, buttons, forms, cards, header, responsive) or read `docs/design-reference/tokens.json`.
After changing UI or `client/src/index.css`, run `npm run docs:screenshots`, look at the new images, and add a specimen section to `docs/design-reference/index.html` for any new component. See `docs/design-reference/README.md`.

## Conventions
- Server follows model -> controller -> router -> mount in `app.js`. Client API calls live in `client/src/api.js`.
- Never read or commit `.env`; add new variables to `server/.env.example`.
- Sample data should reflect a motorcycle dealership (service mechanic, parts clerk, sales consultant), not bicycles.
- Applicant data is personal data (Philippine Data Privacy Act): collect the minimum, protect HR routes with auth.
- Auth: JWT access token (Bearer) + httpOnly refresh cookie. Applicants live in `users`, HR staff in `admins` (bootstrapped from `ADMIN_*` env on startup, or `npm run create-admin --prefix server`). Public applicant sign-up is `POST /api/auth/register`; HR writes need an admin account.

## Subagents (`.claude/agents/`)
- `ui-designer`: front-end/CSS work, follows DESIGN.md
- `api-developer`: Express/Mongoose work
- `code-reviewer`: read-only review of the current diff

## Scratch files
Disposable space for temporary work. Contents are gitignored (only `.gitkeep` is tracked).
- `scratch/`: non-UI temp work (test scripts, drafts, data dumps).
- `client/scratch/`: UI experiments. Must be inside `client/` because the dev server only serves files under it. Default playground: `client/scratch/scratch.html` + `scratch.jsx`, which imports the real `src/index.css` theme. New experiments: `client/scratch/<topic>.html` + matching `<topic>.jsx`.
- `npm run scratch`: starts the Vite dev server and opens `http://localhost:5173/scratch/scratch.html`.
- `npm run clean:scratch`: wipes both scratch folders (keeps `.gitkeep`). This also deletes the default playground.

Rules:
- Temporary work goes in the scratch folders, never in `src/` or other source folders.
- Nothing outside the scratch folders may import from them (no ESLint here, so this is by convention). Production builds only follow imports from `index.html` -> `src/main.jsx`, so scratch is not bundled; re-check if the Vite config gains extra `build.rollupOptions.input` entries.
- When an experiment works, move the final code into the real file and tell the user which files changed.
- Never put secrets, `.env` values or real applicant data in scratch files.
- Nothing important lives in scratch; it can be wiped at any time.
- Tailwind only scans files git tracks, so classes used **only** in scratch files (gitignored) are not generated. Use classes that real source already uses, or plain CSS/inline styles in the experiment.
- After changing a scratch UI page, open it in a browser and screenshot it to check the layout. Playwright is not installed; use the existing `puppeteer-core` with a system Edge/Chrome (see `docs/design-reference/capture.mjs`).

## Security audit on new files
The `security-audit` skill (Cloudflare's, installed at `~/.claude/skills/security-audit`) is part of this repo's workflow.
- Every time you create a new file (source, config, script, route, model, component), invoke the `security-audit` skill in guidance/focused mode on that file before reporting the task done. Do not run the full six-phase audit or write report artifacts unless the user asks for one.
- Review each new file against this repo's trust boundaries: applicant personal data (Philippine Data Privacy Act), unauthenticated write endpoints (auth is not implemented yet), Mongoose query/NoSQL injection, input validation, file uploads, CORS, secrets and `.env` leakage, and dependency additions.
- Report results in the final message: file name, "no issues" or the findings with severity and the smallest fix. Fix issues in your own new files; for pre-existing code, report only.
- Exempt: `.gitkeep`, generated output (`dist/`, `docs/design-reference/screenshots/`) and anything inside the scratch folders (they are disposable and must never hold secrets or real data).
- A `PostToolUse` hook (`.claude/settings.json` -> `.claude/hooks/security-audit-new-file.mjs`) injects a reminder whenever the Write tool creates a new, non-exempt file. It is a reminder, not a gate: it does not block, and it does not see files created through Bash (`echo >`, `cp`, scaffolders), so run the audit on those yourself. Exempt paths are listed in the hook script.
