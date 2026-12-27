import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { openVault } from '../web/vault.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
const pass = 'synthetic-first-save';
const errors = [];

try {
  for (const fa of [false,true]) {
    const page = await browser.newPage({ timezoneId:'Asia/Tehran', viewport:{width:390,height:844}, hasTouch:true });
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    const tap = s => page.tap(s);
    const raw = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
    const at = day => new Date(day + 'T09:00:00+03:30');
    const before = fa ? '2025-03-20' : '2024-02-29';
    const today = fa ? '2025-03-21' : '2024-03-01';
    await page.clock.install({time:at(before)});
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.context().setOffline(true);
    await page.reload();
    await tap('footer [data-do=restore]');
    await tap('#restore .modalhead button');
    assert.equal(await raw(),null);
    if (fa) {
      await tap('header .language');
      await tap('header [data-do=settings]');
      await tap('.cyclePrefs summary');
      await page.selectOption('#settings [name=calendar]','fa');
      await tap('#settings .end .primary');
      await page.waitForSelector('#settings',{state:'detached'});
    }
    const original = await raw();
    const shortcut = date => '.startDates [value="'+date+'"]';
    const oldButton = await page.waitForSelector(shortcut(before));
    // Simulate a tap on a stale button before the next midnight timer.
    await page.clock.setSystemTime(at(today));
    await oldButton.evaluate(el=>el.click());
    await page.waitForSelector(shortcut(today));
    assert.ok(await page.isHidden('#privacy'));
    assert.equal(await raw(),original);
    await tap(shortcut(today));
    assert.ok(await page.isHidden('#privacy [data-do=plain]'));
    assert.match(await page.innerText('.firstPreview'),fa?/۱۴۰۴/:/Mar 1, 2024/);
    await tap('.plainOption summary');
    assert.equal(await raw(),original);
    await page.keyboard.press('Escape');
    await tap('.startDates [data-do=period]');
    assert.ok(await page.isHidden('#period [name=usual]'));
    assert.ok(await page.isVisible('.flowDaysOpen'));
    await tap('#period .end .secondary');
    await tap('.checkin .mood[value=Good]');
    assert.doesNotMatch(await page.innerText('.firstPreview'),/Good|Period start|شروع قاعدگی/);
    await tap('#privacy .secondary');
    await tap(shortcut(before));
    assert.match(await page.innerText('.firstPreview'),fa?/۱۴۰۳/:/Feb 29, 2024/);
    assert.ok(await page.isHidden('.plainOption button'));
    assert.equal(await raw(),original);
    if (fa) {
      await tap('.plainOption summary');
      await tap('#privacy [data-do=plain]');
    } else {
      await page.fill('#privacy [name=password]',pass);
      await page.fill('#privacy [name=repeat]','incorrect synthetic value');
      await tap('#privacy .primary');
      await page.waitForSelector('#privacy .error:not(:empty)');
      assert.equal(await raw(),original);
      await page.fill('#privacy [name=repeat]',pass);
      await tap('#privacy .primary');
    }
    await page.waitForSelector('.revisionAction');
    const read = async () => {
      const record = JSON.parse(await raw());
      return fa ? record : (await openVault(record,pass)).data;
    };
    assert.deepEqual((await read()).days,{[before]:{flow:'Period'}});
    assert.ok(await page.isHidden('.startDates'));
    await tap('.revisionAction');
    await tap('#revision .primary');
    await page.waitForSelector('#revision',{state:'detached'});
    assert.deepEqual((await read()).days,{});
    assert.ok(await page.isHidden('.startDates'));
    await tap('.revisionAction');
    await tap('#revision .primary');
    await page.waitForSelector('#revision',{state:'detached'});
    await page.reload();
    if (!fa) {
      await page.fill('#unlock input',pass);
      await tap('#unlock .primary');
    }
    await page.waitForSelector('.hero');
    assert.deepEqual((await read()).days,{[before]:{flow:'Period'}});
    assert.ok(await page.isHidden('.startDates'));
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Passed offline first save, leap day, Nowruz, date rollover, cancellation, privacy, Undo, Redo and restart');
} finally {
  await browser.close();
}
