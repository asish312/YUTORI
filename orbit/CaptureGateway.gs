/**
 * Orbit Capture Gateway — Opt-In Authenticated Quick-Input & Smart Parse (v1.0)
 *
 * Strictly separated from the read-only `Orbit Widget Bridge` (`Bridge.gs`).
 * Deploy as its OWN Google Apps Script project with a separate `ORBIT_WRITE_TOKEN`
 * so widget snapshots never mix read and write credentials.
 *
 * Safety invariants:
 *   - Constant-time bearer comparison against `ORBIT_WRITE_TOKEN` (24+ chars, POST JSON body only).
 *   - `LockService.getScriptLock()` guards every sheet mutation.
 *   - Idempotent `requestId` deduplication via `CacheService` + sheet key checks.
 *   - Formula-injection neutralization (`= + - @ \t \r` prefixed with `'`) on all user text.
 *   - Never writes to any column whose header starts with `🔒` or any cell with a formula.
 *   - `parse_capture` uses Gemini Structured Outputs JSON and NEVER writes automatically.
 *
 * Required Script Properties:
 *   ORBIT_WRITE_TOKEN  (generate via `rotateCaptureKey()`)
 *   FINORA_SHEET_ID    (or FINORA)
 *   FAMILY_SHEET_ID    (or FAMILY)
 *   YUTORI_SHEET_ID    (or YUTORI)
 *   TZ                 (optional, default Asia/Kolkata)
 *   GEMINI_API_KEY     (optional — only needed for `parse_capture`)
 *   GEMINI_MODEL       (optional, default gemini-2.5-flash)
 */

const CAPTURE_VERSION = '1.0';
const CAPTURE_MAX_BODY = 4096;
const CAPTURE_MAX_SYNC_BODY = 32768;
const CAPTURE_DEFAULTS = Object.freeze({
  TZ: 'Asia/Kolkata',
  GEMINI_MODEL: 'gemini-2.5-flash'
});
const CAPTURE_IDEM_PREFIX = 'ORB_CAP_IDEM_';
const CAPTURE_ALLOWED_ACTIONS = [
  'ping',
  'parse_capture',
  'yutori_water_add',
  'yutori_habit_log',
  'yutori_task_create',
  'yutori_task_complete',
  'yutori_reflection_log',
  'yutori_day_sync',
  'family_memory_add',
  'family_prep_note',
  'finora_cash_expense',
  'finora_purpose_update',
  'finora_tag_passthrough'
];

function doGet() {
  return capJson_({
    ok: true,
    service: 'orbit-capture-gateway',
    version: CAPTURE_VERSION,
    message: 'Use HTTP POST with JSON body { action, token, requestId, ... }.'
  });
}

function doPost(e) {
  const started = Date.now();
  try {
    const raw = e && e.postData && e.postData.contents;
    if (typeof raw !== 'string' || !raw || raw.length > CAPTURE_MAX_SYNC_BODY) {
      return capJson_({ ok: false, error: 'INVALID_REQUEST' });
    }
    let body;
    try { body = JSON.parse(raw); }
    catch (_) { return capJson_({ ok: false, error: 'INVALID_JSON' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return capJson_({ ok: false, error: 'INVALID_REQUEST' });
    }
    const rawAction = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    if (rawAction !== 'yutori_day_sync' && raw.length > CAPTURE_MAX_BODY) {
      return capJson_({ ok: false, error: 'INVALID_REQUEST' });
    }

    const props = PropertiesService.getScriptProperties();
    const expected = String(props.getProperty('ORBIT_WRITE_TOKEN') || '').trim();
    if (!expected || expected.length < 24) {
      return capJson_({ ok: false, error: 'GATEWAY_NOT_CONFIGURED' });
    }
    const provided = typeof body.token === 'string' ? body.token.trim() : '';
    if (!capSafeEquals_(provided, expected)) {
      return capJson_({ ok: false, error: 'UNAUTHORIZED' });
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    if (CAPTURE_ALLOWED_ACTIONS.indexOf(action) === -1) {
      return capJson_({ ok: false, error: 'INVALID_ACTION' });
    }

    if (action === 'ping') {
      return capJson_({
        ok: true,
        version: CAPTURE_VERSION,
        aiParseEnabled: Boolean(String(props.getProperty('GEMINI_API_KEY') || '').trim()),
        ms: Date.now() - started
      });
    }

    // AI Natural-Text parse — STRICTLY zero writes!
    if (action === 'parse_capture') {
      const parsed = handleParseCapture_(props, body.text, body.localDate);
      parsed.ms = Date.now() - started;
      return capJson_(parsed);
    }

    // All write actions require a valid idempotent requestId
    const reqId = cleanRequestId_(body.requestId);
    if (!reqId) return capJson_({ ok: false, error: 'INVALID_REQUEST_ID' });

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(8000)) return capJson_({ ok: false, error: 'LOCK_BUSY' });

    try {
      const idemKey = CAPTURE_IDEM_PREFIX + reqId;
      const cache = CacheService.getScriptCache();
      if (cache && cache.get(idemKey)) {
        return capJson_({ ok: true, duplicate: true, action: action, requestId: reqId, ms: Date.now() - started });
      }

      const tz = capStrProp_(props, 'TZ', CAPTURE_DEFAULTS.TZ);
      const now = new Date();
      let result;

      if (action === 'yutori_water_add') result = writeYutoriWater_(props, tz, now, reqId, body);
      else if (action === 'yutori_habit_log') result = writeYutoriHabit_(props, tz, now, reqId, body);
      else if (action === 'yutori_task_create') result = writeYutoriTaskCreate_(props, tz, now, reqId, body);
      else if (action === 'yutori_task_complete') result = writeYutoriTaskComplete_(props, tz, now, body);
      else if (action === 'yutori_reflection_log') result = writeYutoriReflection_(props, tz, now, reqId, body);
      else if (action === 'yutori_day_sync') result = writeYutoriDaySync_(props, tz, now, reqId, body);
      else if (action === 'family_memory_add') result = writeFamilyMemory_(props, tz, now, body);
      else if (action === 'family_prep_note') result = writeFamilyPrepNote_(props, tz, now, body);
      else if (action === 'finora_cash_expense') result = writeFinoraCashExpense_(props, tz, now, reqId, body);
      else if (action === 'finora_purpose_update') result = writeFinoraNoteUpdate_(props, tz, now, body, false);
      else if (action === 'finora_tag_passthrough') result = writeFinoraNoteUpdate_(props, tz, now, body, true);
      else return capJson_({ ok: false, error: 'INVALID_ACTION' });

      if (result && result.ok && cache) {
        try { cache.put(idemKey, '1', 21600); } catch (_) {}
      }
      return capJson_(Object.assign({ action: action, requestId: reqId, ms: Date.now() - started }, result));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error('ORBIT_CAPTURE_ERR ' + capSafeErr_(err));
    return capJson_({ ok: false, error: 'INTERNAL_ERROR' });
  }
}

/** Generates a fresh 256-bit hex secret in ORBIT_WRITE_TOKEN (never prints token). */
function rotateCaptureKey() {
  const raw = [0, 1, 2, 3].map(function () { return Utilities.getUuid().replace(/-/g, ''); }).join('') + ':' + Date.now();
  const token = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); })
    .join('');
  PropertiesService.getScriptProperties().setProperty('ORBIT_WRITE_TOKEN', token);
  console.log('ORBIT_WRITE_TOKEN updated. Copy it from Script Properties into Scriptable.');
}

