# viso_occhi.py: i bulbi (pezzi loro, osso loro), l'orlo bagnato e le ciglia. Bulbo = guscio davanti, cornea che sporge, iride dipinta (11,8 mm).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, lamiera as L
from lamiera import rad, nz
R_OCCHIO = .0156; IRIDE = np.arcsin(.0059 / R_OCCHIO)                                             # raggio del bulbo e angolo dell'iride (diametro 11,8 mm)
FUORI, GIU = {1: 3.8, -1: 2.6}, 1.2                                                                             # gradi: l'asse della pupilla sta un po' in fuori rispetto alla linea dello sguardo (negli occhi veri circa 5): dritto sul bersaglio sembra strabico
TINTE = dict(vis_occhio_S=(.75, .72, .68), vis_occhio_D=(.75, .72, .68))
ANELLI = np.r_[0, .30, .62, .90, 1.06, 1.45, 2.1, 3.0, 4.15] * IRIDE; NS = 20
def _uvr(t): a = np.asarray(t) / IRIDE; return np.where(a < 1.06, a * .50, .53 + (a - 1.06) / (4.15 - 1.06) * .47)                       # raggio nella tessera: metà per l'iride, metà per il bianco
def uv_inv(r): return np.where(r < .53, r / .50, 1.06 + (r - .53) / .47 * (4.15 - 1.06)) * IRIDE
def asse(E, q):
    """assi della pupilla: x (verso la sua sinistra), davanti, su. La linea dello sguardo va a un punto a 3 m davanti, tra i due occhi"""
    v = nz(np.array([0, -3.0, E[2]]) - np.array([E[0], 0, E[2]]) * [1, 0, 1]); a, b = rad(FUORI[int(q)]) * q, -rad(GIU); Rz = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); v = Rz @ v; v = v * [np.cos(b), np.cos(b), 1] + [0, 0, np.sin(b)]; v = nz(v); x = nz(np.cross(v, [0, 0, 1.])); x = -x if x[0] < 0 else x; return x, v, np.cross(v, x) * (1 if np.cross(v, x)[2] > 0 else -1)
def bulbo(E, S, q, tessera=(0, 0, 1)):
    x, a, su = asse(E, q); P = [E + a * (R_OCCHIO + .00125)]; UV = [(0, 0)]; k = np.arange(NS) / NS * 2 * np.pi
    for t in ANELLI[1:]:
        spo = .00125 * np.clip(1 - (t / (IRIDE * 1.12)) ** 2, 0, 1) ** .9; r = R_OCCHIO + spo; P += list(E + r * (np.cos(t) * a + np.sin(t) * (np.cos(k)[:, None] * x + np.sin(k)[:, None] * su))); UV += [(_uvr(t) * np.cos(j), _uvr(t) * np.sin(j)) for j in k]
    F = [(0, 1 + (j + 1) % NS, 1 + j) for j in range(NS)]
    for i in range(len(ANELLI) - 2): A, B = 1 + i * NS, 1 + (i + 1) * NS; F += [(A + j, A + (j + 1) % NS, B + (j + 1) % NS, B + j) for j in range(NS)]
    P, UV = np.array(P), np.array(UV); F = [f if np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]) @ (P[f[0]] - E) > 0 else f[::-1] for f in F]; u0, v0, l = tessera; U = np.array([UV[i] for f in F for i in f]) * .5 + .5; p = L.Pezzo(P, F, U * l * .96 + [u0 + .02 * l, v0 + .02 * l], np.zeros(len(F)), 'occhio', 'vis_occhio_' + S); p.osso('Occhio' + S); p.angolo = 180; p.foglio = 'V'; p.ombra = False; return p
def costruisci(m, tessere=dict(S=(0, 0, .2), D=(.2, 0, .2))): return [bulbo(i['E'], S, i['q'], tessere[S]) for S, i in m['info'].items()]

