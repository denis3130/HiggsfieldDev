# testa.py: la faccia di cera dello Spento. Una testa vera (occhi chiusi, bocca socchiusa) affogata nella cera fredda colata dal coppo.
from base import *
import pickle, corpo as C, mh, parti_io as IO
from scipy.spatial import cKDTree
import copy
def faccia():
    """vertici della testa con palpebre chiuse, bocca schiusa, sopracciglia tristi"""
    d = L.corpo(); n = len(d['V']); V0, F, *_ = mh.carica_base(os.path.join(C.DATI, '3dobjs', 'base.obj')); u = 'expression/units/caucasian/'; ric = {u + 'eye-left-closure': 1., u + 'eye-right-closure': 1., u + 'mouth-open': .62, u + 'mouth-depression': .5, u + 'eyebrows-left-inner-up': .7, u + 'eyebrows-right-inner-up': .7, u + 'mouth-retraction': .2}
    dl = sum(w * mh.target(os.path.join(C.DATI, 'targets', k + '.target'), n) for k, w in ric.items()); conv = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], -1) * .1; c = conv(V0)[d['corpo']]; s = 1.0
    V = V0.copy()
    for k, w in C.RICETTA.items(): V = V + w * mh.target(os.path.join(C.DATI, 'targets', k + '.target'), n)
    h = conv(V)[d['corpo']][:, 2]; s = C.ALTEZZA / np.ptp(h); V = d['V'] + conv(dl) * s; c0 = np.array([0, -.09, 1.70]); q = c0 + (V - c0) * [1.07, 1.04, 1.045] + [0, -.0180, .002]
    # tratti spinti: orbite scavate con il bulbo sotto, guance vuote, labbra
    x, y, z = q.T; av = liscio(y, -.10, -.125)
    for sx in (1, -1): q[:, 1] += av * (.0075 * np.exp(-(((x - sx * .034) / .022) ** 2 + ((z - 1.732) / .017) ** 2)) - .0075 * np.exp(-(((x - sx * .033) / .0125) ** 2 + ((z - 1.729) / .008) ** 2)) + .007 * np.exp(-(((x - sx * .046) / .018) ** 2 + ((z - 1.672) / .020) ** 2)))
    q[:, 1] += .009 * np.exp(-((x / .017) ** 2 + ((z - 1.694) / .020) ** 2)) * liscio(y, -.165, -.190); q[:, 0] *= 1 - .22 * np.exp(-((z - 1.695) / .020) ** 2) * liscio(y, -.155, -.175)      # naso asciutto
    q[:, 1] += av * .008 * np.exp(-((x / .019) ** 2 + ((z - 1.644) / .0075) ** 2)); return q, d['Fc']
def coppo():
    p = copy.deepcopy(next(q for q in IO.leggi('elmo') if q.nome == 'elm_coppo')); V = p.V; c = np.array([0, -.05, 1.76]); out = nz(V - c)      # ammaccature: due grosse e una lunga, larghe e con un labbro
    for q, r, h in (((-.085, -.10, 1.83), .036, .011), ((.045, .075, 1.80), .042, .012), ((-.10, .015, 1.75), .030, .008), ((-.055, .06, 1.86), .024, .006), ((.09, -.055, 1.72), .026, .006)):
        x = np.linalg.norm(V - q, axis=1) / r; V = V - out * (h * np.exp(-x ** 2) - h * .22 * np.exp(-((x - 1.55) / .35) ** 2))[:, None]
    p.V = V; p.nome = 'spe_coppo'; p.tele = {k: t for k, t in (p.tele or {}).items()}; return p
