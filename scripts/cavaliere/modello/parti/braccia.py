# braccia.py: braccia armate e manopole a clessidra dell'Ultimo Cero. Si modella la sinistra; la destra si specchia dove è uguale.
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import math, json, numpy as np, lamiera as L, tela, ferramenta as FE, misure as M, scheletro as SC, parti_io as IO
from lamiera import rad, liscio, campana, spigolo, curva, nz
S = SC.costruisci(); DITA = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'); J = lambda n: SC.g2b(S['P'][n]); A3 = lambda n, k: SC.g2b(S['R'][n][:, k])
gr = lambda u, v: np.meshgrid(u, v)
COL = lambda d: [J(f'LeftHand{d}{k}') for k in (1, 2, 3)] + [SC.g2b(S['J'][f'finger{DITA.index(d) + 1}-3.L____tail'])]

# ------------------------------------------------------------------ guanto: la mano vera, ingrossata, in una superficie sola
def _vicini(F, n):
    E = np.concatenate([np.stack([F[:, a], F[:, (a + 1) % F.shape[1]]], 1) for a in range(F.shape[1])]); E = np.r_[E, E[:, ::-1]]; g = np.bincount(E[:, 0], minlength=n).clip(1); return lambda X: np.stack([np.bincount(E[:, 0], X[E[:, 1], k], n) for k in range(X.shape[1])], 1) / g[:, None]
_G = None
def guanto(tri=1530):
    global _G
    if _G is not None: return _G
    d = L.corpo(); W = {k: d['W'][k] for k in d['W'] if k.startswith('LeftHand') or k in ('LeftForeArm',)}; a = M.AV; t = (d['V'] - a.A) @ a.a; som = sum(W.values()); ok = (som > .5) & (t > a.L - .026); F = d['Fc']; F = F[ok[F].all(1)]; u = np.unique(F); m = -np.ones(len(d['V']), int); m[u] = np.arange(len(u)); F = m[F]; V = d['V'][u].copy(); W = {k: w[u] for k, w in W.items()}; n = len(V); med = _vicini(F, n)
    ter = sum(W[f'LeftHand{x}3'] for x in DITA); dit = sum(W[f'LeftHand{x}{k}'] for x in DITA for k in (1, 2, 3)); bordo = t[u] < a.L - .020
    for i in range(14):                                          # via unghie e pieghe della pelle (Taubin: liscia senza rimpicciolire)
        k = np.where(ter > .3, .65, np.where(dit > .3, .40, .25))[:, None]; V = V + k * (med(V) - V); V = V - k * 1.03 * (med(V) - V)
    def norm(V): T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); q = V[T]; x = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); o = np.zeros_like(V); [np.add.at(o, T[:, k], x) for k in range(3)]; return nz(o)
    N = norm(V)
    for _ in range(3): N = nz(.5 * N + .5 * med(N))
    V = V + N * .0018
    for x in DITA:                                               # dita un po' più piene in punta: un dito guantato non si assottiglia
        P = COL(x); w = sum(W[f'LeftHand{x}{k}'] for k in (1, 2, 3)); rm = dict(Thumb=.0100, Index=.0093, Middle=.0096, Ring=.0092, Pinky=.0083)[x]
        for k in range(3):
            A, B = P[k], P[k + 1]; ax = B - A; h = ((V - A) @ ax) / (ax @ ax); wk = W[f'LeftHand{x}{k + 1}'] * liscio(h, -.2, .15) * liscio(h, 1.02, .80); q = V - A - np.clip(h, 0, 1)[:, None] * ax; r = np.linalg.norm(q, axis=1); r2 = np.maximum(r, r + .75 * (rm - r)); V = V + q / np.maximum(r, 1e-6)[:, None] * ((r2 - r) * wk)[:, None]
    for i in range(3): k = np.where(dit > .3, .35, .15)[:, None]; V = V + k * (med(V) - V); V = V - k * 1.02 * (med(V) - V)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); p = L.da_maglia(V, T, 'cuoio', 'bra_guanto', facce=tri)
    from scipy.spatial import cKDTree
    dd, i = cKDTree(V).query(p.V, k=5); w = 1 / (dd + 2e-4); w /= w.sum(1, keepdims=True); p.pesi(**{k: (x[i] * w).sum(1) for k, x in W.items()}); s = sum(p.W.values()); p.W = {k: x / s for k, x in p.W.items()}; p.angolo = 180; p.densita = 1.4; _G = p; return p

# ------------------------------------------------------------------ attrezzi leggeri (pochi triangoli)
def foglia(P, sp=.0012, fuori=None, mat='acciaio', nome='', lati=('giu', 'su', 'sx', 'dx'), dentro=0):
    """lamina con la faccia esterna e il taglio visibile (un giro solo): scaglie delle dita, lame corte. lati: quali bordi hanno il taglio (riga 0 = giu)"""
    P = np.asarray(P, float); nv, nu = P.shape[:2]; N = L.normali_griglia(P); M_ = L.metri_griglia(P); c = np.asarray(fuori(P) if callable(fuori) else fuori, float); inv = ((P - c) * N).sum() < 0; N = -N if inv else N; V = [P.reshape(-1, 3)]; F, UV, ti = [], [], []; I = np.arange(nv * nu).reshape(nv, nu); m = M_.reshape(-1, 2)
    def q(f, u, t): f, u = (f[::-1], u[::-1]) if inv else (f, u); F.append(tuple(f)); UV.extend(u); ti.append(t)
    for i in range(nv - 1):
        for k in range(nu - 1): f = [I[i, k], I[i, k + 1], I[i + 1, k + 1], I[i + 1, k]]; q(f, [m[x] for x in f], 0)
    giro = [(I[0, k], I[0, k + 1], 'giu') for k in range(nu - 1)] + [(I[i, -1], I[i + 1, -1], 'dx') for i in range(nv - 1)] + [(I[-1, k + 1], I[-1, k], 'su') for k in range(nu - 2, -1, -1)] + [(I[i + 1, 0], I[i, 0], 'sx') for i in range(nv - 2, -1, -1)]; mc = m.mean(0); mp = {}; b = nv * nu; Q = []
    for x, y, l in giro:
        if l not in lati: continue
        for z in (x, y):
            if z not in mp: mp[z] = b + len(Q); Q.append(P.reshape(-1, 3)[z] - N.reshape(-1, 3)[z] * sp)
        est = lambda z: m[z] + nz(m[z] - mc) * sp; q([x, mp[x], mp[y], y], [m[x], est(x), est(y), m[y]], 1)
    if dentro:                                                    # le ultime file si vedono anche da sotto quando il dito si piega
        for i in range(nv - 1 - dentro, nv - 1):
            for k in range(nu - 1):
                f = [I[i, k], I[i + 1, k], I[i + 1, k + 1], I[i, k + 1]]
                for z in f:
                    if z not in mp: mp[z] = b + len(Q); Q.append(P.reshape(-1, 3)[z] - N.reshape(-1, 3)[z] * sp)
                q([mp[z] for z in f], [m[z] for z in f], 2)
    if Q: V.append(np.array(Q))
    pz = L.Pezzo(np.concatenate(V), F, UV, ti, mat, nome); pz.metri, pz.griglia = M_, P; return pz
