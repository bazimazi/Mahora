// Local offline browser timings. Pair the two-frame samples with an idle control
// so compositor and scheduling delays are visible alongside the UI work.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({viewport:{width:390,height:840}});
    await page.goto('http://127.0.0.1:4173/');
    const raw = await page.evaluate(async lang => {
      await navigator.serviceWorker.ready;
      const {blank,add,todayKey} = await import('./model.js');
      const {makeKey,seal} = await import('./vault.js');
      const data = blank();
      if (lang === 'fa') data.calendar = 'fa';
      for (let i=0; i<1825; i++) {
        data.days[add(todayKey(),-i)] = {
          mood:'Good',note:'Synthetic test entry '+i,
          ...(i%28<4 ? {flow:'Light'} : {}),
        };
      }
      const raw = JSON.stringify(await seal(data,await makeKey('test-estimate-performance')));
      localStorage.setItem('mahora-v1',raw);
      localStorage.setItem('mahora-language',lang);
      return raw;
    },language);
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input','test-estimate-performance');
    await page.click('#unlock .primary');
    await page.click('nav [value=Insights]');
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const $ = selector => document.querySelector(selector);
      const paint = () => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const timings = {idle:[],open:[],expand:[],openFrames:[],expandFrames:[]};
      for (let i=0;i<24;i++) {
        let start = performance.now();
        await paint();
        timings.idle.push(performance.now()-start);
        start = performance.now();
        $('[data-do=estimateReview]').click();
        timings.open.push(performance.now()-start);
        await paint();
        timings.openFrames.push(performance.now()-start);
        if ($('.reviewScore')) throw Error('History should be deferred');
        $('.pastRanges > summary').click();
        await paint();
        const select = $('#reviewLimit');
        if (document.querySelectorAll('.estimateRow.inside').length!==6) throw Error('Expected six windows');
        start = performance.now();
        select.value = '12';
        select.dispatchEvent(new Event('change',{bubbles:true}));
        timings.expand.push(performance.now()-start);
        await paint();
        timings.expandFrames.push(performance.now()-start);
        if (document.querySelectorAll('.estimateRow.inside').length!==12) throw Error('Expected twelve windows');
        $('#estimateReview .modalhead button').click();
        await paint();
      }
      return Object.fromEntries(Object.entries(timings).map(([key,series]) => {
        series.sort((a,b)=>a-b);
        const quantile = p => Number(series[Math.ceil(series.length*p)-1].toFixed(1));
        return [key,[quantile(.5),quantile(.95)]];
      }));
    });
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),raw);
    console.log(browser.version(),language,'ms [p50,p95]',JSON.stringify(result));
    await page.close();
  }
} finally { await browser.close(); }
