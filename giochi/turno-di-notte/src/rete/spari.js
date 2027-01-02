// Gli spari di chi è su un altro schermo: arriva solo la direzione, dove finiscono sui muri lo si ricalcola qui.
const punto = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
export const verso = (yaw, su) => { const c = Math.cos(su); return [-Math.sin(yaw) * c, Math.sin(su), -Math.cos(yaw) * c]; };

export function spara(P, persona, { arma, potenziata, yaw, su }) {
  const dati = P.config.armi[arma]; if (!dati) return; const o = [...persona.occhi()], d = verso(yaw, su); persona.eventi.invia('sparo', { arma, o, d, canne: dati.palle, potenziata });
  for (let i = 0, n = dati.palle > 1 ? 3 : 1; i < n; i++) {
    const q = n > 1 ? verso(yaw + (Math.random() - 0.5) * 0.09, su + (Math.random() - 0.5) * 0.09) : d, m = P.spazio.raggio(...o, ...q, P.config.gittata);
    if (m && !P.bersagli.raggio(...o, ...q, m.t)) P.eventi.invia('impatto', { p: punto(o, q, m.t), n: m.n, materiale: m.materiale });
  }
}
