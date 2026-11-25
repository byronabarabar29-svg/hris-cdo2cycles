// Reusable layout for every email the portal sends (invite, password reset, notices).
//
// Email clients ignore CSS variables and most stylesheets, so every style is
// inline and the layout is tables. The hex values below are copies of the
// tokens in client/src/index.css; keep them in sync by hand.
// Never pass HTML in: every string is escaped here.

const COLOR = {
  brand: '#143f90',        // --brand
  brandDeep: '#0a1f48',    // --brand-deep
  onBrand: '#ffffff',      // --on-brand
  onBrandMuted: '#c9d3e8', // --on-brand-muted
  ink: '#000000',          // --ink
  muted: '#666666',        // --muted
  border: '#e2e4e8',       // --border
  surface: '#ffffff',      // --surface
  page: '#f0f0f0',         // --surface-muted
  infoBg: '#eaf0fb',       // --info-bg
  danger: '#b00020',       // --danger
  dangerBg: '#fbe9ec',     // --danger-bg
}
// Single quotes: this string sits inside style="..." attributes.
const FONT = "Montserrat,'Helvetica Neue',Arial,sans-serif"

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char])

/** Only http(s) links are allowed in a button or fallback link. */
const safeUrl = (url) => (/^https?:\/\//i.test(url) ? url : '')

const paragraph = (text) =>
  `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:${COLOR.ink}">${escapeHtml(text)}</p>`

/**
 * Build one email.
 *
 * @param {object}   o
 * @param {string}   [o.preheader]  Inbox preview line (hidden in the body).
 * @param {string}   o.heading      Greeting or title, e.g. "Hi Juan,".
 * @param {string[]} [o.paragraphs] Body copy, plain text.
 * @param {{label:string,value:string}[]} [o.details] Key facts box (role, expiry...).
 * @param {{label:string,url:string}}     [o.action]  The one button.
 * @param {string}   [o.footnote]   Small print ("not you? ignore this").
 * @param {'info'|'warning'} [o.tone] 'warning' paints the details box red, for "was this you?" notices.
 * @returns {{html:string, text:string}}
 */
export function renderEmail({
  preheader = '', heading, paragraphs = [], details = [], action, footnote, tone = 'info',
}) {
  const url = action ? safeUrl(action.url) : ''
  const accent = tone === 'warning' ? COLOR.danger : COLOR.brand
  const accentBg = tone === 'warning' ? COLOR.dangerBg : COLOR.infoBg

  const detailsBlock = details.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:${accentBg};border-left:4px solid ${accent};border-radius:8px">
        <tr><td style="padding:14px 16px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${details.map((row) => `<tr>
            <td style="padding:3px 12px 3px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${COLOR.muted};width:38%;vertical-align:top">${escapeHtml(row.label)}</td>
            <td style="padding:3px 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${COLOR.ink};font-weight:700;vertical-align:top">${escapeHtml(row.value)}</td>
          </tr>`).join('')}
          </table>
        </td></tr></table>`
    : ''

  // "Bulletproof" button: the <a> is padded and the <td> carries the fill, so Outlook keeps the shape.
  // The wrapper row centers it (align="center" is what Outlook honors; margin:auto covers the rest).
  const button = url
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td align="center">
        <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr>
          <td align="center" bgcolor="${COLOR.brand}" style="border-radius:20px;background:${COLOR.brand}">
            <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 32px;font-family:${FONT};font-size:14px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${COLOR.onBrand};text-decoration:none;border-radius:20px">${escapeHtml(action.label)}</a>
          </td></tr></table>
       </td></tr></table>
       <p style="margin:0 0 24px;text-align:center;font-family:${FONT};font-size:12px;line-height:1.6;color:${COLOR.muted}">If the button does not work, copy this link into your browser:<br>
         <a href="${escapeHtml(url)}" style="color:${COLOR.brand};word-break:break-all">${escapeHtml(url)}</a></p>`
    : ''

  const note = footnote
    ? `<p style="margin:0;padding-top:16px;border-top:1px solid ${COLOR.border};font-family:${FONT};font-size:13px;line-height:1.6;color:${COLOR.muted}">${escapeHtml(footnote)}</p>`
    : ''

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:${COLOR.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.page}"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${COLOR.surface};border-radius:12px;overflow:hidden;border:1px solid ${COLOR.border}">
    <tr><td style="background:${COLOR.brandDeep};padding:20px 32px">
      <div style="font-family:${FONT};font-size:18px;font-weight:700;letter-spacing:.02em;color:${COLOR.onBrand}">CDO 2 Cycles</div>
      <div style="font-family:${FONT};font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:${COLOR.onBrandMuted};padding-top:2px">Careers &amp; HR Careers Portal</div>
    </td></tr>
    <tr><td style="padding:32px 32px 28px">
      <h1 style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:1.3;font-weight:700;color:${COLOR.ink}">${escapeHtml(heading)}</h1>
      ${paragraphs.map(paragraph).join('')}
      ${detailsBlock}${button}${note}
    </td></tr>
    <tr><td style="background:${COLOR.page};padding:16px 32px;font-family:${FONT};font-size:12px;line-height:1.6;color:${COLOR.muted}">
      This is an automated message from the CDO 2 Cycles HR Careers Portal. Please do not reply.<br>CDO 2 Cycles Marketing Corporation &middot; Cagayan de Oro, Philippines
    </td></tr>
  </table>
</td></tr></table></body></html>`

  const text = [
    heading, '', ...paragraphs,
    ...(details.length ? ['', ...details.map((row) => `${row.label}: ${row.value}`)] : []),
    ...(url ? ['', `${action.label}: ${url}`] : []),
    ...(footnote ? ['', footnote] : []),
    '', '-- CDO 2 Cycles HR Careers Portal (automated message, please do not reply)',
  ].join('\n')

  return { html, text }
}
