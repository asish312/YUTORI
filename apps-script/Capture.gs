/** Owns Raw_Events; other features use these operations and evidence projections. */
function eventTable_(c) {
  return table_(c.db, 'Raw_Events', [
    'event_id',
    'idempotency_key',
    'occurred_at',
    'local_date',
    'event_type',
    'domain',
    'activity_id',
    'metric_code',
    'value_number',
    'value_text',
    'unit',
    'source',
    'captured_at',
    'quality_status',
    'schema_version',
    'payload_json'
  ]);
}

function acceptedActivityEvents_(c) {
  const raw = eventTable_(c)
    .rows.filter(
      (row) =>
        row.event_id &&
        (!yBool_(c.cfg.EXCLUDE_TEST_RECORDS) || !yBool_(row.is_test)) &&
        row.quality_status === 'VALID' &&
        !String(row.source || '').startsWith('TEST')
    )
    .map((row) => ({
      event_id: String(row.event_id),
      local_date: date_(row.local_date, c.tz),
      event_type: String(row.event_type),
      activity_id: String(row.activity_id),
      value_number: row.value_number,
      value_text: row.value_text,
      unit: String(row.unit || ''),
      source: String(row.source || ''),
      quality_status: 'VALID'
    }));
  const seen = new Set(raw.map((r) => r.local_date + '|' + r.activity_id));
  const merged = raw.slice();
  for (const extra of healthDailyMetricsEvents_(c).concat(newspaperDeliveryEvents_(c))) {
    if (!seen.has(extra.local_date + '|' + extra.activity_id)) merged.push(extra);
  }
  return merged;
}

function safeBridgeEventId_(raw, fallback) {
  const clean = String(raw || '').replace(/[^A-Za-z0-9_.:-]+/g, '-');
  if (clean.length >= 8 && clean.length <= 150) return clean;
  const alt = String(fallback).replace(/[^A-Za-z0-9_.:-]+/g, '-');
  return alt.slice(0, 150);
}

// Both the observations and the daily arc share this request's sheet read.
function healthMetricsTable_(c) {
  if (!c.healthTable) c.healthTable = table_(c.db, 'Health_Daily_Metrics', ['local_date']);
  return c.healthTable;
}

/** Read-only bridge from ingestion/ v2.4.0 Health_Daily_Metrics into accepted observations. */
function healthDailyMetricsEvents_(c) {
  if (!c.db.getSheetByName('Health_Daily_Metrics')) return [];
  try {
    const t = healthMetricsTable_(c);
    const mapping = [
      ['sleep_hours', 'SLEEP_LOG', 'HOURS'],
      ['water_litres', 'WATER_INTAKE', 'LITRES'],
      ['steps', 'STEPS_DAILY', 'STEPS'],
      ['exercise_minutes', 'EXERCISE_DURATION', 'MINUTES'],
      ['weight_kg', 'WEIGHT_CHECK', 'KG']
    ];
    const out = [];
    for (const row of t.rows) {
      if (!row.local_date || yBool_(row.is_test)) continue;
      const day = date_(row.local_date, c.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const src = String(row.source || 'APPLE_HEALTH');
      if (src.startsWith('TEST')) continue;
      const baseId = String(row.event_id || 'HDM-' + day);
      for (const [col, actId, unit] of mapping) {
        const rawVal = row[col];
        if (rawVal === '' || rawVal == null || typeof rawVal === 'boolean') continue;
        const num = Number(rawVal);
        if (!Number.isFinite(num)) continue;
        const act = c.activities.find((a) => a.id === actId);
        if (!act || act.unit !== unit) continue;
        out.push({
          event_id: safeBridgeEventId_(baseId + '-' + actId, 'HDM-' + day + '-' + actId),
          local_date: day,
          event_type: 'HEALTH_METRIC',
          activity_id: actId,
          value_number: num,
          value_text: String(row.notes || ''),
          unit,
          source: src,
          quality_status: 'VALID'
        });
      }
    }
    return out;
  } catch (_) {
    return [];
  }
}

/** Read-only bridge from Newspaper_Delivery_Log when Raw_Events has no entry for that date. */
function newspaperDeliveryEvents_(c) {
  if (!c.db.getSheetByName('Newspaper_Delivery_Log')) return [];
  try {
    const act = c.activities.find((a) => a.id === 'NEWSPAPER_DELIVERY');
    if (!act) return [];
    const t = table_(c.db, 'Newspaper_Delivery_Log', ['local_date', 'delivery_status']);
    const out = [];
    for (const row of t.rows) {
      if (!row.local_date || yBool_(row.is_test)) continue;
      const status = String(row.delivery_status || '')
        .trim()
        .toUpperCase();
      if (status !== 'YES' && status !== 'NO') continue;
      const day = date_(row.local_date, c.tz);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const src = String(row.source || 'IOS_SHORTCUT');
      if (src.startsWith('TEST')) continue;
      out.push({
        event_id: safeBridgeEventId_(row.event_id, 'NEWS-' + day),
        local_date: day,
        event_type: 'ACTIVITY_OBSERVATION',
        activity_id: 'NEWSPAPER_DELIVERY',
        value_number: '',
        value_text: status === 'YES' ? 'Received' : 'Missed',
        unit: act.unit || 'STATUS',
        source: src,
        quality_status: 'VALID'
      });
    }
    return out;
  } catch (_) {
    return [];
  }
}

/** Extract real timestamped health arc telemetry (zero invented times) for a selected date. */
function parseHourlySteps_(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const out = [];
  const trimmed = raw.trim();
  if (!trimmed) return out;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const hour = Number(item.hour);
          const steps = Number(item.steps);
          if (Number.isInteger(hour) && hour >= 0 && hour < 24 && Number.isFinite(steps)) {
            out.push({ hour, steps });
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const hour = Number(k);
          const steps = Number(v);
          if (Number.isInteger(hour) && hour >= 0 && hour < 24 && Number.isFinite(steps)) {
            out.push({ hour, steps });
          }
        }
      }
      return out.sort((a, b) => a.hour - b.hour).slice(0, 24);
    } catch (_) {}
  }
  for (const pair of trimmed.split(',')) {
    const parts = pair.split(':');
    if (parts.length !== 2) continue;
    const hour = Number(parts[0].trim());
    const steps = Number(parts[1].trim());
    if (Number.isInteger(hour) && hour >= 0 && hour < 24 && Number.isFinite(steps)) {
      out.push({ hour, steps });
    }
  }
  return out.sort((a, b) => a.hour - b.hour).slice(0, 24);
}

