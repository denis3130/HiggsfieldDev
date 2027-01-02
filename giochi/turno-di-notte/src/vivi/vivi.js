// Le persone vive in scena: i colleghi, gli amici in rete. Usano il motore della folla (src/zombie/orda.js): passi legati alla strada, piedi piantati, sussulti, fisica di chi cade.
// Qui si aggiunge quello che fa una persona: il bacino va dove cammina e il busto si gira dove mira, due mani sull'arma, la ricarica, la barella da spingere, chi soccorre in ginocchio, chi è a terra e spara seduto.
//   const vivi = await Vivi.carica({ dir: 'assets/', prese, materiale: m => luci.mobile(m), corpi: [...] }); scena.add(vivi.gruppo); vivi.collisione = …
//   a ogni fotogramma: vivi.aggiorna(dt, persone, camera)   (persone = P.squadra senza chi guarda) · eventi: spara(id, arma), ferito(id, da)
import * as THREE from '../../lib/three/three.module.js';
import { quota } from '../mondo/quota.js';
import { CONFIG } from '../logica/config.js';
import { leggiClip } from '../zombie/clip.js';
import { Attore, Corpo, Orda } from '../zombie/orda.js';
import { asse, prodotto, ruota, vettore } from '../zombie/scheletro.js';
import { ArmiMondo } from './armi.js';
import { Arti, ternaMano } from './arti.js';

const V3 = (...a) => new THREE.Vector3(...a), Q4 = () => new THREE.Quaternion(), G = Math.PI / 180, EU = new THREE.Euler();
const giri = (su, sx, rollio = 0, out = Q4()) => out.setFromEuler(EU.set(su * G, sx * G, rollio * G, 'YXZ'));
const PIENA = new THREE.Matrix4(), VISTA = new THREE.Frustum(), PALLA = new THREE.Sphere(V3(), 1.35), V = new Float32Array(6), Q = new Float32Array(12);
const stringi = (v, a, b) => v < a ? a : v > b ? b : v, liscio = u => { u = stringi(u, 0, 1); return u * u * (3 - 2 * u); }, angolo = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), va = (x, a, T, r) => x + (a - x) * (1 - Math.exp(-T * r));

// Come si tiene ogni arma: posto e giro rispetto agli occhi (x destra, y su, z indietro; gradi: su, a sinistra, rollio). `petto`: di quanto il busto sta di traverso. `rinculo`: metri indietro, gradi in su.
const posa = ([p, r]) => ({ p: V3(...p), q: giri(...r) });
const TENUTE = {
  pistola: { petto: -.10, mira: [[.01, -.088, -.415], [0, 0, 0]], pronta: [[.015, -.335, -.290], [-26, 7, 0]], corsa: null, una: [[.115, -.105, -.455], [0, 0, 4]], ricarica: [[.030, -.215, -.300], [16, 12, -20]], rinculo: [.040, 7] },
  mitra: { petto: -.50, mira: [[.050, -.212, -.215], [0, 0, 2]], pronta: [[.065, -.375, -.205], [-33, 15, 4]], corsa: [[.085, -.430, -.215], [34, 58, 14]], ricarica: [[.055, -.300, -.235], [20, 16, -24]], rinculo: [.016, 1.2] },
  fucile: { petto: -.52, mira: [[.050, -.178, -.225], [0, 0, 2]], pronta: [[.065, -.345, -.215], [-33, 15, 4]], corsa: [[.085, -.410, -.220], [36, 58, 14]], ricarica: [[.055, -.280, -.240], [20, 16, -24]], rinculo: [.018, 1.3] },
  pompa: { petto: -.58, mira: [[.050, -.088, -.235], [0, 0, 2]], pronta: [[.070, -.270, -.215], [-35, 17, 4]], corsa: [[.090, -.340, -.225], [38, 56, 14]], ricarica: [[.055, -.235, -.235], [14, 14, -42]], rinculo: [.060, 7] },
};
for (const t of Object.values(TENUTE)) for (const n of ['mira', 'pronta', 'corsa', 'una', 'ricarica']) if (t[n]) t[n] = posa(t[n]);
const BASSA = posa([[.17, -.60, -.14], [-58, 10, 0]]), IN_GREMBO = posa([[.13, -.40, -.30], [-16, 14, 6]]), A_TERRA = posa([[.105, -.10, -.445], [0, 0, 4]]);

// Mani che non stanno sull'arma: dita chiuse su una sbarra, mano aperta e appoggiata, mano che cerca in tasca.
const DITA_SBARRA = [[[.42, -.72, .55], [.80, -.30, -.40]], [[.42, -.91, .04], [-.72, -.69, .02]], [[.40, -.92, 0], [-.76, -.65, 0]], [[.38, -.92, -.03], [-.78, -.63, -.02]], [[.36, -.93, -.07], [-.78, -.62, -.05]]];
const DITA_PIATTE = [[[.62, -.18, .76], [.86, -.22, .46]], [[.97, -.20, .12], [.90, -.43, .05]], [[.98, -.20, .02], [.90, -.43, 0]], [[.97, -.21, -.10], [.89, -.45, -.05]], [[.94, -.22, -.24], [.86, -.48, -.14]]];
export const MANIGLIA = { x: .205, y: .985, dietro: -1.065, davanti: 1.065 };   // dove si afferra la barella, nel suo riferimento
const PASSI = { avanti: .30, svelto: 1.80, corsa: 3.25 };                // m/s a cui si passa a quel movimento

