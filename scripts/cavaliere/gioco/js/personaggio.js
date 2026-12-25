// Personaggio: carica modello e mosse, mescola le clip, aggiunge a mano testa, respiro, visiera, peso; fiale e spada.
// Uno Stampo (modello, clip, tempi) serve per tutte le istanze: geometrie e texture si condividono, le ossa no.
import * as THREE from '../tre/three.module.min.js';
import { GLTFLoader } from '../tre/GLTFLoader.js';
import { clone as clonaPelle } from '../tre/SkeletonUtils.js';
import { CONFIG } from './config.js';
import { limita, liscia, misto, smorza, giro, verso } from './util.js';
import { Molle } from './molle.js';
import { Piedi } from './piedi.js';
import { Polsi, Gomiti } from './polsi.js';
import { Viso } from './viso.js';

const ANDATURE = ['Idle', 'Guardia', 'Walk', 'Run', 'Sprint', 'WalkBack', 'StrafeL', 'StrafeR', 'E_Idle', 'E_Guardia', 'E_Walk', 'E_Run', 'E_WalkBack', 'E_StrafeL', 'E_StrafeR'];
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _v = V(), _w = V(), _q = Q(), _q2 = Q(), _e = new THREE.Euler(), IDENTITA = Q(), AVANTI = new THREE.Vector3(0, 0, 1);

// ---------- caricamento ----------
function daBase64(t) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t);
  const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;
}
// glTF .json col buffer in base64 -> GLB in memoria (gli artifact non servono i .glb né le URL data:)
function inGLB(j) {
  const bin = daBase64(j.buffers[0].b64); j.buffers = [{ byteLength: bin.length }];
  let t = new TextEncoder().encode(JSON.stringify(j)); const pt = (4 - (t.length % 4)) % 4, pb = (4 - (bin.length % 4)) % 4;
  const tot = 28 + t.length + pt + bin.length + pb, u = new Uint8Array(tot), d = new DataView(u.buffer);
  d.setUint32(0, 0x46546C67, true); d.setUint32(4, 2, true); d.setUint32(8, tot, true);
  d.setUint32(12, t.length + pt, true); d.setUint32(16, 0x4E4F534A, true); u.set(t, 20); u.fill(32, 20 + t.length, 20 + t.length + pt);
  const o = 20 + t.length + pt; d.setUint32(o, bin.length + pb, true); d.setUint32(o + 4, 0x004E4942, true); u.set(bin, o + 8);
  return u.buffer;
}
async function prendi(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return r; }
async function leggiModello(url) {
  const r = await prendi(url), buf = url.endsWith('.glb') ? await r.arrayBuffer() : inGLB(await r.json());
  return new GLTFLoader().parseAsync(buf, '');
}
// FoglioA -> A_colore, A_orm (occlusione, ruvidità, metallo), A_normale; coda '_m' = metà lato
async function vesti(radice, cartella, anisotropia, coda) {
  const carica = new THREE.TextureLoader(), fatti = new Map(), attese = [];
  radice.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, f = /^Foglio(\w+)$/.exec(m.name); if (!f || fatti.has(m.name) || m.map) return; fatti.set(m.name, m);
    const prendiTex = (tipo, colore, metti) => attese.push(carica.loadAsync(`${cartella}${f[1]}_${tipo}${coda}.webp`).then((t) => {
      t.flipY = false; t.anisotropy = anisotropia; if (colore) t.colorSpace = THREE.SRGBColorSpace; metti(t); m.needsUpdate = true;
    }));
    prendiTex('colore', true, (t) => { m.map = t; m.color.set(0xffffff); });
    prendiTex('orm', false, (t) => { m.aoMap = m.roughnessMap = m.metalnessMap = t; });
    prendiTex('normale', false, (t) => { m.normalMap = t; });
    m.emissive.set(0);
  });
  await Promise.all(attese);
}

