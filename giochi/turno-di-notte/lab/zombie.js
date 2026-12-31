// Laboratorio dei movimenti. Ogni prova e' un foglio di pose nel tempo; il pavimento a quadri da mezzo metro fa vedere se i piedi pattinano.
//   ?clip=cammina_1[&foglio=12][&viste=lato,fronte][&specchio=1]      una clip dall'inizio alla fine        ?clip=attacco_1&t=.46&viste=fronte,trequarti,lato,dietro   un istante solo, grande
//   ?stato=arriva|strappa|scavalca|insegue|attacca|barcolla|striscia  uno zombie con la partita vera, da quando entra in quello stato   [&entrata=e_atrio_1][&zona=testa|busto|gamba|braccio][&da=dietro]
//   ?morte=testa|busto|gamba|pompa[&da=fronte|dietro|lato][&passo=fermo|lento|medio|corsa][&muro=.9]      ?partita=6&inizio=30   ondata 6 vista dagli occhi del giocatore      ?folla=24   foto e costo in millisecondi
//   per tutte: &corpo=medico1  &corpi=/ref/ (cartella dei corpi)  &luce=studio|notte  &foglio=12 pose  &ogni=.1 secondi  &dopo=0 secondi saltati  &seme=1  &colonne=6  &qualita=alta  &vista=x,y,z,mx,my,mz  &fov=30
import * as THREE from '../lib/three/three.module.js';
import { Motore } from '../src/render/motore.js';
import { ambienteProva, luciProva } from '../src/render/ambiente_prova.js';
import { Partita } from '../src/logica/partita.js';
import { CONFIG } from '../src/logica/config.js';
import { Orda } from '../src/zombie/orda.js';

const q = new URLSearchParams(location.search), num = (n, v) => q.has(n) ? +q.get(n) : v, lista = (n, v) => (q.get(n) ?? v).split(','), DT = 1 / 60, SESSO = CONFIG.zombie.corpi;
const VISTE = { lato: [1, .12, 0], sinistra: [1, .12, 0], destra: [-1, .12, 0], fronte: [0, .12, 1], dietro: [0, .12, -1], trequarti: [.7, .25, .7], alto: [.01, 1, .3] };
const M = new Motore(document.getElementById('c'), { qualita: q.get('qualita') ?? 'alta' }), luce = q.get('luce') ?? 'studio', cam = M.camera, tela = document.createElement('canvas'), x = tela.getContext('2d'); let orda, luci;

const metti = (x0, y0, z0, x1, y1, z1, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; M.scena.add(o); return o; };
function pavimento() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#5d605f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#4b4e4e'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.strokeStyle = '#3a3c3c'; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const p = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; M.scena.add(p);
}

// Un foglio di n riquadri; `scatta(i)` prepara il riquadro i e da' la scritta.
function foglio(n, colonne, scatta) {
  const righe = Math.ceil(n / colonne), w = Math.floor(innerWidth / colonne), h = Math.floor(innerHeight / righe); M.canvas.style.cssText = `position:absolute;width:${w}px;height:${h}px`; M.ridimensiona(w, h, 1); tela.width = innerWidth; tela.height = innerHeight; tela.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
  for (let i = 0; i < n; i++) { const s = scatta(i); cam.updateMatrixWorld(); M.disegna(DT, { arma: false }); const X = (i % colonne) * w, Y = Math.floor(i / colonne) * h; x.drawImage(M.canvas, X, Y, w, h); x.fillStyle = '#fff'; x.font = '12px sans-serif'; x.fillText(s, X + 5, Y + h - 6); } document.body.appendChild(tela);
}
// La telecamera guarda il punto (px, py, pz) dalla direzione d; `alto`: quanti metri stanno in altezza.
function guarda(px, py, pz, d, alto = 2.2) { cam.fov = num('fov', 26); cam.updateProjectionMatrix(); const v = new THREE.Vector3(...d).normalize(), k = Math.max(alto, alto * .62 / cam.aspect) / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(px, py, pz).addScaledVector(v, k); cam.up.set(0, 1, 0); cam.lookAt(px, py, pz); luci.position.set(px, 0, pz); }
const fissa = () => { const [a, b, c, d, e, f] = lista('vista', '').map(Number); cam.fov = num('fov', 50); cam.updateProjectionMatrix(); cam.position.set(a, b, c); cam.lookAt(d, e, f); luci.position.set(d, 0, f); };

