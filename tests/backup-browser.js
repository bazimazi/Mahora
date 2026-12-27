import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { blank, add } from '../web/model.js';
import { makeKey, seal, openVault } from '../web/vault.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const appPass = 'Original test journal';
const filePass = 'Backup test journal';
const incoming = { ...blank(), usual:31, days:{
  '2025-03-21':{ mood:'Good', note:'PRIVATE backup' },
  '2025-03-20':{ pain:0, symptoms:[] },
}};
const local = { ...blank(), usual:27, days:{ '2025-03-21':{ note:'PRIVATE local' } } };
for (let i=0; i<17; i++) local.days[add('2025-03-19',-i)] = { mood:'Low' };
const original = JSON.stringify(await seal(local,await makeKey(appPass)));
const file = {
  name:'<img src=x> synthetic.json', mimeType:'application/json',
  buffer:Buffer.from(JSON.stringify(await seal(incoming,await makeKey(filePass)))),
};
const empty = { ...file, name:'empty.json',
  buffer:Buffer.from(JSON.stringify(await seal(blank(),await makeKey(filePass)))) };
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' });
try {
  for (const language of ['en','fa']) {
    const p = await browser.newPage({ viewport:{ width:320, height:640 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const click = s => p.click(s);
    const raw = () => p.evaluate(() => localStorage.getItem('mahora-v1'));
    const key = '#restore [name=password]';
    const choose = item => p.setInputFiles('#restore [name=file]',item);
    const open = async () => {
      await click('header [data-do=settings]');
      await click('.dataPrefs summary');
      await click('.dataPrefs [data-do=restore]');
    };
    const verify = async (item = file) => {
      await choose(item);
      await p.fill(key,filePass);
      await click('#restore .primary');
      await p.waitForSelector('#backupReview');
    };
    await p.goto('http://127.0.0.1:4173/');
    await p.evaluate(async ({original,language}) => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',language);
      localStorage.setItem('mahora-v1',original);
      localStorage.setItem('mahora-reminder-v1',JSON.stringify({time:'20:05',days:64,system:false,from:'2099-01-01'}));
    },{original,language});
    await p.context().setOffline(true);
    await p.reload();
    await click('[data-do=restore]');
    const cancelFile=async()=>{
      await p.dispatchEvent('#restore [name=file]','cancel',{bubbles:true,cancelable:false});
      assert.equal(await p.isVisible('dialog[open] #restore'),true,'Picker cancellation must leave the backup form open');
      assert.equal(await raw(),original);
    };
    await cancelFile();
    assert.ok(await p.isDisabled(key));
    await choose(file);
    await cancelFile();
    assert.ok(await p.isEnabled(key));
    assert.equal(await p.locator('#restore [name=file]').evaluate(el=>el.files[0]?.name),file.name);
    await verify();
    assert.ok(await p.isVisible('[data-do=compareLocked]'));
    await click('[data-do=reviewRestore]');
    assert.equal(await p.locator('[data-dates]').count(),0);
    assert.ok(await p.isDisabled('#applyRestore .primary'));
    await click('#applyRestore .modalhead button');
    assert.equal(await raw(),original);
    await p.fill('#unlock input',appPass);
    await click('#unlock .primary');
    await open();
    await verify(empty);
    assert.equal(await p.locator('[data-do=selectImport]').count(),0);
    await click('[data-do=reviewRestore]');
    assert.ok(await p.isDisabled('[data-dates=add]'));
    assert.ok(await p.isDisabled('[data-dates=replace]'));
    assert.ok(await p.isEnabled('[data-dates=remove]'));
    await click('[data-do=backToBackup]');
    await click('#backupReview .secondary');
    assert.equal(await raw(),original);
    await open();
    assert.ok(await p.isHidden(key));
    await choose({ ...file, buffer:Buffer.alloc(0) });
    await p.waitForSelector('#restore .error:not(:empty)');
    assert.ok(await p.isHidden('#restore .end'));
    await choose(file);
    assert.equal(await p.locator('#restore img').count(),0);
    assert.equal(await p.innerText('.filePicker small'),file.name);
    await p.fill(key,'unsaved input');
    await choose({...file,name:'other.json'});
    assert.equal(await p.inputValue(key),'');
    await verify();
    assert.equal(await p.locator('#backupReview input,#backupReview .primary').count(),0);
    assert.doesNotMatch(await p.innerText('#backupReview'),/PRIVATE/);
    await click('[data-do=selectImport]');
    await p.locator('[data-item]').first().check();
    await click('[data-do=backToBackup]');
    await click('[data-do=selectImport]');
    assert.equal(await p.locator('[data-item]:checked').count(),1);
    await click('[data-do=backToBackup]');
    await click('[data-do=reviewRestore]');
    const confirm = '[name=confirmation]';
    const apply = '#applyRestore .primary';
    assert.ok(await p.isDisabled(apply));
    await click('[data-dates=remove]');
    const days = p.locator('#affectedDates li');
    assert.equal(await days.count(),8);
    const first = await days.first().innerText();
    await click('[data-page=next]');
    assert.notEqual(await days.first().innerText(),first);
    await click('[data-page=next]');
    assert.equal(await days.count(),1);
    assert.ok(await p.isDisabled('[data-page=next]'));
    await click('[data-dates=replace]');
    assert.equal(await days.count(),1);
    assert.ok(await p.isHidden('[data-page=next]'));
    await click('[data-dates=add]');
    assert.equal(await days.count(),1);
    assert.doesNotMatch(await p.innerText('#applyRestore'),/PRIVATE/);
    await p.fill(confirm,'replace');
    assert.ok(await p.isDisabled(apply));
    await p.fill(confirm,'REPLACE');
    assert.ok(await p.isEnabled(apply));
    await click('[data-do=backToBackup]');
    await click('[data-do=reviewRestore]');
    assert.equal(await p.inputValue(confirm),'');
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog',{state:'hidden'});
    assert.equal(await raw(),original);
    await open();
    await verify();
    await click('[data-do=reviewRestore]');
    await p.fill(confirm,'REPLACE');
    await click(apply);
    await p.waitForSelector('dialog',{state:'hidden'});
    const restored = JSON.parse(await raw());
    assert.deepEqual((await openVault(restored,filePass)).data,incoming);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mahora-reminder-v1')).days),64);
    assert.deepEqual(errors,[]);
    await p.close();
  }
  console.log('PASS offline file changes, private verification, preserved import choices, date pages, confirmation reset and full restore');
} finally {
  await browser.close();
}
