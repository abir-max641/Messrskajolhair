// Minimal local server that mimics Vercel routing (public/ + api/ + vercel.json rewrites). For local testing only.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 3000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain', '.xml': 'application/xml' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = url.pathname;
  let api = null;
  let m;
  if ((m = p.match(/^\/product\/([^/]+)$/))) { api = 'page-product'; url.searchParams.set('slug', decodeURIComponent(m[1])); }
  else if (p === '/sitemap.xml') api = 'sitemap';
  else if ((m = p.match(/^\/api\/([\w-]+)$/))) api = m[1];
  if (api) {
    const file = join(root, 'api', api + '.js');
    if (!existsSync(file)) { res.statusCode = 404; return res.end('Not found'); }
    req.url = url.pathname + url.search;
    req.url = '/api/' + api + url.search;
    try { const mod = await import(pathToFileURL(file).href); await mod.default(req, res); }
    catch (e) { console.error(e); if (!res.headersSent) { res.statusCode = 500; res.end('Function error'); } }
    return;
  }
  let f = join(root, 'public', p === '/' ? 'index.html' : p);
  if (!existsSync(f) && existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(join(root, 'public')) || !existsSync(f) || statSync(f).isDirectory()) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', TYPES[extname(f)] || 'application/octet-stream');
  res.end(await readFile(f));
}).listen(port, () => console.log('http://localhost:' + port));
