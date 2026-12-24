# forme.py: gli attrezzi da scalpellino. Conci, modanature, fasci di colonne, sculture da campi di distanza.
# Una Rete raccoglie vertici con normale, uv (in piastrelle di texture) e sporco = (ombra, muschio, tono, caldo) 0..1
import os, sys, numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); RAD = os.path.abspath(os.path.join(QUI, '..', '..', '..'))
sys.path[:0] = [os.path.join(RAD, 'modello'), os.path.abspath(os.path.join(RAD, '..', 'arena_py'))]
from dipingi import rumore, celle, liscio

UV = 1 / 1.6                       # una piastrella di pietra ogni 1,6 m
def norma(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

class Rete:
    def __init__(s): s.V, s.N, s.T, s.C, s.F, s.n = [], [], [], [], [], 0
    def metti(s, V, F, N=None, T=None, C=None):
        V = np.asarray(V, float).reshape(-1, 3); F = np.asarray(F, int).reshape(-1, 3)
        if N is None: N = normali(V, F)
        if T is None: T = np.zeros((len(V), 2))
        C = np.broadcast_to(np.array([1, 0, .5, .5]) if C is None else C, (len(V), 4))
        s.V.append(V); s.N.append(np.asarray(N, float)); s.T.append(np.asarray(T, float)); s.C.append(np.array(C, float)); s.F.append(F + s.n); s.n += len(V); return s
    def unisci(s, o, M=None, C=None):
        """aggiunge un'altra rete, spostata dalla matrice M (4x4); C cambia tono e caldo"""
        V, N, T, K, F = o.tutto()
        if M is not None:
            V = V @ M[:3, :3].T + M[:3, 3]; N = norma(N @ np.linalg.inv(M[:3, :3]))
            if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
        if C is not None: K = K.copy(); K[:, 2:] = np.clip(K[:, 2:] + np.asarray(C) - .5, 0, 1)
        return s.metti(V, F, N, T, K)
    def tutto(s):
        if not s.V: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 4)), np.zeros((0, 3), int)
        return tuple(np.concatenate(a) for a in (s.V, s.N, s.T, s.C, s.F))
    @property
    def tri(s): return sum(len(f) for f in s.F)

def normali(V, F):
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], f)
    return norma(N)
