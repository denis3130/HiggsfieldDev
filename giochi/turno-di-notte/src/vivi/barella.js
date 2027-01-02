// La barella del soccorso in scena: carrello dell'ospedale, maniglie, flebo, coperta, e il defibrillatore col cuore del paziente che batte sullo schermo.
//   const b = await BarellaViva.carica({ materiale: m => luci.mobile(m) }); scena.add(b.gruppo); b.aggiorna(dt, P.missione);   b.paziente si passa a Vivi insieme alle persone
//   b.alBattito = (cuore) => {}   un colpo di cuore sullo schermo (il suono lo mette chi ascolta)
import * as THREE from '../../lib/three/three.module.js';
import { caricaModello } from '../render/modello.js';
import { quota } from '../mondo/quota.js';

const LETTO = { y: .665, z: -.235 };                    // dove poggia il bacino del paziente (come in strumenti/arredi_medici/corpo_steso.py)
const RUOTE = .62;                                     // mezza distanza tra le ruote davanti e quelle dietro
const ELETTRODI = [-.30, -.50];                        // z: da dove i cavi cominciano a seguire il petto, e dove lo seguono del tutto
const RIPIANO = { y: .963, z: .672 };                   // il defibrillatore, rivolto a chi spinge
const SCHERMO = { l: 256, a: 192, ogni: 1 / 14, vel: 62 }; // punti dello schermo; ogni quanto si ridisegna; punti di traccia al secondo
const cerca = (x, c, s) => Math.exp(-(((x - c) / s) ** 2));
const onda = f => .13 * cerca(f, .14, .030) - .12 * cerca(f, .246, .010) + cerca(f, .270, .0125) - .27 * cerca(f, .298, .013) + .25 * cerca(f, .50, .052); // onda P, QRS, onda T
const battiti = c => c > 50 ? 94 + (100 - c) * .62 : 125 + (50 - c) * 1.05;   // il cuore che cede corre

export class BarellaViva {
  static async carica({ dir = 'assets/arredi/', materiale = null } = {}) {
    return new BarellaViva(await Promise.all(['barella', 'barella_soccorso', 'defibrillatore'].map(n => caricaModello(`${dir}${n}.json`))), materiale);
  }