def togli(p, via):
    """butta le facce per cui via(centro, tipo) è vero (interni e orli che nessuno vede mai)"""
    ini = np.cumsum([0] + [len(f) for f in p.F]); ce = np.array([p.V[list(f)].mean(0) for f in p.F]); k = ~via(ce, p.tipo); idx = np.where(k)[0]; p.UV = np.concatenate([p.UV[ini[i]:ini[i + 1]] for i in idx]); p.F = [p.F[i] for i in idx]; p.tipo, p.mat, p.isola = p.tipo[k], p.mat[k], p.isola[k]
    u = np.unique([x for f in p.F for x in f]); m = -np.ones(len(p.V), int); m[u] = np.arange(len(u)); p.V = p.V[u]; p.F = [tuple(int(m[x]) for x in f) for f in p.F]; p.W = {n: w[u] for n, w in p.W.items()}; return p
def piastra(P, orlo=.003, seg=2, **k): return L.piastra(P, orlo=orlo, seg=seg, **k)
def fascia(C, N, larg, sp=.0028, mat='cuoio', nome=''):
    """cinghia leggera: quattro punti di sezione"""
    C, N = np.asarray(C, float), nz(N); n = len(C); t = nz(np.gradient(C, axis=0)); N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N); w = np.broadcast_to(np.asarray(larg, float), (n,))[:, None] / 2; pr = [(-1, 0), (-.86, sp), (.86, sp), (1, 0)]; V = np.stack([C + b * w * a + N * h for a, h in pr], 1).reshape(-1, 3); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; pl = np.array([-1.3, -.86, .86, 1.3]) * float(np.mean(w)); F, UV = [], []
    for i in range(n - 1):
        for k in range(3): F.append((i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4)); UV += [(pl[k], l[i]), (pl[k + 1], l[i]), (pl[k + 1], l[i + 1]), (pl[k], l[i + 1])]
    for i, r in ((0, 1), (n - 1, 0)): f = [i * 4 + k for k in range(4)]; f = f[::-1] if r else f; F.append(tuple(f)); UV += [(pl[x % 4], l[i] + (-.003 if r else .003) * (0 < x % 4 < 3)) for x in f]
    p = L.Pezzo(V, F, UV, np.zeros(len(F)), mat, nome); q = V[list(p.F[1])]
    if np.cross(q[1] - q[0], q[3] - q[0]) @ N[0] < 0: L._rovescia(p)
    p.angolo = 50; return p
def cinghia(c, t, a0, a1, gioco, larg=.020, nome='cinghia', osso='LeftForeArm', f=.5, raggio=None):
    """cinghia corta tra due angoli (gradi) attorno a un arto, con fibbia, coda e cuciture"""
    C, N = FE.giro(c, t, a0, a1, gioco, 9, raggio); s = fascia(C, N, larg, nome=nome); T = tela.Tela(s, passo=.0005); y1 = s.UV[:, 1].max(); [T.cucitura([(x, .003), (x, y1 - .003)], .0055, .0036, .0005, mat='corda') for x in (-larg / 2 + .0034, larg / 2 - .0034)]; [T.ribattino(0, y, .0030, .0013, mat='ottone') for y in (.007, y1 - .007)]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; at = lambda q: (np.stack([np.interp(q, l, C[:, k]) for k in range(3)], -1), nz(np.stack([np.interp(q, l, N[:, k]) for k in range(3)], -1))); x = f * l[-1]; (p0, p1), (n0, _) = at(np.array([x, x + .003])); Tg = nz(p1 - p0); B = np.cross(Tg, n0); w, h = larg / 2 + .0040, larg * .40; a = np.linspace(0, 2 * np.pi, 10, endpoint=False) + .314; X = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .55 * w; Y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .55 * h
    fb = L.tubo(p0 + B * X[:, None] + Tg * Y[:, None] + n0 * .0040, .0018, 4, chiuso=True, mat='ottone', su=n0); ar = L.tubo(p0 + Tg * np.array([-h, 0, h * 1.12])[:, None] + n0 * np.array([.0052, .0066, .0056])[:, None], [.0015, .0014, .0010], 3, mat='ottone', su=n0, tappi=False); fb = L.unisci([fb, ar], nome + '_fibbia'); fb.angolo = 60
    u = np.linspace(x - .004, min(x + .036, l[-1] - .001), 5); c2, n2 = at(u); cd = fascia(c2 + n2 * .0036, n2, larg * .92 * np.array([1, 1, 1, .92, .45]), .0024, nome=nome + '_coda'); o = [s, fb, cd]; [q.osso(osso) for q in o]; return o
def asse_arto(a): return lambda P: a.A + a.a * ((P - a.A) @ a.a)[..., None]

# ------------------------------------------------------------------ manopola
o_m, H_m = J('LeftHand'), np.stack([A3('LeftHand', k) for k in range(3)], 1)                       # riferimento della mano: X verso il mignolo, Y verso le dita, Z verso il palmo
def mano(x, y, z): return o_m + np.stack(np.broadcast_arrays(x, y, z), -1) @ H_m.T
def _rag_su(q):
    """raggio del bordo stretto del polsino nella direzione di q, meno mezzo spessore: sotto questo raggio l'orlo non si vede"""
    z = (q - o_m) @ H_m; an = np.arctan2(z[:, 0], -z[:, 2] - .002); return (np.abs(np.sin(an) / .0405) ** 2.25 + np.abs(np.cos(an) / .0330) ** 2.25) ** (-1 / 2.25) - .0006 + .0016 * (np.cos(an) < -.5)
def polsino():
    """clessidra: strozzata sul polso, svasata verso il gomito, con tre nervature che si aprono a ventaglio"""
    nu = 24; th, v = gr(np.arange(nu) / nu * 2 * np.pi, np.array([0, .10, .26, .44, .62, .80, 1.])); c, s = np.cos(th), np.sin(th); y0 = -.079 - .010 * np.exp(-(np.abs(np.arctan2(s, c)) / rad(34)) ** 1.4) + .017 * campana(np.arctan2(s, -c), 0, rad(60)); y1 = .013
    y = y0 + (y1 - y0) * v; k = np.clip(-y / .080, 0, 1.2); a = .0375 + .0265 * k ** 1.55 + .003 * liscio(y, .0, .013); b = .0310 + .0275 * k ** 1.55 + .002 * liscio(y, .0, .013); e = 2.25; r = (np.abs(s / a) ** e + np.abs(c / b) ** e) ** (-1 / e)
    ang = np.arctan2(s, c); r = r + .0034 * k ** .9 * np.where(np.abs(ang) < rad(7.6), 1., 0) + .0010 * k ** 1.3 * np.cos(6 * ang) * liscio(np.abs(ang), rad(118), rad(80)) + .0016 * liscio(c, -.2, -.8)
    dy = np.where(y < 0, y, 0); P = mano(r * s, y, -r * c - .002) + (nz(M.AV.a) - H_m[:, 1]) * dy[..., None]; p = piastra(P, orlo=dict(giu=.0032, su=.0), chiuso_u=True, interno=.8, fuori=lambda P: o_m + H_m[:, 1] * ((P - o_m) @ H_m[:, 1])[..., None], nome='bra_polsino'); n_ = c.shape; su = lambda q: (q - o_m) @ H_m[:, 1]; prf = .0128; togli(p, lambda q, t: (t == 2) & (su(q) > -.040) | (t == 1) & (su(q) > -.02) & (np.linalg.norm((q - o_m) @ H_m[:, [0, 2]], axis=1) < np.interp(0, [0, 1], [.0, .0]) + _rag_su(q))); p.angolo = 40; p.densita = 1.25; return p.osso('LeftHand')
