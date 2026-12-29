/** Owns Commitments. Read and write operations are exposed through named ports. */
function taskTable_(c) {
  return table_(c.db, 'Commitments', [
    'task_id',
    'local_date',
    'title',
    'domain',
    'priority',
    'status',
    'source',
    'created_at',
    'updated_at'
  ]);
}

function taskRevision_(value) {
  return value instanceof Date ? value.toISOString() : String(value || '');
}

function taskMinutes_(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  return String(value).trim() && Number.isFinite(Number(value)) && Number(value) >= 0
    ? Number(value)
    : null;
}
function readCommitments_(c, day) {
  return taskTable_(c)
    .rows.filter((row) => row.task_id)
    .map((row) => ({
      id: String(row.task_id),
      title: String(row.title),
      date: row.local_date ? date_(row.local_date, c.tz) : '',
      status: String(row.status),
      priority: String(row.priority || ''),
      estimatedMinutes: taskMinutes_(row.estimated_minutes),
      actualMinutes: taskMinutes_(row.actual_minutes),
      createdDay:
        row.created_at && /^\d{4}-\d{2}-\d{2}$/.test(date_(row.created_at, c.tz))
          ? date_(row.created_at, c.tz)
          : '',
      carriedFrom:
        row.carried_forward_from instanceof Date
          ? date_(row.carried_forward_from, c.tz)
          : String(row.carried_forward_from || '').slice(0, 150),
      notes: String(row.notes || '').slice(0, 2000),
      revision: taskRevision_(row.updated_at)
    }))
    .filter((task) => task.status === 'OPEN' || task.date === day);
}

function confirmedCommitmentReceipt_(c, id) {
  const row = taskTable_(c).rows.find(
    (r) => r.task_id === 'YUT-T-' + id && r.source === 'AI_CONFIRMED'
  );
  return row ? { ok: true, id: String(row.task_id), duplicate: true } : null;
}

/** Caller must hold the script mutation lock. */
function createTask_(c, input, source) {
  if (!yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)) throw Error('Tasks disabled.');
  const id = 'YUT-T-' + yRequestId_(input.id),
    title = yText_(input.title, 240);
  const date = input.date ? yDate_(input.date) : '',
    table = taskTable_(c);
  const prior = table.rows.find((row) => row.task_id === id);
  if (prior) {
    if (
      String(prior.title) !== title ||
      (prior.local_date ? date_(prior.local_date, c.tz) : '') !== date
    ) {
      throw Error('Task ID already used.');
    }
    return { ok: true, id, duplicate: true };
  }
  const now = new Date().toISOString();
  append_(table, {
    task_id: id,
    local_date: date ? ySerial_(date) : '',
    title,
    domain: 'FOCUS',
    priority: 'P2',
    status: 'OPEN',
    source,
    created_at: now,
    updated_at: now
  });
  table.s
    .getRange(table.s.getLastRow(), table.h.indexOf('local_date') + 1)
    .setNumberFormat('yyyy-mm-dd');
  SpreadsheetApp.flush();
  return { ok: true, id, duplicate: false };
}

function saveTask(input) {
  return mutation_('commitment.create', (c) => createTask_(c, input, 'WEB_MANUAL'));
}

function setTaskStatus(id, status, expectedRevision) {
  return mutation_('commitment.status', (c) => {
    if (!yBool_(c.cfg.FEATURE_TASKS_FOCUS_ENABLED)) throw Error('Tasks disabled.');
    if (!['OPEN', 'COMPLETED'].includes(status)) throw Error('Invalid task status.');
    const table = taskTable_(c),
      row = table.rows.find((r) => r.task_id === id);
    if (!row) throw Error('Task not found.');
    if (row.status === status) return { ok: true, duplicate: true };
    const revision = taskRevision_(row.updated_at);
    if (
      expectedRevision !== undefined &&
      (typeof expectedRevision !== 'string' || revision !== expectedRevision)
    ) {
      throw Error('Commitment revision changed. Refresh and review.');
    }
    const prior = Date.parse(revision);
    const now = new Date(
      Math.max(Date.now(), Number.isFinite(prior) ? prior + 1 : 0)
    ).toISOString();
    patch_(table, row._row, { status, updated_at: now });
    SpreadsheetApp.flush();
    return { ok: true, duplicate: false };
  });
}