  constructor([letto, extra, cuore], materiale) {
    this.gruppo = new THREE.Group(); this.gruppo.name = 'barella viva'; this.gruppo.visible = false; this.carro = new THREE.Group(); this.gruppo.add(this.carro); cuore.gruppo.position.set(0, RIPIANO.y, RIPIANO.z); cuore.gruppo.rotation.y = Math.PI;
    const tela = this.tela = document.createElement('canvas'); tela.width = SCHERMO.l; tela.height = SCHERMO.a; this.c = tela.getContext('2d', { alpha: false }); this.c.fillStyle = '#020504'; this.c.fillRect(0, 0, SCHERMO.l, SCHERMO.a);
    const t = this.figura = new THREE.CanvasTexture(tela); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    for (const m of [letto, extra, cuore]) {
      this.carro.add(m.gruppo); for (const q of m.materiali) { if (q.name === 'schermo') { q.emissiveMap = t; q.emissive.setScalar(1.7); } materiale?.(q); }
      m.gruppo.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.raycast = () => {}; } });
    }
    // i cavi del cuore: una serie per paziente; l'ultimo tratto sta attaccato al petto e si muove col respiro
    this.cavi = {}; for (const [n, [m]] of Object.entries(extra.pezzi)) if (n.startsWith('cavi_')) { const a = m.geometry.attributes.position, da = Float32Array.from(a.array), w = new Float32Array(a.count), E = ELETTRODI; a.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < a.count; i++) { const z = da[i * 3 + 2]; w[i] = Math.min(1, Math.max(0, (E[0] - z) / (E[0] - E[1]))); w[i] *= w[i] * (3 - 2 * w[i]); } m.visible = false; this.cavi[n.slice(5)] = { m, a, da, w }; }
    this.paziente = { id: 'paziente', corpo: 'paziente1', stato: 'steso', giocatore: { x: 0, y: 0, z: 0, giro: 0 }, perno: this.carro, letto: LETTO, respiro: 1, sussulto: 0 };
    Object.assign(this, { alBattito: null, fase: 0, testina: 0, tDisegno: 0, yP: null, molle: new Float32Array(6), strada: 0, vP: 0, tempo: 0 });
  }

  // `m`: la missione (fase, barella, cuore da 0 a 1, paziente); `carico`: dove sta mentre sale sull'ambulanza (Ambulanza.carico). Ritorna true se c'è qualcosa da vedere.
  aggiorna(dt, m, carico = null) {
    const b = m.barella, si = !!carico || b.attiva && !!b.paziente, g = this.gruppo; if (g.visible !== si) { g.visible = si; if (si) this.nuovo(); } if (!si || !(dt > 0)) return si; this.tempo += dt; let q = carico;
    if (!q) { const l = RUOTE * Math.cos(b.giro), a = quota(b.z + l), d = quota(b.z - l); q = { x: b.x, y: (a + d) / 2, z: b.z, giro: b.giro, su: Math.atan2(a - d, 2 * RUOTE), v: b.v }; }
    g.position.set(q.x, q.y, q.z); g.rotation.set(-q.su, q.giro, 0, 'YXZ'); this.strada += Math.abs(q.v) * dt; this.sobbalza(dt, q.v, this.strada);
    const p = this.paziente, c = 100 * m.cuore; if (b.paziente) p.corpo = b.paziente.corpo; Object.assign(p.giocatore, { x: q.x + Math.sin(q.giro) * LETTO.z, y: q.y + LETTO.y, z: q.z + Math.cos(q.giro) * LETTO.z, giro: q.giro }); p.respiro = m.fase === 'perso' ? 0 : 1 + .9 * (1 - c / 100); p.sussulto = Math.max(0, p.sussulto - dt * 2.2);
    this.batte(dt, c); return true;
  }
  nuovo() { this.molle.fill(0); this.testina = 0; this.yP = null; this.c.fillStyle = '#020504'; this.c.fillRect(0, 0, SCHERMO.l, SCHERMO.a); this.paziente.sussulto = 0; }

  // `petto(out)`: di quanto il petto si è mosso dalla posa in cui sono stati messi gli elettrodi (spostamento, nel riferimento della barella)
  respira(petto) {
    for (const [n, k] of Object.entries(this.cavi)) k.m.visible = n === this.paziente.corpo; const k = this.cavi[this.paziente.corpo]; if (!k || !petto) return;
    const { a, da, w } = k, A = a.array, [x, y, z] = petto; if (Math.hypot(x - (k.x ?? 9), y - k.y, z - k.z) < .0004) return; k.x = x; k.y = y; k.z = z; for (let i = 0, j = 0; i < w.length; i++, j += 3) if (w[i] > 0) { A[j] = da[j] + x * w[i]; A[j + 1] = da[j + 1] + y * w[i] + .014 * w[i] * (1 - w[i]); A[j + 2] = da[j + 2] + z * w[i]; } a.needsUpdate = true;
  }

  // ruote sul pavimento vero: trema quando corre, si inclina quando parte, frena o gira, e prende i colpi
  urto(lato = 0, forza = 1) { const v = this.molle; v[3] += .9 * forza; v[4] += (lato || (Math.random() - .5)) * 1.1 * forza; v[5] += .30 * forza; }
  scarica() { this.paziente.sussulto = 1; }              // defibrillatore: il corpo scatta
  sobbalza(dt, vel, s) {
    const v = this.molle, k = Math.min(1, Math.abs(vel) / 1.6), acc = Math.max(-4, Math.min(4, (vel - this.vP) / dt)); this.vP = vel; v[3] += acc * .010;
    const n = Math.ceil(dt * 120), h = dt / n; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { v[j + 3] += (-340 * v[j] - 15 * v[j + 3]) * h; v[j] += v[j + 3] * h; }
    const c = this.carro; c.position.y = Math.max(-.004, (.0016 * Math.sin(s * 41) + .0011 * Math.sin(s * 67 + 1)) * k + .25 * Math.abs(v[2])); c.rotation.set((.0016 * Math.sin(s * 29 + .6) + .0009 * Math.sin(s * 53)) * k + v[0] * .35, 0, (.0022 * Math.sin(s * 23) + .0011 * Math.sin(s * 47 + 2)) * k + v[1] * .30);
  }

  // ---- il cuore sullo schermo ----
  batte(dt, cuore) {
    const bpm = cuore > 0 ? battiti(cuore) : 0, f0 = this.fase; this.fase += dt * bpm / 60; if (Math.floor(this.fase - .27) > Math.floor(f0 - .27)) this.alBattito?.(cuore); this.tDisegno += dt; if (this.tDisegno < SCHERMO.ogni) return;
    const T = this.tDisegno, { c } = this, { l, a, vel } = SCHERMO, n = Math.max(1, Math.round(T * vel)), alto = 104, base = 70, rosso = cuore < 25, colore = rosso ? '#ff4b38' : cuore < 50 ? '#ffd23c' : '#47ff86'; this.tDisegno = 0;
    c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round';
    for (let i = 1; i <= n; i++) {
      const t = this.tempo - T + T * i / n, fa = this.fase - (T - T * i / n) * bpm / 60, fv = rosso ? (1 - cuore / 25) * .8 : 0; let y = bpm ? onda(fa - Math.floor(fa)) * (1 - fv * .6) : 0; if (fv > .3) y += fv * .34 * (Math.sin(t * 31) * Math.sin(t * 7.3 + 1) + .5 * Math.sin(t * 47)); y = base - y * 50 + Math.sin(t * 2.1) * 2;
      const x0 = this.testina, x = x0 + 1; c.fillStyle = '#020504'; c.fillRect(x0 + 1, 0, 14, alto); if (this.yP !== null && x0 > 0) { c.strokeStyle = colore; c.beginPath(); c.moveTo(x0, this.yP); c.lineTo(x, y); c.stroke(); } this.yP = y; this.testina = x >= l ? 0 : x;
    }
    c.fillStyle = '#020504'; c.fillRect(0, alto, l, a - alto); c.fillStyle = '#0d2a1a'; c.fillRect(0, alto, l, 2); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = '600 15px Arial, sans-serif'; c.fillStyle = colore; c.fillText('FC', 10, alto + 22); c.fillStyle = '#4fd8ff'; c.fillText('SpO₂', 158, alto + 22);
    c.font = '700 62px Arial, sans-serif'; c.fillStyle = colore; if (!rosso || this.tempo % .7 < .45) c.fillText(bpm ? String(Math.round(bpm)) : '0', 8, a - 10); c.font = '700 44px Arial, sans-serif'; c.fillStyle = '#4fd8ff'; c.fillText(String(Math.round(bpm ? 78 + .2 * cuore : 0)), 156, a - 12); this.figura.needsUpdate = true;
  }
}
