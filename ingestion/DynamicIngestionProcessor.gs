/**
 * File 2 of 3: DynamicIngestionProcessor.gs (v2.4.0 — Event Processing & Conflict Rules)
 */

function safeProcessSingleEvent_(ss, evt, ctx) {
  const fallbackId = (isPlainObject_(evt) && String(evt.event_id || '').trim()) || Utilities.getUuid();
  const fallbackType = (isPlainObject_(evt) && String(evt.event_type || '').trim()) || '';
  try {
    return processSingleEvent_(ss, evt, ctx);
  } catch (err) {
    console.error('Event error (' + fallbackType + '):', err);
    return errRes_(fallbackId, fallbackType, 'EVENT_PROCESSING_ERROR', '❌ Could not save: ' + safeErr_(err), 'EVENT_PROCESSING_ERROR', safeErr_(err));
  }
}

function processSingleEvent_(ss, evt, ctx) {
  const nowIso = nowIso_(ctx.timeZone);
  const todayStr = todayDateStr_(ctx.timeZone);
  if (!isPlainObject_(evt)) return errRes_(Utilities.getUuid(), '', 'VALIDATION_ERROR', '⚠️ Event must be a JSON object');

  const eventId = String(evt.event_id || '').trim() || Utilities.getUuid();
  const eventType = String(evt.event_type || '').trim();
  const rawPayload = isPlainObject_(evt.payload) ? evt.payload : null;
  if (!eventType || !rawPayload) return errRes_(eventId, eventType, 'VALIDATION_ERROR', '⚠️ Missing tracker name or fields');

  const rule = ctx.registry[eventType];
  if (!rule) return errRes_(eventId, eventType, 'CONFIG_ERROR', '🔧 Unknown tracker: ' + eventType);
  const ui = getUiMeta_(eventType, rule);
  const uiTitle = ui.icon + ' ' + ui.label;

  if (rule.config_error) return errRes_(eventId, eventType, 'CONFIG_ERROR', '🔧 Config error: ' + rule.config_error, 'CONFIG_ERROR', rule.config_error, uiTitle);
  if (!rule.enabled) return errRes_(eventId, eventType, 'DISABLED', '⏸️ ' + ui.label + ' logging is turned off', 'DISABLED', eventType + ' is disabled', uiTitle);
  if (rule.policy.feature_flag && ctx.cfg[rule.policy.feature_flag] === false) {
    return errRes_(eventId, eventType, 'FEATURE_DISABLED', '⏸️ ' + ui.label + ' module is turned off in Control Center', 'FEATURE_DISABLED', rule.policy.feature_flag + ' is FALSE', uiTitle);
  }

  const derived = applyDerivedFields_(rawPayload, rule, ctx.timeZone);
  if (!derived.ok) return errRes_(eventId, eventType, 'VALIDATION_ERROR', '⚠️ Check input: ' + derived.error, 'VALIDATION_ERROR', derived.error, uiTitle);
  const validation = validatePayload_(applyRegistryDefaults_(derived.data, rule, ctx.timeZone), rule, ctx.timeZone);
  if (!validation.ok) return errRes_(eventId, eventType, 'VALIDATION_ERROR', '⚠️ Check input: ' + validation.error, 'VALIDATION_ERROR', validation.error, uiTitle);
  const cleanData = validation.data;

  const targetSheet = ss.getSheetByName(rule.target_sheet);
  if (!targetSheet || targetSheet.getLastRow() === 0 || targetSheet.getLastColumn() === 0) {
    return errRes_(eventId, eventType, 'SCHEMA_ERROR', '🔧 Sheet tab missing: ' + rule.target_sheet, 'SCHEMA_ERROR', 'Target sheet missing: ' + rule.target_sheet, uiTitle);
  }
  const state = loadSheetState_(targetSheet, ctx.timeZone);

  if (state.eventIds.has(eventId)) {
    return errRes_(eventId, eventType, 'DUPLICATE_EVENT_ID', 'ℹ️ Already saved — duplicate request skipped', 'DUPLICATE_REJECTED', 'Duplicate event_id', uiTitle);
  }

  const dateCol = findDateColumn_(rule);
  let dayDelta = 0;
  let eventDateStr = null;
  if (dateCol && cleanData[dateCol]) {
    eventDateStr = cleanData[dateCol];
    dayDelta = diffDays_(eventDateStr, todayStr);
    if (dayDelta > rule.policy.max_future_days && !evt.allow_future) {
      return errRes_(eventId, eventType, 'FUTURE_DATE_BLOCKED', '📅 Cannot log future date (' + formatFriendlyDate_(eventDateStr, todayStr) + ')', 'FUTURE_DATE_BLOCKED', 'Future date blocked: ' + eventDateStr, uiTitle);
    }
  }

  const friendlyDate = eventDateStr ? formatFriendlyDate_(eventDateStr, todayStr) : '';
  const datePrefix = friendlyDate ? friendlyDate + ': ' : '';

  const policy = String(evt.conflict_policy || ctx.defaultConflictPolicy || 'AUTO').trim().toUpperCase() || 'AUTO';
  const mode = (policy === 'INSERT_IF_MISSING' || policy === 'REJECT_DUPLICATE')
    ? policy
    : (policy === 'UPSERT' ? 'UPSERT_BY_KEY' : (rule.write_mode || 'APPEND_IDEMPOTENT'));
  const isAppend = (mode === 'APPEND' || mode === 'APPEND_IDEMPOTENT');
  const useFingerprint = isAppend && (rule.key_columns.length === 0 || (rule.key_columns.length === 1 && rule.key_columns[0] === 'event_id'));
  const dedupeKey = useFingerprint ? buildFingerprint_(cleanData, ctx.timeZone) : buildKey_(cleanData, rule.key_columns, ctx.timeZone);
  const match = useFingerprint ? findFingerprintMatch_(state, cleanData, ctx.timeZone) : findMatch_(state, rule.key_columns, dedupeKey, ctx.timeZone);
  const existing = match.rowNumber > 0 ? rowToObj_(state.headers, match.rowValues, ctx.timeZone) : null;

  if (match.rowNumber > 0) {
    const existingVal = formatRecordValue_(eventType, rule, existing, false, ctx.timeZone);

    if (mode === 'INSERT_IF_MISSING') {
      return {
        event_id: eventId, event_type: eventType, outcome: 'ALREADY_EXISTS', exists: true,
        row_number: match.rowNumber, existing_record: existing, ui_title: uiTitle,
        ui_message: 'ℹ️ Already logged · ' + ui.icon + ' ' + datePrefix + existingVal,
        message: 'Already exists at row ' + match.rowNumber
      };
    }

    if (mode === 'REJECT_DUPLICATE') {
      return {
        event_id: eventId, event_type: eventType, outcome: 'DUPLICATE_REJECTED', error_code: 'DUPLICATE_KEY',
        row_number: match.rowNumber, existing_record: existing, ui_title: uiTitle,
        ui_message: '⚠️ Already logged · ' + ui.icon + ' ' + datePrefix + existingVal,
        message: 'Duplicate key at row ' + match.rowNumber
      };
    }

    if (isAppend && !evt.force && rule.dedupe_window_sec > 0 && match.ageSeconds !== null && match.ageSeconds <= rule.dedupe_window_sec) {
      return {
        event_id: eventId, event_type: eventType, outcome: 'DUPLICATE_REJECTED', error_code: 'COOLDOWN_DUPLICATE',
        row_number: match.rowNumber, existing_record: existing, ui_title: uiTitle,
        ui_message: '⏱️ Duplicate tap ignored (logged ' + Math.round(match.ageSeconds) + 's ago)',
        message: 'Duplicate tap within ' + rule.dedupe_window_sec + 's cooldown'
      };
    }

    if (mode === 'UPSERT_BY_KEY') {
      const ageDays = dayDelta < 0 ? Math.abs(dayDelta) : 0;
      if (ageDays > rule.policy.edit_lock_days && !evt.allow_historical_update) {
        return {
          event_id: eventId, event_type: eventType, outcome: 'LOCKED_HISTORICAL_ROW', error_code: 'LOCKED_HISTORICAL_ROW',
          row_number: match.rowNumber, existing_record: existing, ui_title: uiTitle,
          ui_message: '🔒 ' + friendlyDate + ' is locked (>' + rule.policy.edit_lock_days + 'd old) · Saved: ' + existingVal,
          message: 'Historical row locked at row ' + match.rowNumber
        };
      }
      return applyUpsertRow_(targetSheet, state, match, cleanData, existing, existingVal, rule, eventType, eventId, nowIso, dayDelta, datePrefix, ui, uiTitle, ctx);
    }
  }

  const isBackfill = dayDelta < 0;
  if (isBackfill && Math.abs(dayDelta) > rule.policy.max_backfill_days && !evt.allow_historical_insert) {
    return errRes_(
      eventId, eventType, 'BACKFILL_TOO_OLD',
      '⏳ ' + friendlyDate + ' is too old to backfill (>' + rule.policy.max_backfill_days + ' days)',
      'BACKFILL_TOO_OLD', 'Backfill exceeds max_backfill_days', uiTitle
    );
  }

  const rowData = buildRowData_(cleanData, eventId, nowIso, ctx);
  const newRow = state.headers.map(function (h) { return (h in rowData) ? sanitizeCell_(rowData[h]) : ''; });
  const savedObj = rowToObj_(state.headers, newRow, ctx.timeZone);
  const savedVal = formatRecordValue_(eventType, rule, savedObj, false, ctx.timeZone);

  if (ctx.isDryRun) {
    return {
      event_id: eventId, event_type: eventType, outcome: 'DRY_RUN_OK', backfill: isBackfill,
      row_number: targetSheet.getLastRow() + 1, ui_title: uiTitle,
      ui_message: '🧪 Dry run · Would ' + (isBackfill ? 'backfill' : 'save') + ' ' + ui.icon + ' ' + datePrefix + savedVal,
      message: 'Dry run: would insert new row'
    };
  }

  const rowNum = targetSheet.getLastRow() + 1;
  targetSheet.getRange(rowNum, 1, 1, state.headers.length).setValues([newRow]);
  return {
    event_id: eventId, event_type: eventType, outcome: 'INSERTED', backfill: isBackfill,
    row_number: rowNum, record: savedObj, ui_title: uiTitle,
    ui_message: (isBackfill ? '🗂️ Backfilled · ' : '✅ Saved · ') + ui.icon + ' ' + datePrefix + savedVal,
    message: (isBackfill ? 'Backfilled ' : 'Inserted ') + 'row ' + rowNum
  };
}

