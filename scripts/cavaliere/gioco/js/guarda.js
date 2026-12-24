// «Guarda»: il personaggio su un plinto di pietra, da girare e avvicinare fino al primo piano, con tutte le sue mosse.
import * as THREE from '../tre/three.module.min.js';
import { limita, smorza, caso } from './util.js';

const NOMI = { Idle: 'Riposo in piedi', Guardia: 'Guardia', Walk: 'Cammina', Run: 'Corre', Sprint: 'Scatto', WalkBack: 'Indietreggia', StrafeL: 'Passo a sinistra', StrafeR: 'Passo a destra', Roll: 'Capriola', Backstep: 'Passo indietro', L1: 'Fendente 1', L2: 'Fendente 2', L3: 'Fendente 3', H: 'Colpo pesante', RunAtk: 'Colpo in corsa', RollAtk: 'Colpo dopo la capriola', Parry: 'Parata', Riposte: 'Risposta', Kick: 'Calcio', Cura: 'Cura', Accendi: 'Accende la lama', Hit: 'Colpito', Knockdown: 'A terra', GetUp: 'Si rialza', Rest: 'Alla lanterna', Dead: 'Cade' };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// pietra scura con venature e scalfitture, disegnata una volta (colore e rilievo)
function pietra() {
  const L = 512, f = (cb) => { const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d'); cb(x); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const macchie = (x, n, r0, r1, col) => { for (let i = 0; i < n; i++) { const r = caso(r0, r1), a = caso(0, L), b = caso(0, L), g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, col(caso())); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); } };
  const graffi = (x, n, col) => { x.lineWidth = 1.2; for (let i = 0; i < n; i++) { x.strokeStyle = col; x.beginPath(); let a = caso(0, L), b = caso(0, L); x.moveTo(a, b); for (let k = 0; k < 5; k++) { a += caso(-26, 26); b += caso(-9, 9); x.lineTo(a, b); } x.stroke(); } };
  const colore = f((x) => { x.fillStyle = '#4a4b4a'; x.fillRect(0, 0, L, L); macchie(x, 260, 8, 90, (k) => `rgba(${20 + k * 70},${22 + k * 66},${24 + k * 58},.22)`); macchie(x, 1800, 1, 4, (k) => `rgba(${k * 120},${k * 116},${k * 108},.4)`); graffi(x, 40, 'rgba(12,13,14,.35)'); }); colore.colorSpace = THREE.SRGBColorSpace;
  const rilievo = f((x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, L, L); macchie(x, 420, 5, 50, (k) => (k < 0.5 ? 'rgba(20,20,20,.2)' : 'rgba(235,235,235,.18)')); macchie(x, 2600, 1, 4, (k) => (k < 0.6 ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.35)')); graffi(x, 46, 'rgba(0,0,0,.6)'); });
  return new THREE.MeshStandardMaterial({ map: colore, bumpMap: rilievo, bumpScale: 2.4, roughness: 0.88 });
}
function plinto() {
  const P = [], v = (x, y) => P.push(new THREE.Vector2(x, y)), curva = (x0, y0, r, a0, a1) => { for (let i = 0; i <= 6; i++) { const a = a0 + ((a1 - a0) * i) / 6; v(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r); } };
  v(1.25, -0.5); curva(1.2, -0.37, 0.05, 0, Math.PI / 2); curva(1.06, -0.27, 0.05, -Math.PI / 2, -Math.PI); v(1.0, -0.13); curva(1.07, -0.045, 0.045, -Math.PI / 2, Math.PI / 2); v(0.9, -0.0001); v(0.001, 0);
  const g = new THREE.LatheGeometry(P, 96), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)); if (r < 0.95) continue; const d = 1 + (Math.sin(a * 7 + p.getY(i) * 9) + Math.sin(a * 17 + 2) * 0.6 + Math.sin(a * 41) * 0.35) * 0.0035; p.setX(i, p.getX(i) * d); p.setZ(i, p.getZ(i) * d); }
  // trama in piano sul ripiano, avvolta sui fianchi
  const u = g.attributes.uv, giri = 97; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (p.getY(i) > -0.03 && r < 1.09) u.setXY(i, x * 0.62, z * 0.62); else u.setXY(i, (Math.floor(i / P.length) / (giri - 1)) * 4, p.getY(i) * 0.62); }
  g.computeVertexNormals(); return g;
}