const finto = (id, corpo, k = {}) => ({ id, corpo, sesso: SESSO[corpo] ?? 'm', x: 0, y: 0, z: 0, giro: 0, velocita: 0, stato: 'insegue', tStato: 0, vita: 100, vitaMax: 100, passo: 'lento', passoSuo: 1, seme: id * 77 + num('seme', 1), entrata: null, striscia: false, torna: 'insegue', durata: .7, ...k });

// ---- le prove ----
function provaClip(nome, corpo) {
  const c = orda.clip[nome], a = orda.entra(finto(1, corpo)), viste = lista('viste', q.has('t') ? 'fronte,trequarti,lato,dietro' : 'lato,fronte'), specchio = q.has('specchio'), n = q.has('t') ? 1 : num('foglio', 12); a.scala = 1; a.gruppo.scale.setScalar(1); a.porta.fill(0); a.dettaglio = -1; a.d = 1; orda.dettaglia(a);
  const posa = t => { a.tDa = 9; a.ora = { clip: c, t, s: specchio, ritmo: 0 }; a.gy = a.gp = 0; a.dove = true; orda.posa(a, 0); const strada = (c.ciclo ? c.vel * t : c.avanti(t)) * a.corpo.k; a.x = 0; a.z = strada; a.gruppo.position.set(0, 0, strada); return strada; };
  foglio(n * viste.length, q.has('t') ? viste.length : n, i => { const t = q.has('t') ? num('t') : i % n * c.durata / (c.ciclo ? n : n - 1), z = posa(t), b = orda.o.bacino * 3; guarda(a.P[b], num('mira', .95), z + a.P[b + 2], VISTE[viste[Math.floor(i / n) % viste.length]] ?? VISTE.lato, num('alto', 2.15)); return `${nome} ${t.toFixed(2)}`; }); if (q.has('t')) return;
  return { durata: c.durata, vel: c.vel, strada: c.strada };
}

function provaMorte(modo, corpo) {
  const passo = q.get('passo') ?? 'lento', vel = { fermo: 0, lento: 1, medio: 2.1, corsa: 4.2 }[passo], z = finto(num('seme', 1), corpo, { velocita: vel, passo: passo === 'fermo' ? 'lento' : passo, passoSuo: vel || 1 }), osso = q.get('osso') ?? { testa: 'Bip01 Head', busto: 'Bip01 Spine2', gamba: 'Bip01 L Calf', pompa: 'Bip01 Spine2' }[modo];
  const d = { fronte: [0, 0, -1], dietro: [0, 0, 1], lato: [-1, 0, 0] }[q.get('da') ?? 'fronte'], n = num('foglio', 12), ogni = num('ogni', .1), dopo = num('dopo', 0), arma = modo === 'pompa' ? 'pompa' : 'pistola', forza = num('forza', modo === 'pompa' ? 8.8 : 1);
  const avanti = t => { for (let k = Math.round(t * 60); k > 0; k--) { z.tStato += DT; if (z.stato === 'insegue') { z.x += 0; z.z += vel * DT; } orda.aggiorna(DT, [z], cam); } }; guarda(0, 1, 0, VISTE.lato); avanti(1.2);
  if (q.has('muro')) { const m = z.z + num('muro'); orda.collisione = (x, y, k, r) => (k > m - r ? { x, y: Math.max(y, r), z: m - r } : y < r ? { x, y: r, z: k } : null); metti(-4, 0, m, 4, 2.6, m + .2, new THREE.MeshStandardMaterial({ color: 0x7f8c88 })); } // un muro a quei metri davanti a lui
  const p = orda.punto(z.id, osso).toArray(); if (osso === 'Bip01 Head') p[1] += .09; p[0] -= d[0] * .1; p[2] -= d[2] * .1; const o = orda.raggio(p[0] - d[0], p[1], p[2] - d[2], ...d, 3); z.stato = 'cade'; z.tStato = 0; orda.uccidi({ id: z.id, osso: o?.osso ?? osso, p, d, forza, arma }); avanti(dopo); const v = VISTE[q.get('viste') ?? 'trequarti'];
  foglio(n, num('colonne', 6), i => { if (i) avanti(ogni); const b = orda.punto(z.id, 'Bip01 Pelvis'); guarda(b.x, .7, b.z, v, num('alto', 2.4)); return `${modo} ${(dopo + i * ogni).toFixed(2)} s`; });
  const K = orda.attori.get(z.id).caduta; for (let i = 0; i < 400 && !K.dorme; i++) avanti(DT); return { osso: o?.osso, zona: o?.zona, dorme: K.dorme, eta: +K.eta.toFixed(2) };
}

