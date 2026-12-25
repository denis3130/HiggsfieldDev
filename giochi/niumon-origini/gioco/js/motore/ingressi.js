// Tastiera, mouse e tocco diventano gli stessi comandi: il resto del gioco non sa da dove arrivano.
export class Ingressi {
  // o: { tasti: { codice: comando }, mouse: [sinistro, destro, centrale] } per un gioco con comandi suoi
  constructor(tela, o = {}) {
    this.tela = tela; this.TM = o.mouse || ['mira', 'annulla', 'richiama']; this.azione = !!o.mouse; this.mx = 0; this.my = 0; this.gx = 0; this.gy = 0; this.giuTasti = new Set(); this.premuti = new Set(); this.lasciati = new Set(); this.tocco = matchMedia('(pointer: coarse)').matches; this.vuoleBlocco = true; this.libero = false; this.sens = 1; this.invertiY = false; this.rotella = 0; this.dito = null; this.oltre = false; this.attivo = true; this.forzaTocco = 0; this.negato = false; this.rifiuti = 0; this.maiBloccato = true; this.bot = 0;
    const K = o.tasti || { KeyW: 'su', ArrowUp: 'camSu', KeyS: 'giuM', ArrowDown: 'camGiu', KeyA: 'sin', ArrowLeft: 'camSin', KeyD: 'des', ArrowRight: 'camDes', ShiftLeft: 'scatto', ShiftRight: 'scatto', KeyC: 'accovaccia', Space: 'schiva', KeyE: 'azione', Enter: 'azione', KeyF: 'cavalca', KeyV: 'vola', KeyR: 'richiama', KeyQ: 'cambia', Tab: 'menu', KeyM: 'mappa', Escape: 'pausa', Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Digit4: 'n4', Digit5: 'n5', Digit6: 'n6', KeyG: 'cambiaMano', KeyX: 'stile', KeyZ: 'stileMeno' };
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const a = K[e.code]; if (!a) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.giu(a); this.usaTocco(false); } });
    addEventListener('keyup', (e) => { const a = K[e.code]; if (a) this.su(a); }); addEventListener('blur', () => { this.bot = 0; this.trascina = false; for (const a of [...this.giuTasti]) this.su(a); this.dito = null; this.oltre = false; });
    tela.addEventListener('contextmenu', (e) => e.preventDefault());
    tela.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { this.usaTocco(false); this.bottoni(e.buttons); if (e.button === 1) e.preventDefault(); } });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && this.bot) this.bottoni(e.buttons); });
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; this.cx = e.clientX / innerWidth; if (this.bot && e.button !== -1) this.bottoni(e.buttons); if (this.bloccato || this.trascina || this.giuTasti.has('mira') || (this.azione && this.negato && !this.libero)) { this.gx += e.movementX * 0.0024 * this.sens; this.gy += e.movementY * 0.0022 * this.sens * (this.invertiY ? -1 : 1); } });
    addEventListener('wheel', (e) => { if (this.attivo) this.rotella += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.bloccato = document.pointerLockElement === tela; if (this.bloccato) { this.maiBloccato = false; this.negato = false; this.rifiuti = 0; } if (!this.bloccato && this.attivo && !this.tocco && this.eraBloccato) this.uscito?.(); this.eraBloccato = this.bloccato; }); document.addEventListener('pointerlockerror', () => this.rifiuto());
  }
  // un secondo tasto premuto mentre il primo e' giu' non manda un altro "pointerdown", ma un movimento con i bottoni cambiati: si confrontano i bottoni
  bottoni(b) {
    const p = this.bot, [A, B, C] = this.TM; this.bot = b; const su = (n) => (p & n) && !(b & n), giu = (n) => (b & n) && !(p & n); let pronto = true; if (giu(1) || giu(2) || giu(4)) { pronto = this.bloccato || this.negato || this.libero; this.blocca(); }
    if (this.azione) { if (!this.attivo) return; if (giu(1) && pronto) this.giu(A); if (giu(2) && pronto) this.giu(B); if (giu(4)) this.giu(C); if (su(1)) this.su(A); if (su(2)) this.su(B); if (su(4)) this.su(C); return; }
    if (giu(1) && pronto) this.giu('mira'); if (giu(2)) { this.giu('annulla'); this.trascina = true; } if (giu(4)) this.giu('richiama'); if (su(1)) this.su('mira'); if (su(2)) { this.su('annulla'); this.trascina = false; } if (su(4)) this.su('richiama');
  }
  // il blocco del mouse puo' essere rifiutato: allora si gira la vista tenendo premuto il tasto destro
  blocca() { if (this.tocco || this.libero || this.bloccato || !this.attivo) return; try { if (!this.tela.requestPointerLock) return this.rifiuto(true); const p = this.tela.requestPointerLock(); p?.catch?.((e) => this.rifiuto(e?.name === 'SecurityError')); } catch { this.rifiuto(true); } }
  rifiuto(subito) { if (!this.maiBloccato) return; this.rifiuti++; if (subito || this.rifiuti >= 2) this.negato = true; }
  // dopo una scheda o una lotta il mouse torna a girare la vista da solo, se lo faceva gia'
  riprendi() { if (!this.maiBloccato && !this.libero) this.blocca(); }
  sblocca() { this.eraBloccato = false; try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* niente */ } }
  usaTocco(si) { if (this.tocco === si) return; this.tocco = si; this.cambiaModo?.(si); }
  giu(a) { if (!this.giuTasti.has(a)) { this.giuTasti.add(a); this.premuti.add(a); } }
  su(a) { if (this.giuTasti.delete(a)) this.lasciati.add(a); }
  tiene(a) { return this.giuTasti.has(a) || (a === 'scatto' && this.oltre); }
  premuto(a) { return this.premuti.has(a); }
  lasciato(a) { return this.lasciati.has(a); }
  mangia(...a) { for (const q of a) { this.premuti.delete(q); this.lasciati.delete(q); } }
  // levetta a comparsa a sinistra e trascinamento a destra per girare la vista
  collega(zonaSx, zonaDx, levetta, pomello) {
    const R = 46, fine = () => { this.dito = null; this.oltre = false; levetta.classList.remove('on', 'oltre'); this.forzaTocco = 0; this.tx = this.ty = 0; }; this.tx = this.ty = 0;
    zonaSx.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || this.dito) return; this.usaTocco(true); e.preventDefault(); this.dito = { id: e.pointerId, x: e.clientX, y: e.clientY }; levetta.style.left = e.clientX + 'px'; levetta.style.top = e.clientY + 'px'; pomello.style.transform = ''; levetta.classList.add('on'); try { zonaSx.setPointerCapture(e.pointerId); } catch { /* niente */ } });
    zonaSx.addEventListener('pointermove', (e) => { if (!this.dito || e.pointerId !== this.dito.id) return; let x = e.clientX - this.dito.x, y = e.clientY - this.dito.y; const l = Math.hypot(x, y); if (l > R * 1.7) { this.dito.x += x * (1 - (R * 1.7) / l); this.dito.y += y * (1 - (R * 1.7) / l); levetta.style.left = this.dito.x + 'px'; levetta.style.top = this.dito.y + 'px'; x *= (R * 1.7) / l; y *= (R * 1.7) / l; } const m = Math.min(l, R); this.forzaTocco = m / R; const ol = l > R * (this.oltre ? 1.15 : 1.4); if (ol !== this.oltre) { this.oltre = ol; levetta.classList.toggle('oltre', ol); } const k = l > 0.01 ? m / l : 0; pomello.style.transform = `translate(${x * k}px, ${y * k}px)`; this.tx = l > 6 ? (x / (l || 1)) * (m / R) : 0; this.ty = l > 6 ? (y / (l || 1)) * (m / R) : 0; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zonaSx.addEventListener(n, (e) => { if (this.dito && e.pointerId === this.dito.id) fine(); });
    this.trascinaVista(zonaDx);
  }
  trascinaVista(el, k = 1) { let d = null; el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; this.usaTocco(true); if (d) return; d = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* niente */ } }); el.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; this.gx += (e.clientX - d.x) * 0.0062 * this.sens * k; this.gy += (e.clientY - d.y) * 0.0054 * this.sens * k * (this.invertiY ? -1 : 1); d.x = e.clientX; d.y = e.clientY; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (d && e.pointerId === d.id) d = null; }); }
  // tasto a schermo: manda lo stesso comando della tastiera
  tasto(el, a, { vista = false } = {}) { const id = new Set(); el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') this.usaTocco(true); e.preventDefault(); id.add(e.pointerId); el.classList.add('giu'); this.giu(a); try { el.setPointerCapture(e.pointerId); } catch { /* niente */ } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (id.delete(e.pointerId) && !id.size) { el.classList.remove('giu'); this.su(a); } }); if (vista) this.trascinaVista(el); }
  // da chiamare a inizio fotogramma: legge gli assi; a fine fotogramma: pulisci()
  leggi(dt) {
    const t = this.giuTasti; let x = (t.has('des') ? 1 : 0) - (t.has('sin') ? 1 : 0), y = (t.has('giuM') ? 1 : 0) - (t.has('su') ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (this.dito) { x = this.tx; y = this.ty; } this.mx = x; this.my = y; const v = 2.2 * dt; if (this.azione && this.negato && !this.libero && !this.tocco && this.cx !== undefined) { const b = 0.07, u = this.cx < b ? this.cx / b - 1 : this.cx > 1 - b ? 1 - (1 - this.cx) / b : 0; this.gx += u * dt * 2.6 * this.sens; } if (t.has('camSin')) this.gx -= v; if (t.has('camDes')) this.gx += v; if (t.has('camSu')) this.gy -= v * 0.7; if (t.has('camGiu')) this.gy += v * 0.7;
  }
  pulisci() { this.premuti.clear(); this.lasciati.clear(); this.gx = this.gy = 0; this.rotella = 0; }
}
