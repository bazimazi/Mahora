import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { openVault } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const pass = 'synthetic-only-editor-test';
try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,timezoneId:'Asia/Tehran'});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const tap = selector => page.tap(selector);
    const count = selector => page.locator(selector).count();
    const raw = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
    const checkTopics = async () => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await count('.entryNav button'), 6);
      assert.ok(await page.evaluate(() => {
        const {top,bottom} = document.querySelector('#entry .body').getBoundingClientRect();
        const footer = document.querySelector('#entry .end').getBoundingClientRect().top;
        return [...document.querySelectorAll('.entryNav button')].every(button => {
          const rect = button.getBoundingClientRect();
          return rect.top >= top && rect.bottom <= Math.min(bottom,footer) + 1 &&
            rect.height >= 44 && button.scrollWidth <= button.clientWidth + 1;
        });
      }), 'all six topics fit above the save bar');
    };
    await page.goto('http://127.0.0.1:4173/');
    const today = await page.evaluate(async ({fa,pass}) => {
      await navigator.serviceWorker.ready;
      const { blank, todayKey, add } = await import('./model.js');
      const { makeKey, seal } = await import('./vault.js');
      const data = blank();
      if (fa) {
        data.calendar = 'fa';
        data.saturday = true;
        localStorage.setItem('mahora-language','fa');
      }
      const today = todayKey();
      data.days[today] = {pain:4,symptoms:[],mood:'Good',flow:'Medium',impact:[],note:'PRIVATE TEST',context:'Other change'};
      data.days[add(today,-1)] = {pain:0};
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
      return today;
    },{fa,pass});
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await tap('[data-do=log]');
    const before = await raw();
    await checkTopics();
    assert.equal(await count('.entryNav .filled'),6);
    assert.equal(await count('.entryNav .edited'),0);
    assert.doesNotMatch(await page.innerHTML('.entryNav'), /PRIVATE TEST|Other change/);
    await tap('.entryNav [value=pain]');
    await tap('#pain [value="0"]');
    await tap('.pickAgain');
    await tap('.entryNav [value=mood]');
    await tap('#mood [value=Good]');
    await tap('.pickAgain');
    await checkTopics();
    assert.equal(await count('.entryNav .edited'),2);
    assert.equal(await page.innerText('.entryNav [value=mood] small'),fa?'پاک شده':'Cleared');
    await tap('.reviewEntryButton');
    assert.equal(await count('.answerRow'),2);
    assert.match(await page.innerText('.answerLink[value=pain] .savedReading'),fa?/۴ \/ ۱۰/:/4 \/ 10/);
    assert.doesNotMatch(await page.innerHTML('.checkinRows'),/PRIVATE TEST|Other change/);
    await tap('.reviewScope [value=all]');
    assert.equal(await count('.answerRow'),7);
    assert.doesNotMatch(await page.innerHTML('.checkinRows'),/PRIVATE TEST/);
    await tap('.reviewScope [value=changes]');
    await tap('.answerUndo[value=mood]');
    await tap('.answerUndo[value=pain]');
    assert.equal(await count('.answerRow'),2);
    assert.ok(await page.isDisabled('#checkEntry .end .primary'));
    await tap('.answerUndo[value=pain]');
    assert.equal(await raw(),before);
    await tap('#checkEntry .end .primary');
    await page.waitForSelector('#checkEntry',{state:'detached'});
    const expected = (await openVault(JSON.parse(before),pass)).data.days;
    expected[today].pain = 0;
    assert.deepEqual((await openVault(JSON.parse(await raw()),pass)).data.days,expected);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(fa?'fa':'en','compact picker, scoped review and encrypted offline correction passed');
  }
} finally { await browser.close(); }
