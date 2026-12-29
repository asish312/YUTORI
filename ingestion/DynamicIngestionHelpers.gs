/**
 * File 3 of 3: DynamicIngestionHelpers.gs (v2.4.0 — UI, Registry, Validation & Sheet I/O)
 * Fixed in v2.4.0: removed duplicate shadowed definitions of applyRegistryDefaults_,
 * validatePayload_, and findDateColumn_ (restoring timestamp validation & _derive skipping),
 * and added '-' formula-prefix neutralization in sanitizeCell_.
 */

const YUTORI_DEFAULT_UI = Object.freeze({
  newspaper_delivery: {
    icon: '📰',
    label: 'Newspaper',
    status_labels: { YES: 'Delivered', NO: 'Missed', PAUSED: 'Paused' },
    status_icons: { YES: '✅', NO: '❌', PAUSED: '⏸️' }
  },
  walking_steps: { icon: '👟', label: 'Steps', unit: 'steps' },
  habit_log: { icon: '✦', label: 'Habit' },
  digital_discipline: { icon: '📱', label: 'Digital' },
  meal_log: { icon: '🍽️', label: 'Meal' },
  task_commitment: { icon: '✓', label: 'Task' },
  fuel_expense: { icon: '⛽', label: 'Fuel' },
  gas_cylinder: { icon: '🔥', label: 'Gas' }
});

const YUTORI_MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);

/* ---------- UI Formatting ---------- */

function getUiMeta_(eventType, rule) {
  const base = YUTORI_DEFAULT_UI[eventType] || { icon: '📌', label: titleCase_(eventType) };
  const custom = (rule && rule.field_rules && isPlainObject_(rule.field_rules._ui)) ? rule.field_rules._ui : {};
  return {
    icon: String(custom.icon || base.icon || '📌'),
    label: String(custom.label || base.label || titleCase_(eventType)),
    primary_field: String(custom.primary_field || base.primary_field || ''),
    unit: String(custom.unit || base.unit || ''),
    status_labels: Object.assign({}, base.status_labels || {}, isPlainObject_(custom.status_labels) ? custom.status_labels : {}),
    status_icons: Object.assign({}, base.status_icons || {}, isPlainObject_(custom.status_icons) ? custom.status_icons : {})
  };
}

function formatFriendlyDate_(dateStr, todayStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return String(dateStr || '');
  const p = dateStr.split('-').map(Number);
  const shortDate = p[2] + ' ' + YUTORI_MONTHS[p[1] - 1] + (p[0] !== Number(todayStr.split('-')[0]) ? ' ' + p[0] : '');
  const delta = diffDays_(dateStr, todayStr);
  if (delta === 0) return 'Today (' + shortDate + ')';
  if (delta === -1) return 'Yesterday (' + shortDate + ')';
  if (delta === 1) return 'Tomorrow (' + shortDate + ')';
  return shortDate;
}

