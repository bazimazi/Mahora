import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const $ = (s) => page.locator(s);
  const click = (s) => $(s).click();
  const pressed = (s) => $(s).getAttribute('aria-pressed');
  const nav = (name) => click('nav [value=' + name + ']');
  const unlock = async () => {
    await $('#unlock input').fill('synthetic-impact-pass');
    await click('#unlock .primary');
  };
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const { add, blank, todayKey } = await import('./model.js');
    const { seal, makeKey } = await import('./vault.js');
    const data = blank();
    data.days[add(todayKey(), -60)] = {flow:'Heavy', impact:['Exercise']};
    data.days[add(todayKey(), -28)] = {flow:'Light', impact:[]};
    data.days[add(todayKey(), -1)] = {symptoms:['Cramps'], note:'Do not share'};
    localStorage.setItem('mahora-v1', JSON.stringify(await seal(data, await makeKey('synthetic-impact-pass'))));
  });
  await page.context().setOffline(true);
  await page.reload();
  await unlock();
  const sleep = '#entry [name=impact][value=Sleep]';
  const none = '#entry [data-do=unaffected]';
  await click('.quick summary');
  await click('.quick [data-do=impact]');
  await click('.pickAgain');
  await click('.entryModes [value=all]');
  await click('#entry [data-do=none]');
  await click(sleep);
  await click(none);
  assert.equal(await pressed(sleep), 'false');
  await click(none);
  assert.equal(await pressed(none), 'false');
  await click(none);
  await click(sleep);
  await click('#entry [value="Work or school"]');
  assert.equal(await pressed(none), 'false');
  assert.equal(await pressed('#entry [data-do=none]'), 'true');
  await click('#entry .primary');
  await $('dialog').waitFor({state:'hidden'});
  assert.ok(!(await page.evaluate(() => localStorage.getItem('mahora-v1'))).includes('Sleep'));
  await nav('Insights');
  await click('.chartChoice[value=dailyImpact]');
  const totals = () => $('.impactStat b').allTextContents();
  assert.deepEqual(await totals(), ['2','1']);
  await click('.chartChoice[value=comparison]');
  await page.selectOption('#cycleMetric', 'impact');
  await click('.compareTab[value=first]');
  assert.ok(await $('.compareDay.high').count());
  await click('.chartChoice[value=dailyImpact]');
  await page.selectOption('#impactDays', '30');
  assert.deepEqual(await totals(), ['1','1']);
  assert.equal(await $('.impactRow').count(), 2);
  await click('.impactRow[value=Sleep]');
  assert.equal(await $('.impactDate').count(),1);
  assert.doesNotMatch(await $('#dailyImpact').innerText(),/Do not share/);
  await click('[data-do=impactJournal]');
  assert.equal(await $('.filterPill').count(), 2);
  assert.equal(await $('.journal .entryrow').count(), 1);
  await click('.journal .entryrow');
  assert.equal(await pressed(sleep), 'true');
  await click('#entry [data-do=close].tool');
  await click('[data-do=filterJournal]');
  await page.selectOption('#journalFilters [name=impact]', 'none');
  await click('#journalFilters .primary');
  await $('.entryrow').filter({hasText:'No disruption'}).waitFor();
  assert.equal(await $('.entryrow').count(), 1);
  await nav('Insights');
  await click('[data-do=report]');
  assert.equal(await $('#summary [name=impact]').isChecked(), false);
  await click('#summary .primary');
  assert.doesNotMatch(await $('.report').textContent(), /Sleep|disruption|Do not share/);
  await click('[data-do=revise]');
  await $('#summary [name=impact]').check();
  await click('#summary .primary');
  assert.match(await $('.report').textContent(), /2 of 3 daily impact check-ins/);
  assert.match(await $('.report').textContent(), /Sleep/);
  assert.doesNotMatch(await $('.report').textContent(), /Do not share/);
  await page.keyboard.press('Escape');
  await nav('Calendar');
  await click('[data-do=yearView]');
  await page.selectOption('#yearMetric','Daily impact');
  assert.ok(await $('.yearDay.hit[aria-label*="Sleep"]').count());
  await click('header [data-do=lock]');
  await unlock();
  await nav('Insights');
  await click('.chartChoice[value=dailyImpact]');
  assert.equal(await $('#impactDays').inputValue(), '90');
  for (const language of ['en','fa']) {
    if (language === 'fa') {
      await click('footer .language');
      await nav('Insights');
      assert.equal(await $('#impactDays').inputValue(), '90');
      assert.match(await $('#dailyImpact').textContent(), /خواب/);
      assert.deepEqual(await totals(), ['۲','۱']);
    }
    for (const width of [320,360,390,768,1280]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await $('#dailyImpact').evaluate((card) =>
        card.scrollWidth <= card.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1
      ), language + ' impact overflow at ' + width);
    }
  }
  await click('.impactRow[value=Sleep]');
  await click('.impactDate');
  assert.equal(await pressed(sleep), 'true');
  await click(none);
  await click('#entry .primary');
  await $('dialog').waitFor({state:'hidden'});
  assert.equal(await $('.impactDates').count(),0);
  assert.equal(await $('#impactDays:focus').count(),1);
  assert.deepEqual(await totals(), ['۱','۲']);
  // An isolated dense fixture exercises both pagers without modifying the encrypted one.
  const dense = await browser.newPage({viewport:{width:320,height:640}});
  dense.setDefaultTimeout(9000);
  dense.on('pageerror', e=>errors.push(e.message));
  await dense.goto('http://127.0.0.1:4173/');
  await dense.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    const {add,blank,todayKey,activities}=await import('./model.js');
    const data={...blank(),storage:'plain'};
    for(let i=0;i<80;i++) {
      data.days[add(todayKey(),-i)]={impact:i<11 ? activities : [],pain:i%10,note:'PRIVATE',
        ...(i===79 ? {flow:'Light'} : {})};
    }
    localStorage.setItem('mahora-v1',JSON.stringify(data));
  });
  await dense.context().setOffline(true);
  await dense.reload();
  const press=selector=>dense.locator(selector).press('Enter');
  const raw=()=>dense.evaluate(()=>localStorage.getItem('mahora-v1'));
  const before=await raw();
  await press('.cycleTitle');
  await dense.selectOption('#cycleMeasure','pain');
  await press('[data-mode=dates]');
  assert.equal(await dense.locator('.recordedDate').count(),5);
  await press('.dateMove:last-child');
  await press('.dateMove:last-child');
  assert.equal(await dense.locator('.recordedDate').first().getAttribute('value'),'70');
  await dense.locator('.recordedDate').first().press('Enter');
  assert.equal(await dense.locator('.cycleCell:focus').getAttribute('value'),'70');
  await press('[data-mode=dates]');
  assert.equal(await dense.locator('.recordedDate[aria-current]').getAttribute('value'),'70');
  await dense.keyboard.press('Escape');
  await press('nav [value=Insights]');
  await press('.chartChoice[value=dailyImpact]');
  assert.equal(await dense.locator('.impactRow').count(),3);
  await press('.allActivities');
  assert.equal(await dense.locator('.impactRow').count(),6);
  await press('.impactRow[value="Caring for others"]');
  assert.equal(await dense.locator('.impactDate').count(),5);
  await press('.dateMove:last-child');
  await press('.dateMove:last-child');
  assert.equal(await dense.locator('.impactDate').count(),1);
  assert.ok(await dense.locator('.dateMove:first-child:focus').count());
  assert.doesNotMatch(await dense.innerText('#dailyImpact'),/PRIVATE/);
  await dense.selectOption('#impactDays','30');
  assert.equal(await dense.locator('.impactDates').count(),0);
  await press('.impactStat[value=none]');
  assert.equal(await dense.locator('.impactDate').count(),5);
  assert.equal(await raw(),before);
  await dense.close();
  assert.deepEqual(errors, []);
  console.log('Offline daily impact passed · encrypted edits, comparisons, journal, opt-in report, year, lock and Persian');
} finally {
  await browser.close();
}
