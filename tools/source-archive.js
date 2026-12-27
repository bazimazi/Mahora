// Make a source snapshot from a committed release. Never walk the working tree
// for files to include, and never replace a different historical archive.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {webFiles,workerSource} from './release.js';

const root=new URL('../',import.meta.url);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),maxBuffer:32*1024*1024});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const commit=git('rev-parse','HEAD').toString().trim();
if(git('status','--porcelain','--untracked-files=normal').length)
  throw Error('Commit the release first. The working tree must be clean.');
const {version}=JSON.parse(git('show',commit+':package.json'));
if(!/^\d+\.\d+\.\d+$/.test(version) || !git('show','-s','--format=%s',commit).toString().startsWith('v'+version+' '))
  throw Error('Expected the release version at the start of the commit title.');
const paths=git('ls-tree','-r','-z',commit).toString().split('\0').filter(Boolean);
const topLevel=new Set(['.gitattributes','.gitignore','LICENSE','README.md','package.json']);
const web=new Map();
for(const row of paths) {
  const [info,path]=row.split('\t');
  if(!/^100(?:644|755) blob /.test(info) ||
    (!topLevel.has(path) && !/^(?:android|docs|tests|tools|web|windows)\//.test(path)) ||
    /(?:^|\/)(?:bin|obj|node_modules|artifacts|\.env[^/]*)(?:$|\/)|\.(?:apk|jks|keystore|pfx|pem|key|zip)$/i.test(path))
    throw Error('Unexpected release path '+path);
  if(path.startsWith('web/')) web.set(path.slice(4),info.split(' ')[2]);
}
const files=await webFiles();
if(workerSource(files)!==files.get('sw.js').toString()) throw Error('Stale offline manifest');
if(web.size!==files.size) throw Error('Unexpected committed web inventory');
const format=git('rev-parse','--show-object-format').toString().trim();
for(const [name,bytes] of files) {
  const digest=createHash(format).update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(web.get(name)!==digest) throw Error('Checkout changes release bytes for '+name);
}
const bytes=git('archive','--format=zip',commit);
const name='Mahora-source-'+version+'.zip';
const target=new URL('artifacts/'+name,root);
await mkdir(new URL('artifacts/',root),{recursive:true});
try {
  await writeFile(target,bytes,{flag:'wx'});
} catch(error) {
  if(error.code!=='EEXIST') throw error;
  if(!(await readFile(target)).equals(bytes)) throw Error('A different source archive already exists for this release.');
}
console.log(commit,paths.length,'tracked files');
console.log(hash(bytes),name);