function muri(p, mappa) {
  const m = new THREE.MeshStandardMaterial({ color: 0x8b9894, roughness: .85, transparent: true, opacity: num('muri', 1), depthWrite: num('muri', 1) === 1 }), legno = new THREE.MeshStandardMaterial({ color: 0x7a5836, roughness: .8 }); const pareti = mappa.muri.map(w => { const h = w.s / 2; return { w, o: w.asse === 'x' ? metti(w.a, w.y0, w.q - h, w.b, w.y1, w.q + h, m) : metti(w.q - h, w.y0, w.a, w.q + h, w.y1, w.b, m) }; });
  const assi = Object.values(p.entrate).flatMap(e => e.tavole.map((t, i) => { const o = metti(-t.lunga / 2, -t.alta / 2, -.0125, t.lunga / 2, t.alta / 2, .0125, legno); o.geometry.computeBoundingSphere(); o.position.set(e.x + e.ux * t.u + e.fx * (e.spessore / 2 + .02), t.y, e.z + e.uz * t.u + e.fz * (e.spessore / 2 + .02)); o.rotation.set(0, Math.atan2(e.fx, e.fz), t.giro ?? 0, 'YXZ'); return { o, e, i }; }));
  return { assi() { for (const { o, e, i } of assi) o.visible = i < e.assi; }, solo(e) { for (const { w, o } of pareti) o.visible = (w.asse === 'x') === Math.abs(e.fz) > .5 && Math.abs(w.q - (w.asse === 'x' ? e.z : e.x)) < .5; } }; // `solo`: resta il muro di quell'apertura, il resto coprirebbe la vista
}

async function conPartita(ondata) {
  const mappa = await (await fetch('../dati/mappa.json')).json(), p = new Partita({ mappa, seme: num('seme', 7) }), g = p.giocatore; orda.entrate = p.entrate; orda.collisione = (a, b, c, r) => p.spazio.sfera(a, b, c, r); p.bersagli = orda; p.eventi.su('colpito', e => orda.colpisci(e)); p.eventi.su('zombie_morto', e => orda.uccidi(e)); const casa = muri(p, mappa); if (ondata) p.ondate.numero = ondata - 1; else p.ondate.t = 1e9;
  const comandi = { yaw: g.yaw, pitch: 0 }; return { p, g, comandi, casa, occhi() { cam.fov = num('fov', 74); cam.position.set(...p.occhi()); cam.rotation.set(comandi.pitch, comandi.yaw, 0, 'YXZ'); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); luci.position.set(cam.position.x - Math.sin(comandi.yaw) * 2, 0, cam.position.z - Math.cos(comandi.yaw) * 2); }, avanti(t) { for (let k = Math.round(t * 60); k > 0; k--) { g.vita = 1e9; p.aggiorna(DT, comandi); orda.aggiorna(DT, p.zombie, cam); } casa.assi(); } };
}

