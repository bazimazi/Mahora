import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width:390, height:800 }, hasTouch:true });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const $ = s => page.locator(s);
  const click = s => $(s).click();
  const day = date => `.monthGrid [value="${date}"]`;
  const selected = () => $('.monthGrid .selected').getAttribute('value');
  const layer = name => page.selectOption('#monthLayer',name);
  const raw = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
  const password = 'synthetic-month-test';
  const unlock = async () => {
    await page.fill('#unlock input',password);
    await click('#unlock .primary');
    await click('nav [value=Calendar]');
  };
  const jump = async (year,month,date) => {
    await click('.monthTitle');
    for(const [part,n] of Object.entries({year,month,day:date}))
      await page.selectOption('#jump [data-part='+part+']',String(n));
    await click('#jump .primary');
  };
  const read = () => page.evaluate(async pass => {
    const {openVault} = await import('./vault.js');
    return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')), pass)).data.days;
  },password);
  const session = await page.context().newCDPSession(page);
  const swipe = async dir => {
    const {x,y,width,height} = await $('.monthGrid').boundingBox();
    const points = [0,.15,.3,.45,.6].map(n=>({x:x + width*(dir === 'left' ? .8-n : .2+n),y:y+height/2}));
    for (const [i,p] of points.entries())
      await session.send('Input.dispatchTouchEvent',{type:i ? 'touchMove' : 'touchStart',touchPoints:[p]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await page.goto('http://127.0.0.1:4173/');
  const today = await page.evaluate(async pass => {
    await navigator.serviceWorker.ready;
    const { blank, todayKey } = await import('./model.js');
    const { makeKey, seal } = await import('./vault.js');
    const data = blank();
    data.days = {
      '2024-02-28': { flow:'Heavy', mood:'Great' },
      '2024-02-29': { flow:'Spotting', pain:0, symptoms:[], impact:[], note:'PRIVATE-<day>' },
      '2024-03-01': { pain:8, mood:'Low', symptoms:['Cramps'], impact:['Sleep'] },
    };
    localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    return todayKey();
  },password);
  const initial = await raw();
  await page.context().setOffline(true);
  await page.reload();
  await unlock();
  assert.equal(await selected(),today);
  assert.equal(await $('.monthGrid [tabindex="0"]').count(),1);
  assert.ok(await $('.dayActions').evaluate(el=>el.getBoundingClientRect().bottom <= document.querySelector('nav').getBoundingClientRect().top));
  await jump(2024,2,29);
  assert.equal(await selected(),'2024-02-29');
  assert.match(await $('.detail .note').innerText(),/PRIVATE-<day>/);
  assert.doesNotMatch(await $('.monthGrid').innerHTML(),/PRIVATE/);
  assert.equal(await $('.monthGrid .spotMark').count(),1);
  await swipe('left');
  await $(day('2024-03-01')+'.selected').waitFor();
  await swipe('right');
  await $(day('2024-02-01')+'.selected').waitFor();
  await click(day('2024-02-29'));
  await page.keyboard.press('ArrowRight');
  assert.equal(await selected(),'2024-03-01');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Home');
  assert.equal(await selected(),'2024-02-25');
  await page.keyboard.press('End');
  assert.equal(await selected(),'2024-03-02');
  await page.keyboard.press('PageUp');
  assert.equal(await selected(),'2024-02-02');
  await click(day('2024-02-29'));
  for(const name of ['pain','symptoms','impact']) {
    await layer(name);
    assert.equal(await $(day('2024-02-29')+' .score').getAttribute('data-score'),'0');
    assert.equal(await $(day('2024-02-28')+' .score').count(),0);
  }
  await layer('Cramps');
  assert.equal(await $(day('2024-02-28')+' .symptomOther').count(),0);
  assert.equal(await $(day('2024-02-29')+' .symptomOther').count(),1);
  assert.equal(await $(day('2024-03-01')+' .symptomHit').count(),1);
  await layer('mood');
  assert.equal(await $(day('2024-02-28')+' .face').count(),1);
  await click('[data-do=weekView]');
  assert.equal(await $('.monthGrid .date').count(),7);
  assert.doesNotMatch(await $('.agenda').innerHTML(),/PRIVATE/);
  await click('.monthCard [data-do=next]');
  assert.equal(await selected(),'2024-03-07');
  await click('.monthCard [data-do=prev]');
  await click('.agendaDay[value="2024-03-01"]');
  await click('.dayPanel [data-do=dayField][value=pain]');
  assert.equal(await $('#entry [name=date]').inputValue(),'2024-03-01');
  assert.equal(await $('#pain [aria-pressed=true]').getAttribute('value'),'8');
  await click('#entry .secondary');
  await click('[data-do=monthView]');
  await click('[data-do=markPeriod]');
  await click(day('2024-03-02'));
  await click('[data-do=resetMark]');
  assert.equal(await $('.monthGrid .previewBand').count(),0);
  await click(day('2024-03-02'));
  await click('.monthCard [data-do=prev]');
  await click(day('2024-02-28'));
  assert.match(await $('.rangeBar').innerText(),/4 days/);
  await click('[data-do=reviewMark]');
  assert.equal(await $('#periodReview [name=confirmFlow]').count(),1);
  await click('#periodReview .secondary');
  assert.match(await $('.rangeBar').innerText(),/4 days/);
  assert.equal(await raw(),initial);
  await click('[data-do=reviewMark]');
  await click('#periodReview .primary');
  await $('#periodReview .error:not(:empty)').waitFor();
  assert.equal(await raw(),initial);
  await page.check('[name=confirmFlow]');
  await click('#periodReview .primary');
  await $('.revisionAction').waitFor();
  assert.equal(await $('.rangeBar').count(),0);
  const days = await read();
  assert.equal(days['2024-02-28'].flow,'Heavy');
  assert.deepEqual(days['2024-02-29'],{flow:'Period',pain:0,symptoms:[],impact:[],note:'PRIVATE-<day>'});
  assert.equal(days['2024-03-01'].pain,8);
  assert.equal(days['2024-03-02'].flow,'Period');
  await click('.revisionAction');
  await click('#revision .primary');
  await $('dialog').waitFor({state:'hidden'});
  assert.equal((await read())['2024-02-29'].flow,'Spotting');
  for(const width of [320,360,390,768,1024,1440]) {
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),String(width));
  }
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await page.selectOption('#settings [name=calendar]','fa');
  await page.selectOption('#settings [name=weekStart]','Saturday');
  await click('#settings .primary');
  await $('dialog').waitFor({state:'hidden'});
  await page.setViewportSize({width:390,height:800});
  await jump(1403,12,30);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await selected(),'2025-03-21');
  await swipe('left');
  await $(day('2025-02-19')+'.selected').waitFor();
  await click('.monthCard [data-do=now]');
  await click('[data-do=markPeriod]');
  await click('.date.today');
  await click('[data-do=reviewMark]');
  await $('#periodReview').waitFor();
  await click('#periodReview .secondary');
  await click('header [data-do=lock]');
  await $('#unlock').waitFor();
  assert.equal(await $('.monthGrid,.rangeBar,.dayPanel').count(),0);
  await unlock();
  assert.equal(await $('#monthLayer').inputValue(),'overview');
  assert.equal(await $('.rangeBar').count(),0);
  // A new journal can cancel first-save protection without losing a selection.
  const fresh = await browser.newPage({ viewport:{width:320,height:680} });
  await fresh.goto('http://127.0.0.1:4173/');
  await fresh.click('nav [value=Calendar]');
  await fresh.click('[data-do=markPeriod]');
  await fresh.click('.monthGrid .today');
  await fresh.click('[data-do=reviewMark]');
  await fresh.click('#periodReview .primary');
  await fresh.click('#privacy .secondary');
  await fresh.click('#periodReview .secondary');
  assert.equal(await fresh.locator('.previewBand').count(),1);
  assert.equal(await fresh.evaluate(()=>localStorage.getItem('mahora-v1')),null);
  await fresh.click('[data-do=reviewMark]');
  await fresh.click('#periodReview .primary');
  await fresh.click('.plainOption summary');
  await fresh.click('#privacy [data-do=plain]');
  await fresh.waitForSelector('.monthGrid .today.period');
  assert.equal(await fresh.locator('.rangeBar').count(),0);
  await fresh.close();
  assert.deepEqual(errors,[]);
  console.log('PASS offline month, week, swipes, keys, layers, quick edit, reviewed range across leap day, undo, Nowruz and lock');
} finally { await browser.close(); }
