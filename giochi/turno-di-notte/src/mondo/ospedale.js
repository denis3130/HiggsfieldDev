// Quello che nell'ospedale si muove: ante, assi alle finestre, armi al muro, distributore e tavolo operatorio, il lampo del temporale, la ripresa del menu.
import * as THREE from '../../lib/three/three.module.js';
import { caricaModello } from '../render/modello.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), limita = (v, a, b) => Math.min(b, Math.max(a, v)), tra = (a, b) => a + (b - a) * Math.random(), morbido = t => t * t * (3 - 2 * t), SU = V(0, 1, 0);
const _v = V(), _w = V(), _q = Q(), _r = Q(), _m = new THREE.Matrix4();
const OBLO = /oblo|vetrat|arco/;

export class Ospedale {
  static async carica({ motore, luci, mappa, arredi }) {
    const mondo = luci.dati ? await luci.costruisci() : await (await import('../../lab/mondo_finto.js')).mondoFinto({ motore, luci, mappa }), o = new Ospedale({ motore, luci, mappa, arredi, mondo }); await o.armi(); return o;
  }
  constructor({ motore, luci, mappa, arredi, mondo }) {
    Object.assign(this, { motore, luci, mappa, arredi, mondo, gruppo: new THREE.Group(), ante: {}, assi: {}, mosse: [], lampi: [], esposte: {} }); this.gruppo.name = 'mondo'; this.gruppo.add(mondo.gruppo);
    for (const a of mappa.aperture) {
      const l = mondo.mobili[a.id] || []; for (const x of l) { x.userData.p0 = x.position.clone(); x.userData.q0 = x.quaternion.clone(); }
      if (a.tipo === 'porta') this.ante[a.id] = { a, l, t: 1, aperta: false }; else if (a.tipo === 'entrata') { this.assi[a.id] = { a, l }; for (const x of l) { x.userData.piatto = this.spessore(x); } }
    }
    mondo.chiusa = id => { const p = this.ante[id]; return !!p && !p.aperta && !OBLO.test(p.a.stile || ''); };
  }
  // direzione dello spessore di un'asse: quella in cui e' piu' sottile (serve per stenderla sul pavimento)
  spessore(x) { const b = new THREE.Box3(); for (const q of this.mondo.lotti?.values?.() || []) for (const e of q.l) if (e.x === x) { const g = e.p.box || null; if (g) b.union(g); } if (b.isEmpty()) return V(0, 0, 1); b.getSize(_v); return _v.x < _v.y && _v.x < _v.z ? V(1, 0, 0) : _v.y < _v.z ? V(0, 1, 0) : V(0, 0, 1); }

  nuova(P) {
    this.mosse.length = 0; this.P = P; for (const p of Object.values(this.ante)) { p.aperta = false; p.t = 1; for (const x of p.l) x.quaternion.copy(x.userData.q0); }
    for (const [id, e] of Object.entries(this.assi)) e.l.forEach((x, i) => { this.rimetti(x); x.visible = i < (P.entrate[id]?.assi ?? 99); }); for (const k of ['distributore', 'tavolo']) this.togliArma(k);
  }
  rimetti(x) { x.position.copy(x.userData.p0); x.quaternion.copy(x.userData.q0); }

  // ---- porte: una spallata, l'anta arriva in fondo e torna appena indietro
  apri(id) { const p = this.ante[id]; if (!p || p.aperta) return; p.aperta = true; p.t = 0; }
  porte(dt) {
    for (const p of Object.values(this.ante)) {
      if (!p.aperta || p.t >= 1.6) continue; p.t += dt; const u = p.t; for (const x of p.l) { const r = (x.userData.indice || 0) * .05, k = limita((u - r) / .52, 0, 1), a = 1 - (1 - k) ** 3, dopo = Math.max(0, u - r - .40), molla = dopo > 0 ? -.045 * Math.exp(-dopo * 5) * Math.sin(dopo * 15) : 0; x.quaternion.copy(x.userData.q0).premultiply(_q.setFromAxisAngle(SU, (x.userData.apre || 0) * (a + molla))); }
    }
  }

