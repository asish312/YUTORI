import {
  array,
  boolean,
  count,
  date,
  finite,
  nullable,
  object,
  oneOf,
  record,
  requestId,
  scalar,
  text,
  ContractError
} from './schema.mjs';
/** @template I,O @typedef {{input: import('./schema.mjs').Decoder<I>, output: import('./schema.mjs').Decoder<O>}} Route */
/** @template I,O @param {Route<I,O>['input']} input @param {Route<I,O>['output']} output @returns {Route<I,O>} */
function route(input, output) {
  return Object.freeze({ input, output });
}
const label = text(1, 240);
const id = requestId;
const status = oneOf('OPEN', 'COMPLETED');
/** @param {unknown} value @returns {string} */
function dayOrEmpty(value) {
  return value === '' ? '' : date(value);
}
const activity = object({
  id: text(1, 64),
  name: label,
  type: oneOf('NUMBER', 'CHECK', 'SELECT', 'TEXT'),
  unit: text(0, 80),
  aggregation: oneOf('SUM', 'LATEST', 'COUNT'),
  options: array(text(1, 240), 100),
  target: nullable(finite),
  value: nullable(scalar),
  count,
  quick: boolean,
  ai: boolean,
  minimum: finite,
  maximum: finite,
  days: text(0, 80),
  aliases: text(0, 1000),
  dimension: text(0, 80)
});
const commitment = object({
  id,
  title: label,
  date: dayOrEmpty,
  status: text(1, 40),
  priority: text(0, 40),
  estimatedMinutes: nullable(finite),
  actualMinutes: nullable(finite),
  createdDay: dayOrEmpty,
  carriedFrom: text(0, 150),
  notes: text(0, 2000),
  revision: text(0, 100)
});
const event = object({
  id,
  activity: text(1, 64),
  value: scalar,
  unit: text(0, 80),
  source: text(0, 80)
});
const healthArc = object({
  sleepStart: text(0, 40),
  sleepEnd: text(0, 40),
  napHours: nullable(finite),
  morningWalk: text(0, 10),
  postLunchWalk: text(0, 10),
  eveningWalk: text(0, 10),
  hourlySteps: array(object({ hour: finite, steps: finite }), 24)
});
const digitalSummary = object({
  minutes: finite,
  worthNoCount: count,
  topApp: text(0, 120)
});
const snapshot = object({
  mode: oneOf('demo', 'live'),
  day: date,
  today: date,
  intention: text(0, 500),
  guide: nullable(
    object({
      goal: text(0, 240),
      activity: text(0, 64),
      why: text(1, 320),
      action: text(1, 600),
      ai: boolean,
      principles: array(text(1, 240), 12)
    })
  ),
  healthArc: nullable(healthArc),
  digitalSummary: nullable(digitalSummary),
  writesEnabled: boolean,
  tasksEnabled: boolean,
  ai: boolean,
  activities: array(activity, 500),
  tasks: array(commitment, 2000),
  events: array(event, 80)
});
const receipt = object({ id, duplicate: boolean });
const logInput = object({
  requestId: id,
  activityId: text(1, 64),
  date,
  value: scalar,
  notes: text(0, 1000)
});
const voidInput = object({ id, reason: text(1, 240) });
const geminiDraft = object({
  id: text(8, 100),
  activity: text(1, 64),
  date,
  value: scalar,
  notes: text(0, 1000),
  evidence: text(1, 500),
  revision: text(1, 12000)
});
const geminiDraftList = object({
  enabled: boolean,
  drafts: array(geminiDraft, 50),
  invalid: count,
  accepted: count
});
const taskInput = object({ requestId: id, title: label, date: dayOrEmpty });
const statusInput = object({ id, expectedRevision: text(0, 100), status });
const proposalLog = object({
  action: oneOf('log'),
  id,
  activity: text(1, 64),
  date,
  value: scalar,
  notes: text(0, 1000)
});
const proposalTask = object({ action: oneOf('task'), id, title: label, date: dayOrEmpty });
/** @param {unknown} value */
function operation(value) {
  const raw = record(value);
  if (raw.action === 'log') return proposalLog(value);
  if (raw.action === 'task') return proposalTask(value);
  throw new ContractError();
}
const seriesPoint = object({ date, value: nullable(finite), count });
const historyInput = object({ activityId: text(1, 64), end: date, days: finite });
const historyOutput = object({
  activityId: text(1, 64),
  unit: text(0, 80),
  aggregation: oneOf('SUM', 'LATEST', 'COUNT'),
  points: array(seriesPoint, 90),
  reflections: array(text(1, 300), 2),
  observedDays: count,
  mean: nullable(finite),
  minimum: nullable(finite),
  maximum: nullable(finite)
});
const confirmation = object({
  id,
  ok: boolean,
  receipt: nullable(receipt),
  code: nullable(oneOf('REJECTED', 'EXPIRED', 'UNAVAILABLE'))
});
export const api = Object.freeze({
  'today.get': route(object({ day: nullable(date) }), snapshot),
  'observatory.get': route(historyInput, historyOutput),
  'capture.log': route(logInput, receipt),
  'capture.void': route(voidInput, receipt),
  'inbox.gemini.list': route(object({}), geminiDraftList),
  'inbox.gemini.approve': route(object({ id: text(8, 100), revision: text(1, 12000) }), receipt),
  'commitment.create': route(taskInput, receipt),
  'commitment.status': route(statusInput, object({ duplicate: boolean })),
  'intelligence.propose': route(
    object({ text: text(1, 2000), day: date }),
    object({ message: text(0, 500), operations: array(operation, 8) })
  ),
  'intelligence.confirm': route(
    object({ ids: array(id, 8) }),
    object({ results: array(confirmation, 8) })
  ),
  'inbox.reconcile': route(object({}), object({ accepted: count, rejected: count }))
});
/** @typedef {keyof typeof api} RouteName */
/** @template {RouteName} K @typedef {ReturnType<(typeof api)[K]['input']>} Input */
/** @template {RouteName} K @typedef {ReturnType<(typeof api)[K]['output']>} Output */
/** @typedef {Output<'today.get'>} Snapshot */
/** @typedef {Output<'intelligence.propose'>} Proposal */
export const envelope = object({ version: oneOf('1'), route: text(1, 80), input: record });
export const failure = object({
  ok: boolean,
  correlationId: id,
  error: object({
    code: oneOf(
      'INVALID',
      'UNAUTHORIZED',
      'FORBIDDEN',
      'CONFLICT',
      'RATE_LIMITED',
      'UNAVAILABLE',
      'INTERNAL'
    )
  })
});
/** @template {RouteName} K @param {K} name @returns {Route<Input<K>,Output<K>>} */
export function contract(name) {
  return /** @type {Route<Input<K>,Output<K>>} */ (/** @type {unknown} */ (api[name]));
}
