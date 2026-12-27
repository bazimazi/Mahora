import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const $ = (selector) => page.locator(selector);
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const { blank, add, todayKey } = await import('./model.js');
    const data = { ...blank(), storage: 'plain' };
    const today = todayKey();
    for (let i = 0; i < 14; i++) {
      const start = add(today, -i * 28);
      data.days[start] = { flow: 'Medium', symptoms: ['Headache'], pain: 0 };
      data.days[add(start, -1)] = { symptoms: ['Cramps'], pain: 8 };
    }
    localStorage.setItem('mahora-v1', JSON.stringify(data));
  });
  await page.context().setOffline(true);
  await page.reload();
  await page.click('nav [value=Insights]');
  await page.click('.chartChoice[value=patterns]');
  const saved = () => page.evaluate(()=>localStorage.getItem('mahora-v1'));
  const initial = await saved();
  assert.equal(await $('.weekDetails').count(),0);
  await $('.frequency summary').press('Enter');
  await $('.symptomFrequency[value=Headache]').press('Enter');
  assert.equal(await $('#patternFocus:focus').inputValue(),'Headache');
  const newest = $('.weekBar').first();
  await newest.press('Enter');
  assert.deepEqual(await newest.locator('i').evaluateAll(nodes=>nodes.map(el=>el.className)),
    [...Array(5).fill('missing'),'other','hit']);
  assert.equal(await $('.weekDetails .dayLink').count(),7);
  const vacant = $('.weekDetails .dayLink.missing').last();
  const missingDate = await vacant.getAttribute('value');
  await vacant.click();
  assert.equal(await $('#entry [name=date]').inputValue(),missingDate);
  assert.equal(await saved(),initial);
  await page.click('#entry [name=symptoms][value=Headache]');
  await page.click('#entry .primary');
  await $('dialog').waitFor({state:'hidden'});
  assert.equal(await $('.weekDetails .dayLink.hit:focus').getAttribute('value'),missingDate);
  assert.equal(await newest.locator('strong').innerText(),'2 of 3');
  await newest.press('Space');
  assert.equal(await $('.weekDetails').count(),0);
  await page.click('.chartChoice[value=comparison]');
  await page.selectOption('#cycleMetric','impact');
  assert.equal(await $('.compareTab meter').count(),0);
  assert.equal(await $('.compareTab b').first().innerText(),'No check-ins');
  await page.selectOption('#cycleMetric','');
  assert.equal(await $('.compareDay').count(),0);
  await $('.compareTab[value=first]').press('Enter');
  assert.equal(await $('.compareDay').count(), 42);
  assert.equal(await $('.compareTab:focus').getAttribute('value'),'first');
  await $('.compareTab[value=first]').press('Space');
  assert.equal(await $('.compareDay').count(),0);
  await page.selectOption('#cycleMetric', 'Cramps');
  const total = (side) => $(`.compareTab[value=${side}] b`).textContent();
  assert.equal(await total('first'), '0 of 6');
  assert.equal(await total('last'), '6 of 7');
  await page.click('.compareTab[value=last]');
  assert.equal(await $('.compareDay.high').count(), 6);
  assert.equal(await $('.compareDay').first().getAttribute('data-cycle-day'), '22');
  await page.selectOption('#cycleLimit', '3');
  const target = $('.compareDay').first();
  const key = await target.getAttribute('value');
  await target.click();
  assert.equal(await $('dialog [name=date]').inputValue(), key);
  assert.match(await $('.comparisonDate').textContent(), /Cycle day 22/);
  await page.click('dialog [name=symptoms][value=Cramps]');
  await page.click('#entry .primary');
  await $('dialog').waitFor({ state: 'hidden' });
  assert.equal(await total('last'), '4 of 5');
  assert.equal(await page.evaluate(() => document.activeElement.value), key);
  await page.selectOption('#cycleMetric', 'pain');
  assert.equal(await total('first'), '0 / 10');
  assert.equal(await total('last'), '8 / 10');
  await target.click();
  await page.click('dialog [name=pain][value="0"]');
  await page.click('#entry .primary');
  await $('dialog').waitFor({ state: 'hidden' });
  assert.equal(await total('last'), '6 / 10');
  await page.selectOption('#cycleLimit', '12');
  assert.equal(await $('.compareDay').count(), 84);
  for (const lang of ['en', 'fa']) {
    if (lang === 'fa') await page.click('footer .language');
    for (const width of [320, 390, 768, 851, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page.evaluate(() => {
          const card = document.querySelector('#comparison');
          return (
            card.scrollWidth <= card.clientWidth + 1 &&
            [...card.querySelectorAll('.compareDay')].every((cell) => cell.offsetWidth >= 24)
          );
        }),
        'Comparison overflow or undersized target ' + lang + ' ' + width,
      );
    }
  }
  assert.equal(await total('last'), '۷٫۴ از ۱۰');
  await page.selectOption('#cycleMetric', 'Cramps');
  assert.equal(await total('last'), '۱۳ از ۱۴');
  await target.click();
  assert.match(await $('.comparisonDate').textContent(), /روز چرخه ۲۲/);
  assert.equal(await $('dialog [value=Cramps][name=symptoms]').getAttribute('aria-pressed'), 'true');
  await page.click('dialog .modalhead button');
  await page.click('nav [value=Today]');
  await page.click('[data-do=log]');
  await page.click('.entryNav [value=notes]');
  await page.click('.cycleOptions summary');
  await page.selectOption('dialog [name=context]', 'Other change');
  await page.click('#entry .primary');
  await $('dialog').waitFor({ state: 'hidden' });
  await page.click('nav [value=Insights]');
  await page.click('.chartChoice[value=comparison]');
  assert.equal(await $('.compareDay').count(), 0);
  assert.match(await $('#comparison').innerText(), /مقایسه متوقف/);
  assert.deepEqual(errors, []);
  console.log(
    'PASS offline comparison, editing, pain zero, English and Persian layout, filters and pauses',
  );
} finally {
  await browser.close();
}
