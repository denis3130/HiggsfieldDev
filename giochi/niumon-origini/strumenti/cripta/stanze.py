# Le stanze della cripta: pianta, muri, volte, colonne, scale, acqua, radici, macerie, dove stanno maschere e candele.
# Si va da z = 0 verso z crescente. Livello di sopra y 0, livello di sotto y -3.
from forme import *
RC = np.random.default_rng(1)
Q2 = -3.0                         # quota del piano di sotto
Z = dict(corr0=6.45, corr1=23.05, mas=32.6, Rm=9.4, sc0=42.15, sc1=43.0, sc2=50.7, sala0=52.4, sala1=76.8, pas1=79.45, ar=94.5, Ra=15.4)
FON = [Onde(31, 40, (1.3, 5.5), 2), Onde(32, 30, (.6, 1.6), 2)]
def ondul(x, z): return FON[0](np.stack([x, z], -1)) * .020 + FON[1](np.stack([x, z], -1)) * .006   # il pavimento affonda e risale: li' si ferma l'acqua
def base_v(M, s, y): p = M(np.array(s), np.array(y), np.array(0.)); n = M(np.array(s), np.array(y), np.array(1.)) - p; n /= np.linalg.norm(n); return p, n
TIPI = ['serena', 'vuota', 'riso', 'pianto', 'urlo', 'regina']; PROB = [.27, .25, .13, .16, .09, .10]
def appendi(st, p, n, sc, seme, inclina=.0, rolla=None, tipo=None, alta=None, sporge=.02):   # una maschera appesa: guarda verso n, un po' in giu'
    r = np.random.default_rng(seme); n = np.array(n, float); n /= np.linalg.norm(n); su = np.array([0, 1., 0]); d = np.cross(su, n); d /= np.linalg.norm(d); su = np.cross(n, d); c, s = np.cos(inclina), np.sin(inclina); n2 = n * c - su * s; su2 = su * c + n * s; ro = r.normal(0, .07) if rolla is None else rolla; c, s = np.cos(ro), np.sin(ro); d3 = d * c + su2 * s; su3 = su2 * c - d * s
    st.maschere.append(dict(p=np.array(p, float) + n * sporge, d=d3, su=su3, n=n2, s=float(sc), t=TIPI.index(tipo) if tipo else int(r.choice(6, p=PROB)), rotto=float(r.choice([0, 0, 0, .06, .10, .16, .30])) if tipo is None else 0., alta=2 if (sc > .70 or alta) else 1 if sc > .30 else 0, seme=float(r.random())))
def tappezza(st, M, dentro, box, taglie, seme, d=0., giri=420, incl=(.0, .30), alt=(1.4, 5.), densa=1.0, sporge=.0):   # riempie di maschere un pezzo di muro, dalle grandi alle piccole, senza che si tocchino
    r = np.random.default_rng(seme); messe = []
    for sc, quante in taglie:
        k = 0
        for _ in range(giri):
            if k >= quante: break
            q = sc * r.uniform(.88, 1.12); a, b = .425 * q, .665 * q; s, y = r.uniform(box[0], box[1]), r.uniform(box[2], box[3])
            if not all(dentro(s + a * u, y + b * v) for u, v in ((0, 1), (0, -1), (.9, 0), (-.9, 0), (.62, .72), (-.62, .72), (.5, -.75), (-.5, -.75))): continue
            if any(((s - m[0]) / ((a + m[2]) * .985 / densa)) ** 2 + ((y - m[1]) / ((b + m[3]) * .97 / densa)) ** 2 < 1 for m in messe): continue
            messe.append((s, y, a, b)); p, n = base_v(M, s, y); appendi(st, p + n * d, n, q, int(r.integers(1 << 30)), inclina=incl[0] + (incl[1] - incl[0]) * ss(alt[0], alt[1], y) + r.normal(0, .02), sporge=sporge + .02); k += 1
    return messe
def candela(st, x, y, z, h=.18, r=.032, seme=None): st.candele.append((x, y, z, h, r, RC.random() if seme is None else seme))
def gruppo(st, x, y, z, n, R, seme, alte=(.07, .30), lungo=None, grosse=(.022, .046)):   # un mucchietto di candele, le alte in mezzo
    r = np.random.default_rng(seme); M = []
    for _ in range(n * 30):
        if len(M) >= n: break
        a, d = r.uniform(0, 6.283), R * r.random() ** .6; px, pz = np.cos(a) * d, np.sin(a) * d
        if lungo is not None: px, pz = lungo[0] * r.uniform(-1, 1) + px * .3, lungo[1] * r.uniform(-1, 1) + pz * .3
        g = r.uniform(*grosse)
        if any(np.hypot(px - m[0], pz - m[1]) < g + m[2] + .012 for m in M): continue
        M.append((px, pz, g)); k = 1 - d / max(R, 1e-6) * .7; candela(st, x + px, y, z + pz, mix(alte[0], alte[1], np.clip(k * r.uniform(.45, 1.1), 0, 1)), g, r.random())
def pannello(st, M, s0, s1, Hf, ns=9, ny=7, y0=0., mat=0, dens=1., ds=0.): s = np.linspace(s0, s1, ns); S_ = np.repeat(s[:, None], ny, 1); Y = y0 + (Hf(s) - y0)[:, None] * np.linspace(0, 1, ny)[None]; pelle(st, M(S_, Y, np.zeros_like(S_)), mat, np.stack([S_ + ds, Y], -1), guarda=M(np.array((s0 + s1) / 2), np.array(2.), np.array(3.)), dens=dens)
def timpano(st, M, dentro, fuori, nk=6, dens=1., mat=0, mod=MODANO, km=1.):   # il muro fra l'arco della porta e la volta che gli sta sopra
    ys = np.unique(np.r_[dentro.righe(4, 8), np.linspace(max(dentro.ha, fuori.hi), fuori.ha, 9), fuori.hi]); ys = ys[ys <= fuori.ha]; xi, xo = dentro.x(ys), np.maximum(fuori.x(ys), dentro.x(ys)); g = M(np.array(0.), np.array(2.), np.array(4.))
    for l in (-1, 1): k = np.linspace(0, 1, nk); s = l * (xi[:, None] + (xo - xi)[:, None] * k[None]); Y = np.repeat(ys[:, None], nk, 1); pelle(st, M(s, Y, np.zeros_like(s)), mat, np.stack([s, Y], -1), guarda=g, dens=dens)
    if mod: spazza2(M, dentro.curva(4, 9), np.array(mod) * km, st, 2, guarda=g)
def intradosso(st, M, arco, prof, n=4, dens=1., mat=0):   # lo spessore del muro dentro un passaggio
    c = arco.curva(4, 9); dd = np.linspace(-.01, -prof, n); cm = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; A = lambda q: np.repeat(np.asarray(q)[:, None], n, 1); d = np.repeat(dd[None], len(c), 0); pelle(st, M(A(c[:, 0]), A(c[:, 1]), d), mat, np.stack([d, A(cm)], -1), guarda=M(np.array(0.), np.array(arco.hi * .8), np.array(-prof / 2)), dens=dens)
def piano(st, X, Z_, Y, dens=1.6, mat=1, luce=True):   # pavimento su una griglia di x e z
    P = np.stack([X, Y, Z_], -1); pelle(st, P, mat, np.stack([X, Z_], -1), guarda=(P[..., 0].mean(), P[..., 1].mean() + 5, P[..., 2].mean()), dens=dens, stort=0, luce=luce)
def piano_tondo(st, cx, cz, R, y, dens=1.6, nr=14, na=56, bordo=None):   # pavimento tondo: carta della luce quadrata, vista dall'alto
    r = np.linspace(0, 1, nr) * R; a = np.linspace(0, 2 * np.pi, na + 1); A, Rr = np.meshgrid(a, r, indexing='ij'); Rr = Rr * (bordo(A) if bordo else 1.); X, Zz = cx + np.sin(A) * Rr, cz + np.cos(A) * Rr; Y = y + ondul(X, Zz) if not callable(y) else y(X, Zz); P = np.stack([X, Y, Zz], -1); T, _, _, _, _ = griglia(P); D = np.stack([X, Zz], -1); L = np.stack([(X - cx) / (2 * R) + .5, (Zz - cz) / (2 * R) + .5], -1); st.metti(P, T, D, 1, L, 2 * R, 2 * R, dens=dens, guarda=(cx, 9, cz), stort=0)
