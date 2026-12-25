# mattoni di geometria: superfici a griglia, profili spazzati, pilastri, archi, costoloni, sassi, radici. Tutto in metri, y in su.
from utili import *
ONDA = [Onde(3, 40, (.7, 3.2)), Onde(4, 40, (.7, 3.2)), Onde(5, 40, (.7, 3.2))]
def storta(P, a=.011): return P + np.stack([o(P) for o in ONDA], -1) * a   # la pietra vera non e' mai dritta: uguale in tutti i pezzi, quindi niente fessure
class Stanza:
    def __init__(s, nome): s.nome = nome; s.p = []; s.maschere = []; s.candele = []; s.freddi = []; s.bracieri = []
    def metti(s, P, T, D, mat, L=None, lw=0, lh=0, ang=42, dens=1., guarda=None, fuori=None, stort=.011, tinta=1.):
        P = np.asarray(P, float).reshape(-1, 3); T = np.asarray(T, int).reshape(-1, 3); D = np.asarray(D, float).reshape(-1, 2); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); T, n, m = T[ar > 1e-9], n[ar > 1e-9], ((a + b + c) / 3)[ar > 1e-9]
        if guarda is not None: v = ((np.asarray(guarda) - m) * n).sum(1).sum(); T = T if v > 0 else T[:, ::-1]
        if fuori is not None: v = ((m - np.asarray(fuori)) * n).sum(1).sum(); T = T if v > 0 else T[:, ::-1]
        s.p.append(dict(P=storta(P, stort) if stort else P, T=T, D=D, mat=mat, L=None if L is None else np.asarray(L, float).reshape(-1, 2), lw=lw * dens, lh=lh * dens, ang=ang, tinta=tinta)); return s.p[-1]
def griglia(P, D=None, chiusa=False):   # P (nu, nv, 3): triangoli, misure lungo i due versi
    nu, nv = P.shape[:2]; i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); k = (i * nv + j).ravel(); T = np.concatenate([np.c_[k, k + nv, k + 1], np.c_[k + 1, k + nv, k + nv + 1]]); du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).max(1))]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).max(0))]; U, V = np.meshgrid(du, dv, indexing='ij'); L = np.stack([U / max(du[-1], 1e-6), V / max(dv[-1], 1e-6)], -1)
    return T, (np.stack([U, V], -1) if D is None else D), L, du[-1], dv[-1]
def pelle(st, P, mat, D=None, luce=True, **k): T, D, L, lw, lh = griglia(P, D); return st.metti(P, T, D, mat, L if luce else None, lw, lh, **k)
# --- archi a sesto acuto ---
class Arco:
    def __init__(s, a, hi, ha): s.a, s.hi, s.ha = a, hi, ha; r = ha - hi; s.R = (r * r + a * a) / (2 * a); s.th = np.arctan2(r, s.R - a)
    def x(s, y): y = np.asarray(y, float); q = np.clip(y - s.hi, 0, None); return np.where(y <= s.hi, s.a, np.clip(np.sqrt(np.clip(s.R ** 2 - q * q, 0, None)) - (s.R - s.a), 0, None)) * (y < s.ha - 1e-6)
    def largo(s, m):   # lo stesso arco tenuto piu' in fuori di m: il foro nel muro, che resta nascosto sotto la modanatura
        q = Arco(s.a, s.hi, s.ha); c = s.R - s.a; q.a = s.a + m; q.R = s.R + m; q.ha = s.hi + float(np.sqrt(q.R ** 2 - c * c)); q.th = np.arctan2(q.ha - s.hi, c); return q
    def righe(s, nj=3, na=8): return np.r_[np.linspace(0, s.hi, nj)[:-1], s.hi + s.R * np.sin(np.linspace(0, s.th, na))]
    def curva(s, nj=3, na=8, y0=0): y = np.r_[np.linspace(y0, s.hi, nj)[:-1], s.hi + s.R * np.sin(np.linspace(0, s.th, na))]; x = np.r_[np.full(nj - 1, s.a), s.R * np.cos(np.linspace(0, s.th, na)) - (s.R - s.a)]; x[-1] = 0; return np.r_[np.c_[-x, y], np.c_[x, y][::-1][1:]]
