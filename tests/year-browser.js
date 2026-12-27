import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const $ = (selector) => page.locator(selector);
  const click = (selector) => $(selector).click();
  const day = (date) => $(`.yearDay[value="${date}"]`);
  const focus = () => page.evaluate(() => document.activeElement.value);
  const unlock = async () => {
    await $('#unlock input').fill('synthetic-year-test');
    await click('#unlock .primary');
    await click('nav [value=Calendar]');
    await click('[data-do=yearView]');
  };
  await page.goto('http://127.0.0.1:4173/');
  const original = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const { blank } = await import('./model.js');
    const { makeKey, seal } = await import('./vault.js');
    const data = blank();
    data.days = {
      '2024-01-01': { flow: 'Spotting', pain: 0, symptoms: [] },
      '2024-02-29': { flow: 'Light', pain: 7, symptoms: ['Cramps'], note: 'Hidden note' },
      '2024-03-20': { flow: 'Period', symptoms: ['Headache'] },
    };
    const raw = JSON.stringify(await seal(data, await makeKey('synthetic-year-test')));
    localStorage.setItem('mahora-v1', raw);
    return raw;
  });
  await page.context().setOffline(true);
  await page.reload();
  await unlock();
  await page.selectOption('#calendarYear', '2024');
  assert.equal(await $('.yearDay').count(), 366);
  assert.equal(await $('.yearDay.hit').count(), 2);
  assert.equal(await $('.yearDay.otherMark').count(), 1);
  assert.equal(await $('.yearDay[tabindex="0"]').count(), 12);
  assert.doesNotMatch(await $('.annual').innerHTML(), /Hidden note/);
  await page.selectOption('#yearMetric', 'Pain');
  assert.match(await day('2024-01-01').getAttribute('aria-label'), /Pain 0/);
  assert.match(await day('2024-02-29').getAttribute('aria-label'), /Pain 7/);
  await page.selectOption('#yearMetric', 'Cramps');
  assert.deepEqual(await $('.yearStats b').allTextContents(), ['1', '2']);
  await page.selectOption('#yearJump', '2024-02-01');
  assert.equal(await focus(), '2024-02-01');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await focus(), '2023-12-31');
  assert.equal(await $('#calendarYear').inputValue(), '2023');
  await page.keyboard.press('ArrowRight');
  assert.equal(await focus(), '2024-01-01');
  assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), original);
  await day('2024-02-29').click();
  assert.equal(await $('.date.selected').getAttribute('value'), '2024-02-29');
  assert.match(await $('.detail').innerText(), /Hidden note/);
  await click('.detail [data-do=entry]');
  await click('.entryNav [value=symptoms]');
  await click('dialog [name=symptoms][value=Cramps]');
  await click('#entry .primary');
  await $('dialog').waitFor({ state: 'hidden' });
  await click('[data-do=yearView]');
  assert.equal(await $('#yearMetric').inputValue(), 'Cramps');
  assert.deepEqual(await $('.yearStats b').allTextContents(), ['0', '2']);
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await page.selectOption('#settings [name=calendar]', 'fa');
  await page.selectOption('#settings [name=weekStart]', 'Saturday');
  await click('#settings .primary');
  await $('dialog').waitFor({ state: 'hidden' });
  await page.selectOption('#calendarYear', '1403');
  assert.equal(await $('.yearDay').first().getAttribute('value'), '2024-03-20');
  assert.equal(await $('.yearGrid > span').first().textContent(), 'ش');
  await day('2024-03-20').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await focus(), '2024-03-19');
  assert.equal(await $('#calendarYear').inputValue(), '1402');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await focus(), '2024-03-20');
  for (const lang of ['en', 'fa']) {
    if (lang === 'fa') await click('footer .language');
    for (const width of [320, 375, 390, 412, 515, 516, 768, 851, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(await page.evaluate(() => {
        const grid = document.querySelector('.annual');
        return grid.scrollWidth <= grid.clientWidth + 1 &&
          [...grid.querySelectorAll('.yearDay')].every((btn) =>
            btn.getBoundingClientRect().width >= 24 && btn.offsetHeight >= 24);
      }), lang + ' overflow or undersized dates at ' + width);
    }
  }
  assert.match(await $('.yearStats').innerText(), /گرفتگی شکم/);
  await click('header [data-do=lock]');
  await $('#unlock').waitFor();
  assert.equal(await $('.annual').count(), 0);
  await unlock();
  assert.equal(await $('#yearMetric').inputValue(), 'Flow');
  await page.selectOption('#calendarYear', '1402');
  await page.selectOption('#yearMetric', 'Cramps');
  assert.equal(await $('.yearDay.hit').count(), 0);
  assert.equal(await day('2024-02-29').getAttribute('title').then((s) => s.includes('ثبت نشده')), true);
  assert.deepEqual(errors, []);
  console.log('PASS offline encrypted year, leap day edit, Nowruz keyboard navigation, layout and lock');
} finally {
  await browser.close();
}
