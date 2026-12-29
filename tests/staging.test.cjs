// Synthetic Apps Script adapter checks. No Google services or personal workbook.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const src =
  [
    'Core',
    'Repository',
    'Service',
    'Capture',
    'Commitments',
    'Today',
    'Observatory',
    'Inbox',
    'GeminiInbox',
    'AI',
    'Setup'
  ]
    .map((n) => fs.readFileSync(path.join(__dirname, '../apps-script', n + '.gs'), 'utf8'))
    .join('\n') +
  '\n' +
  fs.readFileSync(path.join(__dirname, '../apps-script/Gateway.gs'), 'utf8');
// Node accepts logical assignments that the Apps Script editor rejects.
assert.doesNotMatch(src, /\|\|=|&&=|\?\?=/, 'Use explicit guards for Apps Script assignments');

const H = {
  Control_Center: 'config_key config_value data_type category description updated_at updated_by',
  Activity_Config:
    'activity_id domain activity_name enabled schedule_start_minute schedule_end_minute applicable_days target_value target_unit grace_period_minutes rest_day_policy feature_flag max_runs_per_day config_version notes',
  Raw_Events:
    'event_id idempotency_key occurred_at local_date event_type domain activity_id metric_code value_number value_text unit source source_record_id captured_at quality_status schema_version payload_json',
  Commitments:
    'task_id local_date title domain priority estimated_minutes actual_minutes status carried_forward_from source created_at updated_at notes',
  Manual_Entry:
    'entry_id local_date occurred_at event_type domain activity_id metric_code value_number value_text unit source notes validation_status validation_message submission_status linked_event_id updated_at'
};
H.Personal_Guide = 'active goal next_step activity_id principle practice';
const sheets = {};
for (const [name, header] of Object.entries(H)) {
  const data = [header.split(' ')],
    formulas = new Map();
  sheets[name] = {
    data,
    formulas,
    getLastColumn() {
      return Math.max(...data.map((x) => x.length));
    },
    getLastRow() {
      return data.length;
    },
    getRange(row, col, nr = 1, nc = 1) {
      return {
        getValues() {
          return Array.from({ length: nr }, (_, i) =>
            Array.from({ length: nc }, (_, j) => data[row + i - 1]?.[col + j - 1] ?? '')
          );
        },
        setValue(v) {
          return this.setValues([[v]]);
        },
        setValues(v) {
          for (let i = 0; i < v.length; i++) {
            data[row + i - 1] ??= [];
            for (let j = 0; j < v[i].length; j++) data[row + i - 1][col + j - 1] = v[i][j];
          }
          return this;
        },
        getFormulas() {
          return Array.from({ length: nr }, (_, i) =>
            Array.from({ length: nc }, (_, j) => formulas.get(row + i + ':' + (col + j)) || '')
          );
        },
        getFormula() {
          return formulas.get(row + ':' + col) || '';
        },
        setNumberFormat() {
          return this;
        }
      };
    }
  };
}
const config = sheets.Control_Center.data;
for (const [k, v] of Object.entries({
  SYSTEM_ENABLED: true,
  DRY_RUN_MODE: false,
  GEMINI_ENABLED: true,
  FEATURE_TASKS_FOCUS_ENABLED: true,
  TIME_ZONE: 'Asia/Kolkata',
  SCHEMA_VERSION: '1.0.0',
  FEATURE_HEALTH_METRICS_ENABLED: true
}))
  config.push([k, v]);
sheets.Activity_Config.data.push([
  'WEIGHT_CHECK',
  'HEALTH',
  'Weight',
  true,
  0,
  1440,
  '1,2,3,4,5,6,7',
  1,
  'KG',
  0,
  'NORMAL',
  'FEATURE_HEALTH_METRICS_ENABLED',
  1,
  'v1'
]);
const props = { OWNER_EMAIL: 'owner@example.test', WORKBOOK_ID: 'synthetic', STAGING_ONLY: 'TRUE' };
let id = 0,
  active = 'owner@example.test';