def griglia(m, n, chiusa=False):
    """indici di una griglia m righe x n colonne (chiusa: l'ultima colonna torna alla prima)"""
    c = n if chiusa else n - 1; i, j = np.meshgrid(np.arange(m - 1), np.arange(c), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % n; a, b, d, e = i * n + j, i * n + k, (i + 1) * n + j, (i + 1) * n + k
    return np.r_[np.c_[a, b, e], np.c_[a, e, d]]
def mat(pos=(0, 0, 0), ry=0, rx=0, rz=0, sc=1):
    c, s = np.cos, np.sin; Y = np.array([[c(ry), 0, s(ry)], [0, 1, 0], [-s(ry), 0, c(ry)]]); X = np.array([[1, 0, 0], [0, c(rx), -s(rx)], [0, s(rx), c(rx)]]); Z = np.array([[c(rz), -s(rz), 0], [s(rz), c(rz), 0], [0, 0, 1]])
    M = np.eye(4); M[:3, :3] = Y @ X @ Z @ np.diag(np.broadcast_to(sc, 3)); M[:3, 3] = pos; return M
def consuma(V, N, amp=.008, f=2.2, seme=0, morsi=.0, fm=3.0):
    """erosione: gobbe lunghe più morsi radi dove la pietra è saltata via"""
    d = (rumore(V, f, 3, seme) - .5) * 2 * amp
    if morsi: w = rumore(V, fm, 2, seme + 31); d = d - morsi * liscio(w, .60, .74)
    return V + N * d[:, None]
def uv_scatola(V, F, sposta=(0, 0), k=UV):
    """proiezione dal lato dominante di ogni faccia: raddoppia i vertici sulle cuciture. Restituisce indici sorgente, F nuovo, uv"""
    n = np.abs(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); a = n.argmax(1); ch = F * 3 + a[:, None]; u, inv = np.unique(ch.ravel(), return_inverse=True); src, ax = u // 3, u % 3; P = V[src]
    T = np.where((ax == 0)[:, None], P[:, [2, 1]], np.where((ax == 1)[:, None], P[:, [0, 2]], P[:, [0, 1]])) * k + np.asarray(sposta); return src, inv.reshape(-1, 3), T
def metti_libera(R, V, F, N=None, C=None, sposta=(0, 0), k=UV):
    V, F = np.asarray(V, float), np.asarray(F, int)
    if N is None: N = normali(V, F)
    s, F2, T = uv_scatola(V, F, sposta, k); C = np.broadcast_to(np.array([1, 0, .5, .5]) if C is None else C, (len(V), 4)); return R.metti(V[s], F2, N[s], T, C[s])

# ---------------------------------------------------------------- conci
def concio_piatto(R, G, fr, q, fine, C, prof=.024):
    """la faccia di un concio murato: q = quattro angoli (x, y) nel piano, antiorari; fr = (origine, asse x, asse y, normale)"""
    O, X, Y, Z = fr; m = 2 if fine else 1; q = np.asarray(q, float); lati = [q[(i + 1) % 4] - q[i] for i in range(4)]; L = [np.linalg.norm(l) for l in lati]; cen = q.mean(0)
    est = np.concatenate([q[i] + lati[i] * (np.arange(m) / m)[:, None] for i in range(4)]); ang = np.zeros(4 * m, bool); ang[::m] = True
    ing = G.uniform(.009, .024) * (1 + G.random(4 * m) * (.9 if fine else .3)); ing[ang] *= G.uniform(1.0, 1.7, 4)
    if fine and G.random() < .22: ing[G.integers(4) * m] += G.uniform(.05, .13)                 # spigolo saltato
    ex = norma(X); mezzo = [min(L[0], L[2]) / 2, min(L[1], L[3]) / 2]; d = est - cen; scala = np.maximum(np.abs(d) - ing[:, None] * np.where(ang[:, None], 1.0, np.abs(d) / np.abs(d).max(0) > .98), .012) * np.sign(d); dentro = cen + scala
    sp = G.normal(0, .012) + (dentro - cen) @ G.normal(0, .020, 2); P2 = np.r_[est, dentro, cen[None]]; z = np.r_[np.full(4 * m, -prof), sp + G.normal(0, .004, 4 * m), [G.normal(0, .011) + G.uniform(0, .012)]]
    V = O + P2[:, :1] * X + P2[:, 1:] * Y + z[:, None] * Z; o = norma(d); No = norma(o[:, :1] * X + o[:, 1:] * Y + .55 * Z); Ni = norma(.22 * (o[:, :1] * X + o[:, 1:] * Y) + Z); N = np.r_[No, Ni, Z[None]]
    n = 4 * m; i = np.arange(n); j = (i + 1) % n; F = np.r_[np.c_[i, j, j + n], np.c_[i, j + n, i + n], np.c_[i + n, j + n, np.full(n, 2 * n)] if fine else [[4, 5, 6], [4, 6, 7]]]
    K = np.tile(C, (2 * n + 1, 1)).astype(float); K[:n, 0] *= .42; t = G.random(2) * 7; s = -1 if G.random() < .5 else 1; R.metti(V, F, N, P2 * UV * [s, 1] + t, K)

_CUBO = None
def cubo(n=3):
    """superficie di un cubo [-1,1]^3 suddivisa in n x n per faccia, vertici in comune"""
    global _CUBO
    if _CUBO and n in _CUBO: return _CUBO[n]
    P, F = [], []
    for a in range(3):
        for s in (-1, 1):
            g = np.linspace(-1, 1, n + 1); u, v = np.meshgrid(g, g, indexing='ij'); p = np.zeros((u.size, 3)); p[:, a] = s; p[:, (a + 1) % 3] = u.ravel(); p[:, (a + 2) % 3] = v.ravel(); f = griglia(n + 1, n + 1) + len(P) * (n + 1) ** 2; F.append(f if s < 0 else f[:, ::-1]); P.append(p)
    P = np.concatenate(P); F = np.concatenate(F); k, inv = np.unique(np.round(P * 1e4).astype(int), axis=0, return_inverse=True); _CUBO = _CUBO or {}; _CUBO[n] = (k / 1e4, inv.ravel()[F]); return _CUBO[n]
def sasso(R, G, c, mezzi, M=None, smusso=.035, C=(1, 0, .5, .5), cx=None, n=3, amp=.012):
    """concio intero, a spigoli consumati. cx = (dx basso, dx alto) per i lati inclinati"""
    P, F = cubo(n); h = np.asarray(mezzi, float); e = np.minimum(smusso / h, .45); A = np.abs(P); lim = np.where(A > .99, 1, A / (1 / 3 if n == 3 else .5) * (1 - e) if n == 3 else A); S = np.sign(P) * np.where(A > .99, 1, np.where(A > .01, 1 - e, 0) if n in (3,) else A)
    est = (A > .99).sum(1); S = S * (1 - (est[:, None] >= 2) * (A > .99) * e * np.where(est >= 3, .62, .36)[:, None]); V = S * h
    if cx is not None: V[:, 0] += np.where(S[:, 1] < 0, cx[0], cx[1]) * np.sign(S[:, 0]) * np.abs(S[:, 0])
    N = normali(V, F); V = V + N * G.normal(0, amp, (len(V), 1)) - (N * (G.random((len(V), 1)) < .10) * G.uniform(.0, .06) * (est >= 2)[:, None]); V = V + np.asarray(c)
    if M is not None: V = V @ M[:3, :3].T + M[:3, 3]
    metti_libera(R, V, F, None, C, G.random(2) * 7)

_BLOCCO = None
def blocco(R, G, c, mezzi, M=None, smusso=.04, C=(1, 0, .5, .5), cx=None, amp=.012):
    """concio intero leggero (44 triangoli): facce, spigoli e angoli smussati, con le normali delle facce per farlo sembrare tondo"""
    global _BLOCCO
    if _BLOCCO is None:
        S = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]); P = [(s, a) for s in S for a in range(3)]; k = {(tuple(s), a): i for i, (s, a) in enumerate(P)}; F = []
        def quad(q, n): v = [np.where(np.arange(3) == a, s, s * .8) for s, a in q]; o = np.cross(v[1] - v[0], v[2] - v[0]) @ n; i = [k[(tuple(s), a)] for s, a in q]; i = i if o > 0 else i[::-1]; F.extend([[i[0], i[1], i[2]]] + ([[i[0], i[2], i[3]]] if len(i) == 4 else []))
        for a in range(3):
            b, c_ = (a + 1) % 3, (a + 2) % 3
            for s in (-1, 1):
                v = []
                for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): e = np.zeros(3, int); e[a], e[b], e[c_] = s, x, y; v.append((e, a))
                quad(v, np.eye(3)[a] * s)
                for t in (-1, 1): e0 = np.zeros(3, int); e0[a], e0[b], e0[c_] = s, t, -1; e1 = e0.copy(); e1[c_] = 1; quad([(e0, a), (e1, a), (e1, b), (e0, b)], np.eye(3)[a] * s + np.eye(3)[b] * t)
        for s in S: quad([(s, 0), (s, 1), (s, 2)], s)
        _BLOCCO = np.array([s for s, _ in P], float), np.array([a for _, a in P]), np.array(F)
    S, A, F = _BLOCCO; h = np.asarray(mezzi, float); e = np.minimum(smusso * G.uniform(.7, 1.3, (24, 3)) * (1 + 1.6 * (G.random((24, 1)) < .08)), h * .5); piena = np.eye(3)[A] > 0; V = S * np.where(piena, h, h - e)
    if cx is not None: V[:, 0] += np.where(S[:, 1] < 0, cx[0], cx[1]) * S[:, 0]
    N = norma(np.eye(3)[A] * S + S * .16); V = V + G.normal(0, amp * .6, (24, 3)) + np.asarray(c)
    if M is not None: V = V @ M[:3, :3].T + M[:3, 3]; N = norma(N @ M[:3, :3].T)
    metti_libera(R, V, F, N, C, G.random(2) * 7)

