# DESIGN.md: Design reference for AI agents

This file is the source of truth for how the CDO 2 Cycles Careers & HR Careers Portal looks, reads and behaves.
**Read it before creating or changing any UI.** If a rule here conflicts with a quick idea, follow the rule.
If something is not covered, choose the option that is simplest, most consistent with existing components, and most accessible, then add it here.

> **Where the real values live:** CDO 2 Cycles (CDO2Cycle) is a Yamaha motorcycle dealer in Cagayan de Oro, Philippines.
> The actual tokens (brand blue, accent red, Montserrat, pill buttons, site header) are in `client/src/index.css` `:root`
> and mirror the look of cdo2cycles.com. **That file wins over any value in this document.**
> The live specimen page [docs/design-reference/index.html](docs/design-reference/index.html) renders those values
> (colors with contrast pairs, type scale, spacing, radius, buttons, fields, cards, header, and responsive frames at 360/768/1280px), with screenshots in
> `docs/design-reference/screenshots/` and a machine-readable `docs/design-reference/tokens.json`.
> After changing `index.css`, regenerate them with `npm run docs:screenshots`.
> Sections below that are marked **(proposed)** are guidance for things the CSS does not define yet.

---

## 1. Product context

| | |
|---|---|
| What | Careers site + HR Careers Portal for a motorcycle dealership / service business |
| Audiences | **Applicants** (public, mostly on mobile, often on slow data, English + Filipino readers), **HR staff** (desktop, repetitive tasks, accuracy matters) |
| Typical roles | Service mechanic, parts clerk, sales consultant, cashier, loan/credit processor, admin, marketing |
| Personality | Trustworthy, hands-on, local, no-nonsense. A reliable shop, not a Silicon Valley startup |
| Core goals | Applicant: find a role and apply in under 2 minutes on a phone. HR: post, review and move candidates with minimal clicks |

Design in this order of priority: **clarity → speed → trust → delight**. Never trade the first three for the last.

## 2. Principles

1. **Mobile first.** Design at 360px wide, then enhance. Most applicants are on phones.
2. **One primary action per screen.** Exactly one filled primary button visible per view or form.
3. **Show, don't decorate.** No decorative gradients, glassmorphism, stock-illustration blobs, or animation for its own sake.
4. **Plain words.** Short sentences, concrete labels ("Apply for this job", not "Initiate application").
5. **Forgiving forms.** Keep user input on error, explain how to fix, never clear a form on failure.
6. **Every state is designed.** Loading, empty, error, success and disabled states are part of every component. Not afterthoughts.
7. **Tokens, not values.** No hard-coded colors, font sizes, spacing or radii in components (see §3).

## 3. Design tokens

Define all tokens as CSS custom properties on `:root` in `client/src/index.css`. Components reference only `var(--…)`.

### 3.1 Color

Defined today in `client/src/index.css` (authoritative; see the reference page for live swatches and contrast):

| Token | Value | Use |
|---|---|---|
| `--brand` | `#143f90` | Header, headings, primary buttons |
| `--brand-deep` | `#0a1f48` | Dark brand shade |
| `--brand-soft` | `#627bac` | Soft shade, **not for text** (4.24:1 on white) |
| `--accent` | `#f04b4c` | Brand red for non-text use (borders, indicators). **Not** a background for white text |
| `--accent-strong` | `#e03030` | Fill for the header CTA and accent button (white text: 4.53:1, AA) |
| `--ink` / `--muted` | `#000000` / `#666666` | Body / secondary text |
| `--page-bg` / `--surface` / `--surface-muted` | `#ffffff` / `#ffffff` / `#f0f0f0` | Backgrounds |
| `--border` / `--field-border` | `#e2e4e8` / `#767676` | Dividers, cards / inputs |
| `--danger` / `--danger-bg` | `#b00020` / `#fbe9ec` | Error text and border / tint |
| `--success` / `--success-bg` | `#1e7b4a` / `#e6f4ec` | Status text / tint (4.64:1) |
| `--warning` / `--warning-bg` | `#8a4b08` / `#fdf1dc` | Status text / tint (6.08:1) |
| `--info` / `--info-bg` | `#143f90` / `#eaf0fb` | Status text / tint (8.56:1) |
| `--accent-strong-hover` | `#c42727` | Accent button hover |
| `--on-brand-muted` | `#c9d3e8` | Secondary text on `--brand` / `--brand-deep` (sidebar headings, subtitles): 6.5:1 |