const cache = new Map();
const calls = [];
const triggers = [];
const api = {
  ScriptApp: {
    getProjectTriggers: () => triggers.slice(),
    newTrigger: (name) => ({
      timeBased: () => ({
        everyMinutes: (minutes) => ({
          create: () => {
            const uid = 'clock' + ++id;
            const t = { minutes, getHandlerFunction: () => name, getUniqueId: () => uid };
            triggers.push(t);
            return t;
          }
        })
      })
    }),
    deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1)
  },
  UrlFetchApp: {
    fetch: (_, o) => {
      calls.push(o.payload);
      return {
        getResponseCode: () => 200,
        getContentText: () =>
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: JSON.stringify({ action: 'Try one idea today.' }) }] } }
            ]
          })
      };
    }
  },
  CacheService: {
    getUserCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) })
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperties: () => ({ ...props }),
      getProperty: (k) => props[k] ?? null,
      setProperty: (k, v) => {
        props[k] = v;
      },
      deleteProperty: (k) => {
        delete props[k];
      }
    })
  },
  Session: {
    getEffectiveUser: () => ({ getEmail: () => active }),
    getActiveUser: () => ({ getEmail: () => active }),
    getScriptTimeZone: () => 'Asia/Kolkata'
  },
  SpreadsheetApp: {
    openById: () => ({
      getSheetByName: (n) => sheets[n],
      getSpreadsheetTimeZone: () => 'Asia/Kolkata'
    }),
    flush() {}
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (algo, key) => require('node:crypto').createHash(algo).update(key).digest(),
    base64EncodeWebSafe: (bytes) => bytes.toString('base64url'),
    formatDate: () => '2026-12-13',
    getUuid: () => `test-uuid-${++id}`
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  console: { log() {} }
};
const app = new Function(
  ...Object.keys(api),
  src +
    '\nreturn {initDefaultProperties,guidePerspective,configureInboxSchedule,runScheduledInbox_,localNext_,checkNasaConnection,greetingName_,getAstronomyFact,alignStagingActivities,prepareStagingWorkbook,validateStagingWorkbook,saveActivity,saveTask,setTaskStatus,getState,reconcileInbox,proposeCapture,confirmOperations,rhythmEvidence_,yutoriRpc,yutoriRpcJson};'
)(...Object.values(api));
const set = (k, v) => {
  config.find((r) => r[0] === k)[1] = v;
};
app.prepareStagingWorkbook();
props.WORLD_ALLOWED_USERS = 'guest@example.test';
assert.throws(() => app.validateStagingWorkbook(), /Access restricted/);
props.WORLD_ALLOWED_USERS = 'guest@example.test, Owner@example.test ';
active = 'guest@example.test';
assert.throws(() => app.validateStagingWorkbook(), /Owner-only/);
active = 'owner@example.test';
let report = app.validateStagingWorkbook();
delete props.WORLD_ALLOWED_USERS;
assert.equal(report.ok, true);
assert.equal(report.writesEnabled, false);
assert.equal(report.aiEnabled, false);
assert.equal(report.configuredActivities, 5);
assert.throws(() =>
  app.saveActivity({ id: 'test-req-01', activity: 'READING', value: 20, date: '2026-12-13' })
);
app.prepareStagingWorkbook();
assert.equal(app.validateStagingWorkbook().configuredActivities, 5);
set('SYSTEM_ENABLED', true);
set('DRY_RUN_MODE', false);
const req = { id: 'test-req-01', activity: 'READING', value: 20, date: '2026-12-13' };
assert.equal(app.saveActivity(req).duplicate, false);
assert.equal(app.saveActivity(req).duplicate, true);
assert.throws(() => app.saveActivity({ ...req, value: 25 }));
assert.equal(app.getState().activities.find((a) => a.id === 'READING').value, 20);
const task = app.saveTask({ id: 'test-task-01', title: 'Synthetic task', date: '2026-12-13' });
app.setTaskStatus(task.id, 'COMPLETED');
assert.equal(app.getState().tasks.find((t) => t.id === task.id).status, 'COMPLETED');
app.setTaskStatus(task.id, 'OPEN');
assert.equal(app.getState().tasks.find((t) => t.id === task.id).status, 'OPEN');
assert.throws(() => app.proposeCapture('test'));
assert.equal(app.getState().writesEnabled, true);
set('GEMINI_ENABLED', true);
set('AI_CAPTURE_ENABLED', true);
props.GEMINI_API_KEY = 'synthetic-not-a-real-key';
cache.set(
  'proposal:task-proposal-1',
  JSON.stringify({
    id: 'task-proposal-1',
    action: 'task',
    title: 'Batch commitment',
    date: '2026-12-13'
  })
);
const receipt = app.confirmOperations(['task-proposal-1', 'missing-proposal']);
assert.equal(receipt.results[0].ok, true);
assert.equal(receipt.results[1].ok, false);
assert.equal(app.confirmOperations(['task-proposal-1']).results[0].receipt.duplicate, true);
cache.delete('proposal:task-proposal-1');
assert.equal(app.confirmOperations(['task-proposal-1']).results[0].receipt.duplicate, true);
assert.equal(app.setTaskStatus(task.id, 'OPEN').duplicate, true);
const rev = app.getState().tasks.find((t) => t.id === task.id).revision;
assert.throws(() => app.setTaskStatus(task.id, 'COMPLETED', 'stale-revision'));
app.setTaskStatus(task.id, 'COMPLETED', rev);
const changed = app.getState().tasks.find((t) => t.id === task.id).revision;
assert.equal(changed !== rev, true);
assert.throws(() => app.setTaskStatus(task.id, 'OPEN', rev));
app.setTaskStatus(task.id, 'OPEN', changed);
const series = app.rhythmEvidence_('READING', '2026-12-13', 7);
assert.equal(series.points.length, 7);
assert.equal(series.points[0].value, null);
assert.equal(series.points[6].value, 20);
assert.throws(() => app.rhythmEvidence_('READING', '2026-12-14', 7));
const eventSheet = sheets.Raw_Events,
  unitColumn = eventSheet.data[0].indexOf('unit'),
  previousUnit = eventSheet.data[1][unitColumn];