FESSURA = np.array([(.004, 1.818), (-.006, 1.803), (-.008, 1.788), (-.019, 1.771), (-.021, 1.754), (-.033, 1.736), (-.031, 1.716), (-.040, 1.700), (-.039, 1.683), (-.047, 1.668), (-.046, 1.652)])      # x, z: dalla fronte all'occhio destro, giù per la guancia
LARGA = np.array([.0004, .0014, .0020, .0034, .0062, .0105, .0078, .0046, .0032, .0018, .0004])
def dist_fessura(x, z):
    """distanza con segno dal taglio (negativa dentro), nel piano della faccia"""
    m = np.full(x.shape, 9., np.float32); lato = np.zeros(x.shape, np.float32)
    for i in range(len(FESSURA) - 1):
        a, b = FESSURA[i], FESSURA[i + 1]; dx, dz = b - a; h = np.clip(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); u, w = x - a[0] - h * dx, z - a[1] - h * dz; d = np.hypot(u, w) - (LARGA[i] + (LARGA[i + 1] - LARGA[i]) * h); k = d < m; m = np.where(k, d, m); lato = np.where(k, np.sign(u), lato)
    # scheggia mancante attorno all'occhio
    P = np.array([(-.054, 1.737), (-.044, 1.745), (-.030, 1.746), (-.019, 1.737), (-.021, 1.724), (-.035, 1.717), (-.049, 1.722)]); g = np.full(x.shape, -9., np.float32)
    for i in range(len(P)): a, b = P[i], P[(i + 1) % len(P)]; t = (b - a) / np.linalg.norm(b - a); q = -(t[0] * (z - a[1]) - t[1] * (x - a[0])); g = np.maximum(g, -q if False else (t[0] * (z - a[1]) - t[1] * (x - a[0])))
    return np.minimum(m, g) + .0032 * (D.rumore(np.stack([x.ravel(), 0 * x.ravel(), z.ravel()], 1), 150, 3, 8).reshape(x.shape) - .5) * 1.6, lato