function formatRecordValue_(eventType, rule, rec, includeStatusIcon, tz) {
  const r = rec || {};
  const ui = getUiMeta_(eventType, rule);
  const note = r.notes ? ' · ' + String(r.notes).trim().slice(0, 45) : '';
  const timeZone = tz || 'Asia/Kolkata';

  if (ui.primary_field && r[ui.primary_field] !== undefined && String(r[ui.primary_field]).trim() !== '') {
    const rawVal = r[ui.primary_field];
    const formatted = isNaN(Number(rawVal)) ? String(rawVal) : formatNumber_(rawVal);
    let rangeSuffix = '';
    const dur = (rule && rule.field_rules && isPlainObject_(rule.field_rules._derive) && isPlainObject_(rule.field_rules._derive.duration_hours))
      ? rule.field_rules._derive.duration_hours : null;
    if (dur && r[dur.start] && r[dur.end]) {
      rangeSuffix = formatTimeRange_(r[dur.start], r[dur.end], timeZone);
    }
    return formatted + (ui.unit ? ' ' + ui.unit : '') + rangeSuffix + note;
  }
  if (r.delivery_status !== undefined && String(r.delivery_status).trim() !== '') {
    const raw = String(r.delivery_status).trim();
    const upper = raw.toUpperCase();
    return (ui.status_labels[upper] || raw) + (includeStatusIcon && ui.status_icons[upper] ? ' ' + ui.status_icons[upper] : '') + note;
  }
  if (r.steps !== undefined && r.steps !== '') {
    const peak = r.peak_hour ? ' · peak ' + r.peak_hour + (r.peak_steps ? ' (' + formatNumber_(r.peak_steps) + ')' : '') : '';
    return formatNumber_(r.steps) + ' ' + (ui.unit || 'steps') + peak + note;
  }
  if (r.activity_id && r.status) {
    return titleCase_(r.activity_id) + ' · ' + String(r.status).toUpperCase() + note;
  }
  if (r.app && r.duration_minutes !== undefined && r.duration_minutes !== '') {
    const durMin = Math.round(Number(r.duration_minutes));
    const purp = r.purpose ? ' · ' + r.purpose : '';
    return r.app + ' · ' + (isFinite(durMin) ? durMin + ' min' : r.duration_minutes) + purp + note;
  }
  if (r.title && r.status) {
    return r.title + ' · ' + String(r.status).toUpperCase() + (r.due_time ? ' (' + r.due_time + ')' : '') + note;
  }
  if (r.amount_inr !== undefined && r.amount_inr !== '') {
    const parts = ['₹' + formatNumber_(r.amount_inr)];
    if (r.vehicle) parts.unshift(String(r.vehicle));
    if (r.odometer_km) parts.push(formatNumber_(r.odometer_km) + ' km');
    return parts.join(' · ') + note;
  }
  if (r.meal_type || r.description) {
    const meal = [r.meal_type ? titleCase_(r.meal_type) : '', r.description || ''].filter(Boolean).join(' — ');
    return meal + (r.calories ? ' (' + formatNumber_(r.calories) + ' kcal)' : '') + note;
  }
  return 'Logged' + note;
}

/* ---------- Defaults, Validation & Date Column (single canonical copies) ---------- */

function applyRegistryDefaults_(payload, rule, tz) {
  const out = Object.assign({}, payload);
  Object.entries(rule.field_rules).forEach(function (pair) {
    const f = pair[0], spec = pair[1];
    if (f.charAt(0) !== '_' && (out[f] === undefined || out[f] === null || String(out[f]).trim() === '') &&
        isPlainObject_(spec) && spec.default !== undefined && spec.auto === undefined) out[f] = spec.default;
  });
  const dateCol = findDateColumn_(rule);
  if (dateCol && (out[dateCol] === undefined || out[dateCol] === null || String(out[dateCol]).trim() === '')) out[dateCol] = todayDateStr_(tz);
  return out;
}

