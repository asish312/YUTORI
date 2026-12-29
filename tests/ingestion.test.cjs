const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SECRET = 'fictional-test-secret-only';

function makeSheet(rows) {
  const data = rows.map((r) => r.slice());
  return {
    rows: data,
    getLastRow: () => data.length,
    getLastColumn: () => (data[0] ? data[0].length : 0),
    getDataRange: () => ({ getValues: () => data.map((r) => r.slice()) }),
    getRange(row, col, numRows = 1, numCols = 1) {
      return {
        getValues: () =>
          Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numCols }, (_, c) =>
              data[row - 1 + r] && data[row - 1 + r][col - 1 + c] !== undefined
                ? data[row - 1 + r][col - 1 + c]
                : ''
            )
          ),
        setValues: (vals) => {
          vals.forEach((vr, r) => {
            const idx = row - 1 + r;
            while (data.length <= idx) data.push([]);
            vr.forEach((v, c) => {
              data[idx][col - 1 + c] = v;
            });
          });
        },
        setValue: (v) => {
          const idx = row - 1;
          while (data.length <= idx) data.push([]);
          data[idx][col - 1] = v;
        }
      };
    },
    appendRow: (r) => data.push(r.slice())
  };
}

function formatDate(d, tz, fmt) {
  const shifted = new Date(d.getTime() + (tz === 'Asia/Kolkata' ? 5.5 * 3600000 : 0));
  const Y = shifted.getUTCFullYear();
  const M = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const D = String(shifted.getUTCDate()).padStart(2, '0');
  const h = shifted.getUTCHours();
  const hh = String(h).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  if (fmt === 'yyyy-MM-dd') return `${Y}-${M}-${D}`;
  if (fmt === 'h:mm a') return `${h % 12 || 12}:${mm} ${h >= 12 ? 'PM' : 'AM'}`;
  return `${Y}-${M}-${D}T${hh}:${mm}:${ss}${tz === 'Asia/Kolkata' ? '+05:30' : 'Z'}`;
}