/**
 * Optional one-click editor helper: seeds missing non-secret defaults into
 * Script Properties without overwriting existing values or touching secrets/Sheet IDs.
 */
function initCaptureDefaultProperties() {
  const store = PropertiesService.getScriptProperties();
  const existing = store.getProperties();
  const seeded = [];
  const kept = [];
  const skippedEmpty = [];
  Object.keys(CAPTURE_DEFAULTS).forEach(function (key) {
    const raw = existing[key];
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      const value = String(CAPTURE_DEFAULTS[key]).trim();
      // Apps Script Project Settings does not allow saving empty strings.
      if (!value) {
        skippedEmpty.push(key);
        return;
      }
      store.setProperty(key, value);
      seeded.push(key);
    } else {
      kept.push(key);
    }
  });
  console.log(JSON.stringify({ seededCount: seeded.length, seeded: seeded, keptCount: kept.length, skippedEmpty: skippedEmpty }));
  return { seeded: seeded, kept: kept, skippedEmpty: skippedEmpty };
}

/** Safe header check across all 3 workbooks (zero writes, zero PII logged). */
function verifyCaptureGateway() {
  const props = PropertiesService.getScriptProperties();
  const check = function (keys, sheetName) {
    const id = getSheetId_(props, keys);
    if (!id) return { ok: false, reason: 'MISSING_ID' };
    const ss = SpreadsheetApp.openById(id);
    const sh = ss.getSheetByName(sheetName);
    return { ok: Boolean(sh), sheet: sheetName };
  };
  const usingDefaults = Object.keys(CAPTURE_DEFAULTS).filter(function (key) {
    const raw = props.getProperty(key);
    return raw === null || raw === undefined || String(raw).trim() === '';
  });
  const report = {
    tokenConfigured: String(props.getProperty('ORBIT_WRITE_TOKEN') || '').trim().length >= 24,
    aiParseEnabled: Boolean(String(props.getProperty('GEMINI_API_KEY') || '').trim()),
    usingDefaults: usingDefaults,
    yutoriRaw: check(['YUTORI_SHEET_ID', 'YUTORI'], 'Raw_Events'),
    yutoriTasks: check(['YUTORI_SHEET_ID', 'YUTORI'], 'Commitments'),
    familyMemories: check(['FAMILY_SHEET_ID', 'FAMILY'], 'MEMORIES & MILESTONES'),
    familyImm: check(['FAMILY_SHEET_ID', 'FAMILY'], 'Immunisation Schedule'),
    finoraTx: check(['FINORA_SHEET_ID', 'FINORA'], 'Transaction Log')
  };
  console.log(JSON.stringify(report));
  return report;
}

// ============================================================================
// YUTORI Write Handlers (Raw_Events + Commitments)
// ============================================================================

function writeYutoriWater_(props, tz, now, reqId, body) {
  if (typeof body.litres !== 'number' || !Number.isFinite(body.litres) || body.litres <= 0 || body.litres > 5) {
    return { ok: false, error: 'INVALID_LITRES' };
  }
  const litres = body.litres;
  return appendYutoriRawEvent_(props, tz, now, reqId, {
    event_type: 'ACTIVITY_OBSERVATION',
    domain: 'HEALTH',
    activity_id: 'WATER_INTAKE',
    metric_code: 'WATER_LITRES',
    value_number: Math.round(litres * 100) / 100,
    value_text: cleanCellText_(body.note || '', 120),
    unit: 'LITRES',
    local_date: body.localDate
  });
}

function writeYutoriHabit_(props, tz, now, reqId, body) {
  const actId = normalizeActivityId_(body.activityId || body.activity_id || body.tag || '');
  if (!actId) return { ok: false, error: 'INVALID_ACTIVITY_ID' };
  const status = normalizeHabitStatus_(body.status);
  if (!status) return { ok: false, error: 'INVALID_STATUS' };
  const rawVal = body.valueNumber === undefined || body.valueNumber === null || body.valueNumber === '' ? (status === 'DONE' ? 1 : 0) : Number(body.valueNumber);
  if (typeof body.valueNumber === 'boolean' || !Number.isFinite(rawVal) || rawVal < 0 || rawVal > 100000) {
    return { ok: false, error: 'INVALID_VALUE' };
  }
  if (body.localDate !== undefined && body.localDate !== '' && !validIsoDate_(body.localDate)) {
    return { ok: false, error: 'INVALID_DATE' };
  }
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const eventType = status === 'MISSED' ? 'ACTIVITY_MISSED' : (status === 'SKIPPED' ? 'ACTIVITY_EXEMPT' : 'ACTIVITY_OBSERVATION');
  const metricCode = status === 'MISSED' ? 'MISSED' : (status === 'SKIPPED' ? 'SKIPPED' : 'COMPLETED');
  const logicalIdemKey = 'HABIT_' + day + '_' + actId + '_' + status;
  return appendYutoriRawEvent_(props, tz, now, reqId, {
    event_type: eventType,
    domain: 'RHYTHM',
    activity_id: actId,
    metric_code: metricCode,
    value_number: rawVal,
    value_text: cleanCellText_(body.note || '', 180),
    unit: cleanCellText_(body.unit || 'COUNT', 24),
    local_date: day,
    idempotency_key: logicalIdemKey
  });
}

function writeYutoriReflection_(props, tz, now, reqId, body) {
  const text = cleanCellText_(body.note || body.text || '', 320);
  if (!text) return { ok: false, error: 'EMPTY_REFLECTION' };
  return appendYutoriRawEvent_(props, tz, now, reqId, {
    event_type: 'REFLECTION',
    domain: 'REFLECTION',
    activity_id: 'DAILY_REFLECTION',
    metric_code: 'NOTE',
    value_number: '',
    value_text: text,
    unit: 'TEXT',
    local_date: body.localDate
  });
}

