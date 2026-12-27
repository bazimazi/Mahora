import { createRequire } from 'node:module';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { add, todayKey } from '../web/model.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const t = todayKey();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => button(name, root).click();
  const modal = page.locator('dialog');
  const field = (name) => page.locator('[name="' + name + '"]');
  const pass = 'strong test password';
  const fillPass = async () => {
    await field('password').fill(pass);
    if (await field('repeat').count()) await field('repeat').fill(pass);
  };
  await page.goto('http://127.0.0.1:4173/');
  await page.waitForSelector('.hero');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  for (const width of [320, 375, 390, 412, 768, 851, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Overflow ' + width,
    );
  }
  await click('Pick dates');
  await page.click('.manualDates summary');
  await field('start').fill(add(t, -9));
  await field('end').fill(add(t, -5));
  await field('usual').fill('28');
  await click('Save period');
  await page.getByText('Encrypt & save').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), null);
  await page.keyboard.press('Escape');
  assert.equal(await field('start').inputValue(), add(t, -9));
  await click('Save period');
  await page.click('.plainOption summary');
  await click('Save without encryption');
  await page.getByText('Cycle day 10', { exact: true }).waitFor();
  await click('Good');
  await click('Log entry');
  await page.click('.entryModes [value=all]');
  await click('No symptoms', modal);
  await click('Cramps', modal);
  assert.equal(await button('No symptoms', modal).getAttribute('aria-pressed'), 'false');
  await click('0', modal);
  await field('note').fill('<img src=x> Private journal');
  await click('Save entry');
  await modal.waitFor({ state: 'hidden' });
  await page.reload();
  assert.equal(await page.innerText('.savedMood strong'),'Good');
  await page.click('.savedMood summary');
  assert.equal(await button('Good').getAttribute('aria-pressed'), 'true');
  await click('Journal');
  await page.locator('#search').fill('cramps');
  assert.equal(await page.locator('.entryrow').count(), 1);
  assert.equal(await page.locator('.entryrow img').count(), 0);
  await page.locator('#search').fill('no match');
  await page.getByText('No matching entries').waitFor();
  await click('Calendar');
  await click('Previous month');
  await click('Next month');
  await click('Insights');
  await page.click('.chartChoice[value=patterns]');
  assert.equal(await page.locator('.weekDetails').count(),0);
  await page.locator('.weekBar').first().click();
  await page.locator('.weekDetails').getByText('Cramps').waitFor();
  await page.locator('#patternWeeks').selectOption('12');
  assert.equal(await page.locator('.weekBar').count(), 12);
  await page.locator('#patternFocus').selectOption('Cramps');
  assert.equal(await page.locator('.patternMetrics b').first().textContent(), '1 / 1');
  await page.locator('.weekBar').last().click();
  await page.getByText('No symptom check-ins this week.').waitFor();
  await page.locator('.weekBar').first().click();
  await page.locator('.weekDetails .dayLink.hit').click();
  assert.equal(await button('Cramps', modal).getAttribute('aria-pressed'), 'true');
  await click('Cancel');
  await click('Create summary');
  await page.click('.visitRange summary');
  await click('30 days');
  await click('Preview summary');
  assert.ok(!(await modal.innerText()).includes('Private journal'));
  assert.ok(!(await modal.innerText()).includes('Good'));
  await click('Edit selection');
  await field('notes').check();
  await click('Select all notes');
  await click('Preview summary');
  assert.ok((await modal.innerText()).includes('Private journal'));
  assert.equal(await modal.locator('.report img').count(), 0);
  const [report] = await Promise.all([page.waitForEvent('download'), click('Save text file')]);
  assert.match(await page.textContent('#fileStatus'), /Download requested/);
  const text = await readFile(await report.path(), 'utf8');
  assert.ok(text.includes('Private journal') && text.includes('Pain 0/10') && !text.includes('Mood:'));
  await click('Close');
  await click('Settings');
  await click('Protect with a passphrase');
  await fillPass();
  await click('Enable protection');
  await click('Lock now');
  await fillPass();
  await click('Unlock');
  await click('Settings');
  await page.click('.dataPrefs summary');
  await click('Create encrypted backup');
  await fillPass();
  const [download] = await Promise.all([page.waitForEvent('download'), click('Save backup')]);
  assert.match(await page.textContent('#toast'), /Download requested/);
  const path = await download.path();
  assert.ok(!(await readFile(path, 'utf8')).includes('Private journal'));
  assert.ok(!(await page.evaluate(() => localStorage.getItem('mahora-v1'))).includes('Private journal'));
  await click('Settings');
  await page.click('.dataPrefs summary');
  await click('Erase all data');
  await field('confirm').fill('ERASE');
  await click('Erase everything');
  await page.getByText('Track your cycle').waitFor();
  await click('Settings');
  await page.click('.dataPrefs summary');
  await click('Check or restore backup');
  await field('file').setInputFiles(path);
  await field('password').fill('wrong password');
  await click('Check backup');
  await modal.getByText(/No records changed/).waitFor();
  await fillPass();
  await click('Check backup');
  await modal.getByText('6 logged days').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), null);
  assert.equal(await modal.locator('input').count(), 0);
  await modal.locator('[data-do=reviewRestore]').click();
  await modal.getByRole('checkbox').check();
  await click('Restore backup');
  await page.getByText('Cycle day 10', { exact: true }).waitFor();
  await page.context().setOffline(true);
  await page.reload();
  await fillPass();
  await click('Unlock');
  await page.getByText('Cycle day 10', { exact: true }).waitFor();
  await page.setViewportSize({ width: 360, height: 690 });
  await click('Journal');
  await page.locator('.entryrow').first().click();
  await click('Delete entry');
  await click('Delete entry');
  await page.getByText('Cramps').waitFor({ state: 'hidden' });
  await click('Settings');
  await page.click('.dataPrefs summary');
  await click('Check or restore backup');
  await field('file').setInputFiles(path);
  await fillPass();
  await click('Check backup');
  await modal.getByText('6 logged days').waitFor();
  await modal.getByRole('button', { name: /^Review full restore/ }).click();
  assert.equal(await modal.locator('.changes b').first().textContent(), '1');
  await click('Back');
  await click('Done');
  assert.equal(await page.locator('.entryrow').count(), 5);
  await click('Settings');
  await page.click('.secure summary');
  await click('Change passphrase');
  await field('current').fill('incorrect');
  await field('password').fill('a new password');
  await field('repeat').fill('a new password');
  await click('Change passphrase');
  await modal.getByText('The current passphrase is incorrect.').waitFor();
  await field('current').fill(pass);
  await click('Change passphrase');
  await modal.waitFor({ state: 'hidden' });
  await click('Lock now');
  await field('password').fill('a new password');
  await click('Unlock');
  await page.getByText('Cycle day 10', { exact: true }).waitFor();
  const fresh = await browser.newPage({ viewport: { width: 360, height: 720 } });
  await fresh.goto('http://127.0.0.1:4173/');
  await button('Great', fresh).click();
  await fresh.locator('[name=password]').fill(pass);
  await fresh.locator('[name=repeat]').fill(pass);
  await button('Encrypt & save', fresh).click();
  await fresh.locator('dialog').waitFor({ state: 'hidden' });
  const saved = await fresh.evaluate(() => localStorage.getItem('mahora-v1'));
  assert.equal(JSON.parse(saved).format, 'mahora-1');
  assert.ok(!saved.includes('Great'));
  await fresh.evaluate(() => {
    const actual = Date.now();
    Date.now = () => actual + 301000;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await fresh.waitForSelector('#unlock');
  assert.equal(await fresh.locator('.mood').count(), 0);
  await fresh.close();
  const reminders = await browser.newPage({ viewport: { width: 360, height: 740 } });
  reminders.setDefaultTimeout(5000);
  reminders.on('pageerror', (e) => errors.push(e.message));
  await reminders.clock.install({ time: new Date(2026, 0, 9, 10, 0) });
  await reminders.addInitScript(() => {
    window.permissionRequests = 0;
    Notification.requestPermission = async () => {
      window.permissionRequests++;
      return 'denied';
    };
  });
  await reminders.goto('http://127.0.0.1:4173/');
  const tap = (name) => click(name, reminders);
  const getPlan = () => reminders.evaluate(() => localStorage.getItem('mahora-reminder-v1'));
  await tap('Check-in reminder');
  assert.equal(await getPlan(), null);
  assert.equal(await reminders.evaluate(() => window.permissionRequests), 0);
  await reminders.locator('[name=enabled]').check();
  await reminders.locator('[name=time]').fill('10:02');
  await reminders.locator('[name=system]').check();
  await tap('Save reminder');
  await reminders
    .locator('dialog .error')
    .getByText(/Notifications are blocked/)
    .waitFor();
  assert.equal(await getPlan(), null);
  assert.equal(await reminders.evaluate(() => window.permissionRequests), 1);
  await reminders.locator('[name=system]').uncheck();
  await tap('Save reminder');
  await reminders.locator('dialog').waitFor({ state: 'hidden' });
  assert.equal(JSON.parse(await getPlan()).time, '10:02');
  await reminders.clock.fastForward(145000);
  await reminders.locator('#checkinAlert').waitFor();
  await tap('Dismiss reminder');
  await reminders.clock.fastForward(60000);
  assert.ok(await reminders.locator('#checkinAlert').isHidden());
  await tap('Check-in reminder');
  await reminders.locator('[name=enabled]').uncheck();
  await tap('Turn off reminder');
  await reminders.locator('dialog').waitFor({ state: 'hidden' });
  assert.equal(await getPlan(), null);
  await tap('Log entry');
  await reminders.click('.entryModes [value=all]');
  await tap('No symptoms');
  await tap('Save entry');
  await reminders.click('.plainOption summary');
  await tap('Save without encryption');
  await tap('Insights');
  await reminders.click('.chartChoice[value=patterns]');
  await reminders.locator('.weekBar').first().click();
  await reminders.locator('.weekDetails').getByText('No symptoms').waitFor();
  assert.equal(await reminders.locator('.patternMetrics b').first().textContent(), '0 / 1');
  await tap('Settings');
  await reminders.click('.dataPrefs summary');
  await tap('Erase all data');
  await reminders.locator('[name=confirm]').fill('ERASE');
  await tap('Erase everything');
  await reminders.locator('.hero').waitFor();
  await reminders.close();
  // Exercise a real service worker registration while intercepting the last
  // OS-facing call so that a test never sends a desktop notification.
  const context = await browser.newContext({ permissions: ['notifications'] });
  await context.addInitScript(() => {
    window.alerts = [];
    ServiceWorkerRegistration.prototype.showNotification = async function (title, options) {
      window.alerts.push({ title, options });
    };
  });
  const tabs = [await context.newPage(), await context.newPage()];
  // Both pages use the same Playwright clock. Install and advance it once.
  await context.clock.install({ time: new Date(2026, 0, 10, 8, 0) });
  for (const tab of tabs) {
    tab.setDefaultTimeout(5000);
    await tab.goto('http://127.0.0.1:4173/');
    await tab.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  }
  await click('Check-in reminder', tabs[1]);
  await tabs[1].locator('[name=enabled]').check();
  await tabs[1].locator('[name=system]').check();
  await tabs[1].locator('[name=time]').fill('08:01');
  await click('Save reminder', tabs[1]);
  await tabs[1].locator('dialog').waitFor({ state: 'hidden' });
  await context.clock.fastForward(90000);
  for (const tab of tabs)
    await tab.evaluate(() => navigator.locks.request('mahora-reminder-v1', () => true));
  const alerts = (await Promise.all(tabs.map((tab) => tab.evaluate(() => window.alerts)))).flat();
  assert.deepEqual(alerts, [
    {
      title: 'Mahora',
      options: {
        body: 'Time for a check-in',
        tag: 'mahora-check-in',
        icon: './icon-192.png',
        silent: true,
      },
    },
  ]);
  // Both tabs can observe the scheduled time on the same tick. Check each
  // day's count individually so a missed day cannot mask a duplicate.
  for (let day = 2; day <= 31; day++) {
    await context.clock.fastForward(86400000);
    for (const tab of tabs)
      await tab.evaluate(() => navigator.locks.request('mahora-reminder-v1', () => true));
    const counts = await Promise.all(tabs.map(tab => tab.evaluate(() => window.alerts.length)));
    assert.equal(counts[0] + counts[1], day, 'Reminder count on simulated day ' + day);
  }
  await click('Settings', tabs[1]);
  await tabs[1].click('.dataPrefs summary');
  await click('Erase all data', tabs[1]);
  await tabs[1].locator('[name=confirm]').fill('ERASE');
  await click('Erase everything', tabs[1]);
  await tabs[1].locator('dialog').waitFor({ state: 'hidden' });
  assert.equal(await tabs[1].evaluate(() => localStorage.getItem('mahora-reminder-v1')), null);
  await context.close();
  const calendar = await browser.newPage({ viewport: { width: 320, height: 750 } });
  calendar.setDefaultTimeout(6000);
  calendar.on('pageerror', (e) => errors.push(e.message));
  const choose = (name) => click(name, calendar);
  const pick = (name, value) => calendar.locator(name).selectOption(value);
  const calendarSaved = () => calendar.locator('dialog').waitFor({ state: 'hidden' });
  await calendar.goto('http://127.0.0.1:4173/');
  await calendar.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await choose('Settings');
  await calendar.click('.cyclePrefs summary');
  await pick('[name=calendar]', 'fa');
  await pick('[name=weekStart]', 'Saturday');
  await choose('Save settings');
  await calendarSaved();
  const keyOfDay = () => calendar.locator('.date.selected').getAttribute('value');
  const solarDate = async (year, month, day) => {
    for (const [part, value] of Object.entries({ year, month, day }))
      await pick(`[data-part=${part}]:visible`, String(value));
  };
  await calendar.click('.homeDates summary');
  await calendar.click('.monthTitle');
  await solarDate(1403, 12, 30);
  await choose('Go to date');
  await calendarSaved();
  assert.equal(await keyOfDay(), '2025-03-20');
  assert.equal(await calendar.locator('.grid').getAttribute('dir'), 'rtl');
  assert.equal(await calendar.locator('.weekday').first().textContent(), 'ش');
  await choose('Next month');
  assert.equal(await keyOfDay(), '2025-03-21');
  await choose('Previous month');
  await calendar.click('.date[value="2025-03-20"]');
  await choose('Log period');
  await calendar.click('.manualDates summary');
  await calendar.locator('.dateButton').last().click();
  await solarDate(1404, 1, 2);
  await choose('Use date');
  assert.equal(await calendar.locator('#interval').textContent(), '3 days of flow');
  await choose('Save period');
  await calendar.click('.plainOption summary');
  await choose('Save without encryption');
  await calendarSaved();
  await choose('Insights');
  await choose('Log a change');
  await pick('[name=context]', 'Hormonal contraception');
  await calendar.locator('.dateButton').click();
  await solarDate(1404, 1, 1);
  await choose('Use date');
  await choose('Save change');
  await calendarSaved();
  await choose('Today');
  await calendar.getByText('Estimates paused', { exact: true }).waitFor();
  assert.ok(!(await calendar.locator('body').innerText()).includes('Hormonal contraception'));
  await choose('Review changes');
  await choose('Update or restart');
  await pick('[name=context]', 'Restart estimates');
  await choose('Save change');
  await calendarSaved();
  await calendar.getByText(/Log two period starts on or after the restart date/).waitFor();
  await choose('Journal');
  await calendar.fill('#search', 'contraception');
  assert.equal(await calendar.locator('.entryrow').count(), 1);
  await calendar.locator('.entryrow').click();
  assert.equal(await calendar.locator('[name=date]').inputValue(), '2025-03-21');
  if (await calendar.locator('#entry .expandDates').isVisible()) await calendar.click('#entry .expandDates');
  await calendar.locator('.dateButton').click();
  await solarDate(1404, 1, 2);
  await choose('Use date');
  assert.equal(await calendar.locator('[name=date]').inputValue(), '2025-03-22');
  await choose('Close');
  await calendar.context().setOffline(true);
  await calendar.reload();
  await calendar.click('.homeDates summary');
  await calendar.locator('.grid[dir=rtl]').waitFor();
  await calendar.getByText('A fresh start').waitFor();
  await choose('Settings');
  await calendar.click('.cyclePrefs summary');
  await pick('[name=calendar]', 'us');
  await choose('Save settings');
  await calendarSaved();
  const store = await calendar.evaluate(() => JSON.parse(localStorage.getItem('mahora-v1')));
  assert.deepEqual(store.days['2025-03-21'], { flow: 'Period', context: 'Hormonal contraception' });
  assert.equal(store.days['2025-03-22'].flow, 'Period');
  assert.equal(store.calendar, undefined);
  await calendar.close();
  console.log(
    'PASS Solar Hijri entry across Nowruz, cycle changes, restart, private dashboard, editing, offline calendar switch',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS layouts, privacy choice, logging, search, calendar, symptom history, summary redaction, encryption, verification, backup, restore, offline restart, deletion, passphrase change, idle lock and reminder permission, delivery and cancellation',
  );
} finally {
  await browser.close();
}