const presa = () => ({ p: V3(), q: Q4(), dita: null });
const C = V3(), O = V3(), v1 = V3(), v2 = V3(), v3 = V3(), qA = Q4(), qW = Q4(), qL = Q4(), q1 = Q4(), pW = V3(), pL = V3(), pP = V3(), qP = Q4(), tD = presa(), tS = presa(), tA = presa(), tB = presa(), MANO = presa(), POLO = V3();

// presa a metà strada tra due
function misto(a, b, k, out) { out.p.lerpVectors(a.p, b.p, k); out.q.slerpQuaternions(a.q, b.q, k); const A = a.dita, D = b.dita; out.dita = k <= 0 || !D ? A : k >= 1 || !A ? D : A.map((x, i) => x.map((y, j) => y.map((n, l) => n + (D[i][j][l] - n) * k))); return out; }

export class Vivi extends Orda {
  static async carica({ dir = 'assets/', qualita = 'alta', corpi = ['barelliere', 'dottoressa', 'medico1'], materiale = null, prese }) {
    const clip = leggiClip(`${dir}clip/vivi.json`), [c, letti, armi] = await Promise.all([clip, Promise.all(corpi.map(s => Corpo.carica(s, `${dir}vivi/`, materiale, clip, [[1, 1, 1]]).catch(e => { console.warn(`persona ${s}: ${e.message}`); return null; }))), ArmiMondo.carica(`${dir}armi/`, materiale)]);
    const o = new Vivi(c, letti.filter(Boolean), qualita); o.nomiOssa = c.ossa; o.attrezza(armi, prese); o.scalda(); return o;
  }

  constructor(clip, corpi, qualita) {
    super(clip, corpi, qualita); this.gruppo.name = 'vivi'; const { indice: i, W0 } = corpi[0].sch, { o: O } = this; this.ha[O.schiena] = 1; this.iDito = null; this.altri = new Map();
    // il davanti di busto e testa, nel riferimento dell'osso
    const davanti = b => { const v = V3(0, 0, 1).applyQuaternion(Q4().fromArray(W0, b * 4).invert()); return [v.x, v.y, v.z]; }; this.davanti = { busto: davanti(O.s2), testa: davanti(O.testa) }; O.anca = i['Bip01 R Thigh'];
  }

  attrezza(armi, prese) {
    this.armi = armi; for (const c of Object.values(this.corpi)) c.arti = new Arti(c.sch); this.prese = {};
    for (const [n, h] of Object.entries(prese)) { const f = V3(...h.f); this.prese[n] = { p: V3(...h.p).addScaledVector(f, h.l - .096), q: ternaMano(f, V3(...h.n)), dita: h.dita }; }
  }

  // un corpo in più, scaricato quando serve (chi entra in rete vede anche chi ospita)
  async aggiungi(sigla, { dir = 'assets/', materiale = null } = {}) { if (this.corpi[sigla]) return; const c = await Corpo.carica(sigla, `${dir}vivi/`, materiale, { ossa: this.nomiOssa }, [[1, 1, 1]]); c.arti = new Arti(c.sch); this.corpi[sigla] = c; }
  // un corpo che qui non c'è (sul telefono se ne caricano meno): uno dello stesso sesso, paziente per paziente
  simile(p) { const s = this.corpi, l = Object.values(s), di = c => CONFIG.zombie.corpi[c], v = l.filter(c => c.sigla.startsWith('paziente') === String(p.corpo).startsWith('paziente')), u = v.filter(c => di(c.sigla) === di(p.corpo)); return (u.length ? u : v.length ? v : l)[0]; }

  // ---- chi entra ----
  entra(p) {
    const c = this.corpi[p.corpo] ?? this.simile(p), a = c.liberi.pop() ?? new Attore(c), g = p.giocatore, giro = g.yaw + Math.PI;
    Object.assign(a, { id: p.id, scala: 1, specchio: false, x: g.x, z: g.z, giro, xP: g.x, zP: g.z, giroP: giro, dtP: 1 / 60, bx: g.x, bz: g.z, bg: giro, ux: 0, uz: 0, v: 0, wg: 0, omega: 0, lg: giro, gira: false, indietro: false, fam: '', tFam: 0, ora: null, sfuma: 0, tDa: 9, w: 1, gy: 0, gp: 0, scosso: 0, striscia: false, attesa: 0, dettaglio: -1, d: 9, vista: true, caduta: null, affonda: 0, dove: null, pronto: false, tStato: 9, stato: '', avanti: 0, sx: 0, sz: 0, numero: null, caso: () => Math.random() });
    Object.assign(a, { verso: 0, su: 0, torce: 0, china: 0, kM: 0, kC: 0, kR: 0, kB: 0, kS: 1, kG: 0, kT: 0, kX: 0, tSparo: -9, rinc: 0, vRinc: 0, tPompa: 9, idArma: null, fuori: null, cade: null, alzato: 0, aiuta: null, supino: false }); a.armi ??= {};
    a.ks = c.k; a.molle.fill(0); a.scatti.fill(0); a.schiva.fill(0); a.porta.fill(0); a.passi = c.piedi.nuovo(); for (const l of a.livelli) for (const m of l) { m.material = c.materiali[0][m.userData.m]; m.visible = false; } for (const r of Object.values(a.armi)) r.gruppo.visible = false;
    a.sfera.center.set(0, .9, 0); a.sfera.radius = 1.45; a.gruppo.visible = true; a.gruppo.scale.setScalar(1); this.gruppo.add(a.gruppo); this.attori.set(p.id, a); return a;
  }
  esce(a) { this.attori.delete(a.id); this.gruppo.remove(a.gruppo); a.corpo.liberi.push(a); if (a.caduta) { this.aTerra.splice(this.aTerra.indexOf(a.caduta), 1); a.corpo.cadute.push(a.caduta); a.caduta = null; } }

