import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const url='http://127.0.0.1:4173/';
const pass='synthetic-midnight-pass';
const errors=[];
async function setup({date='2026-12-31',days={},encrypted=false,fa=false,width=390,height=844,travel=false}={}) {
  const page=await browser.newPage({timezoneId:travel ? undefined : 'Asia/Tehran',viewport:{width,height}});
  const cdp=travel && await page.context().newCDPSession(page);
  if(cdp) await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Tehran'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:new Date(date+'T23:59:15+03:30')});
  await page.goto(url);
  await page.evaluate(async ({days,encrypted,fa,pass})=>{
    await navigator.serviceWorker.ready;
    const {blank}=await import('./model.js');
    const {seal,makeKey}=await import('./vault.js');
    const data={...blank(),days};
    if(fa){data.calendar='fa';data.saturday=true;localStorage.setItem('mahora-language','fa');}
    const record=encrypted ? await seal(data,await makeKey(pass)) : {...data,storage:'plain'};
    localStorage.setItem('mahora-v1',JSON.stringify(record));
  },{days,encrypted,fa,pass});
  await page.context().setOffline(true);
  await page.reload();
  const click=s=>page.locator(s).click();
  if(encrypted){
    await page.fill('#unlock input',pass);
    await click('#unlock .primary');
  }
  await page.waitForSelector('.hero');
  const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
  const read=()=>page.evaluate(async pass=>{
    const {openVault}=await import('./vault.js');
    const record=JSON.parse(localStorage.getItem('mahora-v1'));
    return (record.storage==='plain' ? record : (await openVault(record,pass)).data).days;
  },pass);
  const move=async (day,signal=true)=>{
    await page.clock.setSystemTime(new Date(day+'T00:00:04+03:30'));
    if(signal)await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  };
  return {page,click,raw,read,move,cdp};
}
try {
  const before='2026-12-31',after='2027-01-01';
  {
    const days=Object.fromEntries(['2026-09-07','2026-10-05','2026-11-02','2026-11-30'].map(d=>[d,{flow:'Light'}]));
    const {page,click,move,raw}=await setup({days});
    const initial=await raw();
    await click('.hero [data-do=estimateReview]');
    assert.equal(await page.getAttribute('.startDate[aria-current]','value'),before);
    await click('.pastRanges > summary');
    await page.selectOption('#reviewLimit','3');
    await page.locator('.estimateRow summary').last().click();
    const row=await page.getAttribute('.estimateRow[open]','data-start');
    await move(after);
    assert.match(await page.innerText('.noRange'),/range has passed/);
    assert.equal(await page.locator('.startDate').count(),0);
    assert.equal(await page.inputValue('#reviewLimit'),'3');
    assert.equal(await page.getAttribute('.estimateRow[open]','data-start'),row);
    assert.ok(await page.locator('.estimateRow[open] summary').evaluate(el=>el===document.activeElement));
    assert.equal(await raw(),initial);
    await page.close();
  }
  {
    const {page,click,raw}=await setup({days:{[before]:{flow:'Light'}}});
    const initial=await raw();
    await click('.hero [data-do=estimateReview]');
    await click('[data-do=estimateSettings]');
    const usual=page.locator('#settings [name=usual]');
    assert.ok(await usual.evaluate(el=>el===document.activeElement));
    await usual.fill('28');
    await click('#settings [data-do=close]');
    await page.waitForSelector('#settingsExit');
    assert.equal(await raw(),initial);
    await page.close();
  }
  {
    const {page,click,move,raw,read}=await setup({days:{[before]:{mood:'Good'}}});
    const initial=await raw();
    await click('.savedMood summary');
    await move(after,false);
    await click('.checkin .mood[value=Good]');
    assert.equal(await raw(),initial);
    assert.match(await page.innerText('#toast'),/date changed/);
    assert.equal(await page.locator('.checkin [aria-pressed=true]').count(),0);
    await click('.checkin .mood[value=Good]');
    await page.waitForSelector('.savedMood summary');
    assert.equal(await page.innerText('.savedMood strong'),'Good');
    assert.deepEqual(await read(),{[before]:{mood:'Good'},[after]:{mood:'Good'}});
    await page.close();
  }
  {
    const {page,click,raw,read}=await setup({encrypted:true,width:320,height:568});
    const initial=await raw();
    await click('[data-do=log]');
    await click('.entryModes [value=steps]');
    await click('.entryNav [value=symptoms]');
    await page.fill('.symptomSearch input','tired');
    await click('[name=symptoms][value=Fatigue]');
    await click('.entryNav [value=notes]');
    await page.fill('#entry textarea','PRIVATE midnight');
    await page.evaluate(()=>document.querySelector('#entry textarea').setSelectionRange(2,7));
    await page.clock.fastForward(50000);
    await page.waitForSelector('#entry .dayChange');
    assert.equal(await page.evaluate(()=>document.activeElement.name),'note');
    assert.deepEqual(await page.locator('#entry textarea').evaluate(n=>[n.selectionStart,n.selectionEnd]),[2,7]);
    assert.equal(await page.inputValue('#entry [name=date]'),before);
    assert.equal(await page.getAttribute('#entry [name=date]','max'),after);
    assert.equal(await page.innerText('.entryBanner strong'),'Yesterday');
    assert.equal(await page.getAttribute('.entryStrip [aria-current=date]','value'),after);
    assert.equal(await page.getAttribute('.entryStrip .editingDay','value'),before);
    assert.doesNotMatch(await page.innerText('.dayChange'),/PRIVATE|Fatigue/);
    assert.ok(await page.locator('.dayChange').evaluate(e=>e.scrollWidth<=e.clientWidth));
    await click('[data-do=openToday]');
    assert.doesNotMatch(await page.innerText('#entryReview'),/PRIVATE|Fatigue/);
    await click('#entryReview .secondary');
    assert.equal(await page.inputValue('.symptomSearch input'),'tired');
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE midnight');
    assert.equal(await raw(),initial);
    await click('[data-do=openToday]');
    await click('[data-do=saveDraft]');
    await page.waitForSelector('.priorEntrySaved');
    assert.equal(await page.inputValue('#entry.guided [name=date]'),after);
    assert.equal(await page.inputValue('#entry textarea'),'');
    assert.deepEqual(await read(),{[before]:{symptoms:['Fatigue'],note:'PRIVATE midnight'}});
    assert.doesNotMatch(await raw(),/PRIVATE|Fatigue/);
    await page.close();
  }
  {
    const {page,click,move,read}=await setup({date:'2025-03-20',fa:true});
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
    await click('[name=pain][value="0"]');
    await click('[data-do=checkEntry]');
    await click('[data-do=restoreAnswer][value=pain]');
    await move('2025-03-21');
    assert.match(await page.innerText('#checkEntry .dayChange'),/امروز/);
    assert.doesNotMatch(await page.innerText('#checkEntry .dayChange'),/[a-z]/i);
    assert.equal(await page.isChecked('[name=continueEntry]'),false);
    assert.equal(await page.isDisabled('#checkEntry .primary'),true);
    await click('[data-do=restoreAnswer][value=pain]');
    await page.check('[name=continueEntry]');
    await click('#checkEntry .primary');
    await page.waitForSelector('.priorEntrySaved');
    assert.equal(await page.inputValue('#entry [name=date]'),'2025-03-21');
    assert.deepEqual(await read(),{'2025-03-20':{pain:0}});
    await page.close();
  }
  {
    const {page,click,move,raw}=await setup({days:{[before]:{note:'PRIVATE today'}}});
    const initial=await raw();
    await click('[data-do=log]');
    await click('.entryNav [value=flow]');
    await click('[name=flow][value=Light]');
    await click('[data-do=checkEntry]');
    await move('2026-12-30');
    assert.equal(await page.isDisabled('#checkEntry .primary'),true);
    assert.match(await page.innerText('.dayChange'),/ahead/);
    await click('#checkEntry .secondary');
    assert.ok(await page.isDisabled('#entry .primary'));
    await click('[data-do=openToday]');
    assert.ok(await page.isDisabled('[data-do=saveDraft]'));
    await click('#entryReview .secondary');
    await move(before);
    assert.equal(await page.locator('.dayChange').count(),0);
    assert.equal(await page.isDisabled('#entry .primary'),false);
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE today');
    assert.equal(await raw(),initial);
    await page.close();
  }
  {
    const {page,click,move}=await setup({width:1360,height:940});
    await click('nav [value=Calendar]');
    await click('[data-do=markPeriod]');
    await click('.monthGrid [value="2026-12-28"]');
    await move(after);
    assert.equal(await page.getAttribute('.monthGrid .selected','value'),'2026-12-28');
    assert.equal(await page.locator('.monthGrid .previewBand').count(),1);
    await click('[data-do=cancelMark]');
    await click('nav [value=Today]');
    await click('[data-do=log]');
    await click('#entryMonth [data-do=entryStep][value="-1"]');
    const cursor=await page.getAttribute('#entryMonth [tabindex="0"]','value');
    await move('2027-01-02');
    assert.equal(await page.getAttribute('#entryMonth [tabindex="0"]','value'),cursor);
    assert.equal(await page.inputValue('#entry [name=date]'),after);
    await click('[data-do=openToday]');
    assert.equal(await page.inputValue('#entry [name=date]'),'2027-01-02');
    await page.close();
  }
  {
    const {page,click,raw,move}=await setup({encrypted:true});
    const initial=await raw();
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
    await page.fill('#entry textarea','PRIVATE covered');
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-background')));
    await page.waitForSelector('#uncover');
    await move(after);
    assert.doesNotMatch(await page.innerText('#screenCover'),/PRIVATE|Dec 31|Jan 1/);
    await click('#uncover');
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE covered');
    assert.equal(await page.inputValue('#entry [name=date]'),before);
    assert.equal(await page.getAttribute('.entryStrip [aria-current=date]','value'),after);
    await page.clock.fastForward(301000);
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('#entry,.dayChange').count(),0);
    assert.equal(await raw(),initial);
    await page.close();
  }
  {
    const {page,click,raw,move}=await setup();
    await page.evaluate(()=>localStorage.removeItem('mahora-v1'));
    await page.reload();
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
    await page.fill('#entry textarea','PRIVATE first save');
    await click('#entry .primary');
    await page.waitForSelector('#privacy');
    await move('2026-12-30');
    await click('.plainOption summary');
    await click('#privacy [data-do=plain]');
    await page.waitForSelector('#privacy .error:not(:empty)');
    assert.equal(await raw(),null);
    await click('#privacy .secondary');
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE first save');
    assert.ok(await page.isDisabled('#entry .primary'));
    await move(after);
    await click('#entry .primary');
    await click('.plainOption summary');
    await click('#privacy [data-do=plain]');
    await page.waitForSelector('dialog',{state:'hidden'});
    assert.deepEqual(JSON.parse(await raw()).days,{[before]:{note:'PRIVATE first save'}});
    assert.match(await page.innerText('.saveConfirmation [role=status]'),/Dec 31/);
    await page.close();
  }
  {
    const {page,click,raw,cdp}=await setup({travel:true});
    const initial=await raw();
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
    await click('#entry .mood[value=Okay]');
    await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Tokyo'});
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await page.getAttribute('#entry [name=date]','max'),after);
    assert.equal(await page.inputValue('#entry [name=date]'),before);
    await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'America/New_York'});
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await page.locator('.dayChange').count(),0);
    assert.equal(await page.getAttribute('#entry .mood[aria-pressed=true]','value'),'Okay');
    assert.equal(await raw(),initial);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS offline midnight, stale mood, encrypted draft, Nowruz, rollback, marking, cover, lock, first save and time zones');
} finally { await browser.close(); }