Status colors are used by `.status` badges (`.status--success`, `--warning`, `--info`, `--danger`, plain = neutral). Focus uses `--brand`; hover uses `--brand-deep` (accent: `--accent-strong-hover`).

Rules:
- Brand blue = interactive things (buttons, links, selected state, focus). Do not use it for plain decoration.
- Accent red is rare, **max one accent element per screen**, and **white text on `--accent` is 3.61:1, which fails AA for small text**. Put white text on `--accent-strong` instead. Never use red for errors (use `--danger`); brand-red and error-red must not be confused.
- Status is never conveyed by color alone. Pair with an icon or text ("Open", "Closed", "Needs review").
- All text/background pairs must meet **WCAG 2.1 AA** (4.5:1 body, 3:1 large text and UI borders).
- Light theme only for v1. Keep tokens semantic so a dark theme can be added later by overriding `:root`.

### 3.2 Typography

- Font: `--font-sans` = Montserrat, then `"Helvetica Neue", Arial, sans-serif` (loaded via Google Fonts in `client/index.html`). Do not add other font families.

Current scale (from `index.css`; measured values are on the reference page):

| Element | Size | Weight | Notes |
|---|---|---|---|
| Page title `h1` | `clamp(2rem, 8vw, 58px)` | 800 | Uppercase, `--brand`, line-height 1.2 |
| Section `h2` | 2rem (28px in cards) | 800 | Uppercase, `--brand` |
| Card title `h3` | 28px | 700 | `--ink` |
| Body | 16px | 400 | line-height 1.4 |
| Meta | 0.9rem | 400 | `--muted` |
| Button / nav label | 12px | 700 | Uppercase |
| Caption (sub text under a title, e.g. the sidebar's "HR careers portal") | 11px (`--font-size-caption`) | 400 | Uppercase, +0.04em tracking, `--on-brand-muted` on blue |

- Left-align text. Never justify. Max line length **70ch** for paragraphs (job descriptions).
- One `<h1>` per page; do not skip heading levels.
- Headings, buttons and nav labels are **uppercase** (matches cdo2cycles.com). Body copy, form labels, errors and messages stay in sentence case.
- Inputs must stay ≥ 16px (prevents iOS zoom).

### 3.3 Spacing, radius, elevation

- Spacing tokens (named by pixel value): `--space-8: 8px`, `--space-14: 14px`, `--space-16: 16px`, `--space-24: 24px`, `--space-32: 32px`, `--space-48: 48px`. Add more to `:root` when needed rather than using raw values.
- Content max-width: `--container-max: 720px`. The careers home uses `--container-wide: 1152px` for its two-column cards. All signed-in HR pages (dashboard, applications, profile, jobs, exams, staff, statistics, notifications, account) use `--container-full: 1600px` with token-based side padding so every page fills the shell consistently. The HR login stays a centered card; add a larger token only for content that needs more than 1600px.
- Standard admin dialog width: `--admin-modal-width: 560px` (dialogs remain viewport-constrained with token-based side padding).
- Radius: `--radius-sm: 4px` (inputs), `--radius-md: 8px` (cards), `--radius-pill: 20px` (buttons, header CTA).
- Borders and focus: `--border-width: 1px`, `--focus-outline-width: 3px`, and `--focus-outline-offset: 2px`.
- Elevation is flat: cards use a 1px `--border`, not a shadow. **(proposed)** Shadows only for overlays; add a `--shadow-overlay` token first.

### 3.4 Breakpoints

`sm 640px · md 768px · lg 1024px · xl 1280px`. Write CSS mobile-first with `min-width` queries. Do not invent in-between breakpoints (560, 900…).

| Device | Width | Layout |
|---|---|---|
| Phone (Android / iOS) | < 768 | One column. HR: top bar + hamburger drawer. Applicant: top bar + bottom tab bar. Public: hamburger menu |
| Tablet | 768–1023 | HR: icon rail (icon above a short visible label). Applicant: inline top links. Public: hamburger menu |
| Desktop / landscape tablet | ≥ 1024 | Full sidebar with group headings + content |

Phone rules: pad bars with `env(safe-area-inset-*)` (iPhone notch / home bar, Android gesture bar), use `100dvh` not `100vh` for full-height areas (mobile browser toolbars), inputs ≥ 16px (iOS zoom), touch targets ≥ `--touch-target`.

### 3.5 Motion

Tokens (CSS in `index.css`, mirrored for JS in `client/src/motion/tokens.js`; keep in sync):

| Token | Value | Use |
|---|---|---|
| `--duration-fast` | 120ms | Hover, press, small state changes, popovers |
| `--duration-base` | 180ms | Most enter/exit: cards, toasts, banners, pages |
| `--duration-slow` | 240ms | Large surfaces only: drawer, backdrop, side panel |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Anything entering |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Anything leaving |

Library: **Motion** (`motion/react`), always imported from `client/src/motion` (never directly). The app root is wrapped in `<MotionProvider>` (LazyMotion, ~5 kB) so components must use `m.div`, not `motion.div`. Standard presets in `client/src/motion/presets.js`: `fade`, `slideUp`, `pop`, `backdrop`, `drawer(side)`, `page`, `list` + `listItem`, `collapse`. Use a preset; add a new one there rather than writing a one-off.

Rules:
- Only animate `opacity` and `transform` (`collapse` height is the single exception).
- Enter with `--ease-out`; exit with `--ease-in` and ~20% shorter.
- Motion never blocks input or delays navigation (page transitions are enter-only).
- No motion on first load except the page fade, no parallax and no infinite pulses. The group-companies belt is the one explicit exception: it loops continuously because the site owner asked for a running company strip; it pauses on hover/focus and stops under reduced motion.
- `prefers-reduced-motion: reduce` is handled globally (`MotionConfig reducedMotion="user"`): transforms are dropped, opacity fades stay. Plain CSS transitions must add their own `@media (prefers-reduced-motion: reduce)` override.
- For plain CSS hover/press, use `transition: <prop> var(--duration-fast) var(--ease-out)`, not Motion.

## 4. Components

Build each as a small React component in `client/src/components/` with its CSS next to it. Reuse before creating new ones.

### Button
- **Defined today:** pill button (`--radius-pill`), `--brand` fill (default) or `--accent-strong` fill (`.accent`), 12px bold uppercase label, padding `--space-8` `--space-16`, 44px minimum height (content buttons and `.button` links; the header CTA is still compact). The header wraps its nav instead of overflowing on narrow screens.
- **States, defined today:** hover (`--brand-deep`, accent `--accent-strong-hover`), focus-visible (3px `--brand` outline, 2px offset; white on the header), disabled (`disabled` attribute: 50% opacity, `not-allowed` cursor). `.is-hover` and `.is-focus` force a state for the reference page only.
- **(proposed)** A loading state (inline spinner + label like "Submitting…", button disabled). Secondary (outlined) and danger variants are not defined yet; add tokens before building them.
- Destructive actions (delete job, reject candidate) require a confirm dialog that names the item.

### Form fields
- Label **above** the input, always visible. Placeholders are examples, never labels.
- Defined today (`.field`): visible 14px bold label, 1px `--field-border` input, radius `--radius-sm`, 16px text, 44px minimum height, focus outline as for buttons, error state `.field.is-error` (2px `--danger` border + `.hint` text in `--danger`).
- Required fields marked "(required)" in the label text, not just an asterisk. Optional ones are marked "(optional)".
- Error: red border + icon + message under the field in 14px using `--danger`; link with `aria-describedby`. Also show a summary at the top of long forms.
- Use correct input types and `autocomplete` (`email`, `tel`, `name`). Phone fields accept PH formats (`09xx xxx xxxx`, `+63 9xx xxx xxxx`).
- File upload (résumé): show accepted types (PDF, DOCX) and max size, show filename after pick, allow remove.

### Date picker
- **Always use `DatePicker`** (`client/src/components/DatePicker.jsx`) for dates and months. Never `<input type="date|month">`: native pickers look different on every browser and ignore our tokens.
- Value is an ISO string (`YYYY-MM-DD`, or `YYYY-MM` with `mode="month"`), `""` when empty. `onChange` receives the string, not an event.
- Text field + 44×44 calendar button. People can type `Nov 7, 2026`, `11/07/2026` (MM/DD/YYYY) or `2026-11-07`; the field shows `Nov 7, 2026` / `Nov 2026` (§7). Unreadable or out-of-range text keeps what was typed and shows a `--danger` message under the field.
- Calendar: month and year selects for fast jumps (birthdays), weeks start Sunday, today is outlined + bold + dot (not color alone), selected is a `--brand` fill, out-of-range days are muted and struck through. Footer: Today / Clear.
- Keyboard: arrows move, PageUp/PageDown change month (Shift: year), Home/End go to week start/end, Enter picks, Esc closes and returns focus to the button. Esc inside a dialog closes only the calendar.
- Set `min` / `max` for real limits (birthday ≤ today; work history ≤ this month; "To" ≥ "From"). The server must still validate.
- Works inside FormField (spread its props) and in `.user-field`. The popover renders into the nearest `<dialog>` or `<body>` at `--z-popover`, so it is never clipped by a modal.

### Card (job card, candidate card)
- Surface background, 1px border, radius `--radius-md`, padding `--space-16` (mobile) / `--space-24` (desktop).
- Whole job card is one link target to the job page; do not nest multiple links/buttons that compete.
- Job card content order: **Title** (28px, 700, as defined for `.card h3`) → meta row (department · location · job type) → 2-line clamped summary → status badge + "Posted 3 days ago".

### Group companies banner
- Strip on the careers home directly below the hero: a `--surface-muted` band with a bottom border holding one white panel (1px `--border`, 20px radius). Left: eyebrow "CDO 2 Cycles group", h2 "Meet our companies", one sentence. Right: a continuously running belt of brand lockups (logo left, 12px uppercase `--muted` name right, separated by a 1px rule). This is the one approved loop (§3.5): four identical sets translate by 25% in 28s, pause on hover/focus and stop under reduced motion; only the first set is exposed to assistive tech.
- Style it with `.careers-group*` in `pages/Index.css`. The panel stacks on small screens; from 900px the copy and belt share the panel, separated by a 1px divider. The viewport clips the belt and fades its edges with a mask, so the animation never adds horizontal page scroll.
- Show logos at their natural proportion, never in a square tile: Motormate is a wide wordmark (`motormate-wordmark.jpg`, height 26px) and RideFund is a near-square mark (`ridefund-mark.png`, height 48px); both are trimmed copies of the original files. Logos are decorative (`alt=""`) because the name is written beside them; a missing image must not hide the name. Lockups are display-only until a verified company URL exists.

### Badge / status chip
- 12px, 700, `--radius-pill`, tinted background + dark text from the status pair in §3.1, with an icon or text label.
- Job status: **Open** (success), **Closed** (neutral). Application status: **New** (info), **In review** (warning), **Interview** (info), **Offer** (success), **Rejected** (danger), **Hired** (success).
- Applicants receive an in-app update and email when rejected. They may apply to other open roles; applying again for the same role requires HR to grant a one-time second chance. Rejected applications do not count toward the active three-role limit.

### Navigation
- Public header: logo/wordmark left, links ("Jobs", "About", "Contact"), single "HR login" ghost link right. **Defined today:** at 1024px and wider the nav is inline; below that (tablet and mobile) it collapses behind a 44×44px menu button (three bars, an X when open, `aria-expanded`, Escape closes and returns focus to the button). The open menu is a vertical list of 44px-tall links with the CTA as a full-width pill. Choosing a link, changing page, or tapping outside closes it; it opens with a short fade-and-drop (`--duration-base`, off under reduced motion). Implemented in `components/Navbar.jsx` as `.site-header.site-header--fixed`: fixed, exactly `--site-header-height` (64px) tall when closed, so public pages pad their top by that token; the open menu grows down over the page.
- **Applicant area** (`user/UserNavbar.jsx`): one sticky brand-blue top bar (wordmark, "Your updates", Log out). Below 768px the four page links (Home, Roles, Credentials, Exam) become a **bottom tab bar** on `--surface` (icon above a 12px sentence-case label, current tab in `--brand` with a bar on top), `--tabbar-height` tall plus the safe-area inset. `<main class="user-main">` pads its bottom by `--bottom-nav-offset`; anything sticky to the bottom of a page uses `bottom: var(--bottom-nav-offset, 0px)` so the tab bar never covers it. At 768px and up the links sit inline in the top bar (12px uppercase, underline for the current page).
- **Signed-in areas use `AppShell`** (`client/src/components/shell/`). **Defined today for HR** (`AdminShell`): full sidebar ≥ 1024px, icon rail 768–1023px, and below 768px a sticky top bar with a hamburger that opens a left drawer. Sidebar items are grouped by task: Overview (Dashboard) · Hiring (Applications, Jobs) · Insights (Statistics, Notifications) · Admin (Staff, managers only); account + Log out sit at the bottom.
  - **Header (tablet and up):** a white bar (`--surface`, bottom border) above the page, sticky at `--z-nav`, with the search field (400px, shrinks on narrow screens) beside the notification bell, both aligned to the right. Below 768px it does not render; the blue top bar gets a search button (it turns the bar into the search field, with a close button) and the bell. Only one of the two bars is mounted at a time.
  - **Collapsible sidebar:** a small round button (44px hit area, 28px circle, double-chevron icon, `aria-expanded`, `aria-controls="shell-sidebar"`) straddles the sidebar's right edge, vertically centred. It is hidden until the pointer enters the strip along the edge (16px each side) or the button receives keyboard focus; on touch screens (`hover: none`) it is always visible. It switches between the full sidebar and an icons-only strip (`--sidebar-collapsed`, 80px), and the choice is remembered in `localStorage` (`shell.sidebar.collapsed`). Collapsed: group headings become a thin rule, labels stay in the DOM but visually hidden, and each icon shows its name in a tooltip (`data-tip`) on hover and keyboard focus. The width change animates with `--duration-base` (off under reduced motion). On tablet, the labelled rail is the expanded state.
  - Sidebar labels are **sentence case, 14px bold** (easier to scan in a vertical list); group headings are 12px uppercase in `--on-brand-muted`. This is the one exception to "nav labels are uppercase".
  - The drawer is a modal: focus moves to its close button and stays inside, Esc / backdrop / any navigation closes it, focus returns to the menu button, page scroll is locked and the page behind is `inert`.
  - After moving to another section, focus goes to `<main>` and the page scrolls to the top. Child routes (`/admin/jobs/:id`) keep the parent's `pageKey` so the list keeps its state.
  - Pages rendered inside the shell must not add their own `<main>` or skip link; the shell provides both.
- Mark the current page with `aria-current="page"` and a visible indicator (not color alone).

### Header search
- `admin/components/GlobalSearch.jsx` + `GlobalSearch.css`. A pill input (44px, `--field-border`, search icon left, a `/` key hint or a clear button right) with a results panel under it. Use this one component; do not add a second search box to the header.
- WAI-ARIA combobox: `role="combobox"` input with `aria-expanded`, `aria-controls`, `aria-activedescendant`; the panel is a `listbox` with `group`s. Up/Down moves, Enter opens, Esc closes the panel, then clears the text, then (on phones) closes the search bar. `/` focuses the field when you are not typing elsewhere.
- Starts at **2 characters**, waits 250 ms, and cancels the request still in flight when you type again. Results are grouped **Applicants, Employees, Staff** (the server leaves Staff out for RST Staff). Each row: initials circle (staff use their avatar), name with the typed letters underlined, and one muted line (position and status, or role). The highlighted row has a tinted fill **and** a leading bar.
- States: searching ("Searching…" plus a spinner in the field), empty ("No people found for …"), error (danger text). A polite live region reads the result count.
- Matches **names only**; the endpoint never returns email or phone.

### Notification bell
- `admin/components/NotificationBell.jsx` + `NotificationBell.css`. A 44px bell button with a count badge (`--accent-strong`, white 11px bold number, "9+" above 9). The count is a number, so unread is not shown by color alone, and the button's accessible name reads "Notifications, 3 unread".
- The panel (`role="dialog"`, 380px max, full width under the top bar on phones) lists the 8 newest items: a 44px icon tile (info, success or danger tint by kind), kind label in 12px uppercase, one line of text, relative time. Unread items have an info tint **and** a leading bar. Footer link: "See all notifications". Header action: "Mark all read" (disabled when nothing is unread). Empty: "You are all caught up."
- Esc closes it and returns focus to the bell; outside click closes it. The unread count refreshes every 60 s while the tab is visible. Items come from `/api/notifications` (derived from real activity, last 14 days); text carries names and positions only.

### Table (HR lists)
- Dense but readable: row height 48px, sticky header, zebra not needed (use row borders).
- On mobile, transform rows into stacked cards. Never force horizontal scrolling for primary data.
- Sortable columns announce state with `aria-sort`.

### Feedback
- **Toast**: brief success ("Job posted"), auto-dismiss 5s, `role="status"`. Errors that need action are **inline banners**, not toasts.
- **Empty state**: one-line explanation + one action ("No jobs yet. Post your first job").
- **Loading**: skeleton blocks matching the final layout for lists; spinner only inside buttons. **Defined today:** `<SkeletonList rows label avatar framed>` (`components/SkeletonList.jsx`): static `--surface-muted` rows inside `role="status"` with a screen-reader label. No shimmer (that is a loop); it fades in once after 300ms so fast loads never flash. Put it inside the list container in place of the `<ul>`, or use `framed` when there is no container.
- **Error state**: say what failed, what to try, offer a Retry button.

### Dialog
- Native `<dialog>` or an accessible equivalent: focus trapped, `Esc` closes, focus returns to the trigger, scroll locked behind.
- Title states the action; buttons are verbs ("Delete job", "Cancel"), never "OK/Yes".

## 5. Page patterns

### Public: Careers home (`/`)
1. Header
2. Intro band: h1 ("Build your career with CDO 2 Cycles"), one sentence, search/filter (keyword, department, location). No hero photo required.
3. Group companies strip: Motormate and RideFund, directly below the hero (see §4 Group companies banner).
4. Job list: cards in 1 column (mobile), 2 columns (≥ `lg`). Filters stay above the list, not in a hidden drawer on desktop.
5. Short "Why work here" section (3 facts max) and footer with address, hours, contact.

### Public: Job detail (`/jobs/:id`)
- 720px text column. Title, meta, status, **sticky "Apply" button on mobile** (`components/StickyApplyBar.jsx`, below 1024px only; pass `hideWhen` selectors for sections that already show an apply action so there is never more than one primary button on screen. Used on the careers home, hidden over the hero, the roles list and the footer). Sections: About the role · Responsibilities · Requirements · Benefits · How to apply.
- If closed: show "This position is no longer open" with a link back to open jobs. Do not 404 closed jobs.

### Public: Apply form
- Single column, ≤ 6 fields to start (full name, email, mobile number, résumé, short note, consent checkbox).
- Progress is implicit. Do not use multi-step wizards unless the form exceeds ~10 fields.
- Success screen: confirms what was sent, what happens next, expected response time.
- Include a short data-privacy notice consistent with the Philippine Data Privacy Act (consent checkbox + link).
- Ask "Where did you learn about this job opening?" with an optional dropdown. Use the same options as the server enum: CDO 2 Cycles website, Facebook or social media, Job board, Friend or family, Employee referral, Walk-in, Other.

### HR: Dashboard / Jobs / Applications
- Dashboard: 3–4 summary counts (open jobs, new applications, interviews this week) then a "needs attention" list. Not a chart wall.
- Jobs: table with status, applicant count, posted date, row actions (Edit, Close, Delete).
- Applications: table + detail side panel (desktop) or page (mobile). Hiring progress is driven by the review workflow on the full-width application profile. **Defined today:** `<ResponsivePanel open onClose title className>` (`components/ResponsivePanel.jsx`): an inline `<aside>` at 1024px and up; below that, choosing a row opens the same content as a full-height sheet from the right (modal: focus moves to Close, Esc / backdrop closes, focus returns to the row). Reuse it for any list + detail page.
- Application profile: application status is chosen from a dropdown, then saved only after the staff member types their password in a native `<dialog>`; the server verifies the password and writes a timeline entry with the staff member's name. The old "Person status" dropdown is gone. "Preview all documents" opens a wide native dialog listing every uploaded file: PDFs and images render inline from authenticated, no-store blob URLs, DOC/DOCX files are download-only, and focus returns to the button on Esc/Close.
- Applicant credentials are grouped into native disclosures (Applicant credentials, Government requirements, Past experiences, Capabilities & skills, Work preferences). They start open so all details are visible, each summary has a 44px+ target and a visible −/+ sign, and keyboard focus shows a `--brand` outline.
- Each past experience may include an optional "Contact reference" (name and mobile number of someone who can confirm the role). Show it in the applicant summary and the HR credential review.
- The Credentials edit form uses the full page width: one column on phones, two balanced columns from 768px, with Past experiences spanning both. Keep internal field grids token-based so sections stay short instead of stacking every field.
- Exams: attempt table with applicant, role, score, outcome and review state. Selecting Review opens one native `<dialog>` with the attempt overview (score, timing, question-set version, review state, HR actions) and an Answer sheet view for the 50 questions. The two views are buttons with `aria-pressed`; Esc and Close return focus to the Review button. Correct answers appear only in this HR-only dialog. Status is written in words ("Passed", "Retake granted"), never by tint alone. Exam result links from notifications and the application profile use `/admin/exams?attempt=<id>` and open that attempt's review dialog directly.
- Credential approval and exam access are two separate HR actions on the application profile: "Approve credentials" checks the required details, then "Allow exam access" opens the exam for the applicant. The applicant page states both gates in words. All roles currently use the same placeholder question set from `server/data/exams.json`.
- Forms for posting jobs reuse the same field components as the apply form.

## 6. Accessibility (non-negotiable)

- WCAG 2.1 AA minimum. Test keyboard-only: every action reachable, logical tab order, no traps.
- **Focus-visible** on all interactive elements: `outline: 3px solid var(--brand); outline-offset: 2px;`. Never `outline: none` without a replacement.
- Touch targets ≥ 44×44px with ≥ 8px between them.
- Semantic HTML first (`<button>`, `<a>`, `<nav>`, `<main>`, `<label>`, `<table>`). ARIA only to fill real gaps.
- Every image has `alt` (empty `alt=""` if decorative). Icons that carry meaning have text or `aria-label`.
- Landmarks: one `<main>`, a "Skip to content" link as the first focusable element.
- Form errors announced (`aria-live="polite"` or focus the error summary).
- Do not rely on hover for anything; everything works by tap and keyboard.
- Support zoom to 200% and text-only enlargement without loss of content.

## 7. Content & voice

- **Tone:** friendly, direct, respectful. Speak to the reader as "you"; the company is "we".
- **Language:** English by default. Keep wording simple so it is easy for second-language English readers. Avoid idioms and jargon. Do not mix Filipino into UI chrome unless there is an agreed translation.
- **Buttons:** verb + object. "Apply now", "Post job", "Save changes", "Download résumé".
- **Errors:** what happened + how to fix. ✅ "Enter a valid mobile number, like 0917 123 4567." ❌ "Invalid input."
- **Dates:** "Posted 3 days ago" for recency; absolute dates as `Nov 7, 2026`. Times in Philippine Time (PHT, UTC+8) unless stated.
- **Currency:** `₱25,000 – ₱32,000 / month`. Salary shown only if provided; never show "N/A".
- **Locations:** "Cagayan de Oro City" / specific branch (e.g. "Gusa Highway branch"). Verify branch names with the business before publishing.
- **Inclusive:** no gendered job titles ("salesperson" not "salesman"); no age or appearance requirements in sample copy.
- Use the employer's real facts only. Do not invent benefits, salaries, addresses or phone numbers in shipped copy; use obviously-marked placeholders (`TODO:` in code, "Sample" in seed data).

## 8. Imagery & iconography

- Prefer real photos of the shop, team and bikes once available. Until then, use no imagery rather than generic stock.
- Icons: one consistent outline set (e.g. Lucide), 20px default, 1.5–2px stroke, inheriting `currentColor`. Do not mix icon families.
- Logo/wordmark: placeholder text wordmark "CDO 2 Cycles" in 24px 800 `--on-brand` (as in `.site-name`) until the official logo is provided. Keep clear space equal to the cap-height around it.
- Compress images, set `width`/`height`, lazy-load below the fold, serve modern formats (WebP/AVIF).

## 9. Implementation rules for this codebase

- Stack: React 19 + Vite in `client/`, plain CSS + Tailwind v4 (with DaisyUI). Tokens live in `client/src/index.css`.
- **Tailwind is allowed only through the tokens.** `@theme inline` in `index.css` maps them to utilities: `bg-brand`, `text-muted`, `border-border`, `bg-danger-bg`, etc., or arbitrary values like `px-(--space-16)` and `rounded-(--radius-pill)`. Never use Tailwind's default palette (`text-gray-900`, `bg-rose-500`) or raw sizes that bypass a token. Shared components (shell, nav) use a plain CSS file next to the component.
- **Do not add another UI framework** (MUI, Chakra, etc.) or a CSS-in-JS library without being asked.
- Do not hard-code colors, font sizes, spacing or radii. If a needed token is missing, add it to `:root` in `client/src/index.css` first, then rerun `npm run docs:screenshots`.
- Class naming: simple BEM-ish (`.job-card`, `.job-card__title`, `.job-card--closed`).
- Keep components presentational; data fetching stays in `client/src/api.js` and page-level components.
- Use CSS Grid/Flex and `gap`; avoid fixed pixel widths for layout. Use `clamp()` for fluid type only if it stays within the scale above.
- Routing (when added): `react-router`. Public routes under `/`, HR routes under `/hr/*` behind authentication.
- Performance budget: first load JS < 200 kB gzip, LCP < 2.5s on a mid-range phone over 4G. Only the careers home is in the first bundle; every other page is a route-level `lazy` import in `main.jsx` (`lazyPage(...)`). Add new pages the same way, never as a static import in `main.jsx`.
- Seed/sample data must reflect a motorcycle dealership (service mechanic, parts clerk, sales consultant), not bicycles.

## 10. Definition of done for any UI change

- [ ] Uses only tokens from §3; no raw hex/px outside `:root`
- [ ] Looks right at 360px, 768px and 1280px
- [ ] Loading, empty, error and disabled states handled
- [ ] Keyboard-operable with a visible focus indicator
- [ ] Contrast meets AA; status not shown by color alone
- [ ] Copy follows §7
- [ ] Reuses existing components where possible

## 11. Anti-patterns (do not do)

- Multiple competing primary buttons on one screen
- Placeholder-as-label inputs; clearing a form on error
- Color-only status; red used for both brand and errors
- Carousels (except the explicit group-companies belt in §4), auto-playing media, modals on page load, cookie-wall style popups
- Gradient hero banners, glass/blur effects, heavy shadows
- Uppercase body copy or long labels (uppercase is for headings, buttons and nav only), centered long paragraphs, text over busy photos
- Infinite scroll for job lists (use pagination or "Load more")
- Inventing company facts, salaries, addresses or testimonials