  // ---- assi ----
  verso(id) { const a = this.assi[id]?.a; return a ? [a.dentro[0], 0, a.dentro[1]] : [0, 0, 1]; }
  asse(id, resto, messa) {
    const e = this.assi[id], x = e?.l[messa ? resto - 1 : resto]; if (!x) return; this.mosse = this.mosse.filter(m => m.x !== x); const [dx, , dz] = this.verso(id); x.visible = true;
    if (messa) { this.rimetti(x); const p1 = x.userData.p0.clone(), q1 = x.userData.q0.clone(), p0 = p1.clone().add(_v.set(dx * .62 + tra(-.1, .1), -.42, dz * .62 + tra(-.1, .1))), q0 = q1.clone().multiply(_q.setFromAxisAngle(_w.set(tra(-1, 1), tra(-1, 1), tra(-1, 1)).normalize(), tra(.4, .8))); this.mosse.push({ x, t: 0, fai: (m) => { const k = morbido(limita(m.t / .26, 0, 1)), b = m.t > .26 ? .012 * Math.exp(-(m.t - .26) * 16) * Math.cos((m.t - .26) * 60) : 0; x.position.lerpVectors(p0, p1, k).add(_v.set(dx * b, 0, dz * b)); x.quaternion.slerpQuaternions(q0, q1, k); return m.t < .6; } }); return; }
    this.rimetti(x); const v = V(dx * tra(.5, 1.5) + tra(-.4, .4), tra(.3, 1.4), dz * tra(.5, 1.5) + tra(-.4, .4)), w = V(tra(-1, 1), tra(-1, 1), tra(-1, 1)).normalize(), giri = tra(3, 7), piatto = x.userData.piatto; let fermo = 0;
    this.mosse.push({ x, t: 0, fai: (m, dt) => {
      if (m.t < .10) { x.position.copy(x.userData.p0).add(_v.set(dx, 0, dz).multiplyScalar(.05 * Math.sin(m.t / .10 * Math.PI))); return true; } // prima lo strattone, poi si stacca
      if (!fermo) { v.y -= 9.8 * dt; x.position.addScaledVector(v, dt); x.quaternion.premultiply(_q.setFromAxisAngle(w, giri * dt)); if (x.position.y < .10) { fermo = m.t; m.q0 = x.quaternion.clone(); _v.copy(piatto).applyQuaternion(x.quaternion); m.q1 = _r.setFromUnitVectors(_v, _w.set(0, _v.y < 0 ? -1 : 1, 0)).clone().multiply(m.q0); m.y = x.position.y; v.multiplyScalar(.5); } }
      else { const k = limita((m.t - fermo) / .16, 0, 1); x.quaternion.slerpQuaternions(m.q0, m.q1, k * k); x.position.y = m.y + (.018 - m.y) * k * k; v.x *= Math.exp(-7 * dt); v.z *= Math.exp(-7 * dt); x.position.x += v.x * dt; x.position.z += v.z * dt; if (m.t > fermo + 9) x.position.y -= dt * .06; if (m.t > fermo + 10) { x.visible = false; return false; } } return true; } });
  }

