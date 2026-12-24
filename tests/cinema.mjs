import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = 'http://localhost/index.html?view=cinema';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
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
    const layer = map.locator(':scope > canvas');
    const pictures = [];
    for (let i = 0; i < 30; i++) {
      await page.clock.fastForward(1000);
      if ([4, 12, 20, 29].includes(i)) {
        pictures.push(
          await layer.evaluate((canvas) => {
            const ctx = canvas.getContext('2d');
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let count = 0;
            for (let n = 3; n < data.length; n += 4) if (data[n] > 60) count++;
            return (count * 4) / data.length;
          })
        );
      }
    }
    assert.ok(
      pictures[0] > 0 && pictures[1] > pictures[0] && pictures[2] > 0 && pictures[3] < 0.01
    );
    for (let i = 0; i < 4; i++) await page.clock.fastForward(1000);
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
