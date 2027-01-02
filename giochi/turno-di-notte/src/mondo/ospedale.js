// Quello che nell'ospedale si muove: ante, assi alle finestre, armi al muro, distributore e tavolo operatorio, il lampo del temporale, la ripresa del menu.
import * as THREE from '../../lib/three/three.module.js';
import { Lampeggio } from '../render/lampeggio.js';
import { caricaModello } from '../render/modello.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), limita = (v, a, b) => Math.min(b, Math.max(a, v)), tra = (a, b) => a + (b - a) * Math.random(), morbido = t => t * t * (3 - 2 * t), SU = V(0, 1, 0);
const _v = V(), _w = V(), _q = Q(), _r = Q(), _m = new THREE.Matrix4();
const OBLO = /oblo|vetrat|arco/;

// arredi che in «Codice rosso» non si disegnano: l'ambulanza (al suo posto ce n'è una che si muove, src/vivi/ambulanza.js) e la flebo in mezzo alla strada
const SPARISCONO = ['ambulanza_1', 'asta_flebo_5'];
const LAMPEGGIANTI = [[-1, 2.66, -2.92], [1, 2.66, -2.92], [0, 2.70, 1.12]];   // dietro a sinistra, dietro a destra, barra sul tetto (assi del modello)

export class Ospedale {
  static async carica({ motore, luci, mappa, arredi }) {
    const aParte = Object.fromEntries(mappa.arredi.filter(a => SPARISCONO.includes(a.id)).map(a => [a.id, [a.x, a.z, a.modello === 'ambulanza' ? /^ambulanza\// : null]])), mondo = await luci.costruisci({ aParte }), o = new Ospedale({ motore, luci, mappa, arredi, mondo }); await o.armi(); return o;
  }
  constructor({ motore, luci, mappa, arredi, mondo }) {
    Object.assign(this, { motore, luci, mappa, arredi, mondo, gruppo: new THREE.Group(), ante: {}, assi: {}, mosse: [], lampi: [], esposte: {} }); this.gruppo.name = 'mondo'; this.gruppo.add(mondo.gruppo);
    for (const a of mappa.aperture) {
      const l = mondo.mobili[a.id] || []; for (const x of l) { x.userData.p0 = x.position.clone(); x.userData.q0 = x.quaternion.clone(); }
      if (a.tipo === 'porta') this.ante[a.id] = { a, l, t: 1, aperta: false }; else if (a.tipo === 'entrata') { this.assi[a.id] = { a, l }; for (const x of l) { x.userData.piatto = this.spessore(x); } }
    }
    this.ambulanza(); mondo.chiusa = id => { const p = this.ante[id]; return !!p && !p.aperta && !OBLO.test(p.a.stile || ''); };
  }
  // direzione dello spessore di un'asse: quella in cui e' piu' sottile (serve per stenderla sul pavimento)
  spessore(x) {
    const b = new THREE.Box3(), t = new THREE.Box3(); for (const q of this.mondo.lotti?.values?.() || []) for (const e of q.l) if (e.x === x) { const g = q.g.get(e.p); if (!g?.attributes?.position) continue; g.boundingBox || g.computeBoundingBox(); b.union(t.copy(g.boundingBox).applyMatrix4(e.M)); }
    if (b.isEmpty()) return V(0, 0, 1); x.userData.scatola = b.clone(); b.getSize(_v); return _v.x < _v.y && _v.x < _v.z ? V(1, 0, 0) : _v.y < _v.z ? V(0, 1, 0) : V(0, 0, 1);
  }

  nuova(P) {
    const rosso = P.modo === 'rosso'; this.mosse.length = 0; this.P = P; for (const p of Object.values(this.ante)) { p.aperta = false; p.t = 1; for (const x of p.l) x.quaternion.copy(x.userData.q0); } for (const id in P.porte) if (P.porte[id].aperta && this.ante[id]) Object.assign(this.ante[id], { aperta: true, t: 1.5 }); // chi entra a turno iniziato trova le porte già aperte
    for (const [id, e] of Object.entries(this.assi)) e.l.forEach((x, i) => { this.rimetti(x); x.visible = i < (P.entrate[id]?.assi ?? (rosso ? 0 : 99)); }); for (const [id, x] of Object.entries(this.mondo.aParte)) x.visible = !rosso; if (this.soccorso) this.fermaAmbulanza(); for (const k of ['distributore', 'tavolo']) this.togliArma(k);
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

  // ---- l'ambulanza davanti all'ingresso ha ancora i lampeggianti accesi: due colpi a sinistra, due a destra, e quello sul tetto tra l'uno e l'altro
  ambulanza() {
    const a = this.mappa.arredi.find(x => x.modello === 'ambulanza'); if (!a) return; const punti = LAMPEGGIANTI.map(() => V());
    const u = { P: { value: punti }, k: { value: V() }, occhio: { value: V() } }, suolo = new THREE.Mesh(new THREE.PlaneGeometry(34, 26).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'varying vec3 q; void main() { vec4 w = modelMatrix * vec4(position, 1.); q = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 P[3], k, occhio; varying vec3 q; float caso(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); } float onda(vec2 p) { vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(p), caso(p + vec2(1., 0.)), f.x), mix(caso(p + vec2(0., 1.)), caso(p + 1.), f.x), f.y); }
        void main() { float l = 0.; vec3 v = normalize(occhio - q); float bagnato = smoothstep(.42, .62, onda(q.xz * .9) * .65 + onda(q.xz * 3.1) * .35); vec3 n = normalize(vec3((onda(q.xz * 14.) - .5) * .10, 1., (onda(q.xz * 14. + 9.) - .5) * .10));
          for (int i = 0; i < 3; i++) { vec3 d = P[i] - q; float r = dot(d, d); d /= sqrt(r); float a = i == 0 ? k.x : i == 1 ? k.y : k.z; l += a * (.020 * max(d.y, 0.) + mix(.03, .85, bagnato) * pow(max(dot(n, normalize(d + v)), 0.), mix(60., 700., bagnato)) * .55) * 9. / (r + .6); }
          if (q.z < 11.3 && abs(q.x) < 10.3) discard; gl_FragColor = vec4(vec3(.05, .22, 1.) * l * smoothstep(17., 9., length(q.xz - P[0].xz)), 1.); }` })); suolo.position.set(a.x, (a.y || 0) + .006, a.z + 1); suolo.renderOrder = 2; suolo.name = 'riflesso_lampeggianti';
    const luci = punti.map(P => { const x = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { P: { value: P }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'uniform vec3 P; varying vec2 u; void main() { u = position.xy; vec4 a = viewMatrix * vec4(P, 1.); a.xy += position.xy * vec2(2.4, 1.1); a.z += .12; gl_Position = projectionMatrix * a; }',
      fragmentShader: 'uniform float k; varying vec2 u; void main() { vec2 q = u * vec2(2.4, 1.1); float r = length(q), bordo = smoothstep(1., .55, max(abs(u.x), abs(u.y))), nucleo = smoothstep(.085, .035, length(q * vec2(.62, 1.))), alone = .0042 / (r * r + .012) + .05 * exp(-abs(q.y) * 34.) * exp(-abs(q.x) * 2.3); gl_FragColor = vec4((vec3(.45, .72, 1.) * nucleo * 5. + vec3(.04, .19, 1.) * alone) * k * bordo, 1.); }' })); x.frustumCulled = false; x.renderOrder = 17; x.name = 'lampeggiante'; return x; }); this.gruppo.add(suolo, ...luci); this.soccorso = { punti, u, luci, t: 0, a }; this.fermaAmbulanza(); this.blu = V(punti[0].x, 0, punti[0].z);
    this.lampeggio = new Lampeggio(this.mappa.aperture); for (const [id, e] of Object.entries(this.assi)) this.lampeggio.assi(id, e.l);
  }
  fermaAmbulanza() { const { a } = this.soccorso; this.spostaAmbulanza(a.x, a.y || 0, a.z, a.giro * Math.PI / 180); }
  // Dove sono adesso le sue luci («Codice rosso»: va e viene).
  spostaAmbulanza(x0, y0, z0, g) { const c = Math.cos(g), s = Math.sin(g); LAMPEGGIANTI.forEach(([x, y, z], i) => this.soccorso.punti[i].set(x0 + x * c + z * s, y0 + y, z0 - x * s + z * c)); }
  // il blu si vede addosso a tutto quello che sta nell'atrio o fuori: va chiamata quando i materiali ci sono tutti
  // luce blu e alone della torcia su tutti i materiali, anche su quelli che arrivano dopo (le altre armi, i corpi)
  vesti() {
    if (!this.lampeggio) return; const L = this.luci; for (const m of L.materiali) m.userData.luce === 'arma' ? this.lampeggio.vesteArma(m) : this.lampeggio.veste(m);
    if (!this.vestito) { this.vestito = true; const f = L.mobile; L.mobile = (...a) => { const r = f.apply(L, a); this.vesti(); return r; }; }
  }
  lampeggia(dt, cam) {
    const A = this.soccorso; if (!A) return; A.t = (A.t + dt) % 1.24; const colpo = t0 => { const t = A.t - t0; return t < 0 ? 0 : t < .055 ? 1 : Math.exp(-(t - .055) / .035); }, due = t0 => Math.min(1, colpo(t0) + colpo(t0 + .13)), k = [due(0), due(.62), due(.33) * .8]; A.u.k.value.set(...k); A.u.occhio.value.copy(cam.position);
    A.luci.forEach((x, i) => { x.material.uniforms.k.value = k[i]; x.visible = k[i] > .004; }); const i = k[0] > k[1] ? 0 : 1; this.blu.set(A.punti[i].x, k[0] + k[1] + k[2], A.punti[i].z); this.colpi = k; this.lampeggio.aggiorna(A.punti, k);
  }

  // ---- temporale: due o tre lampi ravvicinati dalle finestre
  lampo() { let t = 0; for (let i = 0; i < 2 + Math.random() * 2; i++) { this.lampi.push({ t: -t, d: tra(.05, .13), f: tra(1.2, 4) }); t += tra(.06, .22); } }

  aggiorna(dt, cam, P) {
    this.porte(dt); if (this.mosse.length) this.mosse = this.mosse.filter(m => { m.t += dt; return m.fai(m, dt); });
    let k = 0; for (const l of this.lampi) { l.t += dt; if (l.t > 0) k = Math.max(k, l.f * Math.exp(-l.t / l.d)); } this.lampi = this.lampi.filter(l => l.t < l.d * 6); this.bagliore = k; this.lampeggia(dt, cam); for (const s of Object.values(this.luci.stanze)) s.u.lStato.value.x = 1 + k; if (this.luci.temporale) this.luci.temporale.value = k; this.mondo.mostra?.(cam);
  }
  // la ripresa del menu: ferma, come la telecamera di sorveglianza che qualcuno ha dimenticato accesa, con un respiro appena
  giraMenu(t, cam) {
    const R = this.arredi?.menu || { p: [1.35, 1.52, 8.6], a: [-1.6, 1.32, 0] }; cam.position.set(R.p[0] + Math.sin(t * .11) * .10, R.p[1] + Math.sin(t * .17 + 1) * .03, R.p[2] + Math.sin(t * .09 + 2) * .10); _v.fromArray(R.a); _m.lookAt(cam.position, _v, SU); cam.quaternion.setFromRotationMatrix(_m); cam.rotateZ(Math.sin(t * .13) * .004); cam.updateMatrixWorld(); const f = R.campo || 58; if (this.campo !== f) { this.campo = f; } if (this.motore.fov !== f) this.motore.aggiornaCampo(f, 56);
  }
}
