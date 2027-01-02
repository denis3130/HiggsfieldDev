// Gli zombie in scena. Per ognuno sceglie il movimento giusto e lo lega alla strada che fa davvero (i piedi non pattinano), gli fa cercare il giocatore con
// la testa e il busto, lo fa sussultare ai colpi e quando muore lo passa alla fisica del corpo. CONTRATTO.md §7.
//   const orda = await Orda.carica({ dir: 'assets/', qualita: 'alta', materiale: m => luci.mobile(m) }); scena.add(orda.gruppo);
//   orda.collisione = (x, y, z, r) => partita.spazio.sfera(x, y, z, r); orda.entrate = partita.entrate; partita.bersagli = orda;
//   a ogni fotogramma, dopo partita.mostra: orda.aggiorna(dt, partita.zombie, camera). Agli eventi: 'colpito' → orda.colpisci(e), 'zombie_morto' → orda.uccidi(e).
//   Facoltativi: orda.evento = (id, nome) => {}   passi, mani, tonfi, morsi, assi afferrate (nomi degli eventi delle clip);   luci.corpi(orda.ombre()).
import * as THREE from '../../lib/three/three.module.js';
import { caso } from '../logica/caso.js';
import { CONFIG } from '../logica/config.js';
import { quota } from '../mondo/quota.js';
import { creaGeometria, creaMateriale, leggiModello } from '../render/modello.js';
import { Bersagli, ZONA } from './bersagli.js';
import { Braccia } from './braccia.js';
import { leggiClip } from './clip.js';
import { Appoggi, Piedi } from './passi.js';
import { Caduta, Fisico, MORTI } from './ragdoll.js';
import { asse, Ossa, prodotto, ruota, Scheletro, vettore } from './scheletro.js';

const REGOLE = CONFIG.zombie;
// dettaglio: distanze (m) a cui si passa al livello dopo · oltre `lontano` (o alle spalle, ma vicino: se ne puo' vedere l'ombra) la posa si rinfresca ogni `ogni` secondi, fuori vista ogni `nascosto` · morti: corpi a terra insieme · ombra: fin dove la fanno
const LIVELLI = {
  bassa: { dettaglio: [3.5, 8], lontano: 9, ogni: 1 / 20, nascosto: 1 / 8, morti: 4, ombra: 6 },
  media: { dettaglio: [6, 13], lontano: 14, ogni: 1 / 24, nascosto: 1 / 10, morti: 8, ombra: 10 },
  alta: { dettaglio: [9, 18], lontano: 18, ogni: 1 / 30, nascosto: 1 / 10, morti: 14, ombra: 14 },
};
const TONI = [[1, 1, 1], [.84, .83, .78], [.93, .99, .95]]; // la stessa persona con la roba un po' piu' sporca o piu' fredda
const ANDATURE = ['ferma', 'cammina', 'svelta', 'corsa'], SU = [.2, 1.5, 2.7], GIU = [0, .11, 1.25, 2.35], STRISCIA = 4; // m/s a cui si passa all'andatura dopo e a quella prima
const SGUARDO = { arriva: .6, strappa: .4, scavalca: .35, insegue: .8, attacca: .75, barcolla: .2, urla: .9 }; // ogni stato deve esserci: senza, lo sguardo diventa NaN e il corpo sparisce
const FEMMINA = .7957; // lunghezza della gamba con cui sono fatte le clip: sugli altri corpi la strada si allunga in proporzione
const OMEGA = 14, SMORZA = 2 * .42 * OMEGA; // molla dei sussulti
const FERMO = new THREE.Matrix4(), PIENA = new THREE.Matrix4(), VISTA = new THREE.Frustum(), PALLA = new THREE.Sphere(new THREE.Vector3(), 1.35);
const Q = new Float32Array(12), V = new Float32Array(6), RAD = new Float32Array(3), ESITO = { t: 0, zona: '', osso: '' }, CENTRO = new Float64Array(3);
// O[o…] = rotazione (vettore) che porta B su A
function scarto(O, o, A, B, j) {
  const ax = A[j], ay = A[j + 1], az = A[j + 2], aw = A[j + 3], bx = -B[j], by = -B[j + 1], bz = -B[j + 2], bw = B[j + 3]; let x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const s = Math.hypot(x, y, z), k = s > 1e-6 ? 2 * Math.atan2(s, w) / s : 2; O[o] = x * k; O[o + 1] = y * k; O[o + 2] = z * k;
}
const stringi = (v, a, b) => v < a ? a : v > b ? b : v, liscio = u => { u = stringi(u, 0, 1); return u * u * (3 - 2 * u); }, angolo = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

// Mette le ossa di un corpo nell'ordine delle clip (ogni corpo puo' elencarle a modo suo) → dal posto vecchio al nuovo.
function ordina(j, ossa) {
  const qui = ossa.map(n => j.ossa.findIndex(o => o.n === n)), posto = j.ossa.map((_, i) => qui.indexOf(i)); if (qui.includes(-1) || posto.includes(-1)) throw new Error('scheletro diverso dalle clip');
  j.ossa = qui.map(i => ({ ...j.ossa[i], p: j.ossa[i].p < 0 ? -1 : posto[j.ossa[i].p] })); return posto;
}

