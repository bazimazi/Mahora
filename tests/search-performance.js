import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  for (const lang of ['en', 'fa']) {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async (lang) => {
      const { blank, add, todayKey } = await import('./model.js');
      const data = { ...blank(), storage: 'plain' };
      if (lang==='fa') data.calendar='fa';
      for (let i = 0; i < 1825; i++) {
        data.days[add(todayKey(), -i)] = {
          note: i === 1824 ? 'sample needle' : 'ordinary sample ' + i,
          mood: 'Good', pain: i % 11, symptoms: i % 2 ? [] : ['Headache', 'Cramps'],
        };
      }
      localStorage.setItem('mahora-language', lang);
      localStorage.setItem('mahora-v1', JSON.stringify(data));
    }, lang);
    await page.reload();
    await page.click('nav [value=Journal]');
    const times = await page.evaluate(() => {
      const search = document.querySelector('#search');
      const run = (q) => {
        search.value = q;
        const start = performance.now();
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const duration = performance.now() - start;
        if (document.querySelectorAll('.entryrow').length !== Number(q === 'needle'))
          throw Error('Incorrect search result');
        return Math.round(duration * 10) / 10;
      };
      const first = run('needle');
      const durations = Array.from({ length: 30 }, (_, i) => run(i % 2 ? 'needle' : 'needlez'))
        .sort((a,b) => a - b);
      return { first, median: durations[14], p95: durations[28] };
    });
    console.log(lang, browser.version(), 'synchronous input handler in ms', times);
    await page.fill('#search','');
    const navigation = await page.evaluate(async () => {
      const {add,todayKey}=await import('./model.js');
      const {parts,firstOfMonth}=await import('./dates.js');
      const $=s=>document.querySelector(s);
      const target=add(todayKey(),-1824), year=String(parts(target).year);
      const original=localStorage.getItem('mahora-v1');
      const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const samples={open:[],year:[],month:[],next:[],calendar:[],earlier:[],results:[]};
      for (let i=-3;i<20;i++) {
        const measure=async(key,fn)=>{
          const start=performance.now();
          fn();
          await paint();
          if (i>=0) samples[key].push(performance.now()-start);
        };
        await measure('open',()=>$('.monthJump').click());
        await measure('year',()=>{
          $('#journalYear').value=year;
          $('#journalYear').dispatchEvent(new Event('change',{bubbles:true}));
        });
        if ($('#monthBrowser').textContent.includes('sample')) throw Error('Note in month picker');
        await measure('month',()=>$('.journalTile[value="'+firstOfMonth(target)+'"]').click());
        if (!$('.entryrow[value="'+target+'"]')) throw Error('Earliest entry missing');
        await measure('next',()=>$('.jumpStep[data-step="1"]').click());
        if ($('.entryrow[value="'+target+'"]')) throw Error('Month did not advance');
        $('.clearMonth').click();
        await paint();
        const search=$('#search');
        search.value='ordinary';
        search.dispatchEvent(new Event('input',{bubbles:true}));
        await measure('calendar',()=>$('.openCalendar').click());
        if (!$('.monthGrid .selected.journalMatch')) throw Error('Selected date was not marked');
        await measure('earlier',()=>$('.recordStep[data-dir=left]').click());
        const previous=add(todayKey(),-1);
        if ($('.monthGrid .selected').value!==previous) throw Error('Wrong earlier match');
        await measure('results',()=>$('.recordListLink').click());
        if ($('#search').value!=='ordinary' || document.activeElement.value!==previous)
          throw Error('Results lost their place');
        $('#search').value='';
        $('#search').dispatchEvent(new Event('input',{bubbles:true}));
        await paint();
      }
      if (localStorage.getItem('mahora-v1')!==original) throw Error('Browsing changed the journal');
      return Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,Math.round(v.sort((a,b)=>a-b)[18]*10)/10]));
    });
    console.log(lang,'month navigation in ms, two-frame p95',navigation);
    await page.close();
  }
} finally {
  await browser.close();
}
