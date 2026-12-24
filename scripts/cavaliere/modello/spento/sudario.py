# sudario.py: il telo funebre. Due teli simulati (davanti e dietro) che cadono dalle spalle a metà stinco, stracciati, più il collo di stoffa attorcigliata. 7 colonne di ossa a molla da 3: Gonna0..2 davanti, Manto0..3 dietro.
from base import *
import pickle, hashlib, time, json, copy
import sim_stoffa as SM, panno as PN, parti_io as IO, misure as M, scheletro as SC
from vedi import triangoli
from scipy.ndimage import gaussian_filter, maximum_filter
Q0, X0_, Z0_ = .010, (-.40, .40), (.16, 1.62)
def campo(verso):
    """quanto sporge il corpo armato visto da davanti (verso=-1) o da dietro (+1): h(x', z) con x' = x*verso (così il telo di davanti si simula come quello di dietro)"""
    f = os.path.join(WS, f'campo_{verso}.npy'); X, Z = np.meshgrid(np.arange(X0_[0], X0_[1] + Q0, Q0), np.arange(Z0_[0], Z0_[1] + Q0, Q0))
    if os.path.exists(f) and not os.environ.get('CAMPO'): return np.load(f)
    from raggi import Raggi
    pz = [p for n in ('busto', 'gambe', 'elmo', 'spalle') for p in IO.leggi(n) if not any(k in p.nome for k in ('elm_v', 'elm_b', 'elm_p', 'elm_coppo', 'elm_cuf', 'elm_cord', 'cero', 'cera', 'stopp', 'ventola', 'corona', 'monch', 'rotella', 'scarp', 'punt', 'lamas', 'suola'))]; d = L.corpo(); VV, FF, o = [d['V']], [np.concatenate([d['Fc'][:, [0, 1, 2]], d['Fc'][:, [0, 2, 3]]])], len(d['V'])
    for p in pz: VV.append(p.V); FF.append(triangoli(p)[0] + o); o += len(p.V)
    R = Raggi(np.concatenate(VV), np.concatenate(FF)); n = X.size; O = np.stack([X.ravel() * verso, np.full(n, .6 * verso), Z.ravel()], 1); t = R.distanza(O, np.tile([0, -1. * verso, 0], (n, 1)), 1.2); y = np.where(np.isfinite(t), .6 - t, -.3).reshape(X.shape); y = np.where(np.abs(X) > .30 - .10 * liscio(Z, .9, 1.2), -.3, y)
    tronco = (.205 if verso < 0 else .150) * np.clip(1 - np.abs(X / .30) ** 2.4, 0, 1) ** (1 / 2.4); k = liscio(Z, 1.02, .90); y = np.maximum(y, np.where(Z < 1.02, tronco * (1 - .10 * liscio(Z, .8, .4)) * k + (-.3) * (1 - k), -.3)); y = maximum_filter(y, 3); y = np.maximum(gaussian_filter(np.maximum(y, -.12), 1.8), np.maximum(y, -.12) - .004); np.save(f, y); return y
