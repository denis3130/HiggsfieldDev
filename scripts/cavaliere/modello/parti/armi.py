# armi.py: spada-candeliere, fodero, cinture e corredo de «L'Ultimo Cero». Blender: z su, guarda -y, SUA sinistra = +x, metri.
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import cv2, numpy as np, lamiera as L, misure as M, tela, scheletro as SC, parti_io as IO
from lamiera import rad, liscio, campana, curva, nz
A = np.array; UP = A([0, 0, 1.])
# ------------------------------------------------------------------ attrezzi della parte
def loft(R, mat='ottone', nome='', tipo=None, tappo=(False, False), chiuso=True, angolo=40, fuori=None):
    """superficie per anelli R (n,m,3). mat e tipo: uno solo o uno per fascia. tappo: chiude il primo/ultimo anello. UV in metri, cucitura sulla prima colonna"""
    R = np.asarray(R, float); n, m = R.shape[:2]; mm = m if chiuso else m - 1; Q = np.concatenate([R, R[:, :1]], 1) if chiuso else R; l = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1); x = l - l[:, -1:] / 2; h = np.concatenate([np.zeros((1, Q.shape[1])), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)], 0).mean(1); F, UV, ti, ma, iso = [], [], [], [], []
    g = lambda v, i: v[i] if isinstance(v, (list, tuple, np.ndarray)) else v
    for i in range(n - 1):
        for k in range(mm): k2 = (k + 1) % m; F.append((i * m + k, i * m + k2, (i + 1) * m + k2, (i + 1) * m + k)); UV += [(x[i, k], h[i]), (x[i, k + 1], h[i]), (x[i + 1, k + 1], h[i + 1]), (x[i + 1, k], h[i + 1])]; ti.append(g(tipo, i) if tipo is not None else 0); ma.append(g(mat, i)); iso.append(0)
    V = R.reshape(-1, 3); p = L.Pezzo(V, F, UV, ti, ma, nome); T = np.concatenate([V[[f[:3] for f in F]], V[[(f[0], f[2], f[3]) for f in F]]]); c = np.broadcast_to(np.asarray(fuori, float), (n, 3)) if fuori is not None else R.mean(1); ce = np.repeat(c[:-1] / 2 + c[1:] / 2, mm, 0); ce = np.r_[ce, ce]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    if ((T.mean(1) - ce) * no).sum() < 0: L._rovescia(p)
    p.isola = np.array(iso, int); p.angolo = angolo; o = [p]
    for w, i in enumerate((0, n - 1)):
        if not tappo[w]: continue
        q = R[i]; c = q.mean(0); a = nz(q[0] - c); d = nz(c - R[1 if i == 0 else n - 2].mean(0)); b = np.cross(d, a); uv = np.stack([(q - c) @ a, (q - c) @ b], 1); f = tuple(i * m + k for k in range(m)); area = np.sum(uv[:, 0] * np.roll(uv[:, 1], -1) - np.roll(uv[:, 0], -1) * uv[:, 1]); j = list(range(m)) if area > 0 else list(range(m))[::-1]; p.F.append(tuple(f[k] for k in j)); p.UV = np.r_[p.UV, uv[j] + [0, -.2 - .2 * w]]; p.tipo = np.r_[p.tipo, 0]; p.mat = np.append(p.mat, g(mat, 0 if w == 0 else n - 2)); p.isola = np.r_[p.isola, w + 1]
    return p
def insieme(lista, nome):
    """come L.unisci, ma tiene le Tele e stacca le isole nel piano UV"""
    out, tele, b, x = [], {}, 0, 0.
    for p in lista:
        q = L.Pezzo(p.V, p.F, p.UV.copy(), p.tipo, p.mat, p.nome); q.isola = p.isola.copy(); q.W = p.W; dx = x - q.UV[:, 0].min(); q.UV[:, 0] += dx; x = q.UV[:, 0].max() + .05
        for k, t in (getattr(p, 'tele', None) or {}).items(): t.x0 += dx; t.x1 += dx; t.X = t.X + np.float32(dx); tele[k + b] = t
        b += int(p.isola.max()) + 1; out.append(q)
    r = L.unisci(out, nome); r.tele = tele; r.angolo = max(getattr(p, 'angolo', 40) for p in lista); return r
def ovale(c, a, b, ra, rb, m, e=2., gira=0.):
    """anelli superellittici: c (n,3) centri, a/b (3,) o (n,3) assi, ra/rb mezze misure per anello, e = quadratura"""
    h = np.arange(m) / m * 2 * np.pi + gira; c = np.atleast_2d(c); n = len(c); f = lambda v: np.broadcast_to(np.asarray(v, float), (n,))[:, None]; e_ = f(e); X = np.sign(np.cos(h)) * np.abs(np.cos(h)) ** (2 / e_); Y = np.sign(np.sin(h)) * np.abs(np.sin(h)) ** (2 / e_); a, b = np.broadcast_to(a, (n, 3)), np.broadcast_to(b, (n, 3)); return c[:, None] + (X * f(ra))[..., None] * a[:, None] + (Y * f(rb))[..., None] * b[:, None]
def cerniera_tri(ia, ta, ib, tb):
    """triangoli tra due spezzate con campionamenti diversi"""
    i = j = 0; F = []
    while i < len(ia) - 1 or j < len(ib) - 1:
        if j == len(ib) - 1 or (i < len(ia) - 1 and ta[i + 1] <= tb[j + 1]): F.append((ia[i], ib[j], ia[i + 1])); i += 1
        else: F.append((ia[i], ib[j], ib[j + 1])); j += 1
    return [f for f in F if len(set(f)) == 3]
# ------------------------------------------------------------------ spada: assi della presa (y verso la punta, z verso il filo, x di piatto)
P0 = M.G('PresaD'); X, Y, Z = (SC.g2b(M._S['R']['PresaD'][:, k]) for k in range(3)); S = lambda y, z=0., x=0.: P0 + Y * np.asarray(y, float)[..., None] + Z * np.asarray(z, float)[..., None] + X * np.asarray(x, float)[..., None]
YG, YL, LL = .0665, .0725, .900                                                    # centro della guardia, inizio della lama, lunghezza della lama
def lama():
    w = curva([0, .03, .45, .70, .80, .84, .866, .885, .895, .900], [.0270, .0268, .0206, .0168, .0140, .0116, .0088, .0052, .0026, .0]); h = curva([0, .45, .84, .885, .900], [.0034, .0027, .0018, .0011, .0]); TF = .525; fz = lambda t: curva([0, .30, .50], [.0087, .0072, .0062])(t) * np.sqrt(np.clip((TF - t) / .022, 0, 1).clip(0, 1)) if np.ndim(t) else 0; dp = lambda t: .0019 * np.clip((TF - t) / .03, 0, 1) ** .6
    ts = np.array([0, .03, .10, .18, .27, .36, .45, .60, .70, .78, .82, .845, .866, .885, .895, .900]); tf = np.array([0, .06, .14, .23, .32, .41, .47, .50, .511, .519, .5235, TF]); td = np.array([TF, .62, .72, .80, .845, .875, .895, .900]); V, F, UV, ti, iso = [], [], [], [], []
    g = np.random.default_rng(12); tacche = {1: [(.315, .0021, .0035), (.392, .0012, .0022), (.402, .0009, .0018), (.478, .0024, .0040), (.566, .0014, .0025), (.700, .0011, .0022)], -1: [(.352, .0014, .0026), (.447, .0019, .0034), (.533, .0010, .0020), (.612, .0016, .0028)]}
    def riga(P, uv): i = len(V); V.extend(P); return list(range(i, i + len(P))), uv
    for si, sx in enumerate((1, -1)):
        def punti(t, z, x): return list(S(YL + t, z, sx * x))
        ce = np.maximum(h(tf) - dp(tf), .0008); I = {}; I['c'] = (punti(tf, 0 * tf, ce), tf, 0 * tf); I['cr'] = (punti(td, 0 * td, h(td)), td, 0 * td)
        for s in (1, -1):
            q = [(0., 0)] + sum([[(a - l, 0), (a - l * .15, d), (a + l * .35, d * .8), (a + l, 0)] for a, d, l in tacche[s]], []); tq = np.array([x[0] for x in q[1:]]); dq = np.array([x[1] for x in q[1:]]); te = np.r_[ts[(np.abs(ts[:, None] - tq[None]).min(1) > .006)], tq]; de = np.r_[np.zeros(len(te) - len(tq)), dq]; k = np.argsort(te); te, de = te[k], de[k]; I['e', s] = (punti(te, s * (w(te) - de), 0 * te), te, s * w(te)); tb = np.unique(np.round(np.r_[ts, .50, .511, .519, TF, sum([[a - l * 1.6, a + l * 1.6] for a, d, l in tacche[s]], [])], 5)); be = np.minimum(.0036, w(tb) * .42); I['b', s] = (punti(tb, s * (w(tb) - be), np.minimum(h(tb) * .40, be * .36)), tb, s * (w(tb) - be)); f = fz(tf); I['l', s] = (punti(tf, s * f, h(tf)), tf, s * f); I['m', s] = (punti(tf, s * f * .62, h(tf) - dp(tf) * .74), tf, s * f * .62)
        J = {}; base = len(V); uvv = {}
        for k, (pp, tt, zz) in I.items(): J[k] = list(range(len(V), len(V) + len(pp))); V.extend(pp); [uvv.__setitem__(i, (z, t)) for i, z, t in zip(J[k], zz, tt)]
        for s in (1, -1):
            lun = (J['l', s] + J['cr'][1:], np.r_[tf, td[1:]]); tb = I['b', s][1]; blocchi = [(J['e', s], I['e', s][1], J['b', s], tb, 1), (J['b', s], tb, *lun, 0), (J['l', s], tf, J['m', s], tf, 0), (J['m', s], tf, J['c'], tf, 0)]
            for a, ta, b, tb, tipo in blocchi:
                for f in cerniera_tri(a, ta, b, tb):
                    q = A([V[i] for i in f]); no = np.cross(q[1] - q[0], q[2] - q[0])
                    if np.linalg.norm(no) < 1e-13: continue
                    f = f if no @ X * sx > 0 else f[::-1]; F.append(f); UV += [uvv[i] for i in f]; ti.append(tipo); iso.append(si)
    p = L.Pezzo(A(V), F, UV, ti, 'lama', 'arm_lama'); p.isola = A(iso); p = L.salda(p, 2e-6); p.angolo = 5; p.densita = 1.5; p.osso('Spada')
    for si in (0, 1):
        T = tela.Tela(p, si, passo=.0005); g = np.random.default_rng(40 + si); az = np.abs(T.X); fu = liscio(T.Y, .02, .10) * liscio(T.Y, .60, .50); fw = np.interp(T.Y, tf, fz(tf)); fl = liscio(az, fw * .8, fw + .0006) + (T.Y > TF); fl = np.clip(fl, 0, 1); T.maschera('pelle', .30 * fl); T.maschera('pelle', .12 * (1 - fl)); st = cv2.GaussianBlur(g.random(T.X.shape).astype(np.float32), (0, 0), 1.2, sigmaY=34); st = (st - st.mean()) / st.std(); T.colore((.78, .775, .75), np.clip(.86 + .018 * st, .78, .95) * fl)      # acciaio lucidato che tiene la luce anche al buio: un quarto di riflesso diffuso
        T.colore((.95, .94, .91), .85 * liscio(np.interp(T.Y, ts, w(ts)) - az, .0040, .0014))                                                      # filo appena passato sulla cote
        n1 = .5 + .5 * np.sin(T.Y * 61 + 2 * np.sin(T.Y * 23 + si)); T.maschera('fuliggine', liscio(az, fw + .0004, fw * .75) * (.35 + .35 * n1) * liscio(T.Y, .56, .5)); T.maschera('fuliggine', .55 * np.exp(-np.clip(az - fw, 0, 1) / .0022) * fu * (.4 + .6 * n1))      # affumicato nello sguscio e appena sopra i labbri
        q = np.clip(az - fw, 0, 1) + .0009 * np.sin(T.Y * 47 + si) + .0005 * np.sin(T.Y * 131); T.colore((.60, .47, .28), .42 * np.exp(-((q - .0042) / .0013) ** 2) * fu); T.colore((.36, .30, .42), .34 * np.exp(-((q - .0024) / .0010) ** 2) * fu); T.colore((.26, .34, .46), .26 * np.exp(-((q - .0010) / .0009) ** 2) * fu)                            # colori del calore: paglia, viola, blu
        for _ in range(16): y = g.uniform(.10, .80); a = g.uniform(.5, 1.0) * g.choice([-1, 1]); l = g.uniform(.008, .026); x = g.uniform(-.013, .013); T.linea([(x - l * np.sin(a) / 2, y - l * np.cos(a) / 2), (x + l * np.sin(a) / 2, y + l * np.cos(a) / 2)], g.uniform(.0005, .0009), -g.uniform(.00010, .00022))
        for _ in range(7): y = g.uniform(.05, .52); s = g.choice([-1, 1]); f = float(np.interp(y, tf, fz(tf))); r = g.uniform(.0012, .0028); d = np.hypot((T.X - s * (f + r * .4)) , (T.Y - y) * .55); T.maschera('cera', liscio(d, r, r * .6)); T.alza(.0007 * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)))
    return p
