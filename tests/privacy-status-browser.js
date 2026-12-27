import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {blank} from '../web/model.js';
import {seal,makeKey} from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const origin='http://127.0.0.1:4173',host='https://appassets.androidplatform.net';
const pass='Synthetic storage test';
const data=blank();
data.days['2025-01-03']={pain:0,note:'PRIVATE SAMPLE'};
const legacy=JSON.stringify(await seal(data,await makeKey(pass)));
try {
  for (const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:320,height:568}});
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    // Serve only the packaged origin, using the local development server as its asset source.
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if (url.origin!==host) return route.abort();
      await route.fulfill({response:await route.fetch({url:origin+url.pathname})});
    });
    await page.addInitScript(({language,legacy})=>{
      localStorage.setItem('mahora-v1',legacy);
      localStorage.setItem('mahora-language',language);
      let value='-';
      window.phase='full';
      window.MahoraJournal={
        read:()=>value,
        replace(expected,next){
          if(expected!==value) return 'changed';
          if(window.phase==='full') return 'error';
          value=next;
          return 'ok';
        },
      };
      const remove=Storage.prototype.removeItem;
      Storage.prototype.removeItem=function(name) {
        if(name==='mahora-v1' && window.phase==='cleanup') throw new DOMException('Test error');
        return remove.call(this,name);
      };
    },{language,legacy});
    await page.goto(host+'/index.html');
    const click=s=>page.click(s);
    const unlock=async()=>{
      await page.fill('#unlock input',pass);
      await click('#unlock .primary');
      await page.waitForSelector('.hero');
    };
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('.storageAttention').count(),0);
    await unlock();
    const warning=page.locator('.storageAttention');
    assert.equal(await warning.getAttribute('data-issue'),'migration');
    assert.match(await warning.innerText(), language==='en'?/free up space/:/فضا آزاد/);
    assert.doesNotMatch(await warning.innerText(),/PRIVATE SAMPLE|2025/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),legacy);
    await click('.storageAttention [data-do=backup]');
    await page.waitForSelector('#backup');
    await click('#backup .modalhead button');
    await click('header [data-do=lock]');
    await page.waitForSelector('#unlock');
    assert.equal(await warning.count(),0);
    await unlock();
    await page.evaluate(()=>window.phase='cleanup');
    await click('[data-do=retryStorage]');
    await page.waitForSelector('.storageAttention[data-issue=cleanup]');
    assert.equal(await page.evaluate(()=>MahoraJournal.read()),legacy);
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),legacy);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>window.phase='ok');
    await click('[data-do=retryStorage]');
    await warning.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),null);
    assert.equal(await page.evaluate(()=>MahoraJournal.read()),legacy);
    await click('header [data-do=settings]');
    await click('.storageRow');
    await click('.dataGuide summary');
    const guide=page.locator('.dataGuide');
    assert.equal(await guide.locator('h3').count(),3);
    assert.match(await guide.innerText(),language==='en'?/chosen folder/:/پوشهٔ انتخابی/);
    assert.doesNotMatch(await guide.innerText(),/PRIVATE SAMPLE|2025/);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(language,'PASS Android storage warning, protected state, retry, cleanup and local privacy guide');
  }
} finally { await browser.close(); }