def _az(P): return np.arctan2(P[..., 0], -(P[..., 1] + .05))
def superficie(passo=.002):
    memo = os.path.join(WS, 'testa_base.npz'); lo, hi = np.array([-.135, -.235, 1.40]), np.array([.150, .105, 1.995]); G = Griglia(lo, hi, passo); co = coppo(); T = [tuple(f) for f, t in zip(co.F, co.tipo) if t < 2 and True]; tri = np.array([q for f in T for q in ([(f[0], f[1], f[2]), (f[0], f[2], f[3])] if len(f) == 4 else [f])]); Vf, Ff = faccia(); k = (Vf[Ff][..., 2] > 1.52).all(1); Ff = Ff[k]; Ft = np.concatenate([Ff[:, [0, 1, 2]], Ff[:, [0, 2, 3]]])
    fv, fc = L.distanza_maglia(Vf, Ft), L.distanza_maglia(co.V, tri); firma = float(co.V.sum() + Vf[:, 2].sum() + passo)
    if os.path.exists(memo) and abs(np.load(memo)['firma'] - firma) < 1e-6: z = np.load(memo); dv, dc = z['dv'], z['dc']
    else: dv, dc = G.campo(fv, .0033), G.campo(fc, .005); np.savez(memo, dv=dv, dc=dc, firma=firma)
    P = G.P(); x, y, z = P[..., 0], P[..., 1], P[..., 2]; a = np.degrees(_az(P)); rn = lambda f, s, o=2: (D.rumore(P[::2, ::2, ::2].reshape(-1, 3), f, o, s).reshape(P[::2, ::2, ::2].shape[:3])).repeat(2, 0).repeat(2, 1).repeat(2, 2)[:G.n[0], :G.n[1], :G.n[2]]
    from scipy.ndimage import gaussian_filter
    co_ = gaussian_filter(rn((120, 120, 9), 3).astype(np.float32), 1.2); gr = gaussian_filter(rn((38, 38, 16), 4).astype(np.float32), 1.5)      # rivoli stretti verticali, gobbe larghe
    # pelle di cera sul viso: sottile nelle orbite e in bocca, spessa sugli zigomi e sotto; increspata in verticale
    occ = lambda sx: np.exp(-(((x - sx * .031) / .021) ** 2 + ((z - 1.724) / .014) ** 2)); bocca = np.exp(-((x / .026) ** 2 + ((z - 1.640) / .011) ** 2)); sp = .0036 + .0036 * (co_ - .5) + .0070 * (gr - .5) - .0022 * np.exp(-((x / .022) ** 2 + ((z - 1.700) / .024) ** 2)) - .0015 * (occ(1) + occ(-1)) - .0022 * bocca + .0030 * liscio(z, 1.64, 1.60) + .008 * liscio(np.abs(x), .052, .080)
    w = dv - np.clip(sp, .0012, .02); w = np.maximum(w, 1.590 + .006 * np.sin(x * 160) - z); w = np.maximum(w, (y + .055) * .9)      # solo davanti
    for sx in (1, -1): w = L.unione(w, np.maximum(np.sqrt(((x - sx * .078) / 1.) ** 2 + ((y + .112) / 1.15) ** 2 + (np.maximum(np.abs(z - 1.690) - .062, 0)) ** 2) - (.0215 + .006 * (co_ - .5)), 1.600 + .010 * np.sin(y * 120) - z), .014)
    # manto sul coppo: lingue che scendono, davanti fino a coprire tutto
    ang = np.array([-180, -165, -150, -138, -120, -108, -96, -84, -72, -62, -54, -44, -39, -33, -22, 0, 30, 50, 60, 70, 82, 94, 104, 118, 130, 146, 160, 172, 180]); giu = np.array([1.79, 1.845, 1.80, 1.85, 1.86, 1.80, 1.87, 1.80, 1.865, 1.75, 1.860, 1.845, 1.775, 1.845, 1.60, 1.60, 1.60, 1.60, 1.655, 1.76, 1.64, 1.79, 1.72, 1.82, 1.70, 1.83, 1.755, 1.84, 1.79]); zb = np.interp(a, ang, giu); q = liscio(z, zb - .004, zb + .020); sc = np.interp(np.abs(a), [0, 40, 70, 180], [.0065, .0075, .0070, .0058]); t2 = (sc + .0038 * (co_ - .5) + .013 * (gr - .5) + .006 * liscio(z, 1.85, 1.90)) * q - .004 * (1 - q); t2 = t2 * liscio(np.abs(dc), .035, .015) if False else t2
    g_ = np.abs(dc + .001) - t2; kk = .012 + .034 * liscio(a, 55, 35) * liscio(a, -34, -18) * np.exp(-((z - 1.785) / .035) ** 2); G.d = L.unione(w, g_, kk).astype(np.float32)
    return G, dv, dc, P, a, (co, tri), (Vf, Ft)
def cola(G, punti0, r, fine, giu=.004, stacca=.0, seme=0):
    """una goccia che scende sulla superficie G.d (com'è ora) e poi pende libera fino a z=fine"""
    from scipy.ndimage import map_coordinates
    f = lambda p: float(map_coordinates(G.d, ((np.asarray(p) - G.lo) / G.passo)[:, None], order=1, mode='nearest')[0]); p = np.array(punti0, float); o = [p.copy()]; g = np.random.default_rng(seme); lim = r * .25
    while p[2] > fine:
        p = p + [g.normal() * .0004, g.normal() * .0003, -giu]
        d = f(p)
        if d > lim + 1e-4 and p[2] > 1.63:                                            # la cera resta attaccata: rientra piano verso la pelle
            c = np.array([0, -.05, p[2]]); p = p + nz(c - p) * min(d - lim, .0024)
        for _ in range(6):
            d = f(p)
            if d >= lim - 1e-4: break
            e = G.passo; n = np.array([f(p + [e, 0, 0]) - f(p - [e, 0, 0]), f(p + [0, e, 0]) - f(p - [0, e, 0]), 0]); l = np.linalg.norm(n)
            if l < 1e-6: break
            p = p + n / l * min(lim - d, .004)
        o.append(p.copy())
    return np.array(o)
