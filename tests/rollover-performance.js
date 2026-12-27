import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const channel=process.env.BROWSER || 'chrome';
const browser=await chromium.launch({channel});
try {
  for (const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Tehran'});
    // Override Date only. Keep performance.now and animation frames on the real clock.
    await page.addInitScript(()=>{
      window.testDay=20;
      window.Date=class extends Date {
        constructor(...args){ super(...(args.length ? args : [2025,2,window.testDay,14])); }
      };
    });
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang=>{
      await navigator.serviceWorker.ready;
      const {blank,add,todayKey}=await import('./model.js');
      const data=blank();
      data.storage='plain';
      if(lang==='fa'){data.calendar='fa';data.saturday=true;}
      for(let i=0;i<1825;i++) data.days[add(todayKey(),-i)]={
        mood:'Okay',pain:i%11,symptoms:['Fatigue'],...(i%28<5?{flow:'Light'}:{}),
      };
      localStorage.setItem('mahora-v1',JSON.stringify(data));
      localStorage.setItem('mahora-language',lang);
    },language);
    await page.context().setOffline(true);
    await page.reload();
    await page.click('[data-do=log]');
    await page.fill('#entry textarea','PRIVATE unsaved benchmark');
    const original=await page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const times=[];
    for (let i=-4;i<24;i++) {
      for (const day of ['21','20']) {
        const ms=await page.evaluate(async day=>{
          const expected='2025-03-'+day;
          window.testDay=Number(day);
          const start=performance.now();
          window.dispatchEvent(new Event('focus'));
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const elapsed=performance.now()-start;
          const form=document.querySelector('#entry');
          if(form.elements.note.value!=='PRIVATE unsaved benchmark' || form.entryDate!=='2025-03-20' ||
            form.querySelector('.entryStrip [aria-current=date]').value!==expected ||
            !!form.querySelector('.dayChange')!==(expected!==form.entryDate)) throw Error('Date or draft changed unexpectedly');
          return elapsed;
        },day);
        if (i>=0 && day==='21') times.push(ms);
      }
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),original);
    times.sort((a,b)=>a-b);
    console.log(channel,language,'rollover median',((times[11]+times[12])/2).toFixed(1),'p95',times[22].toFixed(1),'ms');
    await page.close();
  }
} finally { await browser.close(); }
