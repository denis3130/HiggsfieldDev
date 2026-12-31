"""Atlante: mette le pezze in un'immagine sola e per ogni punto della texture calcola posizione, normale, uv in metri,
ombra di contatto (raggi veri con embree) e distanza dagli spigoli vivi. La pittura lavora poi su questi dati."""
import math, os
os.environ.setdefault('NUMBA_NUM_THREADS', '2'); os.environ.setdefault('OMP_NUM_THREADS', '2')
import numpy as np
from numba import njit


# ---------------------------------------------------------------- posto delle isole (MaxRects, lato corto migliore)
@njit(cache=True)
def _metti(lib, i, x, y, w, h): lib[i, 0] = x; lib[i, 1] = y; lib[i, 2] = w; lib[i, 3] = h; return i + 1


@njit(cache=True)
def _maxrects(W, H, wh, gira):
    n = len(wh); lib = np.zeros((20000, 4), np.int32); nl = _metti(lib, 0, 0, 0, W, H); out = np.full((n, 3), -1, np.int32)
    for i in range(n):
        w0, h0 = wh[i]; meglio = 1 << 30; lungo = 1 << 30; bx = by = br = -1
        for k in range(nl):
            x, y, fw, fh = lib[k]
            for r in range(2 if gira[i] else 1):
                w, h = (w0, h0) if r == 0 else (h0, w0)
                if w <= fw and h <= fh:
                    c = min(fw - w, fh - h); l = max(fw - w, fh - h)
                    if c < meglio or (c == meglio and l < lungo): meglio, lungo, bx, by, br = c, l, x, y, r
        if bx < 0: return out, False
        w, h = (w0, h0) if br == 0 else (h0, w0); out[i, 0] = bx; out[i, 1] = by; out[i, 2] = br; nuovi = nl
        for k in range(nl):
            x, y, fw, fh = lib[k]
            if bx >= x + fw or bx + w <= x or by >= y + fh or by + h <= y: continue
            if nuovi + 4 >= len(lib): return out, False
            if bx > x: nuovi = _metti(lib, nuovi, x, y, bx - x, fh)
            if bx + w < x + fw: nuovi = _metti(lib, nuovi, bx + w, y, x + fw - bx - w, fh)
            if by > y: nuovi = _metti(lib, nuovi, x, y, fw, by - y)
            if by + h < y + fh: nuovi = _metti(lib, nuovi, x, by + h, fw, y + fh - by - h)
            lib[k, 2] = 0
        # toglie i vuoti e quelli contenuti in altri
        j = 0
        for k in range(nuovi):
            if lib[k, 2] > 0 and lib[k, 3] > 0: lib[j] = lib[k]; j += 1
        nl = j; vivo = np.ones(nl, np.bool_)
        for a in range(nl):
            if not vivo[a]: continue
            for b in range(nl):
                if a != b and vivo[b] and lib[b, 0] >= lib[a, 0] and lib[b, 1] >= lib[a, 1] and lib[b, 0] + lib[b, 2] <= lib[a, 0] + lib[a, 2] and lib[b, 1] + lib[b, 3] <= lib[a, 1] + lib[a, 3]: vivo[b] = False
        j = 0
        for k in range(nl):
            if vivo[k]: lib[j] = lib[k]; j += 1
        nl = j
    return out, True


def disponi(dim, pesi, lato, margine):
    """dim: (n,2) metri; ritorna scala (pixel per metro), angoli in pixel (con margine) e se e' girata."""
    A = dim * pesi[:, None]; ordine = np.argsort(-A.max(1) - .001 * A.min(1)); gira = np.ones(len(dim), bool); buona = None
    def prova(s):
        wh = np.maximum(1, np.ceil(A[ordine] * s)).astype(np.int32) + 2 * margine
        if (wh.min(1) > lato).any() or wh.max() > lato or (wh[:, 0].astype(np.int64) * wh[:, 1]).sum() > lato * lato: return None
        o, ok = _maxrects(lato, lato, wh, gira); return o if ok else None
    lo, hi = 0., math.sqrt(lato * lato / max(1e-12, (A[:, 0] * A[:, 1]).sum())) * 1.02; hi = min(hi, (lato - 2 * margine) / A.max())
    for _ in range(11):
        m = (lo + hi) / 2; o = prova(m)
        if o is not None: lo, buona = m, (m, o)
        else: hi = m
    s, o = buona; pos = np.empty((len(dim), 3), int); pos[ordine] = o; return s, pos


