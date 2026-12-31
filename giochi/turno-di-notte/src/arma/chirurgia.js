// Aspetto delle armi potenziate sul tavolo operatorio: acciaio chirurgico lucidato e, inciso sui fianchi, un tracciato cardiaco che batte.
// Si somma al materiale che c'e' gia': nessuna texture in piu' da scaricare, e lo stesso programma vale per l'arma normale (potenza 0).
export const TEMPO = { value: 0 };
const VERTICE = 'varying vec3 pPosto, pVerso;', TRATTO = `
uniform float pPotenza, pTempo, pChiaro; uniform vec4 pDove; uniform vec2 pMisura; varying vec3 pPosto, pVerso;
float pOnda(float x) { float f = fract(x), a = (f - .22) / .032, q = (f - .383) / .012, r = (f - .415) / .013, s = (f - .450) / .013, t = (f - .66) / .052; return .13 * exp(-a * a) - .15 * exp(-q * q) + exp(-r * r) - .32 * exp(-s * s) + .25 * exp(-t * t); }`;
const LAVORO = `
if (pPotenza > .001) {
  float pLuce = dot(diffuseColor.rgb, vec3(.3333)), pMetallo = pPotenza * max(smoothstep(.22, .55, metalnessFactor), pChiaro * smoothstep(.30, .48, pLuce));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.585, .610, .630) * mix(.62 + .38 * smoothstep(.004, .09, pLuce), .80 + .28 * pLuce, pChiaro), pMetallo);
  roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * .58, .17, .44), pMetallo); metalnessFactor = mix(metalnessFactor, 1., pMetallo);
  // tracciato: si legge da sinistra a destra su tutti e due i fianchi
  float pSu = smoothstep(.72, .90, abs(pVerso.x)) * step(pDove.x, pPosto.z) * step(pPosto.z, pDove.y);
  if (pSu > 0.) {
    float lato = pVerso.x < 0. ? pPosto.z - pDove.x : pDove.y - pPosto.z, x = lato / pMisura.x, y = (pPosto.y - pDove.z) / pDove.w, e = .0035, p = (pOnda(x + e) - pOnda(x - e)) / (2. * e) * pDove.w / pMisura.x;
    float d = abs(y - pOnda(x)) * pDove.w / sqrt(1. + p * p), f = max(fwidth(pPosto.y) + fwidth(pPosto.z), 1e-6), r = pMisura.y;
    float solco = (1. - smoothstep(r - f * .6, r + f * .8, d)) * pSu * pPotenza, alone = exp(-d / (r * 3.2)) * pSu * pPotenza;
    float testa = fract(pTempo * .62), coda = fract(testa - lato / (pDove.y - pDove.x)), vivo = .16 + 1.5 * exp(-coda * 5.5) * smoothstep(0., .02, coda);
    diffuseColor.rgb *= 1. - .85 * solco; roughnessFactor = mix(roughnessFactor, .6, solco); totalEmissiveRadiance += vec3(.16, 1., .52) * vivo * (solco * 1.5 + alone * .10);
  }
}
#include <lights_physical_fragment>`;

// dove: { z: [bocca, calcio], y, alto, battito, tratto, chiaro }  metri nel sistema dell'arma
export function chirurgico(m, dove) {
  const u = { pPotenza: { value: 0 }, pTempo: TEMPO, pChiaro: { value: dove.chiaro || 0 }, pDove: { value: [dove.z[0], dove.z[1], dove.y, dove.alto] }, pMisura: { value: [dove.battito || .05, dove.tratto || .00042] } }, prima = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prima?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTICE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\npPosto = position; pVerso = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${TRATTO}`).replace('#include <lights_physical_fragment>', LAVORO);
  };
  m.customProgramCacheKey = () => 'chirurgico'; m.needsUpdate = true; return u.pPotenza;
}
