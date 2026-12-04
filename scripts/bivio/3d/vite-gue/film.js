// «E se fossi nato come Guè Pequeno?» (dal 4/12): il primo video del format «E se fossi nato…», orizzontale 16:9, nello stile dei video
// «E se fossi nato come…» di Senti Qua! (pupazzetti con la faccia disegnata, stanze 3D calde e piene di oggetti con lo sfondo sfocato,
// l'età e l'anno in alto a sinistra, i numeri grandi in basso a sinistra, sottotitoli una parola alla volta in basso).
// Copione approvato in data/horror/vite/gue_copione.md, letto da Luc in seconda persona (voce.py -> assets/parole.json).
// Niente canzoni, foto, copertine vere o loghi: i dischi sono copertine inventate col solo titolo. Funzione pura del tempo.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { THREE } from './lib/gl.js';
import { pupazzo } from './sets/pupazzo.js';
import * as D from './sets/disegni.js';
import { impostaAmbiente, pbr } from './sets/look.js';
import * as MT from './sets/materiali.js';
import * as L from './sets/luoghi.js';
import { V, PI, rg, sm, box } from './sets/aiuti.js';

const { W, H, E, lerp, clamp } = M;
const io = E.inOutSine, svelto = E.inOutCubic, lin = (k) => k;
const WORDS = await fetch('assets/parole.json').then((r) => r.json());
const norm = (s) => s.toLowerCase().replace(/[.,:;!?…«»"“”]/g, '');
const R = (n) => WORDS.find((x) => x[3] === n)[0];
const T0 = (n) => R(n) - 0.2;                                     // l'inquadratura di una frase comincia un attimo prima della voce
const w = (p, r, k = 0) => { const xs = WORDS.filter((q) => norm(q[2]) === norm(p) && (r === undefined || q[3] === r)); if (!xs[k]) throw new Error('parola ' + p + ' riga ' + r); return xs[k][0]; };
const batte = (t, s) => ((t + s * 1.37) % 3.1) < 0.11;
const GIALLO = '#FFD23F';

// ------------------------------------------------------------------ i tempi (le parole della voce)
const e = {};
function eventi() {
  Object.assign(e, {
    guercio0: w('guercio', 0), sinistro: w('sinistro', 1), abbassi: w('abbassi', 2), nome3: w('nome', 3), italia: w('italia', 4),
    d25: w('25', 6), cosimo: w('cosimo', 8), fini: w('fini', 8), marco: w('marco', 9), giornalista: w('giornalista', 9),
    palpebra: w('palpebra', 10), blefaro: w('blefaroptosi', 11), cattiva: w('cattiva', 12),
    mira: w('mira', 14), bullismo: w('bullismo', 15), anni15: w('anni', 15), grande: w('grande', 16), scelta: w('scelta', 17),
    dargen: w('dargen', 20), a1997: w('1997', 21), microfono: w('microfono', 22), soprannome22: w('soprannome', 22), guercio23: w('guercio', 23), forza: w('forza', 24),
    writer: w('writer', 25), fame: w('fame', 25), jake: w('jake', 26), sacre: w('sacre', 27), disco28: w('disco', 28), litigano: w('litigano', 29), a2001: w('2001', 30),
    sanremo: w('sanremo', 31), balla: w('dove', 31),
    donjoe: w('don', 33), club: w('club', 34), dogo35: w('dogo', 35), lucky: w('lucky', 36), boss: w('boss', 36),
    guercio38: w('guercio', 38), city: w('city', 39), favelas: w('favelas', 40), ze: w('zé', 40), piccolo: w('piccolo', 41), seconda: w('seconda', 42),
    mifist: w('mi', 43), ristampato: w('ristampato', 45), affitto: w("l'affitto", 46), magazzino: w('magazzino', 47),
    harsh: w('harsh', 49), fastlife: w('fastlife', 49), ventanni: w("vent'anni", 49), a2007: w('2007', 50), firma: w('firma', 50),
    dischi51: R(51), concerti: w('concerti', 51), radio: w('radio', 51), lontano: w('lontano', 52),
    due: w('due', 53), ragazzo: w('ragazzo', 54), quinto: w('quinto', 54), tanta: w('tanta', 55), fedez56: w('fedez', 56),
    salmo: w('salmo', 57), gemitaiz: w('gemitaiz', 57), madman: w('madman', 57),
    a2017: w('2017', 59), storie: w('storie', 59), marra: w('marracash', 59), jax: w('j-ax', 59), tv: w('tv', 60), risp: w('risponderai', 61),
    disco62: w('disco', 62), primo63: w('primo', 63), a2015: w('2015', 64), annunciarlo: w('annunciarlo', 64), siFerma: w('si', 64), tre65: w('tre', 65), solisti: w('solisti', 65),
    firmi: w('firmi', 66), def: w('def', 66), fineEpoca: w('fine', 67), like: w('like', 68), iscriviti: w('iscriviti', 68),
    amico: w('amico', 69), marra69: w('marracash', 69), santeria70: w('santeria', 70), vivo: w('vivo', 71), esaurito72: w('esaurito', 72), colpo: w('colpo', 73),
    muore: w('muore', 74), lambo76: w('lamborghini', 76), sfera76: w('sfera', 76), primo77: w('primo', 77), remix: w('remix', 78), elettra: w('elettra', 78),
    troppo: w('troppo', 79), vogliono: w('vogliono', 80), sigaretta: w('sigaretta', 81), scoppia: w('scoppia', 81), incendio: w('incendio', 81), scappi: w('scappi', 81),
    non83: w('non', 83), aspetta: w('aspetta', 85), togli: w('togli', 85), sono86: w('sono', 86), tequila: w('tequila', 88), tequiero: w('tequiero', 88),
    otto: w('otto', 89), torna: w('torna', 89), disco90: w('disco', 90), primo90: w('primo', 90), sanremo91: w('sanremo', 91),
    geolier: w('geolier', 92), luche: w('luchè', 92), gigi: w('gigi', 92), vincete: w('vincete', 93), fischia: w('fischia', 93), dieci94: w('dieci', 94), giugno95: w('giugno', 95),
    jake96: w('jake', 96), donjoe96: w('don', 96), marra96: w('marracash', 96), elodie: w('elodie', 96), sfera96: w('sfera', 96), lazza: w('lazza', 96), adesso97: w('adesso', 97),
    disco98: w('disco', 98), primo98: w('primo', 98), ascoltato: w('ascoltato', 99), mondo99: w('mondo', 99), belve: w('belve', 100), racconti: w('racconti', 100),
    occhio101: w("dell'occhio", 101), avrei: w('avrei', 102), percorso: w('percorso', 103),
    dieci104: w('dieci', 104), santeria104: w('santeria', 104), cinquantamila: w('cinquantamila', 105), chiede: w('chiede', 106), prima106: w('prima', 106), folla106: w('folla', 106), esplode: w('esplode', 106),
    il109: w('il', 109), soprannome110: w('soprannome', 110), adesso110: w('adesso', 110), stampato: w('stampato', 110), disco111: w('disco', 111), vita112: w('vita', 112), scrivilo: w('scrivilo', 113),
    fine: M.CFG.duration || 508,
  });
}

// ------------------------------------------------------------------ i personaggi
const P = {};
const NOMI = {
  gue_neonato: 'gue_neonato', gue_bimbo: 'gue_bimbo', gue_ragazzo: 'gue_ragazzo', gue_giovane: 'gue_giovane', gue_adulto: 'gue_adulto', gue_oggi: 'gue_oggi', gue_sanremo: 'gue_sanremo',
  papa: 'papa', bullo1: 'bullo1', bullo2: 'bullo2', bullo3: 'bullo3', bimba1: 'bimba1', bimba2: 'bimba2',
  dargen_ragazzo: 'dargen_ragazzo', dargen: 'dargen', jake_ragazzo: 'jake_ragazzo', jake: 'jake', donjoe: 'donjoe', harsh: 'harsh',
  marracash: 'marracash', fedez: 'fedez', jax: 'jax', sfera: 'sfera', elettra: 'elettra', geolier: 'geolier', luche: 'luche', gigi: 'gigi',
  elodie: 'elodie', lazza: 'lazza', intervistatrice: 'intervistatrice', gente_a: 'gente_a', gente_b: 'gente_b', gente_c: 'gente_c',
  dottore: ['gente_a', { colori: { maglia: '#F2F2EE' } }],
  passante: ['gente_c', { colori: { maglia: '#5A3A2A' } }],
  compagno1: ['gente_a', { colori: { maglia: '#3A6A9A' } }], compagno2: ['gente_c', { colori: { maglia: '#9A4A3A' } }], compagna: ['gente_b', { colori: { maglia: '#C8A23A' } }],
  amico1: ['gente_c', { colori: { maglia: '#2A6A4A' } }], amico2: ['gente_a', { colori: { maglia: '#6A3A8A' } }],
  collega1: ['gente_b', { colori: { maglia: '#E8E4DC' } }], collega2: ['gente_a', { colori: { maglia: '#3A3A44' } }],
  discografico: ['gente_c', { colori: { maglia: '#1E2028' } }],
  receptionist: ['gente_b', { colori: { maglia: '#1E2A44' } }],
};
let TT = 0;
// la testa che guarda un punto del mondo (per un personaggio in x, y, z girato di ry)
function testaVerso(p, x, y, z, ry, punto) {
  const dx = punto.x - x, dz = punto.z - z, dy = punto.y - (y + p.S.testa[1]);
  const lx = dx * Math.cos(ry) - dz * Math.sin(ry), lz = dx * Math.sin(ry) + dz * Math.cos(ry);
  return [clamp(-Math.atan2(dy, Math.hypot(lx, lz)), -0.45, 0.55), clamp(Math.atan2(lx, lz), -1.1, 1.1), 0];
}
// la mano verso un punto del mondo (dopo che il personaggio è al suo posto)
function verso(p, lato, punto, giu = 0.06) {
  const sopra = p.busto.children[0]; p.g.updateMatrixWorld(true);
  const q = sopra.worldToLocal(punto.clone()), s2 = lato === 'S' ? -1 : 1, Sk = p.S;
  const mano = [(q.x - s2 * Sk.braccio[0]) * s2, q.y - Sk.braccio[1], q.z - Sk.braccio[2]];
  const l = Math.hypot(...mano), max = 0.27 * (Sk.braccio[1] / 0.67); if (l > max) for (let i = 0; i < 3; i++) mano[i] *= max / l;
  return { gomito: [mano[0] * 0.45 + 0.03, mano[1] * 0.45 - giu, mano[2] * 0.45], mano };
}
// mette il personaggio nel set: o = posa (faccia, testa, braccia, seduto, chino, passo) + guarda (un punto) + mira { S|D: { p, forma, giro } }
function sta(n, padre, x, y, z, ry, o = {}) {
  const p = P[n]; padre.add(p.g); p.g.visible = true; p.g.traverse((ob) => { if (!ob.userData.nascosto) ob.visible = true; });
  p.g.position.set(x, y, z); p.g.rotation.set(0, ry, 0); p.g.scale.setScalar(o.scala || 1);
  if (o.guarda) o = { ...o, testa: testaVerso(p, x, y, z, ry, o.guarda) };
  p.posa(o);
  if (o.mira) { const b = { ...(o.braccia || {}) }; for (const [lato, m] of Object.entries(o.mira)) if (m) b[lato] = { ...verso(p, lato, m.p, m.giu ?? 0.06), forma: m.forma || 'aperta', ...(m.giro !== undefined ? { giro: m.giro } : {}) }; p.posa({ ...o, braccia: b }); }
  if (p.busto) { const f = x * 3.1 + z * 1.7; p.busto.rotation.z += 0.014 * Math.sin(TT * 1.25 + f); p.busto.rotation.x += 0.012 * Math.sin(TT * 1.9 + f * 0.7); }
  p.testa.rotation.y += 0.05 * Math.sin(TT * 0.7 + x * 3.1 + z * 1.7); return p;
}
const siede = (n, padre, x, z, ry, o = {}, cuscino = 0.26) => sta(n, padre, x, cuscino - P[n].S.seduto.fondo, z, ry, { ...o, seduto: true });
const faccia = (n, t, f = {}) => { const o = { ...f }; if (!o.occhi && batte(t, n.length * 0.7)) o.occhi = 'chiusi'; return o; };
const bocca = (t, aperta = 'aperta', chiusa = 'piatta') => (Math.floor(t * 11) % 2 ? aperta : chiusa);
const parla = (t, t0, t1, aperta = 'aperta', chiusa = 'piatta') => (t > t0 && t < t1 ? bocca(t, aperta, chiusa) : chiusa);
const dondola = (t, v = 1) => Math.abs(Math.sin(t * 7 * v)) * 0.016;
const braccia = (t, v = 1) => { const a = Math.sin(t * 7 * v) * 0.06; return { S: { gomito: [0.02, -0.1, -a], mano: [0.015, -0.2, 0.03 - a * 1.8] }, D: { gomito: [0.02, -0.1, a], mano: [0.015, -0.2, 0.03 + a * 1.8] } }; };
// camminare da (x, z) a (x, z) tra t0 e t1: le gambe col passo, il corpo che dondola, le braccia che vanno; prima e dopo sta fermo (o.dopo = la posa da fermo)
function cammina(n, padre, da, a, t0, t1, t, o = {}) {
  const k = clamp((t - t0) / Math.max(0.01, t1 - t0)), x = lerp(da[0], a[0], k), z = lerp(da[1], a[1], k);
  const dist = Math.hypot(a[0] - da[0], a[1] - da[1]), v = clamp(dist / Math.max(0.01, t1 - t0) / 0.32, 0.7, 1.8);
  const va = k > 0 && k < 1, y0 = o.y || 0, ry = o.ry ?? (dist > 0.01 ? Math.atan2(a[0] - da[0], a[1] - da[1]) : 0);
  if (va) return sta(n, padre, x, y0 + dondola(t, v), z, ry, { ...(o.posa || {}), passo: Math.sin(t * 7 * v), braccia: o.posa?.braccia || braccia(t, v) });
  const fermo = k >= 1 ? (o.dopo || o.posa || {}) : (o.prima || o.posa || {});
  return sta(n, padre, x, y0, z, fermo.ry ?? ry, fermo);
}
// il neonato sdraiato nella culla, a pancia in su con la testa verso −x
function neonato(padre, pos, f) {
  const p = sta('gue_neonato', padre, pos[0], pos[1], pos[2], 0, { faccia: f, scala: 0.85 });
  p.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))); return p;
}
// la luce di un'insegna al neon che si accende: sfarfalla prima di restare accesa
const tremola = (k, t, i = 0) => (k <= 0 ? 0 : k >= 1 ? 1 : k * (M.hash01(Math.floor(t * 24) + i * 13, 7) > 0.35 ? 1 : 0.15));

// ------------------------------------------------------------------ gli oggetti che passano di mano (il microfono, la bomboletta, i dischi, la cartellina, la penna)
const OGG = {};
function oggetti() {
  { const g = new THREE.Group(); const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.09, 14), pbr('#18181C', { rough: 0.35, metal: 0.3, env: 0.5 })); m1.position.y = -0.035; g.add(m1);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.02, 18, 14), pbr('#A8ACB4', { rough: 0.35, metal: 0.8, env: 0.9 })); c.position.y = 0.022; g.add(c); g.traverse((o) => { o.castShadow = true; }); OGG.mic = g; }
  { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.08, 14), pbr('#E8463C', { rough: 0.3, metal: 0.4, env: 0.6 })); g.add(b);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.018, 12), pbr('#F2F2F2', { rough: 0.4 })); t.position.y = 0.048; g.add(t); OGG.spray = g; }
  const mf = L.cd3('MI FIST', { sopra: 'CLUB DOGO', colori: ['#16161A', '#8A1E2A'], seme: 4 });
  OGG.cd = mf.clone(); OGG.cd.scale.setScalar(0.8);
  OGG.pila = new THREE.Group(); for (let i = 0; i < 14; i++) { const c = mf.clone(); c.rotation.set(-PI / 2, 0, (rg(i) - 0.5) * 0.5); c.position.set((rg(i + 3) - 0.5) * 0.01, 0.006 + i * 0.0125, (rg(i + 5) - 0.5) * 0.01); OGG.pila.add(c); }
  { const g = new THREE.Group(); const b = box(0.12, 0.16, 0.008, pbr('#8A6A4A', { rough: 0.6 })); g.add(b); const f = box(0.1, 0.12, 0.002, pbr('#F4F2EC', { rough: 0.9 })); f.position.set(0, -0.01, 0.005); g.add(f);
    const cl = box(0.05, 0.015, 0.012, MT.ferro('#B8BCC4', 0)); cl.position.set(0, 0.075, 0.006); g.add(cl); OGG.cartellina = g; }
  { const g = new THREE.Group(), nero = pbr('#1A1A1E', { rough: 0.45, metal: 0.2, env: 0.4 });
    const arco = new THREE.CatmullRomCurve3([V(-0.12, -0.01, 0), V(-0.108, 0.085, 0), V(-0.062, 0.14, 0), V(0, 0.155, 0), V(0.062, 0.14, 0), V(0.108, 0.085, 0), V(0.12, -0.01, 0)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arco, 40, 0.0075, 8), nero));
    for (const s2 of [-1, 1]) { const pd = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), nero); pd.scale.set(0.45, 1, 1); pd.position.set(s2 * 0.12, -0.012, 0); g.add(pd); }
    const asta = new THREE.CatmullRomCurve3([V(0.124, -0.03, 0.01), V(0.112, -0.07, 0.07), V(0.062, -0.076, 0.112), V(0.026, -0.062, 0.12)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(asta, 24, 0.0042, 6), nero));
    const mc = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), pbr('#2A2A30', { rough: 0.8 })); mc.position.set(0.026, -0.062, 0.12); g.add(mc);
    g.traverse((o) => { o.castShadow = true; }); OGG.cuffia = g; }
  OGG.mic2 = OGG.mic.clone(); OGG.mic3 = OGG.mic.clone(); OGG.mic4 = OGG.mic.clone();
  for (const o of Object.values(OGG)) o.visible = false;
}
// un oggetto nella mano (le dita verso il basso del braccio; dir = dove punta la cima dell'oggetto)
function inMano(o, padre, p, lato, { dir = null, off = 0.0, quat = null } = {}) {
  padre.add(o); o.visible = true; p.g.updateMatrixWorld(true);
  const m = V().setFromMatrixPosition(p.mani[lato].matrixWorld), q = p.mani[lato].getWorldQuaternion(new THREE.Quaternion());
  const giu = V(0, -1, 0).applyQuaternion(q); o.position.copy(m).addScaledVector(giu, 0.032 + off);
  if (quat) o.quaternion.copy(quat); else if (dir) o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); else o.quaternion.identity();
  return o.position;
}
const bocca3 = (p) => { p.g.updateMatrixWorld(true); return p.testa.localToWorld(V(0, -0.45 * p.S.R, 0.95 * p.S.R)); };   // la bocca (per il microfono)

// ------------------------------------------------------------------ i set
const S = {};
let cam = null;
const PANCHE = [[-3.6, -1.6, 0.25], [-5.6, 0.8, 0.9], [6.8, -0.4, -0.8]];
function siedePanca(n, i, dx, o) { const [x, z, ry] = PANCHE[i], lz = -0.04; return siede(n, S.cortile.scene, x + dx * Math.cos(ry) + lz * Math.sin(ry), z - dx * Math.sin(ry) + lz * Math.cos(ry), ry, o, 0.255); }

// ------------------------------------------------------------------ le inquadrature
const SH = [];
const sh = (a, b, set, A, B, ez, prep, o = {}) => SH.push({ a, b, set, A, B: B || A, e: ez || io, prep, o });
const C_ = (p, l, f = 40) => ({ p, l, f });
const v3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const ETA = [];                                                    // l'età e l'anno in alto a sinistra: [t, età | null, anno]