def ciglia(m, S, tes=None, seme=5):
    """ciglia vere: triangolini curvi che partono dallo spigolo della palpebra; quelle di sopra seguono l'osso della palpebra. E l'orlo bagnato tra palpebra di sotto e bulbo"""
    i = m['info'][S]; V, E, q = m['V'], i['E'], i['q']; g = np.random.default_rng(seme + (q > 0)); P, F, w = [], [], []
    for su, I, n, lung, seg in ((1, i['cig'][0], 46, .0050, 2), (-1, i['cig'][1], 20, .0040, 1)):
        C = V[I]; s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; t = np.sort(g.uniform(.03, .985, n)) * s_[-1]; R = np.stack([np.interp(t, s_, C[:, k]) for k in range(3)], 1); wi = np.interp(t, s_, i['w'][I]) if su > 0 else np.zeros(n); lat = (R[:, 0] - E[0]) / .0125
        for r, l, ww, k in zip(R, lat, wi, range(n)):
            L_ = lung * g.uniform(.65, 1.1) * (.72 + .30 * np.clip(l * q, -.5, 1)); d = nz(np.array([.75 * l + g.normal(0, .12), -1, (.10 if su > 0 else -.55) + g.normal(0, .06)])); x = nz(np.cross(d, [0, 0, 1.])) ; b = .00012 if su > 0 else .00012; r = r - d * .0003; o = len(P); z = np.array([0, 0, su * 1.])
            pt = [r + d * L_ * a + z * L_ * (.42 if su > 0 else .1) * a ** 2.1 for a in np.linspace(0, 1, seg + 1)]
            if seg == 2: P += [pt[0] - x * b, pt[0] + x * b, pt[1] - x * b * .8, pt[1] + x * b * .8, pt[2]]; T = [(o, o + 1, o + 3), (o, o + 3, o + 2), (o + 2, o + 3, o + 4)]
            else: P += [pt[0] - x * b, pt[0] + x * b, pt[1]]; T = [(o, o + 1, o + 2)]
            Q = np.array(P); no = np.cross(Q[T[0][1]] - Q[T[0][0]], Q[T[0][2]] - Q[T[0][0]]); F += T if no[1] * 1 + no[2] * su * .4 < 0 else [f[::-1] for f in T]; w += [ww] * (len(P) - len(w))
    P = np.array(P); w = np.array(w); u0, v0, l = tes[0]; p = L.Pezzo(P, F, np.tile([u0 + l / 2, v0 + l / 2], (sum(map(len, F)), 1)), np.zeros(len(F)), 'nero', 'vis_ciglia_' + S); p.pesi(**{'Head': 1 - w, 'Palpebra' + S: w}); p.angolo = 180; p.foglio = 'V'; p.ombra = False
    g2 = i['orlo'][1]; C = V[g2]; s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; t = np.linspace(0, s_[-1], 15); C = np.stack([np.interp(t, s_, C[:, k]) for k in range(3)], 1); R = C - E; d = nz(R); su_ = np.array([0, 0, 1.]); a = C + nz(d) * .00005 + su_ * .00005; r_ = np.linalg.norm(R, axis=1); b = E + nz(d + su_ * .045) * (R_OCCHIO + .00012); c_ = .5 * (a + b) + su_ * .00006 + d * .00012; Q = np.concatenate([a, c_, b]); n = 15; F = [(k + j * n, k + 1 + j * n, k + 1 + (j + 1) * n, k + (j + 1) * n) for j in (0, 1) for k in range(n - 1)]; no = np.cross(Q[F[5][1]] - Q[F[5][0]], Q[F[5][3]] - Q[F[5][0]]); F = F if no @ np.array([0, -1, 1]) > 0 else [f[::-1] for f in F]
    u0, v0, l = tes[1]; o = L.Pezzo(Q, F, np.tile([u0 + l / 2, v0 + l / 2], (4 * len(F), 1)), np.zeros(len(F)), 'occhio', 'vis_lacrima_' + S).osso('Head'); o.angolo = 180; o.foglio = 'V'; o.ombra = False; return [p, o]
