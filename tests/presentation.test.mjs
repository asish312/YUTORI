import { presets } from '../src/frontend/features/log-activity/index.mjs';
import { horizonClock, worldEvidence } from '../src/frontend/widgets/living-horizon/index.mjs';
import assert from 'node:assert/strict';
import {
  domainHue,
  domainMoments,
  historyMoments,
  momentIndex
} from '../src/frontend/widgets/evidence-journey/index.mjs';
import {
  shiftDay,
  formatValue,
  coverage,
  searchRank,
  applicable
} from '../src/frontend/shared/presentation/index.mjs';
assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
assert.equal(shiftDay('2024-03-01', -1), '2024-02-29');
assert.equal(formatValue(null, 'MINUTES'), 'Not recorded');
assert.equal(formatValue(0, 'MINUTES'), '0 min');
assert.equal(formatValue('MISSED_CONFIRMED', 'COMPLETION'), 'Confirmed missed');
assert.equal(applicable({ days: '7' }, '2026-12-13'), true);
assert.equal(applicable({ days: '1' }, '2026-12-13'), false);
assert.deepEqual(
  coverage({
    day: '2026-12-13',
    activities: [
      { days: '7', value: 0 },
      { days: '7', value: null },
      { days: '1', value: 10 }
    ]
  }),
  { configured: 2, observed: 1, ratio: 0.5 }
);
assert.equal(coverage({ day: '2026-12-13', activities: [] }).ratio, 0);
assert.ok(searchRank('read', 'Reading') > searchRank('read', 'Books', 'read'));
assert.equal(searchRank('unmatched', 'Reading'), 0);
console.log('Presentation date, missing-vs-zero, coverage and ranked search checks passed');

const sky = (date, latitude = 0, longitude = 0) =>
  horizonClock(new Date(date), { latitude, longitude });
assert.equal(sky('2026-03-20T06:00:00Z').phase, 'dawn');
assert.equal(sky('2026-03-20T18:00:00Z').phase, 'dusk');
assert.equal(sky('2026-03-20T12:00:00Z').phase, 'day');
assert.equal(sky('2026-03-20T12:00:00Z', 0, 180).phase, 'night');
assert.equal(sky('2026-06-21T00:00:00Z', 78).phase, 'day');
assert.equal(sky('2026-12-21T12:00:00Z', 78).phase, 'night');
assert.ok(sky('2024-04-08T18:00:00Z').illumination < 0.01);
assert.ok(sky('2024-03-25T07:00:00Z').illumination > 0.99);
assert.equal(horizonClock(new Date(2026, 2, 20, 9, 7)).label, '09:07');

assert.deepEqual(worldEvidence(null), []);
assert.deepEqual(
  worldEvidence({
    activities: [
      { dimension: 'Growth', count: 1, value: 0 },
      { dimension: 'Growth', count: 0, value: null },
      { dimension: 'Connection', count: 1, value: 'Recorded' }
    ]
  }).map(({ name, observed, total }) => [name, observed, total]),
  [
    ['Growth', 1, 2],
    ['Connection', 1, 1]
  ]
);

assert.equal(domainHue('Growth'), domainHue('growth'));
assert.deepEqual(
  domainMoments({
    activities: [
      { dimension: 'Growth', count: 1, value: 0 },
      { dimension: 'Growth', count: 0, value: null },
      { dimension: 'Body', count: 0, value: null }
    ]
  }).map(({ label, observed, weight }) => [label, observed, weight]),
  [
    ['Body', false, 0],
    ['Growth', true, 0.5]
  ]
);
assert.deepEqual(
  historyMoments(
    {
      unit: 'MINUTES',
      points: [
        { date: '2026-12-12', value: null, count: 0 },
        { date: '2026-12-13', value: 0, count: 1 }
      ]
    },
    'Growth'
  ).map((moment) => moment.observed),
  [false, true]
);
assert.equal(momentIndex(-1, 30), 0);
assert.equal(momentIndex(1.5, 30), 29);
assert.equal(momentIndex(0.5, 7), 3);
console.log('Journey projection and date navigation checks passed');

import { localDraft } from '../src/frontend/widgets/workspace/index.mjs';

const reading = {
  type: 'NUMBER',
  name: 'Reading',
  aliases: 'Read;Books',
  unit: 'MINUTES',
  minimum: 0,
  maximum: 1440
};
assert.deepEqual(localDraft('read 0 min', [reading]), { activity: reading, value: 0 });
assert.equal(localDraft('  Reading  15.5 minutes ', [reading]).value, 15.5);
for (const phrase of [
  'Reading -10',
  'Reading 1441 min',
  'reading 7 hours',
  'Reading',
  'read 0 min later',
  'read 12:30'
])
  assert.equal(localDraft(phrase, [reading]), null);
assert.equal(localDraft('Read 20', [reading, { ...reading, name: 'School' }]), null);
assert.equal(localDraft('Read 20', [{ ...reading, type: 'TEXT' }]), null);

console.log('Local capture bounds and ambiguity checks passed');