  // ---- armi appese, distributore, tavolo ----
  async armi() {
    this.copie = {}; const serve = new Set(['pistola', ...this.mappa.interazioni.filter(i => i.arma).map(i => i.arma)]);
    await Promise.all([...serve].map(async id => { try { const m = await caricaModello(`assets/armi/${id}.json`); m.gruppo.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.name === 'cartuccia') o.visible = false; if (o.material.name === 'lente') Object.assign(o.material, { transparent: true, opacity: .22, depthWrite: false, roughness: .06, metalness: 0 }).color.set(0x0b1016); this.luci.mobile(o.material); } }); this.copie[id] = m.gruppo; } catch { /* arma non ancora pronta */ } }));
    for (const i of this.mappa.interazioni) if (i.tipo === 'arma_muro' && this.copie[i.arma]) { const g = this.copie[i.arma].clone(), a = i.giro * Math.PI / 180; g.position.set(i.x + Math.sin(a) * .07, 1.42, i.z + Math.cos(a) * .07); g.rotation.set(0, a + Math.PI / 2, 0, 'YXZ'); this.gruppo.add(g); this.esposte[i.id] = g; }
  }
  macchina(quale, d) {
    const i = this.mappa.interazioni.find(x => x.tipo === (quale === 'tavolo' ? 'tavolo_operatorio' : quale)); if (!i) return; const a = i.giro * Math.PI / 180, f = _v.set(Math.sin(a), 0, Math.cos(a));
    if (d.fase === 'pronta') { this.togliArma(quale); const o = this.copie[d.arma || 'pistola'] || this.copie.pistola; if (!o) return; const g = o.clone(), p = quale === 'tavolo' ? V(i.x, 1.16, i.z) : V(i.x + f.x * .42, .98, i.z + f.z * .42); g.position.copy(p); g.rotation.y = a + Math.PI / 2; this.gruppo.add(g); this[`arma_${quale}`] = g; this.mosse.push({ x: g, t: 0, fai: m => { const k = 1 - (1 - limita(m.t / .7, 0, 1)) ** 3; g.position.set(p.x, p.y + .30 * k + .012 * Math.sin(m.t * 2.2), p.z); g.rotation.y = a + Math.PI / 2 + m.t * .7; return !!g.parent; } }); }
    else if (d.fase !== 'gira' && d.fase !== 'lavora') this.togliArma(quale);
  }
  togliArma(quale) { const g = this[`arma_${quale}`]; if (g) { g.removeFromParent(); this[`arma_${quale}`] = null; } }
  corrente() { /* la luce dei cartelli e delle macchine la accende luci.corrente */ }

  // ---- temporale: due o tre lampi ravvicinati dalle finestre
  lampo() { let t = 0; for (let i = 0; i < 2 + Math.random() * 2; i++) { this.lampi.push({ t: -t, d: tra(.05, .13), f: tra(1.2, 4) }); t += tra(.06, .22); } }

  aggiorna(dt, cam, P) {
    this.porte(dt); if (this.mosse.length) this.mosse = this.mosse.filter(m => { m.t += dt; return m.fai(m, dt); });
    let k = 0; for (const l of this.lampi) { l.t += dt; if (l.t > 0) k = Math.max(k, l.f * Math.exp(-l.t / l.d)); } this.lampi = this.lampi.filter(l => l.t < l.d * 6); for (const s of Object.values(this.luci.stanze)) s.u.lStato.value.x = 1 + k; if (this.luci.temporale) this.luci.temporale.value = k; this.mondo.mostra?.(cam);
  }
  // la ripresa del menu: ferma, come la telecamera di sorveglianza che qualcuno ha dimenticato accesa, con un respiro appena
  giraMenu(t, cam) {
    const R = this.arredi?.menu || { p: [1.35, 1.52, 8.6], a: [-1.6, 1.32, 0] }; cam.position.set(R.p[0] + Math.sin(t * .11) * .10, R.p[1] + Math.sin(t * .17 + 1) * .03, R.p[2] + Math.sin(t * .09 + 2) * .10); _v.fromArray(R.a); _m.lookAt(cam.position, _v, SU); cam.quaternion.setFromRotationMatrix(_m); cam.rotateZ(Math.sin(t * .13) * .004); cam.updateMatrixWorld(); const f = R.campo || 58; if (this.campo !== f) { this.campo = f; } if (this.motore.fov !== f) this.motore.aggiornaCampo(f, 56);
  }
}