MODANO = [(0, -.10), (0, .035), (.045, .078), (.095, .030), (.115, .090), (.170, .112), (.225, .070), (.30, .015), (.30, 0)]
def spazza2(M, curva, prof, st, mat=2, y0=None, **k):   # un profilo (lontano dall'arco nel piano, sporgenza) lungo una curva nel piano del muro
    c = np.asarray(curva, float); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.c_[-t[:, 1], t[:, 0]]; m = c.mean(0); n = n * np.where(((c - m) * n).sum(1, keepdims=True).sum() > 0, 1, -1); pr = np.asarray(prof); s = c[:, None, 0] + n[:, None, 0] * pr[None, :, 0]; y = c[:, None, 1] + n[:, None, 1] * pr[None, :, 0]; y = np.maximum(y, c[:, 1].min()); d = np.broadcast_to(pr[None, :, 1], s.shape); return pelle(st, M(s, y, d), mat, **k)
def muro_dritto(o, e, n): o, e, n = np.array(o, float), np.array(e, float), np.array(n, float); return lambda s, y, d: o + np.asarray(s)[..., None] * e + np.asarray(d)[..., None] * n + np.asarray(y)[..., None] * np.array([0, 1., 0])
def muro_tondo(cx, cz, R, y0, a0): return lambda s, y, d: np.stack([cx + np.sin(a0 + np.asarray(s) / R) * (R - np.asarray(d)), y0 + np.asarray(y), cz + np.cos(a0 + np.asarray(s) / R) * (R - np.asarray(d))], -1)
def campata(st, M, W, H, arco, prof=.35, dentro=True, vano=0., mod=MODANO, ds=0., curvo=0., nk=4, dens=1., mat=0, vista=None):
    # un pezzo di muro largo W, alto H, con l'arco: cieco (dentro) o passante; vano = quanto rientra la nicchia tonda
    foro = arco.largo(.035) if mod is not None else arco; ys = np.r_[foro.righe(3, 8), np.linspace(foro.ha, H, max(2, int((H - foro.ha) / .8) + 2))[1:]]; xo = foro.x(ys); g = vista if vista is not None else M(np.array(0.), np.array(H * .5), np.array(3.))
    for lato in (-1, 1): k = np.linspace(0, 1, nk); s = lato * (xo[:, None] + (W / 2 - xo[:, None]) * k[None]); Y = np.repeat(ys[:, None], nk, 1); pelle(st, M(s, Y, np.zeros_like(s)), mat, np.stack([s + ds, Y], -1), guarda=g, dens=dens)
    c = arco.curva(3, 8); dd = np.linspace(-.02, -prof, 3); cm = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; pelle(st, M(np.repeat(c[:, None, 0], 3, 1), np.repeat(c[:, None, 1], 3, 1), np.repeat(dd[None], len(c), 0)), 2, np.stack([np.repeat(cm[:, None], 3, 1), np.repeat(dd[None], len(c), 0)], -1), guarda=M(np.array(0.), np.array(arco.hi), np.array(-prof / 2)), dens=dens)
    if dentro: yb = arco.righe(3, 8); xb = np.maximum(arco.x(yb), 1e-3); k = np.linspace(-1, 1, 7 if vano else 5); s = xb[:, None] * k[None]; Y = np.repeat(yb[:, None], len(k), 1); d = -prof - vano * np.sqrt(np.clip(1 - k[None] ** 2, 0, 1)) * (xb / arco.a)[:, None]; pelle(st, M(s, Y, np.broadcast_to(d, s.shape)), mat, np.stack([s + ds + .7, Y], -1), guarda=g, dens=dens)
    if mod is not None: spazza2(M, c, mod, st, 2, guarda=g, dens=dens)
def fascia(st, M, s0, s1, prof, n=2, mat=2, dens=1., **k):   # zoccoli e cornici: profilo (sporgenza, altezza) lungo il muro
    pr = np.asarray(prof); s = np.linspace(s0, s1, n); S_ = np.repeat(s[:, None], len(pr), 1); g = M(np.array((s0 + s1) / 2), np.array(pr[:, 1].mean() + .8), np.array(3.)); return pelle(st, M(S_, np.repeat(pr[None, :, 1], n, 0), np.repeat(pr[None, :, 0], n, 0)), mat, guarda=g, dens=dens, **k)