// Quello che gli zombie della stessa sigla hanno in comune.
export class Corpo {
  static async carica(sigla, dir, materiale, clip, toni = TONI) {
    const [j, { ossa }] = await Promise.all([leggiModello(`${dir}${sigla}.json`), clip]), posto = ordina(j, ossa), base = await Promise.all(j.materiali.map(d => creaMateriale(d, dir))), c = new Corpo(); c.sigla = sigla;
    c.materiali = toni.map(t => base.map(m => { const n = m.clone(); n.name = m.name; n.color.multiply(new THREE.Color().setRGB(...t, THREE.LinearSRGBColorSpace)); return materiale?.(n, 'zombie') ?? n; }));
    const lod = [0, 1, 2].map(i => j.pezzi.filter(p => p.n === `lod${i}`)); c.livelli = lod.map((l, i) => l.length ? l.map(p => { const g = creaGeometria(p), s = g.attributes.skinIndex.array; for (let k = 0; k < s.length; k++) s[k] = posto[s[k]]; return { g, m: p.m }; }) : null); c.livelli.forEach((l, i) => { if (!l) c.livelli[i] = c.livelli[i - 1]; });
    c.sch = new Scheletro(j.ossa); c.bersagli = new Bersagli(c.sch, c.livelli[0].map(p => p.g)); c.fisico = new Fisico(c.sch, c.bersagli.pezzi); c.piedi = new Piedi(c.sch); c.k = c.sch.gamba / FEMMINA; c.liberi = []; c.cadute = []; return c;
  }
}

export class Attore {
  constructor(corpo) {
    const n = corpo.sch.n, f = k => new Float32Array(k); this.corpo = corpo; this.gruppo = new THREE.Group(); this.ossa = new Ossa(n); this.sfera = new THREE.Sphere();
    this.livelli = []; corpo.livelli.forEach((l, i) => { this.livelli[i] = i && l === corpo.livelli[i - 1] ? this.livelli[i - 1] : l.map(({ g, m }) => { const s = new THREE.SkinnedMesh(g, corpo.materiali[0][m]); s.bindMode = THREE.DetachedBindMode; s.bind(this.ossa, FERMO); s.boundingSphere = this.sfera; s.matrixAutoUpdate = false; s.receiveShadow = true; s.visible = false; s.userData.m = m; this.gruppo.add(s); return s; }); });
    // posa locale adesso e quella prima (q, r, qP, rP); scarto dal movimento nuovo e sua velocita' (dq, vq, dr, vr); ossa nel riferimento del personaggio adesso (W, P) e alla posa prima (Wp, Pp); molle dei sussulti: busto, testa, braccio sx, braccio dx
    this.q = f(n * 4); this.r = f(3); this.qP = f(n * 4); this.rP = f(3); this.dq = f(n * 3); this.vq = f(n * 3); this.dr = f(3); this.vr = f(3); this.W = f(n * 4); this.P = f(n * 3); this.Wp = f(n * 4); this.Pp = f(n * 3); this.molle = f(12); this.scatti = f(12); this.porta = f(6); this.schiva = f(12); this.passi = corpo.piedi.nuovo();
  }
}

export class Orda {
  static async carica({ dir = 'assets/', qualita = 'alta', corpi = Object.keys(REGOLE.corpi), dirCorpi = `${dir}zombie/`, materiale = null } = {}) {
    const clip = leggiClip(`${dir}clip/zombie.json`), letti = await Promise.all(corpi.map(s => Corpo.carica(s, dirCorpi, materiale, clip).catch(e => { console.warn(`zombie ${s}: ${e.message}`); return null; })));
    const o = new Orda(await clip, letti.filter(Boolean), qualita); o.scalda(); return o;
  }

  constructor({ clip }, corpi, qualita) {
    if (!corpi.length) throw new Error('zombie: nessun corpo');
    this.clip = clip; this.corpi = Object.fromEntries(corpi.map(c => [c.sigla, c])); this.gruppo = new THREE.Group(); this.gruppo.name = 'orda'; this.attori = new Map(); this.aTerra = []; this.usate = new Map(); this.tempo = 0; this.giri = 0;
    this.collisione = null; this.entrate = null; this.evento = null; this.imposta(qualita);
    const { n, indice: i } = corpi[0].sch, B = 'Bip01 '; this.E = new Float32Array(n * 4); this.ha = new Uint8Array(n); this.W1 = new Float32Array(n * 4); this.P1 = new Float32Array(n * 3); this.W2 = new Float32Array(n * 4); this.P2 = new Float32Array(n * 3); this.q1 = new Float32Array(n * 4); this.r1 = new Float32Array(3); this.q2 = new Float32Array(n * 4); this.r2 = new Float32Array(3);
    this.o = { s1: i[`${B}Spine1`], s2: i[`${B}Spine2`], collo: i[`${B}Neck`], testa: i[`${B}Head`], cSx: i[`${B}L Clavicle`], cDx: i[`${B}R Clavicle`], bSx: i[`${B}L UpperArm`], bDx: i[`${B}R UpperArm`], pSx: i[`${B}L Foot`], pDx: i[`${B}R Foot`], bacino: i[`${B}Pelvis`], schiena: i[`${B}Spine`] }; this.tronco = [this.o.bacino, this.o.schiena, this.o.s1, this.o.s2]; this.lontane = [[this.o.testa * 3, .44], [this.o.bSx * 3, .38], [this.o.bDx * 3, .38]]; this.braccia = new Braccia(corpi[0].sch); this.occhi = [0, 0, 0]; this.qui = [0, 0];
    for (const k of ['s1', 's2', 'collo', 'testa', 'cSx', 'cDx', 'bSx', 'bDx']) this.ha[this.o[k]] = 1;
    this.famiglie = ANDATURE.map(f => Object.values(clip).filter(c => c.nome.startsWith(`${f}_`))); this.davanzali = Object.values(clip).filter(c => c.nome.startsWith('scavalca_')).map(c => [+c.nome.slice(9) / 100, c]);
    this.appoggi = new Appoggi(corpi[0].sch, clip); this.capsule = [];
  }

  imposta(qualita) { this.livello = LIVELLI[qualita] ?? LIVELLI.alta; }

  // Una caduta a vuoto: la prima e' lenta (il codice va ancora compilato) e non deve capitare in partita.
  scalda() {
    const c = Object.values(this.corpi)[0], K = new Caduta(c.fisico), { W0, P0 } = c.sch; K.inizia(W0, P0, W0, P0, 1 / 60); K.spegni(MORTI.busto, caso(1)); for (let i = 0; i < 90; i++) { K.passo(1 / 60, [K]); K.scrivi(this.W1, this.P1); } c.cadute.push(K);
  }