eventSheet.data[1][unitColumn] = 'INCOMPATIBLE';
assert.throws(() => app.rhythmEvidence_('READING', '2026-12-13', 7));
eventSheet.data[1][unitColumn] = previousUnit;
const targetRow = eventSheet.getLastRow() + 1;
eventSheet.formulas.set(targetRow + ':1', '=1');
assert.throws(() =>
  app.saveActivity({ id: 'formula-test-01', activity: 'READING', value: 15, date: '2026-12-13' })
);
eventSheet.formulas.clear();
assert.equal(eventSheet.getLastRow(), targetRow - 1);
config.push(['MAX_MUTATIONS_PER_MINUTE', 1]);
assert.throws(() => app.saveTask({ id: 'quota-test-01', title: 'Blocked' }));
config.pop();
assert.throws(() => app.confirmOperations(['task-proposal-1', 'task-proposal-1']));
assert.throws(() => app.confirmOperations([]));
set('AI_CAPTURE_ENABLED', false);
assert.throws(() => app.confirmOperations(['task-proposal-1']));
const rpc = (route, input) => app.yutoriRpc({ version: '1', route, input });
props.STAGING_ONLY = 'FALSE';
assert.equal(rpc('today.get', { day: null }).error.code, 'FORBIDDEN');
props.STAGING_ONLY = 'TRUE';
const snapshot = rpc('today.get', { day: null });
assert.equal(snapshot.ok, true);
assert.equal(snapshot.data.mode, 'live');
assert.equal(snapshot.data.guide.ai, false);
assert.match(snapshot.data.guide.why, /entries today|entry today/);
assert.doesNotMatch(snapshot.data.guide.action, /Choose one or two priorities/);
const wire = app.yutoriRpcJson({ version: '1', route: 'today.get', input: { day: null } });
assert.equal(typeof wire, 'string');
assert.deepEqual(JSON.parse(wire).data, snapshot.data);
const command = {
  requestId: 'rpc-reading-01',
  activityId: 'READING',
  date: '2026-12-13',
  value: 0,
  notes: ''
};
assert.equal(rpc('capture.log', command).data.duplicate, false);
assert.equal(rpc('capture.log', command).data.duplicate, true);
assert.equal(rpc('capture.log', { ...command, value: 5 }).error.code, 'CONFLICT');
assert.equal(rpc('capture.log', { ...command, extra: true }).error.code, 'INVALID');
assert.equal(
  rpc('observatory.get', { activityId: 'READING', end: '2026-12-13', days: 7 }).data.points[6]
    .value,
  20
);
const target = rpc('today.get', { day: null }).data.events.find((e) => e.value === 0);
assert.equal(rpc('capture.void', { id: target.id, reason: 'Duplicate log' }).data.duplicate, false);
assert.equal(rpc('capture.void', { id: target.id, reason: 'Duplicate log' }).data.duplicate, true);
assert.equal(
  rpc('capture.void', { id: target.id, reason: 'Changed reason' }).error.code,
  'CONFLICT'
);
assert.equal(
  rpc('today.get', { day: null }).data.events.some((e) => e.id === target.id),
  false
);
assert.equal(rpc('inbox.gemini.list', {}).data.enabled, false);
set('AI_CAPTURE_ENABLED', true);
const ac = sheets.Activity_Config.data,
  reading = ac.find((r) => r[0] === 'READING');
