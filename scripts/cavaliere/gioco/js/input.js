// Comandi unificati: tastiera e mouse, controller standard, tocco. I tasti sono quelli di Wild Souls.
// Le pressioni diventano eventi in una coda; il gioco le legge a passo fisso, così le prove sono ripetibili.
import { limita } from './util.js';

export const AZIONI = ['leggero', 'pesante', 'capriola', 'parata', 'cura', 'lama', 'aggancio', 'usa', 'pausa', 'passo'];
const TASTI = {
  Mouse0: 'leggero', KeyJ: 'leggero', Mouse2: 'pesante', KeyK: 'pesante', ShiftLeft: 'capriola', ShiftRight: 'capriola', Space: 'capriola',
  KeyQ: 'parata', KeyR: 'cura', KeyF: 'lama', Tab: 'aggancio', Mouse1: 'aggancio', KeyE: 'usa', Escape: 'pausa', KeyP: 'pausa', ControlLeft: 'passo',
};
const FRECCE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
// 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Select, 9 Start, 11 R3
const PAD = { 5: 'leggero', 7: 'pesante', 1: 'capriola', 4: 'parata', 2: 'cura', 3: 'lama', 11: 'aggancio', 0: 'usa', 9: 'pausa', 12: 'su', 13: 'giu' };
const NOMI = {
  tastiera: { leggero: 'Clic sinistro', pesante: 'Clic destro', capriola: 'Maiusc', parata: 'Q', cura: 'R', lama: 'F', aggancio: 'Tab', usa: 'E', pausa: 'Esc' },
  pad: { leggero: 'RB', pesante: 'RT', capriola: 'B', parata: 'LB', cura: 'X', lama: 'Y', aggancio: 'R3', usa: 'A', pausa: 'Start' },
  tocco: { usa: 'Tocca' },
};
const RAGGIO_LEVA = 54;

export class Comandi {
  constructor(tela) {
    this.tela = tela;
    this.mezzo = matchMedia('(pointer: coarse)').matches ? 'tocco' : 'tastiera';
    this.giu = {}; for (const a of AZIONI) this.giu[a] = false;
    this.eventi = [];                    // [azione, premuto]
    this.tasti = new Set();
    this.leva = [0, 0]; this.prova = null; this.finte = new Set();
    this.sguardo = [0, 0]; this.scatto = 0;           // giro della camera, richiesta di cambio bersaglio (-1, 0, 1)
    this.sensibile = 1; this.attivo = false; this.preso = false; this.senzaPresa = false;
    this.padPrima = []; this.padScatto = false; this.corsaMouse = 0;
    this.suMezzo = null;
    this._collega();
  }
  nome(azione) { return (NOMI[this.mezzo] || {})[azione] || NOMI.tastiera[azione]; }
  _mezzo(m) { if (m !== this.mezzo) { this.mezzo = m; if (this.suMezzo) this.suMezzo(m); } }
  premi(a, giu) { if (this.giu[a] === giu) return; this.giu[a] = giu; this.eventi.push([a, giu]); }
  lascia() { this.tasti.clear(); this.finte.clear(); for (const a of AZIONI) if (this.giu[a]) this.premi(a, false); this._lasciaLeva(); }
  _codice(c, giu) { const a = TASTI[c]; if (a) this.premi(a, giu); }

