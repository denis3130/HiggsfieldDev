# stoffe_panno.py: ritaglia un panno dal suo cartamodello (contorno con strappi, orli, buchi), lo mette sulla stoffa caduta e gli dà spessore. Un pezzo solo, chiuso.
import numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import lamiera as L
from lamiera import nz
from scipy.spatial import Delaunay
from scipy.interpolate import RectBivariateSpline

class Caduta:
    """superficie della stoffa: (s,t) -> punto, normale in fuori, cartamodello in metri"""
    def __init__(z, P, R, s, t, fuori, liscia=(.8, .8)):
        from scipy.ndimage import gaussian_filter
        P = np.asarray(P, float); Pi = np.concatenate([2 * P[:, :1] - P[:, 6:0:-1], P, 2 * P[:, -1:] - P[:, -2:-8:-1]], 1); Pi = np.concatenate([2 * Pi[:1] - Pi[6:0:-1], Pi, 2 * Pi[-1:] - Pi[-2:-8:-1]], 0)      # bordi dritti anche dopo la lisciatura
        Pi = np.stack([gaussian_filter(Pi[..., k], liscia) for k in range(3)], -1)[6:-6, 6:-6]; z.P = Pi; z.s, z.t = s, t; z.f = [RectBivariateSpline(t, s, Pi[..., k], s=0) for k in range(3)]; z.r = [RectBivariateSpline(t, s, R[..., k], s=0) for k in range(2)]; z.verso = 1; c = np.asarray(fuori, float); q = z.normale(np.array([s.mean()]), np.array([t.mean()]))[0]; p = z.punto(np.array([s.mean()]), np.array([t.mean()]))[0]; z.verso = 1 if (p - c) @ q > 0 else -1
    def punto(z, s, t): return np.stack([f.ev(t, s) for f in z.f], -1)
    def normale(z, s, t): return z.verso * nz(np.cross(np.stack([f.ev(t, s, dy=1) for f in z.f], -1), np.stack([f.ev(t, s, dx=1) for f in z.f], -1)))
    def carta(z, s, t): return np.stack([f.ev(t, s) for f in z.r], -1)

def dentro(poli, Q):
    """punti Q dentro il poligono (pari/dispari su più anelli)"""
    x, y = Q[:, 0], Q[:, 1]; o = np.zeros(len(Q), bool)
    for A in poli:
        a, b = A, np.roll(A, -1, 0)
        for (x0, y0), (x1, y1) in zip(a, b):
            if y0 == y1: continue
            k = (y0 > y) != (y1 > y); o ^= k & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return o
def campiona(A, passo, tieni=25):
    """ridistribuisce i punti di un contorno chiuso ogni `passo` (numero o funzione del punto), tenendo gli spigoli oltre `tieni` gradi"""
    A = np.asarray(A, float); n = len(A); d0, d1 = nz(A - np.roll(A, 1, 0)), nz(np.roll(A, -1, 0) - A); sp = np.where((d0 * d1).sum(1) < np.cos(np.radians(tieni)))[0]; sp = sp if len(sp) else np.array([0]); o = []
    for a, b in zip(sp, np.r_[sp[1:], sp[0] + n]):
        q = A[np.arange(a, b + 1) % n]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; pa = passo(q.mean(0)) if callable(passo) else passo; m = max(1, int(round(l[-1] / pa))); u = np.linspace(0, l[-1], m + 1)[:-1]; o.append(np.stack([np.interp(u, l, q[:, k]) for k in (0, 1)], 1))
    return np.concatenate(o)