reading[ac[0].indexOf('ai_access')] = true;
const manual = sheets.Manual_Entry.data,
  h = manual[0];
const draftRow = {
  entry_id: 'draft-test-001',
  activity_id: 'READING',
  local_date: '2026-12-13',
  value_number: 15,
  unit: 'MINUTES',
  notes: 'Explicit owner report',
  source: 'GEMINI_DRAFT',
  submission_status: 'DRAFT'
};
manual.push(h.map((k) => draftRow[k] ?? ''));
const draftList = rpc('inbox.gemini.list', {}).data;
assert.equal(draftList.drafts.length, 1);
const draft = draftList.drafts[0];
assert.equal(
  rpc('inbox.gemini.approve', { id: draft.id, revision: 'changed' }).error.code,
  'CONFLICT'
);
assert.equal(
  rpc('inbox.gemini.approve', { id: draft.id, revision: draft.revision }).data.duplicate,
  false
);
assert.equal(
  rpc('inbox.gemini.approve', { id: draft.id, revision: draft.revision }).data.duplicate,
  true
);
assert.equal(manual[1][h.indexOf('submission_status')], 'SUBMITTED');
assert.equal(rpc('inbox.gemini.list', {}).data.drafts.length, 0);
assert.equal(
  rpc('observatory.get', { activityId: 'READING', end: '2026-12-13', days: 7 }).data.points[6]
    .value,
  35
);
manual.push(
  h.map((k) => ({ ...draftRow, entry_id: 'draft-test-002', submission_status: 'READY' })[k] ?? '')
);
assert.equal(rpc('inbox.reconcile', {}).data.accepted, 0);
assert.equal(rpc('__proto__', {}).error.code, 'INVALID');
config.push(['GEMINI_MODEL', 'test-model'], ['GEMINI_MAX_DAILY_CALLS', 2]);
sheets.Personal_Guide.data.push([
  true,
  'SECRET_GOAL',
  'SECRET_STEP',
  'READING',
  'practice',
  'SECRET_INSTRUCTION'
]);
const guidance = () => rpc('today.get', { day: null }).data.guide;
assert.equal(guidance().goal, 'SECRET_GOAL');
assert.match(guidance().action, /What made it possible/);
assert.match(guidance().why, /logged on 1 of/);
assert.equal(guidance().ai, false);
assert.equal(app.getState('2026-12-12').guide, null);
assert.equal(calls.length, 0);
props.DAILY_GUIDANCE_CONSENT = 'TRUE';
assert.equal(guidance().ai, true);
assert.equal(guidance().action, 'Try one idea today.');
assert.equal(calls.length, 1);
assert.doesNotMatch(calls[0], /SECRET_|READING|example.test/);
assert.match(calls[0], /daysLogged/);
sheets.Personal_Guide.data[1][4] = 'rest';
assert.equal(guidance().ai, false);
assert.equal(calls.length, 1);
assert.equal(app.guidePerspective('journal'), 'Try one idea today.');
assert.equal(app.guidePerspective('journal'), 'Try one idea today.');
assert.equal(calls.length, 2);
assert.doesNotMatch(calls[1], /SECRET_|READING|example.test|Synthetic task/);
assert.equal(
  app.guidePerspective('rhythm'),
  '',
  'Quota exhaustion must leave local controls usable'
);
assert.equal(calls.length, 2);
delete props.DAILY_GUIDANCE_CONSENT;
assert.equal(app.guidePerspective('journal'), '');
const windowContext = {
  cfg: { FEATURE_TASKS_FOCUS_ENABLED: true },
  today: '2026-12-13',
  activities: [
    {
      id: 'READING',
      quick: true,
      name: 'Read',
      days: '7',
      startMinute: 480,
      endMinute: 570,
      grace: 10
    }
  ]
};
assert.equal(app.localNext_(windowContext, [], [], 470), null);
assert.match(app.localNext_(windowContext, [], [], 575).action, /only if/);
assert.equal(app.localNext_(windowContext, [], [], 590), null);
assert.equal(
  app.localNext_(
    windowContext,
    [{ local_date: windowContext.today, activity_id: 'READING', event_type: 'ACTIVITY_MISSED' }],
    [],
    550
  ),
  null
);
assert.equal(
  app.localNext_(windowContext, [], [{ status: 'OPEN', date: '2026-12-14' }], 590),
  null
);
assert.equal(
  app.localNext_(windowContext, [], [{ status: 'OPEN', date: '2026-12-12' }], 590).urgent,
  true
);
const ready = {
  ...draftRow,
  entry_id: 'manual-scheduled-001',
  source: 'MANUAL',
  submission_status: 'READY'
};
manual.push(h.map((k) => ready[k] ?? ''));
app.configureInboxSchedule();
const old = props.YUTORI_INBOX_TRIGGER;
app.configureInboxSchedule();
assert.equal(triggers.length, 1);
assert.equal(triggers[0].minutes, 15);
assert.equal(app.runScheduledInbox_({ triggerUid: old }), undefined);
const event = { triggerUid: props.YUTORI_INBOX_TRIGGER };
assert.equal(app.runScheduledInbox_(event).accepted, 1);
assert.equal(app.runScheduledInbox_(event).accepted, 0);
assert.equal(manual[2][h.indexOf('submission_status')], 'READY', 'Gemini rows never auto-approve');
props.INBOX_INTERVAL_MINUTES = '0';
app.configureInboxSchedule();
assert.equal(triggers.length, 0);
assert.equal(
  Object.prototype.hasOwnProperty.call(props, 'YUTORI_INBOX_TRIGGER'),
  false,
  'Trigger key must be deleted, not stored empty'
);
const ySeed = app.initDefaultProperties();
assert.ok(ySeed.seeded.includes('SHOW_OPENING'));
assert.equal(ySeed.skippedEmpty.length, 0);
assert.equal(props.DAILY_GUIDANCE_CONSENT, 'FALSE', 'AI consent must default fail-closed');
console.log('Time windows, consent, quota fallback, schedule replacement and inbox replay passed');
active = 'other@example.test';
assert.equal(rpc('today.get', { day: null }).error.code, 'UNAUTHORIZED');
assert.throws(() => app.getState());
active = 'owner@example.test';
props.STAGING_ONLY = 'FALSE';
assert.throws(() => app.getState());
console.log('Simulated staging and batch receipt assertions passed');

