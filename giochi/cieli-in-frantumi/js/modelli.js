// Lottatori modellati presi da Voidrise (personaggi di Denis): pacchetti json + bin + texture fatti dal suo
// tools/meshy_pack.py. Spazio del modello: metri, piedi a y=0, davanti +z (come i lottatori procedurali).
// Ogni pacchetto ha 24 ossa e 25 animazioni (30 fotogrammi al secondo): quaternioni per osso e posizione del bacino.
import { THREE, GRADIENTE, materialeContorno } from './stile.js';

const CACHE = new Map();
export const PRONTI = {};   // pacchetti già caricati, per nome (li usa la lotta senza aspettare)
export async function caricaPacchetto(nome, base = 'assets/voidrise/') {
  if (CACHE.has(nome)) return CACHE.get(nome);
  const p = (async () => {
    const meta = await (await fetch(`${base}${nome}/${nome}.json`)).json();
    // la parte binaria (maglia e animazioni) è salvata in base64 in un .txt, perché le pagine pubblicate servono solo tipi di file noti
    const b64 = (await (await fetch(`${base}${nome}/${nome}.b64.txt`)).text()).trim();
    const buf = await (await fetch('data:application/octet-stream;base64,' + b64)).arrayBuffer();
    const m = meta.mesh, f32 = (a) => new Float32Array(buf, a[0], a[1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(f32(m.pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(f32(m.nor), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(f32(m.uv), 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint8Array(buf, m.jnt[0], m.jnt[1]), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(f32(m.wgt), 4));
    geo.setIndex(new THREE.BufferAttribute(m.verts > 65535 ? new Uint32Array(buf, m.idx[0], m.idx[1]) : new Uint16Array(buf, m.idx[0], m.idx[1]), 1));
    geo.computeBoundingSphere();
    const clip = {}, perNome = {};
    for (const id in meta.clips) { const c = meta.clips[id]; clip[id] = { nome: c.name, n: c.n, fps: c.fps, q: f32(c.q), h: f32(c.h) }; perNome[c.name] = clip[id]; }
    // la texture «dipinta» (colori piatti del disegno) se c'è, altrimenti quella del modello
    const tex = await new Promise((ok) => {
      const prova = (lista) => { if (!lista.length) return ok(null); const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; img.onerror = () => prova(lista.slice(1)); img.src = lista[0]; };
      prova([`${base}${nome}/${nome}_painted.jpg`, `${base}${nome}/${nome}.jpg`]);
    });
    const indice = Object.fromEntries(meta.bones.map((b, i) => [b.n, i]));
    const dati = { nome, meta, geo, tex, clip, perNome, indice, nb: meta.bones.length };
    calcolaImpatti(dati); PRONTI[nome] = dati;
    return dati;
  })();
  CACHE.set(nome, p);
  return p;
}

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _v = new THREE.Vector3(), _h = new THREE.Vector3();
// Per ogni clip, il fotogramma in cui un pugno o un piede è più avanti rispetto al bacino: lì cade il colpo.
function calcolaImpatti(d) {
  const f = new FiguraModello(d, { altezza: d.meta.height }); const L = d.meta.limbs || {};
  const punte = Object.values(L).map((x) => ({ o: f.ossa[d.indice[x.b]], p: new THREE.Vector3(...x.p) })).filter((x) => x.o);
  for (const id in d.clip) {
    const c = d.clip[id]; let best = -1e9, bi = Math.round(c.n * 0.45);
    for (let i = 0; i < c.n; i++) {
      f.posa(id, i / c.fps, { bacino: 'fermo' }); f.radice.updateMatrixWorld(true); f.ossa[0].getWorldPosition(_h);
      for (const q of punte) { _v.copy(q.p).applyMatrix4(q.o.matrixWorld); const avanti = _v.z - _h.z + Math.max(0, _v.y - _h.y) * 0.25; if (avanti > best) { best = avanti; bi = i; } }
    }
    c.impatto = c.n > 1 ? bi / (c.n - 1) : 0;
  }
}
export class FiguraModello {
  // altezza: metri in gioco; tinta: colore che moltiplica la texture (per la seconda tavolozza)
  constructor(dati, { altezza = 1.86, tinta = null } = {}) {
    this.d = dati; this.radice = new THREE.Group(); this.corpo = new THREE.Group();
    this.scala = altezza / dati.meta.height; this.corpo.scale.setScalar(this.scala); this.radice.add(this.corpo);
    this.ossa = dati.meta.bones.map((b) => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; });
    dati.meta.bones.forEach((b, i) => (b.p < 0 ? this.corpo : this.ossa[b.p]).add(this.ossa[i]));
    this.riposoBacino = this.ossa[0].position.clone();
    this.mat = new THREE.MeshToonMaterial({ map: dati.tex, gradientMap: GRADIENTE, color: tinta ? new THREE.Color(tinta) : 0xffffff });
    this.maglia = new THREE.SkinnedMesh(dati.geo, this.mat); this.maglia.frustumCulled = false;
    this.contorno = new THREE.SkinnedMesh(dati.geo, materialeContorno(+(0.011 / this.scala).toFixed(4))); this.contorno.frustumCulled = false; this.contorno.renderOrder = -1;
    this.corpo.add(this.maglia, this.contorno);
    this.radice.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(this.ossa); this.maglia.bind(sk); this.contorno.bind(sk);
    this.lampo = 0; this.radice.userData.figura = this;
  }
  // mette la posa della clip `nome` al tempo t (secondi). ciclo: ricomincia; altrimenti si ferma sull'ultimo fotogramma
  posa(nome, t, { ciclo = false, da = 0, a = 1, bacino = 'y' } = {}) {
    const c = this.d.perNome[nome] ?? this.d.clip[nome]; if (!c) return false;
    const n = c.n, inizio = da * (n - 1), fine = a * (n - 1), lung = Math.max(1e-3, fine - inizio);
    let f = t * c.fps; f = ciclo ? inizio + (((f % lung) + lung) % lung) : Math.min(fine, inizio + Math.max(0, f));
    const f0 = Math.floor(f), f1 = Math.min(n - 1, f0 + 1), k = f - f0, nb = this.d.nb;
    for (let i = 0; i < nb; i++) {
      const o0 = (f0 * nb + i) * 4, o1 = (f1 * nb + i) * 4;
      _qa.set(c.q[o0], c.q[o0 + 1], c.q[o0 + 2], c.q[o0 + 3]); _qb.set(c.q[o1], c.q[o1 + 1], c.q[o1 + 2], c.q[o1 + 3]);
      this.ossa[i].quaternion.copy(_qa).slerp(_qb, k);
    }
    const h0 = f0 * 3, h1 = f1 * 3, r = this.riposoBacino;
    // la posizione la decide la fisica del gioco: dalla clip si prende solo l'altezza del bacino (o niente, in aria)
    if (bacino === 'fermo') this.ossa[0].position.copy(r);
    else this.ossa[0].position.set(r.x, c.h[h0 + 1] + (c.h[h1 + 1] - c.h[h0 + 1]) * k, r.z);
    return true;
  }
  clip(nome) { return this.d.perNome[nome] ?? this.d.clip[nome]; }
  durata(nome) { const c = this.d.perNome[nome] ?? this.d.clip[nome]; return c ? (c.n - 1) / c.fps : 0; }
  aggiornaLampo(dt) { this.lampo = Math.max(0, this.lampo - dt); const k = this.lampo > 0 ? 0.85 : 0; this.mat.emissive.setRGB(k, k, k); }
}

// ritratto e figura intera per i menu (render fuori schermo, come i lottatori procedurali)
export function ritrattiModello(renderer, dati, pal) {
  const fig = new FiguraModello(dati, { tinta: pal?.tinta ?? null });
  const scena = new THREE.Scene();
  scena.add(new THREE.HemisphereLight(0xffffff, 0x8a7a9a, 1.7));
  const sole = new THREE.DirectionalLight(0xfff4e8, 2.6); sole.position.set(2, 4, 5); scena.add(sole);
  fig.radice.rotation.y = 0.45; fig.posa('Combat_Stance', 0.4); scena.add(fig.radice);
  fig.radice.updateMatrixWorld(true);
  const testa = fig.ossa[dati.indice.Head ?? 5].getWorldPosition(new THREE.Vector3()), cima = testa.y + 0.34;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), vecchio = renderer.getRenderTarget();
  const scatta = (w, h, pos, guarda) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;   // stessi colori dello schermo
    cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...guarda);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scena, cam);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); const img = cx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    cx.putImageData(img, 0, 0); rt.dispose(); return c.toDataURL('image/png');
  };
  const ritratto = scatta(256, 256, [testa.x + 0.3, testa.y + 0.2, testa.z + 1.4], [testa.x, testa.y + 0.04, testa.z]);
  const d = (cima * 1.22) / (2 * Math.tan((15 * Math.PI) / 180));
  const figura = scatta(320, 560, [0.35, cima * 0.52, d], [0, cima * 0.5, 0]);
  renderer.setRenderTarget(vecchio);
  return { ritratto, figura };
}
