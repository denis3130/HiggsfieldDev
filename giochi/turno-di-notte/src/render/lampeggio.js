// Il blu dei lampeggianti dell'ambulanza che entra nell'atrio dai vani della facciata, tagliato dalle assi inchiodate: ombre calcolate con la geometria, senza mappe.
// In piu' l'alone della torcia: la luce larga e debole che ogni torcia vera lascia intorno al cerchio, senza ombre (la torcia e' accanto all'occhio: quello che si vede e' anche illuminato).
// new Lampeggio(luci, mappa.aperture) · .assi(id, lista) quando le assi ci sono · .aggiorna(punti, colpi) a ogni fotogramma · FORZA = quanto e' forte
import * as THREE from '../../lib/three/three.module.js';
const FORZA = 46, VANO = 26, V4 = (...a) => new THREE.Vector4(...a), PIANO = 11.06;

const FUNZIONI = /* glsl */`
uniform vec4 bluP[3], bluV[3], bluA[18]; uniform vec4 vanoP; uniform vec3 vanoD; uniform float bluMax, alone;
float bluPassa(vec3 P, vec3 d) {
  if (P.z > ${PIANO.toFixed(2)}) return 1.; float s = (${PIANO.toFixed(2)} - P.z) / d.z, m = .008 + .13 * s, v = 0.; vec2 c = P.xy + d.xy * s;
  for (int a = 0; a < 3; a++) { vec4 w = bluV[a]; float k = smoothstep(m, -m, abs(c.x - w.x) - w.y) * smoothstep(m, -m, abs(c.y - w.z) - w.w); if (k > .002) { for (int b = 0; b < 6; b++) { vec4 t = bluA[a * 6 + b]; if (t.w > .0) k *= 1. - smoothstep(m, -m, abs(c.y - t.x - t.y * (c.x - w.x)) - t.z); } v += k; } }
  return v;
}`;
const CHIAMATA = /* glsl */`
#if defined(OPAQUE) || defined(USE_ALPHATEST) || defined(USE_ALPHAHASH)
if (alone > .001) { vec3 aL = vec3(.17, -.2, -.1) + vViewPosition; float aR = inversesqrt(dot(aL, aL)); aL *= aR; reflectedLight.directDiffuse += alone * vec3(1., .93, .8) * max(dot(geometryNormal, aL), 0.) * smoothstep(.28, .92, aL.z) * min(pow(aR, 1.5), 1.1) * BRDF_Lambert(material.diffuseColor); }
if (bluMax > .01 || vanoP.w > .001) { vec3 bP = ((vec4(-vViewPosition, 1.) - viewMatrix[3]) * viewMatrix).xyz; vec3 bN = (vec4(geometryNormal, 0.) * viewMatrix).xyz;
  if (vanoP.w > .001 && bP.z > 10.) { vec3 d = vanoP.xyz - bP; float r = dot(d, d); vec3 l = d * inversesqrt(r); float e = smoothstep(.05, .75, -dot(l, vanoD)) * smoothstep(.0, .25, dot(bN, l) + .08); if (e > .002) { IncidentLight bL; bL.color = vec3(.93, .98, 1.) * vanoP.w * e / (r + .9); bL.direction = normalize((viewMatrix * vec4(l, 0.)).xyz); bL.visible = true; RE_Direct(bL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
  if (bluMax > .01 && bP.z > -.12 && abs(bP.x) < 13.) {
  for (int i = 0; i < 3; i++) if (bluP[i].w > .01) { vec3 d = bluP[i].xyz - bP; float r = dot(d, d); if (dot(d, bN) > 0.) { float v = bluPassa(bP, d); if (v > .003) { IncidentLight bL; bL.color = vec3(.035, .17, 1.) * bluP[i].w * v / r; bL.direction = normalize((viewMatrix * vec4(d, 0.)).xyz); bL.visible = true; RE_Direct(bL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } } } } }
#endif`;

