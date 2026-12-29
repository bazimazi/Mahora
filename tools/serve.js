import http from 'node:http';
import { lstat, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import headers from './headers.json' with {type:'json'};
import { sections } from './styles.js';
import inventory from './web-assets.json' with {type:'json'};

export const types = {
  woff2: 'font/woff2',
  txt: 'text/plain',
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webmanifest: 'application/manifest+json',
};
export function createMahoraServer(root = new URL('../web/', import.meta.url), { legacyStyles = false } = {}) {
  // Only release comparisons serve the separate pre-0.72 stylesheets.
  const allowed = new Set(legacyStyles ? [...inventory,...sections] : inventory);
  return http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, {...headers, Allow:'GET, HEAD'}).end();
    }
    const path = req.url.split('?')[0];
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (path.startsWith('/') && allowed.has(file)) {
      try {
        const url = new URL(file, root);
        if (!(await lstat(url)).isFile()) return res.writeHead(404,headers).end();
        const bytes = await readFile(url);
        const mime = types[file.split('.').pop()];
        res.writeHead(200, {...headers, 'Content-Type':mime, 'Content-Length':bytes.length});
        return res.end(req.method === 'HEAD' ? undefined : bytes);
      } catch {}
    }
    res.writeHead(404,headers).end();
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4173);
  createMahoraServer().listen(port, '127.0.0.1', () => console.log('Mahora at http://127.0.0.1:' + port));
}
