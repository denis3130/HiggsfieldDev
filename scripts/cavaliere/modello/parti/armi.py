# armi.py: spada-candeliere, fodero, cinture e corredo de «L'Ultimo Cero». Blender: z su, guarda -y, SUA sinistra = +x, metri.
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import cv2, numpy as np, lamiera as L, misure as M, tela, ferramenta as FE, scheletro as SC, parti_io as IO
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
def fettuccia(C, N, larg, sp=.0032, mat='cuoio', nome='', chiusa=False, cucita=True):
    """cinghia di cuoio leggera: bordo, spalla, colmo, spalla, bordo (8 triangoli a tratto), cuciture sulla Tela"""
    C, N = np.asarray(C, float), nz(N); n = len(C); t = nz(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if chiusa else nz(np.gradient(C, axis=0)); N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N); w = np.broadcast_to(np.asarray(larg, float), (n,))[:, None] / 2; R = np.stack([C + b * w * x + N * h for x, h in ((-1, 0), (-.965, sp * .86), (0, sp * 1.22), (.965, sp * .86), (1, 0))], 1)
    Q = np.concatenate([R, R[:1]]) if chiusa else R; k = 5; F, UV, ti = [], [], []; pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[n // 2], axis=0), axis=1))]; pl -= pl[-1] / 2; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, 2], axis=0), axis=1))]
    for i in range(len(Q) - 1):
        i2 = (i + 1) % n
        for j in range(k - 1): F.append((i * k + j, i2 * k + j, i2 * k + j + 1, i * k + j + 1)); UV += [(pl[j], l[i]), (pl[j], l[i + 1]), (pl[j + 1], l[i + 1]), (pl[j + 1], l[i])]; ti.append(1 if j in (0, 3) else 0)
    if not chiusa:
        for i, v in ((0, 0), (n - 1, 1)): f = [i * k + j for j in range(k)]; f = f if v else f[::-1]; F.append(tuple(f)); UV += [(pl[x % k], l[i] + (.003 if v else -.003) * (0 < x % k < 4)) for x in f]; ti.append(1)
    p = L.Pezzo(R.reshape(-1, 3), F, UV, ti, mat, nome); f = F[2 if k > 2 else 0]; v = p.V
    if np.cross(v[F[1][1]] - v[F[1][0]], v[F[1][3]] - v[F[1][0]]) @ N[0] < 0: L._rovescia(p)
    if cucita and np.ndim(larg) == 0: T = tela.Tela(p, passo=.0005); [T.cucitura([(x, .004), (x, l[-1] - .004)], .0058, .0038, .0006, mat='corda') for x in (-larg / 2 + .0042, larg / 2 - .0042)]
    return p
def cerniera_tri(ia, ta, ib, tb):
    """triangoli tra due spezzate con campionamenti diversi"""
    i = j = 0; F = []
    while i < len(ia) - 1 or j < len(ib) - 1:
        if j == len(ib) - 1 or (i < len(ia) - 1 and ta[i + 1] <= tb[j + 1]): F.append((ia[i], ib[j], ia[i + 1])); i += 1
        else: F.append((ia[i], ib[j], ib[j + 1])); j += 1
    return [f for f in F if len(set(f)) == 3]
def fibbia(C, N, T, larg, nome, r=.0020, m=12, lati=5, alta=.44):
    """telaio a D bombato con traversa consumata e ardiglione (circa 150 triangoli)"""
    N = nz(N); T = nz(T - N * (T @ N)); B = np.cross(T, N); w, h = larg / 2 + .0046, larg * alta; a = np.linspace(0, 2 * np.pi, m, endpoint=False) + np.pi / m; x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .62 * w; y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .62 * h; rr = r * (1 + .30 * np.clip(y / h, 0, 1)); tel = L.tubo(C + B * x[:, None] + T * y[:, None] + N * (r + .0018 * (1 - (x / w) ** 2))[:, None], rr, lati, chiuso=True, mat='ottone', su=N)
    u = np.linspace(0, 1, 4); ard = L.tubo(C + T * (-h * .92 + u * h * 2.02)[:, None] + N * (r * 1.6 + A([.0002, .0022, .0020, .0010]))[:, None], r * A([.95, .78, .66, .42]), 4, mat='ottone', su=N); return insieme([tel, ard], nome)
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
        T = tela.Tela(p, si, passo=.0005); g = np.random.default_rng(40 + si); az = np.abs(T.X); fu = liscio(T.Y, .02, .10) * liscio(T.Y, .60, .50); fw = np.interp(T.Y, tf, fz(tf)); fl = liscio(az, fw * .8, fw + .0006) + (T.Y > TF); fl = np.clip(fl, 0, 1); T.maschera('pelle', .47 * fl); T.maschera('pelle', .12 * (1 - fl)); st = cv2.GaussianBlur(g.random(T.X.shape).astype(np.float32), (0, 0), 1.2, sigmaY=34); st = (st - st.mean()) / st.std(); T.colore((.80, .79, .76), np.clip(.66 + .10 * st, .4, .88) * fl)      # acciaio lucidato che tiene la luce anche al buio: un quarto di riflesso diffuso
        T.colore((.95, .94, .91), .75 * liscio(np.interp(T.Y, ts, w(ts)) - az, .0040, .0014))                                                      # filo appena passato sulla cote
        n1 = .5 + .5 * np.sin(T.Y * 61 + 2 * np.sin(T.Y * 23 + si)); T.maschera('fuliggine', liscio(az, fw + .0004, fw * .75) * (.35 + .35 * n1) * liscio(T.Y, .56, .5)); T.maschera('fuliggine', .26 * np.exp(-np.clip(az - fw, 0, 1) / .0022) * fu * (.4 + .6 * n1))      # affumicato nello sguscio e appena sopra i labbri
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
# ------------------------------------------------------------------ cinture
def zc(th): return 1.040 - .034 * np.sin(th - .15)                                    # quota della cintura d'arme: alta a destra, bassa a sinistra
def pc(th, gioco=0.): th = np.asarray(th, float); return M.punto_falda(th, zc(th), _ga(th) + gioco)
def nc(th): th = np.asarray(th, float); return nz(np.stack([np.sin(th), -np.cos(th) * 1.05, 0 * th - .12], -1))
_altri = None
def ingombro(th, z0, z1, pre, centro=None):
    """raggio massimo (dall'asse del busto) dei pezzi veri degli altri tra le quote z0 e z1, per ogni angolo; nan dove non c'è niente"""
    global _altri
    if _altri is None:
        from raggi import Raggi; from vedi import triangoli; _altri = {}
        for k in ('bus', 'sto', 'gam'):
            q = [p for p in IO.altri('armi', sagome=False) if p.nome.startswith(k)]
            if q: o = 0; V, T = [], []; [(V.append(p.V), T.append(triangoli(p)[0] + n)) for p, n in zip(q, np.cumsum([0] + [len(p.V) for p in q])[:-1])]; _altri[k] = Raggi(np.concatenate(V), np.concatenate(T))
    th = np.asarray(th, float); r = np.full(len(th), np.nan); D = np.stack([-np.sin(th), np.cos(th), 0 * th], -1)
    for z in np.linspace(z0, z1, 7):
        zz = z if centro is None else z + centro
        for k in pre:
            if k in _altri: O = np.stack([0 * th, 0 * th + M.Y0, 0 * th + zz], -1) - D * .40; d = _altri[k].distanza(O, D, .33); r = np.fmax(r, np.where(np.isfinite(d), .40 - d, np.nan))
    return r
_TH = rad(np.arange(0, 360, 3.)); _gioco = {}
def _largo(nome, base, pre, z0, z1, centro, aria, lo, hi):
    """gioco della cintura: il più piccolo che lascia fuori i pezzi sotto, teso tra i punti sporgenti"""
    if nome not in _gioco:
        q = ingombro(_TH, z0, z1, pre, centro); q = np.where(np.isnan(q), base(_TH) + lo, q) + aria - base(_TH); q = np.clip(q, lo, hi); n = len(q); m = np.max([np.roll(q, k) for k in range(-3, 4)], 0); k = np.exp(-(np.arange(-7, 8) / 3.2) ** 2); k /= k.sum(); _gioco[nome] = np.maximum(sum(w * np.roll(m, i) for w, i in zip(k, range(-7, 8))), 0)
    return lambda th: np.interp(np.asarray(th, float) % (2 * np.pi), np.r_[_TH, 2 * np.pi], np.r_[_gioco[nome], _gioco[nome][:1]])
def _gv(th): return _largo('vita', lambda t: M.busto(t, 1.122), ('bus', 'sto'), 1.103, 1.141, None, .0024, .0078, .030)(th)
def _ga(th): return _largo('arme', lambda t: M.falda(t, zc(t)), ('bus',), -.014, .014, zc(_TH), .0024, .0070, .023)(th)
_orli = []
def _sotto_manto(th):
    """0 dove la cintura d'arme si vede, 1 dove passa sotto le code del mantello (lì si stringe contro le falde)"""
    if not _orli:
        r = ingombro(_TH, -.010, .010, ('sto',), zc(_TH)); c = np.nan_to_num(r) > M.falda(_TH, zc(_TH)) + .004; g = np.degrees(_TH); sx, dx = g[c & (g > 100) & (g < 180)], g[c & (g >= 180) & (g < 255)]; _orli.extend([sx.min() if len(sx) else 138., dx.max() if len(dx) else 232.])
    g = np.degrees(np.asarray(th, float)) % 360; return liscio(g, _orli[0] + 1, _orli[0] + 8) * liscio(g, _orli[1] - 1, _orli[1] - 8)
def pv(th, g=0., dz=0.): th = np.asarray(th, float); return M.punto_busto(th, 1.122 + dz, _gv(th) + g)
def nv_(th): th = np.asarray(th, float); return nz(np.stack([np.sin(th) * .9, -np.cos(th), 0 * th], -1))
def cinture():
    o = []; th = rad(np.linspace(0, 360, 28, endpoint=False)); b = fettuccia(pv(th), nv_(th), .041, .0042, 'cuoio_chiaro', nome='arm_vita', chiusa=True); o.append(b.osso('Hips'))
    a0 = rad(24); C, N = pv(A(a0)), nv_(A(a0)); T = nz(pv(A(a0 - .02)) - pv(A(a0 + .02))); o.append(fibbia(C + N * .0044, N, T, .041, 'arm_vita_fibbia', r=.0028).osso('Hips'))
    u = np.linspace(0, 1, 5); a = a0 + rad(2) - rad(26) * u; cd = fettuccia(pv(a, .0050 + .0012 * np.sin(np.pi * u)), nv_(a), .037, .0030, 'cuoio_chiaro', nome='arm_vita_capo', cucita=False); T2 = tela.Tela(cd, passo=.0004); [T2.ribattino(0, .028 + .016 * i, .0024, -.0016, mat='nero', sede=False) for i in range(4)]; o.append(cd.osso('Hips'))
    u = np.linspace(0, 1, 8); ap = a[-1] + rad(1.5); z = 1.112 - .112 * u; an = ap + .04 * u ** 1.5 + .012 * np.sin(u * 5); q = M.punto_falda(an, z, _ga(A(ap)) + .0048 + .0035 * np.sin(u * 3.4) + .003 * campana(u, .45, .16)); q[:2] = pv(an[:2], A([-.0015, .0005]), A([-.010, -.030])); w = .034 * np.clip((1.03 - u) / .16, .10, 1) ** .6; pe = fettuccia(q, nv_(ap + 0 * u), w, .0028, 'cuoio_chiaro', nome='arm_vita_coda', cucita=False); T2 = tela.Tela(pe, passo=.0004); ym = pe.UV[:, 1].max(); T2.maschera('ottone', T2.Y > ym - .021); T2.linea([(-.03, ym - .021), (.03, ym - .021)], .002, .0008); [T2.ribattino(0, ym - .036 - .016 * i, .0024, -.0016, mat='nero', sede=False) for i in range(3)]; o.append(pe.osso('Hips'))      # il capo rimboccato dietro la cintura pende davanti, con la punta d'ottone
    k = _sotto_manto(th); b = fettuccia(pc(th, -(_ga(th) + .007) * k), nc(th), .032, .0036, nome='arm_arme', chiusa=True); o.append(b.osso('Hips')); a1 = rad(-25); C, N = pc(A(a1)), nc(A(a1)); T = nz(pc(A(a1 + .02)) - pc(A(a1 - .02))); o.append(fibbia(C + N * .0042, N, T, .034, 'arm_arme_fibbia', r=.0031, m=12, alta=.62).osso('Hips'))
    u = np.linspace(0, 1, 6); a = a1 - rad(3) + rad(27) * u; q = pc(a, .0046 + .0012 * np.sin(u * 6)); w = .030 * np.clip((1.03 - u) / .16, .12, 1) ** .55; cd = fettuccia(q, nc(a), w, .0028, nome='arm_arme_coda', cucita=False); T2 = tela.Tela(cd, passo=.0004); [T2.ribattino(0, .042 + .015 * i, .0024, -.0016, mat='nero', sede=False) for i in range(4)]; o.append(cd.osso('Hips')); return o
# ------------------------------------------------------------------ fodero
FB = A([.226, -.078, 1.052]); FD = nz(A([.10, .470, -.880])); FN = nz(A([1., 0, 0]) - FD * FD[0]); FW = np.cross(FD, FN)      # bocca, verso della punta, faccia in fuori, larghezza
FW = FW if FW[1] < 0 else -FW; LF = .92
fr = curva([0, .10, .45, .80, .92], [.0318, .0300, .0252, .0200, .0165]); fs = curva([0, .10, .45, .80, .92], [.0112, .0106, .0096, .0084, .0072])
def anello_fodero(t, g=0., m=14):
    """sezione a lente con costola centrale sulle due facce"""
    t = np.atleast_1d(np.asarray(t, float)); h = np.arange(m) / m * 2 * np.pi + np.pi / 2 * 0; c, s = np.cos(h), np.sin(h); g = np.broadcast_to(np.asarray(g, float), t.shape); a = (fr(t) + g)[:, None] * np.sign(c) * np.abs(c) ** .92; b = (fs(t) + g)[:, None] * np.sign(s) * np.abs(s) ** 1.12; return (FB + FD * t[:, None])[:, None] + a[..., None] * FW + b[..., None] * FN
def fodero():
    o = []; t = np.r_[.0525, .062, .078, .16, .262, .278, .40, .56, .72, .834]; g = np.zeros(len(t)); p = loft(anello_fodero(t, g), 'cuoio', 'f', angolo=60); T = tela.Tela(p, passo=.0005); x1 = T.x1 - .006; xs = x1 / 2
    for y, h in ((.048, .0010), (.056, .0010), (.250, .0010), (.258, .0010), (.428, .0008), (.436, .0008), (.618, .0008), (.626, .0008)): T.linea([(-.2, y), (.2, y)], .0042, h)                                                               # cordini sotto il cuoio
    T.cucitura([(xs, .012), (xs * .8, .775)], .0075, .0052, .0008, mat='corda'); T.maschera('fuliggine', .75 * liscio(T.Y + .010 * np.sin(T.X * 90) + .006 * np.sin(T.X * 210), .062, .002)); g_ = np.random.default_rng(8)
    for _ in range(14): y = g_.uniform(.12, .8); x = g_.uniform(-xs, xs) * 1.3 + 0; l = g_.uniform(.01, .05); a = g_.uniform(-.5, .5); T.linea([(x, y), (x + l * np.sin(a), y + l * np.cos(a))], .0009, -.0004)
    o.append(p)
    tb = np.r_[-.004, .0, .010, .040, .058]; m = 14; R = anello_fodero(np.clip(tb, 0, 1), A([.0042, .0030, .0016, .0016, .0014])); R = R + FD * np.where(tb < 0, tb, 0)[:, None, None]; h = np.arange(m) / m * 2 * np.pi; R[-1] += FD * (.012 * (np.abs(np.sin(h)) ** 3 - .35))[:, None]; bo = loft(np.concatenate([R, (R[-1] - FD * .0005 - (R[-1] - R[-1].mean(0)) * .07)[None]]), 'ottone', 'b', [1, 0, 0, 0, 1], angolo=42); T = tela.Tela(bo, passo=.0004); T.linea([(-.2, .0165), (.2, .0165)], .0018, -.0006); T.linea([(-.2, .0205), (.2, .0205)], .0018, -.0006); T.maschera('fuliggine', .5 * liscio(T.Y, .02, .004)); o.append(bo)
    q = anello_fodero(A([0., 0., .045]), A([.0042, -.0030, -.0050])) - FD * A([.004, .004, 0])[:, None, None]; gola = loft(q, ['ottone', 'nero'], 'gola', [1, 0], angolo=30); f = gola.F[0]; v = gola.V[list(f[:3])]
    if np.cross(v[1] - v[0], v[2] - v[0]) @ FD > 0: L._rovescia(gola)
    o.append(gola)
    tp = np.r_[.826, .8265, .860, .893, .9135, .9185, .9225, .9310, .9400]; R = anello_fodero(np.minimum(tp, .92), .0014); c = FB + FD * tp[:, None]; sx = A([1, 1, .99, .82, .42, .30, .46, .50, .05]); sy = A([1, 1, .99, .88, .62, .60, .98, 1.08, .08]); a = ((R - R.mean(1, keepdims=True)) @ FW) * sx[:, None]; b = ((R - R.mean(1, keepdims=True)) @ FN) * sy[:, None]; R = c[:, None] + a[..., None] * FW + b[..., None] * FN; R[0] = R[0] - (R[0] - R[0].mean(0)) * .10; R[:2] -= FD * (.014 * (np.abs(np.sin(h)) ** 3 - .35))[:, None]; pu = loft(R, 'ottone', 'p', [1] + [0] * 7, angolo=42); T = tela.Tela(pu, passo=.0004); o.append(pu)
    p = insieme(o, 'arm_fodero').osso('Fodero'); p.densita = 1.0; o = [p]; e = json_ossa
    e['Fodero'] = osso(FB + FD * .03, FD, FN)
    # due cinghiette: giro attorno al fodero + tirante alla cintura d'arme (il capo alto segue il bacino, quello basso il fodero)
    for i, (tt, a_, larg) in enumerate(((.070, rad(82), .021), (.270, rad(131), .019))):
        m = 10; R = anello_fodero(tt, .0014, m)[0]; c = R.mean(0); st = fettuccia(R, nz((R - c) @ np.stack([FW, FN], 1) @ np.stack([FW * .5, FN * 1.6])), larg, .0028, nome=f'arm_sosp{i}', chiusa=True); o.append(st.osso('Fodero'))
        su = pc(A(a_), -.0030) + UP * .004; gi = c + FN * (fs(A(tt)) + .004) + FD * 0; u = np.linspace(0, 1, 5); mid = gi * (1 - u[:, None]) + su * u[:, None] + (FN * .006 * np.sin(np.pi * u)[:, None]); ti = nz(np.gradient(mid, axis=0)); nn = nz(FN * (1 - u[:, None]) + nc(A(a_)) * u[:, None]); q = fettuccia(mid, nn, larg * .92, .0026, nome=f'arm_tirante{i}', cucita=True); w = liscio((q.V - gi) @ nz(su - gi) / np.linalg.norm(su - gi), .1, .95); o.append(q.pesi(Fodero=1 - w, Hips=w)); f = fibbia(mid[2] + nn[2] * .0026, nn[2], ti[2], larg, f'arm_tirante{i}_fibbia', r=.0017, m=10, lati=4); wf = np.full(len(f.V), float(liscio(A(.5), .1, .95))); o.append(f.pesi(Fodero=1 - wf, Hips=wf))
    return o
# ------------------------------------------------------------------ oggetti appesi
json_ossa = {}
def osso(p, y, z): return dict(padre='Hips', p=SC.b2g(p).round(5).tolist(), y=SC.b2g(nz(y)).round(5).tolist(), z=SC.b2g(nz(z)).round(5).tolist())
def terna(th, y=(0, 0, -1.)):
    """riferimento di un oggetto appeso: N in fuori, Y in giù, B di lato"""
    y = nz(y); n = nc(A(th)); n = nz(n - y * (n @ y)); return np.cross(y, n), y, n
def appeso(th, g=.006, libero=.010, fino=.80, pre=('bus', 'gam'), attacco=None, spess=0.):
    """perno sulla cintura e verso di caduta: il più verticale che passa davanti a orli, scarselle e gonnella veri"""
    p = pc(A(th), g) if attacco is None else attacco; rp = np.hypot(p[0], p[1] - M.Y0); zz = np.linspace(p[2] - .05, fino, 14); r = A([np.nanmax(np.r_[0, ingombro(rad(np.degrees(th) + A([-4., 0, 4.])), z - .008, z + .008, pre)]) for z in zz]); r = np.maximum(r, np.where(zz > .95, M.falda(A(th), np.maximum(zz, .95)), 0)); k = max(.03, ((r + libero - rp) / (p[2] - zz)).max()); k = min(k, .34); n = A([np.sin(th), -np.cos(th), 0]); return p, nz(n * k - UP)
def borsa():
    th = rad(-66); p0 = pc(A(th), .004); y = nz(M.punto_falda(A(th), A(.955)) - M.punto_falda(A(th), A(1.06))); B, D, N = terna(th, y); G = lambda b, d, n: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Borsa'] = osso(p0, D, N); o = []
    d = A([-.006, .014, .040, .068, .088, .101, .106]); wi = A([.036, .044, .052, .056, .051, .038, .018]); sp = A([.012, .022, .033, .039, .033, .021, .008]); m = 14; h = np.arange(m) / m * 2 * np.pi - np.pi / 2; R = []
    for i in range(len(d)): c, s = np.cos(h), np.sin(h); b = np.sign(c) * np.abs(c) ** .80 * wi[i] + .004 * np.sin(d[i] * 40); n = np.where(s > 0, np.abs(s) ** .85 * sp[i], -np.abs(s) * .002) + .0020 * np.sin(c * 9 + i * .7) * np.clip(s, 0, 1) * liscio(d[i], .02, .06); dd = d[i] + .004 * c * liscio(d[i], .05, .1) + .003 * np.clip(s, 0, 1) * liscio(d[i], .06, .1); R.append(G(b, dd, n))
    p = loft(A(R), 'cuoio_chiaro', 'corpo', tappo=(False, True), angolo=70); T = tela.Tela(p, passo=.0005); x1 = T.x1 - .006; o.append(p)
    T.linea([(-x1 * .47, .0), (-x1 * .42, .16)], .003, .0010); T.linea([(x1 * .47, .0), (x1 * .42, .16)], .003, .0010); T.cucitura([(-x1 * .41, .0), (-x1 * .36, .16)], .006, .004, .0007, mat='corda'); T.cucitura([(x1 * .41, .0), (x1 * .36, .16)], .006, .004, .0007, mat='corda'); [T.linea([(x, .02), (x * 1.15 + .003, .07), (x * 1.05, .11)], .013, -.0011) for x in (-.028, .006, .031)]; T.maschera('fuliggine', .30 * liscio(T.Y, .075, .115) * (.5 + .5 * np.sin(T.X * 60 + 1)))
    # patta: nasce dietro, scavalca la cintura e scende davanti con la linguetta
    u = np.linspace(-1, 1, 9); v = A([0, .10, .21, .40, .62, .82, 1.]); U, VV = np.meshgrid(u, v); lun = .076 + .018 * np.exp(-(U / .33) ** 2) - .012 * np.abs(U) ** 3; s = VV * lun; w = np.interp(VV, [0, .2, .6, 1], [.042, .047, .055, .050]); prof_d = np.interp(s, [0, .010, .020, .10], [-.006, -.0165, -.013, .064]); prof_n = np.interp(prof_d, d, sp * 1.0) + .0052; prof_n = np.where(s < .010, np.interp(s, [0, .010], [-.001, .010]), np.where(s < .020, np.interp(s, [.010, .020], [.010, .0185]), prof_n)); n = prof_n * (1 - .62 * np.abs(U) ** 2.6) + .0012 * np.sin(U * 7 + s * 60); P = G(U * w, prof_d + .0030 * U, n); pa = L.piastra(P[::-1], sp=.0026, orlo=0, interno=0, fuori=G(0., .04, -.05), mat='cuoio', nome='patta'); T = tela.Tela(pa, passo=.0005); mt = pa.metri; q = [tuple(mt[i, 1] * [.90, 1] ) for i in range(len(v))] ; bor = [tuple(mt[i, 0] + [.0055, .0]) for i in range(len(v) - 2, -1, -1)][::-1]; sot = [tuple(mt[0, j] + [0, .0055]) for j in range(len(u))]; T.cucitura([(x + .0055, y) for x, y in mt[1:, 0][::-1]] + [(x, y + .0055) for x, y in mt[0, 1:-1]] + [(x - .0055, y) for x, y in mt[1:, -1]], .0055, .0037, .0006, mat='corda'); pa.angolo = 60; o.append(pa)
    c = G(0., .070, .0452); o.append(L.tornio([(.0070, 0), (.0078, .0018), (.0060, .0040), (.0, .0052)], 10, (G(0., .066, .0432), N), 'ottone', 'bottone')); 
    p = insieme(o, 'arm_borsa').osso('Borsa'); return [p]
def chiave():
    th = rad(-41); p0, y = appeso(th, .005, .009, .92, ('bus',)); B, D, N = terna(th, y); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Chiave'] = osso(p0, D, N); o = []
    a = np.linspace(0, 2 * np.pi, 8, endpoint=False); o.append(L.tubo(G(.0075 * np.sin(a), .013 - .029 * np.cos(a), .003 + .002 * np.cos(a)), .0017, 4, True, mat='cuoio', nome='laccio', su=N))
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False); r = .0125 + .0045 * np.clip(-np.cos(a), 0, 1) ** 2; bx = r * np.sin(a) * (1 - .30 * np.clip(-np.cos(a), 0, 1)); o.append(L.tubo(G(bx, .0545 - r * np.cos(a)), .0026, 5, True, mat='ferro', nome='occhio', su=N))        # occhio a goccia
    o.append(L.tornio([(.0034, .066), (.0054, .069), (.0034, .073), (.0031, .101), (.0045, .1035), (.0031, .106), (.0030, .1285), (.0, .1295)], 7, (p0, D), 'ferro', 'canna', su=N))
    q = A([(.002, .1085), (.0175, .1085), (.0175, .1140), (.0115, .1140), (.0115, .1172), (.0190, .1172), (.0190, .1255), (.002, .1255)]); f, k = G(q[:, 0], q[:, 1], .0016), G(q[:, 0], q[:, 1], -.0016); R = np.stack([f, k]); m = loft(R, 'ferro', 'mappa', tappo=(True, True), angolo=30); o.append(m)
    p = insieme(o, 'arm_chiave').osso('Chiave'); p.densita = 1.3; return [p]
