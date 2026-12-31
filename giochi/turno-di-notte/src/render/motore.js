// Motore grafico: scena, braccia e arma a parte (con sfocatura di movimento vera), resa finale, qualita' che si adatta.
import * as THREE from '../../lib/three/three.module.js';
import { Post, bersaglioHDR } from './post.js';
import { opzioniTexture } from './modello.js';

export const QUALITA = {
  bassa: { dpr: 1, msaa: 0, ombre: 512, riflesso: 0, volume: 0, sottoscatti: 1, texture: 512, anisotropia: 2, bagliore: 4, morti: 4 },
  media: { dpr: 1.5, msaa: 2, ombre: 1024, riflesso: 0, volume: 0, sottoscatti: 3, texture: 1024, anisotropia: 4, bagliore: 5, morti: 8 },
  alta: { dpr: 1.5, msaa: 4, ombre: 1024, riflesso: .5, volume: 1, sottoscatti: 6, texture: 2048, anisotropia: 8, bagliore: 6, morti: 14 },
};

export class Motore {
  constructor(canvas, { qualita = 'alta' } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    const r = this.renderer; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scena = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(74, 1, .05, 80);
    this.scenaArma = new THREE.Scene(); this.cameraArma = new THREE.PerspectiveCamera(56, 1, .01, 6);
    this.post = new Post(r); this.scala = 1; this.tempo = 0; this.vuoto = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.vuoto.needsUpdate = true;
    this.primaDellaScena = []; // funzioni (motore) chiamate prima di disegnare la scena: riflessi, volumi
    this.impostaQualita(qualita);
  }
  impostaQualita(nome) {
    this.nomeQualita = nome; this.q = { ...QUALITA[nome] }; opzioniTexture.lato = this.q.texture; opzioniTexture.qualita = nome; opzioniTexture.anisotropia = Math.min(this.q.anisotropia, this.renderer.capabilities.getMaxAnisotropy());
    this.W = 0; this.ridimensiona();
  }
  ridimensiona(w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = Math.min(globalThis.devicePixelRatio || 1, this.q.dpr)) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)), k = `${W}x${H}x${this.scala}x${this.q.msaa}`; if (k === this.chiave) return; this.chiave = k;
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); const a = Math.max(2, Math.round(W * this.scala)), b = Math.max(2, Math.round(H * this.scala)); this.W = a; this.H = b;
    for (const n of ['rtScena', 'rtArma', 'rtSomma']) this[n]?.dispose();
    const prof = () => { const t = new THREE.DepthTexture(a, b, THREE.UnsignedIntType); t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
    this.rtScena = bersaglioHDR(a, b, { depthBuffer: true, samples: this.q.msaa, depthTexture: prof() });
    this.rtArma = bersaglioHDR(a, b, { depthBuffer: true, samples: this.q.msaa }); this.rtSomma = bersaglioHDR(a, b);
    this.post.ridimensiona(a, b, this.q.bagliore); this.camera.aspect = this.cameraArma.aspect = w / h; this.aggiornaCampo();
  }
  // campo visivo: `fov` e' quello verticale in orizzontale 16:9; in verticale si allarga per non chiudere la vista
  aggiornaCampo(fov = this.fov ?? 74, fovArma = this.fovArma ?? 56) {
    this.fov = fov; this.fovArma = fovArma; const adatta = (f, c) => { const a = c.aspect, o = Math.tan(f * Math.PI / 360) * 16 / 9, v = a >= 1.2 ? Math.tan(f * Math.PI / 360) : Math.min(o / a * .62, Math.tan(50 * Math.PI / 180)); c.fov = Math.atan(v) * 360 / Math.PI; c.updateProjectionMatrix(); };
    adatta(fov, this.camera); adatta(fovArma, this.cameraArma);
  }
  // `sottoscatto(i, n)`: mette braccia e arma nella posa del sotto-fotogramma i (da 0 = piu' vecchio a n-1 = adesso)
  disegna(dt = 1 / 60, { sottoscatti = 1, sottoscatto = null, arma = true } = {}) {
    const r = this.renderer; r.info.reset(); this.tempo += dt; this.post.finale.u.tempo.value = this.tempo % 97;
    for (const f of this.primaDellaScena) f(this);
    r.setRenderTarget(this.rtScena); r.setClearColor(0x000000, 1); r.clear(); r.autoClear = false; r.render(this.scena, this.camera); r.autoClear = true;
    let tArma = this.vuoto;
    if (arma && this.scenaArma.children.length) {
      const n = Math.max(1, Math.min(sottoscatti, this.q.sottoscatti)); r.setClearColor(0x000000, 0);
      if (n === 1) { sottoscatto?.(0, 1); r.setRenderTarget(this.rtArma); r.clear(); r.render(this.scenaArma, this.cameraArma); tArma = this.rtArma.texture; }
      else {
        r.setRenderTarget(this.rtSomma); r.clear(); this.post.somma.u.peso.value = 1 / n;
        for (let i = 0; i < n; i++) { sottoscatto?.(i, n); r.setRenderTarget(this.rtArma); r.clear(); r.render(this.scenaArma, this.cameraArma); r.autoClear = false; this.post.somma.u.t.value = this.rtArma.texture; this.post.somma.disegna(r, this.rtSomma); r.autoClear = true; }
        tArma = this.rtSomma.texture;
      }
    }
    this.post.disegna(this.rtScena.texture, tArma, null);
  }
}