function inquadrature() {
  const sc = (n) => S[n].scene;
  // ================================================================ 1. l'aggancio: il Guercio, l'occhio, il palco, lo stadio, il titolo
  const gB = [1.0, -1.4];                                          // Guè bambino nel cortile
  const occhiGB = V(gB[0], 0.63, gB[1]);
  const bulli = [['bullo1', -0.3, -0.85, 1.97], ['bullo2', -0.65, -1.8, 1.33], ['bullo3', 0.05, -0.45, 2.36]];
  // 1a · «A scuola ti chiamano il Guercio»: i bulli lo indicano e gridano
  sh(0, T0(1), 'cortile', C_([0.85, 0.95, 1.9], [0.25, 0.52, -1.1], 38), C_([0.75, 0.92, 1.6], [0.25, 0.52, -1.1], 38), io, (t) => {
    S.cortile.update(t, {});
    sta('gue_bimbo', sc('cortile'), gB[0], 0, gB[1], -1.05, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate', guarda: [-0.5, 0.15] }), testa: [0.15, 0, 0] });
    const grida = t > e.guercio0 - 0.3;
    for (const [n, x, z, ry] of bulli) sta(n, sc('cortile'), x, 0, z, ry, { faccia: faccia(n, t, { bocca: grida ? 'sorrisone' : 'ghigno' }), guarda: occhiGB,
      mira: { D: { p: V(gB[0], 0.62, gB[1]), forma: 'indice' } } });
    sta('bimba1', sc('cortile'), -1.9, 0, -2.6, 0.9, { faccia: faccia('bimba1', t, { bocca: 'o' }), guarda: occhiGB });
    sta('bimba2', sc('cortile'), -2.3, 0, -2.1, 1.1, { faccia: faccia('bimba2', t, { bocca: 'sorriso' }), guarda: occhiGB });
  }, { post: (ctx, t) => bolla(ctx, 'bullo1', 'GUERCIO!', e.guercio0 - 0.25, T0(1) + 0.1, t, { colore: GIALLO }) });
  // 1b · «Per via del tuo occhio sinistro»: Guè da vicino, il cerchio giallo sull'occhio
  sh(T0(1), T0(2), 'cortile', C_([1.33, 0.66, -0.16], [1.0, 0.6, -1.4], 30), C_([1.27, 0.65, -0.42], [1.0, 0.61, -1.4], 30), io, (t) => {
    S.cortile.update(t, {});
    sta('gue_bimbo', sc('cortile'), gB[0], 0, gB[1], 0.26, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate', guarda: [0.05, 0.2] }), testa: [0.1, 0, 0] });
    sta('bullo1', sc('cortile'), 0.35, 0, -3.3, 0.3, { faccia: faccia('bullo1', t, { bocca: 'sorrisone', occhi: 'felici' }), chino: [0.05 * Math.sin(t * 18), 0] });
    sta('bullo2', sc('cortile'), 1.75, 0, -3.6, -0.3, { faccia: faccia('bullo2', t, { bocca: 'sorrisone', occhi: 'felici' }), chino: [0.05 * Math.sin(t * 17 + 1), 0] });
  }, { dof: 1, post: (ctx, t) => anelloOcchio(ctx, 'gue_bimbo', e.sinistro - 0.15, T0(2) - 0.05, t) });
  // 1c · «Ridono di te. E tu abbassi la testa.»
  sh(T0(2), T0(3), 'cortile', C_([2.15, 0.88, -0.05], [0.45, 0.55, -1.2], 40), C_([2.0, 0.86, -0.25], [0.5, 0.55, -1.25], 40), io, (t) => {
    S.cortile.update(t, {});
    const giu = sm(e.abbassi - 0.2, e.abbassi + 0.45, t);
    sta('gue_bimbo', sc('cortile'), gB[0], 0, gB[1], -1.05 + 1.35 * giu, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate', guarda: [0, 0.2 + 0.6 * giu] }), testa: [0.5 * giu, 0, 0], chino: [0.12 * giu, 0] });
    for (const [n, x, z, ry] of bulli) { const r = Math.sin(t * 19 + x * 5);
      sta(n, sc('cortile'), x, 0.008 * Math.abs(r), z, ry, { faccia: faccia(n, t, { bocca: 'sorrisone', occhi: 'felici' }), chino: [0.08 + 0.05 * r, 0], testa: [-0.2, 0, 0.1 * r],
        braccia: { S: { gomito: [0.05, -0.05, 0.08], mano: [-0.02, -0.11, 0.11], forma: 'pugno' } }, mira: { D: { p: V(gB[0], 0.6, gB[1]), forma: 'indice' } } }); }
    sta('bimba1', sc('cortile'), -1.9, 0, -2.6, 0.9, { faccia: faccia('bimba1', t, { bocca: 'sorrisone', occhi: 'felici' }), braccia: { S: { gomito: [0.03, -0.02, 0.1], mano: [-0.03, 0.12, 0.09], forma: 'aperta' } } });
    sta('bimba2', sc('cortile'), -2.3, 0, -2.1, 1.1, { faccia: faccia('bimba2', t, { bocca: 'sorrisone', occhi: 'felici' }) });
  });
  // 1d · «Ma quel soprannome, un giorno, diventerà il tuo nome»: il palco buio, sullo schermo «IL GUERCIO» che diventa «GUÈ»
  sh(T0(3), T0(4), 'palco', C_([0.55, 1.35, 4.4], [0, 1.2, -1.4], 34), C_([0.25, 1.28, 3.3], [0, 1.2, -1.4], 34), io, (t) => {
    const k = sm(e.nome3 - 0.15, e.nome3 + 0.2, t);
    S.palco.update(t, { scritta: k > 0.5 ? 'GUÈ' : 'IL GUERCIO', colore: GIALLO, fari: 0.1 + 0.9 * k, segui: 0.45, folla: 1, salta: 0, mic: 1, telefoni: 0.18 });
    const g = sta('gue_oggi', sc('palco'), 0, 0.5, -1.62, 0, { faccia: faccia('gue_oggi', t, { bocca: 'piatta', guarda: [0, -0.1] }), testa: [-0.08, 0, 0],
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.22], forma: 'presa', giro: -1.4 } } });
  }, { bianco: (t) => 0.45 * Math.max(0, 1 - Math.abs(t - e.nome3) / 0.22), espo: 1.0 });
  // 1e · «E lo conoscerà tutta Italia»: lo stadio pieno dall'alto, le luci dei telefoni
  sh(T0(4), T0(5), 'stadio', C_([30, 22, 22], [-22, 4, 0], 50), C_([24, 17, 16], [-24, 4, 0], 48), io, (t) => { S.stadio.update(t, { telefoni: 1 }); });
  // 1f · il titolo: il cortile al tramonto, Guè bambino da solo sulla panchina, la camera si allontana
  sh(T0(5), T0(6), 'cortile', C_([-2.95, 0.62, -0.45], [-3.6, 0.42, -1.62], 36), C_([-1.3, 1.3, 2.9], [-3.4, 0.6, -1.6], 40), svelto, (t) => {
    S.cortile.update(t, { modo: 'tramonto' });
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', guarda: [0, 0.45] }), testa: [0.3, 0, 0],
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] } } });
  }, { dof: 0.6 });

  // ================================================================ 2. la nascita: Milano a Natale, la nursery, il papà, la palpebra
  ETA.push([T0(6), 'NASCITA', 1980]);
  sh(T0(6), T0(8), 'milano', C_([1.9, 1.35, 5.0], [0.0, 2.3, -12], 46), C_([1.1, 2.0, -3.0], [0, 4.1, -29], 38), io, (t) => {
    S.milano.update(t, { natale: true, neve: true, finestra: sm(R(6) + 0.3, R(6) + 1.1, t) });
    cammina('gente_a', sc('milano'), [-4.0, -1.0], [-4.2, -9.5], T0(6), T0(8), t, { posa: { faccia: faccia('gente_a', t, {}) } });
    cammina('passante', sc('milano'), [4.3, -12.0], [4.0, -3.0], T0(6), T0(8), t, { posa: { faccia: faccia('passante', t, {}) } });
  }, { post: (ctx, t) => D.dato(ctx, t, e.d25 - 0.1, T0(8) - 0.05, { etichetta: 'NATALE', numero: '25 DICEMBRE', unita: '1980' }) });
  const culla = [0.16, 0.605, -0.5];
  sh(T0(8), T0(9), 'ospedale', C_([0.62, 1.08, 0.62], [0.0, 0.58, -0.5], 40), C_([0.5, 1.0, 0.38], [0.0, 0.58, -0.5], 40), io, (t) => {
    S.ospedale.update(t);
    neonato(sc('ospedale'), culla, faccia('gue_neonato', t, { occhi: (t % 3) < 1.1 ? 'chiusi' : 'neonato' }));
  }, { dof: 1, post: (ctx, t) => pill(ctx, 'gue_neonato', t > e.fini - 0.05 ? 'COSIMO FINI' : 'COSIMO', e.cosimo - 0.15, T0(9), t) });
  sh(T0(9), T0(10), 'studiolo', C_([-0.6, 1.25, 0.35], [0.15, 0.6, -0.9], 42), C_([-0.45, 1.18, 0.2], [0.15, 0.6, -0.9], 42), io, (t) => {
    S.studiolo.update(t, { lampada: 1, giorno: false });
    const bat = (s) => 0.014 * Math.max(0, Math.sin(t * 22 + s));
    siede('papa', sc('studiolo'), 0.2, -1.0, 0, { faccia: faccia('papa', t, { bocca: 'piatta', guarda: [0, 0.6] }), testa: [0.25, 0, 0],
      mira: { S: { p: V(0.05, 0.5 + bat(0), -0.74) }, D: { p: V(0.2, 0.5 + bat(2), -0.74) } } }, 0.258);
  }, { dof: 1, post: (ctx, t) => pill(ctx, 'papa', t > e.giornalista - 0.1 ? 'MARCO, GIORNALISTA' : 'MARCO', e.marco - 0.15, T0(10), t) });
  // la palpebra: il neonato da vicino (occhi da bambino, la palpebra sinistra più bassa) e il cerchio
  sh(T0(10), T0(11), 'ospedale', C_([0.08, 1.06, -0.5], [-0.1, 0.66, -0.5], 32), C_([0.05, 1.0, -0.5], [-0.1, 0.66, -0.5], 30), io, (t) => {
    S.ospedale.update(t);
    neonato(sc('ospedale'), culla, faccia('gue_neonato', t, { occhi: 'mii', occhiR: 40, palpebra: { D: 0.46 }, bocca: 'piatta', iride: '#3A2418',
      ...(window.__copertinaNeonato || {}) }));                                          // la copertina (prova_cam.mjs, job con win): la faccia del neonato
  }, { dof: 1, post: (ctx, t) => anelloOcchio(ctx, 'gue_neonato', e.palpebra - 0.1, T0(11) - 0.05, t) });
  sh(T0(11), T0(12), 'ospedale', C_([1.55, 1.05, 1.5], [0.2, 0.6, -0.6], 42), C_([1.35, 1.0, 1.2], [0.2, 0.6, -0.6], 42), io, (t) => {
    S.ospedale.update(t);
    neonato(sc('ospedale'), culla, faccia('gue_neonato', t, { occhi: 'neonato' }));
    const d = sta('dottore', sc('ospedale'), 0.72, 0, -0.78, -1.3, { faccia: faccia('dottore', t, { bocca: parla(t, e.blefaro - 0.4, e.blefaro + 0.9) }), guarda: V(-0.1, 0.6, -0.5),
      braccia: { S: { gomito: [0.04, -0.07, 0.1], mano: [-0.02, -0.07, 0.2], forma: 'presa', giro: 1.3 } }, mira: { D: { p: V(0.15, 0.68, -0.55), forma: 'indice' } } });
    inMano(OGG.cartellina, sc('ospedale'), d, 'S', { quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9, -1.3, 0)) });
  }, { dof: 1, post: (ctx, t) => D.dato(ctx, t, e.blefaro - 0.25, T0(12) - 0.05, { etichetta: 'I MEDICI LA CHIAMANO', numero: 'BLEFAROPTOSI' }) });
  sh(T0(12), T0(13), 'cortile', C_([0.95, 1.0, 2.0], [0.0, 0.5, -1.45], 42), C_([0.8, 0.98, 1.7], [0.0, 0.5, -1.45], 42), io, (t) => {
    S.cortile.update(t, {});
    const gruppo = V(-1.15, 0.6, -1.85);
    sta('bullo1', sc('cortile'), -1.35, 0, -1.65, 2.3, { faccia: faccia('bullo1', t, { bocca: 'ghigno', guarda: [0.5, 0] }), guarda: V(-0.95, 0.6, -2.05),
      braccia: { D: { gomito: [0.05, -0.02, 0.1], mano: [-0.03, 0.12, 0.08], forma: 'aperta' } } });
    sta('bullo2', sc('cortile'), -0.9, 0, -2.1, -0.7, { faccia: faccia('bullo2', t, { bocca: 'sorrisone' }), guarda: V(-1.35, 0.6, -1.65) });
    sta('bullo3', sc('cortile'), -1.55, 0, -2.25, 0.6, { faccia: faccia('bullo3', t, { bocca: 'ghigno' }), guarda: gruppo });
    sta('bimba1', sc('cortile'), -0.75, 0, -1.45, -1.9, { faccia: faccia('bimba1', t, { bocca: 'o' }), guarda: gruppo });
    sta('gue_bimbo', sc('cortile'), 1.35, 0, -0.9, -1.15, { faccia: faccia('gue_bimbo', t, { bocca: 'piatta', sopracciglia: 'preoccupate' }), guarda: gruppo });
  }, { post: (ctx, t) => bolla(ctx, 'bullo2', 'PSST… PSST…', R(12) + 0.3, T0(13), t, { dim: 42 }) });

  // ================================================================ 3. il bullismo, lo specchio, la scelta
  ETA.push([T0(13), 10, "ANNI '90"]);
  sh(T0(13), T0(14), 'cortile', C_([-4.15, 0.75, 0.4], [-3.45, 0.45, -1.6], 38), C_([-4.0, 0.72, 0.2], [-3.45, 0.45, -1.6], 38), io, (t) => {
    const rb = Math.abs(Math.sin(t * 5));
    S.cortile.update(t, { palla: [-2.0 + 0.15 * Math.sin(t * 1.3), 0.07 + 0.3 * rb, -4.4] });
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'piatta', guarda: [0.4, 0.5] }), testa: [0.3, 0.25, 0],
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] } } });
    sta('bullo2', sc('cortile'), -2.2, 0, -4.6, 2.6, { faccia: faccia('bullo2', t, { bocca: 'sorriso' }), braccia: { D: { gomito: [0.05, -0.06, 0.1], mano: [0.06, -0.1 + 0.05 * rb, 0.17], forma: 'aperta' } } });
    sta('bullo3', sc('cortile'), -1.3, 0, -5.0, -2.4, { faccia: faccia('bullo3', t, { bocca: 'aperta' }), guarda: V(-2.0, 0.3, -4.4) });
  }, { dof: 1 });
  const arrivo = [['bullo1', [-1.0, 0.7], [-3.0, -0.75]], ['bullo2', [-0.5, -0.3], [-2.75, -1.45]], ['bullo3', [-1.2, -2.6], [-2.8, -2.2]]];
  const occhiPanca = V(-3.6, 0.62, -1.64);
  sh(T0(14), T0(15), 'cortile', C_([-4.45, 1.05, 1.0], [-3.1, 0.5, -1.4], 44), C_([-4.3, 1.0, 0.75], [-3.15, 0.5, -1.45], 44), io, (t) => {
    S.cortile.update(t, {});
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate' }), guarda: V(-2.4, 0.6, -0.6),
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] } } });
    for (const [n, a, b] of arrivo) cammina(n, sc('cortile'), a, b, T0(14) + 0.1, e.mira - 0.15, t, { posa: { faccia: faccia(n, t, { bocca: 'ghigno' }) },
      dopo: { faccia: faccia(n, t, { bocca: 'sorrisone' }), guarda: occhiPanca, ry: Math.atan2(-3.6 - b[0], -1.64 - b[1]), mira: { D: { p: V(-3.6, 0.6, -1.64), forma: 'indice' } } } });
  }, { post: (ctx, t) => { bolla(ctx, 'bullo1', 'GUERCIO!', e.mira - 0.1, T0(15), t, { colore: GIALLO }); bolla(ctx, 'bullo3', 'AH AH AH!', e.mira + 0.45, T0(15), t, { dim: 40 }); } });
  sh(T0(15), T0(16), 'cortile', C_([-4.6, 2.2, 0.7], [-3.2, 0.4, -1.45], 42), C_([-4.4, 2.0, 0.4], [-3.25, 0.4, -1.5], 42), io, (t) => {
    S.cortile.update(t, { modo: 'tramonto' });
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate', occhi: 'chiusi' }), testa: [0.45, 0, 0], chino: [0.15, 0],
      braccia: { S: { gomito: [0.04, -0.02, 0.1], mano: [-0.02, 0.1, 0.1], forma: 'aperta' }, D: { gomito: [0.04, -0.02, 0.1], mano: [-0.02, 0.1, 0.1], forma: 'aperta' } } });
    for (const [n, a, b] of arrivo) { const r = Math.sin(t * 18 + b[0] * 7);
      sta(n, sc('cortile'), b[0], 0, b[1], Math.atan2(-3.6 - b[0], -1.64 - b[1]), { faccia: faccia(n, t, { bocca: 'sorrisone', occhi: 'felici' }), chino: [0.06 + 0.05 * r, 0],
        mira: { D: { p: V(-3.6, 0.6, -1.64), forma: 'indice' } } }); }
  }, { espo: 1.3, post: (ctx, t) => { D.scritta(ctx, 'BULLISMO', W / 2, H * 0.2, sm(e.bullismo - 0.1, e.bullismo + 0.2, t) * (1 - sm(T0(16) - 0.3, T0(16), t)), { dim: 130, colore: '#FF5A4A' });
    D.dato(ctx, t, e.anni15 - 0.3, T0(16), { etichetta: 'DURA', numero: 'ANNI' }); } });
  // lo specchio: la camera è lo specchio. Guè bambino si tocca l'occhio, un lampo, e diventa grande
  const SPX = 1.15, SPZ = -1.4;
  ETA.push([e.grande - 0.05, null, 0]);                          // nello specchio Guè è già grande: l'età dei '90 non vale più
  const occhioSp = (h) => V(SPX + 0.105, h, SPZ - 0.03);
  sh(T0(16), T0(17), 'cameretta', null, null, io, (t) => {
    S.cameretta.update(t, { modo: 'giorno' });
    const grande = t > e.grande - 0.05, n = grande ? 'gue_adulto' : 'gue_bimbo', h = grande ? 0.86 : 0.62;
    const giu = grande ? sm(T0(17) - 1.0, T0(17) - 0.4, t) : 0;
    sta(n, sc('cameretta'), SPX, 0, SPZ, PI / 2, { faccia: faccia(n, t, { bocca: grande ? 'piatta' : 'triste', sopracciglia: grande ? 'grosse' : 'preoccupate', guarda: [0, 0] }),
      mira: giu < 0.5 ? { D: { p: occhioSp(h - 0.03), forma: 'indice', giro: -0.4 } } : null });
  }, { camF: (t) => { const g = t > e.grande - 0.05, k = clamp((t - T0(16)) / (T0(17) - T0(16))); return { p: [1.9, g ? 0.86 : 0.62, -1.4], l: [0.4, g ? 0.8 : 0.56, -1.42], f: 48 - 4 * k }; }, fill: 2.4,
    specchio: true, bianco: (t) => Math.max(0, 1 - Math.abs(t - e.grande) / 0.3), dof: 1 });
  sh(T0(17), T0(18), 'cameretta', C_([1.9, 0.86, -1.4], [0.4, 0.8, -1.42], 44), C_([1.9, 0.86, -1.4], [0.4, 0.81, -1.42], 40), io, (t) => {
    S.cameretta.update(t, { modo: 'giorno' });
    const no = sm(R(17) + 1.2, R(17) + 1.5, t) * (1 - sm(e.scelta - 0.4, e.scelta, t)), ride = sm(e.scelta - 0.3, e.scelta + 0.2, t);
    sta('gue_adulto', sc('cameretta'), SPX, 0, SPZ, PI / 2, { faccia: faccia('gue_adulto', t, { bocca: ride > 0.5 ? 'sorriso' : 'piatta', sopracciglia: 'grosse' }),
      testa: [0, 0.32 * no * Math.sin((t - R(17)) * 10), 0] });
  }, { specchio: true, dof: 1, fill: 2.4 });
  sh(T0(18), T0(19), 'cameretta', C_([1.9, 0.86, -1.4], [0.4, 0.81, -1.42], 40), C_([1.9, 0.87, -1.4], [0.4, 0.85, -1.41], 26), svelto, (t) => {
    S.cameretta.update(t, { modo: 'giorno' });
    sta('gue_adulto', sc('cameretta'), SPX, 0, SPZ, PI / 2, { faccia: faccia('gue_adulto', t, { bocca: 'mezzo', sopracciglia: 'grosse' }), testa: [-0.05, 0, 0.06] });
  }, { specchio: true, dof: 1, fill: 2.4, post: (ctx, t) => D.scritta(ctx, '?', W * 0.75, H * 0.3, sm(R(18) + 0.3, R(18) + 0.6, t) * (1 - sm(T0(19) - 0.3, T0(19), t)), { dim: 260, colore: GIALLO }) });

  // ================================================================ 4. le superiori: Dargen, le prime rime, il Guercio diventa un nome
  ETA.push([T0(19), 16, 1997]);
  const banco = (k, r) => [-1.6 + k * 1.5, -1.0 + r * 1.2];
  const SEDUTO_AULA = 0.267;
  const studenti = (t, gG = true) => {
    siede('dargen_ragazzo', sc('aula'), -0.1, -0.75, PI, { faccia: faccia('dargen_ragazzo', t, { bocca: 'mezzo' }), testa: [0.35, 0, 0],
      mira: { D: { p: V(-0.08 + 0.03 * Math.sin(t * 8), 0.45, -1.0 + 0.01 * Math.sin(t * 13)), forma: 'presa', giro: 0.4 } } }, SEDUTO_AULA);
    if (gG) siede('gue_ragazzo', sc('aula'), 1.4, -0.75, PI, { faccia: faccia('gue_ragazzo', t, { bocca: 'piatta' }), guarda: V(-0.1, 0.45, -1.0),
      braccia: { S: { gomito: [0.03, -0.06, 0.1], mano: [0.0, -0.08, 0.2] }, D: { gomito: [0.03, -0.06, 0.1], mano: [0.0, -0.08, 0.2] } } }, SEDUTO_AULA);
    siede('compagno1', sc('aula'), -1.6, -0.62, PI, { faccia: faccia('compagno1', t, {}), testa: [0.2, 0, 0] }, SEDUTO_AULA);
    siede('compagno2', sc('aula'), -1.6, 0.58, PI, { faccia: faccia('compagno2', t, {}), testa: [0.15, 0.2, 0] }, SEDUTO_AULA);
    siede('compagna', sc('aula'), -0.1, 0.58, PI, { faccia: faccia('compagna', t, { bocca: 'sorriso' }), testa: [0.1, -0.2, 0] }, SEDUTO_AULA);
    siede('amico1', sc('aula'), 1.4, 0.58, PI, { faccia: faccia('amico1', t, {}), testa: [0.2, 0.1, 0] }, SEDUTO_AULA);
  };
  sh(T0(19), T0(20), 'aula', C_([2.7, 1.35, -2.55], [-0.2, 0.42, 0.1], 52), C_([2.5, 1.3, -2.4], [-0.2, 0.42, 0.1], 52), io, (t) => { S.aula.update(t); studenti(t); }, { dof: 0.6 });
  sh(T0(20), T0(21), 'aula', C_([0.65, 0.92, -2.35], [0.65, 0.5, -0.8], 44), C_([0.62, 0.9, -2.2], [0.65, 0.5, -0.8], 44), io, (t) => { S.aula.update(t); studenti(t); },
    { dof: 1, post: (ctx, t) => pill(ctx, 'dargen_ragazzo', "DARGEN D'AMICO", e.dargen - 0.15, T0(21), t) });
  // il parchetto: Guè rappa sulla base dello stereo, Dargen gli tiene il tempo
  const rappa = (t, v = 1) => { const a = Math.sin(t * 6.5 * v), b2 = Math.sin(t * 3.2 * v + 1);
    return { S: { gomito: [0.06, -0.04 + 0.03 * b2, 0.1], mano: [0.04, 0.02 + 0.06 * b2, 0.2], forma: 'aperta' }, D: { gomito: [0.07, 0.0 + 0.04 * a, 0.1], mano: [0.08, 0.08 + 0.07 * a, 0.18], forma: 'indice' } }; };
  sh(T0(21), T0(22), 'parco', C_([1.0, 0.95, 2.4], [0.2, 0.58, -0.8], 42), C_([0.85, 0.92, 2.1], [0.2, 0.58, -0.8], 42), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 0, kFame: 0, basso: 1 });
    sta('gue_ragazzo', sc('parco'), -0.25, 0.012 * Math.abs(Math.sin(t * PI * 3)), -0.15, 0.45, { faccia: faccia('gue_ragazzo', t, { bocca: bocca(t, 'aperta', 'mezzo') }), braccia: rappa(t), testa: [0.05 * Math.sin(t * PI * 3), 0, 0] });
    sta('dargen_ragazzo', sc('parco'), 0.75, 0, -0.95, -0.4, { faccia: faccia('dargen_ragazzo', t, { bocca: 'mezzo' }), testa: [0.12 * Math.max(0, Math.sin(t * PI * 3)), -0.3, 0],
      braccia: { S: { gomito: [0.02, -0.08, 0.06], mano: [-0.06, -0.12, 0.12] }, D: { gomito: [0.02, -0.08, 0.06], mano: [-0.06, -0.12, 0.12] } } });
  }, { dof: 0.8 });
  sh(T0(22), T0(23), 'parco', C_([0.15, 0.92, 1.25], [-0.28, 0.78, -0.15], 36), C_([0.06, 0.9, 1.0], [-0.28, 0.79, -0.15], 36), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 0, kFame: 0, basso: 1 });
    const su = sm(e.microfono - 0.4, e.microfono, t);
    const g = sta('gue_ragazzo', sc('parco'), -0.28, 0, -0.15, 0.3, { faccia: faccia('gue_ragazzo', t, { bocca: su > 0.5 ? bocca(t, 'aperta', 'mezzo') : 'piatta', guarda: [0, -0.1] }),
      braccia: { D: { gomito: [0.06, lerp(-0.1, -0.02, su), lerp(0.04, 0.12, su)], mano: [lerp(0.03, -0.03, su), lerp(-0.2, 0.12, su), lerp(0.05, 0.13, su)], forma: 'presa', giro: -1.2 } } });
    inMano(OGG.mic, sc('parco'), g, 'D', { dir: bocca3(g).sub(V().setFromMatrixPosition(g.mani.D.matrixWorld)) });
  }, { dof: 1, post: (ctx, t) => bolla(ctx, 'gue_ragazzo', 'GUERCIO!', e.soprannome22 - 0.1, T0(23), t, { pensiero: true, colore: '#FFE8E0', dim: 46 }) });
  sh(T0(23), T0(24), 'parco', C_([-1.3, 0.9, 1.6], [-1.6, 0.85, -1.9], 40), C_([-1.4, 0.88, 1.3], [-1.6, 0.86, -1.9], 40), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: sm(R(23) - 0.4, e.guercio23 + 0.6, t), kFame: 0 });
    sta('gue_ragazzo', sc('parco'), -1.6, 0, -1.25, 0, { faccia: faccia('gue_ragazzo', t, { bocca: 'mezzo', sopracciglia: 'su' }), testa: [-0.08, 0, 0],
      braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1], forma: 'pugno' }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11], forma: 'pugno' } } });
  }, { dof: 0.5 });
  sh(T0(24), T0(25), 'parco', C_([-1.25, 0.32, 1.0], [-1.55, 0.95, -1.4], 46), C_([-1.3, 0.34, 0.8], [-1.55, 0.97, -1.4], 46), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 1, kFame: 0 });
    const s1 = Math.abs(Math.sin(t * 6));
    sta('gue_ragazzo', sc('parco'), -1.6, 0.01 * s1, -1.25, 0, { faccia: faccia('gue_ragazzo', t, { bocca: 'sorrisone' }), braccia: { S: { gomito: [0.06, 0.06, 0.02], mano: [0.07, 0.24, 0.03], forma: 'pugno' }, D: { gomito: [0.06, 0.06, 0.02], mano: [0.07, 0.24, 0.03], forma: 'pugno' } } });
    for (const [n, x, z, ry, f] of [['dargen_ragazzo', -2.3, -1.0, 0.5, 0], ['amico1', -0.85, -0.95, -0.55, 1], ['amico2', -1.15, -1.75, -0.2, 2]]) {
      const s2 = Math.abs(Math.sin(t * 6 + f));
      sta(n, sc('parco'), x, 0.015 * s2, z, ry, { faccia: faccia(n, t, { bocca: 'sorrisone', occhi: 'felici' }), braccia: { D: { gomito: [0.06, 0.04, 0.03], mano: [0.07, 0.2 + 0.04 * s2, 0.04], forma: 'pugno' } } }); }
  }, { dof: 0.4 });

  // ================================================================ 5. Jake, le Sacre Scuole, il gruppo che si scioglie, Dargen a Sanremo
  ETA.push([T0(25), 18, 1999]);
  const notteParco = (t, kf) => S.parco.update(t, { modo: 'notte', kGuercio: 1, kFame: kf });
  sh(T0(25), T0(26), 'parco', C_([1.05, 0.95, 1.25], [2.45, 0.8, -1.9], 40), C_([1.25, 0.95, 0.95], [2.5, 0.8, -1.9], 40), io, (t) => {
    const kf = sm(e.writer - 0.3, e.fame + 0.5, t); notteParco(t, kf);
    const sx = 1.75 + 2.0 * clamp(kf * 1.05) + 0.05 * Math.sin(t * 9);
    const j = sta('jake_ragazzo', sc('parco'), 2.6, 0, -1.55, PI, { faccia: faccia('jake_ragazzo', t, { bocca: 'piatta' }), guarda: V(sx, 0.85, -2.1),
      mira: { D: { p: V(sx, 0.82 + 0.06 * Math.sin(t * 7), -2.0), forma: 'presa', giro: -1.6 } } });
    inMano(OGG.spray, sc('parco'), j, 'D', { dir: V(0, 0.3, -1) });
  }, { espo: 1.25, fill: 2.6, dof: 0.6 });
  sh(T0(26), T0(27), 'parco', C_([2.15, 0.92, 0.25], [2.55, 0.85, -1.5], 38), C_([2.2, 0.9, 0.1], [2.55, 0.85, -1.5], 38), io, (t) => {
    notteParco(t, 1);
    const gira = sm(T0(26), T0(26) + 0.6, t);
    const j = sta('jake_ragazzo', sc('parco'), 2.6, 0, -1.55, lerp(PI, 0.25, gira), { faccia: faccia('jake_ragazzo', t, { bocca: gira > 0.5 ? 'sorrisone' : 'piatta' }),
      braccia: { D: { gomito: [0.05, -0.06, 0.08], mano: [0.02, 0.06, 0.14], forma: 'presa', giro: -1.4 } } });
    inMano(OGG.spray, sc('parco'), j, 'D', { dir: V(0, 1, 0) });
  }, { espo: 1.25, fill: 2.6, dof: 1, post: (ctx, t) => pill(ctx, 'jake_ragazzo', 'JAKE LA FURIA', e.jake - 0.2, T0(27), t) });
  const tre = (t, posa = {}) => {
    sta('dargen_ragazzo', sc('parco'), -1.15, 0, -1.35, 0.1, { faccia: faccia('dargen_ragazzo', t, { bocca: 'mezzo' }), braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } }, ...(posa.dargen_ragazzo || {}) });
    sta('gue_ragazzo', sc('parco'), -0.35, 0, -1.3, 0, { faccia: faccia('gue_ragazzo', t, { bocca: 'mezzo' }), braccia: { D: { gomito: [0.06, 0.05, 0.06], mano: [0.08, 0.2, 0.08], forma: 'indice' } }, ...(posa.gue_ragazzo || {}) });
    sta('jake_ragazzo', sc('parco'), 0.45, 0, -1.35, -0.1, { faccia: faccia('jake_ragazzo', t, { bocca: 'sorrisone' }), braccia: { S: { gomito: [0.04, -0.12, 0.02], mano: [0.08, -0.2, 0.0], forma: 'pugno' } }, ...(posa.jake_ragazzo || {}) });
  };
  sh(T0(27), T0(28), 'parco', C_([-0.35, 0.85, 1.75], [-0.35, 0.72, -1.5], 44), C_([-0.35, 0.82, 1.4], [-0.35, 0.73, -1.5], 44), io, (t) => { notteParco(t, 1); tre(t); },
    { espo: 1.25, fill: 2.6, dof: 0.5, post: (ctx, t) => D.scritta(ctx, 'SACRE SCUOLE', W / 2, H * 0.17, sm(e.sacre - 0.15, e.sacre + 0.25, t) * (1 - sm(T0(28) - 0.3, T0(28), t)), { dim: 110, colore: GIALLO }) });
  sh(T0(28), T0(29), 'parco', C_([0.6, 0.85, 1.55], [0.55, 0.72, -1.5], 44), C_([0.55, 0.84, 1.35], [0.55, 0.72, -1.5], 44), io, (t) => { notteParco(t, 1); tre(t); },
    { espo: 1.25, fill: 2.6, dof: 0.5, post: (ctx, t) => D.cdPop(ctx, t, e.disco28 - 0.2, T0(29) + 0.1, "3 MC'S AL CUBO", { sopra: 'SACRE SCUOLE', colori: ['#2A1E3A', '#6A3A8A'], seme: 2 }) });
  sh(T0(29), T0(30), 'parco', C_([-0.25, 0.9, 1.35], [-0.25, 0.7, -1.2], 42), C_([-0.25, 0.88, 1.2], [-0.25, 0.7, -1.2], 42), io, (t) => {
    notteParco(t, 1);
    const g1 = Math.sin(t * 8), g2 = Math.sin(t * 7 + 2);
    sta('dargen_ragazzo', sc('parco'), -0.78, 0, -1.0, PI / 2, { faccia: faccia('dargen_ragazzo', t, { bocca: bocca(t, 'urlo', 'aperta'), sopracciglia: 'giu' }), chino: [0.08, 0],
      braccia: { D: { gomito: [0.08, -0.02, 0.1], mano: [0.1, 0.05 + 0.05 * g1, 0.18], forma: 'indice' } } });
    sta('jake_ragazzo', sc('parco'), 0.25, 0, -1.0, -PI / 2, { faccia: faccia('jake_ragazzo', t + 0.3, { bocca: bocca(t + 0.05, 'urlo', 'aperta'), sopracciglia: 'giu' }), chino: [0.08, 0],
      braccia: { S: { gomito: [0.08, -0.02, 0.1], mano: [0.12, 0.02 + 0.05 * g2, 0.16], forma: 'aperta' }, D: { gomito: [0.08, -0.02, 0.1], mano: [0.12, 0.0 - 0.04 * g2, 0.16], forma: 'aperta' } } });
    sta('gue_ragazzo', sc('parco'), -0.25, 0, -1.65, 0, { faccia: faccia('gue_ragazzo', t, { bocca: 'triste', sopracciglia: 'preoccupate' }), guarda: V(-0.78 + 1.0 * (Math.sin(t * 1.5) > 0 ? 1 : 0), 0.85, -1.0) });
  }, { espo: 1.25, fill: 2.6, dof: 0.6, post: (ctx, t) => { bolla(ctx, 'dargen_ragazzo', '!!', R(29), T0(30), t, { dim: 44 }); bolla(ctx, 'jake_ragazzo', '!!', R(29) + 0.5, T0(30), t, { dim: 44 }); } });
  sh(T0(30), T0(31), 'parco', C_([0.7, 0.95, 1.7], [-1.0, 0.65, -0.9], 46), C_([0.6, 0.95, 1.6], [-1.3, 0.65, -0.8], 46), io, (t) => {
    notteParco(t, 1);
    const d = cammina('dargen_ragazzo', sc('parco'), [-0.78, -1.0], [-3.9, 0.7], R(30) + 0.1, T0(31) + 0.3, t, { posa: { faccia: faccia('dargen_ragazzo', t, { bocca: 'piatta', sopracciglia: 'giu' }) } });
    const dov = V(d.g.position.x, 0.85, d.g.position.z);
    sta('gue_ragazzo', sc('parco'), -0.25, 0, -1.65, 0, { faccia: faccia('gue_ragazzo', t, { bocca: 'triste', sopracciglia: 'preoccupate' }), guarda: dov });
    sta('jake_ragazzo', sc('parco'), 0.25, 0, -1.0, -0.8, { faccia: faccia('jake_ragazzo', t, { bocca: 'piatta', sopracciglia: 'giu' }), guarda: dov,
      braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } } });
  }, { espo: 1.25, fill: 2.6, dof: 0.5 });
  ETA.push([e.a2001 - 0.2, 20, 2001]);
  ETA.push([T0(31), null, 2022]);                                  // Sanremo, vent'anni dopo: l'età di Guè non c'entra
  sh(T0(31), T0(32), 'teatro', C_([0.45, 1.3, 2.8], [0, 1.15, -1.6], 30), C_([0.3, 1.25, 2.2], [0, 1.15, -1.6], 30), io, (t) => {
    S.teatro.update(t, { fischi: 0 });
    const d = sta('dargen', sc('teatro'), 0, 0.6, -1.6, 0, { faccia: faccia('dargen', t, { bocca: t > e.balla - 0.6 ? bocca(t, 'aperta', 'sorriso') : 'sorriso' }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.05, 0.2], forma: 'presa', giro: -1.4 }, S: { gomito: [0.08, -0.02, 0.06], mano: [0.16, 0.06 + 0.03 * Math.sin(t * 3), 0.06], forma: 'aperta' } } });
    inMano(OGG.mic, sc('teatro'), d, 'D', { dir: bocca3(d).sub(V().setFromMatrixPosition(d.mani.D.matrixWorld)) });
  }, { post: (ctx, t) => { D.dato(ctx, t, e.sanremo - 0.6, T0(32) - 0.05, { etichetta: "VENT'ANNI DOPO", numero: 'SANREMO' });
    D.scritta(ctx, '«DOVE SI BALLA»', W / 2, H * 0.16, sm(e.balla - 0.15, e.balla + 0.25, t) * (1 - sm(T0(32) - 0.3, T0(32), t)), { dim: 90, colore: '#FFFFFF', glow: 'rgba(255,120,200,0.9)' }); } });

  // ================================================================ 6. Tu e Jake, Don Joe, il Club Dogo, il cane, Lucky Luciano
  ETA.push([T0(32), 21, 2002]);
  sh(T0(32), T0(33), 'milano', C_([-3.6, 0.85, -1.8], [-4.0, 0.72, -8.0], 40), C_([-3.62, 0.85, -2.2], [-4.0, 0.72, -8.0], 40), io, (t) => {
    S.milano.update(t, { natale: false, neve: false, vetrine: 0.5 });
    const ch = (n, x, z0) => cammina(n, sc('milano'), [x, z0], [x, z0 + 5.0], T0(32) - 0.4, T0(33) + 0.5, t, { posa: { faccia: faccia(n, t, { bocca: n === 'jake_ragazzo' ? bocca(t * 0.5, 'aperta', 'sorriso') : 'mezzo' }) } });
    ch('gue_giovane', -4.35, -9.4); ch('jake_ragazzo', -3.85, -9.7);
  }, { espo: 1.2, dof: 0.6 });
  const studioTre = (t, o = {}) => {
    const bat = (s) => 0.012 * Math.max(0, Math.sin(t * 16 + s));
    sta('donjoe', sc('studio'), -1.25, 0, -1.0, 0, { faccia: faccia('donjoe', t, { bocca: 'piatta', guarda: [0, 0.6] }), testa: [0.3 + 0.08 * Math.max(0, Math.sin(t * PI * 3)), 0, 0],
      mira: { S: { p: V(-1.32, 0.52 + bat(0), -0.68) }, D: { p: V(-1.18, 0.52 + bat(1.7), -0.66) } }, ...(o.donjoe || {}) });
    sta(o.gue || 'gue_giovane', sc('studio'), -0.3, 0, -1.05, -0.15, { faccia: faccia(o.gue || 'gue_giovane', t, { bocca: 'mezzo' }), testa: [0.1 * Math.max(0, Math.sin(t * PI * 3)), 0, 0], ...(o.g || {}) });
    sta(o.jake || 'jake_ragazzo', sc('studio'), 0.35, 0, -1.1, -0.35, { faccia: faccia(o.jake || 'jake_ragazzo', t, { bocca: 'sorriso' }), testa: [0.1 * Math.max(0, Math.sin(t * PI * 3 + 1)), 0, 0],
      braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } }, ...(o.j || {}) });
  };
  sh(T0(33), T0(34), 'studio', C_([-0.3, 0.95, 1.25], [-0.85, 0.62, -0.85], 42), C_([-0.4, 0.92, 1.05], [-0.85, 0.62, -0.85], 42), io, (t) => {
    S.studio.update(t, { neonK: 0 }); studioTre(t);
  }, { dof: 1, post: (ctx, t) => pill(ctx, 'donjoe', 'DON JOE', e.donjoe - 0.15, T0(34), t) });
  sh(T0(34), T0(35), 'studio', C_([-0.7, 0.95, 2.15], [-0.6, 1.15, -2.0], 46), C_([-0.65, 0.98, 1.85], [-0.6, 1.2, -2.0], 46), io, (t) => {
    S.studio.update(t, { neonK: (i) => tremola(sm(e.club - 0.15 + i * 0.09, e.club + i * 0.09 + 0.1, t), t, i) });
    const su = V(-0.6, 1.5, -2.2);
    sta('donjoe', sc('studio'), -1.2, 0, 0.25, PI, { faccia: faccia('donjoe', t, {}), guarda: su });
    sta('gue_giovane', sc('studio'), -0.6, 0, 0.15, PI, { faccia: faccia('gue_giovane', t, {}), guarda: su });
    sta('jake_ragazzo', sc('studio'), 0.0, 0, 0.25, PI, { faccia: faccia('jake_ragazzo', t, {}), guarda: su });
  }, { dof: 0.5 });
  sh(T0(35), T0(36), 'studio', C_([-0.2, 0.62, 2.1], [-0.3, 0.45, -0.3], 46), C_([-0.25, 0.6, 1.9], [-0.3, 0.45, -0.3], 46), lin, (t) => {
    const k = clamp((t - T0(35)) / (T0(36) - T0(35))), cx = lerp(-2.7, 2.5, k);
    S.studio.update(t, { neonK: 1, cane: { pos: [cx, 0, 0.35], ry: PI / 2 } });
    const dog = V(cx, 0.4, 0.35);
    studioTre(t, { donjoe: { guarda: dog, mira: null, braccia: {} }, g: { guarda: dog }, j: { guarda: dog } });
  }, { dof: 0.6, post: (ctx, t) => D.dato(ctx, t, e.dogo35 - 0.3, T0(36) - 0.05, { etichetta: 'COME LA RAZZA', numero: 'DOGO ARGENTINO' }) });
  const cabina = (t, nome = 'gue_giovane', o = {}) => {
    S.studio.update(t, { neonK: 1, luceCabina: 1 });
    sta(nome, sc('studio'), 1.85, 0, -2.12, 0, { faccia: faccia(nome, t, { bocca: bocca(t, 'aperta', 'mezzo'), ...(o.f || {}) }), testa: [0.05 * Math.sin(t * PI * 3), 0, 0],
      braccia: { S: { gomito: [0.06, -0.02, 0.08], mano: [0.04, 0.12, 0.06], forma: 'aperta' }, D: { gomito: [0.06, -0.04, 0.1], mano: [0.06, 0.02 + 0.04 * Math.sin(t * 5), 0.17], forma: 'indice' } }, ...o });
  };
  sh(T0(36), T0(37), 'studio', C_([1.45, 0.98, -1.4], [1.85, 0.86, -2.12], 46), C_([1.5, 0.96, -1.48], [1.85, 0.86, -2.12], 46), io, (t) => cabina(t),
    { dof: 0.8, fill: 2.2, post: (ctx, t) => pill(ctx, 'gue_giovane', 'LUCKY LUCIANO', e.lucky - 0.15, T0(38) - 0.1, t, { barrato: R(37) + 0.2 }) });
  sh(T0(37), T0(38), 'studio', C_([1.5, 0.96, -1.48], [1.85, 0.86, -2.12], 46), C_([1.52, 0.95, -1.52], [1.85, 0.86, -2.12], 44), io, (t) => cabina(t, 'gue_giovane', { f: { bocca: 'piatta' },
    braccia: { S: { gomito: [0.1, -0.02, 0.06], mano: [0.16, 0.02, 0.08], forma: 'aperta' }, D: { gomito: [0.1, -0.02, 0.06], mano: [0.16, 0.02, 0.08], forma: 'aperta' } } }),
    { dof: 0.8, fill: 2.2, post: (ctx, t) => { pill(ctx, 'gue_giovane', 'LUCKY LUCIANO', T0(36), T0(38) - 0.1, t, { barrato: R(37) + 0.2 });
      D.scritta(ctx, '?', W * 0.68, H * 0.3, sm(R(37) + 0.9, R(37) + 1.2, t) * (1 - sm(T0(38) - 0.25, T0(38), t)), { dim: 220, colore: GIALLO }); } });

  // ================================================================ 7. il nome: Guè dal Guercio, Pequeno da «City of God»
  sh(T0(38), T0(39), 'parco', C_([-1.6, 0.85, 0.95], [-1.6, 0.75, -2.1], 46), C_([-1.6, 0.85, 0.75], [-1.6, 0.76, -2.1], 46), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 1, kFame: 1 });
  }, { post: (ctx, t) => D.guercio(ctx, t, e.guercio38 - 0.15, W / 2, H * 0.3) });
  const tvC = V(1.86, 0.5, -0.32);
  const sulLetto = (t, o = {}) => siede('gue_giovane', sc('cameretta'), -1.55, -0.45, PI / 2, { faccia: faccia('gue_giovane', t, { bocca: 'piatta', ...(o.f || {}) }), guarda: tvC,
    braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.13] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.13] } }, ...o }, 0.355);
  sh(T0(39), T0(40), 'cameretta', C_([1.3, 0.82, 0.55], [-1.55, 0.62, -0.45], 34), C_([1.12, 0.8, 0.48], [-1.55, 0.62, -0.45], 32), io, (t) => {
    S.cameretta.update(t, { modo: 'notte', tv: 1 }); sulLetto(t);
  }, { espo: 1.3, dof: 0.4, post: (ctx, t) => { D.scritta(ctx, '«CITY OF GOD»', W / 2, H * 0.17, sm(e.city - 0.15, e.city + 0.25, t) * (1 - sm(T0(40) - 0.3, T0(40), t)), { dim: 96, colore: '#FFFFFF', glow: 'rgba(255,170,90,0.9)' }); } });
  sh(T0(40), T0(41), 'cameretta', C_([1.25, 0.52, -0.05], [1.9, 0.5, -0.31], 34), C_([1.35, 0.52, -0.1], [1.9, 0.5, -0.31], 32), io, (t) => {
    S.cameretta.update(t, { modo: 'notte', tv: 1 }); sulLetto(t);
  }, { espo: 1.15, post: (ctx, t) => { D.dato(ctx, t, e.favelas - 0.25, e.ze - 0.3, { etichetta: 'NELLE FAVELAS DI', numero: 'RIO DE JANEIRO' });
    const [x, y] = schermo(tvC.clone().add(V(0, -0.02, 0))); D.nome(ctx, x, y, 'ZÉ PEQUENO', sm(e.ze - 0.15, e.ze + 0.3, t) * (1 - sm(T0(41) - 0.25, T0(41), t)), { colore: GIALLO, dim: 44 }); } });
  sh(T0(41), T0(42), 'cameretta', C_([-0.85, 0.85, -0.15], [-1.55, 0.72, -0.45], 38), C_([-0.95, 0.84, -0.22], [-1.55, 0.72, -0.45], 38), io, (t) => {
    S.cameretta.update(t, { modo: 'notte', tv: 1 });
    const gira = sm(R(41) + 0.2, R(41) + 0.8, t);
    sulLetto(t, { f: { bocca: gira > 0.5 ? 'mezzo' : 'piatta', sopracciglia: gira > 0.5 ? 'alzate' : 'su' }, guarda: tvC.clone().lerp(V(-0.85, 0.85, -0.15), gira) });
  }, { espo: 1.15, dof: 1, post: (ctx, t) => D.dato(ctx, t, e.piccolo - 0.9, T0(42) - 0.05, { etichetta: 'IN PORTOGHESE', numero: 'PEQUENO = PICCOLO' }) });
  sh(T0(42), T0(43), 'insegna', C_([0, 1.0, 2.6], [0, 1.1, -1.3], 44), C_([0, 0.95, 1.0], [0, 1.1, -1.3], 48), io, (t) => {
    S.insegna.update(t, { lettere: (i, tt) => tremola(sm(e.seconda - 0.25 + i * 0.12, e.seconda + i * 0.12, tt), tt, i), telo: 0, manifesto: 0 });
    const k = sm(e.seconda, e.seconda + 1.0, t);
    sta('gue_giovane', sc('insegna'), 0, 0, -0.85, 0, { faccia: faccia('gue_giovane', t, { bocca: k > 0.5 ? 'mezzo' : 'piatta' }), testa: [-0.1 * k, 0, 0],
      braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } } });
  }, { espo: 1.2 });

  // ================================================================ 8. Mi Fist, i lavori, Fastlife, il contratto, i concerti
  ETA.push([T0(43), 22, 2003]);
  sh(T0(43), T0(44), 'studio', C_([0.5, 0.95, 1.55], [-0.45, 0.72, -1.0], 44), C_([0.4, 0.93, 1.35], [-0.45, 0.72, -1.0], 44), io, (t) => {
    S.studio.update(t, { neonK: 1 }); studioTre(t);
  }, { dof: 0.8, post: (ctx, t) => D.cdPop(ctx, t, e.mifist - 0.2, T0(44) + 0.1, 'MI FIST', { sopra: 'CLUB DOGO', colori: ['#16161A', '#8A1E2A'], seme: 4 }) });
  sh(T0(44), T0(45), 'studio', C_([0.3, 0.74, 0.1], [-0.3, 0.58, -0.75], 38), C_([0.22, 0.72, 0.0], [-0.3, 0.58, -0.75], 38), io, (t) => {
    S.studio.update(t, { neonK: 1 });
    const n = Math.floor(sm(R(44) - 0.1, T0(45) - 0.3, t) * 14);
    sc('studio').add(OGG.pila); OGG.pila.visible = true; OGG.pila.position.set(-0.28, 0.45, -0.7); OGG.pila.children.forEach((c, i) => { c.visible = i < n; });
    const g = sta('gue_giovane', sc('studio'), -0.3, 0, -1.05, 0, { faccia: faccia('gue_giovane', t, { bocca: 'mezzo', guarda: [0, 0.6] }), testa: [0.35, 0, 0],
      mira: { D: { p: V(-0.28, 0.5 + 0.0125 * n + 0.02 * Math.abs(Math.sin(t * 7)), -0.72), forma: 'presa' } } });
    sta('jake_ragazzo', sc('studio'), 0.35, 0, -1.1, -0.35, { faccia: faccia('jake_ragazzo', t, { bocca: 'sorriso' }), guarda: V(-0.28, 0.5, -0.7) });
  }, { dof: 1 });
  sh(T0(45), T0(46), 'parco', C_([0.0, 0.95, 2.3], [-0.1, 0.62, -0.8], 44), C_([0.05, 0.92, 2.0], [-0.1, 0.62, -0.8], 44), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 1, kFame: 1 });
    const pass = sm(R(45) + 0.6, R(45) + 1.2, t);
    const g = sta('gue_giovane', sc('parco'), -0.65, 0, -0.75, 1.15, { faccia: faccia('gue_giovane', t, { bocca: 'mezzo' }), mira: { D: { p: V(-0.3, 0.62, -0.68), forma: 'presa' } } });
    const a = sta('gente_a', sc('parco'), 0.05, 0, -0.6, -1.6, { faccia: faccia('gente_a', t, { bocca: 'sorriso' }), mira: { S: { p: V(-0.25, 0.62 + 0.15 * sm(R(45) + 1.4, R(45) + 2.0, t), -0.66), forma: 'presa' } } });
    sta('gente_c', sc('parco'), 0.55, 0, -1.05, -2.1, { faccia: faccia('gente_c', t, { bocca: 'o' }), guarda: V(-0.2, 0.75, -0.66) });
    sta('compagna', sc('parco'), 0.6, 0, -0.35, -1.2, { faccia: faccia('compagna', t, { bocca: 'sorriso' }), guarda: V(-0.2, 0.75, -0.66) });
    inMano(OGG.cd, sc('parco'), pass < 0.5 ? g : a, pass < 0.5 ? 'D' : 'S', { quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.2, 0)) });
  }, { dof: 0.6, post: (ctx, t) => D.scritta(ctx, 'RISTAMPA', W * 0.7, H * 0.25, sm(e.ristampato - 0.1, e.ristampato + 0.15, t) * (1 - sm(T0(46) - 0.25, T0(46), t)), { dim: 120, colore: '#FF4A3A', ruota: -0.18 }) });
  sh(T0(46), T0(47), 'cameretta', C_([1.45, 0.85, -1.2], [0.45, 0.62, -1.42], 40), C_([1.35, 0.83, -1.25], [0.45, 0.62, -1.42], 40), io, (t) => {
    S.cameretta.update(t, { modo: 'notte', abatjour: 1 });
    siede('gue_giovane', sc('cameretta'), 0.5, -1.22, PI, { faccia: faccia('gue_giovane', t, { bocca: 'triste', sopracciglia: 'preoccupate' }), chino: [0.22, 0], testa: [0.2, 0, 0],
      braccia: { S: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17, 0.09], forma: 'aperta' }, D: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17, 0.09], forma: 'aperta' } } }, 0.258);
  }, { espo: 1.15, dof: 0.8, fill: 2.2, post: (ctx, t) => D.bustaPop(ctx, t, e.affitto - 0.5, T0(47) + 0.1, 'AFFITTO') });
  sh(T0(47), e.magazzino - 0.3, 'lavoro', C_([-1.0, 1.1, -2.65], [-1.3, 0.7, -1.5], 44), C_([-1.08, 1.08, -2.62], [-1.3, 0.7, -1.5], 44), io, (t) => {
    const g = siede('gue_giovane', sc('lavoro'), -1.3, -1.52, PI, { faccia: faccia('gue_giovane', t, { bocca: bocca(t, 'aperta', 'piatta'), sopracciglia: 'preoccupate' }),
      braccia: { S: { gomito: [0.04, -0.05, 0.1], mano: [0.0, -0.04, 0.2] }, D: { gomito: [0.06, 0.0, 0.08], mano: [0.0, 0.16, 0.08], forma: 'aperta' } } }, 0.258);
    const cf = OGG.cuffia; g.testa.add(cf); cf.visible = true; cf.position.set(0, 0, 0); cf.rotation.set(0, 0, 0);
    for (const [n, x, z] of [['collega1', -2.6, -1.52], ['collega2', 0.0, -1.52], ['gente_b', -1.3, -0.22]]) siede(n, sc('lavoro'), x, z, PI, { faccia: faccia(n, t, { bocca: parla(t, t - 1, t + 1) }), testa: [0.15, 0, 0] }, 0.258);
  }, { dof: 0.8 });
  sh(e.magazzino - 0.3, T0(48), 'lavoro', C_([20.6, 0.95, 1.5], [19.7, 0.6, -1.5], 46), C_([20.4, 0.93, 1.3], [20.0, 0.6, -1.5], 46), io, (t) => {
    const g = cammina('gue_giovane', sc('lavoro'), [18.4, -1.3], [21.0, -1.1], e.magazzino - 0.3, T0(48) + 0.6, t, { posa: { faccia: faccia('gue_giovane', t, { bocca: 'piatta', sopracciglia: 'preoccupate' }),
      braccia: { S: { gomito: [0.05, -0.05, 0.1], mano: [0.02, -0.02, 0.19], forma: 'aperta' }, D: { gomito: [0.05, -0.05, 0.1], mano: [0.02, -0.02, 0.19], forma: 'aperta' } } } });
    const b = S.lavoro.scatola; b.visible = true; b.scale.set(0.55, 0.85, 1.0); g.g.updateMatrixWorld(true); b.position.copy(g.g.localToWorld(V(0, 0.46, 0.2))); b.rotation.set(0, g.g.rotation.y, 0);
  }, { dof: 0.6 });
  sh(T0(48), T0(49), 'studio', C_([1.9, 1.5, 3.3], [-0.6, 1.0, -1.5], 50), C_([-0.35, 0.95, 0.55], [-0.6, 0.9, -1.8], 40), (k) => svelto(clamp(k * 1.8)), (t) => {
    S.studio.update(t, { neonK: 1 }); studioTre(t);
  }, { dof: 0.6 });
  ETA.push([T0(49), 24, 2005]);
  sh(T0(49), T0(50), 'studio', C_([0.95, 0.95, 1.4], [0.45, 0.72, -0.9], 42), C_([0.85, 0.93, 1.2], [0.45, 0.72, -0.9], 42), io, (t) => {
    S.studio.update(t, { neonK: 1 });
    const sc2 = Math.sin(t * 9);
    sta('harsh', sc('studio'), 0.05, 0, -1.02, 0, { faccia: faccia('harsh', t, { bocca: 'sorriso', guarda: [0, 0.6] }), testa: [0.3 + 0.06 * Math.max(0, Math.sin(t * PI * 3)), 0, 0],
      mira: { D: { p: V(0.12 + 0.05 * sc2, 0.56, -0.66), forma: 'aperta', giro: -0.6 }, S: { p: V(-0.22, 0.52, -0.62) } } });
    const g = sta('gue_giovane', sc('studio'), 0.7, 0, -0.95, -0.25, { faccia: faccia('gue_giovane', t, { bocca: bocca(t, 'aperta', 'mezzo') }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 }, S: rappa(t).S } });
    inMano(OGG.mic, sc('studio'), g, 'D', { dir: bocca3(g).sub(V().setFromMatrixPosition(g.mani.D.matrixWorld)) });
  }, { dof: 0.8, post: (ctx, t) => { pill(ctx, 'harsh', 'DJ HARSH', e.harsh - 0.15, e.fastlife - 0.2, t);
    D.cdPop(ctx, t, e.fastlife - 0.15, e.ventanni - 0.2, 'FASTLIFE', { sopra: 'MIXTAPE', colori: ['#101418', '#2A8A6A'], seme: 7, x: W * 0.28 });
    D.dato(ctx, t, e.ventanni - 0.4, T0(50), { etichetta: 'UNA SERIE LUNGA', numero: '20', unita: 'ANNI' }); } });
  ETA.push([e.a2007 - 0.2, 26, 2007]);
  sh(T0(50), T0(51), 'ufficio', C_([0.85, 1.25, -2.15], [-0.05, 0.55, 0.1], 40), C_([0.78, 1.22, -2.0], [-0.05, 0.55, 0.1], 40), io, (t) => {
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [-0.22, -0.17] });
    const fir = sm(e.firma - 0.3, e.firma, t) * (1 - sm(e.firma + 1.4, e.firma + 1.8, t));
    const g = siede('gue_giovane', sc('ufficio'), -0.3, 0.12, PI, { faccia: faccia('gue_giovane', t, { bocca: 'mezzo', guarda: [0, 0.6] }), testa: [0.3 * fir, 0, 0], chino: [0.12 + 0.1 * fir, 0],
      mira: { S: { p: V(-0.2 + 0.03 * Math.sin(t * 12) * fir, 0.47, -0.15), forma: 'presa', giro: -0.3 } } }, 0.24);
    const pn = S.ufficio.penna; g.g.updateMatrixWorld(true); pn.position.copy(V().setFromMatrixPosition(g.mani.S.matrixWorld)).add(V(0, 0.0, -0.02)); pn.rotation.set(0.5, 0, -0.3);
    siede('jake', sc('ufficio'), 0.3, 0.12, PI, { faccia: faccia('jake', t, { bocca: 'sorriso' }), guarda: V(0, 0.45, -0.3) }, 0.24);
    siede('discografico', sc('ufficio'), 0, -1.0, 0, { faccia: faccia('discografico', t, { bocca: 'sorriso' }), guarda: V(-0.2, 0.7, 0.1),
      braccia: { D: { gomito: [0.06, -0.04, 0.1], mano: [0.04, 0.02, 0.2], forma: 'aperta' } } }, 0.24);
    sta('donjoe', sc('ufficio'), 0.0, 0, 0.75, PI, { faccia: faccia('donjoe', t, { bocca: 'mezzo' }), guarda: V(0, 0.45, -0.3) });
  }, { dof: 0.8 });
  const concerto = (t, o = {}) => {
    S.palco.update(t, { schermoK: o.schermoK ?? 1, scritta: o.scritta || 'CLUB DOGO', sotto: o.sotto || '', colore: '#FF3A6A', fari: o.fari ?? 1, segui: o.segui ?? 0.3, folla: 1, salta: 1, mic: 3, telefoni: o.telefoni ?? 0.15, ritmo: 4, aperto: !!o.aperto, coriandoli: o.coriandoli || 0 });
    const salta = (f) => 0.02 * Math.max(0, Math.sin(t * PI * 3 + f));
    for (const [n, x, f] of [['jake', -1.2, 0], ['donjoe', 1.2, 1.5]]) sta(n, sc('palco'), x, 0.5 + salta(f), -1.6, 0, { faccia: faccia(n, t, { bocca: bocca(t + f, 'aperta', 'sorrisone') }), braccia: rappa(t + f) });
  };
  sh(T0(51), T0(52), 'palco', C_([1.3, 1.35, 4.0], [0, 1.15, -1.5], 40), C_([0.5, 1.3, 3.1], [0, 1.18, -1.5], 40), io, (t) => {
    concerto(t, { segui: 0.16, scritta: t < e.concerti - 0.05 ? 'DISCHI' : t < e.radio - 0.05 ? 'CONCERTI' : t < e.radio + 0.9 ? 'RADIO' : 'CLUB DOGO' });
    const g = sta('gue_giovane', sc('palco'), 0, 0.5 + 0.02 * Math.max(0, Math.sin(t * PI * 3 + 0.7)), -1.6, 0, { faccia: faccia('gue_giovane', t, { bocca: bocca(t, 'aperta', 'sorrisone') }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 }, S: rappa(t).S } });
  }, { bianco: (t) => 0.18 * Math.max(0, 1 - Math.abs(t - e.concerti + 0.05) / 0.12, 1 - Math.abs(t - e.radio + 0.05) / 0.12, 1 - Math.abs(t - e.radio - 0.9) / 0.12) });
  sh(T0(52), T0(53), 'palco', C_([0.6, 1.45, 4.0], [1.0, 1.0, -1.6], 42), C_([0.8, 1.42, 3.6], [1.4, 1.0, -1.7], 42), io, (t) => {
    const via = sm(R(52) + 0.2, e.lontano + 0.6, t);
    concerto(t, { fari: 1 - 0.75 * via, segui: 0.3, schermoK: 1 - 0.85 * via });
    cammina('gue_giovane', sc('palco'), [0, -1.6], [3.3, -2.5], R(52) + 0.2, e.lontano + 0.8, t, { y: 0.5, prima: { faccia: faccia('gue_giovane', t, { bocca: 'mezzo' }) },
      posa: { faccia: faccia('gue_giovane', t, { bocca: 'mezzo' }) }, dopo: { ry: -0.6, faccia: faccia('gue_giovane', t, { bocca: 'mezzo' }) } });
  });

  // ================================================================ 9. il disco da solo, Tanta Roba, Fedez
  ETA.push([T0(53), 30, 2011]);
  const studioSolo = (t, f = {}, br = null) => { S.studio.update(t, { neonK: 1, dischi: true });
    return sta('gue_adulto', sc('studio'), -0.5, 0, 0.05, 0, { faccia: faccia('gue_adulto', t, { bocca: 'mezzo', ...f }), ...(br ? { braccia: br } : {}) }); };
  sh(T0(53), T0(54), 'studio', C_([-0.4, 0.9, 1.7], [-0.5, 0.75, -0.3], 40), C_([-0.42, 0.88, 1.45], [-0.5, 0.75, -0.3], 40), io, (t) => {
    const su = sm(e.due - 0.3, e.due, t);
    studioSolo(t, {}, { D: { gomito: [0.08, lerp(-0.1, 0.06, su), 0.06], mano: [0.08, lerp(-0.2, 0.2, su), 0.08], forma: 'indice' } });
  }, { dof: 0.8, post: (ctx, t) => D.scritta(ctx, '2', W * 0.66, H * 0.36, sm(e.due - 0.1, e.due + 0.2, t) * (1 - sm(T0(54) - 0.3, T0(54), t)), { dim: 260, colore: GIALLO }) });
  sh(T0(54), T0(55), 'studio', C_([0.15, 0.9, 1.6], [-0.05, 0.72, -0.3], 40), C_([0.1, 0.88, 1.4], [-0.05, 0.72, -0.3], 40), io, (t) => {
    studioSolo(t, { bocca: t > e.quinto ? 'sorrisone' : 'mezzo' }, { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } });
  }, { dof: 0.8, post: (ctx, t) => { D.cdPop(ctx, t, e.ragazzo - 0.25, T0(55) + 0.1, "IL RAGAZZO D'ORO", { sopra: 'GUÈ PEQUENO', colori: ['#3A2A10', '#C8A040'], testo: '#FFF4D0', seme: 11 });
    D.bollino(ctx, t, e.quinto - 0.1, T0(55) + 0.1, '5°', W * 0.82, H * 0.24, { sotto: 'IN CLASSIFICA' }); } });
  sh(T0(55), T0(56), 'ufficio', C_([1.05, 0.95, 0.55], [1.2, 1.0, -2.0], 46), C_([1.1, 0.93, 0.3], [1.25, 1.02, -2.0], 46), io, (t) => {
    S.ufficio.update(t, { tanta: t > e.tanta - 0.12, nomi: 0, oro: false, arredo: false });
    sta('gue_adulto', sc('ufficio'), 0.75, 0, -1.3, 0.1, { faccia: faccia('gue_adulto', t, { bocca: t > e.tanta ? 'sorriso' : 'mezzo' }), braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } } });
    sta('harsh', sc('ufficio'), 1.5, 0, -1.35, -0.1, { faccia: faccia('harsh', t, { bocca: 'sorriso' }), mira: { D: { p: V(1.15, 0.82, -1.25), forma: 'aperta' } } });
  }, { bianco: (t) => 0.35 * Math.max(0, 1 - Math.abs(t - e.tanta) / 0.25), dof: 0.5 });
  const ufficioTre = (t, o = {}) => {
    S.ufficio.update(t, { tanta: true, nomi: o.nomi ?? 0, oro: false, arredo: false });
    const fz = V(0.15, 0.85, -0.7);
    sta('fedez', sc('ufficio'), 0.15, 0, -0.7, 0.35, { faccia: faccia('fedez', t, { bocca: 'mezzo', ...(o.ff || {}) }), ...(o.fedez || {}) });
    sta('gue_adulto', sc('ufficio'), 0.85, 0, -1.2, -0.7, { faccia: faccia('gue_adulto', t, { bocca: 'mezzo', ...(o.gf || {}) }), guarda: fz, ...(o.gue || {}) });
    sta('harsh', sc('ufficio'), 1.5, 0, -1.25, -0.9, { faccia: faccia('harsh', t, { bocca: 'sorriso' }), guarda: fz });
  };
  sh(T0(56), T0(57), 'ufficio', C_([0.4, 0.95, 1.9], [0.7, 0.75, -1.0], 46), C_([0.45, 0.93, 1.65], [0.7, 0.75, -1.0], 46), io, (t) => ufficioTre(t),
    { dof: 0.6, post: (ctx, t) => pill(ctx, 'fedez', 'FEDEZ', e.fedez56 - 0.15, T0(57), t) });
  sh(T0(57), T0(58), 'ufficio', C_([0.55, 0.98, 0.15], [1.35, 0.85, -2.3], 46), C_([0.6, 0.96, -0.05], [1.4, 0.86, -2.3], 46), io, (t) => {
    S.ufficio.update(t, { tanta: true, nomi: (i) => E.outBack(sm([e.salmo, e.gemitaiz, e.madman][i] - 0.15, [e.salmo, e.gemitaiz, e.madman][i] + 0.25, t)), oro: false, arredo: false });
    sta('gue_adulto', sc('ufficio'), 0.42, 0, -1.65, 1.0, { faccia: faccia('gue_adulto', t, { bocca: 'sorriso' }), guarda: V(1.5, 0.95, -2.3), mira: { D: { p: V(1.0, 0.85, -2.0), forma: 'indice' } } });
  }, { dof: 0.4, post: (ctx, t) => ['SALMO', 'GEMITAIZ', 'MADMAN'].forEach((nm, i) => { const tt = [e.salmo, e.gemitaiz, e.madman][i], [x, y] = schermo(V(1.0 + 0.5 * i, 1.2, -2.3));
    D.nome(ctx, x, y, nm, sm(tt - 0.1, tt + 0.25, t) * (1 - sm(T0(58) - 0.25, T0(58), t)), { colore: GIALLO, dim: 34 }); }) });
  sh(T0(58), T0(59), 'ufficio', C_([0.12, 0.85, 1.35], [0.12, 0.6, -0.6], 40), C_([0.12, 0.84, 1.15], [0.12, 0.61, -0.6], 40), io, (t) => {
    S.ufficio.update(t, { tanta: true, nomi: 1, oro: false, arredo: false });
    sta('gue_adulto', sc('ufficio'), -0.3, 0, -0.6, PI / 2, { faccia: faccia('gue_adulto', t, { bocca: 'triste', sopracciglia: 'giu' }), braccia: { S: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.11, 0.1] }, D: { gomito: [0.0, -0.12, 0.07], mano: [-0.12, -0.09, 0.11] } } });
    sta('fedez', sc('ufficio'), 0.55, 0, -0.6, -PI / 2, { faccia: faccia('fedez', t, { bocca: 'triste', sopracciglia: 'giu' }) });
  }, { dof: 1, fill: 2.6 });
  ETA.push([e.a2017 - 0.2, 36, 2017]);
  const vs = [['gue_adulto', -1.25, -0.2, 0.45, 0], ['marracash', -0.6, -0.35, 0.35, 1], ['fedez', 0.6, -0.35, -0.35, 2], ['jax', 1.25, -0.2, -0.45, 3]];
  sh(T0(59), T0(60), 'vs', C_([0, 1.0, 3.0], [0, 0.72, -0.4], 44), C_([0, 0.95, 2.5], [0, 0.72, -0.4], 44), io, (t) => {
    S.vs.update(t, { k: 1 });
    for (const [n, x, z, ry, i] of vs) {
      const p = sta(n, sc('vs'), x, 0, z, ry, { faccia: faccia(n, t, { bocca: bocca(t + i, 'aperta', 'ghigno'), sopracciglia: 'giu', guarda: [0, 0.5] }), testa: [0.25, 0, 0],
        braccia: { D: { gomito: [0.04, -0.04, 0.1], mano: [-0.02, 0.06, 0.18], forma: 'presa', giro: -0.2 } } });
      const tel = S.vs.telefoni[i]; p.g.updateMatrixWorld(true); tel.position.copy(V().setFromMatrixPosition(p.mani.D.matrixWorld)).add(V(0, 0.03, 0)); tel.rotation.set(-0.6, p.g.rotation.y, 0);
    }
  }, { post: (ctx, t) => { D.scritta(ctx, 'VS', W / 2, H * 0.3, sm(e.storie - 0.2, e.storie + 0.15, t), { dim: 200, colore: '#FFFFFF', glow: 'rgba(255,255,255,0.7)' });
    pill(ctx, 'marracash', 'MARRACASH', e.marra - 0.15, T0(60), t); pill(ctx, 'jax', 'J-AX', e.jax - 0.15, T0(60), t); } });
  sh(T0(60), T0(61), 'tv', C_([0.0, 1.05, 2.7], [0, 0.6, 0], 40), C_([0.0, 0.98, 2.2], [0, 0.6, 0], 40), io, (t) => {
    S.tv.update(t);
    siede('fedez', sc('tv'), 0.55, 0.02, -0.75, { faccia: faccia('fedez', t, { bocca: parla(t, e.tv + 0.3, T0(61) - 0.2, 'aperta', 'mezzo') }), guarda: V(0.1, 0.8, 1.2),
      braccia: { D: { gomito: [0.06, -0.02, 0.1], mano: [0.08, 0.04 + 0.04 * Math.sin(t * 4), 0.16], forma: 'aperta' } } }, 0.35);
    siede('intervistatrice', sc('tv'), -0.55, 0.02, 0.75, { faccia: faccia('intervistatrice', t, { bocca: 'piatta' }), guarda: V(0.55, 0.75, 0) }, 0.35);
  }, { espo: 1.2, dof: 0.6, post: (ctx, t) => pill(ctx, 'fedez', 'FEDEZ', e.tv - 0.1, T0(61), t) });
  sh(T0(61), T0(62), 'studio', C_([-0.4, 0.92, 1.4], [-0.5, 0.75, -0.2], 40), C_([-0.42, 0.9, 1.2], [-0.5, 0.75, -0.2], 40), io, (t) => {
    const su = sm(e.risp, e.risp + 0.4, t);
    studioSolo(t, { bocca: parla(t, e.risp + 0.5, F(61), 'aperta', 'mezzo'), sopracciglia: 'alzate' },
      { S: { gomito: [0.1, -0.06, 0.06], mano: [lerp(0.04, 0.16, su), lerp(-0.2, 0.0, su), 0.1], forma: 'aperta' }, D: { gomito: [0.1, -0.06, 0.06], mano: [lerp(0.04, 0.16, su), lerp(-0.2, 0.0, su), 0.1], forma: 'aperta' } });
  }, { dof: 0.8 });

  // ================================================================ 10. l'addio del Club Dogo, i tre solisti, Def Jam, il like
  const giu2 = {};   // le braccia a riposo lungo i fianchi (la posa di partenza di ogni pupazzo)
  const se = (c, o) => (c ? o : {});
  const festa = (t, f = 0) => { const s = Math.abs(Math.sin(t * 6 + f)); const b = { gomito: [0.06, 0.06, 0.02], mano: [0.07, 0.22 + 0.03 * s, 0.03], forma: 'pugno' }; return { S: b, D: b }; };
  const ADDIO = { sopra: 'CLUB DOGO', colori: ['#141418', '#5A1A22'], seme: 5 };
  ETA.push([T0(62), 33, 2014]);
  // 10a · «Nel 2014 il Club Dogo pubblica un disco che sembra un addio»: i tre in studio che ascoltano, il disco
  sh(T0(62), T0(63), 'studio', C_([0.42, 1.0, 1.6], [0.22, 0.72, -1.05], 44), C_([0.34, 0.98, 1.38], [0.22, 0.72, -1.05], 44), io, (t) => {
    S.studio.update(t, { neonK: 1, dischi: true });
    studioTre(t, { gue: 'gue_adulto', jake: 'jake', g: { faccia: faccia('gue_adulto', t, { bocca: 'piatta' }) }, j: { faccia: faccia('jake', t, { bocca: 'piatta' }) } });
  }, { dof: 0.8, post: (ctx, t) => D.cdPop(ctx, t, e.disco62 - 0.2, T0(64) + 0.1, 'NON SIAMO PIÙ\nQUELLI DI MI FIST', ADDIO) });
  // 10b · «Va primo in classifica»: festeggiano, il bollino
  sh(T0(63), T0(64), 'studio', C_([0.3, 0.97, 1.3], [0.2, 0.76, -1.05], 44), C_([0.26, 0.96, 1.15], [0.2, 0.78, -1.05], 44), io, (t) => {
    S.studio.update(t, { neonK: 1, dischi: true });
    const su = sm(e.primo63 - 0.2, e.primo63 + 0.2, t) > 0.5;
    studioTre(t, { gue: 'gue_adulto', jake: 'jake', g: { faccia: faccia('gue_adulto', t, { bocca: su ? 'sorrisone' : 'mezzo' }), ...se(su, { braccia: festa(t) }) },
      j: { faccia: faccia('jake', t, { bocca: su ? 'sorrisone' : 'sorriso' }), ...se(su, { braccia: festa(t, 1) }) } });
  }, { dof: 0.8, post: (ctx, t) => { D.cdPop(ctx, t, e.disco62 - 0.2, T0(64) + 0.1, 'NON SIAMO PIÙ\nQUELLI DI MI FIST', ADDIO);
    D.bollino(ctx, t, e.primo63 - 0.1, T0(64) + 0.1, '1°', W * 0.86, H * 0.2, { sotto: 'IN CLASSIFICA' }); } });
  // 10c · «Ma nel 2015 sei tu ad annunciarlo: il Club Dogo si ferma»: Guè al microfono, i fari si spengono uno dopo l'altro
  ETA.push([e.a2015 - 0.2, 34, 2015]);
  sh(T0(64), T0(65), 'palco', C_([0.3, 1.35, 1.3], [0, 1.12, -1.6], 40), C_([0.22, 1.33, 1.0], [0, 1.12, -1.6], 40), io, (t) => {
    const buio = sm(e.siFerma, e.siFerma + 0.7, t);
    S.palco.update(t, { scritta: 'CLUB DOGO', colore: '#FF3A6A', schermoK: 1 - 0.92 * buio, fari: 1, spenti: (i) => 1 - sm(e.siFerma - 0.05 + i * 0.07, e.siFerma + 0.05 + i * 0.07, t),
      segui: 0.35, folla: 1, salta: 0, mic: 1, telefoni: 0.15 * (1 - buio) });
    sta('gue_adulto', sc('palco'), 0, 0.5, -1.62, 0, { faccia: faccia('gue_adulto', t, { bocca: parla(t, e.annunciarlo - 0.1, F(64), 'aperta', 'piatta'), sopracciglia: 'giu' }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.22], forma: 'presa', giro: -1.4 } } });
    for (const [n, x] of [['jake', -1.6], ['donjoe', 1.6]]) sta(n, sc('palco'), x, 0.5, -2.5, -x * 0.15, { faccia: faccia(n, t, { bocca: 'piatta', sopracciglia: 'giu' }), testa: [0.25 * buio, 0, 0], braccia: giu2 });
  });
  // 10d · «Da quel momento, tre solisti»: il palco buio, tre luci separate, ognuno si gira per conto suo
  sh(T0(65), T0(66), 'palco', C_([-0.45, 2.0, 3.6], [-0.45, 1.05, -1.6], 44), C_([-0.45, 1.95, 3.25], [-0.45, 1.05, -1.6], 44), io, (t) => {
    const k = sm(R(65) - 0.2, R(65) + 0.3, t), gira = sm(e.solisti - 0.1, e.solisti + 0.5, t);
    S.palco.update(t, { scritta: ' ', schermoK: 0, fari: 0, segui: 0.35 * k, lati: 0.35 * k, folla: 1, salta: 0, mic: 0, telefoni: 0.04 });
    for (const [n, x, r] of [['jake', -2.6, -1], ['gue_adulto', 0, 0], ['donjoe', 2.6, 1]]) sta(n, sc('palco'), x, 0.5, -1.6, r * 0.55 * gira, { faccia: faccia(n, t, { bocca: 'piatta' }), braccia: giu2 });
  }, { espo: 1.1, post: (ctx, t) => D.dato(ctx, t, e.tre65 - 0.25, T0(66), { etichetta: 'DA QUEL MOMENTO', numero: '3', unita: 'SOLISTI' }) });
  // 10e · «Tu firmi con Def Jam e vai avanti da solo»: la firma, la poltrona accanto vuota
  sh(T0(66), T0(67), 'ufficio', C_([1.45, 1.3, -1.55], [-0.25, 0.6, 0.1], 36), C_([1.36, 1.27, -1.42], [-0.25, 0.6, 0.1], 36), io, (t) => {
    S.ufficio.update(t, { tanta: false, nomi: 0, oro: false, contratto: [-0.22, -0.17] });
    const fir = sm(e.firmi - 0.25, e.firmi + 0.05, t) * (1 - sm(e.firmi + 1.5, e.firmi + 1.9, t));
    const g = siede('gue_adulto', sc('ufficio'), -0.3, 0.12, PI, { faccia: faccia('gue_adulto', t, { bocca: 'mezzo', guarda: [0, 0.6] }), testa: [0.3 * fir, 0, 0], chino: [0.12 + 0.1 * fir, 0],
      mira: { S: { p: V(-0.2 + 0.03 * Math.sin(t * 12) * fir, 0.47, -0.15), forma: 'presa', giro: -0.3 } } }, 0.24);
    const pn = S.ufficio.penna; g.g.updateMatrixWorld(true); pn.position.copy(V().setFromMatrixPosition(g.mani.S.matrixWorld)).add(V(0, 0.0, -0.02)); pn.rotation.set(0.5, 0, -0.3);
    siede('discografico', sc('ufficio'), 0, -1.0, 0, { faccia: faccia('discografico', t, { bocca: 'sorriso' }), guarda: V(-0.2, 0.7, 0.1), braccia: { D: { gomito: [0.06, -0.04, 0.1], mano: [0.04, 0.02, 0.2], forma: 'aperta' } } }, 0.24);
  }, { dof: 0.8, post: (ctx, t) => D.dato(ctx, t, e.def - 0.35, T0(67), { etichetta: 'FIRMI CON', numero: 'DEF JAM' }) });
  // 10f · «Per i fan è la fine di un'epoca»: lo studio vuoto, l'insegna CLUB DOGO che si spegne
  sh(T0(67), T0(68), 'studio', C_([0.9, 1.0, 1.9], [-1.0, 0.95, -1.2], 44), C_([0.75, 0.98, 1.7], [-1.0, 0.95, -1.2], 44), io, (t) => {
    S.studio.update(t, { neonK: (i) => tremola(1 - sm(e.fineEpoca - 0.35 + i * 0.09, e.fineEpoca - 0.1 + i * 0.09, t), t, i), dischi: true, luceCabina: 0.3,
      strisce: 0 });                                     // strisce spente: la viola, in alto a sinistra, tagliava l'età (34 ANNI)
  }, { dof: 0.4 });
  // 10g · like e iscriviti: Guè sulla panchina del parchetto che indica chi guarda
  sh(T0(68), T0(69), 'parco', C_([1.3, 0.8, 1.6], [0.75, 0.62, -0.6], 40), C_([1.22, 0.78, 1.42], [0.75, 0.62, -0.6], 40), io, (t) => {
    S.parco.update(t, { modo: 'giorno', kGuercio: 1, kFame: 1, basso: 1 });
    const dito = sm(e.like - 0.5, e.like - 0.2, t) * (1 - sm(e.iscriviti + 0.8, e.iscriviti + 1.2, t));
    siede('gue_adulto', sc('parco'), 0.2, -0.62, 0.25, { faccia: faccia('gue_adulto', t, { bocca: 'sorrisone', sopracciglia: 'alzate' }), guarda: V(1.3, 0.78, 1.6),
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.06, lerp(-0.1, 0.0, dito), lerp(0.06, 0.14, dito)], mano: [lerp(0.0, 0.05, dito), lerp(-0.15, 0.05, dito), lerp(0.12, 0.26, dito)], forma: dito > 0.5 ? 'indice' : 'aperta' } } }, 0.27);
  }, { dof: 0.6, post: (ctx, t) => D.iscriviti(ctx, t, e.like, e.iscriviti, T0(69), { x: W * 0.68, y: H * 0.42 }) });

  // ================================================================ 11. Santeria con Marracash, l'Alcatraz, il colpo
  ETA.push([T0(69), 35, 2016]);
  const SANT = { sopra: 'GUÈ PEQUENO & MARRACASH', colori: ['#2A0E0E', '#B8442A'], testo: '#FFF0D8', seme: 13 };
  // i due amici in piedi davanti al banco (s'incontrano col pugno)
  const dueAmici = (t, o = {}) => {
    const b = o.batti ?? 0, mid = V(-0.35, 0.66, 0.12);
    sta('gue_adulto', sc('studio'), -0.75, 0, 0.05, o.ry ? o.ry[0] : 0.75, { faccia: faccia('gue_adulto', t, { bocca: o.gb || 'sorriso' }), guarda: o.guarda || V(0.05, 0.85, 0.05),
      ...(b > 0.01 ? { mira: { D: { p: mid.clone().add(V(-0.06 * (1 - b), 0, 0)), forma: 'pugno' } } } : { braccia: giu2 }) });
    sta('marracash', sc('studio'), 0.05, 0, 0.05, o.ry ? o.ry[1] : -0.75, { faccia: faccia('marracash', t, { bocca: o.mb || 'sorriso' }), guarda: o.guarda || V(-0.75, 0.85, 0.05),
      ...(b > 0.01 ? { mira: { S: { p: mid.clone().add(V(0.06 * (1 - b), 0, 0)), forma: 'pugno' } } } : { braccia: giu2 }) });
  };
  // 11a · «Nel 2016 fai un disco con un amico di sempre: Marracash»
  sh(T0(69), T0(70), 'studio', C_([-0.3, 0.95, 2.1], [-0.35, 0.75, 0.0], 40), C_([-0.32, 0.93, 1.8], [-0.35, 0.75, 0.0], 40), io, (t) => {
    S.studio.update(t, { neonK: 0, dischi: true });
    const ride = t > e.amico - 0.3;
    dueAmici(t, { batti: sm(e.amico - 0.4, e.amico - 0.05, t) * (1 - sm(e.amico + 0.7, e.amico + 1.0, t)), gb: ride ? 'sorrisone' : 'sorriso', mb: ride ? 'sorrisone' : 'sorriso' });
  }, { dof: 0.8, post: (ctx, t) => pill(ctx, 'marracash', 'MARRACASH', e.marra69 - 0.15, T0(70), t) });
  // 11b · «Si chiama Santeria»
  sh(T0(70), T0(71), 'studio', C_([0.75, 1.0, 1.6], [0.1, 0.75, -0.1], 42), C_([0.68, 0.98, 1.42], [0.1, 0.75, -0.1], 42), io, (t) => {
    S.studio.update(t, { neonK: 0, dischi: true }); dueAmici(t, { gb: 'sorrisone', mb: 'sorrisone', ry: [0.5, 0.05], guarda: V(0.7, 0.98, 1.5) });
  }, { dof: 0.8, post: (ctx, t) => D.cdPop(ctx, t, e.santeria70 - 0.3, T0(71) + 0.1, 'SANTERIA', SANT) });
  // i due sul palco, ognuno col suo microfono in mano
  const dueSulPalco = (t, o = {}) => {
    for (const [n, x, f, ogg] of [[o.gue || 'gue_adulto', -0.6, 0, OGG.mic], ['marracash', 0.6, 1.3, OGG.mic2]]) {
      const salta = o.salta ?? 1, p = sta(n, sc('palco'), x, 0.5 + 0.02 * salta * Math.max(0, Math.sin(t * PI * 3 + f)), -1.6, x < 0 ? 0.2 : -0.2, { faccia: faccia(n, t, { bocca: o.bocca || bocca(t + f, 'aperta', 'sorrisone') }),
        braccia: o.braccia ? o.braccia(f) : { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 }, S: rappa(t + f).S } });
      if (!o.braccia) inMano(ogg, sc('palco'), p, 'D', { dir: bocca3(p).sub(V().setFromMatrixPosition(p.mani.D.matrixWorld)) });
    }
  };
  // 11c · «Dal vivo siete soltanto voi due. Niente band, niente DJ»: l'Alcatraz, i due da soli sul palco
  sh(T0(71), T0(72), 'palco', C_([0.6, 2.2, 4.0], [0, 1.0, -1.6], 40), C_([0.4, 2.1, 3.4], [0, 1.0, -1.6], 40), io, (t) => {
    S.palco.update(t, { scritta: 'SANTERIA', colore: '#FF7A2A', fari: 1, segui: 0.5, folla: 1, salta: 1, mic: 0, telefoni: 0.25, ritmo: 4 }); dueSulPalco(t);
  }, { post: (ctx, t) => D.dato(ctx, t, e.vivo - 0.3, T0(72), { etichetta: 'DAL VIVO', numero: 'SOLO IN DUE' }) });
  // 11d · «E all'Alcatraz di Milano fate il tutto esaurito tre sere di fila»: dalla folla
  sh(T0(72), T0(73), 'palco', C_([1.6, 1.2, 6.6], [0, 1.5, -1.6], 44), C_([1.1, 1.25, 5.9], [0, 1.5, -1.6], 44), io, (t) => {
    S.palco.update(t, { scritta: 'SANTERIA', sotto: 'ALCATRAZ · MILANO', colore: '#FF7A2A', fari: 1, segui: 0.5, folla: 1, salta: 1, mic: 0, telefoni: 0.4, ritmo: 4 }); dueSulPalco(t);
  }, { post: (ctx, t) => D.dato(ctx, t, e.esaurito72 - 0.35, T0(73), { etichetta: 'TUTTO ESAURITO', numero: '3 SERE', unita: 'DI FILA' }) });
  // 11e · «Ma proprio mentre tutto va alla grande, arriva il colpo più duro»: la festa, poi tutto si spegne di colpo
  sh(T0(73), F(73) + 0.3, 'palco', C_([0.2, 1.15, 0.7], [0, 1.05, -1.6], 38), C_([0.1, 1.12, 0.45], [0, 1.05, -1.6], 38), io, (t) => {
    const via = t > e.colpo;
    S.palco.update(t, { scritta: 'SANTERIA', colore: '#FF7A2A', fari: via ? 0 : 1, segui: via ? 0 : 0.5, schermoK: via ? 0 : 1, folla: 1, salta: via ? 0 : 1, mic: 0, telefoni: via ? 0 : 0.3, ritmo: 4 });
    dueSulPalco(t, via ? { bocca: 'o', salta: 0 } : {});
  }, { nero: (t) => sm(e.colpo, e.colpo + 0.35, t) });

  // ================================================================ 12. il papà, Lamborghini con Sfera, Elettra
  ETA.push([T0(74), 36, 2017]);
  // 12a · «Gennaio 2017. Tuo padre Marco muore»: lo studiolo di notte, la sedia vuota, la lampada che si abbassa
  sh(F(73) + 0.3, T0(75), 'studiolo', C_([0.95, 1.05, 1.25], [0.2, 0.55, -0.8], 40), C_([0.75, 0.98, 0.9], [0.2, 0.55, -0.8], 40), io, (t) => {
    S.studiolo.update(t, { lampada: 1 - 0.8 * sm(e.muore - 0.1, e.muore + 0.9, t), giorno: false });
  }, { dof: 0.8, nero: (t) => 1 - sm(F(73) + 0.3, F(73) + 1.1, t) });
  // 12b · «Hai trentasei anni»: Guè dietro la sedia del papà, la testa bassa
  sh(T0(75), T0(76), 'studiolo', C_([0.45, 0.95, 0.75], [0.2, 0.72, -1.4], 36), C_([0.42, 0.93, 0.6], [0.2, 0.72, -1.4], 36), io, (t) => {
    S.studiolo.update(t, { lampada: 0.3, giorno: false });
    sta('gue_adulto', sc('studiolo'), 0.2, 0, -1.55, 0, { faccia: faccia('gue_adulto', t, { bocca: 'triste', sopracciglia: 'preoccupate', occhi: 'chiusi' }), testa: [0.35, 0, 0], chino: [0.08, 0],
      mira: { S: { p: V(0.05, 0.55, -1.3), forma: 'presa', giro: 0.2 }, D: { p: V(0.35, 0.55, -1.3), forma: 'presa', giro: -0.2 } } });
  }, { dof: 1, fill: 1.4 });
  // 12c, 12d · «Quello stesso anno esce Lamborghini, con Sfera Ebbasta. Va primo in classifica»
  const LAMBO = { sopra: 'GUÈ PEQUENO feat. SFERA EBBASTA', colori: ['#2A2208', '#E8C030'], testo: '#141210', seme: 17 };
  const conSfera = (t, o = {}) => {
    S.studio.update(t, { neonK: 0, dischi: true });
    sta('gue_adulto', sc('studio'), -1.25, 0, 0.05, 0.3, { faccia: faccia('gue_adulto', t, { bocca: o.gb || 'mezzo' }), testa: [0.1 * Math.max(0, Math.sin(t * PI * 3)), 0, 0], braccia: giu2, ...(o.g || {}) });
    sta('sfera', sc('studio'), -0.6, 0, 0.0, 0.1, { faccia: faccia('sfera', t, { bocca: o.sb || 'mezzo' }), testa: [0.1 * Math.max(0, Math.sin(t * PI * 3 + 0.8)), 0, 0], braccia: giu2, ...(o.s || {}) });
  };
  sh(T0(76), T0(77), 'studio', C_([0.15, 0.95, 2.1], [-0.55, 0.72, -0.2], 40), C_([0.05, 0.93, 1.85], [-0.55, 0.72, -0.2], 40), io, (t) => conSfera(t),
    { dof: 0.6, post: (ctx, t) => { D.cdPop(ctx, t, e.lambo76 - 0.25, T0(77) + 0.15, 'LAMBORGHINI', LAMBO); pill(ctx, 'sfera', 'SFERA EBBASTA', e.sfera76 - 0.15, T0(77), t); } });
  sh(T0(77), T0(78), 'studio', C_([-0.75, 0.95, 1.75], [-0.85, 0.8, 0.0], 40), C_([-0.78, 0.93, 1.55], [-0.85, 0.8, 0.0], 40), io,
    (t) => conSfera(t, { gb: 'sorrisone', sb: 'sorrisone', g: { braccia: festa(t) }, s: { braccia: festa(t, 1.2) } }),
    { dof: 0.8, post: (ctx, t) => { D.bollino(ctx, t, e.primo77 - 0.15, T0(78) + 0.1, '1°', W * 0.86, H * 0.2, { sotto: 'IN CLASSIFICA' }); } });
  // 12e · «E nel remix canta una Lamborghini vera: Elettra, la nipote del fondatore delle auto»: Milano di notte, l'auto gialla
  sh(T0(78), T0(79), 'milano', C_([0.5, 1.0, 0.8], [2.4, 0.8, -2.2], 40), C_([0.75, 0.98, 0.4], [2.4, 0.8, -2.2], 40), io, (t) => {
    S.milano.update(t, { natale: false, neve: false, vetrine: 0.25, auto: { pos: [1.3, 0, -3.4], ry: 0.6 } });
    const canta = t > e.remix;
    sta('elettra', sc('milano'), 2.15, 0, -1.75, -0.5, { faccia: faccia('elettra', t, { bocca: canta ? bocca(t, 'aperta', 'sorriso') : 'sorriso' }), testa: [0.06 * Math.sin(t * PI * 3), 0, 0.05 * Math.sin(t * 3)],
      braccia: { S: { gomito: [0.06, -0.04, 0.06], mano: [0.1, -0.02 + 0.04 * Math.sin(t * 6), 0.1], forma: 'aperta' }, D: { gomito: [0.06, -0.04, 0.06], mano: [0.1, -0.02 - 0.04 * Math.sin(t * 6), 0.1], forma: 'aperta' } } });
    sta('gue_adulto', sc('milano'), 2.95, 0, -2.0, -0.9, { faccia: faccia('gue_adulto', t, { bocca: 'sorriso', occhialiSole: true }), guarda: V(2.15, 0.85, -1.75), braccia: giu2 });   // (5/12) gli occhiali da sole, di notte
  }, { dof: 0.6, fill: 0.7, post: (ctx, t) => pill(ctx, 'elettra', 'ELETTRA LAMBORGHINI', e.elettra - 0.15, T0(79), t) });

  // ================================================================ 13. gli anni veloci: l'auto, gli alberghi, l'incendio, le droghe
  ETA.push([T0(79), null, 0]);
  // 13a · «Sono anni veloci. Troppo»: l'auto gialla che arriva lungo la via e passa accanto alla camera
  sh(T0(79), T0(80), 'milano', C_([2.0, 0.5, 3.2], [-0.3, 0.55, -8], 42), C_([2.1, 0.45, 2.8], [0.6, 0.45, 0.5], 46), svelto, (t) => {
    const k = clamp((t - T0(79)) / (e.troppo + 0.2 - T0(79))), z = lerp(-34, 5.5, k * k);
    S.milano.update(t, { natale: false, neve: false, vetrine: 0.6, auto: { pos: [0.9, 0, z], ry: 0 } });
  }, { fill: 0.3, scuoti: [e.troppo - 0.1, 0.6, 0.06] });
  // 13b · «Alcuni alberghi non ti vogliono più»: la reception, la mano alzata
  sh(T0(80), T0(81), 'albergo', C_([9.75, 1.0, -0.35], [8.0, 0.75, -1.2], 40), C_([9.6, 0.98, -0.5], [8.0, 0.75, -1.2], 40), io, (t) => {
    S.albergo.update(t, { allarme: 0, fumo: 0 });
    const no = sm(e.vogliono - 0.6, e.vogliono - 0.3, t);
    sta('receptionist', sc('albergo'), 8.0, 0, -1.75, 0, { faccia: faccia('receptionist', t, { bocca: no > 0.5 ? 'piatta' : 'sorriso', ...se(no > 0.5, { sopracciglia: 'giu' }) }), testa: [0, 0.25 * no * Math.sin(t * 9), 0],
      ...(no > 0.1 ? { mira: { D: { p: V(8.15, 0.82, -1.15), forma: 'aperta', giro: -1.4 } } } : { braccia: giu2 }) });
    sta('gue_adulto', sc('albergo'), 7.85, 0, -0.62, PI, { faccia: faccia('gue_adulto', t, { bocca: no > 0.5 ? 'triste' : 'mezzo', ...se(no > 0.5, { sopracciglia: 'su' }) }), braccia: giu2 });
  }, { dof: 0.6, post: (ctx, t) => bolla(ctx, 'receptionist', 'NO.', e.vogliono - 0.3, T0(81), t, { dim: 46 }) });
  // 13c · «In uno, per una sigaretta, scoppia un incendio. E tu scappi»: il corridoio, l'allarme, il fumo, Guè che corre fuori dal fumo
  const corre = (n, padre, da, a, t0, t1, t, o = {}) => {
    const k = clamp((t - t0) / (t1 - t0)), x = lerp(da[0], a[0], k), z = lerp(da[1], a[1], k), ry = Math.atan2(a[0] - da[0], a[1] - da[1]);
    const v = 2.3, s1 = Math.sin(t * 7 * v);
    return sta(n, padre, x, 1.4 * dondola(t, v), z, ry, { ...(o.posa || {}), passo: s1, chino: [0.14, 0],
      braccia: { S: { gomito: [0.04, -0.06, -0.1 * s1], mano: [0.03, -0.08, 0.1 - 0.2 * s1], forma: 'pugno' }, D: { gomito: [0.04, -0.06, 0.1 * s1], mano: [0.03, -0.08, 0.1 + 0.2 * s1], forma: 'pugno' } } });
  };
  sh(T0(81), T0(82), 'albergo', C_([0.25, 0.95, 0.95], [0, 0.85, -6], 44), C_([0.2, 0.92, 0.7], [0, 0.82, -4], 46), io, (t) => {
    S.albergo.update(t, { allarme: t > e.scoppia - 0.1 ? 1 : 0, fumo: sm(e.sigaretta - 0.2, e.incendio + 0.8, t) });
    if (t > e.scappi - 1.0) corre('gue_adulto', sc('albergo'), [0.05, -6.4], [0.0, -0.4], e.scappi - 1.0, T0(82) + 0.5, t, { posa: { faccia: faccia('gue_adulto', t, { bocca: 'o', sopracciglia: 'preoccupate' }) } });
  }, { espo: 1.1, scuoti: [e.scoppia, 0.4, 0.02] });
  // 13d · «E ci sono le droghe»: la stanza buia, Guè sul letto con la testa fra le mani (niente di esplicito)
  sh(T0(82), T0(83), 'albergo', C_([-8.95, 0.82, -0.45], [-7.75, 0.6, -1.4], 40), C_([-8.85, 0.8, -0.6], [-7.75, 0.6, -1.4], 40), io, (t) => {
    S.albergo.update(t, { allarme: 0, fumo: 0 });
    siede('gue_adulto', sc('albergo'), -7.7, -1.35, -PI / 2, { faccia: faccia('gue_adulto', t, { bocca: 'triste', sopracciglia: 'preoccupate', occhi: 'chiusi' }), chino: [0.22, 0], testa: [0.2, 0, 0],
      braccia: { S: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17, 0.09], forma: 'aperta' }, D: { gomito: [0.06, -0.01, 0.12], mano: [-0.02, 0.17, 0.09], forma: 'aperta' } } }, 0.365);
  }, { espo: 1.4, fill: 0.4, dof: 0.6 });
  // 13e · «Un giorno, in TV, dirai: Non le consiglio a nessuno. Mi hanno rovinato»
  const inTv = (t, o = {}) => { S.tv.update(t);
    siede('gue_oggi', sc('tv'), 0.55, 0.02, -0.75, { faccia: faccia('gue_oggi', t, { bocca: 'piatta', ...(o.gf || {}) }), guarda: V(-0.55, 0.75, 0.02), ...(o.g || {}) }, 0.35);
    siede('intervistatrice', sc('tv'), -0.55, 0.02, 0.75, { faccia: faccia('intervistatrice', t, { bocca: 'piatta', ...(o.iv || {}) }), guarda: V(0.55, 0.75, 0) }, 0.35); };
  sh(T0(83), T0(84), 'tv', C_([-0.2, 1.0, 2.5], [0.4, 0.62, -0.1], 38), C_([-0.05, 0.96, 2.1], [0.45, 0.64, -0.1], 38), io, (t) => inTv(t, {
    gf: { bocca: parla(t, e.non83 - 0.05, F(83), 'aperta', 'piatta'), sopracciglia: 'giu' },
    g: { braccia: { D: { gomito: [0.06, -0.02, 0.1], mano: [0.08, 0.02 + 0.03 * Math.sin(t * 3), 0.16], forma: 'aperta' } } } }), { espo: 1.2, dof: 0.6 });

  // ================================================================ 14. via «Pequeno»: solo Guè; la tequila
  ETA.push([T0(84), 40, 2021]);
  const soloGue = (i) => (i < 3 ? 1 : 0);                           // l'insegna: G U È accese, PEQUENO spento
  const sottoInsegna = (t, o = {}) => sta('gue_oggi', sc('insegna'), o.x ?? 0, 0, o.z ?? -0.85, o.ry ?? 0, { faccia: faccia('gue_oggi', t, { bocca: 'piatta', ...(o.f || {}) }), braccia: giu2, ...(o.p || {}) });
  // 14a · «Novembre 2021. Hai quarant'anni»: sotto l'insegna GUÈ PEQUENO
  sh(T0(84), T0(85), 'insegna', C_([0.5, 1.05, 3.0], [0, 1.1, -1.3], 42), C_([0.3, 1.0, 2.4], [0, 1.1, -1.3], 42), io, (t) => {
    S.insegna.update(t, { lettere: null, telo: 0, manifesto: 0 }); sottoInsegna(t);
  }, { espo: 1.2 });
  // 14b · «…togli Pequeno dal tuo nome»: le lettere di PEQUENO si spengono una dopo l'altra
  sh(T0(85), T0(86), 'insegna', C_([0.95, 0.55, 1.7], [0.0, 1.3, -1.3], 44), C_([0.85, 0.58, 1.5], [0.0, 1.32, -1.3], 44), io, (t) => {
    S.insegna.update(t, { lettere: (i, tt) => (i < 3 ? 1 : tremola(1 - sm(e.togli - 0.05 + (i - 3) * 0.11, e.togli + 0.2 + (i - 3) * 0.11, tt), tt, i)), telo: 0, manifesto: 0 });
    const su = sm(e.togli - 0.6, e.togli - 0.2, t);
    sottoInsegna(t, { f: { bocca: t > e.togli + 0.8 ? 'mezzo' : 'piatta' }, p: { testa: [-0.35 * su, 0, 0] } });
  }, { espo: 1.2 });
  // 14c · «Sono diventato abbastanza grande, posso togliere Pequeno dal mio nome»
  sh(T0(86), T0(87), 'insegna', C_([0.3, 1.0, 1.25], [0, 1.02, -0.85], 38), C_([0.25, 1.0, 1.05], [0, 1.0, -0.85], 38), io, (t) => {
    S.insegna.update(t, { lettere: soloGue, telo: 0, manifesto: 0 });
    sottoInsegna(t, { f: { bocca: parla(t, e.sono86 - 0.05, F(86), 'aperta', 'mezzo'), sopracciglia: 'alzate' } });
  }, { espo: 1.2, dof: 0.6, fill: 2.4 });
  // 14d · «Da quel giorno sei solo Guè»: la camera si allontana, accesa solo la scritta GUÈ
  sh(T0(87), T0(88), 'insegna', C_([0, 1.05, 1.6], [0, 1.15, -1.3], 44), C_([0, 1.35, 4.2], [0, 1.2, -1.3], 44), svelto, (t) => {
    S.insegna.update(t, { lettere: soloGue, telo: 0, manifesto: 0 }); sottoInsegna(t, { f: { bocca: 'sorriso' } });
  }, { espo: 1.2 });
  // 14e · «E lanci perfino una tequila tutta tua: si chiama Tequiero»: il bancone, la bottiglia
  sh(T0(88), T0(89), 'insegna', C_([12.4, 0.95, 1.5], [12.0, 0.8, -0.9], 27), C_([12.35, 0.93, 1.25], [12.0, 0.8, -0.9], 27), io, (t) => {
    S.insegna.update(t, { lettere: soloGue, telo: 0, manifesto: 0 });
    const mostra = sm(e.tequila - 0.4, e.tequila, t);
    sta('gue_oggi', sc('insegna'), 12.4, 0, -1.3, -0.15, { faccia: faccia('gue_oggi', t, { bocca: 'sorriso', sopracciglia: 'alzate', occhialiSole: true }),
      ...(mostra > 0.05 ? { mira: { S: { p: V(lerp(12.3, 12.08, mostra), lerp(0.5, 0.68, mostra), -0.8), forma: 'aperta', giro: 0.4 } } } : { braccia: giu2 }) });
  }, { espo: 1.1, dof: 0.8, post: (ctx, t) => D.dato(ctx, t, e.tequiero - 0.4, T0(89), { etichetta: 'LA SUA TEQUILA', numero: 'TEQUIERO' }) });

  // ================================================================ 15. il ritorno del Club Dogo, Sanremo, il Forum, San Siro
  ETA.push([T0(89), 43, 2024]);
  // 15a · «Poi, dopo otto anni, il Club Dogo torna»: i tre di spalle, l'insegna che si riaccende
  sh(T0(89), T0(90), 'studio', C_([-0.7, 0.95, 2.15], [-0.6, 1.15, -2.0], 46), C_([-0.65, 0.98, 1.85], [-0.6, 1.2, -2.0], 46), io, (t) => {
    S.studio.update(t, { neonK: (i) => tremola(sm(e.torna - 0.2 + i * 0.09, e.torna + 0.05 + i * 0.09, t), t, i), dischi: true });
    const su = V(-0.6, 1.5, -2.2);
    sta('donjoe', sc('studio'), -1.2, 0, 0.25, PI, { faccia: faccia('donjoe', t, {}), guarda: su });
    sta('gue_oggi', sc('studio'), -0.6, 0, 0.15, PI, { faccia: faccia('gue_oggi', t, {}), guarda: su });
    sta('jake', sc('studio'), 0.0, 0, 0.25, PI, { faccia: faccia('jake', t, {}), guarda: su });
  }, { dof: 0.5, post: (ctx, t) => D.dato(ctx, t, e.otto - 0.3, T0(90), { etichetta: 'DOPO', numero: '8 ANNI' }) });
  // 15b · «Gennaio 2024: esce il disco Club Dogo. Primo in classifica»
  sh(T0(90), T0(91), 'studio', C_([0.42, 1.0, 1.6], [0.22, 0.74, -1.05], 44), C_([0.34, 0.98, 1.38], [0.22, 0.74, -1.05], 44), io, (t) => {
    S.studio.update(t, { neonK: 1, dischi: true });
    const su = sm(e.primo90 - 0.2, e.primo90 + 0.2, t) > 0.5;
    studioTre(t, { gue: 'gue_oggi', jake: 'jake', g: { faccia: faccia('gue_oggi', t, { bocca: su ? 'sorrisone' : 'mezzo' }), ...se(su, { braccia: festa(t) }) },
      j: { faccia: faccia('jake', t, { bocca: su ? 'sorrisone' : 'sorriso' }), ...se(su, { braccia: festa(t, 1) }) } });
  }, { dof: 0.8, post: (ctx, t) => { D.cdPop(ctx, t, e.disco90 - 0.25, T0(91) + 0.1, 'CLUB DOGO', { colori: ['#101014', '#8A1E2A'], seme: 21 });
    D.bollino(ctx, t, e.primo90 - 0.15, T0(91) + 0.1, '1°', W * 0.86, H * 0.2, { sotto: 'IN CLASSIFICA' }); } });
  // Sanremo: i quattro sul palco, ognuno col suo microfono
  const quattro = [['gue_sanremo', -1.2], ['geolier', -0.4], ['luche', 0.4], ['gigi', 1.2]];   // (5/12) Guè col cappello nero a tesa, come nelle foto della serata
  const sanremo = (t, o = {}) => {
    const mics = [OGG.mic, OGG.mic2, OGG.mic3, OGG.mic4];
    quattro.forEach(([n, x], i) => {
      const p = sta(n, sc('teatro'), x, 0.6, -1.7, -x * 0.12, { faccia: faccia(n, t, { bocca: o.bocca ? o.bocca(i) : bocca(t + i * 0.3, 'aperta', 'mezzo'), ...(o.f ? o.f(i) : {}) }),
        braccia: o.braccia ? o.braccia(i) : { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 }, S: { gomito: [0.04, -0.08, 0.08], mano: [0.06, -0.06, 0.14], forma: 'aperta' } } });
      if (!o.braccia) inMano(mics[i], sc('teatro'), p, 'D', { dir: bocca3(p).sub(V().setFromMatrixPosition(p.mani.D.matrixWorld)) });
    });
  };
  // 15c · «Febbraio: Sanremo»
  sh(T0(91), T0(92), 'teatro', C_([0.2, 2.5, 7.6], [0, 1.3, -2.0], 44), C_([0.1, 2.2, 6.4], [0, 1.25, -2.0], 44), io, (t) => { S.teatro.update(t, { fischi: 0 }); sanremo(t); },
    { post: (ctx, t) => D.dato(ctx, t, e.sanremo91 - 0.6, T0(92), { etichetta: 'FEBBRAIO 2024', numero: 'SANREMO' }) });
  // 15d · «Nella serata delle cover sali sul palco con Geolier, Luchè e Gigi D'Alessio»
  sh(T0(92), T0(93), 'teatro', C_([0.3, 1.2, 1.3], [0, 1.1, -1.7], 40), C_([0.15, 1.18, 1.05], [0, 1.1, -1.7], 40), io, (t) => { S.teatro.update(t, { fischi: 0 }); sanremo(t); },
    { post: (ctx, t) => { pill(ctx, 'geolier', 'GEOLIER', e.geolier - 0.15, T0(93), t); pill(ctx, 'luche', 'LUCHÈ', e.luche - 0.15, T0(93), t, { dy: 0.2 }); pill(ctx, 'gigi', "GIGI D'ALESSIO", e.gigi - 0.15, T0(93), t); } });
  // 15e · «Vincete.»: la festa e il lampo; 15f · «E il teatro vi fischia»: dal palco, la platea che fischia
  const vince = R(93) + 0.95;
  sh(T0(93), vince, 'teatro', C_([0.15, 1.2, 1.1], [0, 1.1, -1.7], 40), C_([0.1, 1.18, 0.95], [0, 1.1, -1.7], 40), io, (t) => {
    S.teatro.update(t, { fischi: 0 });
    sanremo(t, { bocca: () => 'sorrisone', f: () => ({ occhi: 'felici' }), braccia: (i) => festa(t, i) });
  }, { bianco: (t) => 0.4 * Math.max(0, 1 - Math.abs(t - e.vincete) / 0.25) });
  sh(vince, T0(94), 'teatro', C_([0.7, 1.3, -3.4], [0, 1.0, 4.0], 46), C_([0.55, 1.35, -3.6], [0, 1.0, 4.0], 46), io, (t) => {
    S.teatro.update(t, { fischi: t > e.fischia - 0.15 ? 1 : 0, luce: 0.25, lucido: 0 });
    sanremo(t, { bocca: () => 'o', braccia: () => giu2 });
  }, { espo: 1.0, fill: 0, post: (ctx, t) => [[0.2, 0.58, 0], [0.5, 0.48, 0.22], [0.78, 0.6, 0.1], [0.35, 0.72, 0.35], [0.65, 0.74, 0.28]].forEach(([x, y, d]) => {
    const k = clamp((t - e.fischia + 0.05 - d) / 0.25); if (k > 0) D.fumetto(ctx, W * x, H * y, 'FIII!', k, { dim: 40 }); }) });
  // 15g · «Poi il Forum di Milano: dieci sere, tutte esaurite»
  sh(T0(94), T0(95), 'palco', C_([2.2, 2.3, 6.8], [0, 1.4, -1.6], 44), C_([1.3, 2.0, 5.4], [0, 1.35, -1.6], 44), io, (t) => {
    concerto(t, { scritta: 'CLUB DOGO', sotto: 'FORUM · MILANO', telefoni: 0.5 });
    sta('gue_oggi', sc('palco'), 0, 0.5 + 0.02 * Math.max(0, Math.sin(t * PI * 3 + 0.7)), -1.6, 0, { faccia: faccia('gue_oggi', t, { bocca: bocca(t, 'aperta', 'sorrisone'), occhialiSole: true }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 }, S: rappa(t).S } });
  }, { post: (ctx, t) => D.dato(ctx, t, e.dieci94 - 0.35, T0(95), { etichetta: 'FORUM DI MILANO', numero: '10 SERE', unita: 'TUTTE ESAURITE' }) });
  // 15h · «E il 28 giugno, San Siro»: lo stadio pieno dall'alto
  sh(T0(95), T0(96), 'stadio', C_([30, 26, 8], [-24, 6, 0], 46), C_([22, 21, 6], [-25, 6, 0], 46), io, (t) => { S.stadio.update(t, { telefoni: 0.85, dim: 0.5 }); },
    { post: (ctx, t) => D.dato(ctx, t, e.giugno95 - 0.6, T0(96), { etichetta: '28 GIUGNO 2024', numero: 'SAN SIRO' }) });
  // 15i · «Con te, Jake e Don Joe salgono Marracash, Elodie, Sfera Ebbasta, Lazza»: gli ospiti entrano dalle quinte
  const sette = [['marracash', -2.7, -1], ['elodie', -1.8, -1], ['jake', -0.9, 0], ['gue_oggi', 0, 0], ['donjoe', 0.9, 0], ['sfera', 1.8, 1], ['lazza', 2.7, 1]];
  sh(T0(96), T0(97), 'palco', C_([0, 2.0, 2.2], [0, 1.25, -1.6], 56), C_([0, 1.95, 2.0], [0, 1.25, -1.6], 56), io, (t) => {
    S.palco.update(t, { scritta: 'CLUB DOGO', sotto: 'SAN SIRO', colore: GIALLO, schermoK: 0.75, fari: 0.8, segui: 0.2, fronte: 1, folla: 1, salta: 1, mic: 0, telefoni: 0.3, aperto: true, coriandoli: 0.6, ritmo: 4,
      ...(window.__copertinaPalco || {}) });                                           // la copertina (prova_cam.mjs, job con win): lo schermo
    const entra = { marracash: [e.marra96, 1.4], elodie: [e.elodie, 1.9], sfera: [e.sfera96, 1.9], lazza: [e.lazza, 1.4] };
    for (const [n, x, lato] of sette) {
      const f = x * 1.3, posa = { faccia: faccia(n, t, { bocca: bocca(t + f, 'aperta', 'sorrisone') }), braccia: rappa(t + f) };
      if (entra[n]) { const [te, d] = entra[n]; if (t < te - d) continue;
        cammina(n, sc('palco'), [lato * 5.2, -2.3], [x, -1.6], te - d, te + 0.1, t, { y: 0.5, posa: { faccia: faccia(n, t, { bocca: 'sorrisone' }) }, dopo: { ...posa, ry: 0 } }); }
      else sta(n, sc('palco'), x, 0.5 + 0.02 * Math.max(0, Math.sin(t * PI * 3 + f)), -1.6, 0, posa);
    }
  }, { post: (ctx, t) => { pill(ctx, 'jake', 'JAKE LA FURIA', e.jake96 - 0.15, T0(97), t); pill(ctx, 'donjoe', 'DON JOE', e.donjoe96 - 0.15, T0(97), t, { dy: 0.22 });
    pill(ctx, 'marracash', 'MARRACASH', e.marra96 - 0.05, T0(97), t, { dy: 0.22 }); pill(ctx, 'elodie', 'ELODIE', e.elodie - 0.05, T0(97), t);
    pill(ctx, 'sfera', 'SFERA EBBASTA', e.sfera96 - 0.05, T0(97), t); pill(ctx, 'lazza', 'LAZZA', e.lazza - 0.05, T0(97), t, { dy: 0.22 }); } });
  // 15j · «Il bambino che a scuola abbassava la testa,» (il cortile, il bambino sulla panchina) «adesso ha davanti uno stadio» (Guè di spalle sul palco)
  sh(T0(97), e.adesso97 - 0.12, 'cortile', C_([-2.95, 0.62, -0.45], [-3.6, 0.42, -1.62], 36), C_([-3.0, 0.6, -0.6], [-3.6, 0.42, -1.62], 34), io, (t) => {
    S.cortile.update(t, {});
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'triste', sopracciglia: 'preoccupate' }), testa: [0.45, 0, 0], chino: [0.1, 0],
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] } } });
  }, { dof: 0.8 });
  sh(e.adesso97 - 0.12, T0(98), 'stadio', C_([-18.4, 2.95, 0.9], [8, 4.5, -3], 52), C_([-18.0, 3.2, 0.6], [8, 5, -2], 52), io, (t) => {
    S.stadio.update(t, { telefoni: 1, dim: 0.35 });
    sta('gue_oggi', sc('stadio'), -16.6, 2.0, 0, PI / 2, { faccia: faccia('gue_oggi', t, { bocca: 'sorriso' }),
      braccia: { S: { gomito: [0.06, 0.04, 0.02], mano: [0.08, 0.18, 0.04], forma: 'aperta' }, D: giu2.D } });
  }, { fill: 1.2 });

  // ================================================================ 16. Tropico del Capricorno, il mondo, Belve, l'occhio
  ETA.push([T0(98), 44, 2025]);
  // 16a · «Gennaio 2025: il tuo disco Tropico del Capricorno è primo in Italia»: Guè col mappamondo
  sh(T0(98), T0(99), 'studio', C_([0.1, 0.95, 1.95], [1.25, 0.72, 0.1], 40), C_([0.2, 0.93, 1.7], [1.2, 0.72, 0.1], 40), io, (t) => {
    S.studio.update(t, { neonK: 1, dischi: true, globo: true, pins: 0.35 * sm(e.primo98 - 0.3, e.primo98 + 1.5, t) });
    sta('gue_oggi', sc('studio'), 0.6, 0, 0.05, 1.0, { faccia: faccia('gue_oggi', t, { bocca: t > e.primo98 ? 'sorrisone' : 'sorriso' }), mira: { D: { p: V(0.92, 0.62, 0.22), forma: 'aperta', giro: -0.6 } } });
  }, { dof: 0.6, fill: 0.7, espo: 0.85, post: (ctx, t) => { D.cdPop(ctx, t, e.disco98 - 0.25, T0(99) + 0.1, 'TROPICO DEL\nCAPRICORNO', { sopra: 'GUÈ', colori: ['#0E2A2A', '#2A9A8A'], seme: 23 });
    D.bollino(ctx, t, e.primo98 - 0.15, T0(99) + 0.1, '1°', W * 0.86, H * 0.2, { sotto: 'IN ITALIA' }); } });
  // 16b · «…è l'album nuovo più ascoltato su Spotify nel mondo, Stati Uniti esclusi»: il mappamondo che gira e si accende
  sh(T0(99), T0(100), 'studio', C_([1.42, 0.72, 0.9], [1.0, 0.5, 0.3], 34), C_([1.34, 0.7, 0.76], [1.0, 0.5, 0.3], 34), io, (t) => {
    S.studio.update(t, { neonK: 1, dischi: true, globo: true, pins: 0.35 + 0.65 * sm(R(99), e.mondo99 + 0.3, t) });
  }, { dof: 1, fill: 0.35, espo: 0.85, post: (ctx, t) => D.dato(ctx, t, e.ascoltato - 0.5, T0(100), { etichetta: 'ALBUM NUOVO PIÙ ASCOLTATO SU SPOTIFY', numero: 'N.1 NEL MONDO', unita: 'USA ESCLUSI' }) });
  // 16c · «Giugno 2025: vai in TV, a Belve, e racconti tutto»
  sh(T0(100), T0(101), 'tv', C_([0.0, 1.05, 2.7], [0, 0.6, 0], 40), C_([0.0, 1.0, 2.3], [0, 0.6, 0], 40), io, (t) => inTv(t, { gf: { bocca: parla(t, e.racconti - 0.1, F(100), 'aperta', 'piatta') } }),
    { espo: 1.2, dof: 0.6, post: (ctx, t) => D.scritta(ctx, '«BELVE»', W / 2, H * 0.17, sm(e.belve - 0.15, e.belve + 0.25, t) * (1 - sm(T0(101) - 0.3, T0(101), t)), { dim: 110, colore: '#FFFFFF', glow: 'rgba(120,160,255,0.9)' }) });
  // 16d · «Ti chiedono dell'occhio»: il viso da vicino, il cerchio
  sh(T0(101), T0(102), 'tv', C_([0.05, 0.9, 0.8], [0.52, 0.86, 0.0], 32), C_([0.12, 0.88, 0.66], [0.52, 0.86, 0.0], 32), io, (t) => inTv(t, { iv: { bocca: parla(t, R(101), F(101), 'aperta', 'piatta') }, gf: { sopracciglia: 'su' } }),
    { espo: 1.2, dof: 1, post: (ctx, t) => anelloOcchio(ctx, 'gue_oggi', e.occhio101 - 0.1, T0(102) - 0.05, t) });
  // 16e · «Avrei potuto operarmi, ma ho scelto di non farlo»
  sh(T0(102), T0(103), 'tv', C_([-0.15, 0.88, 1.2], [0.5, 0.66, 0.0], 36), C_([-0.1, 0.86, 1.05], [0.5, 0.66, 0.0], 36), io, (t) => inTv(t, {
    gf: { bocca: parla(t, e.avrei - 0.1, F(102), 'aperta', 'mezzo'), sopracciglia: 'alzate' },
    g: { braccia: { D: { gomito: [0.06, -0.02, 0.1], mano: [0.08, 0.02 + 0.03 * Math.sin(t * 3), 0.16], forma: 'aperta' } } } }), { espo: 1.2, dof: 0.8 });
  // 16f · «Fa parte della mia identità, del mio volto, e anche del mio percorso»: lo specchio della cameretta, oggi sorride
  sh(T0(103), T0(104), 'cameretta', C_([1.9, 0.86, -1.4], [0.4, 0.8, -1.42], 44), C_([1.9, 0.86, -1.4], [0.4, 0.81, -1.42], 38), io, (t) => {
    S.cameretta.update(t, { modo: 'giorno' });
    sta('gue_oggi', sc('cameretta'), SPX, 0, SPZ, PI / 2, { faccia: faccia('gue_oggi', t, { bocca: t > e.percorso - 0.2 ? 'sorriso' : 'mezzo', sopracciglia: 'grosse' }) });
  }, { specchio: true, dof: 1, fill: 2.4 });

  // ================================================================ 17. dieci anni di Santeria, l'Ippodromo, il tour «Il Guercio nei palasport», il disco nuovo
  ETA.push([T0(104), 45, 2026]);
  // 17a · «Settembre 2026: dieci anni di Santeria»
  sh(T0(104), T0(105), 'palco', C_([0.1, 1.3, 1.4], [0.55, 1.05, -1.6], 38), C_([0.05, 1.28, 1.15], [0.55, 1.05, -1.6], 38), io, (t) => {
    S.palco.update(t, { scritta: 'SANTERIA', sotto: '10 ANNI', colore: '#FF7A2A', fari: 1, segui: 0.5, folla: 1, salta: 1, mic: 0, telefoni: 0.5, aperto: true, ritmo: 4 }); dueSulPalco(t, { gue: 'gue_oggi' });
  }, { post: (ctx, t) => { D.cdPop(ctx, t, e.santeria104 - 0.3, T0(105) + 0.1, 'SANTERIA', SANT); D.bollino(ctx, t, e.dieci104 - 0.1, T0(105) + 0.1, '10', W * 0.86, H * 0.2, { sotto: 'ANNI' }); } });
  // 17b · «Con Marracash, all'Ippodromo di San Siro, davanti a più di cinquantamila persone in due sere»: da dietro la folla, all'aperto
  sh(T0(105), T0(106), 'palco', C_([3.2, 3.8, 11.5], [0, 1.3, -2.0], 46), C_([1.8, 3.2, 9.5], [0, 1.3, -2.0], 46), io, (t) => {
    S.palco.update(t, { scritta: 'SANTERIA', sotto: 'IPPODROMO · SAN SIRO', colore: '#FF7A2A', fari: 1, segui: 0.5, folla: 1, salta: 1, mic: 0, telefoni: 0.7, aperto: true, ritmo: 4 }); dueSulPalco(t, { gue: 'gue_oggi' });
  }, { post: (ctx, t) => D.dato(ctx, t, e.cinquantamila - 0.35, T0(106), { etichetta: 'PIÙ DI', numero: '50.000', unita: 'PERSONE IN 2 SERE' }) });
  // 17c · «Marracash chiede chi c'era già dieci anni prima»
  sh(T0(106), e.folla106 - 0.3, 'palco', C_([-0.5, 1.15, 0.75], [0.2, 1.05, -1.6], 36), C_([-0.4, 1.13, 0.55], [0.2, 1.05, -1.6], 36), io, (t) => {
    S.palco.update(t, { scritta: 'SANTERIA', sotto: '10 ANNI', colore: '#FF7A2A', fari: 0.7, segui: 0.6, folla: 1, salta: 0, mic: 0, telefoni: 0.7, aperto: true, ritmo: 4 });
    const mk = sta('marracash', sc('palco'), 0.6, 0.5, -1.6, -0.2, { faccia: faccia('marracash', t, { bocca: parla(t, e.chiede - 0.1, e.prima106 + 0.45, 'aperta', 'sorriso'), sopracciglia: 'alzate' }),
      braccia: { D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.2], forma: 'presa', giro: -1.4 } }, mira: { S: { p: V(0.0, 1.0, 2.0), forma: 'indice' } } });
    inMano(OGG.mic2, sc('palco'), mk, 'D', { dir: bocca3(mk).sub(V().setFromMatrixPosition(mk.mani.D.matrixWorld)) });
    const g = sta('gue_oggi', sc('palco'), -0.6, 0.5, -1.6, 0.2, { faccia: faccia('gue_oggi', t, { bocca: 'sorriso' }), guarda: V(0.6, 0.95, -1.6), braccia: { D: { gomito: [0.04, -0.1, 0.06], mano: [0.02, -0.12, 0.14], forma: 'presa', giro: -1.2 }, S: giu2.S } });
    inMano(OGG.mic, sc('palco'), g, 'D', { dir: V(0, 1, 0.3) });
  });
  // 17d · «E la folla esplode»: dal palco, la folla che salta, i coriandoli
  sh(e.folla106 - 0.3, T0(107), 'palco', C_([0.8, 1.45, -3.1], [0, 1.0, 6.0], 50), C_([0.6, 1.7, -2.9], [0, 1.1, 6.0], 50), io, (t) => {
    const ex = sm(e.esplode - 0.1, e.esplode + 0.2, t);
    S.palco.update(t, { scritta: 'SANTERIA', sotto: '10 ANNI', colore: '#FF7A2A', fari: 0.6 + 0.4 * ex, segui: 0.5, folla: 1, salta: ex > 0.5 ? 1 : 0, mic: 0, telefoni: 0.7 + 0.3 * ex, aperto: true, coriandoli: ex, ritmo: 4 });
    dueSulPalco(t, { gue: 'gue_oggi', salta: ex, ...se(ex > 0.5, { braccia: (f) => festa(t, f) }) });
  }, { bianco: (t) => 0.35 * Math.max(0, 1 - Math.abs(t - e.esplode) / 0.3) });
  // 17e · «Pochi giorni dopo annunci il tuo nuovo tour nei palazzetti»: il manifesto coperto dal telo, accanto l'insegna GUÈ
  sh(T0(107), T0(108), 'insegna', C_([2.75, 1.15, 1.75], [2.75, 1.1, -1.3], 44), C_([2.75, 1.15, 1.5], [2.75, 1.1, -1.3], 44), io, (t) => {
    S.insegna.update(t, { lettere: soloGue, telo: 0, manifesto: 1.0 });
    sta('gue_oggi', sc('insegna'), 2.1, 0, -0.95, 0.35, { faccia: faccia('gue_oggi', t, { bocca: 'mezzo', sopracciglia: 'alzate' }), mira: { D: { p: V(2.45, 1.0, -1.22), forma: 'presa', giro: -1.0 } } });
  }, { espo: 1.2 });
  // 17f · «Il titolo? Il Guercio nei palasport»: il telo cade
  sh(T0(108), T0(110), 'insegna', C_([2.4, 1.15, 1.8], [3.2, 1.25, -1.33], 40), C_([3.0, 1.25, 0.85], [3.2, 1.28, -1.33], 38), io, (t) => {
    const kt = sm(e.il109 - 0.1, e.il109 + 0.9, t);
    S.insegna.update(t, { lettere: soloGue, telo: kt, manifesto: 1.0 + 0.3 * sm(e.il109 - 0.1, e.il109 + 0.3, t) });
    sta('gue_oggi', sc('insegna'), 2.1, 0, -0.95, 0.35, { faccia: faccia('gue_oggi', t, { bocca: kt > 0.3 ? 'sorrisone' : 'mezzo' }),
      mira: { D: { p: V(2.45, lerp(1.0, 0.5, kt), lerp(-1.22, -1.0, kt)), forma: 'presa', giro: -1.0 } } });
  }, { espo: 1.2, bianco: (t) => 0.2 * Math.max(0, 1 - Math.abs(t - e.il109 - 0.3) / 0.3) });
  // 17g · «Il soprannome con cui ti prendevano in giro, adesso è stampato sui biglietti»: il cortile vuoto, le voci di allora, il biglietto
  sh(T0(110), T0(111), 'cortile', C_([-1.3, 1.3, 2.9], [-3.4, 0.6, -1.6], 40), C_([-1.6, 1.15, 2.3], [-3.4, 0.6, -1.6], 40), io, (t) => {
    S.cortile.update(t, { modo: 'tramonto' });
  }, { dof: 0.6, post: (ctx, t) => {
    [[0.3, 0.3, 0], [0.64, 0.24, 0.35], [0.46, 0.52, 0.7]].forEach(([x, y, d]) => { const k = clamp((t - e.soprannome110 - d) / 0.3) * (1 - sm(e.adesso110 - 0.4, e.adesso110 - 0.1, t));
      if (k > 0) { ctx.save(); ctx.globalAlpha = 0.75; D.fumetto(ctx, W * x, H * y, 'GUERCIO!', k, { colore: GIALLO, dim: 44 }); ctx.restore(); } });
    D.bigliettoPop(ctx, t, e.stampato - 0.35, T0(111) + 0.1); } });
  // 17h · «E nel 2027 arriverà un disco nuovo»: Guè in cabina che registra, il disco col punto di domanda
  sh(T0(111), T0(112), 'studio', C_([1.38, 0.98, -1.38], [1.72, 0.86, -2.12], 46), C_([1.45, 0.96, -1.46], [1.72, 0.86, -2.12], 44), io, (t) => cabina(t, 'gue_oggi'),
    { dof: 0.8, fill: 2.2, post: (ctx, t) => D.cdPop(ctx, t, e.disco111 - 0.25, T0(112) + 0.1, '?', { sopra: 'GUÈ · 2027', colori: ['#16161A', '#3A3A44'], seme: 29, x: W * 0.22 }) });

  // ================================================================ 18. la fine: il palco con la scritta GUÈ; il bambino che adesso alza la testa
  ETA.push([T0(112), null, 0]);
  sh(T0(112), T0(113), 'palco', C_([0.15, 1.55, 1.1], [0, 1.25, -1.6], 36), C_([0.6, 2.4, 8.5], [0, 1.6, -1.6], 42), io, (t) => {
    S.palco.update(t, { scritta: 'GUÈ', colore: GIALLO, fari: 1, segui: 0.35, folla: 1, salta: 0.3, mic: 1, telefoni: 0.8 });
    const su = sm(e.vita112 - 0.3, e.vita112 + 0.3, t);
    sta('gue_oggi', sc('palco'), 0, 0.5, -1.62, 0, { faccia: faccia('gue_oggi', t, { bocca: 'sorriso' }),
      braccia: { S: { gomito: [0.06, lerp(-0.1, 0.06, su), 0.04], mano: [0.08, lerp(-0.18, 0.22, su), 0.05], forma: 'aperta' }, D: { gomito: [0.05, -0.05, 0.1], mano: [0.0, 0.04, 0.22], forma: 'presa', giro: -1.4 } } });
  });
  sh(T0(113), e.fine + 1, 'cortile', C_([-3.05, 0.68, 0.35], [-3.15, 0.5, -1.62], 36), C_([-3.15, 0.64, 0.05], [-3.2, 0.52, -1.62], 34), io, (t) => {
    S.cortile.update(t, { modo: 'tramonto' });
    siedePanca('gue_bimbo', 0, 0.05, { faccia: faccia('gue_bimbo', t, { bocca: 'sorriso', sopracciglia: 'alzate' }), guarda: V(-3.05, 0.68, 0.35),
      braccia: { S: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] }, D: { gomito: [0.03, -0.1, 0.06], mano: [0.0, -0.15, 0.12] } } });
  }, { dof: 0.8, post: (ctx, t) => D.commenti(ctx, t, e.scrivilo - 0.1) });
}
const F = (n) => { let f = 0; for (const x of WORDS) if (x[3] === n) f = x[1]; return f; };   // la fine di una frase