  // ---- a ogni fotogramma ----
  aggiorna(dt, persone, camera) {
    if (!(dt > 0)) return; this.tempo += dt; this.giri++; camera.updateMatrixWorld(); const { x, y, z } = camera.position; VISTA.setFromProjectionMatrix(PIENA.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const p of persone) {
      let a = this.attori.get(p.id); if (a && (a.caduta && p.stato !== 'morto' || p.stato === 'steso' && a.corpo.sigla !== p.corpo && this.corpi[p.corpo])) { this.esce(a); a = null; } a ??= this.entra(p); a.visto = this.giri; if (p.stato === 'steso') { this.steso(a, p, dt, x, y, z); continue; }
      if (p.stato === 'morto') { if (!a.ora) this.vive(a, p, dt, x, y, z); if (!a.caduta) { this.posaArma(a); this.uccidi({ id: p.id }); } this.giace(a, p, dt, x, z); this.cadeArma(a, dt); } else this.vive(a, p, dt, x, y, z);
    }
    for (const a of this.attori.values()) if (a.visto !== this.giri) this.esce(a); this.armi.avanza(dt, camera);
  }

  vive(a, p, dt, cx, cy, cz) {
    const g = p.giocatore, L = this.livello; a.p = p; this.muove(a, p, dt); a.attesa += dt; a.d = Math.hypot(cx - g.x, cz - g.z); PALLA.center.set(g.x, g.y + .9, g.z); a.vista = VISTA.intersectsSphere(PALLA); this.dettaglia(a); this.posto(a, g.x, g.z, a.bg); a.gruppo.position.y += g.y;
    if (a.pronto && a.attesa + 1e-4 < (!a.vista ? (a.d < 4 ? L.ogni : L.nascosto) : a.d > L.lontano ? L.ogni : 0)) return;
    const T = Math.max(a.attesa, 1e-4); a.attesa = 0; a.omega = va(a.omega, angolo(a.bg - a.lg) / T, T, 10); a.lg = a.bg; this.movimento(a, p, T);
    const o = a.ora, t0 = o.t; o.t += T * o.ritmo; if (this.evento) o.clip.passati(t0, o.t, o.s, n => this.evento(p.id, n)); o.nuova = false; this.pesi(a, p, T); if (a.pronto) this.guarda(a, T); this.molleggia(a, T); this.posa(a, T);
    a.xP = a.x; a.zP = a.z; a.giroP = a.giro; a.dtP = T;
  }

  // Il paziente sulla barella: `giocatore` dice dove poggia il bacino, `perno` è il carrello che trema, `respiro` quanto in fretta respira (0: fermo), `sussulto` la scossa.
  steso(a, p, dt, cx, cy, cz) {
    const g = p.giocatore, L = this.livello; a.p = p; a.attesa += dt; a.d = Math.hypot(cx - g.x, cz - g.z); PALLA.center.set(g.x, g.y + .3, g.z); a.vista = VISTA.intersectsSphere(PALLA); this.dettaglia(a); a.bx = g.x; a.bz = g.z; a.bg = g.giro; a.xP = a.x = g.x; a.zP = a.z = g.z; a.giroP = a.giro = g.giro;
    const q = a.gruppo; if (p.perno) { const m = p.perno; m.updateWorldMatrix(true, false); q.position.set(0, p.letto.y, p.letto.z).applyMatrix4(m.matrixWorld); q.quaternion.setFromRotationMatrix(m.matrixWorld); } else { q.position.set(g.x, g.y, g.z); q.rotation.set(0, g.giro, 0); }
    if (a.pronto && a.attesa + 1e-4 < (!a.vista ? L.nascosto : a.d > L.lontano ? L.ogni : 0)) return; const T = Math.max(a.attesa, 1e-4), u = p.sussulto ?? 0, m = a.molle; a.attesa = 0; if (a.fam !== 'steso') this.passaA(a, 'steso', 0, Math.random() * 5); a.ora.t += T * (p.respiro ?? 1); a.ora.nuova = false;
    a.striscia = a.supino = true; const s = u > .55 ? Math.sin((1 - u) / .45 * Math.PI) : 0; m[0] = -.34 * s; m[3] = -.5 * s; m[6] = m[9] = -.5 * s; this.molleggia(a, T); this.posa(a, T);   // la schiena si inarca, la testa va indietro
    a.petto ??= this.pettoFermo(a); const k = a.petto, b = this.o.s2 * 3; ruota(V, 0, a.W, this.o.s2 * 4, ...k.v); k.ora[0] = a.P[b] + V[0] - k.p[0]; k.ora[1] = a.P[b + 1] + V[1] - k.p[1]; k.ora[2] = a.P[b + 2] + V[2] - k.p[2];
  }
  // Il punto del petto dove stanno gli elettrodi nella prima posa della clip: lì li ha messi strumenti/arredi_medici/soccorso.py.
  pettoFermo(a) {
    const { sch, k } = a.corpo, n = this.o.s2; this.clip.steso.posa(0, this.q1, this.r1, null); const R = [this.r1[0] * k, this.r1[1] * k, this.r1[2] * k]; sch.mondo(this.q1, R, this.W1, this.P1, null, null); const i = n * 4, j = n * 3, p = [0, .435, -.335], d = [p[0] - this.P1[j], p[1] - this.P1[j + 1], p[2] - this.P1[j + 2]], c = [-this.W1[i], -this.W1[i + 1], -this.W1[i + 2], this.W1[i + 3]]; ruota(V, 0, c, 0, ...d); return { p, v: [V[0], V[1], V[2]], ora: [0, 0, 0] };
  }
  get petto() { return this.attori.get('paziente')?.petto?.ora ?? null; }

