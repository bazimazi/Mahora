// Run via portability.ps1 against fresh test profiles. Read only synthetic files in that run's folder.
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openVault} from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const [, , folder,stage]=process.argv;
assert.ok(folder && ['export','verify'].includes(stage));
const source=join(folder,'From-windows.json');
const windowsPass='synthetic-test-123', webPass='synthetic-web-transfer', androidPass='synthetic-export-test';
const read=async file=>JSON.parse(await readFile(file,'utf8'));
const original=await read(source);
const {data:expected}=await openVault(original,windowsPass);
assert.ok(Object.keys(expected.days).length>0);
const checking=stage==='verify';
const input=checking ? join(folder,'From-android.json') : source;
const password=checking ? androidPass : windowsPass;
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  const page=await browser.newPage({viewport:{width:360,height:740}});
  const failures=[];
  page.on('pageerror',error=>failures.push(error.message));
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(async () => {await navigator.serviceWorker.ready;});
  await page.context().setOffline(true);
  await page.reload();
  await page.click('footer [data-do=restore]');
  await page.setInputFiles('#restore [name=file]',input);
  await page.fill('#restore [name=password]',password);
  await page.click('#restore .primary');
  await page.click('[data-do=reviewRestore]');
  await page.check('#applyRestore [name=useBackup]');
  await page.click('#applyRestore .primary');
  await page.waitForSelector('header [data-do=lock]');
  const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('mahora-v1')));
  assert.notEqual(restored.salt,(await read(input)).salt);
  assert.deepEqual((await openVault(restored,password)).data,expected);
  if (!checking) {
    await page.click('header [data-do=settings]');
    await page.click('.dataPrefs summary');
    await page.click('.dataPrefs [data-do=backup]');
    for (const name of ['password','repeat']) await page.fill('#backup [name='+name+']',webPass);
    const [download] = await Promise.all([page.waitForEvent('download'),page.click('#backup .primary')]);
    const exported=join(folder,'From-web.json');
    await download.saveAs(exported);
    assert.deepEqual((await openVault(await read(exported),webPass)).data,expected);
  }
  assert.deepEqual(failures,[]);
  console.log(checking?'PASS Android to offline Web, original Windows data and settings match':'PASS Windows to offline Web, journal restore and re-export');
} finally { await browser.close(); }