function buildHarness() {
  const sheets = {
    Control_Center: makeSheet([
      ['key', 'value', 'type'],
      ['SYSTEM_ENABLED', true, 'BOOLEAN'],
      ['TIME_ZONE', 'Asia/Kolkata', 'STRING'],
      ['LAST_SUCCESSFUL_INGESTION_AT', '', 'STRING']
    ]),
    Ingestion_Registry: makeSheet([
      [
        'event_type',
        'enabled',
        'target_sheet',
        'write_mode',
        'key_columns',
        'merge_mode',
        'dedupe_window_sec',
        'required_fields',
        'field_rules_json',
        'edit_lock_days',
        'max_backfill_days',
        'max_future_days'
      ],
      [
        'walking_steps',
        true,
        'Steps',
        'UPSERT_BY_KEY',
        'local_date',
        'PATCH',
        0,
        'local_date',
        JSON.stringify({
          local_date: { type: 'date' },
          steps: { type: 'int', min: 0, max: 100000, merge: 'KEEP_MAX' },
          active_hours: { type: 'int', min: 0, max: 24 },
          peak_hour: { type: 'string' },
          peak_steps: { type: 'int', min: 0 },
          hourly_json: { type: 'string' },
          steps_hourly_json: { type: 'string' },
          _derive: {
            hourly_steps: {
              source: 'steps_hourly_json',
              total_target: 'steps',
              active_hours_target: 'active_hours',
              peak_hour_target: 'peak_hour',
              peak_steps_target: 'peak_steps',
              json_target: 'hourly_json'
            }
          }
        }),
        7,
        90,
        0
      ],
      [
        'habit_log',
        true,
        'Habits',
        'UPSERT_BY_KEY',
        'local_date|activity_id',
        'PATCH',
        0,
        'local_date|activity_id|status',
        JSON.stringify({
          local_date: { type: 'date' },
          activity_id: { type: 'string' },
          status: { type: 'enum', values: ['DONE', 'MISSED', 'SKIPPED'] }
        }),
        7,
        90,
        0
      ],
      [
        'digital_discipline',
        true,
        'Digital',
        'APPEND_IDEMPOTENT',
        'local_date|app',
        'PATCH',
        0,
        'local_date|app',
        JSON.stringify({
          local_date: { type: 'date' },
          app: { type: 'string' },
          duration_minutes: { type: 'number', min: 0, max: 1440 },
          purpose: { type: 'string' },
          worth: { type: 'enum', values: ['Yes', 'No', 'Mixed'] },
          notes: { type: 'string' },
          open_count: { type: 'int', min: 0 },
          first_seen_at: { type: 'string' },
          last_seen_at: { type: 'string' },
          classification_source: { type: 'string' }
        }),
        7,
        90,
        0
      ],
      [
        'meal_log',
        true,
        'Meals',
        'APPEND_IDEMPOTENT',
        'event_id',
        'PATCH',
        0,
        'local_date|meal_type',
        JSON.stringify({
          local_date: { type: 'date' },
          meal_type: { type: 'enum', values: ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'] },
          meal_time: { type: 'string' },
          description: { type: 'string' },
          calories: { type: 'int', min: 0, max: 5000 }
        }),
        7,
        90,
        0
      ],
      [
        'task_commitment',
        true,
        'Tasks',
        'APPEND_IDEMPOTENT',
        'event_id',
        'PATCH',
        0,
        'local_date|title',
        JSON.stringify({
          local_date: { type: 'date' },
          title: { type: 'string' },
          domain: { type: 'string' },
          priority: { type: 'enum', values: ['P0', 'P1', 'P2', 'P3'] },
          status: { type: 'enum', values: ['OPEN', 'DONE', 'DROPPED'] },
          due_time: { type: 'string' }
        }),
        7,
        90,
        0
      ],
      [
        'sleep_log',
        true,
        'Sleep',
        'UPSERT_BY_KEY',
        'local_date',
        'PATCH',
        0,
        'sleep_start|sleep_end',
        JSON.stringify({
          local_date: { type: 'date' },
          sleep_start: { type: 'timestamp' },
          sleep_end: { type: 'timestamp' },
          duration_hours: { type: 'number', min: 0, max: 24 },
          _derive: {
            duration_hours: {
              start: 'sleep_start',
              end: 'sleep_end',
              target: 'duration_hours',
              decimals: 2
            },
            date_from: 'sleep_end'
          }
        }),
        7,
        90,
        0
      ]
    ]),
    Ingestion_Log: makeSheet([
      [
        'request_id',
        'received_at',
        'source',
        'action',
        'status',
        'records_received',
        'records_accepted',
        'records_rejected',
        'duplicate_count',
        'duration_ms',
        'error_code',
        'schema_version'
      ]
    ]),
    Steps: makeSheet([
      [
        'event_id',
        'local_date',
        'steps',
        'active_hours',
        'peak_hour',
        'peak_steps',
        'hourly_json',
        'steps_hourly_json',
        'source',
        'updated_at'
      ]
    ]),
    Habits: makeSheet([
      ['event_id', 'local_date', 'activity_id', 'status', 'source', 'updated_at']
    ]),
    Digital: makeSheet([
      [
        'event_id',
        'local_date',
        'app',
        'duration_minutes',
        'purpose',
        'worth',
        'notes',
        'open_count',
        'first_seen_at',
        'last_seen_at',
        'classification_source',
        'source'
      ]
    ]),
    Meals: makeSheet([
      ['event_id', 'local_date', 'meal_type', 'meal_time', 'description', 'calories', 'source']
    ]),
    Tasks: makeSheet([
      ['event_id', 'local_date', 'title', 'domain', 'priority', 'status', 'due_time', 'source']
    ]),
    Sleep: makeSheet([
      ['event_id', 'local_date', 'sleep_start', 'sleep_end', 'duration_hours', 'source']
    ])
  };
  let seq = 0;
  const ctx = vm.createContext({
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Set,
    RegExp,
    isNaN,
    isFinite,
    parseInt,
    console,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k === 'YUTORI_INGEST_SECRET' ? SECRET : null)
      })
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: { getUuid: () => 'uuid-' + ++seq, formatDate },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (t) => ({ setMimeType: () => t })
    },
    Logger: { log: () => {} }
  });
  const dir = path.join(__dirname, '..', 'ingestion');
  for (const f of [
    'DynamicIngestion.gs',
    'DynamicIngestionProcessor.gs',
    'DynamicIngestionHelpers.gs'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  }
  return { ctx, sheets };
}

