/** Owns Manual_Entry. Only explicit READY rows enter the capture command. */
// Only the owner can install a clock. Replacing this clock leaves unrelated triggers untouched.
function configureInboxSchedule() {
  return locked_(() => {
    const props = owner_();
    if (!isInboxOwner_(props) || props.getProperty('STAGING_ONLY') !== 'TRUE')
      throw Error('Owner only.');
    const raw = String(
      props.getProperty('INBOX_INTERVAL_MINUTES') || YUTORI_SCRIPT_DEFAULTS.INBOX_INTERVAL_MINUTES
    ).trim();
    if (!['0', '5', '10', '15', '30'].includes(raw)) throw Error('Use 0, 5, 10, 15 or 30 minutes.');
    const prior = ScriptApp.getProjectTriggers().filter(
      (t) => t.getHandlerFunction() === 'runScheduledInbox_'
    );
    const trigger =
      raw === '0'
        ? null
        : ScriptApp.newTrigger('runScheduledInbox_').timeBased().everyMinutes(Number(raw)).create();
    // Delete rather than writing '' because Apps Script Project Settings disallows empty values.
    if (trigger) {
      props.setProperty('YUTORI_INBOX_TRIGGER', String(trigger.getUniqueId()));
    } else {
      props.deleteProperty('YUTORI_INBOX_TRIGGER');
    }
    for (const t of prior) ScriptApp.deleteTrigger(t);
    const state = trigger ? 'Scheduled every ' + raw + ' minutes' : 'Paused';
    props.setProperty('YUTORI_INBOX_STATUS', state);
    return state;
  });
}
function isInboxOwner_(props) {
  const mail = String(Session.getEffectiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  return (
    !!mail &&
    mail ===
      String(props.getProperty('OWNER_EMAIL') || '')
        .trim()
        .toLowerCase()
  );
}
function runScheduledInbox_(event) {
  const props = PropertiesService.getScriptProperties();
  if (
    !event?.triggerUid ||
    String(event.triggerUid) !== props.getProperty('YUTORI_INBOX_TRIGGER') ||
    !isInboxOwner_(props)
  )
    return;
  const stamp = new Date().toISOString();
  try {
    const result = reconcileInbox();
    props.setProperty(
      'YUTORI_INBOX_STATUS',
      stamp + ' · ' + result.accepted + ' accepted · ' + result.rejected + ' need review'
    );
    return result;
  } catch (error) {
    props.setProperty(
      'YUTORI_INBOX_STATUS',
      stamp + ' · Could not process inbox. Check access and write settings.'
    );
    throw error;
  }
}
function inboxScheduleStatus() {
  return owner_().getProperty('YUTORI_INBOX_STATUS') || 'Manual only';
}
function reconcileInbox() {
  return mutation_('inbox.reconcile', (c) => {
    const table = table_(c.db, 'Manual_Entry', [
      'entry_id',
      'local_date',
      'activity_id',
      'value_number',
      'value_text',
      'source',
      'submission_status',
      'validation_status',
      'validation_message',
      'linked_event_id',
      'updated_at'
    ]);
    const result = { accepted: 0, rejected: 0 };
    const limit = Math.max(1, Math.min(100, Number(c.cfg.MAX_BATCH_SIZE) || 50));
    for (const row of table.rows
      .filter((r) => r.submission_status === 'READY' && r.source !== 'GEMINI_DRAFT')
      .slice(0, limit)) {
      try {
        let id = String(row.entry_id || '');
        if (!id) {
          id = 'MAN-' + Utilities.getUuid();
          patch_(table, row._row, { entry_id: id });
          SpreadsheetApp.flush();
        }
        const activity = c.activities.find((a) => a.id === row.activity_id);
        if (!activity) throw Error('Unknown activity');
        const value =
          activity.type === 'NUMBER'
            ? row.value_number
            : activity.type === 'CHECK'
              ? row.event_type === 'ACTIVITY_MISSED'
                ? 'MISSED_CONFIRMED'
                : row.event_type === 'ACTIVITY_COMPLETION'
                  ? 'COMPLETED'
                  : row.value_text
              : row.value_text;
        const receipt = insertEvent_(
          c,
          {
            activity: activity.id,
            date: row.local_date ? date_(row.local_date, c.tz) : c.today,
            value,
            notes: String(row.notes || '')
          },
          'MANUAL_ENTRY',
          'INBOX:' + id
        );
        patch_(table, row._row, {
          submission_status: 'SUBMITTED',
          validation_status: 'VALIDATED',
          validation_message: 'Accepted',
          linked_event_id: receipt.id,
          updated_at: new Date().toISOString()
        });
        result.accepted++;
      } catch (error) {
        patch_(table, row._row, {
          submission_status: 'NEEDS_REVIEW',
          validation_status: 'REJECTED',
          validation_message: String(error.message).slice(0, 220),
          updated_at: new Date().toISOString()
        });
        result.rejected++;
      }
    }
    return result;
  });
}
