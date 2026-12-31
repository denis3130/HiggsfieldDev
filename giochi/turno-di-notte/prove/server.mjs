// Server di prova con le stesse regole severe della pagina pubblicata (niente risorse esterne, niente data: o blob:).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';

export const RADICE = fileURLToPath(new URL('..', import.meta.url));
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
export const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self'; media-src 'self'; connect-src 'self'";

export function avvia(porta = 0, extra = {}) { // extra: { '/ref/': '/percorso/assoluto/' } per mostrare file che non stanno nel progetto
  const s = createServer(async (q, r) => {
    try {
      const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), e = Object.entries(extra).find(([k]) => p.startsWith(k)); let f = e ? join(e[1], normalize('/' + p.slice(e[0].length))) : join(RADICE, normalize(p));
      if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); const b = await readFile(f);
      r.writeHead(200, { 'content-type': TIPI[extname(f)] || 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': 'no-store' }); r.end(b);
    } catch { r.writeHead(404); r.end('no'); }
  });
  return new Promise(ok => s.listen(porta, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, chiudi: () => s.close() })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await avvia(+process.argv[2] || 8123)).url);