function appendYutoriRawEvent_(props, tz, now, reqId, fields) {
  const id = getSheetId_(props, ['YUTORI_SHEET_ID', 'YUTORI']);
  if (!id) return { ok: false, error: 'MISSING_YUTORI_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Raw_Events');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const idemCol = headers.indexOf('idempotency_key');
  const idemKey = fields.idempotency_key ? String(fields.idempotency_key).trim() : ('ORBIT-' + reqId);
  if (idemCol !== -1 && sh.getLastRow() > 1) {
    const existing = sh.getRange(2, idemCol + 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '') === idemKey) return { ok: true, duplicate: true, eventId: 'ORB-' + reqId, idempotencyKey: idemKey };
    }
  }
  const day = validIsoDate_(fields.local_date) || capDate_(now, tz);
  const isoNow = now.toISOString();
  const record = {
    event_id: 'ORB-' + reqId,
    idempotency_key: idemKey,
    occurred_at: isoNow,
    local_date: day,
    event_type: fields.event_type,
    domain: fields.domain,
    activity_id: fields.activity_id,
    metric_code: fields.metric_code,
    value_number: fields.value_number,
    value_text: fields.value_text,
    unit: fields.unit,
    source: 'ORBIT_QUICK',
    source_record_id: reqId,
    captured_at: isoNow,
    quality_status: 'VALID',
    schema_version: 'v1.0',
    payload_json: JSON.stringify({ via: 'orbit-capture' })
  };
  const row = headers.map(function (h) { return record[h] !== undefined ? record[h] : ''; });
  sh.appendRow(row);
  SpreadsheetApp.flush();
  return { ok: true, duplicate: false, eventId: record.event_id, localDate: day };
}

function writeYutoriTaskCreate_(props, tz, now, reqId, body) {
  if (body.localDate !== undefined && body.localDate !== '' && !validIsoDate_(body.localDate)) {
    return { ok: false, error: 'INVALID_DATE' };
  }
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const parsed = parseNoteTaskLine_(body.title || '', day);
  if (!parsed) return { ok: false, error: 'EMPTY_TITLE' };
  const title = cleanCellText_(parsed.title, 180);
  if (!title) return { ok: false, error: 'EMPTY_TITLE' };
  const id = getSheetId_(props, ['YUTORI_SHEET_ID', 'YUTORI']);
  if (!id) return { ok: false, error: 'MISSING_YUTORI_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Commitments');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const taskId = 'YUT-T-' + reqId;
  const idCol = headers.indexOf('task_id');
  const titleCol = headers.indexOf('title');
  const statusCol = headers.indexOf('status');
  const normTarget = normalizeTaskKey_(parsed.title);
  if (sh.getLastRow() > 1) {
    const existingVals = sh.getDataRange().getValues();
    for (let i = 1; i < existingVals.length; i++) {
      const rowId = idCol !== -1 ? String(existingVals[i][idCol] || '').trim() : '';
      if (rowId === taskId) return { ok: true, duplicate: true, taskId: taskId };
      if (titleCol !== -1 && statusCol !== -1) {
        const rowStatus = String(existingVals[i][statusCol] || '').trim().toUpperCase();
        const rowKey = normalizeTaskKey_(String(existingVals[i][titleCol] || ''));
        if (rowStatus === 'OPEN' && rowKey && rowKey === normTarget) {
          return { ok: true, duplicate: true, taskId: rowId, title: title };
        }
      }
    }
  }
  const isoNow = now.toISOString();
  const carriedFrom = validIsoDate_(body.carriedFrom || body.carried_forward_from) || parsed.carriedFrom || '';
  const estMins = (typeof body.estimatedMinutes === 'number' && Number.isFinite(body.estimatedMinutes) && body.estimatedMinutes >= 0 && body.estimatedMinutes <= 1440)
    ? Math.round(body.estimatedMinutes)
    : (parsed.estimatedMinutes !== null ? parsed.estimatedMinutes : '');
  const noteParts = [cleanCellText_(body.note || '', 180), parsed.url ? cleanCellText_(parsed.url, 180) : ''].filter(Boolean);
  const finalStatus = body.status && String(body.status).trim().toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'OPEN';
  const record = {
    task_id: taskId,
    local_date: day,
    title: title,
    domain: cleanCellText_(body.domain || 'FOCUS', 32) || 'FOCUS',
    priority: ['P1', 'P2', 'P3'].indexOf(body.priority) !== -1 ? body.priority : 'P2',
    estimated_minutes: estMins,
    actual_minutes: finalStatus === 'COMPLETED' && estMins !== '' ? estMins : '',
    status: finalStatus,
    carried_forward_from: carriedFrom,
    source: cleanCellText_(body.source || 'ORBIT_QUICK', 32) || 'ORBIT_QUICK',
    created_at: isoNow,
    updated_at: isoNow,
    notes: noteParts.join(' | ').slice(0, 240)
  };
  sh.appendRow(headers.map(function (h) { return record[h] !== undefined ? record[h] : ''; }));
  SpreadsheetApp.flush();
  return { ok: true, duplicate: false, taskId: taskId, localDate: day, title: title, status: finalStatus, carriedFrom: carriedFrom };
}

function writeYutoriTaskComplete_(props, tz, now, body) {
  const targetId = String(body.taskId || '').trim();
  const targetKey = normalizeTaskKey_(body.title || '');
  if (!targetId && !targetKey) return { ok: false, error: 'MISSING_TASK_TARGET' };
  const id = getSheetId_(props, ['YUTORI_SHEET_ID', 'YUTORI']);
  if (!id) return { ok: false, error: 'MISSING_YUTORI_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Commitments');
  if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'TASK_NOT_FOUND' };
  const vals = sh.getDataRange().getValues();
  const headers = vals[0].map(String);
  const idCol = headers.indexOf('task_id');
  const titleCol = headers.indexOf('title');
  const statusCol = headers.indexOf('status');
  const updCol = headers.indexOf('updated_at');
  if (statusCol === -1) return { ok: false, error: 'SCHEMA_MISMATCH' };
  let completedMatchId = '';
  for (let i = 1; i < vals.length; i++) {
    const rowId = idCol !== -1 ? String(vals[i][idCol] || '').trim() : '';
    const rowKey = titleCol !== -1 ? normalizeTaskKey_(String(vals[i][titleCol] || '')) : '';
    const status = String(vals[i][statusCol] || '').trim().toUpperCase();
    if (targetId && rowId === targetId) {
      if (status === 'COMPLETED') return { ok: true, duplicate: true, taskId: rowId };
      sh.getRange(i + 1, statusCol + 1).setValue('COMPLETED');
      if (updCol !== -1) sh.getRange(i + 1, updCol + 1).setValue(now.toISOString());
      SpreadsheetApp.flush();
      return { ok: true, duplicate: false, taskId: rowId };
    }
    if (!targetId && targetKey && rowKey === targetKey) {
      if (status === 'OPEN') {
        sh.getRange(i + 1, statusCol + 1).setValue('COMPLETED');
        if (updCol !== -1) sh.getRange(i + 1, updCol + 1).setValue(now.toISOString());
        SpreadsheetApp.flush();
        return { ok: true, duplicate: false, taskId: rowId };
      }
      if (status === 'COMPLETED' && !completedMatchId) completedMatchId = rowId;
    }
  }
  if (completedMatchId) return { ok: true, duplicate: true, taskId: completedMatchId };
  return { ok: false, error: 'TASK_NOT_FOUND' };
}