ZOCCOLO = lambda h, d, f=.5: [(d, -.05), (d, h - .13), (d + .035, h - .10), (d + .05, h - .06), (d + .035, h - .02), (d, h), (-f, h)]
CORNICE = lambda y, d=.16: [(0, y - .20), (.03, y - .18), (.06, y - .10), (d * .75, y - .06), (d, y - .02), (d, y + .05), (d * .6, y + .09), (0, y + .10)]
# --- pilastri a fascio ---
def pilastro(st, x, z, y0, y1, R, lobi=8, seg=40, giro=0., arco=None, base=1., cap=1., dens=1., amp=.17, rotto=None, righe=5):
    b = .62 * base; c = .78 * cap; a = np.linspace(0, 2 * np.pi, seg + 1) if arco is None else np.linspace(arco[0], arco[1], seg + 1); H = y1 - y0
    pr = [(0, 1.62, 0), (.17 * base, 1.62, 0), (.21 * base, 1.42, 0), (.31 * base, 1.45, 0), (.39 * base, 1.22, .3), (.50 * base, 1.27, .5), (b, 1.0, 1)] + [(b + (H - b - c) * t, 1.0, 1) for t in np.linspace(0, 1, max(3, righe - 2))[1:-1]] + [(H - c, 1.0, 1), (H - c + .05, 1.18, .5), (H - c + .10, 1.03, 1), (H - c * .62, 1.14, 1.6), (H - c * .30, 1.50, 2.2), (H - c * .21, 1.43, 1.1), (H - c * .20, 1.68, 0), (H, 1.70, 0)]
    pr = np.array(pr); th = a[None] - giro; lob = np.abs(np.cos(th * lobi / 2)) ** .75; r = R * pr[:, 1:2] * (1 + amp * pr[:, 2:3] * (lob - .62)); yy = np.repeat(pr[:, :1], len(a), 1) + y0
    q = (pr[:, 2] == 0) & (pr[:, 1] > 1.5); ott = np.cos(np.pi / 8) / np.cos((th + np.pi / 8) % (np.pi / 4) - np.pi / 8); r[q] = R * pr[q, 1:2] * np.repeat(ott, q.sum(), 0) * .98
    if rotto is not None: ta = rotto + .35 * np.sin(a * 2 + 1.) + .16 * np.sin(a * 5 + 2.) + .10 * np.sin(a * 11); m = yy - y0 > ta; yy = np.where(m, y0 + ta, yy); r = np.where(m, r * np.clip(1 - ((pr[:, :1] - ta) * .55), .0, 1), r); yy = np.where(m, yy + (1 - r / R / 1.2) * .12 * np.sin(a * 3 + r * 9), yy)
    P = np.stack([x + np.sin(a)[None] * r, yy, z + np.cos(a)[None] * r], -1).transpose(1, 0, 2)[::-1]; D = np.stack([np.repeat((a[::-1] * R)[:, None], len(pr), 1), yy.T[::-1]], -1); return pelle(st, P, 2, D, fuori=(x, (y0 + y1) / 2, z), dens=dens, ang=38)
# --- costoloni: un profilo lungo una linea nello spazio; 'giu' punta dentro la stanza ---
COSTOLA = [(-.17, -.06), (-.165, .06), (-.105, .10), (-.075, .18), (0, .285), (.075, .18), (.105, .10), (.165, .06), (.17, -.06)]
def costolone(st, C, giu, k=1., prof=COSTOLA, mat=2, dens=.8, luce=True, ang=42):
    C = np.asarray(C, float); g = np.broadcast_to(np.asarray(giu, float), C.shape).copy(); t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); g -= t * (g * t).sum(1, keepdims=True); g /= np.linalg.norm(g, axis=1, keepdims=True); b = np.cross(t, g); pr = np.asarray(prof) * k; P = C[:, None] + b[:, None] * pr[None, :, :1] + g[:, None] * pr[None, :, 1:]; T, D, L, lw, lh = griglia(P); n = np.cross(P[1, 1] - P[0, 1], P[0, 2] - P[0, 1]); m = P.reshape(-1, 3)
    i = len(pr) // 2; f = np.cross(P[1, i] - P[0, i], P[0, i + 1] - P[0, i]) @ (g[0] + b[0] * .6 * (1 if pr[i + 1, 0] > 0 else -1)); T = T if f > 0 else T[:, ::-1]; return st.metti(P, T, D, mat, L if luce else None, lw, lh, dens=dens, ang=ang)
