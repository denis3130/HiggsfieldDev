// Nella versione pubblicata immagini, modelli e dati stanno in pochi pacchi (pacchi/*.json, fatti da strumenti/impacchetta.mjs): meno richieste, si parte prima.
// `prendi(url)` si usa come fetch: legge dal pacco se c'e', se no dalla rete (in prova i pacchi non ci sono e si usano i file sciolti).
// Ogni pacco e' un JSON { percorso: testo del .json oppure immagine in base64 }. Quelli col nome che comincia per «@» esistono in due versioni: tel_ (immagini leggere) e pc_.
export function daBase64(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const b = atob(s), n = b.length, a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  return a;
}

let indice = null, versione = 'pc', letti = 0, totale = 1, avvisa = null;
const aperti = new Map(), vero = n => n[0] === '@' ? `${versione}_${n.slice(1)}` : n;
const chiave = url => { const u = new URL(url, document.baseURI).href, b = new URL('.', document.baseURI).href; return u.startsWith(b) ? u.slice(b.length).split('?')[0] : null; };

async function scarica(n) {
  for (let volta = 0; ; volta++) {
    let mio = 0;
    try {
      const r = await fetch(`pacchi/${n}.json`, volta ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(`pacco ${n}: ${r.status}`);
      const conta = new TransformStream({ transform(c, k) { mio += c.byteLength; letti += c.byteLength; avvisa?.(Math.min(1, letti / totale)); k.enqueue(c); } });
      return await new Response(r.body.pipeThrough(conta)).json();
    } catch (e) { letti -= mio; if (volta >= 2) throw e; await new Promise(ok => setTimeout(ok, 700 * (volta + 1))); } // rete ballerina: si riprova due volte
  }
}
const apri = n => { if (!aperti.has(n)) { const p = scarica(n); p.catch(() => aperti.delete(n)); aperti.set(n, p); } return aperti.get(n); };

// comincia a scaricare tutto quello che serve; `corpi`: gli zombie che si useranno; avanza(0..1) a ogni pezzo arrivato
export async function apriPacchi({ leggeri = false, corpi = null, avanza = null } = {}) {
  if (!document.documentElement.dataset.pacchi) return false; versione = leggeri ? 'tel' : 'pc'; avvisa = avanza;
  indice = await (await fetch('pacchi/indice.json')).json(); const serve = [...new Set(Object.values(indice.file))].filter(n => !/^@?rosso$|^@v_/.test(n) && (!corpi || !n.startsWith('@z_') || corpi.includes(n.slice(3)))).map(vero); // quelli di Codice rosso si aprono da soli, quando li chiede
  totale = serve.reduce((s, n) => s + indice.pesi[n], 0) || 1; serve.forEach(apri); return true;
}
export async function prendi(url, opzioni) {
  const f = indice && chiave(url), n = f ? indice.file[f] : undefined; if (n === undefined) return fetch(url, opzioni);
  const v = (await apri(vero(n)))[f]; return { ok: true, status: 200, json: async () => JSON.parse(v), blob: async () => new Blob([daBase64(v)], { type: 'image/webp' }), arrayBuffer: async () => daBase64(v).buffer };
}
export const chiudiPacchi = () => aperti.clear(); // finito di caricare: la memoria si libera
