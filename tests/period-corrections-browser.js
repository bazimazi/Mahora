import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {openVault} from '../web/vault.js';
import {add} from '../web/model.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const pass='synthetic-period-check';
try {
  for (const fa of [false,true]) {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Tehran'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(20000);
    const $=s=>page.locator(s);
    const tap=s=>page.tap(s);
    const action=name=>tap('[data-boundary='+name+']');
    const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const end=()=>page.inputValue('#period [name=end]');
    const today=fa?'2025-03-23':'2024-03-03';
    const start=add(today,-4);
    await page.clock.install({time:new Date(today+'T12:00:00+03:30')});
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async({fa,today,pass})=>{
      await navigator.serviceWorker.ready;
      const {blank,add}=await import('./model.js');
      const {makeKey,seal}=await import('./vault.js');
      const d=blank();
      if(fa){d.saturday=true;d.calendar='fa';localStorage.setItem('mahora-language','fa');}
      d.days[add(today,-3)]={flow:'Spotting',pain:0,note:'PRIVATE',impact:[]};
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(d,await makeKey(pass))));
    },{fa,today,pass});
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await tap('.hero [data-do=period]');
    const before=await raw();
    assert.ok(await $('.manualDates input').first().isHidden());
    assert.ok(await $('[data-boundary=undo]').isHidden());
    const session=await page.context().newCDPSession(page);
    const {x,y,width,height}=await $('.periodGrid').boundingBox();
    for(const n of [0,.15,.3,.45,.6]) {
      await page.waitForTimeout(70);
      await session.send('Input.dispatchTouchEvent',{type:n?'touchMove':'touchStart',
        touchPoints:[{x:x+width*(fa ? .8-n : .2+n),y:y+height/2}]});
    }
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await session.detach();
    const cell=date=>'.periodGrid [value="'+date+'"]';
    await $(cell(start)+':not(.outside)').waitFor();
    assert.equal(await end(),today);
    // Let Chrome finish its touch gesture before sending another one.
    await page.waitForTimeout(400);
    await tap(cell(start));
    assert.equal(await end(),start);
    await tap('.periodCount');
    assert.ok(await $('[data-boundary=length-6]').isDisabled());
    await page.keyboard.press('Escape');
    assert.ok(await $('#periodLengths').isHidden());
    await tap('.periodCount');
    await action('length-5');
    assert.equal(await end(),today);
    await tap('.flowDaysOpen');
    await tap('.amountDay:last-child [value=Heavy]');
    await tap('#flowDays .primary');
    assert.equal(await $(cell(today)+' .periodAmount i').count(),3);
    await tap('.periodCount');
    await action('length-3');
    assert.equal(await end(),add(today,-2));
    assert.ok(await $('.outsideAmounts').isVisible());
    await action('undo');
    assert.ok(await $('.outsideAmounts').isHidden());
    assert.equal(await $(cell(today)+' .periodAmount i').count(),3);
    await action('redo');
    await action('reset');
    assert.equal(await page.inputValue('#period [name=start]'),today);
    await action('undo');
    await action('undo');
    assert.equal(await end(),today);
    assert.equal(await page.inputValue('#period [name=start]'),start);
    assert.equal(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false);
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-back')));
    await $('#periodExit').waitFor();
    assert.doesNotMatch(await page.innerText('#periodExit'),/PRIVATE|Heavy|Spotting/);
    await page.keyboard.press('Escape');
    assert.equal(await end(),today);
    await tap('#period .primary');
    await $('#periodReview').waitFor();
    await tap('#periodReview .end .secondary');
    assert.equal(await $(cell(today)+' .periodAmount i').count(),3);
    await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
    await page.setViewportSize({width:640,height:450});
    await $(cell(today)).focus();
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(()=>document.activeElement.value),add(today,-7));
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(()=>document.activeElement.value),today);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#period,.periodCalendar,.periodGrid,.body,.end,.bounds')].every(e=>e.scrollWidth<=e.clientWidth+1)));
    assert.equal(await raw(),before);
    await tap('#period .primary');
    await page.check('[name=confirmFlow]');
    await tap('#periodReview .primary');
    await page.waitForFunction(snapshot=>localStorage.getItem('mahora-v1')!==snapshot,before);
    await $('dialog').waitFor({state:'hidden'});
    const saved=await raw();
    const actual=(await openVault(JSON.parse(saved),pass)).data.days;
    const expected=(await openVault(JSON.parse(before),pass)).data.days;
    for(let i=0;i<5;i++) {
      const date=add(start,i);
      expected[date]={...expected[date],flow:date===today?'Heavy':'Period'};
    }
    assert.deepEqual(actual,expected);
    await tap('.hero [data-do=period]');
    await tap('.periodCount');
    await action('length-4');
    await tap('[data-do=removePeriod]');
    await tap('#confirmedRemove .secondary');
    assert.equal(await end(),add(today,-1));
    await tap('#period .end .secondary');
    await tap('#periodExit .secondary');
    await tap('#period .modalhead [data-do=close]');
    await tap('[data-do=discardPeriod]');
    await $('dialog').waitFor({state:'hidden'});
    assert.equal(await raw(),saved);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(fa?'fa':'en','PASS offline period duration, swipes, date undo, amounts, forced colors, privacy and exit');
  }
} finally { await browser.close(); }
