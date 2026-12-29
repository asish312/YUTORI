import { groveState } from '../src/frontend/entities/day/index.mjs';
import assert from 'node:assert/strict';
import { previewTransport } from '../src/preview/entry.mjs';
import { createClient } from '../src/frontend/shared/api/index.mjs';
const client = createClient(previewTransport('2026-12-13'));
const initial = await client.call('today.get', { day: null });
assert.equal(initial.mode, 'demo');
assert.equal(initial.activities.length, 5);
const draft = {
  requestId: 'demo-retry-id',
  activityId: 'READING',
  date: initial.day,
  value: 0,
  notes: ''
};
assert.equal((await client.call('capture.log', draft)).duplicate, false);
assert.equal((await client.call('capture.log', draft)).duplicate, true);
await assert.rejects(() => client.call('capture.log', { ...draft, value: 1 }));
const history = await client.call('observatory.get', {
  activityId: 'READING',
  end: initial.day,
  days: 90
});
assert.equal(history.points.length, 90);
assert.equal(
  history.points.some((p) => p.value === null),
  true
);
const proposal = await client.call('intelligence.propose', {
  text: 'read 20 minutes',
  day: initial.day
});
assert.equal(proposal.operations.length, 1);
const pid = proposal.operations[0].id;
assert.equal((await client.call('intelligence.confirm', { ids: [pid] })).results[0].ok, true);
assert.equal(
  (await client.call('intelligence.confirm', { ids: [pid] })).results[0].receipt.duplicate,
  true
);
const task = initial.tasks[0];
assert.equal(
  (
    await client.call('commitment.status', {
      id: task.id,
      status: 'COMPLETED',
      expectedRevision: task.revision
    })
  ).duplicate,
  false
);
await assert.rejects(() =>
  client.call('commitment.status', { id: task.id, status: 'OPEN', expectedRevision: task.revision })
);
const target = (await client.call('today.get', { day: null })).events.find((e) => e.value === 0);
assert.equal(
  (await client.call('capture.void', { id: target.id, reason: 'Duplicate' })).duplicate,
  false
);
assert.equal(
  (await client.call('capture.void', { id: target.id, reason: 'Duplicate' })).duplicate,
  true
);
assert.equal(
  (await client.call('today.get', { day: null })).events.some((e) => e.id === target.id),
  false
);
const draftList = await client.call('inbox.gemini.list', {});
assert.equal(draftList.drafts.length, 1);
const g = draftList.drafts[0];
await assert.rejects(() => client.call('inbox.gemini.approve', { id: g.id, revision: 'changed' }));
assert.equal(
  (await client.call('inbox.gemini.approve', { id: g.id, revision: g.revision })).duplicate,
  false
);
assert.equal(
  (await client.call('inbox.gemini.approve', { id: g.id, revision: g.revision })).duplicate,
  true
);
assert.equal((await client.call('inbox.gemini.list', {})).drafts.length, 0);
console.log('20 fictional preview end-to-end contract assertions passed');

const garden = createClient(previewTransport('2026-12-13'));
const state = async () => groveState(await garden.call('today.get', { day: null }));
const observe = (activityId, value) =>
  garden.call('capture.log', {
    ...draft,
    requestId: crypto.randomUUID(),
    activityId,
    value
  });
assert.equal((await state()).missed, '');
await observe('READING', 0);
assert.equal((await state()).missed, '');
await observe('WALK', 'MISSED_CONFIRMED');
assert.equal((await state()).branches, 0);
assert.equal((await state()).missed, 'Evening walk');
await observe('WALK', 'COMPLETED');
assert.equal((await state()).branches, 0);
assert.equal((await state()).missed, '');
await observe('REFLECTION', 'A walk under the stars.');
assert.equal('guardian' in (await state()), false);
assert.equal((await state()).branches, 1);
