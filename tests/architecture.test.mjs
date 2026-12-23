import assert from 'node:assert/strict';
import { api } from '../src/contracts/api.mjs';
import { createApplication } from '../src/backend/composition/index.mjs';
import { Fault } from '../src/backend/platform/fault.mjs';
import { createClient } from '../src/frontend/shared/api/index.mjs';
import { createDayStore } from '../src/frontend/entities/day/index.mjs';
import { normalizePreferences } from '../src/frontend/shared/preferences/index.mjs';

const day = '2026-12-13',
  sample = {
    mode: 'demo',
    day,
    today: day,
    intention: 'Make room for life',
    guide: null,
    healthArc: null,
    digitalSummary: null,
    writesEnabled: true,
    tasksEnabled: true,
    ai: false,
    activities: [],
    tasks: [],
    events: []
  };
const audit = [],
  ledger = new Map();
let allowed = true,
  limited = false,
  reads = 0;
const deps = {
  guard: {
    authorize() {
      if (!allowed) throw new Fault('UNAUTHORIZED');
    },
    consume() {
      if (limited) throw new Fault('RATE_LIMITED');
    },
    id: () => 'test-correlation-id',
    now: () => 1,
    log: (x) => audit.push(x)
  },
  today: {
    readDay: () => {
      reads++;
      return sample;
    }
  },
  capture: {
    append: (input) => {
      const prior = ledger.get(input.requestId);
      if (prior && JSON.stringify(prior) !== JSON.stringify(input)) throw new Fault('CONFLICT');
      ledger.set(input.requestId, input);
      return { id: input.requestId, duplicate: !!prior };
    },
    voidObservation: (input) => ({ id: input.id, duplicate: false })
  },
  commitments: {
    create: () => ({ id: 'task-test-01', duplicate: false }),
    setStatus: () => ({ duplicate: false })
  },
  intelligence: {
    propose: () => ({ message: 'Review', operations: [] }),
    confirm: (ids) => ({
      results: ids.map((id) => ({ id, ok: false, receipt: null, code: 'EXPIRED' }))
    })
  },
  inbox: {
    reconcile: () => ({ accepted: 0, rejected: 0 }),
    listGemini: () => ({ enabled: false, drafts: [], invalid: 0, accepted: 0 }),
    approveGemini: () => {
      throw new Fault('FORBIDDEN');
    }
  },
  observatory: {
    read: (input) => ({
      activityId: input.activityId,
      unit: 'MINUTES',
      aggregation: 'SUM',
      reflections: [],
      points: Array.from({ length: input.days }, (_, i) => ({
        date: new Date(Date.parse(input.end + 'T00:00:00Z') - (input.days - 1 - i) * 86400000)
          .toISOString()
          .slice(0, 10),
        value: i === 0 ? 0 : i === 1 ? 20 : null,
        count: i < 2 ? 1 : 0
      }))
    })
  }
};
const app = createApplication(deps);
const call = (route, input) => app({ version: '1', route, input });
assert.equal(call('today.get', { day }).ok, true);
assert.equal(call('__proto__', {}).error.code, 'INVALID');
assert.equal(call('today.get', { day, extra: true }).error.code, 'INVALID');
assert.equal(call('today.get', { day: '2026-02-30' }).error.code, 'INVALID');
assert.equal(call('today.get', { day: 123 }).error.code, 'INVALID');
allowed = false;
assert.equal(call('today.get', { day }).error.code, 'UNAUTHORIZED');
assert.equal(reads, 1);
allowed = true;
limited = true;
assert.equal(call('today.get', { day }).error.code, 'RATE_LIMITED');
limited = false;
const draft = {
  requestId: 'capture-test-1',
  activityId: 'READING',
  date: day,
  value: 0,
  notes: 'private-note'
};
assert.equal(call('capture.log', draft).data.duplicate, false);
assert.equal(call('capture.log', draft).data.duplicate, true);
assert.equal(call('capture.log', { ...draft, value: 1 }).error.code, 'CONFLICT');
assert.equal(call('capture.log', { ...draft, value: NaN }).error.code, 'INVALID');
assert.equal(
  call('intelligence.confirm', { ids: ['proposal-1', 'proposal-1'] }).error.code,
  'INVALID'
);
assert.equal(call('intelligence.confirm', { ids: [] }).error.code, 'INVALID');
assert.equal(call('intelligence.confirm', { ids: ['proposal-1'] }).data.results[0].code, 'EXPIRED');
assert.equal(JSON.stringify(audit).includes('private-note'), false);
const invalid = createApplication({
  ...deps,
  today: { readDay: () => ({ ...sample, secret: 'never expose' }) }
});
assert.equal(invalid({ version: '1', route: 'today.get', input: { day } }).error.code, 'INTERNAL');
const client = createClient(async (raw) => app(raw));
assert.equal((await client.call('today.get', { day })).day, day);
await assert.rejects(() => client.call('today.get', { day: 'bad' }));
let resolveFirst, resolveSecond;
const pending = createClient(
  (raw) =>
    new Promise((resolve) => {
      if (raw.input.day === day) resolveFirst = resolve;
      else resolveSecond = resolve;
    })
);
const store = createDayStore(pending),
  a = store.load(day),
  b = store.load('2026-12-12');
resolveSecond({
  ok: true,
  correlationId: 'test-correlation-id',
  data: { ...sample, day: '2026-12-12' }
});
await b;
resolveFirst({ ok: true, correlationId: 'test-correlation-id', data: sample });
await a;
assert.equal(store.get().snapshot.day, '2026-12-12');
const hist = call('observatory.get', { activityId: 'READING', end: day, days: 7 });
assert.equal(hist.data.observedDays, 2);
assert.equal(hist.data.mean, 10);
assert.equal(hist.data.minimum, 0);
assert.equal(hist.data.points[2].value, null);
assert.equal(
  call('observatory.get', { activityId: 'READING', end: day, days: 500 }).error.code,
  'INVALID'
);
assert.equal(normalizePreferences({ companion: 'yes', theme: 'unknown' }).companion, false);
assert.throws(() => api['capture.log'].input({ ...draft, unexpected: true }));
console.log(
  'Architecture contract, authorization, replay, rate, privacy and stale-response tests passed'
);
