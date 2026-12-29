import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { webFiles, workerSource } from '../tools/release.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const files = await webFiles();
function fixture(label) {
  const assets = new Map(files);
  assets.set(
    'index.html',
    files.get('index.html').toString().replace('<body>', `<body data-release="${label}">`),
  );
  assets.set('sw.js', workerSource(assets));
  return assets;
}
const original = fixture('initial'),
  next = fixture('next');
let deployed = original,
  corrupt = false;
const types = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  png: 'image/png',
  woff2: 'font/woff2',
  webmanifest: 'application/manifest+json',
};
const server = createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\/tracker\//, '') || 'index.html';
  if (!deployed.has(name)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': types[name.split('.').pop()] || 'text/plain',
    'Cache-Control': 'no-store',
  });
  res.end(corrupt && name === 'icons.js' ? 'Mismatched response' : deployed.get(name));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/tracker/`;
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
  const profile = await browser.newContext({ viewport: { width: 320, height: 770 } });
  profile.setDefaultTimeout(15000);
  await profile.addInitScript(() => {
    if (!navigator.storage) return;
    window.persistRequests = 0;
    Object.defineProperties(navigator.storage, {
      persisted: { value: async () => false },
      persist: { value: async () => ++window.persistRequests > 1 },
    });
  });
  const page = await profile.newPage();
  const errors = [];
  profile.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (s) => page.click(s);
  const waitText = (id, s) =>
    page.waitForFunction(([id, s]) => document.getElementById(id)?.textContent.includes(s), [id, s]);
  const stored = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
  const open = async () => {
    await click('header [data-do=settings]');
    await click('.storageRow');
  };
  const pass = 'Synthetic offline example';
  const unlock = async (tab) => {
    await tab.fill('#unlock [name=password]', pass);
    await tab.click('#unlock .primary');
    await tab.waitForSelector('.hero');
    assert.equal(await tab.locator('.mood[value=Good]').getAttribute('aria-pressed'), 'true');
  };
  await page.goto(url);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await click('.mood[value=Good]');
  await page.fill('#privacy [name=password]', pass);
  await page.fill('#privacy [name=repeat]', pass);
  await click('#privacy .primary');
  await page.waitForSelector('header [data-do=lock]');
  const record = await stored();
  await open();
  await waitText('offlineState', 'Available offline');
  assert.equal(await page.evaluate(() => window.persistRequests), 0);
  await click('#keepStorage');
  await waitText('storageState', 'did not grant');
  await click('#keepStorage');
  await waitText('storageState', 'granted');
  await click('#checkUpdate');
  await waitText('updateState', 'latest version');
  await click('#appStorage .modalhead button');
  await click('.cyclePrefs summary');
  await page.fill('#settings [name=usual]', '31');
  await page.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.startsWith('mahora-shell:'));
    const cache = await caches.open(key);
    await cache.delete('dawn.jpg');
    await caches.open('other-app');
  });
  await click('.storageRow');
  await waitText('offlineState', 'missing');
  corrupt = true;
  await click('#repairFiles');
  await waitText('offlineState', 'Repair failed');
  assert.equal(await stored(), record);
  corrupt = false;
  await click('#repairFiles');
  await waitText('offlineState', 'Available offline');
  await click('#appStorage .modalhead button');
  assert.equal(await page.inputValue('#settings [name=usual]'), '31');
  await click('#settings .modalhead button');
  await click('[data-do=discardSettings]');
  // An incomplete deployment must leave the current release usable without a network.
  deployed = next;
  corrupt = true;
  await open();
  await click('#checkUpdate');
  await waitText('updateState', 'Could not check');
  assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), false);
  await profile.setOffline(true);
  await page.reload();
  await unlock(page);
  assert.equal(await page.getAttribute('body', 'data-release'), 'initial');
  assert.equal(await stored(), record);
  const other = await profile.newPage();
  await other.goto(url);
  await unlock(other);
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await page.selectOption('#settings [name=weekStart]', 'Monday');
  await click('.storageRow');
  await other.click('header [data-do=settings]');
  await other.click('.cyclePrefs summary');
  await other.selectOption('#settings [name=weekStart]', 'Saturday');
  await other.click('#settings .primary');
  await other.waitForSelector('#settings', { state: 'detached' });
  await click('#appStorage .modalhead button');
  await page.waitForSelector('#settings .updateNotice');
  assert.equal(await page.inputValue('#settings [name=weekStart]'), 'Monday');
  await click('#settings .primary');
  await page.check('#resolve [value=mine]');
  await click('#resolve .primary');
  await page.waitForSelector('#resolve', { state: 'detached' });
  await other.click('.homeDates summary');
  await other.waitForFunction(() => document.querySelector('.weekday')?.textContent === 'Mo');
  await other.click('[data-do=log]');
  await other.click('.entryModes [value=all]');
  await other.fill('textarea', 'Unfinished note in the other tab');
  // Reconnecting can trigger a browser update check. Keep the current build
  // online until the draft and manual check are ready, or the button can vanish.
  deployed = original;
  corrupt = false;
  await profile.setOffline(false);
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await page.fill('#settings [name=usual]', '32');
  await click('.storageRow');
  await page.waitForSelector('#checkUpdate:enabled');
  deployed = next;
  await click('#checkUpdate');
  await waitText('updateState', 'Save or discard');
  assert.ok(await page.locator('#applyUpdate').isHidden());
  await click('#appStorage .modalhead button');
  assert.equal(await page.inputValue('#settings [name=usual]'), '32');
  await click('#settings .modalhead button');
  await click('[data-do=discardSettings]');
  await click('.releaseAlert');
  await click('#applyUpdate');
  await waitText('updateState', 'other Mahora tabs');
  assert.equal(await other.inputValue('textarea'), 'Unfinished note in the other tab');
  await other.click('#entry .primary');
  await other.waitForSelector('#entry', { state: 'detached' });
  await other.close();
  assert.equal(await page.getAttribute('body', 'data-release'), 'initial');
  assert.ok(await page.locator('#applyUpdate').isVisible());
  const revised = await stored();
  assert.notEqual(revised, record);
  assert.ok(!revised.includes('Unfinished note'));
  await profile.setOffline(true);
  await click('#applyUpdate');
  await page.waitForSelector('body[data-release=next] #unlock');
  assert.equal(await stored(), revised);
  await unlock(page);
  await click('.homeDates summary');
  assert.equal(await page.locator('.weekday').first().textContent(), 'Mo');
  await click('[data-do=log]');
  assert.equal(await page.inputValue('textarea'), 'Unfinished note in the other tab');
  const cachesAfter = await page.evaluate(() => caches.keys());
  assert.equal(cachesAfter.filter((k) => k.startsWith('mahora-shell:')).length, 1);
  assert.ok(cachesAfter.includes('other-app'));
  assert.deepEqual(errors, []);
  console.log(
    'PASS release integrity, missing asset repair, storage permission outcomes, settings drafts, multi-tab guard and offline encrypted upgrade',
  );
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
