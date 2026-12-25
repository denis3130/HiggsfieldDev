# scarselle.py: le scarselle seguono la coscia anche di lato (prima, a gamba alzata e aperta, restavano dritte in mezzo) e, da sdraiato, si posano in grembo invece di stare ritte.
# Le tracce si ricalcolano al montaggio dalle ossa vere, percio' le mosse non si riesportano: le aggancia monta.py, PRIMA di fondina.metti (che usa LeftScarsella).
# La stessa formula sta in piastre.js di Wild Souls.
import numpy as np
GIOCO, MASSIMO, LATO, LARGO, CALA, RULLA = 10, 95, .75, 48, .35, .8
def formula(y, y0, sdraiato, s):
    """y: direzione dell'osso della coscia nel bacino (N,3); y0: a riposo; sdraiato: quanto il davanti del bacino guarda in alto (0-1); s: 1 sinistra, -1 destra. Rende quaternioni (N,4) xyzw"""
    from scipy.spatial.transform import Rotation as Ro
    f = np.degrees(np.arctan2(y[:, 2], -y[:, 1]) - np.arctan2(y0[2], -y0[1])); f = (f + 180) % 360 - 180; f = np.where(f < -120, f + 360, f); g = f - GIOCO; g = np.minimum(np.where(g > 0, g, 0) + 4 * np.log1p(np.exp(-np.abs(g) / 4)) * (g > -30), MASSIMO)
    ap = np.degrees(np.arcsin(np.clip(y[:, 0] * s, -1, 1)) - np.arcsin(np.clip(y0[0] * s, -1, 1))); u = np.clip((ap - 12) / 28, 0, 1); g = g * (1 - CALA * u * u * (3 - 2 * u) * sdraiato)
    g = g + np.clip(f - GIOCO, -25, 0) * sdraiato      # da supino, con la coscia più bassa del ventre, si posa su di lei (se no restava su come una pinna)
    ab = np.clip(ap * LATO, -12, LARGO); ro = RULLA * np.maximum(0, ap) * np.clip(g / 30, 0, 1) * sdraiato
    return (Ro.from_euler('x', -g[:, None], degrees=True) * Ro.from_euler('z', (ab * s)[:, None], degrees=True) * Ro.from_euler('y', (-ro * s)[:, None], degrees=True)).as_quat()
def metti(m):
    from scipy.spatial.transform import Rotation as Ro, Slerp
    vecchia = m.mosse
    def mosse(S, *a, **k):
        C, J = vecchia(S, *a, **k); R, G = S['R'], S['genitore']; tot = 0
        for n, (fps, Q, Po) in C.items():
            for s, X in ((1, 'Left'), (-1, 'Right')):
                o = X + 'Scarsella'
                if o not in Q or X + 'UpLeg' not in Q: continue
                i = np.asarray(sorted(set().union(*[set(np.asarray(Q[b][0]).tolist()) for b in (X + 'UpLeg', 'Hips') if b in Q])))
                def leggi(b, riposo):
                    if b not in Q: return Ro.from_matrix(np.repeat(riposo[None], len(i), 0))
                    t, q = np.asarray(Q[b][0]), np.asarray(Q[b][1]); return Slerp(t, Ro.from_quat(q))(np.clip(i, t[0], t[-1])) if len(t) > 1 else Ro.from_quat(np.repeat(q, len(i), 0))
                r0 = R[G[X + 'UpLeg']].T @ R[X + 'UpLeg']; y = leggi(X + 'UpLeg', r0).apply([0, 1, 0]); su = np.clip(leggi('Hips', R['Hips']).apply([0, 0, 1])[:, 1], 0, 1); q = formula(y, r0[:, 1], su, s)
                for j in range(1, len(q)):
                    if (q[j] * q[j - 1]).sum() < 0: q[j] = -q[j]
                Q[o] = (i, q); tot += 1
        print('scarselle ricalcolate:', tot, 'tracce'); return C, J
    m.mosse = mosse
