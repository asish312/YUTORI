/**
 * File 1 of 3: DynamicIngestion.gs (v2.4.0 — Core Entry & Router)
 * Standalone Apps Script Ingestion Web App (separate from YUTORI/apps-script UI doGet).
 * Requires: DynamicIngestionProcessor.gs and DynamicIngestionHelpers.gs in the same project.
 * Script Property required: YUTORI_INGEST_SECRET (never commit secrets).
 */

const YUTORI_ENGINE_VERSION = '2.4.0';
const YUTORI_MAX_BODY_CHARS = 250000;

const YUTORI_SHEETS = Object.freeze({
  CONTROL: 'Control_Center',
  REGISTRY: 'Ingestion_Registry',
  LOG: 'Ingestion_Log'
});

const YUTORI_DEFAULT_POLICY = Object.freeze({
  edit_lock_days: 7,
  max_backfill_days: 90,
  max_future_days: 0,
  gap_lookback_days: 7
});

const YUTORI_RESERVED_KEYS = new Set([
  'api_key', 'action', 'event_type', 'event_id', 'source',
  'conflict_policy', 'dry_run', 'is_test', 'force',
  'allow_historical_update', 'allow_historical_insert', 'allow_future',
  'request_id', 'lookback_days', 'payload', 'event', 'events'
]);

/** Safe JSON builder kept in File 1 so doGet/doPost never fail even if another file is missing. */
function yutoriJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Reachability & version check (exposes no data or secrets). */
function doGet() {
  return yutoriJson_({
    status: 'OK',
    service: 'YUTORI_INGEST',
    version: YUTORI_ENGINE_VERSION,
    ui_title: 'YUTORI',
    ui_message: '✅ YUTORI ingestion backend is online (v' + YUTORI_ENGINE_VERSION + ')'
  });
}

/** HTTP POST entry point with self-contained error boundary. */
function doPost(e) {
  try {
    if (!e || !e.postData || typeof e.postData.contents !== 'string' || !e.postData.contents.trim()) {
      return yutoriJson_({ status: 'ERROR', code: 'EMPTY_BODY', ui_title: 'YUTORI', ui_message: '⚠️ Empty request sent — nothing was logged' });
    }
    if (e.postData.contents.length > YUTORI_MAX_BODY_CHARS) {
      return yutoriJson_({ status: 'ERROR', code: 'PAYLOAD_TOO_LARGE', ui_title: 'YUTORI', ui_message: '⚠️ Request too large (max 250 KB)' });
    }
    let req;
    try {
      req = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return yutoriJson_({ status: 'ERROR', code: 'BAD_JSON', ui_title: 'YUTORI', ui_message: '⚠️ Could not read request data (invalid JSON)' });
    }
    if (req === null || typeof req !== 'object' || Array.isArray(req)) {
      return yutoriJson_({ status: 'ERROR', code: 'INVALID_REQUEST', ui_title: 'YUTORI', ui_message: '⚠️ Request must be a JSON object' });
    }
    return yutoriJson_(handleDynamicIngest_(req));
  } catch (err) {
    console.error('doPost fatal error:', err);
    const msg = String((err && err.message) || err || 'Unexpected server error').slice(0, 200);
    return yutoriJson_({ status: 'ERROR', code: 'INTERNAL_ERROR', ui_title: 'YUTORI', ui_message: '❌ Something went wrong: ' + msg });
  }
}

