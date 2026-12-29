/** Gemini uses the existing Manual_Entry tab. No second workbook or extra tab. */
function geminiInboxTable_(c) {
  if (!yBool_(c.cfg.GEMINI_ENABLED) || !yBool_(c.cfg.AI_CAPTURE_ENABLED)) return null;
  return table_(c.db, 'Manual_Entry', [
    'entry_id',
    'activity_id',
    'local_date',
    'value_number',
    'value_text',
    'notes',
    'source',
    'submission_status',
    'validation_status',
    'validation_message',
    'linked_event_id',
    'updated_at',
    'unit'
  ]);
}
function geminiDraft_(c, row) {
  const id = String(row.entry_id || '');
  if (!/^[A-Za-z0-9_.:-]{8,100}$/.test(id)) throw Error('Invalid draft ID.');
  const activity = c.activities.find((a) => a.id === row.activity_id && a.ai);
  if (!activity) throw Error('Unknown or AI-disabled activity.');
  if (!row.local_date || String(row.unit) !== activity.unit)
    throw Error('Invalid draft date or unit.');
  const evidence = yText_(row.notes, 500);
  if (
    (activity.type === 'NUMBER' && String(row.value_text || '').trim()) ||
    (activity.type !== 'NUMBER' && row.value_number !== '' && row.value_number != null)
  )
    throw Error('Invalid draft value fields.');
  const req = yValidate_(
    {
      activity: activity.id,
      date: date_(row.local_date, c.tz),
      value: activity.type === 'NUMBER' ? row.value_number : row.value_text,
      notes: evidence
    },
    c.activities,
    c.today
  );
  return {
    id,
    activity: activity.id,
    date: req.date,
    value: req.value,
    notes: '',
    evidence,
    revision: JSON.stringify({ id, request: req, evidence })
  };
}
function listGeminiDrafts_() {
  const c = context_(),
    table = geminiInboxTable_(c);
  if (!table) return { enabled: false, drafts: [], invalid: 0, accepted: 0 };
  const rows = table.rows.filter(
      (r) => r.source === 'GEMINI_DRAFT' && ['DRAFT', 'SUBMITTED'].includes(r.submission_status)
    ),
    counts = new Map(),
    drafts = [];
  for (const r of table.rows)
    counts.set(String(r.entry_id || ''), (counts.get(String(r.entry_id || '')) || 0) + 1);
  const receipts = geminiReceiptKeys_(c);
  let invalid = 0,
    accepted = 0;
  for (const row of rows) {
    try {
      if (counts.get(String(row.entry_id || '')) !== 1) throw Error('Duplicate draft ID.');
      if (receipts.has('GEMINI:' + row.entry_id)) {
        accepted++;
        continue;
      }
      if (row.submission_status !== 'DRAFT') throw Error('Invalid submitted draft.');
      const draft = geminiDraft_(c, row);
      if (drafts.length < 50) drafts.push(draft);
    } catch (_) {
      invalid++;
    }
  }
  return { enabled: true, drafts, invalid, accepted };
}
function approveGeminiDraft_(id, revision) {
  return mutation_('gemini.draft.approve', (c) => {
    const table = geminiInboxTable_(c);
    if (!table) throw Error('AI capture disabled.');
    const rows = table.rows.filter((r) => String(r.entry_id) === id);
    if (
      rows.length !== 1 ||
      rows[0].source !== 'GEMINI_DRAFT' ||
      !['DRAFT', 'SUBMITTED'].includes(rows[0].submission_status)
    )
      throw Error('Invalid or duplicate draft.');
    const row = rows[0],
      draft = geminiDraft_(c, row);
    if (draft.revision !== revision)
      throw Error('Draft already used or changed. Refresh and review.');
    if (row.submission_status === 'SUBMITTED' && !geminiReceiptKeys_(c).has('GEMINI:' + id))
      throw Error('Invalid submitted draft.');
    const receipt = insertEvent_(
      c,
      { activity: draft.activity, date: draft.date, value: draft.value, notes: draft.evidence },
      'GEMINI_REVIEWED',
      'GEMINI:' + draft.id,
      { draftId: draft.id, evidence: draft.evidence }
    );
    if (row.submission_status !== 'SUBMITTED') {
      patch_(table, row._row, {
        submission_status: 'SUBMITTED',
        validation_status: 'VALIDATED',
        validation_message: 'Owner approved',
        linked_event_id: receipt.id,
        updated_at: new Date().toISOString()
      });
      SpreadsheetApp.flush();
    }
    return receipt;
  });
}
