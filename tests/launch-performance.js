// Alternate local releases on fresh origins and profiles. Measure the first
// usable DOM, independently of load, paint, OS startup or unlocking.
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createMahoraServer } from '../tools/serve.js';
import { blank, add, todayKey } from '../web/model.js';
import { makeKey, seal } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const paths = process.argv.length > 2 ? process.argv.slice(2) : ['web'];
const targets = paths.map(path => ({
  path, server: createMahoraServer(pathToFileURL(resolve(path) + sep),{legacyStyles:true}),
  online: [], offline: [], today: [], month: [], styles: new Set(), initialCells: new Set(),
}));
const data = blank(), today = todayKey();
for (let i = 0; i < 1825; i++) data.days[add(today, -i)] = {
  mood: 'Good', pain: i % 11, note: 'Synthetic ' + i,
  ...(i % 28 >= 23 ? { flow: 'Light' } : {}),
};
const raw = JSON.stringify(await seal(data, await makeKey('synthetic-launch-test')));
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  for (const target of targets) {
    target.server.listen(0, '127.0.0.1');
    await once(target.server, 'listening');
    target.url = 'http://127.0.0.1:' + target.server.address().port + '/';
  }
  for (let visit = 0; visit < 12; visit++) {
    // Alternate order within each language as well as across the sample.
    if (visit % 2 === 0) targets.reverse();
    for (const target of targets) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      try {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(lang => {
          localStorage.setItem('mahora-language', lang);
          const observer = new MutationObserver(() => {
            if (document.querySelector('.startDates button, #unlock input')) {
              window.controlsMs = performance.now();
              observer.disconnect();
            }
          });
          observer.observe(document, { childList: true, subtree: true });
        }, visit % 2 ? 'fa' : 'en');
        await page.goto(target.url);
        await page.waitForSelector('.startDates button');
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        target.online.push(await page.evaluate(() => window.controlsMs));
        target.styles.add(await page.locator('link[rel=stylesheet]').count());
        await page.evaluate(value => localStorage.setItem('mahora-v1', value), raw);
        await context.setOffline(true);
        await page.reload();
        await page.waitForSelector('#unlock input');
        target.offline.push(await page.evaluate(() => window.controlsMs));
        assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), raw);
        await page.fill('#unlock input','synthetic-launch-test');
        await page.click('#unlock .primary');
        await page.waitForSelector('.hero');
        const result = await page.evaluate(async () => {
          const paint = () => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const q = s=>document.querySelector(s);
          q('nav [value=Calendar]').click();
          await paint();
          const start=performance.now();
          q('nav [value=Today]').click();
          const today=performance.now()-start;
          const cells=document.querySelectorAll('.homeDates .date').length;
          await paint();
          const open=performance.now();
          await new Promise((resolve,reject)=>{
            const observer=new MutationObserver(()=>{
              if (!q('.homeDates details[open] .date.today.marked')) return;
              observer.disconnect();
              clearTimeout(timer);
              resolve();
            });
            const timer=setTimeout(()=>{ observer.disconnect(); reject(Error('Missing current entry in expanded month')); },5000);
            observer.observe(q('.homeDates'),{childList:true,attributes:true,subtree:true});
            q('.homeDates summary').click();
          });
          await paint();
          return {today, cells, month:performance.now()-open};
        });
        target.today.push(result.today);
        target.month.push(result.month);
        target.initialCells.add(result.cells);
        assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), raw);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
  }
  function summary(times) {
    assert.ok(times.every(t => Number.isFinite(t) && t > 0));
    times.sort((a, b) => a - b);
    const ms = q => +times[Math.ceil(times.length * q) - 1].toFixed(1);
    return { median: ms(.5), p75: ms(.75), max: ms(1) };
  }
  for (const target of targets) console.log(JSON.stringify({
    path: target.path, profiles: target.online.length, stylesheets:[...target.styles],
    initialDates:[...target.initialCells], todayHandlerMs:summary(target.today), expandMonthMs:summary(target.month),
    firstVisitMs: summary(target.online), offlineLockedMs: summary(target.offline),
  }));
} finally {
  for (const { server } of targets) {
    server.closeAllConnections();
    server.close();
  }
  await browser.close();
}