/** Core router for CHECK_STATUS and INGEST (single or batch). */
function handleDynamicIngest_(req) {
  const startedMs = Date.now();
  const warnings = [];
  const requestId = (req && typeof req === 'object' && !Array.isArray(req) && String(req.request_id || '').trim()) || Utilities.getUuid();
  let lock = null;
  let hasLock = false;

  try {
    if (typeof isPlainObject_ !== 'function' || typeof safeProcessSingleEvent_ !== 'function') {
      return {
        status: 'ERROR',
        code: 'INCOMPLETE_PROJECT',
        ui_title: 'YUTORI',
        ui_message: '🔧 Deployment missing DynamicIngestionProcessor.gs or DynamicIngestionHelpers.gs'
      };
    }

    if (!isPlainObject_(req)) {
      return { status: 'ERROR', code: 'INVALID_REQUEST', ui_title: 'YUTORI', ui_message: '⚠️ Request must be a JSON object' };
    }

    const expectedSecret = PropertiesService.getScriptProperties().getProperty('YUTORI_INGEST_SECRET');
    if (!expectedSecret) {
      return { status: 'ERROR', code: 'SERVER_MISCONFIGURED', ui_title: 'YUTORI', ui_message: '🔧 Server API key not configured in Script Properties' };
    }
    if (!constantTimeEquals_(String(req.api_key || ''), String(expectedSecret))) {
      return { status: 'ERROR', code: 'UNAUTHORIZED', ui_title: 'YUTORI', ui_message: '🔑 Access denied — invalid API key' };
    }

    const ss = getTargetSpreadsheet_();
    const cfg = readControlCenter_(ss, warnings);
    if (cfg.SYSTEM_ENABLED === false) {
      return { status: 'ERROR', code: 'SYSTEM_DISABLED', ui_title: 'YUTORI', ui_message: '🛑 Logging is currently paused in Control Center' };
    }

    const timeZone = String(cfg.TIME_ZONE || 'Asia/Kolkata').trim() || 'Asia/Kolkata';
    const registry = readIngestionRegistry_(ss, warnings);
    const action = String(req.action || '').trim().toUpperCase() || 'INGEST';

    if (action === 'CHECK_STATUS') {
      const checkRes = handleCheckStatus_(ss, req, { registry: registry, cfg: cfg, timeZone: timeZone });
      if (warnings.length) checkRes.warnings = warnings;
      return checkRes;
    }

    if (action !== 'INGEST' && action !== 'INGEST_EVENT' && action !== 'INGEST_BATCH') {
      return { status: 'ERROR', code: 'UNSUPPORTED_ACTION', ui_title: 'YUTORI', ui_message: '⚠️ Unsupported action: ' + action };
    }

    lock = LockService.getScriptLock();
    hasLock = lock.tryLock(15000);
    if (!hasLock) {
      return { status: 'ERROR', code: 'LOCK_TIMEOUT', ui_title: 'YUTORI', ui_message: '⏳ Sheet is busy — please try again in a moment' };
    }

    const norm = normalizeIncomingEvents_(req);
    if (!norm.ok) return { status: 'ERROR', code: 'VALIDATION_ERROR', ui_title: 'YUTORI', ui_message: '⚠️ Check input: ' + norm.error };

    const events = norm.events;
    const maxBatch = Math.max(1, Number(cfg.MAX_BATCH_SIZE || 50) || 50);
    if (events.length === 0 || events.length > maxBatch) {
      return { status: 'ERROR', code: 'INVALID_BATCH_SIZE', ui_title: 'YUTORI', ui_message: '⚠️ Send between 1 and ' + maxBatch + ' items at a time' };
    }

    const ctx = {
      registry: registry,
      cfg: cfg,
      timeZone: timeZone,
      isDryRun: cfg.DRY_RUN_MODE === true || isTrue_(req.dry_run),
      isTest: isTrue_(req.is_test),
      source: String(req.source || '').trim() || 'IOS_SHORTCUT',
      defaultConflictPolicy: String(req.conflict_policy || '').trim().toUpperCase() || 'AUTO'
    };

    const results = [];
    const summary = { inserted: 0, updated: 0, already_exists: 0, rejected: 0, no_change: 0, errors: 0 };

    for (let i = 0; i < events.length; i++) {
      const res = safeProcessSingleEvent_(ss, events[i], ctx);
      results.push(res);
      tallyOutcome_(summary, res.outcome);
    }

    if (!ctx.isDryRun) {
      commitOperationalLogs_(ss, cfg, ctx, requestId, events.length, summary, results, startedMs, warnings);
    }

    const first = results[0];
    const response = {
      status: summary.errors === events.length ? 'ERROR' : 'OK',
      request_id: requestId,
      outcome: results.length === 1 ? first.outcome : 'BATCH',
      ui_title: results.length === 1 && first.ui_title ? first.ui_title : 'YUTORI',
      ui_message: results.length === 1 ? first.ui_message : formatBatchUiMessage_(events.length, summary),
      message: results.length === 1 ? first.message : formatBatchTechMessage_(events.length, summary),
      dry_run: ctx.isDryRun,
      summary: summary,
      results: results
    };
    if (warnings.length) response.warnings = warnings;
    return response;
  } catch (err) {
    console.error('handleDynamicIngest_ error:', err);
    const msg = String((err && err.message) || err || 'Unexpected server error').slice(0, 200);
    return { status: 'ERROR', code: 'INTERNAL_ERROR', request_id: requestId, ui_title: 'YUTORI', ui_message: '❌ Something went wrong: ' + msg };
  } finally {
    if (lock && hasLock) {
      try { lock.releaseLock(); } catch (releaseErr) { console.warn('Lock release warning:', releaseErr); }
    }
  }
}

