// Regenerates design-reference screenshots + tokens.json (and screenshots of the running app).
//   npm run docs:screenshots
// Optional env: CHROME_PATH=<browser exe>, APP_URL=http://localhost:5173 (also captures the running app)
//
// The reference page is served from a tiny local static server (loopback, random port, only /docs,
// /client/src and /client/media) so stylesheets are same-origin and the page can read declared CSS values.
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const shotsDir = path.join(here, 'screenshots');
const appShots = path.join(repo, 'docs', 'screenshots');
const PAD = 24;     // gutter around each section crop (CSS px)
const CHUNK = 1800; // tall crops are split into slices of this height (CSS px)

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = CANDIDATES.find((p) => existsSync(p));
if (!executablePath) {
  console.error('No Chrome/Edge found. Set CHROME_PATH to a browser executable.');
  process.exit(1);
}

const VIEWPORTS = {
  desktop: { width: 1280, height: 900, deviceScaleFactor: 1 },
  mobile: { width: 390, height: 800, deviceScaleFactor: 2, isMobile: true },
};

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.resolve(repo, '.' + rel);
  const allowed = [path.join(repo, 'docs'), path.join(repo, 'client', 'src'), path.join(repo, 'client', 'media')].some((d) => file.startsWith(d + path.sep));
  if (!allowed || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const pageUrl = `http://127.0.0.1:${server.address().port}/docs/design-reference/index.html`;

/** Screenshot a page-coordinate box, split into slices if it is taller than CHUNK. Returns file names. */
async function clipShots(page, dir, name, box) {
  const n = Math.max(1, Math.ceil(box.height / CHUNK));
  const files = [];
  for (let i = 0; i < n; i++) {
    const y = box.y + i * CHUNK;
    const h = Math.min(CHUNK, box.y + box.height - y);
    const file = n === 1 ? `${name}.png` : `${name}-${String(i + 1).padStart(2, '0')}.png`;
    await page.screenshot({ path: path.join(dir, file), clip: { x: box.x, y, width: box.width, height: h }, captureBeyondViewport: true });
    files.push(file);
  }
  return files;
}

const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  let tokens;
  const consoleErrors = [];

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    const dir = path.join(shotsDir, name);
    rmSync(dir, { recursive: true, force: true }); // drop stale files from earlier runs
    mkdirSync(dir, { recursive: true });

    const page = await browser.newPage();
    page.on('pageerror', (e) => consoleErrors.push(`${name}: ${e.message}`));
    await page.setViewport(viewport);
    await page.goto(pageUrl, { waitUntil: 'networkidle0' });
    await page.waitForSelector('body[data-ready="true"]', { timeout: 20000 });
    // Sticky nav and the back-to-top button would cover content in crops, so pin/hide them for capture only.
    await page.addStyleTag({ content: '.ref-nav{position:static!important}.to-top{display:none!important}html{scroll-behavior:auto!important}.careers-group__track{animation:none!important;transform:none!important}' });
    await new Promise((r) => setTimeout(r, 300));

    const pageBox = await page.evaluate(() => ({ x: 0, y: 0, width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight }));
    const full = await clipShots(page, dir, 'full-page', pageBox);

    const boxes = await page.evaluate((pad) => [...document.querySelectorAll('section[data-shot]')].map((s) => {
      const r = s.getBoundingClientRect();
      const x = Math.max(0, r.left + scrollX - pad);
      return { id: s.id, x, y: Math.max(0, r.top + scrollY - pad), width: Math.min(document.documentElement.clientWidth - x, r.width + pad * 2), height: r.height + pad * 2 };
    }), PAD);
    let files = 0;
    for (const b of boxes) files += (await clipShots(page, dir, b.id, b)).length;
    console.log(`${name}: ${full.length} full-page slices + ${boxes.length} sections (${files} files)`);

    if (name === 'desktop') tokens = await page.evaluate(() => window.__designReference);
    await page.close();
  }

  writeFileSync(path.join(here, 'tokens.json'), JSON.stringify(tokens, null, 2) + '\n');
  console.log(`tokens.json written (${tokens.gaps.length} gaps)`);
  if (consoleErrors.length) console.warn('Page errors:', consoleErrors);

  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  try {
    const res = await fetch(appUrl);
    if (!res.ok) throw new Error(String(res.status));
    mkdirSync(appShots, { recursive: true });
    // Tablet is only captured for the app (the reference page itself is shot at desktop and mobile).
    const appViewports = { ...VIEWPORTS, tablet: { width: 768, height: 1024, deviceScaleFactor: 1 } };
    for (const [name, viewport] of Object.entries(appViewports)) {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      await page.goto(appUrl, { waitUntil: 'networkidle0' });
      // Freeze the running company belt so screenshots are deterministic.
      await page.addStyleTag({ content: '.careers-group__track{animation:none!important;transform:none!important}' });
      await page.screenshot({ path: path.join(appShots, `app-home-${name}.png`), fullPage: true });
      // Mobile and tablet collapse the nav behind a menu button: capture it open too.
      if (viewport.width < 1024) {
        await page.click('.nav-toggle');
        await new Promise((r) => setTimeout(r, 300)); // let the 150ms icon transition finish
        await page.mouse.move(viewport.width - 1, viewport.height - 1);
        await page.screenshot({ path: path.join(appShots, `app-home-${name}-menu-open.png`) });
      }
      await page.close();
    }
    console.log(`app screenshots written to docs/screenshots (from ${appUrl})`);
  } catch {
    console.log(`app not reachable at ${appUrl}; skipped docs/screenshots`);
  }
} finally {
  await browser.close();
  server.close();
}
