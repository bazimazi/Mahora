// Isolated releases on a subpath. No existing profile or journal is opened.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { webFiles, workerSource } from '../tools/release.js';
import { types } from '../tools/serve.js';
import headers from '../tools/headers.json' with { type: 'json' };
import { blank, todayKey } from '../web/model.js';
import { makeKey, seal } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const current = await webFiles();
const replacement = new Map(current);
replacement.set('index.html', current.get('index.html').toString().replace('<body>', '<body data-updated>'));
replacement.set('sw.js', workerSource(replacement));
let release = current;
const server = createServer((req, res) => {
  const file = req.url.replace(/^\/test\//, '') || 'index.html';
  if (!release.has(file)) return res.writeHead(404).end();
  res.writeHead(200, { ...headers, 'Content-Type': types[file.split('.').pop()] });
  res.end(release.get(file));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const url = origin + '/test/';
const pass = 'synthetic-startup-example';
const journal = blank();
journal.days[todayKey()] = { mood: 'Good', note: 'Private startup fixture' };
const original = JSON.stringify(await seal(journal, await makeKey(pass)));
async function audit(page) {
  if (!process.env.AXE_PATH) return;
  const issues = await page.evaluate(async () => {
    const report = await window.axe.run(document.body, { runOnly: { type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
    return report.violations.map(v => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
  });
  assert.deepEqual(issues, []);
}

// Hold back a real module under each packaged origin to exercise the wait
// state. This is a browser simulation, separate from the native upgrade tests.
async function delayedLaunch(host, fa) {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true });
  if (process.env.AXE_PATH) await page.addInitScript({ path: process.env.AXE_PATH });
  page.setDefaultTimeout(25000);
  const home = 'https://' + host + '/index.html';
  await page.addInitScript(fa => { if (fa) localStorage.setItem('mahora-language', 'fa'); }, fa);
  let releaseModule;
  const held = new Promise(resolve => { releaseModule = resolve; });
  let failure = false, truncated;
  await page.route('**/*', async route => {
    const { hostname, pathname } = new URL(route.request().url());
    const name = pathname.slice(1);
    if (hostname !== host || !current.has(name)) return route.abort();
    if (name === truncated) {
      // A prefix can contain valid rules and still omit an entire screen.
      const content = current.get(name).toString();
      const cut = content.indexOf('--mahora-');
      assert.ok(cut > 0);
      return route.fulfill({ contentType: types.css, body: content.slice(0,content.lastIndexOf('}',cut)+1) });
    }
    if (name === 'views.js') {
      if (failure) return route.abort();
      await held;
    }
    return route.fulfill({ contentType: types[name.split('.').pop()], body: current.get(name) });
  });
  try {
    await page.goto(home, { waitUntil: 'commit' });
    await page.waitForSelector('#startup h1');
    assert.ok(await page.locator('#startActions a').isHidden());
    await page.waitForSelector('#startup.delayed a');
    assert.match(await page.innerText('#startup [role=status]'), fa ? /صبر کنید/ : /wait/);
    assert.ok(await page.locator('#startActions button').isHidden());
    await audit(page);
    releaseModule();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('#startup').count(), 0);
    assert.equal(await page.evaluate(() => performance.getEntriesByName('mahora-controls').length), 1);
    failure = true;
    await page.reload();
    await page.waitForSelector('#startup.delayed a');
    assert.match(await page.innerText('#startup [role=status]'), fa ? /دستگاه/ : /restart your device/);
    assert.ok(await page.locator('#startActions button').isHidden());
    failure = false;
    await page.tap('#startActions a');
    await page.waitForSelector('.hero');
    assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), null);
    for (const name of ['entry.css','style.css']) {
      truncated = name;
      const error = page.waitForEvent('pageerror');
      await page.reload();
      assert.equal((await error).message,'Required Mahora stylesheet unavailable');
      await page.waitForSelector('#startup.delayed a');
      assert.equal(await page.locator('.hero,#unlock').count(),0);
      assert.ok(await page.evaluate(()=>[...document.styleSheets].every(s=>s.cssRules.length>0)));
      truncated = undefined;
      await page.tap('#startActions a');
      await page.waitForSelector('.hero');
    }
    console.log(host, 'PASS delayed startup, automatic continuation, truncated stylesheets and native retry');
  } finally {
    releaseModule();
    await page.close();
  }
}
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
  await Promise.all([delayedLaunch('mahora.local', false), delayedLaunch('appassets.androidplatform.net', true)]);
  for (const fa of [false, true]) {
    release = current;
    const profile = await browser.newContext({
      viewport: { width: 320, height: 256 }, forcedColors: 'active', reducedMotion: 'reduce',
    });
    profile.setDefaultTimeout(25000);
    const page = await profile.newPage();
    if (process.env.AXE_PATH) await page.addInitScript({ path: process.env.AXE_PATH });
    const errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    profile.on('request', req => {
      if (!req.url().startsWith(url) || req.method() !== 'GET' || req.url().includes('?'))
        external.push(req.resourceType());
    });
    const stored = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
    const damage = (file, corrupt = false) => page.evaluate(async ({ file, corrupt }) => {
      const key = (await caches.keys()).find(k => k.startsWith('mahora-shell:'));
      const cache = await caches.open(key);
      if (corrupt) await cache.put(file, new Response('window.badAssetExecuted = true', {
        headers: { 'Content-Type': 'text/javascript' },
      }));
      else if (!await cache.delete(file)) throw Error('Fixture asset missing');
    }, { file, corrupt });
    const checkScreen = async () => {
      await page.waitForSelector('#startActions button:visible');
      assert.equal(await page.locator('#startup').evaluate(el => getComputedStyle(el).direction), fa ? 'rtl' : 'ltr');
      assert.equal(await page.locator('#unlock,.hero').count(), 0);
      assert.equal(await stored(), original);
      assert.ok(!(await page.innerText('body')).includes(journal.days[todayKey()].note));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('#startActions a,#startActions button')].every(el => el.offsetHeight >= 44)));
      await audit(page);
    };
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(({ fa, original }) => {
      localStorage.setItem('mahora-language', fa ? 'fa' : 'en');
      localStorage.setItem('mahora-v1', original);
    }, { fa, original });
    await damage('language.js', true);
    await profile.setOffline(true);
    await page.reload();
    await checkScreen();
    assert.equal(await page.evaluate(() => !!window.badAssetExecuted), false);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'A');
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#startActions button:focus').count());
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /Repair failed|ترمیم انجام نشد/.test(document.body.innerText));
    assert.equal(await stored(), original);
    assert.ok(await page.locator('#startActions button:focus').count());
    await profile.setOffline(false);
    await page.keyboard.press('Enter');
    await page.waitForSelector('#unlock');
    assert.equal(await stored(), original);
    await profile.setOffline(true);
    await page.reload();
    await page.waitForSelector('#unlock');
    await damage('entry.css');
    await page.reload();
    await checkScreen();
    assert.deepEqual(errors.splice(0), ['Required Mahora stylesheet unavailable']);
    await profile.setOffline(false);
    await page.click('#startActions a');
    await page.waitForSelector('#unlock');
    await profile.setOffline(true);
    await page.reload();
    await page.waitForSelector('#unlock');
    await damage('index.html');
    await page.reload();
    assert.ok((await page.innerText('main')).includes('Reconnect'));
    await audit(page);
    assert.equal(await page.locator('main [lang=fa] a').count(), 1);
    assert.equal(await stored(), original);
    await profile.setOffline(false);
    await page.locator('main a').nth(fa ? 1 : 0).click();
    await page.waitForSelector('#unlock');
    await profile.setOffline(true);
    const other = await profile.newPage();
    await other.goto(url);
    await other.fill('#unlock input', pass);
    await other.click('#unlock .primary');
    await other.click('[data-do=log]');
    await other.click('.entryModes [value=all]');
    await other.fill('textarea', 'An unfinished edit');
    await damage('app.js');
    await page.reload();
    await checkScreen();
    release = replacement;
    await profile.setOffline(false);
    await page.click('#startActions button');
    await page.waitForFunction(() => /Apply update|اعمال به‌روزرسانی/.test(document.body.innerText));
    await page.click('#startActions button');
    await page.waitForFunction(() => /other Mahora tabs|زبانه‌های دیگر/.test(document.body.innerText));
    assert.equal(await other.inputValue('textarea'), 'An unfinished edit');
    await other.close();
    await profile.setOffline(true);
    await page.click('#startActions button');
    await page.waitForSelector('body[data-updated] #unlock');
    assert.equal(await stored(), original);
    await page.fill('#unlock input', pass);
    await page.click('#unlock .primary');
    await page.click('[data-do=log]');
    await page.click('.entryModes [value=all]');
    assert.equal(await page.inputValue('textarea'), journal.days[todayKey()].note);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await profile.close();
    console.log(fa ? 'fa' : 'en', 'PASS startup repair, damaged script, missing stylesheet and document, keyboard, guarded offline upgrade and exact encrypted journal');
  }
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