// Allinea le camminate: per ognuna la fase in cui si alza il piede sinistro, gli istanti in cui i piedi toccano
// terra e la velocità vera del piede d'appoggio (questa serve solo alle prove).
function analizza(radice, clip, mosse) {
  const r = clonaPelle(radice), mix = new THREE.AnimationMixer(r), N = 40, esito = {};
  const piedi = ['LeftToeBase', 'RightToeBase'].map((n) => r.getObjectByName(n)); if (!piedi[0] || !piedi[1]) return esito;
  for (const n of ANDATURE) {
    const c = clip.get(n); if (!c || !(mosse[n] && mosse[n].vel)) continue;
    const a = mix.clipAction(c); a.play(); const P = [[], []];
    for (let i = 0; i < N; i++) { a.time = (i / N) * c.duration; mix.update(0); r.updateMatrixWorld(true); piedi.forEach((p, k) => P[k].push(p.getWorldPosition(V()))); }
    a.stop();
    let s = 0, co = 0;
    for (let i = 0; i < N; i++) { const d = P[0][i].y - P[1][i].y, f = (i / N) * Math.PI * 2; s += d * Math.sin(f); co += d * Math.cos(f); }
    const contatti = []; let vel = 0, quanti = 0;
    P.forEach((p) => {
      const y = p.map((q) => q.y), lo = Math.min(...y), hi = Math.max(...y), so = lo + (hi - lo) * 0.3;
      for (let i = 0; i < N; i++) if (y[(i + N - 1) % N] > so && y[i] <= so) { contatti.push(i / N); break; }
      for (let i = 0; i < N; i++) if (y[i] < lo + (hi - lo) * 0.15 && y[(i + 1) % N] < lo + (hi - lo) * 0.15) { const b = p[(i + 1) % N]; vel += Math.hypot(b.x - p[i].x, b.z - p[i].z) / (c.duration / N); quanti++; }
    });
    esito[n] = { fase: Math.atan2(s, co) / (Math.PI * 2), contatti, velPiede: quanti ? vel / quanti : 0 };
  }
  return esito;
}

// leggero: geometria al 45%, di solito con le clip già dentro; se mancano si prendono dal modello pieno. piccole: texture a metà lato
export async function creaStampo(d, anisotropia, leggero = false, piccole = false) {
  const lettura = prendi(d.mosse).then((r) => r.json()), lieve = leggero ? await leggiModello(d.modello.replace(/\.json$/, '_leggero.json')).catch(() => null) : null;
  const g = lieve && lieve.animations.length ? lieve : await leggiModello(d.modello), mosse = await lettura;
  if (lieve && lieve !== g) { g.scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.scene = lieve.scene; }
  if (d.texture) await vesti(g.scene, d.texture, anisotropia, piccole ? '_m' : '');
  const clip = new Map(g.animations.map((c) => [c.name, c]));
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  return { scena: g.scene, clip, mosse, analisi: analizza(g.scene, clip, mosse) };
}
// clip che un modello non ha: si prendono da un altro con lo stesso scheletro
// (le tracce delle ossa che `s` non ha, come le fiale nel nemico, si lasciano fuori)
function completaClip(s, da) { const ossa = new Set(); s.scena.traverse((o) => ossa.add(o.name)); const sua = (k) => ossa.has(k.name.slice(0, k.name.lastIndexOf('.')));
  for (const [n, c] of da.clip) if (!s.clip.has(n)) { s.clip.set(n, c.tracks.every(sua) ? c : new THREE.AnimationClip(n, c.duration, c.tracks.filter(sua))); if (da.mosse[n]) s.mosse[n] = da.mosse[n]; if (da.analisi[n]) s.analisi[n] = da.analisi[n]; } }

