// L'ambulanza di «Codice rosso»: portelli che si aprono sul vano acceso, rampa, la barella che sale; poi chiude, parte, e ne torna una in retromarcia.
//   const a = await Ambulanza.carica({ materiale: m => luci.mobile(m) }); scena.add(a.gruppo); a.aggiorna(dt, P.missione);
//   a.carico → dove sta la barella mentre sale (si passa a BarellaViva) · a.luce → la luce che esce dai portelli · a.sposta = (x, y, z, giro) => {} · a.evento = nome => {} (portelli, rampa, motore)
import * as THREE from '../../lib/three/three.module.js';
import { caricaModello } from '../render/modello.js';
import { quota, PEDANA } from '../mondo/quota.js';

const GRADI = Math.PI / 180, limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), morbido = t => { t = limita(t); return t * t * (3 - 2 * t); };
const POSTO = { x: -2.6, y: -.1, z: 18.9, giro: 10 * GRADI };
const PORTE = { cerniera: 1.02, z: -2.80, aperte: 166 * GRADI, dentro: [.985, .562, 2.43] };   // mezza larghezza, sotto e sopra del vano tagliato
const TARGA = .56;                                     // la targa sta a cavallo delle due porte: qui passa su quella di destra
const RAMPA = { y: .542, inclina: 21.9 * GRADI, lunga: 1.46, piede: -2.80 - 1.355 };
const PIANO = .556, RUOTE = .62;                       // pavimento del vano; mezza distanza tra le ruote della barella
const SALE = { gira: 1.15, arriva: 3.1, x: .06, prima: -4.86, dentro: -1.02 };  // secondi e metri, nel riferimento dell'ambulanza
const CHIUDE = { porte: [3.05, 3.85], rampa: [2.95, 3.5], via: 3.9 };  // secondi dall'arrivo; `via`: da qui il carico non si vede più
const APRE = { porte: [.25, 1.15], rampa: [1.0, 1.7] };                // secondi da quando è tornata

export class Ambulanza {
  static async carica({ dir = 'assets/arredi/', materiale = null } = {}) { return new Ambulanza(await Promise.all(['ambulanza', 'ambulanza_vano'].map(n => caricaModello(`${dir}${n}.json`))), materiale); }