function validatePayload_(payload, rule, tz) {
  const out = Object.assign({}, payload);
  for (let i = 0; i < rule.required_fields.length; i++) {
    const f = rule.required_fields[i];
    if (out[f] === undefined || out[f] === null || String(out[f]).trim() === '') return { ok: false, error: 'Missing required field: ' + f };
  }
  const entries = Object.entries(rule.field_rules);
  for (let i = 0; i < entries.length; i++) {
    const field = entries[i][0];
    if (field.charAt(0) === '_' || out[field] === undefined || out[field] === null || out[field] === '') continue;
    const spec = parseSpec_(entries[i][1]);
    if (spec.type === 'date') {
      const d = resolveDateInput_(out[field], tz);
      if (!d) return { ok: false, error: 'Invalid date for ' + field };
      out[field] = d;
    } else if (spec.type === 'timestamp') {
      const ts = resolveTimestampInput_(out[field], tz);
      if (!ts) return { ok: false, error: 'Invalid timestamp for ' + field };
      out[field] = ts.iso;
    } else if (spec.type === 'bool' || spec.type === 'boolean') {
      const v = String(out[field]).trim().toLowerCase();
      if (['true', 'yes', '1', 'y'].indexOf(v) >= 0) out[field] = true;
      else if (['false', 'no', '0', 'n'].indexOf(v) >= 0) out[field] = false;
      else return { ok: false, error: 'Invalid boolean for ' + field };
    } else if (spec.type === 'int' || spec.type === 'integer' || spec.type === 'number') {
      const n = Number(out[field]);
      if (isNaN(n) || !isFinite(n)) return { ok: false, error: 'Invalid number for ' + field };
      if ((spec.type === 'int' || spec.type === 'integer') && !Number.isInteger(n)) return { ok: false, error: 'Must be whole number: ' + field };
      if (spec.min !== null && n < spec.min) return { ok: false, error: field + ' below min ' + spec.min };
      if (spec.max !== null && n > spec.max) return { ok: false, error: field + ' above max ' + spec.max };
      out[field] = n;
    } else if (spec.type === 'enum' && spec.allowed.length > 0) {
      const val = String(out[field]).trim();
      const hit = spec.allowed.find(function (a) { return a.toLowerCase() === val.toLowerCase(); });
      if (!hit) return { ok: false, error: field + ' must be one of: ' + spec.allowed.join(', ') };
      out[field] = hit;
    }
  }
  return { ok: true, data: out };
}

function findDateColumn_(rule) {
  const entries = Object.entries(rule.field_rules);
  for (let i = 0; i < entries.length; i++) if (entries[i][0].charAt(0) !== '_' && parseSpec_(entries[i][1]).type === 'date') return entries[i][0];
  return null;
}

function formatBatchUiMessage_(total, s) {
  const p = [];
  if (s.inserted) p.push('✅ ' + s.inserted + ' saved');
  if (s.updated) p.push('🔄 ' + s.updated + ' updated');
  if (s.already_exists || s.no_change) p.push('ℹ️ ' + (s.already_exists + s.no_change) + ' unchanged');
  if (s.rejected) p.push('⚠️ ' + s.rejected + ' blocked');
  if (s.errors) p.push('❌ ' + s.errors + ' failed');
  return 'Processed ' + total + ': ' + (p.join(', ') || 'Done');
}

function formatBatchTechMessage_(total, s) {
  return 'Batch ' + total + ': inserted=' + s.inserted + ', updated=' + s.updated +
    ', existing=' + s.already_exists + ', rejected=' + s.rejected + ', errors=' + s.errors;
}

/* ---------- Operational Logging & Tally ---------- */

function tallyOutcome_(s, o) {
  if (o === 'INSERTED') s.inserted++;
  else if (o === 'UPDATED') s.updated++;
  else if (o === 'ALREADY_EXISTS') s.already_exists++;
  else if (o === 'NO_CHANGE' || o === 'DRY_RUN_OK') s.no_change++;
  else if (['DUPLICATE_REJECTED', 'LOCKED_HISTORICAL_ROW', 'BACKFILL_TOO_OLD', 'FUTURE_DATE_BLOCKED'].indexOf(o) >= 0) s.rejected++;
  else s.errors++;
}

function commitOperationalLogs_(ss, cfg, ctx, requestId, count, summary, results, startedMs, warnings) {
  if (summary.inserted > 0 || summary.updated > 0) {
    try { updateControlCenterTimestamp_(ss, 'LAST_SUCCESSFUL_INGESTION_AT', nowIso_(ctx.timeZone)); }
    catch (e) { console.warn('Control_Center update failed:', e); warnings.push('Could not update LAST_SUCCESSFUL_INGESTION_AT'); }
  }
  try {
    const firstErr = results.find(function (r) { return Boolean(r.error_code); });
    writeRequestLog_(ss, {
      requestId: requestId, receivedAt: nowIso_(ctx.timeZone), source: ctx.source,
      action: count > 1 ? 'INGEST_BATCH' : 'INGEST_EVENT', status: deriveBatchStatus_(summary, count),
      recordsReceived: count, recordsAccepted: summary.inserted + summary.updated,
      recordsRejected: summary.rejected + summary.errors, duplicateCount: summary.already_exists + summary.no_change,
      durationMs: Date.now() - startedMs, errorCode: firstErr ? firstErr.error_code : '',
      schemaVersion: String(cfg.SCHEMA_VERSION || '1.0.0')
    });
  } catch (e) {
    console.warn('Ingestion_Log write failed:', e);
    warnings.push('Could not append audit row to Ingestion_Log');
  }
}

