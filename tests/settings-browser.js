import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const errors = [];
try {
  for (const language of ['en', 'fa']) for (const encrypted of [false, true]) {
    const page = await browser.newPage({ viewport: { width:390, height:844 }, hasTouch:true });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    const tap = selector => page.tap(selector);
    const vault = () => page.evaluate(() => localStorage.getItem('mahora-v1'));
    const open = () => tap('header [data-do=settings]');
    const length = '#settings [name=usual]';
    const week = '#settings [name=weekStart]';
    const calendar = '#settings [name=calendar]';
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async ([lang, secure]) => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',lang);
      const { blank, todayKey } = await import('./model.js');
      const data = blank();
      data.days[todayKey()] = { pain:0, note:'PRIVATE' };
      const { makeKey, seal } = await import('./vault.js');
      const record = secure ? await seal(data,await makeKey('sample-records-123')) : {...data,storage:'plain'};
      localStorage.setItem('mahora-v1',JSON.stringify(record));
    }, [language,encrypted]);
    await page.context().setOffline(true);
    await page.reload();
    if (encrypted) {
      await page.fill('#unlock input','sample-records-123');
      await tap('#unlock .primary');
    }
    await page.waitForSelector('.hero');
    const original = await vault();
    await open();
    assert.ok(await page.isVisible(encrypted ? '.secure summary' : '.unprotected [data-do=enable]'));
    assert.doesNotMatch(await page.innerText('#settings'), /PRIVATE/);
    for (const target of [length, '.dataPrefs [data-do=erase]', '#settings .end', '#settings [data-do=disable]'])
      assert.ok(await page.isHidden(target));
    assert.ok(await page.locator('#settings .body').evaluate(el => el.scrollHeight <= el.clientHeight + 1));
    // At high zoom, keyboard focus can advance before the disclosure's
    // queued toggle event. Neither that event nor the Save bar may hide it.
    await page.setViewportSize({width:320,height:256});
    const visible = await page.locator('.cyclePrefs').evaluate(async block => {
      const field = block.querySelector('[name=estimates]');
      const inView = () => {
        const {x,y,width,height} = field.getBoundingClientRect();
        return document.activeElement === field && document.elementFromPoint(x+width/2,y+height/2) === field;
      };
      const toggled = () => new Promise(resolve => block.addEventListener('toggle', resolve, {once:true}));
      const opened = toggled();
      block.open = true;
      field.focus();
      await opened;
      const afterOpen = inView();
      field.click();
      const afterSaveBar = inView();
      field.click();
      const closed = toggled();
      block.open = false;
      await closed;
      return [afterOpen, afterSaveBar];
    });
    assert.deepEqual(visible,[true,true]);
    await page.setViewportSize({width:390,height:844});
    await tap('.cyclePrefs summary');
    const before = await page.inputValue(length);
    await page.fill(length,'31');
    await page.fill(length,before);
    assert.ok(await page.isHidden('#settings .end'));
    await page.fill(length,'31');
    await page.selectOption(week,'Monday');
    await page.keyboard.press('Escape');
    await tap('#settingsExit .secondary');
    assert.equal(await page.inputValue(length),'31');
    await tap('.dataPrefs summary');
    await tap('.dataPrefs [data-do=backup]');
    await tap('#settingsExit .secondary');
    await tap('#settings .language');
    assert.equal(await page.locator('html').getAttribute('dir'), language==='en'?'rtl':'ltr');
    assert.ok(await page.isVisible('.dataPrefs [data-do=backup]'));
    assert.equal(await page.inputValue(length),language==='en'?'۳۱':'31');
    assert.equal(await page.inputValue(week),'Monday');
    await tap('.screenRow');
    await tap('.privacyHelp summary');
    assert.ok(await page.isVisible('.privacyHelp small'));
    if (encrypted) {
      await page.selectOption('#screen [name=minutes]','15');
      assert.ok(await page.isVisible('.recoveryOff'));
      await tap('#screen [name=recover]');
      assert.ok(await page.isVisible('.recoveryOn'));
      assert.ok(await page.isHidden('.recoveryOff'));
    } else {
      assert.equal(await page.locator('#screen [name=minutes], #screen [value=lock]').count(),0);
    }
    await tap('#screen [value=off]');
    await tap('#screen .primary');
    await page.waitForSelector('#settings');
    const policy = await page.evaluate(() => JSON.parse(localStorage.getItem('mahora-screen-v1')));
    assert.equal(policy.away,'off');
    if (encrypted) {
      assert.equal(policy.recover,true);
      assert.match(await page.innerText('.screenRow small'),/15|۱۵/);
    }
    await tap('.storageRow');
    await tap('#appStorage .modalhead button');
    assert.equal(await page.inputValue(week),'Monday');
    await tap('#settings .end .secondary');
    assert.equal(await page.inputValue(length),before);
    assert.ok(await page.isHidden('#settings .end'));
    assert.equal(await vault(),original);
    await page.selectOption(calendar,'fa');
    await tap('#settings .end .primary');
    await page.waitForSelector('#settings',{state:'detached'});
    await open();
    await tap('.cyclePrefs summary');
    assert.equal(await page.inputValue(calendar),'fa');
    const saved = await vault();
    await page.fill(length,'32');
    await tap('.dataPrefs summary');
    await tap('.dataPrefs [data-do=backup]');
    await tap('#settingsExit .danger');
    await page.waitForSelector('#backup');
    assert.equal(await vault(),saved);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Passed offline Settings in both languages, with and without encryption');
} finally {
  await browser.close();
}
