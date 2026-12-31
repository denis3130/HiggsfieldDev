// Vetro dell'ottica col punto rosso. Il punto e' collimato, come in quelle vere: sta dove punta l'arma, da qualunque lato si guardi, e si vede solo attraverso la lente.
import * as THREE from '../../lib/three/three.module.js';

export function materialeLente(punti) {
  const d = new THREE.Vector3(...punti.mirino_dietro), f = new THREE.Vector3(...punti.mirino_davanti), asse = f.clone().sub(d).normalize();
  return new THREE.ShaderMaterial({
    name: 'lente', transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { asse: { value: asse }, davanti: { value: (punti.ottica?.centro || punti.mirino_davanti)[2] }, forza: { value: 7 }, raggio: { value: .00125 }, riflesso: { value: .16 } },
    vertexShader: `uniform vec3 asse; uniform float davanti; varying vec3 vP, vN, vA; varying float vF;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; vA = (modelViewMatrix * vec4(asse, 0.)).xyz; vF = step(abs(position.z - davanti), .016); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float forza, raggio, riflesso; varying vec3 vP, vN, vA; varying float vF;
      void main() {
        vec3 r = normalize(vP), a = normalize(vA); float s = dot(r, a), ang = s > 0. ? length(r - a * s) : 1., w = max(fwidth(ang), 1e-5);
        float q = max(raggio, w * 1.35), punto = (1. - smoothstep(q - w * .7, q + w * .7, ang)) * vF, alone = exp(-ang * ang / (q * q * 14.)) * .06 * vF, bordo = pow(1. - abs(dot(normalize(vN), r)), 3.);
        vec3 vetro = mix(vec3(.10, .16, .24), vec3(.30, .16, .34), bordo) * riflesso * (.10 + 1.4 * bordo);
        gl_FragColor = vec4(vetro + vec3(1., .055, .025) * forza * (punto + alone), clamp(.05 + .35 * bordo + punto, 0., 1.));
      }`,
  });
}
