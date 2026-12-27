// Sustained, offline journal editing. Use a fresh profile and no real health records.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {blank,add,todayKey} from '../web/model.js';
import {makeKey,seal,readSession} from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const pass='synthetic-endurance-123';
const today=todayKey(), rounds=50;
try {
  for (const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const expected=blank();
    if (language==='fa') {expected.calendar='fa'; expected.saturday=true;}
    for(let i=0;i<1825;i++) expected.days[add(today,-i)]={
      mood:'Good',note:'Synthetic day '+i,...(i%28>=23 ? {flow:'Light'} : {})
    };
    const secret=await makeKey(pass);
    const initial=await seal(expected,secret);
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async ({initial,language})=>{
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-v1',JSON.stringify(initial));
      localStorage.setItem('mahora-language',language);
    },{initial,language});
    await page.context().setOffline(true);
    await page.reload();
    const unlock=async ()=>{
      await page.fill('#unlock input',pass);
      await page.click('#unlock .primary');
      await page.waitForSelector('header [data-do=lock]');
    };
    const verify=async ()=>{
      const raw=await page.evaluate(()=>localStorage.getItem('mahora-v1'));
      assert.doesNotMatch(raw,/Synthetic day|PRIVATE-run/);
      const blob=JSON.parse(raw);
      assert.notEqual(blob.iv,initial.iv);
      const data=await readSession(blob,secret);
      assert.deepEqual(Object.keys(data.days).sort(),Object.keys(expected.days).sort());
      for (const [day,value] of Object.entries(expected.days)) assert.deepEqual(data.days[day],value);
      assert.deepEqual({...data,days:null},{...expected,days:null});
    };
    await unlock();
    const elapsed=[];
    for (let i=0;i<rounds;i++) {
      for (const tab of ['Calendar','Journal','Insights','Today']) await page.click('nav [value='+tab+']');
      await page.click('[data-do=log]');
      await page.click('.entryModes [value=all]');
      const date=add(today,-(i%7));
      await page.click('.entryStrip button[value="'+date+'"]');
      assert.equal(await page.inputValue('#entry [name=date]'),date);
      await page.click('.entryNav [value=notes]');
      const note='PRIVATE-run-'+i+(language==='fa'?' نمونه':' example');
      await page.fill('#entry textarea',note);
      const start=performance.now();
      await page.click('#entry .end .primary');
      await page.waitForSelector('#entry',{state:'detached'});
      elapsed.push(performance.now()-start);
      expected.days[date].note=note;
      if (i%10===9) await verify();
    }
    await page.click('header [data-do=lock]');
    await page.waitForSelector('#unlock');
    assert.doesNotMatch(await page.innerHTML('body'),/PRIVATE-run|Synthetic day/);
    await page.reload();
    await unlock();
    await verify();
    assert.deepEqual(errors,[]);
    elapsed.sort((a,b)=>a-b);
    console.log(language,rounds,'offline edit cycles on 1825 days passed. Browser automation save-to-close p95 (ms)',Math.round(elapsed[Math.ceil(rounds*.95)-1]));
    await page.context().close();
  }
} finally { await browser.close(); }
