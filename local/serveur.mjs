// Ouvre MeeTracks sur ce PC. Seul le dossier du studio est servi, et seulement à cet ordinateur.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { exec } from 'node:child_process';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site', 'studio'), port = 4790, url = `http://localhost:${port}/`;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const open = () => { if (process.platform === 'win32' && !process.argv.includes('--sans-fenetre')) exec(`start "" msedge --app=${url}`, e => { if (e) exec(`start "" ${url}`); }); };
http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, url).pathname); } catch { r.writeHead(400).end(); return; } const f = path.normalize(path.join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!f.startsWith(root + path.sep) || !['GET', 'HEAD'].includes(q.method)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end('Introuvable'); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }).end(d); });
}).on('error', e => { if (e.code === 'EADDRINUSE') { console.log('MeeTracks tourne deja, je l\'ouvre.'); open(); setTimeout(() => process.exit(), 2000); } else throw e; }).listen(port, '127.0.0.1', () => { console.log(`\n  MeeTracks est ouvert : ${url}\n  Laisse cette fenetre ouverte pendant que tu l'utilises.\n`); open(); });
