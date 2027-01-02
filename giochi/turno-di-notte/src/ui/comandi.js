// Tastiera, mouse e dita. `leggi(dt, partita)` dà i comandi del momento; `occhi` = dove guarda chi gioca (radianti).
// Sul telefono: pollice sinistro per camminare (il cursore nasce dove appoggi il dito; spinto a fondo in avanti corre), pollice destro per guardare.
const TASTI = {
  KeyW: 'su', ArrowUp: 'su', KeyS: 'giu', ArrowDown: 'giu', KeyA: 'sx', ArrowLeft: 'sx', KeyD: 'dx', ArrowRight: 'dx', ShiftLeft: 'corri', ShiftRight: 'corri', Space: 'salta', KeyC: 'accuccia', ControlLeft: 'accuccia',
  KeyR: 'ricarica', KeyF: 'usa', KeyE: 'usa', KeyV: 'coltello', KeyQ: 'coltello', KeyI: 'ispeziona', KeyX: 'ispeziona',
};
const PI = Math.PI, limita = (v, a, b) => Math.min(b, Math.max(a, v));
const RAGGIO = 56; // corsa del cursore, in punti dello schermo

export class Comandi {
  constructor({ tela, strato, opzioni, avvisa }) {
    Object.assign(this, { tela, strato, opzioni, avvisa, giu: new Set(), occhi: { yaw: 0, pitch: 0 }, attivo: false, mira: false, spara: false, accucciato: false, arma: null, carta: null, carte: null, dita: new Map(), passo: { x: 0, y: 0, id: null }, tocco: matchMedia('(pointer: coarse)').matches, libero: false, bordo: [0, 0], correSempre: false });
    this.tastiera(); this.mouse(); this.schermo();
  }
  azzera() { this.giu.clear(); this.spara = this.mira = this.accucciato = this.correSempre = false; this.dita.clear(); this.passo.id = null; this.passo.x = this.passo.y = 0; this.bordo = [0, 0]; this.disegnaCursore(); this.accendi('mira', false); this.accendi('accuccia', false); }