def parti_dalla_superficie(G, az, z):
    """punto sulla superficie attuale all'angolo az (gradi) e quota z, venendo da fuori"""
    from scipy.ndimage import map_coordinates
    s = np.linspace(.17, .02, 160); P = np.stack([s * np.sin(rad(az)), -.05 - s * np.cos(rad(az)), np.full(160, z)], 1); d = map_coordinates(G.d, ((P - G.lo) / G.passo).T, order=1, mode='nearest'); i = np.where(d < 0)[0]; return P[i[0]] if len(i) else P[-1]
# (angolo, quota di partenza, raggio in alto, raggio in basso, quota della punta)
COLATE = [(-56, 1.80, .0082, .0044, 1.455), (-46, 1.74, .0048, .0030, 1.600), (-27, 1.655, .0042, .0028, 1.612), (-13, 1.640, .0054, .0036, 1.560), (-3, 1.795, .0036, .0024, 1.695), (7, 1.632, .0072, .0044, 1.485), (17, 1.640, .0040, .0028, 1.598), (24, 1.80, .0058, .0034, 1.690), (40, 1.80, .0088, .0050, 1.535), (52, 1.77, .0056, .0034, 1.610), (63, 1.80, .0105, .0052, 1.425), (78, 1.79, .0066, .0038, 1.575), (92, 1.72, .0056, .0034, 1.630), (-70, 1.84, .0040, .0028, 1.700), (-96, 1.80, .0052, .0032, 1.665), (128, 1.74, .0052, .0034, 1.655), (160, 1.78, .0046, .0030, 1.70), (9, 1.80, .0034, .0024, 1.735)]
# la cera del mento è colata sul collo e sul petto e si è rappresa: un pezzo solo dalla bocca allo sterno, verso la sua sinistra
MASSA = [[((.064, -.128, 1.735), .019), ((.068, -.130, 1.690), .022), ((.062, -.138, 1.655), .020)]]
         [((-.008, -.164, 1.632), .021), ((-.008, -.166, 1.590), .020), ((-.006, -.174, 1.545), .018), ((-.004, -.186, 1.505), .015), ((-.003, -.192, 1.470), .008)],
         [((.014, -.166, 1.632), .022), ((.018, -.168, 1.590), .022), ((.023, -.178, 1.545), .021), ((.027, -.190, 1.500), .021), ((.030, -.197, 1.455), .018), ((.032, -.197, 1.415), .009)],
         [((.036, -.156, 1.640), .021), ((.044, -.160, 1.595), .020), ((.052, -.170, 1.550), .020), ((.058, -.182, 1.505), .019), ((.062, -.190, 1.465), .012)],
         [((.056, -.140, 1.660), .022), ((.066, -.144, 1.605), .019), ((.078, -.152, 1.555), .018), ((.088, -.162, 1.515), .015), ((.092, -.168, 1.485), .008)], [((.064, -.128, 1.735), .019), ((.068, -.130, 1.690), .022), ((.062, -.138, 1.655), .020)]]