def stoppini():
    """lino ritorto, incerato: corre nello sguscio, passa sotto tre graffe e finisce sfilacciato e bruciato"""
    o = []
    for k, sx in enumerate((1, -1)):
        t = np.r_[np.linspace(.006, .490, 15), .497, .503]; h = curva([0, .45], [.0034, .0027])(t) - .0019; r = .00185 + .00022 * np.sin(t * 190 + k); r[-2:] = .0013, .0005; z = .0006 * np.sin(t * 37 + 2 * k) + .0004 * np.sin(t * 83); c = S(YL + t, z, sx * (h + .0002)); R = np.stack([c + Z * (r * a)[:, None] + X * (sx * r * b)[:, None] for a, b in ((-1.12, -.15), (-.62, .92), (.62, .92), (1.12, -.15))], 1); p = loft(R, 'corda', 'st', chiuso=False, fuori=S(YL + t, 0 * t, 0 * t), angolo=80); T = tela.Tela(p, passo=.0003)
        tr = np.cos(2 * np.pi * (T.Y / .0052 + T.X / .0075)); T.alza(.00045 * tr); T.colore((.13, .10, .07), np.clip(.55 * liscio(tr, .1, -.9), 0, 1)); T.colore((.66, .56, .38), .5 * liscio(tr, .2, 1)); T.colore((.035, .032, .03), liscio(T.Y, .30, .47) * .95 + .35 * liscio(np.sin(T.Y * 71 + k), .3, 1)); T.maschera('cera', .75 * liscio(np.sin(T.Y * 43 + 1 + k * 2) + .5 * np.sin(T.Y * 97), .7, 1.2) * liscio(T.Y, .36, .25)); o.append(p)
        for tt in (.115, .270, .425):                                              # graffe di ferro che tengono lo stoppino
            f = float(curva([0, .30, .50], [.0087, .0072, .0062])(tt)); hh = float(curva([0, .45], [.0034, .0027])(tt)); a = np.linspace(-1, 1, 4); cc = S(YL + tt + 0 * a, a * f * 1.15, sx * (hh - .0002 + .0011 * (1 - a ** 4))); q = loft(np.stack([cc - Y * .0018, cc + X * sx * .0011, cc + Y * .0018], 1), 'ottone', 'gr', chiuso=False, fuori=S(YL + tt + 0 * a, 0 * a, 0 * a), angolo=50); o.append(q)
    p = insieme(o, 'arm_stoppini').osso('Spada'); p.densita = 1.6; return p
def guardia():
    z = A([-.1150, -.1146, -.1110, -.1045, -.0970, -.0925, -.0912, -.0892, -.0880, -.055, -.026, -.0150]); s1 = A([.0078, .0100, .0092, .0066, .0045, .0040, .0060, .0060, .0043, .0052, .0062, .0088]); s2 = A([.0078, .0100, .0092, .0066, .0045, .0040, .0060, .0060, .0041, .0048, .0060, .0104]); e = A([2, 2, 2, 2, 2, 2, 2, 2, 2.6, 3.4, 3.6, 3.6]); z = np.r_[z, -z[::-1]]; s1, s2, e = (np.r_[q, q[::-1]] for q in (s1, s2, e)); y = YG + .0165 * (np.abs(z) / .115) ** 2.2; c = S(y, z); t = nz(np.gradient(c, axis=0)); b = np.cross(X, t); R = ovale(c, X, b, s2, s1, 10, e, gira=np.pi / 10); n = len(z) - 1; m = ['ottone' if (i < 8 or i >= n - 8) else 'acciaio' for i in range(n)]; ti = [1 if i in (0, 6, n - 1, n - 7) else 0 for i in range(n)]
    p = loft(R, m, 'g', ti, angolo=32); o = [p]
    for i, i2 in ((0, 1), (len(z) - 1, -1)): d = nz(c[i] - c[i + i2]); q = np.stack([R[i], c[i] - d * .0110 + (R[i] - c[i]) * .30]); q = loft(q, 'fuliggine', 'cavo', fuori=np.stack([c[i] - d * 2] * 2), tappo=(False, True)); o.append(q)
    for q in o[1:]:                                                                # il cavo dello spegnitoio si guarda da fuori verso dentro
        f = q.F[0]; v = q.V[list(f[:3])]; no = np.cross(v[1] - v[0], v[2] - v[0]); ax = q.V[:10].mean(0) - q.V.mean(0)
        if no @ ax < 0: L._rovescia(q)
    T = tela.Tela(p, passo=.0005); y0 = T.Y.max() / 2; g = np.random.default_rng(3); [T.linea([(x, -.0), (x, T.Y.max())], .0011, -.0003) for x in ()]
    p = insieme(o, 'arm_guardia').osso('Spada'); p.densita = 1.4; return p
def piattello():
    pr = A([(.0105, -.0008), (.0305, -.0003), (.0362, .0022), (.0386, .0068), (.0374, .0083), (.0357, .0066), (.0330, .0024), (.0230, .0014)]); m = 24; h = np.arange(m) / m * 2 * np.pi; k = 1 - .035 * np.exp(-((h - 4.05) / .22) ** 2) - .02 * np.exp(-((h - 1.1) / .3) ** 2); al = 1 - .30 * np.exp(-((h - 4.05) / .20) ** 2); R = []                                                # ammaccato in due punti
    for i, (r, y) in enumerate(pr): f = np.interp(r, [.028, .038], [0, 1]); kk = 1 + (k - 1) * f; R.append(S(YG + .0088 + y * (1 + (al - 1) * f), r * .985 * kk * np.cos(h), (r - .0130 * np.interp(r, [.0, .0386], [.35, 1])) * kk * np.sin(h)))
    p = loft(A(R), 'ottone', 'arm_piattello', [0, 0, 1, 1, 1, 0, 0], fuori=S(np.full(8, YG + .0088 + .0030), 0 * pr[:, 0], 0 * pr[:, 0]), angolo=45); p.osso('Spada')
    no = []; n = len(p.F)                                                          # normali: sotto in giù, bordo in fuori, sopra in su
    f = p.F[0]; v = p.V[list(f[:3])]; 
    if np.cross(v[1] - v[0], v[2] - v[0]) @ Y > 0: L._rovescia(p)
    T = tela.Tela(p, passo=.0004); y1 = T.Y.max(); T.maschera('fuliggine', .55 * liscio(T.Y, y1 - .030, y1 - .012)); p.densita = 1.4; return p
def cera_piatto():
    """cera vecchia: pozza sul piattello che risale sulla lama, tre colate che scavalcano il bordo e pendono"""
    y0 = YG + .0100; m = 14; h = np.arange(m) / m * 2 * np.pi; c, s = np.cos(h), np.sin(h); o = []; g = np.random.default_rng(4); w = 1 + .05 * np.sin(3 * h + 1) + .04 * np.sin(5 * h)
    lz = np.sign(c) * np.abs(c) ** .5; R = [S(y0 + .0004 + 0 * h, .0345 * w * c, .0222 * w * s), S(y0 + .0030 + .0007 * np.sin(4 * h), .0318 * w * c, .0195 * w * s), S(y0 + .0040 + .0010 * np.sin(2 * h + 1), .0290 * c, .0105 * s), S(y0 + .0075 + .0020 * np.sin(3 * h + .5), .0272 * lz, .0056 * s), S(y0 + .0125 + .0048 * np.sin(2 * h + .9) + .0030 * np.sin(5 * h), .0268 * lz, .0030 * s)]
    p = loft(A(R), 'cera', 'pozza', fuori=S(np.full(5, y0 - .02), np.zeros(5), np.zeros(5)), angolo=80); o.append(p); T = tela.Tela(p, passo=.0005); ny = T.Y / T.Y.max(); T.colore((.30, .22, .13), .55 * liscio(ny, .55, 1.) + .25 * liscio(np.sin(T.X * 130) + np.sin(T.X * 57 + 2), .6, 1.6)); T.colore((.62, .50, .32), np.full(T.X.shape, .35))
    for a, l, r in ((2.42, .019, .0050), (5.50, .012, .0043)):                                                  # due colate: escono dalla pozza, girano il bordo, colano e finiscono a goccia
        u = A([0, np.cos(a), np.sin(a)]); qk = A([(.0036, .78), (.0072, .90), (.0092, .975), (.0088, 1.035), (.0060, 1.062), (.0008, 1.060), (-l * .45, 1.052), (-l * .76, 1.052), (-l * .94, 1.052), (-l, 1.052)])
        C = S(YG + .0088 + qk[:, 0], u[1] * .0386 * qk[:, 1], u[2] * .0256 * qk[:, 1]); rr = r * A([1.75, 1.45, 1.18, 1.0, .90, .74, .60, .80, .62, .15]); rs = r * A([.40, .46, .54, .60, .62, .60, .56, .78, .60, .15]); t = nz(np.gradient(C, axis=0)); rad_ = nz(Z * u[1] / .0386 + X * u[2] / .0256); lato = nz(np.cross(rad_, Y)); su = nz(np.cross(t, lato)); q = loft(ovale(C, lato, su, rr, rs, 7), 'cera', 'goccia', tappo=(False, True), angolo=80); T = tela.Tela(q, passo=.0005); T.colore((.56, .44, .27), np.full(T.X.shape, .42)); o.append(q)
    p = insieme(o, 'arm_cera').osso('Spada'); p.densita = 1.3; return p