TT = 1.235                                                                # metri di stoffa dalla cucitura alla spalla all'orlo più lungo
def simula(verso, nu=65, nv=104, passi=260, giri=20):
    """ritorna punti (nv,nu,3) nel mondo, cartamodello, s, t"""
    s = np.linspace(0, 1, nu); t = np.linspace(0, TT, nv); S, T = np.meshgrid(s, t); q = np.clip(T / TT, 0, 1)
    if verso < 0: cx = curva([0, .15, .35, .6, 1], [.138, .178, .204, .240, .272])(T / TT); taglia = curva([0, .25, .6, 1], [.52, .62, .74, .80])(T / TT); zs = lambda u: 1.522 - .040 * (2 * u - 1) ** 2 - .045 * np.exp(-((u - .5) / .20) ** 2)
    else: cx = curva([0, .15, .35, .6, 1], [.140, .188, .216, .252, .285])(T / TT); taglia = curva([0, .25, .6, 1], [.54, .66, .80, .88])(T / TT); zs = lambda u: 1.532 - .040 * (2 * u - 1) ** 2 - .012 * np.exp(-((u - .5) / .25) ** 2)
    H = campo(verso) + .008; cam = lambda x, z: np.array([SM._campo(H, X0_[0], Z0_[0], Q0, float(a), float(b)) for a, b in zip(np.ravel(x), np.ravel(z))]).reshape(np.shape(x)); fa = 2 * np.pi * (curva([0, .10, .3, .38, .60, .67, .88, 1], [0, 1.0, 1.9, 2.9, 3.6, 4.7, 5.5, 6.6])(np.clip(S + .085 * np.sin(np.pi * S) * np.sin(2.4 * T + verso) , 0, 1)) + .16 * np.sin(3 * T + 7 * S + verso)); X = cx * (2 * S - 1) - .055 * liscio(q, .05, 1) * (1 if verso < 0 else -.7) * 1.; X = X - .006 * np.sin(2 * fa) * liscio(T, .02, .2); Z = zs(S) - T * .985; R = np.stack([taglia * (S - .5), -T], -1); A = (.007 + .018 * q) * (.55 + .9 * D.rumore(np.stack([S.ravel() * 3.3, 0 * S.ravel(), 0 * S.ravel()], 1), 1., 2, 9 + verso).reshape(S.shape)); Y = cam(X, Z) + .004 + A * (1 + np.cos(fa)); P = np.stack([X, Y, Z], -1); W = np.ones((nv, nu)); W[:2] = 0; P[:2, :, 1] = cam(P[:2, :, 0], P[:2, :, 2]) + .004 + .003 * np.cos(fa[:2]); tg = np.zeros((nv, nu), np.int64)
    # la stoffa è già divisa in basso: gli strappi lunghi lasciano uscire le gambe
    for u, z in STRAPPI[verso]: i = int(round(u * (nu - 1))); tg[int(z / TT * (nv - 1)):, i] = 1
    gu = np.full((nv, nu), .010); arg = [P, W, R, tg, [passi, giri], np.round(H, 3)]; k = hashlib.md5(b''.join(np.ascontiguousarray(np.asarray(a, float)).tobytes() for a in arg)).hexdigest(); f = os.path.join(WS, f'telo_{verso}.npz')
    if os.path.exists(f) and str(np.load(f)['k']) == k: P = np.load(f)['P']
    else: t0 = time.time(); P = SM.simula(P.copy(), W, R, tg, passi, giri, 5, .84, False, H, X0_[0], Z0_[0], Q0, np.zeros((0, 4, 3)), np.zeros((0, 1, 1)), 0., 0., np.zeros((1, 1)), 0., .015, .965, .45, P.copy(), gu, .3); np.savez(f, P=P, k=k); print(f'  telo {verso}: {time.time() - t0:.0f} s')
    # i fianchi girano attorno al corpo: niente cartello davanti e dietro
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; k = liscio(z, 1.36, 1.12) * (1 - .25 * liscio(z, .8, .4)); a = np.clip((np.abs(x) - .115) / .165, 0, 1.4) * k; P = np.stack([x - np.sign(x) * .020 * a ** 2, y - .115 * a ** 1.8 + (.030 if verso < 0 else .012) * liscio(z, 1.26, 1.02), z], -1)      # più staccata dalle cosce: quando il ginocchio sale non deve bucare
    P = P * [verso, verso, 1]; return P, R, s, t