  constructor([fuori, vano], materiale) {
    const g = this.gruppo = new THREE.Group(), c = this.carro = new THREE.Group(); g.name = 'soccorso vivo'; c.rotation.y = POSTO.giro; c.position.set(POSTO.x, POSTO.y, POSTO.z); g.add(c);
    for (const q of vano.materiali) q.userData.blu = true;      // dentro i lampeggianti non arrivano (vedi Lampeggio.veste)
    for (const m of [fuori, vano]) { for (const q of m.materiali) materiale?.(q); m.gruppo.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.raycast = () => {}; } }); c.add(m.gruppo); }
    const [corpo] = fuori.pezzi.corpo, p = taglia(corpo.geometry); corpo.geometry = p.corpo; this.porte = [-1, 1].map((s, i) => {
      const x = new THREE.Group(), [dentro] = vano.pezzi[i ? 'porta_d' : 'porta_s'], lamiera = new THREE.Mesh(p.porte[i], corpo.material); lamiera.castShadow = lamiera.receiveShadow = true; lamiera.raycast = () => {}; x.position.set(s * PORTE.cerniera, 0, PORTE.z); for (const o of [lamiera, dentro]) { o.position.set(-x.position.x, 0, -x.position.z); x.add(o); } c.add(x); return x;
    });
    const r = this.rampa = new THREE.Group(), [rampa] = vano.pezzi.rampa; r.position.set(0, RAMPA.y, PORTE.z); rampa.position.set(0, -RAMPA.y, -PORTE.z); r.add(rampa); c.add(r);
    const [pedana] = vano.pezzi.pedana; pedana.position.set(0, .004, PEDANA.z); g.add(pedana);
    this.stop = fuori.pezzi.fari?.[0]?.material ?? null; this.luce = { p: new THREE.Vector3(), d: new THREE.Vector3(), k: 0 }; this.da = { x: 0, z: 0, g: 0 }; Object.assign(this, { aperta: 1, fase: 'qui', t: 9, d: 0, carico: null, sposta: null, evento: null, v: 0 }); this.gira(); this.mette();
  }

  aggiorna(dt, m) {
    const a = m.ambulanza; if (a.fase !== this.fase) { this.fase = a.fase; this.t = 0; if (a.fase === 'carica') this.prende(m.barella); } else this.t += dt; const t = a.fase === 'qui' ? this.t : Math.max(this.t, a.t); this.t = t; this.v = dt > 0 ? (a.d - this.d) / dt : 0; this.d = a.d; this.gruppo.visible = true; this.carro.visible = a.fase !== 'via';
    const prima = this.aperta, [p0, p1] = a.fase === 'carica' ? CHIUDE.porte : APRE.porte, [r0, r1] = a.fase === 'carica' ? CHIUDE.rampa : APRE.rampa, kp = limita((t - p0) / (p1 - p0)), kr = morbido((t - r0) / (r1 - r0)); this.aperta = a.fase === 'carica' ? 1 - kp : a.fase === 'qui' ? kp : 0; this.fuori = a.fase === 'carica' ? 1 - kr : a.fase === 'qui' ? kr : 0;
    if (prima === 0 && this.aperta > 0) this.evento?.('apre'); else if (prima > 0 && this.aperta === 0) this.evento?.('chiude'); this.carico = a.fase === 'carica' && t < CHIUDE.via ? this.sale(t, dt) : null; this.mette(); this.gira(); return true;
  }

  // dov'era la barella quando è arrivata, visto dall'ambulanza
  prende(b) { const { x, z, giro: g } = POSTO, c = Math.cos(g), s = Math.sin(g), dx = b.x - x, dz = b.z - z; this.da = { x: dx * c - dz * s, z: dx * s + dz * c, g: Math.atan2(Math.sin(b.giro - g), Math.cos(b.giro - g)) }; this.zP = null; }

  // La gira verso la rampa, poi il verricello la tira su: ogni asse di ruote segue il suo pezzo di terreno.
  sale(t, dt) {
    const k = morbido(t / SALE.gira), u = limita((t - SALE.gira * .82) / (SALE.arriva - SALE.gira * .82)), da = this.da, x = da.x + (SALE.x - da.x) * k, z = da.z + (SALE.prima - da.z) * k + (SALE.dentro - SALE.prima) * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)), g = da.g * (1 - k);
    const c = Math.cos(g), a = this.terreno(z + RUOTE * c), b = this.terreno(z - RUOTE * c), { x: X, y: Y, z: Z, giro: G } = POSTO, C = Math.cos(G), S = Math.sin(G), v = this.zP === null ? 0 : (z - this.zP) / Math.max(dt, 1e-3); this.zP = z;
    return { x: X + x * C + z * S, y: Y + (a + b) / 2, z: Z - x * S + z * C, giro: g + G, su: Math.atan2(a - b, 2 * RUOTE), v };
  }
  terreno(z) { return z >= PORTE.z ? PIANO : z <= RAMPA.piede ? 0 : PIANO * (z - RAMPA.piede) / (PORTE.z - RAMPA.piede); }

  gira() { const q = morbido(this.aperta); this.porte[0].rotation.y = PORTE.aperte * q; this.porte[1].rotation.y = -PORTE.aperte * q; const f = this.fuori ?? 1, e = limita(f / .62), h = morbido((f - .62) / .38); this.rampa.visible = f > 0; this.rampa.position.z = PORTE.z + RAMPA.lunga * (1 - e) + .004; this.rampa.rotation.x = -RAMPA.inclina * h; }
  mette() {
    const { x, y, z, giro } = POSTO, s = Math.sin(giro), c = Math.cos(giro), X = x + s * this.d, Z = z + c * this.d, L = this.luce; this.carro.position.set(X, y, Z); this.sposta?.(X, y, Z, giro);
    L.p.set(X + -2.05 * s, y + 1.72, Z - 2.05 * c); L.d.set(-s, -.12, -c).normalize(); L.k = this.carro.visible ? morbido(this.aperta * 1.6) : 0;
  }
}

