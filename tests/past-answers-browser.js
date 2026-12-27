import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
const pass = 'synthetic-previous-answers';
const target = '2025-03-21', source = '2025-03-20', earlier = '2025-03-18';
const errors = [];
try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({ timezoneId:'Asia/Tehran', hasTouch:true, viewport:{ width:390, height:844 } });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    const time = new Date(target+'T00:00:15+03:30');
    await page.clock.install({ time });
    await page.goto('http://127.0.0.1:4173/');
    const prior = {flow:'Heavy',mood:'Low',pain:0,symptoms:['Cramps','Bloating','Fatigue'],
      impact:[],note:'PRIVATE-SOURCE',context:'Other change'};
    const days = {
      [target]:{flow:'Spotting'},[source]:prior,[earlier]:{symptoms:[],impact:['Sleep','Exercise']},
      '2025-03-19':{note:'PRIVATE-OTHER'}, '2025-03-13':{pain:4}
    };
    await page.evaluate(async ({fa,days,pass})=>{
      await navigator.serviceWorker.ready;
      const { blank } = await import('./model.js');
      const { seal, makeKey } = await import('./vault.js');
      const data = {...blank(),days};
      if (fa) {data.calendar='fa'; data.saturday=true; localStorage.setItem('mahora-language','fa');}
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    },{fa,days,pass});
    await page.context().setOffline(true);
    await page.reload();
    const tap = s=>page.locator(s).tap();
    const choice = id=>page.locator('[name=pastChoice][value="'+id+'"]');
    const raw = ()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const read = ()=>page.evaluate(async pass=>{
      const { openVault } = await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass);
    const move = async date=>{
      await page.clock.setSystemTime(date);
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    };
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    const original = await raw();
    await tap('[data-do=log]');
    await tap('.entryModes [value=steps]');
    await tap('.entryNav [value=mood]');
    await tap('#entry .mood[value=Okay]');
    await tap('.entryNav [value=notes]');
    await page.fill('#entry textarea','PRIVATE-DESTINATION');
    await tap('.pastOpen');
    assert.equal(await page.locator('.pastDays button').count(),7);
    assert.equal(await page.locator('.pastDays button:enabled').count(),2);
    assert.equal(await page.getAttribute('.pastDays [aria-pressed=true]','value'),source);
    assert.doesNotMatch(await page.innerHTML('#pastAnswers'),/PRIVATE|Other change|Heavy/);
    assert.equal(await page.locator('.pastLocked').count(),2);
    assert.ok(await page.isDisabled('#pastAnswers .primary'));
    await page.focus('.pastAll');
    await page.keyboard.press('Space');
    assert.deepEqual(await page.locator('[name=pastChoice]:checked').evaluateAll(list=>list.map(el=>el.value)),
      ['pain-0','symptoms-0','symptoms-1','symptoms-2','impact-0']);
    assert.equal(await raw(),original);
    await tap('.pastAll');
    assert.ok(await page.isDisabled('#pastAnswers .primary'));
    await choice('pain-0').tap();
    await tap('.pastAll');
    assert.equal(await page.locator('[name=pastChoice]:checked').count(),5);
    await tap('.pastDays [value="'+earlier+'"]');
    assert.ok(await page.isDisabled('#pastAnswers .primary'));
    assert.equal(await page.locator('#pastAnswers :checked').count(),0);
    await choice('symptoms-0').tap();
    await page.keyboard.press('Escape');
    assert.equal(await page.inputValue('#entry.guided textarea'),'PRIVATE-DESTINATION');
    assert.equal(await page.locator('#entry [data-do=none][aria-pressed=true]').count(),0);
    assert.equal(await raw(),original);
    await tap('.pastOpen');
    const anchor = await choice('symptoms-0').boundingBox();
    await tap('.pastAll');
    assert.deepEqual(await choice('symptoms-0').boundingBox(),anchor);
    await choice('symptoms-1').tap();
    await choice('impact-0').tap();
    await choice('impact-0').focus();
    await page.keyboard.press('Space');
    assert.ok(await choice('impact-0').isChecked());
    await move(new Date(source+'T23:59:55+03:30'));
    assert.ok(await page.isDisabled('#pastAnswers .primary'));
    await move(time);
    assert.ok(await page.isEnabled('#pastAnswers .primary'));
    for (const [width,height] of [[320,568],[390,844],[800,390],[1360,940]]) {
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#pastAnswers, #pastAnswers .body, .pastDays, .pastRow, #pastAnswers .end')]
        .every(el=>el.scrollWidth<=el.clientWidth+1)));
    }
    await tap('#pastAnswers .primary');
    await page.waitForSelector('#checkEntry');
    assert.equal(await raw(),original);
    assert.doesNotMatch(await page.innerHTML('#checkEntry'),/PRIVATE|Bloating|Heavy|Other change/);
    await tap('[data-do=restoreAnswer][value=pain]');
    await tap('[data-do=restoreAnswer][value=pain]');
    await tap('#checkEntry .secondary');
    assert.equal(await page.inputValue('#entry.guided textarea'),'PRIVATE-DESTINATION');
    assert.equal(await page.getAttribute('#entry [name=pain][aria-pressed=true]','value'),'0');
    await tap('[data-do=checkEntry]');
    await tap('#checkEntry .primary');
    await page.waitForSelector('dialog',{state:'hidden'});
    const saved = await read();
    assert.deepEqual(saved,{...days,[target]:{flow:'Spotting',mood:'Okay',pain:0,symptoms:['Cramps','Fatigue'],impact:[],note:'PRIVATE-DESTINATION'}});
    assert.doesNotMatch(await raw(),/PRIVATE|Cramps/);
    await tap('.revisionAction');
    await tap('#revision .primary');
    await page.waitForSelector('dialog',{state:'hidden'});
    assert.deepEqual(await read(),days);
    const beforeLock = await raw();
    await tap('[data-do=log]');
    await tap('.pastOpen');
    await choice('pain-0').tap();
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-background')));
    await page.waitForSelector('#uncover');
    assert.doesNotMatch(await page.innerText('#screenCover'),/PRIVATE|Cramps|Fatigue/);
    await tap('#uncover');
    assert.ok(await choice('pain-0').isChecked());
    await page.clock.fastForward(301000);
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('#entry,#pastAnswers,.pastChoices').count(),0);
    assert.equal(await raw(),beforeLock);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline past answers, date isolation, Nowruz, keyboard, selective draft, guarded edits, review, undo, cover and lock');
} finally { await browser.close(); }
