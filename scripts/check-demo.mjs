// Run with Playwright against a Pages URL or a locally served demo directory.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const url = process.argv[2] || 'https://asish312.github.io/YUTORI/';
const out = process.argv[3];
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 920 },
      timezoneId: 'Asia/Kolkata'
    });
    const failures = [];
    page.on('pageerror', (error) => failures.push(error.message));
    page.on('response', (response) => {
      if (response.url().startsWith(url) && response.status() >= 400)
        failures.push(response.url() + ' ' + response.status());
    });
    async function capture(name) {
      await page.evaluate(() => document.fonts.ready);
      if (out && width === 1440) {
        // Let the entrance transitions and animated charts settle.
        await page.waitForTimeout(1800);
        await page.screenshot({ path: out + '/' + name + '.jpg', quality: 92 });
      }
      console.log(width, name, (await page.locator('body').innerText()).slice(0, 220));
    }
    try {
      const response = await page.goto(width === 1440 ? url : url + '?view=today', {
        waitUntil: 'domcontentloaded'
      });
      if (width === 1440) {
        const intro = page.locator('#living-universe dialog[aria-label="YUTORI universe"]');
        await intro.locator('#continue').click();
        await intro.waitFor({ state: 'hidden' });
      }
      assert.equal(response.status(), 200);
      await page.locator('.sanctuary-explore-btn').waitFor();
      await capture('today');
      for (const label of ['Journey', 'Patterns']) {
        await page
          .locator('.nav-link[aria-label="' + label + '"]:visible')
          .first()
          .click();
        await page
          .locator('.nav-link[aria-current=page]')
          .filter({ hasText: label })
          .first()
          .waitFor();
        await capture(label.toLowerCase());
      }
      assert.deepEqual(failures, []);
    } catch (error) {
      console.error(failures, (await page.locator('body').innerText()).slice(0, 600));
      throw error;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