const VERSO = { Walk: [1, 0], Run: [1, 0], Sprint: [1, 0], WalkBack: [-1, 0], StrafeL: [0, 1], StrafeR: [0, -1], E_Walk: [1, 0], E_Run: [1, 0], E_WalkBack: [-1, 0], E_StrafeL: [0, 1], E_StrafeR: [0, -1] };
const SERVONO = ['Idle', 'Guardia', 'Walk', 'Run', 'Sprint', 'WalkBack', 'StrafeL', 'StrafeR', 'L1', 'L2', 'L3', 'H', 'RunAtk', 'RollAtk', 'Riposte', 'Parry', 'Roll', 'Backstep', 'Cura', 'Accendi', 'Hit', 'Knockdown', 'GetUp', 'Rest', 'Dead'];
// quali: '' = assets/cavaliere e assets/spento, col manichino al posto di quello che manca; 'definitivi' = niente ripiego;
// 'manichino' = solo il manichino; il nome di un'altra cartella di assets = quel modello al posto del cavaliere
export async function caricaStampi({ base = '', quali = '', anisotropia = 4, qualita = 'alta', avanza = () => {} }) {
  const piena = qualita === 'alta', nome = /^\w+$/.test(quali) && quali !== 'definitivi' ? quali : 'cavaliere';
  const prova = async (n, leggero) => {
    if (nome === 'manichino') return null; const c = `${base}assets/${n}/`;
    try { return await creaStampo({ modello: `${c}${n}.json`, mosse: `${c}mosse.json`, texture: c }, anisotropia, leggero, !piena); } catch (e) { if (quali === 'definitivi') throw e; return null; }
  };
  const passo = (x) => { avanza(); return x; };
  let [cavaliere, spento] = await Promise.all([prova(nome, !piena).then(passo), prova('spento', true).then(passo)]), manichino = false;
  if (!cavaliere || SERVONO.some((n) => !cavaliere.clip.has(n))) { const R = await (await import('./prove_ripiego.js')).manichino(base, anisotropia); manichino = !cavaliere; if (cavaliere) completaClip(cavaliere, R); else cavaliere = R; }
  if (spento) completaClip(spento, cavaliere); else spento = { ...cavaliere, scena: clonaPelle(cavaliere.scena), scuro: true };      // nemico di ripiego: lo stesso corpo, scuro
  return { cavaliere, spento, manichino };
}