STRAPPI = {-1: [(.24, .66), (.47, .80), (.60, .58), (.83, .74)], 1: [(.17, .78), (.36, .62), (.55, .86), (.78, .56)]}
def contorno(verso, g):
    """orlo sbrindellato in (s,t): giù per un fianco, l'orlo con strappi e frange, su per l'altro"""
    def bordo(s0, seg):
        T = np.linspace(.012, 1.0, 46); w = g.normal(size=46); w = np.convolve(w, [.25, .5, .25], 'same'); m = .010 * np.sin(T * 9 + seg) + .012 * w; m[g.random(46) > .86] += .020; k = liscio(T, .10, .35); return np.stack([s0 + seg * np.abs(m) * k + seg * .012, T * TT * .93], 1)
    a, b = bordo(0, 1), bordo(1, -1); f = curva([0, .12, .3, .45, .62, .8, 1], [.80, .90, .985, .97, .90, .93, .78] if verso < 0 else [.86, .97, .99, .93, .86, .92, .76]); s, o = .022, []
    while s < .965:                                                               # strisce di larghezza diversa, ognuna con la sua punta sfilacciata
        l = min(.032 + .055 * g.random() ** 1.6, .978 - s); m = s + l / 2; t = TT * float(f(m)) - .11 * g.random() ** 2.2; sb = (g.random() - .5) * .045; o += [(s + l * .10, t - .020 - max(sb, 0)), (s + l * (.30 + .1 * g.random()), t - .004 * g.random()), (s + l * .50, t - .014 - .016 * g.random()), (s + l * (.70 + .1 * g.random()), t + .006 + sb * .4), (s + l * .92, t - .022 + min(sb, 0))]; s += l; o.append((s, t - (.030 + .13 * g.random() ** 2.4)))
    o = [np.array(o[:-1])]; base = TT * f(np.array([0, 1.]))
    fd = np.array(FALDE[verso]); fd = fd[:1 + int(np.argmax(fd[:, 0]))]; ss = np.linspace(.03, .97, 24); alto = np.array([np.interp(np.linspace(max(k - .045, 0), min(k + .045, 1), 9), fd[:, 0], fd[:, 1]).min() for k in ss]) - .050
    q = np.concatenate([a[(a[:, 1] < base[0] - .05) & (a[:, 1] > alto[0] + .01)], o[0], b[(b[:, 1] < base[-1] - .05) & (b[:, 1] > alto[-1] + .01)][::-1], np.stack([ss, np.maximum(alto, .02)], 1)[::-1]])
    # strappi lunghi: un cuneo storto con la punta arrotondata
    for u, z in STRAPPI[verso]:
        i = np.where((q[:, 1] > TT * .70) & (np.abs(q[:, 0] - u) < .020))[0]
        if not len(i): continue
        ini = max(z + .06, min([TT * .84] + [q[k, 1] - .012 for k in range(max(i[0] - 5, 0), min(i[-1] + 6, len(q)))])); zz = np.linspace(ini, z, 9)[1:]; la = .021 * (1 - (np.arange(1, 9) / 8.) ** 1.6) + .0025; zi = .006 * np.sin(np.arange(8) * 2.1 + u * 30) + g.normal(size=8) * .0025; sx = np.stack([u + zi - la, zz], 1); dx = np.stack([u + zi + la, zz], 1); q = np.concatenate([q[:i[0]], sx, [[u + zi[-1], z - .012]], dx[::-1], q[i[-1] + 1:]])
    return q[::-1]
def buco(s, t, r, g, lung=1.6, giro=0.):
    a = np.linspace(0, 2 * np.pi, 11, endpoint=False) + g.random() * .3; k = r * (1 + .38 * g.normal(size=11)).clip(.45, 1.6); x, y = k * np.cos(a), k * lung * np.sin(a); return np.stack([s + (x * np.cos(giro) - y * np.sin(giro)) / .72, t + x * np.sin(giro) + y * np.cos(giro)], 1)
BUCHI = {-1: [(.30, .36, .020, 2.2, .5), (.35, .47, .009, 1.5, .2), (.70, .62, .013, 2.6, -.2), (.16, .74, .011, 1.6, .1), (.52, .93, .012, 1.8, .3), (.72, 1.00, .009, 1.3, 0), (.87, .52, .008, 1.4, 0)], 1: [(.64, .34, .017, 1.8, -.5), (.60, .44, .008, 1.4, 0), (.27, .52, .012, 2.6, .2), (.45, .72, .015, 1.7, -.1), (.86, .80, .010, 1.6, 0), (.10, .98, .010, 1.5, .2), (.68, .97, .011, 1.6, .1)]}
# ossa a molla
ZC = [1.055, .815, .575, .335]
COL = {'Gonna0': (-1, .165), 'Gonna1': (-1, .0), 'Gonna2': (-1, -.165), 'Manto0': (1, .225), 'Manto1': (1, .075), 'Manto2': (1, -.075), 'Manto3': (1, -.225)}
def ossa(teli):
    O = {}
    from scipy.spatial import cKDTree
    for c, (v, x) in COL.items():
        P = teli[v][0]; pts = []
        for z in ZC: d = np.abs(P[..., 2] - z) * 1. + np.abs(P[..., 0] - x) * .8; j = np.argsort(d.ravel())[:12]; q = P.reshape(-1, 3)[j].mean(0); pts.append(np.array([x * 1.0 if abs(x) < .01 else q[0], q[1] - v * (.036 if v < 0 else .018), z]))
        for i in range(3): y = SC.b2g(nz(pts[i + 1] - pts[i])); O[f'{c}_{i}'] = dict(padre='Hips' if i == 0 else f'{c}_{i - 1}', p=np.round(SC.b2g(pts[i]), 5).tolist(), y=np.round(y, 5).tolist(), z=[0., 0., float(-v)])
    return O