  // Velocità vera e direzione del bacino. Da fermo il bacino resta dov'è finché la mira non se ne va troppo; in cammino segue i passi.
  muove(a, p, dt) {
    const g = p.giocatore, dx = g.x - a.bx, dz = g.z - a.bz, salto = Math.hypot(dx, dz) > 1.2; a.bx = g.x; a.bz = g.z; const u = 1 - Math.exp(-dt / .075); if (salto) { a.ux = a.uz = 0; a.passi = a.corpo.piedi.nuovo(); } else { a.ux += (dx / dt - a.ux) * u; a.uz += (dz / dt - a.uz) * u; } a.v = Math.hypot(a.ux, a.uz);
    let mira = g.yaw + Math.PI, su = g.pitch, giro, w = 9; const t = p.tiene, aiuta = p.prossima?.tipo === 'rialza' && p.prossima.progresso > 0 ? this.chi?.(p.prossima.chi) : null; a.aiuta = aiuta ?? null;
    if (aiuta) { const q = aiuta.giocatore; mira = Math.atan2(q.x - g.x, q.z - g.z); su = -.62; giro = mira; w = 7; }
    else if (t && t.k > .3) { const b = t.barella; giro = b.giro; w = 12; a.spinta = (a.ux * Math.sin(b.giro) + a.uz * Math.cos(b.giro)); }
    else if (p.stato === 'a_terra') { giro = Math.abs(angolo(mira - a.bg)) > .9 || a.gira ? mira : a.bg; a.gira = Math.abs(angolo(mira - a.bg)) > .15 && giro === mira; w = 4; }
    else {
      const fermo = 1 - liscio((a.v - .22) / .5), tenuta = TENUTE[p.armi.mano.id] ?? TENUTE.pistola; let da = angolo(Math.atan2(a.ux, a.uz) - mira); a.indietro = a.v > .3 && Math.abs(da) > (a.indietro ? 1.75 : 2.1); if (a.indietro) da = angolo(da + Math.PI);
      const posa = tenuta.petto * .75, scarto = angolo(mira + posa - a.bg); if (Math.abs(scarto) > .55) a.gira = true; else if (Math.abs(scarto) < .06) a.gira = false; giro = mira + stringi(da, -1.08, 1.08) * (1 - fermo) + (a.gira || fermo < .99 ? posa * fermo : angolo(a.bg - mira) * fermo); w = fermo > .9 ? 8 : 11;
    }
    const max = w * .75; a.wg = stringi(a.wg + (w * w * angolo(giro - a.bg) - 2 * w * a.wg) * dt, -max, max); a.bg = salto ? giro : angolo(a.bg + a.wg * dt); a.verso = salto ? angolo(mira - a.bg) : a.verso + angolo(mira - a.bg - a.verso) * (1 - Math.exp(-dt * 22)); a.verso = angolo(a.verso); a.su = va(a.su, su, dt, 18);
  }

  // ---- che movimento fare ----
  passaA(a, nome, sfuma, t = 0) { const c = this.clip[nome]; this.suona(a, c, t, false, sfuma); a.fam = nome; a.tFam = 0; }
  movimento(a, p, T) {
    a.tFam += T; const o = a.ora, terra = p.stato === 'a_terra', t = p.tiene; a.striscia = terra;
    if (terra) { if (a.fam !== 'crolla' && a.fam !== 'seduto') this.passaA(a, 'crolla', .16); else if (a.fam === 'crolla' && o.t >= o.clip.durata - .05) this.passaA(a, 'seduto', .35); a.ora.ritmo = 1; return; }
    if (a.fam === 'crolla' || a.fam === 'seduto') { this.passaA(a, 'alza', .18); a.ora.ritmo = 1.55; return; }
    if (a.fam === 'alza' && o.t < o.clip.durata - .12 && !(o.t > .85 && a.v > .7)) { o.ritmo = 1.55; return; }
    if (a.aiuta) { if (a.fam !== 'ginocchio') this.passaA(a, 'ginocchio', .32); a.ora.ritmo = 1; return; }
    if (t && t.k > .3) {
      const v = a.spinta / a.ks, ferma = Math.abs(v) < (a.fam === 'spinge' ? .10 : .18); if (t.posto === 'davanti') return this.passi(a, v < 0 ? -v : v, v < 0);
      if (ferma) { if (a.fam !== 'fermo') this.passaA(a, 'fermo', .30, Math.random() * 2); a.ora.ritmo = 1; } else { if (a.fam !== 'spinge') this.passaA(a, 'spinge', .25, a.P[this.o.pSx * 3 + 2] > a.P[this.o.pDx * 3 + 2] ? 0 : .4); a.ora.ritmo = stringi(v / this.clip.spinge.vel, -1.5, 1.9); } return;
    }
    this.passi(a, a.v / a.ks, a.indietro);
  }