function handleCheckStatus_(ss, req, ctx) {
  const eventType = String(req.event_type || '').trim();
  if (!eventType) return { status: 'ERROR', code: 'VALIDATION_ERROR', ui_title: 'YUTORI', ui_message: '⚠️ Missing event_type' };

  const rule = ctx.registry[eventType];
  if (!rule) return { status: 'ERROR', code: 'CONFIG_ERROR', ui_title: 'YUTORI', ui_message: '🔧 Unknown tracker: ' + eventType };
  const ui = getUiMeta_(eventType, rule);
  const uiTitle = ui.icon + ' ' + ui.label;

  if (rule.config_error) return { status: 'ERROR', code: 'CONFIG_ERROR', ui_title: uiTitle, ui_message: '🔧 Config error: ' + rule.config_error };
  if (!rule.enabled) return { status: 'ERROR', code: 'DISABLED', ui_title: uiTitle, ui_message: '⏸️ ' + ui.label + ' logging is turned off' };

  const targetSheet = ss.getSheetByName(rule.target_sheet);
  if (!targetSheet || targetSheet.getLastRow() === 0 || targetSheet.getLastColumn() === 0) {
    return { status: 'ERROR', code: 'SCHEMA_ERROR', ui_title: uiTitle, ui_message: '🔧 Sheet tab missing: ' + rule.target_sheet };
  }

  const extracted = extractPayload_(req);
  if (!extracted.ok) return { status: 'ERROR', code: 'VALIDATION_ERROR', ui_title: uiTitle, ui_message: '⚠️ Check input: ' + extracted.error };

  const todayStr = todayDateStr_(ctx.timeZone);
  const dateCol = findDateColumn_(rule);
  const rawPayload = normalizePayloadKeys_(extracted.data, rule);
  if (dateCol && !rawPayload[dateCol]) rawPayload[dateCol] = todayStr;

  const enriched = applyRegistryDefaults_(rawPayload, rule, ctx.timeZone);
  if (dateCol && enriched[dateCol]) {
    const normDate = resolveDateInput_(enriched[dateCol], ctx.timeZone);
    if (!normDate) return { status: 'ERROR', code: 'INVALID_DATE', ui_title: uiTitle, ui_message: '📅 Invalid date: ' + enriched[dateCol] };
    enriched[dateCol] = normDate;
  }

  const state = loadSheetState_(targetSheet, ctx.timeZone);
  const dedupeKey = buildKey_(enriched, rule.key_columns, ctx.timeZone);
  const match = findMatch_(state, rule.key_columns, dedupeKey, ctx.timeZone);
  const exists = match.rowNumber > 0;
  const existingRecord = exists ? rowToObj_(state.headers, match.rowValues, ctx.timeZone) : null;

  const lookback = Math.max(0, Math.min(31, Number(req.lookback_days || rule.policy.gap_lookback_days || 7) || 7));
  const missingDates = (dateCol && rule.write_mode === 'UPSERT_BY_KEY')
    ? findMissingDates_(state, rule, enriched, dateCol, todayStr, lookback, ctx.timeZone)
    : [];

  const targetDate = dateCol ? enriched[dateCol] : null;
  const friendlyDate = targetDate ? formatFriendlyDate_(targetDate, todayStr) : 'this entry';
  const uiMessage = exists
    ? ui.icon + ' ' + friendlyDate + ': ' + formatRecordValue_(eventType, rule, existingRecord, true, ctx.timeZone)
    : '📝 Not logged yet for ' + friendlyDate + (missingDates.length ? '\n⚠️ ' + missingDates.length + ' earlier day' + (missingDates.length > 1 ? 's' : '') + ' missing' : '');

  return {
    status: 'OK',
    action: 'CHECK_STATUS',
    event_type: eventType,
    target_date: targetDate,
    exists: exists,
    exists_text: exists ? 'YES' : 'NO',
    row_number: match.rowNumber,
    existing_record: existingRecord,
    missing_recent_dates: missingDates,
    ui_title: uiTitle,
    ui_message: uiMessage,
    message: exists ? 'Exists at row ' + match.rowNumber : 'Not logged for ' + (targetDate || dedupeKey)
  };
}