// ------------------------------------------------------------------ le cose disegnate sopra le persone
const schermo = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; };
function sopraTesta(n, dy = 0) { const p = P[n]; if (!p.g.parent) return null; const v = p.cima ? p.cima() : p.dove(p.testa).add(V(0, 0.16, 0)); v.y += dy; const s = schermo(v); return s; }
function pill(ctx, n, testo, t0, t1, t, o = {}) {
  const k = sm(t0, t0 + 0.4, t) * (1 - sm(t1 - 0.25, t1, t)); if (k <= 0) return; const s = sopraTesta(n, o.dy || 0); if (!s) return;
  D.nome(ctx, s[0], s[1], testo, k, { colore: o.colore || '#FFFFFF', dim: o.dim || 36 });
  if (o.barrato && t > o.barrato) {                                  // il nome cancellato con una riga rossa
    const kb = clamp((t - o.barrato) / 0.35); ctx.save(); ctx.font = M.font(o.dim || 36, 900, 'Sub'); const wt = ctx.measureText(testo).width / 2 + 10;
    ctx.strokeStyle = '#E62117'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s[0] - wt, s[1] - 40); ctx.lineTo(s[0] - wt + 2 * wt * kb, s[1] - 40 - 14 * kb); ctx.stroke(); ctx.restore(); }
}
function bolla(ctx, n, testo, t0, t1, t, o = {}) {
  const k = clamp((t - t0) / 0.3) * (1 - sm(t1 - 0.2, t1, t)); if (k <= 0) return; const s = sopraTesta(n); if (!s) return;
  D.fumetto(ctx, s[0] + (o.dx || 30), s[1] - 70, testo, k, { colore: o.colore || '#FFFFFF', dim: o.dim || 50, pensiero: !!o.pensiero, coda: o.coda ?? -1 });
}
function anelloOcchio(ctx, n, t0, t1, t) {
  const k = clamp((t - t0) / 0.5) * (1 - sm(t1 - 0.25, t1, t)); if (k <= 0) return;
  const p = P[n]; if (!p.g.parent) return; p.g.updateMatrixWorld(true);
  const R0 = p.S.R, ov = p.S.ovale || [0.94, 1.14, 0.97];
  const loc = V(0.2955 * R0 * ov[0], 0.02 * R0 * ov[1], 0.955 * R0 * ov[2]);
  const [x, y] = schermo(p.testa.localToWorld(loc.clone())), [x2, y2] = schermo(p.testa.localToWorld(loc.clone().add(V(0, 0.5 * R0, 0))));
  D.anello(ctx, x, y, Math.max(28, Math.hypot(x2 - x, y2 - y)), k, t);
}
// la cornice dello specchio (la camera è lo specchio): legno scuro, il filo dorato, un riflesso di luce in diagonale
function specchio(ctx) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.08)'); g.addColorStop(0.56, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(200,220,255,0.06)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#3A2418'; ctx.lineWidth = 120; ctx.beginPath(); ctx.roundRect(0, 0, W, H, 70); ctx.stroke();
  ctx.strokeStyle = '#C9A24E'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(62, 62, W - 124, H - 124, 40); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 18; ctx.beginPath(); ctx.roundRect(72, 72, W - 144, H - 144, 36); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ una inquadratura al tempo t