  passi(a, v, indietro) {
    const giraSulPosto = Math.abs(a.omega) * .16, m = Math.max(v, giraSulPosto); let f = a.fam;
    if (!['fermo', 'avanti', 'svelto', 'corsa', 'indietro'].includes(f)) f = ''; const h = (n, s) => m > s * (f === n ? .82 : 1);
    const vuole = m < PASSI.avanti * (f === 'fermo' || !f ? 1 : .55) ? 'fermo' : indietro ? 'indietro' : m > PASSI.corsa * (f === 'corsa' ? .84 : 1) ? 'corsa' : h('svelto', PASSI.svelto) ? 'svelto' : 'avanti';
    if (vuole !== f && (a.tFam > .16 || !f)) {
      const c = this.clip[vuole], o = a.ora, passo = f && f !== 'fermo' && vuole !== 'fermo', sx = a.P[this.o.pSx * 3 + 2] > a.P[this.o.pDx * 3 + 2];
      this.suona(a, c, vuole === 'fermo' ? Math.random() * c.durata : c.daFase(passo ? o.clip.fase(o.t, o.s) : sx ? .04 : .54, false, 0), false, vuole === 'fermo' ? .30 : passo ? .24 : .18); a.fam = vuole; a.tFam = 0;
    }
    a.ora.ritmo = a.fam === 'fermo' ? 1 : stringi(m / Math.abs(a.ora.clip.vel), .35, 2.1);
  }

  // Quanto conta ogni posa delle mani, e le molle del rinculo.
  pesi(a, p, T) {
    const { armi, comandi: c } = p, terra = p.stato === 'a_terra', t = p.tiene && p.tiene.k > .55, spara = c.spara || c.mira || this.tempo - a.tSparo < .85, ric = armi.stato === 'ricarica', corre = !terra && !t && a.fam === 'corsa' && !spara && !ric; a.terra = terra; a.ric = ric;
    a.kM = va(a.kM, spara && !ric ? 1 : 0, T, spara ? 13 : 4.5); a.kC = va(a.kC, corre ? 1 : 0, T, corre ? 6 : 10); a.kR = va(a.kR, ric ? 1 : 0, T, 9); a.kB = va(a.kB, t ? 1 : 0, T, 9); a.kX = va(a.kX, t && !spara && !ric ? 1 : 0, T, 10); a.kT = va(a.kT, terra || a.fam === 'alza' ? 1 : 0, T, 8); a.kA = va(a.kA ?? 0, a.aiuta ? 1 : 0, T, 8); a.kG = armi.stato === 'cambia' ? Math.sin(Math.PI * stringi(armi.tStato / (armi.durata || .4), 0, 1)) : va(a.kG, 0, T, 12);
    a.kL = va(a.kL ?? 0, armi.stato === 'coltello' ? 1 : 0, T, 20); const id = armi.mano.id, due = !terra && !t && !a.aiuta && a.fam !== 'alza' && !(id === 'pistola' && corre); a.kS = va(a.kS, due ? 1 : 0, T, 9); a.tPompa += T;
    const n = Math.ceil(T * 120), h = T / n; for (let i = 0; i < n; i++) { a.vRinc += (-520 * a.rinc - 32 * a.vRinc) * h; a.rinc += a.vRinc * h; }
    if (id !== a.idArma) { a.idArma = id; for (const [k, r] of Object.entries(a.armi)) r.gruppo.visible = k === id; if (!a.armi[id]) { const r = a.armi[id] = this.armi.nuova(id); a.gruppo.add(r.gruppo); } a.fuori = a.armi[id]; a.cade = null; }
  }

  // ---- busto e testa ----
  // Si guarda dove puntavano alla posa prima e si corregge: così il passo registrato resta, ma la mira sta ferma.
  guarda(a, T) {
    const { W } = a, { o: O, davanti: D } = this, t = TENUTE[a.idArma] ?? TENUTE.pistola, spinge = a.kB, corsa = a.kC, lato = a.verso; ruota(V, 0, W, O.s2 * 4, ...D.busto); const petto = Math.atan2(V[0], V[2]);
    const vuole = stringi(lato, -1.2, 1.2) * (1 - .55 * corsa) * (1 - spinge * (.85 - .45 * a.kM)) + t.petto * (.35 + .65 * a.kM) * (1 - corsa) * (1 - spinge) * (1 - a.kT) * (1 - (a.kA ?? 0)); a.torce += (stringi(angolo(vuole - petto) + a.torce, -1.35, 1.35) - a.torce) * (1 - Math.exp(-T * (11 - 7 * corsa)));
    a.china = a.su * (.40 - .15 * corsa) * (1 - a.kT * .6); ruota(V, 0, W, O.testa * 4, ...D.testa); const u = 1 - Math.exp(-T * 9), g = Math.atan2(V[0], V[2]), s = Math.asin(stringi(V[1], -1, 1));
    a.gy += (stringi(angolo(stringi(lato, -1.5, 1.5) - g) + a.gy, -1.15, 1.15) - a.gy) * u; a.gp += (stringi(a.su - s + a.gp, -.75, .65) - a.gp) * u;
  }
  storto(a, o, yaw, pitch, rollio, parte, i) { // rotazione in più di un osso: sussulto, poi inclinazione verso dove mira, poi torsione
    const m = a.molle; vettore(Q, 0, m[i] * parte, m[i + 1] * parte, m[i + 2] * parte); const s = Math.sin(a.verso), c = Math.cos(a.verso); asse(Q, 4, c, 0, -s, -pitch); asse(Q, 8, 0, 1, 0, yaw); prodotto(Q, 4, Q, 4, Q, 8); if (rollio) { asse(Q, 8, s, 0, c, rollio); prodotto(Q, 4, Q, 8, Q, 4); } prodotto(this.E, o * 4, Q, 0, Q, 4);
  }
  torci(a) {
    if (a.supino) { vettore(this.E, this.o.schiena * 4, 0, 0, 0); return super.torci(a); } const { o: O, E } = this, { molle: m, torce: t, china: c, gy, gp } = a, lungo = a.idArma !== 'pistola' ? a.kM * (1 - a.kR) * .13 : 0; this.storto(a, O.schiena, t * .22, c * .2, 0, .2, 0); this.storto(a, O.s1, t * .36, c * .35, 0, .4, 0); this.storto(a, O.s2, t * .42, c * .45, 0, .4, 0);
    this.storto(a, O.collo, gy * .38, gp * .35, lungo * .4, .45, 3); this.storto(a, O.testa, gy * .62, gp * .65, lungo * .6, .55, 3); vettore(E, O.bSx * 4, m[6], m[7], m[8]); vettore(E, O.bDx * 4, m[9], m[10], m[11]);
  }

