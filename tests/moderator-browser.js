import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fixtures,passphrase,score,tasks} from '../tools/study-kit.js';
import {todayKey} from '../web/model.js';
import {openVault} from '../web/vault.js';

if(!process.argv[2])throw Error('Provide the path to a fresh synthetic study kit');
const root=resolve(process.argv[2]);
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try{
  for(const lang of ['en','fa']){
    const expected=fixtures(todayKey(),lang);
    for(const [name,journal] of Object.entries(expected)){
      const blob=JSON.parse(await readFile(join(root,lang,name+'.json'),'utf8'));
      assert.deepEqual((await openVault(blob,passphrase)).data,journal);
    }
    const page=await browser.newPage({viewport:{width:1024,height:850}});
    page.setDefaultTimeout(7500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.resourceType());});
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(join(root,'Session.html')).href);
    const click=selector=>page.click(selector);
    await page.selectOption('#lang',lang);
    await page.selectOption('#device','android');
    await page.selectOption('#assist','reader');
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='fa'?'rtl':'ltr');
    assert.equal(await page.isVisible('#old'),false);
    assert.ok(await page.isDisabled('#export'));
    for(const width of [320,390,768,1024]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout '+width);
    }
    if(process.env.STUDY_PREVIEW)await page.screenshot({path:'artifacts/study-'+lang+'.png',fullPage:true});
    const save=async()=>{
      const [download]=await Promise.all([page.waitForEvent('download'),click('#export')]);
      return JSON.parse(await readFile(await download.path(),'utf8'));
    };
    for(let i=0;i<tasks.length;i++){
      assert.equal(await page.textContent('#prompt'),tasks[i][lang==='fa'?2:1]);
      await click('#hint');
      assert.ok((await page.textContent('#expected')).length>15);
      await click('#timer');
      assert.ok(await page.isDisabled('#device') && await page.isDisabled('#next'));
      assert.ok(await page.isHidden('#expected'));
      await click('#timer');
      if(!i){
        await click('#next');
        assert.equal(await page.locator('[aria-current=step]').textContent(),lang==='fa'?'۱':'1');
        assert.ok((await page.textContent('#status')).length>0);
      }
      await page.check('[value='+(['unaided','assisted','incomplete','cancelled'][i%4])+']');
      await page.fill('#seconds',String(i+10));
      if(i===4)await page.check('#mistake');
      await click('#next');
      if(i===2)assert.equal(score([await save()]).length,3);
    }
    assert.equal(await page.locator('#tasks [data-done]').count(),tasks.length);
    const report=await save();
    assert.deepEqual(Object.keys(report),['language','device','assistive','tasks']);
    assert.ok(!JSON.stringify(report).includes(passphrase));
    const rows=score([report]);
    assert.equal(rows.length,tasks.length);
    assert.equal(rows[4].incomplete,1);
    assert.equal(rows[4].mistakes,1);
    assert.equal(rows[4].meanSeconds,14);
    assert.equal(rows[3].cancelled,1);
    assert.equal(rows[0].language,lang);
    assert.equal(rows[0].assistive,'reader');
    assert.equal(rows[0].device,'android');
    await page.goto(pathToFileURL(join(root,'Review.html')).href);
    await page.selectOption('#lang',lang);
    const asFile=data=>({name:'observations.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    const extra=structuredClone(report);
    extra.tasks[0].outcome='assisted';
    await page.setInputFiles('#files',[asFile(report),asFile(extra)]);
    await page.waitForSelector('article');
    assert.equal(await page.locator('article details').count(),tasks.length);
    assert.match(await page.locator('summary').first().textContent(),lang==='en'?/1 \/ 2/:/۱ \/ ۲/);
    await page.locator('summary').nth(4).click();
    assert.equal(await page.locator('details[open] .stats div').count(),5);
    for(const width of [320,390,768,1024]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'review '+width);
    }
    await page.setInputFiles('#files',[asFile(report),asFile({private:'hidden test'})]);
    await page.waitForSelector('#status.warn');
    assert.equal(await page.locator('article').count(),0);
    assert.doesNotMatch(await page.innerText('body'),/hidden test/);
    await click('#clear');
    assert.equal(await page.textContent('#status'),'');
    assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    assert.deepEqual(errors,[]);
    console.log(lang,'PASS',Object.keys(expected).length,'practice files,',rows.length,'timed observations, partial and complete export and scoring');
    await page.close();
  }
}finally{await browser.close();}
