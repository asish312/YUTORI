import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewTransport } from '../src/preview/entry.mjs';
import { chromium } from 'playwright';

const url = 'http://localhost/index.html?view=cinema';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  await privateFlight(browser);
  await visitChoices(browser);
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    page.on('request', (req) => {
      if (req.url().includes('valley.webp')) errors.push('Unexpected second landscape');
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://**/*', (route) => route.abort());
    await page.route(url, (route) => route.fulfill({ path: 'docs/index.html' }));
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 5000);
    await page.goto(url);
    const map = page.locator('#living-universe dialog[aria-label="YUTORI universe"]');
    await map.locator('#scene').waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector('#living-universe').shadowRoot.querySelector('#scene').width !== 300,
      null,
      { polling: 50 }
    );
    const space = map.locator('#space');
    const scale = () => space.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a);
    await page.clock.fastForward(20);
    await page.clock.fastForward(1000);
    const eclipse = map.locator('#eclipse');
    const surface = map.locator('#photosphere');
    assert.equal(await map.locator('#continue span').textContent(), 'Solar eclipse');
    assert.equal(await map.locator('#planets').evaluate((el) => el.inert), true);
    assert.ok(
      await eclipse.evaluate((el) => {
        const pixel = el.getContext('2d').getImageData(el.width / 2, el.height / 2, 1, 1).data;
        return pixel[2] > 10 && pixel[3] > 200;
      }),
      'The Moon has visible earthshine on the first shot'
    );
    for (let i = 0; i < 5; i++) await page.clock.fastForward(1000);
    assert.equal(await map.locator('#continue span').textContent(), 'Earth and Moon');
    const initial = await scale();
    assert.ok(initial >= 1 && initial < 1.1);
    const passage = map.locator('#passage');
    const cue = map.locator('#chapter span');
    const sample = () =>
      passage.evaluate((el) => {
        const thumb = document.createElement('canvas');
        thumb.width = 160;
        thumb.height = 100;
        thumb.getContext('2d').drawImage(el, 0, 0, 160, 100);
        return thumb.toDataURL();
      });
    await page.clock.fastForward(2000);
    assert.equal(await cue.textContent(), 'Our home');
    const earth = await sample();
    await page.clock.fastForward(800);
    assert.notEqual(await sample(), earth);
    await page.clock.fastForward(10200);
    assert.equal(await cue.textContent(), 'Across the Milky Way');
    const spiral = await sample();
    const pause = map.locator('#pause-flight');
    await pause.evaluate((el) => el.click());
    await page.clock.fastForward(2000);
    assert.equal(await sample(), spiral);
    await pause.evaluate((el) => el.click());
    await page.clock.fastForward(20);
    await page.clock.fastForward(1000);
    assert.notEqual(await sample(), spiral);
    await page.clock.fastForward(3000);
    assert.equal(await cue.textContent(), 'To Andromeda');
    await page.clock.fastForward(3000);
    assert.equal(await cue.textContent(), 'The wider universe');
    await page.clock.fastForward(2450);
    assert.equal(await passage.isVisible(), false);
    assert.ok((await scale()) > initial + 0.25, 'The camera approaches the Sun');
    assert.equal(await eclipse.evaluate((el) => el.style.opacity), '0');
    assert.equal(await map.locator('#planets').evaluate((el) => el.inert), false);
    assert.ok(
      await surface.evaluate((el) => !el.hidden && el.width >= el.getBoundingClientRect().width),
      'The zoom does not enlarge a low-resolution Sun'
    );
    for (let i = 0; i < 7; i++) await page.clock.fastForward(1000);
    assert.equal(await surface.evaluate((el) => el.width), 0, 'Release the zoom buffer on exit');
    assert.equal(await map.isVisible(), false);
    const water = () =>
      page.locator('.continuum-light').evaluate((canvas) => {
        const ctx = canvas.getContext('2d');
        const pixels = ctx.getImageData(0, Math.floor(canvas.height * 0.84), canvas.width, 12).data;
        return pixels.reduce((sum, v, index) => sum + v * (index % 31), 0);
      });
    const lake = await water();
    assert.ok(lake > 0);
    await page.clock.fastForward(380);
    assert.notEqual(await water(), lake, 'The lake is moving after the film');
    await page.reload();
    await map.locator('#continue').evaluate((b) => b.click());
    assert.equal(await map.isVisible(), false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    assert.equal(await map.isVisible(), false);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, 'cinema, direct lake reveal, skip, reduced motion passed');
  }
} finally {
  await browser.close();
}

// Exercise the real private doGet and generated HTML inside an iframe. Keep
// workbook calls fictional and let the optional astronomy bridge fail.
function privateOutput(view, showOpening = '') {
  const html = {
    content: readFileSync('apps-script/Index.html', 'utf8'),
    getContent() {
      return this.content;
    },
    setContent(value) {
      this.content = value;
      return this;
    },
    setTitle() {
      return this;
    },
    addMetaTag() {
      return this;
    }
  };
  const serve = new Function(
    'HtmlService',
    'owner_',
    'Session',
    'worldLinks_',
    readFileSync('apps-script/Service.gs', 'utf8') + '\nreturn doGet;'
  )(
    {
      createHtmlOutputFromFile: (name) => {
        assert.equal(name, 'Index');
        return html;
      }
    },
    () => ({
      getProperty: (key) =>
        key === 'STAGING_ONLY' ? 'TRUE' : key === 'SHOW_OPENING' ? showOpening : ''
    }),
    { getActiveUser: () => ({ getEmail: () => 'guest@example.test' }) },
    () => encodeURIComponent('{}')
  );
  return serve({ parameter: { view } }).content;
}

