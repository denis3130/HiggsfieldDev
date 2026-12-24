"""cosa esce davvero dalla faccia ESTERNA delle cinture finite (maglia vera), punto per punto, in ogni posa: angolo, quota relativa, mm e pezzo"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
arm = {p.nome: p for p in IO.leggi('armi')}; so = [p for p in IO.leggi('busto') + IO.leggi('stoffe') if not p.nome.startswith(('bus_scarsella', 'bus_cing', 'bus_linguetta'))]
nomi = [a for a in sys.argv[1:] if a.startswith('arm_')] or ['arm_vita', 'arm_arme']
for nm in nomi:
    p = arm[nm]; nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12); tot = {}
    # punti fitti sulla faccia esterna: colonne 2..4 (di 7) della fettuccia, interpolate
    C = p.colonne; V = p.V.reshape(-1, C, 3); n = len(V); print(nm, 'sezioni', n)
    W = {k: w.reshape(-1, C) for k, w in p.W.items()}; u = np.linspace(0, 1, 6, endpoint=False); col = [1, 2, 3, 4, 5]
    Pp = np.concatenate([V[:, col] * (1 - a) + np.roll(V, -1, 0)[:, col] * a for a in u]); Wp = {k: np.concatenate([w[:, col] * (1 - a) + np.roll(w, -1, 0)[:, col] * a for a in u]).reshape(-1) for k, w in W.items()}; sh = Pp.shape[:2]; Pp = Pp.reshape(-1, 3); th = np.degrees(np.arctan2(Pp[:, 0], -(Pp[:, 1] - M.Y0))); th = np.where(th < 0, th + 360, th); fu = nz(np.stack([Pp[:, 0], Pp[:, 1] - M.Y0, 0 * th], -1)); qr = np.tile(np.array(col), sh[0])
    for m, t in AM.POSE:
        if m not in AM._mosse(): continue
        MM = AM.matrici(m, t); Vs, Ts, ch = AM.maglia(so, MM); P1 = VE.deforma(Pp, Wp, MM); N1 = nz(VE.deforma(Pp + fu * .01, Wp, MM) - P1); R = Raggi(Vs, Ts); O = P1 + N1 * .014; h = R.sc.run(O.astype(np.float32), (-N1).astype(np.float32), query='INTERSECT', output=1); e = np.where((h['primID'] >= 0) & (h['tfar'] < .014), .014 - h['tfar'], 0) * 1000; k = np.where(e > .4)[0]; gr = {}
        for i in k: gr.setdefault(so[ch[h['primID'][i]]].nome, []).append((th[i], qr[i], e[i]))
        print(f'{m:9s}{t:5.2f} fuori {len(k):4d}/{len(e)} max {e.max():4.1f} mm ', {a: f"{len(b)} punti, {max(x[2] for x in b):.1f} mm, angoli {min(x[0] for x in b):.0f}-{max(x[0] for x in b):.0f}, colonne {min(x[1] for x in b)}-{max(x[1] for x in b)}" for a, b in gr.items()})