def spegnitoio():
    th = rad(-116); p0, y = appeso(th, .007, .012, .74, ('bus', 'gam', 'sto')); B, D, N = terna(th, y); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Spegnitoio'] = osso(p0, D, N); o = []
    a = np.linspace(0, 2 * np.pi, 8, endpoint=False); o.append(L.tubo(G(.009 * np.sin(a), .010 - .026 * np.cos(a), .002), .0020, 4, True, mat='cuoio', nome='laccio', su=N)); a = np.linspace(0, 2 * np.pi, 9, endpoint=False); o.append(L.tubo(G(.0025 * 0 + .0125 * np.sin(a) * .35, .040 - .0125 * np.cos(a), .0125 * np.sin(a) * .94), .0024, 4, True, mat='ferro', nome='anello', su=B))
    s = A([.050, .054, .058, .152, .158, .205, .250, .276, .292, .303]); be = np.clip((s - .262) / .041, 0, 1); n = .003 + .020 * be ** 1.6; ra = A([.0048, .0076, .0074, .0076, .0050, .0043, .0042, .0041, .0039, .0036]); rb = A([.0036, .0040, .0040, .0044, .0044, .0042, .0042, .0041, .0039, .0036]); c = G(.004 * np.sin(s * 9), s, n); t = nz(np.gradient(c, axis=0)); b2 = nz(N - t * (t @ N)[:, None]); st = loft(ovale(c, np.cross(b2, t), b2, ra, rb, 8, 2.6, gira=np.pi / 8), 'ferro', 'asta', tappo=(True, False), angolo=40); T = tela.Tela(st, passo=.0003); [T.linea([(-.03, .0170 + .0075 * i), (.03, .0170 + .0075 * i + .0008 * ((i * 7) % 3 - 1))], .0024, -.0011, mat='nero') for i in range(11)]; o.append(st)
    ax = nz(D * .60 + N * .80); ax = nz(D * .82 + N * .57); pr = [(.0, -.004), (.0062, -.001), (.0060, .003), (.0048, .006), (.0072, .013), (.0135, .030), (.0205, .045), (.0262, .0520), (.0278, .0545), (.0260, .0555), (.0195, .0450), (.0060, .0160), (.0, .014)]; ca = L.tornio(pr, 14, (c[-1] - ax * .002, ax), ['ottone'][0], 'campana', su=B); nf = len(ca.F); hh = (A([ca.V[list(f)].mean(0) for f in ca.F]) - c[-1]) @ ax; rr = np.linalg.norm(A([ca.V[list(f)].mean(0) for f in ca.F]) - c[-1] - ax * hh[:, None], axis=1); T = tela.Tela(ca, passo=.0004); T.maschera('fuliggine', liscio(T.Y, .0720, .0770)); T.linea([(-.01, .0400), (.2, .0400)], .0016, -.0006); ca.angolo = 45; o.append(ca)
    p = insieme(o, 'arm_spegnitoio').osso('Spegnitoio'); p.densita = 1.2; return [p]
