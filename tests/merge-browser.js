import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const url = 'http://127.0.0.1:4173/';
const pass = 'Synthetic tab example';
try {
  for (const encrypted of [false, true]) {
    const profile = await browser.newContext({ viewport: { width: 320, height: 760 } });
    profile.setDefaultTimeout(12000);
    const errors = [];
    profile.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
    const a = await profile.newPage();
    await a.goto(url);
    await a.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const fillPass = async (p, form, password) => {
      for (const name of ['password', 'repeat']) await p.fill(form + ' [name=' + name + ']', password);
      await p.click(form + ' .primary');
    };
    const open = async (p) => {
      await p.click('[data-do=log]');
      await p.click('.entryModes [value=all]');
    };
    const closed = (p) => p.locator('dialog').waitFor({ state: 'hidden' });
    const save = async (p) => {
      await p.click('#entry .primary');
      await closed(p);
    };
    const note = async (p, text) => {
      await open(p);
      await p.fill('textarea', text);
    };
    const raw = () => a.evaluate(() => localStorage.getItem('mahora-v1'));
    await a.click('.mood[value=Good]');
    if (encrypted) await fillPass(a, '#privacy', pass);
    else {
      await a.click('.plainOption summary');
      await a.click('[data-do=plain]');
    }
    await closed(a);
    const b = await profile.newPage();
    await b.goto(url);
    if (encrypted) {
      await b.fill('#unlock [name=password]', pass);
      await b.click('#unlock .primary');
      await b.waitForSelector('.hero');
      await a.click('footer .language');
    }
    await profile.setOffline(true);
    await note(a, 'Only in the first tab');
    await b.click('.savedMood summary');
    await b.click('.mood[value=Great]');
    await a.waitForSelector('#entry .updateNotice');
    assert.equal(await a.inputValue('textarea'), 'Only in the first tab');
    assert.ok(!(await raw()).includes('Only in the first tab'));
    await save(a);
    await b.waitForFunction(
      () => document.querySelector('[data-do=notes] small')?.textContent === 'Edit note',
    );
    await open(b);
    await b.waitForSelector('#entry .mood[value=Great][aria-pressed=true]');
    assert.equal(await b.inputValue('textarea'), 'Only in the first tab');
    await b.fill('textarea', 'Other text');
    await note(a, '<b>mine</b> & ' + 'x'.repeat(240));
    await save(b);
    await a.waitForSelector('#entry .updateNotice');
    await a.click('#entry .primary');
    await a.waitForSelector('#resolve');
    assert.equal(await a.locator('.conflict input:checked').count(), 0);
    assert.equal(await a.locator('.conflict .note b').count(), 0);
    assert.ok(
      await a.evaluate(() => {
        const body = document.querySelector('#resolve .body');
        return body.scrollWidth <= body.clientWidth + 1;
      }),
    );
    if (encrypted) assert.equal(await a.innerText('#title'), 'انتخاب نسخه برای ذخیره');
    await a.click('#resolve .secondary');
    assert.match(await a.inputValue('textarea'), /^<b>mine/);
    await a.click('#entry .primary');
    await a.check('#resolve [value=mine]');
    await note(b, 'Another revision');
    await save(b);
    await a.locator('#resolve .note', { hasText: 'Another revision' }).waitFor();
    assert.equal(await a.locator('#resolve input:checked').count(), 0);
    await a.check('#resolve [value=saved]');
    await a.click('#resolve .primary');
    await closed(a);
    await open(a);
    assert.equal(await a.inputValue('textarea'), 'Another revision');
    await a.click('dialog .modalhead button');
    await a.click('.homeDates summary');
    await a.click('.batchOpen');
    await a.click('.batchDay[aria-current]');
    await a.click('#periodDays .primary');
    await open(b);
    await b.click('#entry [name=flow][value=Heavy]');
    await b.click('#entry [name=pain][value="0"]');
    await save(b);
    await a.waitForSelector('#periodDays .updateNotice');
    await a.click('#periodDays .primary');
    await a.check('#resolve [value=mine]');
    await a.click('#resolve .primary');
    await closed(a);
    await open(a);
    assert.equal(await a.getAttribute('#entry [name=flow][value=Period]', 'aria-pressed'), 'true');
    assert.equal(await a.getAttribute('#entry [name=pain][value="0"]', 'aria-pressed'), 'true');
    assert.equal(await a.inputValue('textarea'), 'Another revision');
    if (encrypted) assert.ok(!(await raw()).includes('Another revision'));
    await a.fill('textarea', 'This draft must disappear');
    await b.click('header [data-do=settings]');
    if (encrypted) {
      await b.click('.secure summary');
      await b.click('[data-do=change]');
      await b.fill('#change [name=current]', pass);
      await fillPass(b, '#change', 'Updated synthetic password');
      await a.waitForSelector('#unlock');
      await a.fill('#unlock [name=password]', 'Updated synthetic password');
      await a.click('#unlock .primary');
      await open(a);
      assert.equal(await a.inputValue('textarea'), 'Another revision');
    } else {
      await b.click('.dataPrefs summary');
      await b.click('[data-do=erase]');
      await b.fill('[name=confirm]', 'ERASE');
      await b.click('#erase .primary');
      await a.waitForSelector('#entry', { state: 'detached' });
      await a.waitForSelector('.hero');
      assert.equal(await raw(), null);
    }
    assert.deepEqual(errors, []);
    await profile.close();
  }
  console.log(
    'PASS two offline tabs, disjoint changes, note choices and re-review, flow conflicts, Persian, passphrase change and erasure',
  );
} finally {
  await browser.close();
}
