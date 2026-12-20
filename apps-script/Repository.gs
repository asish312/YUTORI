/** Private owner-only workbook adapter. Never deploy as Anyone. */
function owner_() {
  const p = PropertiesService.getScriptProperties();
  const owner = p.getProperty('OWNER_EMAIL'),
    active = Session.getActiveUser().getEmail();
  if (!owner || !active || active.toLowerCase() !== owner.toLowerCase())
    throw Error('Owner-only access.');
  requireWorldAccess_();
  return p;
}
function db_() {
  const p = owner_();
  if (p.getProperty('STAGING_ONLY') !== 'TRUE')
    throw Error('This build is staging-only. Set STAGING_ONLY=TRUE for a private workbook copy.');
  const id = p.getProperty('WORKBOOK_ID');
  if (!id) throw Error('Set WORKBOOK_ID.');
  return SpreadsheetApp.openById(id);
}
function table_(db, name, required = []) {
  const s = db.getSheetByName(name);
  if (!s) throw Error('Missing sheet: ' + name);
  const h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  while (h.length && h[h.length - 1] === '') h.pop();
  if (
    !h.length ||
    h.some((k) => !k) ||
    new Set(h).size !== h.length ||
    required.some((x) => !h.includes(x))
  )
    throw Error('Invalid headers: ' + name);
  const rows =
    s.getLastRow() > 1
      ? s
          .getRange(2, 1, s.getLastRow() - 1, h.length)
          .getValues()
          .map((r, i) =>
            Object.assign({ _row: i + 2 }, Object.fromEntries(h.map((k, j) => [k, r[j]])))
          )
      : [];
  return { s, h, rows };
}
function append_(t, obj) {
  const row = t.h.map((k) => ySafeCell_(obj[k] ?? '')),
    range = t.s.getRange(t.s.getLastRow() + 1, 1, 1, row.length);
  if (range.getFormulas()[0].some(Boolean)) throw Error('Write would overwrite a formula.');
  range.setValues([row]);
}
function patch_(t, row, obj) {
  const targets = Object.entries(obj).map(([key, value]) => {
    const i = t.h.indexOf(key);
    if (i < 0) throw Error('Unknown field ' + key);
    return { col: i + 1, value: ySafeCell_(value) };
  });
  if (!targets.length) return;
  const start = Math.min(...targets.map((t) => t.col)),
    end = Math.max(...targets.map((t) => t.col));
  const range = t.s.getRange(row, start, 1, end - start + 1);
  if (range.getFormulas()[0].some(Boolean)) throw Error('Write would overwrite a formula.');
  const values = range.getValues()[0].map(ySafeCell_);
  for (const target of targets) values[target.col - start] = target.value;
  range.setValues([values]);
}
function context_() {
  const db = db_();
  const cfg = Object.fromEntries(
    table_(db, 'Control_Center', ['config_key', 'config_value'])
      .rows.filter((r) => r.config_key)
      .map((r) => [r.config_key, r.config_value])
  );
  const tz = String(cfg.TIME_ZONE || db.getSpreadsheetTimeZone());
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  return {
    db,
    cfg,
    tz,
    today,
    activities: yActivities_(
      table_(db, 'Activity_Config', [
        'activity_id',
        'activity_name',
        'input_type',
        'aggregation_rule'
      ]).rows,
      cfg
    )
  };
}
function date_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (typeof v === 'number')
    return new Date(Date.UTC(1899, 11, 30) + v * 86400000).toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}
function writeEnabled_(c) {
  if (
    c.cfg.YUTORI_CONTRACT !== '0.2-staging' ||
    !yBool_(c.cfg.SYSTEM_ENABLED) ||
    yBool_(c.cfg.DRY_RUN_MODE)
  )
    throw Error('Writes disabled by Control_Center.');
}
/** Owner authorization precedes lock acquisition. No payload or identity in logs. */
function locked_(fn) {
  owner_();
  const l = LockService.getScriptLock();
  l.waitLock(15000);
  try {
    return fn();
  } finally {
    l.releaseLock();
  }
}
/** Caller holds the script lock. Fixed-size owner-only quota record, no per-day key growth. */
function mutationBudget_(c, cost = 1) {
  const limit =
    c.cfg.MAX_MUTATIONS_PER_MINUTE == null || c.cfg.MAX_MUTATIONS_PER_MINUTE === ''
      ? 60
      : Number(c.cfg.MAX_MUTATIONS_PER_MINUTE);
  if (!Number.isInteger(limit) || limit < 1 || limit > 600 || !Number.isInteger(cost) || cost < 1)
    throw Error('Invalid mutation quota.');
  const p = owner_(),
    key = 'YUTORI_MUTATION_WINDOW',
    window = Math.floor(Date.now() / 60000),
    raw = p.getProperty(key);
  let prev = null;
  if (raw) {
    try {
      prev = JSON.parse(raw);
    } catch (_) {
      throw Error('Mutation quota unavailable.');
    }
    if (!prev || !Number.isInteger(prev.window) || !Number.isInteger(prev.count) || prev.count < 0)
      throw Error('Mutation quota unavailable.');
  }
  const count = prev && prev.window >= window ? prev.count : 0;
  if (count + cost > limit)
    throw Error('Mutation rate limit reached. Retry after the current minute.');
  p.setProperty(
    key,
    JSON.stringify({ window: Math.max(window, prev ? prev.window : window), count: count + cost })
  );
}
/** Keep observability useful without leaking personal data, arguments, tokens or provider output. */
function mutation_(operation, fn, cost = 1) {
  const start = Date.now();
  let outcome = 'rejected';
  try {
    const value = locked_(() => {
      const c = context_();
      writeEnabled_(c);
      mutationBudget_(c, cost);
      return fn(c);
    });
    outcome = 'accepted';
    return value;
  } finally {
    try {
      console.log(
        JSON.stringify({
          event: 'yutori.mutation',
          operation,
          outcome,
          durationMs: Math.max(0, Date.now() - start)
        })
      );
    } catch (_) {}
  }
}

// BEGIN YUTORI ACCESS
// Generated from asish312/YUTORI/universe by scripts/universe.mjs. Do not edit.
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
// END YUTORI ACCESS