function inquadratura(t) {
  let s = SH[0]; for (const x of SH) if (t >= x.a) s = x;
  const k = s.e(clamp((t - s.a) / Math.max(0.001, s.b - s.a)));
  if (s.o.camF) { const c = s.o.camF(t); return { ...s, k, cam: c.p, look: c.l, fov: c.f }; }
  return { ...s, k, cam: v3(s.A.p, s.B.p, k), look: v3(s.A.l, s.B.l, k), fov: lerp(s.A.f, s.B.f, k) };
}
let PENNA0 = null;
function scena(t) {
  TT = t;
  for (const p of Object.values(P)) { p.g.visible = false; if (p.g.parent) p.g.parent.remove(p.g); }
  for (const o of Object.values(OGG)) { o.visible = false; if (o.parent) o.parent.remove(o); }
  S.lavoro.scatola.visible = false; S.lavoro.cuffia.visible = false; if (S.lavoro.cuffia.parent) S.lavoro.cuffia.parent.remove(S.lavoro.cuffia);
  if (!PENNA0) PENNA0 = [S.ufficio.penna.position.clone(), S.ufficio.penna.rotation.clone()]; S.ufficio.penna.position.copy(PENNA0[0]); S.ufficio.penna.rotation.copy(PENNA0[1]);
  for (const tl of S.vs.telefoni) tl.position.set(0, -5, 0);
  const q = inquadratura(t); q.prep(t, q.k); return q;
}
function camera(q, t) {
  const p = V(...q.cam), l = V(...q.look);
  if (q.o.scuoti) { const [t0, d, a] = q.o.scuoti; if (t > t0 && t < t0 + d) { const k = 1 - (t - t0) / d; p.add(V((M.hash01(Math.floor(t * 60), 1) - 0.5) * a * k * 2, (M.hash01(Math.floor(t * 60), 2) - 0.5) * a * k * 2, 0)); } }
  cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l); cam.fov = q.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
}

