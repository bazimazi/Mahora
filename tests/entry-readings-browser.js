import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { add } from '../web/model.js';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const errors = [];
try {
  for (const simple of [true,false]) for (const fa of [false,true]) {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Tehran'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    const today = fa ? '2025-03-22' : '2024-03-02';
    const date = n=>add(today,n);
    const pass = 'synthetic-guided-dates';
    await page.clock.install({time:new Date(today+'T12:00:00+03:30')});
    await page.goto('http://127.0.0.1:4173/');
    const days = {
      [date(-3)]:{flow:'Light',mood:'Good',pain:8,symptoms:['Cramps'],impact:[],note:'PRIVATE',context:'Other change'},
      [date(-1)]:{flow:'Spotting',pain:0,symptoms:[],impact:['Sleep'],note:'PRIVATE next day'},
    };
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
    const read = ()=>page.evaluate(async pass=>{
      const {openVault}=await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass);
    const $ = s=>page.locator(s);
    const tap = s=>$(s).tap();
    const day = n=>'.entryStrip [value="'+date(n)+'"]';
    const topics = async()=>{
      if (simple && await $('.pickAgain').isVisible()) {
        await tap('.pickAgain');
        assert.equal(await $('.reading').count(),0);
        assert.ok(!await quick());
      }
    };
    const jump = async step=>{
      await topics();
      await tap('.entryNav [value='+step+']');
    };
    const onDay = async (n,step)=>{
      await $(day(n)+'.editingDay').waitFor();
      assert.equal(await $('.entryNav [aria-current]').getAttribute('value'),step);
      assert.ok(await $('#'+step).isVisible());
    };
    const quick = ()=>$('.advanceDay').isVisible();
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await tap('[data-do=log]');
    const original = await raw();
    const ordinary = await $(day(-3)).getAttribute('aria-label');
    assert.equal(await $('#entry .entryChoice > svg,#entry .mood > svg,#entry .entryTick').count(),0);
    if (!simple) await tap('.entryModes [value=steps]');
    for (const [step,mark] of [['flow','.entryDrop'],['mood','.face'],['symptoms','[data-kind=symptoms]'],
                               ['impact','[data-kind=zero]'],['notes','[data-kind=noted]'],['pain','[data-kind=high]']]) {
      await jump(step);
      const choices = $('#'+step+' :is(.entryChoice,.mood)');
      assert.equal(await choices.locator('.entryTick').count(),await choices.count());
      assert.equal(await choices.locator(':scope > svg').count(),step==='pain'?0:await choices.count());
      assert.equal(await $(day(-3)+' '+mark).count(),1);
      assert.doesNotMatch(await $('.entryWhen').innerHTML(),/PRIVATE|Cramps|Other change|Sleep/);
      assert.equal(await $(day(-2)+' .reading').getAttribute('data-kind'),'missing');
      assert.ok(!await quick());
    }
    assert.equal(await $(day(-1)+' .reading').getAttribute('data-score'),fa?'۰':'0');
    if (simple) {
      // Browse to an empty month and back without changing the editing day.
      await $(day(0)).focus();
      await page.keyboard.press('PageUp');
      await page.keyboard.press('PageUp');
      assert.equal(await $('.entryDay .reading').count(),0);
      assert.ok(!await $('.readingKey').isVisible());
      assert.equal(await $('#entry [name=date]').inputValue(),today);
      await tap('.weekReturn');
      assert.equal(await $(day(-1)+' .reading').getAttribute('data-score'),fa?'۰':'0');
      assert.equal(await $('#entryMonth .entryDay').count(),0);
      assert.equal(await raw(),original);
    }
    await tap('.expandDates');
    assert.equal(await $('#entryMonth .editingDay .reading').getAttribute('data-kind'),'missing');
    await tap('#entryMonth [data-do=entryStep][value="-1"]');
    const chosen='#entryMonth [value="'+date(-3)+'"]';
    assert.equal(await $(chosen+' .reading').getAttribute('data-score'),fa?'۸':'8');
    await $(chosen).focus();
    await page.keyboard.press('Enter');
    await onDay(-3,'pain');
    const y = async()=>$('#pain [value="5"]').evaluate(el=>el.offsetTop);
    const top = await y();
    await tap('#pain [value="5"]');
    assert.equal(await y(),top);
    assert.ok(await quick());
    if (simple) {
      await tap('.topicUndo');
      assert.ok(!await quick());
      await tap('.topicUndo');
      assert.ok(await quick());
    }
    assert.equal(await $(day(-3)+' .reading').getAttribute('data-score'),fa?'۸':'8');
    await jump('mood');
    assert.ok(!await quick());
    await tap('#mood [value=Low]');
    assert.ok(!await quick());
    await tap('#mood [value=Good]');
    await jump('pain');
    await tap(day(-2));
    await tap('#entryReview [data-do=discardDraft]');
    await onDay(-2,'pain');
    assert.equal(await raw(),original);
    await tap('#pain [value="0"]');
    assert.equal(await $('.advanceDay').getAttribute('value'),date(-1));
    await page.evaluate(()=>{
      const previous=Storage.prototype.setItem;
      Storage.prototype.setItem=function(name,value){
        if(name==='mahora-v1'){
          Storage.prototype.setItem=previous;
          throw new DOMException('Full','QuotaExceededError');
        }
        return previous.call(this,name,value);
      };
    });
    await tap('.advanceDay');
    await $('#entry .error:not(:empty)').waitFor();
    await onDay(-2,'pain');
    assert.equal(await raw(),original);
    await tap('.advanceDay');
    await onDay(-1,'pain');
    assert.equal(await $(day(-2)+' .reading').getAttribute('data-kind'),'zero');
    assert.equal(await $('#entry textarea').inputValue(),'PRIVATE next day');
    assert.ok(!await quick());
    assert.deepEqual(await read(),{...days,[date(-2)]:{pain:0}});
    await jump('symptoms');
    await tap('#symptoms [value=Fatigue]');
    await tap(day(0));
    await tap('#entryReview [data-do=saveDraft]');
    await onDay(0,'symptoms');
    assert.equal(await $('#symptoms [aria-pressed=true]').count(),0);
    assert.equal(await $(day(-1)+' .reading').getAttribute('data-score'),fa?'۱':'1');
    assert.deepEqual(await read(),{...days,[date(-2)]:{pain:0},[date(-1)]:{...days[date(-1)],symptoms:['Fatigue']}});
    await tap('#symptoms [data-do=none]');
    assert.ok(!await quick());
    await topics();
    await tap('.entryModes [value=all]');
    assert.equal(await $('.reading').count(),0);
    assert.equal(await $(day(-3)).getAttribute('aria-label'),ordinary);
    await tap(simple?'.entryModes [value=simple]':'.entryModes [value=steps]');
    await jump('symptoms');
    await page.clock.fastForward(301000);
    await $('#unlock').waitFor();
    assert.equal(await $('.reading,.advanceDay').count(),0);
    assert.doesNotMatch(await raw(),/PRIVATE|Fatigue/);
    await page.close();
  }
  // First save can be cancelled at the protection choice. Neither the date
  // nor the new answer should be lost, and no data should be stored yet.
  const first = await browser.newPage({viewport:{width:320,height:568}});
  first.setDefaultTimeout(15000);
  first.on('pageerror',e=>errors.push(e.message));
  await first.goto('http://127.0.0.1:4173/');
  await first.click('[data-do=log]');
  await first.click('.entryModes [value=steps]');
  await first.click('.entryNav [value=impact]');
  await first.click('.entryStrip button:nth-child(6)');
  const prior = await first.inputValue('#entry [name=date]');
  await first.click('#impact [data-do=unaffected]');
  await first.click('.advanceDay');
  await first.click('#privacy .secondary');
  assert.equal(await first.inputValue('#entry [name=date]'),prior);
  assert.equal(await first.evaluate(()=>localStorage.getItem('mahora-v1')),null);
  await first.click('.advanceDay');
  await first.click('.plainOption summary');
  await first.click('#privacy [data-do=plain]');
  await first.waitForSelector('.priorEntrySaved');
  assert.equal(await first.evaluate(()=>document.querySelector('#entry').guideStep),'impact');
  assert.equal(await first.inputValue('#entry [name=date]'),add(prior,1));
  assert.deepEqual(await first.evaluate(()=>JSON.parse(localStorage.getItem('mahora-v1')).days),
    {[prior]:{impact:[]}});
  await first.close();
  assert.deepEqual(errors,[]);
  console.log('PASS Simple and guided saved readings, dates across leap day and Nowruz, keyboard, topic continuity, privacy, save retry and lock');
} finally { await browser.close(); }