def tubo(st, C, r, mat=6, seg=6, seme=0, luce=False, tinta=1.):   # radici, catene, fusti: tondo che cambia grossezza
    C = np.asarray(C, float); r = np.broadcast_to(np.asarray(r, float), (len(C),)); t = np.gradient(C, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); u = np.cross(t, [.31, .11, .94]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(t, u); a = np.linspace(0, 2 * np.pi, seg + 1); bz = 1 + .22 * np.sin(a[None] * 3 + seme + np.arange(len(C))[:, None] * .35); bz[:, -1] = bz[:, 0]; P = C[:, None] + (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]) * (r[:, None] * bz)[..., None]; T, D, L, lw, lh = griglia(P); m = C[len(C) // 2]; n0 = np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0]) @ (P[0, 0] - C[0]); T = T if n0 > 0 else T[:, ::-1]; return st.metti(P, T, D, mat, stort=0, ang=70, tinta=tinta)
def radice(st, p, v, lung, r0, seme, giu=.5, passo=.22, mosso=.55, rami=2, pav=None, seg=6, liv=0, tiene=None):
    r = np.random.default_rng(seme); n = max(4, int(lung / passo)); p = np.array(p, float); v = np.array(v, float); v /= np.linalg.norm(v); C = [p.copy()]; w = r.standard_normal(3) * .3
    for i in range(n):
        w = w * .82 + r.standard_normal(3) * .30; v = v + w * mosso * passo + np.array([0, -giu * passo, 0]); v /= np.linalg.norm(v); p = p + v * passo
        if tiene is not None: p = tiene(p)
        if pav is not None and p[1] < pav + .02: p[1] = pav + .02 + .015 * r.random(); v[1] = abs(v[1]) * .1
        C.append(p.copy())
    C = np.array(C)
    for _ in range(3): C[1:-1] = (C[:-2] + C[1:-1] * 2 + C[2:]) / 4
    t = np.linspace(0, 1, len(C)); rr = r0 * (1 - t) ** .75 + .006; tubo(st, C, rr, 6, seg if r0 > .03 else 4, seme)
    if liv < 2:
        for k in range(rami): i = int(r.integers(len(C) // 5, max(len(C) // 5 + 1, len(C) - 3))); d = C[i + 1] - C[i]; d = d / np.linalg.norm(d) + r.standard_normal(3) * .75; radice(st, C[i], d, lung * r.uniform(.3, .6) * (1 - t[i] * .5), rr[i] * r.uniform(.45, .7), seme * 7 + k + 1, giu, passo, mosso * 1.1, max(0, rami - 1), pav, max(4, seg - 1), liv + 1, tiene)
# --- sassi squadrati e scheggiati ---
def _ico():
    f = (1 + 5 ** .5) / 2; V = np.array([[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]], float); F = np.array([[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
    for _ in range(1):
        e = {}; V = list(V); N_ = []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in e: e[k] = len(V); V.append((V[a] + V[b]) / 2)
            return e[k]
        for a, b, c in F: x, y, z = m(a, b), m(b, c), m(c, a); N_ += [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]
        V, F = np.array(V), np.array(N_)
    return V / np.linalg.norm(V, axis=1, keepdims=True), F
ICO = _ico()
def sasso(st, p, dim, seme, mat=2, giro=None, schegge=4, luce=False):
    r = np.random.default_rng(seme); V, F = ICO; q = V * 1.9; dim = np.asarray(dim, float); pi = [(np.eye(3)[i] * s, 1.) for i in range(3) for s in (-1, 1)] + [((lambda n: n / np.linalg.norm(n))(r.standard_normal(3)), r.uniform(.80, 1.25)) for _ in range(schegge)]
    for _ in range(3):
        for n, d in pi: q = q - n * np.maximum(0, q @ n - d)[:, None]
    q = q * dim / 2; a = r.uniform(0, 6.283) if giro is None else giro; t = r.uniform(-.35, .35, 2) if giro is None else (0, 0); ca, sa = np.cos(a), np.sin(a); q = q @ np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]).T; c, s = np.cos(t[0]), np.sin(t[0]); q = q @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T; c, s = np.cos(t[1]), np.sin(t[1]); q = q @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
    n = np.abs(V); D = np.where((n[:, 1:2] > .6), q[:, [0, 2]], np.where(n[:, 0:1] > .6, q[:, [2, 1]], q[:, [0, 1]])) + r.uniform(0, 2, 2); return st.metti(q + np.asarray(p, float), F, D, mat, stort=0, ang=30, fuori=np.asarray(p, float))