def cordino():
    """undici mozziconi appesi per il loro stoppino a un cordino annodato alla cintura di vita, sopra il mantello; in fondo il dodicesimo cappio, vuoto"""
    th = rad(143); p0 = pv(A(th), .0075, -.004); _, y = appeso(th, 0, .020, .86, ('bus', 'sto'), p0); y = nz(y + A([.05, 0, 0])); B, D, N = terna(th, y); G = lambda b, d, n=0.: p0 + B * np.asarray(b, float)[..., None] + D * np.asarray(d, float)[..., None] + N * np.asarray(n, float)[..., None]; json_ossa['Cordino'] = osso(p0, D, N); o = []; g = np.random.default_rng(11)
    cb = lambda s: .0035 * np.sin(np.asarray(s) * 42); s = np.linspace(.018, .268, 8); o.append(L.tubo(G(cb(s), s, .001), .0021, 4, mat='corda', nome='corda', su=N)); a = np.linspace(0, 2 * np.pi, 9, endpoint=False); o.append(L.tubo(G(.006 * np.sin(a), .000 - .023 * np.cos(a), -.0015 + .0035 * np.abs(np.cos(a)) * 0), .0022, 4, True, mat='corda', nome='laccio', su=N))
    ds = A([.030, .046, .066, .086, .106, .128, .146, .168, .186, .208, .226]); rs = A([.0128, .0098, .0142, .0094, .0120, .0104, .0150, .0092, .0112, .0134, .0100]); hs = A([.028, .046, .022, .040, .034, .018, .036, .048, .026, .034, .020]); col = [(.55, .48, .35), (.43, .36, .27), (.60, .53, .39), (.35, .29, .225), (.49, .41, .30)]
    for i in range(11):
        sd = (1, -1)[i % 2]; r, h, d0 = rs[i], hs[i], ds[i]; an = sd * g.uniform(.10, .30); ax = nz(D * np.cos(an) + B * np.sin(an) + N * g.uniform(-.02, .16)); at = G(cb(d0) + sd * .001, d0, .002); q = at + B * sd * (r * .80 + .002) + D * .011 + N * (.003 + r * .35); k = g.uniform(.92, 1.06)
        pr = [(.0, .0032), (r * .60, .0), (r * .97, .0042), (r * .96, h * .5), (r * (1.03 + .05 * (i % 3)), h - .0025), (r * .90, h), (.0, h - .001)]; m = L.tornio(pr, 8, (q, ax), 'cera', 'moz', su=N); v = m.V - q; f = v @ ax; cs = v - ax * f[:, None]; an_ = np.arctan2(cs @ B, cs @ N); m.V = m.V + ax * (.0032 * np.sin(an_ + i) * (f < .006) + .0024 * np.sin(an_ * 2 + i) * (f > h - .006))[:, None] + cs * (.075 * np.sin(an_ * 2 + i * 1.7) * (f > .4 * h) + .05 * np.sin(an_ * 3 + i) * (f > .002))[:, None]; m.angolo = 55; T = tela.Tela(m, passo=.0006); T.colore(col[i % 5], np.full(T.X.shape, .80)); T.colore((.045, .035, .03), liscio(T.Y + .0020 * np.sin(T.X * 260 + i), .0120, .0050) * .85)
        for x, l in ((r * 1.2, .7), (r * 3.1, .45), (r * 4.6, .85)): T.linea([(x, .012), (x + .0006, .012 + (h - .012) * l)], .0052, .0011)          # colature vecchie lungo il fianco
        o.append(m); o.append(L.tubo(np.stack([at, (at + q) / 2 + N * .0025 - D * .002, q + ax * .004]), A([.0015, .0016, .0016]), 3, tappi=False, mat='nero', nome='sto', su=N))
    a = np.linspace(0, 2 * np.pi, 10, endpoint=False); o.append(L.tubo(G(.0115 * np.sin(a) * (1 - .30 * np.cos(a)) + cb(.268), .290 - .022 * np.cos(a), .002), .0018, 4, True, mat='corda', nome='vuoto', su=N)); o.append(L.tornio([(.0, -.005), (.0044, .0), (.0, .005)], 6, (G(cb(.268), .268, .001), D), 'corda', 'nodo'))
    p = insieme(o, 'arm_cordino').osso('Cordino'); return [p]
def costruisci():
    json_ossa.clear(); o = spada() + cinture() + fodero() + borsa() + chiave() + spegnitoio() + cordino(); json.dump(json_ossa, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../ws/ossa_extra_armi.json'), 'w'), indent=1); return o
if __name__ == '__main__':
    import time; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}); print(sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('armi', pz)
