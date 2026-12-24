// sfoltisci.mjs lavoro.json : legge posizioni, normali+uv e indici grezzi, scrive gli indici sfoltiti (meshoptimizer, MIT)
import fs from 'fs'; import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready; const L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const l of L) {
  const f32 = (p) => { const b = fs.readFileSync(p); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); };
  const b = fs.readFileSync(l.indici), I = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), P = f32(l.pos).slice(), A = f32(l.att).slice(), n = Math.floor(I.length * l.rapporto / 3) * 3;
  const blocca = l.blocca ? new Uint8Array(fs.readFileSync(l.blocca)) : null;
  const [R, e] = S.simplifyWithAttributes(I, P, 3, A, l.k, l.pesi, blocca, n, l.errore, ['Regularize', 'Prune']);
  fs.writeFileSync(l.uscita, Buffer.from(R.buffer, R.byteOffset, R.byteLength)); console.log(l.nome, I.length / 3, '->', R.length / 3, 'errore', e.toFixed(4));
}
