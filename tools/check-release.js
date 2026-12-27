// Run from a local build after tools/package.ps1. This verifies consistency,
// not who built or signed a distribution.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { webFiles, workerSource } from './release.js';

const root=new URL('../',import.meta.url);
const {version}=JSON.parse(await readFile(new URL('package.json',root)));
const web=await webFiles();
assert.equal(workerSource(web),web.get('sw.js').toString(),'Stale offline manifest');
const out=new URL('artifacts/',root);
const expected=[`Mahora-windows-${version}.zip`,`Mahora-web-${version}.zip`,`android/Mahora-${version}-debug.apk`];
const checks=(await readFile(new URL(`SHA256SUMS-${version}.txt`,out),'utf8')).trim().split(/\r?\n/);
assert.equal(checks.length,expected.length);
for (const name of expected) {
  const hash=createHash('sha256');
  for await (const chunk of createReadStream(new URL(name,out))) hash.update(chunk);
  assert.ok(checks.includes(hash.digest('hex').toUpperCase()+'  '+name),'Missing or stale checksum for '+name);
  console.log('Verified',name);
}
