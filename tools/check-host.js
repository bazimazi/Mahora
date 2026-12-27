import {pathToFileURL} from 'node:url';
import {webFiles,workerSource} from './release.js';
import headers from './headers.json' with {type:'json'};
import {types} from './serve.js';

// Check a supplied deployment against this exact build. Do not follow redirects,
// send credentials, load remote code or print any unexpected response bodies.
export async function checkHost(origin) {
  const base=new URL(origin);
  const local=['127.0.0.1','[::1]'].includes(base.hostname);
  if ((base.protocol!=='https:' && !(local && base.protocol==='http:')) ||
      base.username || base.password || base.href!==base.origin+'/')
    throw Error('Provide a dedicated HTTPS origin or an HTTP loopback origin without credentials, path or query.');
  const files=await webFiles();
  if(workerSource(files)!==files.get('sw.js').toString()) throw Error('Stale local offline manifest');
  const pending=['',...files.keys()];
  async function checkNext() {
    while (pending.length) {
      const path=pending.shift(), file=path || 'index.html';
      const expected=files.get(file);
      const response=await fetch(new URL(path,base),{
        redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)
      });
      const reject=reason=>{throw Error((path||'/')+' — '+reason);};
      try {
        if(response.status!==200) reject('HTTP '+response.status);
        if(response.headers.has('set-cookie')) reject('Unexpected Set-Cookie');
        for(const [name,value] of Object.entries(headers))
          if(response.headers.get(name)!==value) reject('Expected release header '+name);
        const mime=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
        if(mime!==types[file.split('.').pop()]) reject('Unexpected content type');
        let offset=0;
        for await(const chunk of response.body) {
          if(!expected.subarray(offset,offset+chunk.length).equals(chunk)) reject('Bytes differ from release');
          offset+=chunk.length;
        }
        if(offset!==expected.length) reject('Incomplete response');
      } finally {
        if(!response.bodyUsed) await response.body?.cancel();
      }
    }
  }
  const workers=Array.from({length:4},checkNext);
  try { await Promise.all(workers); }
  catch(error) {
    pending.length=0;
    await Promise.allSettled(workers);
    throw error;
  }
  return files.size;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv.length!==3) throw Error('Usage: npm run check:host -- https://your-dedicated-origin.example');
  console.log('Verified root and',await checkHost(process.argv[2]),'release files, response headers and MIME types.');
}