def muro(R, G, fr, lungo, alto, spess, buchi=(), cima=None, fine_sotto=3.2, retro=True, corso=(.28, .55), largo=(.46, 1.45), tono=0., muschio=.0, manca=.012, ombra_retro=1., base=0.):
    """muro di conci a corsi irregolari. buchi: funzioni y -> (x0, x1) o None; cima(x) = quota della rovina; fr: origine in basso a sinistra guardando la faccia"""
    O, X, Y, Z = (np.asarray(a, float) for a in fr); cima = cima or (lambda x: alto); y = base; corsi = []
    quote = sorted({alto} | {b.y0 for b in buchi if base + .1 < b.y0 < alto - .1})
    while y < alto - .1: su_ = next(k for k in quote if k > y + .01); h = min(G.uniform(*corso), su_ - y); h = h if su_ - y - h > .16 else su_ - y; corsi.append((y, y + h)); y += h
    esiste = {}; righe = []
    for r, (y0, y1) in enumerate(corsi):
        # tratti liberi tra i buchi, poi tagli verticali sfalsati
        tag = [(0., 0., lungo, lungo)]
        for b in buchi:
            a0, a1 = b(y0 + .004), b(y1 - .004)
            if a0 is None and a1 is None: continue
            if a1 is None: m = (a0[0] + a0[1]) / 2; a1 = (m, m)
            if a0 is None: m = (a1[0] + a1[1]) / 2; a0 = (m, m)
            nu = []
            for t in tag:
                if min(a0[0], a1[0]) >= t[2] or max(a0[1], a1[1]) <= t[0]: nu.append(t); continue
                nu += [(t[0], t[1], a0[0], a1[0]), (a0[1], a1[1], t[2], t[3])]
            tag = [t for t in nu if max(t[2] - t[0], t[3] - t[1]) > .03]
        rg = []
        for t in tag:
            x0, x1 = max(t[0], t[1]), min(t[2], t[3]); L = x1 - x0; cuts = []; x = x0 + G.uniform(.25, .9)
            while x < x1 - .22: cuts.append(x); x += G.uniform(*largo)
            ed = [(t[0], t[1])] + [(c, c) for c in cuts] + [(t[2], t[3])]
            for a, b in zip(ed[:-1], ed[1:]): xc = (a[0] + a[1] + b[0] + b[1]) / 4; rg.append((a, b, y1 - .5 * (y1 - y0) < cima(xc) + G.normal(0, .10)))
        righe.append(rg)
    # un concio resta solo se sotto ha di che poggiare: altri conci o la mostra di un arco
    for r in range(1, len(righe)):
        y0 = corsi[r][0]; ap = [t for t in (b(y0 - .006) for b in buchi) if t] + [t for t in (b(y0 - .3) for b in buchi) if t]
        for j, (a, b, k) in enumerate(righe[r]):
            x0, x1 = (a[0] + a[1]) / 2, (b[0] + b[1]) / 2
            if k: s = sum(max(0, min(x1, (d[0] + d[1]) / 2) - max(x0, (c[0] + c[1]) / 2)) for c, d, kk in righe[r - 1] if kk) + max([0] + [min(x1, d + .5) - max(x0, c - .5) for c, d in ap]); righe[r][j] = (a, b, s > .62 * (x1 - x0))
    def c_e(r, x): return r < 0 or (r < len(righe) and any(k and min(a) - .01 <= x <= max(b) + .01 for a, b, k in righe[r]))
    fz = (O + spess * -Z + lungo * X, -X, Y, -Z)
    for r, rg in enumerate(righe):
        y0, y1 = corsi[r]; run = []
        for i, (a, b, k) in enumerate(rg):                                                         # fondo scuro dietro ai giunti, un foglio per ogni tratto
            if k and run and run[-1][2] == i - 1 and abs(run[-1][1][0] - a[0]) + abs(run[-1][1][1] - a[1]) < .02: run[-1] = [run[-1][0], b, i]
            elif k: run.append([a, b, i])
        for a, b, _ in run:
            if min(b) - max(a) > .3: metti_libera(R, np.array([O + x * X + y * Y - .13 * Z for x, y in ((a[0] + .05, y0 - .01), (b[0] - .05, y0 - .01), (b[1] - .05, y1 - .03), (a[1] + .05, y1 - .03))]), [[0, 1, 2], [0, 2, 3]], None, (.30, .3, .2, .5))
        for i, (a, b, k) in enumerate(rg):
            if not k: continue
            xc = (sum(a) + sum(b)) / 4; w = (b[0] + b[1] - a[0] - a[1]) / 4; h = (y1 - y0) / 2; to = np.clip(.5 + tono + G.normal(0, .15), .06, .95); ca = np.clip(.5 + G.normal(0, .20), 0, 1); C = (1, np.clip(muschio + G.normal(0, .08), 0, 1), to, ca)
            libero = not c_e(r + 1, xc) or not c_e(r + 1, xc - w * .7) or not c_e(r + 1, xc + w * .7) or (i > 0 and not rg[i - 1][2]) or (i < len(rg) - 1 and not rg[i + 1][2])
            if libero:
                # in vista da sopra o di lato: blocco intero, a volte due nello spessore, un po' smosso
                B = np.eye(4); B[:3, 0], B[:3, 1], B[:3, 2], B[:3, 3] = X, Y, Z, O; pz = [(0, spess)] if spess < .55 or G.random() < .4 else [(0, spess * .5), (spess * .5, spess)]
                for p0, p1 in pz:
                    cc = (xc + G.normal(0, .012), (y0 + y1) / 2, -(p0 + p1) / 2); blocco(R, G, cc, (w - .004, h - .003, (p1 - p0) / 2), B @ mat(cc, G.normal(0, .03), 0, G.normal(0, .012)) @ mat([-z for z in cc]), .045, C, ((-(a[0] - a[1]) / 2 + (b[0] - b[1]) / 2) / 2 * 1., -((-(a[0] - a[1]) / 2 + (b[0] - b[1]) / 2)) / 2), amp=.011)
                continue
            q = [(a[0], y0), (b[0], y0), (b[1], y1), (a[1], y1)]; fine = y0 < fine_sotto
            if y0 > .5 and w > .2 and G.random() < manca and abs(a[0] - a[1]) + abs(b[0] - b[1]) < .02:   # concio caduto: nicchia buia
                p = .11; fo = [np.r_[c, 0] for c in q]; V = np.array([O + c[0] * X + c[1] * Y - d * Z for d in (.03, p) for c in q]); F = [[0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 6], [2, 6, 3], [3, 6, 7], [3, 7, 0], [0, 7, 4], [4, 7, 5], [5, 7, 6]]; metti_libera(R, V, np.array(F)[:, ::-1], None, (.4, .5, .3, .5))
            else: concio_piatto(R, G, (O, X, Y, Z), q, fine, C)
            if retro: concio_piatto(R, G, fz, [(lungo - b[0], y0), (lungo - a[0], y0), (lungo - a[1], y1), (lungo - b[1], y1)], fine and retro != 'grezzo', (ombra_retro, *C[1:]))