function writeYutoriDaySync_(props, tz, now, reqId, body) {
  if (body.localDate !== undefined && body.localDate !== '' && !validIsoDate_(body.localDate)) {
    return { ok: false, error: 'INVALID_DATE' };
  }
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const mode = String(body.mode || 'sync').trim().toLowerCase();
  if (mode !== 'sync' && mode !== 'close') return { ok: false, error: 'INVALID_MODE' };

  const habits = Array.isArray(body.habits) ? body.habits : [];
  const tasks = Array.isArray(body.tasks) ? body.tasks : [];
  const digital = Array.isArray(body.digital) ? body.digital : [];
  if (habits.length > 30 || tasks.length > 50 || digital.length > 30) {
    return { ok: false, error: 'BATCH_TOO_LARGE' };
  }

  const summary = {
    localDate: day,
    mode: mode,
    habits: { saved: 0, duplicate: 0, skipped: 0 },
    tasks: { created: 0, completed: 0, duplicate: 0, ignored: 0 },
    digital: { saved: 0, updated: 0, skipped: 0 },
    errors: []
  };

  // 1. Habits (idempotent per day + activityId + status)
  const seenHabits = {};
  for (let i = 0; i < habits.length; i++) {
    const h = habits[i];
    if (!h || typeof h !== 'object' || Array.isArray(h)) {
      summary.errors.push({ scope: 'habits', index: i, error: 'INVALID_ITEM' });
      continue;
    }
    const actId = normalizeActivityId_(h.activityId || h.activity_id || h.tag || h.title || '');
    const status = normalizeHabitStatus_(h.status);
    if (!actId || !status) {
      summary.errors.push({ scope: 'habits', index: i, error: !actId ? 'INVALID_ACTIVITY_ID' : 'INVALID_STATUS' });
      continue;
    }
    const dedupe = actId + '|' + status;
    if (seenHabits[dedupe]) {
      summary.habits.duplicate++;
      continue;
    }
    seenHabits[dedupe] = true;
    const hRes = writeYutoriHabit_(props, tz, now, reqId + '_h' + i, {
      activityId: actId,
      status: status,
      valueNumber: h.valueNumber,
      note: h.note || '',
      unit: h.unit || 'COUNT',
      localDate: day
    });
    if (!hRes.ok) summary.errors.push({ scope: 'habits', index: i, error: hRes.error });
    else if (hRes.duplicate) summary.habits.duplicate++;
    else summary.habits.saved++;
  }

  // 2. Tasks (Apple Notes lines or structured task objects; auto-creates missed-prior completed tasks)
  const seenTasks = {};
  const openCarryForward = [];
  for (let i = 0; i < tasks.length; i++) {
    const rawItem = tasks[i];
    const isStr = typeof rawItem === 'string';
    if (!isStr && (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem))) {
      summary.errors.push({ scope: 'tasks', index: i, error: 'INVALID_ITEM' });
      continue;
    }
    const rawLine = isStr ? rawItem : String(rawItem.title || rawItem.text || '');
    const parsed = parseNoteTaskLine_(rawLine, day);
    if (!parsed) {
      summary.tasks.ignored++;
      continue;
    }
    const explicitStatus = !isStr && rawItem.status ? String(rawItem.status).trim().toUpperCase() : '';
    const status = explicitStatus === 'COMPLETED' || explicitStatus === 'DONE'
      ? 'COMPLETED'
      : (explicitStatus === 'OPEN' ? 'OPEN' : (parsed.completed ? 'COMPLETED' : 'OPEN'));
    const tKey = normalizeTaskKey_(parsed.title);
    if (!tKey) {
      summary.tasks.ignored++;
      continue;
    }
    if (seenTasks[tKey]) {
      summary.tasks.duplicate++;
      continue;
    }
    seenTasks[tKey] = status;

    if (status === 'COMPLETED') {
      const doneRes = writeYutoriTaskComplete_(props, tz, now, {
        taskId: !isStr ? (rawItem.taskId || '') : '',
        title: parsed.title
      });
      if (doneRes.ok) {
        if (doneRes.duplicate) summary.tasks.duplicate++;
        else summary.tasks.completed++;
      } else if (doneRes.error === 'TASK_NOT_FOUND') {
        const createDone = writeYutoriTaskCreate_(props, tz, now, reqId + '_t' + i, {
          title: rawLine,
          localDate: day,
          status: 'COMPLETED',
          priority: !isStr ? rawItem.priority : 'P2',
          estimatedMinutes: !isStr ? rawItem.estimatedMinutes : undefined,
          note: !isStr ? (rawItem.note || '') : '',
          source: 'DAY_SYNC'
        });
        if (createDone.ok) summary.tasks.completed++;
        else summary.errors.push({ scope: 'tasks', index: i, error: createDone.error });
      } else {
        summary.errors.push({ scope: 'tasks', index: i, error: doneRes.error });
      }
    } else {
      openCarryForward.push(parsed.title);
      const openRes = writeYutoriTaskCreate_(props, tz, now, reqId + '_t' + i, {
        title: rawLine,
        localDate: day,
        status: 'OPEN',
        priority: !isStr ? rawItem.priority : 'P2',
        estimatedMinutes: !isStr ? rawItem.estimatedMinutes : undefined,
        note: !isStr ? (rawItem.note || '') : '',
        source: 'DAY_SYNC'
      });
      if (!openRes.ok) summary.errors.push({ scope: 'tasks', index: i, error: openRes.error });
      else if (openRes.duplicate) summary.tasks.duplicate++;
      else summary.tasks.created++;
    }
  }

  // 3. Optional Digital Discipline flush from Data Jar rolling buffer
  if (digital.length) {
    const digRes = writeYutoriDigitalBatch_(props, tz, now, reqId, day, digital);
    summary.digital = digRes.counts;
    if (digRes.errors && digRes.errors.length) {
      digRes.errors.forEach(function (e) { summary.errors.push(e); });
    }
  }

  return {
    ok: true,
    partial: summary.errors.length > 0,
    summary: summary,
    carryForwardTitles: openCarryForward
  };
}