# ---------------------------------------------------------------- dai triangoli ai pixel
@njit(cache=True)
def _riempi(XY, tri, L, idt, w1, w2):
    for t in range(len(tri)):
        ax, ay = XY[tri[t, 0]]; bx, by = XY[tri[t, 1]]; cx, cy = XY[tri[t, 2]]; den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(den) < 1e-9: continue
        x0, x1 = max(0, int(math.floor(min(ax, bx, cx) - .5))), min(L - 1, int(math.ceil(max(ax, bx, cx)))); y0, y1 = max(0, int(math.floor(min(ay, by, cy) - .5))), min(L - 1, int(math.ceil(max(ay, by, cy))))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px, py = x + .5 - ax, y + .5 - ay; u = (px * (cy - ay) - (cx - ax) * py) / den; v = ((bx - ax) * py - px * (by - ay)) / den
                if u >= -1e-4 and v >= -1e-4 and u + v <= 1.0001 and idt[y, x] < 0: idt[y, x] = t; w1[y, x] = u; w2[y, x] = v


@njit(cache=True)
def _dist_segmenti(P, k, inizio, seg, massimo):
    """Distanza in metri dal segmento piu' vicino della stessa pezza."""
    n = len(P); D = np.full(n, massimo, np.float32)
    for i in range(n):
        m = massimo * massimo; px, py, pz = P[i, 0], P[i, 1], P[i, 2]
        for j in range(inizio[k[i]], inizio[k[i] + 1]):
            ax, ay, az, dx, dy, dz, l2 = seg[j, 0], seg[j, 1], seg[j, 2], seg[j, 3], seg[j, 4], seg[j, 5], seg[j, 6]
            t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2; t = 0. if t < 0 else (1. if t > 1 else t); q = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2 + (pz - az - t * dz) ** 2
            if q < m: m = q
        D[i] = math.sqrt(m)
    return D


@njit(cache=True)
def _sali(A, K, k, riga, col, f):
    """Riporta in grande una mappa piccola senza mischiare isole diverse."""
    n = len(k); h, w = K.shape; R = np.empty(n, np.float32)
    for i in range(n):
        y, x = (riga[i] + .5) / f - .5, (col[i] + .5) / f - .5; y0, x0 = int(math.floor(y)), int(math.floor(x)); s = 0.; p = 0.
        for a in range(y0 - 1, y0 + 3):
            for b in range(x0 - 1, x0 + 3):
                if 0 <= a < h and 0 <= b < w and K[a, b] == k[i]: q = max(1e-3, 1.5 - abs(a - y)) * max(1e-3, 1.5 - abs(b - x)); s += q * A[a, b]; p += q
        R[i] = s / p if p > 0 else -1.
    return R


@njit(cache=True)
def _sfuma(A, K, giri):
    h, w = A.shape
    for _ in range(giri):
        B = A.copy()
        for y in range(h):
            for x in range(w):
                if K[y, x] < 0: continue
                s = 0.; p = 0.
                for a in range(max(0, y - 1), min(h, y + 2)):
                    for b in range(max(0, x - 1), min(w, x + 2)):
                        if K[a, b] == K[y, x]: q = 1. / (1 + abs(a - y) + abs(b - x)); s += q * B[a, b]; p += q
                A[y, x] = s / p
    return A


def _spigoli(V, T, k_tri, n_pezze, gradi=28):
    """Segmenti vivi per pezza: (convessi, concavi). V vertici (angoli separati), T triangoli, k_tri pezza di ogni triangolo."""
    q = np.round(V * 2e4).astype(np.int64); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1); t = inv[T]; a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; n = np.cross(b - a, c - a); l = np.linalg.norm(n, axis=1); ok = l > 1e-14; n[ok] /= l[ok, None]
    E = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); F = np.tile(np.arange(len(T)), 3); O = np.concatenate([T[:, 2], T[:, 0], T[:, 1]]); G = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); vivo = ok[F] & (E[:, 0] != E[:, 1]); E, F, O, G = E[vivo], F[vivo], O[vivo], G[vivo]
    K = np.sort(E, 1); ch = K[:, 0] * (inv.max() + 1) + K[:, 1]; o = np.argsort(ch, kind='stable'); ch, F, O, G = ch[o], F[o], O[o], G[o]; pr = np.flatnonzero(ch[1:] == ch[:-1]); i, j = pr, pr + 1
    cosg = np.sum(n[F[i]] * n[F[j]], 1); s = cosg < math.cos(math.radians(gradi)); i, j = i[s], j[s]; conv = np.sum((V[O[j]] - V[G[i, 0]]) * n[F[i]], 1) < 0; R = []
    for m in (conv, ~conv):
        x = np.concatenate([i[m], j[m]]); A, B = V[G[x, 0]], V[G[x, 1]]; kk = k_tri[F[x]]; d = B - A; S = np.c_[A, d, np.maximum(np.sum(d * d, 1), 1e-12)]; oo = np.argsort(kk, kind='stable'); R.append((np.r_[0, np.cumsum(np.bincount(kk, minlength=n_pezze))].astype(np.int64), S[oo].astype(np.float64)))
    return R