def pesa(p, verso):
    x, z = p.V[:, 0], p.V[:, 2]; W = {}; cs = sorted([(xx, c) for c, (v, xx) in COL.items() if v == verso]); xs = np.array([q[0] for q in cs]); f = np.interp(x, xs, np.arange(len(xs))); i = np.minimum(f.astype(int), len(xs) - 2); a = f - i; a = a * a * (3 - 2 * a); giu = liscio(z, ZC[0] + .055, ZC[0] - .075); q = [1 - liscio(z, ZC[1] + .06, ZC[1] - .06), liscio(z, ZC[1] + .06, ZC[1] - .06) * (1 - liscio(z, ZC[2] + .06, ZC[2] - .06)), liscio(z, ZC[2] + .06, ZC[2] - .06)]
    for k, (_, c) in enumerate(cs):
        w = np.where(i == k, 1 - a, 0) + np.where(i + 1 == k, a, 0)
        for n in range(3): W[f'{c}_{n}'] = w * q[n] * giu
    su = 1 - giu; sp = liscio(z, 1.18, 1.36); an = liscio(z, 1.18, 1.03); W['Spine'] = su * sp; W['Hips'] = su * an; W['Spine02'] = su * (1 - sp - an).clip(0); t = sum(W.values()); p.W = {k: w / t for k, w in W.items() if w.max() > 1e-3}; return p
def _alti():
    """quota del corpo armato vista dall'alto attorno al collo: h(u, r), u in gradi (0 davanti, 90 la sua sinistra)"""
    f = os.path.join(WS, 'spalle_alte.npy')
    if os.path.exists(f) and not os.environ.get('CAMPO'): return np.load(f)
    from raggi import Raggi
    pz = [p for n in ('busto', 'elmo', 'spalle') for p in IO.leggi(n) if p.nome.startswith(('bus_', 'elm_camaglio', 'spa_lama', 'spa_coppa'))]; d = L.corpo(); VV, FF, o = [d['V']], [np.concatenate([d['Fc'][:, [0, 1, 2]], d['Fc'][:, [0, 2, 3]]])], len(d['V'])
    for p in pz: VV.append(p.V); FF.append(triangoli(p)[0] + o); o += len(p.V)
    U, R_ = np.meshgrid(rad(np.arange(0, 360, 5.)), np.arange(.07, .33, .005), indexing='ij'); O = np.stack([R_ * np.sin(U), -.020 - R_ * np.cos(U), np.full(U.shape, 1.60)], -1).reshape(-1, 3); t = Raggi(np.concatenate(VV), np.concatenate(FF)).distanza(O, np.tile([0, 0, -1.], (len(O), 1)), 1.); h = np.where(np.isfinite(t), 1.60 - t, .6).reshape(U.shape); h = maximum_filter(h, (3, 3), mode=('wrap', 'nearest')); np.save(f, h); return h
def _h(u, r):
    from scipy.ndimage import map_coordinates
    return map_coordinates(_alti(), [np.atleast_1d((np.degrees(u) % 360) / 5.), np.atleast_1d((r - .07) / .005)], order=1, mode='grid-wrap')
