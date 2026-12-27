import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const $ = (s) => page.locator(s);
  const click = (s) => $(s).click();
  const close = async () => {
    await page.keyboard.press('Escape');
    await $('dialog').waitFor({state:'hidden'});
  };
  const nav = (name) => click('nav [value=' + name + ']');
  const review = async () => {
    await click('[data-do=estimateReview]');
    assert.ok(await $('#estimateReview').isVisible());
    assert.equal(await $('.estimateRow').count(),0);
    assert.equal(await $('.startDate').count(),15);
    await click('.pastRanges > summary');
    await $('.reviewScore').waitFor();
  };
  const unlock = async () => {
    await $('#unlock input').fill('synthetic-estimate-test');
    await click('#unlock .primary');
    await $('.hero').waitFor();
  };
  await page.goto('http://127.0.0.1:4173/');
  const {raw, latest} = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const {add,blank,todayKey} = await import('./model.js');
    const {seal,makeKey} = await import('./vault.js');
    const data = blank();
    const latest = add(todayKey(), -4);
    let date = latest;
    for (const n of [28,35,28,21,28,29,30,31,29,27,30,27,28]) {
      data.days[date] = {flow:'Medium', note:'PRIVATE-REVIEW-NOTE', impact:['Sleep']};
      date = add(date,-n);
    }
    const raw = JSON.stringify(await seal(data, await makeKey('synthetic-estimate-test')));
    localStorage.setItem('mahora-v1',raw);
    return {raw,latest};
  });
  await page.context().setOffline(true);
  await page.reload();
  await unlock();
  await click('.hero [data-do=estimateReview]');
  assert.ok(await $('.rangeSafety').isVisible());
  assert.equal(await $('#estimateReview details[open]').count(),0);
  const possible = await $('.startDate').last().getAttribute('value');
  await $('.startDate').last().click();
  assert.equal(await $('.date.selected').getAttribute('value'),possible);
  assert.equal(await page.evaluate(()=>document.activeElement.value),possible);
  assert.ok(await $('.estimateLink').isVisible());
  await review();
  assert.equal(await $('.reviewScore strong').textContent(),'4 of 6');
  assert.equal(await $('.reviewInputs button').count(),6);
  assert.doesNotMatch(await $('#estimateReview').textContent(),/PRIVATE-REVIEW-NOTE|Sleep/);
  await page.selectOption('#reviewLimit','3');
  assert.equal(await $('.estimateRow').count(),3);
  assert.ok(await $('#reviewLimit').evaluate(el => el === document.activeElement));
  await page.selectOption('#reviewLimit','12');
  assert.equal(await $('.estimateRow').count(),12);
  assert.equal(await $('.estimateRow.skipped').count(),1);
  assert.equal(await $('.estimateRow.late').count(),1);
  assert.equal(await $('.estimateRow.early').count(),1);
  await $('.estimateRow summary').first().focus();
  await page.keyboard.press('Enter');
  await click('.estimateRow[open] [data-do=reviewDate]');
  assert.equal(await $('.date.selected').getAttribute('value'),latest);
  assert.equal(await page.evaluate(()=>document.activeElement.value),latest);
  await nav('Insights');
  await review();
  assert.equal(await $('#reviewLimit').inputValue(),'6');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mahora-v1')),raw);
  // The same-origin lock signal must also clear an open review and its dates.
  await page.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'mahora-lock-now',newValue:'1'})));
  await $('#unlock').waitFor();
  assert.equal(await $('#estimateReview').count(),0);
  await unlock();
  await nav('Insights');
  await review();
  for (const language of ['en','fa']) {
    if (language === 'fa') {
      await close();
      await click('header [data-do=settings]');
      await click('.cyclePrefs summary');
      await page.selectOption('#settings [name=calendar]', 'fa');
      await click('#settings .primary');
      await click('footer .language');
      await nav('Insights');
      await review();
      assert.equal(await $('.reviewScore strong').textContent(),'۴ از ۶');
      assert.doesNotMatch(await $('#estimateReview').textContent(), /[A-Za-z]/);
    }
    await click('.reviewInputs summary');
    await click('.estimateRow.early summary');
    await click('.reviewMethod summary');
    for (const width of [320,360,390,768,1280]) {
      await page.setViewportSize({width,height:780});
      assert.ok(await $('#estimateReview .body').evaluate(el=>el.scrollWidth <= el.clientWidth+1),
        language+' overflow at '+width);
    }
  }
  await close();
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await $('#settings [name=estimates]').uncheck();
  await click('#settings .primary');
  await $('dialog').waitFor({state:'hidden'});
  await nav('Insights');
  assert.equal(await $('[data-do=estimateReview]').count(),0);
  await click('footer [data-do=method]');
  assert.equal(await $('[data-do=estimateReview]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS offline estimate review, ranges, navigation, lock, unchanged journal, bilingual layouts, Solar Hijri and opt-out');
} finally { await browser.close(); }
