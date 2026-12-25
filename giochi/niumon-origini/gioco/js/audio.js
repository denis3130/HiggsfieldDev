// I suoni della valle. Rumori e versi sono registrazioni vere, segnali e musiche sono suonati con strumenti campionati.
// I browser fanno partire l'audio solo dopo un tocco: prima si preparano i file, al primo tocco si accende tutto.
import { LUOGHI, suolo, altezza, dTorrente } from './mondo/mappa.js';
import { BASE } from './motore/comune.js';
const DIR = new URL('suoni/', BASE).href, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lisc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, caso = (a, b) => a + Math.random() * (b - a);
// segnali lunghi: per questi secondi la musica si fa da parte
const PESO = { evolve: 6, fanfara: 6, grado: 5, riposo: 4, vittoria: 3, preso: 3, missione: 2, livello: 2, luogo: 1, richiamo: 1 };
const TAPPE = { preso: 2.3, vittoria: 4.2, livello: 1.4, grado: 2.3, fanfara: 5.4, evolve: 4.0, missione: 1.6, riposo: 4.4, luogo: 3.0, richiamo: 1.6 };
const LOTTE = new Set(['lotta', 'grande', 'guardiano', 'titano', 'caccia']), SENZA_PAUSA = new Set([...LOTTE, 'finale', 'volo', 'ninna']), VOCI_MAX = 26, TENUTE = 3;
// quanto si sente ogni ambiente: q = quello che c'e' intorno all'eroe
const AMBIENTI = {
  bosco: (q) => q.giorno * (1 - q.pioggia * 0.7) * q.bosco, grilli: (q) => q.notte * (1 - q.pioggia) * (q.cerchio ? 0.3 : 0.8), grilli2: (q) => q.notte * (1 - q.pioggia) * (q.balze || q.cerchio ? 0 : 0.7),
  onde: (q) => q.acqua, rane: (q) => q.notte * q.acqua * 0.9, cascata: (q) => q.cascata, vento: (q) => Math.max(q.volo * 1.25, q.alto ? 0.9 : 0, q.balze ? 0.55 : 0, q.cerchio ? 0.7 : 0, q.pioggia * 0.5), brezza: (q) => 0.4 * (1 - q.pioggia) * (1 - q.bosco * 0.6), pioggia: (q) => q.pioggia, fuoco: (q) => q.fuoco,
};
export class Audio {
  constructor(G) { this.G = G; this.pronta = 'lotta'; this.ctx = null; this.I = null; this.nastri = {}; this.sfasa = {}; this.byte = new Map(); this.brani = new Map(); this.amb = {}; this.vm = 0.7; this.ve = 0.9; this.voluta = null; this.chiesta = null; this.gett = 0; this.vive = 0; this.quando = {}; this.ult = {}; this.q = { pioggia: 0 }; this.tA = 0; this.tV = 8; this.tC = 2; this.ultimoPosto = 'campo'; this.menu = false; this.pausaFino = 0; }
  // --- file ---
  async prepara() {
    const t = () => this.sblocca(); for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, t, { capture: true, passive: true });
    try { this.I = await (await fetch(DIR + 'indice.json')).json(); } catch { return; }
    await Promise.all(['rumori', 'segnali'].map(async (n) => { const b = await this.decodifica(await this.prendi(n)); if (!b) return; this.nastri[n] = b; const x = b.getChannelData(0), k = Math.min(x.length, b.sampleRate >> 1); let i = 0; while (i < k && Math.abs(x[i]) < 0.35) i++; this.sfasa[n] = i < k ? i / b.sampleRate - 0.1 : 0; }));   // il colpetto a 0,1 s dice di quanto il browser ha spostato il nastro
    this.prendi(this.primo || 'titolo');
  }
  prendi(n) { if (!this.byte.has(n)) this.byte.set(n, fetch(DIR + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => { this.byte.delete(n); return null; })); return this.byte.get(n); }
  decodifica(b) { if (!b) return Promise.resolve(null); const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = this.ctx || (this.off ||= O ? new O(1, 1, 44100) : null); if (!c) return Promise.resolve(null); return new Promise((ok) => { const p = c.decodeAudioData(b.slice(0), ok, () => ok(null)); p?.catch?.(() => ok(null)); }); }
  async brano(n) { const B = this.brani; if (B.has(n)) { const p = B.get(n); B.delete(n); B.set(n, p); return p; } const p = this.prendi(n).then((b) => this.decodifica(b)); B.set(n, p); for (const k of B.keys()) { if (B.size <= TENUTE) break; if (k !== n && k !== this.pronta && k !== this.ora?.nome) B.delete(k); } const r = await p; if (!r) B.delete(n); return r; }   // pochi brani aperti insieme: sul telefono la memoria conta
  // --- accensione ---
  sblocca() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (!this.ctx) {
      try { this.ctx = new A({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, g = (v, a) => { const n = c.createGain(); n.gain.value = v; n.connect(a); return n; };
      const L = c.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 6; L.ratio.value = 10; L.attack.value = 0.003; L.release.value = 0.16; L.connect(c.destination); this.tutto = g(1, L);
      this.gMus = g(this.curva(this.vm), this.tutto); this.fMus = c.createBiquadFilter(); this.fMus.type = 'lowpass'; this.fMus.frequency.value = 20000; this.fMus.connect(this.gMus); this.giu = g(1, this.fMus); this.gEff = g(this.curva(this.ve), this.tutto); this.gAmb = g(this.curva(this.ve), this.tutto); this.gAmb2 = g(1, this.gAmb);
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume?.().catch?.(() => {}); if (this.voluta && !this.ora && !this.pausaFino && !this.inArrivo) this.fai(this.voluta, 0.4);
  }
  curva(v) { return v <= 0 ? 0 : v ** 1.6 * 1.5; }
  dolce(p, v, t = 0.08) { p.setTargetAtTime(v, this.ctx.currentTime, t); }
  volumi(m, e) { this.vm = m; this.ve = e; if (!this.ctx) return; this.dolce(this.gMus.gain, this.curva(m)); this.dolce(this.gEff.gain, this.curva(e)); this.dolce(this.gAmb.gain, this.curva(e)); }
  zitto(si) { const c = this.ctx; if (!c) return; if (si) c.suspend?.().catch?.(() => {}); else c.resume?.().catch?.(() => {}); }
  smorza(si) { this.menu = si; if (!this.ctx) return; this.dolce(this.fMus.frequency, si ? 620 : 20000, 0.12); this.dolce(this.gAmb2.gain, si ? 0.35 : 1, 0.15); }
  // --- dove si sente un suono: piu' lontano e' dall'eroe, piu' e' piano e ovattato ---
  posto3(p) {
    const G = this.G, e = G.vista?.cam?.matrixWorld?.elements; if (!e || !p) return null; const E = G.eroe?.pos, dx = p.x - e[12], dz = p.z - e[14], dc = Math.hypot(dx, (p.y || 0) - e[13], dz) || 1, de = E && G.stato === 'gioca' ? Math.hypot(p.x - E.x, p.z - E.z) : dc, d = Math.min(dc, de);
    return { g: d > 70 ? 0 : 1 / (1 + (Math.max(0, d - 4) / 12) ** 2), pan: lim((dx * e[0] + dz * e[2]) / dc * lisc(0.5, 6, dc), -1, 1) * 0.75, f: d > 13 ? 16000 * Math.exp(-(d - 13) / 26) + 900 : 0 };
  }
  lancia(nastro, L, vol, tono, pos, dest = this.gEff) {
    const c = this.ctx, b = this.nastri[nastro]; if (!c || !b || !L || c.state !== 'running' || this.vive >= VOCI_MAX) return; let v = vol, P = null; if (pos) { P = pos.pan === undefined ? this.posto3(pos) : pos; if (P) v *= P.g; } if (v < 0.012) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = tono; g.gain.value = v; s.connect(g); let u = g; if (P?.f) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = P.f; u.connect(f); u = f; } if (P && c.createStereoPanner && Math.abs(P.pan) > 0.04) { const p = c.createStereoPanner(); p.pan.value = P.pan; u.connect(p); u = p; } u.connect(dest);
    this.vive++; s.onended = () => { this.vive--; s.disconnect(); g.disconnect(); if (u !== g) u.disconnect(); }; s.start(0, Math.max(0, L[0] + this.sfasa[nastro] - 0.004), L[1] + 0.03); s.volume = g; return s;
  }
  variante(k, V) { let i = Math.floor(Math.random() * V.length); if (V.length > 1 && i === this.ult[k]) i = (i + 1) % V.length; this.ult[k] = i; return V[i]; }
  // --- quello che chiama il gioco ---
  suona(nome, o = {}) {
    if (!this.I || !this.ctx) return; const t = this.ctx.currentTime; if (nome === 'fruscio') nome = 'fruscia'; if (t - (this.quando[nome] ?? -1) < 0.035) return; this.quando[nome] = t; const { pos, vol = 1, tono = 1 } = o, r = this.I.rumori[nome], s = this.I.segnali[nome];
    if (r) this.lancia('rumori', this.variante(nome, r), vol, tono * caso(0.96, 1.05), pos); else if (s) { if (TAPPE[nome] && vol > 0.7) this.squillo(nome, s[0], vol, tono, pos); else this.lancia('segnali', s[0], vol, tono, pos); }
  }
  // un motivetto alla volta: il piu' importante zittisce l'altro, il meno importante aspetta la prossima occasione
  squillo(nome, L, vol, tono, pos) { const t = this.ctx.currentTime, q = this.sq, peso = PESO[nome] || 1; if (q && q.fine > t + 0.4) { if (peso <= q.peso) return; q.g.gain.setTargetAtTime(0, t, 0.05); q.s.stop(t + 0.3); } const s = this.lancia('segnali', L, vol, tono, pos); if (!s) return; this.sq = { s, g: s.volume, peso, fine: t + TAPPE[nome] / tono }; this.abbassa(TAPPE[nome] / tono); }
  verso(id, pos, tono = 1, vol = 1) { const V = this.I?.versi[id]; if (V && this.ctx) this.lancia('rumori', this.variante('v' + id, V), vol, tono * caso(0.97, 1.03), pos); }
  passo(tipo, forza = 1, cavallo = false) { if (!this.I || !this.ctx) return; const k = cavallo && tipo !== 'acqua' ? (tipo === 'pietra' || tipo === 'legno' ? 'zoccoloduro' : 'zoccolo') : tipo, V = this.I.rumori[k]; if (V && this.vive < 18) this.lancia('rumori', this.variante(k, V), forza * caso(0.8, 1) * (cavallo ? 0.75 : 1), caso(0.93, 1.07)); }
  pioggia(q) { this.q.pioggia = q; }
  abbassa(sec) { const p = this.giu.gain, t = this.ctx.currentTime; if (this.giuFino > t + sec) return; this.giuFino = t + sec; p.cancelScheduledValues(t); p.setTargetAtTime(0.16, t, 0.05); p.setTargetAtTime(1, t + sec, 0.55); }
  // --- musica: un brano per posto, la notte il suo, le lotte sopra a tutto ---
  musica(nome = null, subito = false) { this.chiesta = nome; this.vuole(nome || this.posto(), subito ? 0.35 : LOTTE.has(nome) ? 0.45 : 1.5); }
  posto() { const G = this.G; if (G.stato !== 'gioca') return 'titolo'; if (G.boss?.attivo) return 'guardiano'; if (G.lotta?.attiva) return G.lotta.b?.n.grande ? 'grande' : 'lotta'; if (G.volo?.inAria) return 'volo'; const z = G.zona; if (z === 'cerchio') return G.s.storia.quiete ? 'titolo' : 'silenzio'; if (z) this.ultimoPosto = z; return G.mondo.cielo.notte ? 'notte' : this.ultimoPosto; }
  vuole(n, sf) { if (n === this.voluta) return; this.voluta = n; this.pausaFino = 0; this.sfuma(sf); this.gett++; this.inArrivo = false; if (n !== 'silenzio' && this.ctx) this.fai(n, LOTTE.has(n) ? 0.02 : 1.2); }
  sfuma(sec) { const o = this.ora; if (!o) return; this.ora = null; const t = this.ctx.currentTime, p = o.g.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + sec); o.s.stop(t + sec + 0.05); }
  async fai(n, entra) {
    const G = ++this.gett; this.inArrivo = true; while (!this.I) { await new Promise((r) => setTimeout(r, 200)); if (G !== this.gett) return; } const b = await this.brano(n), L = this.I.musiche[n]; if (G !== this.gett) return; this.inArrivo = false; if (!b || !L) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = b; s.loop = true; s.loopStart = L.da; s.loopEnd = L.a; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + entra); s.connect(g); g.connect(this.giu); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); this.ora = { nome: n, s, g, t0: t, fine: L.a + (L.a - L.da) }; if (n !== this.pronta) this.brano(this.pronta);
  }
  // --- a ogni fotogramma ---
  aggiorna(dt) {
    const c = this.ctx, G = this.G; if (!c || !this.I || c.state !== 'running') return; this.tA -= dt; if (this.tA > 0) return; this.tA = 0.25; const t = c.currentTime;
    if (this.chiesta === null) this.vuole(this.posto(), 2.2);
    // dopo due giri la musica dei posti tace un po' e lascia sentire la valle
    const o = this.ora; if (o && G.stato === 'gioca' && !SENZA_PAUSA.has(o.nome) && t - o.t0 > o.fine) { this.sfuma(6); this.pausaFino = t + caso(26, 42); } if (this.pausaFino && t > this.pausaFino && !this.ora) { this.pausaFino = 0; this.fai(this.voluta, 2.5); }
    this.ambienti(t); this.tC -= 0.25; if (this.tC < 0) this.canti();
    this.tV -= 0.25; if (this.tV < 0) { this.tV = caso(5, 12); if (G.stato === 'gioca' && !G.lotta.attiva && !G.boss.attivo && !this.menu) { const E = G.eroe.pos, l = G.selv.lista.filter((w) => w.pos && !w.nascosta && w.stato !== 'dorme' && w.stato !== 'preso' && Math.hypot(w.pos.x - E.x, w.pos.z - E.z) < 34); if (l.length) { const w = l[Math.floor(Math.random() * l.length)]; this.verso(w.id, w.pos, 1, 0.6); } } }
  }
  intorno() {
    const G = this.G, q = this.q, E = G.stato === 'gioca' ? G.eroe.pos : G.vista.cam.position, h = G.stato === 'gioca' ? G.s.ora : G.oraTitolo ?? 17.2, z = G.zona; q.giorno = lisc(5.2, 7, h) * (1 - lisc(18.6, 20.2, h)); q.notte = 1 - lisc(5, 6.4, h) * (1 - lisc(19, 20.6, h)); const s = Math.abs(E.x) < 199 && Math.abs(E.z) < 199 ? suolo(E.x, E.z) : null, L = LUOGHI.lago;
    q.bosco = s ? s.bosco : 0; q.balze = z === 'balze'; q.alto = z === 'altopiano'; q.cerchio = z === 'cerchio' && !G.s.storia.quiete; q.acqua = lisc(62, 38, Math.hypot(E.x - L.x, E.z - L.z)); q.fuoco = 1 / (1 + (Math.hypot(E.x, E.z - 141) / 6.5) ** 2); if (q.fuoco < 0.04) q.fuoco = 0;
    const V = G.volo, su = q.su = V?.inAria ? lisc(6, 60, E.y - (s ? Math.max(0, altezza(E.x, E.z)) : 0)) : 0; q.volo = V?.inAria ? lisc(7, 34, V.vel + V.spinta) : 0; q.cascata = lisc(52, 7, Math.hypot(dTorrente(E.x, E.z), su * 40)); if (su > 0) { const m = 1 - 0.85 * su; q.bosco *= m; q.acqua *= m; q.fuoco *= m; }
  }
  ambienti(t) {
    const G = this.G, q = this.q; this.intorno(); const piano = G.boss?.attivo ? 0.25 : G.lotta?.attiva ? 0.45 : 1; for (const [n, f] of Object.entries(AMBIENTI)) { const v = f(q) * piano; let a = this.amb[n]; if (!a) { if (v < 0.02) continue; a = this.amb[n] = { v: 0 }; this.prendi('a_' + n).then((b) => this.decodifica(b)).then((b) => { this.byte.delete('a_' + n); if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), l = this.I.ambienti[n]; s.buffer = b; s.loop = true; s.loopStart = l.da; s.loopEnd = l.a; g.gain.value = 0; s.connect(g); g.connect(this.gAmb2); s.start(0, caso(l.da, l.a)); a.s = s; a.g = g; }); } if (!a.g) continue; if (Math.abs(v - a.v) > 0.008) { a.v = v; a.g.gain.setTargetAtTime(v, t, 0.6); a.muto = v < 0.01 ? t : 0; } if (a.v < 0.01 && a.muto && t - a.muto > 25) { a.s.stop(); a.s.disconnect(); a.g.disconnect(); delete this.amb[n]; } }
  }
  // un uccello qua e uno la' di giorno, il gufo la notte
  canti() {
    const G = this.G, q = this.q; this.tC = q.notte > 0.7 ? caso(14, 34) : caso(1.4, 5.5); if (G.boss?.attivo || q.pioggia > 0.4 || !this.I) return; const v = (q.balze ? 0.25 : q.alto ? 0.4 : q.cerchio ? 0 : 0.75 + q.bosco * 0.25) * (G.lotta?.attiva ? 0.4 : 1) * (1 - 0.8 * (q.su || 0)), P = { g: 1, pan: caso(-0.85, 0.85), f: caso(3500, 14000) };
    if (q.giorno > 0.4) this.lancia('rumori', this.variante('canto', this.I.rumori.canto), v * caso(0.25, 1), caso(0.9, 1.08), P, this.gAmb2); else if (q.notte > 0.7 && q.bosco + (G.zona === 'prato') > 0.3) this.lancia('rumori', this.I.rumori.gufo[0], v * caso(0.4, 0.9), caso(0.92, 1.04), P, this.gAmb2);
  }
  crediti() { const r = this.I?.crediti || []; return `<p>Creature, mondo, storia e musiche sono originali, fatti per questo gioco.</p><p>Strumenti delle musiche: Fluid R3 GM di Frank Wen (licenza MIT).</p><p>Caratteri: Mochiy Pop One di FONTDASU e M PLUS Rounded 1c di The M+ FONTS Project (SIL Open Font License 1.1). Grafica 3D: three.js (licenza MIT).</p><p>Rumori e versi: registrazioni di pubblico dominio (CC0) di Freesound, dall’archivio FSD50K di Fonseca e altri (CC BY 4.0).</p><p class="lista">${r.map(([t, a]) => `${t} · ${a}`).join('<br>')}</p>`; }
}