KX = np.array([-.0285, -.0005, .0215, .0425]); KY = np.array([.1105, .1125, .1065, .0965])                 # nocche (giunti delle prime falangi) nel riferimento della mano
_DZ = None
def dorsale(x, y):
    """altezza del dorso del guanto sopra il piano della mano (metri, positiva in fuori), lisciata"""
    global _DZ
    if _DZ is None:
        from raggi import Raggi
        from scipy.ndimage import gaussian_filter
        from scipy.interpolate import RegularGridInterpolator
        g = guanto(); al = Raggi(g.V, np.array(g.F)); xs, ys = np.linspace(-.05, .064, 58), np.linspace(-.006, .125, 56); X, Y = np.meshgrid(xs, ys, indexing='ij'); d = al.distanza(mano(X, Y, .012).reshape(-1, 3), np.tile(-H_m[:, 2], (X.size, 1)), .06).reshape(X.shape) - .012; d[~np.isfinite(d)] = np.nan
        for j in range(len(ys)): c = d[:, j]; k = np.where(np.isfinite(c) & (xs > np.interp(ys[j], [0, .03, .06, .12], [-.026, -.030, -.036, -.040])) & (xs < np.interp(ys[j], [0, .03, .06, .095, .12], [.026, .034, .040, .049, .052])))[0]; d[:, j] = np.interp(xs, xs[k], c[k])
        _DZ = RegularGridInterpolator((xs, ys), gaussian_filter(d, (2.2, 2.5), mode='nearest'), bounds_error=False, fill_value=None)
    return _DZ(np.stack([np.clip(x, -.05, .064), np.clip(y, -.006, .125)], -1))
def _colonne():
    m = (KX[1:] + KX[:-1]) / 2; q = np.sort(np.r_[KX, KX - .0052, KX + .0052, m]); return q
def dorso():
    """piastra del dorso: dal polso alle nocche, piegata sui fianchi, con quattro rilievi sulle nocche e gole tra i metacarpi"""
    q = _colonne(); vs = np.array([0, .16, .40, .64, .82, .93, 1.]); f = np.radians([90, 78, 60]); wi, we = np.interp(vs, [0, .3, .65, 1], [.0315, .0335, .0385, .0425]), np.interp(vs, [0, .3, .65, 1], [.0325, .0390, .0490, .0545]); P = []
    fr = lambda x: np.interp(x, np.r_[-.046, KX, .058], np.r_[KY[0] - .014, KY, KY[3] - .012]) + .0030 - .0055 * (1 - sum(np.exp(-((x - k) / .0085) ** 2) for k in KX)).clip(0, 1)
    for v, a, b in zip(vs, wi, we):
        sc = np.where(q < 0, (a - .0062) / (.0425 - .0062), (b - .0062) / (.0545 - .0062)); x = np.r_[-a * np.sin(f), q * sc, b * np.sin(f[::-1])]; dr = np.r_[np.interp(v, [0, .3, .75, 1], [.010, .0045, .0055, .0115]) * (1 - np.cos(f)) ** 1.5, 0 * q, .0175 * (1 - np.cos(f[::-1])) ** 1.5]; xk = np.r_[-.0425 * np.sin(f), q, .0545 * np.sin(f[::-1])]; y = -.004 + (fr(xk) + .004) * v; h = dorsale(np.clip(x, -a + .006, b - .007), y) + .0040 + .0016 * (1 - v)
        kn = sum(np.exp(-((xk - k) / .0070) ** 2) for k in KX); h = h + .0030 * liscio(v, .55, .95) * kn - .0012 * liscio(v, .2, .7) * (1 - kn).clip(0, 1); P.append(mano(x, y, -h + dr))
    p = foglia(np.array(P), .0020, fuori=lambda P: mano(0, .05, .03), nome='bra_dorso', lati=('su', 'sx', 'dx')); p.angolo = 50; p.densita = 1.4; return p.osso('LeftHand')
def nocche():
    """quattro nocche d'ottone, piramidi basse e smussate ribattute sui rilievi della piastra (seguono il suo piano)"""
    o = []
    for x, yk, d in zip(KX, KY, DITA[1:]):
        y = yk - .0062; r = .0078 if d != 'Pinky' else .0069; a = np.arange(8) / 8 * 2 * np.pi; an = []; la = np.where(np.arange(8) % 2 == 0, 1., .93)
        for k, h in ((1.0, .0048), (.93, .0068), (.45, .0092), (.16, .0097)): X, Y = x + r * k * la * np.cos(a), y + r * k * la * np.sin(a) * 1.12; an.append(mano(X, Y, -(dorsale(X, Y) * .5 + .5 * dorsale(np.array([x]), np.array([y]))) - h))
        V = np.concatenate(an); F, UV = [], []
        for i in range(3):
            for k in range(8): k2 = (k + 1) % 8; F.append((i * 8 + k, i * 8 + k2, i * 8 + 8 + k2, i * 8 + 8 + k)); UV += [(k * .006, i * .005), (k * .006 + .006, i * .005), (k * .006 + .006, i * .005 + .005), (k * .006, i * .005 + .005)]
        F.append(tuple(range(24, 32))); UV += [(.055 + .002 * math.cos(q), .002 * math.sin(q)) for q in a]; p = L.Pezzo(V, F, UV, np.zeros(len(F)), 'ottone', 'bra_nocca_' + d); q = V[list(F[-1])]
        if np.cross(q[1] - q[0], q[2] - q[0]) @ (-H_m[:, 2]) < 0: L._rovescia(p)
        p.angolo = 30; o.append(p.osso('LeftHand'))
    return o
