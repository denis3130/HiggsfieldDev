// La linea luminosa sul pavimento: dal paziente all'ambulanza, come le strisce colorate degli ospedali. Ambra mentre si va a prenderlo, verde mentre lo si porta via; i tratti corrono verso la meta.
import * as THREE from '../../lib/three/three.module.js';
import { quota } from '../mondo/quota.js';

const PASSO = .18, LARGA = .17, COLORI = { corri: new THREE.Color(1, .50, .10), spingi: new THREE.Color(.16, 1, .46) };

export class Guida {
  constructor() {
    const u = this.u = { tempo: { value: 0 }, colore: { value: new THREE.Color() }, da: { value: 0 }, a: { value: 0 }, verso: { value: 1 }, forza: { value: 0 } };
    this.materiale = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 vU; varying float vD; void main() { vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vD = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float tempo, da, a, verso, forza; uniform vec3 colore; varying vec2 vU; varying float vD;
        void main() { float x = abs(vU.y), filo = smoothstep(.30, .16, x), alone = exp(-x * x * 7.) * .16 * smoothstep(1., .7, x), t = fract((vU.x * verso - tempo * 1.9) / 1.15 + x * .10), onda = .22 + .78 * smoothstep(.50, .62, t) * smoothstep(1., .93, t), fine = smoothstep(da, da + .7, vU.x) * smoothstep(a, a - .7, vU.x);
          gl_FragColor = vec4(colore * (filo * onda * .62 + alone * (.5 + .5 * onda)) * fine * forza * smoothstep(26., 12., vD), 1.); }`,
    });
    this.gruppo = new THREE.Mesh(new THREE.BufferGeometry(), this.materiale); this.gruppo.name = 'linea a terra'; this.gruppo.visible = false; this.gruppo.renderOrder = 3; this.gruppo.frustumCulled = false; this.gruppo.raycast = () => {}; this.rotaia = null; this.tCerca = 0;
  }

  accendi(rotaia) {
    const n = Math.ceil(rotaia.lungo / PASSO) + 1, P = new Float32Array(n * 6), U = new Float32Array(n * 4), I = [], q = {}, punti = this.punti = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const s = Math.min(rotaia.lungo, i * PASSO); rotaia.posa(s, q); const c = Math.cos(q.giro) * LARGA, d = -Math.sin(q.giro) * LARGA, y = quota(q.z) + .007; P.set([q.x + c, y, q.z + d, q.x - c, y, q.z - d], i * 6); U.set([s, 1, s, -1], i * 4); punti[i * 2] = q.x; punti[i * 2 + 1] = q.z; if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
    const g = this.gruppo.geometry; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); this.rotaia = rotaia; this.qui = rotaia.lungo; this.tCerca = 0;
  }
  spegni() { this.rotaia = null; }

  aggiorna(dt, m, io) {
    const { u } = this, si = !!this.rotaia && (m.fase === 'corri' || m.fase === 'spingi'); u.forza.value += ((si ? 1 : 0) - u.forza.value) * (1 - Math.exp(-4 * dt)); this.gruppo.visible = u.forza.value > .01 && this.gruppo.geometry.index !== null; if (!this.gruppo.visible || !si) return; u.tempo.value = (u.tempo.value + dt) % 920;
    u.colore.value.lerp(COLORI[m.fase], 1 - Math.exp(-5 * dt)); u.verso.value = m.fase === 'corri' ? -1 : 1;
    if (m.fase === 'spingi') { u.da.value = m.barella.s + 1.1; u.a.value = this.rotaia.lungo + .5; return; }
    // mentre si corre la linea parte da dove sei
    if ((this.tCerca -= dt) <= 0) { this.tCerca = .15; const p = this.punti; let d = Infinity; for (let i = 0; i < p.length; i += 2) { const q = Math.hypot(p[i] - io.x, p[i + 1] - io.z); if (q < d) { d = q; this.qui = i / 2 * PASSO; } } } u.da.value = .9; u.a.value += (this.qui + 1.2 - u.a.value) * (1 - Math.exp(-6 * dt)); if (u.a.value < .1) u.a.value = this.qui + 1.2;
  }
}
