# Design reference

A living style guide for the CDO 2 Cycles Careers & HR Careers Portal. It renders the real `client/src/index.css`, so it cannot drift from the app.

| File | Purpose |
|---|---|
| `index.html` | Specimen page. Open it in a browser (double-click or `file://`); no server needed |
| `reference.js` | Reads tokens and measures the specimens from the live DOM; computes contrast pairs and known gaps |
| `styles.css` | Page layout only. Brand tokens and component rules come from `client/src/index.css` |
| `capture.mjs` | Screenshot script (puppeteer-core + installed Edge/Chrome). Serves this folder itself, so it needs no dev server |
| `tokens.json` | Generated: colors, contrast pairs, type scale, measured component sizes, known gaps (with severity) |
| `screenshots/desktop/`, `screenshots/mobile/` | Generated PNGs, see below |
| `../screenshots/` | Generated, only when the dev server is up: `app-home-desktop.png`, `app-home-tablet.png`, `app-home-mobile.png` of the running app, plus `app-home-tablet-menu-open.png` and `app-home-mobile-menu-open.png` with the menu open |

## Sections

`colors`, `typography`, `spacing`, `radius`, `buttons`, `forms`, `cards`, `header`, `responsive`, plus `gaps` (not screenshotted; read it in `tokens.json`).
Every specimen comes from the app's CSS (badged **Current**). Hover and focus are shown by forcing the `.is-hover` and `.is-focus` classes defined in `index.css`. If you add a not-yet-implemented design idea, badge it **Proposed** and style it only in `styles.css`, never in `index.css`.

## Screenshots

- One PNG per section in each of `desktop/` (1280px) and `mobile/` (390px, 2x), with a 24px gutter.
- A section taller than 1800px is split into `<section>-01.png`, `<section>-02.png`, and so on.
- `full-page-01.png`, `full-page-02.png`, ... are consecutive 1800px slices of the whole page. Prefer the per-section files.
- The sticky nav and back-to-top button are hidden during capture.

## Regenerate

```bash
npm run docs:screenshots
```

Run this after any change to `client/src/index.css` or the UI. Set `CHROME_PATH` if no browser is found, and `APP_URL` if the app is not on `http://localhost:5173`.

## For AI agents

1. Read [../../DESIGN.md](../../DESIGN.md) for the rules.
2. Look at `screenshots/desktop/<section>.png` and `screenshots/mobile/<section>.png` for the visual spec, or `tokens.json` for exact values.
3. After changing UI, run `npm run docs:screenshots`, look at the new images and `docs/screenshots/app-home-*.png`, and check `tokens.json` → `gaps`.

The specimens use the real classes (`.card`, `.site-header`, `button`, `.accent`) so they always match the app.
When you add a new component to the app, add a specimen section to `index.html` (`<section id="..." class="ref-section" data-shot>`) and it is captured automatically. Add it to the sticky nav list too.

## Notes

- Specimens are `inert`: they can't be focused, selected or hovered. This keeps them out of the page's heading outline and landmarks.
- `reference.js` is a classic script (not an ES module) so the page also opens from disk. On `file://` browsers block reading stylesheet rules, so the "declared" Heading 1 `clamp()` note is omitted there; the screenshot script serves the page over HTTP and includes it.
- The page loads Montserrat from Google Fonts, the same link as `client/index.html`. Offline, it falls back to Arial and says so in the summary.
