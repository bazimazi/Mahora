import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createMahoraServer,types} from '../tools/serve.js';
import {webFiles} from '../tools/release.js';
import {checkHost} from '../tools/check-host.js';
import http from 'node:http';
import headers from '../tools/headers.json' with {type:'json'};

test('only the packaged client is served and all bytes and privacy headers match',async t=>{
  const server=createMahoraServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/';
  const files=await webFiles();
  assert.equal(await checkHost(url),files.size);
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

test('release check refuses credentials, path prefixes, queries and insecure remote origins',async()=>{
  for(const url of ['http://example.test/','https://user:pass@example.test/',
      'https://example.test/preview/','https://example.test/?id=1','https://example.test/#session'])
    await assert.rejects(checkHost(url),/dedicated HTTPS origin/);
});

test('release check rejects divergent assets, redirects, cookies and missing protections',async t=>{
  const files=await webFiles();
  let fault;
  const server=http.createServer((req,res)=>{
    const file=req.url.slice(1)||'index.html';
    const body=files.get(file);
    const response={...headers,'Content-Type':types[file.split('.').pop()]+'; charset=utf-8'};
    if(fault==='cookie') response['Set-Cookie']='unexpected=value';
    if(fault==='header') delete response['Content-Security-Policy'];
    if(fault==='redirect') return res.writeHead(302,{Location:'/index.html'}).end();
    if(fault==='type') response['Content-Type']='application/octet-stream';
    res.writeHead(200,response);
    res.end(fault==='altered'?Buffer.from('different'):fault==='partial'?body.subarray(0,20):body);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  for(const [kind,error] of [['redirect',/HTTP 302/],['header',/Content-Security-Policy/],
      ['cookie',/Set-Cookie/],['type',/content type/],['altered',/Bytes differ/],['partial',/Incomplete/]]) {
    fault=kind;
    await assert.rejects(checkHost('http://127.0.0.1:'+server.address().port+'/'),error);
  }
});
