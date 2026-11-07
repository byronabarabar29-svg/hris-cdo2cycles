/* Fills the reference page from the live, computed styles of the real app CSS (client/src/index.css).
   Classic script wrapped in an async function so the page also works when opened straight from disk. */
(async () => {
  const root = document.documentElement;
  const css = (node, prop) => getComputedStyle(node).getPropertyValue(prop).trim();
  const token = (name) => css(root, name);

  const toHex = (value) => {
    const m = value.match(/rgba?\(([^)]+)\)/);
    if (!m) return value;
    const [r, g, b] = m[1].split(/[,\s/]+/).filter(Boolean).slice(0, 3).map((n) => Math.round(parseFloat(n)));
    return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
  };
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const make = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => [...scope.querySelectorAll(s)];
  const px = (v) => parseFloat(v);
  const chip = (color) => `<span class="chip" style="background:${color}"></span>${toHex(color)}`;

  /* Measure only after Montserrat has loaded, otherwise widths come from the fallback font. */
  await Promise.all(['400', '700', '800'].map((w) => document.fonts.load(`${w} 16px Montserrat`).catch(() => [])));
  await document.fonts.ready;
  const fontLoaded = document.fonts.check('700 16px Montserrat');

  /* Reads a declared (not computed) value from the stylesheet, e.g. clamp(2rem, 8vw, 58px).
     Browsers block cssRules on file:// stylesheets, so this quietly returns null there. */
  function declared(selector, prop) {
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        if (rule.selectorText === selector) {
          const v = rule.style && rule.style.getPropertyValue(prop);
          if (v) return v.trim();
        }
      }
    }
    return null;
  }

  /* Table builder: columns = [{label, render(row)}], rows = any objects. Stacks into cards on small screens. */
  function buildTable(host, columns, rows) {
    const table = make('table', 'table');
    table.innerHTML = `<thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead>`;
    const tbody = make('tbody');
    rows.forEach((r) => tbody.append(make('tr', null, columns.map((c) => `<td data-label="${c.label}"><span>${c.render(r)}</span></td>`).join(''))));
    table.append(tbody);
    host.append(table);
  }

  /* Live measurements of one element. */
  function measure(node) {
    const r = node.getBoundingClientRect();
    const fs = px(css(node, 'font-size'));
    const lhRaw = css(node, 'line-height');
    return {
      width: +r.width.toFixed(1), height: +r.height.toFixed(1),
      fontSize: +fs.toFixed(2), lineHeight: lhRaw === 'normal' ? 1.2 : +(px(lhRaw) / fs).toFixed(2),
      weight: css(node, 'font-weight'), transform: css(node, 'text-transform'),
      padding: css(node, 'padding'), radius: css(node, 'border-radius'),
      borderWidth: css(node, 'border-top-width'), borderColor: toHex(css(node, 'border-top-color')),
      background: toHex(css(node, 'background-color')), color: toHex(css(node, 'color')),
    };
  }

  /* ---------- Colors ---------- */
  const colorRows = [];
  $$('.swatches[data-tokens]').forEach((grid) => {
    grid.dataset.tokens.split(';').forEach((entry) => {
      const [name, use] = entry.split('|');
      const hex = toHex(token(name));
      const w = contrast(hex, '#ffffff');
      grid.append(make('div', 'swatch',
        `<div class="swatch__color" style="background:var(${name})"></div>
         <div class="swatch__body">
           <div class="swatch__name">${name.slice(2)}</div>
           <code class="swatch__code">${name}</code>
           <code class="swatch__code">${hex}</code>
           <div class="swatch__use">${use}</div>
         </div>`));
      colorRows.push({ name, hex, onWhite: +w.toFixed(2) });
    });
  });

  const hexOf = (name) => toHex(token(name));
  const PAIRS = [
    ['--on-brand', '--brand', 'Header, brand buttons', 4.5],
    ['--on-accent', '--accent-strong', 'Accent button, header CTA', 4.5],
    ['--on-accent', '--accent', 'Brand red under white text (not used; for reference)', 4.5],
    ['--brand', '--page-bg', 'Headings (h1, h2)', 4.5],
    ['--ink', '--page-bg', 'Body text', 4.5],
    ['--muted', '--page-bg', 'Meta text', 4.5],
    ['--danger', '--page-bg', 'Error text', 4.5],
    ['--field-border', '--page-bg', 'Input border (UI component)', 3],
    ['--on-brand', '--brand-deep', 'Brand button hover', 4.5],
    ['--on-accent', '--accent-strong-hover', 'Accent button hover', 4.5],
    ['--success', '--success-bg', 'Success badge', 4.5],
    ['--warning', '--warning-bg', 'Warning badge', 4.5],
    ['--info', '--info-bg', 'Info badge', 4.5],
    ['--danger', '--danger-bg', 'Error badge', 4.5],
    ['--muted', '--surface-muted', 'Neutral badge', 4.5],
  ];
  const pairList = $('#pair-list');
  const pairResults = [];
  PAIRS.forEach(([fg, bg, use, need]) => {
    const ratio = contrast(hexOf(fg), hexOf(bg));
    const ok = ratio >= need;
    pairResults.push({ fg, bg, use, ratio: +ratio.toFixed(2), need, pass: ok });
    pairList.append(make('div', 'pair',
      `<div class="pair__sample" style="color:var(${fg});background:var(${bg})">Aa</div>
       <div class="pair__text"><strong>${fg.slice(2)} on ${bg.slice(2)}</strong><small>${use}</small></div>
       <div class="pair__result"><span class="${ok ? 'pass' : 'fail'}">${ok ? '&#10003;' : '&#10005;'} ${ratio.toFixed(2)}:1<small>${ok ? `Meets ${need}:1` : `Needs ${need}:1`}</small></span></div>`));
  });

  /* ---------- Typography ---------- */
  $('#font-family').textContent = token('--font-sans');
  const h1Declared = declared('.container h1', 'font-size');
  if (h1Declared) $('#h1-declared').innerHTML = `Heading 1 is declared as <code>${h1Declared}</code>.`;

  const TYPE_ROWS = [
    ['Heading 1', '#t-h1', 'Page title'],
    ['Heading 2', '#t-h2', 'Section title'],
    ['Card title (h3)', '#t-h3', 'Job title in a card'],
    ['Body', '#t-body', 'Paragraphs'],
    ['Meta', '#t-meta', 'Secondary details'],
    ['Button label', '#t-label', 'Buttons'],
    ['Nav link', '#h-header nav a', 'Header navigation'],
  ].map(([element, sel, use]) => ({ element, use, m: measure($(sel)) }));
  buildTable($('#type-table'), [
    { label: 'Element', render: (r) => r.element },
    { label: 'Size', render: (r) => `${r.m.fontSize}px <span class="mono">(${+(r.m.fontSize / 16).toFixed(3)}rem)</span>` },
    { label: 'Line height', render: (r) => r.m.lineHeight },
    { label: 'Weight', render: (r) => r.m.weight },
    { label: 'Case', render: (r) => (r.m.transform === 'none' ? 'Sentence' : r.m.transform) },
    { label: 'Color', render: (r) => chip(r.m.color) },
    { label: 'Use', render: (r) => r.use },
  ], TYPE_ROWS);
  const typeScale = TYPE_ROWS.map((r) => ({ element: r.element, ...r.m, rem: +(r.m.fontSize / 16).toFixed(3) }));

  /* ---------- Spacing ---------- */
  const spaceGrid = $('#space-grid');
  ['--space-8', '--space-14', '--space-16', '--space-24'].forEach((n) => {
    const v = token(n);
    spaceGrid.append(make('div', 'scale__item',
      `<span class="scale__label">${n} = ${v}</span><span class="scale__bar" style="width:calc(${v} * 3)"></span>`));
  });
  const cmax = token('--container-max');
  spaceGrid.append(make('div', 'scale__item',
    `<span class="scale__label">--container-max = ${cmax}</span><span class="scale__bar" style="width:${cmax}"></span>`));

  /* Padding overlays on real elements, drawn over the padding box (inside the border). */
  function drawPadding(el) {
    const stage = el.closest('.pad-stage');
    const cs = getComputedStyle(el);
    const sr = stage.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const o = make('div', 'pad-overlay');
    Object.assign(o.style, {
      left: `${er.left - sr.left + px(cs.borderLeftWidth)}px`, top: `${er.top - sr.top + px(cs.borderTopWidth)}px`,
      width: `${el.clientWidth}px`, height: `${el.clientHeight}px`,
      borderWidth: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
      borderRadius: cs.borderRadius,
    });
    stage.append(o);
    const pad = cs.paddingTop === cs.paddingBottom && cs.paddingLeft === cs.paddingRight
      ? (cs.paddingTop === cs.paddingLeft ? cs.paddingTop : `${cs.paddingTop} ${cs.paddingLeft}`)
      : `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`;
    $(`[data-pad-for="#${el.id}"]`).insertAdjacentHTML('beforeend',
      `<code>padding: ${pad} · ${er.width.toFixed(0)}&times;${er.height.toFixed(0)}px</code>`);
  }
  $$('[data-pad]').forEach(drawPadding);

  /* ---------- Radius ---------- */
  const radiusGrid = $('#radius-grid');
  [['--radius-sm', 'Inputs', 160, 44], ['--radius-md', 'Cards', 160, 88], ['--radius-pill', 'Buttons, CTA', 120, 33]]
    .forEach(([n, use, w, h]) => {
      radiusGrid.append(make('div', 'shape',
        `<div class="shape__box" style="width:${w}px;height:${h}px;border-radius:var(${n})"></div>
         <span class="shape__name">${use}</span><code>${n} = ${token(n)}</code>`));
    });

  /* ---------- Buttons + fields tables ---------- */
  const BTN_ROWS = [['Brand (default)', '#b-brand'], ['Accent', '#b-accent'], ['Link styled as button', '#b-link']]
    .map(([variant, sel]) => ({ variant, sel, m: measure($(sel)) }));
  buildTable($('#btn-table'), [
    { label: 'Variant', render: (r) => r.variant },
    { label: 'Size', render: (r) => `<span class="mono">${r.m.width} &times; ${r.m.height}px</span>` },
    { label: 'Label', render: (r) => `${r.m.fontSize}px / ${r.m.weight}` },
    { label: 'Padding', render: (r) => `<span class="mono">${r.m.padding}</span>` },
    { label: 'Radius', render: (r) => r.m.radius },
    { label: 'Background', render: (r) => chip(r.m.background) },
    { label: 'Text', render: (r) => chip(r.m.color) },
  ], BTN_ROWS);

  const STATE_ROWS = [['Default', '#s-default'], ['Hover', '#s-hover'], ['Focus-visible', '#s-focus'], ['Disabled', '#s-disabled'], ['Accent hover', '#s-accent-hover']]
    .map(([state, sel]) => {
      const cs = getComputedStyle($(sel));
      return {
        state, sel,
        background: toHex(cs.backgroundColor),
        outline: cs.outlineStyle === 'none' ? 'none' : `${cs.outlineWidth} solid ${toHex(cs.outlineColor)}, offset ${cs.outlineOffset}`,
        opacity: cs.opacity, cursor: cs.cursor,
      };
    });
  buildTable($('#state-table'), [
    { label: 'State', render: (r) => r.state },
    { label: 'Background', render: (r) => chip(r.background) },
    { label: 'Outline', render: (r) => r.outline },
    { label: 'Opacity', render: (r) => r.opacity },
    { label: 'Cursor', render: (r) => r.cursor },
  ], STATE_ROWS);

  const FIELD_ROWS = [['Text input', '#f-input'], ['Textarea', '#f-textarea']]
    .map(([field, sel]) => ({ field, sel, m: measure($(sel)) }));
  buildTable($('#field-table'), [
    { label: 'Field', render: (r) => r.field },
    { label: 'Height', render: (r) => `<span class="mono">${r.m.height}px</span>` },
    { label: 'Text', render: (r) => `${r.m.fontSize}px` },
    { label: 'Padding', render: (r) => `<span class="mono">${r.m.padding}</span>` },
    { label: 'Border', render: (r) => `${r.m.borderWidth} ${chip(r.m.borderColor)}` },
    { label: 'Radius', render: (r) => r.m.radius },
    { label: 'Background', render: (r) => chip(r.m.background) },
  ], FIELD_ROWS);

  /* ---------- Measured spec lists (cards, header) ---------- */
  const LABELS = { 'border-top-width': 'border-width', 'border-top-color': 'border-color' };
  const measured = {};
  BTN_ROWS.concat(FIELD_ROWS).forEach((r) => { measured[r.sel] = r.m; });
  STATE_ROWS.forEach((r) => { measured[r.sel] = { state: r.state, background: r.background, outline: r.outline, opacity: r.opacity }; });
  $$('dl.spec[data-for]').forEach((dl) => {
    const target = $(dl.dataset.for);
    const out = {};
    dl.dataset.props.split(',').forEach((p) => {
      let v = css(target, p);
      if (p === 'height' || p === 'width') v = target.getBoundingClientRect()[p].toFixed(1) + 'px';
      out[p] = /color/.test(p) ? toHex(v) : v;
      dl.append(make('div', null, `<dt>${LABELS[p] || p}</dt><dd>${/color/.test(p) ? chip(v) : v}</dd>`));
    });
    measured[dl.dataset.for] = out;
  });

  /* ---------- Responsive frames ---------- */
  const appCss = $('link[href$="index.css"]').href;
  const frameHtml = (open) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;800&display=swap">
