// Fresh, offline contexts only. Measure each interaction through two animation frames.
import { createRequire } from 'node:module';
import { blank, add, todayKey } from '../web/model.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
const today = todayKey();
const data = blank();
for (let i=0; i<1825; i++) {
  data.days[add(today,-i)] = {
    ...(i % 28 < 4 ? { flow:'Light' } : {}),
    mood:'Good', pain:i % 11, symptoms:i % 6 ? [] : ['Fatigue'], note:'Synthetic entry '+i+'\nText',
  };
}
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({ viewport:{ width:390, height:844 }, hasTouch:true });
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async ({data,language}) => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',language);
      if (language === 'fa') {
        data.calendar = 'fa';
        data.saturday = true;
      }
      localStorage.setItem('mahora-v1',JSON.stringify({ ...data,storage:'plain' }));
    }, { data,language });
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('.hero');
    await page.evaluate(() => document.fonts.ready);
    await page.tap('nav [value=Insights]');
    await page.tap('[data-do=report]');
    await page.tap('.visitRange summary');
    await page.tap('[data-do=preset][value="365"]');
    const timings = await page.evaluate(async () => {
      const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const click = selector => document.querySelector(selector).click();
      const original = localStorage.getItem('mahora-v1');
      const samples = { daily:[], notes:[], text:[] };
      async function time(metric,selector,iteration) {
        const start = performance.now();
        click(selector);
        await paint();
        if (iteration >= 2) samples[metric].push(performance.now()-start);
      }
      for (let i=0; i<14; i++) {
        await time('daily','#summary .primary',i);
        if (document.querySelectorAll('.report section').length !== 365 ||
            document.querySelector('.report').textContent.includes('Synthetic')) throw Error('Default preview');
        click('[data-do=revise]');
        await paint();
        await time('notes','#summary [name=notes]',i);
        if (document.querySelectorAll('.noteChoices input').length !== 365) throw Error('Note choices');
        click('.visitNotes button');
        click('#summary .primary');
        await paint();
        await time('text','.fileToggle',i);
        if (document.querySelector('#reportText').textContent.split('Synthetic entry').length !== 366)
          throw Error('Expected all selected notes in file preview');
        click('[data-do=revise]');
        await paint();
        click('#summary [name=notes]');
        await paint();
      }
      if (original !== localStorage.getItem('mahora-v1')) throw Error('Report changed journal');
      return Object.fromEntries(Object.entries(samples).map(([key,values]) => {
        values.sort((a,b) => a-b);
        return [key,{ p50:values[5].toFixed(1),p95:values[11].toFixed(1) }];
      }));
    });
    console.log(browser.version(),language,'365 days, ms',timings);
    await page.close();
  }
} finally {
  await browser.close();
}
