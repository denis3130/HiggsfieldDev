// Misure sulle clip: finestra in cui la lama corre davvero (contro «strike») e velocità vera dei piedi (contro «vel»).
export const misuraClip = () => {
  const { mondo: M, THREE } = PROVA, p = new (M.giocatore.p.constructor)(M.stampi.cavaliere), V = () => new THREE.Vector3(), out = { colpi: {}, passi: {} }; p.radice.position.set(0, 0, 0);
  const mis = (st, n) => {
    const s = st.anim.suona(n, { dissolvi: 0 }), N = Math.round(s.dur * 120), a = V(), b = V(), pr = V(), vel = []; let lungo = 0;
    for (let i = 0; i <= N; i++) { s.t = i / 120; st.lamaOra(a, b); if (i) { vel.push(b.distanceTo(pr) * 120); } pr.copy(b); } const max = Math.max(...vel), i0 = vel.findIndex((v) => v === max); let x = i0, y = i0; while (x > 0 && vel[x - 1] > max * 0.45) x--; while (y < vel.length - 1 && vel[y + 1] > max * 0.45) y++;
    for (let i = x; i <= y; i++) { s.t = i / 120; st.lamaOra(a, b); lungo = Math.max(lungo, b.z); } st.anim.pila.length = 0; st.anim.base(0); return { vera: [+(x / 120).toFixed(2), +((y + 1) / 120).toFixed(2)], punta: +max.toFixed(1), allungo: +lungo.toFixed(2) };
  };
  for (const n in M.stampi.cavaliere.mosse) { const d = M.stampi.cavaliere.mosse[n]; if (d.strike && M.stampi.cavaliere.clip.has(n)) out.colpi[n] = { json: d.strike, ...mis(p, n) }; }
  for (const [n, a] of Object.entries(M.stampi.cavaliere.analisi)) out.passi[n] = { json: M.stampi.cavaliere.mosse[n].vel, vera: +a.velPiede.toFixed(2) };
  p.libera(); return out;
};