function readHealthArc_(c, day) {
  if (!c.db.getSheetByName('Health_Daily_Metrics')) return null;
  try {
    const t = healthMetricsTable_(c);
    const row = t.rows.find((r) => !yBool_(r.is_test) && date_(r.local_date, c.tz) === day);
    if (!row) return null;
    const nap =
      row.nap_hours === '' || row.nap_hours == null || !Number.isFinite(Number(row.nap_hours))
        ? null
        : Number(row.nap_hours);
    const str = (v) => (v instanceof Date ? v.toISOString() : String(v || '')).slice(0, 40);
    return {
      sleepStart: str(row.sleep_start),
      sleepEnd: str(row.sleep_end),
      napHours: nap,
      morningWalk: String(row.morning_walk || '').slice(0, 10),
      postLunchWalk: String(row.post_lunch_walk || '').slice(0, 10),
      eveningWalk: String(row.evening_walk || '').slice(0, 10),
      hourlySteps: parseHourlySteps_(String(row.steps_hourly_json || ''))
    };
  } catch (_) {
    return null;
  }
}

function readDigitalSummary_(c, day) {
  if (!c.db.getSheetByName('Digital_Discipline')) return null;
  try {
    if (!c.digitalTable) c.digitalTable = table_(c.db, 'Digital_Discipline', ['local_date']);
    const t = c.digitalTable;
    let minutes = 0,
      worthNoCount = 0,
      topApp = '',
      topMin = -1,
      found = false;
    for (const row of t.rows) {
      if (
        !row.local_date ||
        yBool_(row.is_test) ||
        String(row.source || '').startsWith('TEST') ||
        date_(row.local_date, c.tz) !== day
      )
        continue;
      if (row.quality_status && String(row.quality_status).toUpperCase() !== 'VALID') continue;
      found = true;
      const m = Number(row.duration_minutes);
      const dur = Number.isFinite(m) && m >= 0 ? m : 0;
      minutes += dur;
      const worth = String(row.Worth || row.worth || '')
        .trim()
        .toLowerCase();
      if (worth === 'no') worthNoCount++;
      const app = String(row.App || row.app || '').trim();
      if (app && dur > topMin) {
        topMin = dur;
        topApp = app.slice(0, 120);
      }
    }
    return found ? { minutes, worthNoCount, topApp } : null;
  } catch (_) {
    return null;
  }
}

function confirmedActivityReceipt_(c, id) {
  const row = eventTable_(c).rows.find(
    (r) => r.idempotency_key === id && r.source === 'AI_CONFIRMED' && r.quality_status === 'VALID'
  );
  return row ? { ok: true, id: String(row.event_id), duplicate: true } : null;
}

