/** Run from the Apps Script editor only on an explicitly marked STAGING copy. */
function prepareStagingWorkbook() {
  return locked_(() => {
    const p = owner_();
    if (p.getProperty('STAGING_ONLY') !== 'TRUE')
      throw Error('Set STAGING_ONLY=TRUE only on a private workbook copy.');
    const db = db_();
    ['Control_Center', 'Activity_Config', 'Raw_Events', 'Commitments', 'Manual_Entry'].forEach(
      (n) => table_(db, n)
    );
    const initial = table_(db, 'Control_Center', ['config_key', 'config_value']);
    for (const [key, value] of Object.entries({
      EXCLUDE_TEST_RECORDS: true,
      SYSTEM_ENABLED: false,
      DRY_RUN_MODE: true,
      GEMINI_ENABLED: false,
      COMMAND_QUEUE_ENABLED: false,
      SHORTCUT_REPORTING_ENABLED: false,
      AI_CAPTURE_ENABLED: false
    })) {
      const existing = initial.rows.find((r) => r.config_key === key);
      if (existing) patch_(initial, existing._row, { config_value: value });
      else
        append_(initial, {
          config_key: key,
          config_value: value,
          data_type: 'BOOLEAN',
          category: 'YUTORI'
        });
    }
    SpreadsheetApp.flush();
    let a = table_(db, 'Activity_Config', [
      'activity_id',
      'target_unit',
      'domain',
      'target_value',
      'enabled',
      'feature_flag'
    ]);
    const extra = [
      'input_type',
      'aggregation_rule',
      'allowed_values',
      'quick_capture',
      'display_icon',
      'aliases',
      'ai_access',
      'min_value',
      'max_value',
      'life_dimension'
    ];
    for (const k of extra)
      if (!a.h.includes(k)) a.s.getRange(1, a.s.getLastColumn() + 1).setValue(k);
    a = table_(db, 'Activity_Config');
    const bounds = {
      HOURS: [0, 24],
      MINUTES: [0, 1440],
      LITRES: [0, 30],
      STEPS: [0, 200000],
      KG: [0.1, 1000]
    };
    for (const r of a.rows.filter((r) => r.activity_id)) {
      const type = r.target_unit === 'COMPLETION' ? 'CHECK' : 'NUMBER',
        b = bounds[r.target_unit] || [0, 1e9];
      const defaults = {
        input_type: type,
        aggregation_rule: 'LATEST',
        allowed_values: '',
        quick_capture: true,
        display_icon: '',
        aliases: '',
        ai_access: false,
        min_value: b[0],
        max_value: b[1],
        life_dimension: defaultDimension_(r.domain)
      };
      const changes = {};
      for (const k of extra) if (r[k] === '' || r[k] == null) changes[k] = defaults[k];
      if (
        r.activity_id === 'WEIGHT_CHECK' &&
        Number(r.target_value) === 1 &&
        r.target_unit === 'KG'
      )
        changes.target_value = '';
      patch_(a, r._row, changes);
    }
    const seeds = [
      {
        activity_id: 'NEWSPAPER_DELIVERY',
        domain: 'HOUSEHOLD',
        activity_name: 'Newspaper delivery',
        target_unit: 'STATUS',
        input_type: 'SELECT',
        allowed_values: 'Received|Missed',
        aggregation_rule: 'LATEST',
        display_icon: 'newspaper',
        aliases: 'paper|daily paper',
        life_dimension: 'harmony'
      },
      {
        activity_id: 'READING',
        domain: 'FOCUS',
        activity_name: 'Reading',
        target_unit: 'MINUTES',
        input_type: 'NUMBER',
        aggregation_rule: 'SUM',
        display_icon: 'book',
        max_value: 1440,
        life_dimension: 'joy'
      },
      {
        activity_id: 'DEEP_WORK',
        domain: 'FOCUS',
        activity_name: 'Focused work',
        target_unit: 'MINUTES',
        input_type: 'NUMBER',
        aggregation_rule: 'SUM',
        display_icon: 'focus',
        max_value: 1440,
        feature_flag: 'FEATURE_TASKS_FOCUS_ENABLED',
        life_dimension: 'purpose'
      },
      {
        activity_id: 'DAILY_REFLECTION',
        domain: 'HABITS',
        activity_name: 'Daily reflection',
        target_unit: 'TEXT',
        input_type: 'TEXT',
        aggregation_rule: 'LATEST',
        display_icon: 'journal'
      }
    ];
    for (const r of seeds)
      if (!a.rows.some((x) => x.activity_id === r.activity_id))
        append_(a, {
          enabled: true,
          quick_capture: r.input_type !== 'TEXT',
          ai_access: false,
          applicable_days: '1,2,3,4,5,6,7',
          config_version: 'yutori-0.2-staging',
          min_value: 0,
          ...r
        });
    const c = table_(db, 'Control_Center', ['config_key', 'config_value']);
    const defaults = {
      DISPLAY_NAME: ['', 'STRING', 'Display name'],
      DAILY_INTENTION: ['Make room for what matters.', 'STRING', 'Daily intention'],
      YUTORI_CONTRACT: ['0.2-staging', 'STRING', 'Staging contract'],
      AI_CAPTURE_ENABLED: [false, 'BOOLEAN', 'Allow optional AI capture'],
      AI_CAPTURE_PROMPT: [
        'Translate explicit user requests into proposed activity logs or tasks. Never invent facts. Use only supplied activity IDs and units.',
        'STRING',
        'Optional capture instructions'
      ]
    };
    for (const [k, v] of Object.entries(defaults))
      if (!c.rows.some((r) => r.config_key === k))
        append_(c, {
          config_key: k,
          config_value: v[0],
          data_type: v[1],
          category: 'YUTORI',
          description: v[2],
          updated_at: new Date().toISOString(),
          updated_by: 'YUTORI_STAGING'
        });
    SpreadsheetApp.flush();
    return 'Staging registry prepared. Writes, Gemini and legacy command flags are OFF. Run validateStagingWorkbook, review configuration, then enable test writes manually.';
  });
}