# ---------------------------------------------------------------- modanature
def corri(R, G, P, fuori, asse, prof, chiuso=False, concio=.42, tono=0., muschio=.0, amp=.006, morsi=.02, rotto=(0, 0), giunti=True, seme=0, stacco=.007, C=None, tappi=True):
    """trascina un profilo (a = lungo `fuori`, b = lungo `asse`) sulla linea P. Spezza in conci col giunto a V. rotto: tagli obliqui irregolari ai capi"""
    P, fuori = np.asarray(P, float), np.asarray(fuori, float); prof = np.asarray(prof, float); asse = np.broadcast_to(np.asarray(asse, float), P.shape); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = s[-1]; k = max(1, round(L / concio)); tg = np.linspace(0, L, k + 1)
    dd = norma(np.diff(P, axis=0)); an = np.arccos(np.clip((dd[1:] * dd[:-1]).sum(1), -1, 1)); gir = np.r_[0, np.cumsum(np.r_[0, an])] / .30; curva = (gir[-1] * .30) / max(L, .1)      # curva: radianti al metro
    if giunti and k > 1: tg[1:-1] += G.normal(0, concio * .10, k - 1)
    t, w, bl = [], [], []
    for i in range(k):
        a, b = tg[i], tg[i + 1]
        m = int(np.ceil(np.interp(b, s, gir) - np.interp(a, s, gir)) / 1.) if curva > .25 else 1; m = max(1, m); g = min(.018, (b - a) * .2)
        if giunti: z = [a, *np.linspace(a + g, b - g, m + 1)]; t += z; w += [1] + [0] * (m + 1); bl += [i] * len(z)
        else: z = np.linspace(a, b, m + 1)[:-1]; t += list(z); w += [0] * m; bl += [i] * m
    t += [L]; w += [1 if giunti else 0]; bl += [k - 1]; t, w, bl = np.array(t), np.array(w), np.array(bl)
    I = lambda A: np.stack([np.interp(t, s, A[:, c]) for c in range(3)], 1); Q, O, Z = I(P), norma(I(fuori)), norma(I(asse)); sp = G.normal(0, .005, (k, 2))[bl] * (1 if giunti else 0); m, n = len(t), len(prof)
    a = prof[None, :, 0] + sp[:, :1]; b = prof[None, :, 1] + sp[:, 1:]; V = Q[:, None] + a[..., None] * O[:, None] + b[..., None] * Z[:, None]; V = V.reshape(-1, 3); F = griglia(m, n)
    N = normali(V, F); c = V.reshape(m, n, 3).mean((0, 1)); pc = np.r_[prof.mean(0)]; prova = (N.reshape(m, n, 3)[m // 2] * ((prof[:, :1] - pc[0]) * O[m // 2] + (prof[:, 1:] - pc[1]) * Z[m // 2])).sum()
    if prova < 0: F = F[:, ::-1]; N = -N
    V = consuma(V, N, amp, 2.4, seme, morsi); V = V - N * (np.repeat(w, n) * stacco)[:, None]
    for capo, q in ((0, rotto[0]), (-1, rotto[1])):
        if q: T = norma(Q[1] - Q[0]) if capo == 0 else norma(Q[-2] - Q[-1]); id_ = np.arange(n) if capo == 0 else np.arange(n) + (m - 1) * n; V[id_] += T * (q * (rumore(V[id_] + 3, 7, 2, seme + 5) * 1.6 - .1))[:, None]
    lp = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; off = G.random((k, 2)) * 5; T = np.stack([np.repeat(t, n), np.tile(lp, m)], 1) * UV + np.repeat(off[bl], n, 0)
    cav = profilo_cavo(prof); K = np.zeros((m * n, 4)); K[:, 0] = np.tile(cav, m) * (1 - .55 * np.repeat(w, n)); K[:, 1] = muschio; to = np.clip(.5 + tono + G.normal(0, .10, k), .08, .95); ca = np.clip(.5 + G.normal(0, .14, k), 0, 1); K[:, 2] = np.repeat(to[bl], n); K[:, 3] = np.repeat(ca[bl], n)
    if C is not None: K[:, 1:] = C[1:]
    R.metti(V, F, normali(V, F), T, K)
    if tappi and not chiuso:                                                                     # facce ai due capi
        for capo in (0, m - 1):
            e = V[capo * n:(capo + 1) * n]; c = e.mean(0); vv = np.r_[e, c[None] ]; T_ = norma(Q[1] - Q[0]) if capo == 0 else norma(Q[-2] - Q[-1]); vv[-1] += T_ * (.05 if rotto[0 if capo == 0 else 1] else 0); i = np.arange(n); f = np.c_[i, (i + 1) % n, np.full(n, n)]; nn = np.cross(vv[f[:, 1]] - vv[f[:, 0]], vv[f[:, 2]] - vv[f[:, 0]]).sum(0)
            if nn @ T_ > 0: f = f[:, ::-1]
            metti_libera(R, vv, f, None, (.85, muschio, .62, .5), G.random(2) * 5)
def profilo_cavo(p):
    """ombra disegnata nei cavetti: quanto un punto del profilo sta sotto la corda dei vicini"""
    n = len(p); o = np.ones(n); c = p.mean(0)
    for i in range(1, n - 1): a, b = p[i - 1], p[i + 1]; m = (a + b) / 2; d = p[i] - m; q = np.dot(d, norma((p[i] - c)[None])[0]); o[i] = np.clip(1 + q * 14, .45, 1)
    return o

def arco_acuto(luce, imposta, freccia, n=24, y0=0.):
    """linea di un arco a sesto acuto centrato in x=0: piedritti da y0 a imposta, poi due archi fino a imposta+freccia. Restituisce punti (x, y) e normali verso fuori"""
    a = luce / 2; r = (a * a + freccia * freccia) / (2 * a); th = np.arcsin(min(1, freccia / r)); u = np.linspace(0, th, n); dx = np.c_[a - r + r * np.cos(u), imposta + r * np.sin(u)]; nd = np.c_[np.cos(u), np.sin(u)]; P = [dx * [-1, 1]]; N = [nd * [-1, 1]]; P.append(dx[::-1][1:]); N.append(nd[::-1][1:]); N[0][-1] = [0, 1]
    if imposta > y0: k = max(2, int((imposta - y0) / .4) + 1); y = np.linspace(y0, imposta, k)[:-1]; P = [np.c_[np.full(k - 1, -a), y]] + P + [np.c_[np.full(k - 1, a), y[::-1]]]; N = [np.tile([-1., 0], (k - 1, 1))] + N + [np.tile([1., 0], (k - 1, 1))]
    return np.concatenate(P), np.concatenate(N)
def vuoto_acuto(xc, luce, imposta, freccia, y0=0.):
    """il buco dell'arco come intervallo orizzontale, per i corsi del muro"""
    a = luce / 2; r = (a * a + freccia * freccia) / (2 * a)
    def f(y):
        if y < y0 or y >= imposta + freccia: return None
        h = a if y <= imposta else a - r + np.sqrt(max(0, r * r - (y - imposta) ** 2)); return (xc - h, xc + h)
    f.y0 = y0; return f
def su(fr, P2, z=0.):
    O, X, Y, Z = (np.asarray(a, float) for a in fr); P2 = np.asarray(P2, float); return O + P2[:, :1] * X + P2[:, 1:2] * Y + z * Z
def dir2(fr, D2): X, Y = np.asarray(fr[1], float), np.asarray(fr[2], float); D2 = np.asarray(D2, float); return D2[:, :1] * X + D2[:, 1:2] * Y
def tondo(c, r, a0, a1, n): t = np.radians(np.linspace(a0, a1, n)); return [(c[0] + r * np.cos(q), c[1] + r * np.sin(q)) for q in t]

def giro(R, G, righe, th, raggio, seme=0, amp=.006, morsi=.025, C=(1, 0, .5, .5), M=None, taglio=None, tono_rocchio=None):
    """solido di rotazione con sezione qualsiasi. righe: (y, scarto, peso_ottagono, raggio_ottagono, giunto, rocchio); taglio(th) = quota della rottura"""
    n = len(th); m = len(righe); y, of, k, ro, gi, rc = (np.array(a, float) for a in zip(*righe)); ot = 1 / np.cos((th + np.pi / 8) % (np.pi / 4) - np.pi / 8)
    rr = (1 - k)[:, None] * (raggio[None] + of[:, None]) + (k * ro)[:, None] * ot[None]; Y = np.repeat(y[:, None], n, 1)
    if taglio is not None: Y = np.minimum(Y, taglio(th)[None])
    V = np.stack([rr * np.sin(th), Y, rr * np.cos(th)], -1).reshape(-1, 3); F = griglia(m, n, True); N = normali(V, F)
    if (N[:, [0, 2]] * V[:, [0, 2]]).sum() < 0: F = F[:, ::-1]; N = -N
    V = consuma(V, N, amp, 2.6, seme, morsi) - N * (np.repeat(gi, n) * .009)[:, None]; N = normali(V, F); K = np.tile(np.array(C, float), (m * n, 1)); cav = np.clip((raggio - np.roll(raggio, n // 16) / 2 - np.roll(raggio, -(n // 16)) / 2) / raggio.mean() * 6 + 1, .5, 1); K[:, 0] *= np.tile(cav, m) * (1 - .5 * np.repeat(gi, n)); g2 = np.random.default_rng(seme + 9); to = g2.normal(0, .10, 40); ca = g2.normal(0, .13, 40); K[:, 2] = np.clip(K[:, 2] + np.repeat(to[rc.astype(int)], n), .05, .95); K[:, 3] = np.clip(K[:, 3] + np.repeat(ca[rc.astype(int)], n), 0, 1)
    # cucitura della uv: colonna doppia
    ra = raggio.mean() * 2 * np.pi; Vv = np.concatenate([V.reshape(m, n, 3), V.reshape(m, n, 3)[:, :1]], 1).reshape(-1, 3); Nn = np.concatenate([N.reshape(m, n, 3), N.reshape(m, n, 3)[:, :1]], 1).reshape(-1, 3); Kk = np.concatenate([K.reshape(m, n, 4), K.reshape(m, n, 4)[:, :1]], 1).reshape(-1, 4); tt = np.r_[th, 2 * np.pi]; T = np.stack([np.tile(tt / (2 * np.pi) * max(1, round(ra * UV)), m), np.repeat(y * UV, n + 1)], 1) + np.repeat(g2.random((40, 2))[rc.astype(int)] * 5, n + 1, 0); F = griglia(m, n + 1)
    if (np.cross(Vv[F[:, 1]] - Vv[F[:, 0]], Vv[F[:, 2]] - Vv[F[:, 0]]) * Nn[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    fn = np.cross(Vv[F[:, 1]] - Vv[F[:, 0]], Vv[F[:, 2]] - Vv[F[:, 0]]); pia = np.abs(fn[:, 1]) > .75 * np.linalg.norm(fn, axis=1); r0 = Rete(); u, inv = np.unique(F[pia], return_inverse=True)
    if len(u): r0.metti(Vv[u], inv.reshape(-1, 3), Nn[u], Vv[u][:, [0, 2]] * UV + g2.random(2), Kk[u]); R.unisci(r0, M); F = F[~pia]
    if taglio is not None:                                                                       # tappo ruvido sulla rottura
        e = V[-n:]; c = np.array([0, e[:, 1].mean() - .06, 0]); A = e * .5 + c * .5; A[:, 1] += (rumore(A + seme, 6, 2, seme) - .5) * .16; W = np.r_[e, A, c[None]]; i = np.arange(n); j = (i + 1) % n; f = np.r_[np.c_[i, j, j + n], np.c_[i, j + n, i + n], np.c_[i + n, j + n, np.full(n, 2 * n)]]
        if (np.cross(W[f[:, 1]] - W[f[:, 0]], W[f[:, 2]] - W[f[:, 0]])[:, 1]).sum() < 0: f = f[:, ::-1]
        r2 = Rete(); metti_libera(r2, W, f, None, (.95, .15, .7, .5)); R.unisci(r2, M)
    r1 = Rete(); r1.metti(Vv, F, Nn, T, Kk); R.unisci(r1, M)

# ---------------------------------------------------------------- sculture da campi di distanza
def scolpisci(sdf, a, b, passo, tri, C=(1, 0, .5, .5), uvk=UV, liscia=True, meta=False):
    """campo di distanza -> cubi marcianti -> riduzione a `tri` triangoli; le normali restano quelle del modello fine"""
    from skimage.measure import marching_cubes; from fast_simplification import simplify
    a, b = np.array(a, float), np.array(b, float); n = np.ceil((b - a) / passo).astype(int) + 1; ax = [a[i] + np.arange(n[i]) * passo for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); D = sdf(P).reshape(n).astype(np.float32); V, F, _, _ = marching_cubes(D, 0, spacing=(passo,) * 3); V = V + a
    if len(F) > tri: V, F = simplify(V.astype(np.float32), F.astype(np.int64)[:, ::1], target_count=int(tri), agg=4 if tri > 400 else 8); V = V.astype(float)
    e = passo * 1.2; N = norma(np.stack([sdf(V + d * e) - sdf(V - d * e) for d in np.eye(3)], 1)); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (f * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    R = Rete(); metti_libera(R, V, F, N, C, k=uvk); return R
def unione(a, b, k=.0): h = np.clip(.5 + .5 * (b - a) / k, 0, 1) if k else None; return b * (1 - h) + a * h - k * h * (1 - h) if k else np.minimum(a, b)
def meno(a, b, k=.0): return -unione(-a, b, k)
def capsula(P, a, b, r0, r1=None, sch=(1, 1, 1)):
    a, b = np.array(a, float), np.array(b, float); r1 = r0 if r1 is None else r1; s = np.array(sch, float); ba = (b - a) / s; pa = (P - a) / s; h = np.clip(pa @ ba / (ba @ ba), 0, 1); return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (r0 + (r1 - r0) * h)
def scatola(P, c, h, r=.0): q = np.abs(P - np.array(c, float)) - np.array(h, float) + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def ellisse(P, c, r): r = np.array(r, float); q = (P - np.array(c, float)) / r; k = np.linalg.norm(q, axis=1); return (k - 1) * r.min()

def tubo(R, P, r, lati=6, C=(1, 0, .5, .5), uvk=2., torsione=0., sch=1., punta=False):
    """filo di ferro o ramo: raggio r (numero o uno per punto) lungo P"""
    P = np.asarray(P, float); m = len(P); r = np.broadcast_to(np.asarray(r, float), m); T = norma(np.gradient(P, axis=0)); u = np.array([1., 0, 0]) if abs(T[0, 0]) < .8 else np.array([0, 0, 1.]); U = []
    for t in T: u = norma((u - t * (u @ t))[None])[0]; U.append(u)
    U = np.array(U); W = np.cross(T, U); a = np.arange(lati + 1) / lati * 2 * np.pi; aa = a[None] + torsione * np.arange(m)[:, None]; c, s = np.cos(aa), np.sin(aa) * sch; D = c[..., None] * U[:, None] + s[..., None] * W[:, None]; V = (P[:, None] + r[:, None, None] * D).reshape(-1, 3); F = griglia(m, lati + 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; T2 = np.stack([np.tile(a / 6.28 * max(1, round(6.28 * r.mean() * uvk)), m), np.repeat(L * uvk, lati + 1)], 1); N = norma(D.reshape(-1, 3))
    if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    R.metti(V, F, N, T2, C)
