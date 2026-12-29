import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { previewTransport } from '../src/preview/entry.mjs';
import { createClient } from '../src/frontend/shared/api/index.mjs';

const html = readFileSync('docs/index.html', 'utf8');
assert.ok(!html.includes('./assets/sentinel.webp'));
const art = './index.html';
let reads = 0;
const server = createServer((req, res) => {
  if (req.url === '/' + art.slice(2)) {
    reads++;
    res.writeHead(200, { 'Cache-Control': 'public, max-age=3600', 'Content-Type': 'text/html' });
    res.end(html);
  } else if (req.url === '/pilot.mjs') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(readFileSync('tests/offline-pilot.mjs'));
  } else res.end('pilot');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const client = createClient(previewTransport('2026-12-13'));
  let drop = true;
  await page.exposeFunction('send', async (owner, draft) => {
    assert.equal(owner, 'alice');
    try {
      const receipt = await client.call('capture.log', draft);
      if (drop) {
        drop = false;
        throw Error('Dropped reply');
      }
      return receipt;
    } catch (e) {
      if (e.code === 'CONFLICT' || e.code === 'INVALID') return { conflict: true };
      throw e;
    }
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  async function boot() {
    await page.evaluate(async (path) => {
      window.queue = await (await import('/pilot.mjs')).pilot();
      await (await fetch(path)).arrayBuffer();
    }, art);
  }
  await boot();
  await page.context().setOffline(true);
  const draft = {
    requestId: 'pilot-retry-001',
    activityId: 'READING',
    date: '2026-12-13',
    value: 17,
    notes: ''
  };
  await page.evaluate((d) => window.queue.enqueue('alice', d), draft);
  await assert.rejects(
    page.evaluate((d) => window.queue.enqueue('alice', { ...d, value: 100 }), draft)
  );
  await page.context().setOffline(false);
  await page.reload();
  await boot();
  assert.equal(reads, 1);
  assert.deepEqual(await page.evaluate(() => window.queue.list('bob')), []);
  await assert.rejects(
    page.evaluate(() => window.queue.flush('alice', window.send)),
    /Dropped reply/
  );
  assert.deepEqual(
    await page.evaluate(async () => (await window.queue.list('alice'))[0].draft),
    draft
  );
  await page.evaluate(() => window.queue.flush('alice', window.send));
  assert.deepEqual(await page.evaluate(() => window.queue.list('alice')), []);
  await page.evaluate((d) => window.queue.enqueue('alice', { ...d, value: 55 }), draft);
  await page.evaluate(() => window.queue.flush('alice', window.send));
  assert.equal(
    await page.evaluate(async () => (await window.queue.list('alice'))[0].state),
    'review'
  );
  await page.evaluate(() =>
    window.queue.flush('alice', () => {
      throw Error('Conflict replayed');
    })
  );
  const records = async () =>
    (await client.call('today.get', { day: draft.date })).events.filter(
      (e) => e.activity === 'READING' && e.value === 17
    );
  const saved = await records();
  assert.equal(saved.length, 1);
  await client.call('capture.void', { id: saved[0].id, reason: 'Synthetic correction' });
  assert.equal((await records()).length, 0);
  console.log(
    'Static cache, isolated IndexedDB drafts, lost receipt, replay, conflict and correction passed'
  );
} finally {
  await browser.close();
  server.close();
}