export class Guarda {
  constructor(mondo, esci) {
    this.m = mondo; this.scena = new THREE.Scene(); this.dito = new Map(); this.az = 0.5; this.el = 0.08; this.dist = 4.6; this.alto = 1.0; this.vuole = { az: 0.5, el: 0.08, dist: 4.6, alto: 1.0 }; this.luce = 'notte'; this.gira = true; this.visiera = 0; this.lama = false; this.vivo = false; this.mossa = null;
    const b = new THREE.Mesh(plinto(), pietra()); b.receiveShadow = b.castShadow = true; this.scena.add(b);
    const luci = this.luci = {}; const dir = (n, c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); this.scena.add(l, l.target); (luci[n] = luci[n] || []).push(l); return l; };
    this.chiave = dir('notte', 0x9fb8d8, 2.4, -2.4, 4.2, -2.2); dir('notte', 0x5f7694, 0.55, 2.4, 2, 2.6); dir('notte', 0xffa860, 0.5, 2.8, 1.1, 2.0);
    dir('studio', 0xffefdc, 2.7, 1.9, 3.4, 2.8); dir('studio', 0xa9c6ff, 1.5, -2.6, 2.3, -2.2); dir('studio', 0xffcf9c, 0.9, 2.4, 1.6, -2.4);
    for (const l of [luci.notte[0], luci.studio[0]]) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -1.8, right: 1.8, top: 2.6, bottom: -1.2, near: 0.5, far: 12 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; }
    this.ambienti = { notte: mondo.arena.ambiente, studio: this._studio() };
    const S = $('#guarda'), T = mondo.tela;
    const elenco = $('.mosse', S), mosse = Object.keys(NOMI).filter((n) => mondo.giocatore.p.stampo.clip.has(n));
    elenco.replaceChildren(...mosse.map((n) => { const e = document.createElement('button'); e.textContent = NOMI[n]; e.dataset.mossa = n; e.addEventListener('click', () => this.suona(n)); return e; }));
    $$('.scelta button', S).forEach((e) => e.addEventListener('click', () => { const g = e.parentElement.dataset.gruppo; if (g === 'luce') this.metti({ luce: e.dataset.v }); else this.metti({ ceri: +e.dataset.v }); }));
    $$('.leva-si', S).forEach((e) => e.addEventListener('click', () => { const k = e.dataset.leva; this.metti({ [k]: !this.stato()[k] }); }));
    $('.indietro', S).addEventListener('click', esci);
    // orbita con un dito o col mouse, due dita per avvicinare e alzare
    T.addEventListener('pointerdown', (e) => { if (this.vivo) { this.dito.set(e.pointerId, [e.clientX, e.clientY]); this.gira = false; this._segna(); try { T.setPointerCapture(e.pointerId); } catch { /* puntatore finto delle prove */ } } });
    T.addEventListener('pointermove', (e) => {
      if (!this.vivo || !this.dito.has(e.pointerId)) return; const v = this.dito.get(e.pointerId), dx = e.clientX - v[0], dy = e.clientY - v[1], W = this.vuole;
      if (this.dito.size === 1) { W.az -= dx * 0.0075; W.el = limita(W.el + dy * 0.005, -0.25, 1.2); } else { const o = [...this.dito].find(([k]) => k !== e.pointerId)[1], prima = Math.hypot(v[0] - o[0], v[1] - o[1]), ora = Math.hypot(e.clientX - o[0], e.clientY - o[1]); this._avvicina(prima / Math.max(20, ora)); W.alto = limita(W.alto + (dy * 0.5 * W.dist) / innerHeight, 0.1, 1.9); }
      this.dito.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const t of ['pointerup', 'pointercancel']) T.addEventListener(t, (e) => this.dito.delete(e.pointerId));
    T.addEventListener('wheel', (e) => { if (this.vivo) { e.preventDefault(); this._avvicina(Math.exp(e.deltaY * 0.0011)); } }, { passive: false });
  }
  // avvicinandosi l'inquadratura sale da sola verso l'elmo
  _avvicina(k) { const W = this.vuole, d = limita(W.dist * k, 0.85, 6.5); if (d < W.dist && W.alto < 1.6) W.alto = Math.min(1.68, W.alto + (W.dist - d) * 0.24); if (d > W.dist && W.alto > 1.0) W.alto = Math.max(1.0, W.alto - (d - W.dist) * 0.24); W.dist = d; }
  _studio() {
    const s = new THREE.Scene(), p = (c, i, x, y, z, l, a) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color(0x1b1d20); p(0xfff0dc, 9, 4, 4, 5, 3.4, 2.2); p(0xbcd2ff, 6, -5, 2, -3, 1.2, 4.5); p(0xffd9b0, 4, 5, 1, -4, 1, 4); p(0xdfe6f2, 2.4, 0, 6, 0, 6, 6); p(0x6e6a66, 0.7, 0, -4, 0, 12, 12);
    const g = new THREE.PMREMGenerator(this.m.renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return t;
  }
  stato() { return { visiera: this.visiera === 1, lama: this.lama, giro: this.gira, scheletro: !!this.aiuto }; }
  metti(o) {
    const g = this.m.giocatore, p = g.p;
    if (o.luce) { this.luce = o.luce; const n = o.luce === 'notte'; this.luci.notte.forEach((l) => { l.visible = n; }); this.luci.studio.forEach((l) => { l.visible = !n; }); this.scena.environment = this.ambienti[o.luce]; this.scena.environmentIntensity = n ? 0.8 : 0.75; this.scena.background = new THREE.Color(n ? 0x0b0f14 : 0x24262a); this.scena.fog = new THREE.Fog(this.scena.background, 6, 14); }
    if (o.ceri !== undefined) g.mettiCeri(o.ceri); if (o.visiera !== undefined) { this.visiera = o.visiera ? 1 : 0; g.visiera(this.visiera); } if (o.giro !== undefined) this.gira = o.giro;
    if (o.lama !== undefined && o.lama !== this.lama) { this.lama = o.lama; if (o.lama) g.accendiLama(); else g.spegniLama(); }
    if (o.scheletro !== undefined) { if (this.aiuto) { this.aiuto.removeFromParent(); this.aiuto.dispose(); this.aiuto = null; } if (o.scheletro) { this.aiuto = new THREE.SkeletonHelper(p.corpo); this.aiuto.material.depthTest = false; this.scena.add(this.aiuto); } p.maglie.forEach((m) => { m.material.transparent = o.scheletro; m.material.opacity = o.scheletro ? 0.32 : 1; m.material.depthWrite = !o.scheletro; m.material.needsUpdate = true; }); }
    this._segna();
  }
  _segna() { const S = $('#guarda'), st = this.stato(); $$('.leva-si', S).forEach((e) => e.setAttribute('aria-pressed', st[e.dataset.leva])); $$('[data-gruppo=luce] button', S).forEach((e) => e.setAttribute('aria-pressed', e.dataset.v === this.luce)); $$('[data-gruppo=ceri] button', S).forEach((e) => e.setAttribute('aria-pressed', +e.dataset.v === this.m.giocatore.ceri)); $$('.mosse button', S).forEach((e) => e.classList.toggle('ora', !!this.mossa && e.dataset.mossa === this.mossa.nome)); }
  entra() {
    const g = this.m.giocatore, p = g.p; this.scena.add(...this.m.fxOggetti); this.casa = { ry: g.ry, pos: p.pos.clone() }; this.scena.add(p.radice); p.metti(0, 0, 0, 0); p.guarda = false; p.radice.visible = true; p.anim.base(0.2); this.vivo = true; this.mossa = null; this.metti({ luce: this.luce, ceri: 3, visiera: false, lama: false, giro: true, scheletro: false });
    $('.conto').textContent = `${Math.round(p.triangoli()).toLocaleString('it-IT')} triangoli, ${p.maglie.reduce((n, m) => Math.max(n, m.skeleton ? m.skeleton.bones.length : 0), 0)} ossa, ${p.stampo.clip.size} mosse`;
  }
  esci() { const g = this.m.giocatore, p = g.p; this.metti({ scheletro: false, lama: false, ceri: 3 }); this._ferma(); this.vivo = false; this.dito.clear(); this.m.scena.add(p.radice, ...this.m.fxOggetti); p.metti(this.casa.pos.x, this.casa.pos.y, this.casa.pos.z, this.casa.ry); }
  _ferma() { this.m.giocatore.scia(false); this.mossa = null; this.m.giocatore.p.anim.base(0.25); }
  suona(n) { const g = this.m.giocatore, d = g.dati(n); g.scia(false); this.mossa = g.p.anim.suona(n, { dissolvi: 0.14, giro: !!d.loop }); this.dati = d; this.eco = false; this._segna(); }
  passo(dt) {
    const g = this.m.giocatore, p = g.p, s = this.mossa; p.inizioPasso(); p.anim.cammina(dt, 0, 0, 0, false); if (g.lama > 0) { g.lama = Math.max(g.lama, 5); g.fxLama.fronte = Math.min(1, g.fxLama.fronte + dt * 2.2); }
    if (s) { s.t += dt; const k = this.dati.strike; if (k) { g.scia(s.t > k[0] - 0.07 && s.t < k[1] + 0.07); if (!this.eco && s.t > k[0] - 0.07) { this.eco = true; this.m.suoni.suona('fendente_leggero', { pos: p.pos }); } } if (!s.ciclo && s.t > s.dur + (s.nome === 'Dead' || s.nome === 'Knockdown' ? 1.6 : 0.05)) { this._ferma(); this._segna(); } } p.anim.dissolvi(dt);
  }
  camera(cam, dt) {
    const W = this.vuole; if (this.gira && !this.dito.size) W.az += dt * 0.22; for (const k of ['az', 'el', 'dist', 'alto']) this[k] = smorza(this[k], W[k], 9, dt);
    const vert = innerWidth < innerHeight, largo = !vert && innerWidth >= 600; cam.aspect = innerWidth / innerHeight; cam.fov = vert ? 42 : 34; const d = this.dist * (vert ? 1.12 : 1), c = Math.cos(this.el);
    const dy = vert ? 0.11 : largo ? 0 : 0.12, dx = largo ? 0.12 : 0; cam.setViewOffset(innerWidth, innerHeight, innerWidth * dx, innerHeight * dy, innerWidth, innerHeight); cam.updateProjectionMatrix();
    cam.position.set(Math.sin(this.az) * c * d, Math.max(0.12, this.alto + Math.sin(this.el) * d), Math.cos(this.az) * c * d); cam.lookAt(0, this.alto, 0);
  }
}