const { ctx, sheets } = buildHarness();
const call = (req) => ctx.handleDynamicIngest_(req);

// 1. Unauthorized rejected
assert.equal(call({ api_key: 'wrong', event_type: 'habit_log' }).code, 'UNAUTHORIZED');

// 2. Walking steps with hourly string -> derived total, peak, active_hours, normalized JSON + KEEP_MAX
const steps1 = call({
  api_key: SECRET,
  event_type: 'walking_steps',
  local_date: '2026-12-21',
  steps_hourly_json:
    '00: 12,01: 31,09: 331,10: 231,11: 40,12: 46,13: 8,14: 1916,15: 124,18: 43,19: 697,20: 298',
  source: 'APPLE_HEALTH'
});
assert.equal(steps1.outcome, 'INSERTED');
assert.equal(steps1.results[0].record.steps, 3777);
assert.equal(steps1.results[0].record.active_hours, 12);
assert.equal(steps1.results[0].record.peak_hour, '14:00');
assert.equal(steps1.results[0].record.peak_steps, 1916);
assert.match(steps1.ui_message, /3,777 steps/);
// Lower partial snapshot keeps max steps
const steps2 = call({
  api_key: SECRET,
  event_type: 'walking_steps',
  local_date: '2026-12-21',
  steps_hourly_json: '09: 100',
  source: 'APPLE_HEALTH'
});
assert.equal(sheets.Steps.rows[1][2], 3777);

// 3. Habit log
const hab = call({
  api_key: SECRET,
  event_type: 'habit_log',
  local_date: '2026-12-21',
  activity_id: 'MORNING_RESET',
  status: 'MISSED',
  source: 'IOS_SHORTCUT'
});
assert.equal(hab.outcome, 'INSERTED');
assert.match(hab.ui_message, /Morning Reset · MISSED/);

// 4. Digital discipline with mixed-case keys & formula-safe note
const dig = call({
  api_key: SECRET,
  event_type: 'digital_discipline',
  local_date: '2026-10-15',
  App: 'YouTube',
  duration_minutes: 66.68,
  Purpose: 'Entertainment',
  Worth: 'No',
  Notes: '-Watching reels and wasting time',
  open_count: 6,
  first_seen_at: '10:24',
  last_seen_at: '18:49',
  classification_source: 'USER_REPORTED'
});
assert.equal(dig.outcome, 'INSERTED');
assert.equal(sheets.Digital.rows[1][2], 'YouTube');
assert.equal(sheets.Digital.rows[1][6], "'-Watching reels and wasting time");
assert.match(dig.ui_message, /YouTube · 67 min/);

// 5. Meal log
const meal = call({
  api_key: SECRET,
  event_type: 'meal_log',
  local_date: '2026-12-21',
  meal_type: 'DINNER',
  meal_time: '20:15',
  description: '2 chapati, dal, sabzi',
  calories: 480,
  source: 'IOS_SHORTCUT'
});
assert.equal(meal.outcome, 'INSERTED');
assert.match(meal.ui_message, /Dinner — 2 chapati, dal, sabzi \(480 kcal\)/);