  // ---- arma e mani ----
  daArma(n, out, dz = 0, dy = 0) { const h = this.prese[n]; if (!h) return null; out.p.copy(h.p); out.p.y += dy; out.p.z += dz; out.p.applyQuaternion(qW).add(pW); out.q.multiplyQuaternions(qW, h.q); out.dita = h.dita; return out; }

  // Una maniglia della barella: la mano ci sta sopra (dietro) o la tira da davanti con il braccio all'indietro.
  sbarra(a, l, out) {
    const t = a.p.tiene, b = t?.barella; if (!b) return null; const dietro = t.posto === 'dietro', x = (l ? -1 : 1) * MANIGLIA.x, z = MANIGLIA[t.posto], sb = Math.sin(b.giro), cb = Math.cos(b.giro), wx = b.x + x * cb + z * sb - a.x, wz = b.z - x * sb + z * cb - a.z, s = Math.sin(a.bg), c = Math.cos(a.bg), r = b.giro - a.bg;
    const [f, n] = dietro ? [v1.set(0, -.30, .954), v2.set(0, .954, .30)] : [v1.set(0, -.80, -.60), v2.set(0, -.60, .80)]; q1.setFromAxisAngle(v3.set(0, 1, 0), r); f.applyQuaternion(q1); n.applyQuaternion(q1); out.p.set(wx * c - wz * s, MANIGLIA.y, wx * s + wz * c).addScaledVector(f, -.078).addScaledVector(n, .036); ternaMano(f, n, out.q); out.dita = DITA_SBARRA; return out;
  }

  rifinisci(a, T) {
    if (a.supino) return;
    const { W, P, p } = a, { o: O_ } = this, arti = a.corpo.arti, id = a.idArma, t = TENUTE[id] ?? TENUTE.pistola, lungo = id !== 'pistola', fine = a.dettaglio < 2, R = a.fuori; if (!R) return;
    const s = O_.bSx * 3, d = O_.bDx * 3; C.set((P[s] + P[d]) / 2, (P[s + 1] + P[d + 1]) / 2, (P[s + 2] + P[d + 2]) / 2); const verso = a.kB > .5 ? stringi(a.verso, -1.9, 1.2) : a.verso; giri(a.su / G, 180 + verso / G, 0, qA); O.set(0, 0, -.075).applyQuaternion(qA).add(C); O.y += .235;
    // posto dell'arma: pronta → in mira → di traverso mentre corre → ricarica → seduto a terra → abbassata mentre soccorre
    pP.copy(t.pronta.p); qP.copy(t.pronta.q); const verso_ = (x, k) => { if (k > .001) { pP.lerp(x.p, k); qP.slerp(x.q, k); } }; verso_(t.mira, liscio(a.kM)); if (t.corsa) verso_(t.corsa, liscio(a.kC)); if (a.kB > .01 && t.una) verso_(t.una, a.kB); if (a.kT > .01) { verso_(IN_GREMBO, a.kT); verso_(A_TERRA, liscio(a.kM) * a.kT); } verso_(t.ricarica, liscio(a.kR)); if (a.kA > .01) verso_(BASSA, liscio(a.kA)); if (a.kG > .01) verso_(BASSA, a.kG * .8);
    const k = a.rinc; pP.z += t.rinculo[0] * k; q1.setFromAxisAngle(v1.set(1, 0, 0), t.rinculo[1] * G * k); qW.multiplyQuaternions(qA, qP).multiply(q1); pW.copy(pP).applyQuaternion(qA).add(O);
    const hD = this.prese[`${id}_d`] ?? this.prese.pistola_d;
    if (!lungo && a.kC > .01 && a.kB < .5) { // la pistola in corsa va con il braccio
      arti.mano(W, P, 1, MANO); qL.copy(hD.q).invert().premultiply(MANO.q); pL.copy(hD.p).applyQuaternion(qL).negate().add(MANO.p); const c = liscio(a.kC); pW.lerp(pL, c); qW.slerp(qL, c);
    }
    const polo = (x, y, z) => POLO.set(x, y, z).applyQuaternion(q1.setFromAxisAngle(v1.set(0, 1, 0), stringi(verso, -1.4, 1.4) * .7));
    // destra: sull'impugnatura, o sulla sbarra con la pistola nella fondina
    const fondina = a.kX > .5; tD.p.copy(hD.p).applyQuaternion(qW).add(pW); tD.q.multiplyQuaternions(qW, hD.q); tD.dita = hD.dita; let destra = tD; if (a.kX > .005 && a.p.tiene?.posto === 'dietro') { const b = this.sbarra(a, 1, tA); if (b) destra = misto(tD, b, liscio(a.kX), tB); } else if (a.kX > .005 && a.p.tiene) destra = null;
    if (destra) { arti.raggiungi(W, P, 1, destra.p, destra.q, polo(-.62, -1, lungo ? -.10 : -.25)); if (fine) arti.stringi(W, P, 1, destra.dita); else arti.seguono(W, P, 1); if (!fondina) { const i = arti.lati[1].iM * 3; pW.x += P[i] - destra.p.x; pW.y += P[i + 1] - destra.p.y; pW.z += P[i + 2] - destra.p.z; } } else arti.seguono(W, P, 1);
    if (fondina) { const i = O_.anca * 3; pW.set(P[i] - .115, P[i + 1] + .035, P[i + 2] + .015); giri(-84, 180, 0, qW); }
    // sinistra
    let caric = 0, kS = a.kS; const S = this.sinistra(a, id, lungo, tS, x => { caric = x; }); let peso = S ? Math.max(kS, a.kR, a.kL) : 0, meta = S;
    if (a.kB > .01) { const b = this.sbarra(a, 0, tA); if (b) { meta = S && a.kR > .01 ? misto(b, S, liscio(a.kR), tB) : b; peso = Math.max(a.kB, a.kR); } } else if (a.kA > .01 && a.aiuta) { const b = this.soccorre(a, tA); if (b) { meta = b; peso = a.kA; } }
    if (meta && peso > .004) { arti.raggiungi(W, P, 0, meta.p, meta.q, a.kB > .5 && a.p.tiene?.posto === 'davanti' ? polo(.8, -.2, -.6) : polo(.42, -1, -.05), liscio(peso)); if (fine) arti.stringi(W, P, 0, meta.dita, liscio(peso)); else arti.seguono(W, P, 0); } else arti.seguono(W, P, 0);
    this.posaArma(a, caric);
  }