def crociera(st, x0, x1, z0, z1, y0, H, buco=None, dens=.62, n=9, coste=(1, 1, 1), kc=1., taglia=None):   # volta a crociera acuta: spicchi e costoloni
    cx, cz, a, b = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2; ar = Arco(1., 0, 1.); f = lambda t: ar_y(t); g = (cx, y0 - 2, cz)
    def ar_y(t): t = np.clip(np.abs(t), 0, 1); R = (1 + 1.25 ** 2) / 2; v = np.sqrt(np.clip(R * R - (t + R - 1) ** 2, 0, None)) / 1.25; return v
    fu = lambda q: buco[2] * (1 + .15 * np.sin(q * 3 + 1) + .09 * np.sin(q * 7)); n = 17 if buco is not None else n
    t = 1 - (1 - np.linspace(0, 1, n)) ** 1.35; k = np.linspace(0, 1, 12 if buco is not None else 6)
    for sx, sz, asse in ((1, 1, 0), (-1, 1, 0), (1, -1, 0), (-1, -1, 0), (1, 1, 1), (-1, 1, 1), (1, -1, 1), (-1, -1, 1)):
        T_, K = np.meshgrid(t, k, indexing='ij'); o = T_ + (1 - T_) * K; u, w = (T_, o) if asse == 0 else (o, T_); P = np.stack([cx + sx * a * u, y0 + H * ar_y(T_) + .10 * np.sin(np.pi * K) * (1 - T_), cz + sz * b * w], -1)
        ti, D, L, lw, lh = griglia(P); D = np.stack([P[..., 2] if asse == 0 else P[..., 0], T_ * 6.], -1)
        if buco is not None: c = P.reshape(-1, 3)[ti].mean(1); q = np.arctan2(c[:, 0] - buco[0], c[:, 2] - buco[1]); ti = ti[np.hypot(c[:, 0] - buco[0], c[:, 2] - buco[1]) > fu(q) + .11]
        if len(ti): st.metti(P, ti, D, 0, L, lw, lh, guarda=g, dens=dens)
    if buco is not None: orlo_rotto(st, buco[0], buco[1], fu, lambda x, z: y0 + H * ar_y(np.minimum(np.abs(x - cx) / a, np.abs(z - cz) / b)), 73 + int(buco[1]), .20, 13)
    tt = np.sin(np.linspace(-1, 1, 15) * np.pi / 2); y = y0 + H * ar_y(tt)
    if coste[0]:
        for s in (1, -1): costolone(st, np.c_[cx + a * tt, y + .02, cz + s * b * tt], (0, -1, 0), .95 * kc)
    if coste[1]: costolone(st, np.c_[cx + a * tt, y + .02, np.full_like(tt, z1)], (0, -1, 0), 1.25 * kc)
    if coste[2]: costolone(st, np.c_[np.full_like(tt, x1), y + .02, cz + b * tt], (0, -1, 0), 1.25 * kc)
def orlo_rotto(st, cx, cz, rin, yv, seme, largo=.22, blocchi=15, spesso=.34, dens=.9):   # il bordo di un buco: conci spezzati, ognuno sporge a modo suo
    r = np.random.default_rng(seme); t = np.sort((np.arange(blocchi) + r.uniform(-.28, .28, blocchi)) / blocchi) * 2 * np.pi; t = np.r_[t, t[0] + 2 * np.pi]; A, J = [], []
    for i in range(blocchi): e = .012; q = [t[i] + e, t[i] * .5 + t[i + 1] * .5, t[i + 1] - e]; A += q; j = r.normal(0, 1, 4); J += [j, j + r.normal(0, .25, 4), j]
    A, J = np.array(A + [A[0] + 2 * np.pi]), np.array(J + [J[0]]).clip(-1.6, 1.6); ri = rin(A); P = []
    for q, (dr, dy) in enumerate(((largo, -.012), (largo * .45, -.045), (0, -.02), (.05, spesso * .8), (.5, spesso * 1.6))):
        rr = ri + dr + (J[:, 0] * largo * .30 if q in (1, 2, 3) else 0) + (J[:, 2] * .04 if q == 3 else 0); x, z = cx + np.sin(A) * rr, cz + np.cos(A) * rr; P.append(np.stack([x, yv(x, z) + dy + (J[:, 1] * .030 - .03 if q in (1, 2) else 0) + (J[:, 3] * .06 if q > 2 else 0), z], -1))
    P = np.stack(P, 1); pelle(st, P, 2, guarda=(cx, yv(np.array(cx), np.array(cz)) - 4, cz), dens=dens, ang=30)