def scaglie(g):
    """scaglie rigide sul dorso di ogni falange: quella verso il polso copre la successiva"""
    from raggi import Raggi
    T = np.array([(f[0], f[1], f[2]) for f in g.F]); al = Raggi(g.V, T); o = []
    piano = {d: [(1, -.10, .60), (1, .42, 1.16), (2, -.06, 1.15), (3, -.06, .96)] for d in DITA[1:]}; piano['Thumb'] = [(1, .06, 1.12), (2, -.04, .62), (2, .46, 1.12), (3, -.02, .96)]
    for d in DITA:
        P = COL(d)
        for i, (k, t0, t1) in enumerate(piano[d]):
            A, B = P[k - 1], P[k]; n = f'LeftHand{d}{k}'; X, Z = A3(n, 0), A3(n, 2); ax = B - A; le = np.linalg.norm(ax); ax = ax / le; Z = nz(Z - ax * (Z @ ax)); X = nz(np.cross(ax, Z)); la = 1. if (d, k) != ('Thumb', 1) else .80; u = np.array([-1, -.72, -.36, 0, .36, .72, 1]); fin = k == 3; vs = np.array([0, .5, 1.]); th = u * rad(88) * la; R = np.zeros((len(vs), 7)); tt = t0 + (t1 - t0) * vs
            for j, t in enumerate(tt):
                q = np.clip(t, .02, .97 if not fin else .90); c = A + ax * le * q; r = al.distanza(np.tile(c, (7, 1)), np.cos(th)[:, None] * -Z + np.sin(th)[:, None] * X, .03); rm = np.nanmedian(np.where(np.isfinite(r), r, np.nan)); R[j] = np.clip(np.where(np.isfinite(r), r, rm), .8 * rm, 1.22 * rm)
            R = np.maximum(R, .5 * R + .5 * R.mean(0)); R = np.maximum(R, .5 * (R + R[:, ::-1])); R = np.maximum(R, .5 * R + .25 * (np.roll(R, 1, 1) + np.roll(R, -1, 1))) if not fin else R; 
            if (d, k) == ('Thumb', 1): UU, VV_ = np.meshgrid(u, vs); B_ = np.stack([VV_ * 0 + 1, UU, UU ** 2, VV_, UU * VV_], -1).reshape(-1, 5); R0 = R; R = (B_ @ np.linalg.lstsq(B_, R0.ravel(), rcond=None)[0]).reshape(R0.shape); R += .75 * (R0 - R).max() * np.array([.2, .8, 1.])[:, None]
            g0, g1 = (.0012, .0030) if not fin else (.0014, .0020); g0 = -.0022 if (d, k) == ('Thumb', 1) else g0; V = vs[:, None]; r = R + g0 + (g1 - g0) * V + .0011 * spigolo(u, 0, .5) * (1 - .3 * V)
            if fin: r = r - .0010 * V ** 2
            pt = .0032 * spigolo(u, 0, .75) * V * (1 if not fin else .3) - (.0035 if not fin else .0090) * np.abs(u) ** 2.2 * V + (.002 if (d, k) != ('Thumb', 1) else .010) * np.abs(u) ** 2 * (1 - V)
            Q = A + ax * (le * tt[:, None] + pt)[..., None] + r[..., None] * (np.cos(th)[None, :, None] * -Z + np.sin(th)[None, :, None] * X); p = foglia(Q, .0012, fuori=lambda P, A=A, ax=ax: A + ax * ((P - A) @ ax)[..., None], lati=('su', 'sx', 'dx'), dentro=0 if fin else 1, nome=f'bra_scaglia_{d}{i}'); p.angolo = 45; p.densita = 1.2; o.append(p.osso(n))
    return o
def scopri(g, coperte):
    """toglie dal guanto le facce sempre nascoste sotto una piastra dello stesso osso (non spuntano, non sporcano l'ombra, non costano)"""
    from raggi import Raggi
    T = np.array([(f[0], f[1], f[2]) for f in g.F]); x = np.cross(g.V[T[:, 1]] - g.V[T[:, 0]], g.V[T[:, 2]] - g.V[T[:, 0]]); N = np.zeros_like(g.V); [np.add.at(N, T[:, k], x) for k in range(3)]; N = nz(N); via = np.zeros(len(T), bool)
    for p in coperte:
        G = p.griglia; nv, nu = G.shape[:2]; I = np.arange(nv * nu).reshape(nv, nu); f = np.concatenate([np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 3)]); o = next(iter(p.W)); R_ = Raggi(G.reshape(-1, 3), f); w = g.W.get(o, np.zeros(len(g.V))); k = np.where(w > (.82 if o != 'LeftHand' else .88))[0]
        if not len(k): continue
        d = R_.distanza(g.V[k] - N[k] * .0035, N[k], .014); cop = np.zeros(len(g.V), bool); cop[k] = np.isfinite(d); bo = np.concatenate([G[0], G[-1], G[:, 0], G[:, -1]]); from scipy.spatial import cKDTree; b2 = np.concatenate([bo, *(np.stack([L_[:-1] * (1 - q) + L_[1:] * q for q in (.33, .66)], 0).reshape(-1, 3) for L_ in (G[0], G[-1], G[:, 0], G[:, -1]))]); cop &= cKDTree(b2).query(g.V)[0] > .0018; via |= cop[T].all(1)
    print('guanto: tolte', via.sum(), 'facce nascoste'); it = iter(range(len(T))); togli(g, lambda c, t: via); return g
def manopola(): g = guanto(); d = dorso(); s_ = scaglie(g); return [g, polsino(), d] + nocche() + s_

# ------------------------------------------------------------------ gomito: coppa e lame concentriche al perno, così scorrono una sull'altra
g_j = J('LeftForeArm'); g_x = -A3('LeftForeArm', 0); _u, _v = nz(g_j - J('LeftArm')), nz(J('LeftHand') - g_j); g_e = nz(_u - _v); g_d = nz(_u + _v)      # fuori di lato, punta del gomito, verso la mano
g_e = nz(g_e - g_x * (g_e @ g_x)); g_d = nz(g_d - g_x * (g_d @ g_x) - g_e * (g_d @ g_e))
def gom(x, r, fi): return g_j + np.asarray(x)[..., None] * g_x + (r * np.cos(fi))[..., None] * g_e + (r * np.sin(fi))[..., None] * g_d
def profilo(x, R=.064, w=.0555, c=.001): return R * np.clip(1 - np.abs((x - c) / w) ** 2.7, .0005, 1) ** (1 / 2.7)
def fuori_lame(P, T=1.082, w=.010):
    """tiene la coppa fuori dal solido che le due lamine spazzano girando attorno al perno (stessa curva di profilo(), rivoluzione attorno a g_x)"""
    q = P - g_j; f = ((np.abs(q @ g_x - .001) / .0530) ** 2.7 + (np.hypot(q @ g_e, q @ g_d) / .0605) ** 2.7) ** (1 / 2.7); return g_j + q * (w * np.logaddexp(f / w, T / w) / f)[..., None]