  // ---- chi entra e chi esce ----
  entra(z) {
    const c = this.corpi[z.corpo] ?? this.riserva(z), a = c.liberi.pop() ?? new Attore(c), r = a.caso = caso(z.seme), vel = z.passoSuo ?? (REGOLE.passi[z.passo].vel[0] + REGOLE.passi[z.passo].vel[1]) / 2;
    Object.assign(a, { id: z.id, scala: .95 + .1 * r(), specchio: r() < .5, calma: .85 + .3 * r(), x: z.x, z: z.z, giro: z.giro, xP: z.x, zP: z.z, giroP: z.giro, dtP: 1 / 60, bx: z.x, bz: z.z, bg: z.giro, lx: z.x, lz: z.z, lg: z.giro, wg: 0, ux: 0, uz: 0, fila: 0, indietro: false, v: 0, avanti: 0, slancio: 0, omega: 0, stato: '', tStato: 9, fam: -1, tFam: 0, numero: null, ora: null, sfuma: 0, tDa: 9, w: 1, gy: 0, gp: 0, colpo: null, scosso: 0, striscia: false, attacco: -1, attesa: r() * .1, dettaglio: -1, d: 9, vista: true, caduta: null, affonda: 0, dove: null, portato: false, sx: 0, sz: 0, pronto: false });
    a.ks = a.scala * c.k; a.molle.fill(0); a.scatti.fill(0); a.schiva.fill(0); a.passi = c.piedi.nuovo(); const p = a.porta, g = v => (r() + r() - 1) * v; p[0] = g(.10); p[1] = g(.10); p[2] = g(.09); p[3] = g(.12); p[4] = g(.12); p[5] = g(.26); // ognuno ha il suo portamento: un po' curvo, storto, la testa piegata
    const suo = { lento: 1, medio: 2, corsa: 3 }[z.passo], rif = [0, 1.05, 2, 3.5]; rif[suo] = vel; a.andature = ANDATURE.map((_, f) => this.scegli(a, f, rif[f])); a.andature.push(this.clip.striscia); a.sua = a.andature[suo]; this.usate.set(a.sua, (this.usate.get(a.sua) ?? 0) + 1);
    const tono = c.materiali[Math.floor(r() * TONI.length)]; for (const l of a.livelli) for (const m of l) { m.material = tono[m.userData.m]; m.visible = false; }
    a.sfera.center.set(0, .9, 0); a.sfera.radius = 1.3; a.gruppo.visible = true; a.gruppo.scale.setScalar(a.scala); this.gruppo.add(a.gruppo); this.attori.set(z.id, a); return a;
  }

  riserva(z) { const l = Object.values(this.corpi), u = l.filter(c => REGOLE.corpi[c.sigla] === z.sesso); return (u.length ? u : l)[z.id % (u.length || l.length)]; } // corpo non ancora pubblicato: uno dello stesso sesso

  scegli(a, f, vel) { // tra le andature vicine alla sua velocita', la meno vista in giro
    let meglio = null, m = 9; for (const c of this.famiglie[f]) { const q = (f ? Math.abs(Math.log(c.vel * a.ks / vel)) : 0) + a.caso() * .15 + (this.usate.get(c) ?? 0) * .12; if (q < m) { m = q; meglio = c; } } return meglio;
  }

  esce(a) {
    this.attori.delete(a.id); this.gruppo.remove(a.gruppo); this.usate.set(a.sua, this.usate.get(a.sua) - 1); a.corpo.liberi.push(a);
    if (a.caduta) { this.aTerra.splice(this.aTerra.indexOf(a.caduta), 1); a.corpo.cadute.push(a.caduta); a.caduta = null; }
  }

  svuota() { for (const a of [...this.attori.values()]) this.esce(a); } // partita nuova: i numeri degli zombie ricominciano

