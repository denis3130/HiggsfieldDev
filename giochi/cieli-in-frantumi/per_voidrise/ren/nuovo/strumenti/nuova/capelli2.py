# capelli2.py: Ren's hair as real locks on his three drawings. Every spike he drew is the end of a long lock that
# starts at the crown (or, for the fringe, at the front of the top) and lies on the body of the hair (calotta.py)
# before leaving it with the curve he drew:
#   - side spikes from the front and back drawings (the same spike seen from both sides is one lock);
#   - back spikes from the profile, one each side of the middle; the low ones over the nape from the back drawing;
#   - the crest on top; the fringe over the forehead and the sideburns, placed on the front drawing.
import os, sys, json, numpy as np
from scipy.ndimage import map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from ciocca import Ciocca, tubo

PUNTE = json.load(open(os.path.join(HERE, 'punte.json')))
_c = np.load(os.path.join(HERE, 'calotta.npz')); PHI = _c['phi']; AX = [_c['xs'], _c['ys'], _c['zs']]
_s = np.load(os.path.join(HERE, 'sdf_pelle_20.npz')); PHIP = _s['phi']
C0 = np.array([0.0, 1.645, -0.005])              # middle of the head
CROWN = np.array([0.0, 1.79, -0.025])           # the whorl, top of the back
FRONTE = np.array([0.0, 1.765, 0.075])          # where the fringe and the front of the top start
Z, X = (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)

def campo(F, P):
    h = AX[0][1] - AX[0][0]; o = np.array([a[0] for a in AX]); idx = ((np.atleast_2d(P) - o) / h).T
    return map_coordinates(F, idx, order=1, mode='nearest')

def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v, axis=-1, keepdims=True)

def slerp(a, b, f):
    a, b = unit(a), unit(b); om = np.arccos(np.clip((a * b).sum(), -1, 1))
    if om < 1e-4: return a
    return unit(np.sin((1 - f) * om) / np.sin(om) * a + np.sin(f * om) / np.sin(om) * b)

def raggio(d, F=None):
    """distance from C0 along d to the outside of the hair body (or of the skin: F = PHIP)"""
    F = PHI if F is None else F
    rs = np.arange(0.03, 0.24, 0.001); P = C0 + unit(d)[None] * rs[:, None]; v = campo(F, P) < 0
    if not v.any(): return np.nan
    return rs[len(rs) - 1 - np.argmax(v[::-1])]

def su_corpo(d, alza=0.002):
    r = raggio(d)
    if np.isnan(r): r = raggio(d, PHIP) + 0.004
    return C0 + unit(d) * (r + alza)