const morning = sky('2026-03-20T09:00:00Z', 24);
const afternoon = sky('2026-03-20T15:00:00Z', 24);
assert.ok(morning.sun.x < 0.5 && afternoon.sun.x > 0.5);
assert.ok(morning.sun.up > 0 && sky('2026-03-20T00:00:00Z', 24).sun.up < 0);
assert.ok(Math.abs(morning.local(1, 0).up - sky('2026-09-20T09:00:00Z', 24).local(1, 0).up) > 0.1);
assert.equal(sky('2026-03-20T00:00:00Z', 24).illustrative, false);
assert.deepEqual(presets({ unit: 'MINUTES', minimum: 12, maximum: 42 }), [15, 30]);
assert.deepEqual(presets({ unit: 'LITRES', minimum: 0.25, maximum: 0.5 }), [0.25, 0.5]);
assert.deepEqual(presets({ unit: 'CUSTOM', minimum: 0, maximum: 100 }), []);
assert.deepEqual(
  domainMoments({
    day: '2026-12-13',
    activities: [
      { dimension: 'Future', days: '1', count: 0, value: null },
      { dimension: 'Art', days: '1', count: 1, value: 10, target: 20 },
      { dimension: 'Play', days: '7', count: 1, value: 'MISSED_CONFIRMED' },
      { dimension: 'Rest', days: '7', count: 1, value: 12, target: 8 }
    ]
  }).map(({ label, energy }) => [label, energy]),
  [
    ['Art', 0.5],
    ['Play', 0],
    ['Rest', 1]
  ]
);

import { pairedDays } from '../src/frontend/pages/rhythm/index.mjs';

const observations = Array.from({ length: 22 }, (_, value) => ({ date: String(value), value }));
assert.equal(pairedDays(observations, observations.slice(2)).status, 'short');
assert.equal(
  pairedDays(
    observations,
    observations.map((p) => ({ ...p, value: 0 }))
  ).status,
  'sparse'
);
assert.equal(
  pairedDays(
    observations,
    observations.map((p) => ({ ...p, value: p.value % 2 }))
  ).status,
  'weak'
);
assert.deepEqual(pairedDays(observations, [...observations].reverse()), {
  n: 22,
  status: 'counts',
  x: 10.5,
  y: 10.5,
  a: 11,
  b: 0,
  high: 11,
  low: 11
});
assert.equal(
  pairedDays(observations, [...observations.slice(1), { date: '0', value: null }]).n,
  21
);
import { sleepMinutes } from '../src/frontend/features/log-activity/index.mjs';
import {
  computeLivingSignals,
  stableDomainHue
} from '../src/frontend/widgets/living-horizon/index.mjs';
assert.equal(sleepMinutes('22:30', '06:15'), 465);
assert.equal(sleepMinutes('13:12', '13:32'), 20);

const emptySignals = computeLivingSignals(null);
assert.equal(emptySignals.natureBaseline, 1);
assert.equal(emptySignals.sleep.observed, false);
assert.equal(emptySignals.movement.intensity, 0);
assert.deepEqual(emptySignals.domains, []);

const daySignals = computeLivingSignals({
  activities: [
    { id: 'sleep', name: 'Sleep', aliases: '', dimension: 'Health', count: 1, value: 7, target: 8 },
    {
      id: 'walk',
      name: 'Daily walk',
      aliases: 'steps',
      dimension: 'Health',
      count: 1,
      value: 0,
      target: 30
    },
    {
      id: 'water',
      name: 'Water intake',
      aliases: '',
      dimension: 'Health',
      count: 0,
      value: null,
      target: 8
    },
    {
      id: 'meal',
      name: 'Breakfast',
      aliases: 'food',
      dimension: 'Nourishment',
      count: 1,
      value: 'MISSED_CONFIRMED',
      target: null
    },
    {
      id: 'piano',
      name: 'Piano practice',
      aliases: '',
      dimension: 'Craft',
      count: 1,
      value: 20,
      target: 30
    }
  ]
});
assert.equal(daySignals.natureBaseline, 1);
assert.equal(daySignals.sleep.observed, true);
assert.equal(daySignals.sleep.intensity, 0.875);
assert.equal(daySignals.movement.observed, true);
assert.equal(daySignals.movement.zero, true);
assert.equal(daySignals.movement.intensity, 0);
assert.equal(daySignals.hydration.observed, false);
assert.equal(daySignals.nourishment.observed, true);
assert.equal(daySignals.nourishment.missed, true);
assert.equal(stableDomainHue('Craft'), stableDomainHue('craft'));
assert.equal(daySignals.domains.length, 3);
assert.equal(daySignals.coverage.observed, 4);
assert.equal(daySignals.coverage.total, 5);
console.log('Living world signal invariants passed');
import { normalizePreferences } from '../src/frontend/shared/preferences/index.mjs';
import { taskContext } from '../src/frontend/shared/presentation/index.mjs';
assert.equal(normalizePreferences({ motion: true }).warp, false);
assert.equal(normalizePreferences({ motion: false, warp: true }).warp, true);
assert.match(
  taskContext(
    {
      createdDay: '2026-12-10',
      status: 'OPEN',
      actualMinutes: 0,
      estimatedMinutes: 8,
      carriedFrom: '2026-12-11'
    },
    '2026-12-13'
  ),
  /Open 3 days · Carried from 2026-12-11 · 8 min planned · 0 min spent · Try 8 min/
);