/** Read-only owner preflight. Counts only; no record contents or secrets. */
function validateStagingWorkbook() {
  const c = context_(),
    e = eventTable_(c),
    t = taskTable_(c),
    inbox = table_(c.db, 'Manual_Entry', [
      'entry_id',
      'local_date',
      'activity_id',
      'value_number',
      'value_text',
      'submission_status',
      'validation_status',
      'validation_message',
      'linked_event_id',
      'updated_at'
    ]);
  const config = table_(c.db, 'Control_Center', ['config_key', 'config_value']).rows.filter(
    (r) => r.config_key
  );
  const defs = table_(c.db, 'Activity_Config', [
    'activity_id',
    'input_type',
    'aggregation_rule',
    'ai_access',
    'min_value',
    'max_value'
  ]).rows.filter((r) => r.activity_id);
  const errors = [],
    warnings = [],
    dups = (rows, key) => {
      const seen = new Set();
      let count = 0;
      for (const row of rows) {
        const v = String(row[key] || '');
        if (v) {
          if (seen.has(v)) count++;
          seen.add(v);
        }
      }
      return count;
    };
  for (const [rows, key] of [
    [config, 'config_key'],
    [defs, 'activity_id'],
    [e.rows, 'event_id'],
    [e.rows, 'idempotency_key'],
    [t.rows, 'task_id'],
    [inbox.rows, 'entry_id']
  ]) {
    const n = dups(rows, key);
    if (n) errors.push(n + ' duplicate ' + key + ' values');
  }
  if (c.cfg.YUTORI_CONTRACT !== '0.2-staging') errors.push('Run prepareStagingWorkbook.');
  if (c.tz !== c.db.getSpreadsheetTimeZone() || c.tz !== Session.getScriptTimeZone())
    errors.push('Workbook, script and TIME_ZONE must agree.');
  if (
    c.activities.some(
      (a) => !Number.isFinite(a.minimum) || !Number.isFinite(a.maximum) || a.maximum < a.minimum
    )
  )
    errors.push('Invalid activity bounds.');
  if (!c.activities.length) warnings.push('No enabled activities.');
  if (yBool_(c.cfg.SYSTEM_ENABLED) && !yBool_(c.cfg.DRY_RUN_MODE))
    warnings.push('Staging writes are enabled.');
  if (yBool_(c.cfg.GEMINI_ENABLED) || yBool_(c.cfg.AI_CAPTURE_ENABLED))
    warnings.push('AI is enabled; confirm consent, key, model and activity permissions.');
  warnings.push(
    'Legacy Activity_State, Daily_Review and Ops_Dashboard are not rebuilt by this version. Validate formula parity before production.'
  );
  const report = {
    ok: errors.length === 0,
    mode: 'STAGING',
    timeZone: c.tz,
    configuredActivities: defs.length,
    enabledActivities: c.activities.length,
    events: e.rows.filter((r) => r.event_id).length,
    tasks: t.rows.filter((r) => r.task_id).length,
    readyInbox: inbox.rows.filter((r) => r.submission_status === 'READY').length,
    writesEnabled: yBool_(c.cfg.SYSTEM_ENABLED) && !yBool_(c.cfg.DRY_RUN_MODE),
    aiEnabled: aiEnabled_(c),
    errors,
    warnings
  };
  console.log(JSON.stringify(report));
  return report;
}

/** Narrow, repeatable update for an already configured staging workbook.
 * Only explicitly listed IDs gain AI access. An empty list preserves all grants.
 */
function alignStagingActivities() {
  return locked_(() => {
    const properties = owner_();
    if (properties.getProperty('STAGING_ONLY') !== 'TRUE') throw Error('Private staging only.');
    const db = db_(),
      activities = table_(db, 'Activity_Config', [
        'activity_id',
        'domain',
        'life_dimension',
        'ai_access'
      ]),
      control = table_(db, 'Control_Center', ['config_key', 'config_value']);
    const requested = new Set(
      String(properties.getProperty('GEMINI_ACTIVITY_IDS') || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    );
    const rows = activities.rows.filter((r) => r.activity_id);
    for (const id of requested) {
      if (rows.filter((r) => r.activity_id === id).length !== 1)
        throw Error('Unknown or duplicate activity ID.');
    }
    const flags = control.rows.filter((r) => r.config_key === 'EXCLUDE_TEST_RECORDS');
    if (flags.length > 1) throw Error('Duplicate EXCLUDE_TEST_RECORDS.');
    if (flags.length) patch_(control, flags[0]._row, { config_value: true });
    else
      append_(control, {
        config_key: 'EXCLUDE_TEST_RECORDS',
        config_value: true,
        data_type: 'BOOLEAN',
        category: 'YUTORI'
      });
    let tagged = 0;
    const unresolved = [];
    for (const row of rows) {
      if (!String(row.life_dimension || '').trim()) {
        const dimension = defaultDimension_(row.domain);
        if (dimension) {
          patch_(activities, row._row, { life_dimension: dimension });
          tagged++;
        } else unresolved.push(row.activity_id);
      }
      if (requested.size && requested.has(row.activity_id) !== yBool_(row.ai_access))
        patch_(activities, row._row, { ai_access: requested.has(row.activity_id) });
    }
    SpreadsheetApp.flush();
    return { tagged, unresolved };
  });
}
