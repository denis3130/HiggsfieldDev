// Pagina di prova degli effetti e dei suoni: dal vivo coi pulsanti, oppure a passi fissi per le schermate (window.EFF).
import * as THREE from './tre/three.module.min.js';
import { GLTFLoader } from './tre/GLTFLoader.js';
import { creaEffetti } from './js/effetti.js';
import { creaSuoni } from './js/suoni.js';
const par = new URLSearchParams(location.search), V = (x, y, z) => new THREE.Vector3(x, y, z);
const tela = document.getElementById('c'), ren = new THREE.WebGLRenderer({ canvas: tela, antialias: false, preserveDrawingBuffer: true }); ren.shadowMap.enabled = false; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.setClearColor(0x07080b);
const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.02, 80);
const luna = new THREE.DirectionalLight(0x8fa6cc, 1.6); luna.position.set(-3, 6, -4); sc.add(luna, new THREE.HemisphereLight(0x39465c, 0x1c1814, 1.5));
// pavimento di pietra finto quanto basta per vedere luce e polvere
{ const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#4b4843'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = 45 + Math.random() * 55 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); } g.strokeStyle = '#1c1a18'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.strokeRect((i % 2) * 64 - 64, i * 128, 640, 128); for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(j * 170 + (i % 2) * 80, i * 128); g.lineTo(j * 170 + (i % 2) * 80, i * 128 + 128); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const p = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 })); p.rotation.x = -Math.PI / 2; sc.add(p); }
const E = creaEffetti({ THREE, scena: sc, camera: cam, renderer: ren, qualita: par.get('q') || 'alta', base: './' }), S = creaSuoni({ base: './' });
// uscita: come il gioco (immagine HDR, poi toni) oppure diretta
const diretta = par.has('diretta'), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })), sc2 = new THREE.Scene(); quadro.frustumCulled = false; sc2.add(quadro);
function disegna() { if (diretta) { ren.render(sc, cam); return; } ren.setRenderTarget(rt); ren.render(sc, cam); ren.setRenderTarget(null); ren.render(sc2, cam); }
function misura(w, h) { ren.setPixelRatio(1); ren.setSize(w, h, false); rt.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }

const g = await new Promise((ok, no) => new GLTFLoader().load('/ws/mosse_provvisorie.glb', ok, undefined, no));
const uomo = g.scene; uomo.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.material = new THREE.MeshStandardMaterial({ color: 0x2c2d31, roughness: 0.55, metalness: 0.7 }); } }); sc.add(uomo);
const mix = new THREE.AnimationMixer(uomo), nodo = (n) => uomo.getObjectByName(n); let atto = null, nomeClip = '';
function clip(n, t = 0) { const c = g.animations.find((a) => a.name === n); if (!c) return; if (nomeClip !== n) { mix.stopAllAction(); atto = mix.clipAction(c); atto.play(); nomeClip = n; } atto.time = t % c.duration; mix.update(0); uomo.updateMatrixWorld(true); }
clip('Idle', 0.2);
// spada e ceri finti
const presa = nodo('PresaD') || nodo('RightHand'), spada = new THREE.Mesh(new THREE.BoxGeometry(0.008, 1.0, 0.045), new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.95, roughness: 0.32 })); spada.geometry.translate(0, 0.62, 0); presa.add(spada);
const spalla = nodo('LeftSpallaccio') || nodo('LeftShoulder'), ceri = [], cera = new THREE.MeshStandardMaterial({ color: 0xb9a582, roughness: 0.6 }); uomo.updateMatrixWorld(true);
const qs = new THREE.Quaternion(), ps = V(), ss = V(); spalla.matrixWorld.decompose(ps, qs, ss);
const punti = [[0.205, 1.80, -0.05, 0.10], [0.255, 1.765, -0.005, 0.075], [0.195, 1.755, 0.045, 0.055]];
for (const [x, y, z, h] of punti) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, h, 14), cera), s = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 5), new THREE.MeshStandardMaterial({ color: 0x0a0806 })); s.position.y = h / 2 + 0.004; m.add(s); m.position.set(x, y - h / 2, z).sub(ps).applyQuaternion(qs.clone().invert()).divide(ss); m.quaternion.copy(qs).invert(); m.scale.setScalar(1 / ss.x); spalla.add(m); const n = new THREE.Object3D(); n.position.y = h / 2 + 0.006; m.add(n); ceri.push(E.fiammella(n)); }
const nl = new THREE.Object3D(); spalla.add(nl); nl.position.set(0.26, 1.86, 0.0).sub(ps).applyQuaternion(qs.clone().invert()).divide(ss); const luce = E.luceCeri(nl);
const acceso = (n) => { ceri.forEach((c, i) => (i < n ? c.accendi() : c.spegni())); luce.imposta(n); }; acceso(3);
const pA = V(), pB = V(), A = () => spada.localToWorld(pA.set(0, 0.14, 0)), B = () => spada.localToWorld(pB.set(0, 1.12, 0));
const scia = E.scia(A, B), fuoco = E.lama(presa, { da: V(0, 0.16, 0), a: V(0, 1.1, 0) });
const luceAlta = new THREE.DirectionalLight(0xffffff, 0); luceAlta.position.set(2, 4, 3); sc.add(luceAlta);