  // Dove va la mano sinistra: sotto l'arma, alla cintura a prendere il caricatore nuovo, a infilarlo, a tirare l'otturatore.
  sinistra(a, id, lungo, out, caric) {
    const { armi } = a.p, P = a.P, b = this.o.bacino * 3, h = this.prese[`${id}_s`] ? `${id}_s` : 'pistola_s';
    if (a.kL > .02 && armi.stato === 'coltello') { const u = liscio(stringi(armi.tStato / .34, 0, 1)); v1.set(-.34 + .62 * u, -.10 - .16 * u, -.30 - .24 * Math.sin(Math.PI * Math.min(1, u * 1.1))).applyQuaternion(qA).add(O); giri(-10, 62 - 100 * u, 78, q1).premultiply(qA); const c = this.prese.coltello_s; out.p.copy(c.p).applyQuaternion(q1).add(v1); out.q.multiplyQuaternions(q1, c.q); out.dita = c.dita; a.lama = { p: v1.clone(), q: q1.clone() }; return out; }
    a.lama = null; let tira = 0; if (id === 'pompa' && a.tPompa < .62) tira = .085 * (liscio((a.tPompa - .14) / .13) - liscio((a.tPompa - .34) / .16)); this.daArma(h, out, tira); if (!a.ric && a.kR < .02) return out;
    const u = armi.stato === 'ricarica' ? stringi(armi.tStato / (armi.durata || 1), 0, 1) : 1, cinta = tA; cinta.p.set(P[b] + .185, P[b + 1] + .075, P[b + 2] + .125); ternaMano(v1.set(-.25, -.86, .44).normalize(), v2.set(.93, -.12, .34), cinta.q); cinta.dita = DITA_PIATTE;
    if (id === 'pompa') { // una cartuccia alla volta
      if (armi.fase !== 'cartuccia') return out; const c = this.daArma('pompa_cart_s', tB, 0, 0); return u < .5 ? misto(cinta, c, liscio(u / .46), out) : misto(c, cinta, liscio((u - .62) / .38), out);
    }
    const nome = lungo ? `${id}_caric_s` : 'caric_s', dentro = k => this.daArma(nome, tB, .01 * k, -.115 * k), tiraN = lungo ? null : 'tira_s';
    if (u < .30) { misto(out, cinta, liscio((u - .06) / .22), out); if (u > .10) caric(1); return out; }
    if (u < .52) { dentro(1); misto(cinta, tB, liscio((u - .30) / .20), out); caric(2); return out; }
    if (u < .62) { dentro(1 - liscio((u - .52) / .07)); out.p.copy(tB.p); out.q.copy(tB.q); out.dita = tB.dita; caric(u < .585 ? 2 : 0); return out; }
    dentro(0); const arma = { p: out.p.clone(), q: out.q.clone(), dita: out.dita }; if (!tiraN) return misto(tB, arma, liscio((u - .64) / .24), out);
    const c0 = { p: tB.p.clone(), q: tB.q.clone(), dita: tB.dita }; this.daArma(tiraN, tB, .035 * (liscio((u - .78) / .06) - liscio((u - .85) / .03))); return u < .86 ? misto(c0, tB, liscio((u - .62) / .15), out) : misto(tB, arma, liscio((u - .87) / .13), out);
  }

