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
function worldLinks_() {
  const properties = PropertiesService.getScriptProperties();
  return encodeURIComponent(
    JSON.stringify({
      sky: worldSync_(),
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
    if (!kind) return UniverseSky.snapshot();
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
