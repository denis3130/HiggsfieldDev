// server statico minimo: radice = cartella passata; uso: node server.mjs <radice> <porta>
// http://localhost:<porta>/severo/<percorso> serve gli stessi file con la regola degli artifact: Content-Security-Policy: default-src 'self'
import http from 'http'; import fs from 'fs'; import path from 'path';
const R=path.resolve(process.argv[2]), P=+process.argv[3]||8123;
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.css':'text/css','.mp3':'audio/mpeg','.wasm':'application/wasm'};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]); const severo=u.startsWith('/severo/'); if(severo)u=u.slice(7); let p=path.join(R,u); if(!p.startsWith(R)){r.writeHead(403);return r.end();}
 if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');
 if(!fs.existsSync(p)){r.writeHead(404);return r.end('no');}
 r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream','cache-control':'no-store',...(severo?{'content-security-policy':"default-src 'self'"}:{})}); fs.createReadStream(p).pipe(r);}).listen(P,()=>console.log('su '+P));