  _collega() {
    const t = this.tela;
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && this.attivo) e.preventDefault();
      if (e.repeat || (!this.attivo && e.code !== 'Escape')) return;
      if (e.code === 'Space') e.preventDefault();
      this._mezzo('tastiera'); this.tasti.add(e.code); this._codice(e.code, true);
    });
    addEventListener('keyup', (e) => { this.tasti.delete(e.code); this._codice(e.code, false); });
    addEventListener('blur', () => this.lascia());
    t.addEventListener('contextmenu', (e) => e.preventDefault());
    let premuto = -1, x0 = 0, y0 = 0, trascina = false;
    t.addEventListener('mousedown', (e) => {
      if (!this.attivo) return;
      this._mezzo('tastiera'); e.preventDefault();
      if (this.preso) { this._codice('Mouse' + e.button, true); return; }
      this.prendi(); premuto = e.button; x0 = e.clientX; y0 = e.clientY; trascina = false;
    });
    addEventListener('mouseup', (e) => {
      if (this.preso) { this._codice('Mouse' + e.button, false); return; }
      // senza puntatore catturato (pagina incorporata): clic fermo = colpo, trascinare = girare la camera
      if (this.senzaPresa && premuto === e.button && !trascina) { this._codice('Mouse' + e.button, true); setTimeout(() => this._codice('Mouse' + e.button, false), 40); }
      premuto = -1;
    });
    addEventListener('mousemove', (e) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 400) return;      // alcuni browser, quando prendono il puntatore, mandano un salto finto
      if (this.preso) { this._guarda(e.movementX * 0.0023, e.movementY * 0.0023, true); return; }
      if (premuto < 0) return;
      if (Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) > 6) trascina = true;
      if (trascina) this._guarda(e.movementX * 0.005, e.movementY * 0.005, true);
    });
    document.addEventListener('pointerlockchange', () => {
      const prima = this.preso; this.preso = document.pointerLockElement === t; if (this.preso) { this.maiPreso = true; this.senzaPresa = false; }
      if (prima && !this.preso) { this.lascia(); if (this.attivo) this.eventi.push(['pausa', true]); }   // Esc libera il mouse: vale come pausa
    });
    document.addEventListener('pointerlockerror', () => this._rifiuto());
  }
  prendi() {
    if (this.preso || this.senzaPresa || this.mezzo === 'tocco' || !this.tela.requestPointerLock) { if (!this.tela.requestPointerLock) this.senzaPresa = true; return; }
    try { const p = this.tela.requestPointerLock(); if (p && p.catch) p.catch(() => this._rifiuto()); } catch { this._rifiuto(); }
  }
  // dopo Esc il browser rifiuta per un attimo: vale come «non si può» solo se non è mai riuscito
  _rifiuto() { if (!this.maiPreso) this.senzaPresa = true; }
  libera() { if (document.pointerLockElement) document.exitPointerLock(); }
  _guarda(dx, dy, mouse) {
    this.sguardo[0] += dx * this.sensibile; this.sguardo[1] += dy * this.sensibile;
    if (mouse) this.corsaMouse = limita(this.corsaMouse + dx, -1, 1);
  }

  // tocco: leva che nasce sotto il pollice sinistro, trascinamento a destra per la camera, tasti disegnati
  collegaTocco(radice) {
    this.radice = radice; this.base = radice.querySelector('.leva'); this.pomo = radice.querySelector('.leva i');
    this.dita = new Map();
    radice.addEventListener('pointerdown', (e) => {
      if (!this.attivo || e.pointerType === 'mouse') return;
      this._mezzo('tocco'); e.preventDefault();
      const tasto = e.target.closest('[data-azione]');
      if (tasto) { this.dita.set(e.pointerId, { tasto }); tasto.classList.add('premuto'); this.premi(tasto.dataset.azione, true); return; }
      if (e.clientX < innerWidth * 0.48 && ![...this.dita.values()].some((d) => d.leva)) {
        this.dita.set(e.pointerId, { leva: true, x: e.clientX, y: e.clientY });
        this.base.style.left = e.clientX + 'px'; this.base.style.top = e.clientY + 'px'; this.base.classList.add('viva'); this.pomo.style.transform = '';
      } else this.dita.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now() });
    });
    addEventListener('pointermove', (e) => {
      const d = this.dita.get(e.pointerId); if (!d || d.tasto) return;
      if (d.leva) {
        let x = e.clientX - d.x, y = e.clientY - d.y; const l = Math.hypot(x, y);
        if (l > RAGGIO_LEVA) { x *= RAGGIO_LEVA / l; y *= RAGGIO_LEVA / l; }
        this.levaTocco = [x / RAGGIO_LEVA, -y / RAGGIO_LEVA]; this.pomo.style.transform = `translate(${x}px, ${y}px)`;
      } else { this._guarda((e.clientX - d.x) * 0.0062, (e.clientY - d.y) * 0.0062); d.x = e.clientX; d.y = e.clientY; }
    });
    const fine = (e) => {
      const d = this.dita.get(e.pointerId); if (!d) return; this.dita.delete(e.pointerId);
      if (d.tasto) { d.tasto.classList.remove('premuto'); this.premi(d.tasto.dataset.azione, false); } else if (d.leva) this._lasciaLeva();
      else if (performance.now() - d.t < 260 && Math.abs(d.x - d.x0) > 46) this.scatto = Math.sign(d.x - d.x0);     // sfiorata svelta: cambia bersaglio
    };
    addEventListener('pointerup', fine); addEventListener('pointercancel', fine);
    radice.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _lasciaLeva() { this.levaTocco = null; if (this.base) this.base.classList.remove('viva'); }

  // una volta per fotogramma: leve e controller
  aggiorna(dt, soglie) {
    let x = 0, y = 0;
    for (const c of this.tasti) { const f = FRECCE[c]; if (f) { x += f[0]; y += f[1]; } }
    x = limita(x, -1, 1); y = limita(y, -1, 1);
    if (this.levaTocco) [x, y] = this.levaTocco;
    const pad = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((p) => p && p.connected);
    if (pad) {
      const zona = (v) => (Math.abs(v || 0) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
      const [ax, ay, bx, by] = pad.axes.map(zona);
      if (ax || ay) { x = ax; y = -ay; this._mezzo('pad'); }
      if (bx || by) { this._guarda(bx * 2.7 * dt, by * 1.9 * dt); this._mezzo('pad'); }
      if (Math.abs(bx) > soglie.scattoLeva) { if (!this.padScatto) this.scatto = Math.sign(bx); this.padScatto = true; } else if (Math.abs(bx) < 0.3) this.padScatto = false;
      pad.buttons.forEach((b, i) => {
        const ora = b.pressed || b.value > 0.5; if (ora === !!this.padPrima[i]) return;
        this.padPrima[i] = ora; if (PAD[i]) { this._mezzo('pad'); this.premi(PAD[i], ora); }
      });
    }
    // strappo del mouse: cambia bersaglio
    if (Math.abs(this.corsaMouse) > soglie.scattoMouse) { this.scatto = Math.sign(this.corsaMouse); this.corsaMouse = 0; }
    this.corsaMouse *= Math.exp(-9 * dt);
    if (this.prova) [x, y] = this.prova;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (this.giu.passo) { x *= 0.4; y *= 0.4; }
    this.leva[0] = x; this.leva[1] = y;
  }
  prendiEventi() { const e = this.eventi; this.eventi = []; return e; }
  prendiSguardo() { const s = this.sguardo; this.sguardo = [0, 0]; return s; }
  prendiScatto() { const s = this.scatto; this.scatto = 0; return s; }
  vibra(ms) { if (this.mezzo === 'tocco' && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* non permessa */ } }
}
