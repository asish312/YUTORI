import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { previewTransport } from '../src/preview/entry.mjs';
const html = readFileSync('docs/index.html');
const privateHtml = readFileSync('apps-script/Index.html', 'utf8').replace(
  'data-links=""',
  'data-greeting="Kai" data-view="today" data-links=""'
);
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  res.end(pathname === '/private' ? privateHtml : html);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH
});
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
  await intro.locator('#continue').waitFor();
  await skyPage.locator('#living-universe dialog[data-diving][data-ready]').waitFor();
  assert.equal(await intro.locator('#continue').getAttribute('aria-label'), 'Enter YUTORI');
  assert.equal(await intro.locator('#continue canvas').count(), 0);
  const promptBox = await intro.locator('#continue').boundingBox();
  const atlasBox = await intro.locator('footer').boundingBox();
  assert.ok(promptBox.x > atlasBox.x + atlasBox.width && promptBox.height >= 44);
  const sun = intro.locator('#worlds a[data-id="yutori"]');
  const diameter = await sun.evaluate((a) => a.offsetWidth);
  assert.ok(diameter > 44);
  assert.equal(await intro.locator('#scene').evaluate((c) => getComputedStyle(c).opacity), '1');
  // The solar renderer rests when the full-screen Earth or galaxy covers it.
  const frame = () =>
    intro.locator('#scene').evaluate((c) => {
      const overlay = c.getRootNode().querySelector('#passage');
      return (overlay.hidden ? c : overlay).toDataURL();
    });
  const firstFrame = await frame();
  await skyPage.waitForTimeout(300);
  assert.notEqual(firstFrame, await frame());
  const typed = intro.locator('#continue span');
  const firstLine = await typed.innerText();
  await skyPage.waitForFunction(
    (text) =>
      document.querySelector('#living-universe').shadowRoot.querySelector('#continue span')
        .textContent !== text,
    firstLine,
    { timeout: 6000 }
  );
  await intro.locator('#continue').click();
  await intro.waitFor({ state: 'hidden' });
  assert.equal(
    await skyPage.locator('.sanctuary-hero').evaluate((h) => getComputedStyle(h).opacity),
    '1'
  );
  await skyPage.locator('[data-worlds]').click();
  await intro.locator('#worlds a[data-lit]').first().waitFor();
  assert.equal(await intro.locator('#planets button').count(), 6);
  const surface = intro.locator('[aria-label^="Jupiter"] canvas');
  const firstTurn = await surface.evaluate((c) => c.toDataURL());
  await skyPage.waitForTimeout(320);
  assert.notEqual(await surface.evaluate((c) => c.toDataURL()), firstTurn);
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
  await skyPage.goto(url);
  await intro.locator('#continue').waitFor();
  await skyPage.keyboard.press('Escape');
  await intro.waitFor({ state: 'hidden' });
  await skyPage.emulateMedia({ reducedMotion: 'reduce' });
  await skyPage.goto(url);
  await skyPage.locator('.lotus-heart').waitFor();
  assert.equal(await intro.isVisible(), false);
  await skyPage.emulateMedia({ reducedMotion: 'no-preference' });
  await skyPage.goto(url + '?view=today');
  const replay = skyPage.locator('[data-worlds]');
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
  await sun.press('Enter');
  assert.equal(await intro.isVisible(), false, 'Returning from the map skips entry effects');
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
  await skyPage.getByLabel('Opening on next visit').selectOption('skip');
  await skyPage.getByLabel('Horizon').selectOption('natural');
  await skyPage.getByText('Water, wind and performance').click();
  assert.equal(await skyPage.locator('.wing-colors input').count(), 3);
  await skyPage.getByLabel('Butterfly 3').fill('#aa5500');
  await skyPage.getByLabel('Particles').selectOption('off');
  await skyPage.getByLabel('Rendering').selectOption('high');
  await skyPage.reload();
  await skyPage.waitForFunction(() => document.documentElement.dataset.wings?.endsWith('#aa5500'));
  await skyPage.locator('.settings-category').first().waitFor();
  await skyPage.locator('.nav-link[aria-label="Today"]').click();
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
  await home.goto(url + '?world=Garden&view=today');
  await home.locator('.sanctuary-explore-btn').waitFor();
  assert.equal(await home.locator('html').getAttribute('data-world'), 'Continuum');
  const welcome = home.locator('.welcome-script');
  await welcome.waitFor();
  await home.evaluate(() => document.fonts.ready);
  assert.ok(await home.evaluate(() => document.fonts.check('48px Allura')));
  assert.match(
    await welcome.innerText(),
    /^(Welcome back|Good (morning|afternoon|evening)), Mira$/
  );
  const visitors = await home.locator('.visitors').elementHandle();
  assert.ok(visitors);
  assert.equal(
    await home.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1),
    true
  );
  await home.getByRole('button', { name: 'Guide for this page' }).click();
  await home.locator('.context-guide').waitFor();
  await home.keyboard.press('Escape');
  await home.locator('.guide-count').click();
  await home.locator('.realm-map[open]').waitFor();
  await home.locator('.review-back').click();
  await home.locator('.lotus-heart').click();
  await home.locator('.practice[open]').waitFor();
  await home.locator('.replay-guide').click();
  await home.locator('.practice .guide-visible').waitFor();
  await home.getByText('Demo guidance', { exact: true }).waitFor();
  assert.equal(await home.locator('.practice .ai-ask-btn[aria-label]').count(), 1);
  for (const label of ['Journey', 'Life Desk', 'Patterns', 'Journal', 'Today']) {
    await home.locator('.nav-link[aria-label="' + label + '"]').click();
    await home.locator('.nav-link[aria-current=page]').filter({ hasText: label }).waitFor();
    assert.ok(await visitors.evaluate((node) => node === document.querySelector('.visitors')));
    assert.equal(await home.locator('.warp-portal').count(), 0);
  }
  assert.equal(await home.locator('.welcome-script.is-arriving').count(), 0);
  assert.deepEqual(homeErrors, []);
  await home.close();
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
    'https://finora.hello-ishavipanda.workers.dev/'
  );
  await links.first().tap();
  await galaxy.waitFor({ state: 'hidden' });
  await tour.locator('.continuum-canvas').waitFor();
  const expandToday = tour.locator('.sanctuary-explore-btn');
  await expandToday.tap();
  assert.equal(await tour.locator('.arc-bead, .day-log').count(), 0);
  assert.equal(await tour.evaluate(() => document.documentElement.scrollWidth), 390);
  await tour.locator('.continuum-cta').tap();
  await tour.locator('.quick-list').waitFor();
  await tour.keyboard.press('Escape');
  await tour.touchscreen.tap(8, 160);
  if ((await expandToday.getAttribute('aria-expanded')) === 'false') await expandToday.tap();
  await tour.locator('[data-worlds]').tap();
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
  await tour.locator('[data-worlds]').tap();
  await galaxy.locator('#close').tap();
  await galaxy.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  await tour.close();

  for (const width of [320, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      viewport: { width, height: 900 }
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '?view=today&world=Canopy');
    assert.equal(await page.locator('#living-universe img[data-texture]').count(), 14);
    await page.locator('.coverage-orbit').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.living-sky, .living-horizon, .universe-stage').count(), 0);
    assert.equal(await page.locator('.realm-map').getAttribute('open'), null);
    assert.equal(await page.locator('html').getAttribute('data-world'), 'Continuum');
    // Calendar used to push Today down while its dates stayed behind the fixed canvas.
    const dateTool = page.getByRole('button', { name: 'Date', exact: true });
    const searchTool = page.getByRole('button', { name: 'Search', exact: true });
    const layout = () =>
      page.evaluate(() => [
        document.documentElement.scrollHeight,
        document.querySelector('.sanctuary-hero').getBoundingClientRect().top
      ]);
    const initial = await layout();
    await searchTool.click();
    await page.locator('.tool-panel input[type=search]').fill('Reading');
    await dateTool.click();
    assert.equal(await searchTool.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.date-pill:visible').count(), 7);
    assert.deepEqual(await layout(), initial);
    await searchTool.click();
    assert.equal(await dateTool.getAttribute('aria-expanded'), 'false');
    await dateTool.click();
    const original = await page.locator('.scopebar input').inputValue();
    await page.locator('.date-pill').nth(2).click();
    await page.locator('main:not([data-day="' + original + '"])[data-day]').waitFor();
    await dateTool.click();
    await page.locator('.scopebar button').click();
    await page.locator('main[data-day="' + original + '"]').waitFor();
    await dateTool.click();
    await page.keyboard.press('Escape');
    await page.locator('dialog.tool-panel').waitFor({ state: 'hidden' });
    assert.deepEqual(await layout(), initial);
    await page.locator('.sanctuary-explore-btn').click();
    assert.ok((await page.locator('.sanctuary-orb').count()) > 0);
    await page.locator('.continuum-review').click();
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
    await page.locator('[data-sec=observations]').click();
    await page.locator('.daily-observations .metric').first().waitFor();
    await page.locator('[data-sec=focus]').click();
    const lens = page.locator('.next-action');
    await lens.getByRole('button', { name: 'Begin', exact: true }).click();
    await lens.getByText('Do the action away from the screen. Return when ready.').waitFor();
    await lens.getByRole('button', { name: 'Mark completed' }).click();
    await page.getByText('Saved.', { exact: true }).waitFor();
    await lens.getByRole('heading', { name: 'Plan a quiet family evening' }).waitFor();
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
      await page.locator('#primary-navigation').getByRole('button', { name: 'Patterns' }).click();
    }
    await page.locator('.journey-track').waitFor();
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
    await page.getByRole('button', { name: 'Calendar & review' }).click();
    await page.locator('.evidence-map').waitFor();
    await page.locator('summary').filter({ hasText: 'View daily evidence' }).click();
    await page.locator('.chart .pager button').last().click();
    await page.locator('.chart .pager').filter({ hasText: '8–14' }).waitFor();
    await page.locator('summary').filter({ hasText: 'Weekly review' }).click();
    await page.getByRole('button', { name: 'Plan one adjustment' }).click();
    await page.locator(':light(dialog)').waitFor();
    await page.keyboard.press('Escape');
    await page.locator(':light(dialog)').waitFor({ state: 'hidden' });
    await page.locator('.evidence-day').last().click();
    const trace = page.locator('.history-panel[open]');
    await trace.waitFor();
    assert.match(await trace.locator('option:checked').textContent(), /\d{4}-\d{2}-\d{2}/);
    await trace.getByText('Back to Life Patterns').click();
    await page.getByRole('button', { name: 'Calendar & review' }).click();
    await page.locator('.evidence-day').last().click();
    await page.locator('.coverage-orbit').waitFor({ state: 'attached' });

    await page.locator('#primary-navigation').getByRole('button', { name: 'Life Desk' }).click();
    await page.getByRole('heading', { name: 'Your commitments' }).waitFor();
    await page.locator('#primary-navigation').getByRole('button', { name: 'Journal' }).click();
    await page.getByRole('heading', { name: 'Reflect', exact: true }).waitFor();
    await page.locator('.visitors').waitFor({ state: 'hidden' });
    if (width === 390) {
      await page.getByRole('button', { name: 'Write reflection' }).click();
      await page.locator('.entry-controls textarea').fill('Watched the stars.');
      await page.getByRole('button', { name: 'Save observation' }).click();
      await page.locator('.tree-guide').filter({ hasText: 'Branches lit' }).waitFor();
      await page.locator('.reflection').filter({ hasText: 'Watched the stars.' }).waitFor();
    }
    await page.getByRole('button', { name: 'One week earlier' }).click();
    await page.locator('.memory .eyebrow').waitFor();
    if (width === 390) {
      await page.getByRole('button', { name: 'Reflect with AI' }).click();
      assert.equal(await page.locator('dialog textarea').inputValue(), '');
      await page.keyboard.press('Escape');
      for (const [choice, prompt] of [
        ['MISSED_CONFIRMED', 'What would make'],
        ['COMPLETED', 'What would you add']
      ]) {
        await page.keyboard.press('c');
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
    assert.equal(await page.locator('#primary-navigation .nav-link').count(), 5);
    assert.equal(await noOverflow(), true, 'Settings overflow at ' + width);
    assert.deepEqual(errors, [], 'Browser errors at ' + width);
    await page.close();
    console.log('Browser smoke passed at ' + width + 'px');
  }
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await phone.goto(url + '?view=today&world=Orbit');
  await phone.locator('.lotus-heart').waitFor();
  await phone.locator('.nav-link[aria-label="Life Desk"]').tap();
  await phone
    .getByText(/25 min planned/)
    .first()
    .waitFor();
  await phone.locator('.nav-link[aria-label="Patterns"]').tap();
  await phone.getByText(/Life signals ·/).waitFor();
  assert.equal(await phone.locator('.warp-portal').count(), 0);
  await phone.close();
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
  await waiting.locator('.sanctuary-explore-btn').click();
  await waiting.locator('.sanctuary-orb').first().click();
  await waiting.locator('.orb-popover').first().waitFor();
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
      checkNasaConnection() {
        this.success({
          source: 'NASA_API_TOKEN',
          endpoint: '/planetary/apod',
          status: 200,
          verified: true
        });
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
  assert.match(await page.locator('.welcome-script').textContent(), /, Kai$/);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /Data & Gemini/ }).click();
  await page.getByRole('button', { name: 'Check NASA connection' }).click();
  await page.getByText('NASA_API_TOKEN · /planetary/apod · Verified · HTTP 200').waitFor();
  await page.goto(url + '/private');
  assert.equal(await page.locator('.sanctuary-chip').filter({ hasText: 'Flow' }).count(), 0);
  assert.equal(await page.locator('.flow-drawer').count(), 0);
  assert.equal(await page.getByText('PRIVATE · WRITES ON').count(), 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('.guide-why').click();
  const focusPanel = page.locator('.practice');
  await focusPanel.waitFor();
  assert.match(await focusPanel.innerText(), /Choose a book/);
  assert.ok(
    await focusPanel.evaluate(
      (el) =>
        el.getBoundingClientRect().width <= innerWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth
    )
  );
  assert.equal(
    await page
      .locator('.guide-source')
      .innerText()
      .then((s) => s.toLowerCase()),
    'local guidance'
  );
  assert.equal(await page.locator('.replay-guide').isVisible(), false);
  await page.locator('.review-back').click();
  await focusPanel.waitFor({ state: 'hidden' });
  await page.locator('[data-worlds]').click();
  await page.locator('#living-universe dialog').waitFor();
  await page.keyboard.press('Escape');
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
    assert.match(
      (await page.locator('[data-worlds]').getAttribute('aria-label')) || '',
      fresh ? /Care soon/i : /YUTORI universe/i
    );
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
    assert.equal(
      await page
        .locator('#living-universe')
        .evaluate(
          (host, isFresh) => host.worldDestination('family', isFresh ? 'care' : 'threads'),
          fresh
        ),
      'https://family.test/exec?launch=1&intent=' + (fresh ? 'care' : 'threads') + '#app'
    );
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
