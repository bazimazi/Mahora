import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang=>{
      await navigator.serviceWorker.ready;
      const { blank, add, todayKey } = await import('./model.js');
      const data = {...blank(),storage:'plain'};
      if (lang==='fa') {data.calendar='fa'; data.saturday=true;}
      const today = todayKey();
      for (let i=0; i<1825; i++) data.days[add(today,-i)] = {
        mood:'Good', note:'Synthetic day '+i, ...(i%28>=23 ? {flow:'Light'} : {})
      };
      localStorage.setItem('mahora-v1',JSON.stringify(data));
      localStorage.setItem('mahora-language',lang);
    },language);
    await page.context().setOffline(true);
    await page.reload();
    await page.evaluate(()=>document.fonts.ready);
    const metrics = await page.evaluate(async ()=>{
      const $ = selector => document.querySelector(selector);
      const results = {idle:[],open:[],month:[],first:[],last:[],flowDays:[],chooseAmount:[],applyAmounts:[],
        duration:[],undoDate:[],redoDate:[],markRange:[],adjustRange:[],calendarFlow:[],previewAmounts:[],reviewRange:[]};
      const raw = localStorage.getItem('mahora-v1');
      async function time(button, samples) {
        const start = performance.now();
        if (button !== null) button.click();
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if (samples) samples.push(performance.now()-start);
      }
      for(let i=0;i<30;i++) {
        // Sample frame scheduling without a click on the same display.
        await time(null,results.idle);
        await time($('.hero [data-do=period]'),results.open);
        await time($('[data-boundary=prev]'),results.month);
        const day = index => document.querySelectorAll('.periodGrid button:not(.outside)')[index];
        await time(day(4),results.first);
        await time(day(8),results.last);
        if (document.querySelectorAll('.periodGrid [aria-pressed=true]').length!==5) throw Error('Wrong range');
        await time($('.periodCount'));
        await time($('[data-boundary=length-4]'),results.duration);
        await time($('[data-boundary=undo]'),results.undoDate);
        await time($('[data-boundary=redo]'),results.redoDate);
        if (document.querySelectorAll('.periodGrid [aria-pressed=true]').length!==4) throw Error('Wrong duration');
        await time($('[data-boundary=undo]'));
        await time($('.flowDaysOpen'),results.flowDays);
        if (document.querySelectorAll('.amountDay').length!==5) throw Error('Wrong number of daily amounts');
        await time($('.amountDay [value=Heavy]'),results.chooseAmount);
        await time($('#flowDays .primary'),results.applyAmounts);
        if (!$('.flowDaysOpen [data-level="3"]')) throw Error('Missing flow amount in period draft');
        await time($('#period .end .secondary'));
        await time($('[data-do=discardPeriod]'));
      }
      await time($('nav [value=Calendar]'));
      await time($('[data-do=markPeriod]'));
      await time($('.monthCard [data-do=prev]'));
      const cell = i => document.querySelectorAll('.monthGrid .date:not(.other)')[i];
      for(let i=0;i<30;i++) {
        await time(cell(4));
        await time(cell(8),results.markRange);
        await time(cell(9),results.adjustRange);
        if (document.querySelectorAll('.monthGrid .previewBand').length!==6) throw Error('Range reset');
        await time($('.rangeBar .flowDaysOpen'),results.calendarFlow);
        await time($('.amountDay [value=Heavy]'));
        await time($('#flowDays .primary'),results.previewAmounts);
        if (cell(4).querySelectorAll('.amount i').length!==3) throw Error('Wrong flow preview');
        await time($('[data-do=reviewMark]'),results.reviewRange);
        await time($('#periodReview .secondary'));
        await time($('[data-do=resetMark]'));
      }
      if (raw!==localStorage.getItem('mahora-v1')) throw Error('Draft changed the journal');
      return results;
    });
    for (const [action,samples] of Object.entries(metrics)) {
      assert.equal(samples.length,30);
      samples.sort((a,b)=>a-b);
      console.log(language,action,'ms to two frames', 'p50',Math.round(samples[14]),'p95',Math.round(samples[28]));
    }
    await page.close();
  }
} finally { await browser.close(); }
