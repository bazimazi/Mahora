import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sections, sectionStyles } from '../tools/styles.js';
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

test('feature styles follow the source order, with no loose sheets in the package', async () => {
  const files = await webFiles();
  const links = [...files.get('index.html').toString().matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links,['style.css','entry.css']);
  assert.deepEqual([...files.keys()].filter(name=>name.endsWith('.css')).sort(),[...links].sort());
  const combined=(await sectionStyles()).trimEnd();
  assert.equal(files.get('entry.css').toString().trimEnd(),combined);
  assert.equal(new Set(sections).size,sections.length);
  let position=-1;
  for (const name of sections) {
    const next=combined.indexOf('/* '+name+' */');
    assert.ok(next>position,name);
    position=next;
  }
  assert.ok(combined.endsWith(':root { --mahora-sections-ready: 1; }'));
  assert.ok(files.get('style.css').toString().trimEnd().endsWith(':root { --mahora-base-ready: 1; }'));
});

test('style generation rejects missing, empty, external and unlisted inputs', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'mahora-styles-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const root = pathToFileURL(dir + sep);
  const [first, ...others] = sections;
  for (const name of others) await writeFile(join(dir,name), 'body {}');
  await assert.rejects(sectionStyles(root), /Unexpected or missing/);
  for (const css of ['  ', '@import "more.css";', '@charset "utf-8";', '@namespace url(test);']) {
    await writeFile(join(dir,first), css);
    await assert.rejects(sectionStyles(root), /Invalid section stylesheet/);
  }
  await writeFile(join(dir,first), 'body {}');
  await sectionStyles(root);
  await mkdir(join(dir,'unlisted.css'));
  await assert.rejects(sectionStyles(root), /Unexpected or missing/);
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
