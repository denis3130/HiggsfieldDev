// Effetti: scintille dei colpi, anelli, polvere, sfere d'energia, raggi, aure, lampi a schermo, linee di velocità.
// Tutto a pool (niente oggetti creati durante la lotta) e additivo dove serve luce.
import { THREE } from './stile.js';

function tex(disegna, n = 128) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); disegna(x, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const T = {
  stella: tex((x, n) => { const c = n / 2; const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g;
    x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? c * 0.22 : c * (0.75 + (i % 4 === 0 ? 0.25 : 0)); x.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } x.fill(); }),
  morbido: tex((x, n) => { const c = n / 2; const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }),
  anello: tex((x, n) => { const c = n / 2; x.strokeStyle = '#fff'; x.lineWidth = n * 0.07; x.beginPath(); x.arc(c, c, c * 0.8, 0, 7); x.stroke(); x.lineWidth = n * 0.02; x.beginPath(); x.arc(c, c, c * 0.62, 0, 7); x.stroke(); }),
  polvere: tex((x, n) => { const c = n / 2; for (let i = 0; i < 7; i++) { const a = i * 0.9, r = c * 0.35; const g = x.createRadialGradient(c + Math.cos(a) * r * 0.6, c + Math.sin(a) * r * 0.4, 0, c + Math.cos(a) * r * 0.6, c + Math.sin(a) * r * 0.4, r); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); } }),
  scudo: tex((x, n) => { const c = n / 2; x.strokeStyle = '#fff'; x.lineWidth = n * 0.05; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; x.lineTo(c + Math.cos(a) * c * 0.85, c + Math.sin(a) * c * 0.85); } x.stroke(); x.fillStyle = 'rgba(255,255,255,.25)'; x.fill(); }),
  linee: tex((x, n) => { x.strokeStyle = '#fff'; for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, r0 = n * (0.12 + Math.random() * 0.12); x.lineWidth = 1 + Math.random() * 3; x.beginPath(); x.moveTo(n / 2 + Math.cos(a) * r0, n / 2 + Math.sin(a) * r0); x.lineTo(n / 2 + Math.cos(a) * n * 0.5, n / 2 + Math.sin(a) * n * 0.5); x.stroke(); } }, 256),
};