// Astronomy is optional. Only the server sees the key, even on a failed request.
props.STAGING_ONLY = 'TRUE';
const astronomy = new Map();
api.CacheService.getScriptCache = () => ({
  get: (key) => astronomy.get(key),
  put: (key, value) => astronomy.set(key, value)
});
let attempts = 0;
props.NASA_API_KEY = 'synthetic-secret';
api.UrlFetchApp.fetch = (url) => {
  attempts++;
  assert.equal(url, 'https://api.nasa.gov/planetary/apod?api_key=synthetic-secret');
  return {
    getResponseCode: () => 200,
    getContentText: () =>
      JSON.stringify({ date: '2026-01-12', explanation: 'A star shines. Longer text.' })
  };
};
const fact = app.getAstronomyFact();
assert.deepEqual(fact, {
  title: 'Astronomy of the day',
  note: 'A star shines.',
  url: 'https://apod.nasa.gov/apod/ap260112.html'
});
assert.deepEqual(app.getAstronomyFact(), fact);
assert.equal(attempts, 1);
astronomy.clear();
api.UrlFetchApp.fetch = () => {
  attempts++;
  throw Error('offline');
};
assert.equal(app.getAstronomyFact(), null);
assert.equal(app.getAstronomyFact(), null);
assert.equal(attempts, 2);
props.NASA_BASE_URL = 'https://api.nasa.gov/';
props.NASA_ENDPOINT = '/neo/rest/v1/feed';
props.NASA_API_TOKEN = 'test&only';
const utcDay = new Date().toISOString().slice(0, 10);
api.UrlFetchApp.fetch = (url, params) => {
  attempts++;
  assert.equal(params.followRedirects, false);
  assert.equal(
    url,
    'https://api.nasa.gov/neo/rest/v1/feed?api_key=test%26only&start_date=' +
      utcDay +
      '&end_date=' +
      utcDay
  );
  return {
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify({ near_earth_objects: { [utcDay]: [{}, {}] } })
  };
};
assert.match(app.getAstronomyFact().note, /lists 2 near-Earth/);
props.NASA_BASE_URL = 'https://example.org';
assert.equal(app.getAstronomyFact(), null);
delete props.NASA_BASE_URL;
props.NASA_ENDPOINT = 'unsupported';
assert.equal(app.getAstronomyFact(), null);
assert.equal(attempts, 3);
assert.equal(app.checkNasaConnection().verified, false);
delete props.NASA_ENDPOINT;
delete props.NASA_API_TOKEN;
api.UrlFetchApp.fetch = () => ({ getResponseCode: () => 403 });
assert.deepEqual(app.checkNasaConnection(), {
  source: 'NASA_API_KEY',
  endpoint: '/planetary/apod',
  verified: false,
  status: 403
});
props.NASA_API_TOKEN = 'rotated';
api.UrlFetchApp.fetch = (url) => {
  assert.ok(url.endsWith('api_key=rotated'));
  return {
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify({ date: '2026-01-12', explanation: 'Rotated.' })
  };
};
assert.equal(app.getAstronomyFact().note, 'Rotated.');
assert.deepEqual(app.checkNasaConnection(), {
  source: 'NASA_API_TOKEN',
  endpoint: '/planetary/apod',
  verified: true,
  status: 200
});
delete props.NASA_API_TOKEN;
delete props.NASA_API_KEY;
props.NASA_API_TOKEN = 'synthetic-only';
const feeds = [];
api.UrlFetchApp.fetch = (url) => {
  feeds.push(url);
  return url.includes('/apod')
    ? { getResponseCode: () => 503 }
    : {
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ near_earth_objects: { [utcDay]: [] } })
      };
};
assert.deepEqual(app.checkNasaConnection(), {
  source: 'NASA_API_TOKEN',
  endpoint: '/neo/rest/v1/feed',
  status: 200,
  verified: true,
  primaryStatus: 503
});
assert.equal(feeds.length, 2);
assert.ok(feeds.every((u) => u.includes('api_key=synthetic-only')));
delete props.NASA_API_TOKEN;
assert.equal(app.checkNasaConnection().source, 'DEMO_KEY');
assert.equal(
  app.greetingName_({
    getProperty: (k) => (k === 'OWNER_EMAIL' ? 'owner@example.test' : '  みら  ')
  }),
  'みら'
);
assert.equal(app.greetingName_({ getProperty: () => '' }), 'Owner');

