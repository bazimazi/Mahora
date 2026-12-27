import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 730 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const $ = (s) => page.locator(s);
  const tap = (s) => $(s).click();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('mahora-v1')));
  const focus = () => page.evaluate(() => document.activeElement.value);
  const save = '#periodDays .primary',
    back = '#periodDays .secondary';
  const open = async () => {
    await $('.batchOpen').waitFor({state:'attached'});
    if (await $('.homeDates details:not([open])').count()) await tap('.homeDates summary');
    await tap('.batchOpen');
  };
  const close = () => $('#periodDays').waitFor({ state: 'detached' });
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.context().setOffline(true);
  await page.reload();
  await tap('.homeDates summary');
  await open();
  const today = await focus();
  assert.ok(await $(save).isDisabled());
  await page.keyboard.press('Space');
  await page.keyboard.press('PageUp');
  const prior = await focus();
  assert.ok(prior < today);
  await page.keyboard.press('Enter');
  await tap(save);
  assert.equal(await $('.batchReview li').count(), 2);
  assert.equal(await read(), null);
  await tap(save);
  await tap('#privacy .secondary');
  assert.equal(await $('.batchReview li').count(), 2);
  await tap(back);
  assert.equal(await focus(), prior);
  await tap('[data-batch=reset]');
  assert.ok(await $(save).isDisabled());
  await tap('[data-batch=now]');
  await tap('.batchDay[aria-current]');
  await tap(save);
  await tap(save);
  const pass = 'Synthetic days example';
  await page.fill('#privacy [name=password]', pass);
  await page.fill('#privacy [name=repeat]', pass);
  await tap('#privacy .primary');
  await $('header [data-do=lock]').waitFor();
  assert.equal((await read()).format, 'mahora-1');
  await open();
  assert.ok(await $('.batchDay[aria-current].kept').isVisible());
  await page.keyboard.press('Space');
  await page.evaluate(() => window.dispatchEvent(new Event('mahora-background')));
  await tap('#uncover');
  assert.ok(await $('.batchDay.Removed').isVisible());
  await page.evaluate(() => {
    localStorage.setItem('mahora-lock-now', '1');
    window.dispatchEvent(new StorageEvent('storage', { key: 'mahora-lock-now', newValue: '1' }));
    localStorage.removeItem('mahora-lock-now');
  });
  await $('#unlock').waitFor();
  await close();
  await page.fill('#unlock [name=password]', pass);
  await tap('#unlock .primary');
  await open();
  assert.ok(await $('.batchDay[aria-current].kept').isVisible());
  await tap(back);
  await close();
  await page.evaluate(async () => {
    const { blank } = await import('./model.js');
    const data = {
      ...blank(),
      storage: 'plain',
      calendar: 'fa',
      saturday: true,
      days: {
        '2025-03-19': { flow: 'Light' },
        '2025-03-20': { flow: 'Heavy', pain: 0, symptoms: [], note: 'only in journal' },
        '2025-03-21': { flow: 'Spotting', mood: 'Good' },
        '2025-03-22': { flow: 'Medium' },
      },
    };
    localStorage.setItem('mahora-v1', JSON.stringify(data));
    localStorage.setItem('mahora-language', 'fa');
  });
  await page.reload();
  await tap('nav [value=Insights]');
  await tap('.cycleRecords summary');
  await tap('[data-do=pastPeriod][value="2025-03-19"]');
  await open();
  assert.equal(await focus(), '2025-03-19');
  assert.equal(await $('#title').innerText(), 'ویرایش روزهای قاعدگی');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await focus(), '2025-03-20');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await focus(), '2025-03-21');
  await page.keyboard.press('Space');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(
      await page.evaluate(() => {
        const b = document.querySelector('#periodDays .body');
        return (
          b.scrollWidth <= b.clientWidth + 1 &&
          [...document.querySelectorAll('.batchDay')].every((d) => d.offsetWidth >= 32)
        );
      }),
    );
  }
  await tap(save);
  assert.equal(await $('.batchReview li').count(), 2);
  const text = await $('.batchReview').innerText();
  assert.match(text, /لکه‌بینی/);
  assert.doesNotMatch(text, /only in journal/);
  const before = await read();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      if (args[0] === 'mahora-v1') {
        Storage.prototype.setItem = original;
        throw new DOMException('Full', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await tap(save);
  await $('#periodDays .error:not(:empty)').waitFor();
  assert.deepEqual(await read(), before);
  await tap(save);
  await close();
  assert.deepEqual((await read()).days, {
    '2025-03-19': { flow: 'Light' },
    '2025-03-20': { pain: 0, symptoms: [], note: 'only in journal' },
    '2025-03-21': { flow: 'Period', mood: 'Good' },
    '2025-03-22': { flow: 'Medium' },
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS offline period days, cross-month review, reset, encrypted first save, draft lock, Persian New Year, storage failure and retry',
  );
} finally {
  await browser.close();
}