function writeYutoriDigitalBatch_(props, tz, now, reqId, day, items) {
  const counts = { saved: 0, updated: 0, skipped: 0 };
  const errors = [];
  const id = getSheetId_(props, ['YUTORI_SHEET_ID', 'YUTORI']);
  if (!id) return { counts: counts, errors: [{ scope: 'digital', index: 0, error: 'MISSING_YUTORI_SHEET' }] };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Digital_Discipline');
  if (!sh) {
    counts.skipped = items.length;
    return { counts: counts, errors: [] };
  }
  const lastCol = sh.getLastColumn();
  if (lastCol < 1) {
    counts.skipped = items.length;
    return { counts: counts, errors: [] };
  }
  const headers = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const dateCol = headers.indexOf('local_date');
  const appCol = headers.indexOf('app');
  const durCol = headers.indexOf('duration_minutes');
  const openCol = headers.indexOf('open_count');
  const firstCol = headers.indexOf('first_seen_at');
  const lastSeenCol = headers.indexOf('last_seen_at');
  const updCol = headers.indexOf('updated_at');
  const vals = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getValues() : [];
  const rowByKey = {};
  if (dateCol !== -1 && appCol !== -1) {
    for (let i = 0; i < vals.length; i++) {
      const rawDate = vals[i][dateCol];
      const dateStr = rawDate instanceof Date && !isNaN(rawDate.getTime())
        ? capDate_(rawDate, tz)
        : String(rawDate || '').trim().slice(0, 10);
      const k = dateStr + '|' + String(vals[i][appCol] || '').trim().toLowerCase();
      rowByKey[k] = i + 2;
    }
  }
  const isoNow = now.toISOString();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || typeof it !== 'object' || Array.isArray(it)) {
      errors.push({ scope: 'digital', index: i, error: 'INVALID_ITEM' });
      continue;
    }
    const app = cleanCellText_(it.app || '', 60);
    if (!app) {
      errors.push({ scope: 'digital', index: i, error: 'EMPTY_APP' });
      continue;
    }
    const rawDur = it.durationMinutes !== undefined ? it.durationMinutes : it.duration_minutes;
    const dur = rawDur === undefined || rawDur === null || rawDur === '' ? '' : Number(rawDur);
    if (typeof rawDur === 'boolean' || (dur !== '' && (!Number.isFinite(dur) || dur < 0 || dur > 1440))) {
      errors.push({ scope: 'digital', index: i, error: 'INVALID_DURATION' });
      continue;
    }
    const rawOpens = it.openCount !== undefined ? it.openCount : it.open_count;
    const opens = rawOpens === undefined || rawOpens === null || rawOpens === '' ? '' : Number(rawOpens);
    if (typeof rawOpens === 'boolean' || (opens !== '' && (!Number.isFinite(opens) || opens < 0 || opens > 5000))) {
      errors.push({ scope: 'digital', index: i, error: 'INVALID_OPEN_COUNT' });
      continue;
    }
    const firstSeen = cleanCellText_(it.firstSeenAt || it.first_seen_at || '', 24);
    const lastSeen = cleanCellText_(it.lastSeenAt || it.last_seen_at || '', 24);
    const key = day + '|' + app.toLowerCase();
    const existingRow = rowByKey[key];
    if (existingRow) {
      if (durCol !== -1 && dur !== '') sh.getRange(existingRow, durCol + 1).setValue(Math.round(dur * 100) / 100);
      if (openCol !== -1 && opens !== '') sh.getRange(existingRow, openCol + 1).setValue(Math.round(opens));
      if (firstCol !== -1 && firstSeen) sh.getRange(existingRow, firstCol + 1).setValue(firstSeen);
      if (lastSeenCol !== -1 && lastSeen) sh.getRange(existingRow, lastSeenCol + 1).setValue(lastSeen);
      if (updCol !== -1) sh.getRange(existingRow, updCol + 1).setValue(isoNow);
      counts.updated++;
    } else {
      const record = {
        event_id: 'DIG-' + reqId + '-' + i,
        local_date: day,
        app: app,
        duration_minutes: dur === '' ? '' : Math.round(dur * 100) / 100,
        purpose: cleanCellText_(it.purpose || '', 60),
        worth: ['Yes', 'No', 'Mixed'].indexOf(it.worth) !== -1 ? it.worth : '',
        notes: cleanCellText_(it.notes || '', 180),
        open_count: opens === '' ? '' : Math.round(opens),
        first_seen_at: firstSeen,
        last_seen_at: lastSeen,
        classification_source: cleanCellText_(it.classificationSource || 'DATA_JAR', 32),
        source: 'DAY_SYNC',
        created_at: isoNow,
        updated_at: isoNow
      };
      sh.appendRow(headers.map(function (h) { return record[h] !== undefined ? record[h] : ''; }));
      rowByKey[key] = sh.getLastRow();
      counts.saved++;
    }
  }
  SpreadsheetApp.flush();
  return { counts: counts, errors: errors };
}

// ============================================================================
// GrowingTogether Write Handlers (Strictly skips 🔒 formula columns!)
// ============================================================================