def impugnatura():
    y = A([-.1500, -.1430, -.122, -.092, -.0520, -.0508, -.0470, -.0432, -.0420, -.015, .015, .044, .0555, .0600]); rz = A([.0150, .0142, .0149, .0151, .0143, .0166, .0174, .0166, .0144, .0154, .0155, .0151, .0168, .0172]); rx = rz * A([.86, .84, .82, .81, .82, .86, .87, .86, .82, .80, .80, .82, .84, .84]); R = ovale(S(y), Z, X, rz, rx, 13, 2.15, gira=np.pi); n = len(y) - 1; m = ['ottone' if i in (5, 6) or i >= n - 1 else 'cuoio' for i in range(n)]; p = loft(R, m, 'arm_impugnatura', [1 if i in (4, 7) else 0 for i in range(n)], angolo=38).osso('Spada'); p.densita = 1.5
    T = tela.Tela(p, passo=.0003); h = T.Y - T.Y[0, 0] + T.y0; per = .5 * (T.x1 - T.x0) - .006; tot = p.UV[:, 1].max(); ya, yb = tot * .47, tot * .52; ps = .0092
    for a, b in ((.006, .097), (.110, .200)):                                      # cordino a spirale sotto il cuoio, in due manopole
        for i in range(int((b - a) / ps)): yy = a + i * ps; T.linea([(-per, yy), (per, yy + ps)], .0034, .0010); T.linea([(-per, yy + .0024), (per, yy + ps + .0024)], .0010, -.0003); T.linea([(-per, yy - .0024), (per, yy + ps - .0024)], .0010, -.0003)
    T.cucitura([(.0, .004), (.0, .098)], .004, .0028, .0005, mat='corda'); T.cucitura([(.0, .110), (.0, .200)], .004, .0028, .0005, mat='corda'); return p
def pomo():
    """spegnitoio capovolto: collarino, cono svasato, labbro, fondo incassato e ribattitura del codolo"""
    pr = A([(.0140, 0), (.0152, .0022), (.0138, .0046), (.0127, .0070), (.0142, .0140), (.0190, .0240), (.0248, .0325), (.0286, .0360), (.0290, .0390), (.0262, .0414), (.0222, .0386), (.0088, .0380), (.0080, .0422), (.0, .0456)]); p = L.tornio(pr, 18, (S(A(-.1475)), -Y), 'ottone', 'arm_pomo', su=X); c = p.V - S(A(-.1475)); p.V = p.V - X * (c @ X)[:, None] * .10; p.osso('Spada'); p.densita = 1.4; p.angolo = 42
    T = tela.Tela(p, passo=.0004); T.maschera('fuliggine', .8 * liscio(T.Y, .0590, .0640) * liscio(T.Y, .0800, .0745)); T.linea([(-.01, .0150), (.16, .0150)], .0012, -.0005); T.linea([(-.01, .0178), (.16, .0178)], .0012, -.0005); return p
def spada(): return [lama(), stoppini(), guardia(), piattello(), cera_piatto(), impugnatura(), pomo()]
# ------------------------------------------------------------------ cuoio con spessore vero
def fettuccia(C, N, larg, sp=.0034, mat='cuoio', nome='', chiusa=False, cucita=True, B=None, intera=False, bordo=.0046, punto=(.0078, .0054, .00100), giu=0.):
    """cinghia di cuoio: costa verticale, smusso, faccia appena bombata. Costa brunita, riga di costa e cuciture sulla Tela. B: verso di traverso (altrimenti si ricava da N). intera: chiusa anche dietro (dove il rovescio si vede). giu: quanto i due bordi rientrano rispetto alla mezzeria"""
    C, N = np.asarray(C, float), nz(N); n = len(C); t = nz(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if chiusa else nz(np.gradient(C, axis=0))
    if B is None: N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N)
    else: b = nz(B - t * (np.asarray(B) * t).sum(1, keepdims=True)); q = np.cross(b, t); N = q * np.sign((q * N).sum(1, keepdims=True))
    w = np.broadcast_to(np.asarray(larg, float), (n,))[:, None] / 2; e = np.minimum(.0013, w * .30); sp_ = np.broadcast_to(np.asarray(sp, float), (n,))[:, None]; prof = [(-1, 0, 0), (-1, 0, .60), (-1, 1, 1.), (0, 0, 1.07), (1, -1, 1.), (1, 0, .60), (1, 0, 0)]; giu = np.broadcast_to(np.asarray(giu, float), (n,))[:, None]; R = np.stack([C + b * (w * x + e * d) + N * (sp_ * h - giu * abs(x)) for x, d, h in prof], 1); k = len(prof)
    Q = np.concatenate([R, R[:1]]) if chiusa else R; F, UV, ti = [], [], []; pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[n // 2], axis=0), axis=1))]; pl -= pl[-1] / 2; pl = np.r_[pl, pl[-1] + np.linalg.norm(R[n // 2, -1] - R[n // 2, 0])]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, 3], axis=0), axis=1))]
    for i in range(len(Q) - 1):
        i2 = (i + 1) % n
        for j in range(k if intera else k - 1): j2 = (j + 1) % k; F.append((i * k + j, i2 * k + j, i2 * k + j2, i * k + j2)); UV += [(pl[j], l[i]), (pl[j], l[i + 1]), (pl[j + 1], l[i + 1]), (pl[j + 1], l[i])]; ti.append(1 if j in (1, 4) else 0)
    if not chiusa:
        for i, v in ((0, 0), (n - 1, 1)): f = [i * k + j for j in range(k)]; f = f if v else f[::-1]; F.append(tuple(f)); UV += [(pl[x % k], l[i] + (.003 if v else -.003) * (0 < x % k < k - 1)) for x in f]; ti.append(1)
    p = L.Pezzo(R.reshape(-1, 3), F, UV, ti, mat, nome); v = p.V; f = F[2]
    if np.cross(v[f[1]] - v[f[0]], v[f[3]] - v[f[0]]) @ N[0] < 0: L._rovescia(p)
    p.angolo = 52; p.densita = 1.25; p.xb = pl[4]; p.lungo = l[-1]; p.l = l; p.colonne = k; p.sp = float(np.max(sp)); T = tela.Tela(p, passo=.0004); ax = np.abs(T.X); T.colore((.075, .050, .038), .82 * liscio(ax, pl[5] - .0004, pl[5] + .0003))      # la costa del taglio, brunita
    if cucita and np.ndim(larg) == 0:
        for s in (-1, 1): x = s * (pl[4] - bordo); xr = s * (pl[4] - .0012); T.linea([(xr, .0), (xr, l[-1])], .0009, -.0005); T.cucitura([(x, .004), (x, l[-1] - .004)], *punto, mat='corda')
    return p
def fibbia(C, N, T, larg, nome, r=.0022, alta=.50, m=16, lati=6, rullo=True):
    """fibbia fusa: telaio a D schiacciato (barra dritta dietro, arco davanti), rullo dove poggia l'ardiglione, ardiglione che nasce dalla barra. T: verso la punta della cinghia"""
    C, N = np.asarray(C, float), nz(N); T = nz(np.asarray(T, float) - N * (np.asarray(T, float) @ N)); B = np.cross(T, N); w, h = larg / 2 + r * 1.7, larg * alta; a = np.linspace(0, 2 * np.pi, m, endpoint=False) + np.pi / m; c, s = np.cos(a), np.sin(a); x = np.sign(c) * np.abs(c) ** np.where(s > 0, .62, .34) * w; y = np.sign(s) * np.abs(s) ** np.where(s > 0, .70, .40) * h
    rr = r * (1 + .42 * np.clip(y / h, 0, 1) - .10 * np.clip(-y / h, 0, 1)); o = [L.tubo(C + B * x[:, None] + T * y[:, None] + N * (r * .8 + .0014 * (1 - (x / w) ** 2))[:, None], rr, lati, chiuso=True, mat='ottone', su=N, schiaccia=.80)]
    if rullo: u = np.linspace(-1, 1, 4); o.append(L.tubo(C + B * (u * w * .66)[:, None] + T * h * .98 + N * (r * .8 + .0014), r * 1.62, 7, mat='ottone', su=N))
    u = np.array([-1.04, -.98, -.72, .0, .72, 1.08, 1.20]); o.append(L.tubo(C + T * (u * h)[:, None] + N * (r * A([.4, 2.3, 2.6, 2.2, 2.4, 2.7, 1.5]))[:, None], r * A([1.05, 1.15, .95, .80, .74, .62, .30]), 5, mat='ottone', su=N, schiaccia=.85)); return insieme(o, nome)
def puntale(C, N, T, larg, sp, lungo=.024, nome='punta'):
    """punta d'ottone della cinghia: scatolina ribattuta che abbraccia il cuoio, con riga incisa e bottoncino. C: dove comincia, T: verso la fine"""
    C, N = np.asarray(C, float), nz(N); T = nz(np.asarray(T, float) - N * (np.asarray(T, float) @ N)); B = np.cross(T, N); u = A([0, .02, .10, .55, .74, .88, .965, 1.]); c = C + T * (u * lungo)[:, None] + N * sp * .5; R = ovale(c, B, N, larg / 2 * A([1.00, 1.07, 1.07, 1.04, .84, .54, .26, .10]), sp * .5 + A([.0002, .0011, .0012, .0012, .0012, .0011, .0009, .0004]), 12, 4.5, gira=np.pi / 12)
    p = loft(R, 'ottone', 'p', [1] + [0] * 6, tappo=(True, True), angolo=40); t = tela.Tela(p, passo=.0003); [t.linea([(-.1, y), (.1, y)], .0011, -.0005) for y in (lungo * .17, lungo * .24)]; b = L.tornio([(.0, -.0026), (.0021, -.0014), (.0026, .0004), (.0019, .0020), (.0, .0029)], 8, (c[-1] + T * .0016, T), 'ottone', 'b', su=N); return insieme([p, b], nome)
# ------------------------------------------------------------------ le superfici vere sotto le cinture
MOBILI = ('Manto', 'Gonna'); NON_SOTTO = ('bus_scarsella', 'bus_cing', 'bus_linguetta', 'bus_bretella', 'bus_scaglia', 'bus_cern', 'bus_farsetto')
_pezzi, _so = None, {}
class Sotto:
    """i pezzi veri degli altri su cui poggiano cinture e ganci: raggio della faccia più esterna attorno all'asse del busto e pesi delle ossa in quel punto (la stoffa mobile conta come l'osso a cui è cucita)"""
    def __init__(s, pre, senza=NON_SOTTO):
        global _pezzi
        from raggi import Raggi; from vedi import triangoli; g = SC.costruisci()['genitore']
        if _pezzi is None: _pezzi = IO.altri('armi', sagome=False, solo=('busto', 'stoffe', 'gambe'))
        def capo(n):
            while n.startswith(MOBILI): n = g.get(n, 'Hips')
            return n
        q = [p for p in _pezzi if p.nome.startswith(pre) and not (senza and p.nome.startswith(senza))]; s.ossa = sorted({capo(n) for p in q for n in p.W}); V, T, W, o = [], [], [], 0
        for p in q:
            w = np.zeros((len(p.V), len(s.ossa)), np.float32)
            for n, x in p.W.items(): w[:, s.ossa.index(capo(n))] += x
            t = triangoli(p)[0]; V.append(p.V); T.append(t + o); W.append(w); o += len(p.V)
        s.vuoto = not q
        if q: s.T, s.W = np.concatenate(T), np.concatenate(W); s.W /= np.maximum(s.W.sum(1, keepdims=True), 1e-6); s.V = np.concatenate(V); s.R = Raggi(s.V, s.T)
    def __call__(s, th, z, R0=.42):
        """-> raggio (nan dove non c'è niente), pesi (n, ossa)"""
        th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float)); th, z = th.ravel(), z.ravel()
        if s.vuoto: return np.full(len(th), np.nan), np.zeros((len(th), max(len(s.ossa), 1)), np.float32)
        D = np.stack([-np.sin(th), np.cos(th), 0 * th], -1); O = np.stack([0 * th, 0 * th + M.Y0, z], -1) - D * R0; h = s.R.sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); ok = (h['primID'] >= 0) & (h['tfar'] < R0 - .03); r = np.where(ok, R0 - h['tfar'], np.nan); f = s.T[np.where(ok, h['primID'], 0)]; u, v = h['u'][:, None], h['v'][:, None]; return r, (s.W[f[:, 0]] * (1 - u - v) + s.W[f[:, 1]] * u + s.W[f[:, 2]] * v) * ok[:, None]