def panno(c, contorni, colonne, righe, sp=.004, dentro_t=None, righe_dentro=2, mat='lana', nome='panno', sposta=None, passo=.018, passo_dentro=None, retro=1.0):
    """c: Caduta; contorni: anelli in (s,t) (il primo è il bordo, gli altri buchi); colonne, righe: dove mettere i punti interni; dentro_t: l'interno si costruisce solo dove dentro_t(s,t) è vero; sposta(s,t)->(n,3) movimento in più"""
    me = lambda Q: c.carta(Q[:, 0], Q[:, 1]); s_da = lambda M_: M_
    # contorno campionato in metri di stoffa, poi riportato in (s,t)
    CC = []
    for A in contorni:
        A = np.asarray(A, float); fitto = np.concatenate([A[i] + (A[(i + 1) % len(A)] - A[i]) * np.linspace(0, 1, 6, endpoint=False)[:, None] for i in range(len(A))]); m = me(fitto); n = len(fitto); d0, d1 = nz(m - np.roll(m, 1, 0)), nz(np.roll(m, -1, 0) - m); an = np.degrees(np.arccos(np.clip((d0 * d1).sum(1), -1, 1))); sp_ = np.where(an > 22)[0]; sp_ = sp_ if len(sp_) else np.array([0]); o = []
        for a, b in zip(sp_, np.r_[sp_[1:], sp_[0] + n]):
            i = np.arange(a, b + 1) % n; q, w = m[i], fitto[i]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; pa = passo(w.mean(0)) if callable(passo) else passo; k = max(1, int(round(l[-1] / pa))); u = np.linspace(0, l[-1], k + 1)[:-1]; o.append(np.stack([np.interp(u, l, w[:, x]) for x in (0, 1)], 1))
        CC.append(np.concatenate(o))
    B = np.concatenate(CC); mb = me(B); aniso = np.median(np.diff(colonne)) * np.ptp(c.r[0].ev(np.full(2, np.mean(righe)), np.array([0, 1.]))) / np.median(np.diff(righe)); an = lambda q: q * [1, max(min(aniso, 1), .2)]
    pros = np.concatenate([np.roll(np.arange(len(x)), -1) + o_ for x, o_ in zip(CC, np.cumsum([0] + [len(x) for x in CC]))]); nb = len(B)
    def _buoni(T):
        """via i triangoli che scavalcano uno strappo: tre punti sul bordo e un lato fuori dal panno"""
        o = np.ones(len(T), bool)
        for i in np.where((T < nb).all(1))[0]:
            for a, b in ((T[i, 0], T[i, 1]), (T[i, 1], T[i, 2]), (T[i, 2], T[i, 0])):
                if pros[a] != b and pros[b] != a and not dentro(CC, B[a] + (B[b] - B[a]) * np.array([[.15], [.5], [.85]])).all(): o[i] = False
        return o
    def tri(I):
        """triangola contorno + punti interni I"""
        from scipy.spatial import cKDTree
        I = I[dentro(CC, I)]; d, _ = cKDTree(an(mb)).query(an(me(I))); lim = np.median(np.diff(colonne)) * np.ptp(c.r[0].ev(np.full(2, np.mean(righe)), np.array([0, 1.]))) * .45; I = I[d > lim]; Q = np.concatenate([B, I]); qm = an(me(Q)); T = Delaunay(qm).simplices; ce = Q[T].mean(1); T = T[dentro(CC, ce)]; T = T[_buoni(T)]; a, b, d_ = (qm[T[:, k]] for k in range(3)); ar = (b[:, 0] - a[:, 0]) * (d_[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (d_[:, 0] - a[:, 0]); T = T[np.abs(ar) > 1e-9]; ar = ar[np.abs(ar) > 1e-9]; T = np.where(ar[:, None] > 0, T, T[:, ::-1]); return Q, T
    def pos(Q): P = c.punto(Q[:, 0], Q[:, 1]); return P if sposta is None else P + sposta(Q[:, 0], Q[:, 1])
    def gira(Q, P, T, giri=8):
        """scambia la diagonale di due triangoli vicini quando così la stoffa fa meno spigolo"""
        T = [list(map(int, t)) for t in T]
        for _ in range(giri):
            E = {}; cambi = 0; toccati = set(); er = lambda A: dict(zip(map(tuple, A.tolist()), np.linalg.norm(pos((Q[A[:, 0]] + Q[A[:, 1]]) / 2) - (P[A[:, 0]] + P[A[:, 1]]) / 2, axis=1) + .02 * np.linalg.norm(P[A[:, 0]] - P[A[:, 1]], axis=1))); cand = {}
            for i, t in enumerate(T):
                for k in range(3): E.setdefault((min(t[k], t[k - 1]), max(t[k], t[k - 1])), []).append(i)
            for (a, b), f in E.items():
                if len(f) == 2: x = [v for v in T[f[0]] if v not in (a, b)][0]; y = [v for v in T[f[1]] if v not in (a, b)][0]; cand[(a, b)] = (min(x, y), max(x, y))
            e1 = er(np.array(list(cand)).reshape(-1, 2)); e2 = er(np.array(sorted(set(cand.values()))).reshape(-1, 2))
            for (a, b), f in E.items():
                if len(f) != 2 or f[0] in toccati or f[1] in toccati: continue
                c0, d0 = [x for x in T[f[0]] if x not in (a, b)][0], [x for x in T[f[1]] if x not in (a, b)][0]; q = Q[[a, b, c0, d0]]; cr = lambda o, u, v: (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0])
                if cr(q[2], q[3], q[0]) * cr(q[2], q[3], q[1]) >= -1e-12 or cr(q[0], q[1], q[2]) * cr(q[0], q[1], q[3]) >= -1e-12: continue
                if e2[cand[(a, b)]] < e1[(a, b)] * .92 - 2e-5:
                    if min(abs(cr(q[2], q[3], q[0])), abs(cr(q[2], q[3], q[1]))) < .15 * max(abs(cr(q[0], q[1], q[2])), 1e-9): continue
                    s0 = np.sign(cr(q[2], q[3], q[0])); u = [c0, d0, a]; v = [d0, c0, b]; seg = [np.sign(cr(Q[T[f[0]][0]], Q[T[f[0]][1]], Q[T[f[0]][2]]))][0]; u = u if s0 == seg else u[::-1]; sv = np.sign(cr(Q[v[0]], Q[v[1]], Q[v[2]])); v = v if sv == seg else v[::-1]; T[f[0]], T[f[1]] = u, v; toccati |= {f[0], f[1]}; cambi += 1
            if not cambi: break
        return np.array(T)
    gr = lambda cs, rs: np.stack(np.meshgrid(cs, rs), -1).reshape(-1, 2); Q1, T1 = tri(gr(colonne, righe)); P1 = pos(Q1); T1 = gira(Q1, P1, T1); n = len(P1); N1 = _normali(P1, T1); v0 = c.normale(np.array([.5]), np.array([np.mean(righe)]))[0]
    vb = np.arange(len(B)); Nf = nz(.5 * N1 + .5 * c.normale(Q1[:, 0], Q1[:, 1]) * np.sign((N1 * c.normale(Q1[:, 0], Q1[:, 1])).sum(1, keepdims=True)));
    if (N1 * c.normale(Q1[:, 0], Q1[:, 1])).sum() < 0: T1 = T1[:, ::-1]; Nf = -Nf
    # interno: più rado, e solo dove si vede
    ri = righe[::righe_dentro]; Q2, T2 = tri(gr(colonne[::1] if retro >= 1 else colonne[::2], ri)); P2 = pos(Q2); T2 = gira(Q2, P2, T2); N2 = c.normale(Q2[:, 0], Q2[:, 1]); nn = _normali(P2, T2); T2 = T2[:, ::-1] if (nn * N2).sum() > 0 else T2
    if dentro_t is not None: ce = Q2[T2].mean(1); T2 = T2[dentro_t(ce[:, 0], ce[:, 1])]
    V = [P1, np.concatenate([P1[:len(B)] - Nf[:len(B)] * sp, P2[len(B):] - N2[len(B):] * sp])]; M1, M2 = me(Q1), me(Q2); off = np.array([0, np.ptp(M1[:, 1]) + .03]); F, UV, ti = [], [], []
    for t in T1: F.append(tuple(t)); UV += [M1[k] for k in t]; ti.append(0)
    for t in T2: F.append(tuple(t + n)); UV += [M2[k] + off for k in t]; ti.append(2)
    # taglio: una striscia tra fuori e dentro
    E = {}
    for t in T1:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): E[(a, b)] = E.get((a, b), 0) + 1
    bordo = [(a, b) for (a, b) in E if (b, a) not in E]
    for a, b in bordo:
        if a >= len(B) or b >= len(B): continue
        t = nz(M1[b] - M1[a]); f = np.array([t[1], -t[0]]) * sp; F.append((b, a, a + n, b + n)); UV += [M1[b], M1[a], M1[a] + f, M1[b] + f]; ti.append(1)
    pz = L.Pezzo(np.concatenate(V), F, np.array(UV), ti, mat, nome); pz.isola = np.where(pz.tipo == 2, 1, 0); pz.foglio = 'B'; pz.st = np.concatenate([Q1, Q2]); pz.densita_interno = .35; pz.angolo = 62; u = np.unique(np.concatenate([np.array(f) for f in pz.F])); m = -np.ones(len(pz.V), int); m[u] = np.arange(len(u)); pz.V = pz.V[u]; pz.st = pz.st[u]; pz.F = [tuple(int(m[i]) for i in f) for f in pz.F]; return pz
def _normali(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); o = np.zeros_like(P); [np.add.at(o, T[:, k], n) for k in range(3)]; return nz(o)