<link rel="stylesheet" href="${appCss}"></head><body>
<header class="site-header${open ? ' is-open' : ''}"><a class="site-name" href="#">CDO 2 Cycles</a>
<button type="button" class="nav-toggle" aria-expanded="${open}" aria-controls="site-nav" aria-label="${open ? 'Close menu' : 'Open menu'}"><span class="nav-toggle__bar"></span><span class="nav-toggle__bar"></span><span class="nav-toggle__bar"></span></button>
<nav id="site-nav" aria-label="Main"><a href="#">Spare parts</a><a href="#">News</a><a href="#" aria-current="page">Careers</a><a href="#">Kando card</a><a href="#">Contact us</a><a href="#" class="cta">Apply now</a></nav></header>
<main class="container"><h1>CDO 2 Cycles Careers</h1>
<form class="card"><h2>Post a job</h2>
<div class="field"><label for="a">Title <span class="note">(required)</span></label><input id="a" placeholder="e.g. Service mechanic"></div>
<div class="field"><label for="b">Location <span class="note">(optional)</span></label><input id="b" placeholder="e.g. Cagayan de Oro"></div>
<div class="field"><label for="c">Description <span class="note">(required)</span></label><textarea id="c"></textarea></div>
<button type="button">Create job</button></form>
<h2>Open positions</h2>
<article class="card"><h3>Service mechanic</h3><p class="meta">Service · Cagayan de Oro · full-time</p><p>Repair, tune and inspect Yamaha motorcycles.</p><button type="button" class="accent">Apply now</button></article>
</main></body></html>`;
  // [viewport width, label, menu open, max visible height, hide on phones (it duplicates the page itself)]
  const FRAMES = [
    [360, 'Mobile, 360px', false, 520, true],
    [360, 'Mobile, 360px, menu open', true, 420, false],
    [768, 'Tablet, 768px', false, 520, false],
    [768, 'Tablet, 768px, menu open', true, 420, false],
    [1280, 'Desktop, 1280px', false, 520, false],
  ];
  const framesEl = $('#frames');
  const frameOverflow = [];
  const frameEls = FRAMES.map(([w, label, open, maxH, hideSm]) => {
    const block = make('div', 'frame-block', `<p class="frame-label">${label}</p>`);
    block.dataset.w = w;
    if (hideSm) { block.dataset.hideSm = ''; block.setAttribute('aria-hidden', 'true'); }
    const wrap = make('div', 'frame-wrap');
    const iframe = make('iframe');
    iframe.title = `${label} preview`;
    iframe.setAttribute('inert', '');
    iframe.style.width = `${w}px`;
    iframe.style.height = '600px';
    const f = { w, open, maxH, wrap, iframe, doc: null };
    f.loaded = new Promise((resolve) => {
      iframe.addEventListener('load', async () => {
        try {
          const doc = iframe.contentDocument;
          if (doc) {
            f.doc = doc;
            /* The frame is its own document: wait for its own font load before measuring. */
            await Promise.all(['400', '700', '800'].map((fw) => doc.fonts.load(`${fw} 16px Montserrat`).catch(() => [])));
            iframe.style.height = `${doc.documentElement.scrollHeight}px`;
            const sw = doc.documentElement.scrollWidth;
            if (sw > w + 1) frameOverflow.push({ width: w, scrollWidth: sw, label });
          }
        } catch { /* cross-origin frame: keep the default height */ }
        resolve();
      }, { once: true });
    });
    iframe.srcdoc = frameHtml(open);
    wrap.append(iframe);
    block.append(wrap);
    framesEl.append(block);
    return f;
  });
  function fitFrames() {
    const avail = framesEl.clientWidth;
    frameEls.forEach(({ w, maxH, wrap, iframe }) => {
      const scale = Math.min(1, avail / w);
      iframe.style.transform = `scale(${scale})`;
      wrap.style.width = `${w * scale}px`;
      wrap.style.height = `${Math.min(px(iframe.style.height) || 600, maxH) * scale}px`;
    });
  }
  window.addEventListener('resize', fitFrames);
  await Promise.all(frameEls.map((f) => f.loaded));
  fitFrames();

  /* Menu button measurements, taken from the real frames (the button is hidden at this page's desktop width). */
  const menu = {};
  const closed360 = frameEls[0].doc;
  const open360 = frameEls[1].doc;
  const open768 = frameEls[3].doc;
  if (closed360 && open360) {
    const rect = (d, sel) => d.querySelector(sel).getBoundingClientRect();
    const t = rect(closed360, '.nav-toggle');
    const bar = rect(closed360, '.nav-toggle__bar');
    const links = [...open360.querySelectorAll('#site-nav a')].map((a) => a.getBoundingClientRect().height);
    menu.button = { width: +t.width.toFixed(1), height: +t.height.toFixed(1) };
    menu.bar = { width: +bar.width.toFixed(1), height: +bar.height.toFixed(1) };
    menu.linkHeight = +Math.min(...links).toFixed(1);
    menu.headerClosed = +rect(closed360, '.site-header').height.toFixed(1);
    menu.headerOpen = +rect(open360, '.site-header').height.toFixed(1);
    menu.breakpoint = '1023px';
    menu.tabletUsesMenu = !!(open768 && getComputedStyle(open768.querySelector('.nav-toggle')).display !== 'none');
    const mdl = $('#menu-spec');
    const addRow = (label, html) => mdl.append(make('div', null, `<dt>${label}</dt><dd>${html}</dd>`));
    addRow('Shown below', 'max-width: 1023px (mobile and tablet)');
    addRow('Button size', `${menu.button.width} &times; ${menu.button.height}px`);
    addRow('Bars', `3 &times; ${menu.bar.width} &times; ${menu.bar.height}px, ${chip(getComputedStyle(closed360.querySelector('.nav-toggle__bar')).backgroundColor)}`);
    addRow('Menu link height', `${menu.linkHeight}px`);
    addRow('Header height', `${menu.headerClosed}px closed, ${menu.headerOpen}px open (360px wide)`);
    addRow('Open state', 'aria-expanded, Escape closes');
  }

  /* ---------- Known gaps (computed) ---------- */
  const gaps = [];
  const gap = (severity, html) => gaps.push({ severity, html });
  const btnH = BTN_ROWS[0].m.height;
  if (btnH < 44) gap('high', `Button height is ${btnH.toFixed(0)}px; DESIGN.md asks for a 44px minimum touch target.`);
  frameOverflow.forEach((f) => gap('high', `Layout overflows horizontally in the ${f.width}px frame (content is ${f.scrollWidth}px wide), so something is clipped or scrolls sideways. Check the header nav first.`));
  if (menu.button && menu.button.height < 44) gap('high', `The menu button is ${menu.button.height}px tall; it should be at least 44px.`);
  if (menu.linkHeight && menu.linkHeight < 44) gap('high', `Links in the open menu are ${menu.linkHeight}px tall; they should be at least 44px.`);
  if (menu.button && !menu.tabletUsesMenu) gap('medium', 'The menu button is not shown at tablet width (768px).');
  const linkH = BTN_ROWS[2].m.height;
  if (Math.abs(linkH - btnH) > 1) gap('medium', `A link styled as a button is ${linkH.toFixed(0)}px tall against ${btnH.toFixed(0)}px for a real button.`);
  /* Probes of the app stylesheet. They return null when the browser blocks reading it (file://),
     in which case nothing is claimed; tokens.json from the screenshot script is the canonical result. */
  const appRules = (() => {
    const sheet = [...document.styleSheets].find((s) => s.href && /index\.css(\?|$)/.test(s.href));
    try { return sheet ? [...sheet.cssRules] : null; } catch { return null; }
  })();
  const hasSelector = (re) => (appRules ? appRules.some((r) => r.selectorText && re.test(r.selectorText)) : null);
  if (hasSelector(/:hover/) === false) gap('medium', 'No hover styles are defined for buttons or links.');
  if (hasSelector(/:focus-visible/) === false) gap('medium', 'No focus-visible styles are defined for links, buttons or inputs.');
  if (hasSelector(/:disabled/) === false) gap('medium', 'No disabled style is defined for buttons.');
  if (!$('.field label')) gap('medium', 'The field specimen has no visible label.');
  if (BTN_ROWS[0].m.fontSize < 14) gap('low', `Button label is ${BTN_ROWS[0].m.fontSize}px uppercase bold, small for reading on mobile.`);
  const softAsText = appRules && appRules.some((r) => r.style && /brand-soft/.test(r.style.color || ''));
  if (softAsText) gap('medium', '<code>--brand-soft</code> is used as a text color but is only 4.24:1 on white; use <code>--brand</code> or <code>--muted</code> instead.');
  if (!['--success', '--warning', '--info'].every((n) => token(n))) gap('low', 'Success, warning or info status colors are missing.');
  const failing = pairResults.filter((p) => !p.pass && p.bg !== '--accent');
  failing.forEach((p) => gap('high', `${p.fg} on ${p.bg} (${p.use}) is ${p.ratio}:1, below ${p.need}:1.`));
  const order = { high: 0, medium: 1, low: 2 };
  gaps.sort((a, b) => order[a.severity] - order[b.severity]);
  const list = $('#gap-list');
  gaps.forEach((g) => list.append(make('li', null, `<span class="sev sev--${g.severity}">${g.severity[0].toUpperCase() + g.severity.slice(1)}</span><span>${g.html}</span>`)));

  /* ---------- Summary, nav state, back-to-top ---------- */
  const summary = $('#ref-summary');
  const highCount = gaps.filter((g) => g.severity === 'high').length;
  const colorsStat = make('a', 'stat', `<strong>${colorRows.length}</strong> color tokens`);
  colorsStat.href = '#colors';
  const gapsStat = make('a', 'stat', `<strong>${gaps.length}</strong> known gaps${highCount ? ` (<span class="fail">${highCount} high</span>)` : ''}`);
  gapsStat.href = '#gaps';
  const fontStat = make('span', 'stat', fontLoaded
    ? '<span class="pass">&#10003;</span> Montserrat loaded'
    : '<span class="fail">&#10005; Montserrat not loaded (fallback font)</span>');
  summary.append(colorsStat, gapsStat, fontStat);

  const navLinks = new Map($$('.ref-nav a').map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      navLinks.forEach((a) => a.removeAttribute('aria-current'));
      const a = navLinks.get(e.target.id);
      if (a) {
        a.setAttribute('aria-current', 'true');
        const ul = a.closest('ul');
        if (ul && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => io.observe(s));

  const toTop = $('#to-top');
  const onScroll = () => { toTop.hidden = window.scrollY < 600; };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Machine-readable dump for agents and the capture script */
  window.__designReference = { fontLoaded, colors: colorRows, pairs: pairResults, typeScale, measured, menu, gaps };
  document.body.dataset.ready = 'true';
})();
