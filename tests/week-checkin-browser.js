import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {add} from '../web/model.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const pass='synthetic-weekly-records';
const errors=[];
try {
  for(const fa of [false,true]) {
    const profile=await browser.newContext({hasTouch:true,viewport:{width:390,height:844},timezoneId:'Asia/Tehran'});
    profile.setDefaultTimeout(20000);
    profile.on('page',p=>p.on('pageerror',err=>errors.push(err.message)));
    const today=fa?'2025-03-22':'2024-03-02';
    const date=n=>add(today,n);
    const open=async()=>{
      const page=await profile.newPage();
      await page.clock.install({time:new Date(today+'T12:00:00+03:30')});
      await page.goto('http://127.0.0.1:4173/');
      return page;
    };
    const unlock=async p=>{
      await p.fill('#unlock input',pass);
      await p.click('#unlock .primary');
      await p.waitForSelector('.hero');
    };
    const page=await open();
    const days={[date(-5)]:{pain:0,note:'PRIVATE saved',flow:'Light',symptoms:['Headache']},
      [date(-3)]:{mood:'Low',pain:8},[today]:{mood:'Good'}};
    await page.evaluate(async ({fa,days,pass})=>{
      await navigator.serviceWorker.ready;
      const {blank}=await import('./model.js');
      const {makeKey,seal}=await import('./vault.js');
      const data={...blank(),days};
      if(fa){data.calendar='fa';data.saturday=true;localStorage.setItem('mahora-language','fa');}
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
    },{fa,days,pass});
    await profile.setOffline(true);
    await page.reload();
    await unlock(page);
    const $=sel=>page.locator(sel);
    const tap=sel=>$(sel).tap();
    const back=()=>page.keyboard.press('Escape');
    const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const read=()=>page.evaluate(async pass=>{
      const {openVault}=await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass);
    const day=n=>'.weekDates [value="'+date(n)+'"]';
    const save=()=>tap('#weekCheckin .primary');
    const close=()=>$('dialog').waitFor({state:'hidden'});
    const original=await raw();
    await tap('[data-do=log]');
    await tap('.entryModes [value=all]');
    await tap('#pain [value="3"]');
    await tap('.weekOpen');
    assert.ok(await $('.weekBlocked').isVisible());
    assert.ok(await $('#pain [value="3"][aria-pressed=true]').isVisible());
    await tap('#pain [value="3"]');
    await tap('.entryWeekNav [value="-1"]');
    await tap('.weekOpen');
    assert.equal(await $('.weekDates button').first().getAttribute('value'),date(-13));
    await back();
    await tap('.weekReturn');
    await tap('.weekOpen');
    assert.equal(await $('.weekDates button').count(),7);
    assert.ok(await $('#weekCheckin .primary').isDisabled());
    assert.doesNotMatch(await $('#weekCheckin').innerHTML(),/PRIVATE|Headache|Light/);
    if(fa) assert.doesNotMatch(await $('#weekCheckin').innerText(),/Mood|Pain|Saved|New answers|Choose only/);
    await tap('.weekMoods [value=Good]');
    await tap('.weekPain [value="0"]');
    await $(day(-6)).focus();
    await page.keyboard.press(fa?'ArrowLeft':'ArrowRight');
    assert.equal(await page.evaluate(()=>document.activeElement.value),date(-5));
    assert.equal(await $('.weekPain button:disabled').count(),11);
    assert.equal(await $('.weekPain [aria-pressed=true]').getAttribute('value'),'0');
    await tap('.weekMoods [value=Okay]');
    await tap(day(-3));
    assert.equal(await $('.weekQuestion button:disabled').count(),16);
    await tap(day(-2));
    await tap('.weekPain [value="10"]');
    await tap('.weekPain [value="10"]');
    assert.equal(await $('.hasDraft').count(),2);
    await tap('.weekPain [value="4"]');
    await save();
    assert.equal(await $('.weekReview button').count(),3);
    assert.doesNotMatch(await $('.weekReview').innerHTML(),/PRIVATE|Headache|Light/);
    await tap('.weekReview button:last-child');
    await tap('.weekPain [value="6"]');
    await back();
    assert.ok(await $('.weekDiscard').isVisible());
    await back();
    assert.equal(await $('.weekPain [aria-pressed=true]').getAttribute('value'),'6');
    await save();
    assert.equal(await raw(),original);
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
    const saveLabel=await $('#weekCheckin .primary').innerText();
    await page.evaluate(()=>new Promise(acquired=>{
      navigator.locks.request('mahora-v1',()=>new Promise(release=>{
        window.resumeWriter=release;
        acquired();
      }));
    }));
    await save();
    await $('dialog > .spoken[role=status]:not(:empty)').waitFor({state:'attached'});
    assert.equal(await $('#weekCheckin .primary').innerText(),fa?'در حال ذخیره…':'Saving…');
    assert.equal(await raw(),original);
    await page.evaluate(()=>window.resumeWriter());
    await $('#weekCheckin .error:not(:empty)').waitFor();
    assert.equal(await $('#weekCheckin .primary').innerText(),saveLabel);
    assert.equal(await $('dialog > .spoken').count(),0);
    assert.equal(await raw(),original);
    await save();
    await close();
    assert.deepEqual(await read(),{...days,[date(-6)]:{mood:'Good',pain:0},
      [date(-5)]:{...days[date(-5)],mood:'Okay'},[date(-2)]:{pain:6}});
    await tap('.revisionAction');
    await tap('#revision .primary');
    await close();
    assert.deepEqual(await read(),days);
    const other=await open();
    await unlock(other);
    await tap('[data-do=log]');
    await tap('.weekOpen');
    await tap(day(0));
    await tap('.weekPain [value="0"]');
    await tap(day(-6));
    await tap('.weekMoods [value=Okay]');
    await save();
    await other.click('[data-do=log]');
    await other.click('#pain [value="8"]');
    await other.fill('textarea','PRIVATE concurrent');
    await other.click('#entry .primary');
    await $('#weekCheckin .updateNotice').waitFor();
    await save();
    await $('#resolve').waitFor();
    await tap('#resolve [value=saved]');
    await tap('#resolve .primary');
    await close();
    assert.deepEqual(await read(),{...days,[today]:{mood:'Good',pain:8,note:'PRIVATE concurrent'},[date(-6)]:{mood:'Okay'}});
    await tap('[data-do=log]');
    await tap('.weekOpen');
    await tap('.weekPain [value="3"]');
    await page.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'mahora-lock-now',newValue:'1'})));
    await $('#unlock').waitFor();
    assert.equal(await $('#weekCheckin,#entry,.weekPanel').count(),0);
    await profile.close();
  }
  const fresh=await browser.newPage({viewport:{width:320,height:568}});
  fresh.setDefaultTimeout(15000);
  await fresh.goto('http://127.0.0.1:4173/');
  await fresh.click('[data-do=log]');
  await fresh.click('.weekOpen');
  await fresh.click('.weekPain [value="0"]');
  await fresh.click('#weekCheckin .primary');
  await fresh.click('#weekCheckin .primary');
  await fresh.waitForSelector('#privacy');
  await fresh.keyboard.press('Escape');
  assert.equal(await fresh.locator('.weekReview button').count(),1);
  await fresh.keyboard.press('Escape');
  await fresh.keyboard.press('Escape');
  await fresh.click('.weekDiscard');
  await fresh.waitForSelector('#entry');
  assert.equal(await fresh.evaluate(()=>localStorage.getItem('mahora-v1')),null);
  assert.deepEqual(errors,[]);
  console.log('PASS weekly mood and pain, drafts, saved zero, previous week, keyboard, date boundaries, review, retry, undo, first-save cancellation, conflict and lock');
} finally { await browser.close(); }