/** Case-insensitive key normalization against registry field_rules + optional _aliases map. */
function normalizePayloadKeys_(payload, rule) {
  const out = {};
  const rules = (rule && rule.field_rules) ? rule.field_rules : {};
  const lowerMap = {};
  Object.keys(rules).forEach(function (k) {
    if (k.charAt(0) !== '_') lowerMap[k.toLowerCase()] = k;
  });
  if (isPlainObject_(rules._aliases)) {
    Object.keys(rules._aliases).forEach(function (alias) {
      lowerMap[String(alias).toLowerCase()] = String(rules._aliases[alias]);
    });
  }
  Object.keys(payload || {}).forEach(function (k) {
    const mapped = lowerMap[k.toLowerCase()];
    const target = mapped || k;
    if (out[target] === undefined || out[target] === '') out[target] = payload[k];
  });
  return out;
}

/** Parse Apple Health hourly steps string ("00: 12,01: 31,14: 1916") or JSON object into deterministic metrics. */
function parseHourlySteps_(raw) {
  const buckets = {};
  if (isPlainObject_(raw)) {
    Object.keys(raw).forEach(function (k) {
      const hr = parseInt(String(k), 10);
      const val = Number(raw[k]);
      if (isFinite(hr) && hr >= 0 && hr <= 23 && isFinite(val) && val >= 0) {
        buckets[String(hr).padStart(2, '0')] = Math.round(val);
      }
    });
  } else {
    const text = String(raw || '').trim();
    if (!text) return null;
    if (text.charAt(0) === '{') {
      try { return parseHourlySteps_(JSON.parse(text)); } catch (e) { return null; }
    }
    const parts = text.split(/[\n,;]+/);
    for (let i = 0; i < parts.length; i++) {
      const m = parts[i].trim().match(/^(\d{1,2})\s*(?::00)?\s*[:=]\s*(\d+(?:\.\d+)?)$/);
      if (!m) continue;
      const hr = parseInt(m[1], 10);
      const val = Number(m[2]);
      if (hr >= 0 && hr <= 23 && isFinite(val) && val >= 0) {
        const key = String(hr).padStart(2, '0');
        buckets[key] = Math.round((buckets[key] || 0) + val);
      }
    }
  }
  const hours = Object.keys(buckets).sort();
  if (!hours.length) return null;
  let total = 0, activeHours = 0, peakHour = '', peakSteps = 0;
  hours.forEach(function (hr) {
    const v = buckets[hr];
    total += v;
    if (v > 0) activeHours++;
    if (v > peakSteps) { peakSteps = v; peakHour = hr + ':00'; }
  });
  return { total: total, activeHours: activeHours, peakHour: peakHour, peakSteps: peakSteps, normalizedJson: JSON.stringify(buckets) };
}

