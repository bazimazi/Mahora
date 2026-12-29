import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const pass = 'synthetic-draft-test';
const url = 'http://127.0.0.1:4173/';
try {
  const profile = await browser.newContext({viewport:{width:390,height:790}});
  profile.setDefaultTimeout(12000);
  const errors = [];
  profile.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  const page = await profile.newPage();
  const $ = s => page.locator(s);
  const click = s => $(s).click();
  const open = async () => {
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
  };
  const closed = () => $('dialog').waitFor({state:'hidden'});
  const escape = () => page.keyboard.press('Escape');
  const note = text => page.fill('#entry textarea', text);
  const date = () => $('#entry [name=date]').inputValue();
  // Saving temporarily restores the original editor while the vault write is pending.
  const opened = d => page.waitForFunction(expected =>
    document.querySelector('#entry [name=date]')?.value === expected, d);
  const review = () => $('#entryReview').waitFor();
  const save = () => click('[data-do=saveDraft]');
  const discard = () => click('[data-do=discardDraft]');
  const keep = () => click('#entryReview .secondary');
  const openMonth = async () => {
    if (await $('#entry .expandDates[aria-expanded=false]').isVisible()) await click('#entry .expandDates');
  };
  const switchTo = async d => {
    await openMonth();
    await page.fill('#entry [name=date]', d);
  };
  const raw = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
  const read = () => page.evaluate(async pass => {
    const {openVault} = await import('./vault.js');
    return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')), pass)).data.days;
  },pass);
  const unlock = async p => {
    await p.fill('#unlock input',pass);
    await p.click('#unlock .primary');
    await p.waitForSelector('.hero');
  };
  await page.goto(url);
  const [today,yesterday,two] = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const {add,todayKey} = await import('./model.js');
    return [0,-1,-2].map(n => add(todayKey(),n));
  });
  await profile.setOffline(true);
  await page.reload();
  await open();
  await click('#entry [name=pain][value="0"]');
  await click('#entry [name=pain][value="0"]');
  await note('   ');
  await escape();
  await closed();
  await open();
  for (const selector of ['[name=pain][value="0"]','[data-do=none]','[data-do=unaffected]','.mood[value=Good]','[name=flow][value=Light]'])
    await click('#entry '+selector);
  await note('PRIVATE first draft');
  await page.selectOption('#entry [name=context]','Other change');
  await click('#entry .end .secondary');
  await review();
  assert.equal(await $('.draftFields li').count(),7);
  assert.doesNotMatch(await $('#entryReview').innerHTML(),/PRIVATE|Other change|Good|Light/);
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Keep editing');
  assert.equal(await raw(),null);
  await escape();
  assert.equal(await $('textarea').inputValue(),'PRIVATE first draft');
  assert.ok(await page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  }));
  await switchTo(yesterday);
  await review();
  await keep();
  assert.equal(await date(),today);
  assert.equal(await $('textarea').inputValue(),'PRIVATE first draft');
  await switchTo(yesterday);
  await save();
  await $('#privacy').waitFor();
  assert.equal(await raw(),null);
  await escape();
  assert.equal(await date(),today);
  await switchTo(yesterday);
  await save();
  for(const key of ['password','repeat']) await page.fill('#privacy [name='+key+']',pass);
  await click('#privacy .primary');
  await opened(yesterday);
  assert.equal(await date(),yesterday);
  assert.equal(await $('textarea').inputValue(),'');
  assert.equal(await $('#entry [aria-pressed=true]').count(),0);
  assert.deepEqual(await read(),{[today]:{flow:'Light',pain:0,mood:'Good',symptoms:[],impact:[],
    context:'Other change',note:'PRIVATE first draft'}});
  const encrypted = await raw();
  assert.ok(!encrypted.includes('PRIVATE'));
  await note('DELETE THIS DRAFT');
  await switchTo(today);
  await discard();
  assert.equal(await date(),today);
  assert.equal(await $('textarea').inputValue(),'PRIVATE first draft');
  assert.equal(await raw(),encrypted);
  await note('PRIVATE second draft');
  for (let i=0; i<3; i++) {
    await escape();
    await review();
    await escape();
    assert.equal(await $('textarea').inputValue(),'PRIVATE second draft');
  }
  assert.ok(await page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect();
    return document.activeElement.tagName === 'TEXTAREA' && r.top >= 0 && r.bottom <= innerHeight;
  }));
  await click('#entry [data-do=delete]');
  assert.ok(await $('#confirmedDelete .notice').isVisible());
  assert.doesNotMatch(await $('#confirmedDelete').innerHTML(), /PRIVATE/);
  await click('#confirmedDelete .secondary');
  assert.equal(await $('textarea').inputValue(),'PRIVATE second draft');
  assert.ok(await page.evaluate(() => {
    const button = document.activeElement;
    const r = button.getBoundingClientRect();
    return button.dataset.do === 'delete' && r.top >= 0 && r.bottom <= innerHeight;
  }));
  await click('#entry .modalhead button');
  await review();
  const blocked = page.waitForEvent('dialog');
  await page.close({runBeforeUnload:true});
  const prompt = await blocked;
  assert.equal(prompt.type(),'beforeunload');
  await prompt.dismiss();
  await keep();
  assert.equal(await $('textarea').inputValue(),'PRIVATE second draft');
  await page.evaluate(()=>{
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if(key==='mahora-v1'){
        Storage.prototype.setItem=write;
        throw new DOMException('Full','QuotaExceededError');
      }
      return write.call(this,key,value);
    };
  });
  await switchTo(two);
  await save();
  await $('#entry .error [data-do=recoverEdit]').waitFor();
  assert.match(await $('#entry .error').innerText(), /Storage full.*wasn’t saved/);
  assert.equal(await date(),today);
  assert.equal(await raw(),encrypted);
  assert.equal(await $('textarea').inputValue(),'PRIVATE second draft');
  // Hold the normal journal write lock while the retry is in progress.
  await page.evaluate(() => new Promise(ready => {
    navigator.locks.request('mahora-v1', () => new Promise(release => {
      window.releaseDraftTest = release;
      ready();
    }));
  }));
  await escape();
  await save();
  await $('#entry[inert]').waitFor({state:'attached'});
  await escape();
  assert.equal(await raw(),encrypted);
  assert.equal(await $('textarea').inputValue(),'PRIVATE second draft');
  await page.evaluate(() => {window.releaseDraftTest();delete window.releaseDraftTest;});
  await closed();
  assert.equal((await read())[today].note,'PRIVATE second draft');
  await open();
  await click('#entry [name=pain][value="0"]');
  await escape();
  assert.deepEqual(await $('.draftFields li').allTextContents(),['Pain level']);
  await discard();
  await closed();
  assert.equal((await read())[today].pain,0);

  // Changing another record in the same profile must preserve the unanswered prompt.
  const other = await profile.newPage();
  await other.goto(url);
  await unlock(other);
  await open();
  await note('My revised note');
  await switchTo(yesterday);
  await review();
  await other.click('[data-do=log]');
  await other.fill('textarea','A concurrent note');
  await other.click('#entry .primary');
  await $('#entryReview .updateNotice').waitFor();
  await save();
  await $('#resolve').waitFor();
  await click('#resolve [value=mine]');
  await click('#resolve .primary');
  await opened(yesterday);
  assert.equal(await date(),yesterday);
  assert.equal((await read())[today].note,'My revised note');
  await other.close();
  await note('DROP ON LOCK');
  await escape();
  await review();
  await page.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',
    {key:'mahora-lock-now',newValue:'1'})));
  await $('#unlock').waitFor();
  assert.equal(await $('#entryReview,textarea').count(),0);
  await unlock(page);
  assert.ok(!(await read())[yesterday]);

  // A Solar Hijri selection must return to the original day if canceled.
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await page.selectOption('#settings [name=calendar]','fa');
  await click('#settings .primary');
  await closed();
  await click('footer .language');
  await open();
  await note('PRIVATE فارسی');
  const beforePicker = await raw();
  assert.equal(await $('#entry .dateParts option').count(),0);
  for (const dismiss of ['escape','back','collapse']) {
    await openMonth();
    await click('#entry .dateButton');
    assert.equal(await $('#entry .dateButton').getAttribute('aria-expanded'),'true');
    assert.ok(await $('#entry [data-part=year]:focus').count());
    await page.selectOption('#entry [data-part=year]','1403');
    if (dismiss==='escape') await escape();
    else if (dismiss==='back') await page.evaluate(()=>window.dispatchEvent(new Event('mahora-back')));
    else await click('#entry .expandDates');
    if (dismiss!=='collapse') assert.ok(await $('#entry .dateButton:focus').count());
    assert.equal(await $('#entry .dateParts option').count(),0);
    assert.equal(await $('#entry .dateButton').getAttribute('aria-expanded'),'false');
    assert.equal(await date(),today);
    assert.equal(await $('#entry textarea').inputValue(),'PRIVATE فارسی');
    assert.equal(await raw(),beforePicker);
  }
  await page.setViewportSize({width:1024,height:740});
  await click('#entry .dateButton');
  await page.selectOption('#entry [data-part=year]','1404');
  await page.setViewportSize({width:390,height:790});
  assert.ok(await $('#entry .picker').isVisible());
  assert.equal(await $('#entry [data-part=year]').inputValue(),'1404');
  await click('#entry .expandDates');
  await click('#entry [data-do=checkEntry]');
  await $('#checkEntry').waitFor();
  await escape();
  await opened(today);
  const pickDate = async () => {
    await openMonth();
    await click('#entry .dateButton');
    for (const [part,value] of Object.entries({year:'1404',month:'1',day:'1'}))
      await page.selectOption('#entry [data-part='+part+']',value);
    await click('#entry [data-do=applyDate]');
    await review();
  };
  await pickDate();
  assert.doesNotMatch(await $('#entryReview').innerText(),/PRIVATE|Save|Keep editing|Discard/);
  assert.match(await $('.draftTarget').innerText(),/فروردین/);
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:695});
    assert.ok(await $('#entryReview .body').evaluate(el=>el.scrollWidth<=el.clientWidth));
  }
  await keep();
  assert.equal(await date(),today);
  assert.equal(await $('textarea').inputValue(),'PRIVATE فارسی');
  await pickDate();
  await save();
  await opened('2025-03-21');
  assert.equal(await date(),'2025-03-21');
  assert.equal((await read())[today].note,'PRIVATE فارسی');
  await escape();
  await closed();
  assert.deepEqual(errors,[]);
  console.log('PASS offline draft review, first save, dates, canceled deletion, unload, retry, conflict, lock and Persian');
} finally { await browser.close(); }