function applyUpsertRow_(targetSheet, state, match, cleanData, existing, existingVal, rule, eventType, eventId, nowIso, dayDelta, datePrefix, ui, uiTitle, ctx) {
  const rowData = buildRowData_(cleanData, eventId, nowIso, ctx);
  const updated = match.rowValues.slice();
  let changed = false;

  state.headers.forEach(function (h, colIdx) {
    if (h === 'logged_at' || h === 'ingested_at' || h === 'created_at' || h === 'event_id' || !(h in rowData)) return;
    const val = rowData[h];
    if (rule.merge_mode === 'PATCH' && (val === '' || val === null || val === undefined)) return;
    if (hasKeepMax_(rule.field_rules[h])) {
      const prevN = Number(updated[colIdx]);
      const nextN = Number(val);
      if (!isNaN(prevN) && !isNaN(nextN) && nextN <= prevN) return;
    }
    if (h !== 'updated_at' && normCell_(updated[colIdx], ctx.timeZone) !== normCell_(val, ctx.timeZone)) {
      updated[colIdx] = sanitizeCell_(val);
      changed = true;
    }
  });

  if (!changed) {
    return {
      event_id: eventId, event_type: eventType, outcome: 'NO_CHANGE',
      row_number: match.rowNumber, existing_record: existing, ui_title: uiTitle,
      ui_message: '👌 Already up to date · ' + ui.icon + ' ' + datePrefix + existingVal,
      message: 'No change needed at row ' + match.rowNumber
    };
  }

  if ('updated_at' in state.headerIndex) updated[state.headerIndex['updated_at']] = nowIso;
  const updatedObj = rowToObj_(state.headers, updated, ctx.timeZone);
  const newVal = formatRecordValue_(eventType, rule, updatedObj, true, ctx.timeZone);

  if (ctx.isDryRun) {
    return {
      event_id: eventId, event_type: eventType, outcome: 'DRY_RUN_OK', row_number: match.rowNumber, ui_title: uiTitle,
      ui_message: '🧪 Dry run · Would update ' + datePrefix + newVal,
      message: 'Dry run: would update row ' + match.rowNumber
    };
  }

  targetSheet.getRange(match.rowNumber, 1, 1, state.headers.length).setValues([updated]);
  return {
    event_id: eventId, event_type: eventType, outcome: 'UPDATED', row_number: match.rowNumber,
    backfill: dayDelta < 0, previous_record: existing, record: updatedObj, ui_title: uiTitle,
    ui_message: '🔄 Updated · ' + ui.icon + ' ' + datePrefix + newVal,
    message: 'Updated row ' + match.rowNumber
  };
}

// END OF FILE: DynamicIngestionProcessor.gs
