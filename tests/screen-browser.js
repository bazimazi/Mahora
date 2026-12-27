import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const url = 'http://127.0.0.1:4173/';
try {
  const profile = await browser.newContext({ viewport: { width: 320, height: 760 } });
  profile.setDefaultTimeout(12000);
  const errors = [];
  profile.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  const page = await profile.newPage();
  const ax = await profile.newCDPSession(page);
  const draftExposed = async () => (await ax.send('Accessibility.getFullAXTree')).nodes
    .some(node=>!node.ignored && [node.name,node.description,node.value].some(field=>String(field?.value).includes('Sensitive draft')));
  const $ = (s) => page.locator(s);
  const tap = (s) => $(s).click();
  const pass = 'Synthetic privacy check';
  const background = (p) => p.evaluate(() => window.dispatchEvent(new Event('mahora-background')));
  async function unlock(p) {
    await p.fill('#unlock [name=password]', pass);
    await p.click('#unlock .primary');
    await p.waitForSelector('header [data-do=lock]');
  }
  async function choose(away, minutes) {
    await tap('header [data-do=settings]');
    await tap('.screenRow');
    await tap(`#screen [value=${away}]`);
    if (minutes) await page.selectOption('#screen [name=minutes]', minutes);
    await tap('#screen .primary');
    await $('#screen').waitFor({ state: 'detached' });
  }
  const visibleCover = async () => {
    await $('#uncover').waitFor();
    assert.ok(await $('#root').isHidden());
    assert.ok(await $('body > dialog:not(#screenCover)').isHidden());
    assert.doesNotMatch(await $('body').innerText(), /Sensitive draft/);
    assert.equal(await draftExposed(),false);
  };
  await page.goto(url);
  await page.keyboard.press('Escape');
  await visibleCover();
  await page.keyboard.press('Escape');
  await visibleCover();
  await tap('#uncover');
  await tap('[data-do=log]');
  await tap('.entryModes [value=all]');
  await page.fill('textarea', 'Sensitive draft');
  assert.equal(await draftExposed(),true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await visibleCover();
  await tap('#uncover');
  assert.equal(await $('textarea').inputValue(), 'Sensitive draft');
  await tap('#entry .primary');
  await page.fill('[name=password]', pass);
  await page.fill('[name=repeat]', pass);
  await tap('#privacy .primary');
  await $('header [data-do=lock]').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await choose('cover', '1');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mahora-screen-v1')));
  assert.deepEqual(saved, { away: 'cover', minutes: 1 });
  await tap('[data-do=log]');
  await background(page);
  await visibleCover();
  await page.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 61000;
    document.dispatchEvent(new Event('visibilitychange'));
    Date.now = now;
  });
  await $('#unlock').waitFor();
  assert.equal(await $('textarea,#screenCover,.hero').count(), 0);
  await unlock(page);
  await choose('off', '2');
  await background(page);
  assert.equal(await $('#screenCover').count(), 0);
  await tap('[data-do=hide]');
  await visibleCover();
  await tap('#coverLock');
  await unlock(page);
  await choose('lock', '5');
  await tap('[data-do=log]');
  await page.fill('textarea', 'Discard on lock');
  await background(page);
  await $('#unlock').waitFor();
  await unlock(page);
  await tap('[data-do=log]');
  assert.equal(await $('textarea').inputValue(), 'Sensitive draft');
  await tap('dialog .modalhead button');
  await choose('cover', '2');
  const other = await profile.newPage();
  await other.goto(url);
  await unlock(other);
  await other.click('[data-do=log]');
  await page.bringToFront();
  if (await $('#uncover').isVisible()) await tap('#uncover');
  await tap('header [data-do=lock]');
  await other.waitForSelector('#unlock');
  await $('#unlock').waitFor();
  assert.equal(await other.locator('textarea,#screenCover').count(), 0);
  await other.close();
  await unlock(page);
  await choose('lock', '1');
  // Hold the app's write lock until the page has switched away.
  await page.evaluate(
    () =>
      new Promise((ready) => {
        navigator.locks.request(
          'mahora-v1',
          () =>
            new Promise((done) => {
              window.finishSave = done;
              ready();
            }),
        );
      }),
  );
  await tap('.mood[value=Great]');
  await page.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some((l) => l.name === 'mahora-v1'),
  );
  await background(page);
  await $('#screenCover').waitFor();
  assert.equal(await $('#uncover').count(), 0);
  await page.evaluate(() => window.finishSave());
  await $('#unlock').waitFor();
  assert.equal(await $('.hero').count(), 0);
  await unlock(page);
  assert.equal(await $('.mood[value=Great]').getAttribute('aria-pressed'), 'true');
  // Choosing a file can background a WebView. In immediate mode, verification
  // starts on the lock screen and a verified preview expires when we leave.
  const encrypted = await page.evaluate(() => localStorage.getItem('mahora-v1'));
  await tap('header [data-do=settings]');
  await tap('.dataPrefs summary');
  await tap('[data-do=restore]');
  assert.equal(await $('#unlock').count(), 1);
  await background(page);
  await tap('#uncover');
  await $('#restore input[type=file]').setInputFiles({
    name: 'synthetic.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encrypted),
  });
  await $('#restore [name=password]').fill(pass);
  await tap('#restore .primary');
  await $('#backupReview').waitFor();
  await background(page);
  await $('#backupReview').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => localStorage.getItem('mahora-v1')), encrypted);
  await unlock(page);
  await tap('footer .language');
  await tap('[data-do=hide]');
  assert.equal(await $('#coverTitle').innerText(), 'صفحه پنهان است');
  await tap('#uncover');
  await tap('header [data-do=settings]');
  await tap('.screenRow');
  assert.equal(await $('#screen [name=minutes]').inputValue(), '1');
  assert.equal(await $('#screen [value=lock]').isChecked(), true);
  await tap('dialog .modalhead button');
  await tap('header [data-do=settings]');
  await tap('.dataPrefs summary');
  await tap('[data-do=erase]');
  await page.fill('[name=confirm]', 'ERASE');
  await tap('#erase .primary');
  await $('#erase').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => localStorage.getItem('mahora-screen-v1')), null);
  assert.deepEqual(errors, []);
  console.log(
    'PASS privacy cover, draft retention, lock on leave, timeout under cover, cross-tab lock, in-flight save, Persian controls and erasure',
  );
} finally {
  await browser.close();
}