  // ---- a ogni fotogramma ----
  aggiorna(dt, zombie, camera) {
    if (!(dt > 0)) return;
    this.tempo += dt; this.giri++; camera.updateMatrixWorld(); const { x, y, z: cz } = camera.position; VISTA.setFromProjectionMatrix(PIENA.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let morti = 0, vecchio = null;
    for (const z of zombie) {
      const a = this.attori.get(z.id) ?? this.entra(z); a.visto = this.giri;
      if (z.stato === 'cade' || z.stato === 'via') { if (!a.ora) this.vive(a, { ...z, stato: 'insegue' }, dt, x, y, cz); if (!a.caduta) this.uccidi({ id: z.id }); this.giace(a, z, dt, x, cz); if (!a.affonda) { morti++; vecchio ??= a; } }
      else this.vive(a, z, dt, x, y, cz);
    }
    if (morti > this.livello.morti) vecchio.affonda = 1e-6; // troppi corpi: il primo caduto comincia ad andarsene
    for (const a of this.attori.values()) if (a.visto !== this.giri) this.esce(a);
  }

  vive(a, z, dt, cx, cy, cz) {
    this.segue(a, z, dt, cx, cz); const L = this.livello, si = Math.sin(a.bg), co = Math.cos(a.bg), ex = cx - a.bx, ez = cz - a.bz; a.attesa += dt; a.d = Math.hypot(ex, ez); PALLA.center.set(a.x, .9, a.z); a.vista = VISTA.intersectsSphere(PALLA); this.dettaglia(a);
    const nuovo = a.stato !== z.stato || z.tStato < a.tStato - 1e-4, ogni = !a.vista ? (a.d < 5 ? L.ogni : L.nascosto) : a.d > L.lontano ? L.ogni : 0;
    if (!nuovo && a.attesa + 1e-4 < ogni) { if (!a.dove) this.posto(a, a.bx + si * a.avanti + a.sx, a.bz + co * a.avanti + a.sz, a.bg); return; } // chi e' lontano si sposta sempre, la posa la cambia ogni tanto
    const T = Math.max(a.attesa, 1e-4), passo = (a.bx - a.lx) * si + (a.bz - a.lz) * co; a.attesa = 0; a.omega += (angolo(a.bg - a.lg) / T - a.omega) * Math.min(1, T * 10); a.v += (passo / T - a.v) * (1 - Math.exp(-T / .07)); a.lx = a.bx; a.lz = a.bz; a.lg = a.bg; a.stato = z.stato; a.tStato = z.tStato; a.dove = null; a.fisso = false;
    switch (z.stato) {
      case 'strappa': this.strappa(a, z, T, nuovo); break;
      case 'scavalca': this.scavalca(a, z, T, nuovo); break;
      case 'attacca': this.attacca(a, z, nuovo); break;
      case 'barcolla': this.barcolla(a, z, T, nuovo); break;
      case 'urla': this.urla(a, z, nuovo); break;
      default: this.cammina(a, z, T, a.v);
    }
    // la clip va avanti; se porta il corpo piu' in la' di dove lo mette la partita, la differenza resta in `avanti`
    const o = a.ora, t0 = o.t; o.t += T * o.ritmo; if (this.evento) o.clip.passati(t0, o.t, o.s, n => this.evento(z.id, n));
    if (o.clip.avanza && !a.dove && !a.fisso) { const strada = (o.clip.avanti(o.t) - o.clip.avanti(t0)) * a.ks; if (o.nuova) a.slancio = stringi(a.v - strada / T, -2, 3); a.slancio *= Math.exp(-T * 12); a.avanti += strada - passo + a.slancio * T; } o.nuova = false; // la velocita' che aveva non sparisce in un fotogramma
    const davanti = ex * si + ez * co, lato = ex * co - ez * si; if (davanti > 0 && a.d < 2) { let spazio = 9; for (const [b, raggio] of this.lontane) { const r = a.striscia ? .15 : raggio, x = a.P[b] * a.scala - lato; if (Math.abs(x) < r) spazio = Math.min(spazio, davanti - Math.sqrt(r * r - x * x) - a.P[b + 2] * a.scala); } spazio = Math.max(-.35, spazio); if (a.avanti > spazio) a.avanti += (spazio - a.avanti) * (1 - Math.exp(-T * 14)); } // faccia e spalle non entrano nella telecamera
    a.avanti = stringi(a.avanti, -.4, .9); a.xP = a.x; a.zP = a.z; a.giroP = a.giro; a.dtP = T; let [px, pz] = a.dove ? a.dove(o) : [a.bx + si * a.avanti, a.bz + co * a.avanti]; if (!!a.dove !== a.portato) { a.portato = !!a.dove; a.sx = a.x - px; a.sz = a.z - pz; } // davanzale: comincia e finisce da dove si trova
    const k = Math.exp(-T / .1); a.sx *= k; a.sz *= k; px += a.sx; pz += a.sz; if (a.dove) { a.bx = a.lx = px; a.bz = a.lz = pz; } this.posto(a, px, pz, a.bg);
    const wx = cx - px, wz = cz - pz; this.occhi = [(wx * co - wz * si) / a.scala, cy / a.scala, (wx * si + wz * co) / a.scala]; if (a.pronto) this.guarda(a, T); this.molleggia(a, T); this.posa(a, T);
  }

  // La partita sposta e gira gli zombie a scatti: qui posto e direzione (bx, bz, bg) la seguono morbidi. In mezzo alla folla chi aspetta il suo turno non gira su se stesso: guarda il
  // giocatore, cammina nella direzione in cui si sposta davvero e, se e' poca strada, all'indietro.
  segue(a, z, dt, cx, cz) {
    const lontano = Math.hypot(z.x - a.bx, z.z - a.bz), u = lontano > 1 ? 1 : 1 - Math.exp(-dt / (.05 + .05 * a.fila)), dx = (z.x - a.bx) * u, dz = (z.z - a.bz) * u, q = 1 - Math.exp(-dt / .14); a.bx += dx; a.bz += dz;
    if (lontano < 1) { a.ux += (dx / dt - a.ux) * q; a.uz += (dz / dt - a.uz) * q; } const v = Math.hypot(a.ux, a.uz), fila = z.stato === 'insegue' && (z.dist ?? 0) < a.d + 1 ? liscio((3.8 - a.d) / 1.2) : 0; a.fila += (fila - a.fila) * (1 - Math.exp(-dt * 5)); let giro = z.giro;
    if (a.fila > .02) { const verso = Math.atan2(cx - a.bx, cz - a.bz); let da = angolo(Math.atan2(a.ux, a.uz) - verso); a.indietro = v < 1.1 && Math.abs(da) > (a.indietro ? 1.7 : 2.2); if (a.indietro) da = angolo(da + Math.PI); giro += angolo(verso + da * liscio((v - .3) / .5) - giro) * a.fila; } else a.indietro = false;
    const svelto = liscio((v - 1.2) / 1.5), colpisce = z.stato === 'attacca', w = colpisce ? 14 : 9 + 11 * svelto, massimo = colpisce ? 6 : 3.4 + 4 * svelto; a.wg = stringi(a.wg + (w * w * angolo(giro - a.bg) - 2 * w * a.wg) * dt, -massimo, massimo); a.bg = lontano > 1 ? giro : angolo(a.bg + a.wg * dt);
  }

  posto(a, x, z, giro) { a.x = x; a.z = z; a.giro = giro; a.gruppo.position.set(x, quota(z), z); a.gruppo.rotation.y = giro; }

  dettaglia(a) {
    const [s, l] = this.livello.dettaglio; let k = Math.max(a.dettaglio, 0); if (k < 2 && a.d > (k ? l : s) * 1.06) k = a.d > l * 1.06 ? 2 : 1; else if (k > 0 && a.d < (k > 1 ? l : s) * .94) k = a.d < s * .94 ? 0 : 1; const ombra = a.d < this.livello.ombra;
    if (k !== a.dettaglio) { if (a.dettaglio >= 0) for (const m of a.livelli[a.dettaglio]) m.visible = false; for (const m of a.livelli[k]) m.visible = true; a.dettaglio = k; } for (const m of a.livelli[k]) m.castShadow = ombra;
  }

  // ---- che movimento fare ----
  suona(a, clip, t, s, sfuma) { a.ora = { clip, t, s, ritmo: 1, nuova: true }; a.sfuma = sfuma; } // `sfuma`: secondi per arrivarci

  // Cammina, corre, striscia o aspetta: la clip va alla velocita' della strada vera.
  cammina(a, z, T, vel) {
    const perde = Math.sign(a.avanti) * Math.min(Math.abs(a.avanti), T * (.06 + .4 * Math.abs(vel))); a.avanti -= perde; // l'anticipo preso colpendo si perde camminando un po' piu' piano: i piedi non scivolano
    const va = (vel - perde / T) / a.ks, v = Math.max(Math.abs(va), Math.abs(a.omega) * .2 / a.ks), segno = va < 0 && a.indietro ? -1 : 1, parte = z.tStato < .6 && (z.stato === 'insegue' || z.stato === 'arriva') ? 1 : 0; let f = a.fam; // chi sta ripartendo non passa per la posa da fermo
    a.tFam += T; a.striscia = !!z.striscia;
    if (a.striscia) f = STRISCIA; else if (f < 0 || f === STRISCIA) f = Math.max(parte, v < SU[0] ? 0 : v < SU[1] ? 1 : v < SU[2] ? 2 : 3); else if (a.tFam > .2) { while (f < 3 && v > SU[f]) f++; while (f > parte && v < GIU[f]) f--; }
    if (a.numero) { const o = a.ora, avanza = !!o.clip.avanza; if (o.t < o.clip.durata - .12 && (avanza ? v > .5 : f === 0)) { o.ritmo = avanza ? stringi(v * o.clip.durata / o.clip.strada, .8, 1.35) : 1; return; } a.numero = null; a.fam = -1; }
    if (f !== a.fam) {
      const c = a.andature[f], o = a.ora, passi = a.fam > 0 && a.fam < STRISCIA && f > 0 && f < STRISCIA, sx = a.P[this.o.pSx * 3 + 2] > a.P[this.o.pDx * 3 + 2];
      this.suona(a, c, f === 0 || f === STRISCIA ? (f ? 0 : a.caso() * c.durata) : c.daFase(passi ? o.clip.fase(o.t, o.s) : sx ? .04 : .54, a.specchio, Math.floor(a.caso() * 9)), a.specchio, f === 0 ? .35 : passi ? .28 : .22); a.fam = f; a.tFam = 0;
    } else if (f === 0 && a.tFam > 1.2 && a.d < 14 && a.caso() < T * .1) this.unaVolta(a, a.caso() < .5 ? 'urlo' : 'fiuta'); else if (f === 1 && a.d > 3 && v > .75 && v < 1.35 && a.stato === 'insegue' && a.caso() < T * .02) this.unaVolta(a, 'inciampo');
    if (!a.numero) a.ora.ritmo = a.fam === 0 ? a.calma : segno * stringi(v / a.ora.clip.vel, a.fam === STRISCIA ? .12 : .3, 1.7);
  }

  unaVolta(a, nome) { a.numero = nome; this.suona(a, this.clip[nome], 0, a.caso() < .5, .3); }

  // Lo strappo della clip cade quando la partita toglie l'asse.
  strappa(a, z, T, nuovo) {
    const c = this.clip.strappa, e = this.entrate?.[z.entrata]; if (e && !e.assi) return this.cammina(a, z, T, 0); // assi finite: aspetta il suo turno
    if (nuovo || a.ora?.clip !== c) { this.suona(a, c, a.caso() * .1, a.specchio, .25); a.fam = -1; a.numero = null; } a.avanti *= Math.exp(-T * 5); a.fisso = true;
    const o = a.ora, resta = Math.max((REGOLE.strappa[z.passo] ?? 1.6) - (z.tAsse ?? 0), .02); let manca = c.quando('strappo') - o.t % c.durata; if (manca < 0) manca += c.durata; if (manca < .18 && resta > .6) manca += c.durata; o.ritmo = stringi(manca / resta, .5, 1.7);
  }

  scavalca(a, z, T, nuovo) {
    const h = (this.entrate?.[z.entrata]?.davanzale ?? .85) / a.scala; if (h < .35) return this.cammina(a, z, T, a.v); // apertura a terra: si cammina
    if (nuovo) { this.suona(a, this.davanzali.reduce((m, d) => Math.abs(d[0] - h) < Math.abs(m[0] - h) ? d : m)[1], 0, a.caso() < .5, .16); a.fam = -1; a.numero = null; a.avanti = 0; }
    const c = a.ora.clip; this.aTempo(a, z.tStato * c.durata / REGOLE.scavalca); a.dove = o => { const u = c.avanti(o.t) / c.strada; return [z.xa + (z.xb - z.xa) * u, z.za + (z.zb - z.za) * u]; };
  }

  attacca(a, z, nuovo) {
    if (nuovo) {
      let n = a.attacco; if (a.striscia) n = 'striscia_attacco'; else { do n = 1 + Math.floor(a.caso() * (a.d > 1.05 ? 5 : 4)); while (n === a.attacco); a.attacco = n; n = `attacco_${n}`; }
      this.suona(a, this.clip[n], z.tStato, a.caso() < .5, .24); a.fam = -1; a.numero = null;
    }
    a.fisso = !!z.torna && z.torna !== 'insegue'; this.aTempo(a, z.tStato); // attraverso la finestra resta dov'e'
  }

  // L'infermiera si ferma e urla: la clip dura quanto l'urlo.
  urla(a, z, nuovo) {
    if (a.striscia) return this.cammina(a, z, 1e-4, 0); if (nuovo) { this.suona(a, this.clip.urlo, z.tStato, a.caso() < .5, .2); a.fam = -1; a.numero = null; } this.aTempo(a, z.tStato);
  }

  aTempo(a, t) { a.ora.ritmo = stringi(1 + (t - a.ora.t) * 5, .5, 2); } // la clip insegue l'orologio della partita senza saltare

  barcolla(a, z, T, nuovo) {
    if (nuovo ? z.striscia && a.striscia : a.fam >= 0) return this.cammina(a, z, T, a.v); // chi e' gia' a terra sussulta e basta
    a.fisso = !!z.torna && z.torna !== 'insegue'; if (!nuovo) return;
    const c = a.colpo && this.tempo - a.colpo.t < .3 ? a.colpo : null, zona = c?.zona ?? 'busto', destra = c ? c.x < 0 : a.caso() < .5; let n = 'colpito_davanti', s = a.caso() < .5;
    if (z.striscia) { n = 'crolla'; a.striscia = true; } else if (c && c.dz > .4) n = 'colpito_dietro'; else if (zona === 'testa' || zona === 'collo') n = 'colpito_testa'; else if (zona === 'gamba') { n = 'colpito_gamba'; s = destra; } else if (zona === 'braccio' || (c && Math.abs(c.x) > .09)) { n = destra ? 'colpito_spalla_dx' : 'colpito_spalla_sx'; s = false; }
    this.suona(a, this.clip[n], 0, s, .14); a.fam = -1; a.numero = null; a.ora.ritmo = stringi(a.ora.clip.durata * (z.striscia ? 1 : .85) / (z.durata || .8), .9, 1.35);
  }

  // ---- sopra la clip: sguardo, portamento, sussulti ----
  guarda(a, T) {
    const h = this.o.testa, { W, P } = a, x = this.occhi[0] - P[h * 3], y = this.occhi[1] - P[h * 3 + 1], z = this.occhi[2] - P[h * 3 + 2]; ruota(V, 0, W, h * 4, 0, 1, 0);
    const lato = Math.atan2(x, z), quanto = SGUARDO[a.stato] * liscio((2.4 - Math.abs(lato)) / .9) * (a.d < 14 ? 1 : .5), u = 1 - Math.exp(-T * 6);
    a.gy += (stringi(angolo(lato - Math.atan2(V[0], V[2]) + a.gy) * quanto, -.9, .9) - a.gy) * u; a.gp += (stringi((Math.atan2(y, Math.hypot(x, z)) - Math.asin(stringi(V[1], -1, 1)) + a.gp) * quanto, -.6, .5) - a.gp) * u;
  }

  molleggia(a, T) { if (a.scosso <= 0) return; a.scosso -= T; const { molle: m, scatti: v } = a, n = Math.ceil(T * 90), h = T / n; if (a.scosso <= 0) { m.fill(0); v.fill(0); return; } for (let k = 0; k < n; k++) for (let i = 0; i < 12; i++) { v[i] -= (OMEGA * OMEGA * m[i] + SMORZA * v[i]) * h; m[i] += v[i] * h; } }

  // rotazione in piu' di un osso, negli assi del personaggio: `sguardo` quota dello sguardo, `parte` quota della molla `i`
  extra(a, o, sguardo, parte, i) {
    const { molle: m, porta: p, gy, gp } = a; vettore(Q, 0, (m[i] + p[i]) * parte, (m[i + 1] + p[i + 1]) * parte, (m[i + 2] + p[i + 2]) * parte); asse(Q, 4, Math.cos(gy), 0, -Math.sin(gy), -gp * sguardo); asse(Q, 8, 0, 1, 0, gy * sguardo); prodotto(Q, 4, Q, 4, Q, 8); prodotto(this.E, o * 4, Q, 0, Q, 4);
  }

  // Cambio di movimento: quanto la posa di adesso e' diversa da quella nuova, e a che velocita' si stava muovendo.
  stacca(a, { clip, t, ritmo }, altro, T) {
    const { q, r, qP, rP, dq, vq, dr, vr } = a, { q1, r1, q2, r2 } = this, p = 1 / T, d = 1 / a.dtQ; clip.posa(t - T * ritmo, q1, r1, altro); clip.posa(t, q2, r2, altro); a.tDa = 0; a.w = 4.4 / a.sfuma;
    for (let i = 0, j = 0; j < q.length; i += 3, j += 4) { scarto(dq, i, q, q1, j); scarto(V, 0, q, qP, j); scarto(V, 3, q2, q1, j); let x = V[0] * d - V[3] * p, y = V[1] * d - V[4] * p, z = V[2] * d - V[5] * p; const g = Math.hypot(x, y, z), l = g > 12 ? 12 / g : 1; vq[i] = x * l; vq[i + 1] = y * l; vq[i + 2] = z * l; }
    for (let i = 0; i < 3; i++) { dr[i] = r[i] - r1[i]; vr[i] = (r[i] - rP[i]) * d - (r2[i] - r1[i]) * p; }
    V.fill(0); for (const o of this.tronco) for (let i = 0; i < 3; i++) V[i] += dq[o * 3 + i]; const testa = Math.hypot(...dr) + .4 * Math.hypot(V[0], V[1], V[2]); // strada che deve fare la testa (circa): se e' tanta ci mette di piu', cosi' non parte di scatto
    a.w = Math.min(a.w, Math.sqrt((a.sfuma < .2 ? 220 : 90) / Math.max(testa, .01)));
  }

  posa(a, T) {
    const { sch, k } = a.corpo, { molle: m } = a, o = a.ora, { o: O, E } = this, altro = o.s ? sch.altro : null; if (a.sfuma && a.pronto) this.stacca(a, o, altro, T); a.sfuma = 0;
    [a.q, a.qP] = [a.qP, a.q]; [a.r, a.rP] = [a.rP, a.r]; const { q, r, dq, vq, dr, vr } = a; o.clip.posa(o.t, q, r, altro); a.tDa += T;
    if (a.tDa * a.w < 7) { // lo scarto dal movimento di prima si spegne come una molla smorzata, partendo con la velocita' che aveva
      const t = a.tDa, e = Math.exp(-a.w * t), x = (1 + a.w * t) * e, v = t * e; for (let i = 0, j = 0; j < q.length; i += 3, j += 4) { vettore(Q, 0, dq[i] * x + vq[i] * v, dq[i + 1] * x + vq[i + 1] * v, dq[i + 2] * x + vq[i + 2] * v); prodotto(q, j, Q, 0, q, j); } for (let i = 0; i < 3; i++) r[i] += dr[i] * x + vr[i] * v;
    }
    this.torci(a); const c = O.collo * 4; for (const l of [O.cSx * 4, O.cDx * 4]) { E[l] = -E[c]; E[l + 1] = -E[c + 1]; E[l + 2] = -E[c + 2]; E[l + 3] = E[c + 3]; } // nello scheletro le clavicole stanno attaccate al collo: il collo gira, le spalle no
    [a.W, a.Wp, a.P, a.Pp] = [a.Wp, a.W, a.Pp, a.P]; for (let i = 0; i < 3; i++) RAD[i] = r[i] * k; sch.mondo(q, RAD, a.W, a.P, E, this.ha);
    const liberi = a.striscia || !!a.dove, giu = l => !liberi && this.appoggi.giu(o.clip, o.t, o.s, l); a.corpo.piedi.pianta(a.passi, a.W, a.P, a.x, a.z, a.giro, a.scala, T, giu(0), giu(1)); this.rifinisci(a, T, liberi); sch.matrici(a.W, a.P, a.ossa.boneMatrices); a.ossa.cambiate = true;
    a.dtQ = T; if (!a.pronto) { a.Wp.set(a.W); a.Pp.set(a.P); a.qP.set(q); a.rP.set(r); a.pronto = true; }
  }

  // rotazioni in piu' di busto, collo, testa e braccia prima di calcolare le ossa; ritocchi dopo averle calcolate (qui: braccia che non passano dove non devono)
  torci(a) { const { o: O, E } = this, { molle: m } = a; this.extra(a, O.s1, .15, .5, 0); this.extra(a, O.s2, .20, .5, 0); this.extra(a, O.collo, .25, .45, 3); this.extra(a, O.testa, .40, .55, 3); vettore(E, O.bSx * 4, m[6], m[7], m[8]); vettore(E, O.bDx * 4, m[9], m[10], m[11]); }
  rifinisci(a, T, liberi) { if (a.vista && a.d < 12) this.braccia.scansa(a, a.d < 1.7 ? this.occhi : null, liberi || a.stato === 'strappa' ? null : this.collisione, T); else a.schiva.fill(0); }

  // ---- colpi ----
  // `d`: dove va il proiettile. Il pezzo colpito si gira attorno alla sua giuntura, il resto lo segue in ritardo.
  colpisci({ id, osso, p, d, forza = 1 }) {
    const a = this.attori.get(id); if (!a || a.caduta || !a.ora) return; const { o } = this, P1 = a.P, s = a.scala, si = Math.sin(a.giro), co = Math.cos(a.giro), zona = ZONA[osso] ?? 'busto', wx = p[0] - a.x, wz = p[2] - a.z;
    const x = (wx * co - wz * si) / s, y = p[1] / s, z = (wx * si + wz * co) / s, dx = d[0] * co - d[2] * si, dy = d[1], dz = d[0] * si + d[2] * co, f = Math.min(forza, 5) ** .7; a.colpo = { t: this.tempo, zona, x, dz }; a.scosso = 1.1;
    const spinge = (gruppo, perno, quanto) => { const b = perno * 3; let rx = x - P1[b], ry = y - P1[b + 1], rz = z - P1[b + 2]; const l = Math.max(.3, Math.hypot(rx, ry, rz)); rx /= l; ry /= l; rz /= l; const i = gruppo * 3, v = a.scatti; v[i] += (ry * dz - rz * dy) * quanto * f; v[i + 1] += (rz * dx - rx * dz) * quanto * f; v[i + 2] += (rx * dy - ry * dx) * quanto * f; const g = Math.hypot(v[i], v[i + 1], v[i + 2]); if (g > 11) for (let k = 0; k < 3; k++) v[i + k] *= 11 / g; };
    if (zona === 'testa' || zona === 'collo') { spinge(1, o.collo, 9); spinge(0, o.schiena, 1.6); } else if (zona === 'braccio') { const destro = osso.includes(' R '); spinge(destro ? 3 : 2, destro ? o.bDx : o.bSx, 8); spinge(0, o.schiena, 2.2); } else if (zona === 'gamba') spinge(0, o.schiena, 1.8); else { spinge(0, o.schiena, 5); spinge(1, o.schiena, -2.4); }
  }

  uccidi({ id, osso = 'Bip01 Spine2', p = null, d = null, forza = 1, arma = null }) {
    const a = this.attori.get(id); if (!a || a.caduta || !a.ora) return; const { corpo: { sch, fisico, cadute }, scala: s } = a, K = cadute.pop() ?? new Caduta(fisico), { num } = fisico, zona = ZONA[osso] ?? 'busto';
    this.nelMondo(a.W, a.P, a.giro, 0, 0, this.W1, this.P1); this.nelMondo(a.Wp, a.Pp, a.giroP, (a.xP - a.x) / s, (a.zP - a.z) / s, this.W2, this.P2);
    K.ox = a.x; K.oz = a.z; K.libero = [a.bx, a.bz]; K.scala = s; K.collisione = this.collisione; K.inizia(this.W1, this.P1, this.W2, this.P2, Math.max(a.dtP, 1 / 240));
    const modo = arma === 'pompa' && forza > 3.5 ? 'pompa' : zona === 'testa' || zona === 'collo' ? 'testa' : zona === 'gamba' ? 'gamba' : 'busto', m = MORTI[modo]; K.spegni(m, a.caso, modo === 'gamba' ? num[osso.includes(' R ') ? 'coscia dx' : 'coscia'] : -1);
    if (d) { let b = fisico.di[sch.indice[osso]]; if (!(b >= 0)) b = zona === 'collo' ? num.testa : num.busto; const q = Math.min(m.corpo * forza, 1.6); K.colpo(b, (p[0] - a.x) / s, p[1] / s, (p[2] - a.z) / s, ...d, Math.min(m.colpo * forza, modo === 'testa' ? 3.5 : 2.4)); K.spinta(d[0] * q, modo === 'pompa' ? .25 : 0, d[2] * q); }
    a.caduta = K; this.aTerra.push(K); a.W.set(this.W1); a.P.set(this.P1); sch.matrici(a.W, a.P, a.ossa.boneMatrices); a.ossa.cambiate = true; a.gruppo.position.set(a.x, quota(a.z), a.z); a.gruppo.rotation.y = 0;
  }

  // Dal riferimento del personaggio agli assi del mondo (l'origine resta ai piedi).
  nelMondo(W, P, giro, x, z, W1, P1) {
    const si = Math.sin(giro), co = Math.cos(giro); asse(Q, 0, 0, 1, 0, giro); for (let i = 0, k = 0; i < W.length; i += 4, k += 3) { prodotto(W1, i, Q, 0, W, i); const a = P[k], b = P[k + 2]; P1[k] = a * co + b * si + x; P1[k + 1] = P[k + 1]; P1[k + 2] = b * co - a * si + z; }
  }

  giace(a, z, dt, cx, cz) {
    this.qui[0] = cx; this.qui[1] = cz;
    const K = a.caduta, b = this.o.bacino * 3, { sch } = a.corpo; if (K.passo(dt, this.aTerra, this.qui)) { K.scrivi(a.W, a.P); sch.matrici(a.W, a.P, a.ossa.boneMatrices); a.ossa.cambiate = true; a.sfera.center.set(a.P[b], a.P[b + 1], a.P[b + 2]); }
    a.d = Math.hypot(a.x + a.P[b] - cx, a.z + a.P[b + 2] - cz); this.dettaglia(a); if (z.stato === 'via' && !a.affonda) a.affonda = 1e-6;
    if (a.affonda) { a.affonda += dt / REGOLE.sparisce; a.gruppo.position.y = quota(a.z) - .45 * a.affonda * a.affonda; if (a.affonda >= 1) a.gruppo.visible = false; }
  }

  // ---- domande ----
  // Il primo zombie vivo sulla strada del proiettile (direzione lunga 1): {id, zona, t, osso} oppure null.
  raggio(ox, oy, oz, dx, dy, dz, max = 100) {
    let chi = null, zona = '', osso = '';
    for (const a of this.attori.values()) {
      if (a.caduta || !a.ora) continue; const h = oy - quota(a.z), x = a.x - ox, y = .9 - h, z = a.z - oz, t = x * dx + y * dy + z * dz; if (t < -1.35 || t > max + 1.35 || x * x + y * y + z * z - t * t > 1.9) continue;
      const si = Math.sin(a.giro), co = Math.cos(a.giro), k = 1 / a.scala; if (!a.corpo.bersagli.raggio(a.W, a.P, (z * si - x * co) * k, h * k, -(x * si + z * co) * k, (dx * co - dz * si) * k, dy * k, (dx * si + dz * co) * k, max, ESITO)) continue; max = ESITO.t; zona = ESITO.zona; osso = ESITO.osso; chi = a.id;
    }
    return chi === null ? null : { id: chi, zona, t: max, osso };
  }

  // Il centro della testa o del petto nel mondo, com'è in questo istante: lì mirano i colleghi.
  centro(z, zona) {
    const a = this.attori.get(z.id); if (!a || a.caduta || !a.ora) return null; const c = a.corpo.bersagli.centro(a.W, a.P, zona, CENTRO), si = Math.sin(a.giro), co = Math.cos(a.giro), k = a.scala; return [a.x + (c[0] * co + c[2] * si) * k, quota(a.z) + c[1] * k, a.z + (c[2] * co - c[0] * si) * k];
  }

  // Dove sta un osso nel mondo.
  punto(id, osso, dove = new THREE.Vector3()) {
    const a = this.attori.get(id); if (!a) return null; const i = a.corpo.sch.indice[osso] * 3, { P, scala: s } = a, g = a.caduta ? 0 : a.giro, si = Math.sin(g), co = Math.cos(g);
    return dove.set(a.x + (P[i] * co + P[i + 2] * si) * s, a.gruppo.position.y + P[i + 1] * s, a.z + (P[i + 2] * co - P[i] * si) * s);
  }

  // Capsule per l'ombra morbida ai piedi: [ax, ay, az, bx, by, bz, raggio]. In piedi una dalle caviglie al petto, a terra una per il busto e una per le gambe.
  ombre(quante = 12) {
    const l = this.capsule, { o } = this, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), nomi = Object.values(this.corpi)[0].sch.nomi; l.length = 0;
    for (const a of [...this.attori.values()].filter(a => a.ora && a.d < 12 && !a.affonda).sort((a, b) => a.d - b.d)) {
      if (l.length >= quante) break; this.punto(a.id, nomi[o.pSx], A).add(this.punto(a.id, nomi[o.pDx], B)).multiplyScalar(.5); this.punto(a.id, nomi[o.s2], C); this.punto(a.id, nomi[o.bacino], D);
      if (a.caduta || a.striscia) l.push([D.x, D.y, D.z, C.x, C.y, C.z, .16], [D.x, D.y, D.z, A.x, A.y, A.z, .1]); else l.push([A.x, Math.max(A.y, .1), A.z, C.x, C.y, C.z, .19]);
    }
    return l;
  }
}
