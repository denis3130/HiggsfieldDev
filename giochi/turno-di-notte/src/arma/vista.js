// Quello che si vede delle proprie mani: arma, braccia, inerzia, passi, mira, rinculo, clip (ricarica, cambio, coltello, numero con la pistola), vampata.
// Spazio della telecamera dell'arma: x destra, y su, -z avanti, metri. `aggiorna` fa avanzare il tempo; `sottoscatto` rimette tutto in posa a un istante in mezzo al fotogramma (sfocatura di movimento vera).
import * as THREE from '../../lib/three/three.module.js';
import { caricaModello } from '../render/modello.js';
import { caricaBraccia, PosaDita, specchiaMatrice, DITA } from './braccia.js';
import { Curva, Molla, liscio, liscissimo, limita, tra, smorza, mescolaMatrici } from './curve.js';
import { ARMI } from './armi.js';
import { Vampata } from './vampata.js';
import { materialeLente } from './lente.js';
import { TEMPO, chirurgico } from './chirurgia.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4(), UNO = V(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ');
const v1 = V(), v2 = V(), q1 = Q(), m1 = M(), m2 = M(), m3 = M();
export const matrice = (p, r = [0, 0, 0], out = M()) => out.compose(v1.set(...p), q1.setFromEuler(E.set(r[0], r[1], r[2])), UNO); // r = [su, sinistra, rollio antiorario]
const daPosa = p => M().compose(V(...p.p), Q().set(...p.q), V(1, 1, 1));

const SOTTO = matrice([-.24, -.60, -.16], [.9, -.35, .55]); // la sinistra che lascia la pistola per la sbarra della barella

// parametri continui sommati alla posa: si tengono i valori del fotogramma prima per la sfocatura
const N = 15, [TRX, TRY, TRZ, RX, RY, RZ, MIRA, CORSA, GIU, CARR, CANE, GRIL, TCLIP, SPARO, FASE] = Array(N).keys();