async function provaStato(stato, corpo) {
  const G = await conPartita(0), { p, g } = G, fuori = ['arriva', 'strappa', 'scavalca'].includes(stato), e = p.entrate[q.get('entrata') ?? Object.values(p.entrate).find(e => e.stanza === p.spazio.stanza(g.x, g.z) && Math.abs(e.davanzale - .85) < .01)?.id ?? Object.keys(p.entrate)[0]];
  if (fuori) { g.x = e.x + e.fx * 3.2; g.z = e.z + e.fz * 3.2; if (!q.has('occhi')) G.casa.solo(e); } for (const o of Object.values(p.entrate)) o.attiva = o === e; const z = p.branco.nasci(num('ondata', 1)); z.corpo = corpo; z.sesso = SESSO[corpo]; if (q.has('passo')) { z.passo = q.get('passo'); const [a, b] = CONFIG.zombie.passi[z.passo].vel; z.passoSuo = (a + b) / 2; }
  if (!fuori) { z.stato = 'insegue'; z.x = g.x - 2.4; z.z = g.z - num('distanza', 2.2); if (stato === 'striscia') { z.striscia = true; z.passoSuo = .7; } for (const o of [z.prima, z.vero]) { o.x = z.x; o.z = z.z; } guarda(z.x, 1, z.z, VISTE.trequarti); } else if (stato !== 'arriva') e.assi = num('assi', stato === 'strappa' ? 3 : 0);
  let k = 0; const arrivato = () => z.stato === stato || stato === 'striscia'; if (stato === 'barcolla') { G.avanti(.6); const zona = q.get('zona') ?? 'busto', osso = { testa: 'Bip01 Head', busto: 'Bip01 Spine2', gamba: 'Bip01 L Calf', braccio: 'Bip01 R UpperArm' }[zona], P = orda.punto(z.id, osso).toArray(), v = q.get('da') === 'dietro' ? 1 : -1, d = [Math.sin(z.giro) * v, 0, Math.cos(z.giro) * v]; orda.colpisci({ id: z.id, osso, p: P, d, forza: num('forza', 3.3) }); p.branco.reagisce(z, { zona, danno: 1, forza: num('forza', 3.3), d }); }
  else for (; k < 3600 && !arrivato(); k++) { guarda(e.x, 1, e.z, [e.fx, .2, e.fz]); G.avanti(DT); } G.avanti(Math.max(num('dopo', 0), DT)); const n = num('foglio', 12), ogni = num('ogni', .16), v = VISTE[q.get('viste')] ?? [e.fx * .8 + e.ux * .75, .25, e.fz * .8 + e.uz * .75];
  foglio(n, num('colonne', 6), i => { if (i) G.avanti(ogni); if (q.has('vista')) fissa(); else if (q.has('occhi')) { const h = orda.punto(z.id, 'Bip01 Spine2'), [a, b, c] = p.occhi(); G.comandi.yaw = Math.atan2(a - h.x, c - h.z); G.comandi.pitch = Math.atan2(h.y - b, Math.hypot(h.x - a, h.z - c)); G.occhi(); } else if (fuori) guarda(e.x, 1.05, e.z, v, num('alto', 2.7)); else { const b = orda.punto(z.id, 'Bip01 Pelvis'); guarda(b.x, .95, b.z, v, num('alto', 2.3)); } return `${z.stato} ${z.tStato.toFixed(2)} ${orda.attori.get(z.id)?.ora?.clip.nome ?? ''}`; });
}

