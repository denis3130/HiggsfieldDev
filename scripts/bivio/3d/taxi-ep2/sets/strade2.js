// strade2.js: i luoghi nuovi dell'episodio 2 del taxi, di notte e più cupi (stile del video B: ambienti 3D veri, luci calde e fredde).
// Una scena sola, «notte2()», con tre zone lontane fra loro (gli stacchi nascondono i salti del taxi):
//   l'autostrada lungo z (x da -8 a 8; si va verso +z sulla carreggiata x < 0): i lampioni solo all'inizio (z < 0, l'ultima città),
//     poi buio; il cartello verde dell'uscita a z = 440 e la rampa che gira a destra a z = 480;
//   lo sterrato a x = -200, lungo z da -60 a 255: terra, solchi, campi, alberi, la recinzione storta;
//   il capannone 13 in fondo allo sterrato (la serranda a z = 262, dentro fino a z = 278): la montagna di valigie e zaini, la barella sotto
//     la lampada bianca. Il chirurgo lo mette il film (un pupazzo).
// Misure in metri a misura dei pupazzetti (alti 0,92 m), come nell'episodio 1.
import * as THREE from 'three';
import { toon } from '../../taxi-scheda/sets/pupazzo.js';
import { modello, scatola } from './modelli.js';
import { rg, luce, fondale, cieloNotte, lampadine, asfalto, piano, tela, cartello } from './luoghi.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const STERRATO_X = -200, PORTA_Z = 262;

