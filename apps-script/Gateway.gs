// Generated from src/ by scripts/build.mjs. Do not edit.
var YutoriGateway=(function(){
const factories=Object.create(null),modules=Object.create(null),active=new Set();
function define(id,factory){if(factories[id])throw Error("Duplicate module "+id);factories[id]=factory;}
function load(id){if(active.has(id))throw Error("Circular module "+id);if(modules[id])return modules[id];if(!factories[id])throw Error("Unknown module "+id);active.add(id);try{return modules[id]=factories[id](load);}finally{active.delete(id);}}
define("src/backend/adapters/apps-script/entry.mjs",function(load){
const { createApplication } = load("src/backend/composition/index.mjs");
const { legacyDependencies } = load("src/backend/adapters/apps-script/legacy-bridge.mjs");
const { Fault } = load("src/backend/platform/fault.mjs");
/** @param {string} route */
function consume(route) {
  // Separate bounded gateway quota. Release the lock before a legacy mutation takes it.
  locked_(() => {
    const props = owner_(),
      key = 'YUTORI_RPC_WINDOW',
      window = Math.floor(Date.now() / 60000);
    const raw = props.getProperty(key);
    /** @type {{window:number,count:number}|null} */
    let prior = null;
    if (raw) {
      try {
        prior = JSON.parse(raw);
      } catch (_) {
        throw new Fault('UNAVAILABLE');
      }
      if (
        !prior ||
        !Number.isInteger(prior.window) ||
        !Number.isInteger(prior.count) ||
        prior.count < 0
      )
        throw new Fault('UNAVAILABLE');
    }
    const count = prior && prior.window >= window ? prior.count : 0;
    const cost = route === 'intelligence.propose' ? 5 : 1;
    if (count + cost > 120) throw new Fault('RATE_LIMITED');
    props.setProperty(
      key,
      JSON.stringify({ window: Math.max(window, prior?.window ?? window), count: count + cost })
    );
  });
}
function handle(/** @type {unknown} */ raw) {
  const app = createApplication(
    legacyDependencies(
      {
        getState,
        saveActivity,
        saveTask,
        setTaskStatus,
        proposeCapture,
        confirmOperations,
        reconcileInbox,
        rhythmEvidence: rhythmEvidence_,
        voidObservation: voidObservation_,
        listGeminiDrafts: listGeminiDrafts_,
        approveGeminiDraft: approveGeminiDraft_
      },
      {
        authorize: () => {
          let props;
          try {
            props = owner_();
          } catch (_) {
            throw new Fault('UNAUTHORIZED');
          }
          if (props.getProperty('STAGING_ONLY') !== 'TRUE') throw new Fault('FORBIDDEN');
        },
        consume,
        id: () => Utilities.getUuid(),
        now: () => Date.now(),
        log: (entry) => console.log(JSON.stringify(entry))
      }
    )
  );
  return app(raw);
}

return Object.freeze({handle});
});
define("src/backend/adapters/apps-script/legacy-bridge.mjs",function(load){
const { record } = load("src/contracts/schema.mjs");
const { Fault } = load("src/backend/platform/fault.mjs");
/** @param {unknown} value @param {string[]} keys */
function pick(value, keys) {
  const row = record(value);
  return Object.fromEntries(keys.map((key) => [key, row[key]]));
}
/** @param {unknown} value @returns {unknown[]} */
function list(value) {
  if (!Array.isArray(value)) throw new Error('Invalid legacy collection');
  return value;
}
/** @param {unknown} value */
function normalizeSnapshot(value) {
  const row = record(value);
  return {
    ...pick(row, [
      'mode',
      'day',
      'today',
      'intention',
      'guide',
      'writesEnabled',
      'tasksEnabled',
      'ai'
    ]),
    healthArc: row.healthArc ?? null,
    digitalSummary: row.digitalSummary ?? null,
    activities: list(row.activities).map((a) =>
      pick(a, [
        'id',
        'name',
        'type',
        'unit',
        'aggregation',
        'options',
        'target',
        'value',
        'count',
        'quick',
        'ai',
        'minimum',
        'maximum',
        'days',
        'aliases',
        'dimension'
      ])
    ),
    tasks: list(row.tasks).map((t) =>
      pick(t, [
        'id',
        'title',
        'date',
        'status',
        'priority',
        'estimatedMinutes',
        'actualMinutes',
        'createdDay',
        'carriedFrom',
        'notes',
        'revision'
      ])
    ),
    events: list(row.events).map((e) => pick(e, ['id', 'activity', 'value', 'unit', 'source']))
  };
}
/** @param {unknown} value */
function receipt(value) {
  const row = record(value);
  if (row.ok !== true) throw new Error('Write not acknowledged');
  return { id: row.id, duplicate: row.duplicate === true };
}
/** @template T @param {()=>T} fn @returns {T} */
function legacy(fn) {
  try {
    return fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/^Owner-only access\.$/.test(message)) throw new Fault('UNAUTHORIZED');
    if (/^(Writes disabled|Tasks disabled|AI capture (?:is )?disabled)/i.test(message))
      throw new Fault('FORBIDDEN');
    if (/rate limit|Daily AI limit|quota unavailable/i.test(message))
      throw new Fault('RATE_LIMITED');
    if (/already used|Commitment revision changed/i.test(message)) throw new Fault('CONFLICT');
    if (
      /^(Invalid|Unknown|Choose|Enter|Value outside|Use YYYY|Activity date|Task not found)/i.test(
        message
      )
    )
      throw new Fault('INVALID');
    throw new Fault('UNAVAILABLE');
  }
}
/** @typedef {{getState:(day:string|null)=>unknown, saveActivity:(input:{id:string,activity:string,date:string,value:string|number,notes:string})=>unknown, saveTask:(input:{id:string,title:string,date:string})=>unknown, setTaskStatus:(id:string,status:'OPEN'|'COMPLETED',revision:string)=>unknown, proposeCapture:(text:string,day:string)=>unknown, confirmOperations:(ids:string[])=>unknown, reconcileInbox:()=>unknown, voidObservation:(id:string,reason:string)=>unknown, listGeminiDrafts:()=>unknown, approveGeminiDraft:(id:string,revision:string)=>unknown, rhythmEvidence:(activityId:string,end:string,days:number)=>unknown}} LegacyServices */
/** @param {LegacyServices} services @param {import('../../platform/gateway.mjs').Guard} guard @returns {import('../../composition/index.mjs').Dependencies} */
function legacyDependencies(services, guard) {
  return {
    guard,
    today: { readDay: (day) => normalizeSnapshot(legacy(() => services.getState(day))) },
    observatory: {
      read: (input) =>
        legacy(() => services.rhythmEvidence(input.activityId, input.end, input.days))
    },
    capture: {
      append: (input) =>
        receipt(
          legacy(() =>
            services.saveActivity({
              id: input.requestId,
              activity: input.activityId,
              date: input.date,
              value: input.value,
              notes: input.notes
            })
          )
        ),
      voidObservation: (input) =>
        receipt(legacy(() => services.voidObservation(input.id, input.reason)))
    },
    commitments: {
      create: (input) =>
        receipt(
          legacy(() =>
            services.saveTask({ id: input.requestId, title: input.title, date: input.date })
          )
        ),
      setStatus: (input) => {
        const row = record(
          legacy(() => services.setTaskStatus(input.id, input.status, input.expectedRevision))
        );
        if (row.ok !== true) throw new Error('Status not acknowledged');
        return { duplicate: row.duplicate === true };
      }
    },
    intelligence: {
      propose: (input) => {
        const row = record(legacy(() => services.proposeCapture(input.text, input.day)));
        return {
          message: row.message,
          operations: list(row.operations).map((op) => {
            const v = record(op);
            return v.action === 'log'
              ? pick(v, ['action', 'id', 'activity', 'date', 'value', 'notes'])
              : pick(v, ['action', 'id', 'title', 'date']);
          })
        };
      },
      confirm: (ids) => {
        const row = record(legacy(() => services.confirmOperations(ids)));
        return {
          results: list(row.results).map((r) => {
            const v = record(r);
            return {
              id: v.id,
              ok: v.ok,
              receipt: v.ok === true ? receipt(v.receipt) : null,
              code:
                v.ok === true
                  ? null
                  : typeof v.message === 'string' && /expired/i.test(v.message)
                    ? 'EXPIRED'
                    : 'REJECTED'
            };
          })
        };
      }
    },
    inbox: {
      reconcile: () => legacy(() => services.reconcileInbox()),
      listGemini: () => legacy(() => services.listGeminiDrafts()),
      approveGemini: (input) =>
        receipt(legacy(() => services.approveGeminiDraft(input.id, input.revision)))
    }
  };
}

return Object.freeze({normalizeSnapshot,legacyDependencies});
});
define("src/backend/composition/index.mjs",function(load){
const { createGateway } = load("src/backend/platform/gateway.mjs");
const { todayRoutes } = load("src/backend/modules/today/index.mjs");
const { captureRoutes } = load("src/backend/modules/capture/index.mjs");
const { commitmentRoutes } = load("src/backend/modules/commitments/index.mjs");
const { intelligenceRoutes } = load("src/backend/modules/intelligence/index.mjs");
const { inboxRoutes } = load("src/backend/modules/inbox/index.mjs");
const { observatoryRoutes } = load("src/backend/modules/observatory/index.mjs");
/** @typedef {{today:import('../modules/today/index.mjs').TodayPort, capture:import('../modules/capture/index.mjs').CapturePort, commitments:import('../modules/commitments/index.mjs').CommitmentsPort, intelligence:import('../modules/intelligence/index.mjs').IntelligencePort, inbox:import('../modules/inbox/index.mjs').InboxPort, observatory:import('../modules/observatory/index.mjs').ObservatoryPort, guard:import('../platform/gateway.mjs').Guard}} Dependencies */
/** @param {Dependencies} deps */
function createApplication(deps) {
  return createGateway(
    {
      ...todayRoutes(deps.today),
      ...captureRoutes(deps.capture),
      ...commitmentRoutes(deps.commitments),
      ...intelligenceRoutes(deps.intelligence),
      ...inboxRoutes(deps.inbox),
      ...observatoryRoutes(deps.observatory)
    },
    deps.guard
  );
}

return Object.freeze({createApplication});
});
define("src/backend/modules/capture/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
/** @typedef {{append:(input:import('../../../contracts/api.mjs').Input<'capture.log'>)=>unknown, voidObservation:(input:import('../../../contracts/api.mjs').Input<'capture.void'>)=>unknown}} CapturePort */
/** @param {CapturePort} port */
function captureRoutes(port) {
  return {
    'capture.log': /** @param {unknown} raw */ (raw) => {
      const input = api['capture.log'].input(raw),
        result = port.append(input);
      try {
        return api['capture.log'].output(result);
      } catch (_) {
        throw new Error('Invalid capture receipt');
      }
    },
    'capture.void': /** @param {unknown} raw */ (raw) => {
      const input = api['capture.void'].input(raw),
        result = port.voidObservation(input);
      try {
        return api['capture.void'].output(result);
      } catch (_) {
        throw new Error('Invalid correction receipt');
      }
    }
  };
}

return Object.freeze({captureRoutes});
});
define("src/backend/modules/commitments/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
/** @typedef {{create:(input:import('../../../contracts/api.mjs').Input<'commitment.create'>)=>unknown, setStatus:(input:import('../../../contracts/api.mjs').Input<'commitment.status'>)=>unknown}} CommitmentsPort */
/** @param {CommitmentsPort} port */
function commitmentRoutes(port) {
  return {
    'commitment.create': /** @param {unknown} raw */ (raw) => {
      const input = api['commitment.create'].input(raw);
      const result = port.create(input);
      try {
        return api['commitment.create'].output(result);
      } catch (_) {
        throw new Error('Invalid commitment receipt');
      }
    },
    'commitment.status': /** @param {unknown} raw */ (raw) => {
      const input = api['commitment.status'].input(raw);
      const result = port.setStatus(input);
      try {
        return api['commitment.status'].output(result);
      } catch (_) {
        throw new Error('Invalid status receipt');
      }
    }
  };
}

return Object.freeze({commitmentRoutes});
});
define("src/backend/modules/inbox/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
/** @typedef {{reconcile:()=>unknown,listGemini:()=>unknown,approveGemini:(input:import('../../../contracts/api.mjs').Input<'inbox.gemini.approve'>)=>unknown}} InboxPort */
/** @param {InboxPort} port */
function inboxRoutes(port) {
  return {
    'inbox.reconcile': /** @param {unknown} raw */ (raw) => {
      api['inbox.reconcile'].input(raw);
      const result = port.reconcile();
      try {
        return api['inbox.reconcile'].output(result);
      } catch (_) {
        throw new Error('Invalid inbox receipt');
      }
    },
    'inbox.gemini.list': /** @param {unknown} raw */ (raw) => {
      api['inbox.gemini.list'].input(raw);
      const result = port.listGemini();
      try {
        return api['inbox.gemini.list'].output(result);
      } catch (_) {
        throw new Error('Invalid draft list');
      }
    },
    'inbox.gemini.approve': /** @param {unknown} raw */ (raw) => {
      const input = api['inbox.gemini.approve'].input(raw),
        result = port.approveGemini(input);
      try {
        return api['inbox.gemini.approve'].output(result);
      } catch (_) {
        throw new Error('Invalid draft receipt');
      }
    }
  };
}

return Object.freeze({inboxRoutes});
});
define("src/backend/modules/intelligence/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
const { Fault } = load("src/backend/platform/fault.mjs");
/** @typedef {{propose:(input:import('../../../contracts/api.mjs').Input<'intelligence.propose'>)=>unknown, confirm:(ids:string[])=>unknown}} IntelligencePort */
/** @param {IntelligencePort} port */
function intelligenceRoutes(port) {
  return {
    'intelligence.propose': /** @param {unknown} raw */ (raw) => {
      const input = api['intelligence.propose'].input(raw);
      const result = port.propose(input);
      try {
        return api['intelligence.propose'].output(result);
      } catch (_) {
        throw new Error('Invalid proposal');
      }
    },
    'intelligence.confirm': /** @param {unknown} raw */ (raw) => {
      const { ids } = api['intelligence.confirm'].input(raw);
      if (!ids.length || new Set(ids).size !== ids.length) throw new Fault('INVALID');
      const result = port.confirm(ids);
      try {
        const response = api['intelligence.confirm'].output(result);
        if (
          response.results.length !== ids.length ||
          response.results.some(
            (r, i) =>
              r.id !== ids[i] ||
              (r.ok ? !r.receipt || r.code !== null : r.receipt !== null || !r.code)
          )
        )
          throw new Error();
        return response;
      } catch (_) {
        throw new Error('Invalid confirmation receipts');
      }
    }
  };
}

return Object.freeze({intelligenceRoutes});
});
define("src/backend/modules/observatory/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
const {
  array,
  count,
  date,
  finite,
  nullable,
  object,
  oneOf,
  text
} = load("src/contracts/schema.mjs");
const { Fault } = load("src/backend/platform/fault.mjs");
const rawSeries = object({
  reflections: array(text(1, 300), 2),
  activityId: text(1, 64),
  unit: text(0, 80),
  aggregation: oneOf('SUM', 'LATEST', 'COUNT'),
  points: array(object({ date, value: nullable(finite), count }), 90)
});
/** @typedef {{read:(input:import('../../../contracts/api.mjs').Input<'observatory.get'>)=>unknown}} ObservatoryPort */
/** @param {ObservatoryPort} port */
function observatoryRoutes(port) {
  return {
    'observatory.get': /** @param {unknown} raw */ (raw) => {
      const input = api['observatory.get'].input(raw);
      if (![7, 30, 90].includes(input.days)) throw new Fault('INVALID');
      const result = port.read(input);
      try {
        const series = rawSeries(result),
          end = Date.parse(input.end + 'T00:00:00Z');
        if (
          series.activityId !== input.activityId ||
          series.points.length !== input.days ||
          series.points.some(
            (p, i) =>
              p.date !==
                new Date(end - (input.days - 1 - i) * 86400000).toISOString().slice(0, 10) ||
              (p.count === 0 && p.value !== null)
          )
        )
          throw new Error();
        const values = series.points.flatMap((p) => (p.value === null ? [] : [p.value]));
        return api['observatory.get'].output({
          ...series,
          observedDays: values.length,
          mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
          minimum: values.length ? Math.min(...values) : null,
          maximum: values.length ? Math.max(...values) : null
        });
      } catch (_) {
        throw new Error('Invalid evidence series');
      }
    }
  };
}

return Object.freeze({observatoryRoutes});
});
define("src/backend/modules/today/index.mjs",function(load){
const { api } = load("src/contracts/api.mjs");
/** @typedef {{readDay:(day:string|null)=>unknown}} TodayPort */
/** @param {TodayPort} port */
function todayRoutes(port) {
  return {
    'today.get': /** @param {unknown} raw */ (raw) => {
      const input = api['today.get'].input(raw);
      // Invalid server payloads are internal failures, not client mistakes.
      const result = port.readDay(input.day);
      try {
        return api['today.get'].output(result);
      } catch (_) {
        throw new Error('Invalid snapshot');
      }
    }
  };
}

return Object.freeze({todayRoutes});
});
define("src/backend/platform/fault.mjs",function(load){
/** @typedef {'INVALID'|'UNAUTHORIZED'|'FORBIDDEN'|'CONFLICT'|'RATE_LIMITED'|'UNAVAILABLE'|'INTERNAL'} FaultCode */
class Fault extends Error {
  /** @param {FaultCode} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}

return Object.freeze({Fault});
});
define("src/backend/platform/gateway.mjs",function(load){
const { envelope } = load("src/contracts/api.mjs");
const { ContractError } = load("src/contracts/schema.mjs");
const { Fault } = load("src/backend/platform/fault.mjs");
/** @typedef {(input: unknown) => unknown} Handler */
/** @typedef {{authorize:()=>void, consume:(route:string)=>void, id:()=>string, now:()=>number, log:(entry:{event:string, route:string, correlationId:string, outcome:string, durationMs:number})=>void}} Guard */
/** @param {Record<string,Handler>} handlers @param {Guard} guard */
function createGateway(handlers, guard) {
  const allowed = Object.freeze(Object.assign(Object.create(null), handlers));
  return /** @param {unknown} raw */ (raw) => {
    const start = guard.now();
    const correlationId = guard.id();
    let route = 'unresolved';
    let outcome = 'INTERNAL';
    try {
      guard.authorize();
      const request = envelope(raw);
      if (!Object.prototype.hasOwnProperty.call(allowed, request.route)) throw new ContractError();
      route = request.route;
      guard.consume(route);
      const data = allowed[route](request.input);
      outcome = 'OK';
      return { ok: true, correlationId, data };
    } catch (error) {
      outcome =
        error instanceof Fault
          ? error.code
          : error instanceof ContractError
            ? 'INVALID'
            : 'INTERNAL';
      return { ok: false, correlationId, error: { code: outcome } };
    } finally {
      try {
        guard.log({
          event: 'yutori.rpc',
          route,
          correlationId,
          outcome,
          durationMs: Math.max(0, guard.now() - start)
        });
      } catch (_) {
        /* Logging cannot turn a committed mutation into a failed response. */
      }
    }
  };
}

return Object.freeze({createGateway});
});
define("src/contracts/api.mjs",function(load){
const {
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
} = load("src/contracts/schema.mjs");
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
const api = Object.freeze({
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
const envelope = object({ version: oneOf('1'), route: text(1, 80), input: record });
const failure = object({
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
function contract(name) {
  return /** @type {Route<Input<K>,Output<K>>} */ (/** @type {unknown} */ (api[name]));
}

return Object.freeze({api,envelope,failure,contract});
});
define("src/contracts/schema.mjs",function(load){
/** Runtime decoders are the only wire-schema authority. No dependencies. */
/** @template T @typedef {(input: unknown) => T} Decoder */
class ContractError extends Error {
  constructor() {
    super('Payload does not match the contract');
    this.name = 'ContractError';
  }
}
/** @param {unknown} value @returns {Record<string, unknown>} */
function record(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new ContractError();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new ContractError();
  return /** @type {Record<string, unknown>} */ (value);
}
/** @param {number} min @param {number} max @returns {Decoder<string>} */
function text(min, max) {
  return (value) => {
    if (typeof value !== 'string' || value.length < min || value.length > max)
      throw new ContractError();
    return value;
  };
}
/** @param {unknown} value @returns {string} */
function date(value) {
  const day = text(10, 10)(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new ContractError();
  const time = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+time) || time.toISOString().slice(0, 10) !== day) throw new ContractError();
  return day;
}
/** @param {unknown} value @returns {boolean} */
function boolean(value) {
  if (typeof value !== 'boolean') throw new ContractError();
  return value;
}
/** @param {unknown} value @returns {number} */
function finite(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ContractError();
  return value;
}
/** @param {unknown} value @returns {number} */
function count(value) {
  const number = finite(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new ContractError();
  return number;
}
/** @template {string} T @param {...T} allowed @returns {Decoder<T>} */
function oneOf(...allowed) {
  return (value) => {
    if (typeof value !== 'string' || !allowed.some((x) => x === value)) throw new ContractError();
    return /** @type {T} */ (value);
  };
}
/** @template T @param {Decoder<T>} decode @returns {Decoder<T|null>} */
function nullable(decode) {
  return (value) => (value === null ? null : decode(value));
}
/** @template T @param {Decoder<T>} decode @param {number} max @returns {Decoder<T[]>} */
function array(decode, max) {
  return (value) => {
    if (!Array.isArray(value) || value.length > max) throw new ContractError();
    return Array.from(value, decode);
  };
}
/** @template {Record<string, Decoder<unknown>>} S
 * @param {S} shape
 * @returns {Decoder<{[K in keyof S]: ReturnType<S[K]>}>} */
function object(shape) {
  return (value) => {
    const input = record(value);
    const keys = Object.keys(shape);
    if (
      Object.keys(input).length !== keys.length ||
      keys.some((key) => !Object.prototype.hasOwnProperty.call(input, key))
    )
      throw new ContractError();
    return /** @type {{[K in keyof S]: ReturnType<S[K]>}} */ (
      Object.fromEntries(keys.map((key) => [key, shape[key](input[key])]))
    );
  };
}
/** @param {unknown} value @returns {string|number} */
function scalar(value) {
  return typeof value === 'string' ? text(0, 2000)(value) : finite(value);
}
/** @param {unknown} value @returns {string} */
function requestId(value) {
  const id = text(8, 150)(value);
  if (!/^[A-Za-z0-9_.:-]+$/.test(id)) throw new ContractError();
  return id;
}

return Object.freeze({ContractError,record,text,date,boolean,finite,count,oneOf,nullable,array,object,scalar,requestId});
});
return load("src/backend/adapters/apps-script/entry.mjs");
})();
function yutoriRpc(request){return YutoriGateway.handle(request);}
function yutoriRpcJson(request){return JSON.stringify(yutoriRpc(request));}
