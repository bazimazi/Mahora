// Time only the visible selection and review work after backup authentication.
// By default the fixture uses this release. A previous unpacked web package
// can also provide the original encryption code via MAHORA_BACKUP_CLIENT.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { add, blank } from '../web/model.js';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const client = process.env.MAHORA_BACKUP_CLIENT || 'web';
const { makeKey, seal } = await import(pathToFileURL(resolve(client, 'vault.js')));
const source = blank();
for (let i = 0; i < 1825; i++) {
  source.days[add('2025-12-31', -i)] = { pain: i % 11, mood: 'Good', symptoms: [] };
}
const password = 'sample backup for timing';
const buffer = Buffer.from(JSON.stringify(await seal(source, await makeKey(password))));
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  for (const lang of ['en', 'fa']) {
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async (lang) => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language', lang);
      const { blank } = await import('./model.js');
      const local = blank();
      if (lang === 'fa') local.calendar = 'fa';
      local.days['2019-01-01'] = { note: 'Keep this local note' };
      local.storage = 'plain';
      localStorage.setItem('mahora-v1',JSON.stringify(local));
    }, lang);
    await page.context().setOffline(true);
    await page.reload();
    await page.click('header [data-do=settings]');
    await page.click('.dataPrefs summary');
    await page.click('[data-do=restore]');
    await page.setInputFiles('#restore [name=file]', {name:'old.json',mimeType:'application/json',buffer});
    await page.fill('#restore [name=password]',password);
    await page.click('#restore .primary');
    await page.waitForSelector('[data-do=selectImport]');
    const timing = await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const press = (s) => document.querySelector(s).click();
      press('[data-do=selectImport]');
      await frame();
      press('[data-pick=missing]');
      await frame();
      const times = [], handler = [], idle = [];
      for (let i = 0; i < 12; i++) {
        const idleStart = performance.now();
        await frame();
        idle.push(performance.now() - idleStart);
        const start = performance.now();
        press('#selectImport .primary');
        handler.push(performance.now() - start);
        await frame();
        times.push(performance.now() - start);
        if (document.querySelectorAll('#applyImport .importRow').length !== 12)
          throw Error('Expected one page of twelve details');
        if (i < 11) {
          press('[data-do=editImport]');
          await frame();
        }
      }
      const report = (samples) => {
        samples.sort((a,b) => a-b);
        return { median: Math.round(samples[5]*10)/10, p95: Math.round(samples[11]*10)/10 };
      };
      return { total: report(times), handler: report(handler), idle: report(idle) };
    });
    await page.fill('#applyImport [name=password]',password);
    await page.fill('#applyImport [name=repeat]',password);
    await page.click('#applyImport .primary');
    await page.waitForSelector('header [data-do=lock]');
    const { openVault } = await import('../web/vault.js');
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('mahora-v1')));
    const { data } = await openVault(saved, password);
    assert.deepEqual(data.days, { ...source.days, '2019-01-01': {note:'Keep this local note'} });
    assert.equal(data.calendar, lang === 'fa' ? 'fa' : undefined);
    console.log(browser.version(), lang, '5,475 selected details to review plus two frames, ms', timing);
    await page.close();
  }
} finally {
  await browser.close();
}