class Raggi:
    """Scena di embree: dice se un raggio incontra qualcosa entro una distanza."""
    def __init__(s, V, T):
        from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
        s.sc = rs.EmbreeScene(); s.m = TriangleMesh(s.sc, np.ascontiguousarray(V[T], np.float32))

    def coperto(s, O, D, dist):
        return s.sc.run(np.ascontiguousarray(O, np.float32), np.ascontiguousarray(D, np.float32), dists=np.full(len(O), dist, np.float32), query='OCCLUDED') >= 0


def base_locale(N):
    a = np.where(np.abs(N[:, 2:]) < .9, np.array([[0, 0, 1.]]), np.array([[1., 0, 0]])); t = np.cross(a, N); t /= np.linalg.norm(t, axis=1, keepdims=True); return t, np.cross(N, t)


class Atlante:
    """pezze -> posizioni nell'atlante e dati per pixel. ss: pixel di lavoro per pixel finale (per lato)."""
    def __init__(s, pezze, lato=1024, ss=2, margine=3, suolo=True, muro=False, raggi=40, ao_max=.4, seme=1, ostacoli=(), senza_ombra=()):
        s.pezze, s.lato, s.ss = pezze, lato, ss; L = s.L = lato * ss; prima = {}; s.rapp = []
        for i, p in enumerate(pezze):
            if p.copia is None: s.rapp.append(i)
            elif p.copia not in prima: prima[p.copia] = i; s.rapp.append(i)
            else: s.rapp.append(prima[p.copia])
        uni = sorted(set(s.rapp)); lo = np.array([pezze[i].U.min(0) for i in uni]); hi = np.array([pezze[i].U.max(0) for i in uni]); pesi = np.array([pezze[i].peso for i in uni], float)
        s.scala, pos = disponi(np.maximum(hi - lo, 1e-5), pesi, lato, margine); s.uni = uni; s.px_m = s.scala * pesi * ss; posto = {}
        for j, i in enumerate(uni): posto[i] = (lo[j], hi[j], s.scala * pesi[j], pos[j])
        s.UV = []   # uv finali 0..1, v in alto
        for i, p in enumerate(pezze):
            l, h, k, (x, y, g) = posto[s.rapp[i]]; u = (p.U - l) * k; u = u if not g else np.stack([(h[1] - l[1]) * k - u[:, 1], u[:, 0]], 1); s.UV.append((u + margine + [x, y]) / lato)
        s.girata = np.array([pos[j][2] for j in range(len(uni))])
        XY, T, K, V, NN, UU, b = [], [], [], [], [], [], 0
        for j, i in enumerate(uni): p = pezze[i]; q = s.UV[i] * L; XY.append(np.stack([q[:, 0], L - q[:, 1]], 1)); T.append(p.T + b); K += [j] * len(p.T); V.append(p.P); NN.append(p.N); UU.append(p.U); b += len(p.P)
        XY, T, K, V, NN, UU = np.concatenate(XY), np.concatenate(T), np.array(K), np.concatenate(V), np.concatenate(NN), np.concatenate(UU)
        idt = np.full((L, L), -1, np.int32); w1 = np.zeros((L, L), np.float32); w2 = np.zeros((L, L), np.float32); _riempi(XY, T, L, idt, w1, w2)
        s.riga, s.col = np.nonzero(idt >= 0); it = idt[s.riga, s.col]; a, c = w1[s.riga, s.col][:, None], w2[s.riga, s.col][:, None]; t = T[it]; s.k = K[it].astype(np.int32); s.n = len(it)
        m = lambda X: (X[t[:, 0]] * (1 - a - c) + X[t[:, 1]] * a + X[t[:, 2]] * c).astype(np.float32)
        s.P, s.N, s.U = m(V), m(NN), m(UU); s.N /= np.maximum(np.linalg.norm(s.N, axis=1, keepdims=True), 1e-9); s.KK = np.full((L, L), -1, np.int32); s.KK[s.riga, s.col] = s.k
        # spigoli
        tutte = np.concatenate([p.P for p in pezze]); off = np.cumsum([0] + [len(p.P) for p in pezze]); TT = np.concatenate([p.T + off[i] for i, p in enumerate(pezze)]); KT = np.concatenate([np.full(len(p.T), i) for i, p in enumerate(pezze)]); (ic, sc), (iv, sv) = _spigoli(tutte, TT, KT, len(pezze)); rapp = np.array(uni)[s.k]
        s.sp = _dist_segmenti(s.P, rapp, ic, sc, .06); s.cv = _dist_segmenti(s.P, rapp, iv, sv, .06)
        # ombra di contatto su una griglia piu' piccola
        ombra = np.concatenate([p.T + off[i] for i, p in enumerate(pezze) if p.zona not in senza_ombra and p.mat not in senza_ombra] or [np.zeros((1, 3), int)]); f = max(1, L // 512 if L <= 2048 else L // 1024); M = L // f; s.f = f
        A = np.zeros((M, M), np.float32); KP = np.full((M, M), -1, np.int32); rr, cc = s.riga // f, s.col // f; pr = np.full((M, M), -1, np.int64); pr[rr, cc] = np.arange(s.n); y, x = np.nonzero(pr >= 0); i = pr[y, x]; KP[y, x] = s.k[i]; P, N = s.P[i], s.N[i]
        lo, hi = tutte.min(0), tutte.max(0); X, Tx, o = [tutte], [ombra], len(tutte)
        if suolo: X.append(np.array([(lo[0] - 1, lo[1] - 1, lo[2]), (hi[0] + 1, lo[1] - 1, lo[2]), (hi[0] + 1, hi[1] + 1, lo[2]), (lo[0] - 1, hi[1] + 1, lo[2])])); Tx.append(np.array([(0, 1, 2), (0, 2, 3)]) + o); o += 4
        if muro: X.append(np.array([(lo[0] - 1, hi[1], lo[2] - 1), (hi[0] + 1, hi[1], lo[2] - 1), (hi[0] + 1, hi[1], hi[2] + 1), (lo[0] - 1, hi[1], hi[2] + 1)])); Tx.append(np.array([(0, 1, 2), (0, 2, 3)]) + o); o += 4
        for ov, ot in ostacoli: X.append(ov); Tx.append(ot + o); o += len(ov)
        s.raggi = Raggi(np.concatenate(X), np.concatenate(Tx)); rng = np.random.default_rng(seme); t1, t2 = base_locale(N); q = np.zeros(len(P), np.float32); O = P + N * 4e-4; ruota = rng.random((len(P), 2))
        for h in range(raggi):
            u1, u2 = ((h + .5) / raggi + ruota[:, 0]) % 1, (h * .754877666 + ruota[:, 1]) % 1; r = np.sqrt(u1); fi = 2 * math.pi * u2; D = t1 * (r * np.cos(fi))[:, None] + t2 * (r * np.sin(fi))[:, None] + N * np.sqrt(1 - u1)[:, None]; dm = ao_max * (.25 + .75 * ((h * .5698402909) % 1)); q += s.raggi.coperto(O, D, dm)
        A[y, x] = 1 - q / raggi; _sfuma(A, KP, 2); s.ao = np.clip(_sali(A, KP, s.k, s.riga, s.col, f), 0, 1); s.rada = (y, x, i, KP)

    def rado(s, fn, scelti=None, giri=1):
        """Calcola fn(P, N) su una griglia rada (solo le pezze scelte) e la riporta su tutti i pixel senza mischiare le isole."""
        y, x, i, KP = s.rada; m = np.ones(len(i), bool) if scelti is None else np.isin(s.k[i], scelti); A = np.zeros(KP.shape, np.float32); A[y[m], x[m]] = fn(s.P[i[m]], s.N[i[m]]); _sfuma(A, KP, giri); return np.maximum(_sali(A, KP, s.k, s.riga, s.col, s.f), 0)

    def griglia(s, a, fuori=0.):
        """Da valori per pixel coperto a immagine."""
        G = np.full((s.L, s.L) + a.shape[1:], fuori, np.float32); G[s.riga, s.col] = a; return G

    def campo(s, f):
        """Array per pixel con il valore di una caratteristica della pezza: campo(lambda p: p.caso)."""
        return np.array([f(s.pezze[i]) for i in s.uni])[s.k]
