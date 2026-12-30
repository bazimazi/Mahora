import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { add } from '../web/model.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({viewport:{width:320,height:700},hasTouch:true,forcedColors:'active',
      reducedMotion:'reduce',timezoneId:'Asia/Tehran'});
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const $ = selector=>page.locator(selector);
    const today = fa ? '2025-03-21' : '2026-01-01';
    const date = n=>add(today,n);
    const pass = 'synthetic-calendar';
    const days = {
      [date(-3)]:{flow:'Light',note:'PRIVATE-CALENDAR'},
      [date(-2)]:{flow:'Spotting'},
      [date(-1)]:{pain:0},
      [today]:{flow:'Period',pain:0},
    };
    await page.clock.install({time:new Date(today+'T12:00:00+03:30')});
    await page.goto('http://127.0.0.1:4173/');
    const original = await page.evaluate(async ({fa,days,pass})=>{
      await navigator.serviceWorker.ready;
      const { blank } = await import('./model.js');
      const { makeKey,seal } = await import('./vault.js');
      const data = {...blank(),days};
      if (fa) {data.calendar='fa'; data.saturday=true; localStorage.setItem('mahora-language','fa');}
      const raw = JSON.stringify(await seal(data,await makeKey(pass)));
      localStorage.setItem('mahora-v1',raw);
      return raw;
    },{fa,days,pass});
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input',pass);
    await page.tap('#unlock .primary');
    await page.tap('.homeDates summary');
    const stop = $('.homeGrid .date[tabindex="0"]');
    const focus = async value=>{
      assert.equal(await stop.count(),1);
      assert.equal(await stop.getAttribute('value'),value);
      assert.ok(await stop.evaluate(el=>document.activeElement===el && !el.disabled));
    };
    const press = async key=>page.keyboard.press(key);
    const cell = n=>$('.homeGrid .date[value="'+date(n)+'"]');
    const painted = async (target,pseudo=null)=>{
      const visible = await target.evaluate((el,pseudo)=>{
        const css = getComputedStyle(el,pseudo);
        return css.backgroundColor !== getComputedStyle(el.closest('button')||el.parentElement).backgroundColor &&
          css.backgroundColor !== 'rgba(0, 0, 0, 0)' && parseFloat(css.width)>0 && parseFloat(css.height)>0;
      },pseudo);
      assert.ok(visible,String(target)+' '+pseudo);
    };
    await stop.waitFor();
    assert.equal(await stop.getAttribute('aria-current'),'date');
    assert.doesNotMatch(await $('.homeDates').innerHTML(),/PRIVATE-CALENDAR/);
    assert.match(await cell(-2).getAttribute('aria-label'),fa?/لکه/:/Spotting/);
    assert.ok(await cell(-2).evaluate(el=>!el.classList.contains('marked') && getComputedStyle(el.firstChild,'::before').borderStyle==='solid'));
    await painted(cell(-3).locator('span'),'::before');
    await painted(cell(-1).locator('span'),'::after');
    await painted($('.legend .flowDay'));
    await painted($('.legend .loggedDay'));
    const marks = await stop.locator('span').evaluate(el=>['::before','::after'].map(p=>getComputedStyle(el,p).backgroundColor));
    assert.ok(marks.every(color=>color!== 'rgba(0, 0, 0, 0)'));
    assert.ok(!marks.includes(await stop.locator('span').evaluate(el=>getComputedStyle(el).backgroundColor)));
    await $('.homeDates [data-do=next]').focus();
    await press('Tab');
    await focus(today);
    await press('Tab');
    assert.ok(await $('.batchOpen:focus').count());
    await press('Shift+Tab');
    await press(fa?'ArrowRight':'ArrowLeft');
    await focus(date(-1));
    await press(fa?'ArrowLeft':'ArrowRight');
    await focus(today);
    await press('ArrowDown');
    await focus(date(7));
    await press('ArrowUp');
    await focus(today);
    await press('Home');
    await focus(date(fa?-6:-4));
    await press('End');
    await focus(date(fa?0:2));
    await press('PageDown');
    await press('PageUp');
    await focus(date(fa?0:2));
    const session = await page.context().newCDPSession(page);
    const swipe = async forward=>{
      const grid = $('.homeGrid');
      await grid.scrollIntoViewIfNeeded();
      const {x,y,width,height} = await grid.boundingBox();
      for (const offset of [0,.15,.3,.45,.6]) {
        const fraction = forward !== fa ? .8-offset : .2+offset;
        await session.send('Input.dispatchTouchEvent',{type:offset?'touchMove':'touchStart',
          touchPoints:[{x:x+width*fraction,y:y+height/2}]});
        await page.waitForTimeout(45);
      }
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(300);
    };
    await swipe(false);
    assert.ok((await stop.getAttribute('value'))<today);
    await swipe(true);
    assert.equal(await stop.getAttribute('value'),today);
    await stop.focus();
    await press(fa?'ArrowRight':'ArrowLeft');
    await press('Enter');
    await $('.monthGrid .selected:focus').waitFor();
    assert.equal(await $('.monthGrid .selected').getAttribute('value'),date(-1));
    await painted($('.monthKey .logMark'));
    await painted($('.monthKey .amount i').first());
    await page.tap('nav [value=Today]');
    await page.tap('[data-do=log]');
    await page.tap('.expandDates');
    await painted($('.entryKey .flowDay'));
    await painted($('.entryKey .loggedDay'));
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),original);
    // Check an estimate and spotting on the same day. A saved period
    // must remain distinguishable from either even when colors are forced.
    await press('Escape');
    if (await $('#entry').isVisible()) await press('Escape');
    const forecast = await page.evaluate(async ({today,pass})=>{
      const { blank, add } = await import('./model.js');
      const { makeKey,seal } = await import('./vault.js');
      const data = blank();
      if (document.documentElement.lang === 'fa') {data.calendar='fa'; data.saturday=true;}
      for (const n of [28,56,84]) data.days[add(today,-n)]={flow:'Medium'};
      data.days[today]={flow:'Spotting'};
      const raw = JSON.stringify(await seal(data,await makeKey(pass)));
      localStorage.setItem('mahora-v1',raw);
      return raw;
    },{today,pass});
    await page.reload();
    await page.fill('#unlock input',pass);
    await page.tap('#unlock .primary');
    await page.tap('.homeDates summary');
    await $('.homeGrid .today.forecast.spotting').waitFor();
    assert.ok(await $('.legend .estimateKey').evaluate(el=>getComputedStyle(el).borderStyle==='dashed'));
    assert.equal(await $('.homeGrid .period').count(),0);
    await page.tap('.homeDates summary');
    await page.tap('.hero [data-do=period]');
    await painted($('.periodLegend .saved'),'::before');
    await page.tap('#period [data-boundary=prev]');
    await painted($('.periodGrid .saved span').first(),'::after');
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),forecast);
    assert.deepEqual(errors,[]);
    console.log(fa?'fa':'en','PASS offline high contrast, spotting, one tab stop, keyboard, swipe, year boundary and encrypted journal');
    await page.close();
  }
} finally { await browser.close(); }
