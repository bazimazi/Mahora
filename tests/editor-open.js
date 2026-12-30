// Compare trusted, unpacked clients. The browser stays offline for every
// measured edit and each build has its own origin and encrypted journal.
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createMahoraServer } from '../tools/serve.js';
import { blank, add, todayKey } from '../web/model.js';
import { makeKey, seal } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const paths = process.argv.length > 2 ? process.argv.slice(2) : ['web'];
const targets = paths.map(path => ({ path, server: createMahoraServer(pathToFileURL(resolve(path) + sep),{legacyStyles:true}) }));
const pass = 'synthetic-open-measurement';
const browser = await chromium.launch({channel: process.env.BROWSER || 'chrome'});
try {
  for (const target of targets) {
    target.server.listen(0, '127.0.0.1');
    await once(target.server, 'listening');
  }
  for (const language of ['en','fa']) {
    const data = blank(), today = todayKey();
    if (language === 'fa') { data.calendar = 'fa'; data.saturday = true; }
    for (let i=0;i<1825;i++) data.days[add(today,-i)] = {
      pain:i%11, mood:'Good', note:'Synthetic '+i, ...(i%28>=23 ? {flow:'Light'} : {}),
    };
    const raw = JSON.stringify(await seal(data,await makeKey(pass)));
    for (const target of targets) {
      const page = target.page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      const errors = target.errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto('http://127.0.0.1:'+target.server.address().port+'/');
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await page.evaluate(({language,raw})=>{
        localStorage.setItem('mahora-language',language);
        localStorage.setItem('mahora-v1',raw);
      },{language,raw});
      await page.context().setOffline(true);
      await page.reload();
      await page.fill('#unlock input',pass);
      await page.click('#unlock .primary');
      await page.waitForSelector('.hero');
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      target.samples = [];
      target.session = await page.context().newCDPSession(page);
      await target.session.send('Performance.enable');
    }
    for (let i=0;i<21;i++) {
      targets.reverse();
      for (const {page,session,samples} of targets) {
        const layouts = async () => (await session.send('Performance.getMetrics')).metrics
          .find(x=>x.name==='LayoutCount').value;
        const before = await layouts();
        const sample = await page.evaluate(async () => {
          const start=performance.now();
          document.querySelector('[data-do=log]').click();
          const work=performance.now()-start;
          const form=document.querySelector('#entry');
          if (!form.matches('.simpleEntry.picking') || form.elements.note.value!=='Synthetic 0' ||
              form.querySelector('[name=pain][aria-pressed=true]')?.value!=='0') throw Error('Wrong initial view or day');
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          return {work,elapsed:performance.now()-start,nodes:form.querySelectorAll('*').length,options:form.querySelectorAll('.dateParts option').length};
        });
        const layoutCount = (await layouts())-before;
        const topics = await page.evaluate(async ()=>{
          const form = document.querySelector('#entry');
          const frame = ()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          // Measure where the deferred work moved. Keep this separate
          // from the initial layout count and time to the topic list.
          const start = performance.now();
          form.querySelector('.entryNav [value=symptoms]').click();
          const symptoms = performance.now()-start;
          await frame();
          if (!form.querySelector('#symptoms').getClientRects().length ||
              form.querySelectorAll('#symptoms .entryChoice > svg').length!==16)
            throw Error('Missing symptom options');
          form.querySelector('.pickAgain').click();
          await frame();
          const allStart = performance.now();
          form.querySelector('.entryModes [value=all]').click();
          const all = performance.now()-allStart;
          await frame();
          if (form.querySelectorAll('.entryTick').length!==form.querySelectorAll('.entryChoice,.mood').length ||
              form.querySelectorAll('.entryFlow .entryDrop').length!==6 ||
              form.querySelectorAll('#mood .face').length!==5 || form.elements.note.value!=='Synthetic 0')
            throw Error('Missing or duplicated controls after switching views');
          localStorage.removeItem('mahora-entry-view');
          return {symptoms,all};
        });
        samples.push({...sample,...topics,layouts:layoutCount});
        await page.evaluate(async ()=>{
          document.querySelector('#entry .modalhead button').click();
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        });
        assert.equal(await page.locator('#entry').count(),0);
      }
    }
    for (const {page,path,samples,errors} of targets) {
      assert.deepEqual(errors,[]);
      assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),raw);
      const [first,...repeat]=samples;
      const summary=key=>{
        const values=repeat.map(s=>s[key]).sort((a,b)=>a-b);
        return {first:+first[key].toFixed(1),median:+((values[9]+values[10])/2).toFixed(1),
          p95:+values[18].toFixed(1),max:+values[19].toFixed(1)};
      };
      console.log(JSON.stringify({path,language,nodes:first.nodes,options:first.options,layouts:summary('layouts'),
        handlerMs:summary('work'),throughTwoFramesMs:summary('elapsed'),symptomsMs:summary('symptoms'),allMs:summary('all')}));
      await page.close();
    }
  }
} finally {
  for (const {server} of targets) {server.closeAllConnections();server.close();}
  await browser.close();
}
