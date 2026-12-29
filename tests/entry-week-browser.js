import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { add } from '../web/model.js';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const errors = [];
try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Tehran'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',err=>errors.push(err.message));
    const today = fa ? '2025-03-30' : '2026-01-11';
    const date = n=>add(today,n);
    const pass = 'synthetic-week-test';
    await page.clock.install({time:new Date(today+'T23:59:15+03:30')});
    await page.goto('http://127.0.0.1:4173/');
    const days = {[date(-8)]:{pain:0,note:'PRIVATE',symptoms:['Headache']},[date(-12)]:{pain:9}};
    await page.evaluate(async ({fa,days,pass})=>{
      await navigator.serviceWorker.ready;
      const { blank }=await import('./model.js');
      const { makeKey,seal }=await import('./vault.js');
      const data={...blank(),days};
      if(fa){data.calendar='fa';data.saturday=true;localStorage.setItem('mahora-language','fa');}
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    },{fa,days,pass});
    await page.context().setOffline(true);
    await page.reload();
    const raw = ()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const original = await raw();
    const $ = s=>page.locator(s);
    const tap = s=>$(s).tap();
    const session = await page.context().newCDPSession(page);
    const swipe = async (selector,dir)=>{
      const {x,y,width,height} = await $(selector).boundingBox();
      for (const offset of [0,.15,.3,.45,.6]) {
        const fraction = (dir < 0) !== fa ? .2+offset : .8-offset;
        await session.send('Input.dispatchTouchEvent',{type:offset?'touchMove':'touchStart',
          touchPoints:[{x:x+width*fraction,y:y+height/2}]});
        await page.waitForTimeout(45);
      }
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      // Separate this gesture from the next tap in Chromium's fling suppression window.
      await page.waitForTimeout(300);
    };
    const week = async n=>{
      assert.deepEqual(await $('.entryStrip button').evaluateAll(bs=>bs.map(b=>b.value)),
        Array.from({length:7},(_,i)=>date(n+i)));
      assert.equal(await $('.entryStrip [tabindex="0"]').count(),1);
      assert.equal(await $('#entry [name=date]').inputValue(),today);
      assert.doesNotMatch(await $('.entryWhen').innerHTML(),/PRIVATE|Headache/);
      assert.equal(await raw(),original);
    };
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await tap('[data-do=log]');
    assert.equal(await $('#entryMonth .entryDay').count(),0);
    await tap('.entryModes [value=steps]');
    await tap('.entryNav [value=pain]');
    await tap('#pain [value="6"]');
    await swipe('.entryStrip',1);
    await week(-6);
    await swipe('.entryStrip',-1);
    await week(-13);
    assert.match(await $('.entryWeekNav div > bdi').textContent(),fa?/۱۴۰۳.*۱۴۰۴/:/2025.*2026/);
    assert.equal(await $('.entryStrip [data-kind=zero]').count(),1);
    assert.equal(await $('.entryStrip [data-kind=high]').count(),1);
    assert.ok(await $('.weekReturn').isVisible());
    await tap('.entryWeekNav [value="-1"]');
    await week(-20);
    const middle = await $('.entryStrip [tabindex="0"]').getAttribute('value');
    assert.equal(await $('#entryMonth .entryDay').count(),0);
    await tap('.expandDates');
    assert.equal(await $('#entryMonth [tabindex="0"]').getAttribute('value'),middle);
    assert.ok(await $('.entryPrecise').isVisible());
    await swipe('.entryGrid',-1);
    assert.ok(await $('#entryMonth [tabindex="0"]').getAttribute('value') < date(-40));
    await swipe('.entryGrid',1);
    await tap('.expandDates');
    await week(-20);
    await tap('.weekReturn');
    await week(-6);
    assert.ok(await $('.entryWeekNav [value="1"]').isDisabled());
    await $('.entryStrip .editingDay').focus();
    await page.keyboard.press('Home');
    await page.keyboard.press(fa?'ArrowRight':'ArrowLeft');
    assert.equal(await page.evaluate(()=>document.activeElement.value),date(-7));
    await week(-13);
    await page.keyboard.press('ArrowUp');
    await week(-20);
    await page.keyboard.press('ArrowDown');
    await week(-13);
    await page.keyboard.press('PageUp');
    assert.ok(await page.evaluate(()=>document.activeElement.value) < date(-30));
    await page.keyboard.press('PageDown');
    assert.equal(await page.evaluate(()=>document.activeElement.value),date(-7));
    await tap('.weekReturn');
    await tap('.entryWeekNav [value="-1"]');
    await week(-13);
    assert.ok(await $('#pain [value="6"][aria-pressed=true]').isVisible());
    const prior = '.entryStrip [value="'+date(-8)+'"]';
    await tap(prior);
    await tap('#entryReview .secondary');
    await week(-13);
    assert.ok(await $('#pain [value="6"][aria-pressed=true]').isVisible());
    await tap(prior);
    await tap('#entryReview [data-do=saveDraft]');
    await $(prior+'.editingDay').waitFor();
    assert.ok(await $('#pain [value="0"][aria-pressed=true]').isVisible());
    assert.deepEqual(await page.evaluate(async pass=>{
      const {openVault} = await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass),{...days,[today]:{pain:6}});
    const saved = await raw();
    await tap('.entryWeekNav [value="-1"]');
    const viewed = await $('.entryWeekNav div > bdi').textContent();
    await page.clock.setSystemTime(new Date(date(1)+'T00:00:04+03:30'));
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await $('.entryWeekNav div > bdi').textContent(),viewed);
    assert.equal(await $('#entry [name=date]').inputValue(),date(-8));
    await tap('.weekReturn');
    assert.equal(await $('.entryStrip .editingDay').getAttribute('value'),date(-8));
    assert.equal(await $('#entryMonth .entryDay').count(),0);
    await page.setViewportSize({width:1024,height:768});
    await page.waitForSelector('#entryMonth .entryGrid');
    assert.equal(await $('#entryMonth .editingDay').getAttribute('value'),date(-8));
    assert.equal(await $('#entryMonth [tabindex="0"]').getAttribute('value'),
      await $('.entryStrip [tabindex="0"]').getAttribute('value'));
    assert.equal(await $('#entryMonth .editingDay .reading').getAttribute('data-kind'),'zero');
    await page.setViewportSize({width:390,height:844});
    if (!fa) {
      await tap('.expandDates');
      await page.fill('#entry [name=date]','1900-01-08');
      await $('.entryStrip .editingDay[value="1900-01-08"]').waitFor();
      await tap('.entryWeekNav [value="-1"]');
      assert.equal(await $('.entryStrip button').first().getAttribute('value'),'1900-01-01');
      assert.ok(await $('.entryWeekNav [value="-1"]').isDisabled());
      await tap('.weekReturn');
      assert.equal(await $('.entryStrip .editingDay').getAttribute('value'),'1900-01-08');
    }
    assert.equal(await raw(),saved);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Offline date browsing, both swipe directions, keyboard, year changes and draft review passed.');
} finally { await browser.close(); }
