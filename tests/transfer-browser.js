import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { add, blank } from '../web/model.js';
import { makeKey, seal, openVault } from '../web/vault.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const url = 'http://127.0.0.1:4173/';
const appPass = 'synthetic local lock';
const filePass = 'synthetic backup key';
const local = { ...blank(), calendar:'fa', saturday:true, usual:27, days:{
  '2025-03-20': { flow:'Spotting', pain:0, note:'Local only', symptoms:[] },
  '2025-03-19': { mood:'Good', note:'Keep here' },
}};
const imported = { ...blank(), estimates:false, monday:true, days:{
  '2025-03-20': { flow:'Heavy', pain:6, symptoms:['Cramps'], mood:'Low', note:'<img src=x> Backup note' },
  '2025-03-21': { flow:'Medium', pain:0, symptoms:[] },
}};
for (let i = 0; i < 20; i++) imported.days[add('2025-03-18', -i)] = { mood:'Okay' };
const encrypted = JSON.stringify(await seal(local, await makeKey(appPass)));
const file = {
  name:'backup.json', mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify(await seal(imported, await makeKey(filePass)))),
};
const errors = [];
try {
  const context = await browser.newContext({ viewport:{width:390,height:800} });
  context.setDefaultTimeout(7000);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const $ = (s) => page.locator(s);
  const click = (s) => $(s).click();
  const raw = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
  const unlock = async () => {
    await $('#unlock input').fill(appPass);
    await click('#unlock .primary');
    await $('.hero').waitFor();
  };
  const reviewFile = async () => {
    await click('header [data-do=settings]');
    await click('.dataPrefs summary');
    await click('[data-do=restore]');
    await $('#restore [name=file]').setInputFiles(file);
    await $('#restore [name=password]').fill(filePass);
    await click('#restore .primary');
    await $('#backupReview').waitFor();
  };
  const choose = () => click('[data-do=selectImport]');
  await page.goto(url);
  await page.evaluate(async (raw) => {
    await navigator.serviceWorker.ready;
    localStorage.setItem('mahora-v1', raw);
    localStorage.setItem('mahora-screen-v1', JSON.stringify({away:'lock',minutes:5}));
  }, encrypted);
  await context.setOffline(true);
  await page.reload();
  await unlock();
  await reviewFile();
  assert.equal(await $('#unlock').count(), 1);
  assert.equal(await $('[data-do=selectImport]').count(), 0);
  await click('[data-do=compareLocked]');
  await $('#compareLocked input').fill(filePass);
  await click('#compareLocked .primary');
  await $('#compareLocked .error:not(:empty)').waitFor();
  assert.equal(await raw(), encrypted);
  await $('#compareLocked input').fill(appPass);
  await click('#compareLocked .primary');
  await choose();
  await click('[data-pick=missing]');
  await page.evaluate(() => window.dispatchEvent(new Event('mahora-background')));
  await $('#unlock').waitFor();
  assert.equal(await $('#selectImport').count(), 0);
  assert.equal(await raw(), encrypted);
  await page.evaluate(() => localStorage.removeItem('mahora-screen-v1'));
  await page.reload();
  await unlock();
  await reviewFile();
  await choose();
  assert.ok(await $('#selectImport .primary').isDisabled());
  assert.equal(await $('input[data-item]').count(), 12);
  assert.equal(await $('.importList img').count(), 0);
  await click('.importOptions summary');
  await page.selectOption('#importMonth','2025-03-21');
  await click('[data-pick=missing]');
  assert.equal(await $('[data-item]:checked').count(),3);
  assert.match(await $('.importStatus').innerText(), /3 details/);
  await click('[data-pick=clear]');
  await page.selectOption('#importMonth','');
  await click('[data-pick=missing]');
  assert.match(await $('.importStatus').innerText(), /24 details/);
  await $('[data-pick=next]').last().click();
  assert.equal(await $('[data-item]:checked').count(), 12);
  await page.selectOption('#importKind', 'replace');
  assert.equal(await $('[data-item]').count(), 4);
  assert.equal(await $('[data-item]:checked').count(), 0);
  await $('.importRow').filter({hasText:'Heavy'}).locator('input').check();
  await click('#selectImport .primary');
  assert.deepEqual(await $('#applyImport .changes b').allTextContents(), ['22','24','1']);
  assert.equal(await $('#applyImport [type=password]').count(),0);
  await click('#applyImport .primary');
  assert.equal(await raw(), encrypted);
  await click('[data-do=editImport]');
  assert.equal(await $('#importKind').inputValue(),'replace');
  assert.equal(await $('[data-item]:checked').count(),1);
  await click('#selectImport .primary');
  await $('#applyImport [name=replace]').check();
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k,v) {
      if (k === 'mahora-v1') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return write.call(this,k,v);
    };
    window.retry = () => { Storage.prototype.setItem = write; };
  });
  await click('#applyImport .primary');
  await $('#applyImport .error:not(:empty)').waitFor();
  assert.equal(await raw(), encrypted);
  await page.evaluate(() => window.retry());
  await click('#applyImport .primary');
  await $('#applyImport').waitFor({state:'detached'});
  const merged = await raw();
  assert.notEqual(merged,encrypted);
  assert.equal(JSON.parse(merged).salt, JSON.parse(encrypted).salt);
  const { data } = await openVault(JSON.parse(merged),appPass);
  await assert.rejects(openVault(JSON.parse(merged),filePass));
  assert.deepEqual(data, {...local, days:{ ...imported.days, ...local.days,
    '2025-03-20':{...local.days['2025-03-20'], flow:'Heavy', mood:'Low'},
  }});
  await click('footer .language');
  await reviewFile();
  await choose();
  assert.equal(await $('[data-item]').count(),3);
  assert.ok(await $('[data-pick=missing]').innerText().then((s) => /انتخاب/.test(s)));
  assert.ok(await $('[data-pick=missing]').isDisabled());
  assert.ok(await $('#selectImport .primary').isDisabled());
  for (const width of [320,390,768,1200]) {
    await page.setViewportSize({width,height:750});
    assert.ok(await page.evaluate(() => {
      const el = document.querySelector('#selectImport .body');
      return el.scrollWidth <= el.clientWidth + 1 && document.querySelector('dialog').scrollWidth <= innerWidth;
    }));
  }
  await $('[data-item]').first().check();
  await click('#selectImport .primary');
  const other = await context.newPage();
  await other.goto(url);
  const changed = JSON.stringify(await seal({...data, usual:31}, await makeKey(appPass, JSON.parse(merged).salt)));
  await other.evaluate((value) => localStorage.setItem('mahora-v1',value),changed);
  await $('#applyImport').waitFor({ state:'detached' });
  assert.equal(await raw(),changed);
  await other.close();
  await page.evaluate(() => {
    localStorage.removeItem('mahora-language');
    localStorage.setItem('mahora-v1', JSON.stringify({
      version:1, storage:'plain', estimates:true, monday:false, usual:0,
      days:{ '2020-01-01':{note:'protected after merge'} },
    }));
  });
  await page.reload();
  await reviewFile();
  await choose();
  await $('[data-item]').first().check();
  await click('#selectImport .primary');
  await $('#applyImport [name=password]').fill(appPass);
  await $('#applyImport [name=repeat]').fill('not the same password');
  await click('#applyImport .primary');
  await $('#applyImport .error:not(:empty)').waitFor();
  await $('#applyImport [name=repeat]').fill(appPass);
  await click('#applyImport .primary');
  await $('header [data-do=lock]').waitFor();
  const protectedData = (await openVault(JSON.parse(await raw()),appPass)).data;
  assert.equal(protectedData.days['2020-01-01'].note,'protected after merge');
  assert.deepEqual(protectedData.days['2025-03-21'],{flow:'Medium'});
  assert.equal(protectedData.storage,undefined);
  assert.equal(Object.keys(protectedData.days).length,2);
  assert.deepEqual(errors, []);
  console.log('PASS selective offline import, local unlock, lock expiry, conflicts, paging, quota retry, credentials, RTL, concurrent save and new encryption');
} finally {
  await browser.close();
}
