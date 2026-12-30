// Usage: node orbit/tests/widget-sandbox.cjs http://localhost:3000/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 500 ? 844 : 800 },
    reducedMotion: width < 500 ? 'reduce' : 'no-preference'
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const url = process.argv[2] || 'http://localhost:3000/';
  const click = (selector) => page.locator(selector).click();
  const act = (name, id = '') =>
    click('[data-do="' + name + '"]' + (id === '' ? '' : '[data-i="' + id + '"]'));
  const text = (selector) => page.locator(selector).innerText();
  const close = () => page.keyboard.press('Escape');
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('#plate').naturalWidth > 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.match(await text('#copy'), /Time for a walk/);
  await click('#hero');
  assert.match(await text('#panel'), /Why this/);
  await act('task', 3);
  await act('task', 4);
  await close();
  assert.match(await text('#copy'), /Day complete/);
  await click('#reset');
  const titles = new Set();
  for (let i = 0; i < 4; i++) {
    await act('time', i);
    assert.match(
      await page.locator('#plate').getAttribute('data-plate'),
      new RegExp(['dawn', 'day', 'dusk', 'night'][i])
    );
    titles.add(await text('#copy strong'));
    await act('tab', i);
    assert.ok(await text('#details'));
  }
  await click('#reset');
  assert.equal(titles.size, 4);
  await act('world', 1);
  await click('#hero');
  assert.equal(await page.locator('#spending .week span').count(), 7);
  await act('over');
  assert.match(await text('#copy'), /over budget/);
  assert.match(await text('#deckHead'),/RECENT/);
  await click('#mask');
  assert.doesNotMatch(await text('#main'), /Over budget|Over cap|₹/i);
  await click('#mask');
  await act('world', 2);
  await click('#hero');
  await act('overdue');
  assert.match(await text('#copy'), /overdue/);
  await click('#reset');
  await act('txn', 0);
  await click('#panel [data-do=review]');
  assert.match(await text('#deckHead'), /Reviewed/);
  await click('#sync');
  await act('network', 1);
  await act('refreshRecent');
  assert.match(await text('#toast'),/cached sample/);
  await click('#actions [data-do=water]');
  await click('#actions [data-do=water]');
  assert.equal(await text('#sync'), '1 queued');
  assert.match(await text('#actions'), /Sync pending/);
  await click('#sync');
  await act('network', 0);
  await click('#history');
  assert.match(await text('#panel'), /Saved/);
  await act('delete', 0);
  await close();
  assert.match(await text('#actions'), /1 L left/);
  await click('#sync');
  await act('network', 3);
  await click('#actions [data-do=water]');
  assert.match(await text('#toast'), /Not saved/);
  await click('#reset');
  await click('#actions [data-do=expense]');
  await page.fill('#amt', '250');
  await page.fill('#memo', 'Cafe test');
  await click('#logform .primary');
  await act('refreshRecent');
  assert.match(await text('#toast'),/transactions updated/);
  assert.equal(await page.locator('#details [data-do=txn]').count(),3);
  assert.match(await text('#details [data-i="0"]'),/Cafe test.*18:30/s);
  assert.match(await text('#copy'), /1,030/);
  await click('#actions [data-do=smart]');
  await page.fill('#memo', 'Memory: <b>Evening walk</b>');
  await click('#logform .primary');
  assert.match(await text('#details'), /<b>Evening walk/);
  await click('#mask');
  assert.doesNotMatch(await text('#main'), /Evening walk|Aria|Cafe test|₹|6,420/);
  await click('#toLock');
  await page.selectOption('#casePick', 'offline');
  assert.match(await text('#cueBox'), /Private/);
  await click('#lockPriv');
  assert.match(await text('#cueBox'), /Offline/);
  await click('#toHome');
  await click('#settings');
  await click('#panel [data-do=goals]');
  await page.fill('#stepGoal', '10000');
  await page.fill('#litreGoal', '3');
  await click('#goalsForm button');
  await click('#settings');
  await act('order');
  await act('move', 1);
  await close();
  assert.match(await page.locator('#actions button').first().innerText(), /Expense/);
  await click('#main [data-do=install]');
  assert.match(await text('#panel'), /steps:10000,water:3/);
  assert.match(await text('#panel'), /order:cash-water-memory-capture/);
  const file = await page.request.get(new URL('Orbit.scriptable', url).href);
  assert.equal(file.status(), 200);
  assert.match((await file.json()).script, /function buildCinemaModel/);
  await close();
  await click('#reset');
  for (const i of [0,1,2]) {
    await act('tab',i);
    await click('#deckHead [data-do=map]');
    assert.equal(await page.locator('#details .dayCell').count(),i === 0 ? 31 : 30);
    await page.locator('#details .dayCell').first().click();
    assert.match(await text('#details .mapDay'),/Dec|Nov/);
    await click('#deckHead [data-do=map]');
  }
  await click('#settings');
  await click('#panel [data-do=studio]');
  for (const choice of ['rings','aurora','finora','seasonal']) await click('[data-value='+choice+']');
  assert.match(await text('#sample'), /FINORA/);
  await click('#saveStyle');
  await page.reload();
  assert.match(await text('#copy'), /FINORA/);
  await click('#settings');
  await click('#panel [data-do=studio]');
  assert.equal(await page.locator('[data-value=rings]').getAttribute('aria-pressed'),'true');
  await click('[data-value=discreet]');
  await click('#saveStyle');
  assert.equal(await page.locator('#history').isVisible(),false);
  assert.doesNotMatch(await text('#main'),/Aria|₹|Corner Bakery/);
  assert.equal(await page.locator('#deckHead [data-do=map]').count(),0);
  await act('tab',1);
  await click('#deckHead [data-do=map]');
  assert.equal(await page.locator('.dayCell').count(),30);
  await click('#mask');
  assert.equal(await page.locator('.dayCell').count(),0);
  await click('#reset');
  await page.reload();
  assert.match(await text('#copy'),/Time for a walk/);
  await click('#settings');
  await click('#panel [data-do=studio]');
  await click('[data-value=transparent]');
  await click('#saveStyle');
  await page.reload();
  assert.equal(await page.locator('#phone.clearHome').count(),1);
  await click('#main [data-do=install]');
  assert.equal(((await text('#panel')).match(/background:transparent/g)||[]).length,3);
  await close();
  await click('#settings');
  await click('#panel [data-do=studio]');
  await click('[data-value=blur]');
  await click('#saveStyle');
  await page.reload();
  assert.equal(await page.locator('#phone[data-paper=blur]').count(),1);
  await click('#main [data-do=install]');
  assert.equal(((await text('#panel')).match(/background:blur/g)||[]).length,3);
  await close();
  await click('#settings');
  await click('#panel [data-do=favorites]');
  await click('#actions [data-do=expense]');
  await click('#actions [data-do=cancelQuick]');
  assert.doesNotMatch(await text('#details'),/Tea/);
  await click('#actions [data-do=expense]');
  await click('#actions [data-do=saveQuick]');
  assert.match(await text('#details'),/Tea/);
  await act('tab',3);
  await click('#details [data-do=budget]');
  assert.match(await text('#details'),/Tea/);
  await click('#toLock');
  await page.selectOption('#casePick','dry');
  assert.equal(await text('#meterStat'),'No log');
  await click('#toHome');
  await click('#reset');
  for (const [tab,host] of ['finora-living-world','yutori','growingtogether'].entries()) {
    await act('tab',tab);
    await click('#deckHead [data-do=site]');
    assert.equal(await page.locator('#panel a').getAttribute('href'),'https://'+host+'.hello-ishavipanda.workers.dev/');
    await close();
  }
  await act('tab',1);
  await click('[data-do=doneNow]');
  assert.match(await text('#deckHead'), /4 of 5/);
  await click('#settings');
  await click('#panel [data-do=cardExample]');
  assert.match(await text('#deckHead'), /CARD PAYMENTS/);
  assert.equal(await page.locator('#details .positive').count(),0);
  assert.match(await text('#details'),/Harbor Card.*Summit Bank.*River Credit/s);
  await click('#reset');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Orbit interactions passed at ' + width + 'px');
}

