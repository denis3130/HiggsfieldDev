// Camera alla spalla: orbita morbida, si accosta ai muri senza scatti, con l'aggancio tiene in quadro tutti e due.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';
import { limita, misto, smorza, smorzaAngolo, giro } from './util.js';

const C = CONFIG.camera, V = () => new THREE.Vector3(), _p = V(), _d = V(), _g = V(), _s = V();

export class Camera {
  constructor(camera) {
    this.cam = camera; this.giro = 0; this.alto = C.inclina; this.fuoco = V(); this.mira = V(); this.dist = C.distanza; this.k = 0; this.trauma = 0; this.t = 0;
    this.zoomT = 0; this.zoom = 0; this.corsa = 0; this.alza = 0; this.regia = null; this.riallinea = 0; this.nuova = true; this.riduciScossa = 0; this.base = C.fov; this.verticale = false; this.fermoGuardo = 9;
  }
  // in verticale il campo si allarga e il personaggio sale, così resta sopra i tasti
  quadro(l, a, tocco) {
    this.verticale = a > l; this.cam.aspect = l / a; this.base = this.verticale ? C.fovVerticale : C.fov;
    const giu = tocco && !this.regia ? (this.verticale ? 0.105 : 0.02) : 0; if (giu) this.cam.setViewOffset(l, a, 0, a * giu, l, a); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  dietro(ry, subito) { this.riallinea = subito ? 0 : 0.4; this.vuoleGiro = giro(ry + Math.PI); if (subito) { this.giro = this.vuoleGiro; this.alto = C.inclina; this.nuova = true; } }
  _verso(alto, lato = 0) { const c = Math.cos(alto), g = this.giro + lato; return _d.set(Math.sin(g) * c, Math.sin(alto), Math.cos(g) * c); }
  scossa(q) { this.trauma = Math.min(1, this.trauma + q); }
  vicino(sec) { this.zoomT = Math.max(this.zoomT, sec); }

  aggiorna(dt, sguardo, g, arena, bersaglio) {
    this.t += dt; const cam = this.cam;
    if (this.regia) { this.regia(cam, dt); this.nuova = true; return; }
    const P = g.p.radice.position, muove = Math.abs(sguardo[0]) + Math.abs(sguardo[1]) > 1e-4; this.fermoGuardo = muove ? 0 : this.fermoGuardo + dt;
    if (!bersaglio) this.giro = giro(this.giro - sguardo[0]); this.alto = limita(this.alto + sguardo[1] * (bersaglio ? 0.4 : 1), C.minimo, C.massimo);
    this.k = smorza(this.k, bersaglio ? 1 : 0, 5.5, dt);
    if (bersaglio) {
      const n = bersaglio.p.radice.position, d = Math.hypot(n.x - P.x, n.z - P.z);
      // da vicino la direzione cambia in fretta: si segue più piano, niente giostra. In verticale lo schermo è stretto: ci si sposta di più di lato e un po' più in alto, se no il nemico resta dietro la schiena
      this.giro = smorzaAngolo(this.giro, Math.atan2(P.x - n.x, P.z - n.z) + Math.min(C.fianco[1] * (this.verticale ? 1.45 : 1), C.fianco[0] / d), C.gira * limita(d / 2.4, 0.35, 1), dt); this.alto = smorza(this.alto, C.inclinaAgganciato + limita((2.2 - d) * 0.09, 0, 0.12) + (this.verticale ? 0.06 : 0), 2.6, dt); this.riallinea = 0;
    } else if (this.riallinea > 0) { this.riallinea -= dt; this.giro = smorzaAngolo(this.giro, this.vuoleGiro, 12, dt); this.alto = smorza(this.alto, C.inclina, 8, dt); if (muove) this.riallinea = 0; }
    else if (this.fermoGuardo > 1.1 && g.stato === 'libero' && g.vel.length() > 1.2) { const dietro = giro(g.ry + Math.PI), d = Math.abs(giro(dietro - this.giro)); if (d < 2.3) this.giro = smorzaAngolo(this.giro, dietro, 0.8, dt); }
    if (!g.vivo) { const D = CONFIG.giocatore.morte; this.giro = smorzaAngolo(this.giro, g.ry + D.fianco, D.gira, dt); this.alto = smorza(this.alto, 0.12, 2, dt); }
    this.zoomT = Math.max(0, this.zoomT - dt); this.zoom = smorza(this.zoom, this.zoomT > 0 ? 1 : 0, this.zoomT > 0 ? 10 : 4, dt);

    _g.set(P.x, P.y + C.altezza * g.p.scala - (g.vivo ? 0 : 0.6), P.z);
    if (this.nuova) this.fuoco.copy(_g); else { this.fuoco.x = smorza(this.fuoco.x, _g.x, C.segue, dt); this.fuoco.z = smorza(this.fuoco.z, _g.z, C.segue, dt); this.fuoco.y = smorza(this.fuoco.y, _g.y, C.segueY, dt); }
    const sp = misto(C.spalla, C.spallaAgganciato, this.k) * (this.verticale ? 0.45 : 1) * (1 - this.zoom * 0.4); _s.copy(this.fuoco); _s.x += Math.cos(this.giro) * sp; _s.z -= Math.sin(this.giro) * sp;
    const lib = arena.vista(this.fuoco, _s, C.raggio); if (lib < sp) _s.lerpVectors(this.fuoco, _s, Math.max(0, lib / sp));        // la spalla non entra nel muro
    let d0 = misto(C.distanza, C.distanzaAgganciato, this.k) * (this.verticale ? 1.1 : 1); if (bersaglio && bersaglio.p.scala > 1.05) d0 += 0.35; d0 *= 1 - 0.3 * this.zoom;
    const libera = (alto, lato) => { this._verso(alto, lato); return Math.min(d0, arena.vista(_s, _p.copy(_s).addScaledVector(_d, d0), C.raggio)); };
    // sguardi ai lati: la camera si accosta un po' alla volta mentre un muro o una colonna le arriva addosso, invece di saltare
    let dritto = d0; const posto = () => { let q = dritto = libera(this.alto); for (const l of C.lati) q = Math.min(q, libera(this.alto, l) + Math.abs(l) * C.scarto, libera(this.alto, -l) + Math.abs(l) * C.scarto); return q; };
    // spalle al muro: il perno sale sopra la testa e si guarda in giù, invece di finire nella nuca
    const chiuso = limita((C.stretto - posto()) / (C.stretto - 0.7), 0, 1); this.alza = this.nuova ? chiuso : smorza(this.alza, chiuso, chiuso > this.alza ? 7 : 2.5, dt);
    _s.y += this.alza * C.sopra; const vuole = Math.max(C.vicina, posto());
    this.dist = this.nuova ? vuole : smorza(this.dist, vuole, vuole < this.dist ? C.rientra : C.uscita, dt); this.dist = Math.min(this.dist, Math.max(vuole, dritto) + 0.12);
    cam.position.copy(_s).addScaledVector(this._verso(this.alto), this.dist); g.p.radice.visible = cam.position.distanceTo(this.fuoco) > 0.5;

    // punto guardato: avanti lungo la visuale, o tra i due combattenti
    _p.copy(_s).addScaledVector(_d, -4);
    if (this.alza > 0.001) _p.lerp(_g.set(this.fuoco.x - Math.sin(this.giro) * 3, P.y + 0.85, this.fuoco.z - Math.cos(this.giro) * 3), this.alza);
    if (bersaglio) { bersaglio.p.punto('Spine', _g); if (this.miraViva) this.mira.lerp(_g, 1 - Math.exp(-9 * dt)); else { this.mira.copy(_g); this.miraViva = true; } } else if (this.k < 0.01) this.miraViva = false;
    if (this.miraViva) _p.lerp(_g.copy(_s).lerp(this.mira, 0.42), this.k * 0.85 * (1 - 0.6 * this.alza));
    cam.up.set(0, 1, 0); cam.lookAt(_p);
    this.trauma = Math.max(0, this.trauma - dt * 2.4); const q = this.trauma * this.trauma * (1 - this.riduciScossa) * C.scossa, t = this.t;
    if (q > 1e-5) { cam.translateX(Math.sin(t * 63) * q); cam.translateY(Math.sin(t * 51 + 1.3) * q); cam.rotateZ(Math.sin(t * 44 + 2) * q * 0.12); }
    this.corsa = smorza(this.corsa, g.corre ? 1 : 0, 3.5, dt); const f = this.base + this.corsa * C.fovCorsa - this.zoom * 5 + this.alza * 9; if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
    this.nuova = false;
  }
}