function writeFamilyMemory_(props, tz, now, body) {
  const title = cleanCellText_(body.title || '', 120);
  const note = cleanCellText_(body.note || '', 300);
  if (!title) return { ok: false, error: 'EMPTY_MEMORY' };
  const id = getSheetId_(props, ['FAMILY_SHEET_ID', 'FAMILY']);
  if (!id) return { ok: false, error: 'MISSING_FAMILY_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('MEMORIES & MILESTONES');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headerRow = 4;
  const headers = sh.getRange(headerRow, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const targetRow = Math.max(sh.getLastRow() + 1, headerRow + 1);
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const category = cleanCellText_(body.category || 'Milestone', 40);

  const map = {
    'Date': day,
    'Category': category,
    'Milestone / Experience': title,
    "Child's Words / What Happened": note
  };
  let wrote = 0;
  const rowRange = sh.getRange(targetRow, 1, 1, headers.length);
  const existingFormulas = typeof rowRange.getFormulas === 'function' ? rowRange.getFormulas()[0] : [];
  headers.forEach(function (h, idx) {
    // NEVER write into any locked/formula column!
    if (h.indexOf('🔒') !== -1) return;
    if (map[h] === undefined || map[h] === '') return;
    if (existingFormulas && existingFormulas[idx]) return;
    const cell = sh.getRange(targetRow, idx + 1);
    if (!existingFormulas.length && typeof cell.getFormula === 'function' && cell.getFormula()) return;
    cell.setValue(map[h]);
    wrote++;
  });
  SpreadsheetApp.flush();
  return wrote > 0 ? { ok: true, row: targetRow, localDate: day } : { ok: false, error: 'SCHEMA_MISMATCH' };
}

function writeFamilyPrepNote_(props, tz, now, body) {
  const note = cleanCellText_(body.note || '', 180);
  if (!note) return { ok: false, error: 'EMPTY_NOTE' };
  const id = getSheetId_(props, ['FAMILY_SHEET_ID', 'FAMILY']);
  if (!id) return { ok: false, error: 'MISSING_FAMILY_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Immunisation Schedule');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headerRow = 11;
  const lastRow = sh.getLastRow();
  if (lastRow <= headerRow) return { ok: false, error: 'NO_VACCINES' };
  const vals = sh.getRange(headerRow, 1, lastRow - headerRow + 1, sh.getLastColumn()).getValues();
  const headers = vals[0].map(String);
  const nameCol = headers.indexOf('Vaccine Name');
  const noteCol = headers.indexOf('Notes / Reminders');
  const doneCol = headers.indexOf('Done');
  if (nameCol === -1 || noteCol === -1) return { ok: false, error: 'SCHEMA_MISMATCH' };
  const matchName = String(body.vaccineName || '').trim().toLowerCase();

  for (let i = 1; i < vals.length; i++) {
    const vName = String(vals[i][nameCol] || '').trim();
    if (!vName || /ROADMAP/i.test(vName)) continue;
    const isDone = doneCol !== -1 && (vals[i][doneCol] === true || String(vals[i][doneCol]).toUpperCase() === 'TRUE');
    if (matchName ? vName.toLowerCase().indexOf(matchName) !== -1 : !isDone) {
      const sheetRow = headerRow + i;
      const cell = sh.getRange(sheetRow, noteCol + 1);
      if (typeof cell.getFormula === 'function' && cell.getFormula()) return { ok: false, error: 'FORMULA_PROTECTED' };
      const existing = String(vals[i][noteCol] || '').trim();
      const updated = existing ? (existing + ' | ' + note).slice(0, 400) : note;
      cell.setValue(cleanCellText_(updated, 400));
      SpreadsheetApp.flush();
      return { ok: true, row: sheetRow, vaccineName: vName };
    }
  }
  return { ok: false, error: 'VACCINE_NOT_FOUND' };
}

// ============================================================================
// FINORA Write Handlers (Pending/Review cash expense + User Notes updates)
// ============================================================================

function writeFinoraCashExpense_(props, tz, now, reqId, body) {
  if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount <= 0 || body.amount > 500000) {
    return { ok: false, error: 'INVALID_AMOUNT' };
  }
  const amt = body.amount;
  const merchant = cleanCellText_(body.merchant || body.title || 'Cash Expense', 80);
  const category = cleanCellText_(body.category || 'Miscellaneous', 60);
  const note = cleanCellText_(body.note || '', 200);
  const id = getSheetId_(props, ['FINORA_SHEET_ID', 'FINORA']);
  if (!id) return { ok: false, error: 'MISSING_FINORA_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Transaction Log');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const txId = 'ORB-' + reqId.slice(0, 14).toUpperCase();
  const idCol = headers.indexOf('Transaction ID');
  if (idCol !== -1 && sh.getLastRow() > 1) {
    const existing = sh.getRange(2, idCol + 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '') === txId) return { ok: true, duplicate: true, transactionId: txId };
    }
  }
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const dtStr = day + ' ' + Utilities.formatDate(now, tz, 'HH:mm:ss');
  const isoNow = now.toISOString();
  const record = {
    'Transaction ID': txId,
    'DateTime': dtStr,
    'Amount': -Math.round(amt * 100) / 100,
    'Bank': 'Cash',
    'Account Type': 'Cash',
    'Merchant': merchant,
    'Category': category,
    'User Notes': note,
    'Type': 'expense',
    'Instrument': 'Cash',
    'Account': 'Cash Wallet',
    'Is Recurring': false,
    'Is Internal Transfer': false,
    'Needs Review': true,
    'Schema Version': 'v1.0.0',
    'Review Status': 'Pending',
    'Review Reason': 'Captured via Orbit Quick Input',
    'Validation Flag': 'NEEDS_REVIEW',
    'Created At': isoNow,
    'Last Updated At': isoNow,
    'Source ID': 'ORBIT_QUICK',
    'Is Investment': false,
    'Is Card Payment': false,
    'Flow Direction': 'OUT',
    'Audit Trail': 'ORBIT_CAPTURE ' + isoNow,
    'Budget Month': day.slice(0, 7)
  };
  sh.appendRow(headers.map(function (h) { return record[h] !== undefined ? record[h] : ''; }));
  SpreadsheetApp.flush();
  return { ok: true, duplicate: false, transactionId: txId, budgetMonth: day.slice(0, 7) };
}

