// Tiny static server: `npm start`, then open http://localhost:8080
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), port = +(process.env.PORT || 8080);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
http.createServer(async (q, s) => {
  try {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = normalize(join(root, p)); if (!f.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const b = await readFile(f); s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b);
  } catch { s.writeHead(404); s.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`THE HOUSE WON'T LET YOU DIE -> http://localhost:${port}`));
