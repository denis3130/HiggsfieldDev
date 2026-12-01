// Telecamera della lotta. (video) sempre tutti e due in vista, si allarga quando si allontanano e sale nei salti;
// zoom stretto sui colpi pesanti; fermo con zoom sul K.O.; primi piani nelle super e negli ingressi.
import { THREE } from './stile.js';

export class Regia {
  constructor(camera) {
    this.cam = camera; this.pos = new THREE.Vector3(0, 2.6, 13); this.guarda = new THREE.Vector3(0, 1.6, 0);
    this.scossa = 0; this.ripresa = null; // { tipo, t, durata, ... }
    this._p = new THREE.Vector3(); this._g = new THREE.Vector3();
  }
  // ripresa speciale per N fotogrammi: tipo 'zoom' | 'primo' | 'figura' | 'ko' | 'vittoria' | 'bassa' | 'larga'
  riprendi(tipo, durata, dati = {}) { this.ripresa = { tipo, t: 0, durata, ...dati, taglio: true }; }
  libera() { this.ripresa = null; }
  scuoti(forza) { this.scossa = Math.max(this.scossa, forza); }
  // a, b: i due attivi (x, y, verso, altezza)
  aggiorna(dt, a, b, taglioNetto = false) {
    const R = this.ripresa; let p = this._p, g = this._g, lento = 0.12;
    if (R) {
      R.t += dt * 60; const f = R.figura;
      if (R.tipo === 'zoom') { // zoom stretto sui due
        const cx = (a.x + b.x) / 2, cy = Math.max(1.2, (a.y + b.y) / 2 + 1.0), dx = Math.abs(a.x - b.x);
        p.set(cx, cy + 0.5, 4.6 + dx * 0.45); g.set(cx, cy, 0); lento = 0.35;
      } else if (R.tipo === 'primo') { // primo piano sul viso
        const h = f.altezza ?? 1.8; p.set(f.x + f.verso * 1.25, f.y + h * 0.92, 1.35); g.set(f.x + f.verso * 0.05, f.y + h * 0.9, 0); lento = 1;
      } else if (R.tipo === 'figura') { // figura intera dal basso
        const h = f.altezza ?? 1.8; p.set(f.x + f.verso * 2.2, f.y + 0.5, 3.1); g.set(f.x, f.y + h * 0.62, 0); lento = 1;
      } else if (R.tipo === 'ko') { // fermo con zoom sul perdente
        p.set(f.x - (R.da ?? 1) * 0.9, f.y + 1.3, 3.3 - Math.min(1, R.t / R.durata) * 0.6); g.set(f.x, f.y + 1.0, 0); lento = R.t < 2 ? 1 : 0.2;
      } else if (R.tipo === 'vittoria') {
        const h = f.altezza ?? 1.8; p.set(f.x + f.verso * 1.7, f.y + h * 0.72, 5.2 - Math.min(1, R.t / 90) * 1.0); g.set(f.x, f.y + h * 0.66, 0); lento = R.t < 2 ? 1 : 0.08;
      } else if (R.tipo === 'larga') {
        const cx = (a.x + b.x) / 2; p.set(cx, 3.8, 17); g.set(cx, 2.2, 0); lento = 0.15;
      } else if (R.tipo === 'sfondo') { // segue chi vola contro lo sfondo
        p.set(f.x * 0.7, f.y + 1.6, 8.5); g.set(f.x, f.y, f.z ?? -4); lento = 0.25;
      }
      if (R.t >= R.durata) this.ripresa = null;
      if (R.taglio) { R.taglio = false; lento = 1; }
    } else {
      // inseguimento: centro tra i due, distanza in base alla separazione
      const cx = (a.x + b.x) / 2, dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y), top = Math.max(a.y, b.y);
      // più bassa e più vicina: i lottatori grandi e visti un po' dal basso
      const dist = Math.min(17, Math.max(6.8, 5.6 + dx * 0.68 + dy * 0.5));
      const cy = 1.05 + Math.max(0, top * 0.6) + dist * 0.035;
      p.set(cx, cy + 0.12, dist); g.set(cx, cy + 0.32, 0); lento = taglioNetto ? 1 : 0.14;
    }
    const k = 1 - Math.pow(1 - lento, dt * 60);
    this.pos.lerp(p, k); this.guarda.lerp(g, k);
    this.cam.position.copy(this.pos);
    if (this.scossa > 0.001) { this.cam.position.x += (Math.random() - 0.5) * this.scossa; this.cam.position.y += (Math.random() - 0.5) * this.scossa; this.scossa *= Math.pow(0.82, dt * 60); }
    this.cam.lookAt(this.guarda);
  }
}