def flusso(B, T, linea=None, sorgente=CROWN, w=0.016, k_h=0.45, piatto=None, f_root=0.8, alza=0.002,
           gonfia=0.22, nome='', gruppo=''):
    """a lock from the source side of the head to its base B (on the hair body) and out to the tip T"""
    dB = unit(np.asarray(B) - C0); dS = unit(np.asarray(sorgente) - C0)
    pts = []
    for f in (f_root, 0.58, 0.38, 0.2):
        d = slerp(dB, dS, f); p = su_corpo(d, alza)
        if f == f_root: p = C0 + unit(d) * (np.linalg.norm(p - C0) - 0.014)
        pts.append(p)
    pts.append(np.asarray(B, float))
    if linea is not None and len(linea) > 2:
        k = max(1, len(linea) // 4); pts += list(np.asarray(linea)[1:-1][::k])
    pts.append(np.asarray(T, float)); pts = np.array(pts)
    lt = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; tb = lt[4] / lt[-1]
    return Ciocca(pts, w, t_base=tb, k_h=k_h, piatto=piatto, centro=C0, gonfia=gonfia, nome=nome, gruppo=gruppo)

def solleva(linea, terzo_b, terzo_t, vista):
    """the drawn crescent (u, y), tip -> base in the json, as 3D points base -> tip"""
    L = np.asarray(linea)[::-1]; f = np.linspace(0, 1, len(L)); t3 = terzo_b + (terzo_t - terzo_b) * f
    if vista == 'fronte': return np.stack([L[:, 0], L[:, 1], t3], -1)
    if vista == 'retro': return np.stack([-L[:, 0], L[:, 1], t3], -1)
    return np.stack([t3, L[:, 1], L[:, 0]], -1)

def estremo(lato, y):
    """the hair body's outermost point on one side (lato +1: his left, x > 0) at height y"""
    xs = np.arange(0.25, 0.0, -0.001) * lato; best = None
    for z in np.arange(-0.10, 0.10, 0.003):
        P = np.stack([xs, np.full_like(xs, y), np.full_like(xs, z)], -1); v = campo(PHI, P) < 0
        if v.any():
            x = xs[np.argmax(v)]
            if best is None or abs(x) > abs(best[0]): best = np.array([x, y, z])
    return best

def punta_vista(vista, j, terzo_b, terzo_t, w=0.016, sposta=(0, 0), base=None, **kw):
    d = PUNTE[vista][j]; L = solleva(d['linea'], terzo_b, terzo_t, vista)
    if vista == 'profilo': L[:, 2] += sposta[0]
    else: L[:, 0] += sposta[0]
    L[:, 1] += sposta[1]
    if base is not None:                              # the base on the hair body, the drawn tip kept
        off = np.asarray(base) - L[0]; f = np.linspace(1, 0, len(L))[:, None] ** 1.5; L = L + off * f
    piatto = Z if vista in ('fronte', 'retro') else X
    return flusso(L[0], L[-1], L, w=w, piatto=piatto, **kw)

def ciocche():
    C = []
    # ---- side spikes, front drawing + back drawing (half way to where the back one has it) ----
    for jf, jb, w in ((10, 8, 0.018), (11, 7, 0.016), (12, 6, 0.018), (14, 5, 0.017), (4, 13, 0.018),
                      (3, 14, 0.018), (2, 15, 0.016), (1, 16, 0.013), (0, 17, 0.011)):
        da, db = PUNTE['fronte'][jf], PUNTE['retro'][jb]
        lato = 1 if da['tip'][0] > 0 else -1; yb = 0.5 * (da['base'][1] + db['base'][1])
        e = estremo(lato, yb); zb = e[2]
        mossa = (np.array([-db['tip'][0], db['tip'][1]]) - np.array(da['tip'])) * 0.5
        C.append(punta_vista('fronte', jf, zb, zb - 0.015, w=w, sposta=mossa, base=e, nome='lato%d' % jf, gruppo='lato'))
    for j, w in ((13, 0.014), (15, 0.013), (5, 0.017), (9, 0.016)):
        d = PUNTE['fronte'][j]; lato = 1 if d['base'][0] > 0 else -1; e = estremo(lato, d['base'][1])
        C.append(punta_vista('fronte', j, e[2], e[2] - 0.01, w=w, base=e, nome='latof%d' % j, gruppo='lato'))
    for j, w in ((4, 0.012), (3, 0.013), (2, 0.013), (1, 0.012), (0, 0.012), (16, 0.012), (18, 0.012)):
        d = PUNTE['retro'][j]; lato = 1 if -d['base'][0] > 0 else -1; e = estremo(lato, d['base'][1])
        C.append(punta_vista('retro', j, e[2], e[2] - 0.012, w=w, base=e, nome='latob%d' % j, gruppo='nuca'))
    # ---- back spikes from the profile, one each side of the middle ----
    for j, xo, w in ((9, 0.02, 0.017), (10, 0.03, 0.018), (11, 0.05, 0.016), (12, 0.012, 0.018), (13, 0.035, 0.016),
                     (14, 0.055, 0.014), (15, 0.02, 0.013), (16, 0.04, 0.011), (17, 0.012, 0.010)):
        d = PUNTE['profilo'][j]
        for s in (1, -1):
            x = s * xo; d0 = unit([x, d['base'][1] - C0[1], d['base'][0] - C0[2]]); b = su_corpo(d0, 0.0)
            C.append(punta_vista('profilo', j, x, x + s * 0.01, w=w, base=b, nome='dietro%d%s' % (j, 'LR'[s < 0]), gruppo='dietro'))
    # ---- the top: the crest he drew from the front (the wave to his right) and from behind ----
    for j, zb, zt, w in ((7, 0.02, 0.005, 0.020), (8, 0.025, 0.0, 0.022), (6, 0.0, -0.005, 0.017)):
        d = PUNTE['fronte'][j]; b = su_corpo([d['base'][0], d['base'][1] - C0[1], zb - C0[2]], 0.0)
        C.append(punta_vista('fronte', j, b[2], zt, w=w, base=b, sorgente=FRONTE * 0.5 + CROWN * 0.5,
                             nome='cresta%d' % j, gruppo='cresta'))
    for j, zb, zt, w in ((11, -0.02, -0.03, 0.020), (12, -0.015, -0.03, 0.018), (10, -0.01, -0.03, 0.018)):
        d = PUNTE['retro'][j]; b = su_corpo([-d['base'][0], d['base'][1] - C0[1], zb - C0[2]], 0.0)
        C.append(punta_vista('retro', j, b[2], zt, w=w, base=b, nome='cresta_r%d' % j, gruppo='cresta'))
    # ---- top front, pointing forward over the forehead (profile), both sides ----
    for j, xo, w in ((5, 0.035, 0.018), (6, 0.012, 0.016), (7, 0.05, 0.017), (3, 0.045, 0.016), (4, 0.025, 0.015)):
        d = PUNTE['profilo'][j]
        for s in (1, -1):
            x = s * xo; b = su_corpo([x, d['base'][1] - C0[1], d['base'][0] - C0[2]], 0.0)
            C.append(punta_vista('profilo', j, x, x * 1.1, w=w, base=b, sorgente=CROWN * 0.35 + FRONTE * 0.65,
                                 nome='avanti%d%s' % (j, 'LR'[s < 0]), gruppo='avanti'))
    # ---- the fringe over the forehead and between the eyes (front drawing) ----
    frangia = [(-0.004, 1.600, 0.012), (-0.020, 1.600, 0.012), (-0.030, 1.613, 0.012), (-0.046, 1.626, 0.013),
               (0.012, 1.612, 0.011), (0.056, 1.628, 0.012), (0.068, 1.614, 0.011), (-0.060, 1.618, 0.012)]
    for x, y, w in frangia:
        zf = viso_z(x, y) + 0.010
        arco = np.array([x * 0.9, 1.662, viso_z(x * 0.9, 1.662) + 0.032])
        top = su_corpo([x * 0.7, 1.715 - C0[1], 0.10 - C0[2]], 0.0)
        L = np.array([top, arco, [x, (y + 1.662) / 2, viso_z(x, (y + 1.662) / 2) + 0.018], [x, y, zf]])
        C.append(flusso(top, L[-1], L, sorgente=FRONTE, w=w, k_h=0.42, piatto=Z, nome='frangia%.3f' % x, gruppo='frangia'))
    # ---- sideburns in front of the ears ----
    for s in (1, -1):
        top = su_corpo([s * 0.062, 1.655 - C0[1], 0.045 - C0[2]], 0.0)
        L = np.array([top, [s * 0.067, 1.625, 0.050], [s * 0.066, 1.600, 0.049], [s * 0.063, 1.586, 0.047]])
        C.append(flusso(top, L[-1], L, sorgente=FRONTE * 0.5 + CROWN * 0.5, w=0.009, k_h=0.4, piatto=X,
                        nome='basetta%s' % 'LR'[s < 0], gruppo='basetta'))
    return C

def viso_z(x, y):
    """the front of the skin at (x, y): the first z, coming from the front, inside the skin"""
    zs = np.arange(0.22, -0.02, -0.0008); P = np.stack([np.full_like(zs, x), np.full_like(zs, y), zs], -1)
    v = campo(PHIP, P) < 0
    return zs[np.argmax(v)] if v.any() else 0.10

def anteprima(C, out, cap=True):
    import confronto
    parts = confronto.pezzi([os.path.join(HERE, 'calotta_mc.npz')] if cap else [], n_cap=12000)
    cols = {'lato': (0.62, 0.25, 0.30), 'nuca': (0.75, 0.45, 0.25), 'dietro': (0.25, 0.45, 0.62),
            'cresta': (0.30, 0.55, 0.30), 'avanti': (0.60, 0.50, 0.20), 'frangia': (0.55, 0.30, 0.65),
            'basetta': (0.2, 0.2, 0.2)}
    for c in C:
        P, F = tubo(c); parts.append((P, F, cols.get(c.gruppo, (0.5, 0.5, 0.5))))
    confronto.viste_confronto(parts, out)

if __name__ == '__main__':
    C = ciocche(); print(len(C), 'locks')
    import pickle; pickle.dump(C, open(os.path.join(HERE, 'ciocche.pkl'), 'wb'))
    anteprima(C, os.path.join(HERE, 'conf_ciocche.png'))
