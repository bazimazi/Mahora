// Exercise the real editor and encryption against a controllable native
// writer. The installed Android tests separately hold the real file monitor.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { blank, todayKey } from '../web/model.js';
import { seal, makeKey, openVault } from '../web/vault.js';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const host = 'https://appassets.androidplatform.net';
const pass = 'synthetic Android save';
const secret = await makeKey(pass);
const data = blank(), today = todayKey();
data.days['2025-01-03'] = {pain:0,note:'PRIVATE earlier'};
const encode = async journal => JSON.stringify(await seal(journal,secret));
const initial = await encode(data);
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({viewport:{width:360,height:740}});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      if (url.origin !== host) return route.abort();
      await route.fulfill({response:await route.fetch({url:'http://127.0.0.1:4173'+url.pathname})});
    });
    await page.addInitScript(({language,initial})=>{
      localStorage.setItem('mahora-language',language);
      localStorage.setItem('mahora-screen-v1',JSON.stringify({away:'lock',minutes:5}));
      // The installed file survives a WebView reload on a locked conflict.
      // Keep synthetic ciphertext and the dispatch count across that reload.
      const qa = window.qa = {
        get raw(){return sessionStorage.getItem('qa-file') ?? initial;},
        set raw(value){sessionStorage.setItem('qa-file',value);},
        get started(){return Number(sessionStorage.getItem('qa-count'));},
        set started(value){sessionStorage.setItem('qa-count',String(value));},
        reads:0,mode:'pending',
      };
      window.MahoraJournal = {
        read() { qa.reads++; return qa.raw; },
        replace(expected,next) {
          if (expected !== qa.raw) return 'changed';
          qa.raw = next;
          return 'ok';
        },
        beginReplace(expected,next) {
          if (qa.job) throw Error('Concurrent native requests');
          const id = String(++qa.started);
          qa.job = {expected,next,id};
          return id;
        },
        writeStatus(id) {
          if (!qa.job || id !== qa.job.id) throw Error('Invalid ticket');
          if (qa.mode === 'pending') return 'pending';
          const {expected,next} = qa.job;
          delete qa.job;
          return qa.mode === 'error' ? 'error' : this.replace(expected,next);
        },
      };
    },{language,initial});
    await page.goto(host+'/index.html');
    const click = s=>page.click(s);
    const raw = ()=>page.evaluate(()=>qa.raw);
    const read = async ()=>(await openVault(JSON.parse(await raw()),pass)).data;
    const unlock = async ()=>{
      await page.fill('#unlock input',pass);
      await click('#unlock .primary');
      await page.waitForSelector('.hero');
    };
    const edit = async text=>{
      await click('[data-do=log]');
      await click('.entryModes [value=all]');
      await page.fill('#entry textarea',text);
      await page.evaluate(()=>{qa.reads=0;});
      await click('#entry .end .primary');
    };
    const waiting = async ()=>{
      await page.waitForFunction(()=>qa.job && document.querySelector('dialog > .spoken')?.textContent);
      assert.equal(await page.evaluate(()=>qa.reads),0);
      assert.equal(await page.locator('dialog > .spoken').innerText(),language==='en'?'Saving…':'در حال ذخیره…');
    };
    await unlock();
    // Hold the actual origin lock across ordinary daily and weekly edits.
    // The Android writer still has to verify its own snapshot and receipt.
    const holdBrowserWriter = () => page.evaluate(()=>new Promise((held,reject)=>{
      navigator.locks.request('mahora-v1',()=>new Promise(release=>{
        qa.releaseBrowserWriter=release;
        held();
      })).catch(reject);
    }));
    await holdBrowserWriter();
    await edit('PRIVATE new');
    await waiting();
    await page.evaluate(()=>qa.releaseBrowserWriter());
    assert.equal(await raw(),initial);
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#entry[inert]').count());
    await page.evaluate(()=>{qa.mode='error';});
    await page.waitForSelector('#entry [data-do=recoverEdit]');
    assert.equal(await raw(),initial);
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE new');
    await page.evaluate(()=>{qa.mode='pending';});
    await click('#entry .end .primary');
    await waiting();
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-background')));
    await page.waitForSelector('#screenCover');
    assert.equal(await page.locator('#uncover').count(),0);
    assert.doesNotMatch(await page.innerText('body'),/PRIVATE/);
    await page.evaluate(()=>{qa.mode='ok';});
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('#entry, #screenCover').count(),0);
    assert.doesNotMatch(await raw(),/PRIVATE/);
    assert.equal((await read()).days[today].note,'PRIVATE new');
    await unlock();

    // Another writer wins after our editor opened. A disjoint update
    // should merge once. A changed answer on the same day needs a choice.
    const race = async (theirs,mine)=>{
      await page.evaluate(()=>{qa.mode='pending';});
      await edit(mine);
      await waiting();
      const other = await encode(theirs);
      await page.evaluate(value=>{qa.raw=value;qa.mode='ok';},other);
      return other;
    };
    const changed = await read();
    changed.days['2025-01-03'].pain = 3;
    await race(changed,'PRIVATE merged');
    await page.waitForSelector('#entry',{state:'detached'});
    changed.days[today].note = 'PRIVATE merged';
    assert.deepEqual(await read(),changed);
    assert.equal(await page.evaluate(()=>qa.started),4);
    changed.days[today].note = 'PRIVATE competing';
    const other = await race(changed,'PRIVATE chosen');
    await page.waitForSelector('#resolve');
    assert.equal(await raw(),other);
    await page.check('#resolve [value=mine]');
    await click('#resolve .primary');
    await page.waitForSelector('#resolve',{state:'detached'});
    changed.days[today].note = 'PRIVATE chosen';
    assert.deepEqual(await read(),changed);
    const beforeWeek = await raw();
    await click('[data-do=log]');
    await click('.weekOpen');
    await click('.weekDates button:first-child');
    const first = await page.locator('.weekDates button').first().getAttribute('value');
    await click('.weekPain [value="0"]');
    await click('#weekCheckin .primary');
    await page.waitForSelector('.weekReview');
    await page.evaluate(()=>{qa.reads=0;qa.mode='pending';});
    await holdBrowserWriter();
    await click('#weekCheckin .primary');
    await waiting();
    await page.evaluate(()=>qa.releaseBrowserWriter());
    assert.equal(await raw(),beforeWeek);
    await page.evaluate(()=>{qa.mode='ok';});
    await page.waitForSelector('#weekCheckin',{state:'detached'});
    changed.days[first]={pain:0};
    assert.deepEqual(await read(),changed);
    // A competing edit on another date normally merges. Once a screen
    // lock is pending the app must never start that second write.
    await page.evaluate(()=>{qa.mode='pending';});
    await edit('PRIVATE interrupted');
    await waiting();
    const started = await page.evaluate(()=>qa.started);
    changed.days['2025-01-03'].pain = 6;
    const winner = await encode(changed);
    await page.evaluate(()=>window.dispatchEvent(new Event('mahora-background')));
    await page.waitForSelector('#screenCover');
    await Promise.all([
      page.waitForEvent('load'),
      page.evaluate(value=>{qa.raw=value;qa.mode='ok';},winner),
    ]);
    await page.waitForSelector('#unlock');
    assert.equal(await page.evaluate(()=>qa.started),started);
    assert.doesNotMatch(await page.innerText('body'),/PRIVATE/);
    assert.equal(await raw(),winner);
    await unlock();
    await click('[data-do=log]');
    await click('.entryModes [value=all]');
    assert.equal(await page.inputValue('#entry textarea'),'PRIVATE chosen');
    // Erasure can win the native lock after the editor captures its
    // snapshot. The losing edit must neither retry nor resurrect the file.
    await page.fill('#entry textarea','PRIVATE late edit');
    await page.evaluate(()=>{qa.reads=0;qa.mode='pending';});
    await click('#entry .end .primary');
    await waiting();
    const beforeErase=await page.evaluate(()=>qa.started);
    await Promise.all([
      page.waitForEvent('load'),
      page.evaluate(()=>{qa.raw='0';qa.mode='ok';}),
    ]);
    await page.waitForSelector('.startDates');
    assert.equal(await raw(),'0');
    assert.equal(await page.evaluate(()=>qa.started),beforeErase);
    assert.doesNotMatch(await page.innerText('body'),/PRIVATE/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),null);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(language,'PASS Android daily and weekly saves, recovery, lock, verified retry, disjoint merge, conflict review and concurrent erasure');
  }
} finally { await browser.close(); }