const azioni = {
  accendi: () => acceso(3), spegni: () => { ceri[0].spegni(); luce.imposta(2); S.suona('cero_spegni', { pos: A() }); }, cura: () => { ceri[1].spegni(); luce.imposta(2); S.suona('cura'); E.viaggia(() => ceri[1].oggetto.getWorldPosition(V()), () => (nodo('Chest') || nodo('Spine2') || nodo('Spine02') || nodo('Spine')).getWorldPosition(V()).add(V(0, 0, 0.16).applyQuaternion(uomo.quaternion)), 0.75); },
  lama: () => { fuoco.livello = fuoco.livello ? 0 : 1; scia.fuoco(fuoco.livello > 0); S.suona('lama_accendi'); }, armatura: () => { E.impatto(V(0.5, 1.2, 0.6), V(1, -0.2, 0.2), 'armatura'); S.suona('lama_armatura', { pos: V(0.5, 1.2, 0.6) }); }, corpo: () => { E.impatto(V(0.5, 1.2, 0.6), V(1, -0.1, 0.2), 'corpo'); S.suona('lama_carne', { pos: V(0.5, 1.2, 0.6) }); }, parata: () => { E.impatto(V(0.1, 1.35, 0.7), V(0, 0, 1), 'parata'); S.suona('parata'); }, pietra: () => { E.impatto(V(0.6, 0.02, 0.8), V(0.5, -1, 0.3), 'pietra'); S.suona('lama_pietra'); },
  polvere: () => E.polvere(V(0.6, 0, 0.6), 1.2), soffio: () => { E.soffio(V(0, 0, 0), V(0, 0, 1)); S.suona('capriola'); }, terra: () => E.passi(V(0.5, 0, 0.5), 'terra'), acqua: () => { E.passi(V(0.5, 0, 0.5), 'acqua'); S.suona('passo_acqua'); }, braci: () => E.brace(V(0.5, 1, 0.5), 20), cenere: () => { E.cenere(V(0, 0, 0), 1.85); dis = 0.0001; S.suona('nemico_morte'); }, intero: () => { dis = 0; E.dissolvi(uomo, 0); },
};
let dis = 0;
function passo(dt) { if (dis > 0) { dis = Math.min(1, dis + dt / 1.8); E.dissolvi(uomo, dis); } E.aggiorna(dt, cam); S.ascolta(cam); }
function guarda(o) { cam.fov = o.fov || 50; cam.position.set(...o.da); cam.lookAt(...o.a); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
const fg = document.getElementById('f').getContext('2d'); let riquadri = null;
window.EFF = { E, S, uomo, V, azioni, clip, passo, guarda, misura, scia, fuoco, ceri, acceso, luceAlta, nodo, ren, THREE,
  foglio(w, h, col, rig) { misura(w, h); fg.canvas.width = w * col; fg.canvas.height = h * rig; riquadri = { w, h, col, i: 0 }; },
  scatta(o, testo = '') { guarda(o); E.aggiorna(0, cam); disegna(); const r = riquadri, x = (r.i % r.col) * r.w, y = Math.floor(r.i / r.col) * r.h; r.i++; fg.drawImage(tela, x, y); fg.fillStyle = '#cfc6b2'; fg.font = '13px sans-serif'; fg.fillText(testo, x + 6, y + 15); }, png: () => fg.canvas.toDataURL('image/png') };
window.pronto = true;
if (!par.has('ferma')) {
  let t0 = performance.now(), ang = 0.6; const b = document.getElementById('t'); for (const [n, f] of Object.entries(azioni)) { const x = document.createElement('button'); x.textContent = n; x.onclick = () => { S.sblocca().then(() => { S.ambiente(true); f(); }); }; b.append(x); }
  addEventListener('resize', () => misura(innerWidth, innerHeight)); misura(innerWidth, innerHeight);
  ren.setAnimationLoop((t) => { const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; ang += dt * 0.1; guarda({ da: [Math.sin(ang) * 3.4, 1.8, Math.cos(ang) * 3.4], a: [0, 1.15, 0] }); passo(dt); disegna(); });
}