// ------------------------------------------------------------------ le scritte sopra la scena
const TONO = {
  cortile: { ombre: '#1A2430', luci: '#FFE8C8', forza: 0.12 }, milano: { ombre: '#0A1020', luci: '#FFD8A8', forza: 0.16 }, ospedale: { ombre: '#14202A', luci: '#F0F4FF', forza: 0.1 },
  studiolo: { ombre: '#1A1008', luci: '#FFD8A0', forza: 0.14 }, aula: { ombre: '#1A1810', luci: '#FFE8C8', forza: 0.1 }, parco: { ombre: '#18202A', luci: '#FFF0D8', forza: 0.1 },
  cameretta: { ombre: '#141A26', luci: '#FFE0B8', forza: 0.12 }, studio: { ombre: '#140A1A', luci: '#FFD0E0', forza: 0.14 }, lavoro: { ombre: '#141A20', luci: '#F0F4FF', forza: 0.1 },
  ufficio: { ombre: '#1A1A20', luci: '#FFF0E0', forza: 0.08 }, palco: { ombre: '#0A0A1A', luci: '#FFE0F0', forza: 0.12 }, teatro: { ombre: '#120810', luci: '#FFE0D0', forza: 0.12 },
  stadio: { ombre: '#05081A', luci: '#E0E8FF', forza: 0.12 }, tv: { ombre: '#080A18', luci: '#D8E4FF', forza: 0.12 }, insegna: { ombre: '#0A0810', luci: '#FFD0E0', forza: 0.12 },
  albergo: { ombre: '#120C08', luci: '#FFD8B0', forza: 0.12 },
};
function post(ctx, t, q) {
  const vign = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.45, W / 2, H * 0.52, H * 1.0); vign.addColorStop(0, 'rgba(0,0,0,0)'); vign.addColorStop(1, `rgba(0,0,0,${0.38 + (q.o.buio || 0)})`); ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);
  if (q.o.specchio) specchio(ctx);
  if (q.o.bianco) { const k = q.o.bianco(t); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,255,255,${clamp(k)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
  if (q.o.nero) { const k = q.o.nero(t); if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${clamp(k)})`; ctx.fillRect(0, 0, W, H); } }
  if (window.__pulito) { if (window.__copertina) D.copertina(ctx); return; }
  if (q.o.post) q.o.post(ctx, t, q);
  D.eta(ctx, t, ETA);
  D.titolo(ctx, t, R(5) - 0.15, R(6) - 0.35);
  if (!window.__nosub) D.sottotitolo(ctx, t, WORDS, { y: H * 0.875 });
  if (t > e.fine - 0.6) { ctx.fillStyle = `rgba(0,0,0,${sm(e.fine - 0.6, e.fine, t)})`; ctx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ prova a vuoto (render.mjs --secco): la logica senza disegnare il 3D
let PROVA = null;
window.__prova = (t) => {
  try {
    if (!PROVA) { PROVA = document.createElement('canvas'); PROVA.width = W; PROVA.height = H; }
    const q = scena(t); camera(q, t); if ([...cam.position.toArray(), cam.fov].some((x) => !Number.isFinite(x))) throw new Error('camera non valida');
    post(PROVA.getContext('2d'), t, q);
    for (const [n, p] of Object.entries(P)) { if (!p.g.parent || !p.g.visible) continue; p.testa.updateMatrixWorld(true); const h = V().setFromMatrixPosition(p.testa.matrixWorld), s2 = V(); p.testa.matrixWorld.decompose(V(), new THREE.Quaternion(), s2);
      const d = cam.position.distanceTo(h), lim = p.S.R * Math.max(s2.x, s2.y) * 1.12 + 0.03; if (d < lim) return `camera dentro la testa di ${n}: ${d.toFixed(3)} < ${lim.toFixed(3)}`; }
    return null;
  } catch (err) { return String((err && err.stack) || err).slice(0, 400); }
};

const ESPOK = 0.72;
// la luce di riempimento: una lampadina morbida sopra la camera, per leggere le facce anche nelle scene buie (per set, o per inquadratura con o.fill)
const FILL = { cortile: 0.5, milano: 1.0, ospedale: 0.6, studiolo: 1.6, aula: 0.8, parco: 0.6, cameretta: 1.6, studio: 1.4, lavoro: 2.6, ufficio: 2.2, vs: 0.5, tv: 1.4, palco: 1.2, teatro: 1.4, stadio: 0, insegna: 1.6, albergo: 1.6 };
const ESPO = { cortile: 1.0, milano: 1.25, ospedale: 1.0, studiolo: 1.15, aula: 1.0, parco: 1.0, cameretta: 1.1, studio: 1.2, lavoro: 1.15, ufficio: 1.1, vs: 1.0, tv: 1.2, palco: 0.92, teatro: 1.15, stadio: 1.2, albergo: 1.1, insegna: 1.2 };
M.film({
  fonts: [M.font(84, 800, 'Sub'), M.font(60, 700, 'Sub'), M.font(34, 800, 'Sub')],
  samples: 1, shutter: 0.5,
  async init() {
    await G.initGL({ exposure: 1.0 }); impostaAmbiente(G.ENV); eventi();
    cam = G.camera(40, 0.03, 500);
    S.cortile = await L.setCortile(); S.milano = await L.setMilano(); S.ospedale = await L.setOspedale(); S.studiolo = await L.setStudiolo(); S.aula = await L.setAula();
    S.parco = await L.setParco(); S.cameretta = await L.setCameretta(); S.studio = await L.setStudio(); S.lavoro = await L.setLavoro(); S.ufficio = await L.setUfficio();
    S.vs = await L.setVs(); S.tv = await L.setTv(); S.palco = await L.setPalco(); S.teatro = await L.setTeatro(); S.stadio = await L.setStadio(); S.albergo = await L.setAlbergo(); S.insegna = await L.setInsegna();
    // l'aula vista dalla lavagna: il muro dietro i banchi, con la porta e l'appendiabiti
    { const m = box(7, 2.0, 0.1, MT.intonaco('#E8DCC0', 0.6)); m.position.set(0, 1.0, 3.0); S.aula.scene.add(m);
      const zoc = box(7, 0.6, 0.12, MT.intonaco('#7A9A88', 0.6)); zoc.position.set(0, 0.3, 2.98); S.aula.scene.add(zoc);
      const porta = box(0.7, 1.35, 0.06, MT.legno('#6A4A30', 1.4)); porta.position.set(2.4, 0.68, 2.94); S.aula.scene.add(porta); }
    for (const st of Object.values(S)) { st.fill = new THREE.PointLight(0xFFF2E4, 0, 10, 1.5); st.scene.add(st.fill); }
    { const l = new THREE.DirectionalLight(0xB8C8FF, 1.6); l.position.set(20, 70, 30); S.stadio.scene.add(l); S.stadio.scene.add(new THREE.HemisphereLight(0x6A7ABA, 0x0A0A14, 0.6)); }
    oggetti();
    for (const [n, v] of Object.entries(NOMI)) P[n] = Array.isArray(v) ? await pupazzo(v[0], v[1]) : await pupazzo(v);
    inquadrature();
    console.error('INQUADRATURE ' + JSON.stringify(SH.map((x) => [+x.a.toFixed(2), +x.b.toFixed(2), x.set])));
  },
  draw(ctx, u, t) {
    const q = scena(t); if (window.__cam) Object.assign(q, { cam: window.__cam.p, look: window.__cam.l, fov: window.__cam.f }); camera(q, t);
    { const fl = S[q.set].fill; fl.position.copy(cam.position).add(V(0, 0.3, 0)); fl.intensity = window.__nofill ? 0 : (q.o.fill ?? FILL[q.set] ?? 0.8); }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    G.R.toneMappingExposure = (ESPO[q.set] ?? 1.0) * (q.o.espo ?? 1) * (window.__espoK ?? ESPOK);
    const dof = q.o.dof && !window.__nodof ? { fuoco: V(...q.cam).distanceTo(V(...q.look)), forza: 1.2 * q.o.dof, maxR: 8 } : null;
    G.renderSet(ctx, { scene: S[q.set].scene, camera: cam, bloom: 0.55, bloomThreshold: 1.0, bloomRadius: 0.5, ao: window.__noao ? 0 : 1.0, dof,
      tono: window.__nograde ? null : { ombre: '#182230', luci: '#FFE4C0', forza: 0.12, grana: 0.035, ...(TONO[q.set] || {}) }, update() {} }, t, u, {});
    post(ctx, t, q);
  },
});
