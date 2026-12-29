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
    if (typeof raw !== 'string' || !raw || raw.length > 4096) {
      return capJson_({ ok: false, error: 'INVALID_REQUEST' });
    }
    let body;
    try { body = JSON.parse(raw); }
    catch (_) { return capJson_({ ok: false, error: 'INVALID_JSON' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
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
  const actId = String(body.activityId || '').trim().toUpperCase();
  if (!/^[A-Z0-9_]{2,48}$/.test(actId)) return { ok: false, error: 'INVALID_ACTIVITY_ID' };
  const valNum = body.valueNumber === undefined || body.valueNumber === null || body.valueNumber === '' ? 1 : Number(body.valueNumber);
  if (!Number.isFinite(valNum) || valNum < 0 || valNum > 100000) return { ok: false, error: 'INVALID_VALUE' };
  return appendYutoriRawEvent_(props, tz, now, reqId, {
    event_type: 'ACTIVITY_OBSERVATION',
    domain: 'RHYTHM',
    activity_id: actId,
    metric_code: 'COMPLETED',
    value_number: valNum,
    value_text: cleanCellText_(body.note || '', 180),
    unit: cleanCellText_(body.unit || 'COUNT', 24),
    local_date: body.localDate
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
  const idemKey = 'ORBIT-' + reqId;
  if (idemCol !== -1 && sh.getLastRow() > 1) {
    const existing = sh.getRange(2, idemCol + 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '') === idemKey) return { ok: true, duplicate: true, eventId: 'ORB-' + reqId };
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
  const title = cleanCellText_(body.title || '', 180);
  if (!title) return { ok: false, error: 'EMPTY_TITLE' };
  const id = getSheetId_(props, ['YUTORI_SHEET_ID', 'YUTORI']);
  if (!id) return { ok: false, error: 'MISSING_YUTORI_SHEET' };
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName('Commitments');
  if (!sh) return { ok: false, error: 'SHEET_NOT_FOUND' };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const taskId = 'YUT-T-' + reqId;
  const idCol = headers.indexOf('task_id');
  if (idCol !== -1 && sh.getLastRow() > 1) {
    const existing = sh.getRange(2, idCol + 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '') === taskId) return { ok: true, duplicate: true, taskId: taskId };
    }
  }
  const day = validIsoDate_(body.localDate) || capDate_(now, tz);
  const isoNow = now.toISOString();
  const record = {
    task_id: taskId,
    local_date: day,
    title: title,
    domain: 'FOCUS',
    priority: ['P1', 'P2', 'P3'].indexOf(body.priority) !== -1 ? body.priority : 'P2',
    status: 'OPEN',
    source: 'ORBIT_QUICK',
    created_at: isoNow,
    updated_at: isoNow,
    notes: cleanCellText_(body.note || '', 240)
  };
  sh.appendRow(headers.map(function (h) { return record[h] !== undefined ? record[h] : ''; }));
  SpreadsheetApp.flush();
  return { ok: true, duplicate: false, taskId: taskId, localDate: day };
}

function writeYutoriTaskComplete_(props, tz, now, body) {
  const targetId = String(body.taskId || '').trim();
  const targetTitle = String(body.title || '').trim().toLowerCase();
  if (!targetId && !targetTitle) return { ok: false, error: 'MISSING_TASK_TARGET' };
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
  for (let i = 1; i < vals.length; i++) {
    const rowId = idCol !== -1 ? String(vals[i][idCol] || '').trim() : '';
    const rowTitle = titleCol !== -1 ? String(vals[i][titleCol] || '').trim().toLowerCase() : '';
    const status = String(vals[i][statusCol] || '').trim().toUpperCase();
    if ((targetId && rowId === targetId) || (!targetId && targetTitle && rowTitle === targetTitle && status === 'OPEN')) {
      if (status === 'COMPLETED') return { ok: true, duplicate: true, taskId: rowId };
      sh.getRange(i + 1, statusCol + 1).setValue('COMPLETED');
      if (updCol !== -1) sh.getRange(i + 1, updCol + 1).setValue(now.toISOString());
      SpreadsheetApp.flush();
      return { ok: true, duplicate: false, taskId: rowId };
    }
  }
  return { ok: false, error: 'TASK_NOT_FOUND' };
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
// Phase 4: Gemini Natural-Text Smart Capture Parser (ZERO WRITES!)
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

function validIsoDate_(val) {
  const s = String(val || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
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
