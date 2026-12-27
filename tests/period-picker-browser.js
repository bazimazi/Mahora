import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
const pass = 'synthetic-picker-test';
const errors = [];
try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({ timezoneId:'Asia/Tehran', hasTouch:true, viewport:{ width:390, height:844 } });
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    const at = day => new Date(day + (day === today ? 'T23:59:15' : 'T00:00:05') + '+03:30');
    const today = fa ? '2025-03-23' : '2024-03-03';
    const first = fa ? '2025-03-19' : '2024-02-28';
    const second = fa ? '2025-03-20' : '2024-02-29';
    const third = fa ? '2025-03-21' : '2024-03-01';
    const tomorrow = fa ? '2025-03-24' : '2024-03-04';
    await page.clock.install({ time:at(today) });
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async ({fa,second,pass})=>{
      await navigator.serviceWorker.ready;
      const { blank } = await import('./model.js');
      const { seal, makeKey } = await import('./vault.js');
      const data = blank();
      data.days[second] = {flow:'Spotting',note:'PRIVATE-CALENDAR',pain:0};
      if (fa) {data.calendar='fa'; data.saturday=true; localStorage.setItem('mahora-language','fa');}
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    },{fa,second,pass});
    await page.context().setOffline(true);
    await page.reload();
    const click = s => page.locator(s).click();
    const open = () => click('.hero [data-do=period]');
    const control = key => click('[data-boundary='+key+']');
    const day = date => page.locator('.periodGrid [value="'+date+'"]');
    const raw = () => page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const read = () => page.evaluate(async pass=>{
      const { openVault } = await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass);
    const dates = async (a,b) => assert.deepEqual(await page.locator('#period [name=start],#period [name=end]')
      .evaluateAll(nodes=>nodes.map(el=>el.value)), [a,b]);
    const changeDate = async date => {
      await page.clock.setSystemTime(at(date));
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    };
    await page.fill('#unlock input',pass);
    await click('#unlock .primary');
    await open();
    const untouched = await raw();
    await dates(today,today);
    assert.ok(await day(tomorrow).isDisabled());
    await control('prev');
    await day(first).tap();
    await dates(first,first);
    await page.keyboard.press(fa ? 'ArrowLeft' : 'ArrowRight');
    assert.equal(await page.evaluate(()=>document.activeElement.value),second);
    await page.keyboard.press(fa ? 'ArrowLeft' : 'ArrowRight');
    await page.keyboard.press('Enter');
    await dates(first,third);
    assert.match(await page.innerText('#interval'),fa ? /۳ روز/ : /3 days/);
    await control('start');
    assert.ok(await day(second).evaluate(el=>el.classList.contains('spot')));
    await day(second).tap();
    await dates(second,third);
    await control('single');
    await dates(second,second);
    await control('through');
    await dates(second,today);
    await control('reset');
    await dates(today,today);
    await control('prev');
    await day(first).click();
    await control('through');
    await dates(first,today);
    for (const [width,height] of [[320,568],[390,844],[800,390],[1360,940]]) {
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>{
        const body = document.querySelector('#period .body');
        const box = document.querySelector('.periodCalendar').getBoundingClientRect();
        const legend = [...document.querySelectorAll('.periodLegend span')];
        return body.scrollWidth <= body.clientWidth+1 && legend.length===2 && legend.every(el=>{
          const rect = el.getBoundingClientRect();
          return rect.left >= box.left && rect.right <= box.right && rect.width > 30;
        });
      }), 'layout '+width);
    }
    await changeDate(tomorrow);
    await dates(first,today);
    assert.equal(await day(tomorrow).getAttribute('aria-current'),'date');
    await control('through');
    await dates(first,tomorrow);
    await changeDate(today);
    assert.ok(await page.isDisabled('#period .primary'));
    await day(today).click();
    assert.ok(await page.isEnabled('#period .primary'));
    await click('#period .primary');
    await page.waitForSelector('#periodReview');
    assert.doesNotMatch(await page.innerText('#periodReview'),/PRIVATE-CALENDAR/);
    await click('#periodReview .end .secondary');
    await dates(first,today);
    assert.equal(await raw(),untouched);
    await click('#period .primary');
    await page.check('[name=confirmFlow]');
    await click('#periodReview .primary');
    await page.waitForSelector('dialog',{state:'hidden'});
    const saved = await read();
    assert.equal(Object.keys(saved).length,5);
    assert.deepEqual(saved[second],{flow:'Period',note:'PRIVATE-CALENDAR',pain:0});
    assert.ok(!(await raw()).includes('PRIVATE-CALENDAR'));
    await open();
    await dates(first,today);
    await day(third).click();
    await dates(first,third);
    await click('#period .primary');
    await page.check('[name=confirmFlow]');
    await click('#periodReview .primary');
    await page.waitForSelector('dialog',{state:'hidden'});
    assert.deepEqual(Object.keys(await read()).sort(),[first,second,third]);
    await open();
    await control('prev');
    await day(second).click();
    await click('#period .end .secondary');
    await click('[data-do=discardPeriod]');
    await page.waitForSelector('dialog',{state:'hidden'});
    assert.deepEqual(Object.keys(await read()).sort(),[first,second,third]);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline encrypted period picker, leap day, Nowruz, keyboard, layout, rollover, review, edit and cancellation');
} finally { await browser.close(); }