// Dalla carrozzeria intera (la stessa dell'altra modalità): i triangoli delle due porte a parte, e il vano aperto nella parete di fondo.
function taglia(g) {
  const nomi = Object.keys(g.attributes), I = g.index.array, P = g.attributes.position.array, N = g.attributes.normal, [X, Y0, Y1] = PORTE.dentro, resta = [], porte = [[], []], extra = Object.fromEntries(nomi.map(n => [n, []])), n0 = g.attributes.position.count; let nuovi = 0; const targa = new Set();
  const leggi = i => Object.fromEntries(nomi.map(n => { const a = g.attributes[n], k = a.itemSize; return [n, Array.from(a.array.subarray(i * k, i * k + k))]; })), mezzo = (a, b, k) => Object.fromEntries(nomi.map(n => [n, a[n].map((v, j) => v + (b[n][j] - v) * k)]));
  const taglio = (l, asse, v, s) => { const r = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], da = s * (a.position[asse] - v), db = s * (b.position[asse] - v); if (da >= 0) r.push(a); if (da * db < 0) r.push(mezzo(a, b, da / (da - db))); }); return r; };
  const metti = l => { if (l.length < 3) return; const b = n0 + nuovi; for (const v of l) { for (const n of nomi) extra[n].push(...v[n]); nuovi++; } for (let i = 1; i < l.length - 1; i++) resta.push(b, b + i, b + i + 1); };
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]], x = t.map(k => P[k * 3]), y = t.map(k => P[k * 3 + 1]), z = t.map(k => P[k * 3 + 2]), zm = Math.min(...z), cx = (x[0] + x[1] + x[2]) / 3;
    if (zm < -2.795 && Math.max(...z) < -2.77 && Math.min(...y) > .525 && Math.max(...y) < 2.505 && Math.max(...x.map(Math.abs)) < 1.07) { const marca = zm < -2.8035 && Math.max(...y) < .70 && Math.max(...x.map(Math.abs)) < .28; if (marca) t.forEach(k => targa.add(k)); porte[marca || cx > 0 ? 1 : 0].push(...t); continue; }
    if (Math.max(...z) < -2.765 && zm > -2.795 && N.getZ(t[0]) < -.8 && Math.max(...y) - Math.min(...y) > .05 && Math.max(...x) > -X && Math.min(...x) < X) { const l = t.map(leggi), c = taglio(taglio(l, 0, -X, 1), 0, X, -1); metti(taglio(l, 0, -X, -1)); metti(taglio(l, 0, X, 1)); metti(taglio(c, 1, Y0, -1)); metti(taglio(c, 1, Y1, 1)); continue; }
    if (zm > -1.6 && Math.max(...z) < -.86 && Math.min(...y) > .44 && Math.max(...y) < .80 && Math.min(...x.map(Math.abs)) < .05) { const l = t.map(leggi); metti(taglio(l, 0, -.62, -1)); metti(taglio(l, 0, .75, 1)); continue; }   // il passaruota attraversava il vano da parte a parte
    resta.push(...t);
  }
  const A = {}; for (const n of nomi) { const a = g.attributes[n], T = a.array.constructor, v = new T(a.array.length + extra[n].length); v.set(a.array); v.set(extra[n].map(q => T === Float32Array ? q : Math.round(q)), a.array.length); A[n] = new THREE.BufferAttribute(v, a.itemSize, a.normalized); } for (const k of targa) A.position.array[k * 3] += TARGA;
  const fai = l => { const r = new THREE.BufferGeometry(); for (const n of nomi) r.setAttribute(n, A[n]); r.setIndex(l); r.computeBoundingSphere(); return r; }; return { corpo: fai(resta), porte: porte.map(fai) };
}
