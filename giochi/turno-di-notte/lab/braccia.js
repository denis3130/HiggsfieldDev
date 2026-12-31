// Prese da vicino: ?arma=pistola&d=pistola_d&s=pistola_s&viste=4&dir=...&centro=x,y,z&r=.2    window.mostra(pose, opzioni) ridisegna con pose date a mano
import * as THREE from '../lib/three/three.module.js';
import { Motore } from '../src/render/motore.js';
import { caricaModello } from '../src/render/modello.js';
import { ambienteProva, luciProva } from '../src/render/ambiente_prova.js';
import { caricaBraccia, specchiaMatrice, PosaDita } from '../src/arma/braccia.js';
const P = new URLSearchParams(location.search), num = (k, d) => P.has(k) ? +P.get(k) : d, vet = s => s.split(',').map(Number);
try {
  const motore = new Motore(document.getElementById('c'), { qualita: P.get('qualita') || 'alta' }), { scena, renderer } = motore, tipo = P.get('luce') || 'studio'; motore.post.finale.u.grana.value = .008;
  scena.environment = ambienteProva(renderer, tipo); scena.background = new THREE.Color(.10, .11, .13); luciProva(scena, tipo);
  const B = await caricaBraccia('../assets/braccia/braccio.json'); scena.add(B.destra.gruppo, B.sinistra.gruppo); let arma = null;
  const carica = async n => { if (arma) scena.remove(arma.gruppo); arma = await caricaModello(`../assets/armi/${n}.json`); arma.gruppo.traverse(o => { o.castShadow = o.receiveShadow = true; }); scena.add(arma.gruppo); };
  if (P.get('arma') !== '') await carica(P.get('arma') || 'pistola');
  const pose = await fetch('../dati/pose.json').then(r => r.ok ? r.json() : {}).catch(() => ({})), m = new THREE.Matrix4(), uno = new THREE.Vector3(1, 1, 1);
  const metti = (b, p) => { b.gruppo.visible = !!p; if (!p) return; m.compose(new THREE.Vector3(...p.p), new THREE.Quaternion(...p.q), uno); if (b.sinistro) specchiaMatrice(m.clone(), m); b.spalla.set((b.sinistro ? -1 : 1) * .17, -.22, .52); b.posa(m, new PosaDita(p.dita)); };
  window.mostra = async ({ d = P.get('d'), s = P.get('s'), pd = pose[d], ps = pose[s], centro = P.get('centro') || '0,0,0', dir = P.get('dir') || '-1,.15,.1;1,.15,.1;.1,.35,1;-.3,1,.2', r = num('r', .19), fov = num('fov', 22), senza = P.get('senza') } = {}) => {
    metti(B.destra, pd); metti(B.sinistra, ps); if (senza === 'arma') arma.gruppo.visible = false; const solo = new URLSearchParams(location.search).get('solo'); if (solo) arma.gruppo.traverse(o => { if (o.isMesh) o.visible = solo.split(',').includes(o.name); });
    const W = innerWidth, H = innerHeight, D = dir.split(';').map(vet), n = D.length, col = n < 4 ? n : Math.round(Math.sqrt(n * W / H * .75)), rig = Math.ceil(n / col), w = W / col, h = H / rig, cam = motore.camera, out = document.getElementById('c'), foglio = document.getElementById('f') || Object.assign(document.createElement('canvas'), { id: 'f' });
    foglio.width = W; foglio.height = H; foglio.style.cssText = 'position:fixed;inset:0;background:#000'; const x = foglio.getContext('2d'); motore.ridimensiona(w, h, 1); cam.fov = fov; cam.near = .02; cam.far = 20; cam.updateProjectionMatrix(); const T = new THREE.Vector3(...vet(centro)), k = r / Math.tan(fov * Math.PI / 360) / Math.min(1, w / h) * .62;
    D.forEach((v, i) => { cam.position.copy(T).addScaledVector(new THREE.Vector3(...v).normalize(), k); cam.lookAt(T); cam.updateMatrixWorld(); for (let g = 0; g < 2; g++) motore.disegna(1 / 60, {}); x.drawImage(out, i % col * w, Math.floor(i / col) * h, w, h); });
    document.body.append(foglio); return [+(B.destra.torsione * 57.3).toFixed(0), +(B.sinistra.torsione * 57.3).toFixed(0)];
  };
  Object.assign(window, { B, motore, THREE, pose, PosaDita, carica, arma: () => arma }); await window.mostra(); window.PRONTO = true;
} catch (e) { window.ERRORE = e.stack || String(e); console.error(e); }
