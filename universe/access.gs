// Additional project restriction. This never grants access to a workbook.
function parseWorldEmails_(raw) {
  const text = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!text) return { valid: true, restricted: false, users: [] };
  const entries = text
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const valid =
    entries.length > 0 &&
    entries.every((email) => /^[^\s@,;*]+@[^\s@,;*]+\.[^\s@,;*]+$/.test(email));
  return {
    valid,
    restricted: true,
    users: valid ? entries.filter((email, i) => entries.indexOf(email) === i) : []
  };
}

function requireWorldAccess_() {
  let raw = '';
  try {
    raw = String(
      PropertiesService.getScriptProperties().getProperty('WORLD_ALLOWED_USERS') || ''
    ).trim();
  } catch (_) {
    throw Error('Access restricted. This account cannot open this world.');
  }
  const policy = parseWorldEmails_(raw);
  if (!policy.restricted) return;
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!policy.valid || !active || !policy.users.includes(active)) {
    throw Error('Access restricted. This account cannot open this world.');
  }
}

function worldEscapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Unified HTTPS-only redirect URL for unauthorized web-app visitors.
function worldUnauthRedirectUrl_(fallbackUrl) {
  const isHttps = (url) => /^https:\/\/[^\s"'<>`]+$/i.test(url);
  try {
    const raw = String(
      PropertiesService.getScriptProperties().getProperty('UNAUTH_REDIRECT_URL') || ''
    ).trim();
    if (raw && isHttps(raw)) return raw;
  } catch (_) {}
  const fallback = String(fallbackUrl || '').trim();
  return fallback && isHttps(fallback) ? fallback : '';
}

// Shared HtmlService-safe unauthorized redirect (or restricted) card.
// Never pass emails, credentials, or raw exception messages into options.
function worldUnauthorizedPage_(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const appName = String(opts.appName || 'App').trim() || 'App';
  const safeName = worldEscapeHtml_(appName);
  const safeHint = worldEscapeHtml_(opts.hint || 'This account does not have access.');
  const safeCode = worldEscapeHtml_(opts.code || 'AUTH-DENIED');
  const safeReqId = worldEscapeHtml_(opts.reqId || '');
  const accent = /^#[0-9a-f]{6}$/i.test(String(opts.accent || '')) ? opts.accent : '#34F5C5';
  const redirectUrl = opts.redirectUrl
    ? /^https:\/\/[^\s"'<>`]+$/i.test(String(opts.redirectUrl).trim())
      ? String(opts.redirectUrl).trim()
      : ''
    : worldUnauthRedirectUrl_(opts.fallbackUrl);
  const metaRefresh = redirectUrl
    ? '<meta http-equiv="refresh" content="2;url=' + worldEscapeHtml_(redirectUrl) + '">'
    : '';
  const bodyAction = redirectUrl
    ? '<p>Opening the public ' +
      safeName +
      ' demo\u2026 If it does not open automatically, tap below.</p><a class="btn" href="' +
      worldEscapeHtml_(redirectUrl) +
      '" target="_top" rel="noopener noreferrer">' +
      worldEscapeHtml_(opts.buttonLabel || 'Open public ' + appName + ' demo') +
      '</a>'
    : '<p>Sign in with an authorized Google account or contact the owner.</p>';
  const redirectScript = redirectUrl
    ? '<script>(function(){var target=' +
      JSON.stringify(redirectUrl).replace(/</g, '\\u003c') +
      ';try{if(window.top&&window.top!==window){window.top.location.replace(target);return;}}catch(_){}try{window.location.replace(target);}catch(_){}})();</script>'
    : '';
  const html =
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    metaRefresh +
    '<title>' +
    safeName +
    (redirectUrl ? ' — Redirecting' : ' — Access restricted') +
    '</title>' +
    '<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:24px;display:grid;place-items:center;background:radial-gradient(ellipse at top,#10203a,#070B14 70%);color:#F1F5F9;font:15px/1.6 system-ui,-apple-system,sans-serif}.card{max-width:420px;width:100%;padding:28px;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:rgba(13,21,38,.92);box-shadow:0 20px 50px rgba(0,0,0,.45)}h1{margin:0 0 8px;font-size:1.35rem;color:' +
    accent +
    '}p{margin:8px 0;color:#CBD5E1}.btn{display:inline-block;margin-top:16px;padding:11px 18px;border-radius:10px;background:' +
    accent +
    ';color:#070B14;font-weight:600;text-decoration:none}.meta{margin-top:14px;font:12px ui-monospace,monospace;color:#94A3B8}</style>' +
    '</head><body><main class="card">' +
    '<h1>' +
    (redirectUrl ? 'Redirecting to ' + safeName : safeName) +
    '</h1>' +
    '<p>' +
    safeHint +
    '</p>' +
    bodyAction +
    '<p class="meta">Ref: ' +
    safeCode +
    (safeReqId ? ' · ' + safeReqId : '') +
    '</p></main>' +
    redirectScript +
    '</body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle(safeName + (redirectUrl ? ' — Redirecting' : ' — Access restricted'))
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover'
    );
}

// Return only destinations and opted-in dates/redacted pulses, never identities or credentials.
function worldLinks_(hideSky) {
  const properties = PropertiesService.getScriptProperties();
  return encodeURIComponent(
    JSON.stringify({
      sky: hideSky ? {} : worldSync_(),
      yutori: properties.getProperty('YUTORI_URL'),
      family: properties.getProperty('GROWINGTOGETHER_URL'),
      finora: properties.getProperty('FINORA_URL')
    })
  );
}

// Optional library calls are isolated from sign-in and normal business logic.
// The account must be explicitly enabled in this app and the library.
function worldSync_(kind, collect) {
  try {
    if (typeof UniverseSky === 'undefined') return {};
    const address = String(
      PropertiesService.getScriptProperties().getProperty('WORLD_SYNC_EMAIL') || ''
    )
      .trim()
      .toLowerCase();
    if (!address || address !== String(Session.getActiveUser().getEmail()).trim().toLowerCase())
      return {};
    if (!kind) return worldSnapshot_(UniverseSky.snapshot());
    const dates = collect();
    if (Array.isArray(dates)) UniverseSky.publish(kind, dates);
  } catch (_) {
    console.warn('Universe sync unavailable. Check library permissions and settings.');
  }
  return {};
}

// Optional owner-only redacted Life Pulse publisher (status/booleans/counts only).
function worldPulse_(world, collect) {
  try {
    if (typeof UniverseSky === 'undefined' || typeof UniverseSky.publishPulse !== 'function')
      return false;
    const address = String(
      PropertiesService.getScriptProperties().getProperty('WORLD_SYNC_EMAIL') || ''
    )
      .trim()
      .toLowerCase();
    if (!address || address !== String(Session.getActiveUser().getEmail()).trim().toLowerCase())
      return false;
    const payload = collect();
    if (payload && typeof payload === 'object') {
      UniverseSky.publishPulse(world, payload);
      return true;
    }
  } catch (_) {
    console.warn('Universe pulse unavailable. Check library permissions and settings.');
  }
  return false;
}

// Check the library boundary again before any data reaches a template or guide.
// Old or malformed library versions cannot add arbitrary fields to the page.
function worldSnapshot_(raw) {
  const result = {};
  const today = new Date().toISOString().slice(0, 10);
  function validDay(day) {
    if (
      typeof day !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      day.slice(0, 4) !== today.slice(0, 4)
    )
      return false;
    const date = new Date(day + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }
  for (const kind of ['habit', 'memory', 'win']) {
    if (Array.isArray(raw?.[kind])) result[kind] = [...new Set(raw[kind].filter(validDay))].sort();
  }
  const pulse = {};
  const count = (n) => Number.isInteger(n) && n >= 0 && n <= 9999;
  const { family, yutori, finora } = raw?.pulse || {};
  if (family?.updatedAt === today && typeof family.careDueSoon === 'boolean')
    pulse.family = { updatedAt: today, careDueSoon: family.careDueSoon };
  if (
    yutori?.updatedAt === today &&
    typeof yutori.habitObservedToday === 'boolean' &&
    count(yutori.openCount)
  )
    pulse.yutori = {
      updatedAt: today,
      habitObservedToday: yutori.habitObservedToday,
      openCount: yutori.openCount
    };
  if (
    finora?.updatedAt === today &&
    ['calm', 'watch', 'review'].includes(finora.status) &&
    count(finora.reviewCount)
  )
    pulse.finora = { updatedAt: today, status: finora.status, reviewCount: finora.reviewCount };
  if (Object.keys(pulse).length) result.pulse = pulse;
  return result;
}
