// Real offline edits on the two phone sizes where a floating Undo covered
// other controls. Only synthetic answers are placed in the isolated origin.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { blank, add, todayKey } from '../web/model.js';
import { makeKey, seal, openVault } from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const sizes=[[320,568],[390,844],[412,915],[768,470],[1280,860]];
const pass='synthetic-actions-only';
const today=todayKey(), yesterday=add(today,-1);

function inspectConfirmation() {
  const panel=document.querySelector('.saveConfirmation');
  const rect=panel.getBoundingClientRect();
  const overlaps=[];
  for(const el of document.querySelectorAll('button,summary,a,input,select,textarea')) {
    if(panel.contains(el) || !el.checkVisibility())continue;
    const r=el.getBoundingClientRect();
    if(r.width && r.height && r.left<rect.right && r.right>rect.left &&
      r.top<rect.bottom && r.bottom>rect.top)overlaps.push(el.dataset.do || el.tagName);
  }
  for(const control of panel.querySelectorAll('button')) {
    const r=control.getBoundingClientRect();
    if(r.width<44 || r.height<44 ||
        !control.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      overlaps.push('Unreachable '+control.dataset.do);
  }
  if(rect.left<0 || rect.top<0 || rect.right>innerWidth || rect.bottom>innerHeight ||
      panel.scrollWidth>panel.clientWidth+1) overlaps.push('Clipped message');
  return overlaps;
}

try {
  for(const lang of ['en','fa']) {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const failures=[];
    page.on('pageerror',error=>failures.push(error.message));
    const data=blank();
    if(lang==='fa'){data.calendar='fa';data.saturday=true;}
    for(let i=0;i<60;i++) data.days[add(today,-i)]={
      mood:'Good',note:'PRIVATE synthetic',...(i%28>=23?{flow:'Light'}:{}),
    };
    const initial=JSON.stringify(await seal(data,await makeKey(pass)));
    await page.goto('http://127.0.0.1:4173/');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.evaluate(({lang,initial})=>{
      localStorage.setItem('mahora-language',lang);
      localStorage.setItem('mahora-v1',initial);
    },{lang,initial});
    await page.context().setOffline(true);
    await page.reload();
    await page.fill('#unlock input',pass);
    await page.click('#unlock .primary');
    const raw=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
    const tap=s=>page.tap(s);
    const panel=page.locator('.saveConfirmation');
    const edit=async earlier=>{
      await tap('[data-do=log]');
      await tap('.entryModes [value=all]');
      if(earlier)await tap('.entryStrip [value="'+yesterday+'"]');
      await page.fill('#entry textarea',earlier?'PRIVATE earlier':'PRIVATE updated');
      await tap('#entry .end .primary');
      await panel.waitFor();
    };
    for(const earlier of [false,true]) {
      const dashboard=await page.locator('.dashboard').elementHandle();
      const cards=await dashboard.$$(':scope > *');
      await edit(earlier);
      assert.ok(cards.length>=3);
      assert.ok(await dashboard.evaluate((el,cards)=>el.isConnected &&
        cards.every((card,i)=>el.children[i]===card),cards));
      const saved=await raw();
      const record=(await openVault(JSON.parse(saved),pass)).data;
      assert.equal(record.days[earlier?yesterday:today].note,earlier?'PRIVATE earlier':'PRIVATE updated');
      assert.equal(await page.locator('[data-do=revision]').count(),1);
      assert.equal(await page.locator('#toast').textContent(),'');
      const status=await panel.locator('[role=status]').innerText();
      assert.ok(status.startsWith(lang==='en'?'Entry saved':'اطلاعات ذخیره شد'));
      assert.equal(status.includes(' · '),earlier);
      assert.doesNotMatch(await panel.innerText(),/PRIVATE/);
      assert.equal(await panel.locator('.revisionAction small').isVisible(),true);
      assert.equal(await panel.locator('[data-do=dismissSave]').getAttribute('aria-label'),
        lang==='en'?'Dismiss confirmation':'بستن پیام تأیید');
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>document.fonts.ready.then(()=>true));
        assert.deepEqual(await page.evaluate(inspectConfirmation),[],lang+' '+width);
      }
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({forcedColors:'active'});
      assert.deepEqual(await page.evaluate(inspectConfirmation),[]);
      await page.emulateMedia({forcedColors:'none'});
      await tap('[data-do=dismissSave]');
      assert.equal(await panel.count(),0);
      assert.ok(await page.locator('.entryActions .revisionAction:focus').count());
      assert.equal(await raw(),saved);
      await page.keyboard.press('Enter');
      await page.waitForSelector('#revision');
      assert.doesNotMatch(await page.innerText('#revision'),/PRIVATE/);
      await tap('#revision .secondary');
      assert.equal(await raw(),saved);
    }
    // Saving today unchanged must not present yesterday's undo as today's.
    await tap('[data-do=log]');
    await tap('.entryModes [value=all]');
    await tap('#entry .end .primary');
    await page.waitForSelector('dialog[open]',{state:'hidden'});
    assert.equal(await page.locator('.saveConfirmation,#toast [data-do=revision]').count(),0);
    await tap('.entryActions .revisionAction');
    await page.waitForSelector('#revision');
    assert.doesNotMatch(await page.innerText('#revision'),/PRIVATE/);
    await tap('#revision .secondary');
    // Saving below the heading must preserve the reading position. Touching
    // a message cannot operate the control underneath it.
    await page.setViewportSize({width:320,height:480});
    await tap('.savedMood summary');
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await tap('.checkin .mood[value=Low]');
    await page.waitForSelector('#toast [data-do=dismissSave]');
    assert.ok(await page.evaluate(()=>scrollY>0));
    const last=await raw();
    const box=await page.locator('#toast').boundingBox();
    const x=lang==='fa'?box.x+box.width-14:box.x+14;
    assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y).id,[x,box.y+box.height/2]),'toast');
    await page.touchscreen.tap(x,box.y+box.height/2);
    assert.equal(await page.locator('dialog[open]').count(),0);
    if(lang==='en') {
      await tap('#toast [data-do=dismissSave]');
    } else {
      await page.focus('#toast [data-do=revision]');
      await page.waitForTimeout(5200);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('#toast [data-do=dismissSave]:focus').count(),1);
      await page.keyboard.press('Tab');
    }
    assert.equal(await page.locator('#toast').textContent(),'');
    assert.equal(await raw(),last);
    await page.keyboard.press('Control+z');
    await page.waitForSelector('#revision');
    await tap('#revision .primary');
    await page.waitForSelector('.revisionAction:focus');
    assert.equal((await openVault(JSON.parse(await raw()),pass)).data.days[today].mood,'Good');
    await tap('header [data-do=lock]');
    await page.waitForSelector('#unlock');
    assert.equal(await page.locator('.saveConfirmation,.revisionAction,.toastAction').count(),0);
    assert.deepEqual(failures,[]);
    await page.close();
    console.log(lang,'PASS inline confirmation, 10 layouts, dismissal, scrolled notice, undo and lock');
  }
} finally { await browser.close(); }
