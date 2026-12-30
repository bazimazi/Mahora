// Supply two extracted Mahora web archives. Each run gets a new loopback origin and temporary profile.
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
async function loadArchive(root) {
  assert.ok(root, 'Specify the previous and current extracted web directories');
  const files=new Map();
  for (const entry of await readdir(root,{withFileTypes:true})) {
    assert.ok(entry.isFile() && /^[a-z0-9-]+\.(js|html|css|webmanifest|svg|woff2|png|jpg|txt)$/.test(entry.name));
    files.set(entry.name,await readFile(join(root,entry.name)));
  }
  const version=files.get('offline.js')?.toString().match(/export const version = '(\d+\.\d+\.\d+)'/)?.[1];
  assert.ok(version && files.has('sw.js') && files.has('index.html'),'Incomplete archive');
  // A checkout with converted line endings cannot install its offline
  // worker. Explain the bad input before waiting for a browser timeout.
  const manifest=files.get('sw.js').toString().match(/^const build = (\{[\s\S]*?\});\r?$/m);
  if(manifest) {
    const {hashes}=JSON.parse(manifest[1]);
    for(const [name,expected] of Object.entries(hashes)) {
      assert.ok(files.has(name),version+' missing '+name);
      const actual='sha256-'+createHash('sha256').update(files.get(name)).digest('base64');
      assert.equal(actual,expected,version+' offline asset mismatch in '+name+'. Check archive contents and line endings.');
    }
  }
  return {version,files};
}
const previous=await loadArchive(process.argv[2]);
const current=await loadArchive(process.argv[3]);
assert.notEqual(previous.version,current.version);
let deployed=previous.files;
const types={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'};
const server=createServer((req,res)=>{
 const name=req.url.slice(1).split('?')[0]||'index.html';
 if(!deployed.has(name))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[name.split('.').pop()]||'text/plain','Cache-Control':'no-store'});
 res.end(deployed.get(name));
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try{
 browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
 const page=await browser.newPage();
 page.setDefaultTimeout(45000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const click=s=>page.click(s);
 const vault=()=>page.evaluate(()=>localStorage.getItem('mahora-v1'));
 await click('[data-do=log]'); await click('.entryModes [value=all]');
 await click('#entry [name=flow][value=Heavy]');
 await click('#entry [name=impact][value=Sleep]');
 await page.fill('textarea','PRIVATE archived note');
 await click('.entryModes [value=simple]'); await click('#entry .primary');
 const pass='Visit-test-12345';
 for(const key of ['password','repeat'])await page.fill('#privacy [name='+key+']',pass);
 await click('#privacy .primary');
 await page.waitForSelector('header [data-do=lock]');
 await click('header [data-do=reminder]');
 await page.check('#reminder [name=enabled]');
 await page.fill('#reminder [name=time]','23:55');
 await click('#reminder .primary');
 await page.waitForSelector('dialog',{state:'hidden'});
 const schedule=()=>page.evaluate(()=>localStorage.getItem('mahora-reminder-v1'));
 const before=await schedule();
 assert.equal(JSON.parse(before).days,127);
 await click('header [data-do=settings]');
 await click('.dataPrefs summary');
 await click('[data-do=backup]');
 for(const name of ['password','repeat'])await page.fill('#backup [name='+name+']',pass);
 const [download]=await Promise.all([page.waitForEvent('download'),click('#backup .primary')]);
 const path=await download.path();
 const original=await vault();
 assert.ok(original&&!original.includes('PRIVATE'));
 await click('header [data-do=settings]');
 assert.ok((await page.innerText('.storageRow')).includes(previous.version));
 deployed=current.files;
 await click('.storageRow');
 await click('#checkUpdate');
 await page.waitForSelector('#applyUpdate');
 await page.context().setOffline(true);
 await click('#applyUpdate');
 await page.waitForSelector('#unlock');
 await page.fill('#unlock input',pass);
 await click('#unlock .primary');
 await page.waitForSelector('.returning .hero');
 await click('header [data-do=settings]');
 assert.ok((await page.innerText('.storageRow')).includes(current.version));
 assert.equal(await vault(),original);
 assert.equal(await schedule(),before);
 await click('.dataPrefs summary');
 await click('.dataPrefs [data-do=restore]');
 await page.setInputFiles('#restore [name=file]',path);
 await page.fill('#restore [name=password]',pass);
 await click('#restore .primary');
 await page.waitForSelector('#backupReview');
 assert.equal(await page.locator('#backupReview [data-do=selectImport]').count(),0);
 await click('[data-do=reviewRestore]');
 assert.match(await page.innerText('#applyRestore'),/Daily entries match/);
 await click('[data-do=backToBackup]');
 await click('#backupReview .secondary');
 assert.equal(await vault(),original);
 assert.equal(await schedule(),before);
 console.log('PASS',previous.version,'to',current.version,'offline upgrade, encrypted journal, reminders and backup review');
} finally {
 await browser?.close();
 server.closeAllConnections();
 server.close();
}
