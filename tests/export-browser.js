import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { blank, todayKey } from '../web/model.js';
import { makeKey, seal } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const appPass = 'Synthetic locked journal';
const filePass = 'Synthetic export password';
const journal = blank();
journal.days[todayKey()] = { flow:'Light', pain:0, note:'SYNTHETIC PRIVATE' };
const original = JSON.stringify(await seal(journal,await makeKey(appPass)));
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
try {
  for (const language of ['en','fa']) {
    const p = await browser.newPage({ viewport:{ width:320, height:640 } });
    p.setDefaultTimeout(14000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const click = s => p.click(s);
    const result = (id,outcome) => p.evaluate(detail =>
      dispatchEvent(new CustomEvent('mahora-file',{ detail })), 'file:'+id+':'+outcome);
    const open = async () => {
      await click('header [data-do=settings]');
      await click('.dataPrefs summary');
      await click('.dataPrefs [data-do=backup]');
    };
    const send = async () => {
      for (const name of ['password','repeat']) await p.fill('#backup [name='+name+']',filePass);
      await click('#backup .primary');
      await p.waitForSelector('#backup',{ state:'detached' });
      return p.evaluate(()=>window.sent);
    };
    const unlock = async () => {
      await p.fill('#unlock input',appPass);
      await click('#unlock .primary');
      await p.waitForSelector('.hero');
    };
    await p.addInitScript(()=>{
      window.MahoraFiles = {
        save(id,text){ window.sent = {id,text}; },
        saveReport(id,text){ window.sent = {id,text}; },
      };
    });
    await p.goto('http://127.0.0.1:4173/');
    await p.evaluate(async ({original,language})=>{
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',language);
      localStorage.setItem('mahora-v1',original);
    },{original,language});
    await p.context().setOffline(true);
    await p.reload();
    await unlock();
    await open();
    const first = await send();
    assert.match(first.id,/^[a-f0-9]{32}$/);
    assert.ok(!first.text.includes('SYNTHETIC PRIVATE') && !first.text.includes(filePass));
    await p.evaluate(()=>dispatchEvent(new Event('mahora-background')));
    await p.waitForSelector('#uncover');
    await result(first.id,'cancelled');
    assert.equal(await p.textContent('#toast'),'');
    await click('#uncover');
    await click('#toast [data-do=backup]');
    assert.equal(await p.inputValue('#backup [name=password]'),'');
    const retry = await send();
    await result(first.id,'saved');
    await result(retry.id,'unknown');
    assert.equal(await p.textContent('#toast'),'');
    await result(retry.id,'failed');
    assert.match(await p.textContent('#toast'),language==='en'?/free space/:/فضای خالی/);
    await click('#toast [data-do=backup]');
    const damaged = await send();
    await result(damaged.id,'mismatch');
    assert.match(await p.textContent('#toast'),language==='en'?/another folder/:/پوشه/);
    await click('#toast [data-do=backup]');
    const uncertain = await send();
    await result(uncertain.id,'unchecked');
    assert.match(await p.textContent('#toast'),language==='en'?/to confirm/:/اطمینان/);
    await click('#toast [data-do=restore]');
    await click('#restore .modalhead button');
    await open();
    const final = await send();
    await result(final.id,'verified');
    assert.match(await p.textContent('#toast'),language==='en'?/saved and checked/:/بررسی شد/);
    assert.ok(await p.evaluate(()=>document.querySelector('#toast').getBoundingClientRect().right<=innerWidth));
    await click('#toast [data-do=restore]');
    await p.setInputFiles('#restore [name=file]',{
      name:'Mahora.json',mimeType:'application/json',buffer:Buffer.from(final.text),
    });
    await p.fill('#restore [name=password]',filePass);
    await click('#restore .primary');
    await p.waitForSelector('#backupReview');
    await click('#backupReview .modalhead button');
    await click('nav [value=Insights]');
    await click('[data-do=report]');
    await click('#summary .primary');
    await click('[data-do=saveReport]');
    const report = await p.evaluate(()=>window.sent);
    assert.match(report.text,/^Mahora \| Visit summary/);
    assert.ok(!report.text.includes('SYNTHETIC PRIVATE'));
    await result(report.id,'failed');
    assert.match(await p.textContent('#fileStatus'),language==='en'?/free space/:/فضای خالی/);
    await click('[data-do=saveReport]');
    await result(await p.evaluate(()=>window.sent.id),'unchecked');
    assert.match(await p.textContent('#fileStatus'),language==='en'?/before sharing/:/اشتراک/);
    await click('[data-do=saveReport]');
    await result(await p.evaluate(()=>window.sent.id),'verified');
    assert.match(await p.textContent('#fileStatus'),language==='en'?/saved and checked/:/بررسی شد/);
    await click('[data-do=saveReport]');
    await result(await p.evaluate(()=>window.sent.id),'saved');
    assert.match(await p.textContent('#fileStatus'),language==='en'?/summary saved/:/ذخیره شد/);
    await click('dialog .modalhead button');
    await open();
    const stale = await send();
    await click('header [data-do=lock]');
    await p.waitForSelector('#unlock');
    await result(stale.id,'saved');
    await unlock();
    assert.equal(await p.textContent('#toast'),'');
    assert.equal(await p.evaluate(()=>localStorage.getItem('mahora-v1')),original);
    assert.deepEqual(errors,[]);
    await p.close();
    console.log(language,'PASS offline backup retry, verification, report privacy, screen cover and late responses');
  }
} finally { await browser.close(); }
