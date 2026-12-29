import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 765 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const $ = (selector) => page.locator(selector);
  const click = (selector) => $(selector).click();
  const field = (name) => $('[name="' + name + '"]');
  const closed = () => $('dialog').waitFor({ state: 'hidden' });
  const submit = () => click('dialog .end .primary');
  const password = 'Mahora synthetic 123';
  const pass = async () => {
    const form = (await $('dialog').isVisible()) ? 'dialog' : '#unlock';
    await $(form + ' [name=password]').fill(password);
    if (await field('repeat').count()) await field('repeat').fill(password);
  };
  const noOverflow = async () => {
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          (!document.querySelector('dialog').open ||
            document.querySelector('dialog').scrollWidth <=
              document.querySelector('dialog').clientWidth + 1),
      ),
    );
  };
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await click('header [data-do=settings]');
  await click('.cyclePrefs summary');
  await field('weekStart').selectOption('Saturday');
  await click('dialog .language');
  assert.equal(await field('weekStart').inputValue(), 'Saturday');
  assert.equal(await $('html').getAttribute('dir'), 'rtl');
  await field('calendar').selectOption('fa');
  await submit();
  await closed();
  await page.reload();
  await page.getByRole('heading', { name: 'امروز', exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page.evaluate(() =>
      [...document.fonts].some((f) => f.family === 'Vazirmatn' && f.status === 'loaded'),
    ),
    true,
  );
  await click('.homeDates summary');
  assert.equal(await $('.weekday').first().textContent(), 'ش');
  await click('.homeDates summary');
  await click('[data-do=period]');
  await click('.manualDates summary');
  await field('usual').fill('۱۲۱');
  await submit();
  await $('dialog .error').getByText(/۱۲۰/).waitFor();
  await field('usual').fill('۲۸');
  await submit();
  await pass();
  await submit();
  await closed();
  await page.getByText('روز ۱ چرخه', { exact: true }).waitFor();
  await click('[data-do=log]');
  await click('.entryModes [value=all]');
  await click('[name=symptoms][value=Cramps]');
  await click('[name=pain][value="0"]');
  await field('note').fill('Good');
  await field('context').selectOption('Hormonal contraception');
  await submit();
  await closed();
  await page.getByText('تخمین متوقف است', { exact: true }).waitFor();
  await click('[value=Journal]');
  await $('#search').fill('گرفتگي شکم');
  assert.equal(await $('.excerpt').textContent(), 'Good');
  await click('.entryrow');
  assert.equal(await field('context').inputValue(), 'Hormonal contraception');
  assert.equal(await field('note').inputValue(), 'Good');
  await click('.modalhead [data-do=close]');
  await click('[value=Insights]');
  await click('.chartChoice[value=patterns]');
  await $('#patternFocus').selectOption('Cramps');
  assert.equal(await $('.patternMetrics b').first().textContent(), '۱ از ۱');
  await click('[data-do=report]');
  await field('notes').check();
  await click('.visitNotes button');
  await submit();
  await $('#preview').waitFor();
  assert.ok((await $('.report').innerText()).includes('Good'));
  const [report] = await Promise.all([page.waitForEvent('download'), click('[data-do=saveReport]')]);
  assert.match(await $('#fileStatus').textContent(), /درخواست دانلود/);
  const text = await readFile(await report.path(), 'utf8');
  assert.match(text, /گرفتگی شکم/);
  assert.doesNotMatch(text, /هورمونی/);
  await click('.modalhead [data-do=close]');
  for (const width of [320, 360, 412, 768, 900, 1440]) {
    await page.setViewportSize({ width, height: 785 });
    for (const section of ['Today', 'Calendar', 'Insights', 'Journal']) {
      await click('nav [value=' + section + ']');
      await noOverflow();
    }
  }
  await click('header [data-do=settings]');
  await click('.dataPrefs summary');
  await click('[data-do=backup]');
  await pass();
  const [backup] = await Promise.all([page.waitForEvent('download'), submit()]);
  assert.match(await $('#toast').textContent(), /درخواست دانلود/);
  await closed();
  await click('[data-do=lock]');
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'باز کردن قفل' }).waitFor();
  await click('[data-do=restore]');
  await field('file').setInputFiles(await backup.path());
  await pass();
  await submit();
  await click('[data-do=reviewRestore]');
  await field('confirmation').fill('REPLACE');
  await submit();
  await closed();
  await page.getByText('تخمین متوقف است', { exact: true }).waitFor();
  await click('[data-do=lock]');
  await click('.language');
  await pass();
  await click('#unlock .primary');
  await page.getByText('Estimates paused', { exact: true }).waitFor();
  await click('[data-do=log]');
  assert.equal(await field('note').inputValue(), 'Good');
  assert.equal(await field('context').inputValue(), 'Hormonal contraception');
  assert.equal(await $('[value=Cramps]').getAttribute('aria-pressed'), 'true');
  await click('.modalhead [data-do=close]');
  await click('header [data-do=settings]');
  assert.equal(await field('usual').inputValue(), '28');
  assert.equal(await field('calendar').inputValue(), 'fa');
  assert.equal(await field('weekStart').inputValue(), 'Saturday');
  assert.deepEqual(errors, []);
  console.log(
    'PASS Persian RTL layout, offline font, localized numbers, search, notes, filters, summary, encryption and cross-language restore',
  );
} finally {
  await browser.close();
}