def mantellina(nu=73, nt=27, lung=.27):
    """la stoffa girata sulle spalle: copre l'orlo dei due teli, si apre sotto la cera a sinistra"""
    s = np.linspace(0, 1, nu); U = rad(100 - 360 * s); t = np.linspace(0, lung, nt); ds = t[1]; P = np.zeros((nt, nu, 3)); Hm = _alti()
    for j, u in enumerate(U):
        e = np.array([np.sin(u), -np.cos(u)]); r = .118; H = lambda r: float(_h(u, r)[0]) + .017; z = H(r)
        for i in range(nt):
            P[i, j] = [e[0] * r, -.020 + e[1] * r, z]
            for an in np.arange(83, -60, -4): c, d = np.cos(rad(an)) * ds, np.sin(rad(an)) * ds; ok = z - d >= H(r + c); 
            for an in np.arange(83, -60, -4):
                c, d = np.cos(rad(an)) * ds, np.sin(rad(an)) * ds
                if z - d >= H(r + c): break
            r, z = r + c, z - d
    for v in (-1, 1):
        Hc = campo(v); x, y, z = P[..., 0], P[..., 1], P[..., 2]; c = np.array([SM._campo(Hc, X0_[0], Z0_[0], Q0, float(a * v), float(b)) for a, b in zip(x.ravel(), z.ravel())]).reshape(x.shape); fuori = (c + .056 - y * v) * (np.sign(y + .02) == v) * liscio(z, 1.515, 1.475) * liscio(np.abs(x), .205, .165); P[..., 1] = y + v * np.maximum(fuori, 0)
    for k in range(3): P[..., k] = gaussian_filter(P[..., k], (1.6, 1.3))
    S, T = np.meshgrid(s, t); q = T / lung; du, dt = np.gradient(P, axis=1), np.gradient(P, axis=0); n = nz(np.cross(dt, du)); f = np.stack([np.sin(U), -np.cos(U), 0 * U + .4], -1)[None]; n = n * np.sign((n * f).sum(-1, keepdims=True)); fa = 2 * np.pi * (13 * S + .35 * np.sin(2 * np.pi * 3 * S + 1) + .30 * np.sin(5 * T / lung + 9 * S)); am = (.003 + .009 * q) * (.45 + 1.1 * D.rumore(np.stack([S.ravel() * 5, 0 * S.ravel(), 0 * S.ravel()], 1), 1., 2, 31).reshape(S.shape)); P = P + n * (am * (1 + np.cos(fa)))[..., None]
    P[..., 2] += .004 * np.sin(2 * np.pi * 4 * S + 4 * q) * q; ar = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[nt // 2], axis=0), axis=1))]; R = np.stack([np.broadcast_to(ar, S.shape), -T], -1); return P, R, s, t
def mantello_corto():
    P, R, s, t = mantellina(); g = np.random.default_rng(23); l = curva([0, .08, .17, .27, .36, .47, .55, .66, .78, .9, 1], [.10, .13, .19, .225, .17, .125, .13, .19, .215, .17, .11]); o, x = [], .012
    while x < .985: w = .010 + .030 * g.random() ** 1.4; m = float(l(min(x, 1))); o += [(x, m - .012 - .050 * g.random() ** 2.5), (min(x + w * .45, .99), m + .012 * (g.random() - .3))]; x += w
    A = np.array([(.004, .006)] + [(k, .004) for k in np.linspace(.1, .9, 9)] + [(.996, .006)] + o[::-1]); q = PN.panno(PN.Caduta(P, R, s, t, (0, -.02, 1.25), liscia=(.7, .7)), [A, buco(.335, .125, .011, g, 1.7, .4), buco(.70, .13, .013, g, 1.8, -.3)], np.linspace(0, 1, 49), np.linspace(0, .26, 10), sp=.0034, mat='sudario', nome='sps_mantellina', passo=.022, retro=.5, righe_dentro=2, dentro_t=lambda a, b: b > .10)
    x = q.V[:, 0]; k = liscio(-x, .125, .20) * .55; q.pesi(Spine=1 - k, RightShoulder=k); q.densita = 1.0; return q
def collo(nu=54, nv=12):
    """giro di stoffa attorcigliata attorno al collo: basso davanti, alto sulla nuca, tre pieghe che girano"""
    u = np.arange(nu) / nu * 2 * np.pi; an = np.degrees(np.where(u > np.pi, 2 * np.pi - u, u)); r = curva([0, 40, 90, 140, 180], [.158, .146, .128, .118, .114])(an); z = np.array([float(_h(a, b)[0]) for a, b in zip(u, r)]); z = gaussian_filter(z, 2.5, mode='wrap') + .020 - .012 * np.cos(u - .4) * (np.cos(u) > 0) * np.cos(u); C_ = np.stack([r * np.sin(u), -.020 - r * np.cos(u) * 1.0, z], 1); C_[:, 0] *= .98; t = nz(np.roll(C_, -1, 0) - np.roll(C_, 1, 0)); f = nz(np.stack([np.sin(u), -np.cos(u), 0 * u], 1)); f = nz(f - t * (f * t).sum(1, keepdims=True)); b = np.cross(t, f); b = b * np.sign(b[:, 2:]); v = np.linspace(0, 2 * np.pi, nv, endpoint=False); U, V = np.meshgrid(u, v); gross = .027 + .006 * np.sin(2 * U + 1) + .005 * np.sin(5 * U); rr = gross * (1 + .24 * np.cos(3 * V + 5 * U + .6 * np.sin(3 * U)) + .10 * np.cos(7 * V - 6 * U)); P = C_[None] + rr[..., None] * (np.cos(V)[..., None] * f[None] * .82 + np.sin(V)[..., None] * b[None] * 1.05); P[..., 2] -= .010 * (1 - np.cos(U))[...] * 0
    idx = lambda i, j: (i % nv) * nu + (j % nu); F, UV = [], []; L1 = np.r_[0, np.cumsum(np.linalg.norm(np.roll(C_, -1, 0) - C_, axis=1))]; per = 2 * np.pi * .030
    for i in range(nv):
        for j in range(nu): F.append((idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j))); a, c = per * i / nv, per * (i + 1) / nv; UV += [(a, L1[j]), (a, L1[j + 1]), (c, L1[j + 1]), (c, L1[j])]
    p = L.Pezzo(P.reshape(-1, 3), F, UV, np.zeros(len(F)), 'sudario', 'sps_collo'); c = p.V[np.array(p.F)].mean(1); n = np.cross(p.V[np.array(p.F)[:, 1]] - p.V[np.array(p.F)[:, 0]], p.V[np.array(p.F)[:, 3]] - p.V[np.array(p.F)[:, 0]]); m = np.tile(C_, (nv, 1)).reshape(-1, 3)[[f[0] for f in p.F]]
    if ((c - m) * n).sum() < 0: L._rovescia(p)
    p.osso('Spine'); p.foglio = 'B'; p.densita = 1.1; p.angolo = 80; return p