def coppa(sin=True):
    """coppa a punta con cresta, che si apre di lato in un'ala a cuore piegata in mezzo (a sinistra più grande: è il lato della parata).
    Una superficie sola: linea di mezzo (p) nel piano del perno, larghezza lungo il braccio (q), orli che seguono la linea."""
    from scipy.interpolate import CubicSpline
    k = 1. if sin else 0.; m_ = lambda a, b: np.asarray(a) * k + np.asarray(b) * (1 - k); Mx = m_([-.0535, -.0500, -.0350, 0, .0340, .0505, .0585, .0625, .0690, .0800], [-.0535, -.0500, -.0350, 0, .0340, .0500, .0575, .0605, .0650, .0720]); Me = m_([.004, .026, .0490, .0650, .0510, .0330, .0100, -.0170, -.0450, -.0700], [.004, .026, .0490, .0650, .0510, .0330, .0120, -.0100, -.0310, -.0500])
    l = np.r_[0, np.cumsum(np.hypot(np.diff(Mx), np.diff(Me)))]; l /= l[-1]; cx, ce = CubicSpline(l, Mx), CubicSpline(l, Me); pt = l[3]; vs = np.array([-1, -.86, -.66, -.42, -.20, 0, .20, .42, .66, .86, 1.]); us = np.r_[np.linspace(0, pt, 7), np.linspace(pt, 1, 12)[1:]]; P = np.zeros((11, len(us), 3)); H = curva([0, .10, pt, .50, .64, .80, .91, 1], m_([.024, .036, .0465, .0455, .0510, .0635, .0600, .0420], [.024, .036, .0465, .0445, .0450, .0495, .0465, .0330]))
    for j, q in enumerate(vs):
        pe = 1 - m_(.075, .060) * math.exp(-(abs(q) / .34) ** 1.6) - .070 * abs(q) ** 4; pi = .045 * abs(q) ** 3; p = np.where(us < pt, pi + (pt - pi) * us / pt, pt + (pe - pt) * (us - pt) / (1 - pt)); x, e = cx(p), ce(p); tx, te = cx(p, 1), ce(p, 1); n = np.hypot(tx, te); nx, ne = -te / n, tx / n; h = H(p); d = q * h
        sag = np.interp(p, [0, .12, pt, .50, .62, .78, 1], [.008, .016, .0195, .0130, .0050, -.0020, m_(-.0085, -.0060)]) * abs(q) ** 2; dist = np.hypot((p - pt) * .19, d); off = -sag + .0155 * np.exp(-(dist / .0165) ** 1.15) + .0042 * math.exp(-(abs(q) / .12) ** 1.1) * liscio(p, 0, .15) - .0028 * liscio(p, .52, .74) * math.exp(-((abs(q) - .50) / .24) ** 2)
        P[j] = g_j + (x + nx * off)[:, None] * g_x + (e + ne * off)[:, None] * g_e + d[:, None] * g_d
    P = fuori_lame(P); q = P - g_j; x, e, d = q @ g_x, q @ g_e, q @ g_d; fi = np.degrees(np.arctan2(np.abs(d), e)); w = liscio(fi, 38, 88) * liscio(np.hypot(e, d), .012, .036) * liscio(x, .030, .054)
    P = P + (w * .0040 * np.logaddexp(0, (.0580 - x) / .0040))[..., None] * g_x                              # l'ala resta staccata dai due cannoni che le girano sotto
    p = piastra(P, orlo=.0027, interno=1.0, fuori=lambda P: g_j - g_x * .02, nome='bra_coppa'); togli(p, lambda c, t: (t == 2) & ((c - g_j) @ g_x < .046)); p.angolo = 50; p.densita = 1.25; return p.osso('LeftGomito')
def lama_gomito(su=True):
    s = -1 if su else 1; al = np.linspace(-1, 1, 11); x = .0515 * np.sin(al * rad(78)) + .001; b = rad(22.2); f0, f1 = rad(-4), rad(50); V = np.array([0, .5, .85, 1.]); P = np.zeros((4, 11, 3))
    for j, q in enumerate(V): fl = .0115 * np.exp(-(np.abs(al) / .24) ** 1.5) * q; fi = s * (b + f0 + (f1 - f0) * q * (1 - .20 * np.abs(al) ** 3)) ; r = profilo(x, .0605, .0530) + .0010 * q; Q = gom(x, r + 0 * fi, fi); P[j] = Q + (s * fl)[:, None] * nz(-np.sin(fi)[:, None] * g_e + np.cos(fi)[:, None] * g_d)
    p = foglia(P, .0020, fuori=lambda P: g_j, lati=('su', 'sx', 'dx'), nome='bra_lama_' + ('su' if su else 'giu')); p.angolo = 50; T = tela.Tela(p); ym = p.UV[:, 1].max(); return p.osso('LeftArm' if su else 'LeftForeArm')
def perni(sin=True):
    o = []
    for n, x, h, q, bo in (('perno_f', .0640 if sin else .0625, -.012, 0, 'LeftGomito'), ('perno_d', -.0545, .018, 0, 'LeftGomito')): N = g_x * (1 if x > 0 else -1) + g_e * (.0 if x > 0 else .25); o.append(FE.borchia(g_j + g_x * x + g_e * h, N, .0046, .0030, 'ottone', 'bra_' + n, 8).osso(bo))
    return o

# ------------------------------------------------------------------ cannoni
def cannone_alto():
    """aperto verso il corpo (3 cm, chiuso da una cinghia); tagliato in basso all'incavo del gomito"""
    b = M.BR; us = np.linspace(0, 1, 19); vs = np.array([0, .13, .42, .74, 1.]); U, V = gr(us, vs); th = rad(-166 + 332 * U); a = np.degrees(th); fine = np.interp(a, [-166, -130, -90, -45, 0, 45, 90, 130, 166], [.226, .236, .243, .238, .226, .208, .196, .200, .212]); ini = .116 + .004 * np.cos(th); fia = .010 * np.exp(-(np.abs(th) / rad(20)) ** 1.5); t = ini - fia * (1 - V) + (fine - ini) * V
    r = np.maximum(b.raggio(th, t), .043) + .0105 + .0030 * campana(V, 0, .10) + .0030 * spigolo(U, .5, .10) * liscio(V, 1, .55) + .0022 * liscio(V, .8, 1) - .0062 * liscio(V, .35, 1) * np.exp(-(th / rad(42)) ** 2); p = piastra(b.punto(th, t, r), orlo=dict(giu=.0026, su=.0030, sx=0, dx=0), sp=.002, interno=.45, fuori=asse_arto(b), nome='bra_cannone_alto'); togli(p, lambda c, t: (t == 2) & ((c - b.A) @ b.a < .16)); p.angolo = 50; return [p.osso('LeftArm')] + cinghia(b, .172, 146, 214, .0150, .022, 'bra_cin_alto', 'LeftArm', .45)