// 6. Task commitment
const task = call({
  api_key: SECRET,
  event_type: 'task_commitment',
  local_date: '2026-12-21',
  title: 'Cancel ChatGPT Go',
  domain: 'HOUSEHOLD',
  priority: 'P1',
  status: 'OPEN',
  due_time: '10:50',
  source: 'IOS_SHORTCUT'
});
assert.equal(task.outcome, 'INSERTED');
assert.match(task.ui_message, /Cancel ChatGPT Go · OPEN \(10:50\)/);

// 7. Regression check: timestamp validation works (broken before removing shadowed validatePayload_)
const slp = call({
  api_key: SECRET,
  event_type: 'sleep_log',
  sleep_start: '2026-12-19T23:15:00+05:30',
  sleep_end: '2026-12-20T06:45:00+05:30'
});
assert.equal(slp.outcome, 'INSERTED');
assert.equal(slp.results[0].record.duration_hours, 7.5);
assert.equal(slp.results[0].record.local_date, '2026-12-20');

// 8. Idempotent event_id replay skips duplicate insert
const beforeMeals = sheets.Meals.rows.length;
const idemp1 = call({
  api_key: SECRET,
  event_id: 'fixed-meal-001',
  event_type: 'meal_log',
  local_date: '2026-12-21',
  meal_type: 'SNACK',
  description: 'Apple'
});
const idemp2 = call({
  api_key: SECRET,
  event_id: 'fixed-meal-001',
  event_type: 'meal_log',
  local_date: '2026-12-21',
  meal_type: 'SNACK',
  description: 'Apple'
});
assert.equal(idemp1.outcome, 'INSERTED');
assert.equal(idemp2.outcome, 'DUPLICATE_REJECTED');
assert.equal(sheets.Meals.rows.length, beforeMeals + 1);

// 9. Batch mode handles mixed valid + invalid events cleanly without aborting valid rows
const beforeHabits = sheets.Habits.rows.length;
const batch = call({
  api_key: SECRET,
  action: 'INGEST_BATCH',
  events: [
    { event_type: 'habit_log', local_date: '2026-12-21', activity_id: 'READING', status: 'DONE' },
    { event_type: 'unknown_tracker', local_date: '2026-12-21' }
  ]
});
assert.equal(batch.outcome, 'BATCH');
assert.equal(batch.summary.inserted, 1);
assert.equal(batch.summary.errors, 1);
assert.equal(sheets.Habits.rows.length, beforeHabits + 1);

// 10. Dry-run writes zero rows
const beforeTasks = sheets.Tasks.rows.length;
const dry = call({
  api_key: SECRET,
  dry_run: true,
  event_type: 'task_commitment',
  local_date: '2026-12-21',
  title: 'Dry run item'
});
assert.equal(dry.outcome, 'DRY_RUN_OK');
assert.equal(sheets.Tasks.rows.length, beforeTasks);

// 11. Future date blocked by policy
const fut = call({
  api_key: SECRET,
  event_type: 'habit_log',
  local_date: '2099-01-01',
  activity_id: 'WALK',
  status: 'DONE'
});
assert.equal(fut.outcome, 'FUTURE_DATE_BLOCKED');

// 12. Backfill older than max_backfill_days (90) blocked
const old = call({
  api_key: SECRET,
  event_type: 'habit_log',
  local_date: '2020-01-01',
  activity_id: 'WALK',
  status: 'DONE'
});
assert.equal(old.outcome, 'BACKFILL_TOO_OLD');

// 13. CHECK_STATUS reports existing record without writing
const chk = call({
  api_key: SECRET,
  action: 'CHECK_STATUS',
  event_type: 'walking_steps',
  local_date: '2026-12-21'
});
assert.equal(chk.status, 'OK');
assert.equal(chk.exists, true);
assert.match(chk.ui_message, /3,777 steps/);

console.log('All 13 YUTORI ingestion checks passed.');
