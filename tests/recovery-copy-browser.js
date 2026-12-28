// Only touch fresh browser contexts. Fill their origin quota, never the disk.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {blank,add,todayKey} from '../web/model.js';
import {makeKey,openVault,seal} from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const appPass='Synthetic journal pass',filePass='Different recovery pass';
const today=todayKey(),prior=add(today,-1),url='http://127.0.0.1:4173/';
const key='mahora-v1';
const draft='PRIVATE recovery '+ 'الف'.repeat(60);
const vault=blank();
vault.days[prior]={flow:'Medium',pain:0,symptoms:[],note:'PRIVATE prior'};
vault.usual=27;
const cipher=JSON.stringify(await seal(vault,await makeKey(appPass)));
const action='[data-do=recoverEdit]';
const fill=async p=>{
  for(const name of ['password','repeat'])await p.fill('#backup [name='+name+']',filePass);
};
async function exhaust(page){
  await page.evaluate(()=>{
    let length=0;
    for(let step=2**22;step>=1;step/=2){
      try{
        localStorage.setItem('test-fill','x'.repeat(length+step));
        length+=step;
      }catch(e){if(e.name!=='QuotaExceededError')throw e;}
    }
    if(!length)throw Error('Missing isolated test quota');
  });
}
try{
  for(const lang of ['en','fa']){
    const errors=[];
    async function fresh(raw){
      const context=await browser.newContext({viewport:{width:320,height:640},hasTouch:true});
      const p=await context.newPage();
      p.setDefaultTimeout(15000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url);
      await p.evaluate(async ({raw,lang,key})=>{
        await navigator.serviceWorker.ready;
        if(localStorage.getItem(key))throw Error('Occupied profile');
        localStorage.setItem('mahora-language',lang);
        if(raw)localStorage.setItem(key,raw);
      },{raw,lang,key});
      await p.context().setOffline(true);
      await p.reload();
      if(raw){
        await p.fill('#unlock input',appPass);
        await p.click('#unlock .primary');
      }
      await p.waitForSelector('.hero');
      return p;
    }
    const page=await fresh(cipher);
    const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
    const attempt=async()=>{
      await page.click('#entry .end .primary');
      await page.waitForSelector(action);
      assert.equal(await raw(),cipher);
    };
    await page.click('[data-do=log]');
    await page.click('.entryModes [value=all]');
    await page.fill('#entry textarea',draft);
    await exhaust(page);
    await attempt();
    await page.click(action);
    assert.doesNotMatch(await page.innerText('#backup'),/PRIVATE/);
    if(lang==='fa')assert.doesNotMatch(await page.innerText('#backup'),/recovery|unsaved|filename|Back to draft/i);
    await page.keyboard.press('Escape');
    assert.equal(await page.inputValue('#entry textarea'),draft);
    const updated=draft+'!';
    await page.fill('#entry textarea',updated);
    assert.equal(await page.locator(action).count(),0);
    await attempt();
    await page.tap(action);
    await fill(page);
    const [download]=await Promise.all([page.waitForEvent('download'),page.tap('#backup .primary')]);
    await page.waitForSelector('#recoveryStatus:not(:empty)');
    assert.match(download.suggestedFilename(),/^Mahora-recovery-.*\.json$/);
    const path=await download.path();
    const bytes=await readFile(path,'utf8');
    assert.doesNotMatch(bytes,/PRIVATE|Synthetic journal pass|Different recovery pass/);
    const restored=(await openVault(JSON.parse(bytes),filePass)).data;
    const expected=structuredClone(vault);
    expected.days[today]={note:updated};
    assert.deepEqual(restored,expected);
    await assert.rejects(openVault(JSON.parse(bytes),appPass));
    assert.equal(await raw(),cipher);
    assert.equal(await page.inputValue('#backup [name=password]'),'');
    await page.tap('#backup .secondary');
    assert.equal(await page.inputValue('#entry textarea'),updated);
    await page.evaluate(()=>localStorage.removeItem('test-fill'));
    await page.tap('#entry .end .primary');
    await page.waitForSelector('#entry',{state:'detached'});
    assert.deepEqual((await openVault(JSON.parse(await raw()),appPass)).data,expected);

    // The exported recovery file must work with the normal restore flow.
    const other=await fresh(null);
    await other.click('footer [data-do=restore]');
    await other.setInputFiles('#restore [name=file]',path);
    await other.fill('#restore [name=password]',filePass);
    await other.click('#restore .primary');
    await other.click('[data-do=reviewRestore]');
    await other.check('#applyRestore [name=useBackup]');
    await other.click('#applyRestore .primary');
    await other.waitForSelector('header [data-do=lock]');
    const recovered=await other.evaluate(k=>localStorage.getItem(k),key);
    assert.deepEqual((await openVault(JSON.parse(recovered),filePass)).data,expected);
    await other.context().close();

    // A changed file in another window invalidates an open recovery screen.
    await page.click('[data-do=log]');
    await page.fill('#entry textarea',updated+' additional answer');
    await exhaust(page);
    await page.click('#entry .end .primary');
    await page.click(action);
    const peer=await page.context().newPage();
    await peer.goto(url);
    await peer.evaluate(({key,cipher})=>localStorage.setItem(key,cipher),{key,cipher});
    await page.waitForSelector('#backup .primary:disabled');
    await page.click('#backup .secondary');
    await page.waitForSelector('#entry .updateNotice');
    assert.equal(await page.locator(action).count(),0);
    assert.equal(await raw(),cipher);
    await page.context().close();

    // A first save can fail before the app even has a journal or key.
    // The unprotected option must still produce an encrypted recovery file.
    const first=await fresh(null);
    await exhaust(first);
    await first.click('.startDates [data-do=startPeriod]');
    await first.click('#privacy .plainOption summary');
    await first.click('#privacy [data-do=plain]');
    await first.click(action);
    await fill(first);
    const [firstFile]=await Promise.all([first.waitForEvent('download'),first.click('#backup .primary')]);
    const saved=await readFile(await firstFile.path(),'utf8');
    assert.doesNotMatch(saved,/Period|Different recovery pass/);
    assert.deepEqual((await openVault(JSON.parse(saved),filePass)).data.days,{[today]:{flow:'Period'}});
    assert.equal(await first.evaluate(k=>localStorage.getItem(k),key),null);
    await first.click('#backup .secondary');
    await first.waitForSelector('#privacy .firstPreview');
    await first.context().close();

    // Emulate the native file result protocol and a lock during the picker.
    const native=await fresh(cipher);
    await native.evaluate(()=>{
      window.MahoraFiles={saveRecovery(id){window.copyRequest=id;}};
    });
    await native.click('[data-do=log]');
    await native.click('.entryModes [value=all]');
    await native.fill('#entry textarea',draft);
    await exhaust(native);
    await native.click('#entry .end .primary');
    await native.click(action);
    await fill(native);
    await native.click('#backup .primary');
    await native.waitForFunction(()=>window.copyRequest);
    await native.evaluate(()=>{
      window.dispatchEvent(new Event('mahora-background'));
      window.dispatchEvent(new CustomEvent('mahora-file',{detail:'file:'+window.copyRequest+':cancelled'}));
    });
    await native.waitForSelector('#uncover');
    await native.click('#uncover');
    assert.match(await native.innerText('#recoveryStatus'),lang==='en'?/cancel/i:/لغو/);
    await native.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'mahora-lock-now',newValue:'1'})));
    await native.waitForSelector('#unlock');
    await native.evaluate(()=>window.dispatchEvent(new CustomEvent('mahora-file',{detail:'file:'+window.copyRequest+':verified'})));
    assert.equal(await native.locator('#recoveryStatus,#entry,.recoveryAction').count(),0);
    assert.equal(await native.innerText('#toast'),'');
    assert.equal(await native.evaluate(k=>localStorage.getItem(k),key),cipher);
    await native.context().close();
    assert.deepEqual(errors,[]);
    console.log(lang,'PASS real quota, encrypted recovery, retry, offline restore, concurrent change, first save, cancellation and lock');
  }
}finally{await browser.close();}
