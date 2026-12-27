// Lab measurements only. Isolated first visits and an offline period edit.
// Do not use this scripted interaction sample as real-world INP.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const origin='http://127.0.0.1:4173';
const percentile=values=>values.slice().sort((a,b)=>a-b)[Math.ceil(.75*values.length)-1];

try {
  for (const language of ['en','fa']) {
    const samples=[];
    for (let i=0;i<8;i++) {
      const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Tehran'});
      const external=[];
      page.on('request',req=>{if(new URL(req.url()).origin!==origin)external.push(req.resourceType());});
      await page.addInitScript(lang=>{
        localStorage.setItem('mahora-language',lang);
        const metrics=window.labMetrics={lcp:0,cls:0,events:[]};
        let first=0,last=0,sum=0;
        const observe=(type,record,extra={})=>{
          const observer=new PerformanceObserver(list=>list.getEntries().forEach(record));
          observer.observe({type,buffered:true,...extra});
        };
        observe('largest-contentful-paint',e=>metrics.lcp=e.startTime);
        observe('layout-shift',e=>{
          if(e.hadRecentInput)return;
          if(!sum || e.startTime-last>=1000 || e.startTime-first>=5000) {
            first=e.startTime;
            sum=0;
          }
          last=e.startTime;
          sum+=e.value;
          metrics.cls=Math.max(metrics.cls,sum);
        });
        observe('event',e=>{if(e.interactionId)metrics.events.push(e.duration);},{durationThreshold:16});
      },language);
      await page.goto(origin+'/');
      await page.waitForSelector('.startDates');
      await page.waitForFunction(()=>navigator.serviceWorker.controller && window.labMetrics.lcp>0);
      await page.evaluate(()=>document.fonts.ready);
      await page.context().setOffline(true);
      await page.tap('.startDates [data-do=period]');
      await page.tap('[data-boundary=prev]');
      await page.locator('.periodGrid button:not(.outside)').first().tap();
      await page.tap('.periodCount');
      await page.tap('[data-boundary=length-5]');
      assert.equal(await page.locator('.periodGrid [aria-pressed=true]').count(),5);
      await page.tap('[data-boundary=undo]');
      await page.tap('#period .end .secondary');
      await page.tap('[data-do=discardPeriod]');
      await page.waitForSelector('dialog',{state:'hidden'});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await page.waitForTimeout(150);
      const metrics=await page.evaluate(()=>window.labMetrics);
      assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),null);
      assert.deepEqual(external,[]);
      samples.push(metrics);
      await page.close();
    }
    const worst=samples.filter(s=>s.events.length).map(s=>Math.max(...s.events));
    console.log(JSON.stringify({language,visits:samples.length,
      p75LcpMs:percentile(samples.map(s=>s.lcp)),p75Cls:percentile(samples.map(s=>s.cls)),
      visitsWithEventTimings:worst.length,p75SlowestRecordedEventMs:worst.length?percentile(worst):null}));
  }
} finally { await browser.close(); }
