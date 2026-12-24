// uso: node foglio.mjs <url glb> <uscita.png> '<json righe>' '<json opzioni>'
import {createRequire} from 'module'; const require=createRequire('/opt/node22/lib/node_modules/'); let pw; try{pw=require('playwright')}catch{pw=createRequire(import.meta.url)('playwright')}
const [,, url,out,righe,op]=process.argv; const b=await pw.chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}); const p=await b.newPage({viewport:{width:800,height:600}}); p.on('console',m=>{const t=m.text(); if(!/GPU stall|swiftshader/i.test(t))console.log('[c]',t)}); p.on('pageerror',e=>console.log('[err]',e.message));
await p.goto('http://localhost:8123/banco/anteprima.html'); await p.waitForFunction(()=>window.pronto,null,{timeout:30000});
const cl=await p.evaluate(u=>API.carica(u),url); if(!righe||righe==='elenco'){console.log(JSON.stringify(cl));await b.close();process.exit();}
const wh=await p.evaluate(([r,o])=>API.foglio(r,o),[JSON.parse(righe),JSON.parse(op||'{}')]);
const d=await p.evaluate(()=>document.getElementById('c').toDataURL('image/png')); (await import('fs')).writeFileSync(out,Buffer.from(d.split(',')[1],'base64')); console.log('ok',wh,out); await b.close();