export class Lampeggio {
  constructor(aperture) {
    const v = this.vani = aperture.filter(a => a.tipo === 'entrata' && a.asse === 'x' && a.z === 11).slice(0, 3); this.legni = {}; this.u = { vanoP: { value: V4(0, 0, 0, 0) }, vanoD: { value: new THREE.Vector3(0, 0, -1) }, bluMax: { value: 0 }, alone: { value: 0 }, cade: { value: 0 }, bluP: { value: [V4(), V4(), V4()] }, bluV: { value: [0, 1, 2].map(i => v[i] ? V4(v[i].x, v[i].l / 2, (v[i].d || 0) + v[i].h / 2, v[i].h / 2) : V4(0, -9, 0, -9)) }, bluA: { value: Array.from({ length: 18 }, () => V4()) } };
  }
  // si aggancia dopo quello che ha gia' messo Luci
  veste(m) {
    if (m.userData.blu || !m.isMeshStandardMaterial) return m; m.userData.blu = true; const prima = m.onBeforeCompile, u = this.u;
    m.onBeforeCompile = function (s, r) { prima?.call(this, s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${FUNZIONI}`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${CHIAMATA}`); };
    const chiave = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => `${chiave ? chiave() : ''}|blu`; m.needsUpdate = true; return m;
  }
  // braccia e armi: la stessa luce che cade dalla torcia, sempre dallo stesso lato (la loro scena sta ferma davanti all'occhio); da' il riflesso a pelle e metallo
  vesteArma(m) {
    if (m.userData.blu || !m.isMeshStandardMaterial) return m; m.userData.blu = true; const prima = m.onBeforeCompile, u = this.u;
    m.onBeforeCompile = function (s, r) { prima?.call(this, s, r); s.uniforms.cade = u.cade; s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\nuniform float cade;').replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
if (cade > .001) { IncidentLight cL; cL.color = vec3(1., .93, .82) * cade; cL.direction = normalize(vec3(.30, .80, .52)); cL.visible = true; RE_Direct(cL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }`); };
    const chiave = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => `${chiave ? chiave() : ''}|cade`; m.needsUpdate = true; return m;
  }
  // posto, pendenza e altezza di ogni asse, presi dal modello vero
  assi(id, lista) {
    const i = this.vani.findIndex(a => a.id === id); if (i < 0) return; this.legni[id] = lista.slice(0, 6).map((x, k) => { x.updateWorldMatrix(true, true); const b = new THREE.Box3(), t = new THREE.Box3(), inv = x.matrixWorld.clone().invert(); x.traverse(o => { if (o.geometry) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.union(t.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } }); const g = x.userData.scatola || (b.isEmpty() ? null : b); if (!g) return null;
      const c = g.getCenter(new THREE.Vector3()).applyMatrix4(x.matrixWorld), d = new THREE.Vector3(1, 0, 0).transformDirection(x.matrixWorld), pend = d.y / (Math.abs(d.x) > .2 ? d.x : 1); this.u.bluA.value[i * 6 + k].set(c.y - pend * (c.x - this.vani[i].x), pend, (g.max.y - g.min.y) / 2, 1); return { x, k: i * 6 + k, y: x.position.y }; });
  }
  // la luce bianca che esce dal vano aperto dell'ambulanza («Codice rosso»): p, verso d, quanto k (0 = chiusa)
  vano(l) { if (!l) { this.u.vanoP.value.w = 0; return; } this.u.vanoP.value.set(l.p.x, l.p.y, l.p.z, l.k * VANO); this.u.vanoD.value.copy(l.d); }
  aggiorna(punti, colpi) {
    let m = 0; colpi.forEach((k, i) => { this.u.bluP.value[i].set(punti[i].x, punti[i].y, punti[i].z, k * FORZA); m = Math.max(m, k); }); this.u.bluMax.value = m; for (const l of Object.values(this.legni)) for (const a of l) if (a) this.u.bluA.value[a.k].w = a.x.visible && Math.abs(a.x.position.y - a.y) < .06 ? 1 : 0;
  }
}