def sotto(*pre, tutto=False):
    """tutto=True: contano anche cinghie, scarselle e linguette (servono a chi ci pende davanti, non a chi ci si stringe sopra)"""
    k = pre + (tutto,)
    if k not in _so: _so[k] = Sotto(pre, () if tutto else NON_SOTTO)
    return _so[k]
POSE_CINTURE = [('Idle', 1.), ('Idle', 5.), ('Guardia', 1.), ('Guardia', 4.5), ('Walk', 0.), ('Walk', .3), ('Walk', .6), ('Walk', .9), ('Run', 0.), ('Run', .12), ('Run', .24), ('Run', .37), ('Run', .5), ('Run', .62), ('StrafeL', .5), ('StrafeR', .5), ('WalkBack', .5), ('L1', .35), ('L2', .35), ('L3', .5), ('Block', 1.), ('H', .45)]
class Giro:
    """cintura stretta sui pezzi veri. Per ogni angolo i due bordi poggiano sulla superficie che hanno sotto (mai dentro, con l'aria minima) e i pesi sono COPIATI da quella superficie punto per punto: così la cintura la segue in ogni posa, qualunque siano corazza e stoffa di quel giorno"""
    NQ = 13
    def __init__(s, zf, larg, base, pre, aria=.0007, n=240, chiudi=6., morbido=2.0, sfuma=8., gobba=.0045, rigida=None):
        from scipy.ndimage import gaussian_filter1d as g1, maximum_filter1d as mx, minimum_filter1d as mn
        s.larg, s.n, s.pre = larg, n, pre; s.th = np.arange(n) / n * 2 * np.pi; s.z = zf(s.th); x = np.linspace(-1, 1, s.NQ); gr = 360. / n; G_ = lambda v, gradi: g1(v, gradi / gr, axis=0, mode='wrap'); so = sotto(*pre); s.ossa = so.ossa; r, W = np.zeros((n, s.NQ)), np.zeros((n, s.NQ, max(len(so.ossa), 1)))
        for k, d in enumerate(x * larg / 2): ri, wi = so(s.th, s.z + d * .97); r[:, k] = np.where(np.isnan(ri), base(s.th, s.z + d * .97), ri); W[:, k] = wi
        def tesa(c):
            """tirata lungo il giro: scavalca le valli strette, segue le forme larghe, non entra mai in quello che ha sotto"""
            k = int(round(chiudi / gr)) * 2 + 1; v = G_(mn(mx(c, k, mode='wrap'), k, mode='wrap'), morbido)
            for _ in range(3): v = v + G_(mx(np.maximum(c - v, 0), int(round(3 / gr)) * 2 + 1, mode='wrap'), 1.2)
            return v
        ax = np.abs(x); b0, b1 = tesa(r[:, x < -.74].max(1)), tesa(r[:, x > .74].max(1))                                                      # i due bordi poggiano ognuno sul suo
        for _ in range(4):                                                                                                                     # in mezzo si alza solo quanto basta, al massimo di `gobba`
            i_, l_ = np.where(x < 0)[0], np.where(x >= 0)[0]; bo = np.where(x[None] < 0, b0[:, None], b1[:, None]); q = (r - bo * ax) / np.maximum(1 - ax, .15); ce = tesa(np.maximum(q[:, ax < .80].max(1), (b0 + b1) / 2)); tr = np.maximum(ce - (b0 + b1) / 2 - gobba, 0); b0, b1 = b0 + G_(tr, 1.) * 1.02, b1 + G_(tr, 1.) * 1.02
            if tr.max() < 2e-4: break
        s.c = (b0 + b1) / 2 + aria; s.m = (b1 - b0) / larg; s.b = np.maximum(ce - (b0 + b1) / 2, 0); W = W if rigida is None else np.repeat(W[:, [int(round((rigida + 1) / 2 * (s.NQ - 1)))]], s.NQ, 1); W = G_(W, sfuma)      # rigida: tutta la larghezza segue la quota scelta (-1 basso, 1 alto), il cuoio non si storce di traverso
        for _ in range(3): W[:, 1:-1] = (W[:, :-2] + 2 * W[:, 1:-1] + W[:, 2:]) / 4
        s.W = W / np.maximum(W.sum(2, keepdims=True), 1e-6)
    def adatta(s, tetto=.0065, visto=.0022):
        """prova la cintura nelle mosse vere (ws/mosse) e la scosta quanto basta dove, muovendosi, lame o stoffa le passerebbero davanti; senza mosse resta com'e'"""
        from scipy.ndimage import gaussian_filter1d as g1, maximum_filter1d as mx
        try: import armi_misure as AM; AM._mosse()
        except Exception as e: print('  cintura non provata nelle mosse:', e); return s
        from raggi import Raggi; so = sotto(*s.pre); q = s.th[::2]; X_ = A([-.94, 0., .94]); P = np.stack([s.p(q, x) for x in X_], 1).reshape(-1, 3); N = np.repeat(s.nor(q), 3, 0); w = np.stack([s.pesi(q, x) for x in X_], 1).reshape(-1, len(s.ossa)); zz = so.V[so.T][..., 2]; T = so.T[(zz.max(1) > s.z.min() - .075) & (zz.min(1) < s.z.max() + .06)]; i, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); V, W = so.V[i], so.W[i]; su = np.zeros(len(P)); qu = np.full(len(P), '', dtype=object)
        for m, t in POSE_CINTURE:
            if m not in AM._Z: continue
            Mo = AM.matrici(m, t); K = np.stack([Mo[n] for n in s.ossa]); de = lambda V, W: np.einsum('vo,oij,vj->vi', W, K[:, :3, :3], V) + W @ K[:, :3, 3]; E = de(P, w); n_ = nz(np.einsum('vo,oij,vj->vi', w, K[:, :3, :3], N)); h = .03 - Raggi(de(V, W), T).distanza(E + n_ * .03, -n_, .03); h = np.where(np.isfinite(h) & (h < .013), h, 0); qu = np.where(h > su, f'{m} {t}', qu); su = np.maximum(su, h)
        s.grezzo, s.quale = su.reshape(-1, 3), qu.reshape(-1, 3)
        su = np.clip(su - visto, 0, tetto).reshape(-1, 3); su = np.stack([np.interp(s.th, np.r_[q, 2 * np.pi], np.r_[su[:, k], su[0, k]]) for k in range(3)], 1); gr = 360. / s.n; su = g1(mx(su, int(round(5 / gr)) * 2 + 1, axis=0, mode='wrap'), 2.2 / gr, axis=0, mode='wrap'); lo, me, al = su.T; s.c = s.c + (lo + al) / 2; s.m = s.m + (al - lo) / s.larg; s.b = np.clip(s.b + np.maximum(me - (lo + al) / 2, 0), 0, .0060); s.scostata = su; return s
    def sezioni(s, base=44, massimo=68, tol=.0006):
        """angoli delle sezioni della maglia: radi dove la cintura e' tonda, fitti dove scavalca un orlo"""
        n = s.n; P = np.stack([s.p(s.th, x) for x in (-1., 0., 1.)], 1); I = sorted(set(np.round(np.arange(base) * n / base).astype(int) % n))
        while len(I) < massimo:
            be, dove = tol, None
            for a, b in zip(I, I[1:] + [I[0] + n]):
                if b - a < 2: continue
                j = np.arange(a + 1, b); u = ((j - a) / (b - a))[:, None, None]; d = np.linalg.norm(P[j % n] - (P[a] * (1 - u) + P[b % n] * u), axis=2).max(1); k = int(np.argmax(d))
                if d[k] > be: be, dove = d[k], int(j[k] % n)
            if dove is None: break
            I = sorted(I + [dove])
        return s.th[I]
    def _i(s, v, th): x = (np.asarray(th, float) % (2 * np.pi)) / (2 * np.pi) * s.n; i = np.floor(x).astype(int); a = (x - i).reshape(np.shape(x) + (1,) * (v.ndim - 1)); return v[i % s.n] * (1 - a) + v[(i + 1) % s.n] * a
    def stringi(s, th0, th1, quanto, sfuma=7.):
        """dentro l'arco (gradi) la cintura rientra di `quanto`: serve dove passa sotto altra stoffa e non si vede"""
        g = np.degrees(s.th); s.c = s.c - quanto * liscio(g, th0, th0 + sfuma) * liscio(g, th1, th1 - sfuma); return s
    def su(s, th): th = np.asarray(th, float); m = s._i(s.m, th); k = 1 / np.sqrt(1 + m * m); return np.stack([m * k * np.sin(th), -m * k * np.cos(th), k], -1)
    def _p(s, th, h): th = np.asarray(th, float); m = s._i(s.m, th); k = 1 / np.sqrt(1 + m * m); r = s._i(s.c, th) + m * k * h; return np.stack([r * np.sin(th), M.Y0 - r * np.cos(th), s._i(s.z, th) + h * k], -1)
    def tan(s, th): th = np.asarray(th, float); return nz(s._p(th + .02, 0.) - s._p(th - .02, 0.))
    def nor(s, th): return nz(np.cross(s.tan(th), s.su(th)))
    def gobba(s, th): return s._i(s.b, th)
    def p(s, th, x=0., g=0.):
        """punto della faccia interna: x da -1 (bordo basso) a 1 (bordo alto), staccato di g verso fuori"""
        th, x, g = np.broadcast_arrays(*(np.asarray(v, float) for v in (th, x, g))); return s._p(th, x * s.larg / 2) + s.nor(th) * (g + s._i(s.b, th) * (1 - np.clip(np.abs(x), 0, 1)))[..., None]
    def pesi(s, th, x=0.):
        th, x = np.broadcast_arrays(np.asarray(th, float), np.asarray(x, float)); k = np.clip((x + 1) / 2, 0, 1) * (s.NQ - 1); j = np.minimum(k.astype(int), s.NQ - 2); a = (k - j)[..., None]; w = s._i(s.W, th); w = np.take_along_axis(w, j[..., None, None], -2)[..., 0, :] * (1 - a) + np.take_along_axis(w, j[..., None, None] + 1, -2)[..., 0, :] * a; return w / np.maximum(w.sum(-1, keepdims=True), 1e-6)
    def veste(s, pz, th=None, x=0., **altre):
        """dà al pezzo i pesi della cintura: punto per punto, o tutti uguali (rigido) se th è dato"""
        V = pz.V; t = np.arctan2(V[:, 0], -(V[:, 1] - M.Y0)); w = s.pesi(t, (V[:, 2] - s._i(s.z, t)) / (s.larg / 2)) if th is None else np.broadcast_to(s.pesi(float(th), x), (len(V), len(s.ossa))); return pz.pesi(**{n: w[:, i].copy() for i, n in enumerate(s.ossa) if w[:, i].max() > .004})
def mescola(pz, a, b, t):
    """pesi a*(1-t) + b*t, con a e b dizionari {osso: numero o vettore} e t numero o vettore"""
    n = len(pz.V); t = np.broadcast_to(np.asarray(t, float), (n,)); W = {}
    for d, k in ((a, 1 - t), (b, t)):
        for o, w in d.items(): W[o] = W.get(o, 0) + np.broadcast_to(np.asarray(w, float), (n,)) * k
    return pz.pesi(**{o: w for o, w in W.items() if w.max() > .004})
def uniformi(G, th, x=0.): return {n: float(w) for n, w in zip(G.ossa, G.pesi(float(th), x)) if w > .004}
# ------------------------------------------------------------------ cinture
def zc(th):
    """quota della cintura d'arme: alta a destra, bassa a sinistra dove pesa la spada; davanti a sinistra scende tardi, cosi' resta sulle lame alte e la coscia che sale non la porta via"""
    th = np.asarray(th, float); return 1.040 - .034 * np.sin(th - .15) + .016 * campana(np.degrees(np.arctan2(np.sin(th), np.cos(th))), 38., 28.)