// ---------- mescolatore ----------
// Una pila di strati: in fondo o in cima la camminata, sopra le mosse. Ogni strato nuovo cresce da 0 a 1 e copre
// quelli sotto, così ogni passaggio è una dissolvenza e la somma dei pesi è sempre 1.
class Animatore {
  constructor(radice, stampo) {
    this.st = stampo; this.mix = new THREE.AnimationMixer(radice); this.azioni = new Map(); this.pila = [];
    this.fase = 0; this.faseP = 0; this.fermo = 0; this.fermoP = 0;
    this.pesi = {}; this.pesiP = {}; this.base(0);
  }
  mossa(n) { return this.st.mosse[n] || {}; }
  durata(n) { const c = this.st.clip.get(n); return c ? c.duration : 0; }
  _azione(n, copia) {
    const k = n + '|' + copia; let a = this.azioni.get(k);
    if (!a) {
      const c = this.st.clip.get(n); if (!c) return null;
      a = this.mix.clipAction(copia ? new THREE.AnimationClip(n + copia, c.duration, c.tracks) : c);
      a.setEffectiveWeight(0); a.play(); this.azioni.set(k, a);
    }
    return a;
  }
  base(dissolvi) { if (this.pila.length && this.pila.at(-1).base) return; this.pila.push({ base: true, k: dissolvi > 0 ? 0 : 1, kP: dissolvi > 0 ? 0 : 1, dura: dissolvi }); }
  suona(n, { dissolvi = 0.1, da = 0, giro: ciclo = false } = {}) {
    if (!this.st.clip.has(n)) return null;
    const usate = new Set(this.pila.filter((s) => s.nome === n).map((s) => s.copia)); let copia = 0; while (usate.has(copia)) copia++;
    const s = { nome: n, copia, azione: this._azione(n, copia), dur: this.durata(n), t: da, tP: da, ciclo, k: dissolvi > 0 ? 0 : 1, kP: dissolvi > 0 ? 0 : 1, dura: dissolvi };
    this.pila.push(s); return s;
  }
  // camminata: velocità nel riferimento del corpo (f avanti, l verso la SUA sinistra), guardia 0..1
  cammina(dt, f, l, guardia, nemico) {
    const P = this.pesiVoluti = {}, M = this.st.mosse, v = Math.hypot(f, l); this.frena = dt > 0 && ((this.andava || 0) - v) / dt > 9; this.andava = v; this.sosta = nemico ? { E_Guardia: guardia, E_Idle: 1 - guardia } : { Guardia: guardia, Idle: 1 - guardia };
    const passo = (n) => { const m = M[n]; return m ? Math.abs(m.vel) * m.durata : 1; };
    let sf = 0, sl = 0;
    const metti = (n, w, a, b) => { if (w <= 0) return; P[n] = (P[n] || 0) + w; sf += w * passo(n) * a; sl += w * passo(n) * b; };
    if (nemico) {
      const cam = M.E_Walk.vel, m = limita(v / (cam * 0.6), 0, 1), lato = Math.abs(l) / (v + 1e-6);
      if (m < 1) { const g = guardia && this.st.clip.has('E_Guardia') ? guardia : 0; P.E_Guardia = (1 - m) * g; P.E_Idle = (1 - m) * (1 - g); }
      const sua = (n) => (this.st.clip.has('E_' + n) ? 'E_' + n : n), corre = this.st.clip.has('E_Run') ? limita((v - cam) / (M.E_Run.vel - cam), 0, 1) : 0, wf = m * (1 - lato);
      if (f >= 0) { metti('E_Walk', wf * (1 - corre), 1, 0); metti('E_Run', wf * corre, 1, 0); } else metti(sua('WalkBack'), wf, -1, 0);
      metti(sua(l > 0 ? 'StrafeL' : 'StrafeR'), m * lato, 0, Math.sign(l));
    } else {
      const wa = M.Walk.vel, ru = M.Run.vel, sp = M.Sprint.vel, m = limita(v / (wa * 0.75), 0, 1);
      if (m < 1) { P.Guardia = (1 - m) * guardia; P.Idle = (1 - m) * (1 - guardia); }
      if (m > 0) {
        // quote di avanti e di lato scelte perché la somma dei passi punti proprio dove va il corpo
        const lato = l > 0 ? 'StrafeL' : 'StrafeR', kc = limita((v - wa) / (ru - wa), 0, 1), ks = limita((v - ru) / (sp - ru), 0, 1);
        const pf = f >= 0 ? misto(misto(passo('Walk'), passo('Run'), kc), passo('Sprint'), ks) : passo('WalkBack');
        const a = Math.abs(f) / pf, b = Math.abs(l) / passo(lato), wf = m * a / (a + b + 1e-9), wl = m - wf;
        if (f >= 0) { metti('Walk', wf * (1 - kc), 1, 0); metti('Run', wf * kc * (1 - ks), 1, 0); metti('Sprint', wf * ks, 1, 0); } else metti('WalkBack', wf, -1, 0);
        metti(lato, wl, 0, Math.sign(l));
      }
    }
    for (const n of ANDATURE) { const w = smorza(this.pesi[n] || 0, P[n] || 0, 11, dt); this.pesi[n] = w < 0.002 ? 0 : w; }
    // la lunghezza del passo che si vede: mentre rallenta la corsa svanisce piano, e il ritmo deve seguire lei, non il passo che sta per arrivare
    let mf = 0, ml = 0; for (const n in VERSO) { const w = this.pesi[n]; if (w) { mf += w * passo(n) * VERSO[n][0]; ml += w * passo(n) * VERSO[n][1]; } }
    const falcata = Math.max(Math.hypot(sf, sl), Math.hypot(mf, ml)); this.ritmo = falcata > 0.05 ? limita(v / falcata, 0, 3.2) : 0;
    this.fase += this.ritmo * dt; this.fermo += dt;
  }
  // i piedi hanno toccato terra in questo passo? (solo se si vede la camminata)
  piedeGiu() {
    if (!this.pila.at(-1).base || !this.ritmo) return false;
    let n = null, w = 0.35; for (const k in this.pesi) if (this.st.analisi[k] && this.pesi[k] > w) { w = this.pesi[k]; n = k; }
    if (!n) return false;
    const an = this.st.analisi[n], a = this.faseP + an.fase, b = this.fase + an.fase;
    return an.contatti.some((c) => Math.floor(a - c) !== Math.floor(b - c));
  }
  inizioPasso() { this.faseP = this.fase; this.fermoP = this.fermo; Object.assign(this.pesiP, this.pesi); for (const s of this.pila) { s.tP = s.t; s.kP = s.k; } }
  dissolvi(dt) {
    let pieno = -1; this.pila.forEach((s, i) => { if (s.k < 1) s.k = s.dura > 0 ? Math.min(1, s.k + dt / s.dura) : 1; if (s.k >= 1 && s.kP >= 1) pieno = i; });
    if (pieno > 0) this.pila.splice(0, pieno);
  }
  posa(alfa) {
    for (const a of this.azioni.values()) a.weight = 0;
    let resto = 1;
    for (let i = this.pila.length - 1; i >= 0 && resto > 0.001; i--) {
      const s = this.pila[i], w = i ? resto * liscia(misto(s.kP, s.k, alfa)) : resto; resto -= w; if (w <= 0) continue;
      if (s.base) {
        let tot = 0; for (const n of ANDATURE) tot += misto(this.pesiP[n] || 0, this.pesi[n] || 0, alfa);
        if (tot <= 0) { this.pesi.Idle = tot = 1; this.pesiP.Idle = 1; }
        for (const n of ANDATURE) {
          const p = misto(this.pesiP[n] || 0, this.pesi[n] || 0, alfa); if (p <= 0) continue;
          const a = this._azione(n, 0); if (!a) continue; const an = this.st.analisi[n], d = a.getClip().duration;
          const x = an ? misto(this.faseP, this.fase, alfa) + an.fase : misto(this.fermoP, this.fermo, alfa) / d;
          a.time = (x - Math.floor(x)) * d; a.weight += (w * p) / tot;
        }
      } else { let t = misto(s.tP, s.t, alfa); t = s.ciclo ? t % s.dur : limita(t, 0, s.dur); s.azione.time = t; s.azione.weight += w; }
    }
    this.mix.update(0);
  }
}