/** Caller must hold the script mutation lock. */
function insertEvent_(c, input, source, id, sourceMeta) {
  const req = yValidate_(input, c.activities, c.today);
  const table = eventTable_(c),
    key = yRequestId_(id);
  const prior = table.rows.find((row) => row.idempotency_key === key);
  if (prior) {
    let payload;
    try {
      payload = JSON.parse(prior.payload_json);
    } catch (_) {}
    if (
      !payload ||
      JSON.stringify(payload.request) !== JSON.stringify(req) ||
      (sourceMeta && JSON.stringify(payload.sourceMeta) !== JSON.stringify(sourceMeta))
    ) {
      throw Error('Request ID already used for another record.');
    }
    if (prior.quality_status !== 'VALID') throw Error('Prior observation needs review.');
    return { ok: true, id: String(prior.event_id), duplicate: true };
  }
  const now = new Date().toISOString(),
    eventId = 'YUT-' + Utilities.getUuid();
  const eventType =
    req.type === 'CHECK'
      ? req.value === 'COMPLETED'
        ? 'ACTIVITY_COMPLETION'
        : 'ACTIVITY_MISSED'
      : req.domain === 'HEALTH'
        ? 'HEALTH_METRIC'
        : 'ACTIVITY_OBSERVATION';
  const written = append_(table, {
    event_id: eventId,
    idempotency_key: key,
    occurred_at: now,
    local_date: ySerial_(req.date),
    event_type: eventType,
    domain: req.domain,
    activity_id: req.activity,
    metric_code: req.activity,
    value_number:
      req.type === 'NUMBER'
        ? req.value
        : req.type === 'CHECK'
          ? req.value === 'COMPLETED'
            ? 1
            : 0
          : '',
    value_text: typeof req.value === 'string' ? req.value : req.notes,
    unit: req.unit,
    source,
    captured_at: now,
    quality_status: 'VALID',
    schema_version: String(c.cfg.SCHEMA_VERSION || '1.0.0'),
    payload_json: JSON.stringify({ request: req, ...(sourceMeta ? { sourceMeta } : {}) })
  });
  const col = table.h.indexOf('local_date') + 1;
  (written.getCell
    ? written.getCell(1, col)
    : table.s.getRange(table.s.getLastRow(), col)
  ).setNumberFormat('yyyy-mm-dd');
  SpreadsheetApp.flush();
  return { ok: true, id: eventId, duplicate: false };
}

function saveActivity(input) {
  return mutation_('activity.save', (c) => insertEvent_(c, input, 'WEB_MANUAL', input.id));
}

/** Explicit owner correction: retain original row and request, exclude from all accepted projections.
 * The contiguous quality/payload block is one Sheets range write; reject formula targets. */
function voidObservation_(id, reason) {
  return mutation_('activity.void', (c) => {
    id = yRequestId_(id);
    reason = yText_(reason, 240);
    const table = eventTable_(c),
      row = table.rows.find((r) => r.event_id === id);
    if (!row) throw Error('Unknown observation.');
    if (row.quality_status === 'VOIDED') {
      let previous;
      try {
        previous = JSON.parse(row.payload_json);
      } catch (_) {}
      if (previous && previous.void && previous.void.reason === reason)
        return { ok: true, id, duplicate: true };
      throw Error('Observation already used for another correction.');
    }
    if (row.quality_status !== 'VALID' || String(row.source || '').startsWith('TEST'))
      throw Error('Invalid observation for correction.');
    let payload;
    try {
      payload = JSON.parse(row.payload_json);
    } catch (_) {
      throw Error('Invalid original observation payload.');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
      throw Error('Invalid original observation payload.');
    if (Object.prototype.hasOwnProperty.call(payload, 'void'))
      throw Error('Invalid original correction metadata.');
    const keys = ['quality_status', 'payload_json'],
      cols = keys.map((k) => table.h.indexOf(k) + 1),
      start = Math.min(...cols),
      end = Math.max(...cols);
    const range = table.s.getRange(row._row, start, 1, end - start + 1);
    if (range.getFormulas()[0].some(Boolean)) throw Error('Write would overwrite a formula.');
    const values = range.getValues()[0].map(ySafeCell_);
    values[cols[0] - start] = 'VOIDED';
    values[cols[1] - start] = JSON.stringify({
      ...payload,
      void: { reason, at: new Date().toISOString(), source: 'OWNER_WEB' }
    });
    range.setValues([values]);
    SpreadsheetApp.flush();
    return { ok: true, id, duplicate: false };
  });
}
function geminiReceiptKeys_(c) {
  return new Set(
    eventTable_(c)
      .rows.filter((r) => String(r.idempotency_key || '').startsWith('GEMINI:'))
      .map((r) => String(r.idempotency_key))
  );
}