/* ---------- Core Utilities, Validation & Sheet I/O ---------- */

function getTargetSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const id = PropertiesService.getScriptProperties().getProperty('YUTORI_SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('No bound spreadsheet found. Open script from YUTORI or set YUTORI_SPREADSHEET_ID.');
}

function isPlainObject_(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function isTrue_(v) { return v === true || ['true', 'yes', '1'].indexOf(String(v || '').trim().toLowerCase()) >= 0; }
function safeErr_(err) { return err ? String(err.message || err).slice(0, 200) : 'Unexpected server error'; }
function sanitizeCell_(val) { return (typeof val === 'string' && /^[=+@-]/.test(val)) ? "'" + val : val; }
function todayDateStr_(tz) { return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'); }
function nowIso_(tz) { return Utilities.formatDate(new Date(), tz, "yyyy-MM-dd'T'HH:mm:ssXXX"); }
function titleCase_(str) { return String(str || '').replace(/[_-]+/g, ' ').trim().toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
function formatNumber_(val) { const n = Number(val); if (isNaN(n)) return String(val); const p = String(n).split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return p.join('.'); }

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function extractPayload_(req) {
  if (req && req.payload !== undefined && req.payload !== null && req.payload !== '') {
    if (typeof req.payload === 'string') {
      const t = req.payload.trim();
      if (!t) return { ok: true, data: {} };
      try {
        const parsed = JSON.parse(t);
        return isPlainObject_(parsed) ? { ok: true, data: parsed } : { ok: false, error: 'payload JSON must be an object' };
      } catch (e) { return { ok: false, error: 'Invalid JSON inside payload field' }; }
    }
    return isPlainObject_(req.payload) ? { ok: true, data: Object.assign({}, req.payload) } : { ok: false, error: 'payload must be a JSON object' };
  }
  const flat = {};
  if (isPlainObject_(req)) Object.keys(req).forEach(function (k) { if (!YUTORI_RESERVED_KEYS.has(k)) flat[k] = req[k]; });
  return { ok: true, data: flat };
}

function wrapEvent_(item, data) {
  return {
    event_id: item.event_id, event_type: item.event_type, conflict_policy: item.conflict_policy,
    force: isTrue_(item.force), allow_historical_update: isTrue_(item.allow_historical_update),
    allow_historical_insert: isTrue_(item.allow_historical_insert), allow_future: isTrue_(item.allow_future),
    payload: data
  };
}

function normalizeIncomingEvents_(req) {
  if (Array.isArray(req.events)) {
    const list = [];
    for (let i = 0; i < req.events.length; i++) {
      if (!isPlainObject_(req.events[i])) return { ok: false, error: 'events[' + i + '] must be a JSON object' };
      const ex = extractPayload_(req.events[i]);
      if (!ex.ok) return { ok: false, error: 'events[' + i + ']: ' + ex.error };
      list.push(wrapEvent_(req.events[i], ex.data));
    }
    return { ok: true, events: list };
  }
  if (isPlainObject_(req.event)) {
    const ex = extractPayload_(req.event);
    return ex.ok ? { ok: true, events: [wrapEvent_(req.event, ex.data)] } : { ok: false, error: ex.error };
  }
  if (req.event_type) {
    const ex = extractPayload_(req);
    return ex.ok ? { ok: true, events: [wrapEvent_(req, ex.data)] } : { ok: false, error: ex.error };
  }
  return { ok: false, error: 'Missing event_type or events array' };
}

function loadSheetState_(sheet, tz) {
  const lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  const headerIndex = {};
  headers.forEach(function (h, idx) { if (h) headerIndex[h] = idx; });
  const values = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  const eventIds = new Set();
  if ('event_id' in headerIndex) {
    const idx = headerIndex['event_id'];
    for (let i = Math.max(0, values.length - 1000); i < values.length; i++) if (values[i][idx]) eventIds.add(String(values[i][idx]).trim());
  }
  return { headers: headers, headerIndex: headerIndex, values: values, eventIds: eventIds, timeZone: tz };
}

function findMatch_(state, keyCols, key, tz) {
  if (!keyCols.length || !state.values.length) return { rowNumber: -1, rowValues: null, ageSeconds: null };
  for (let k = 0; k < keyCols.length; k++) if (!(keyCols[k] in state.headerIndex)) return { rowNumber: -1, rowValues: null, ageSeconds: null };
  const tsIdx = firstCol_(state.headerIndex, ['logged_at', 'ingested_at', 'created_at']), nowMs = Date.now();
  for (let i = state.values.length - 1; i >= 0; i--) {
    const row = state.values[i];
    if (keyCols.map(function (c) { return normCell_(row[state.headerIndex[c]], tz); }).join('|') === key) {
      return { rowNumber: i + 2, rowValues: row, ageSeconds: rowAgeSec_(row, tsIdx, nowMs) };
    }
  }
  return { rowNumber: -1, rowValues: null, ageSeconds: null };
}

function findFingerprintMatch_(state, cleanData, tz) {
  const audit = new Set(['event_id', 'logged_at', 'ingested_at', 'created_at', 'updated_at', 'source', 'is_test']);
  const cols = Object.keys(cleanData).filter(function (k) { return !audit.has(k) && (k in state.headerIndex); });
  if (!cols.length || !state.values.length) return { rowNumber: -1, rowValues: null, ageSeconds: null };
  const sig = cols.map(function (c) { return normCell_(cleanData[c], tz); }).join('|');
  const tsIdx = firstCol_(state.headerIndex, ['logged_at', 'ingested_at', 'created_at']), nowMs = Date.now();
  for (let i = state.values.length - 1; i >= 0; i--) {
    const row = state.values[i];
    if (cols.map(function (c) { return normCell_(row[state.headerIndex[c]], tz); }).join('|') === sig) {
      return { rowNumber: i + 2, rowValues: row, ageSeconds: rowAgeSec_(row, tsIdx, nowMs) };
    }
  }
  return { rowNumber: -1, rowValues: null, ageSeconds: null };
}

function findMissingDates_(state, rule, enriched, dateCol, todayStr, lookback, tz) {
  if (!(dateCol in state.headerIndex)) return [];
  const otherKeys = rule.key_columns.filter(function (c) { return c !== dateCol && (c in state.headerIndex); });
  const logged = new Set();
  for (let i = 0; i < state.values.length; i++) {
    const row = state.values[i];
    if (!otherKeys.every(function (c) { return normCell_(row[state.headerIndex[c]], tz) === normCell_(enriched[c], tz); })) continue;
    const d = normCell_(row[state.headerIndex[dateCol]], tz);
    if (d) logged.add(d);
  }
  const missing = [];
  for (let off = lookback; off >= 1; off--) {
    const d = addDays_(todayStr, -off);
    if (!logged.has(d)) missing.push(d);
  }
  return missing;
}

function buildRowData_(cleanData, eventId, nowIso, ctx) {
  return Object.assign({}, cleanData, {
    event_id: eventId, logged_at: cleanData.logged_at || nowIso, ingested_at: nowIso,
    created_at: cleanData.created_at || nowIso, updated_at: nowIso, source: cleanData.source || ctx.source, is_test: ctx.isTest
  });
}

function rowToObj_(headers, vals, tz) {
  const obj = {};
  headers.forEach(function (h, i) {
    if (!h) return;
    const v = vals[i];
    if (v instanceof Date && !isNaN(v.getTime())) obj[h] = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    else if (v !== '' && v !== null && v !== undefined) obj[h] = v;
  });
  return obj;
}

function readIngestionRegistry_(ss, warnings) {
  const sheet = ss.getSheetByName(YUTORI_SHEETS.REGISTRY);
  if (!sheet || sheet.getLastRow() < 2) return {};
  const rows = sheet.getDataRange().getValues();
  const hdrs = rows[0].map(function (h) { return String(h).trim(); });
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    const obj = {};
    hdrs.forEach(function (h, idx) { obj[h] = rows[i][idx]; });
    const key = String(obj.event_type || '').trim();
    if (!key) continue;
    let fieldRules = {}, configError = '';
    if (obj.field_rules_json) {
      try {
        fieldRules = JSON.parse(String(obj.field_rules_json));
        if (!isPlainObject_(fieldRules)) { configError = 'field_rules_json must be a JSON object for ' + key; fieldRules = {}; }
      } catch (e) { configError = 'Invalid JSON in field_rules_json for ' + key; if (warnings) warnings.push(configError); }
    }
    const policy = Object.assign({}, YUTORI_DEFAULT_POLICY, isPlainObject_(fieldRules._policy) ? fieldRules._policy : {});
    if (obj.edit_lock_days !== undefined && obj.edit_lock_days !== '') policy.edit_lock_days = Number(obj.edit_lock_days);
    if (obj.max_backfill_days !== undefined && obj.max_backfill_days !== '') policy.max_backfill_days = Number(obj.max_backfill_days);
    if (obj.max_future_days !== undefined && obj.max_future_days !== '') policy.max_future_days = Number(obj.max_future_days);

    map[key] = {
      enabled: obj.enabled === true || String(obj.enabled).toUpperCase() === 'TRUE',
      target_sheet: String(obj.target_sheet || '').trim(),
      write_mode: String(obj.write_mode || 'APPEND_IDEMPOTENT').trim().toUpperCase(),
      key_columns: String(obj.key_columns || '').split(/[|,]/).map(function (s) { return s.trim(); }).filter(Boolean),
      merge_mode: String(obj.merge_mode || 'PATCH').trim().toUpperCase(),
      dedupe_window_sec: Number(obj.dedupe_window_sec || 0) || 0,
      required_fields: String(obj.required_fields || '').split(/[|,]/).map(function (s) { return s.trim(); }).filter(Boolean),
      field_rules: fieldRules, policy: policy, config_error: configError
    };
  }
  return map;
}

function writeRequestLog_(ss, entry) {
  const sheet = ss.getSheetByName(YUTORI_SHEETS.LOG);
  if (!sheet || sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim().toLowerCase(); });
  const byName = {
    request_id: entry.requestId, received_at: entry.receivedAt, logged_at: entry.receivedAt,
    source: entry.source, action: entry.action, status: entry.status,
    records_received: entry.recordsReceived, records_accepted: entry.recordsAccepted,
    records_rejected: entry.recordsRejected, duplicate_count: entry.duplicateCount,
    duration_ms: entry.durationMs, error_code: entry.errorCode, schema_version: entry.schemaVersion
  };
  sheet.appendRow(headers.map(function (h) { return (h in byName) ? byName[h] : ''; }));
}

function readControlCenter_(ss, warnings) {
  const sheet = ss.getSheetByName(YUTORI_SHEETS.CONTROL);
  if (!sheet || sheet.getLastRow() < 2) { if (warnings) warnings.push('Control_Center missing; using defaults'); return {}; }
  const rows = sheet.getDataRange().getValues(), cfg = {};
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0] || '').trim();
    if (!k) continue;
    let v = rows[i][1];
    if (String(rows[i][2]).toUpperCase() === 'BOOLEAN') v = (v === true || String(v).toUpperCase() === 'TRUE');
    cfg[k] = v;
  }
  return cfg;
}

