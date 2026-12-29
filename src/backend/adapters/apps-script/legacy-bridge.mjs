import { record } from '../../../contracts/schema.mjs';
import { Fault } from '../../platform/fault.mjs';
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
export function normalizeSnapshot(value) {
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
export function legacyDependencies(services, guard) {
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