function writeFinoraNoteUpdate_(props, tz, now, body, tagPassThrough) {
  if (typeof body.transactionId !== 'string') return { ok: false, error: 'INVALID_TXN_ID' };
  const txId = body.transactionId.trim();
  if (!txId || txId.length > 64) return { ok: false, error: 'INVALID_TXN_ID' };
  const note = cleanCellText_(body.note || '', 200);
  if (!tagPassThrough && !note) return { ok: false, error: 'EMPTY_NOTE' };
  const id = getSheetId_(props, ['FINORA_SHEET_ID', 'FINORA']);
  if (!id) return { ok: false, error: 'MISSING_FINORA_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Transaction Log');
  if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'TXN_NOT_FOUND' };
  const vals = sh.getDataRange().getValues();
  const headers = vals[0].map(String);
  const idCol = headers.indexOf('Transaction ID');
  const noteCol = headers.indexOf('User Notes');
  const updCol = headers.indexOf('Last Updated At');
  const auditCol = headers.indexOf('Audit Trail');
  if (idCol === -1 || noteCol === -1) return { ok: false, error: 'SCHEMA_MISMATCH' };
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][idCol] || '').trim() !== txId) continue;
    const prev = String(vals[i][noteCol] || '').trim();
    const next = tagPassThrough
      ? (/\[PASS-THROUGH\]/i.test(prev) ? prev : ((prev ? prev + ' ' : '') + '[PASS-THROUGH]' + (note ? ' ' + note : '')))
      : (prev ? prev + ' | ' + note : note);
    sh.getRange(i + 1, noteCol + 1).setValue(cleanCellText_(next, 350));
    if (updCol !== -1) sh.getRange(i + 1, updCol + 1).setValue(now.toISOString());
    if (auditCol !== -1) {
      const oldAudit = String(vals[i][auditCol] || '').trim();
      sh.getRange(i + 1, auditCol + 1).setValue((oldAudit ? oldAudit + '; ' : '') + (tagPassThrough ? 'ORBIT_PASS_THROUGH' : 'ORBIT_NOTE') + ' ' + now.toISOString());
    }
    SpreadsheetApp.flush();
    return { ok: true, transactionId: txId, tagged: Boolean(tagPassThrough) };
  }
  return { ok: false, error: 'TXN_NOT_FOUND' };
}

// ============================================================================
// Gemini Natural-Text Smart Capture Parser (ZERO WRITES!)
// ============================================================================

function handleParseCapture_(props, rawText, localDate) {
  const text = cleanCellText_(rawText || '', 280);
  if (!text) return { ok: false, error: 'EMPTY_TEXT' };
  const apiKey = String(props.getProperty('GEMINI_API_KEY') || '').trim();
  if (!apiKey) return { ok: false, error: 'GEMINI_NOT_CONFIGURED' };
  const model = capStrProp_(props, 'GEMINI_MODEL', CAPTURE_DEFAULTS.GEMINI_MODEL);
  if (!/^[a-zA-Z0-9_.-]+$/.test(model)) return { ok: false, error: 'INVALID_MODEL' };

  const schema = {
    type: 'OBJECT',
    required: ['world', 'captureAction', 'summary', 'confidence'],
    properties: {
      world: { type: 'STRING', enum: ['YUTORI', 'GROWING', 'FINORA'] },
      captureAction: {
        type: 'STRING',
        enum: ['yutori_water_add', 'yutori_habit_log', 'yutori_task_create', 'yutori_reflection_log', 'family_memory_add', 'family_prep_note', 'finora_cash_expense']
      },
      summary: { type: 'STRING', description: 'Short confirmation summary (max 70 chars).' },
      amount: { type: 'NUMBER' },
      litres: { type: 'NUMBER' },
      merchant: { type: 'STRING' },
      category: { type: 'STRING' },
      title: { type: 'STRING' },
      note: { type: 'STRING' },
      confidence: { type: 'STRING', enum: ['HIGH', 'MEDIUM', 'LOW'] }
    }
  };
  const prompt = [
    'Classify this quick personal life note into ONE structured capture preview.',
    'Do not invent amounts or facts not in the note. Keep summary under 70 chars.',
    'Note: ' + text
  ].join('\n');

  const resp = UrlFetchApp.fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': apiKey },
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 200,
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      }),
      muteHttpExceptions: true
    }
  );
  if (resp.getResponseCode() !== 200) return { ok: false, error: 'AI_PARSE_FAILED' };
  const data = JSON.parse(resp.getContentText());
  const partText = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || '';
  let parsed;
  try { parsed = JSON.parse(partText); } catch (_) { return { ok: false, error: 'AI_INVALID_JSON' }; }
  const valid = validateParsedCapture_(parsed, localDate);
  if (!valid) return { ok: false, error: 'AI_INVALID_PAYLOAD' };
  return { ok: true, preview: valid, readOnlyPreview: true };
}

function validateParsedCapture_(obj, localDate) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const allowedActions = ['yutori_water_add', 'yutori_habit_log', 'yutori_task_create', 'yutori_reflection_log', 'family_memory_add', 'family_prep_note', 'finora_cash_expense'];
  if (allowedActions.indexOf(obj.captureAction) === -1) return null;
  const summary = cleanCellText_(obj.summary || '', 80);
  if (!summary) return null;
  const out = {
    world: ['YUTORI', 'GROWING', 'FINORA'].indexOf(obj.world) !== -1 ? obj.world : 'YUTORI',
    captureAction: obj.captureAction,
    summary: summary,
    confidence: ['HIGH', 'MEDIUM', 'LOW'].indexOf(obj.confidence) !== -1 ? obj.confidence : 'MEDIUM',
    localDate: validIsoDate_(localDate) || ''
  };
  if (obj.captureAction === 'finora_cash_expense') {
    const amt = Number(obj.amount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > 500000) return null;
    out.amount = Math.round(amt * 100) / 100;
    out.merchant = cleanCellText_(obj.merchant || obj.title || 'Cash Expense', 80);
    out.category = cleanCellText_(obj.category || 'Miscellaneous', 60);
    out.note = cleanCellText_(obj.note || '', 180);
  } else if (obj.captureAction === 'yutori_water_add') {
    const l = Number(obj.litres);
    if (!Number.isFinite(l) || l <= 0 || l > 5) return null;
    out.litres = Math.round(l * 100) / 100;
  } else {
    out.title = cleanCellText_(obj.title || obj.summary || '', 120);
    out.note = cleanCellText_(obj.note || '', 260);
    if (obj.category) out.category = cleanCellText_(obj.category, 40);
  }
  return out;
}

// ============================================================================
// Security & Sanitization Helpers
// ============================================================================

function cleanCellText_(val, maxLen) {
  const s = String(val === null || val === undefined ? '' : val).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen || 200);
  if (!s) return '';
  // Prevent Google Sheets formula injection
  return /^[=+\-@\t\r]/.test(s) ? ("'" + s) : s;
}

function cleanRequestId_(val) {
  const s = String(val || '').trim();
  return /^[A-Za-z0-9_-]{8,48}$/.test(s) ? s : '';
}