FALDE = {-1: [(0, .02), (0, .10), (.03, .27), (.09, .31), (.12, .27), (.20, .30), (.24, .345), (.29, .30), (.36, .325), (.41, .37), (.46, .36), (.50, .40), (.56, .375), (.62, .43), (.67, .47), (.71, .41), (.78, .455), (.83, .49), (.88, .44), (.93, .47), (.97, .40), (1, .20), (1, .02), (.85, .012), (.5, .012), (.15, .012)],
         1: [(0, .02), (0, .16), (.04, .36), (.10, .42), (.15, .35), (.21, .385), (.27, .33), (.33, .35), (.38, .295), (.45, .315), (.52, .26), (.57, .30), (.63, .25), (.70, .27), (.76, .215), (.84, .235), (.90, .19), (.97, .20), (1, .12), (1, .02), (.85, .012), (.5, .012), (.15, .012)]}
def costruisci(col=17, rig=30):
    teli = {v: simula(v) for v in (-1, 1)}; g = np.random.default_rng(11); out = [collo(), mantello_corto()]
    for v, n in ((-1, 'davanti'), (1, 'dietro')):
        P, R, s, t = teli[v]; R2 = R.copy(); c = PN.Caduta(P, R2, s, t, (0, -.02, .9), liscia=(.7, .7)); A = [contorno(v, g)] + [buco(a, b, r, g, l, gi) for a, b, r, l, gi in BUCHI[v]]
        p = PN.panno(c, A, np.linspace(0, 1, col + 1), np.linspace(0, TT, rig), sp=.0032, mat='sudario', nome=f'sps_{n}', passo=lambda q: .030 if q[1] < TT * .5 else .017, retro=.5, righe_dentro=2); p.densita = 1.0; p.densita_interno = .45; pesa(p, v); out.append(p)
        q = PN.panno(PN.Caduta(P + np.array([0, v, 0]) * .016, R2, s, t, (0, -.02, .9), liscia=(.7, .7)), [np.array(FALDE[v][::-1], float)], np.linspace(0, 1, 25), np.linspace(0, .5, 13), sp=.0032, mat='sudario', nome=f'sps_falda_{n}', passo=.032, retro=.5, righe_dentro=3, dentro_t=(lambda a, b, v=v: b > .16)); pesa(q, v); out.append(q)
    O = ossa(teli); json.dump(O, open(os.path.join(WS, 'ossa.json'), 'w'), indent=1); return out
if __name__ == '__main__':
    t = time.time(); pz = costruisci(); pickle.dump(pz, open(os.path.join(WS, 'sudario.pkl'), 'wb')); print([(p.nome, p.tri()) for p in pz], time.time() - t)
    from vedi import vedi; al = [p for n in ('busto', 'gambe', 'braccia', 'elmo') for p in IO.leggi(n) if 'elm_v' not in p.nome]; V = [dict(az=a, el=4, centro=(0, 0, .95), alto=1.7, nome=str(a)) for a in (0, 40, 90, 180, 215)]; vedi(pz, 'prove/spento_sud.png', V, w=360, h=620, corpo=False); vedi(pz + al, 'prove/spento_sud2.png', V, w=360, h=620, corpo=False)
