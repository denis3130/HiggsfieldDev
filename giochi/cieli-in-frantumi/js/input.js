// Comandi: tastiera (due schemi), gamepad, tocco (levetta virtuale a sinistra, pulsanti a destra).
// Ogni fotogramma leggi(lato) restituisce { sx: -1..1, su, giu, premuti: Set, tenuti: Set } dove i tasti sono
// L (leggero) M (medio) H (pesante) S (energia) X (scatto) T (lampo) U (super) V (ultra) A1 A2 (aiuti) P (pausa).
const SCHEMI = {
  1: { sx: ['KeyA'], dx: ['KeyD'], su: ['KeyW'], giu: ['KeyS'], L: ['KeyJ'], M: ['KeyK'], H: ['KeyL'], S: ['KeyU'], X: ['KeyI'], T: ['KeyO'], U: ['KeyP'], V: ['Semicolon', 'KeyM'], A1: ['KeyQ'], A2: ['KeyE'], P: ['Escape'] },
  2: { sx: ['ArrowLeft'], dx: ['ArrowRight'], su: ['ArrowUp'], giu: ['ArrowDown'], L: ['Numpad1', 'Comma'], M: ['Numpad2', 'Period'], H: ['Numpad3', 'Slash'], S: ['Numpad4'], X: ['Numpad5'], T: ['Numpad6'], U: ['Numpad9'], V: ['Numpad8'], A1: ['Numpad7'], A2: ['Numpad0'], P: ['Backspace'] },
};
const TASTI = ['L', 'M', 'H', 'S', 'X', 'T', 'U', 'V', 'A1', 'A2', 'P'];
// solo giocatore: frecce funzionano anche per il giocatore 1
const UNO_EXTRA = { sx: ['ArrowLeft'], dx: ['ArrowRight'], su: ['ArrowUp', 'Space'], giu: ['ArrowDown'] };

export class Comandi {
  constructor() {
    this.giu = new Set(); this.prima = { 1: new Set(), 2: new Set() }; this.tocco = { sx: 0, sy: 0, tenuti: new Set() };
    this.dueGiocatori = false; this.toccoAttivo = false; this.inLotta = false;
    addEventListener('keydown', (e) => { if (this.inLotta && !e.metaKey && !e.ctrlKey) e.preventDefault(); this.giu.add(e.code); });
    addEventListener('keyup', (e) => this.giu.delete(e.code));
    addEventListener('blur', () => this.giu.clear());
    this.costruisciTocco();
  }
  _tasto(schema, k) { return (schema[k] ?? []).some((c) => this.giu.has(c)); }
  _pad(i) { const ps = navigator.getGamepads ? navigator.getGamepads() : []; return ps && ps[i]; }
  leggi(lato) {
    const schema = SCHEMI[lato], extra = lato === 1 && !this.dueGiocatori ? UNO_EXTRA : {};
    const t = new Set();
    let sx = (this._tasto(schema, 'dx') || this._tasto(extra, 'dx') ? 1 : 0) - (this._tasto(schema, 'sx') || this._tasto(extra, 'sx') ? 1 : 0);
    let su = this._tasto(schema, 'su') || this._tasto(extra, 'su'), giu = this._tasto(schema, 'giu') || this._tasto(extra, 'giu');
    for (const k of TASTI) if (this._tasto(schema, k)) t.add(k);
    // gamepad: il primo al giocatore 1, il secondo al 2 (o il primo al 2 se il giocatore 1 usa la tastiera in due)
    const pad = this._pad(lato - 1);
    if (pad) {
      const b = (i) => pad.buttons[i]?.pressed; const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
      if (Math.abs(ax) > 0.4) sx = Math.sign(ax); if (b(14)) sx = -1; if (b(15)) sx = 1;
      if (ay < -0.6 || b(12)) su = true; if (ay > 0.6 || b(13)) giu = true;
      if (b(0)) t.add('L'); if (b(2)) t.add('M'); if (b(3)) t.add('H'); if (b(1)) t.add('S');
      if (b(5)) t.add('X'); if (b(4)) t.add('A1'); if (b(6)) t.add('A2'); if (b(7)) t.add(giu ? 'V' : 'U'); if (b(11)) t.add('V'); if (b(9)) t.add('P');
    }
    if (lato === 1 && this.toccoAttivo) {
      if (Math.abs(this.tocco.sx) > 0.35) sx = Math.sign(this.tocco.sx);
      if (this.tocco.sy < -0.55) su = true; if (this.tocco.sy > 0.6) giu = true;
      for (const k of this.tocco.tenuti) t.add(k);
    }
    if (su) t.add('SU'); if (giu) t.add('GIU');
    const premuti = new Set([...t].filter((k) => !this.prima[lato].has(k)));
    this.prima[lato] = t;
    return { sx, su, giu, premuti, tenuti: t };
  }
  // ---------- tocco ----------
  costruisciTocco() {
    const box = document.getElementById('comandi'); if (!box) return; this.box = box;
    const toccoPossibile = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.toccoAttivo = toccoPossibile; box.hidden = true;
    // levetta relativa: dove appoggi il pollice nella metà sinistra diventa il centro
    const zona = box.querySelector('.zona-levetta'), base = box.querySelector('.levetta'), pomo = box.querySelector('.pomo');
    let id = null, cx = 0, cy = 0; const R = 46;
    const muovi = (x, y) => { let dx = x - cx, dy = y - cy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } pomo.style.transform = `translate(${dx}px,${dy}px)`; this.tocco.sx = dx / R; this.tocco.sy = dy / R; };
    zona.addEventListener('pointerdown', (e) => { id = e.pointerId; zona.setPointerCapture(id); cx = e.clientX; cy = e.clientY; base.style.left = cx - 60 + 'px'; base.style.top = cy - 60 + 'px'; base.classList.add('attiva'); muovi(cx, cy); this.toccoAttivo = true; });
    zona.addEventListener('pointermove', (e) => { if (e.pointerId === id) muovi(e.clientX, e.clientY); });
    const fine = (e) => { if (e.pointerId !== id) return; id = null; this.tocco.sx = this.tocco.sy = 0; pomo.style.transform = ''; base.classList.remove('attiva'); };
    zona.addEventListener('pointerup', fine); zona.addEventListener('pointercancel', fine);
    for (const btn of box.querySelectorAll('[data-k]')) {
      const k = btn.dataset.k;
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture(e.pointerId); this.tocco.tenuti.add(k); btn.classList.add('giu'); this.toccoAttivo = true; if (navigator.vibrate) try { navigator.vibrate(8); } catch {} });
      const su = () => { this.tocco.tenuti.delete(k); btn.classList.remove('giu'); };
      btn.addEventListener('pointerup', su); btn.addEventListener('pointercancel', su); btn.addEventListener('lostpointercapture', su);
    }
    box.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  mostraTocco(si) { if (this.box) this.box.hidden = !(si && this.toccoAttivo); }
  aggiornaTocco(barra) { if (!this.box) return; this.box.querySelector('[data-k="V"]')?.classList.toggle('spento', barra < 3000); this.box.querySelector('[data-k="U"]')?.classList.toggle('spento', barra < 1000); this.box.querySelector('[data-k="T"]')?.classList.toggle('spento', barra < 1000); }
}