def cannone_basso():
    """due valve: cerniere fuori (0 gradi), bordi che si accavallano dentro (180), cresta sull'ulna (-85)"""
    a = M.AV; us = np.r_[0, np.linspace(.03, .97, 24), 1]; vs = np.array([0, .08, .28, .55, .80, 1.]); U, V = gr(us, vs); g = 176 + 368 * U; th = rad(g); q = (g + 180) % 360 - 180; ini = np.interp(q, [-180, -130, -90, -50, 0, 45, 90, 135, 180], [.056, .046, .043, .047, .056, .068, .078, .072, .056]); fia = .009 * np.exp(-(np.abs(q + 88) / 20) ** 1.5) * 0; fine = a.L - .024; t = ini + (fine - ini) * V
    bo = lambda q0, w: np.maximum(0, 1 - np.abs((q - q0 + 180) % 360 - 180) / w); r = np.maximum(a.raggio(th, t), .0235) + np.interp(V, [0, .12, .45, 1], [.0135, .0110, .0095, .0058]) + .0046 * bo(-86, 32) * liscio(V, 1.05, .3) + .0016 * bo(4, 20) + .0022 * liscio(U, .90, .985) - .0055 * liscio(V, .45, 0) * np.exp(-((q - 2) / 46) ** 2); p = piastra(a.punto(th, t, r), orlo=dict(giu=.0030, su=0, sx=0, dx=0), sp=.002, interno=.4, fuori=asse_arto(a), nome='bra_cannone_basso'); togli(p, lambda c, t: ((c - a.A) @ a.a > fine - .002) & (t > 0) | (t == 2) & ((c - a.A) @ a.a > .10)); p.angolo = 42; o = [p.osso('LeftForeArm')]
    rag = lambda h, tt: np.maximum(a.raggio(h, tt), .0235) + np.interp((tt - .056) / (fine - .056), [0, .12, .45, 1], [.0135, .0110, .0095, .0058]) + .0024
    for i, t in enumerate((.088, .150)): o += cinghia(a, t, 146, 218, .0006, .019, f'bra_cin_basso{i}', 'LeftForeArm', .52, rag)
    for i, t in enumerate((.080, .160)): h = rad(4); C = a.punto(h, t, rag(h, t) + .0012); N = nz(C - a.A - a.a * t); u = np.linspace(-.5, .5, 5); o.append(L.tubo(C + a.a * (u * .028)[:, None], .0030, 6, mat='ottone', nome=f'bra_cerniera{i}', su=N).osso('LeftForeArm'))
    return o

# ------------------------------------------------------------------ manica del farsetto
def manica():
    c = L.Condotto([J('LeftArm') - nz(_u) * .035, J('LeftArm'), g_j, J('LeftHand')], [.74, 0, .67], 'braccio', piega=.22, rmax=.15); s0 = .0; Lb = M.BR.L + .035; ts = np.r_[0, .018, .038, .060, .085, .115, .155, .200, np.linspace(Lb - .070, Lb + .070, 9), Lb + .10]; nu = 18; th, t = gr(np.arange(nu) / nu * 2 * np.pi, ts); r = np.minimum(c.raggio(th, t), .078) + .0052 + .003 * campana(t, .02, .04); p = L.piastra(c.punto(th, t, r), sp=.003, orlo=0, interno=0, chiuso_u=True, fuori=c.asse, mat='lino', nome='bra_manica'); togli(p, lambda c, t: t > 0); F0 = p.F; p.foglio = 'B'; p.angolo = 180; p.densita = .8
    W = L.pesi_dal_corpo(p.V, ['LeftArm', 'LeftForeArm', 'LeftHand', 'LeftShoulder', 'Spine'], liscia=2, F=p.F); W['LeftForeArm'] = W.get('LeftForeArm', 0) + W.pop('LeftHand', 0); p.W = W; T = tela.Tela(p, passo=.0006); from scipy.interpolate import LinearNDInterpolator; ini = np.cumsum([0] + [len(f) for f in p.F]); uv = p.UV; col = np.array([v % nu for f in F0 for v in f], float); fr = np.repeat([max(v % nu for v in f) - min(v % nu for v in f) > 2 for f in F0], [len(f) for f in F0]); col = np.where(fr & (col < 2), col + nu, col); _, un = np.unique(np.round(uv, 6), axis=0, return_index=True); gx, gy = np.meshgrid(np.linspace(T.x0, T.x1, 160), np.linspace(T.y0, T.y1, 160)); q = LinearNDInterpolator(uv[un], col[un])(gx, gy); import cv2; from scipy.ndimage import distance_transform_edt as edt; i = edt(np.isnan(q), return_distances=False, return_indices=True); q = cv2.resize(q[i[0], i[1]].astype(np.float32), (T.w, T.h), interpolation=cv2.INTER_LINEAR); f = (q / nu * 14) % 1; T.H += (.0024 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1))).astype(np.float32); return [p]

# ------------------------------------------------------------------ disegni (Tela): righe, ribattini, cerniere, cuciture, usura
def punti(p, u, v):
    """metri (x,y) della tela per coordinate 0..1 lungo gli indici della griglia (u colonna, v riga)"""
    M_ = p.metri; nv, nu = M_.shape[:2]; from scipy.ndimage import map_coordinates; u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); c = [v.ravel() * (nv - 1), u.ravel() * (nu - 1)]; return np.stack([map_coordinates(M_[..., k], c, order=1, mode='nearest') for k in (0, 1)], 1)
