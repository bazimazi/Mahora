import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createMahoraServer} from '../tools/serve.js';
import {webFiles} from '../tools/release.js';

test('only the packaged client is served and all bytes and privacy headers match',async t=>{
  const server=createMahoraServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/';
  const files=await webFiles();
  for(const [name,bytes] of files) {
    const r=await fetch(url+name);
    assert.equal(r.status,200,name);
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-frame-options'),'DENY');
    assert.equal(r.headers.get('referrer-policy'),'no-referrer');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
    assert.equal(r.headers.get('permissions-policy'),'camera=(), microphone=(), geolocation=()');
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes,name);
  }
  const head=await fetch(url,{method:'HEAD'});
  assert.equal(Number(head.headers.get('content-length')),files.get('index.html').length);
  assert.equal(await head.text(),'');
  assert.equal((await fetch(url,{method:'POST'})).status,405);
  for(const name of ['private.txt','Mahora.json','extra.js','tests/hosting.test.js','//index.html'])
    assert.equal((await fetch(url+name)).status,404);
});