function applyDerivedFields_(payload, rule, tz) {
  const out = normalizePayloadKeys_(payload, rule);
  const derive = (rule && rule.field_rules && isPlainObject_(rule.field_rules._derive)) ? rule.field_rules._derive : null;
  if (!derive) return { ok: true, data: out };

  if (isPlainObject_(derive.duration_hours)) {
    const cfg = derive.duration_hours;
    const sKey = cfg.start, eKey = cfg.end, tKey = cfg.target;
    const decimals = cfg.decimals !== undefined ? Number(cfg.decimals) : 2;
    const hasStart = out[sKey] !== undefined && out[sKey] !== null && String(out[sKey]).trim() !== '';
    const hasEnd = out[eKey] !== undefined && out[eKey] !== null && String(out[eKey]).trim() !== '';

    if (hasStart !== hasEnd) return { ok: false, error: 'Provide both ' + sKey + ' and ' + eKey };
    if (hasStart && hasEnd) {
      const startTs = resolveTimestampInput_(out[sKey], tz);
      const endTs = resolveTimestampInput_(out[eKey], tz);
      if (!startTs) return { ok: false, error: 'Invalid timestamp for ' + sKey };
      if (!endTs) return { ok: false, error: 'Invalid timestamp for ' + eKey };
      const diffMs = endTs.ms - startTs.ms;
      if (diffMs <= 0) return { ok: false, error: eKey + ' must be after ' + sKey };
      const factor = Math.pow(10, isNaN(decimals) ? 2 : decimals);
      out[sKey] = startTs.iso;
      out[eKey] = endTs.iso;
      out[tKey] = Math.round((diffMs / 3600000) * factor) / factor;
    }
  }

  if (isPlainObject_(derive.hourly_steps)) {
    const hCfg = derive.hourly_steps;
    const srcKey = hCfg.source || 'steps_hourly_json';
    const rawHourly = out[srcKey];
    if (rawHourly !== undefined && rawHourly !== null && String(rawHourly).trim() !== '') {
      const parsed = parseHourlySteps_(rawHourly);
      if (!parsed) return { ok: false, error: 'Could not parse hourly steps from ' + srcKey };
      if (hCfg.total_target && (out[hCfg.total_target] === undefined || out[hCfg.total_target] === '' || hCfg.overwrite_total !== false)) {
        out[hCfg.total_target] = parsed.total;
      }
      if (hCfg.active_hours_target) out[hCfg.active_hours_target] = parsed.activeHours;
      if (hCfg.peak_hour_target) out[hCfg.peak_hour_target] = parsed.peakHour;
      if (hCfg.peak_steps_target) out[hCfg.peak_steps_target] = parsed.peakSteps;
      if (hCfg.json_target) out[hCfg.json_target] = parsed.normalizedJson;
    }
  }

  if (derive.date_from) {
    const dateCol = findDateColumn_(rule);
    const srcVal = out[derive.date_from];
    const hasDate = dateCol && out[dateCol] !== undefined && out[dateCol] !== null && String(out[dateCol]).trim() !== '';
    if (dateCol && !hasDate && srcVal !== undefined && srcVal !== null && String(srcVal).trim() !== '') {
      const srcTs = resolveTimestampInput_(srcVal, tz);
      if (!srcTs) return { ok: false, error: 'Invalid timestamp for ' + derive.date_from };
      out[dateCol] = srcTs.date;
    }
  }

  return { ok: true, data: out };
}

function resolveTimestampInput_(val, tz) {
  let d = null;
  if (val instanceof Date && !isNaN(val.getTime())) {
    d = val;
  } else {
    let s = String(val || '').trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) s = s.replace(/\s+/, 'T');
    if (/[+-]\d{4}$/.test(s)) s = s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    d = new Date(s);
  }
  if (!d || isNaN(d.getTime())) return null;
  return {
    ms: d.getTime(),
    iso: Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm:ssXXX"),
    date: Utilities.formatDate(d, tz, 'yyyy-MM-dd'),
    clock: Utilities.formatDate(d, tz, 'h:mm a')
  };
}

function formatTimeRange_(startVal, endVal, tz) {
  const s = resolveTimestampInput_(startVal, tz);
  const e = resolveTimestampInput_(endVal, tz);
  return (s && e) ? ' (' + s.clock + '–' + e.clock + ')' : '';
}

/** Editor smoke tests (dry-run only; zero rows written). */
function testFlatIngestDryRun() {
  const secret = PropertiesService.getScriptProperties().getProperty('YUTORI_INGEST_SECRET');
  if (!secret) throw new Error('Set Script Property YUTORI_INGEST_SECRET first.');
  Logger.log(JSON.stringify(handleDynamicIngest_({
    api_key: secret,
    dry_run: true,
    is_test: true,
    event_type: 'newspaper_delivery',
    delivery_status: 'YES',
    notes: 'On time'
  }), null, 2));
}

function testWalkingStepsDryRun() {
  const secret = PropertiesService.getScriptProperties().getProperty('YUTORI_INGEST_SECRET');
  if (!secret) throw new Error('Set Script Property YUTORI_INGEST_SECRET first.');
  Logger.log(JSON.stringify(handleDynamicIngest_({
    api_key: secret,
    dry_run: true,
    is_test: true,
    event_type: 'walking_steps',
    steps_hourly_json: '00: 12,01: 31,09: 331,10: 231,14: 1916,19: 697',
    source: 'APPLE_HEALTH'
  }), null, 2));
}

function testCheckStatus() {
  const secret = PropertiesService.getScriptProperties().getProperty('YUTORI_INGEST_SECRET');
  if (!secret) throw new Error('Set Script Property YUTORI_INGEST_SECRET first.');
  Logger.log(JSON.stringify(handleDynamicIngest_({
    api_key: secret,
    action: 'CHECK_STATUS',
    event_type: 'newspaper_delivery'
  }), null, 2));
}

// END OF FILE: DynamicIngestion.gs
