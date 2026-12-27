import {createRequire} from 'node:module';
import {once} from 'node:events';
import {join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createMahoraServer} from '../tools/serve.js';
import {webFiles} from '../tools/release.js';
import {readFile} from 'node:fs/promises';
import {checkHost} from '../tools/check-host.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root=resolve(process.argv[2]||'web');
for (const [file,expected] of await webFiles()) assert.deepEqual(await readFile(join(root,file)),expected,file);
const server=createMahoraServer(pathToFileURL(root+sep));
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
let browser;
try {
  console.log('PASS release headers and bytes for root plus',await checkHost(url),'assets');
  browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
  const context=await browser.newContext();
  context.setDefaultTimeout(20000);
  const page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  const offline=await page.reload();
  assert.match(offline.headers()['content-security-policy'],/frame-ancestors 'none'/);
  await page.click('[data-do=log]');
  await page.waitForSelector('#entry.picking');
  assert.deepEqual(errors,[]);
  await page.context().setOffline(false);
  const outer=await context.newPage();
  const denied=outer.waitForEvent('console',m=>/frame-ancestors|X-Frame-Options/i.test(m.text()));
  await outer.setContent('<iframe src="'+url+'"></iframe>');
  await denied;
  assert.equal(await outer.frameLocator('iframe').locator('.hero').count(),0);
  console.log('PASS offline security headers, log entry and denied embedding');
} finally {
  await browser?.close();
  server.close();
}
