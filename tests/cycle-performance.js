// Browser CPU and layout time, measured with a synthetic five-year journal.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  for (const language of ['en', 'fa']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async language => {
      await navigator.serviceWorker.ready;
      const { blank, add, todayKey } = await import('./model.js');
      const data = blank();
      data.storage = 'plain';
      if (language === 'fa') data.calendar = 'fa';
      for (let i = 0; i < 1825; i++) {
        const flow = i % 35 >= 30 ? 'Medium' : undefined;
        data.days[add(todayKey(), -i)] = {flow, pain: i % 11, mood: 'Good', note: 'SECRET',
          symptoms: i % 3 ? [] : ['Cramps', 'Headache'], impact: i % 5 ? [] : ['Sleep','Exercise']};
      }
      localStorage.setItem('mahora-v1', JSON.stringify(data));
      localStorage.setItem('mahora-language', language);
    }, language);
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('.cycleTitle');
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const $ = s => document.querySelector(s);
      const samples = { open: [], selectDay: [], changeMeasure: [], loggedDates: [], olderDates: [],
        insights: [], selectLength: [] };
      const original=localStorage.getItem('mahora-v1');
      const measure = (key, i, run, surface='.cyclePanel') => {
        const before = performance.now();
        run();
        $(surface).getBoundingClientRect();
        if (i >= 0) samples[key].push(performance.now() - before);
      };
      for (let i = -5; i < 50; i++) {
        measure('open', i, () => $('.cycleTitle').click());
        if (document.querySelectorAll('.cycleCell').length !== 35) throw Error('Expected 35 days');
        await Promise.resolve();
        const n = Math.abs(i) % 34 + 1;
        measure('selectDay', i, () => $('.cycleCell[value="' + n + '"]').click());
        if ($('.cycleCell[aria-pressed=true]').value !== String(n)) throw Error('Wrong day');
        measure('changeMeasure', i, () => {
          $('#cycleMeasure').value = 'pain';
          $('#cycleMeasure').dispatchEvent(new Event('change', {bubbles:true}));
        });
        if ($('.cyclePanel').innerHTML.includes('SECRET')) throw Error('Unexpected note');
        measure('loggedDates', i, () => $('[data-mode=dates]').click());
        if (document.querySelectorAll('.recordedDate').length!==5 || $('.cycleCell'))
          throw Error('Expected only the latest five pain readings');
        measure('olderDates', i, () => $('.dateMove:last-child').click());
        if ($('.recordedDate').value!=='30' || $('.recordedDates').innerHTML.includes('SECRET'))
          throw Error('Expected the next five readings without private notes');
        const dialog = $('dialog');
        const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once:true}));
        $('#cycleView .modalhead button').click();
        await closed;
      }
      for (let i=-5;i<50;i++) {
        // The global click handler releases its busy flag in a microtask.
        // Let each navigation complete before dispatching another one.
        await Promise.resolve();
        if (!$('.cycleTitle')) throw Error('Expected to start on Today');
        measure('insights',i,()=>$('nav [value=Insights]').click(),'.insightPage');
        if ($('.lengthBar,.periodHistory') || $('.insightPage').innerHTML.includes('SECRET'))
          throw Error('Expected only the compact overview');
        await Promise.resolve();
        if (i<49) $('nav [value=Today]').click();
      }
      const records=$('.cycleRecords');
      const opened=new Promise(resolve=>records.addEventListener('toggle',resolve,{once:true}));
      records.open=true;
      await opened;
      const bars=document.querySelectorAll('.lengthBar');
      if (bars.length!==6) throw Error('Expected six lengths');
      for (let i=-5;i<50;i++) {
        const bar=bars[(i+5)%6];
        measure('selectLength',i,()=>bar.click(),'.lengthChart');
        await Promise.resolve();
        if ($('.lengthDetail').value!==bar.value) throw Error('Wrong cycle');
      }
      if (localStorage.getItem('mahora-v1')!==original) throw Error('Unexpected journal change');
      return samples;
    });
    for (const [action, times] of Object.entries(result)) {
      assert.equal(times.length, 50);
      times.sort((a,b) => a - b);
      console.log(language, action, 'ms p50', times[24].toFixed(2), 'p95', times[47].toFixed(2));
    }
    await page.close();
  }
} finally { await browser.close(); }