async function provaPartita(ondata) {
  const G = await conPartita(ondata); let id = null, cambia = 0; const punta = () => { const { p, comandi } = G, v = p.zombie.filter(z => z.stato !== 'cade' && z.stato !== 'via' && orda.attori.has(z.id)); if ((cambia -= DT) < 0 || !v.some(z => z.id === id)) { id = v.sort((a, b) => orda.attori.get(a.id).d - orda.attori.get(b.id).d)[0]?.id ?? null; cambia = 1.2; } if (id === null) return; const h = orda.punto(id, 'Bip01 Head'), [a, b, c] = p.occhi(), y = Math.atan2(a - h.x, c - h.z); comandi.yaw += Math.atan2(Math.sin(y - comandi.yaw), Math.cos(y - comandi.yaw)) * .12; comandi.pitch += (Math.atan2(h.y - .3 - b, Math.hypot(h.x - a, h.z - c)) - comandi.pitch) * .12; comandi.spara = q.has('spara') && Math.random() < .08; };
  const avanti = t => { for (let k = Math.round(t * 60); k > 0; k--) { punta(); G.occhi(); G.avanti(DT); } }; avanti(num('inizio', 25)); foglio(num('foglio', 12), num('colonne', 4), i => { if (i) avanti(num('ogni', .25)); if (q.has('vista')) fissa(); else G.occhi(); return `${G.p.tempo.toFixed(2)} s, ${G.p.zombie.length} zombie`; });
}

// Tutti in marcia verso la telecamera: alla fine ognuno e' al suo posto, ancora in movimento.
function provaFolla(n) {
  const sigle = Object.keys(SESSO), secondi = 8, zombie = Array.from({ length: n }, (_, i) => finto(i + 1, sigle[i % sigle.length], { x: (i % 6 - 2.5) * 1.05 + (i * .37 % 1 - .5) * .5, zf: -Math.floor(i / 6) * 1.6 - 1.2 - i * .61 % 1, passo: i % 5 === 4 ? 'corsa' : i % 3 === 2 ? 'medio' : 'lento' }));
  for (const z of zombie) { z.velocita = z.passoSuo = { lento: 1.05, medio: 2.1, corsa: 4 }[z.passo]; z.giro = Math.atan2(-z.x * .5, 6); } cam.fov = 60; cam.updateProjectionMatrix(); cam.position.set(0, 1.65, 3.2); cam.lookAt(0, 1, -3); luci.position.set(0, 0, -2);
  const tempi = []; for (let t = secondi * 60; t >= 0; t--) { for (const z of zombie) { z.tStato += DT; z.z = z.zf - z.velocita * t * DT * Math.cos(z.giro); z.xf ??= z.x; z.x = z.xf - z.velocita * t * DT * Math.sin(z.giro); } const o = performance.now(); orda.aggiorna(DT, zombie, cam); tempi.push(performance.now() - o); }
  const T = tempi.slice(60).sort((a, b) => a - b), q = k => +T[Math.floor(k * (T.length - 1))].toFixed(2); foglio(1, 1, () => `${n} zombie`); const { triangles, calls } = M.renderer.info.render; return { zombie: n, ms_meta: q(.5), ms_90: q(.9), ms_massimo: q(1), triangoli: triangles, chiamate: calls };
}

try {
  M.scena.environment = ambienteProva(M.renderer, luce); M.scena.environmentIntensity = num('amb', 1); M.scena.background = new THREE.Color(...(luce === 'studio' ? [.05, .055, .065] : [.006, .008, .01])); luci = luciProva(M.scena, luce); M.post.finale.u.esposizione.value = num('esp', luce === 'studio' ? 1.5 : 1.6); M.post.finale.u.vignetta.value = 0; pavimento();
  const corpo = q.get('corpo') ?? 'medico1'; orda = await Orda.carica({ dir: '../assets/', dirCorpi: q.get('corpi') ?? undefined, qualita: M.nomeQualita, corpi: q.has('folla') || q.has('partita') ? undefined : [corpo] }); M.scena.add(orda.gruppo); window.ORDA = orda;
  window.INFO = (q.has('clip') ? provaClip(q.get('clip'), corpo) : q.has('morte') ? provaMorte(q.get('morte') || 'testa', corpo) : q.has('stato') ? await provaStato(q.get('stato'), corpo) : q.has('partita') ? await provaPartita(num('partita', 5)) : provaFolla(num('folla', 24))) ?? {}; window.PRONTO = true;
} catch (e) { window.ERRORE = e.stack || String(e); }