// ---------- luce ai bordi, e cenere: il nemico si disfa (o si ricompone) bruciando ai bordi ----------
// meno su stoffa e cuoio, spenta negli incavi e sulle strisce larghe un pixel (orli delle piastre, cinture): lì diventava un contorno disegnato
const BORDO = `{ float b = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * mix(.07, 1., metalnessFactor) * (1. - smoothstep(.10, .50, length(fwidth(vNormal)))); vec3 su = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
#ifdef USE_AOMAP
  { float o = texture2D(aoMap, vAoMapUv).r; b *= o * o; }
#endif
  totalEmissiveRadiance += vec3(.347, .456, .604) * .5 * b * mix(.3, 1., clamp(dot(normal, su) * .5 + .5, 0., 1.)); }`;
// lana, cuoio e pelle di striscio non brillano: con la luce da dietro la gonna sembrava di latta azzurra
const OPACO = '#include <lights_physical_fragment>\nmaterial.specularF90 = mix(.22, 1., metalnessFactor);';
function conBordo(m) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${BORDO}`).replace('#include <lights_physical_fragment>', OPACO); };
  m.customProgramCacheKey = () => 'bordo'; return m;
}
function conCenere(m, u) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uCenere = u.cenere; s.uniforms.uColpo = u.colpo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOgg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOgg = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOgg; uniform float uCenere, uColpo;
float cas(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
float nuv(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(cas(i),cas(i+vec3(1,0,0)),f.x),mix(cas(i+vec3(0,1,0)),cas(i+vec3(1,1,0)),f.x),f.y),mix(mix(cas(i+vec3(0,0,1)),cas(i+vec3(1,0,1)),f.x),mix(cas(i+vec3(0,1,1)),cas(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <lights_physical_fragment>', OPACO).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${BORDO}
if (uCenere > 0.) {
  float n = nuv(vOgg * 9.) * .6 + nuv(vOgg * 27.) * .3 + (1. - clamp(vOgg.y / 1.9, 0., 1.)) * .1 + .02;
  float r = n - uCenere * 1.06; if (r < 0.) discard;
  diffuseColor.rgb *= smoothstep(0., .14, r); totalEmissiveRadiance += vec3(5.5, 1.5, .28) * pow(1. - smoothstep(0., .045, r), 2.);
}
totalEmissiveRadiance += vec3(.9, .5, .3) * uColpo * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);`);
  };
  m.customProgramCacheKey = () => 'cenere'; return m;
}