_giri = {}
def vita():
    """cintura di vita: mezzeria a q 1.122, sopra corazza, falde e mantello"""
    if 'vita' not in _giri: _giri['vita'] = Giro(lambda t: 1.122 + 0 * t, .041, lambda t, z: M.busto(t, z) + .003, ('bus', 'sto')).adatta()
    return _giri['vita']
def arme():
    """cintura d'arme: poggia sulle falde; dove passa sotto le code del mantello rientra e non si vede"""
    if 'arme' not in _giri: g = Giro(zc, .032, M.falda, ('bus',), sfuma=6., rigida=.35).adatta(); a, b = orli(); _giri['arme'] = g.stringi(a + 1, b - 1, .0090)
    return _giri['arme']
_orli = []
def orli():
    """angoli (gradi) dove cominciano, a sinistra e a destra, le code del mantello all'altezza della cintura d'arme"""
    if not _orli:
        th = rad(np.arange(0, 360, 2.)); g = np.degrees(th); c = np.zeros(len(th), bool)
        for d in (-.010, 0, .010): r = sotto('sto')(th, zc(th) + d)[0]; c |= np.nan_to_num(r) > M.falda(th, zc(th) + d) + .003
        sx, dx = g[c & (g > 100) & (g < 180)], g[c & (g >= 180) & (g < 260)]; _orli.extend([sx.min() if len(sx) else 138., dx.max() if len(dx) else 232.])
    return _orli
def pc(th, g=0.): return arme().p(th, 0., g)
def nc(th): return arme().nor(th)
def pv(th, g=0., x=0.): return vita().p(th, x, g)
def nv_(th): return vita().nor(th)
SV, SA = .0044, .0038                                                                # spessore del cuoio: cintura di vita, cintura d'arme
def passante(G, th, sp, larg=.011, nome='passante', spg=.0024, mat='cuoio', extra=0.):
    """anello di cuoio attorno alla cintura: scavalca i due bordi e rientra dietro"""
    x = A([-1.02, -1.09, -1.02, 0, 1.02, 1.09, 1.02]); g = A([-.0004, sp * .55, sp + .0006, sp * 1.10 + .0004, sp + .0006, sp * .55, -.0004]) + A([0, .3, 1, 1, 1, .3, 0]) * extra; C = G.p(np.full(7, float(th)), x, g); N = nz(G.nor(np.full(7, float(th))) * A([.2, .35, .9, 1, .9, .35, .2])[:, None] + G.su(np.full(7, float(th))) * A([-1, -1, -.45, 0, .45, 1, 1])[:, None]); p = fettuccia(C, N, larg, spg, mat, nome, cucita=False, B=np.broadcast_to(G.tan(float(th)), (7, 3))); T = p.tele[0]; T.cucitura([(0, .006), (0, p.lungo - .006)], .0060, .0040, .0008, mat='corda') if larg < .014 else [T.cucitura([(s * (p.xb - .0030), .004), (s * (p.xb - .0030), p.lungo - .004)], .0064, .0044, .0008, mat='corda') for s in (-1, 1)]; return p
def cinture():
    o = []; G = vita(); th = G.sezioni(); b = fettuccia(G.p(th), G.nor(th), .041, SV, 'cuoio_chiaro', 'arm_vita', chiusa=True, B=G.su(th), giu=G.gobba(th), bordo=.0054, punto=(.0086, .0060, .00115)); T = b.tele[0]; b.densita = 1.4; o.append(G.veste(b))
    a0 = rad(24); yb = lambda gradi: float(np.interp(gradi, np.r_[np.degrees(th), 360], b.l)); [T.ribattino(x, yb(33.), .0038, .0018, mat='ottone') for x in (-.0095, .0095)]; T.linea([(-.03, yb(37.5)), (.03, yb(37.5))], .0014, -.0007)      # il cuoio rimboccato sulla barra della fibbia, ribattuto
    C, N, t = G.p(a0, 0, SV * 1.07), G.nor(a0), -G.tan(a0); f = fibbia(C, N, t, .041, 'arm_vita_fibbia', r=.0027, alta=.56); f.densita = 1.5; o.append(G.veste(f, a0))
    u = np.linspace(0, 1, 9); a = a0 + rad(3.5) - rad(31) * u; cd = fettuccia(G.p(a, 0, SV * 1.07 + .0004 + .0016 * np.sin(np.pi * np.clip(u * 3.2, 0, 1)) + .0006 * np.sin(np.pi * u)), G.nor(a), .0375, .0036, 'cuoio_chiaro', 'arm_vita_capo', B=G.su(a), giu=G.gobba(a) * .9, bordo=.0050, punto=(.0082, .0056, .0010)); T2 = cd.tele[0]; [(T2.ribattino(0, .024 + .0165 * i, .0026, -.0022, mat='nero', sede=False), T2.linea([(-.0035, .024 + .0165 * i), (.0035, .024 + .0165 * i)], .006, -.0005)) for i in range(4)]; cd.densita = 1.4; o.append(G.veste(cd))
    ap = a0 - rad(17.5); q = passante(G, ap, SV * 1.07 + .0042, .0120, 'arm_vita_passante', .0026, 'cuoio_chiaro'); o.append(G.veste(q, ap))
    # il capo rimboccato dietro la cintura esce sotto e pende davanti, sopra la cintura d'arme, con la punta d'ottone
    u = np.linspace(0, 1, 12); an = rad(-5.5) + rad(2.6) * u + rad(1.2) * np.sin(u * 4.4); z = 1.1080 - .1130 * u; r = np.nanmax(np.stack([np.nan_to_num(sotto('bus')(an, z + d)[0]) for d in (-.006, 0, .006)]), 0); H = arme(); ra = np.hypot(*(H.p(an, 0, SA * 1.1)[:, :2] - [0, M.Y0]).T); k = liscio(np.abs(z - zc(an)), .026, .015); r = np.maximum(r + .0010, (ra + .0010) * k + (r + .0010) * (1 - k)); from scipy.ndimage import gaussian_filter1d as g1; r = np.maximum(r, g1(r, 1., mode='nearest')) + .0022 * np.sin(u * 3.0) * u; r[0] = min(r[0], np.hypot(*(G.p(an[0], -.7)[:2] - [0, M.Y0])) - .0035); P = np.stack([r * np.sin(an), M.Y0 - r * np.cos(an), z], -1); N = np.stack([np.sin(an), -np.cos(an), 0 * an + .15], -1); pe = fettuccia(P, N, .034, .0030, 'cuoio_chiaro', 'coda', cucita=True, bordo=.0046, intera=True); T2 = pe.tele[0]; [T2.ribattino(0, pe.lungo - .040 - .0165 * i, .0026, -.0020, mat='nero', sede=False) for i in range(4)]; t = nz(P[-1] - P[-2]); pu = puntale(P[-1] - t * .004, nz(N[-1] - t * (N[-1] @ t)), t, .034, .0030, .026); co = insieme([pe, pu], 'arm_vita_coda'); co.densita = 1.4
    v = co.V; t = np.arctan2(v[:, 0], -(v[:, 1] - M.Y0)); so = sotto('bus'); zz = np.linspace(.985, 1.115, 27); w = so(np.full(27, rad(-4.)), zz)[1]; w = g1(w, 2.5, axis=0, mode='nearest'); W = np.stack([np.interp(v[:, 2], zz, w[:, i]) for i in range(w.shape[1])], 1); W /= W.sum(1, keepdims=True); o.append(co.pesi(**{n: W[:, i] for i, n in enumerate(so.ossa) if W[:, i].max() > .004}))
    # cintura d'arme
    G = H; th = G.sezioni(); b = fettuccia(G.p(th), G.nor(th), .032, SA, 'cuoio', 'arm_arme', chiusa=True, B=G.su(th), giu=G.gobba(th), bordo=.0044, punto=(.0078, .0054, .0010)); o.append(G.veste(b)); a1 = rad(-25); C, N, t = G.p(a1, 0, SA * 1.07), G.nor(a1), G.tan(a1); f = fibbia(C, N, t, .033, 'arm_arme_fibbia', r=.0025, alta=.60); f.densita = 1.4; o.append(G.veste(f, a1))
    u = np.linspace(0, 1, 8); a = a1 - rad(4) + rad(18.5) * u; g = SA * 1.07 + .0004 + .0014 * np.sin(np.pi * np.clip(u * 3., 0, 1)); cd = fettuccia(G.p(a, 0, g), G.nor(a), .0295, .0032, 'cuoio', 'coda', B=G.su(a), giu=G.gobba(a) * .9, bordo=.0040, punto=(.0074, .0050, .0009)); T2 = cd.tele[0]; [T2.ribattino(0, .024 + .015 * i, .0024, -.0020, mat='nero', sede=False) for i in range(3)]; t = G.tan(a[-1]); pu = puntale(G.p(a[-1], 0, g[-1]) - t * .004, G.nor(a[-1]), t, .0295, .0032, .024); co = insieme([cd, pu], 'arm_arme_coda'); o.append(G.veste(co)); ap = a1 + rad(9.); q = passante(G, ap, SA * 1.07 + .0038, .0110, 'arm_arme_passante', .0024); o.append(G.veste(q, ap)); return o