STOP = []
def mozzicone(G, b, d, h, r, i):
    t = b + d * h; G.capsula(b - d * .02, t - d * r * .6, r * 1.22, r * .95, .020); q = G.riquadro(t, t, r * 2.4); Pq = G.P(q); hh = (Pq - t) @ d; W = Pq - t - hh[..., None] * d; rr = np.linalg.norm(W, axis=-1); an = np.arctan2(Pq[..., 1] - t[1], Pq[..., 0] - t[0]); bordo = r * (.20 * np.sin(an + 2.2 * i + .6) + .11 * np.sin(an * 3 + 2 * i) + .06 * np.sin(an * 7 + i))
    cil = np.maximum(rr - r * (1 + .04 * np.sin(6 * hh / r)), np.abs(hh + r) - r - bordo); G.d[q] = L.unione(G.d[q], np.where(hh > -r * 2.2, cil, 9), .004); con = np.sqrt((rr / (r * .74)) ** 2 + ((hh - bordo) / (r * .60)) ** 2) - 1; G.d[q] = np.maximum(G.d[q], -con * r * .6)
    for k in range(5):
        fi = i * 1.7 + k * 1.32; e = nz(np.cross(d, [np.cos(fi), np.sin(fi), .1])); z0 = t + e * r * .98 - d * r * .15; l = h * (.55 + .45 * abs(np.sin(fi * 2.3))); G.colata(np.array([z0, z0 - d * l * .5 + e * .003, z0 - d * l + e * .006]), np.array([.0046, .0036, .0056]) * (r / .026) ** .5, .005)
    s = r / .026; c = np.array([t - d * r * .55, t - d * r * .15 + [.001, 0, 0], t + d * .004 + [.004, .002, 0], t + d * .010 + [.010, .004, 0]]); w = L.tubo(c, [.0030 * s, .0029 * s, .0025 * s, .0014 * s], 5, mat='nero', nome=f'spe_stoppino{i}'); w.osso('Head'); return w