function normalizeActivityId_(raw) {
  let s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return '';
  s = s.replace(/^#+/, '').replace(/([a-z])([A-Z])/g, '$1_$2').replace(/[\s\-]+/g, '_').replace(/[^A-Za-z0-9_]/g, '').replace(/_+/g, '_').replace(/^_|_$/g, '').toUpperCase();
  return /^[A-Z0-9_]{2,48}$/.test(s) ? s : '';
}

function normalizeHabitStatus_(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return 'DONE';
  const s = String(raw).trim().toUpperCase();
  if (s === 'DONE' || s === 'COMPLETED' || s === 'COMPLETE') return 'DONE';
  if (s === 'MISSED' || s === 'MISS') return 'MISSED';
  if (s === 'SKIPPED' || s === 'SKIP' || s === 'EXEMPT' || s === 'REST') return 'SKIPPED';
  return '';
}

function parseNoteTaskLine_(rawLine, referenceDay) {
  let s = String(rawLine === null || rawLine === undefined ? '' : rawLine).replace(/[\r\n]+/g, ' ').trim();
  if (!s) return null;
  if (/^[-_=*•\s]{3,}$/.test(s)) return null;

  let completed = false;
  if (/^(?:[-*•]\s*)?\[[xX]\]\s*/.test(s) || /^[☑✅✔●]\s*/.test(s)) {
    completed = true;
    s = s.replace(/^(?:[-*•]\s*)?\[[xX]\]\s*/, '').replace(/^[☑✅✔●]\s*/, '').trim();
  } else if (/^(?:[-*•]\s*)?\[\s\]\s*/.test(s) || /^[○☐◯]\s*/.test(s)) {
    s = s.replace(/^(?:[-*•]\s*)?\[\s\]\s*/, '').replace(/^[○☐◯]\s*/, '').trim();
  } else {
    s = s.replace(/^[-*•]\s+/, '').trim();
  }
  if (!s) return null;

  // Ignore Apple Notes template headings & bare hashtag lines (e.g. "TODAY'S PRIORITIES", "#Todo #Daily")
  const upper = s.replace(/\u2019/g, "'").toUpperCase().replace(/[^A-Z0-9'\s]/g, '').trim();
  if (
    upper === "TODAY'S PRIORITIES" ||
    upper === 'TODAYS PRIORITIES' ||
    upper === 'DAILY ROUTINE' ||
    upper === 'CARRY FORWARD' ||
    upper === 'TO DO' ||
    upper === 'TODO' ||
    /^TODO\s+\d{4}\s*\d{2}\s*\d{2}$/.test(upper)
  ) {
    return null;
  }
  if (/^(?:#[A-Za-z0-9_]+\s*)+$/.test(s)) return null;

  // Extract optional URL (preserve clean title while keeping link in notes)
  let url = '';
  const urlMatch = s.match(/https?:\/\/\S+/i);
  if (urlMatch) {
    url = urlMatch[0].replace(/[),.;]+$/, '');
    s = s.replace(urlMatch[0], '').replace(/[—–\-|:]\s*$/, '').trim();
  }
  if (!s) return null;

  // Extract optional carry-forward suffix ("title|01-01" or "title | 2026-12-30")
  let carriedFrom = '';
  const cfFull = s.match(/\s*\|\s*(\d{4}-\d{2}-\d{2})\s*$/);
  const cfShort = !cfFull ? s.match(/\s*\|\s*(\d{2})-(\d{2})\s*$/) : null;
  if (cfFull && validIsoDate_(cfFull[1])) {
    carriedFrom = cfFull[1];
    s = s.slice(0, cfFull.index).trim();
  } else if (cfShort && validIsoDate_(referenceDay)) {
    const refYear = Number(referenceDay.slice(0, 4));
    const candThis = refYear + '-' + cfShort[1] + '-' + cfShort[2];
    const candPrev = (refYear - 1) + '-' + cfShort[1] + '-' + cfShort[2];
    // Handle Dec -> Jan year rollover (e.g. |12-30 seen on 2027-01-02 -> 2026-12-30)
    if (validIsoDate_(candThis)) {
      carriedFrom = candThis > referenceDay && validIsoDate_(candPrev) ? candPrev : candThis;
    }
    s = s.slice(0, cfShort.index).trim();
  }
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return null;

  // Extract optional duration estimate like "(1hr)", "(1.5h)", "(45m)", "(30 min)"
  let estimatedMinutes = null;
  const durMatch = s.match(/\((\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\)/i);
  if (durMatch) {
    const n = Number(durMatch[1]);
    const unit = durMatch[2].toLowerCase();
    if (Number.isFinite(n) && n > 0) {
      const mins = unit.charAt(0) === 'h' ? Math.round(n * 60) : Math.round(n);
      if (mins > 0 && mins <= 1440) estimatedMinutes = mins;
    }
  }

  return { title: s, completed: completed, carriedFrom: carriedFrom, url: url, estimatedMinutes: estimatedMinutes };
}

function normalizeTaskKey_(raw) {
  let s = String(raw === null || raw === undefined ? '' : raw).replace(/[\r\n]+/g, ' ').trim();
  s = s.replace(/^'([=+\-@\t\r])/, '$1');
  s = s.replace(/^(?:[-*•]\s*)?\[[\sxX]\]\s*/, '').replace(/^[☑✅✔●○☐◯]\s*/, '').replace(/^[-*•]\s+/, '');
  s = s.replace(/\s+https?:\/\/\S+/gi, '');
  s = s.replace(/\s*\|\s*(?:\d{4}-\d{2}-\d{2}|\d{2}-\d{2})\s*$/, '');
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function validIsoDate_(val) {
  const s = String(val || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const parts = s.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (d.getUTCFullYear() !== parts[0] || d.getUTCMonth() + 1 !== parts[1] || d.getUTCDate() !== parts[2]) return '';
  return s;
}

function capDate_(d, tz) {
  return Utilities.formatDate(d || new Date(), tz || 'Asia/Kolkata', 'yyyy-MM-dd');
}

function capStrProp_(props, key, defaultVal) {
  const raw = props && props.getProperty ? props.getProperty(key) : null;
  if (raw === null || raw === undefined || String(raw).trim() === '') return defaultVal;
  return String(raw).trim();
}

function getSheetId_(props, keys) {
  for (let i = 0; i < keys.length; i++) {
    const v = String(props.getProperty(keys[i]) || '').trim();
    if (v) return v;
  }
  return '';
}

function capSafeEquals_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  let diff = sa.length ^ sb.length;
  const max = Math.max(sa.length, sb.length);
  for (let i = 0; i < max; i++) diff |= (sa.charCodeAt(i % (sa.length || 1)) || 0) ^ (sb.charCodeAt(i % (sb.length || 1)) || 0);
  return diff === 0 && sa.length === sb.length;
}

function capSafeErr_(err) {
  const m = String(err && err.message || err || '');
  if (/permission|access|denied/i.test(m)) return 'PERMISSION_DENIED';
  if (/not found|missing/i.test(m)) return 'NOT_FOUND';
  return 'WRITE_ERROR';
}

function capJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