function updateControlCenterTimestamp_(ss, key, isoVal) {
  const sheet = ss.getSheetByName(YUTORI_SHEETS.CONTROL);
  if (!sheet || sheet.getLastRow() < 2) return;
  const keys = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < keys.length; i++) if (String(keys[i][0]).trim() === key) { sheet.getRange(i + 2, 2).setValue(isoVal); return; }
}

function parseSpec_(raw) {
  const out = { type: 'string', min: null, max: null, allowed: [] };
  if (isPlainObject_(raw)) {
    out.type = String(raw.type || 'string').toLowerCase();
    if (raw.min !== undefined) out.min = Number(raw.min);
    if (raw.max !== undefined) out.max = Number(raw.max);
    const arr = raw.enum || raw.values || raw.allowed;
    if (Array.isArray(arr)) { out.allowed = arr.map(function (s) { return String(s).trim(); }).filter(Boolean); if (out.allowed.length) out.type = 'enum'; }
    return out;
  }
  const parts = String(raw || '').split(':');
  out.type = parts[0].trim().toLowerCase();
  if (out.type === 'enum') { out.allowed = parts.slice(1).join(':').split(',').map(function (s) { return s.trim(); }).filter(Boolean); return out; }
  for (let i = 1; i < parts.length; i++) {
    if (parts[i].indexOf('min=') === 0) out.min = Number(parts[i].slice(4));
    if (parts[i].indexOf('max=') === 0) out.max = Number(parts[i].slice(4));
  }
  return out;
}