def contorno(p, d, lati='gsud'):
    """linea parallela al bordo del pezzo, a d metri dentro (solo pezzi aperti)"""
    import cv2
    M_ = p.metri; b = np.concatenate([M_[0], M_[1:, -1], M_[-1, -2::-1], M_[-2:0:-1, 0]]); lo = b.min(0) - .005; k = 4000; im = np.zeros(((b.max(0) - lo + .005) * k).astype(int)[::-1], np.uint8); cv2.fillPoly(im, [((b - lo) * k).astype(np.int32)], 255); dt = cv2.distanceTransform(im, cv2.DIST_L2, 5) / k; c, _ = cv2.findContours((dt > d).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(c, key=len)[:, 0].astype(float); from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(c, 4, axis=0, mode='wrap')[::6] / k + lo
def graffi(T, n, seme, zona, inc=(35, 60), lung=(.018, .06)):
    """colpi parati: tagli obliqui sottili, metallo vivo nel fondo"""
    g = np.random.default_rng(seme); x0, y0, x1, y1 = zona
    for _ in range(n):
        x, y, a, l = g.uniform(x0, x1), g.uniform(y0, y1), rad(g.uniform(*inc)), g.uniform(*lung); d = np.array([math.cos(a), math.sin(a)]) * l / 2; c = np.array([x, y]); q = np.array([-d[1], d[0]]) * g.uniform(-.06, .06); w = g.uniform(.0005, .0011); T.linea([c - d, c + q, c + d], w, -g.uniform(.00022, .00050)); T.maschera('lama', .75 * np.clip(1.15 - T.distanza_linea([c - d, c + q, c + d], massimo=.004) / (w * .5), 0, 1))
def mappa_uv(p, T):
    """per ogni punto della tela: faccia e baricentriche (serve a disegnare sul guanto in 3D)"""
    from vedi import _raster, triangoli
    F, A, f = triangoli(p); U = T.px(p.UV[A].reshape(-1, 2)).reshape(-1, 3, 2) + .5; n = len(F); zb = np.zeros((T.h, T.w)); ti = np.full((T.h, T.w), -1, np.int32); b0, b1 = np.zeros((T.h, T.w)), np.zeros((T.h, T.w)); _raster(U, np.ones((n, 3)), T.w, T.h, zb, ti, b0, b1); return F, ti, b0, b1
def disegna_guanto(p, sin):
    import cv2; from scipy.ndimage import distance_transform_edt as edt
    import braccia_presa as BP; T = tela.Tela(p, passo=.0004); F, ti, b0, b1 = mappa_uv(p, T); ok = ti >= 0; i = edt(~ok, return_distances=False, return_indices=True); t = ti[i[0], i[1]]; B = np.stack([b0[i[0], i[1]], b1[i[0], i[1]], 1 - b0[i[0], i[1]] - b1[i[0], i[1]]], -1); at = lambda a: (B * np.asarray(a)[F[t]]).sum(-1).astype(np.float32); m = BP.Mano(p); V = m.V; P = np.stack([at(V[:, k]) for k in range(3)], -1)
    # dove tocca il manico quando stringe: cuoio lucido
    dj = json.load(open(os.path.join(os.path.dirname(os.path.dirname(QUI)), 'ws/presa.json')))['dita']; h = m.manico(V)
    for d in DITA: idx, Q, _ = m.posa(d, [dj[f'LeftHand{d}{k}'] for k in (1, 2, 3)]); h[idx] = m.manico(Q)
    from lamiera import liscio as ls; co = ls(h, .0085, .0015) * (V[:, 2] > .004); co = at(co); import dipingi as DP; ru = DP.rumore(P.reshape(-1, 3), 60, 3, 5).reshape(co.shape); fo = 1.0 if not sin else .55; T.maschera('cuoio_chiaro', fo * np.clip(ls(co + .7 * (ru - .5), .30, .80), 0, 1) * .85)
    # pieghe del cuoio dietro le giunture e ai lati delle dita
    for d in DITA:
        C = [(SC.b2g(x) - m.o) @ m.H for x in COL(d)]
        for k in (1, 2):
            a = nz(C[k + 1] - C[k - 1]); w = at(sum(p.W.get(f'LeftHand{d}{q}', 0) for q in (k, k + 1))); s_ = (P - C[k]) @ a; pa = ls(P[..., 2] - C[k][2], -.002, .006); T.H += (w > .5) * pa * (-.00055 * np.exp(-(s_ / .0011) ** 2) - .00035 * np.exp(-((s_ - .0045) / .0009) ** 2) - .00035 * np.exp(-((s_ + .0045) / .0009) ** 2) + .0002 * np.exp(-(s_ / .004) ** 2))
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; pal = ls(z, .004, .014) * ls(at(m.w0 if hasattr(m, 'w0') else co * 0 + 1), .5, .9)
    for q0, dx, dy, w in ((.052, .9, .35, .0011), (.066, -.25, 1, .0013), (.040, .5, .8, .0009)): u = (x * dx + (y - q0) * dy) + .0022 * np.sin(x * 190 + y * 60); T.H -= (.0006 * pal * np.exp(-(u / w) ** 2)).astype(np.float32)
    # toppa di rinforzo cucita: il contorno della zona di presa
    G = cv2.GaussianBlur(np.clip(ls(np.hypot((x - .006) / .047, (y - .079) / .026) + .10 * (np.sin(x * 60) * .3), 1.25, .75), 0, 1).astype(np.float32) * ls(z, .000, .008).astype(np.float32), (0, 0), 1.2); T.H += .0008 * np.clip((G - .45) / .12, 0, 1).astype(np.float32); vic = edt(ok) * T.passo; cs, _ = cv2.findContours(((G > .56) & ok).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        c = c[:, 0]; buo = vic[c[:, 1], c[:, 0]] > .0016
        if len(c) < 30: continue
        s0 = np.where(~buo)[0]; c = np.roll(c, -s0[0], 0) if len(s0) else c; buo = np.roll(buo, -s0[0]) if len(s0) else buo; e = np.flatnonzero(np.diff(np.r_[0, buo.astype(int), 0]))
        for a, b in zip(e[::2], e[1::2]):
            if b - a > 25: q = c[a:b:5].astype(float); T.cucitura(np.stack([T.x0 + (q[:, 0] + .5) * T.passo, T.y0 + (q[:, 1] + .5) * T.passo], 1), .0046, .0031, .00050, mat='corda')
    if sin:                                                        # la mano che spegne le fiamme: palmo bruciato, polpastrelli incerati
        r = np.hypot((x - .000) / .030, (y - .062) / .034) + .55 * (ru - .5); T.maschera('fuliggine', .50 * ls(r, 1.10, .35) * ls(z, .004, .014))
        for d in ('Thumb', 'Index'): c = (SC.b2g(COL(d)[3]) - m.o) @ m.H; T.maschera('cera', .7 * ls(np.linalg.norm(P - c, axis=-1) + .010 * (ru - .5), .014, .007) * ls(ru, .47, .56))
    return p
def disegna(pz, sin):
    d = {p.nome: p for p in pz}; ga = lambda n: d.get(n)
    if ga('bra_cannone_basso'):
        p = d['bra_cannone_basso']; T = tela.Tela(p, passo=.0004); W = lambda u, v: punti(p, u, v); u = np.linspace(.03, .97, 40)
        for dv, l in ((.045, .0012), (.075, .0016)): T.linea(W(u, dv * 1.0 + 0 * u) , l, -.0006)
        for q in (-1, 1): T.linea(W(.2473 + q * .062 + 0 * np.linspace(.1, 1, 9), np.linspace(.12, .98, 9)), .0014, -.0006)
        for v in (.10, .25, .42, .58): x, y = W(.965, v)[0]; T.ribattino(x, y, .0032, .0013)
        ry = p.metri[:, 13, 1]; x0 = float(W(.511, .4)[0][0])
        for t in (.080, .160):
            y = float(np.interp(t - .050, [0, M.AV.L - .070], [ry[0], ry[-1]])); 
            for q in (-1, 1): L_ = T.dentro([(x0 + q * .0025, y - .013), (x0 + q * .0135, y - .010), (x0 + q * .0165, y), (x0 + q * .0135, y + .010), (x0 + q * .0025, y + .013)]); T.rilievo(L_, .0010, .0003, 'ottone'); [T.ribattino(x0 + q * .0095, y + z, .0022, .0009, mat='ferro') for z in (-.0062, .0062)]
        T.linea([(x0, ry[0] + .004), (x0, ry[-1])], .0013, -.0010); graffi(T, 15 if sin else 4, 3 if sin else 8, (-.075, .02, .07, .17))
        if sin:
            import dipingi as DP; xy = np.stack([T.X.ravel(), T.Y.ravel(), 0 * T.X.ravel()], 1); ru = (DP.rumore(xy, 150, 2, 9) - .5).reshape(T.X.shape)
            for x, y, r, l in ((-.020, .034, .0046, .016), (.017, .046, .0036, .010), (-.034, .058, .0030, .006)): ds = np.hypot((T.X - x) / r, (T.Y - y) / (r * 1.15)); d2 = np.hypot((T.X - x - .001 * np.sin(T.Y * 300)) / (r * .42), np.clip(np.abs(T.Y - y - l * .55) - l * .55, 0, 1) / (r * .5)); ds = np.minimum(ds, d2) + 1.1 * ru; m = np.clip((1.05 - ds) / .22, 0, 1); T.H += (.0011 * np.sqrt(np.clip(1.05 - ds, 0, 1))).astype(np.float32); T.maschera('cera', m)
    if ga('bra_cannone_alto'):
        p = d['bra_cannone_alto']; T = tela.Tela(p, passo=.0004); W = lambda u, v: punti(p, u, v); u = np.linspace(.02, .98, 40)
        for v, l in ((.10, .0012), (.14, .0016), (.90, .0016), (.94, .0012)): T.linea(W(u, v + 0 * u), l, -.0006)
        for q in (-1, 1): T.linea(W(.5 + q * .055 + 0 * np.linspace(0, 1, 9), np.linspace(.14, .90, 9)), .0014, -.0006); [T.ribattino(*W(.5 + q * .465, v)[0], .0032, .0013) for v in (.25, .75)]
    if ga('bra_coppa'):
        p = d['bra_coppa']; T = tela.Tela(p, passo=.0004); T.linea(contorno(p, .0060), .0012, -.0006, chiusa=True); T.linea(contorno(p, .0088), .0018, -.0007, chiusa=True); g_ = punti(p, .70, .5)[0]
        for q in (-1, 1): T.linea(punti(p, np.linspace(.42, .93, 9), .5 + q * np.linspace(.03, .15, 9) ** 1.0), .0014, -.0006); T.linea(punti(p, np.linspace(.42, .88, 9), .5 + q * np.linspace(.05, .27, 9) ** 1.0), .0014, -.0006)
        graffi(T, 11 if sin else 3, 21 if sin else 5, (.0, -.0, .10, .10))
    for n in ('bra_lama_su', 'bra_lama_giu'):
        if ga(n): p = d[n]; T = tela.Tela(p, passo=.0004); u = np.linspace(.04, .96, 20); T.linea(punti(p, u, .80 + 0 * u), .0013, -.0005); [T.ribattino(*punti(p, x, .5)[0], .0030, .0012, mat='ottone') for x in (.06, .94)]
    if ga('bra_polsino'):
        p = d['bra_polsino']; T = tela.Tela(p, passo=.0004); M_ = p.metri; x, y = M_[0, :, 0], M_[0, :, 1]; o = np.argsort(x)
        for q, l in ((.0065, .0012), (.0095, .0018)): T.linea(np.stack([np.r_[x[o], -x[0]], np.r_[y[o], y[0]] + q], 1), l, -.0007)
        for k in range(1, 24, 2): T.ribattino(x[k], y[k] + .0150, .0027, .0011, mat='ottone')
        c_ = lambda k, v: punti(p, k / (M_.shape[1] - 1), v)[0]; vv = .60; fa = np.array([c_(k, vv) for k in np.linspace(5.5, 18.5, 14)]); T.linea(fa, .0140, .0016, mat='cuoio'); T.cucitura(fa + [0, .0052], .0042, .0028, .0004, mat='corda'); T.cucitura(fa - [0, .0052], .0042, .0028, .0004, mat='corda'); cx, cy = c_(10.2, vv); an = np.array([(-.0075, -.0095), (.0075, -.0095), (.0075, .0095), (-.0075, .0095)]) + [cx, cy]; T.linea(an, .0026, .0019, mat='ottone', chiusa=True); T.linea([(cx - .0075, cy), (cx + .0085, cy)], .0020, .0019, mat='ottone'); [T.ribattino(*c_(k, vv), .0024, .0010, mat='ottone') for k in (6.2, 17.8)]; [T.linea([(x_ - .0009, cy), (x_ + .0009, cy)], .0018, -.0012) for x_ in np.linspace(cx + .013, cx + .030, 3)]
        top = M_[-1]; [T.ribattino(top[k, 0], top[k, 1] - .0050, .0024, .0010) for k in ()]
    if ga('bra_dorso'):
        p = d['bra_dorso']; T = tela.Tela(p, passo=.0003); n_ = p.metri.shape[1] - 1; u = np.linspace(.02, .98, 40); T.linea(punti(p, u, .10 + 0 * u), .0014, -.0006); q = _colonne(); m = [3 + int(np.argmin(np.abs(q - z))) for z in (KX[1:] + KX[:-1]) / 2]
        for k in m: [T.linea(punti(p, k / n_ + z + 0 * np.linspace(0, 1, 8), np.linspace(.16, .93, 8)), .0013, -.0006) for z in (-.010, .010)]
        for k in (4, 8, 11, 14, 17): T.ribattino(*punti(p, k / n_, .045)[0], .0024, .0010, mat='ottone')
    for n, p in d.items():
        if n.startswith('bra_scaglia'): T = tela.Tela(p, passo=.0003); fin = n[-1] == '3'; u = np.linspace(.05, .95, 12); T.linea(punti(p, u, .78 + 0 * u), .0010, -.0004); [T.ribattino(*punti(p, x, .34)[0], .0014, .0007, mat='ottone') for x in (.13, .87)]
def costruisci():
    sin = []; des = []; com = manopola(); g = com.pop(0); scopri(g, [p for p in com if hasattr(p, 'griglia') and ('dorso' in p.nome or 'scaglia' in p.nome)]); disegna(com, True)
    com2 = [lama_gomito(True), lama_gomito(False)] + cannone_alto() + manica(); disegna(com2, True); com += com2; o = com + [L.specchia(p) for p in com]
    for lato in (True, False):
        import copy; gg = copy.deepcopy(g); gg.tele = None; disegna_guanto(gg, lato); z = [gg] + cannone_basso() + [coppa(lato)] + perni(lato); disegna(z, lato)
        for p in z:
            if lato: o.append(p)
            else: q = L.specchia(p); q.specchio_di = None; o.append(q)
    for p in o:
        if 'polsino' in p.nome: p.mat[p.tipo == 2] = 'cuoio'
    return o
if __name__ == '__main__':
    pz = costruisci(); n = {}; [n.__setitem__(p.nome, p.tri()) for p in pz if not p.nome.endswith('_dx')]; print(sum(p.tri() for p in pz), 'triangoli', {k: v for k, v in n.items() if v > 90}); IO.salva('braccia', pz)
    if len(sys.argv) > 1: import runpy; sys.argv = sys.argv[:1] + sys.argv[1:]; runpy.run_path(os.path.join(QUI, 'braccia_vista.py'), run_name='x')