json_ossa = {}
def osso(p, y, z, padre='Hips'): return dict(padre=padre, p=SC.b2g(p).round(5).tolist(), y=SC.b2g(nz(y)).round(5).tolist(), z=SC.b2g(nz(z)).round(5).tolist())
# ------------------------------------------------------------------ fodero
# Fodero di una bastarda appeso alla cintura d'arme: inclinato indietro di 45 gradi e fuori di 3 (così in corsa la gamba non lo tocca mai), girato sull'asse di ROT perché di spalle e di fianco si veda la faccia larga e non il taglio.
ROT, _al = rad(68.), rad(45.); FD = nz(A([np.tan(rad(3.)) * np.cos(_al), np.sin(_al), -np.cos(_al)])); _o = nz(A([1., 0, 0]) - FD * FD[0]); _q = np.cross(FD, _o); _q = _q * np.sign(_q[1]); FN = _o * np.cos(ROT) + _q * np.sin(ROT); FW = np.cross(FD, FN); FW = FW if FW[1] < 0 else -FW; LF = .92      # verso della punta, faccia in fuori, larghezza (verso davanti)
def molla_vera(f=os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../gioco/js/molle.js')):
    """la molla del gioco ferma sul pavimento la punta VERA del fodero? Se no guarda un punto 70 cm sotto l'anca: in ginocchio alzerebbe il fodero a mezz'aria, e allora se ne prende solo metà (in capriola e a terra la punta affonda lo stesso). La riga giusta, in _catena: else if (nome === 'Fodero') { l = 0.87; dir.set(0, l, 0); }"""
    import re
    try: return bool(re.search(r"nome === 'Fodero'\)\s*\{\s*l = 0?\.\d+;\s*dir\.set\(0, l, 0\)", open(f).read()))
    except OSError: return False
FB = A([.226, -.020, 1.050]); FODERO = {'Fodero': 1.} if molla_vera() else {'Fodero': .55, 'Hips': .45}                    # bocca (la x la decide appoggia_fodero) e pesi
fr = curva([0, .10, .45, .80, .92], [.0302, .0296, .0256, .0202, .0170]); fs = curva([0, .10, .45, .80, .92], [.0132, .0129, .0118, .0104, .0091])
_u = A([1., .93, .74, .44, .13, 0., -.13, -.44, -.74, -.93]); _u = np.r_[_u, -_u]; _v = np.sign(np.r_[np.ones(10), -np.ones(10)]) * np.where(np.abs(_u) > .99, 0, (1 - np.abs(_u) ** 1.9) ** .80 + .10 * (np.abs(_u) < .01) - .05 * (np.abs(np.abs(_u) - .13) < .01))
def anello_fodero(t, g=0., m=None):
    """sezione a mandorla: taglio stretto, due facce quasi piatte e la costola in mezzo. t dalla bocca, g quanto sta sopra al cuoio"""
    t = np.atleast_1d(np.asarray(t, float)); g = np.broadcast_to(np.asarray(g, float), t.shape); u, v = (_u, _v) if m is None else (np.cos(np.arange(m) / m * 2 * np.pi), None); v = np.sign(np.round(np.sin(np.arange(m) / m * 2 * np.pi), 6)) * (1 - np.minimum(np.abs(u), 1) ** 1.9) ** .80 if v is None else v; a = (fr(t) + g)[:, None] * u; b = (fs(t) + g)[:, None] * v; return (FB + FD * t[:, None])[:, None] + a[..., None] * FW + b[..., None] * FN
def appoggia_fodero(margine=.0022):
    """sposta la bocca in x finché il fodero sfiora cintura, falde e cosciale veri senza entrarci"""
    G = arme(); t = np.linspace(-.004, .60, 40)
    for _ in range(8):
        P = anello_fodero(t, .0032).reshape(-1, 3); th = np.arctan2(P[:, 0], -(P[:, 1] - M.Y0)); r = np.hypot(P[:, 0], P[:, 1] - M.Y0); ob = np.nanmax(np.stack([np.nan_to_num(sotto(k, tutto=True)(th, P[:, 2])[0]) for k in ('bus', 'gam', 'sto')]), 0); q = G.p(th, 0, SA * 1.1); su_ = np.abs(P[:, 2] - q[:, 2]) < .021; ob = np.where(su_, np.maximum(ob, np.hypot(q[:, 0], q[:, 1] - M.Y0)), ob); d = (ob + margine - r) / np.clip(np.sin(th), .35, 1); d = np.where(ob > 0, d, -.05); k = d.max(); FB[0] += k * .9
        if abs(k) < 2e-4: break
    return FB
def fodero():
    appoggia_fodero(); o = []; t = np.r_[.0605, .074, .150, .256, .285, .40, .54, .68, .79, .826]; p = loft(anello_fodero(t), 'cuoio', 'f', angolo=34); T = tela.Tela(p, passo=.0005); per = lambda y: float(np.interp(y, t - t[0], [np.linalg.norm(np.diff(np.r_[r, r[:1]], axis=0), axis=1).sum() for r in anello_fodero(t)])); Y1 = t[-1] - t[0]; ys = np.linspace(.0, Y1, 26); pe = A([per(y) for y in ys]); q4 = np.interp(T.Y, ys, pe) / 4      # x = 0 taglio dietro, x = -per/4 mezzeria della faccia in fuori, +per/4 di quella verso la gamba
    g_ = np.random.default_rng(8); ond = sum(np.sin(T.X * a_ + T.Y * b_ + c_) for a_, b_, c_ in g_.uniform([-160, -90, 0], [160, 90, 6.3], (7, 3))) / 7; T.colore((.098, .064, .046), .93 + .05 * ond); T.colore((.165, .108, .076), .38 * liscio(ond, .12, .42)); costa = np.minimum(np.abs(np.abs(T.X) - q4), np.minimum(np.abs(T.X), np.abs(np.abs(T.X) - 2 * q4)) + .0008); T.maschera('nero', .84 - .62 * liscio(costa, .0030, .0006) * liscio(ond, -.25, .25)); T.colore((.30, .205, .140), .60 * liscio(costa, .0022, .0003) * liscio(ond, -.12, .34))      # cuoio quasi nero, unto; consumato solo sul filo della costola e dei tagli, a tratti
    for k in (-1, 1):
        for d in (.0062, .0078): T.linea([(k * p_ / 4 + d * e_, y) for e_ in (1,) for y, p_ in zip(ys, pe)], .0009, -.0005); T.linea([(k * p_ / 4 - d, y) for y, p_ in zip(ys, pe)], .0009, -.0005)      # doppio filetto impresso ai lati della costola
    T.cucitura([(.0040, y) for y in np.linspace(.010, Y1 - .010, 20)], .0082, .0056, .0010, mat='corda'); T.maschera('fuliggine', .80 * liscio(T.Y + .010 * np.sin(T.X * 90) + .006 * np.sin(T.X * 210), .066, .004)); xs = T.x1 - .006
    for _ in range(22): y = g_.uniform(.08, .76); x = g_.uniform(-xs, xs) * .9; l = g_.uniform(.012, .06); a = g_.uniform(-.45, .45); sg = [(x, y), (x + l * np.sin(a), y + l * np.cos(a))]; T.linea(sg, .0010, -.0005); T.colore((.26, .175, .120), .50 * np.clip(1 - np.abs((T.X - x) * np.cos(a) - (T.Y - y) * np.sin(a)) / .0011, 0, 1) * (np.abs((T.X - x) * np.sin(a) + (T.Y - y) * np.cos(a) - l / 2) < l / 2))
    o.append(p); m = len(_u); punta = np.clip(1 - np.abs(_u) * 1.15, 0, 1) ** 1.3 - .25
    # cappa: labbro svasato, cordone, corpo con due righe, orlo basso a punta di fiamma
    tb = A([-.0050, -.0008, .0060, .0100, .0135, .0170, .0480, .0600]); g = A([.0054, .0052, .0022, .0036, .0036, .0020, .0020, .0018]); R = anello_fodero(np.clip(tb, 0, 1), g) + FD * np.where(tb < 0, tb, 0)[:, None, None]; R[-1] += FD * (.020 * punta)[:, None]; bo = loft(np.concatenate([R, (R[-1] - FD * .0004 - (R[-1] - R[-1].mean(0)) * .08)[None]]), 'ottone', 'b', [1, 0, 0, 1, 0, 0, 0, 1], angolo=36); T = tela.Tela(bo, passo=.0004); [T.linea([(-.2, y), (.2, y)], .0016, -.0007) for y in (.0300, .0335)]; T.maschera('fuliggine', .55 * liscio(T.Y, .022, .004)); o.append(bo)
    q = anello_fodero(A([0., 0., .045]), A([.0052, -.0030, -.0048])) - FD * A([.005, .004, 0])[:, None, None]; gola = loft(q, ['ottone', 'nero'], 'gola', [1, 0], angolo=30); f = gola.F[0]; v = gola.V[list(f[:3])]
    if np.cross(v[1] - v[0], v[2] - v[0]) @ FD > 0: L._rovescia(gola)
    o.append(gola)
    for tt in (.2540, .2860): R = anello_fodero(tt + A([-.0030, -.0022, .0, .0022, .0030]), A([-.0003, .0020, .0030, .0020, -.0003]), 14); o.append(loft(R, 'ottone', 'filetto', [0, 1, 1, 0], angolo=50))      # due cerchietti d'ottone: tra loro sta il pendaglio lungo, che non può scorrere
    tp = np.r_[.800, .8006, .845, .880, .9010, .9155, .9250, .9310, .9365]; R = anello_fodero(np.minimum(tp, .92), .0017); c = FB + FD * tp[:, None]; sx = A([1, 1, 1.02, 1.06, 1.02, .82, .52, .26, .05]); sy = A([1, 1, 1., 1., .94, .84, .72, .55, .12]); a = ((R - R.mean(1, keepdims=True)) @ FW) * sx[:, None]; b = ((R - R.mean(1, keepdims=True)) @ FN) * sy[:, None]; R = c[:, None] + a[..., None] * FW + b[..., None] * FN; R[0] = R[0] - (R[0] - R[0].mean(0)) * .10; R[:2] -= FD * (.024 * punta)[:, None]; pu = loft(R, 'ottone', 'p', [1] + [0] * 7, angolo=36); T = tela.Tela(pu, passo=.0004); [T.linea([(-.2, y), (.2, y)], .0016, -.0006) for y in (.062, .066)]; o.append(pu)
    p = insieme(o, 'arm_fodero').pesi(**FODERO); p.densita = 1.1; o = [p]; json_ossa['Fodero'] = osso(FB + FD * .05, FD, FN); G = arme()
    # pendagli: due anelli di cuoio stretti attorno al fodero; quello alto è tenuto corto contro la cintura, quello basso pende da dietro l'anca con una cinghia e la sua fibbia
    def fascia(tt, larg, nome): m = 14; R = anello_fodero(tt, .0008, m)[0]; c = R.mean(0); q = fettuccia(R, nz(((R - c) @ FW)[:, None] * FW * .35 + ((R - c) @ FN)[:, None] * FN * 1.8), larg, .0030, 'cuoio', nome, chiusa=True, bordo=.0036, punto=(.0066, .0046, .0009)); return q.pesi(**FODERO), c
    s0, c0 = fascia(.090, .023, 'arm_sosp0'); s1, c1 = fascia(.270, .021, 'arm_sosp1'); o += [s0, s1]; a0 = float(np.degrees(np.arctan2((c0 - FW * .034)[0], -((c0 - FW * .034)[1] - M.Y0)))); a0 = rad(np.clip(a0 + 2., 100., 116.)); a1 = rad(min(132., orli()[0] - 6.))
    for i, (al, tt, larg) in enumerate(((a0, .090, .0215), (a1, .270, .0195))):
        pa = passante(G, al, SA * 1.07, larg, f'arm_pendaglio{i}', .0030); o.append(G.veste(pa, al)); su = G.p(al, -.86, SA * 1.07 + .0020); c = FB + FD * tt; gi = c - FW * (fr(tt) + .0012) + FN * (fs(tt) * .30 + .002) if i == 0 else c + FN * (fs(tt) + .0046) - FW * fr(tt) * .30; u = np.linspace(0, 1, 9 if i else 6); n0, n1 = G.nor(al), (nz(FN * .8 - FW * .6) if i == 0 else FN); mid = su * (1 - u[:, None]) + gi * u[:, None]; ti = nz(gi - su); nn = nz(n0 * (1 - u[:, None]) + n1 * u[:, None]); nn = nz(nn - ti * (nn @ ti)[:, None]); mid = mid + nn * ((.0025 if i == 0 else .0040) * np.sin(np.pi * u))[:, None]; q = fettuccia(mid, nn, larg * .94, .0030, 'cuoio', f'arm_tirante{i}', intera=True, bordo=.0034, punto=(.0066, .0046, .0009)); s = np.clip((q.V - su) @ ti / np.linalg.norm(gi - su), 0, 1); o.append(mescola(q, uniformi(G, al), FODERO, liscio(s, .04, .96)))
        if i: # fibbia a metà del pendaglio lungo, con la sua coda che scende e la punta d'ottone
            j = 3; w = float(liscio(u[j], .04, .96)); f = fibbia(mid[j] + nn[j] * .0032, nn[j], ti, larg, f'arm_tirante{i}_fibbia', r=.0019, alta=.56, m=14, lati=5); f.densita = 1.3; o.append(mescola(f, uniformi(G, al), FODERO, w)); lt = np.linalg.norm(gi - su); v = np.linspace(0, .062, 6); C = mid[j] + ti * (v + .004)[:, None] + nn[j] * (.0036 + .0024 * np.sin(np.pi * np.clip(v / .03, 0, 1)) + .0035 * liscio(v, .02, .062))[:, None]; cd = fettuccia(C, np.broadcast_to(nn[j], C.shape), larg * .90, .0026, 'cuoio', 'coda', intera=True, bordo=.0032, punto=(.0062, .0042, .0008)); [cd.tele[0].ribattino(0, y, .0020, -.0016, mat='nero', sede=False) for y in (.016, .028, .040)]; t = nz(C[-1] - C[-2]); pz = insieme([cd, puntale(C[-1] - t * .003, nn[j], t, larg * .90, .0026, .018)], f'arm_tirante{i}_coda'); s = np.clip((pz.V - su) @ ti / lt, 0, 1); o.append(mescola(pz, uniformi(G, al), FODERO, liscio(s, .04, .96)))
        else: f = fibbia(mid[2] + nn[2] * .0032, nn[2], ti, larg * .98, f'arm_tirante{i}_fibbia', r=.0018, alta=.44, m=14, lati=5); o.append(mescola(f, uniformi(G, al), FODERO, float(liscio(u[2], .04, .96))))
    return o
# ------------------------------------------------------------------ oggetti appesi
def terna(th, y=(0, 0, -1.)):
    """riferimento di un oggetto appeso: N in fuori, Y in giù, B di lato"""
    y = nz(y); n = nc(A(th)); n = nz(n - y * (n @ y)); return np.cross(y, n), y, n
def appeso(th, g=.006, libero=.010, fino=.80, pre=('bus', 'gam'), attacco=None, spess=0.):
    """perno sulla cintura e verso di caduta: il più verticale che passa davanti a orli, scarselle e stoffe veri"""
    p = pc(th, g) if attacco is None else attacco; rp = np.hypot(p[0], p[1] - M.Y0) + spess; zz = np.linspace(p[2] - .05, fino, 14); r = np.zeros(len(zz))
    for k in pre:
        for da in (-4., 0, 4.):
            for dz in (-.008, 0, .008): r = np.fmax(r, sotto(k, tutto=True)(th + rad(da), zz + dz)[0])
    r = np.maximum(r, np.where(zz > .95, M.falda(A(th), np.maximum(zz, .95)), 0)); k = min(max(.02, ((r + libero - rp) / (p[2] - zz)).max()), .34); n = A([np.sin(th), -np.cos(th), 0]); return p, nz(n * k - UP)
def borsa():
    th = rad(-66); p0 = pc(A(th), .004); y = nz(M.punto_falda(A(th), A(.955)) - M.punto_falda(A(th), A(1.06))); B, D, N = terna(th, y); G = lambda b, d, n: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Borsa'] = osso(p0, D, N); o = []
    d = A([-.006, .014, .040, .068, .088, .101, .106]); wi = A([.036, .044, .052, .056, .051, .038, .018]); sp = A([.012, .022, .033, .039, .033, .021, .008]); m = 14; h = np.arange(m) / m * 2 * np.pi - np.pi / 2; R = []
    for i in range(len(d)): c, s = np.cos(h), np.sin(h); b = np.sign(c) * np.abs(c) ** .80 * wi[i] + .004 * np.sin(d[i] * 40); n = np.where(s > 0, np.abs(s) ** .85 * sp[i], -np.abs(s) * .002) + .0020 * np.sin(c * 9 + i * .7) * np.clip(s, 0, 1) * liscio(d[i], .02, .06); dd = d[i] + .004 * c * liscio(d[i], .05, .1) + .003 * np.clip(s, 0, 1) * liscio(d[i], .06, .1); R.append(G(b, dd, n))
    p = loft(A(R), 'cuoio_chiaro', 'corpo', tappo=(False, True), angolo=70); T = tela.Tela(p, passo=.0005); x1 = T.x1 - .006; o.append(p)
    T.linea([(-x1 * .47, .0), (-x1 * .42, .16)], .003, .0010); T.linea([(x1 * .47, .0), (x1 * .42, .16)], .003, .0010); T.cucitura([(-x1 * .41, .0), (-x1 * .36, .16)], .006, .004, .0007, mat='corda'); T.cucitura([(x1 * .41, .0), (x1 * .36, .16)], .006, .004, .0007, mat='corda'); [T.linea([(x, .02), (x * 1.15 + .003, .07), (x * 1.05, .11)], .013, -.0011) for x in (-.028, .006, .031)]; T.maschera('fuliggine', .30 * liscio(T.Y, .075, .115) * (.5 + .5 * np.sin(T.X * 60 + 1)))
    # patta: nasce dietro, scavalca la cintura e scende davanti con la linguetta
    u = np.linspace(-1, 1, 9); v = A([0, .10, .21, .40, .62, .82, 1.]); U, VV = np.meshgrid(u, v); lun = .076 + .018 * np.exp(-(U / .33) ** 2) - .012 * np.abs(U) ** 3; s = VV * lun; w = np.interp(VV, [0, .2, .6, 1], [.042, .047, .055, .050]); prof_d = np.interp(s, [0, .010, .020, .10], [-.006, -.0165, -.013, .064]); prof_n = np.interp(prof_d, d, sp * 1.0) + .0052; prof_n = np.where(s < .010, np.interp(s, [0, .010], [-.001, .010]), np.where(s < .020, np.interp(s, [.010, .020], [.010, .0185]), prof_n)); n = prof_n * (1 - .62 * np.abs(U) ** 2.6) + .0012 * np.sin(U * 7 + s * 60); P = G(U * w, prof_d + .0030 * U, n); pa = L.piastra(P[::-1], sp=.0026, orlo=0, interno=0, fuori=G(0., .04, -.05), mat='cuoio', nome='patta'); T = tela.Tela(pa, passo=.0005); mt = pa.metri; q = [tuple(mt[i, 1] * [.90, 1] ) for i in range(len(v))] ; bor = [tuple(mt[i, 0] + [.0055, .0]) for i in range(len(v) - 2, -1, -1)][::-1]; sot = [tuple(mt[0, j] + [0, .0055]) for j in range(len(u))]; T.cucitura([(x + .0055, y) for x, y in mt[1:, 0][::-1]] + [(x, y + .0055) for x, y in mt[0, 1:-1]] + [(x - .0055, y) for x, y in mt[1:, -1]], .0055, .0037, .0006, mat='corda'); pa.angolo = 60; o.append(pa)
    c = G(0., .070, .0452); o.append(L.tornio([(.0070, 0), (.0078, .0018), (.0060, .0040), (.0, .0052)], 10, (G(0., .066, .0432), N), 'ottone', 'bottone')); 
    p = insieme(o, 'arm_borsa'); return [mescola(p, uniformi(arme(), th), dict(Borsa=1.), .5)]      # metà cintura, metà molla: la patta resta infilata sul cuoio
def chiave():
    th = rad(-35.5); p0, y = appeso(th, .005, .009, .92, ('bus',)); B, D, N = terna(th, y); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Chiave'] = osso(p0, D, N); o = []
    a = np.linspace(0, 2 * np.pi, 8, endpoint=False); o.append(L.tubo(G(.0075 * np.sin(a), .013 - .029 * np.cos(a), .003 + .002 * np.cos(a)), .0017, 4, True, mat='cuoio', nome='laccio', su=N))
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False); r = .0125 + .0045 * np.clip(-np.cos(a), 0, 1) ** 2; bx = r * np.sin(a) * (1 - .30 * np.clip(-np.cos(a), 0, 1)); o.append(L.tubo(G(bx, .0545 - r * np.cos(a)), .0026, 5, True, mat='ferro', nome='occhio', su=N))        # occhio a goccia
    o.append(L.tornio([(.0034, .066), (.0054, .069), (.0034, .073), (.0031, .101), (.0045, .1035), (.0031, .106), (.0030, .1285), (.0, .1295)], 7, (p0, D), 'ferro', 'canna', su=N))
    q = A([(.002, .1085), (.0175, .1085), (.0175, .1140), (.0115, .1140), (.0115, .1172), (.0190, .1172), (.0190, .1255), (.002, .1255)]); f, k = G(q[:, 0], q[:, 1], .0016), G(q[:, 0], q[:, 1], -.0016); R = np.stack([f, k]); m = loft(R, 'ferro', 'mappa', tappo=(True, True), angolo=30); o.append(m)
    p = insieme(o, 'arm_chiave'); p.densita = 1.3; return [mescola(p, uniformi(arme(), th), dict(Chiave=1.), .65 * liscio((p.V - p0) @ D, .010, .040))]
