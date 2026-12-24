// Quello che si disegna sopra il mondo, punto per punto e alla stessa risoluzione: mirino, traiettoria,
// attenzione dei selvatici, fiato, cerchi di Sintonia e schivata, frecce ai bordi.
import { SPECIE } from '../partita/dati.js';
import { lim, mix } from '../partita/tempo.js';

export class Segni {
  constructor(G, tela) { this.G = G; this.c = tela; this.g = tela.getContext('2d'); this.fiatoVis = 0; this.fiatoScossa = 0; this.scia = null; this.o = {}; this.t = 0; }
  misura() { const M = this.G.motore, c = this.c; c.width = M.w; c.height = M.h; c.style.width = M.canvas.style.width; c.style.height = M.canvas.style.height; }
  r(x, y, w, h, col) { this.g.fillStyle = col; this.g.fillRect(Math.round(x), Math.round(y), w, h); }
  // cerchio a punti netti, eventualmente solo una parte (da 0 a 1, in senso orario dall'alto)
  cerchio(cx, cy, r, w, col, k = 1) { const n = Math.max(8, Math.ceil(r * 6.6)); this.g.fillStyle = col; let ux = 1e9, uy = 1e9; for (let i = 0; i < n * k; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * r - w / 2), y = Math.round(cy + Math.sin(a) * r - w / 2); if (x === ux && y === uy) continue; ux = x; uy = y; this.g.fillRect(x, y, w, w); } }
  freccia(cx, cy, a, r, col) { for (let i = 0; i < r; i++) for (let j = -i; j <= i; j++) { const x = r - i - r * 0.4, y = j * 0.7; this.r(cx + Math.cos(a) * x - Math.sin(a) * y, cy + Math.sin(a) * x + Math.cos(a) * y, 1, 1, col); } }
  disegna(dt) {
    const G = this.G, g = this.g, W = this.c.width, H = this.c.height, E = G.eroe; this.t += dt; g.clearRect(0, 0, W, H); if (G.stato !== 'gioca' || !E?.f) return; const nasc = G.ui.parla || G.ui.aperto || G.vista.regia; if (!nasc) { this.missione(W, H); this.selvatici(W, H); this.pericoli(W, H); this.fiato(dt); if (E.mira > 0.5) this.mira(W, H); } this.gara(dt, W, H);
  }
  mira(W, H) {
    const G = this.G, L = G.lanci, cx = Math.round(W / 2), cy = Math.round(H / 2), w = L.bersaglio, p = L.prob, boss = w && w === G.boss; let col = '#ffffff'; if (w && !G.manoComp) col = p === null ? '#e84838' : p === undefined ? '#ffffff' : p > 0.72 ? '#5cd85c' : p > 0.45 ? '#c8e048' : p > 0.22 ? '#ffc038' : '#f07038'; if (boss) col = '#ffd860'; if (w && G.manoComp) col = '#6cc8ff';
    for (let i = 3; i < L.arco.length; i += 2) { const o = G.proietta(L.arco[i], this.o); if (!o.ok || o.x < 0 || o.y < 0 || o.x > W || o.y > H) continue; const s = i < 14 ? 2 : 1; this.r(o.x - s / 2 - 1, o.y - s / 2 - 1, s + 2, s + 2, 'rgba(30,26,40,.55)'); this.r(o.x - s / 2, o.y - s / 2, s, s, col); }
    if (!w) { const f = G.proietta(L.fine, this.o); if (f.ok) { this.cerchio(f.x, f.y, 5, 3, 'rgba(30,26,40,.5)'); this.cerchio(f.x, f.y, 5, 1, '#ffffff'); } }
    const R = w ? 13 : 9; this.cerchio(cx, cy, R, 4, 'rgba(30,26,40,.6)'); this.cerchio(cx, cy, R, 2, w && p != null && !G.manoComp ? 'rgba(255,255,255,.45)' : col); if (w && p != null && !G.manoComp) this.cerchio(cx, cy, R, 2, col, p); this.r(cx - 1, cy - 1, 2, 2, col); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) this.r(cx + x * (R + 4) - (x ? 1 : 0.5), cy + y * (R + 4) - (y ? 1 : 0.5), x ? 3 : 1, y ? 3 : 1, col);
    if (p === null && w && !G.manoComp) for (let i = -5; i <= 5; i++) { this.r(cx + i, cy + i, 2, 2, '#e84838'); this.r(cx + i, cy - i, 2, 2, '#e84838'); }
  }
  // un occhio che si riempie: quanto manca perche' si accorga di te
  selvatici(W, H) {
    const G = this.G; if (G.lotta.attiva || G.boss.attivo) return; for (const w of G.selv.lista) { if (w.occupato || w.via || !w.f.mesh.visible || w.allerta < 0.05 || !['gira', 'sospetto', 'dorme', 'mangia'].includes(w.stato)) continue; const o = G.proietta({ x: w.pos.x, y: w.pos.y + w.alto + 0.35, z: w.pos.z }, this.o); if (!o.ok || o.x < 4 || o.y < 4 || o.x > W - 4 || o.y > H) continue; const x = Math.round(o.x) - 7, y = Math.round(o.y) - 8, q = lim(w.allerta), col = q > 0.7 ? '#f05838' : q > 0.35 ? '#ffb030' : '#ffe880'; this.r(x + 2, y - 1, 10, 9, '#23202e'); this.r(x, y + 1, 14, 5, '#23202e'); this.r(x + 3, y, 8, 7, '#f8f4e8'); this.r(x + 1, y + 2, 12, 3, '#f8f4e8'); const h = Math.round(7 * q); this.r(x + 3, y + 7 - h, 8, h, col); if (q > 0.35) this.r(x + 1, y + 2, 2, 3, col), this.r(x + 11, y + 2, 2, 3, col); this.r(x + 6, y + 2, 3, 3, '#23202e'); }
  }
  pericoli(W, H) {
    const G = this.G, L = G.boss.attivo ? [G.boss] : G.selv.lista.filter((w) => w.ostile); for (const w of L) { const o = G.proietta(w.centro, this.o), dentro = o.ok && o.x > 6 && o.x < W - 6 && o.y > 0 && o.y < H; if (dentro) continue; const c = G.vista.cam.position, d = G.vista, dx = w.pos.x - c.x, dz = w.pos.z - c.z, fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw), av = dx * fx + dz * fz, la = dx * Math.cos(d.yaw) - dz * Math.sin(d.yaw), a = Math.atan2(-av, la), R = Math.min(W, H) * 0.36; if (this.t % 0.4 < 0.28 || !['carica', 'tira'].includes(w.stato)) this.freccia(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, a, 9, '#23202e'), this.freccia(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, a, 7, '#f05038'); }
  }
  fiato(dt) { const G = this.G, E = G.eroe, q = E.fiato / 100; this.fiatoVis = mix(this.fiatoVis, q < 0.99 ? 1 : 0, 1 - Math.exp(-dt * (q < 0.99 ? 14 : 3))); this.fiatoScossa = Math.max(0, this.fiatoScossa - dt); if (this.fiatoVis < 0.06) return; const o = G.proietta({ x: E.pos.x, y: E.pos.y + (E.cavallo ? 2.4 : 1.15) - E.pBasso * 0.3, z: E.pos.z }, this.o); if (!o.ok) return; const x = o.x + (E.mira > 0.5 ? -20 : 20) + (this.fiatoScossa > 0 ? Math.sin(this.t * 60) * 2 : 0), y = o.y; this.g.globalAlpha = this.fiatoVis; this.cerchio(x, y, 7, 4, 'rgba(35,32,46,.75)'); this.cerchio(x, y, 7, 2, this.fiatoScossa > 0 || q < 0.22 ? '#f05838' : '#7cdc5c', q); this.g.globalAlpha = 1; }
  missione(W, H) {
    const G = this.G, m = G.ui.meta; if (!m || G.lotta.attiva || G.boss.attivo || G.eroe.mira > 0.5) return; const E = G.eroe.pos, d = Math.hypot(m.x - E.x, m.z - E.z); if (d < 5) return; const o = G.proietta({ x: m.x, y: G.mondo.base(m.x, m.z) + 2.8, z: m.z }, this.o); let x = o.x, y = o.y; if (!o.ok || x < 14 || x > W - 14 || y < 22 || y > H * 0.8) return; y += Math.sin(this.t * 3) * 2; for (let i = 0; i <= 5; i++) { const w = i < 3 ? i * 2 + 1 : (5 - i) * 2 + 1; this.r(x - w / 2 - 1, y + i - 1, w + 2, 3, '#23202e'); } for (let i = 0; i <= 5; i++) { const w = i < 3 ? i * 2 + 1 : (5 - i) * 2 + 1; this.r(x - w / 2, y + i, w, 1, i < 2 ? '#fff0a0' : '#ffb830'); }
  }
  // --- il momento buono: un anello che si stringe sul bersaglio ---
  gara(dt) {
    const G = this.G; for (const q of [G.ui.gara, this.scia]) {
      if (!q) continue; const o = G.proietta(q.D.centro, this.o); if (!o.ok) continue; const x = o.x, y = o.y, R0 = 17, col = q.tipo === 'sintonia' ? ['#ffd040', '#fff4b0'] : ['#48b8f0', '#d0f4ff'], manca = q.ideale - q.t; if (q === this.scia) { q.vita -= dt; if (q.vita <= 0) { this.scia = null; continue; } const k = 1 - q.vita / 0.3; if (q.esito) { this.g.globalAlpha = 1 - k; this.cerchio(x, y, R0 + k * 22, 3, q.esito === 2 ? '#ffffff' : col[0]); this.g.globalAlpha = 1; } continue; }
      const buona = q.tipo === 'sintonia' ? 0.125 : 0.30, perf = q.tipo === 'sintonia' ? 0.055 : 0.15, dentro = Math.abs(manca) < buona; this.cerchio(x, y, R0, 5, 'rgba(35,32,46,.65)'); this.cerchio(x, y, R0, 3, Math.abs(manca) < perf ? '#ffffff' : col[0]); if (q.premuto === null) { const r = R0 + Math.max(-4, manca * 78); this.cerchio(x, y, r, 4, 'rgba(35,32,46,.55)'); this.cerchio(x, y, r, 2, dentro ? '#ffffff' : col[1]); } else { const r = R0 + Math.max(-6, q.premuto * -78); this.cerchio(x, y, r, 2, q.esito === 2 ? '#ffffff' : q.esito ? col[1] : '#a0a0a8'); }
    }
  }
}
export { SPECIE };