function hasKeepMax_(raw) {
  if (!raw) return false;
  return isPlainObject_(raw) ? String(raw.merge || '').toUpperCase() === 'KEEP_MAX' : String(raw).toUpperCase().indexOf('KEEP_MAX') >= 0;
}

function resolveDateInput_(val, tz) {
  if (val instanceof Date && !isNaN(val.getTime())) return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  const s = String(val).trim(), u = s.toUpperCase(), today = todayDateStr_(tz);
  if (u === 'TODAY') return today;
  if (u === 'YESTERDAY') return addDays_(today, -1);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
}

function diffDays_(aStr, bStr) {
  const a = aStr.split('-').map(Number), b = bStr.split('-').map(Number);
  return Math.round((Date.UTC(a[0], a[1] - 1, a[2], 12) - Date.UTC(b[0], b[1] - 1, b[2], 12)) / 86400000);
}

function addDays_(dateStr, delta) {
  const p = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + delta, 12));
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}

function buildKey_(data, cols, tz) { return cols.map(function (c) { return normCell_(data[c], tz); }).join('|'); }
function buildFingerprint_(data, tz) { return Object.keys(data).sort().map(function (k) { return k + '=' + normCell_(data[k], tz); }).join('|'); }
function rowAgeSec_(row, tsIdx, nowMs) { if (tsIdx < 0 || !row[tsIdx]) return null; const t = new Date(row[tsIdx]).getTime(); return isNaN(t) ? null : Math.max(0, (nowMs - t) / 1000); }
function firstCol_(idx, names) { for (let i = 0; i < names.length; i++) if (names[i] in idx) return idx[names[i]]; return -1; }
function deriveBatchStatus_(s, total) { return s.errors === total ? 'ERROR' : (s.rejected + s.errors > 0 && s.inserted + s.updated === 0 ? 'REJECTED' : (s.already_exists + s.no_change === total ? 'DUPLICATE' : 'ACCEPTED')); }
function errRes_(id, type, code, uiMsg, outcome, techMsg, uiTitle) { return { event_id: id, event_type: type, outcome: outcome || code, error_code: code, row_number: -1, ui_title: uiTitle || 'YUTORI', ui_message: uiMsg, message: techMsg || uiMsg }; }
function normCell_(val, tz) { return (val === null || val === undefined) ? '' : ((val instanceof Date && !isNaN(val.getTime())) ? Utilities.formatDate(val, tz, 'yyyy-MM-dd') : String(val).trim().toLowerCase()); }

// END OF FILE: DynamicIngestionHelpers.gs
