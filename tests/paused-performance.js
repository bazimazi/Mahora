import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const channel=process.env.BROWSER || 'chrome';
const browser=await chromium.launch({channel});
try {
  for (const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const pass='synthetic-resume-benchmark';
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async ({language,pass})=>{
      await navigator.serviceWorker.ready;
      const {blank,add,todayKey}=await import('./model.js');
      const {makeKey,seal}=await import('./vault.js');
      const data=blank(),today=todayKey();
      if(language==='fa'){data.calendar='fa';data.saturday=true;}
      for(let i=0;i<1825;i++) data.days[add(today,-i)]={
        mood:'Okay',note:'Synthetic '+i,pain:i%11,symptoms:i%3 ? [] : ['Headache'],
        ...(i%28<5 ? {flow:'Light'} : {})
      };
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(data,await makeKey(pass))));
      localStorage.setItem('mahora-language',language);
    },{language,pass});
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('#unlock');
    const timings=await page.evaluate(async pass=>{
      const $=s=>document.querySelector(s);
      const original=localStorage.getItem('mahora-v1');
      const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      async function waitFor(selector) {
        const start=performance.now();
        while (!$(selector)) {
          if (performance.now()-start>10000) throw Error('Timed out waiting for '+selector);
          await new Promise(resolve=>setTimeout(resolve,1));
        }
        await paint();
      }
      const unlock=()=>{
        $('#unlock input').value=pass;
        $('#unlock .primary').click();
      };
      unlock();
      await waitFor('.hero');
      $('[data-do=log]').click();
      await waitFor('#entry');
      const note='Synthetic '.repeat(300);
      $('#entry textarea').value=note;
      const samples={pause:[],unlockWithDraft:[],resume:[]};
      for(let i=-2;i<20;i++) {
        $('#entry [data-do=checkEntry]').click();
        await waitFor('.pauseEntry');
        let start=performance.now();
        $('.pauseEntry').click();
        await waitFor('#unlock');
        if (i>=0) samples.pause.push(performance.now()-start);
        if ($('textarea')) throw Error('Editor survived lock');
        start=performance.now();
        unlock();
        await waitFor('#entryReview.resumed');
        if(i>=0) samples.unlockWithDraft.push(performance.now()-start);
        start=performance.now();
        $('#entryReview .primary').click();
        await waitFor('#entry textarea');
        if(i>=0) samples.resume.push(performance.now()-start);
        if($('#entry textarea').value!==note || localStorage.getItem('mahora-v1')!==original)
          throw Error('Draft or journal changed');
      }
      return samples;
    },pass);
    for(const [name,samples] of Object.entries(timings)){
      assert.equal(samples.length,20);
      samples.sort((a,b)=>a-b);
      console.log(channel,language,name,'median',((samples[9]+samples[10])/2).toFixed(1),'p95',samples[18].toFixed(1),'ms');
    }
    await page.close();
  }
} finally { await browser.close(); }
