import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const errors=[];
try {
  for (const fa of [false,true]) {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Tehran'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',err=>errors.push(err.message));
    const $=selector=>page.locator(selector);
    const tap=selector=>$(selector).tap();
    const nav=key=>tap('nav [value='+key+']');
    const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const active=()=>page.evaluate(()=>document.activeElement.value);
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async fa=>{
      await navigator.serviceWorker.ready;
      const {blank,add,todayKey}=await import('./model.js');
      const {seal,makeKey}=await import('./vault.js');
      const data=blank();
      if(fa){data.calendar='fa';data.saturday=true;localStorage.setItem('mahora-language','fa');}
      for(let n=0;n<100;n++) data.days[add(todayKey(),-n)]={
        symptoms:n%2 ? [] : ['Cramps'],note:'PRIVATE TEST',pain:n%8,
        ...(n%28===12 ? {flow:'Medium'}:{})
      };
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey('Navigation-test-1234'))));
    },fa);
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input','Navigation-test-1234');
    await tap('#unlock .primary');
    await $('.hero').waitFor();
    const original=await raw();
    const checkTargets=async()=>{
      const issues=await page.evaluate(()=>{
        const targets=[...document.querySelectorAll('header button,footer button,.heading button,.monthCard .arrows button,.calendarMode button,#monthLayer,.monthTitle')];
        return targets.filter(el=>el.checkVisibility() && (el.offsetWidth<44 || el.offsetHeight<44)).map(el=>el.dataset.do||el.id);
      });
      assert.deepEqual(issues,[]);
    };
    await checkTargets();
    await $('nav [aria-current]').focus();
    await page.keyboard.press(fa?'ArrowLeft':'ArrowRight');
    assert.equal(await active(),'Calendar');
    assert.equal(await $('nav [aria-current]').getAttribute('value'),'Today');
    await page.keyboard.press('End');
    assert.equal(await active(),'Journal');
    await page.keyboard.press('Home');
    assert.equal(await active(),'Today');
    await page.keyboard.press(fa?'ArrowRight':'ArrowLeft');
    assert.equal(await active(),'Journal');
    await page.keyboard.press('Enter');
    assert.equal(await $('main h1:focus').count(),1);
    await page.fill('#search','PRIVATE');
    await $('.entryrow').first().waitFor();
    for(const [width,height] of [[320,568],[390,844],[851,740],[1360,940]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,760));
      const layout=await page.evaluate(()=>{
        const nav=document.querySelector('nav').getBoundingClientRect();
        const header=document.querySelector('header').getBoundingClientRect();
        const sort=document.querySelector('.journalSort').getBoundingClientRect();
        return [scrollY>0,nav.top>=0 && nav.bottom<=innerHeight+1,sort.top>=header.bottom-1,
          document.documentElement.scrollWidth<=innerWidth];
      });
      assert.deepEqual(layout,[true,true,true,true],String(width));
      await nav('Journal');
      assert.equal(await page.evaluate(()=>scrollY),0);
      assert.equal(await $('#search').inputValue(),'PRIVATE');
      await checkTargets();
    }
    await page.setViewportSize({width:320,height:640});
    await nav('Insights');
    await tap('.chartChoice[value=patterns]');
    await page.selectOption('#patternWeeks','12');
    await $('.weekBar').last().tap();
    await nav('Insights');
    assert.equal(await $('#patternWeeks').inputValue(),'12');
    assert.equal(await $('.weekBar[aria-expanded=true]').count(),1);
    await nav('Calendar');
    await checkTargets();
    await tap('[data-do=weekView]');
    await tap('.monthCard [data-do=prev]');
    const selected=await $('.monthGrid .selected').getAttribute('value');
    await nav('Calendar');
    assert.equal(await $('.monthGrid .selected').getAttribute('value'),selected);
    assert.equal(await $('.monthGrid .date').count(),7);
    await tap('[data-do=markPeriod]');
    await tap('.monthGrid .selected');
    await tap('.rangeBar .flowDaysOpen');
    await tap('.amountDay [value=Heavy]');
    await tap('#flowDays .primary');
    await nav('Calendar');
    assert.equal(await $('.previewBand .amount i').count(),3);
    await nav('Today');
    assert.ok(await $('#leaveMark .secondary:focus').count());
    assert.doesNotMatch(await $('#leaveMark').innerHTML(),/PRIVATE/);
    if(fa) assert.doesNotMatch(await $('#leaveMark').innerText(),/[a-zA-Z]/);
    await page.keyboard.press('Escape');
    await $('dialog').waitFor({state:'hidden'});
    assert.equal(await $('.previewBand .amount i').count(),3);
    await nav('Insights');
    await tap('#leaveMark .secondary');
    assert.equal(await $('.previewBand .amount i').count(),3);
    await nav('Journal');
    await tap('#leaveMark [data-do=discardMark]');
    await $('#search').waitFor();
    assert.equal(await $('nav [aria-current]').getAttribute('value'),'Journal');
    assert.equal(await raw(),original);
    await nav('Calendar');
    assert.equal(await $('.rangeBar').count(),0);
    await tap('[data-do=markPeriod]');
    await nav('Today');
    assert.equal(await $('dialog[open]').count(),0);
    await $('.hero').waitFor();
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline navigation, target sizes, sticky Journal, keyboard, RTL, preserved filters and guarded calendar dates');
} finally { await browser.close(); }
