// Every app action uses real key presses. DOM queries only inspect focus and outcomes.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {add,todayKey} from '../web/model.js';
import {makeKey,openVault,seal} from '../web/vault.js';
import {fixtures,passphrase} from '../tools/study-kit.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const today=todayKey(), yesterday=add(today,-1);
try {
  // The smaller CSS viewport models a 1280 × 1024 window at 400% zoom.
  for(const [width,height] of [[320,256],[390,700]]) for(const language of ['en','fa']) {
    const page=await browser.newPage({viewport:{width,height},forcedColors:'active',reducedMotion:'reduce'});
    const errors=[];
    const accessibility=await page.context().newCDPSession(page);
    const tree=async()=> (await accessibility.send('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored);
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7500);
    const press=key=>page.keyboard.press(key);
    const wait=selector=>page.waitForSelector(selector);
    const focus=async selector=>{
      await wait(selector);
      const traversed=[];
      for(let i=0;i<100;i++){
        const info=await page.evaluate(s=>{
          const el=document.activeElement, rect=el.getBoundingClientRect();
          return {found:el.matches(s),tag:el.dataset.do||el.id||el.name||el.tagName,
            onscreen:el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))};
        },selector);
        if(info.found){
          assert.ok(info.onscreen,`Hidden focus on ${selector} at ${width}×${height} in ${language}`);
          return;
        }
        traversed.push(info.tag);
        await press('Tab');
      }
      throw Error('Cannot tab to '+selector+' via '+traversed.slice(-20).join(' '));
    };
    const activate=async selector=>{await focus(selector);await press('Enter');};
    const type=async selector=>{await focus(selector);await page.keyboard.type(passphrase);};
    const read=async()=> (await openVault(await page.evaluate(()=>JSON.parse(localStorage.getItem('mahora-v1'))),passphrase)).data;
    const unlock=async()=>{await type('#unlock input');await press('Enter');await wait('main h1:focus');};
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang=>{await navigator.serviceWorker.ready;localStorage.setItem('mahora-language',lang);},language);
    await page.context().setOffline(true);
    await page.reload();
    await press('Tab');
    await wait('[data-do=skipMain]:focus');
    assert.equal(await page.locator(':focus').innerText(),language==='en'?'Skip to main content':'رفتن به محتوای اصلی');
    await press('Enter');
    await wait('main h1:focus');
    await activate('.startDates [value="'+yesterday+'"]');
    await type('#privacy [name=password]');
    await type('#privacy [name=repeat]');
    await activate('#privacy .primary');
    await wait('header [data-do=lock]');
    await wait('main h1:focus');
    assert.deepEqual((await read()).days,{[yesterday]:{flow:'Period'}});
    await activate('nav [value=Calendar]');
    await focus('.monthGrid .date.selected');
    if(await page.locator('.monthGrid .date.selected').getAttribute('value')===today) await press(language==='fa'?'ArrowRight':'ArrowLeft');
    await focus('.monthGrid .selected[value="'+yesterday+'"]');
    const cell=page.locator('.monthGrid .selected');
    assert.equal(await cell.getAttribute('aria-describedby'),'dateHelp');
    assert.equal(/[آ-ی]/.test(await page.textContent('#dateHelp')),language==='fa');
    const spoken=(await tree()).find(n=>n.role.value==='button' && n.properties?.some(p=>p.name==='focused' && p.value.value));
    assert.equal(spoken?.name.value,await cell.getAttribute('aria-label'));
    assert.equal(spoken?.description?.value,await page.textContent('#dateHelp'));
    await press('Enter');
    await wait('#recordDate:focus');
    await focus('#recordDate');
    await press('Shift+Tab');
    await wait('[data-do=backToDates]:focus');
    await press('Enter');
    await wait('.monthGrid .selected:focus');
    await focus('.monthGrid .selected');
    assert.equal(await cell.getAttribute('value'),yesterday);
    await press('Enter');
    await wait('#recordDate:focus');
    await activate('.dayActions [data-do=entry]');
    await activate('.entryNav [value=pain]');
    await activate('#entry [name=pain][value="0"]');
    await activate('#entry .end .primary');
    await page.waitForSelector('#entry',{state:'detached'});
    await wait('.dayActions [data-do=entry]:focus');
    assert.deepEqual((await read()).days[yesterday],{flow:'Period',pain:0});
    await activate('header [data-do=hide]');
    await wait('#uncover');
    const covered=await tree();
    assert.ok(covered.some(n=>n.role.value==='dialog'));
    assert.ok(!covered.some(n=>['main','navigation','region'].includes(n.role.value) ||
      n.name?.value===spoken.name.value),'Journal is still exposed behind the cover');
    await activate('#uncover');
    await activate('header [data-do=lock]');
    await wait('#unlock');
    assert.ok(!(await tree()).some(n=>n.role.value==='navigation' || n.name?.value===spoken.name.value));
    await unlock();
    console.log(language,width,height,'PASS keyboard bypass, encrypted first save, calendar correction, pain zero, screen cover and unlock');
    for (const fixture of ['cycles','visit']) {
      const data=fixtures(today,language)[fixture];
      const blob=await seal(data,await makeKey(passphrase));
      await page.evaluate(b=>localStorage.setItem('mahora-v1',JSON.stringify(b)),blob);
      await page.reload();
      await unlock();
      if(fixture==='cycles'){
        await activate('.hero [data-do=estimateReview]');
        await wait('#estimateReview');
        await press('Escape');
        await activate('header [data-do=settings]');
        await activate('.cyclePrefs summary');
        await focus('#settings [name=estimates]');
        await press('Space');
        await activate('#settings .primary');
        await page.waitForSelector('#settings',{state:'detached'});
        assert.deepEqual(await read(),{...data,estimates:false});
      } else {
        await activate('nav [value=Insights]');
        await activate('[data-do=report]');
        await activate('.visitRange summary');
        await activate('.presets [value="30"]');
        await activate('#summary .primary');
        await activate('.fileToggle');
        const text=await page.textContent('#reportText');
        assert.ok(text.length>50);
        for(const score of language==='fa'?['درد ۰ از ۱۰','درد ۵ از ۱۰']:['Pain 0/10','Pain 5/10'])
          assert.ok(text.includes(score),'Preview must include both recorded pain scores');
        for(const entry of Object.values(data.days))assert.ok(!text.includes(entry.note));
        await press('Escape');
        assert.deepEqual(await read(),data);
      }
      console.log(language,'PASS',fixture,'with keyboard and forced colors');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