// Live ingestion bridge: Health_Daily_Metrics, Newspaper_Delivery_Log, Digital_Discipline
function makeSheet(rows) {
  const sheet = {
    reads: 0,
    data: rows,
    formulas: new Map(),
    getLastColumn() {
      return Math.max(...rows.map((x) => x.length));
    },
    getLastRow() {
      return rows.length;
    },
    getRange(row, col, nr = 1, nc = 1) {
      return {
        getValues() {
          sheet.reads++;
          return Array.from({ length: nr }, (_, i) =>
            Array.from({ length: nc }, (_, j) => rows[row + i - 1]?.[col + j - 1] ?? '')
          );
        },
        setValue() {
          return this;
        },
        setValues() {
          return this;
        },
        getFormulas() {
          return Array.from({ length: nr }, () => Array.from({ length: nc }, () => ''));
        },
        getFormula() {
          return '';
        },
        setNumberFormat() {
          return this;
        }
      };
    }
  };
  return sheet;
}
const acHeaders = sheets.Activity_Config.data[0];
function pushActivity(obj) {
  if (sheets.Activity_Config.data.some((r) => r[0] === obj.activity_id)) return;
  sheets.Activity_Config.data.push(acHeaders.map((k) => (obj[k] !== undefined ? obj[k] : '')));
}
pushActivity({
  activity_id: 'SLEEP_LOG',
  domain: 'HEALTH',
  activity_name: 'Sleep Duration',
  enabled: true,
  applicable_days: '1,2,3,4,5,6,7',
  target_value: 7.5,
  target_unit: 'HOURS',
  feature_flag: 'FEATURE_HEALTH_METRICS_ENABLED',
  input_type: 'NUMBER',
  aggregation_rule: 'LATEST',
  quick_capture: true,
  min_value: 0,
  max_value: 24,
  life_dimension: 'health'
});
pushActivity({
  activity_id: 'WATER_INTAKE',
  domain: 'HEALTH',
  activity_name: 'Water Intake',
  enabled: true,
  applicable_days: '1,2,3,4,5,6,7',
  target_value: 3,
  target_unit: 'LITRES',
  feature_flag: 'FEATURE_HEALTH_METRICS_ENABLED',
  input_type: 'NUMBER',
  aggregation_rule: 'LATEST',
  quick_capture: true,
  min_value: 0,
  max_value: 30,
  life_dimension: 'health'
});
pushActivity({
  activity_id: 'NEWSPAPER_DELIVERY',
  domain: 'HOUSEHOLD',
  activity_name: 'Newspaper delivery',
  enabled: true,
  applicable_days: '1,2,3,4,5,6,7',
  target_unit: 'STATUS',
  input_type: 'SELECT',
  aggregation_rule: 'LATEST',
  allowed_values: 'Received|Missed',
  quick_capture: true,
  min_value: 0,
  life_dimension: 'harmony'
});
sheets.Health_Daily_Metrics = makeSheet([
  [
    'local_date',
    'water_litres',
    'steps',
    'morning_walk',
    'post_lunch_walk',
    'evening_walk',
    'steps_hourly_json',
    'sleep_hours',
    'sleep_start',
    'sleep_end',
    'nap_hours',
    'source',
    'event_id',
    'is_test'
  ],
  [
    '2026-12-13',
    2.25,
    6400,
    'YES',
    '',
    'NO',
    '07: 620, 18: 1850',
    7.5,
    '2026-12-13T00:15:00+05:30',
    '2026-12-13T07:45:00+05:30',
    0.5,
    'APPLE_HEALTH',
    'hdm-live-1',
    false
  ],
  ['2026-12-13', 99, 99999, '', '', '', '', 12, '', '', '', 'APPLE_HEALTH', 'hdm-test-1', true]
]);
sheets.Newspaper_Delivery_Log = makeSheet([
  ['local_date', 'subscription_id', 'delivery_status', 'source', 'event_id', 'is_test'],
  ['2026-12-13', 'HINDU_2026_H2', 'YES', 'IOS_SHORTCUT', 'news-1', false]
]);
sheets.Digital_Discipline = makeSheet([
  ['local_date', 'App', 'Worth', 'duration_minutes', 'quality_status'],
  ['2026-12-13', 'Instagram', 'No', 42, 'VALID'],
  ['2026-12-13', 'VS Code', 'Yes', 90, 'VALID']
]);
const liveMerged = rpc('today.get', { day: '2026-12-13' });
assert.equal(liveMerged.ok, true);
assert.equal(sheets.Health_Daily_Metrics.reads, 1);
assert.equal(sheets.Digital_Discipline.reads, 1);
assert.equal(liveMerged.data.activities.find((a) => a.id === 'SLEEP_LOG').value, 7.5);
assert.equal(liveMerged.data.activities.find((a) => a.id === 'WATER_INTAKE').value, 2.25);
assert.equal(
  liveMerged.data.activities.find((a) => a.id === 'NEWSPAPER_DELIVERY').value,
  'Received'
);
assert.equal(liveMerged.data.healthArc.napHours, 0.5);
assert.equal(liveMerged.data.healthArc.hourlySteps.length, 2);
assert.equal(liveMerged.data.healthArc.hourlySteps[1].steps, 1850);
assert.deepEqual(liveMerged.data.digitalSummary, {
  minutes: 132,
  worthNoCount: 1,
  topApp: 'VS Code'
});
console.log('Live Health_Daily_Metrics, Newspaper_Delivery_Log & Digital_Discipline bridge passed');