def spegnitoio():
    """spegnitoio di ferro con la campana d'ottone. Una coreggia col suo passante lo appende alla cintura d'arme: scende tesa, appoggiata alle lame, fino alla piastra di lato che e' il punto piu' in fuori; li' gira nell'anello e l'asta pende a piombo. Sta sul fianco e non dietro perche' li' la coscia, correndo, non lo investe. Undici tacche"""
    G_ = arme(); th = rad(min(max(258., orli()[1] + 7.), 262.)); p0 = G_.p(th, -.86, SA * 1.07 + .0020); rp = np.hypot(p0[0], p0[1] - M.Y0); B, D, N = terna(th, -UP); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Spegnitoio'] = osso(p0, D, N)
    d = np.linspace(.010, .400, 79); rr = np.zeros(len(d))
    for g in ('bus', 'gam', 'sto'):
        for da in (-3.5, 0., 3.5): rr = np.fmax(rr, np.nan_to_num(sotto(g, tutto=True)(th + rad(da), p0[2] - d)[0]))
    s = rr - rp; fu = float(np.clip(max(s.max() + .0078, (s + .029 * liscio(d, .33, .37)).max()), .012, .075)); db = float(np.clip(d[np.argmax(s >= s.max() - .007)] + .004, .070, .125)); k = d < db - .004; hx, hy = [0.], [0.]                 # fu: quanto l'asta sta in fuori; db: a che distanza dalla cintura sta l'anello
    for x, y in list(zip(d[k], s[k] + .0009)) + [(db, fu + .0030)]:                  # filo teso sopra quello che trova (inviluppo concavo)
        while len(hx) > 1 and (hy[-1] - hy[-2]) * (x - hx[-1]) <= (y - hy[-1]) * (hx[-1] - hx[-2]): hx.pop(); hy.pop()
        hx.append(x); hy.append(y)
    o = []; pa = G_.veste(passante(G_, th, SA * 1.07, .0150, 'arm_spegnitoio_passante', .0028), th); u = np.linspace(0, db, 8); C = np.concatenate([G(0., u, np.interp(u, hx, hy)), G(0., A([db + .0027, db + .0027, db, db - .016]), fu + A([.0016, -.0016, -.0030, -.0034]))]); n_ = np.concatenate([np.broadcast_to(N, (8, 3)), A([D * .8 + N * .6, D * .8 - N * .6, -N, -N])]); co = fettuccia(C, n_, .0125, .0026, 'cuoio', 'arm_spegnitoio_coreggia', B=np.broadcast_to(B, C.shape), intera=True, bordo=.0030, punto=(.0060, .0042, .0008)); T = co.tele[0]; T.ribattino(0, db - .012, .0026, .0016, mat='ottone'); o.append(co)
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False); o.append(L.tubo(G(.0112 * np.sin(a), db + .0108 - .0108 * np.cos(a), fu), .0023, 5, True, mat='ferro', nome='anello', su=N)); a = np.linspace(0, 2 * np.pi, 8, endpoint=False); de = db + .0216; o.append(L.tubo(G(.0008, de + .0028 - .0054 * np.cos(a), fu + .0054 * np.sin(a)), .0018, 4, True, mat='ferro', nome='occhio', su=B))
    s = A([.0, .0035, .0070, .0860, .0920, .124, .154, .172, .184, .194]); ra = A([.0040, .0072, .0072, .0074, .0050, .0043, .0042, .0041, .0039, .0036]); rb = A([.0034, .0044, .0046, .0048, .0044, .0042, .0042, .0041, .0039, .0036]); c = G(.0022 * np.sin(s * 14), de + .0072 + s, fu); t = nz(np.gradient(c, axis=0)); b2 = nz(N - t * (t @ N)[:, None]); st = loft(ovale(c, np.cross(b2, t), b2, ra, rb, 8, 2.6, gira=np.pi / 8), 'ferro', 'asta', tappo=(True, False), angolo=40); T = tela.Tela(st, passo=.0003); [T.linea([(-.03, .0135 + .0066 * i), (.03, .0135 + .0066 * i + .0008 * ((i * 7) % 3 - 1))], .0024, -.0011, mat='nero') for i in range(11)]; o.append(st)
    ax = nz(D * .985 + N * .10); pr = [(.0, -.004), (.0062, -.001), (.0060, .003), (.0048, .006), (.0072, .013), (.0135, .030), (.0205, .045), (.0262, .0520), (.0278, .0545), (.0260, .0555), (.0195, .0450), (.0060, .0160), (.0, .014)]; ca = L.tornio(pr, 14, (c[-1] - ax * .002, ax), 'ottone', 'campana', su=B); T = tela.Tela(ca, passo=.0004); T.maschera('fuliggine', liscio(T.Y, .0720, .0770)); T.linea([(-.01, .0400), (.2, .0400)], .0016, -.0006); ca.angolo = 45; o.append(ca)
    p = insieme(o, 'arm_spegnitoio'); p.densita = 1.2; print(f'  spegnitoio: angolo {np.degrees(th):.0f}, anello a {db * 100:.1f} cm sotto la cintura, asta {fu * 100:.1f} cm in fuori, campana a z {(p.V[:, 2]).min():.2f}'); return [pa, mescola(p, uniformi(G_, th), dict(Spegnitoio=1.), .4)]
