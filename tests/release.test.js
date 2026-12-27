import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { webFiles, workerSource, checkInventory } from '../tools/release.js';

test('a stray file, symlink, directory or duplicate cannot enter the offline build',async()=>{
  const names=[...(await webFiles()).keys()];
  const entries=names.map(name=>({name,isFile:()=>true}));
  checkInventory(entries);
  for(const name of ['private.txt','backup.json','journal.jpg','test.js','secret.pfx',names[0]])
    assert.throws(()=>checkInventory([...entries,{name,isFile:()=>true}]),/Unexpected web asset/);
  assert.throws(()=>checkInventory(entries.slice(1)),/Missing web asset/);
  assert.throws(()=>checkInventory([{name:names[0],isFile:()=>false},...entries.slice(1)]),/Unexpected web asset/);
});

test('published worker matches every byte of the offline app', async () => {
  const files = await webFiles();
  const source = files.get('sw.js').toString();
  assert.equal(workerSource(files), source, 'Run npm run release:web after changing the client');
  for (const name of files.keys()) {
    if (name === 'sw.js') continue;
    const copy = new Map(files);
    copy.set(name, Buffer.concat([files.get(name), Buffer.from(' ')]));
    assert.notEqual(workerSource(copy).split('hashes')[0], source.split('hashes')[0], name);
  }
  files.set('sw.js', source + '\\n// Worker change');
  assert.notEqual(workerSource(files).split('hashes')[0], source.split('hashes')[0]);
});
test('app version and both native packages match the release', async () => {
  const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const { version } = JSON.parse(await read('package.json'));
  assert.ok((await read('web/offline.js')).includes(`export const version = '${version}'`));
  assert.ok((await read('windows/Mahora.csproj')).includes(`<Version>${version}</Version>`));
  assert.ok((await read('android/AndroidManifest.xml')).includes(`android:versionName="${version}"`));
});