def cerchio(cx, y, cz, R, n=48): a = np.linspace(0, 2 * np.pi, n + 1); return np.c_[cx + np.sin(a) * R, np.full(n + 1, y), cz + np.cos(a) * R]
# ---------------- 1: dove si arriva, e il corridoio di candele ----------------
def arrivo():
    st = Stanza('arrivo'); R, H = 5.6, 3.5; W = 2 * np.pi * R / 8; porta = Arco(1.30, 2.05, 3.30); cieco = Arco(1.20, 1.75, 3.05)
    for i in range(8):
        a = i * np.pi / 4; M = muro_tondo(0, 0, R, 0, a); campata(st, M, W, H, porta if i == 0 else cieco, prof=1.03 if i == 0 else .38, dentro=i != 0, ds=i * W)
        if i: fascia(st, M, -W / 2, W / 2, ZOCCOLO(.42, .40), 5)
        else: [fascia(st, M, l * 1.62, l * W / 2, ZOCCOLO(.42, .40), 3) for l in (-1, 1)]
        fascia(st, M, -W / 2, W / 2, CORNICE(H - .02), 5); b = a + np.pi / 8; pilastro(st, np.sin(b) * (R - .02), np.cos(b) * (R - .02), .42, H, .19, 6, 14, b, (b + np.pi - 2., b + np.pi + 2.))
        if i: tappezza(st, M, lambda s, y: y > .62 and abs(s) < cieco.x(y) - .02, (-1.1, 1.1, .6, 3.0), [(.78, 1), (.50, 3), (.36, 5), (.26, 8), (.19, 6)], 100 + i, d=-.35, giri=900, densa=1.04)
        if i in (1, 7, 3, 5): p, n = base_v(M, .0, .42); q = p + n * .22; gruppo(st, q[0], .42, q[2], 9 if i in (1, 7) else 6, .30, 200 + i, lungo=(.75 * abs(np.cos(a)), .75 * abs(np.sin(a))))
    # cupola crollata su un lato
    na, nt = 57, 9; an = np.linspace(0, 2 * np.pi, na); bx, bz, br = -.7, -1.1, 1.75; T_ = np.linspace(0, 1, nt); A, K = np.meshgrid(an, T_, indexing='ij'); dome = lambda A, K: np.stack([np.sin(A) * R * np.cos(K * np.pi / 2), H + 3.3 * np.sin(K * np.pi / 2), np.cos(A) * R * np.cos(K * np.pi / 2)], -1); rb = lambda q: br * (1 + .14 * np.sin(q * 3) + .09 * np.sin(q * 8 + 1)); tm = np.zeros(na)
    for i, a in enumerate(an): ks = np.linspace(0, 1, 400); C = dome(np.full(400, a), ks); f = np.hypot(C[:, 0] - bx, C[:, 2] - bz) < rb(np.arctan2(C[:, 0] - bx, C[:, 2] - bz)) + .10; tm[i] = ks[np.argmax(f)] if f.any() else 1.
    tm[-1] = tm[0]; P = dome(A, K * tm[:, None]); T, D, L, lw, lh = griglia(P); D = np.stack([A * R, K * tm[:, None] * 6], -1); st.metti(P, T, D, 0, L, lw, lh, guarda=(0, 2, 0), dens=.7); orlo_rotto(st, bx, bz, rb, lambda x, z: H + 3.3 * np.sqrt(np.clip(1 - (x * x + z * z) / (R * R), 0, 1)), 71, .26, 17)
    for i in range(8): b = i * np.pi / 4 + np.pi / 8; k = np.linspace(0, .94, 14); C = dome(np.full(14, b), k); C = C[np.hypot(C[:, 0] - bx, C[:, 2] - bz) > br * 1.05]; costolone(st, C, np.array([0, 2., 0]) - C, .95)
    piano_tondo(st, 0, 0, R + .25, lambda x, z: ondul(x, z) - .012, nr=11, na=40)
    r = np.random.default_rng(5)   # la frana sotto il buco
    for i in range(26): a, d = r.uniform(0, 6.283), 1.9 * r.random() ** .7; x, z = -3.3 + np.cos(a) * d * .9, -1.6 + np.sin(a) * d; s = r.uniform(.18, .62) * (1.2 - d * .25); sasso(st, (x, max(0, .55 - d * .34) + s * .22, z), (s * r.uniform(1, 1.5), s * .75, s), 300 + i)
    for i in range(9): a = r.uniform(0, 6.283); radice(st, (bx + np.cos(a) * br * 1.0, H + 3.0, bz + np.sin(a) * br * 1.0), (r.normal(0, .3), -1, r.normal(0, .3)), r.uniform(1.4, 3.6), r.uniform(.035, .085), 400 + i, giu=1.2, mosso=.7)
    for i, a in enumerate((2.6, 3.7, 4.4)): radice(st, (np.sin(a) * 5.0, H + 1.4, np.cos(a) * 5.0), (0, -1, 0), 5.0, .10, 440 + i, giu=1.1, mosso=.5, pav=.0, tiene=lambda p: p * np.array([1, 0, 1]) * min(1., 5.32 / max(1e-6, np.hypot(p[0], p[2]))) * 1. + np.array([0, p[1], 0]) if np.hypot(p[0], p[2]) > 5.32 else p)
    st.freddi.append(dict(tipo='buco', p=(bx, H + 3.4, bz), r=br, f=1.0))
    # --- corridoio ---
    z0, z1, hw, H, Ha = Z['corr0'], Z['corr1'], 2.3, 2.75, 5.15; nb = 6; W = (z1 - z0) / nb; volta = Arco(hw, H, Ha); cieco = Arco(.98, 1.30, 2.42)
    for l in (-1, 1):
        for i in range(nb):
            zc = z0 + W * (i + .5); M = muro_dritto((l * hw, 0, zc), (0, 0, 1), (-l, 0, 0)); campata(st, M, W, H, cieco, prof=.36, ds=i * W + (7 if l > 0 else 0)); fascia(st, M, -W / 2, W / 2, ZOCCOLO(.46, .42), 2); fascia(st, M, -W / 2, W / 2, CORNICE(H - .02, .13), 2)
            tappezza(st, M, lambda s, y: y > .74 and abs(s) < cieco.x(y) - .015, (-1., 1., .7, 2.42), [(.70, 1), (.48, 2), (.35, 5), (.25, 9), (.19, 7)], 500 + i + (50 if l > 0 else 0), d=-.33, giri=900, densa=1.04)
            tappezza(st, M, lambda s, y: y < 2.60 and abs(s) < 1.16 and y > .8 and abs(s) > cieco.x(y) + .22, (-1.15, 1.15, 1.7, 2.6), [(.24, 2)], 560 + i + (50 if l > 0 else 0), d=.0)
            gruppo(st, l * (hw - .20), .46, zc, 11, .2, 600 + i + (50 if l > 0 else 0), lungo=(.12, W * .40), alte=(.06, .34))
        for i in range(nb + 1): pilastro(st, l * (hw - .02), z0 + W * i, .46, H, .165, 6, 14, 0, (l * -np.pi / 2 - 2., l * -np.pi / 2 + 2.))
    M0, M1 = muro_dritto((0, 0, z0), (1, 0, 0), (0, 0, 1)), muro_dritto((0, 0, z1), (1, 0, 0), (0, 0, -1)); timpano(st, M0, Arco(1.36, 2.05, 3.34), volta); timpano(st, M1, Arco(1.55, 2.35, 3.85), volta); tappezza(st, M1, lambda s, y: y < volta.ha and abs(s) < volta.x(y) - .10 and abs(s) > np.where(y < 4.2, Arco(1.92, 2.35, 4.25).x(y), 0) and y > .7, (-2.2, 2.2, .7, 5.0), [(.50, 1), (.30, 7), (.22, 8)], 590, d=.02)
    rc = lambda q: (1 + .16 * np.sin(q * 3 + 1) + .10 * np.sin(q * 7)) / np.sqrt((np.sin(q) / .50) ** 2 + (np.cos(q) / 1.45) ** 2); vc = volta.curva(2, 60)[1:-1]; vc = vc[:len(vc) // 2 + 1]; yvc = lambda x, z: np.interp(-np.abs(x), vc[:, 0], vc[:, 1]) + .05; orlo_rotto(st, .15, 14.6, rc, yvc, 72, .17, 15, .30)
    for (za, zb, nz, na_, foro) in ((z0, z0 + 2 * W, 9, 9, 0), (z0 + 2 * W, z0 + 4 * W, 31, 26, 1), (z0 + 4 * W, z1, 9, 9, 0)):
     cv = volta.curva(2, na_)[1:-1]; zz = np.linspace(za, zb, nz); go = .10 * np.sin(np.pi * (zz - z0) / W) ** 2; X = cv[:, None, 0] * (1 + go[None] * .35); Y = cv[:, None, 1] + go[None] * ((cv[:, 1] - H) / (Ha - H))[:, None]; P = np.stack([X, Y, np.repeat(zz[None], len(cv), 0)], -1); T, D, L, lw, lh = griglia(P); D = np.stack([D[..., 1], D[..., 0]], -1); c = P.reshape(-1, 3)[T].mean(1); q = np.arctan2(c[:, 0] - .15, c[:, 2] - 14.6); T = T[np.hypot(c[:, 0] - .15, c[:, 2] - 14.6) > rc(q) + .09] if foro else T; st.metti(P, T, D, 0, L, lw, lh, guarda=(0, 2, (za + zb) / 2), dens=.7)
    for i in range(nb + 1): C = volta.curva(2, 12)[1:-1]; costolone(st, np.c_[C, np.full(len(C), z0 + W * i)], np.array([0, H, z0 + W * i]) - np.c_[C, np.full(len(C), z0 + W * i)] + [0, .001, 0], 1.0)
    costolone(st, np.c_[np.zeros(25), np.full(25, Ha + .02), np.linspace(z0, z1, 25)][np.abs(np.linspace(z0, z1, 25) - 14.6) > 1.5][:12], (0, -1, 0), .7); costolone(st, np.c_[np.zeros(12), np.full(12, Ha + .02), np.linspace(16.2, z1, 12)], (0, -1, 0), .7)
    x = np.linspace(-hw + .25, hw - .25, 9); zz = np.linspace(z0 - 1.35, z1 + .85, 41); X, Zz = np.meshgrid(x, zz, indexing='ij'); piano(st, X, Zz, ondul(X, Zz) - .006 - .012 * np.cos(X * 1.4))
    for i in range(7): radice(st, (.15 + r.normal(0, .35), Ha + .1, 14.6 + r.uniform(-1.4, 1.4)), (r.normal(0, .35), -1, r.normal(0, .3)), r.uniform(.8, 2.1), r.uniform(.022, .055), 460 + i, giu=1.2, mosso=.8)
    for i, (l, zc) in enumerate(((-1, 10.4), (1, 17.9))): radice(st, (l * 1.0, 4.65, zc), (l * .8, -1, .2), 5.2, .085, 480 + i, giu=1.0, mosso=.45, pav=0., tiene=lambda p, l=l: np.array([l * min(l * p[0], 2.0 if p[1] < .5 else 2.16), p[1], p[2]]))
    st.freddi.append(dict(tipo='buco', p=(.15, Ha + .5, 14.6), r=.55, l=1.4, f=.8)); return st
# ---------------- 2: la sala rotonda ----------------
def maschere():
    st = Stanza('maschere'); cz, R = Z['mas'], Z['Rm']; H, n = 5.0, 12; W = 2 * np.pi * R / n; pi_, pu = Arco(1.55, 2.35, 3.85), Arco(2.05, 2.9, 4.62); cieco = Arco(1.86, 2.75, 4.62); H0, H1 = .34, .74
    for i in range(n):
        a = i * np.pi / 6; M = muro_tondo(0, cz, R, 0, a); po = {6: pi_, 0: pu}.get(i); campata(st, M, W, H, po or cieco, prof={6: .44, 0: .42}.get(i, .46), dentro=po is None, ds=i * W, nk=5)
        lim = [(-W / 2, W / 2)] if po is None else [(-W / 2, -po.a - .34), (po.a + .34, W / 2)]
        for s0, s1 in lim: fascia(st, M, s0, s1, ZOCCOLO(H1, .46), 7 if po is None else 2); fascia(st, M, s0, s1, ZOCCOLO(H0, 1.02), 7 if po is None else 2, dens=1.2)
        fascia(st, M, -W / 2, W / 2, CORNICE(H - .02, .22), 7); b = a + np.pi / 12; pilastro(st, np.sin(b) * (R - .10), cz + np.cos(b) * (R - .10), H1, H, .27, 8, 18, b, (b + np.pi - 2.1, b + np.pi + 2.1), righe=4)
        if po is None: tappezza(st, M, lambda s, y: y > .92 and abs(s) < cieco.x(y) - .02, (-1.85, 1.85, .9, 4.6), [(1.22, 1), (.84, 2), (.62, 5), (.45, 8), (.33, 12), (.24, 16), (.18, 10)], 1000 + i, d=-.43, giri=1600, densa=1.05)
        else: pa = Arco(po.a + .36, po.hi, po.ha + .40); tappezza(st, M, lambda s, y: y < 4.72 and abs(s) < W / 2 - .30 and abs(s) > (pa.x(y) if y < pa.ha else 0) and y > 1., (-2.2, 2.2, 1., 4.7), [(.62, 2), (.44, 5), (.32, 9), (.22, 12)], 1000 + i, d=.01, giri=1200, densa=1.04)
        tappezza(st, M, lambda s, y: y < 4.74 and abs(s) < 2.02 and y > 3.3 and abs(s) > (cieco.x(y) if y < cieco.ha else 0) + .32, (-2.0, 2.0, 3.3, 4.7), [(.30, 2), (.22, 4)], 1100 + i, d=.01) if po is None else None
        for s in ((-1.25, 0, 1.25) if po is None else ()): p, nn = base_v(M, s, H1); q = p + nn * .22; gruppo(st, q[0], H1, q[2], 6, .24, 1200 + i * 5 + int(s * 2), lungo=(.5 * abs(np.cos(a)) + .05, .5 * abs(np.sin(a)) + .05), alte=(.08, .40)); p, nn = base_v(M, s + .5, H0); q = p + nn * .74; gruppo(st, q[0], H0, q[2], 4, .22, 1300 + i * 5 + int(s * 2), lungo=(.35 * abs(np.cos(a)) + .05, .35 * abs(np.sin(a)) + .05), alte=(.05, .24))
    # sopra l'uscita, la maschera madre che piange oro
    ro, yo = 1.75, 11.2; dome = lambda A, K: np.stack([np.sin(A) * (ro + (R - ro) * np.cos(K * np.pi / 2)), H + (yo - H) * np.sin(K * np.pi / 2), cz + np.cos(A) * (ro + (R - ro) * np.cos(K * np.pi / 2))], -1); A, K = np.meshgrid(np.linspace(0, 2 * np.pi, 61), np.linspace(0, 1, 10), indexing='ij'); go = np.sin(A * 6) ** 2 * np.sin(K * np.pi) * .16; P = dome(A, K); P += (P - np.array([0, 5, cz])) / np.linalg.norm(P - np.array([0, 5, cz]), axis=-1, keepdims=True) * go[..., None]; T, D, L, lw, lh = griglia(P); D = np.stack([A * R * .8, K * 10], -1); st.metti(P, T, D, 0, L, lw, lh, guarda=(0, 3, cz), dens=.62)
    for i in range(n): b = i * np.pi / 6 + np.pi / 12; k = np.linspace(0, .985, 18); C = dome(np.full(18, b), k); costolone(st, C, np.array([0, 3., cz]) - C, 1.15)
    pr = [(0, 1.6), (0, .0), (.10, -.10), (.26, -.12), (.34, -.02), (.40, .10), (.46, .02)]; C = cerchio(0, yo, cz, ro); d = (C - [0, yo, cz]) / ro; P = np.stack([C + d * q[0] + np.array([0, q[1], 0]) for q in pr], 1); pelle(st, P, 2, guarda=(0, yo - 1.5, cz), dens=.8)
    p0, nn = np.array([0, 5.95, cz + 8.55]), np.array([0, -.42, -1.]); appendi(st, p0, nn, 1.72, 77, tipo='pianto', alta=True, rolla=0)
    piano_tondo(st, 0, cz, R + .2, lambda x, z: ondul(x, z) - .016 - .030 * ss(6.5, 0, np.hypot(x, z - cz)), nr=14, na=60, dens=1.7)
    for zz0, zz1, hw in ((Z['corr1'] - .05, cz - R + 1.05, 1.62), (cz + R - 1.05, Z['sc0'] + .1, 2.1)): x = np.linspace(-hw, hw, 7); z = np.linspace(zz0, zz1, 5); X, Zz = np.meshgrid(x, z, indexing='ij'); piano(st, X, Zz, ondul(X, Zz) - .008)
    # il grande anello di candele appeso
    yl, rl = 5.35, 2.55; tubo(st, cerchio(0, yl, cz, rl, 40), .040, 7, 6); tubo(st, cerchio(0, yl + .10, cz, rl, 40), .018, 7, 4); tubo(st, cerchio(0, yl + .55, cz, rl * .52, 26), .024, 7, 5)
    for i in range(18): a = i / 18 * 2 * np.pi; x, z = np.sin(a) * rl, cz + np.cos(a) * rl; candela(st, x, yl + .10, z, .20 + .05 * np.sin(i * 2.4), .034); A = np.linspace(0, 2 * np.pi, 9); pp = np.array([(.0, -.05), (.03, -.03), (.075, .055), (.085, .07), (.07, .06), (0, .05)]); P = np.stack([x + np.cos(A)[:, None] * pp[None, :, 0], np.repeat(yl + .04 + pp[None, :, 1], 9, 0), z + np.sin(A)[:, None] * pp[None, :, 0]], -1); pelle(st, P, 7, luce=False, fuori=(x, yl + .02, z), stort=0)
    for i in range(9): a = i / 9 * 2 * np.pi + .17; x, z = np.sin(a) * rl * .52, cz + np.cos(a) * rl * .52; candela(st, x, yl + .57, z, .16, .028)
    for i in range(6): a = i / 6 * 2 * np.pi + .17; p, q, w = np.array([np.sin(a) * rl, yl, cz + np.cos(a) * rl]), np.array([np.sin(a) * rl * .52, yl + .55, cz + np.cos(a) * rl * .52]), np.array([np.sin(a) * .35, yo + .5, cz + np.cos(a) * .35]); t = np.linspace(0, 1, 5)[:, None]; tubo(st, p + (q - p) * t + [0, .08, 0] * np.sin(t * np.pi), .016, 7, 4); t = np.linspace(0, 1, 26)[:, None]; tubo(st, q + (w - q) * t, .011 + .007 * (np.arange(26) % 2), 7, 4)
    r = np.random.default_rng(9)
    for i in range(12): a = r.uniform(0, 6.283); radice(st, (np.sin(a) * 1.85, yo + 1.0, cz + np.cos(a) * 1.85), (-np.sin(a) * .3, -1, -np.cos(a) * .3), r.uniform(2.0, 4.2), r.uniform(.03, .08), 1400 + i, giu=1.1, mosso=.6, tiene=lambda p: p)
    for i, b in enumerate((1.5, 4.5, 8.5, 10.5)): a = b * np.pi / 6; radice(st, (np.sin(a) * 6.6, 9.6, cz + np.cos(a) * 6.6), (np.sin(a) * .6, -1, np.cos(a) * .6), 11., .13, 1450 + i, giu=.9, mosso=.38, pav=.0, passo=.3, tiene=lambda p: tieni_cupola(p, cz, R - .34, H, yo, ro))
    st.freddi.append(dict(tipo='tondo', p=(0, yo + 1.5, cz), r=ro, f=1.3)); return st
def tieni_cupola(p, cz, R, H, yo, ro):   # le radici corrono addosso alla volta e al muro, senza uscire
    d = np.hypot(p[0], p[2] - cz); m = R if p[1] < H else ro + (R - ro) * np.cos(np.arcsin(np.clip((p[1] - H) / (yo - H), 0, 1))) - .10; m = min(m, R - .75) if p[1] < .8 else m; k = m / max(d, 1e-6) if (d > m or d > m - .5) else 1.; return np.array([p[0] * k, p[1], cz + (p[2] - cz) * k])
# ---------------- 3: la scala ----------------
def scala():
    st = Stanza('scala'); z0, z1, z2, z3 = Z['sc0'], Z['sc1'], Z['sc2'], Z['sala0']; hw, H, Ha = 2.75, 2.7, 5.0; n = 18; pend = lambda z: Q2 * np.clip((np.asarray(z) - z1) / (z2 - z1), 0, 1); volta = Arco(hw, H, Ha); nb = 4; W = (z3 - z0) / nb; cieco = Arco(.88, 1.5, 2.45)
    for l in (-1, 1):
        for i in range(nb):
            zc = z0 + W * (i + .5); M_ = muro_dritto((l * hw, 0, zc), (0, 0, 1), (-l, 0, 0)); M = lambda s, y, d, M_=M_, zc=zc: M_(s, np.asarray(y) + pend(zc + np.asarray(s)), d); campata(st, M, W, H, cieco, prof=.34, ds=i * W, nk=6); fascia(st, M, -W / 2, W / 2, [(.46, -.27)] + ZOCCOLO(.52, .46)[1:], 6); fascia(st, M, -W / 2, W / 2, CORNICE(H - .02, .14), 6); tappezza(st, M, lambda s, y: y > .78 and abs(s) < cieco.x(y) - .015, (-.9, .9, .7, 2.42), [(.66, 1), (.44, 3), (.31, 6), (.23, 6)], 1500 + i + (20 if l > 0 else 0), d=-.32)
            for q in np.linspace(-W * .4, W * .4, 9): zz = zc + q; candela(st, l * (hw - .20 + .06 * np.sin(q * 9)), .52 + float(pend(zz)), zz, .07 + .22 * RC.random(), .030)
        for i in range(nb + 1): zz = z0 + W * i; pilastro(st, l * (hw - .02), zz, .52 + float(pend(zz)), H + float(pend(zz)), .17, 6, 14, 0, (l * -np.pi / 2 - 2., l * -np.pi / 2 + 2.))
    zz = np.linspace(z0, z3, 25); cv = volta.curva(2, 9)[1:-1]; P = np.stack([np.repeat(cv[:, None, 0], 25, 1), cv[:, None, 1] + pend(zz)[None], np.repeat(zz[None], len(cv), 0)], -1); T, D, L, lw, lh = griglia(P); st.metti(P, T, np.stack([D[..., 1], D[..., 0]], -1), 0, L, lw, lh, guarda=(0, -1, 47), dens=.7)
    for i in range(nb + 1): C = volta.curva(2, 12)[1:-1]; zc = z0 + W * i; Q = np.c_[C[:, 0], C[:, 1] + pend(zc), np.full(len(C), zc)]; costolone(st, Q, np.array([0, H + pend(zc) + .001, zc]) - Q, 1.05)
    M0, M1 = muro_dritto((0, 0, z0), (1, 0, 0), (0, 0, 1)), muro_dritto((0, Q2, z3), (1, 0, 0), (0, 0, -1)); timpano(st, M0, Arco(2.05, 2.9, 4.62), volta, 3); timpano(st, M1, Arco(2.35, 2.62, 4.62), volta, 3)
    pr = [(z0 - .1, 0)]; 
    for k in range(n): zz = z1 + (z2 - z1) * k / n; y = Q2 * k / n; pr += [(zz + .02 - .035, y), (zz - .035 + .03, y - .012), (zz + .0, y - .045), (zz + .02, y - .055), (zz + .02, y + Q2 / n + .004)]
    pr += [(z3 + .1, Q2)]; pr = np.array(pr); x = np.linspace(-hw + .3, hw - .3, 9); con = np.stack([np.repeat(x[:, None], len(pr), 1), np.repeat(pr[None, :, 1], 9, 0), np.repeat(pr[None, :, 0], 9, 0)], -1); con[..., 1] -= (.030 * np.exp(-(x / .9) ** 2) * (np.sin(np.arange(9) * 3.1) * .2 + 1))[:, None] * ((pr[:, 0] > z1) & (pr[:, 0] < z2))[None]; lu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; T, _, L, lw, lh = griglia(con); st.metti(con, T, np.stack([con[..., 0], np.repeat(lu[None], 9, 0)], -1), 2, L, lw, lh, dens=1.6, guarda=(0, 6, 47), ang=35); st.scalini = pr; return st
# ---------------- 4: la sala delle colonne e il canale ----------------
def colonne():
    st = Stanza('colonne'); z0, z1 = Z['sala0'], Z['sala1']; hw, nx, H, Hv, nb = 8.0, 4.4, 5.2, 4.1, 6; W = (z1 - z0) / nb; y0 = Q2; nicchia = Arco(1.02, 2.35, 3.75); lun = Arco(W / 2, 0, Hv)
    for i in range(nb):
        a, b = z0 + W * i, z0 + W * (i + 1); crociera(st, -nx, nx, a, b, y0 + H, Hv, coste=(1, i < nb - 1, 1), n=10); 
        for l in (-1, 1): buco = (l * 6.1, (a + b) / 2, .85) if (i, l) in ((1, 1), (3, -1), (4, 1)) else None; crociera(st, min(l * nx, l * hw), max(l * nx, l * hw), a, b, y0 + H, Hv, buco=buco, coste=(buco is None, i < nb - 1, 0), n=8, kc=.9); 
    for i, l in ((1, 1), (3, -1), (4, 1)): st.freddi.append(dict(tipo='buco', p=(l * 6.1, y0 + H + Hv + .4, z0 + W * (i + .5)), r=.85, f=.9))
    costa = np.linspace(-1, 1, 23); 
    for l in (-1, 1): 
        for i in range(nb): pass
    def ar_y(t): t = np.clip(np.abs(t), 0, 1); R = (1 + 1.25 ** 2) / 2; return np.sqrt(np.clip(R * R - (t + R - 1) ** 2, 0, None)) / 1.25
    for l in (-1, 1):
        for i in range(nb):
            zc = z0 + W * (i + .5); M = muro_dritto((l * hw, y0, zc), (0, 0, 1), (-l, 0, 0)); campata(st, M, W, H, nicchia, prof=.30, vano=.62, ds=i * W, nk=5); fascia(st, M, -W / 2, -1.36, ZOCCOLO(.50, .34), 2); fascia(st, M, 1.36, W / 2, ZOCCOLO(.50, .34), 2); fascia(st, M, -W / 2, W / 2, CORNICE(H - .02, .20), 2)
            pannello(st, M, -W / 2, W / 2, lambda s: H + Hv * ar_y(s / (W / 2)), 13, 6, H, ds=i * W); tappezza(st, M, lambda s, y: y > H + .16 and y < H + Hv * ar_y(s / (W / 2)) - .16, (-1.9, 1.9, H + .1, H + Hv), [(.92, 1), (.58, 2), (.42, 4), (.30, 6)], 2000 + i + (40 if l > 0 else 0), d=.01, alt=(3., 7.), incl=(.1, .40)); tappezza(st, M, lambda s, y: y > .9 and y < H - .34 and abs(s) < W / 2 - .28 and abs(s) > (Arco(1.36, 2.35, 4.1).x(y) if y < 4.1 else 0), (-1.8, 1.8, .9, 4.9), [(.36, 3), (.27, 6), (.20, 6)], 2100 + i + (40 if l > 0 else 0), d=.01)
            sasso(st, (l * (hw + .28), y0 + .20, zc), (1.25, .46, 1.50), 2200 + i, giro=0, schegge=0); st.statue = getattr(st, 'statue', []) + [dict(p=(l * (hw + .30), y0 + .42, zc), g=-l * np.pi / 2, s=1.0, v=(i * 2 + (l > 0)) % 5)]
            gruppo(st, l * (hw - .42), y0 + .02, zc, 8, .3, 2300 + i + (40 if l > 0 else 0), lungo=(.12, .75), alte=(.05, .26))
        for i in range(nb + 1):
            zc = z0 + W * i; m = i in (0, nb); pilastro(st, l * (hw - .02), zc, y0 + .5, y0 + H, .22, 6, 14, 0, (l * -np.pi / 2 - 2., l * -np.pi / 2 + 2.), righe=4)
            pilastro(st, l * nx, zc, y0 - .05, y0 + H, .43, 8, 18 if m else 32, 0, ((0 if i == 0 else np.pi) - 1.9, (0 if i == 0 else np.pi) + 1.9) if m else None, rotto=None, righe=6)
            if not m: k = i * 7 + (3 if l > 0 else 0); [gruppo(st, l * nx + np.sin(a) * .86, y0 + .0, zc + np.cos(a) * .86, 5, .20, 2400 + k * 9 + j, alte=(.06, .30)) for j, a in enumerate(np.array([.3, 2.2, 4.1]) + k)]
    M0, M1 = muro_dritto((0, y0, z0), (1, 0, 0), (0, 0, 1)), muro_dritto((0, y0, z1), (1, 0, 0), (0, 0, -1)); nave = lambda s: H + Hv * ar_y(s / nx); lato = lambda s: H + Hv * ar_y((np.abs(s) - (nx + hw) / 2) / ((hw - nx) / 2))
    class Nave:
        hi, ha = H, H + Hv
        def x(s, y): y = np.asarray(y, float); q = np.clip((y - H) / Hv, 0, 1); R = (1 + 1.25 ** 2) / 2; return np.where(y <= H, nx, nx * np.clip(np.sqrt(np.clip(R * R - (q * 1.25) ** 2, 0, None)) - (R - 1), 0, 1))
    pin, pout = Arco(2.35, 2.62, 4.62), Arco(2.75, 4.0, 7.9); timpano(st, M0, pin, Nave(), 7, km=1.2); timpano(st, M1, pout, Nave(), 6, km=2.0); intradosso(st, M1, pout, 2.55, 5, dens=.8); timpano(st, muro_dritto((0, y0, z1 + 2.52), (1, 0, 0), (0, 0, -1)), Arco(2.75, 4.0, 7.45), pout, 2, mod=None)
    for M in (M0, M1):
        for l in (-1, 1): pannello(st, M, l * nx, l * hw, lato, 9, 8, 0); fascia(st, M, l * 4.9, l * hw, ZOCCOLO(.50, .34), 2)
    tappezza(st, M0, lambda s, y: y > 1. and y < min(float(nave(s)), 8.9) - .2 and abs(s) < nx - .5 and abs(s) > (Arco(2.95, 2.62, 5.2).x(y) if y < 5.2 else 0), (-4., 4., 1., 8.9), [(1.1, 1), (.62, 6), (.42, 10), (.30, 14)], 2600, d=.02, alt=(2, 7), incl=(0, .35))
    for l in (-1, 1): tappezza(st, M1, lambda s, y: y > 1. and y < float(lato(np.array(s))) - .2 and nx + .5 < abs(s) < hw - .2, (min(l * 4.8, l * 7.9), max(l * 4.8, l * 7.9), 1., 8.8), [(.85, 1), (.55, 3), (.40, 6), (.28, 9)], 2610 + l, d=.02, alt=(2, 7), incl=(0, .35))
    # la corona di maschere attorno al portale
    ca = Arco(2.75 + .98, 4.0, 7.9 + 1.02).curva(2, 60, y0=1.3); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ca, axis=0), axis=1))]
    for i, q in enumerate(np.linspace(.0, d[-1], 25)): s, y = np.interp(q, d, ca[:, 0]), np.interp(q, d, ca[:, 1]); y < 8.95 and appendi(st, *base_v(M1, s, y), .46 if i != 12 else .60, 2650 + i, inclina=.05 + .28 * ss(2, 8, y), rolla=-.55 * s / 3.7 * ss(3.8, 8, y), tipo=['vuota', 'serena', 'pianto'][i % 3] if i != 12 else 'regina', alta=True)
    # pavimento col canale in mezzo
    x = np.array([-8.95, -8.0, -6.8, -5.8, -4.8, -3.8, -2.9, -2.08, -2.06, -1.98, -1.88, -1.82, -1.74, -1.50, -1.44, -1.20, -.6, 0]); y = np.array([0, 0, 0, 0, 0, 0, 0, 0, .035, .055, .055, .035, -.16, -.165, -.33, -.335, -.34, -.345]); x, y = np.r_[x, -x[::-1][1:]], np.r_[y, y[::-1][1:]]; zz = np.r_[z0 - .3, z0 + .05, z0 + .12, z0 + .16, z0 + .22, z0 + .29, z0 + .34, np.linspace(z0 + .8, z1 + 2.75, 48)]; X, Zz = np.meshgrid(x, zz, indexing='ij'); fine = ss(z1 + .3, z1 - .5, Zz) * ss(z0 + .14, z0 + .32, Zz); yy = y[:, None] * fine; piano(st, X, Zz, y0 + yy - .09 * ss(z0 + .13, z0 + .05, Zz) + ondul(X, Zz) * np.where(np.abs(X) < 2.1, .35, 1.) - .010 * (np.abs(X) > 2.2), dens=1.5)
    r = np.random.default_rng(12)
    for i, (l, zc) in enumerate(((1, 58.5), (-1, 66.6), (1, 70.6))):
        for j in range(4): a = r.uniform(0, 6.283); radice(st, (l * 6.1 + np.cos(a) * .8, y0 + H + Hv + .1, zc + np.sin(a) * .8), (r.normal(0, .3), -1, r.normal(0, .3)), r.uniform(1.6, 4.), r.uniform(.04, .09), 2700 + i * 9 + j, giu=1.1, mosso=.6)
    for i, (l, k) in enumerate(((1, 2), (-1, 3), (1, 4), (-1, 1))): zc = z0 + W * k; radice(st, (l * nx + .5, y0 + H + 1.2, zc), (0, -1, 0), 7.6, .11, 2750 + i, giu=.9, mosso=.9, pav=y0, passo=.24, rami=3, tiene=lambda p, l=l, zc=zc: (lambda d: np.array([l * nx + (p[0] - l * nx) * d, p[1], zc + (p[2] - zc) * d]))((.50 if y0 + .7 < p[1] < y0 + H - .8 else .78) / max(1e-6, np.hypot(p[0] - l * nx, p[2] - zc))) if p[1] > y0 + .1 else p)
    for i in range(16): l = r.choice([-1, 1]); zc = r.uniform(z0 + 1, z1 - 1); s = r.uniform(.12, .42); sasso(st, (l * r.uniform(6.7, 7.4), y0 + s * .2, zc), (s * 1.3, s * .7, s), 2800 + i)
    for l in (-1, 1): braciere(st, l * 3.55, y0, z1 - 1.25)
    for i in range(11): candela(st, r.uniform(-1.15, 1.15), y0 - .085, z0 + 1.6 + i * 2.0 + r.uniform(-.5, .5), .10, .040, 2 + r.random())   # quelle che galleggiano
    return st