export class Vista {
  static async carica({ motore, dir = '../assets/', dati = '../dati/', armi = ['pistola'], luci = null }) {
    const json = f => fetch(dati + f).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return r.json(); });
    const [pose, B] = await Promise.all([json('pose.json'), caricaBraccia(dir + 'braccia/braccio.json')]);
    const v = new Vista(motore, B, pose, dir); v.luci = luci; B.mondo = B.materiali.map(m => m.clone()); if (luci) for (const m of B.materiali) luci.mobile(m, { arma: true }); await Promise.all([...armi.map(id => v.prepara(id)), v.preparaColtello()]); return v;
  }
  // le altre armi arrivano mentre si gioca gia': nella prima ondata c'e' solo la pistola. Ognuna si prepara nella scheda video prima di servire
  async resto() { for (const id of Object.keys(ARMI)) if (!this.armi[id]) { const a = await this.prepara(id), g = a.gruppo, casa = g.parent; casa?.remove(g); g.visible = true; try { await this.motore.renderer.compileAsync(g, this.motore.cameraArma, this.scena); } catch { /* si compila al primo uso */ } casa?.add(g); g.visible = a.id === this.id; } }  // fuori dalla scena mentre si prepara: se no si vede per un attimo
  constructor(motore, braccia, pose, dir) {
    this.motore = motore; this.dir = dir; this.scena = motore.scenaArma; this.B = braccia; this.scena.add(braccia.destra.gruppo, braccia.sinistra.gruppo);
    this.dita = Object.fromEntries(Object.entries(pose).map(([n, p]) => [n, new PosaDita(p.dita)])); this.mani = Object.fromEntries(Object.entries(pose).filter(([, p]) => p.p).map(([n, p]) => [n, n.includes('_s') ? specchiaMatrice(daPosa(p), M()) : daPosa(p)])); // le pose della sinistra sono scritte come se fosse una destra sull'arma specchiata
    for (const [n, p] of Object.entries(this.dita)) if (n.endsWith('_d')) this.dita[n + '_tira'] = fletti(p, { indice2: .16, indice3: .12 });
    this.armi = {}; this.id = null; this.x = new Float32Array(N); this.prima = new Float32Array(N); this.ora = new Float32Array(N);
    this.inerzia = new Molla(3.6, .62, 3); this.colpoT = new Molla(8.5, .52, 3); this.colpoR = new Molla(6.8, .46, 3); this.peso = new Molla(2.6, .5, 2); this.tempo = 0; this.passo = 0; this.clip = null; this.tClip = 0; this.fatti = new Set(); this.uscite = [];
    this.G = M(); this.G0 = M(); this.D = M(); this.S = M(); this.Ds = new PosaDita(); this.Ss = new PosaDita(); this.K = M(); this.vampata = new Vampata(this.scena); this.sparoT = 9; this.bloccato = false; this.vuota = false; this.fase = null; this.caso = 1;
    this.e = { arma: this.G, destra: this.D, sinistra: this.S, ditaD: this.Ds, ditaS: this.Ss, libera: false, carrello: 0, cane: 1, grilletto: 0, caric: null, caric2: null, cart: null, elevatore: 0, lama: null, spallaD: V(), versoD: V(), spallaS: V(), versoS: V(), pesoD: 0, pesoS: 0 };
  }
  async prepara(id) {
    const def = ARMI[id], mod = await caricaModello(`${this.dir}armi/${def.file || id}.json`), g = new THREE.Group(); if (this.luci) for (const m of mod.materiali) this.luci.mobile(m, { arma: true }); g.matrixAutoUpdate = false; g.visible = false; g.name = 'arma_' + id; const pezzi = {};
    const potenza = def.inciso ? mod.materiali.filter(m => m.name === (def.file || id)).map(m => chirurgico(m, def.inciso)) : [];
    if (def.luce) for (const m of mod.materiali) { m.color.multiplyScalar(def.luce.colore); m.metalness *= def.luce.metallo; m.aoMapIntensity = def.luce.ombre; } // plastica nera: al buio deve restare leggibile, non una sagoma
    const P = mod.punti || {}, lente = P.ottica ? materialeLente(P) : null;
    for (const o of [...mod.gruppo.children]) { if (!o.isMesh) continue; const vetro = lente && o.material.name === 'lente'; if (vetro) o.material = lente; o.castShadow = o.receiveShadow = !vetro; o.frustumCulled = false; const n = o.name; (pezzi[n] ||= new THREE.Group()).add(o); }
    for (const [n, p] of Object.entries(pezzi)) { p.name = n; p.matrixAutoUpdate = false; g.add(p); }
    if (pezzi.caricatore) { const c = pezzi.caricatore.clone(); c.name = 'caricatore2'; c.visible = false; pezzi.caricatore2 = c; g.add(c); }
    const a = { id, def, potenza, gruppo: g, pezzi, punti: P, corse: P.corse || {} }; this.scena.add(g); a.anca = matrice(def.anca.p, def.anca.r); a.corsa = matrice(def.corsa.p, def.corsa.r); a.giu = matrice(def.giu.p, def.giu.r);
    // in mira: le due tacche sull'asse della vista
    const mr = V(...(P.mirino_dietro || [0, .08, 0])), mf = V(...(P.mirino_davanti || [0, .08, -.15])); mr.y += def.mira.alza || 0; /* occhio piu' alto della tacca: si vede la canna in fuga */ const d = v1.subVectors(mf, mr).normalize(), su = Math.asin(d.y), lat = Math.atan2(-d.x, -d.z); a.mira = matrice([0, 0, 0], [-su, -lat, 0]); const o = mr.clone().applyMatrix4(a.mira); a.mira.setPosition(-o.x, -o.y - (def.mira.sotto || 0), -def.mira.distanza - o.z);
    a.destra = this.mani[def.destra] || M(); a.sinistra = this.mani[def.sinistra] || M(); a.bocca = V(...(P.bocca || [0, .06, -.2])); a.espelle = V(...(P.espulsione || [0, .06, -.05])); this.armi[id] = a; return a;
  }
  // la lama e' una sola e vale per tutte le armi: sta nella sinistra
  async preparaColtello() { const mod = await caricaModello(`${this.dir}armi/coltello.json`), g = this.lama = new THREE.Group(); if (this.luci) for (const m of mod.materiali) this.luci.mobile(m, { arma: true }); g.name = 'coltello'; g.matrixAutoUpdate = false; g.visible = false; for (const o of [...mod.gruppo.children]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); } this.scena.add(g); }
  // quanto e' indietro la pompa dopo un colpo
  corsaPompa(s) { const { da, indietro: a, ferma: f, avanti: b } = this.arma.def.pompa; s -= da; return s < 0 ? 0 : s < a ? liscio(s / a) : s < a + f ? 1 : 1 - liscio((s - a - f) / b); }
  pompata(e) { const c = e.carrello; e.arma.multiply(matrice([-.002 * c, -.007 * c, .012 * c], [.050 * c, .018 * c, -.050 * c], m3)); }
  impugna(id, subito = false) { if (this.id && !subito) { this.prossima = id; return; } this.id = id; for (const a of Object.values(this.armi)) a.gruppo.visible = a.id === id; this.vuota = false; }
  potenzia(id, si) { for (const u of this.armi[id]?.potenza || []) u.value = si ? 1 : 0; }
  get arma() { return this.armi[this.id]; }

  // ---- clip ----
  avvia(nome, opz = {}) {
    const def = this.arma.def.clip?.[nome]; if (!def) return false; this.clip = def(this, { ...opz, arma: this.arma }); this.clip.nome = nome; this.clip.durata = opz.durata || this.clip.durata; this.clip.k = 0; this.clip.esce = false; this.tClip = this.ora[TCLIP] = this.prima[TCLIP] = opz.da || 0; this.fatti.clear(); return true;
  }
  ferma(in_ = .18) { if (this.clip && !this.clip.esce) { this.clip.esce = true; this.clip.uscita = in_; } }

  // ---- tempo ----  s: { mira 0..1, corre, vel, aTerra, dyaw, dpitch (radianti nel fotogramma), colpi }
  aggiorna(dt, s = {}) {
    const a = this.arma; if (!a) return; const x = this.ora; this.prima.set(x); this.dt = dt; this.tempo += dt; TEMPO.value = this.tempo; const d = a.def, vel = s.vel || 0, mira = s.mira || 0;
    this.passo += vel * dt / (s.corre ? 1.18 : .78) * Math.PI; x[MIRA] = mira; x[CORSA] = smorza(x[CORSA], s.corre && !this.clip ? 1 : 0, s.corre ? 9 : 13, dt); x[GIU] = limita(x[GIU] + dt * (this.prossima || this.posata ? 1 / .15 : -1 / (a.def.prende || .28)), 0, 1);
    if (this.prossima && x[GIU] >= 1 && this.armi[this.prossima]) { const id = this.prossima; this.prossima = null; this.impugna(id, true); this.clip = null; if (this.avvia('prende')) x[GIU] = this.prima[GIU] = 0; }
    // inerzia: l'arma resta indietro rispetto allo sguardo
    const f = 1 / Math.max(dt, .004), r = 1 - .72 * mira; this.inerzia.avanza(dt, [limita(-(s.dpitch || 0) * f * .020, -.075, .075) * r, limita(-(s.dyaw || 0) * f * .022, -.10, .10) * r, limita((s.dyaw || 0) * f * .016, -.09, .09) * r]);
    if (s.aTerra === false && this.terra) this.peso.colpo(-.10, .25); if (s.aTerra && this.terra === false) this.peso.colpo(-.42 * limita(s.caduta || 1, .3, 1.6), -.5); this.terra = s.aTerra !== false; this.peso.avanza(dt); this.colpoT.avanza(dt); this.colpoR.avanza(dt);
    const w = limita(vel / 3.2, 0, 1.6), c = x[CORSA], p = this.passo, k = (1 - .86 * mira) * w * (this.clip?.fermo ? .35 : 1), t = this.tempo, o = (1 - .75 * mira);
    this.ampiezza = smorza(this.ampiezza || 0, k, 8, dt); const A = this.ampiezza, I = this.inerzia.x, T = this.colpoT.x, R = this.colpoR.x, W = this.peso.x;
    x[TRX] = A * (.0048 + .020 * c) * Math.sin(p) + .0011 * o * Math.sin(t * .83 + 1) + I[1] * .10 + T[0]; x[TRY] = A * (.0042 + .012 * c) * Math.cos(2 * p + .4) - A * .003 + .0019 * o * Math.sin(t * 1.72) + W[0] * .055 - I[0] * .06 + T[1]; x[TRZ] = A * .003 * Math.sin(2 * p) + T[2] + .001 * o * Math.sin(t * 1.72 + .8);
    x[RX] = A * (.006 + .05 * c) * Math.sin(2 * p + 1.1) + .0032 * o * Math.sin(t * 1.72 - .5) + I[0] + W[1] * .05 + R[0]; x[RY] = A * (.008 + .07 * c) * Math.sin(p + .3) + .0026 * o * Math.sin(t * .83 + .4) + I[1] + R[1]; x[RZ] = A * (.013 + .09 * c) * Math.sin(p - .5) + I[2] + .003 * o * Math.sin(t * .61) + R[2];
    if (d.pompa && !this.vuota && !this.clip?.fermo) for (const [q, ...u] of [[d.pompa.da, 'suono', 'pompa'], [d.pompa.da + d.pompa.indietro * .9, 'bossolo']]) if (this.sparoT < q && this.sparoT + dt >= q) this.uscite.push(u);
    this.sparoT += dt; x[SPARO] = this.sparoT; x[FASE] = t;
    if (this.clip) { const cl = this.clip; this.tClip += dt * (cl.ritmo || 1); x[TCLIP] = this.tClip; cl.k = cl.esce ? cl.k - dt / cl.uscita : Math.min(1, cl.k + dt / (cl.entra || .12)); for (const [q, n, dati] of cl.eventi || []) if (this.tClip >= q && !this.fatti.has(n + q)) { this.fatti.add(n + q); this.uscite.push([n, dati]); } if (this.tClip >= cl.durata && !cl.esce) { if (cl.finisce) this.clip = null; else this.ferma(cl.uscita || .15); } if (cl.esce && cl.k <= 0) this.clip = null; }
    this.tieni = smorza(this.tieni || 0, s.spara ? 1 : 0, s.spara ? 40 : 18, dt); this.vampata.avanza(dt); this.calcola(1);
  }
  sottoscatto(i, n) { this.calcola((i + 1) / n * .45 + .55); } // otturatore aperto per il 45% del fotogramma

  spara({ vuota = false } = {}) {
    const d = this.arma.def.rinculo, c = () => Math.random() * 2 - 1, k = 1 - .35 * this.ora[MIRA]; this.sparoT = 0; this.vuota = vuota; this.ora[SPARO] = 0; this.prima[SPARO] = 0;
    this.colpoT.colpo(c() * d.t * .10 * k, d.t * .10 * k, d.t * k); this.colpoR.colpo(d.r * k, c() * d.r * .22 * k, c() * d.r * .38 * k); this.vampata.accendi(this.arma.def.vampata, k);
  }

  // ---- posa a un istante: alfa 0 = fotogramma prima, 1 = adesso ----
  calcola(alfa) {
    const a = this.arma; if (!a) return; const { x, prima: p, ora: o, e } = this; for (let i = 0; i < N; i++) x[i] = p[i] + (o[i] - p[i]) * alfa; x[SPARO] = Math.max(0, o[SPARO] - this.dt * (1 - alfa)); const d = a.def;
    // base: fianco -> mira -> corsa -> giu'
    const mira = liscio(x[MIRA]), corsa = liscio(x[CORSA]), giu = liscio(x[GIU]); mescolaMatrici(a.anca, a.mira, mira, this.G0, v2.set(0, -.012, .01)); if (corsa > 0) mescolaMatrici(this.G0, a.corsa, corsa, this.G0); if (giu > 0) mescolaMatrici(this.G0, a.giu, giu, this.G0);
    this.G.copy(this.G0); e.ditaD.copia(this.dita[d.destra]); if (this.tieni > .01) e.ditaD.mescola(this.dita[d.destra], this.dita[d.destra + '_tira'], this.tieni); e.ditaS.copia(this.dita[d.sinistra]); e.libera = false; e.caric = e.caric2 = e.cart = e.lama = null; e.elevatore = 0; e.pesoD = e.pesoS = 0;
    // pezzi che si muovono a ogni colpo
    const s = x[SPARO], ciclo = d.ciclo || .08; e.carrello = d.pompa ? this.vuota ? 0 : this.corsaPompa(s) : this.vuota && d.fermoAperto !== false ? Math.min(1, s / .018) : s < .016 ? s / .016 : s < .024 ? 1 : s < ciclo ? 1 - liscio((s - .024) / (ciclo - .024)) : 0; e.cane = s < .012 ? 0 : Math.min(1, e.carrello * 1.6 + (s > .03 ? 1 : 0)); e.grilletto = Math.max(this.tieni, s < .05 ? 1 : 0);
    if (d.pompa && e.carrello > 0) this.pompata(e); m1.multiplyMatrices(this.G, a.destra); this.D.copy(m1); this.sulPosto(a, e, this.S); const sbarra = liscio(this.sbarra || 0); let staccaS = Math.max(corsa * (d.corsa.unaMano ? 1 : 0), sbarra);
    if (staccaS > 0) { this.fuoriSinistra(m3, x[FASE]); if (sbarra > 0) mescolaMatrici(m3, SOTTO, sbarra, m3); mescolaMatrici(this.S, m3, staccaS, this.S, v2.set(-.03, -.04, .02)); e.ditaS.mescola(this.dita[d.sinistra], this.dita.riposo_s || this.dita[d.sinistra], staccaS); }
    const cl = this.clip; if (cl) { const k = liscio(cl.k); cl.posa(x[TCLIP], e, k, this); if (!e.libera) { this.D.multiplyMatrices(this.G, e.prende || a.destra); if (!e.staccata) this.sulPosto(a, e, this.S); } e.prende = null; e.staccata = false; }
    // strato comune: inerzia, passi, respiro, rinculo; si gira attorno a un punto vicino al petto
    matrice([x[TRX], x[TRY], x[TRZ]], [x[RX], x[RY], x[RZ]], m1); const px = .06, py = -.16, pz = -.12; m2.makeTranslation(px, py, pz); m1.premultiply(m2).multiply(m2.makeTranslation(-px, -py, -pz)); this.G.premultiply(m1); this.D.premultiply(m1); this.S.premultiply(m1); if (e.caric) e.caric.matrice.premultiply(m1); if (e.caric2) e.caric2.matrice.premultiply(m1); if (e.lama) { e.lama.matrice.premultiply(m1); this.lama.matrix.copy(e.lama.matrice); this.lama.updateMatrixWorld(true); } this.lama.visible = !!e.lama?.visibile;
    // braccia
    const R = this.B.destra, L = this.B.sinistra; gomito(R, e.spallaD, e.versoD, e.pesoD, .20, d.gomitoD); gomito(L, e.spallaS, e.versoS, e.pesoS, -.20, d.gomitoS); R.posa(this.D, this.Ds); L.gruppo.visible = sbarra < .97 && this.S.elements[13] > -.62 && this.S.elements[14] < .1; if (L.gruppo.visible) L.posa(this.S, this.Ss);
    // arma e pezzi
    a.gruppo.matrix.copy(this.G); const z = a.pezzi, c = a.corse;
    if (z.carrello && c.carrello) z.carrello.matrix.makeTranslation(c.carrello[0] * e.carrello, c.carrello[1] * e.carrello, c.carrello[2] * e.carrello);
    if (z.canna && c.carrello) matrice([0, -.0012 * e.carrello, .003 * Math.min(1, e.carrello * 3)], [.030 * Math.min(1, e.carrello * 3), 0, 0], z.canna.matrix);
    if (z.cane && c.cane_perno) perno(z.cane.matrix, c.cane_perno, -(c.cane_gradi || 45) * Math.PI / 180 * e.cane); if (z.grilletto && c.grilletto_perno) perno(z.grilletto.matrix, c.grilletto_perno, -(c.grilletto_gradi || 15) * Math.PI / 180 * e.grilletto);
    if (z.caricatore) { const inv = m2.copy(this.G).invert(); for (const [n, k] of [['caricatore', e.caric], ['caricatore2', e.caric2]]) { const g = z[n]; if (!g) continue; g.visible = k ? k.visibile : n === 'caricatore'; if (k) g.matrix.multiplyMatrices(inv, k.matrice); else g.matrix.identity(); } }
    if (z.elevatore && c.elevatore_perno) perno(z.elevatore.matrix, c.elevatore_perno, (c.elevatore_gradi || 10) * Math.PI / 180 * e.elevatore); if (z.cartuccia) { z.cartuccia.visible = !!e.cart; if (e.cart) z.cartuccia.matrix.copy(e.cart); }
    d.pezzi?.(z, e, x, c); a.gruppo.updateMatrixWorld(true); this.vampata.posa(v1.copy(a.bocca).applyMatrix4(this.G), this.G);
  }
  // la sinistra al suo posto sull'arma; sulla pompa segue l'astina
  sulPosto(a, e, out) { out.copy(this.G); if (a.def.pompa && e.carrello) { const c = a.corse.carrello, k = e.carrello; out.multiply(m3.makeTranslation(c[0] * k, c[1] * k, c[2] * k)); } return out.multiply(a.sinistra); }
  // mano sinistra che va e viene mentre si corre con la pistola
  fuoriSinistra(out, t) { const p = this.passo; return matrice([-.20 + .03 * Math.sin(p), -.30 + .10 * Math.max(0, Math.sin(p + .6)), -.16 - .12 * Math.sin(p + .4)], [.9 + .35 * Math.sin(p + .5), -.35, .55], out); }
  // da spazio dell'arma a spazio della telecamera del mondo (campi visivi diversi, stesso punto sullo schermo)
  nelMondo(p, out = V()) { const { camera: c, cameraArma: b } = this.motore, k = Math.tan(c.fov * Math.PI / 360) / Math.tan(b.fov * Math.PI / 360); return out.set(p.x * k, p.y * k, p.z).applyMatrix4(c.matrixWorld); }
  boccaMondo(out) { return this.nelMondo(v2.copy(this.arma.bocca).applyMatrix4(this.G), out); }
  espulsioneMondo(out) { return this.nelMondo(v2.copy(this.arma.espelle).applyMatrix4(this.G), out); }
}

function gomito(b, spalla, verso2, peso, sx, verso = [.55, -1, .15]) { b.spalla.set(sx, -.25, .10); const s = Math.sign(sx); b.verso.set(s * verso[0], verso[1], verso[2]).normalize(); if (peso > 0) { b.spalla.lerp(spalla, peso); b.verso.lerp(v2.copy(verso2).normalize(), peso).normalize(); } }
function perno(m, p, a) { const c = Math.cos(a), s = Math.sin(a), [, y, z] = p; m.set(1, 0, 0, 0, 0, c, -s, y - c * y + s * z, 0, s, c, z - s * y - c * z, 0, 0, 0, 1); }
export function fletti(p, gradi) { const o = new PosaDita(p.v), q = Q(), r = Q(), X = V(1, 0, 0); for (const [n, a] of Object.entries(gradi)) { const i = DITA.indexOf(n) * 4; q.fromArray(o.v, i).multiply(r.setFromAxisAngle(X, -a)).toArray(o.v, i); } return o; }
