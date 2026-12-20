// Additional project restriction. This never grants access to a workbook.
function requireWorldAccess_() {
  const raw = String(
    PropertiesService.getScriptProperties().getProperty('WORLD_ALLOWED_USERS') || ''
  ).trim();
  if (!raw) return;
  const users = raw.split(',').map((email) => email.trim().toLowerCase());
  const active = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (
    !users.every((email) => /^[^\s@,;*]+@[^\s@,;*]+\.[^\s@,;*]+$/.test(email)) ||
    !active ||
    !users.includes(active)
  ) {
    throw Error('Access restricted. This account cannot open this world.');
  }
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
