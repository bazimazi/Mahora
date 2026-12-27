import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const url = 'http://127.0.0.1:4173/';
const password = 'synthetic-checkin-test';
try {
  const profile = await browser.newContext({viewport:{width:390,height:820}});
  profile.setDefaultTimeout(11000);
  const errors = [];
  profile.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const page = await profile.newPage();
  const $ = s=>page.locator(s);
  const click = s=>$(s).click();
  const review = ()=>click('#entry [data-do=checkEntry]');
  const back = ()=>click('#checkEntry .secondary');
  const save = ()=>click('#checkEntry .primary');
  const answer = id=>'[data-do=editAnswer][value='+id+']';
  const restore = id=>click('[data-do=restoreAnswer][value='+id+']');
  const current = d=>page.waitForFunction(date=>document.querySelector('#entry')?.entryDate===date,d);
  const raw = ()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
  const read = ()=>page.evaluate(async pass=>{
    const {openVault}=await import('./vault.js');
    return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
  },password);
  const unlock = async p=>{
    await p.fill('#unlock input',password);
    await p.click('#unlock .primary');
    await p.click('[data-do=log]');
    await p.click('.entryModes [value=all]');
  };
  await page.goto(url);
  const [today,yesterday,two] = await page.evaluate(async pass=>{
    await navigator.serviceWorker.ready;
    const {blank,todayKey,add}=await import('./model.js');
    const {makeKey,seal}=await import('./vault.js');
    const today=todayKey(), yesterday=add(today,-1), two=add(today,-2);
    const data=blank();
    data.days[two]={flow:'Medium',pain:0,mood:'Okay',symptoms:[],impact:['Sleep'],note:'PRIVATE-original'};
    data.days[yesterday]={flow:'Spotting',pain:6,symptoms:['Acne'],note:'PRIVATE-next'};
    localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    return [today,yesterday,two];
  },password);
  await profile.setOffline(true);
  await page.reload();
  await unlock(page);
  const initial=await raw();
  await review();
  assert.ok(await $('#checkEntry .primary').isDisabled());
  assert.equal(await $('.nextCheckin').count(),0);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'checkEntry');
  await click('.entryStrip [value="'+two+'"]');
  await click('#entry [name=flow][value=Medium]');
  await click('#entry [name=pain][value="7"]');
  await click('#entry .mood[value=Good]');
  await click('#entry [name=symptoms][value=Headache]');
  await click('#entry [data-do=unaffected]');
  await page.fill('.symptomSearch input','cramp');
  await page.fill('#entry textarea','PRIVATE-new');
  await page.selectOption('#entry [name=context]','Other change');
  await review();
  assert.doesNotMatch(await $('#checkEntry').innerHTML(),/PRIVATE|Acne|Spotting/);
  assert.match(await $(answer('symptoms')).innerText(),/Headache/);
  assert.equal(await $('[data-do=restoreAnswer]').count(),6);
  assert.equal(await $('.nextCheckin input').isChecked(),false);
  assert.match(await $('.nextCheckin').innerText(),/already|has an entry/);
  await page.check('[name=continueEntry]');
  for(const key of ['flow','mood','pain','symptoms','impact','context']) await restore(key);
  for(const [section,value] of [['flow','Medium'],['mood','Okay'],['pain','0 / 10'],['symptoms','No symptoms'],
      ['impact','Sleep'],['change','Not recorded']])
    assert.ok((await $(answer(section)).innerText()).includes(value),section);
  assert.ok(await $('[name=continueEntry]').isChecked());
  await restore('symptoms');
  await restore('impact');
  await restore('flow');
  assert.match(await $(answer('flow')).innerText(),/Removed/);
  await restore('flow');
  assert.equal(await raw(),initial);
  await click(answer('symptoms'));
  assert.equal(await $('.symptomSearch input').inputValue(),'');
  assert.ok(await $('[name=symptoms][value=Headache]').isVisible());
  assert.equal(await $('#entry textarea').inputValue(),'PRIVATE-new');
  await review();
  assert.equal(await $('.nextCheckin input').isChecked(),false);
  await click(answer('notes'));
  assert.equal(await page.evaluate(()=>document.activeElement.name),'note');
  await review();
  for(const [width,height] of [[320,568],[360,740],[768,820],[840,390],[1360,940]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('dialog,#checkEntry,.body,.end,.answerLink')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+width);
    assert.ok(await $('.nextCheckin').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  }
  // A full store must leave the draft on its original day. Reopening review
  // is an explicit choice to advance after a subsequent, successful save.
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='mahora-v1'){
        Storage.prototype.setItem=write;
        throw new DOMException('Synthetic storage limit','QuotaExceededError');
      }
      return write.call(this,key,value);
    };
  });
  await page.check('[name=continueEntry]');
  await save();
  await $('#entry .error:not(:empty)').waitFor();
  await current(two);
  assert.equal(await $('#entry textarea').inputValue(),'PRIVATE-new');
  assert.equal(await raw(),initial);
  await review();
  assert.equal(await $('.nextCheckin input').isChecked(),false);
  await page.check('[name=continueEntry]');
  await save();
  await current(yesterday);
  assert.ok(await $('.priorEntrySaved').isVisible());
  assert.equal(await $('#entry textarea').inputValue(),'PRIVATE-next');
  const saved=await read();
  assert.deepEqual(saved[two],{flow:'Medium',mood:'Okay',pain:0,symptoms:['Headache'],impact:[],note:'PRIVATE-new'});
  assert.deepEqual(saved[yesterday],{flow:'Spotting',pain:6,symptoms:['Acne'],note:'PRIVATE-next'});
  await click('#entry [name=pain][value="0"]');
  await review();
  await page.check('[name=continueEntry]');
  await save();
  await current(today);
  assert.equal(await $('#entry [aria-pressed=true]').count(),0);
  assert.equal(await $('#entry textarea').inputValue(),'');
  assert.equal((await read())[yesterday].pain,0);
  assert.equal((await read())[today],undefined);
  await click('#entry [name=flow][value=Heavy]');
  await review();
  // A concurrent edit must not erase the open review or silently replace it.
  const second=await profile.newPage();
  await second.goto(url);
  await unlock(second);
  await second.click('#entry [name=flow][value=Light]');
  await second.click('#entry .primary');
  await $('#checkEntry .updateNotice').waitFor();
  await save();
  await $('#resolve').waitFor();
  await click('#resolve .secondary');
  assert.equal(await $('#entry [name=flow][aria-pressed=true]').getAttribute('value'),'Heavy');
  await review();
  // Closing a locked editor with a stale snapshot reloads the other tab's
  // journal. Check redaction immediately, then wait for that navigation.
  const refreshed = page.waitForEvent('load');
  const cleared = await page.evaluate(()=>{
    window.dispatchEvent(new StorageEvent('storage',{key:'mahora-lock-now',newValue:'1'}));
    return !!document.querySelector('#unlock') && !document.querySelector('#checkEntry,#entry,.answerRow');
  });
  assert.ok(cleared);
  await refreshed;
  await $('#unlock').waitFor();
  assert.equal(await $('#checkEntry,#entry,.answerRow').count(),0);
  assert.equal((await read())[today].flow,'Light');
  await second.close();
  await page.evaluate(()=>localStorage.setItem('mahora-language','fa'));
  await page.reload();
  await unlock(page);
  await page.setViewportSize({width:320,height:645});
  await click('.entryStrip [value="'+two+'"]');
  await click('#entry [name=pain][value="5"]');
  await review();
  assert.match(await $(answer('pain')).innerText(),/۵/);
  assert.doesNotMatch(await $('#checkEntry').innerText(),/PRIVATE|Headache|Review|Next day/);
  await restore('pain');
  await back();
  assert.equal(await $('#entry [name=pain][aria-pressed=true]').getAttribute('value'),'0');
  // First save still requires an explicit storage choice. Cancel preserves the draft.
  const fresh=await browser.newPage({viewport:{width:360,height:720}});
  fresh.setDefaultTimeout(10000);
  await fresh.goto(url);
  await fresh.click('[data-do=log]');
  await fresh.click('.entryModes [value=all]');
  await fresh.click('.entryStrip [value="'+yesterday+'"]');
  await fresh.click('#entry [data-do=none]');
  for(let i=0;i<2;i++){
    await fresh.click('[data-do=checkEntry]');
    await fresh.check('[name=continueEntry]');
    await fresh.click('#checkEntry .primary');
    await fresh.waitForSelector('#privacy');
    if(i===0){
      await fresh.click('#privacy .secondary');
      assert.equal(await fresh.getAttribute('#entry [data-do=none]','aria-pressed'),'true');
      assert.equal(await fresh.evaluate(()=>localStorage.getItem('mahora-v1')),null);
    }
  }
  await fresh.click('.plainOption summary');
  await fresh.click('#privacy [data-do=plain]');
  await fresh.waitForSelector('.priorEntrySaved');
  assert.equal(await fresh.inputValue('#entry [name=date]'),today);
  assert.equal(await fresh.locator('#entry [aria-pressed=true]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS offline entry review, field undo and redo, notes, date isolation, backfill, storage retry, first save, two windows, lock and Persian');
} finally { await browser.close(); }