  // Chi soccorre tiene la mano sul petto di chi è a terra e preme.
  soccorre(a, out) {
    const altro = this.attori.get(a.aiuta.id); let x, y, z; if (altro && altro.ora) { this.punto(a.aiuta.id, 'Bip01 Spine2', v1); ({ x, y, z } = v1); } else { const g = a.aiuta.giocatore; x = g.x; y = .55; z = g.z; }
    const s = Math.sin(a.bg), c = Math.cos(a.bg), wx = x - a.x, wz = z - a.z, px = wx * c - wz * s, pz = wx * s + wz * c, l = Math.hypot(px, pz) || 1, preme = .012 * Math.sin(this.tempo * 7); v3.set(px / l, 0, pz / l); v1.set(v3.x * .83, -.55, v3.z * .83); v2.set(v3.x * .55, .83, v3.z * .55); ternaMano(v1.normalize(), v2.normalize(), out.q); out.p.set(px - v3.x * .20, y + .075 - preme, pz - v3.z * .20); out.dita = DITA_PIATTE; return out;
  }

  // Scrive dove sta l'arma. `caric`: 0 caricatore al suo posto, 1 tolto, 2 nella mano sinistra.
  posaArma(a, caric = 0) {
    const R = a.fuori; if (!R || a.cade) return; R.gruppo.visible = true; R.gruppo.matrix.compose(pW, qW, UNO); R.gruppo.matrixWorldNeedsUpdate = true; const ombra = a.d < this.livello.ombra; for (const m of R.maglie) m.castShadow = ombra;
    if (R.caricatore) { R.caricatore.visible = caric !== 1; if (caric === 2) { const n = this.prese[a.idArma === 'pistola' ? 'caric_s' : `${a.idArma}_caric_s`]; a.corpo.arti.mano(a.W, a.P, 0, MANO); qL.copy(n.q).invert().premultiply(MANO.q); pL.copy(n.p).applyQuaternion(qL).negate().add(MANO.p); q1.copy(qW).invert(); pL.sub(pW).applyQuaternion(q1); qL.premultiply(q1); R.caricatore.matrix.compose(pL, qL, UNO); } else R.caricatore.matrix.identity(); R.caricatore.matrixWorldNeedsUpdate = true; }
    const l = a.lamaG ??= this.armi.nuova('coltello'); if (!l.gruppo.parent) a.gruppo.add(l.gruppo); l.gruppo.visible = !!a.lama && a.kL > .3; if (l.gruppo.visible) { const n = this.prese.coltello_s; a.corpo.arti.mano(a.W, a.P, 0, MANO); qL.copy(n.q).invert().premultiply(MANO.q); pL.copy(n.p).applyQuaternion(qL).negate().add(MANO.p); l.gruppo.matrix.compose(pL, qL, UNO); l.gruppo.matrixWorldNeedsUpdate = true; }
  }
  // Chi muore lascia cadere l'arma: finisce a terra su un fianco.
  cadeArma(a, dt) {
    const R = a.fuori; if (!R) return; if (!a.cade) { R.gruppo.updateMatrixWorld(true); const p = V3(), q = Q4(), s = V3(); q1.setFromAxisAngle(v1.set(0, 1, 0), a.giroP); R.gruppo.matrix.decompose(p, q, s); p.applyQuaternion(q1); q.premultiply(q1); const fine = V3(0, 0, -1).applyQuaternion(q), yaw = Math.atan2(-fine.x, -fine.z); a.cade = { t: 0, p, q, v: 0, y0: p.y, qF: giri(0, yaw / G, 88), dx: fine.x * .12, dz: fine.z * .12 }; if (a.lamaG) a.lamaG.gruppo.visible = false; if (R.caricatore) { R.caricatore.visible = true; R.caricatore.matrix.identity(); } }
    const c = a.cade; c.t += dt; c.v -= 9.8 * dt; c.p.y = Math.max(quota(c.p.z) + .028, c.p.y + c.v * dt); const k = liscio(c.t / .42); if (c.t < .5) { c.p.x += c.dx * dt * 2; c.p.z += c.dz * dt * 2; } q1.copy(c.q).slerp(c.qF, k); R.gruppo.matrix.compose(c.p, q1, UNO); R.gruppo.matrixWorldNeedsUpdate = true;
  }

  // ---- eventi ----
  // Un colpo sparato da `id`: rinculo e vampata. Ritorna la bocca dell'arma nel mondo.
  spara(id, arma, forza = 1, out = V3()) {
    const a = this.attori.get(id); if (!a || !a.ora || !a.fuori || a.caduta) return null; a.tSparo = this.tempo; a.vRinc += 34 * forza; a.tPompa = 0; a.kM = Math.max(a.kM, .75); a.gruppo.updateMatrixWorld(); const m = PIENA.multiplyMatrices(a.gruppo.matrixWorld, a.fuori.gruppo.matrix); out.copy(a.fuori.bocca).applyMatrix4(m); this.armi.vampata(out, m, arma, forza); return out;
  }
  bocca(id, out = V3()) { const a = this.attori.get(id); if (!a?.fuori) return null; a.gruppo.updateMatrixWorld(); return out.copy(a.fuori.bocca).applyMatrix4(PIENA.multiplyMatrices(a.gruppo.matrixWorld, a.fuori.gruppo.matrix)); }
  ferito(id, da) { const a = this.attori.get(id); if (!a || !a.ora || a.caduta) return; const dx = a.x - (da?.[0] ?? a.x - Math.sin(a.bg)), dz = a.z - (da?.[1] ?? a.z - Math.cos(a.bg)), l = Math.hypot(dx, dz) || 1; this.colpisci({ id, osso: 'Bip01 Spine2', p: [a.x - dx / l * .15 + (Math.random() - .5) * .2, 1.25, a.z - dz / l * .15], d: [dx / l, -.1, dz / l], forza: 1.3 }); }
}
const UNO = V3(1, 1, 1);