async function checkWallpaper(browser) {
  const script = require('node:fs').readFileSync(require('node:path').join(__dirname,'../Orbit.js'),'utf8');
  const editor = require('node:vm').runInNewContext('('+script.slice(
    script.indexOf('function wallpaperEditor('),script.indexOf('function clearWallpaper('))+')');
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  const errors = [], urls = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if (/^https?:/.test(req.url())) urls.push(req.url())});
  const png = await page.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=800;
    c.height=1740;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#e2a54a';
    ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='navy';
    for(let i=0;i<800;i+=20) ctx.fillRect(i,0,10,1740);
    return c.toDataURL().split(',')[1];
  });
  await page.setContent(editor(png));
  await page.waitForFunction(()=>typeof window.exportCrop==='function');
  const tile = page.locator('#tile2'), rect = await tile.boundingBox();
  await page.mouse.move(rect.x+10,rect.y+10);
  await page.mouse.down();
  await page.mouse.move(rect.x+110,rect.y+10,{steps:4});
  await page.mouse.up();
  assert.ok((await tile.boundingBox()).x>rect.x+40);
  await page.click('#reset');
  assert.equal((await tile.boundingBox()).x,rect.x);
  for (const id of ['shade','scale','blur']) await page.locator('#'+id).press('ArrowRight');
  assert.ok((await tile.boundingBox()).width>rect.width);
  await page.click('#mode');
  const info = await page.evaluate(()=>{
    const variation=mode=>{
      const c=draw(0,mode),data=c.getContext('2d').getImageData(0,20,60,1).data;
      const red=data.filter((_,i)=>i%4===0);
      return Math.max(...red)-Math.min(...red);
    };
    return {
      ok:[0,1,2,3].every(i=>['blur','wallpaper'].every(m=>window.exportCrop(i,m).startsWith('iVBOR'))),
      plain:variation('wallpaper'),soft:variation('blur'),
      square:draw(2,'blur').width,wide:draw(2,'blur',true).width
    };
  });
  assert.ok(info.ok && info.plain>info.soft && info.wide>info.square);
  assert.deepEqual(errors,[]);
  assert.deepEqual(urls,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await checkWallpaper(browser);
    if (process.argv[2] === "--wallpaper") return;
    for (const width of [390, 1280]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
