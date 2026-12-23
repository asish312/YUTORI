import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { previewTransport } from '../src/preview/entry.mjs';
const html = readFileSync('docs/index.html');
const privateHtml = readFileSync('apps-script/Index.html', 'utf8').replace(
  'data-links=""',
  'data-view="today" data-links=""'
);
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if (/^\/assets\/[a-z-]+\.webp$/.test(pathname)) {
    res.setHeader('Content-Type', 'image/webp');
    return res.end(readFileSync('docs' + pathname));
  }
  res.end(pathname === '/private' ? privateHtml : html);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true });
try {
  const skyPage = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });
  const skyErrors = [];
  skyPage.on('pageerror', (e) => skyErrors.push(e.message));
  await skyPage.addInitScript(() => {
    // Exercise the non-WebGL path even on GPU-enabled machines.
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : get.call(this, kind, ...args);
    };
  });
  await skyPage.goto(url);
  const intro = skyPage.locator('#living-universe dialog[aria-label="YUTORI universe"]');
  await intro.locator('#worlds a[data-lit]').first().waitFor();
  assert.equal(await intro.locator('#planets button').count(), 6);
  assert.equal(await intro.locator('#continue').isVisible(), true);
  await intro.locator('[aria-label^="Mars"]').press('Enter');
  assert.match(await intro.locator('#fact').innerText(), /Mars/);
  assert.equal(await intro.locator('#continue').isVisible(), false);
  await intro.locator('#explore').click();
  const atlas = intro.locator('#atlas');
  await atlas.locator('#b6').click();
  assert.equal(await atlas.locator('#name').innerText(), 'Saturn');
  await atlas.locator('#far').click();
  await atlas.locator('#b3').click();
  assert.equal(await atlas.locator('#name').innerText(), 'Oort Cloud');
  await skyPage.keyboard.press('Escape');
  await atlas.waitFor({ state: 'hidden' });
  await intro.locator('#close').click();
  await skyPage.goto(url + '?view=today');
  const replay = skyPage.locator('.sky-replay');
  const field = skyPage.locator('.continuum-light');
  const pixels = () =>
    field.evaluate((canvas) => {
      const sample = document.createElement('canvas');
      sample.width = 120;
      sample.height = 240;
      sample.getContext('2d').drawImage(canvas, 0, 0, 120, 240);
      return sample.toDataURL();
    });
  await skyPage.waitForFunction(() => document.querySelector('.continuum-light')?.width === 390);
  assert.equal(await intro.isVisible(), false);
  assert.equal(await field.evaluate((c) => c.width), 390);
  const moving = await pixels();
  await skyPage.waitForTimeout(300);
  assert.notEqual(moving, await pixels());
  await replay.click();
  await intro.waitFor({ state: 'visible' });
  await skyPage.keyboard.press('Escape');
  await intro.waitFor({ state: 'hidden' });
  await skyPage.emulateMedia({ reducedMotion: 'reduce' });
  await skyPage.waitForTimeout(350);
  const stillSky = await pixels();
  await skyPage.waitForTimeout(300);
  assert.equal(stillSky, await pixels());
  const explore = skyPage.locator('.sanctuary-explore-btn');
  assert.equal(await explore.getAttribute('aria-expanded'), 'false');
  await explore.click();
  const orbs = skyPage.locator('.sanctuary-orb');
  await orbs.last().hover();
  assert.match(await skyPage.locator('.sanctuary-whisper').innerText(), /tap to/i);
  assert.equal(
    stillSky,
    await pixels(),
    'Reduced motion keeps the sky still while guidance changes'
  );
  await explore.click();
  await skyPage.getByRole('button', { name: 'Settings', exact: true }).click();
  await skyPage.getByRole('button', { name: /Appearance/ }).click();
  await skyPage.getByLabel('Horizon').selectOption('natural');
  await skyPage.getByText('Water, wind and performance').click();
  await skyPage.getByLabel('Particles').selectOption('off');
  await skyPage.getByLabel('Rendering').selectOption('high');
  await skyPage.reload();
  await field.waitFor();
  await skyPage.waitForTimeout(350);
  assert.equal(await intro.isVisible(), false);
  assert.equal(await field.evaluate((c) => c.width), 780);
  assert.equal(await skyPage.locator('html').getAttribute('data-sky'), 'natural');
  assert.equal(await skyPage.locator('html').getAttribute('data-particles'), 'off');
  assert.notEqual(stillSky, await pixels());
  const noParticles = await pixels();
  await explore.click();
  await orbs.first().hover();
  await skyPage.waitForTimeout(100);
  assert.equal(noParticles, await pixels(), 'Particles off also disables activity trails');
  assert.deepEqual(skyErrors, []);
  await skyPage.close();
  console.log('Solar system, entry, reduced motion, fallback and sky settings passed');
  const home = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const homeErrors = [];
  home.on('pageerror', (e) => homeErrors.push(e.message));
  await home.goto(url + '?world=Garden');
  const tree = home.locator('.garden canvas');
  await tree.waitFor();
  assert.equal(await home.locator('.view-picker').count(), 0);
  const sample = () => tree.evaluate((node) => node.toDataURL('image/jpeg', 0.3));
  await home.waitForTimeout(450);
  const canopyFrame = await sample();
  await home.waitForTimeout(500);
  assert.ok(canopyFrame !== (await sample()), 'wind should change the canopy at rest');
  await home.emulateMedia({ reducedMotion: 'reduce' });
  await home.waitForTimeout(400);
  const still = await sample();
  await home.waitForTimeout(300);
  assert.ok(still === (await sample()));
  assert.equal(await home.locator('.garden-menu').isVisible(), false);
  assert.equal(await home.locator('.top').isVisible(), false);
  await home.locator('.garden .sky-door').click();
  await home.locator('.garden canvas[data-vision="vishnu"]').waitFor();
  await home.mouse.click(1100, 450);
  await home.locator('.garden canvas[data-vision="shiva"]').waitFor();
  await home.mouse.click(1100, 450);
  await home.locator('.garden canvas[data-vision="confluence"]').waitFor();
  await home.mouse.click(100, 450);
  assert.equal(await home.locator('.garden[data-sky-open]').count(), 0);
  await home.keyboard.press('Tab');
  await home.locator('.garden-menu').waitFor();
  await home.keyboard.press('Escape');
  assert.equal(await home.locator('.garden-menu').isVisible(), false);
  await home.mouse.click(10, 160);
  await home.locator('.garden-dock button').first().click();
  await home.locator('.quick-list').waitFor();
  await home.keyboard.press('Escape');
  await home.locator('.garden-arc summary').click();
  await home.locator('.garden-arc button').first().click();
  await home.locator('.history-panel[open]').waitFor();
  await home.locator('.return-scene').click();
  await home.locator('.garden-dock').getByRole('button', { name: 'Goals' }).click();
  assert.equal(await home.locator('.realm-map').evaluate((n) => n.open), true);
  for (const [i, route] of ['life', 'rhythm', 'journal'].entries()) {
    await home.goto(url + '?world=Garden');
    await tree.waitFor();
    await home.mouse.click(10, 160);
    await home.locator('.garden-nav button').nth(i).click();
    await home.locator('html[data-route="' + route + '"]').waitFor();
  }
  assert.deepEqual(homeErrors, []);
  await home.close();
  console.log('Garden passed');
  const tour = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true
  });
  const errors = [];
  tour.on('pageerror', (e) => errors.push(e.message));
  await tour.clock.setFixedTime(new Date('2026-05-10T12:00:00Z'));
  await tour.goto(url + '?view=universe');
  const galaxy = tour.locator('#living-universe dialog');
  await tour.mouse.move(12, 12);
  await tour.locator('#living-universe dialog[data-ready]').waitFor();
  assert.equal(await tour.locator('html').getAttribute('data-universe-open'), '');
  assert.equal(await tour.getByText('Opening your space…').count(), 0);
  assert.equal(await galaxy.locator('#portal').count(), 0);
  assert.equal(await galaxy.locator('#worlds [data-lit]').count(), 3);
  await tour.touchscreen.tap(40, 400);
  await tour.waitForFunction(
    () =>
      document
        .querySelectorAll('#living-universe')
        .item(0)
        ?.shadowRoot?.querySelectorAll('#worlds [data-lit]').length === 3
  );
  await galaxy.locator('#zen').tap();
  assert.equal(await galaxy.locator('#worlds').isVisible(), false);
  await tour.touchscreen.tap(40, 400);
  await galaxy.locator('#quick').tap();
  const links = galaxy.locator('#routes a');
  assert.equal(await links.count(), 3);
  assert.equal(await galaxy.locator('a[target="_blank"]:not(#fact)').count(), 0);
  assert.equal(await links.nth(2).getAttribute('target'), '_self');
  assert.equal(
    await links.nth(2).getAttribute('href'),
    'https://finora-living-world.hello-ishavipanda.workers.dev/'
  );
  await links.first().tap();
  await galaxy.waitFor({ state: 'hidden' });
  await tour.locator('.continuum-canvas').waitFor();
  const expandToday = tour.locator('.sanctuary-explore-btn');
  await expandToday.tap();
  assert.equal(await tour.locator('.arc-bead').count(), 5);
  assert.equal(await tour.evaluate(() => document.documentElement.scrollWidth), 390);
  await tour.locator('.continuum-cta').tap();
  await tour.locator('.quick-list').waitFor();
  await tour.keyboard.press('Escape');
  await tour.touchscreen.tap(8, 160);
  if ((await expandToday.getAttribute('aria-expanded')) === 'false') await expandToday.tap();
  await tour.locator('.arc-bead').filter({ hasText: 'Galaxy' }).tap();
  await galaxy.locator('#rewind').tap();
  await galaxy.locator('#star').tap();
  const range = galaxy.locator('#date');
  const end = await range.inputValue();
  assert.match(await galaxy.locator('#day').innerText(), /memory/);
  assert.ok(await galaxy.locator('#star').isDisabled());
  assert.equal(await galaxy.locator('#play').innerText(), 'Today');
  assert.match(await galaxy.locator('#threads').getAttribute('href'), /\?intent=threads$/);
  await range.press('Home');
  assert.match(await galaxy.locator('#day').innerText(), /No marks/);
  await galaxy.locator('#habit').tap();
  await galaxy.locator('#later').tap();
  assert.equal(await range.inputValue(), end);
  assert.doesNotMatch(await galaxy.locator('#day').innerText(), /habit/);
  assert.match(await galaxy.locator('#summary').innerText(), /Habit 1 · Memory 1/);
  await galaxy.locator('#earlier').tap();
  assert.equal(await range.inputValue(), '0');
  await galaxy.locator('#undo').tap();
  assert.equal(await galaxy.locator('#timeline circle').count(), 1);
  assert.ok(
    await galaxy.locator('#album').evaluate((node) => node.scrollWidth <= node.clientWidth)
  );
  await galaxy.locator('#open-day').tap();
  await galaxy.waitFor({ state: 'hidden' });
  await tour.locator('main[data-day="2026-01-01"]').waitFor();
  assert.equal(tour.url(), url + '/?view=universe');
  if ((await expandToday.getAttribute('aria-expanded')) === 'false') await expandToday.tap();
  await tour.locator('.arc-bead').filter({ hasText: 'Galaxy' }).tap();
  await galaxy.locator('#close').tap();
  await galaxy.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  await tour.close();

  for (const width of [320, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '?view=today&world=Canopy');
    await page.locator('.coverage-orbit').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.living-sky, .living-horizon, .universe-stage').count(), 0);
    assert.equal(await page.locator('.realm-map').getAttribute('open'), null);
    await page.locator('.journey-canvas').waitFor();
    await page.locator('.heartwood').first().waitFor();
    assert.equal(
      await page.locator('.day-story').evaluate((node) => getComputedStyle(node).opacity),
      '0'
    );
    await page.mouse.click(8, 160);
    assert.equal(
      await page.locator('.day-story').evaluate((node) => getComputedStyle(node).opacity),
      '1'
    );
    assert.equal(await page.locator('.light-lens').isVisible(), false);
    assert.equal(await page.locator('#primary-navigation').isVisible(), false);
    assert.equal(await page.locator('.review details[open]').count(), 0);
    const chooseWorld = async (name) => {
      await page.locator('.view-picker summary').click();
      await page.getByRole('button', { name, exact: true }).click();
    };
    if (width === 390 || width === 1440) {
      assert.equal(await page.locator('html').getAttribute('data-world'), 'Canopy');
      await chooseWorld('Horizon');
      assert.ok(
        await page
          .locator('.landmark')
          .evaluateAll((nodes) => nodes.every((n) => Number.isFinite(parseFloat(n.style.left))))
      );
      assert.equal(await page.locator('html').getAttribute('data-world'), 'Horizon');
      await chooseWorld('Canopy');
      assert.equal(await page.locator('html').getAttribute('data-world'), 'Canopy');
      await page.reload();
      await page.locator('.heartwood').first().waitFor();
      await page.keyboard.press('Tab');
      await page.locator('.heartwood').first().waitFor();
      assert.equal(await page.locator('html').getAttribute('data-world'), 'Canopy');
      assert.equal(await page.locator('html').getAttribute('data-entering'), 'false');
      const persistent = await page.locator('.home-sky canvas').elementHandle();
      const datePicker = page.getByRole('button', { name: 'Date', exact: true });
      await datePicker.click();
      await page.locator('.date-pill').nth(2).click();
      await page.locator('.scope-label').getByText('Selected date').waitFor();
      assert.ok(await persistent.evaluate((node) => node.isConnected));
      await page.locator('.scopebar button').click();
      await page.locator('.scope-label').getByText('Current day').waitFor();
      await datePicker.click();
      assert.ok(await persistent.evaluate((node) => node.isConnected));
      assert.equal(await page.locator('.knot:visible,.domain-choice').count(), 0);
      await chooseWorld('Orbit');
      const light = page.locator('.knot').nth(1);
      // Move into the orbit before waiting for a stationary click target.
      const bounds = await light.boundingBox();
      assert.ok(bounds);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await light.click();
      assert.equal(
        await page.locator('.domain-choice').nth(1).getAttribute('aria-pressed'),
        'true'
      );
      await chooseWorld('Weave');
      const sky = await page.locator('.home-sky canvas').elementHandle();
      await page.locator('.nav-toggle').click();
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.locator('.explore').click();
      await page.locator('.breath-guide:visible').waitFor();
      assert.equal(await page.locator('.knot:visible,.domain-choice').count(), 0);
      await page.locator('.explore').click();
      assert.ok(await sky.evaluate((node) => node.isConnected));
      await page.locator('[data-vision="vishnu"]').waitFor();
      await page.locator('.vision-center').click();
      await page.locator('[data-vision="shiva"]').waitFor();
      await page.locator('.vision-center').click();
      await page.locator('[data-vision="confluence"]').waitFor();
      assert.equal(
        await page.locator('.view-picker button').nth(3).getAttribute('aria-pressed'),
        'true'
      );
      await chooseWorld('Orbit');
      await page.locator('.explore').click();
      assert.equal(
        await page.locator('.domain-choice').nth(1).getAttribute('aria-pressed'),
        'true'
      );
      await page.locator('.to-history').last().click();
      await page.waitForFunction(
        () => document.querySelector('.passage').getBoundingClientRect().top < 85
      );
      assert.equal(
        await page.locator('.passage select option:checked').textContent(),
        await page.locator('.journey-record span').last().textContent()
      );
      await page.locator('.week-line button').first().waitFor();
      assert.equal(await page.locator('.week-line button').count(), 7);
      const current = await page.locator('.passage h2').textContent();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.locator('.week-line button[aria-current=true]:last-child').waitFor();
      assert.notEqual(await page.locator('.passage h2').textContent(), current);
      await page.getByRole('button', { name: 'Plan a next step' }).click();
      assert.match(await page.locator('dialog textarea').inputValue(), /^Make time for /);
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: 'Quick Add' }).click();
      await page.locator('dialog input[type=search]').fill('Reading 0 min');
      await page.locator('dialog input[type=search]').press('Enter');
      assert.equal(await page.locator('dialog input[type=number]').inputValue(), '0');
      await page.keyboard.press('Escape');
    }
    if ((await page.locator('html').getAttribute('data-world')) !== 'Orbit')
      await chooseWorld('Orbit');
    if (await page.locator('.light-lens').isVisible()) await page.locator('.leave-light').click();
    await page.locator('.explore').click();
    assert.ok((await page.locator('.journey-record').count()) > 0);
    await page.locator('.domain-choice').first().click();
    await page.locator('.inspect-sources').click();
    await page.locator('.history-panel[open] .record').first().waitFor();
    await page.locator('.return-scene').click();
    await page.locator('.leave-light').click();
    assert.equal(await page.locator('.scopebar').isVisible(), false);
    assert.equal(
      await page.locator('#primary-navigation').getByRole('button', { name: 'Settings' }).count(),
      0
    );
    const noOverflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    assert.equal(await noOverflow(), true, 'Today overflow at ' + width);
    await page.getByRole('button', { name: 'Date', exact: true }).click();
    assert.equal(await page.locator('.scopebar').isVisible(), true);
    await page.getByRole('button', { name: 'Date', exact: true }).click();
    assert.equal(await page.locator('.scopebar').isVisible(), false);
    if (width === 390 || width === 1024) {
      const shot = await page.screenshot({ type: 'jpeg', quality: 55 });
      console.log('VISUAL_BEGIN ' + width + ' quiet');
      for (const chunk of shot.toString('base64').match(/.{1,6000}/g) || []) console.log(chunk);
      console.log('VISUAL_END ' + width);
    }
    await page.getByText('Daily observations', { exact: true }).click();
    await page.locator('.overview summary').click();
    const lens = page.locator('.next-action');
    await lens.getByRole('button', { name: 'Begin', exact: true }).click();
    await lens.getByText('Do the action away from the screen. Return when ready.').waitFor();
    await lens.getByRole('button', { name: 'Mark completed' }).click();
    await lens.getByRole('heading', { name: 'Plan a quiet family evening' }).waitFor();
    await page.getByText('Saved.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    if (width === 390) {
      const query = page.locator('dialog input[type=search]');
      await query.fill('read 20 minutes');
      await page.locator('.draft-link').click();
      assert.equal(await page.locator('dialog textarea').inputValue(), 'read 20 minutes');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
    }
    await page.locator('dialog input[type=search]').fill('Reading');
    await page.locator('dialog .result').first().click();
    await page.locator('dialog input[type=number]').fill('12');
    await page.getByRole('button', { name: 'Save observation' }).click();
    await page.locator(':light(dialog)').waitFor({ state: 'hidden' });
    await page.getByText('Saved.', { exact: true }).waitFor();
    if (width === 390) {
      await page.keyboard.press('Control+k');
      await page.locator('dialog input[type=search]').fill('Movement');
      await page.locator('dialog .result').filter({ hasText: 'View history' }).click();
      assert.equal(
        await page
          .locator('.rhythm-pills[aria-label="Activity"] [aria-pressed="true"]')
          .textContent(),
        'Movement'
      );
    } else {
      await page.locator('.nav-toggle').click();
      await page
        .locator('#primary-navigation')
        .getByRole('button', { name: 'Life Patterns' })
        .click();
    }
    await page.locator('.evidence-map').waitFor();
    const timeline = page.getByLabel('Travel through recorded dates');
    await timeline.fill('0');
    const firstDate = await timeline.getAttribute('aria-valuetext');
    await timeline.fill('6');
    assert.notEqual(await timeline.getAttribute('aria-valuetext'), firstDate);
    await page.getByRole('button', { name: 'Scroll through time' }).click();
    assert.equal(await page.locator('.journey-track').getAttribute('data-travel'), 'true');
    await timeline.fill('6');
    assert.equal(await timeline.inputValue(), '6');
    await page.getByRole('button', { name: 'Exit scroll journey' }).click();
    if (width === 390 || width === 1024) {
      const shot = await page.locator('.journey').screenshot({ type: 'jpeg', quality: 70 });
      console.log('VISUAL_BEGIN ' + width + ' journey');
      for (const chunk of shot.toString('base64').match(/.{1,6000}/g) || []) console.log(chunk);
      console.log('VISUAL_END ' + width);
    }
    assert.equal(await noOverflow(), true, 'Life Patterns overflow at ' + width);
    await page.getByRole('button', { name: 'Plan one adjustment' }).click();
    await page.locator(':light(dialog)').waitFor();
    await page.keyboard.press('Escape');
    await page.locator(':light(dialog)').waitFor({ state: 'hidden' });
    await page.locator('.evidence-day').last().click();
    const trace = page.locator('.history-panel[open]');
    await trace.waitFor();
    assert.match(await trace.locator('option:checked').textContent(), /\d{4}-\d{2}-\d{2}/);
    await trace.getByText('Back to Life Patterns').click();
    await page.locator('.evidence-day').last().click();
    await page.locator('.coverage-orbit').waitFor({ state: 'attached' });
    await page.locator('.nav-toggle').click();
    await page.locator('#primary-navigation').getByRole('button', { name: 'Life Desk' }).click();
    await page.getByRole('heading', { name: 'Make room for what matters.' }).waitFor();
    await page.locator('#primary-navigation').getByRole('button', { name: 'Journal' }).click();
    await page.getByRole('heading', { name: 'A quiet space for reflection.' }).waitFor();
    await page.getByRole('button', { name: 'One week earlier' }).click();
    await page.locator('.memory .eyebrow').waitFor();
    if (width === 390) {
      await page.locator('.tree-guide summary').click();
      await page.getByRole('button', { name: 'Describe my day with AI' }).click();
      assert.equal(await page.locator('dialog textarea').inputValue(), '');
      await page.keyboard.press('Escape');
      for (const [choice, prompt] of [
        ['MISSED_CONFIRMED', 'What would make'],
        ['COMPLETED', 'Which moment']
      ]) {
        await page.getByRole('button', { name: 'Quick Add' }).click();
        await page.locator('dialog input[type=search]').fill('Evening walk');
        await page.locator('dialog .result').first().click();
        await page
          .getByRole('button', {
            name: choice === 'COMPLETED' ? 'Completed' : 'Missed',
            exact: true
          })
          .click();
        await page.locator('.tree-guide').filter({ hasText: prompt }).waitFor();
        assert.equal(
          await page.getByText(/Evening walk was marked missed/).count(),
          choice === 'MISSED_CONFIRMED' ? 1 : 0
        );
      }
      await page.locator('.feedback').getByRole('button', { name: 'Undo', exact: true }).click();
      await page.getByText(/Evening walk was marked missed/).waitFor();
    }
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Motion: On' }).count(), 0);
    await page.getByRole('button', { name: /Appearance/ }).click();
    await page.getByRole('button', { name: 'Motion: On' }).click();
    assert.equal(await page.locator('html').getAttribute('data-motion'), 'false');
    assert.equal(await page.getByLabel('Living background').count(), 0);
    await page.getByRole('button', { name: '← All settings' }).click();
    assert.equal(await page.getByLabel('Living background').count(), 0);
    if (width >= 1024) {
      const toggle = page.getByRole('button', { name: 'Toggle navigation' });
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      await toggle.click();
    }
    assert.equal(await noOverflow(), true, 'Settings overflow at ' + width);
    assert.deepEqual(errors, [], 'Browser errors at ' + width);
    await page.close();
    console.log('Browser smoke passed at ' + width + 'px');
  }
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await phone.goto(url + '?view=today&world=Orbit');
  const firstLight = phone.locator('.knot').first();
  await firstLight.waitFor();
  await phone.touchscreen.tap(12, 800);
  await phone.getByRole('button', { name: 'Daylight contrast' }).tap();
  await phone.locator('dialog.daylight').waitFor();
  await phone.locator('.quick-list .result').filter({ hasText: 'Reading' }).tap();
  await phone.getByRole('button', { name: '15', exact: true }).tap();
  assert.equal(await phone.locator('.amount-dial input').inputValue(), '15');
  assert.equal(await phone.locator('.entry-options[open]').count(), 0);
  assert.ok((await phone.locator('dialog.compact-sheet').boundingBox()).height < 400);
  await phone.locator('dialog.compact-sheet').getByRole('button', { name: 'Close' }).tap();
  const target = await firstLight.boundingBox();
  assert.ok(target);
  await phone.touchscreen.tap(target.x + target.width / 2, target.y + target.height / 2);
  await phone.locator('.inspect-sources').tap();
  const source = phone.locator('.history-panel .record').first();
  await source.waitFor();
  assert.match(await source.innerText(), /Movement/);
  await phone.goto(url + '?view=today&world=Orbit');
  await phone.locator('.goal-planet').tap();
  await phone.locator('.realm-map[open]').waitFor();
  await phone.locator('.goal-center button').last().tap();
  await phone.locator('.goal-block[data-selected=true] button').first().tap();
  await phone.locator('dialog.compact-sheet[open]').waitFor();
  await phone.goto(url + '?view=today&world=Canopy');
  await phone.emulateMedia({ reducedMotion: 'reduce' });
  await phone.locator('.heartwood').waitFor();
  const registration = () =>
    phone.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const art = rect('.sentinel-art'),
        heart = rect('.heartwood'),
        canvas = rect('.home-sky canvas');
      return [
        art.x + art.width * 0.5 - heart.x - heart.width * 0.5,
        art.y + art.height * 0.55 - heart.y - heart.height * 0.5,
        art.y - canvas.y
      ];
    });
  await phone.waitForTimeout(200);
  const before = await registration();
  assert.ok(Math.abs(before[0]) < 1 && Math.abs(before[1]) < 1);
  await phone.evaluate(() => window.scrollTo({ top: 260, behavior: 'instant' }));
  await phone.waitForTimeout(160);
  assert.ok(await phone.evaluate(() => scrollY > 220));
  const after = await registration();
  assert.ok(after.every((n, i) => Math.abs(n - before[i]) < 1));
  await phone.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await phone.locator('.heartwood').tap();
  await phone.getByLabel('Earlier memory date').fill('2025-10-07');
  await phone.locator('.memory .eyebrow').waitFor();
  await phone.close();
  console.log('Touch navigation from the orbit to a source record passed');
  // Data controls must work even before the browser reports canvas visibility.
  const waiting = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce'
  });
  await waiting.addInitScript(() => {
    window.IntersectionObserver = class {
      observe() {}
      disconnect() {}
    };
  });
  await waiting.goto(url + '?view=today&world=Canopy');
  await waiting.locator('.heartwood').first().waitFor();
  await waiting.mouse.click(8, 160);
  for (const world of ['Horizon', 'Canopy', 'Orbit', 'Weave']) {
    await waiting.locator('.view-picker summary').click();
    await waiting.getByRole('button', { name: world, exact: true }).click();
    assert.equal(
      await waiting.locator('.daily-observations').isVisible(),
      ['Orbit', 'Horizon'].includes(world)
    );
    if (world !== 'Orbit') {
      assert.equal(await waiting.locator('.knot:visible,.domain-choice').count(), 0);
      await waiting
        .locator({ Horizon: '.landmark', Canopy: '.heartwood', Weave: '.vision-center' }[world])
        .first()
        .waitFor();
      continue;
    }
    for (let i = 0; i < 3; i++) {
      if (i > 0) await waiting.locator('.leave-light').click();
      if (i === 2) {
        await waiting.locator('.explore').click();
        await waiting.locator('.domain-choice').nth(i).click();
      } else await waiting.locator('.knot').nth(i).click();
      assert.equal(
        await waiting.locator('.domain-choice').nth(i).getAttribute('aria-pressed'),
        'true'
      );
    }
  }
  await waiting.close();
  console.log('Domain selection with deferred canvas rendering passed');
  // Exercise the generated private HTML with a mock of google.script.run.
  const mock = await previewTransport('2026-12-13')({
    version: '1',
    route: 'today.get',
    input: { day: null }
  });
  mock.data.mode = 'live';
  mock.data.guide = {
    goal: 'Read a chapter this evening',
    why: 'A short chapter fits the time you set aside.',
    action: 'Choose a book from your shelf.',
    ai: false,
    activity: 'READING',
    principles: ['Stay curious']
  };
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript((payload) => {
    const runner = {
      withSuccessHandler(fn) {
        this.success = fn;
        return this;
      },
      withFailureHandler(fn) {
        this.failure = fn;
        return this;
      },
      yutoriRpcJson(request) {
        if (request.route === 'capture.log') {
          (window.writes ??= []).push(request.input);
          this.failure(new Error('lost response'));
          return;
        }
        this.success(window.location.search ? '{invalid' : payload);
      }
    };
    window.google = {
      script: {
        run: runner,
        url: {
          getLocation(cb) {
            cb({ parameter: { view: 'today' } });
          }
        }
      }
    };
  }, JSON.stringify(mock));
  await page.goto(url + '/private');
  await page.locator('.continuum-canvas').waitFor({ state: 'attached' });
  const flow = page.locator('.sanctuary-chip').filter({ hasText: 'Flow' });
  const linksInFlow = page.locator('.flow-links button');
  assert.equal(await page.getByText('PRIVATE · WRITES ON').count(), 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await flow.click();
  const drawer = page.locator('.flow-drawer');
  await drawer.waitFor();
  assert.match(await drawer.innerText(), /Choose a book/);
  assert.equal(await linksInFlow.count(), 2);
  assert.ok(
    await drawer.evaluate(
      (el) =>
        el.getBoundingClientRect().bottom <= innerHeight + 1 &&
        document.documentElement.scrollWidth <= innerWidth
    )
  );
  await linksInFlow.first().click();
  await page.locator('#living-universe dialog').waitFor();
  await page.keyboard.press('Escape');
  await drawer.locator('.orb-pop-close').click();
  await drawer.waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('c');
  await page.locator('.quick-list .result').filter({ hasText: 'Reading' }).click();
  await page.locator('.amount-dial input').fill('17');
  await page.getByRole('button', { name: 'Save observation' }).click();
  const retry = page.getByRole('button', { name: 'Retry same observation' });
  await retry.waitFor();
  assert.ok(await page.locator('.amount-dial input').isDisabled());
  await retry.click();
  await page.waitForFunction(() => window.writes.length === 2);
  const writes = await page.evaluate(() => window.writes);
  assert.equal(writes[0].value, 17);
  assert.ok(writes[0].requestId);
  assert.deepEqual(writes[0], writes[1]);
  // Simulate owner-only data embedded by the Apps Script template.
  for (const fresh of [true, false]) {
    const updatedAt = fresh ? new Date().toISOString().slice(0, 10) : '2001-01-01';
    const links = {
      family: 'https://family.test/exec?launch=1&intent=home#app',
      finora: 'https://user:pass@finance.test/',
      sky: { pulse: { family: { updatedAt, careDueSoon: true } } }
    };
    await page.route(
      url + '/private',
      (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: privateHtml
            .toString()
            .replace(
              'data-links=""',
              () => 'data-links="' + encodeURIComponent(JSON.stringify(links)) + '"'
            )
        }),
      { times: 1 }
    );
    await page.goto(url + '/private');
    await flow.click();
    assert.match(await linksInFlow.first().innerText(), fresh ? /Care soon/i : /GrowingTogether/i);
    assert.equal(
      await page
        .locator('#living-universe')
        .evaluate((host) => host.worldDestination('finora', 'review')),
      ''
    );
    assert.equal(
      await page
        .locator('#living-universe')
        .evaluate((host) => host.worldDestination('family', 'untrusted')),
      ''
    );
    await page.evaluate(() => {
      window.open = (...args) => {
        window.destination = args;
      };
    });
    await linksInFlow.first().click();
    assert.deepEqual(await page.evaluate(() => window.destination), [
      'https://family.test/exec?launch=1&intent=' + (fresh ? 'care' : 'threads') + '#app',
      '_blank',
      'noopener,noreferrer'
    ]);
  }
  await page.goto(url + '/private?invalid=1');
  await page.getByText(/Could not load data \(INVALID_RESPONSE\)/).waitFor();
  await page.getByRole('button', { name: 'Retry connection' }).waitFor();
  await page.close();
  console.log('Private HTML transport success and failure paths passed');
} finally {
  await browser.close();
  server.close();
}
