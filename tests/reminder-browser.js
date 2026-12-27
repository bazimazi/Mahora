import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
const url = 'http://127.0.0.1:4173/';
try {
  for (const fa of [false, true]) {
    const context = await browser.newContext({ viewport:{ width:360, height:740 }, hasTouch:true });
    context.setDefaultTimeout(10000);
    const errors = [];
    context.on('page', tab => tab.on('pageerror', e => errors.push(e.message)));
    const p = await context.newPage();
    await p.clock.install({ time:new Date(2026, 0, 9, 10, 0) }); // Friday
    await context.addInitScript(() => {
      window.requests = 0;
      Notification.requestPermission = async () => { window.requests++; return 'denied'; };
    });
    await p.goto(url);
    await p.evaluate(async fa => {
      await navigator.serviceWorker.ready;
      const { blank, setDay } = await import('./model.js');
      const data = blank();
      if (fa) { data.calendar = 'fa'; data.saturday = true; }
      setDay(data, '2026-01-09', { note:'PRIVATE reminder test', mood:'Great' });
      localStorage.setItem('mahora-language', fa ? 'fa' : 'en');
      localStorage.setItem('mahora-v1', JSON.stringify({ ...data, storage:'plain' }));
    }, fa);
    await context.setOffline(true);
    await p.reload();
    const tap = s => p.tap(s);
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('mahora-reminder-v1')));
    const vault = () => p.evaluate(() => localStorage.getItem('mahora-v1'));
    const original = await vault();
    const open = () => tap('header [data-do=reminder]');
    const save = async () => {
      await tap('#reminder .primary');
      await p.waitForSelector('dialog', { state:'hidden' });
    };
    const toggle = '#reminder [name=enabled]';
    const time = '#reminder [name=time]';
    const repeat = '.repeatBlock summary';
    const choose = i => tap('.repeatDay[value="' + i + '"]');
    await open();
    assert.ok(await p.isHidden('.scheduleOptions'));
    assert.ok(await p.isHidden('#reminder .end'));
    await tap(toggle);
    assert.ok(await p.isHidden('.repeatDays'));
    assert.equal(await p.locator('.repeatDay').first().getAttribute('value'), fa ? '6' : '0');
    await tap(repeat);
    for (let i = 0; i < 7; i++) await choose(i);
    assert.ok(await p.isDisabled('#reminder .primary'));
    await tap('.selectEveryDay');
    assert.equal(await p.locator('.repeatDay[aria-pressed=true]').count(), 7);
    await tap('#reminder [name=system]');
    assert.equal(await p.evaluate(() => window.requests), 0);
    await tap('#reminder .secondary');
    assert.equal(await read(), null);
    await open();
    await tap(toggle);
    await p.fill(time, '10:02');
    await tap(repeat);
    for (let i = 0; i < 6; i++) await choose(i);
    assert.match(await p.innerText('.reminderStatus'), fa ? /فردا/ : /Tomorrow/);
    const sample = await p.innerText('.reminderSample');
    assert.match(sample, fa ? /وقت ثبت روزانه است/ : /Time for a check-in/);
    assert.doesNotMatch(sample, /PRIVATE|Great/);
    await save();
    assert.equal((await read()).days, 64);
    assert.equal((await read()).system, false);
    await p.reload();
    await p.waitForSelector('header .scheduled');
    await open();
    assert.equal(await p.innerText('.repeatLabel'), fa ? 'شنبه' : 'Saturday');
    assert.equal(await p.inputValue(time), '10:02');
    assert.ok(await p.isHidden('#reminder .end'));
    await tap('#reminder .modalhead button');
    await p.clock.fastForward(180000);
    assert.ok(await p.isHidden('#checkinAlert'));
    await p.clock.fastForward(86400000);
    await p.waitForSelector('#checkinAlert');
    assert.equal((await read()).sent, '2026-01-10');
    await tap('#checkinAlert [data-do=dismiss]');
    await open();
    await p.fill(time, '10:06');
    assert.doesNotMatch(await p.innerText('.reminderStatus'), fa ? /امروز/ : /Today/);
    await save();
    assert.equal((await read()).sent, '2026-01-10');
    await p.clock.fastForward(240000);
    assert.ok(await p.isHidden('#checkinAlert'));
    await p.clock.fastForward(86400000);
    assert.ok(await p.isHidden('#checkinAlert'));

    // A concurrent cancellation must win over the old editor.
    await open();
    await p.fill(time, '10:08');
    const other = await context.newPage();
    await other.goto(url);
    await other.click('header [data-do=reminder]');
    await other.click(toggle);
    await other.click('#reminder .primary');
    await other.waitForSelector('dialog', { state:'hidden' });
    await other.close();
    await tap('#reminder .primary');
    await p.waitForSelector('#reminder .error:not(:empty)');
    assert.equal(await read(), null);
    assert.equal(await vault(), original);
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('PASS offline reminders in English and Persian, weekday filters, previews, reload, rescheduling and concurrent cancellation');
} finally {
  await browser.close();
}
