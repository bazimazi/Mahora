import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { add } from '../web/model.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const pass='synthetic-daily-flow-test';
const errors=[];
try {
  for (const fa of [false,true]) {
    const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},timezoneId:'Asia/Tehran'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    const today=fa?'2025-03-23':'2024-03-03';
    const date=n=>add(today,n);
    await page.clock.install({time:new Date(today+'T12:00:00+03:30')});
    const days={
      [date(-8)]:{flow:'Spotting',pain:0,note:'PRIVATE-FLOW'},
      [date(-4)]:{flow:'Heavy',symptoms:[]},
      [date(-2)]:{mood:'Good',impact:['Sleep']}
    };
    await page.goto('http://127.0.0.1:4173/');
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
    const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const read=()=>page.evaluate(async pass=>{
      const {openVault}=await import('./vault.js');
      return (await openVault(JSON.parse(localStorage.getItem('mahora-v1')),pass)).data.days;
    },pass);
    const tap=s=>page.locator(s).tap();
    const day=n=>tap('.periodGrid [value="'+date(n)+'"]');
    const amount=(n,value)=>page.locator('.amountDay[data-date="'+date(n)+'"] button[value="'+value+'"]');
    const checked=async (n,value)=>assert.equal(await amount(n,value).getAttribute('aria-pressed'),'true');
    const closed=()=>page.waitForSelector('dialog',{state:'hidden'});
    const open=()=>tap('.hero [data-do=period]');
    const edit=()=>tap('.flowDaysOpen');
    const apply=()=>tap('#flowDays .primary');
    const review=()=>tap('#period .primary');
    const save=()=>tap('#periodReview .primary');
    const confirm=()=>page.check('#periodReview [name=confirmFlow]');
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    const original=await raw();
    await open();
    await tap('[data-boundary=prev]');
    await day(-9);
    await tap('[data-boundary=through]');
    await edit();
    assert.equal(await page.locator('.amountDay').count(),7);
    await checked(-4,'Heavy');
    assert.doesNotMatch(await page.innerHTML('#flowDays'),/PRIVATE|Sleep/);
    await amount(-9,'Light').tap();
    await amount(-8,'Medium').tap();
    await amount(-7,'Very heavy').tap();
    await amount(-6,'Light').tap();
    await amount(-6,'Light').tap();
    await amount(-5,'Light').focus();
    await page.keyboard.press(fa?'ArrowLeft':'ArrowRight');
    await page.keyboard.press('Space');
    await checked(-5,'Medium');
    await page.keyboard.press('PageDown');
    assert.equal(await page.locator('.amountDay').count(),3);
    await page.keyboard.press('Enter');
    await checked(0,'Medium');
    await amount(-2,'Heavy').tap();
    await tap('[data-flow-page="-1"]');
    await checked(-9,'Light');
    for (const [width,height] of [[320,568],[390,844],[800,390],[1360,940]]) {
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('.amountDay button')];
        return buttons.length===28 && buttons.every(b=>b.offsetWidth>=44 && b.offsetHeight>=44) &&
          [...document.querySelectorAll('#flowDays,.body,.amountTable,.amountHead span,.amountActions,.end')]
            .every(el=>el.scrollWidth<=el.clientWidth+1);
      }),'layout '+width);
    }
    await apply();
    assert.equal(await raw(),original);
    await edit();
    await tap('[data-reset-amounts]');
    assert.equal(await page.locator('.amountDay [aria-pressed=true]').count(),1);
    await checked(-4,'Heavy');
    await page.keyboard.press('Escape');
    await edit();
    await checked(-7,'Very heavy');
    await apply();
    await tap('[data-boundary=start]');
    await day(-8);
    await review();
    assert.doesNotMatch(await page.innerHTML('#periodReview'),/PRIVATE|Sleep/);
    await save();
    await page.waitForSelector('#periodReview .error:not(:empty)');
    assert.equal(await raw(),original);
    await tap('#periodReview .secondary');
    await edit();
    await checked(-8,'Medium');
    await checked(-7,'Very heavy');
    await apply();
    await review();
    await confirm();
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
    await save();
    await page.waitForSelector('#periodReview .error:not(:empty)');
    assert.equal(await raw(),original);
    await save();
    await closed();
    const expected=structuredClone(days);
    ['Medium','Very heavy','Period','Medium','Heavy','Period','Heavy','Period','Medium']
      .forEach((flow,i)=>{const d=date(i-8);expected[d]={...expected[d],flow};});
    assert.deepEqual(await read(),expected);
    assert.doesNotMatch(await raw(),/PRIVATE|Very heavy/);
    await open();
    await edit();
    await amount(-4,'Heavy').tap();
    await apply();
    await review();
    await page.waitForSelector('[name=confirmFlow]');
    await confirm();
    await save();
    await closed();
    assert.deepEqual((await read())[date(-4)],{flow:'Period',symptoms:[]});
    await tap('.revisionAction');
    await tap('#revision .primary');
    await closed();
    assert.deepEqual(await read(),expected);
    await open();
    await edit();
    await amount(-7,'Heavy').tap();
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-background')));
    await page.waitForSelector('#uncover');
    await tap('#uncover');
    await checked(-7,'Heavy');
    await page.clock.fastForward(301000);
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('#flowDays,#period,.amountDay').count(),0);
    assert.deepEqual(await read(),expected);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS encrypted offline flow amounts, paging, RTL, leap day, Nowruz, range edits, retry, undo, cover and lock');
} finally {await browser.close();}