  // ---- tastiera e mouse ----
  tastiera() {
    addEventListener('keydown', e => {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat && (e.code === 'KeyP' || !document.pointerLockElement)) this.avvisa('pausa'); return; }
      if (!this.attivo) return; const n = TASTI[e.code]; if (n) { this.giu.add(n); e.preventDefault(); } if (e.repeat) return;
      if (/^(Digit|Numpad)[123]$/.test(e.code)) { const n = +e.code.at(-1) - 1; if (this.carte?.()) this.carta = n; else this.arma = n; } if (e.code === 'KeyT' || e.code === 'KeyL') this.avvisa('torcia');
    });
    addEventListener('keyup', e => { const n = TASTI[e.code]; if (n) this.giu.delete(n); }); addEventListener('blur', () => { this.giu.clear(); this.spara = false; });
  }
  mouse() {
    const t = this.tela; t.addEventListener('contextmenu', e => e.preventDefault());
    t.addEventListener('mousedown', e => { if (!this.attivo) return; this.blocca(); if (e.button === 0) this.spara = true; if (e.button === 2) this.mira = true; e.preventDefault(); });
    addEventListener('mouseup', e => { if (e.button === 0) this.spara = false; if (e.button === 2) this.mira = false; });
    addEventListener('mousemove', e => {
      if (!this.attivo || this.tocco) return; if (document.pointerLockElement === t) { this.gira(e.movementX, e.movementY); this.bordo = [0, 0]; }
      else if (this.libero) { this.gira(e.movementX, e.movementY); const k = (v, l) => v < l * .08 ? v / (l * .08) - 1 : v > l * .92 ? (v - l * .92) / (l * .08) : 0; this.bordo = [k(e.clientX, innerWidth), k(e.clientY, innerHeight) * .5]; } // senza blocco del puntatore: ai bordi si continua a girare
    });
    addEventListener('wheel', e => { if (this.attivo) this.arma = 'altra'; }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.attivo && !this.libero && !this.tocco) this.avvisa('pausa'); });
  }
  // il puntatore si blocca solo dentro un clic; se il browser dice di no si gioca lo stesso
  async blocca() {
    if (this.tocco || document.pointerLockElement === this.tela || this.libero) return;
    try { await this.tela.requestPointerLock({ unadjustedMovement: true }); } catch { try { await this.tela.requestPointerLock(); } catch { this.libero = true; } }
    if (!this.tela.requestPointerLock) this.libero = true;
  }
  sblocca() { try { document.exitPointerLock?.(); } catch { /* niente da sbloccare */ } }

  // dx, dy in punti dello schermo
  gira(dx, dy, k = 1) {
    const o = this.opzioni, s = .0021 * o.sensibilita * k * (this.lento ?? 1) / (this.ingrandisce ?? 1); if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;
    this.occhi.yaw -= dx * s; if (this.occhi.yaw > PI) this.occhi.yaw -= 2 * PI; if (this.occhi.yaw < -PI) this.occhi.yaw += 2 * PI; this.occhi.pitch = limita(this.occhi.pitch - dy * s * (o.inverti ? -1 : 1), -1.45, 1.45);
  }

  // ---- dita ----
  schermo() {
    const s = this.strato; if (!s) return; this.cursore = s.querySelector('[data-cursore]'); this.pulsanti = new Map([...s.querySelectorAll('[data-fa]')].map(b => [b.dataset.fa, b]));
    const usa = e => { this.tocco = true; document.documentElement.classList.add('tocco'); e.preventDefault(); };
    s.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !this.attivo) return; usa(e); const b = e.target.closest('[data-fa]'), fa = b?.dataset.fa; try { s.setPointerCapture(e.pointerId); } catch { /* dito gia' alzato */ }
      const d = { fa, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; this.dita.set(e.pointerId, d);
      if (fa) { b.classList.add('giu'); this.premi(fa, true); } else if (e.clientX < innerWidth * .45 && this.passo.id === null) { this.passo.id = e.pointerId; this.passo.ox = e.clientX; this.passo.oy = e.clientY; d.passo = true; this.disegnaCursore(); }
    });
    s.addEventListener('pointermove', e => {
      const d = this.dita.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (d.passo) { let x = (d.x - this.passo.ox) / RAGGIO, y = (d.y - this.passo.oy) / RAGGIO; const l = Math.hypot(x, y); if (l > 1.25) { this.passo.ox += (x - x / l * 1.25) * RAGGIO; this.passo.oy += (y - y / l * 1.25) * RAGGIO; } this.passo.x = limita(x, -1, 1); this.passo.y = limita(y, -1, 1); this.correSempre = y < -1.02 && Math.abs(x) < .75; this.disegnaCursore(); }
      else if (d.fa !== 'pausa') this.gira(dx, dy, 1.9 * this.scatto(dx, dy)); // anche dal pulsante di fuoco si continua a guardare
    });
    const via = e => { const d = this.dita.get(e.pointerId); if (!d) return; this.dita.delete(e.pointerId); if (d.fa) { this.pulsanti.get(d.fa)?.classList.remove('giu'); this.premi(d.fa, false); } if (d.passo) { this.passo.id = null; this.passo.x = this.passo.y = 0; this.correSempre = false; this.disegnaCursore(); } };
    s.addEventListener('pointerup', via); s.addEventListener('pointercancel', via); for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) s.addEventListener(n, e => { if (this.attivo) e.preventDefault(); }, { passive: false });
  }
  scatto(dx, dy) { const v = Math.hypot(dx, dy); return limita(.72 + v * .045, .72, 1.9); } // piano = preciso, veloce = giri tanto
  premi(fa, si) {
    if (fa === 'fuoco') this.spara = si; else if (fa === 'mira') { if (si) this.accendi('mira', this.mira = !this.mira); } else if (fa === 'accuccia') { if (si) this.accendi('accuccia', this.accucciato = !this.accucciato); }
    else if (fa === 'cambia') { if (si) this.arma = 'altra'; } else if (fa === 'pausa' || fa === 'torcia') { if (si) this.avvisa(fa); } else if (si) this.giu.add(fa); else this.giu.delete(fa);
  }
  accendi(fa, si) { this.pulsanti?.get(fa)?.classList.toggle('acceso', si); }
  disegnaCursore() {
    const c = this.cursore, p = this.passo; if (!c) return; c.classList.toggle('vivo', p.id !== null); c.classList.toggle('corre', this.correSempre); if (p.id === null) return;
    c.style.transform = `translate(${p.ox}px, ${p.oy}px)`; const l = Math.max(1, Math.hypot(p.x, p.y)); c.firstElementChild.style.transform = `translate(${p.x / l * RAGGIO * .8}px, ${p.y / l * RAGGIO * .8}px)`;
  }

  // ---- comandi del momento ----
  leggi(dt, partita) {
    const g = this.giu, p = this.passo, o = this.occhi, G = partita.giocatore, A = partita.armi; if (this.bordo[0] || this.bordo[1]) this.gira(this.bordo[0] * 900 * dt, this.bordo[1] * 900 * dt);
    let avanti = (g.has('su') ? 1 : 0) - (g.has('giu') ? 1 : 0), lato = (g.has('dx') ? 1 : 0) - (g.has('sx') ? 1 : 0); if (p.id !== null) { const l = Math.hypot(p.x, p.y), m = l < .14 ? 0 : Math.min(1, (l - .14) / .72) / l; avanti = -p.y * m; lato = p.x * m; }
    this.ingrandisce = 1 + (A.mano.dati.mira.zoom - 1) * G.mira; const auto = this.aiuta(dt, partita);
    let arma = null; if (this.arma === 'altra') arma = (A.indice + 1) % A.portate.length; else if (this.arma != null && this.arma < A.portate.length) arma = this.arma; this.arma = null; const carta = this.carta; this.carta = null;
    const corri = g.has('corri') || this.correSempre; if (corri && this.mira && this.tocco && avanti > .5 && this.correSempre) { this.mira = false; this.accendi('mira', false); } if (g.has('salta') && this.accucciato) { this.accucciato = false; this.accendi('accuccia', false); }
    return { avanti, lato, yaw: o.yaw, pitch: o.pitch, corri, salta: g.has('salta'), accuccia: g.has('accuccia') || this.accucciato, spara: this.spara || auto, mira: this.mira, ricarica: g.has('ricarica'), usa: g.has('usa'), coltello: g.has('coltello'), ispeziona: g.has('ispeziona'), arma, carta };
  }

  // Con le dita la mira ha un aiuto leggero: lo sguardo rallenta quando passa sopra uno zombie e, mirando, lo segue appena. Con «sparo automatico» spara da solo.
  aiuta(dt, partita) {
    this.lento = 1; if (!this.tocco || !this.opzioni.aiuto) return false; const G = partita.giocatore, [ox, oy, oz] = partita.occhi(); let m = null, best = .30;
    for (const z of partita.zombie) {
      if (z.stato === 'cade' || z.stato === 'via') continue; const dx = z.x - ox, dz = z.z - oz, d = Math.hypot(dx, dz); if (d > 26 || d < .4) continue; const alto = z.striscia ? .35 : 1.42; let a = Math.atan2(-dx, -dz) - G.yaw; a -= Math.round(a / (2 * PI)) * 2 * PI; const b = Math.atan2(z.y + alto - oy, d) - G.pitch, r = Math.hypot(a, b * .6), largo = Math.atan2(.34, d) + .035;
      if (r < largo * 2.4 && r < best) { best = r; m = { a, b, d, z, largo, r }; }
    }
    if (!m || !partita.spazio.vede(ox, oy, oz, m.z.x, m.z.y + 1.2, m.z.z)) return false; const dentro = 1 - limita((m.r - m.largo) / (m.largo * 1.4), 0, 1); this.lento = 1 - .48 * dentro;
    if (G.mira > .5 || this.spara) { const v = Math.min(1, dt * 3.2) * dentro; this.occhi.yaw += limita(m.a * v, -.9 * dt, .9 * dt); this.occhi.pitch += limita(m.b * v * .5, -.4 * dt, .4 * dt); }
    return !!this.opzioni.sparoAutomatico && Math.abs(m.a) < m.largo * .8 && Math.abs(m.b) < Math.atan2(.55, m.d) && m.d < 22;
  }
}