def costruisci(tri=6900, passo=.002):
    G, dv, dc, P, a, (co, ctri), (Vf, Ft) = superficie(passo); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    # cornicione di cera colato dall'orlo del coppo sopra le sopracciglia, e la massa in cima che pende verso la sua sinistra
    for q in ((.012, -.060, 1.893, .026), (.036, -.040, 1.880, .027), (.056, -.026, 1.858, .022), (-.026, -.085, 1.872, .020)): G.capsula(q[:3], np.array(q[:3]) + [0, .004, -.012], q[3], q[3] * 1.05, .022)
    
    # colate: prima quelle grosse
    for i, (u, z0, r0, r1, zf) in enumerate(COLATE):
        p0 = parti_dalla_superficie(G, u, z0); c = cola(G, p0, r0, zf, seme=i); t = np.linspace(0, 1, len(c)); onde = 1 + .16 * np.sin(np.arange(len(c)) * .33 + i) + .10 * np.sin(np.arange(len(c)) * .71 + 2 * i); r = (r0 + (r1 - r0) * t) * onde * liscio(t, -.05, .10); r = r * (1 - .30 * liscio(t, .60, .93)); m = max(2, int(.010 / .004)); r[-m - 1:] = r1 * np.linspace(.72, 1.05, m + 1); G.colata(c[::2] if len(c) % 2 else np.r_[c[::2], c[-1:]], r[::2] if len(c) % 2 else np.r_[r[::2], r[-1:]], .006)
    for m in MASSA:
        for (p0, r0), (p1, r1) in zip(m, m[1:]): G.capsula(p0, p1, r0 * .84, r1 * .84, .017)
    # in cima, il mozzicone da cui è colata tutta la cera: la sua testa era una candela
    STOP.clear()
    for i, (b_, d_, h_, r_) in enumerate([((.016, -.022, 1.900), (.20, -.10, 1), .066, .0310), ((-.040, .012, 1.888), (-.42, .20, 1), .036, .0190), ((.064, .018, 1.868), (.62, .22, 1), .034, .0170)]): STOP.append(mozzicone(G, np.array(b_), nz(np.array(d_, float)), h_, r_, i))
    # fili di cera tesi sull'orbita sinistra e sulla bocca
    for a0, b0, r in (((.047, 1.757), (.050, 1.694), .0034), ((-.012, 1.657), (-.010, 1.624), .0024), ((.005, 1.660), (.007, 1.620), .0026), ((.016, 1.656), (.017, 1.630), .0023)):
        f = lambda q: parti_dalla_superficie(G, np.degrees(np.arctan2(q[0], .125)), q[1]); A, B = f(a0), f(b0); m = (A + B) / 2 + [0, -.0015, 0]; G.colata(np.array([A, m, B]), np.array([r * 1.5, r, r * 1.4]), .005)
    # la spaccatura: un lembo rialzato, poi il taglio fino in fondo
    dt, lato = dist_fessura(x, z); fr = y < -.085; orlo = np.exp(-(np.maximum(dt, 0) / .0055) ** 2) * (lato < 0) * fr; G.d = (G.d - .0026 * orlo).astype(np.float32); G.d = np.where(fr, np.maximum(G.d, -np.maximum(dt, -(dv + .050) if False else -9)), G.d).astype(np.float32)
    fondo = np.where(y > -.098, -1., 1.); G.d = np.where((dt < .004) & (y > -.105) & (y < -.075) & (z > 1.62) & (z < 1.83), np.minimum(G.d, np.where(y > -.100, -.002, G.d)), G.d)
    G.d[[0, -1]] = .02; G.d[:, [0, -1]] = .02; G.d[:, :, [0, -1]] = .02; V, F = G.maglia(); c = fili(V, F); k = np.bincount(c); F = F[k[c[F[:, 0]]] > 400]; V, F = pulisci(V, F)
    ce = V[F].mean(1); vi = visibili(V, F, [(co.V, ctri)], raggi=40, dist=.30, minimo=1)
    # niente facce sparse: si allarga di due giri
    for _ in range(2): vv = np.zeros(len(V), bool); vv[F[vi].reshape(-1)] = True; vi = vi | vv[F].any(1)
    V, F = pulisci(V, F[vi]); V = liscia(V, F, 2); np.savez(os.path.join(WS, 'testa_fitta.npz'), V=V, F=F); V, F = riduci(V, F, tri); p = L.da_maglia(V, F, 'cera_morta', 'spe_faccia')
    # nero in fondo alla fessura
    q = p.V[np.array(p.F)].mean(1); dt, _ = dist_fessura(q[:, 0], q[:, 2]); prof = L.distanza_maglia(Vf, Ft)(q); p.mat[((dt < .0015) & (q[:, 1] < -.05) & (prof < -.002)) | ((q[:, 1] > -.122) & (q[:, 1] < -.04) & (np.abs(q[:, 0]) < .062) & (q[:, 2] > 1.618) & (q[:, 2] < 1.80))] = 'nero'; co.mat[co.mat == 'lino'] = 'nero'
    h = liscio(p.V[:, 2], 1.490, 1.625); nk = (1 - h) * liscio(p.V[:, 2], 1.455, 1.55) * .6; p.pesi(Head=h, neck=nk, Spine=1 - h - nk); p.angolo = 75; p.densita = 1.6; p.foglio = 'A'
    co.densita = 1.0; w = L.unisci(list(STOP), 'spe_stoppini'); w.foglio = 'A'; w.densita = .8; return [co, p, w]
if __name__ == '__main__':
    import time; t = time.time(); pz = costruisci(); pickle.dump(pz, open(os.path.join(WS, 'testa.pkl'), 'wb')); print([(p.nome, p.tri()) for p in pz], time.time() - t)
    from vedi import vedi; c = (0, -.06, 1.68); vedi(pz, 'prove/spento_testa.png', [dict(az=0, el=2, centro=c, alto=.52), dict(az=-35, el=2, centro=c, alto=.52), dict(az=50, el=2, centro=c, alto=.52), dict(az=180, el=2, centro=c, alto=.52), dict(az=0, el=0, centro=(0, -.1, 1.71), alto=.26), dict(az=-28, el=0, centro=(0, -.1, 1.71), alto=.26), dict(az=30, el=0, centro=(0, -.1, 1.71), alto=.26), dict(az=90, el=2, centro=c, alto=.52)], corpo=False, w=440, h=600, colonne=4)