// ---------- istanza ----------
const FRENA = 2.4, FERME = ['Idle', 'Guardia', 'E_Idle', 'E_Guardia'];
export class Personaggio {
  constructor(stampo, { nemico = false, scala = 1 } = {}) {
    this.stampo = stampo; this.nemico = nemico; this.scala = scala;
    this.radice = new THREE.Group(); this.corpo = clonaPelle(stampo.scena); this.radice.add(this.corpo); this.radice.scale.setScalar(scala);
    this.uniformi = { cenere: { value: 0 }, colpo: { value: 0 } };
    this.maglie = []; const nuovi = new Map();
    this.corpo.traverse((o) => {
      if (!o.isMesh) return; this.maglie.push(o);
      if (!nuovi.has(o.material)) { const m = o.material.clone(); if (nemico && stampo.scuro) { m.color.multiplyScalar(0.13); m.roughness = 0.62; m.metalness = Math.max(m.metalness, 0.25); } nuovi.set(o.material, nemico ? conCenere(m, this.uniformi) : conBordo(m)); }
      o.material = nuovi.get(o.material);
    });
    this.materiali = [...nuovi.values()];
    this.o = {}; this.corpo.traverse((x) => { this.o[x.name] = x; });
    this.spada = this.o.Spada || this.o.Arma || this.o.PresaD;      // animata: la presa cambia da una mossa all'altra
    this.fiale = [1, 3, 2].map((i) => this.o['Fiala' + i]).filter(Boolean); this.fialaMano = this.o.FialaMano;      // si prende dall'ultima: quella di mezzo
    this.anim = new Animatore(this.corpo, stampo);
    this.molle = new Molle(this.corpo, this.o, this.radice); this.viso = new Viso(this.o); this.occhiChiusi = 0; this.piedi = new Piedi(this.o); this.polsi = new Polsi(this.o); this.gomiti = new Gomiti(this.o);
    // ossa ritoccate a mano dopo le clip: prima di ogni posa tornano com'erano, se no il ritocco si somma
    this.ritocca = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'Visiera', 'LeftShoulder', 'RightShoulder', ...Polsi.OSSA].map((n) => this.o[n]).filter(Boolean).map((b) => ({ b, q: b.quaternion.clone(), riposo: b.quaternion.clone() }));
    this.pos = V(); this.posP = V(); this.ry = 0; this.ryP = 0;
    this.sguardo = V(); this.pesoSguardo = 0; this.guarda = false; this.dirTesta = new THREE.Vector3(0, 0, 1);
    this.visiera = 0; this.visieraVuole = 0; this.piuSu = 0; this.fiato = 0; this.affanno = 0;
    this.inclina = { x: 0, z: 0, vx: 0, vz: 0 }; this.botta = { x: 0, z: 0, vx: 0, vz: 0 }; this.trema = 0;
    this.lamaA = V(); this.lamaB = V();
  }
  metti(x, y, z, ry) { this.pos.set(x, y, z); this.posP.copy(this.pos); this.ry = this.ryP = ry; this.molle.azzera(); this.piedi.azzera(); }
  inizioPasso() { this.posP.copy(this.pos); this.ryP = this.ry; this.anim.inizioPasso(); }
  // un pezzo intero su un osso solo si nasconde rimpicciolendo l'osso
  mostra(osso, si) { if (osso) osso.scale.setScalar(si ? 1 : 1e-4); }
  // spinta sul busto quando lo colpiscono (nel riferimento del corpo)
  scossone(dir, forza) { const c = Math.cos(this.ry), s = Math.sin(this.ry); this.botta.vx += (dir.x * s + dir.z * c) * forza; this.botta.vz += (dir.x * c - dir.z * s) * forza; }

  // posa mescolata più ritocchi; alfa 0..1 tra il passo di logica precedente e quello attuale
  _posa(alfa, dt) {
    for (const r of this.ritocca) r.b.quaternion.copy(r.q);
    this.anim.posa(alfa);
    for (const r of this.ritocca) r.q.copy(r.b.quaternion);
    this.radice.position.lerpVectors(this.posP, this.pos, alfa); this.radice.rotation.y = this.ryP + giro(this.ry - this.ryP) * alfa;
    if (this.trema > 0) { this.radice.position.x += Math.sin(this.trema * 420) * 0.012; this.radice.position.z += Math.cos(this.trema * 380) * 0.012; }
    if (dt > 0) this._muoviRitocchi(dt);
    const o = this.o, gira = (b, x, y, z) => { if (b) b.quaternion.premultiply(_q.setFromEuler(_e.set(x, y, z))); };
    const re = Math.sin(this.fiato), i = this.inclina, b = this.botta;
    gira(o.Hips, i.x * 0.5, 0, i.z * 0.5); gira(o.Spine02, i.x * 0.3 + b.x * 0.35, 0, i.z * 0.3 + b.z * 0.35); gira(o.Spine01, b.x * 0.4 - re * 0.006, 0, b.z * 0.4);
    gira(o.Spine, -re * 0.012 * (1 + this.affanno), 0, 0); const sp = re * 0.014 * (1 + this.affanno); gira(o.LeftShoulder, 0, 0, sp); gira(o.RightShoulder, 0, 0, -sp);
    if (o.Visiera) { const r = this.ritocca.find((r) => r.b === o.Visiera); o.Visiera.quaternion.copy(r.riposo).multiply(_q.setFromEuler(_e.set(misto(misto(CONFIG.visiera.su, CONFIG.visiera.seduto, this.piuSu), CONFIG.visiera.giu, this._scattoVisiera()), 0, 0))); }
    this.radice.updateMatrixWorld(true);
    if (this.pesoSguardo > 0.01 && o.Head) this._giraTesta();
  }
  _scattoVisiera() { const x = this.visiera; return x < 0.72 ? liscia(x / 0.72) * 1.0 : 1 - Math.sin(((x - 0.72) / 0.28) * Math.PI) * 0.05; }     // cade e rimbalza appena
  _muoviRitocchi(dt) {
    this.fiato += dt * (1.5 + this.affanno * 2.6);
    this.visiera = verso(this.visiera, this.visieraVuole, dt / (this.visieraVuole ? 0.34 : 0.55));
    this.pesoSguardo = smorza(this.pesoSguardo, this.guarda ? 1 : 0, 6, dt); this.piuSu = smorza(this.piuSu, /^Rest(In)?$/.test(this.anim.pila.at(-1).nome) ? 1 : 0, 2.5, dt);      // seduto tiene la testa china: la visiera sale di più, se no copre gli occhi
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let k = 0; k < n; k++) for (const [m, rig, sm] of [[this.botta, 210, 17]]) { m.vx += (-m.x * rig - m.vx * sm) * h; m.vz += (-m.z * rig - m.vz * sm) * h; m.x += m.vx * h; m.z += m.vz * h; }
    this.uniformi.colpo.value = smorza(this.uniformi.colpo.value, 0, 12, dt); this.trema = Math.max(0, this.trema - dt); this.dtTesta = dt;
  }
  // il peso si sente: il corpo si piega verso l'accelerazione
  peso(dt, af, al) { const i = this.inclina; i.x = smorza(i.x, limita(af * 0.011, -0.13, 0.13), 8, dt); i.z = smorza(i.z, limita(-al * 0.009, -0.1, 0.1), 8, dt); }
  _giraTesta() {
    const O = CONFIG.occhi, { Spine, neck, Head } = this.o;
    _v.copy(this.sguardo).sub(Head.getWorldPosition(_w)).applyQuaternion(Spine.getWorldQuaternion(_q).invert()).normalize();
    // limiti del collo, nel riferimento del petto
    const yaw = limita(Math.atan2(_v.x, _v.z), -O.arco, O.arco), alto = limita(Math.asin(limita(_v.y, -1, 1)), -O.alto, O.alto) * (_v.z < 0 ? 0.4 : 1);
    _v.set(Math.sin(yaw) * Math.cos(alto), Math.sin(alto), Math.cos(yaw) * Math.cos(alto));
    this.dirTesta.lerp(_v, 1 - Math.exp(-9 * (this.dtTesta || 0))).normalize();
    _w.copy(AVANTI).applyQuaternion(_q2.copy(neck.quaternion).multiply(Head.quaternion));
    _q2.setFromUnitVectors(_w, this.dirTesta);
    neck.quaternion.premultiply(_q.copy(IDENTITA).slerp(_q2, O.collo * this.pesoSguardo));
    Head.quaternion.premultiply(_q.copy(IDENTITA).slerp(_q2, (1 - O.collo) * this.pesoSguardo)); neck.updateMatrixWorld(true);
  }
  // estremi della lama nel mondo, con la posa esatta di questo passo di logica
  lamaOra(a, b) { this._posa(1, 0); const L = CONFIG.lama, p = this.spada; a.set(0, L.da, 0).applyMatrix4(p.matrixWorld); b.set(0, L.a, 0).applyMatrix4(p.matrixWorld); }
  // punto lungo la lama, y metri dal pugno
  suLama(y, out) { return out.set(0, y, 0).applyMatrix4(this.spada.matrixWorld); }
  punto(nome, out) { const x = this.o[nome]; return x ? out.setFromMatrixPosition(x.matrixWorld) : out.copy(this.pos).setY(this.pos.y + 1.2); }
  // si sta fermando (rallenta di colpo, o va quasi piano): da qui il piede a terra non striscia più
  _pianta(dt) {
    const A = this.anim, v = A.andava || 0, base = !!A.pila.at(-1).base, fermo = v < 0.5 || (A.frena && v < FRENA), W = A.pesi, P = this.piedi; if (base && A.pila.length === 1 && P.t < 0 && v < 0.01) for (const n of FERME) if (W[n] > 0.995) P.impara(n, this.radice);
    P.aggiorna(dt, this.radice, base && !fermo, base && fermo, A.sosta || W); P.ricorda();
  }
  disegna(alfa, dt) { this._posa(alfa, dt); if (dt > 0) this._pianta(dt); this.polsi.aggiorna(); this.gomiti.aggiorna(); if (this.visiera < 0.9) this.viso.aggiorna(dt, this.occhiChiusi); this.molle.aggiorna(dt, this.radice); }
  triangoli() { let n = 0; for (const m of this.maglie) if (m.visible) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; return n; }
  // geometrie e texture sono dello stampo, qui si liberano solo i materiali e lo scheletro di questa istanza
  libera() { this.radice.removeFromParent(); for (const m of this.materiali) m.dispose(); for (const m of this.maglie) if (m.skeleton) m.skeleton.dispose(); this.anim.mix.stopAllAction(); }
}