assert.equal(config.find((r) => r[0] === 'EXCLUDE_TEST_RECORDS')[1], true);
assert.equal(sheets.Activity_Config.data[1][acHeaders.indexOf('life_dimension')], 'Health');
assert.equal(sheets.Activity_Config.data[1][acHeaders.indexOf('ai_access')], false);
const taskRow = sheets.Commitments.data.find((r) => r[0] === task.id);
for (const [key, value] of Object.entries({
  estimated_minutes: 20,
  actual_minutes: 0,
  notes: 'One small step',
  carried_forward_from: '2026-12-10',
  created_at: '2026-12-09'
}))
  taskRow[sheets.Commitments.data[0].indexOf(key)] = value;
const enriched = rpc('today.get', { day: null }).data.tasks.find((t) => t.id === task.id);
assert.equal(enriched.actualMinutes, 0);
assert.equal(enriched.estimatedMinutes, 20);
assert.equal(enriched.notes, 'One small step');
assert.equal(enriched.carriedFrom, '2026-12-10');
assert.equal(enriched.createdDay, '2026-12-09');
sheets.Newspaper_Subscriptions = makeSheet([
  ['subscription_id', 'end_date', 'extension_days'],
  ['HINDU_2026_H2', '2027-02-28', 3]
]);
sheets.Digital_Discipline = makeSheet([
  ['local_date', 'Worth', 'is_test', 'quality_status'],
  ['2026-12-07', 'No', false, 'VALID'],
  ['2026-12-06', 'No', false, 'VALID'],
  ['2026-12-09', 'No', true, 'VALID'],
  ['2026-12-08', 'No', false, 'VOID']
]);
const signals = rpc('observatory.get', { activityId: 'READING', end: '2026-12-13', days: 30 }).data
  .reflections;