def mozzicone(q, ax, su, r, h, seme, tinta, m=9):
    """mozzicone di candela di sego: fusto dritto un poco storto, base tagliata, orlo sciolto più basso da una parte, colata grossa da quel lato, pozzetto nero di fumo e stoppino bruciato. q = centro della base, ax = verso dello stoppino. Lo spago che lo lega gira sotto l'orlo"""
    g = np.random.default_rng(100 + seme); a = np.arange(m) / m * 2 * np.pi + g.uniform(0, 6); ax = nz(ax); b1 = nz(np.cross(ax, su)); b2 = np.cross(ax, b1); f1, f2, a0 = g.uniform(0, 6), g.uniform(0, 6), g.uniform(0, 6); tondo = 1 + .035 * np.sin(2 * a + f1) + .020 * np.sin(3 * a + f2); col = np.exp(-(np.angle(np.exp(1j * (a - a0))) / .62) ** 2); orlo = .0009 * np.sin(2 * a + f1) - .0052 * col + .0018 * np.cos(a - a0 - np.pi) + .0006; sto = g.uniform(-.0022, .0022, 2)
    K = [(.90, .0, 0, 0), (.99, .0014, .02, 0), (1., h * .42, .10, 0), (.985, h * .78, .19, .35), (.955, h - .0024, .20, .85), (.80, h + .0006, .10, 1), (.52, h - .0022, 0, .7), (.10, h - .0050, 0, 0)]; R = A([q + (ax * (z + o_ * orlo)[:, None]) + (b1 * sto[0] + b2 * sto[1]) * (z / h) ** 2 + (b1 * np.cos(a)[:, None] + b2 * np.sin(a)[:, None]) * (r * k * tondo * (1 + c * col))[:, None] for k, z, c, o_ in K]); p = loft(R, 'cera', 'moz', tappo=(True, True), angolo=58); T = tela.Tela(p, passo=.0004); ho = r * .10 + h - .0008      # ho: dove il fianco gira nell'orlo, lungo lo sviluppo
    n1 = np.sin(T.X * 150 + seme * 2) + .7 * np.sin(T.X * 330 + T.Y * 60 + seme); T.colore(tinta, np.full(T.X.shape, .90)); T.colore(tuple(v * .62 for v in tinta), .55 * liscio(n1, .4, 1.5)); T.colore(tuple(v * .50 for v in tinta), .40 * liscio(T.Y, h * .16, .0) + .30 * liscio(T.Y, ho - .009, ho - .001) * liscio(np.sin(T.X * 95 + seme), .1, .9))      # sporco in basso, un'ombra di fumo in alto da una parte
    for k in range(2 + seme % 2): x = T.x0 + (T.x1 - T.x0) * (k + .5 + g.uniform(-.3, .3)) / (2 + seme % 2); y1 = ho - .0004; y0 = max(.004, y1 - h * g.uniform(.35, .90)); T.linea([(x, y1), (x + .0007 * np.sin(k + seme), (y0 + y1) / 2), (x, y0)], .0040, .0019); T.ribattino(x, y0, .0029, .0024, sede=False); T.colore(tuple(min(1, v * 1.24 + .03) for v in tinta), .80 * np.exp(-((T.X - x) / .0021) ** 2) * (T.Y > y0 - .002) * (T.Y < y1))      # colature
    T.linea([(T.x0, ho - .0060), (T.x1, ho - .0064)], .0017, -.0008); T.colore((.245, .180, .115), .62 * campana(T.Y, ho - .0062, .0009)); T.colore(tuple(min(1, v * 1.12) for v in tinta), .55 * campana(T.Y, ho + r * .10, .0016)); T.colore((.045, .034, .026), .94 * liscio(T.Y + .0008 * np.sin(T.X * 260 + seme), ho + r * .22, ho + r * .50))      # spago stretto sotto l'orlo, filo di cera chiara sull'orlo, pozzetto nero
    st0 = q + ax * (h - .0060) + (b1 * sto[0] + b2 * sto[1]); st = L.tubo(A([st0, st0 + ax * .0100 + b1 * .0008, st0 + ax * .0155 + b1 * .0042]), A([.0017, .0015, .0010]), 4, mat='nero', nome='stoppa', su=b2); o = [p, st]
    for k in range(2 if h > .030 else 1):      # colate in rilievo sul lato che si vede: partono dall'orlo e finiscono in una goccia
        ad = -np.pi / 2 + (1 if (k + seme) % 2 else -1) * g.uniform(.15, .95); u = b1 * np.cos(ad) + b2 * np.sin(ad); rr = r * (1 + .035 * np.sin(2 * ad + f1) + .020 * np.sin(3 * ad + f2)) + .0002; z1, z0 = h - .0012, h * g.uniform(.18, .52); zz = A([z1, z1 - .0040, (z1 + z0) / 2, z0 + .0022, z0 - .0012]); C = q + ax * zz[:, None] + (b1 * sto[0] + b2 * sto[1]) * ((zz / h) ** 2)[:, None] + u * (rr * A([.93, .985, 1., 1., .99]))[:, None]; go = L.tubo(C, A([.0013, .0017, .0015, .0024, .0010]), 5, mat='cera', nome='colata', su=u); Tg = tela.Tela(go); Tg.colore(tuple(min(1, v * 1.16 + .03) for v in tinta), np.full(Tg.X.shape, .90)); o.append(go)
    return o
def cordino():
    """undici mozziconi spenti, tutti diversi, appesi per il collo a un cordino che pende dalla cintura di vita: stanno in piedi, stretti a scaglie uno sull'altro come una treccia, stoppino in su. In fondo il dodicesimo cappio, vuoto"""
    G_ = vita(); th = rad(float(np.clip(orli()[0] + 7., 140., 152.))); p0 = G_.p(th, -1., SV * 1.07 + .0020); _, y = appeso(th, 0, .0035, .90, ('bus', 'sto'), p0); B, D, N = terna(th, y); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Cordino'] = osso(p0, D, N, 'Hips'); o = []
    pa = passante(G_, th, SV * 1.07, .0165, 'arm_cordino_passante', .0026, 'cuoio'); pa = G_.veste(pa, th)
    a = np.linspace(0, 2 * np.pi, 10, endpoint=False); o.append(L.tubo(G(.0060 * np.sin(a), .0045 - .0125 * np.cos(a), .0010 + .0030 * np.cos(a)), .0023, 5, True, mat='corda', nome='laccio', su=N)); o.append(L.tornio([(.0, -.0058), (.0052, -.0030), (.0058, .0012), (.0036, .0052), (.0, .0062)], 7, (G(0., .0195, .002), D), 'corda', 'nodo', su=N))
    s = np.r_[.016, .036, .080, .124, .156, .166]; o.append(L.tubo(G(.0012 * np.sin(s * 60), s, np.interp(s, [.016, .03, .15, .166], [.0035, .0050, .0050, .0035])), .0022, 5, mat='corda', nome='corda', su=N))
    # (dove sta l'orlo lungo il cordino, colonna -1/0/1, raggio, altezza, quanto la base si apre di lato, quanto in fuori, tinta): tre colonne sfalsate, quella di mezzo davanti
    cer = [(.560, .455, .285), (.465, .360, .210), (.610, .515, .345), (.385, .300, .190), (.520, .395, .220)]
    tab = [(.027, -1, .0104, .034, .17, .02, 0), (.034, 1, .0126, .026, .20, .05, 1), (.043, 0, .0100, .037, -.10, .16, 2), (.065, -1, .0130, .022, .20, .04, 3), (.066, 1, .0098, .036, .14, .02, 2), (.085, 0, .0128, .024, .12, .14, 4), (.092, -1, .0106, .036, .13, .03, 2), (.106, 1, .0125, .020, .24, .05, 0), (.114, 0, .0097, .036, -.08, .12, 1), (.133, -1, .0114, .023, .20, .06, 4), (.131, 1, .0100, .031, .12, .03, 0)]
    for i, (d, l, r, h, tb, tn, c) in enumerate(tab):
        ax = nz(-D - B * ((l if l else 1) * tb) - N * tn); top = G(l * r * .82, d, (r - .0012) if l else r + .0125); q = top - ax * h; o += mozzicone(q, ax, N, r, h, i, cer[c]); e = top - ax * .0056; at = G(.0012 * np.sin((d - .011) * 60), d - .011, .0050); lato = nz((at - e) - ax * ((at - e) @ ax)); e = e + lato * (r + .0004); k = top + ax * .0016 + lato * r * .80; o.append(L.tubo(A([e, k, at]), .0012, 4, tappi=False, mat='corda', nome='spago', su=B if l else N))      # lo spago sale dal collo del mozzicone, scavalca l'orlo e gira sul cordino
    o.append(L.tornio([(.0, -.0052), (.0046, .0), (.0, .0052)], 6, (G(.0, .168, .0035), D), 'corda', 'nodo', su=N)); o.append(L.tubo(G(.0095 * np.sin(a) * (1 - .30 * np.cos(a)), .1880 - .0175 * np.cos(a), .0035), .0019, 4, True, mat='corda', nome='vuoto', su=N)); p = insieme(o, 'arm_cordino'); p.densita = 1.45; s = (p.V - p0) @ D; mescola(p, uniformi(G_, th, -1.), dict(Cordino=1.), .55 * liscio(s, .012, .034)); return [pa, p]
def costruisci():
    json_ossa.clear(); o = spada() + cinture() + fodero() + borsa() + chiave() + spegnitoio() + cordino()
    for p in o: p.densita_interno = 1.                # qui l'isola 1 si vede (seconda faccia della lama, secondo pezzo degli insiemi): integra di suo le darebbe un terzo della risoluzione
    json.dump(json_ossa, open(os.path.join(os.environ.get('CINTURE_OSSA') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../ws'), 'ossa_extra_armi.json'), 'w'), indent=1); return o
if __name__ == '__main__':
    import time; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}); print('fodero sulla molla al', f"{FODERO['Fodero']:.0%}", '(molla del gioco con la punta vera)' if molla_vera() else '(molla del gioco ancora con la punta 70 cm sotto l\'anca: vedi molla_vera)'); print(sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('armi', pz)
