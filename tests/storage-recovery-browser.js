// Fill only an ephemeral browser profile. No storage mock is used for quota or lock delivery.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { blank, add } from '../web/model.js';
import { seal, makeKey, openVault } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const url = 'http://127.0.0.1:4173/';
const appPass = 'Synthetic local passphrase', filePass = 'Synthetic file passphrase';
const local = blank(), incoming = blank();
local.days['2025-01-01'] = { note:'PRIVATE LOCAL', pain:0, symptoms:[] };
for (let i=0;i<48;i++) incoming.days[add('2025-02-01',i)] = { mood:'Good',note:'PRIVATE BACKUP '+i };
const original = JSON.stringify(await seal(local,await makeKey(appPass)));
const file = { name:'test.json', mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify(await seal(incoming,await makeKey(filePass)))) };
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for (const language of ['en','fa']) {
    const context = await browser.newContext({viewport:{width:320,height:640}});
    context.setDefaultTimeout(16000);
    const errors = [];
    context.on('page',p=>p.on('pageerror', e=>errors.push(e.message)));
    const peer = await context.newPage();
    await peer.goto(url);
    await peer.evaluate(async ({original,language})=>{
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-v1', original);
      localStorage.setItem('mahora-language',language);
    },{original,language});
    await context.setOffline(true);
    await peer.reload();
    const unlock = async p=>{
      await p.fill('#unlock input',appPass);
      await p.click('#unlock .primary');
      await p.waitForSelector('.hero');
    };
    await unlock(peer);
    let p = await context.newPage();
    const raw = ()=>peer.evaluate(()=>localStorage.getItem('mahora-v1'));
    const click = s=>p.click(s);
    async function fullRestore() {
      await click('header [data-do=settings]');
      await click('.dataPrefs summary');
      await click('.dataPrefs [data-do=restore]');
      await p.setInputFiles('#restore [name=file]',file);
      await p.fill('#restore [name=password]',filePass);
      await click('#restore .primary');
      await click('[data-do=reviewRestore]');
      await p.fill('#applyRestore [name=confirmation]','REPLACE');
    }
    const holdWriter = ()=>peer.evaluate(()=>new Promise(acquired=>{
      navigator.locks.request('mahora-v1',()=>new Promise(release=>{
        window.releaseWriter = release;
        acquired();
      }));
    }));
    const releaseWriter = ()=>peer.evaluate(()=>window.releaseWriter());
    async function pendingWrite(button) {
      await holdWriter();
      await click(button);
      await peer.waitForFunction(async()=> (await navigator.locks.query()).pending.some(lock=>lock.name==='mahora-v1'));
    }
    await p.goto(url);
    await unlock(p);
    await fullRestore();
    await pendingWrite('#applyRestore .primary');
    await p.close();
    await releaseWriter();
    assert.equal(await raw(),original);
    p = await context.newPage();
    await p.goto(url);
    await unlock(p);
    await click('nav [value=Calendar]');
    await fullRestore();
    await p.evaluate(()=>{
      // Greedily use the remaining quota, down to one character. No personal data.
      let length=0;
      for(let step=2**22;step>=1;step/=2) {
        try {
          localStorage.setItem('test-fill','x'.repeat(length+step));
          length+=step;
        } catch(e) { if(e.name!=='QuotaExceededError') throw e; }
      }
      try { localStorage.setItem('mahora-lock-now','1'); }
      catch(e) { if(e.name==='QuotaExceededError') return; throw e; }
      throw Error('Expected to exhaust quota in isolated profile');
    });
    await click('#applyRestore .primary');
    await p.waitForSelector('#applyRestore .smallerImport');
    assert.match(await p.innerText('#applyRestore .error'),language==='en'?/unchanged/:/تغییری نکرده/);
    assert.ok(await p.evaluate(()=>document.querySelector('#applyRestore .body').scrollWidth<=innerWidth));
    assert.equal(await raw(),original);
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog',{state:'hidden'});
    await p.waitForSelector('.monthGrid');
    await fullRestore();
    await click('#applyRestore .primary');
    await click('.smallerImport');
    await p.locator('[data-item]').first().check();
    await click('#selectImport .primary');
    await click('#applyImport .primary');
    await click('.smallerImport');
    assert.equal(await p.locator('[data-item]:checked').count(),1);
    await click('#selectImport .primary');
    await pendingWrite('#applyImport .primary');
    await peer.click('header [data-do=lock]');
    await p.waitForSelector('#screenCover');
    await releaseWriter();
    await p.waitForSelector('#unlock');
    assert.equal(await raw(),original);
    await peer.evaluate(()=>localStorage.removeItem('test-fill'));
    await unlock(p);
    await unlock(peer);
    await fullRestore();
    await pendingWrite('#applyRestore .primary');
    await peer.click('header [data-do=lock]');
    await p.waitForSelector('#screenCover');
    await releaseWriter();
    await p.waitForSelector('#unlock');
    assert.equal(await raw(),original);
    await unlock(p);
    await fullRestore();
    // The replacement key forces the other window to reopen locked. Its old
    // JS context may disappear before the restoring window closes its dialog.
    await Promise.all([peer.waitForEvent('load'), click('#applyRestore .primary')]);
    await peer.waitForSelector('#unlock');
    await p.waitForSelector('dialog',{state:'hidden'});
    const restored = await raw();
    assert.ok(!restored.includes('PRIVATE'));
    assert.deepEqual((await openVault(JSON.parse(restored),filePass)).data,incoming);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(language,'PASS quota, smaller selection, interruption, lock during queued import and full restore, retry');
  }
} finally { await browser.close(); }