async function privateFlight(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const fixture = await previewTransport('2026-12-13')({
    version: '1',
    route: 'today.get',
    input: { day: null }
  });
  fixture.data.mode = 'live';
  await page.addInitScript((payload) => {
    if (window.top === window) return;
    localStorage.setItem('yutori-v2-prefs', JSON.stringify({ opening: 'skip' }));
    window.google = {
      script: {
        run: {
          withSuccessHandler(cb) {
            this.ok = cb;
            return this;
          },
          withFailureHandler() {
            return this;
          },
          getAstronomyFact() {
            throw new Error('Offline astronomy');
          },
          yutoriRpcJson() {
            this.ok(payload);
          }
        }
      }
    };
  }, JSON.stringify(fixture));
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/exec')
      return route.fulfill({
        contentType: 'text/html',
        body: '<iframe width="1200" height="670" sandbox="allow-scripts allow-same-origin allow-modals" src="/frame"></iframe>'
      });
    if (path === '/frame')
      return route.fulfill({ contentType: 'text/html', body: privateOutput('cinema') });
    return route.abort();
  });
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 5000);
  await page.goto('http://localhost/exec?view=cinema');
  const frame = page.frameLocator('iframe');
  const map = frame.locator('#living-universe dialog[open]');
  await map.locator('#scene').waitFor();
  await page.clock.fastForward(50);
  await page.clock.fastForward(1200);
  assert.equal(await map.locator('#continue span').textContent(), 'Solar eclipse');
  assert.equal(await map.locator('#eclipse').evaluate((el) => el.style.opacity), '1');
  await map.locator('#space').dispatchEvent('wheel');
  await page.clock.fastForward(200);
  assert.equal(await map.locator('#eclipse').evaluate((el) => el.style.opacity), '1');
  await page.clock.fastForward(7900);
  assert.equal(await map.locator('#eclipse').evaluate((el) => el.style.opacity), '0');
  assert.equal(await map.locator('#planets button').count(), 6);
  await page.clock.fastForward(10000);
  assert.equal(await map.locator('#chapter span').textContent(), 'Across the Milky Way');
  assert.equal(await map.locator('#passage').isVisible(), true);
  await map.locator('#continue').evaluate((el) => el.click());
  await frame.locator('.lotus-heart').waitFor();
  assert.equal(await map.count(), 0);
  assert.deepEqual(errors, []);
  await frame.getByRole('button', { name: 'Settings', exact: true }).evaluate((el) => el.click());
  await frame.getByRole('button', { name: /Appearance/ }).evaluate((el) => el.click());
  await frame.getByRole('button', { name: 'Replay full opening' }).evaluate((el) => el.click());
  assert.equal(await map.locator('#continue small').textContent(), '30s');
  await map.locator('#continue').evaluate((el) => el.click());
  assert.equal(await frame.getByLabel('Opening on next visit').inputValue(), 'skip');
  assert.match(privateOutput('light'), /data-view="light"/);
  assert.equal(
    await frame.getByLabel('Opening on next visit').locator('option[value=slow]').count(),
    0
  );
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Private Apps Script flight, offline astronomy and handoff passed');
}

// Re-use one browser origin across visits, including bookmarks from the
// original long flight. Only full flights should advance the saved story.
async function visitChoices(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const normal = 'http://localhost/index.html';
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/index.html') return route.fulfill({ path: 'docs/index.html' });
    if (path === '/off')
      return route.fulfill({ contentType: 'text/html', body: privateOutput('', 'false') });
    return route.abort();
  });
  const map = page.locator('#living-universe dialog[open]');
  const prefs = (opening) =>
    page.evaluate(
      (opening) => localStorage.setItem('yutori-v2-prefs', JSON.stringify({ opening })),
      opening
    );
  const direct = async (link) => {
    await page.goto(link);
    assert.equal(await map.count(), 0);
    assert.equal(await page.locator('#living-universe img[data-texture]').count(), 14);
  };
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 5000);
  for (const story of ['light', 'gravity', 'home', 'light']) {
    await page.goto(story === 'home' ? normal + '?view=light' : normal);
    assert.equal(await map.getAttribute('data-story'), story);
    assert.equal(await map.locator('#continue small').textContent(), '30s');
    await page.keyboard.press('Escape');
    assert.equal(await map.count(), 0);
    if (story === 'light') await prefs('slow');
    if (story === 'gravity') {
      await prefs('skip');
      await direct(normal);
      await prefs('short');
      await page.goto(normal);
      assert.equal(await map.getAttribute('data-story'), 'short');
      assert.equal(await map.locator('#continue small').textContent(), '8s');
      await prefs('full');
    }
  }
  await direct(normal + '?view=today');
  await direct('http://localhost/off');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Story rotation, old links, 30s cap, direct entry and deployment flag passed');
}
