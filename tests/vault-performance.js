// Compare packaged journal I/O across releases using disposable loopback origins.
// The test owns the pages and only uses fictional records. No app profile is read.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createMahoraServer} from '../tools/serve.js';
import {add,blank,todayKey} from '../web/model.js';
import {makeKey,openVault,seal} from '../web/vault.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const roots=process.argv.length>2 ? process.argv.slice(2) : ['web'];
const data=blank(), pass='synthetic-codec-check';
const today=todayKey();
for(let i=0;i<1825;i++) data.days[add(today,-i)]={
  note:'Synthetic یادداشت '+i+' '+ 'Sample text. '.repeat(24),pain:i%11,symptoms:i%2?[]:['Fatigue']
};
const initial=await seal(data,await makeKey(pass));
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
try {
  for(const root of roots) {
    const server=createMahoraServer(pathToFileURL(resolve(root)+sep),{legacyStyles:true});
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const page=await browser.newPage({serviceWorkers:'block'});
    try {
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      const result=await page.evaluate(async ({initial,pass})=>{
        const {openVault,readSession,seal}=await import('./vault.js');
        const {secret,data}=await openVault(initial,pass);
        const expected=JSON.stringify(data);
        const timings={save:[],read:[]};
        let blob;
        for(let i=0;i<14;i++){
          const start=performance.now();
          blob=await seal(data,secret);
          const middle=performance.now();
          const restored=await readSession(blob,secret);
          const end=performance.now();
          if(JSON.stringify(restored)!==expected) throw Error('Round trip changed a journal');
          if(i>=2){timings.save.push(middle-start);timings.read.push(end-middle);}
        }
        // Verify interoperability in both directions without native byte codecs.
        const native=typeof Uint8Array.fromBase64==='function' && typeof Uint8Array.prototype.toBase64==='function';
        const from=Uint8Array.fromBase64, to=Uint8Array.prototype.toBase64;
        let fallback;
        try {
          Uint8Array.fromBase64=undefined;
          Uint8Array.prototype.toBase64=undefined;
          if(JSON.stringify(await readSession(blob,secret))!==expected) throw Error('Portable read failed');
          fallback=await seal(data,secret);
        } finally {
          Uint8Array.fromBase64=from;
          Uint8Array.prototype.toBase64=to;
        }
        if(JSON.stringify(await readSession(fallback,secret))!==expected) throw Error('Portable write failed');
        const median=values=>{
          values.sort((a,b)=>a-b);
          return Number(((values[5]+values[6])/2).toFixed(2));
        };
        return {blob,native,saveMedianMs:median(timings.save),readMedianMs:median(timings.read)};
      },{initial,pass});
      const {blob,...metrics}=result;
      assert.deepEqual((await openVault(blob,pass)).data,data);
      console.log(root,JSON.stringify({bytes:Buffer.byteLength(JSON.stringify(data)),...metrics}));
    } finally {await page.close(); server.close();}
  }
} finally {await browser.close();}