export class Effetti {
  constructor(scena) {
    this.scena = scena; this.sprite = []; this.raggi = [];
    for (let i = 0; i < 90; i++) {
      const m = new THREE.SpriteMaterial({ map: T.morbido, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(m); s.visible = false; s.renderOrder = 10; scena.add(s); this.sprite.push({ s, vita: 0, max: 1, cresce: 1, vx: 0, vy: 0, base: 1, gira: 0 });
    }
    // raggi (super, colonne d'aiuto): cilindri additivi
    const gr = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true); gr.rotateZ(Math.PI / 2); gr.translate(0.5, 0, 0);
    for (let i = 0; i < 6; i++) {
      const esterno = new THREE.Mesh(gr, new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }));
      const nucleo = new THREE.Mesh(gr, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }));
      nucleo.scale.set(1, 0.45, 0.45); esterno.add(nucleo); esterno.visible = false; esterno.renderOrder = 11; scena.add(esterno); this.raggi.push({ m: esterno, attivo: false });
    }
    this.schermo = document.getElementById('lampo-schermo');
    this.velocita = document.getElementById('linee-velocita');
    this._lampo = 0; this._lampoMax = 1; this._linee = 0;
  }
  _libero() { return this.sprite.find((p) => p.vita <= 0) ?? this.sprite[0]; }
  emetti({ x, y, z = 0.4, tipo = 'morbido', colore = 0xffffff, scala = 1, vita = 12, cresce = 1.8, vx = 0, vy = 0, opacita = 1, normale = false, gira = 0 }) {
    const p = this._libero(); p.s.material.map = T[tipo]; p.s.material.color.set(colore); p.s.material.opacity = opacita; p.s.material.blending = normale ? THREE.NormalBlending : THREE.AdditiveBlending;
    p.s.material.needsUpdate = true; p.s.position.set(x, y, z); p.s.scale.setScalar(scala); p.s.visible = true; p.s.material.rotation = Math.random() * 6;
    Object.assign(p, { vita, max: vita, cresce, vx, vy, base: scala, op: opacita, gira }); return p;
  }
  scintilla(x, y, forza = 1, colore = 0xfff4c2) {
    this.emetti({ x, y, tipo: 'stella', colore, scala: 0.9 * forza, vita: 9, cresce: 2.2 });
    this.emetti({ x, y, tipo: 'morbido', colore: 0xffffff, scala: 1.2 * forza, vita: 6, cresce: 1.2 });
    this.emetti({ x, y, tipo: 'anello', colore, scala: 0.5 * forza, vita: 10, cresce: 4, opacita: 0.8 });
    for (let i = 0; i < 4 + forza * 3; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 6 * forza; this.emetti({ x, y, tipo: 'morbido', colore, scala: 0.12, vita: 12, cresce: 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
  }
  parata(x, y, verso) { this.emetti({ x: x + verso * 0.3, y, tipo: 'scudo', colore: 0x8fd8ff, scala: 0.9, vita: 10, cresce: 1.25, opacita: 0.9 }); }
  polvere(x, y = 0.15, forza = 1) { for (let i = 0; i < 5; i++) this.emetti({ x: x + (Math.random() - 0.5) * 0.8, y, tipo: 'polvere', colore: 0xd8cfc0, scala: 0.6 * forza, vita: 24, cresce: 2.2, vx: (Math.random() - 0.5) * 3, vy: 0.6, opacita: 0.7, normale: true }); }
  anello(x, y, colore = 0xffffff, scala = 1) { this.emetti({ x, y, tipo: 'anello', colore, scala: 0.6 * scala, vita: 16, cresce: 5 }); }
  scoppioBianco(x, y) { this.emetti({ x, y, tipo: 'morbido', colore: 0xffffff, scala: 2.6, vita: 15, cresce: 1.5 }); this.anello(x, y, 0xffffff, 1.6); }
  aura(x, y, colore) { this.emetti({ x: x + (Math.random() - 0.5) * 0.7, y: y + Math.random() * 1.8, tipo: 'morbido', colore, scala: 0.5 + Math.random() * 0.5, vita: 14, cresce: 0.6, vy: 2.5, opacita: 0.7 }); }
  scia(x, y, colore) { this.emetti({ x, y, tipo: 'morbido', colore, scala: 0.7, vita: 10, cresce: 0.5, opacita: 0.6 }); }
  esplosione(x, y, colore = 0xffffff, forza = 1, z = 0.4) {
    this.emetti({ x, y, z, tipo: 'morbido', colore: 0xffffff, scala: 3.0 * forza, vita: 22, cresce: 1.5 });
    this.emetti({ x, y, z, tipo: 'stella', colore, scala: 2.2 * forza, vita: 18, cresce: 1.8 });
    for (let i = 0; i < 2; i++) this.emetti({ x, y, z, tipo: 'anello', colore, scala: (0.7 + i * 0.5) * forza, vita: 18 + i * 4, cresce: 3.5, opacita: 0.8 });
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, v = 5 + Math.random() * 10; this.emetti({ x, y, z, tipo: 'morbido', colore, scala: 0.25, vita: 22, cresce: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
  }
  // sfera d'energia che segue un proiettile: restituisce lo sprite (il chiamante lo sposta)
  sfera(colore, scala = 0.7) { const p = this.emetti({ x: 0, y: -50, tipo: 'morbido', colore, scala, vita: 9999, cresce: 1 }); p.persistente = true; const n = this.emetti({ x: 0, y: -50, tipo: 'stella', colore: 0xffffff, scala: scala * 0.55, vita: 9999, cresce: 1 }); n.persistente = true; return [p, n]; }
  libera(ps) { for (const p of ps) { p.vita = 0; p.persistente = false; p.s.visible = false; } }
  raggio(colore) { const r = this.raggi.find((q) => !q.attivo) ?? this.raggi[0]; r.attivo = true; r.m.visible = true; r.m.material.color.set(colore); return r; }
  posaRaggio(r, x, y, lunghezza, spessore, verso, verticale = false) {
    r.m.position.set(x, y, 0.2); r.m.rotation.set(0, 0, verticale ? Math.PI / 2 : (verso < 0 ? Math.PI : 0));
    const tremito = 1 + Math.sin(performance.now() * 0.06) * 0.08; r.m.scale.set(lunghezza, spessore * tremito, spessore * tremito);
  }
  fineRaggio(r) { r.attivo = false; r.m.visible = false; }
  // schermo
  lampo(colore = '#fff', fotogrammi = 6, forza = 0.85) { if (!this.schermo) return; this.schermo.style.background = colore; this._lampo = fotogrammi; this._lampoMax = fotogrammi; this._lampoForza = forza; }
  nero(fotogrammi) { this.lampo('#000', fotogrammi, 1); this._tieni = true; }
  linee(fotogrammi = 20) { this._linee = Math.max(this._linee, fotogrammi); }
  aggiorna(dt) {
    for (const p of this.sprite) {
      if (p.vita <= 0) continue;
      if (p.persistente) continue;
      p.vita -= dt * 60; const k = 1 - p.vita / p.max;
      if (p.vita <= 0) { p.s.visible = false; continue; }
      p.s.scale.setScalar(p.base * (1 + (p.cresce - 1) * Math.min(1, k * 1.6)));
      p.s.material.opacity = p.op * (1 - k * k);
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
    }
    if (this.schermo) {
      if (this._lampo > 0) { this._lampo -= dt * 60; const k = this._tieni ? 1 : Math.max(0, this._lampo / this._lampoMax); this.schermo.style.opacity = (k * this._lampoForza).toFixed(3); if (this._lampo <= 0) this._tieni = false; }
      else this.schermo.style.opacity = '0';
    }
    if (this.velocita) { if (this._linee > 0) { this._linee -= dt * 60; this.velocita.style.opacity = '0.55'; this.velocita.style.transform = `rotate(${Math.random() * 360}deg) scale(1.4)`; } else this.velocita.style.opacity = '0'; }
  }
}