def braciere(st, x, y0, z, s=1.):
    a = np.linspace(0, 2 * np.pi, 25); pr = np.array([(.30, 0), (.32, .05), (.20, .10), (.075, .16), (.065, .55), (.11, .60), (.065, .66), (.06, .80), (.16, .88), (.34, 1.00), (.42, 1.14), (.45, 1.16), (.42, 1.18), (.36, 1.10), (.0, 1.06)]) * s; P = np.stack([x + np.sin(a)[:, None] * pr[None, :, 0], y0 + np.repeat(pr[None, :, 1], 25, 0), z + np.cos(a)[:, None] * pr[None, :, 0]], -1); pelle(st, P, 7, luce=False, fuori=(x, y0 + .8 * s, z), stort=0, ang=35); st.bracieri.append((x, y0 + 1.10 * s, z, s))
# ---------------- 5: l'arena ----------------
def arena():
    st = Stanza('arena'); cz, R, y0 = Z['ar'], Z['Ra'], Q2; n, H, Hd = 16, 8.0, 10.6; W = 2 * np.pi * R / n; porta = Arco(2.75, 4.0, 7.45); nic = Arco(1.75, 3.7, 6.35); st.statue = []
    for i in range(n):
        a = i * 2 * np.pi / n; M = muro_tondo(0, cz, R, y0, a); p = i == 8; dietro = i in (15, 0, 1); campata(st, M, W, H, porta if p else nic, prof=.30 if p else .42, vano=0 if p or dietro else .95, dentro=not p, ds=i * W, nk=4, dens=.95, mod=np.array(MODANO) * 1.5)
        for s0, s1 in ([(-W / 2, W / 2)] if not p else [(-W / 2, -3.2), (3.2, W / 2)]): fascia(st, M, s0, s1, ZOCCOLO(.62, .62, 1.4), 7 if not p else 2)
        fascia(st, M, -W / 2, W / 2, CORNICE(H - .02, .32), 7); b = a + np.pi / n + {7: -.022, 8: .022}.get(i, 0); pilastro(st, np.sin(b) * (R - .22), cz + np.cos(b) * (R - .22), y0 + .62, y0 + H, .42, 8, 18, b, (b + np.pi - 2.1, b + np.pi + 2.1), righe=5, cap=1.3, base=1.2)
        if p or dietro: continue
        q = M(np.array(0.), np.array(.62), np.array(-.55)); sasso(st, (q[0], y0 + .32, q[2]), (2.3, .64, 2.0), 3000 + i, giro=-a, schegge=0); st.statue.append(dict(p=(q[0], y0 + .62, q[2]), g=a + np.pi, s=1.72, v=[0, 3, 1, 0, 2, 4][i % 6]))
        for s in (-1.35, 0, 1.35): p_, nn = base_v(M, s, .62); q = p_ + nn * .36; gruppo(st, q[0], y0 + .62, q[2], 5, .26, 3100 + i * 7 + int(s), lungo=(.42 * abs(np.cos(a)) + .06, .42 * abs(np.sin(a)) + .06), alte=(.08, .36))
        tappezza(st, M, lambda s, y: y > 1. and y < H - .4 and abs(s) < W / 2 - .52 and abs(s) > (Arco(2.25, 3.7, 6.9).x(y) if y < 6.9 else 0), (-2.6, 2.6, 1., 7.6), [(.55, 2), (.40, 5), (.28, 8)], 3200 + i, d=.01, alt=(2, 7), incl=(0, .35))
    # cupola sfondata
    hx, hz = .9, cz + 2.6; rb = lambda q: 4.7 * (1 + .13 * np.sin(q * 2 + .6) + .10 * np.sin(q * 5 + 2) + .05 * np.sign(np.sin(q * 13)) + .045 * np.sin(q * 23 + 1)); dome = lambda A, K: np.stack([np.sin(A) * R * np.cos(K * np.pi / 2), y0 + H + Hd * np.sin(K * np.pi / 2), cz + np.cos(A) * R * np.cos(K * np.pi / 2)], -1); na = 129; an = np.linspace(0, 2 * np.pi, na); tm = np.zeros(na)
    for i, a in enumerate(an):
        ks = np.linspace(0, 1, 400); C = dome(np.full(400, a), ks); q = np.arctan2(C[:, 0] - hx, C[:, 2] - hz); f = np.hypot(C[:, 0] - hx, C[:, 2] - hz) < rb(q); tm[i] = ks[np.argmax(f)] if f.any() else 1.
    tm[-1] = tm[0]; A, K = np.meshgrid(an, np.linspace(0, 1, 15), indexing='ij'); P = dome(A, K * tm[:, None]); T, D, L, lw, lh = griglia(P); st.metti(P, T, np.stack([A * R * .75, K * tm[:, None] * 17], -1), 0, L, lw, lh, guarda=(0, 2, cz), dens=.62)
    e = P[:, -1]; fu = np.c_[e[:, 0] - hx, np.zeros(na), e[:, 2] - hz]; fu /= np.linalg.norm(fu, axis=1, keepdims=True); r = np.random.default_rng(14); jj = .10 * np.repeat(r.normal(0, 1, na // 2 + 1), 2)[:na, None]; jj[-1] = jj[0]; or_ = np.stack([e, e + fu * (.05 + jj) + [0, .42, 0], e + fu * (.35 - jj) + [0, .80, 0], e + fu * 1.6 + [0, 1.0, 0]], 1); pelle(st, or_, 2, guarda=(hx, y0 + 30, hz), dens=.9, ang=25)
    for i in range(n): b = (i + .5) * 2 * np.pi / n; j = int(round(b / (2 * np.pi) * (na - 1))); k = np.linspace(0, tm[j] * .992, 16); C = dome(np.full(16, b), k); costolone(st, C, np.array([0, y0 + 5., cz]) - C, 1.7)
    # pavimento a specchio; ai bordi riaffiora
    yp = lambda x, z: y0 - .115 + ondul(x, z) * .8 + .125 * ss(10.6, 14.4, np.hypot(x, z - cz) + ondul(x * .8, z * .8) * 60); piano_tondo(st, 0, cz, R + .3, yp, nr=20, na=80, dens=1.35, bordo=lambda a: 1 - .045 * (np.abs(a - np.pi) < .24)); x = np.linspace(-3.6, 3.6, 9); z = np.linspace(Z['sala1'] + 2.6, cz - R + 1.5, 6); X, Zz = np.meshgrid(x, z, indexing='ij'); piano(st, X, Zz, yp(X, Zz) + .004)
    # il palco e il trono
    tx, tz = 0., cz + 11.2
    for k in range(5): rr = 5.3 - k * .52; a = np.linspace(np.pi * .5 - .35, np.pi * 1.5 + .35, 41); pr = [(rr, -.30), (rr, .15), (rr + .025, .165), (rr + .025, .195), (rr, .20), (rr - .56, .20)]; P = np.stack([np.stack([tx + np.sin(a) * q[0], np.full(41, y0 + k * .20 + q[1]), tz + np.cos(a) * q[0]], -1) for q in pr], 1); pelle(st, P, 2, guarda=(0, y0 + 14, cz - 3), dens=1.2, ang=35)
    a = np.linspace(np.pi * .5 - .35, np.pi * 1.5 + .35, 41); P = np.stack([np.stack([tx + np.sin(a) * q, np.full(41, y0 + 1.), tz + np.cos(a) * q], -1) for q in np.linspace(.02, 2.70, 5)], 1); pelle(st, P, 2, guarda=(0, 14, tz), dens=1.2); st.trono = (tx, y0 + 1.0, tz)
    trono(st, tx, y0 + 1.0, tz + .9)
    # dietro il trono: l'aureola di spade e di maschere
    c = np.array([0, y0 + 5.6, cz + R - .95]); ap = lambda q, d, s, **k: appendi(st, c + np.array([np.sin(q) * d, np.cos(q) * d, .35 * (d / 3.6) ** 2 * 0]), (0, -.16, -1), s, int(q * 1000) + int(d * 77), rolla=-q * .85, **k); appendi(st, c + [0, 0, -.38], (0, -.16, -1), 1.62, 5, tipo='regina', alta=True, rolla=0)
    for k, (d, m, s, of) in enumerate(((1.62, 11, .56, 0), (2.55, 15, .66, .5), (3.62, 19, .78, 0))):
        for i in range(m):
            q = (i + of) / m * 2 * np.pi; pos = c[1] + np.cos(q) * d
            if pos > y0 + 1.6 and pos < y0 + H + 1.9: ap(q, d, s, tipo=['serena', 'vuota', 'pianto', 'riso'][(i + k) % 4], alta=True)
    for i in range(22): q = (i + .5) / 22 * 2 * np.pi; ang = np.array([np.sin(q), np.cos(q), 0]); lu = 5.0 + .7 * (i % 2); (np.cos(q) > -.62) and spada(st, c + ang * 1.4 + [0, 0, .10], ang, np.array([0, 0, -1.]), lu)
    for l in (-1, 1): braciere(st, l * 3.3, y0 + .4, tz - 2.6, 1.15); braciere(st, l * 5.2, y0, tz - 3.4, 1.15)
    for j, a in enumerate(np.linspace(np.pi * .62, np.pi * 1.38, 15)): rr = 4.95 - (j % 4) * .52; abs(a - np.pi) > .16 and gruppo(st, tx + np.sin(a) * rr, y0 + .20 * (1 + j % 4), tz + np.cos(a) * rr, 5, .17, 3400 + j, alte=(.06, .32))
    # macerie della cupola lungo i bordi, e radici che pendono dal buco
    for i in range(74):
        g = i % 5; ce = [(2.0, 11.7), (4.35, 11.9), (5.3, 12.0), (1.15, 12.3), (3.75, 12.6)][g]; a = ce[0] + r.normal(0, .13); d = ce[1] + r.normal(0, .75); s = r.uniform(.20, 1.15) * np.exp(-abs(d - ce[1]) * .35); d = min(d, 13.2); sasso(st, (np.sin(a) * d, y0 + s * .18 + max(0, .30 - abs(d - ce[1]) * .3) * r.random(), cz + np.cos(a) * d), (s * r.uniform(1, 1.7), s * r.uniform(.6, .9), s), 3500 + i); st.ostacoli = getattr(st, 'ostacoli', []) + ([(np.sin(a) * d, cz + np.cos(a) * d, s * .62)] if s > .34 else [])
    for i in range(26): a = r.uniform(0, 6.283); rr = float(rb(a)); radice(st, (hx + np.sin(a) * rr * 1.02, y0 + H + Hd * .965, hz + np.cos(a) * rr * 1.02), (-np.sin(a) * .25, -1, -np.cos(a) * .25), r.uniform(2.5, 8.0), r.uniform(.05, .17), 3700 + i, giu=1.0, mosso=.42, passo=.34, rami=3)
    for i, b in enumerate((2, 5, 11, 13)): a = (b + .5) * 2 * np.pi / n; radice(st, (np.sin(a) * 7.5, y0 + 16.6, cz + np.cos(a) * 7.5), (np.sin(a) * .7, -.8, np.cos(a) * .7), 22., .24, 3750 + i, giu=.55, mosso=.30, pav=y0 - .05, passo=.42, rami=4, tiene=lambda p: tieni_arena(p, cz, R, y0, H, Hd))
    st.freddi.append(dict(tipo='luna', p=(hx, y0 + H + Hd, hz), r=4.7, f=1.)); st.orlo = or_; return st
def tieni_arena(p, cz, R, y0, H, Hd): d = np.hypot(p[0], p[2] - cz); h = p[1] - y0; m = R - .62 if h < H else R * np.cos(np.arcsin(np.clip((h - H) / Hd, 0, 1))) - .34; m = min(m, R - 1.1) if h < .8 else m; k = m / max(d, 1e-6) if d > m - .8 else 1.; return np.array([p[0] * k, p[1], cz + (p[2] - cz) * k])
def blocco(st, x0, x1, y0, y1, z0, z1, s=.05, mat=2, seme=0, ang=35):   # un masso squadrato con gli spigoli smussati, una pelle sola
    xs = lambda a, b: np.array([a, a + s, (a + b) / 2, b - s, b]); P, T = [], []; k = 0
    V, F = ICO; q = V / np.abs(V).max(1, keepdims=True); d = np.array([x1 - x0, y1 - y0, z1 - z0]) / 2; g = [np.linspace(-1, 1, 7)] * 2; 
    for ax in range(3):
        for sg in (-1, 1):
            h = np.r_[-1, -1 + 2 * s / (2 * d[(ax + 1) % 3]), 0, 1 - 2 * s / (2 * d[(ax + 1) % 3]), 1]; v = np.r_[-1, -1 + 2 * s / (2 * d[(ax + 2) % 3]), 0, 1 - 2 * s / (2 * d[(ax + 2) % 3]), 1]; A, B = np.meshgrid(h, v, indexing='ij'); C = np.zeros((5, 5, 3)); C[..., ax] = sg; C[..., (ax + 1) % 3] = A; C[..., (ax + 2) % 3] = B; w = C * d; orlo = (np.abs(A) == 1) | (np.abs(B) == 1); w[..., ax] -= sg * orlo * s; w[..., (ax + 1) % 3] -= np.sign(A) * (np.abs(A) == 1) * 0; w = np.clip(w, -d, d); w += np.array([x0 + x1, y0 + y1, z0 + z1]) / 2; D = np.stack([w[..., (ax + 1) % 3], w[..., (ax + 2) % 3]], -1) if ax != 0 else np.stack([w[..., 2], w[..., 1]], -1); pelle(st, w, mat, D, fuori=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ang=ang, stort=.006)
def trono(st, x, y, z):
    B = lambda *a, **k: blocco(st, x + a[0], x + a[1], y + a[2], y + a[3], z + a[4], z + a[5], **k)
    B(-1.05, 1.05, 0, .30, -.95, .62, s=.05); B(-.80, .80, .30, .74, -.72, .55, s=.05)
    for l in (-1, 1): B(min(l * .60, l * .92), max(l * .60, l * .92), .30, 1.22, -.78, .55, s=.06); B(min(l * .56, l * .98), max(l * .56, l * .98), 1.20, 1.36, -.88, .55, s=.05); B(min(l * .66, l * .98), max(l * .66, l * .98), .3, 3.55, .30, .70, s=.07); sasso(st, (x + l * .82, y + 3.80, z + .5), (.34, .62, .34), 90 + (l > 0), giro=.78, schegge=0)
    ar = Arco(.92, 2.9, 4.35); ys = np.r_[.5, ar.righe(3, 9)[1:]]; k = np.linspace(-1, 1, 9); s = np.maximum(ar.x(ys), 1e-3)[:, None] * k[None]; Y = np.repeat(ys[:, None], 9, 1); M = muro_dritto((x, y, z + .36), (1, 0, 0), (0, 0, -1)); pelle(st, M(s, Y, np.zeros_like(s) - .05), 2, guarda=(x, y + 2, z - 4), dens=1.3); spazza2(M, ar.curva(3, 9, y0=.6), np.array(MODANO) * .85, st, 2, guarda=(x, y + 2, z - 4), dens=1.2); appendi(st, (x, y + 3.05, z + .33), (0, -.1, -1), .78, 6, tipo='vuota', alta=True, rolla=0)
def spada(st, p, d, n, l, larga=.13):   # spada di pietra: lama a losanga, guardia, pomo
    b = np.cross(d, n); C = np.array([(-.55, .035, .035), (-.12, .035, .035), (-.10, .30, .05), (0., .32, .05), (.02, larga * .55, .045), (l * .62, larga * .45, .035), (l * .93, larga * .34, .028), (l, .004, .004)]); a = np.array([0, .5, 1, 1.5, 2]) * np.pi; P = np.stack([np.stack([p + d * c[0] + b * np.cos(t) * c[1] + n * np.sin(t) * c[2] for t in a]) for c in C]); pelle(st, P, 2, luce=False, fuori=p + d * l * .4, ang=30, stort=0); sasso(st, p - d * .60, (.13, .13, .13), 7, schegge=6)
TUTTE = dict(arrivo=arrivo, maschere=maschere, scala=scala, colonne=colonne, arena=arena)
