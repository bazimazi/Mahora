// Every app action uses real key presses. DOM queries only inspect focus and outcomes.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {add,todayKey} from '../web/model.js';
import {makeKey,openVault,seal} from '../web/vault.js';
import {fixtures,passphrase} from '../tools/study-kit.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const today=todayKey(), yesterday=add(today,-1);
try {
  for(const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:390,height:700},forcedColors:'active',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7500);
    const press=key=>page.keyboard.press(key);
    const wait=selector=>page.waitForSelector(selector);
    const focus=async selector=>{
      await wait(selector);
      const traversed=[];
      for(let i=0;i<100;i++){
        const info=await page.evaluate(s=>{
          const el=document.activeElement, rect=el.getBoundingClientRect();
          return {found:el.matches(s),tag:el.dataset.do||el.id||el.name||el.tagName,
            onscreen:rect.bottom>0 && rect.top<innerHeight && rect.left<innerWidth && rect.right>0};
        },selector);
        if(info.found){
          assert.ok(info.onscreen,'Off-screen keyboard focus '+selector);
          return;
        }
        traversed.push(info.tag);
        await press('Tab');
      }
      throw Error('Cannot tab to '+selector+' via '+traversed.slice(-20).join(' '));
    };
    const activate=async selector=>{await focus(selector);await press('Enter');};
    const type=async selector=>{await focus(selector);await page.keyboard.type(passphrase);};
    const read=async()=> (await openVault(await page.evaluate(()=>JSON.parse(localStorage.getItem('mahora-v1'))),passphrase)).data;
    const unlock=async()=>{await type('#unlock input');await press('Enter');await wait('.hero');};
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang=>{await navigator.serviceWorker.ready;localStorage.setItem('mahora-language',lang);},language);
    await page.context().setOffline(true);
    await page.reload();
    await activate('.startDates [value="'+yesterday+'"]');
    await type('#privacy [name=password]');
    await type('#privacy [name=repeat]');
    await activate('#privacy .primary');
    await wait('header [data-do=lock]');
    assert.deepEqual((await read()).days,{[yesterday]:{flow:'Period'}});
    await activate('nav [value=Calendar]');
    await focus('.monthGrid .date.selected');
    if(await page.locator('.monthGrid .date.selected').getAttribute('value')===today) await press(language==='fa'?'ArrowRight':'ArrowLeft');
    await focus('.monthGrid .selected[value="'+yesterday+'"]');
    await activate('.dayActions [data-do=entry]');
    await activate('.entryNav [value=pain]');
    await activate('#entry [name=pain][value="0"]');
    await activate('#entry .end .primary');
    await page.waitForSelector('#entry',{state:'detached'});
    assert.deepEqual((await read()).days[yesterday],{flow:'Period',pain:0});
    await activate('header [data-do=hide]');
    await activate('#uncover');
    await activate('header [data-do=lock]');
    await unlock();
    console.log(language,'PASS encrypted first save, calendar correction, pain zero, screen cover and unlock');
    for (const fixture of ['cycles','visit']) {
      const data=fixtures(today,language)[fixture];
      const blob=await seal(data,await makeKey(passphrase));
      await page.evaluate(b=>localStorage.setItem('mahora-v1',JSON.stringify(b)),blob);
      await page.reload();
      await unlock();
      if(fixture==='cycles'){
        await activate('.hero [data-do=estimateReview]');
        await wait('#estimateReview');
        await press('Escape');
        await activate('header [data-do=settings]');
        await activate('.cyclePrefs summary');
        await focus('#settings [name=estimates]');
        await press('Space');
        await activate('#settings .primary');
        await page.waitForSelector('#settings',{state:'detached'});
        assert.deepEqual(await read(),{...data,estimates:false});
      } else {
        await activate('nav [value=Insights]');
        await activate('[data-do=report]');
        await activate('.visitRange summary');
        await activate('.presets [value="30"]');
        await activate('#summary .primary');
        await activate('.fileToggle');
        const text=await page.textContent('#reportText');
        assert.ok(text.length>50);
        for(const score of language==='fa'?['درد ۰ از ۱۰','درد ۵ از ۱۰']:['Pain 0/10','Pain 5/10'])
          assert.ok(text.includes(score),'Preview must include both recorded pain scores');
        for(const entry of Object.values(data.days))assert.ok(!text.includes(entry.note));
        await press('Escape');
        assert.deepEqual(await read(),data);
      }
      console.log(language,'PASS',fixture,'with keyboard and forced colors');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