function terra() {
  return tela(512, 512, (c, w, h) => {
    c.fillStyle = '#3B3024'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${rg(i) > 0.5 ? '120,100,75' : '20,15,10'},${0.08 + 0.1 * rg(i + 1)})`; const s = 1 + rg(i + 5) * 3; c.fillRect(rg(i + 2) * w, rg(i + 3) * h, s, s); }
    for (const x of [0.3, 0.7]) { const g = c.createLinearGradient(x * w - 30, 0, x * w + 30, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(10,8,5,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x * w - 30, 0, 60, h); }   // i solchi delle ruote
  });
}
function erba(col = '#18211A') {
  return tela(256, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${rg(i) > 0.5 ? '70,90,60' : '5,10,5'},${0.15 * rg(i + 1)})`; c.fillRect(rg(i + 2) * w, rg(i + 3) * h, 1, 3 + rg(i + 4) * 4); } });
}
function lamiera(col = '#5E636B', n = 24) {                             // la lamiera ondulata del capannone e della serranda (righe)
  return tela(512, 512, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const g = c.createLinearGradient(0, (i * h) / n, 0, ((i + 1) * h) / n); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0.06)'); c.fillStyle = g; c.fillRect(0, (i * h) / n, w, h / n); }
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(90,50,20,${0.05 + 0.12 * rg(i + 7)})`; c.fillRect(rg(i) * w, rg(i + 1) * h, 2 + rg(i + 2) * 10, 1 + rg(i + 3) * 18); }   // ruggine
  });
}

export async function notte2() {
  const scene = new THREE.Scene();
  const cielo = tela(2048, 1024, (c, w, h) => cieloNotte(c, w, h, {}));
  const fond = fondale(cielo, 260, 160); scene.add(fond);
  scene.fog = new THREE.Fog(0x0E1226, 35, 190);
  const prato = piano(1200, 1400, toon('#FFFFFF', (() => { const t = erba(); t.repeat.set(160, 180); return t; })())); prato.position.set(-150, -0.02, 200); scene.add(prato);

  // ================================================================ l'autostrada
  const AUTO = new THREE.Group(); scene.add(AUTO);
  { const a = asfalto(); a.repeat.set(3, 300);
    for (const s of [-1, 1]) { const r = piano(7.2, 900, toon('#FFFFFF', a)); r.position.set(s * 4.1, 0.0, 150); AUTO.add(r); }
    // le strisce: tratteggiata in mezzo alla carreggiata, continue ai bordi
    const tratt = tela(64, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#E8E4D6'; c.fillRect(w / 2 - 5, 0, 10, h * 0.4); }); tratt.repeat.set(1, 150);
    const cont = tela(16, 16, (c, w, h) => { c.fillStyle = '#E8E4D6'; c.fillRect(0, 0, w, h); });
    for (const x of [-4.1, 4.1]) { const l = piano(0.16, 900, new THREE.MeshToonMaterial({ map: tratt, transparent: true })); l.position.set(x, 0.006, 150); AUTO.add(l); }
    for (const x of [-7.4, -0.8, 0.8, 7.4]) { const l = piano(0.14, 900, new THREE.MeshToonMaterial({ map: cont })); l.position.set(x, 0.006, 150); AUTO.add(l); }
    // lo spartitraffico di cemento e i guardrail ai lati (lama e paletti)
    const jersey = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 900), toon('#8A8A86')); jersey.position.set(0, 0.4, 150); jersey.receiveShadow = true; AUTO.add(jersey);
    for (const s of [-1, 1]) {
      const lama = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 900), toon('#9BA3AA')); lama.position.set(s * 7.9, 0.55, 150); AUTO.add(lama);
      const pal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), toon('#6E757B'), 230); const M4 = new THREE.Matrix4();
      for (let i = 0; i < 230; i++) { M4.makeTranslation(s * 7.98, 0.35, -300 + i * 4); pal.setMatrixAt(i, M4); } AUTO.add(pal);
      const catar = lampadine(Array.from({ length: 45 }, (_, i) => V(s * 7.86, 0.62, -300 + i * 20)), [s < 0 ? '#FF7A3A' : '#E8F0FF'], 0.03); AUTO.add(catar);   // i catarifrangenti
    }
  }
  // i lampioni a due bracci sullo spartitraffico: solo dove finisce la città (z da -300 a 0); le luci vere sono le tre più vicine
  const posLamp = [];
  for (let i = 0; i < 9; i++) {
    const z = -300 + i * 36; const g = new THREE.Group(); g.position.set(0, 0, z); AUTO.add(g);
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.0, 10), toon('#3A3E44')); palo.position.y = 3.0; g.add(palo);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.08), toon('#3A3E44')); b.position.set(s * 0.8, 5.95, 0); g.add(b); posLamp.push(V(s * 1.55, 5.85, z)); }
  }
  const testine = lampadine(posLamp, ['#FFC27A'], 0.16); AUTO.add(testine);
  const luciLamp = [0, 1, 2].map(() => { const l = new THREE.SpotLight(0xFFB466, 0, 22, 0.9, 0.6, 1.2); scene.add(l, l.target); return l; });
  // il cartello verde dell'uscita (a portale) e la rampa che gira a destra
  { const g = new THREE.Group(); g.position.set(-4.1, 0, 440); AUTO.add(g);
    for (const x of [-4.0, 4.0]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.6, 8), toon('#7E858B')); p.position.set(x, 2.8, 0); g.add(p); }
    const trave = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.2, 0.2), toon('#7E858B')); trave.position.set(0, 5.5, 0); g.add(trave);
    const c1 = cartello('USCITA', 3.4, 0.9, { fondo: '#0E6B3A', colore: '#FFFFFF', bordo: '#FFFFFF', peso: 800 }); c1.position.set(-1.6, 4.85, -0.12); c1.rotation.y = Math.PI; g.add(c1);
    const c2 = cartello('ZONA INDUSTRIALE', 3.4, 0.55, { fondo: '#0E6B3A', colore: '#FFFFFF', bordo: '#0E6B3A', peso: 700 }); c2.position.set(-1.6, 4.1, -0.12); c2.rotation.y = Math.PI; g.add(c2);
    const fr = cartello('↗', 0.9, 0.9, { fondo: '#0E6B3A', colore: '#FFFFFF', bordo: '#0E6B3A', peso: 900 }); fr.position.set(-3.85, 4.5, -0.12); fr.rotation.y = Math.PI; g.add(fr);
    for (const c of [c1, c2, fr]) c.material.color.setScalar(0.7);
  }
  const RAMPA = { c: V(-33, 0, 480), r: 26 };                          // la rampa: un quarto di cerchio dal bordo destro dell'autostrada
  { const a = asfalto(); a.repeat.set(2, 10);
    const geo = new THREE.RingGeometry(RAMPA.r - 2.0, RAMPA.r + 2.0, 48, 1, -Math.PI / 2, Math.PI / 2);   // da (-7, 480) verso +z e poi -x geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, toon('#FFFFFF', a)); m.position.set(RAMPA.c.x, 0.004, RAMPA.c.z); m.rotation.y = 0; m.receiveShadow = true; AUTO.add(m); }

  // ================================================================ lo sterrato
  const STER = new THREE.Group(); STER.position.set(STERRATO_X, 0, 0); scene.add(STER);
  { const t = terra(); t.repeat.set(1, 60); const r = piano(3.6, 320, toon('#FFFFFF', t)); r.position.set(0, 0.003, 100); STER.add(r);
    const piazzale = piano(26, 18, toon('#FFFFFF', (() => { const tt = terra(); tt.repeat.set(5, 3); return tt; })())); piazzale.position.set(0, 0.004, 254); STER.add(piazzale);
    // la recinzione storta a sinistra (pali e due fili) e i ciuffi d'erba alta
    const pali = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.06, 1.2, 6), toon('#3B2E22'), 60), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 60; i++) { Q.setFromEuler(new THREE.Euler((rg(i) - 0.5) * 0.3, 0, (rg(i + 1) - 0.5) * 0.35)); M4.compose(V(3.2, 0.55, -40 + i * 4.8), Q, S); pali.setMatrixAt(i, M4); } STER.add(pali);
    for (const y of [0.55, 0.95]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 288, 4), toon('#5A5550')); f.rotation.x = Math.PI / 2; f.position.set(3.2, y, 104); STER.add(f); }
    const ciuffi = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.7, 5), toon('#2A3A22'), 220);
    for (let i = 0; i < 220; i++) { const s = i % 2 ? 1 : -1; M4.compose(V(s * (2.3 + rg(i + 3) * 9), 0.3, -50 + rg(i + 4) * 300), Q.identity(), V(1, 0.6 + rg(i + 5), 1)); ciuffi.setMatrixAt(i, M4); } STER.add(ciuffi);
  }
  for (let i = 0; i < 26; i++) {                                       // gli alberi scuri ai lati
    const s = i % 2 ? 1 : -1, z = -40 + i * 11 + rg(i + 80) * 5;
    const a = await modello('albero', { colore: '#1C2A1E', spessore: 0.012 }), tr = await modello('albero_tronco', { colore: '#241A12', spessore: 0.008 }), k = 1.6 + rg(i + 81) * 0.9;
    a.position.set(STERRATO_X + s * (6 + rg(i + 82) * 10), 0, z); a.scale.setScalar(k); tr.position.copy(a.position); tr.scale.setScalar(k); scene.add(a, tr);
  }

  // ================================================================ il capannone 13: la facciata con la serranda guarda -z, verso lo sterrato
  const CAP = new THREE.Group(); CAP.position.set(STERRATO_X, 0, PORTA_Z); scene.add(CAP);
  const lam = lamiera(), lamS = lamiera('#7A7F86', 30);
  const parete = (w, h, d, x, y, z, tex = lam, rep = [w / 3, h / 3]) => {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]);
    const m = scatola(w, h, d, '#FFFFFF', { spessore: 0.02, materiale: toon('#FFFFFF', t) }); m.position.set(x, y, z); CAP.add(m); return m;
  };
  const LW = 12, LH = 5.0, LD = 16, PW = 3.6, PH = 3.0;                // larghezza, altezza, profondità; la porta
  parete((LW - PW) / 2, LH, 0.2, -(PW / 2 + (LW - PW) / 4), LH / 2, 0);   // la facciata: a sinistra e a destra della porta, sopra
  parete((LW - PW) / 2, LH, 0.2, PW / 2 + (LW - PW) / 4, LH / 2, 0);
  parete(PW, LH - PH, 0.2, 0, PH + (LH - PH) / 2, 0);
  parete(0.2, LH, LD, -LW / 2, LH / 2, LD / 2); parete(0.2, LH, LD, LW / 2, LH / 2, LD / 2); parete(LW, LH, 0.2, 0, LH / 2, LD);
  { const t = new THREE.Mesh(new THREE.BoxGeometry(LW + 0.6, 0.25, LD + 0.6), toon('#3E4248')); t.position.set(0, LH + 0.12, LD / 2); CAP.add(t); }
  { const pav = piano(LW - 0.2, LD - 0.2, toon('#FFFFFF', tela(512, 512, (c, w, h) => { c.fillStyle = '#6B6A66'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(${rg(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 * rg(i + 1)})`; c.fillRect(rg(i + 2) * w, rg(i + 3) * h, 3, 3); } c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(k * w / 4, 0); c.lineTo(k * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, k * h / 4); c.lineTo(w, k * h / 4); c.stroke(); } })));
    pav.position.set(0, 0.01, LD / 2); CAP.add(pav); }
  // il 13 dipinto sulla facciata sopra la porta e la serranda (sale dietro il muro sopra la porta)
  { const n = cartello('13', 1.4, 1.1, { fondo: '#5E636B', colore: '#F2F0EA', bordo: '#5E636B', peso: 900 }); n.material = toon('#FFFFFF', n.material.map); n.position.set(0, PH + 1.0, -0.115); n.rotation.y = Math.PI; CAP.add(n); }
  const serranda = new THREE.Group(); serranda.position.set(0, 0, 0.12); CAP.add(serranda);
  { const t = lamS.clone(); t.needsUpdate = true; t.repeat.set(1, 1);
    const s = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 0.06), toon('#FFFFFF', t)); s.position.y = PH / 2; s.castShadow = true; serranda.add(s); }
  const fessura = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.1, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.3, 1.45), transparent: true, opacity: 0, depthWrite: false }));
  fessura.position.set(0, 0.04, -0.12); fessura.rotation.y = Math.PI; CAP.add(fessura);
  // la lampada gialla sopra la porta (fuori)
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), luce('#FFC27A', 2.2)); b.position.set(0, LH - 0.55, -0.3); CAP.add(b); }
  const luceFuori = new THREE.SpotLight(0xFFB466, 8, 22, 1.1, 0.55, 1.1); luceFuori.position.set(0, LH - 0.5, -0.5); luceFuori.target.position.set(0, 0, -5); CAP.add(luceFuori, luceFuori.target);
  // dentro: la lampada bianca appesa sopra la barella, il cono di luce, la barella; la luce bianca che esce quando la serranda si alza
  const BZ = 12.0;                                                     // la barella, in fondo
  { const filo = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), toon('#222')); filo.position.set(0, LH - 0.7, BZ); CAP.add(filo);
    const para = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 24, 1, true), toon('#D8DCDF')); para.material.side = THREE.DoubleSide; para.position.set(0, LH - 1.55, BZ); CAP.add(para);
    const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), luce('#FFFFFF', 3.5)); bulbo.position.set(0, LH - 1.7, BZ); CAP.add(bulbo);
    const cono = new THREE.Mesh(new THREE.ConeGeometry(1.5, LH - 1.7, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xE8F2FF, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    cono.position.set(0, (LH - 1.7) / 2, BZ); CAP.add(cono);
    const b = await modello('barella', { spessore: 0.008 }); b.position.set(0, 0, BZ); CAP.add(b); }
  const luceBianca = new THREE.SpotLight(0xEEF4FF, 0, 9, 0.6, 0.45, 1.0); luceBianca.position.set(0, LH - 1.7, BZ); luceBianca.target.position.set(0, 0, BZ); CAP.add(luceBianca, luceBianca.target);
  luceBianca.castShadow = true; luceBianca.shadow.mapSize.set(1024, 1024); luceBianca.shadow.bias = -0.0006;
  const luceDentro = new THREE.PointLight(0xDDE8FF, 0, 14, 1.2); luceDentro.position.set(0, 3.2, 6.0); CAP.add(luceDentro);
  // la montagna di valigie, zaini e borsoni (dei turisti di prima): a sinistra e a destra dell'entrata, a strati
  const COLORI = ['#3D6FB5', '#C8422E', '#2E5B3A', '#E0A83A', '#7A4FA0', '#D9D4C8', '#1E2024', '#B5562E', '#4FA3A0', '#E26A8C'];
  const tipi = ['valigia', 'borsone', 'zaino'], pezzi = [];
  for (const lato of [-1, 1]) {
    const cx = lato * 1.75, cz = 4.8 + (lato > 0 ? 0.6 : 0);
    for (let i = 0; i < 46; i++) {
      const strato = i < 18 ? 0 : i < 31 ? 1 : i < 40 ? 2 : 3, rr = [1.3, 0.95, 0.62, 0.3][strato], a = rg(i * 7 + lato * 3) * 6.283, d = Math.sqrt(rg(i * 5 + lato)) * rr;
      const tipo = tipi[Math.floor(rg(i * 3 + lato * 11) * 3)], k = 0.8 + rg(i + lato * 9) * 0.3;
      const m = await modello(tipo, { colore: COLORI[Math.floor(rg(i * 13 + lato * 5) * COLORI.length)], spessore: 0.006 });
      m.position.set(cx + Math.cos(a) * d * (lato > 0 ? 1 : 1), [0, 0.32, 0.62, 0.9][strato] * (1 - d / (rr * 2.2)), cz + Math.sin(a) * d * 0.9);
      m.rotation.set(tipo === 'valigia' && rg(i + 40) > 0.45 ? Math.PI / 2 * (rg(i + 41) > 0.5 ? 1 : -1) : (rg(i + 42) - 0.5) * 0.5, rg(i + 43) * 6.283, (rg(i + 44) - 0.5) * 0.5);
      m.scale.setScalar(k); CAP.add(m); pezzi.push(m);
    }
  }

  // la luna (azzurra, debole), il cielo e la nebbia
  const luna = new THREE.DirectionalLight(0x8FA6FF, 1.05); luna.position.set(-60, 80, 40); scene.add(luna);
  const emi = new THREE.HemisphereLight(0x5866B0, 0x1A1420, 0.8); scene.add(emi);
  return {
    scene, AUTO, STER, CAP, serranda, RAMPA, BZ, LD, posLamp, luceBianca, luceDentro, luceFuori,
    // vicino = la z dove si guarda sull'autostrada (le tre luci dei lampioni più vicini lì); dentro = 0…1 la luce del capannone
    luci(t, { vicino = 1e9, dentro = 0, lampioni = 1 } = {}) {
      const vic = posLamp.map((p, i) => [Math.abs(p.z - vicino), i]).sort((a, b) => a[0] - b[0]).slice(0, 3);
      luciLamp.forEach((l, j) => { const [d, i] = vic[j]; const p = posLamp[i]; l.position.copy(p); l.target.position.set(p.x * 1.6, 0, p.z); l.intensity = d < 60 ? 2.4 * lampioni : 0; });
      luceBianca.intensity = 3.2 * dentro; luceDentro.intensity = 1.3 * dentro;
    },
    // la serranda: k = 0 chiusa, 1 tutta su (sale dietro il muro sopra la porta)
    alza(k) { k = Math.max(0, Math.min(1, k)); const p = serranda.children[0]; p.scale.y = Math.max(0.02, 1 - k); p.position.y = PH * k + PH * (1 - k) / 2; fessura.material.opacity = k > 0 && k < 0.2 ? 1 : 0; },
  };
}