assert.match(signals[0], /^1 session marked/);
assert.match(signals[1], /HINDU_2026_H2 ends 2027-02-28 · 3 extension days/);
const originalActivity = sheets.Activity_Config.data[1];
originalActivity[acHeaders.indexOf('life_dimension')] = '';
props.STAGING_ONLY = 'FALSE';
assert.throws(() => app.alignStagingActivities(), /staging/);
props.STAGING_ONLY = 'TRUE';
props.GEMINI_ACTIVITY_IDS = 'UNKNOWN_ID';
assert.throws(() => app.alignStagingActivities(), /Unknown/);
props.GEMINI_ACTIVITY_IDS = 'READING';
assert.ok(app.alignStagingActivities().tagged >= 1);
assert.equal(app.alignStagingActivities().tagged, 0);
assert.equal(originalActivity[acHeaders.indexOf('life_dimension')], 'Health');
assert.deepEqual(
  sheets.Activity_Config.data
    .slice(1)
    .filter((r) => r[acHeaders.indexOf('ai_access')] === true)
    .map((r) => r[0]),
  ['READING']
);

// Optional ALLOWED_USERS multi-user access (reuses parseWorldEmails_)
const prevActive = active;
props.ALLOWED_USERS = 'Member@example.test, second@example.test';
active = 'member@example.test';
assert.equal(rpc('today.get', { day: null }).ok, true);
assert.equal(
  app.greetingName_({
    getProperty: (k) => (k === 'OWNER_DISPLAY_NAME' ? 'Owner' : props[k] || null)
  }),
  'Member'
);
active = 'stranger@example.test';
assert.equal(rpc('today.get', { day: null }).error.code, 'UNAUTHORIZED');
active = 'owner@example.test';
assert.equal(rpc('today.get', { day: null }).ok, true);
props.ALLOWED_USERS = 'not-an-email';
assert.equal(rpc('today.get', { day: null }).error.code, 'UNAUTHORIZED');
delete props.ALLOWED_USERS;
active = prevActive;
console.log('Optional ALLOWED_USERS multi-user checks passed');
