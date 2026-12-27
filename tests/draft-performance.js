// Time the input listener and the two UI transitions separately. All fields
// contain synthetic changes. The test only uses an isolated offline page.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({viewport:{width:390,height:790}});
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',lang);
    },language);
    await page.context().setOffline(true);
    await page.reload();
    await page.click('[data-do=log]');
    await page.click('.entryModes [value=all]');
    for (const s of ['[name=flow][value=Light]', '[name=pain][value="0"]', '.mood[value=Okay]',
      '[data-do=none]', '[data-do=unaffected]']) await page.click('#entry ' + s);
    await page.selectOption('#entry [name=context]','Other change');
    const timings = await page.evaluate(async () => {
      await document.fonts.ready;
      const $ = s => document.querySelector(s);
      const note = $('#entry textarea');
      const value = 'SYNTHETIC '.repeat(300);
      const samples = { input:[], review:[], resume:[] };
      for (let i = -10; i < 50; i++) {
        note.value = value;
        const start = performance.now();
        for (let n = 0; n < 100; n++) note.dispatchEvent(new Event('input',{bubbles:true}));
        const input = (performance.now() - start) / 100;
        note.focus();
        const before = performance.now();
        $('#entry .modalhead button').click();
        $('#entryReview').getBoundingClientRect();
        const review = performance.now() - before;
        await Promise.resolve();
        if (document.querySelectorAll('.draftFields li').length !== 7 ||
          $('#entryReview').innerHTML.includes('SYNTHETIC')) throw Error('Unexpected review');
        const mid = performance.now();
        $('#entryReview .secondary').click();
        $('#entry').getBoundingClientRect();
        const resume = performance.now() - mid;
        await Promise.resolve();
        if ($('#entry textarea') !== note || note.value !== value) throw Error('Lost original draft');
        if (i >= 0) {
          samples.input.push(input);
          samples.review.push(review);
          samples.resume.push(resume);
        }
      }
      if (localStorage.getItem('mahora-v1')) throw Error('Unexpected save');
      return samples;
    });
    for (const [action,values] of Object.entries(timings)) {
      assert.equal(values.length,50);
      values.sort((a,b) => a-b);
      console.log(language,action,'ms p50',values[24].toFixed(3),'p95',values[47].toFixed(3));
    }
    await page.close();
  }
} finally { await browser.close(); }

