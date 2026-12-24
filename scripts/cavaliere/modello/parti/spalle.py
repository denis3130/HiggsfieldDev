# spalle.py: il portacero sulla spalla sinistra (piastra, corona raccogli-cera col beccuccio, ventola, tre ceri accesi, quattro moncherini, cera colata, tre lame) e lo spallaccio destro (coppa, tre lame, rotella).
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, cv2, lamiera as L, tela, ferramenta as FE, misure as M, scheletro as SC, dipingi as D
from lamiera import rad, liscio, campana, spigolo, curva, nz
from scipy.spatial import cKDTree
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); gr = lambda u, v: np.meshgrid(u, v); esa = D.esa; mor = lambda a, b, t: a + (b - a) * t
# ------------------------------------------------------------------ attrezzi
class Mappa:
    """tela + posizione 3D (a riposo) di ogni suo punto: si disegna ragionando nello spazio, non nello sviluppo"""
    def __init__(s, pz, isola=0, passo=.0005):
        from vedi import _raster, triangoli
        s.T = tela.Tela(pz, isola, passo); T, A, f = triangoli(pz); k = pz.isola[f] == isola; T, A = T[k], A[k]; U = pz.UV[A]; S = np.stack([(U[..., 0] - s.T.x0) / passo, (U[..., 1] - s.T.y0) / passo], -1); W, H = s.T.w, s.T.h; zb = np.zeros((H, W)); ti = np.full((H, W), -1, np.int32); b0, b1 = np.zeros((H, W)), np.zeros((H, W)); _raster(S.astype(float), np.ones((len(S), 3)), W, H, zb, ti, b0, b1); s.m = ti >= 0; s.P = np.full((H, W, 3), 9., np.float32); t = ti[s.m]; B = np.stack([b0[s.m], b1[s.m], 1 - b0[s.m] - b1[s.m]], 1); s.B, s.t, s.Tr = B, t, T; s.P[s.m] = np.einsum('ij,ijk->ik', B, pz.V[T][t]); s.k = cKDTree(s.P[s.m][::3]); s.xy = np.stack([s.T.X[s.m], s.T.Y[s.m]], 1)[::3]
    def f(s, fun, vuoto=0.): o = np.full(s.m.shape, vuoto, np.float32); o[s.m] = fun(s.P[s.m].astype(float)); return o
    def campo(s, val): o = np.zeros(s.m.shape, np.float32); o[s.m] = (val[s.Tr][s.t] * s.B).sum(1); return o          # valore per vertice -> tela
    def uv(s, p): d, i = s.k.query(np.atleast_2d(p)); return s.xy[i]
    def rib(s, p, r=.0036, h=.0016, mat=None): [s.T.ribattino(x, y, r, h, mat) for x, y in s.uv(p)]; return s
    def linea(s, p, larg=.0016, prof=-.0007, **k): s.T.linea(s.uv(p), larg, prof, **k); return s
def maglia_giro(G, mat='cera', nome='', tappo_giu=False, inverti=False):
    """G (nv,nu,3) chiusa nel giro; l'ultima riga può essere un punto. UV in metri a cilindro"""
    G = np.asarray(G, float); nv, nu = G.shape[:2]; per = np.linalg.norm(np.roll(G, -1, 1) - G, axis=2).sum(1).max(); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]; F, UV = [], []
    for i in range(nv - 1):
        for k in range(nu): k2 = (k + 1) % nu; F.append((i * nu + k, i * nu + k2, (i + 1) * nu + k2, (i + 1) * nu + k)); u0, u1 = per * k / nu, per * (k + 1) / nu; UV += [(u0, al[i]), (u1, al[i]), (u1, al[i + 1]), (u0, al[i + 1])]
    p = L.Pezzo(G.reshape(-1, 3), F, UV, np.zeros(len(F)), mat, nome)
    if inverti: L._rovescia(p)
    return L.salda(p, 1e-6)
def unisci1(l, nome): return L.unisci(l, nome)
# ------------------------------------------------------------------ la piastra del portacero: sezione a superellisse attorno a un centro, prolungata dritta verso il collo
CX, CY, ZW, ZT = .232, .015, 1.496, 1.580
def raggio_pianta(w):
    """raggio in pianta all'azimut w (0 fuori, +90 dietro, -90 davanti)"""
    c, s = np.abs(np.cos(w)), np.abs(np.sin(w)); Y = np.where(np.sin(w) > 0, .126, .129); e = 2.35; return ((c / .1285) ** e + (s / Y) ** e) ** (-1 / e)
def frac_cor(w): return np.interp(np.degrees(w), [-60, -40, -10, 10, 60, 90], [.68, .75, .82, .83, .74, .715])          # la corona sta a questa frazione del raggio in pianta
def z_labbro(w): return curva([-60, -48, -30, -8, 10, 40, 90], [1.500, 1.5745, 1.5865, 1.5935, 1.5965, 1.6030, 1.6050])(np.degrees(w))
def _zl(w, z0): return np.maximum(np.minimum(z_labbro(w), z0 + curva([-60, -48, -36, -22, -6, 90], [.0030, .0040, .0085, .0200, .045, .06])(np.degrees(w))), z0 + .003)
def espo(w): return np.interp(np.degrees(w), [-90, -45, 0, 45, 90], [2.15, 2.5, 3.1, 2.9, 2.5])
def sale(x): return .013 * liscio(x, .172, .130)
def z_piastra(x, y):
    """quota della piastra sopra il punto (x,y) (solo la parte alta, fino al massimo della pancia)"""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); dx = np.maximum(x - CX, 0); w = np.arctan2(y - CY, dx); h = np.hypot(dx, y - CY) / raggio_pianta(w); e = espo(w); return ZW + (ZT - ZW) * np.clip(1 - np.clip(h, 0, 1) ** e, 0, 1) ** (1 / e) + sale(x) * liscio(h, 1, .55)
def _w_di_u(s):
    """s in metri lungo l'orlo: davanti-collo ... fuori ... dietro-collo -> (w, x del centro)"""
    a = .104; q = .395; w = np.clip((s - a) / q, 0, 1) * np.pi - np.pi / 2; x = np.where(s < a, .128 + (CX - .128) * s / a, np.where(s > a + q, CX - (CX - .128) * (s - a - q) / a, CX)); return w, x
SMAX = .104 * 2 + .395
_g = np.degrees
def z_orlo(s):
    """quota dell'orlo basso lungo il giro: ala davanti, punta a fiamma di fuori, ala dietro più lunga"""
    m = SMAX / 2; k = [0, .025, .065, .110, .175, .235, m, .370, .430, .490, .535, .575, SMAX]; z = [1.512, 1.478, 1.452, 1.446, 1.462, 1.482, 1.487, 1.482, 1.457, 1.430, 1.420, 1.434, 1.482]; return curva(k, z)(s) - .015 * np.exp(-np.abs((s - m) / .024) ** 1.4)
def piastra_P(s, v):
    """v 0 = orlo basso, 1 = colmo"""
    s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float)); w, x0 = _w_di_u(s); R = raggio_pianta(w); e = espo(w); zb = z_orlo(s); q = .40; a = np.clip((v - q) / (1 - q), 0, 1) * rad(88.5); hs, zs = np.cos(a) ** (2 / e), ZW + (ZT - ZW) * np.sin(a) ** (2 / e); t = np.clip(1 - v / q, 0, 1); z = np.where(v >= q, zs, ZW - (ZW - zb) * t); gi = np.maximum(ZW - z, 0)
    dietro = liscio(np.sin(w), .2, 1) ; tuck = mor(.9, 2.6, dietro); h = np.where(v >= q, hs, 1 - tuck * gi ** 2 / .126); h = h + .045 * np.exp(-(v / .10) ** 1.5) * (v < q)                       # rientra sotto la pancia e si riapre all'orlo
    m = np.abs(s - SMAX / 2); nerv = .0052 * np.exp(-np.abs(m / .0085) ** 1.3) - .0024 * np.exp(-((m - .021) / .008) ** 2); nerv = nerv * liscio(v, 1, .75); r = R * h + nerv
    P = np.stack([x0 + r * np.cos(w), CY + r * np.sin(w), z + np.where(v >= q, nerv * np.sin(a), 0) + sale(x0) * liscio(h, 1, .55)], -1)
    k = liscio(s, SMAX - .165, SMAX + .010) * liscio(P[..., 2], 1.575, 1.425) * .72; q_ = P[..., 1] - (M.dorso_mantello(np.minimum(P[..., 0], .125), P[..., 2]) + .020); P[..., 1] = P[..., 1] - k * .5 * (q_ + np.sqrt(q_ ** 2 + .008 ** 2))                 # l'ala dietro si accosta alla scapola
    b = np.arctan2(P[..., 0], -(P[..., 1] - M.Y0)); rb = np.hypot(P[..., 0], P[..., 1] - M.Y0); rm = M.busto(b, np.minimum(P[..., 2], 1.50)) + .013; sotto = liscio(P[..., 2], 1.535, 1.50); f = np.maximum(rm - rb, 0) * sotto; P[..., 0] += f * np.sin(b) * 0; P[..., 1] += -f * np.cos(b) * 1.15; return P
def griglia_piastra():
    m = SMAX / 2; ss = np.r_[0, .022, .048, .076, np.linspace(.104, m - .046, 7), m - .030, m - .020, m - .009, m, m + .009, m + .020, m + .030, np.linspace(m + .046, SMAX - .104, 7), SMAX - .076, SMAX - .048, SMAX - .022, SMAX]; vs = np.r_[0, .055, .17, .30, .42, .52, .62, .72, .84, 1.0]; return gr(ss, vs)
def corona_ventola():
    """la corona raccogli-cera (bordo rialzato col beccuccio) e la ventola"""
    # corona: gira da davanti-fuori a dietro, poi dritta fino alla ventola. wd = azimut in gradi, poi x
    wd = np.r_[-60, -51, -41, -29, -16, -3, 10, 22, 34, 44, 50, 55.5, 60, 64, 68, 72.5, 78, 84, 90]; xs = np.r_[.212, .190, .171, .158, .151]; n1 = len(wd); w = rad(np.r_[wd, np.full(len(xs), 90.)]); x0 = np.r_[np.full(n1, CX), xs]; nu = len(w); becc = np.exp(-np.abs((np.r_[wd, 90 + (CX - xs) * 600] - 64) / 11.5) ** 2.2); R0 = raggio_pianta(w) * frac_cor(w)
    P = lambda r, z: np.stack([x0 + r * np.cos(w), CY + r * np.sin(w), z], -1); zb = lambda r: z_piastra(x0 + r * np.cos(w), CY + r * np.sin(w)); z0 = zb(R0); att = liscio(np.degrees(w), -60, -38); zl = _zl(w, z0) - .0150 * becc; zl[-2:] -= [.003, .013]
    righe = [P(R0 + .003 + .0085 * att, zb(R0 + .003 + .0085 * att) + .0017), P(R0 + .0016, z0 + .0026), P(R0 - .0002 + .004 * becc, mor(z0 + .0016, zl, .34)), P(R0 + .0014 * att + .012 * becc, mor(z0 + .0016, zl, .70)), P(R0 + .0052 * att + .030 * becc, zl)]; G = np.stack(righe); c = L.piastra(G, sp=.0018, orlo=dict(su=.0036), seg=3, interno=1, fuori=lambda P: np.stack([np.minimum(P[..., 0], CX), np.full(P.shape[:-1], CY), P[..., 2] - .002], -1), mat='acciaio', nome='spa_corona').osso('LeftSpallaccio')
    # ventola: riflettore a conchiglia, profilo a fiamma, verso il collo
    ys = np.r_[-.066, -.052, -.038, -.024, -.010, .004, .016, .027, .038, .050, .060, .070, .080, .089]; t = (ys - .027); H = curva([-.066, -.045, -.02, .004, .020, .027, .034, .050, .072, .089], [.023, .042, .0575, .0670, .0715, .0750, .0712, .0650, .0515, .033])(ys); v = np.r_[0, .001, .30, .65, 1.0]; Y, V_ = gr(ys, v); X0 = .1445 + .020 * liscio(Y, .055, .115) + .010 * liscio(Y, -.035, -.075); zf = z_piastra(X0, Y); Hh = np.interp(Y, ys, H); ro = 0.0014 * np.cos((Y - .027) / .0125 * np.pi) * liscio(V_, .05, .5)
    X = X0 + .023 * V_ ** 1.5 * (Hh / .078) + .0030 * V_ ** 6 + ro * 0; Yv = Y + (Y - .027) * .10 * V_ ** 1.2; Z = zf + .0022 + Hh * V_; fl = V_ == 0; X = np.where(fl, X0 - .0115, X); Z = np.where(fl, z_piastra(np.maximum(X0 - .0115, .1285), Y) + .0016, Z)
    ve = L.piastra(np.stack([X, Yv, Z], -1), sp=.0016, orlo=dict(su=.0029, sx=.0016, dx=.0016), seg=3, fuori=(.60, .02, 1.60), mat='acciaio', mat_orlo='ottone', nome='spa_ventola').osso('LeftSpallaccio'); ve.isola = np.where(ve.tipo == 2, 1, 0); return c, ve
# ------------------------------------------------------------------ ceri
CERI = [dict(p=(.324, .024, 1.578), h=.060, r=.0185, inc=(3.4, 25), seme=1, bassa=2.4), dict(p=(.262, .048, 1.584), h=.106, r=.0200, inc=(2.4, 200), seme=2, bassa=.6), dict(p=(.197, .064, 1.588), h=.151, r=.0212, inc=(2.9, 110), seme=3, bassa=3.9)]      # inc: gradi, verso (azimut 0 = +x); bassa: angolo dove l'orlo è colato
MONCHI = [dict(p=(.292, -.010, 1.578), h=.020, r=.0150, inc=(7, 300), seme=5, bassa=1.0), dict(p=(.228, .006, 1.584), h=.027, r=.0165, inc=(4, 90), seme=6, bassa=4.0), dict(p=(.300, .078, 1.578), h=.017, r=.0155, inc=(9, 40), seme=7, bassa=1.2), dict(p=(.228, .083, 1.578), h=.021, r=.0135, inc=(6, 80), seme=8, bassa=2.0)]
def _asse(c): a, b = rad(c['inc'][0]), rad(c['inc'][1]); d = np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)]); e1 = nz(np.cross([0, 1., 0], d)); return d, e1, np.cross(d, e1)
def cero(c, i, spento=False):
    """un cero da altare: fusto irregolare con colature in rilievo, orlo fuso, cratere, stoppino"""
    g = np.random.default_rng(c['seme']); d, e1, e2 = _asse(c); nu = 10 if spento else 18; h = np.arange(nu) / nu * 2 * np.pi + rad(215); p = np.array(c['p']); H, r = c['h'], c['r']; bas = c['bassa']; lob = lambda a, w: np.exp(-(np.abs(np.angle(np.exp(1j * (h - a)))) / w) ** 2)
    orlo = H * (1 + .0) + .0022 * np.sin(2 * h + c['seme']) + .0014 * np.sin(5 * h + 2 * c['seme']) - (.0095 if not spento else .006) * lob(bas, .55)            # quota dell'orlo
    vs = np.r_[-.35, .35, 1.0] if spento else np.r_[-.10, .10, .28, .46, .62, .76, .87, .955, 1.0]
    cola = [(bas, .30, .30), (bas + 1.9, .22, .55), (bas - 2.0, .24, .42), (bas + 3.2, .20, .68)][:1 if spento else 4]; righe = []
    for v in vs:
        rr = r * (1.03 - .05 * v + .018 * np.sin(3 * h + 5 * v + c['seme']) + .012 * np.sin(7 * h - 9 * v))
        for a, wd, fino in cola: rr = rr + (.0030 if not spento else .002) * lob(a, wd) * liscio(v, fino - .10, fino + .02) + .0014 * lob(a, wd * .9) * campana(v, fino + .03, .07)      # colatura che finisce a goccia
        if v == 1.0: rr = rr - .0022
        righe.append((rr, np.full(nu, v) * orlo))
    pro = .010 if not spento else .004; righe += [(r * .80 + 0 * h, orlo - .0016), (r * .60 + 0 * h, orlo * .35 + .65 * (H - .006) - pro * .55)] + ([] if spento else [(r * .30 + 0 * h, 0 * h + H - pro - .003)]) + [(0 * h, 0 * h + H - pro - .0025)]
    G = np.stack([p + d * z[:, None] + e1 * (q * np.cos(h))[:, None] + e2 * (q * np.sin(h))[:, None] for q, z in righe]); k = maglia_giro(G, 'cera', f'c{i}'); k.angolo = 180
    zf = H - pro - .004; lu = .017 if not spento else .006; u = np.linspace(0, 1, 6 if not spento else 3); cu = .0042 * u ** 2; a = g.uniform(0, 6.28); W = p + d * (zf + lu * u)[:, None] + (e1 * np.cos(a) + e2 * np.sin(a)) * cu[:, None]; s = L.tubo(W, np.interp(u, [0, .8, 1], [.0015, .0013, .0007]), 5 if not spento else 4, mat='nero', nome=f's{i}'); return k, s, W[-1]
# ------------------------------------------------------------------ cera colata: campo di spessore sulla piastra + piscina nella corona + passaggi sull'orlo
def _dist_seg(X, Y, pts, r):
    """distanza da una spezzata con raggio variabile (colata), nello sviluppo (s, g) in metri"""
    o = np.full(np.broadcast(X, Y).shape, 9.)
    for (a, b), (r0, r1) in zip(zip(pts[:-1], pts[1:]), zip(r[:-1], r[1:])): a, b = np.array(a), np.array(b); dd = b - a; t = np.clip(((X - a[0]) * dd[0] + (Y - a[1]) * dd[1]) / (dd @ dd), 0, 1); o = np.minimum(o, np.hypot(X - a[0] - t * dd[0], Y - a[1] - t * dd[1]) - (r0 + (r1 - r0) * t))
    return o
# colate: (s d'inizio in metri lungo il giro, azimut implicito; lunghezza dal bordo della corona; larghezza alto/basso/goccia; spessore)
MEZ = SMAX / 2
COLATE = [(.440, .150, .017, .0082, .0112, .0084), (.503, .058, .011, .0066, .0088, .0060), (.462, .082, .014, .0068, .0082, .0062), (.419, .058, .013, .0066, .0088, .0060), (.398, .060, .014, .0090, .0090, .0060), (.372, .050, .030, .0200, .0200, .0060), (.342, .085, .013, .0072, .0094, .0062), (.322, .060, .011, .0064, .0086, .0056), (.262, .046, .010, .0060, .0082, .0052)]
MANO = dict(s=.371, g=.056, rot=-7, k=.96)                                                                        # impronta: centro del palmo (lungo il giro, discesa dal bordo della corona)
def _dita():
    """mano piccola (alta 10 cm) in un riquadro: (x,y) metri, y verso le dita. Lista di capsule"""
    return [((-.0125, -.016), (-.0135, .010), .0105, .0105), ((.0125, -.016), (.0135, .009), .0100, .0100), ((0, -.018), (0, .011), .0110, .0112), ((-.0165, .020), (-.0285, .044), .0052, .0043), ((-.0055, .024), (-.0095, .056), .0054, .0045), ((.0065, .024), (.0085, .053), .0053, .0043), ((.0175, .018), (.0265, .040), .0047, .0039), ((-.018, -.012), (-.041, .008), .0066, .0050)]
def _mano(X, Y): return np.minimum.reduce([_dist_seg(X, Y, [a, b], [r0, r1]) for a, b, r0, r1 in _dita()])
_C = {}
def campo_piastra():
    """campionatura fitta della piastra: punti, normali, (s, discesa dal bordo della corona)"""
    if _C: return _C
    ss = np.linspace(0, SMAX, 300); vs = np.linspace(0, 1, 150); S, V = gr(ss, vs); P = piastra_P(S, V); N = L.normali_griglia(P); N *= np.sign((N * (P - [CX, CY, 1.47])).sum(-1, keepdims=True)); w, x0 = _w_di_u(S); R0 = raggio_pianta(w) * frac_cor(w); r = np.hypot(P[..., 0] - x0, P[..., 1] - CY); l = np.r_[np.zeros((1, 300)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]; dentro = (r < R0) & (V > .4); i = np.argmax(dentro, 0); G_ = l[i, np.arange(300)] - l
    dv = lambda X, a: np.gradient(X, axis=a); Ps, Pg = dv(P, 1) / (ss[1] - ss[0]), None; Dv = dv(P, 0); n2 = (Dv ** 2).sum(-1, keepdims=True) + 1e-12; _C.update(ts=(Ps / ((Ps ** 2).sum(-1, keepdims=True) + 1e-9)).reshape(-1, 3), tg=(Dv / n2 * dv(G_, 0)[..., None]).reshape(-1, 3))
    _C.update(ss=ss, gm=G_[0], P=P.reshape(-1, 3), N=N.reshape(-1, 3), s=S.reshape(-1), g=G_.reshape(-1), k=cKDTree(P.reshape(-1, 3))); return _C
def proietta(q, i):
    """(s, discesa) continui di un punto vicino al campione i"""
    C = _C; d = q - C['P'][i]; d = d - C['N'][i] * (d * C['N'][i]).sum(1, keepdims=True); return C['s'][i] + np.clip((d * C['ts'][i]).sum(1), -.004, .004), C['g'][i] + np.clip((d * C['tg'][i]).sum(1), -.004, .004)
def cera_colata():
    C = campo_piastra(); lo, hi = (.130, -.110, 1.385), (.385, .190, 1.622); passo = .0024; ceri = CERI + MONCHI
    def campo(Q):
        o = np.full(len(Q), .02); d, i = C['k'].query(Q, distance_upper_bound=.045); v = np.isfinite(d); q = Q[v]; i = i[v]; H = ((q - C['P'][i]) * C['N'][i]).sum(1); s, g = proietta(q, i); x, y, z = q.T; n1 = D.rumore(q, 34, 2, 11) - .5; n2 = D.rumore(q, 90, 1, 12) - .5; gm = np.interp(s, C['ss'], C['gm']) - .0075
        # 1. colate sulla piastra: spessore T(s, g)
        T = np.full(len(q), -.02)
        for s0, lu, a, b, go, sp in COLATE:
            lu = min(lu, float(np.interp(s0, C['ss'], C['gm'])) - go - .006); on = .0045 * np.sin(np.clip(g, 0, 1) * 55 + s0 * 90); dd = _dist_seg(s + on - (s0 - .295) * .10 * np.clip(g, 0, .2) * 4, g, [(s0, -.02), (s0, .015), (s0, lu * .45), (s0, lu * .80), (s0, lu)], [a * 1.5, a, b * 1.08, b * .92, go * .92]); prof = np.sqrt(np.clip(1 - (np.clip(dd + b, 0, b) / b) ** 2, 0, 1)); t = np.where(dd < 0, sp * (.45 + .55 * prof) + .0026 * np.exp(-((g - lu) / .010) ** 2), -dd * .9); T = np.maximum(T, t) + .0 
        # 2. lastra di cera vecchia sul fianco (qui sta l'impronta)
        ds, dg = (s - MANO['s'] + .004) / .043, (g - .042) / .058; k = 1 - (np.abs(ds) ** 2.8 + np.abs(dg) ** 2.8) ** (1 / 2.8) + .30 * n1; la = np.where(k > 0, .0072 * np.clip(k / .22, 0, 1) ** .5, k * .05); a = rad(MANO['rot']); X, Y = s - MANO['s'], -(g - MANO['g']); X, Y = X * np.cos(a) + Y * np.sin(a), -X * np.sin(a) + Y * np.cos(a); m = _mano(-X / MANO['k'], Y / MANO['k']) * MANO['k']; la = la - .0026 * liscio(m, .0010, -.0022) + .0010 * np.exp(-((m - .0026) / .0020) ** 2); T = np.maximum(T, la)
        # 3. cima della piastra: strato che muore davanti
        yf = -.034 + .032 * n1 + .010 * np.sin(x * 70) + .034 * liscio(x, .200, .150) - .030 * np.exp(-((x - .258 - .06 * (y + .05)) / .0105) ** 2) - .016 * np.exp(-((x - .222) / .009) ** 2); cima = liscio(g, .006, -.004); fr = np.clip((y - yf) / .010, -1, 1); T = np.maximum(T, np.where(fr > 0, .0062 * np.sqrt(np.clip(fr, 0, 1)), fr * .01) * cima - .02 * (1 - cima))
        T = np.where(x < .1475 + .022 * liscio(y, .055, .115), np.minimum(T, -.004), T); T = np.where(g > gm, np.minimum(T, (gm - g) * .7), T + .0014 * n1 + .0004 * n2); f1 = np.maximum(H - T, -(H + .004)) * .8
        # 4. piscina dentro la corona, più alta attorno ai ceri
        dx = np.maximum(x - CX, 0); w = np.arctan2(y - CY, dx); R0 = raggio_pianta(w) * frac_cor(w); bor = np.hypot(dx, y - CY) - (R0 - .0024); zp = 1.5868 + .0030 * n1 - .010 * liscio(y, .004, -.030)
        for c in ceri: q2 = np.hypot(x - c['p'][0], y - c['p'][1]); zp = np.maximum(zp, c['p'][2] + .006 + .012 * np.exp(-np.maximum(q2 - c['r'], 0) / .0065) * (1 if c['h'] > .04 else .7))
        zq = z_piastra(x, y); fr2 = np.clip((y - yf - .001) / .042, 0, 1); zp = np.minimum(zp, zq + .0006 + .032 * fr2 ** .85)
        f2 = np.maximum.reduce([(z - zp) * .75, bor, yf + .004 - y, 1.545 - z, (.1455 + .02 * liscio(y, .055, .115)) - x]); f = L.unione(f1, f2, .006)
        # 5. la cera scavalca l'orlo della corona dove cola
        ma = np.zeros(len(q)); sw = np.where(x > CX, .104 + .395 * (w + np.pi / 2) / np.pi, .499 + (CX - x))
        for s0, lu, a, b, go, sp in COLATE: ma = np.maximum(ma, np.exp(-(np.abs(sw - s0) / (a * 1.25)) ** 4))
        ma = ma * (y > CY - .06); bec = np.exp(-np.abs((np.degrees(w) + np.where(x < CX, (CX - x) * 600, 0) - 64) / 11.5) ** 2.2); ro = np.hypot(dx, y - CY); zf = z_piastra(CX + dx * 0 + np.where(x < CX, x - CX, R0 * np.cos(w)), CY + R0 * np.sin(w)); zl = _zl(w, zf) - .0150 * bec; u = np.clip((z - zf) / np.maximum(zl - zf, .004), 0, 1.3); Rw = R0 + (.0052 + .030 * bec) * u ** 1.7; T5 = (.0052 + .0016 * n1 + .0045 * (1 - np.minimum(u, 1)) ** 2) * ma - .013 * (1 - ma) + .0062 * np.exp(-((u - 1.05) / .28) ** 2) * ma ** 2
        f5 = np.maximum.reduce([ro - Rw - .0022 - T5, Rw - .006 - ro, z - zl - (.0078 + .010 * n1) * ma + .008 * (1 - ma) + np.maximum(ro - Rw - .003, 0) * .8, zf - .004 - z]); f = L.unione(f, f5 * .85, .005)
        w1 = rad(64); u1 = np.array([np.cos(w1), np.sin(w1), 0]); R1 = float(raggio_pianta(w1) * frac_cor(w1)); c1 = np.array([CX, CY, 0]); zb1 = float(z_labbro(w1)) - .0150; Z2 = np.array([1, 1, 1.9]); pt = [c1 + u1 * (R1 - .016) + [0, 0, 1.5895], c1 + u1 * (R1 + .016) + [0, 0, zb1 + .0085], c1 + u1 * (R1 + .035) + [0, 0, zb1 + .0068], c1 + u1 * (R1 + .040) + [0, 0, zb1 - .008], c1 + u1 * (R1 + .033) + [0, 0, zb1 - .050]]; rr = [.019, .0165, .0145, .0130, .0090]          # la cera che esce dal beccuccio
        for j in range(4): f = L.unione(f, L.capsula(q * Z2, pt[j] * Z2, pt[j + 1] * Z2, rr[j], rr[j + 1]) / 1.5, .011)
        for s0, l0, r0, r1 in ((.440, .026, .0052, .0074),):                                              # gocce appese oltre l'orlo della piastra
            e0 = piastra_P(np.array(s0), np.array(.16)); e1 = piastra_P(np.array(s0), np.array(0.)); n0 = nz((e1 - [CX, CY, 0]) * [1, 1, 0]); a1 = e1 + n0 * .0085; f = L.unione(f, L.capsula(q, e0 + n0 * .002, a1, .0062, r0 + .001), .005); f = L.unione(f, L.capsula(q, a1, a1 - [0, 0, l0], r0, r1), .004)
        o[v] = f; return o
    from skimage.measure import marching_cubes
    ax = [np.arange(a, b + passo, passo) for a, b in zip(lo, hi)]; G_ = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); sh = [len(a) for a in ax]; G_ = G_.reshape(sh + [3]); pr = np.full(sh, .02); co = G_[2::4, 2::4, 2::4]; dc = campo(co.reshape(-1, 3)).reshape(co.shape[:3]); k = np.kron(np.abs(dc) < .0125, np.ones((4, 4, 4), bool)); k = np.pad(k, [(0, max(0, a - b)) for a, b in zip(sh, k.shape)], mode='edge')[:sh[0], :sh[1], :sh[2]]; pr[np.pad(np.kron(dc < 0, np.ones((4, 4, 4), bool)), [(0, max(0, a - 4 * b)) for a, b in zip(sh, dc.shape)], mode='edge')[:sh[0], :sh[1], :sh[2]]] = -.02; pr[k] = campo(G_[k]); from scipy.ndimage import gaussian_filter; d = gaussian_filter(pr, .7); V, F, _, _ = marching_cubes(d.astype(np.float32), 0, spacing=(passo,) * 3); V = V + np.array(lo)
    # via le facce nascoste (sotto la cera, contro la piastra) e i brandelli
    dd, i = C['k'].query(V); H = ((V - C['P'][i]) * C['N'][i]).sum(1); via = (H < -.0012)[F].all(1); F = F[~via]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(V); A = coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (n, n)); _, co = connected_components(A, False); gr_ = np.bincount(co[F[:, 0]]); F = F[gr_[co[F[:, 0]]] > 300]; u, inv = np.unique(F, return_inverse=True); V, F = V[u], inv.reshape(-1, 3)
    p = L.da_maglia(V, F, 'cera', 'spa_cera', facce=2160); p.angolo = 180; nn = np.cross(p.V[[f[1] for f in p.F]] - p.V[[f[0] for f in p.F]], p.V[[f[2] for f in p.F]] - p.V[[f[0] for f in p.F]]); ce = p.V[[f[0] for f in p.F]]; dd, i = C['k'].query(ce)
    if (nn * C['N'][i]).sum() < 0: L._rovescia(p)
    return p.osso('LeftSpallaccio')
# ------------------------------------------------------------------ lame e coppa (attorno all'asse del braccio; angolo 0 fuori, +90 davanti)
B = M.BR
def ovale(h, a, b): return ((np.abs(np.cos(h)) / a) ** 2.2 + (np.abs(np.sin(h)) / b) ** 2.2) ** (-1 / 2.2)
_fuoriB = lambda P: B.A + B.a * ((P - B.A) @ B.a)[..., None]
def lama_sp(t0, t1, a0, b0, a1, b1, nome, orlo=0, tip=.012, ang=118, nerv=.0036, nv=4, mat='acciaio', bombo=.0030):
    """una lama: da t0 a t1 sull'asse del braccio, ovale da (a0,b0) a (a1,b1); punta a fiamma, costola che continua quella di sopra"""
    q = np.r_[24, 14, 8.5, 4.2]; q = np.r_[ang, ang * .80, ang * .60, ang * .40, q]; v = np.linspace(0, 1, nv if orlo else 3); H, V = gr(rad(np.r_[-q, 0, q[::-1]]), v); pun = tip * np.exp(-(np.abs(H) / rad(15)) ** 1.35); alza = .010 * liscio(np.abs(H), rad(70), rad(ang)); t = mor(t0, t1, V) + pun * V + alza * (1 - V) * 0 - alza * V * .9; r = mor(ovale(H, a0, b0), ovale(H, a1, b1), V) + bombo * np.sin(np.pi * V ** .8) + nerv * np.exp(-(np.abs(H) / rad(5.0)) ** 1.5) - .0014 * np.exp(-((np.abs(H) - rad(13)) / rad(5)) ** 2); P = B.punto(H, t, r); p = L.piastra(P, sp=.0018, orlo=dict(su=orlo), seg=3, interno=.3, fuori=_fuoriB, mat=mat, nome=nome); return p
def dett_lama(p, caldo=0., ultimo=False):
    mp = Mappa(p); T = mp.T; x1 = np.abs(p.metri[..., 0]).max(); yb = p.metri[-1][:, 1]; xb = p.metri[-1][:, 0]
    if not ultimo: T.linea(np.stack([xb, yb - .0042], 1), .0013, -.0006)                             # filetto parallelo al bordo
    for s in (-1, 1): x = s * (x1 - .013); y = np.interp(x, xb, yb) - .010; T.linea([(x, y - .009), (x, y + .004)], .0046, -.0012); T.ribattino(x, y, .0036, .0018, mat='ottone' if not caldo else None); x = s * x1 * .52; T.ribattino(x, np.interp(x, xb, yb) - .0095, .0030, .0015)
    if caldo: scalda(mp, .8, .034 * caldo, .8)
    return T
def dett_coppa(p):
    T = tela.Tela(p); M_ = p.metri; from scipy.interpolate import interp1d; giu = lambda d: np.stack([M_[-1][:, 0] * (1 - d / .2), M_[-1][:, 1] - d], 1); u = lambda q: interp1d(np.arange(len(q)), q, axis=0, kind='quadratic')(np.linspace(0, len(q) - 1, 90)); T.linea(u(giu(.0095)), .0018, -.0008); T.linea(u(giu(.0125)), .0034, .0011); T.linea(u(giu(.0155)), .0014, -.0006); X = M_[-1][:, 0]; Y = M_[-1][:, 1]
    for x in (-.8, -.45, -.18, .18, .45, .8): q = x * X.max(); T.ribattino(q, np.interp(q, X, Y) - .0050, .0030, .0015)
    y0, y1 = M_[2, 9, 1], M_[-1, 9, 1]
    for k in (-1, 1): T.linea([(k * .016, y0), (k * .019, .5 * (y0 + y1)), (k * .024, y1 - .026)], .0040, -.0011); T.linea([(k * .022, y0 + .01), (k * .026, .5 * (y0 + y1)), (k * .032, y1 - .026)], .0014, -.0006)
def _rin(h): return np.interp(np.degrees(h), [90, 135, 180, 225, 270], [.0735, .0665, .0700, .0805, .0755])
def cinghia_bicipite(t, th0, th1, r0, rin, larg, nome, osso, fa=.17):
    """dalla lama, sotto il braccio, all'altro capo della lama"""
    h = rad(np.linspace(th0, th1, 26)); rin = _rin(h); q = (np.linspace(0, 1, 26)); r = np.maximum(r0 * (1 - liscio(np.minimum(q, 1 - q), 0, .30)) + rin * liscio(np.minimum(q, 1 - q), 0, .30), rin); P = B.punto(h, np.full(26, t), r); N = nz(P - _fuoriB(P)); z = FE.cinghia(P, N, larg, .0028, fibbia_a=None, nome=nome, punti=True); z = z if isinstance(z, list) else [z]; i = int(fa * 25); z.append(fibbia(P[i] + N[i] * .0026, N[i], P[i + 1] - P[i], larg, nome + '_fibbia')); u = np.linspace(0, 1, 6); j = np.clip(i - 1 + u * 7, 0, 25); at = lambda X: np.stack([np.interp(j, np.arange(26), X[:, k]) for k in range(3)], 1); z.append(L.nastro(at(P) + nz(at(N)) * (.0034 + .0014 * np.sin(u * 5))[:, None], nz(at(N)), larg * .95 * np.clip((1.05 - u) / .2, .12, 1) ** .55, .0024, 'cuoio', nome + '_coda')); return [x.osso(osso) for x in z]
def fibbia(C, N, T, larg, nome, r=.0018):
    N = nz(N); T = nz(T - N * (T @ N)); S_ = np.cross(T, N); w, h = larg / 2 + .0042, larg * .44; a = np.linspace(0, 2 * np.pi, 12, endpoint=False) + .26; x, y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6 * w, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6 * h; t = L.tubo(C + S_ * x[:, None] + T * y[:, None] + N * (r + .0016 * (1 - (x / w) ** 2))[:, None], r, 5, chiuso=True, mat='ottone', su=N); ar = L.tubo(C + T * np.array([-.9, 0, 1.12])[:, None] * h + N * np.array([.0026, .0046, .0036])[:, None], np.array([.0014, .0013, .0008]), 4, mat='ottone', su=N); return L.unisci([t, ar], nome)
def _uv_piastra(p, s_, v_):
    from scipy.interpolate import RegularGridInterpolator as RG
    S, V = griglia_piastra(); return RG((V[:, 0], S[0]), p.metri)(np.stack([np.clip(v_, 0, 1), np.clip(s_, 0, SMAX)], -1))
def _onda(P, s): return D.rumore(P, 26, 3, s) - .5
def _calore(P, seme=0):
    """distanza (con onde) dal gruppo dei ceri: dà le fasce di colore del calore e la fuliggine"""
    d = np.min([np.linalg.norm((P - (np.array(c['p']) + [0, 0, .5 * c['h']])) * [1, 1, .55], axis=1) - c['r'] for c in CERI], 0); return d + .030 * _onda(P, 3 + seme)
FASCE = [(.050, .016, '#2F4052', .75), (.073, .011, '#5A463F', .60), (.095, .014, '#9A7638', .60)]
def scalda(mp, forza=1., sposta=0., nero=1.):
    d = mp.f(lambda P: _calore(P), 9.) - sposta
    for c, w, col, a in FASCE: mp.T.colore(esa(col), a * forza * np.exp(-((d - c) / w) ** 2))
    g = mp.f(lambda P: D.rumore(P, 70, 3, 9)); mp.T.maschera('fuliggine', nero * np.clip(1.15 - d / .052, 0, 1) * (.35 + .9 * g) * .8)
def dett_piastra(p):
    mp = Mappa(p, 0, .0005); T = mp.T; ss = np.linspace(.016, SMAX - .016, 160); uv = lambda s_, v_: _uv_piastra(p, *np.broadcast_arrays(np.asarray(s_, float), np.asarray(v_, float)))
    T.linea(uv(ss, .150), .0018, -.0008); T.linea(uv(ss, .185), .0034, .0011); T.linea(uv(ss, .220), .0014, -.0006)
    for a in (.034, .080, .128, .180, .245, .300, .357, .425, .480, .525, .570): T.ribattino(*uv([a], [.085])[0], .0034, .0017)
    for s0, w, b in ((.050, .017, .27), (.089, .017, .25), (.128, .017, .27), (.475, .017, .25), (.514, .017, .23), (.553, .017, .25)):      # baccellature a fiamma sulle due ali
        t = np.linspace(0, 1, 60); wd = w * (np.sin(np.pi * np.clip(t, 0, 1) ** .62)) ** .8 * (1 - .15 * t); v = b + (.80 - b) * t; q = np.concatenate([uv(s0 - wd, v), uv(s0 + wd, v)[::-1]]); T.rilievo(T.dentro(q, .0012), .0011, .0014); T.linea(q, .0016, -.0008, chiusa=True)
    scalda(mp, .9); return mp
def dett_corona(c):
    mp = Mappa(c, 0, .0004); w = rad(np.r_[-38, -12, 14, 34, 90]); R = raggio_pianta(w) * frac_cor(w) + .0072; mp.rib(np.stack([CX + R * np.cos(w), CY + R * np.sin(w), z_piastra(CX + R * np.cos(w), CY + R * np.sin(w)) + .002], -1), .0030, .0015); mp.rib([[.200, CY + .126 * .715 + .0072, z_piastra(.2, .117)], [.166, CY + .126 * .715 + .0072, z_piastra(.166, .117)]], .0030, .0015); scalda(mp, .9, -.006); return mp
def dett_ventola(v):
    lato = lambda P: P
    for iso in (0, 1):
        mp = Mappa(v, iso, .0004); c = np.array([.142, .027, 1.575])
        ang = mp.f(lambda P: np.degrees(np.arctan2(P[:, 1] - .027, P[:, 2] - 1.560))); ra = mp.f(lambda P: np.hypot(P[:, 1] - .027, P[:, 2] - 1.560)); on = np.cos(np.radians(ang) * 13) * np.clip((ra - .022) / .03, 0, 1) * mp.m; mp.T.alza((.0011 if iso == 0 else -.0009) * on)          # raggi della conchiglia
        if iso == 0: mp.rib([[.1335, y, 1.578] for y in (-.045, -.010, .030, .068)], .0030, .0015)
        fu = mp.f(lambda P: np.clip(1.2 - np.hypot(P[:, 1] - .064, (P[:, 2] - 1.665) * .8) / .040 + 1.2 * _onda(P, 7), 0, 1)); mp.T.maschera('fuliggine', fu * (.55 if iso == 0 else .2))
def dett_cera(p):
    mp = Mappa(p, 0, .0005); C = campo_piastra(); q = mp.P[mp.m].astype(float); d, i = C['k'].query(q); s, g = proietta(q, i); a = rad(MANO['rot']); X, Y = s - MANO['s'], -(g - MANO['g']); X, Y = X * np.cos(a) + Y * np.sin(a), -X * np.sin(a) + Y * np.cos(a); k = MANO['k']; m = _mano(-X / k, Y / k) * k; m = np.where(g > -.004, m, .02); f = lambda x: _me(mp, x)
    mp.T.alza(f(-.0016 * liscio(m, .0006, -.0016) + .0006 * np.exp(-((m - .0018) / .0011) ** 2))); n = D.rumore(q, 40, 3, 31); dc = np.min([np.hypot(q[:, 0] - c['p'][0], q[:, 1] - c['p'][1]) - c['r'] for c in CERI], 0); alto = liscio(g, .02, -.01); vec = np.clip(liscio(g, .015, .10) * .8 + .5 * (n - .5), 0, 1)
    mp.T.colore(esa('#A47C45'), f(.55 * vec)); mp.T.colore(esa('#E9DCBC'), f(.75 * alto * np.clip(1.1 - dc / .022, 0, 1))); mp.T.colore(esa('#6F4F2B'), f(.55 * liscio(m, .0004, -.0014) + .30 * np.exp(-((m) / .0007) ** 2))); mp.T.colore(esa('#4A3A2A'), f(.16 * liscio(D.rumore(q, 160, 3, 33), .58, .80)))
def _me(mp, x): o = np.zeros(mp.m.shape, np.float32); o[mp.m] = x; return o
def dett_cero(k, c):
    mp = Mappa(k, 0, .0005); d, e1, e2 = _asse(c); z = mp.f(lambda P: (P - c['p']) @ d); n = mp.f(lambda P: D.rumore(P, 60, 3, c['seme'])); H = c['h']; mp.T.colore(esa('#C39A5C'), .60 * np.clip((.45 * H - z) / (.5 * H) + .5 * (n - .5), 0, 1)); mp.T.colore(esa('#F0E3C4'), .8 * np.clip(1 - (H - z) / .030, 0, 1)); mp.T.maschera('fuliggine', .5 * mp.f(lambda P: np.clip(1 - np.linalg.norm(P - (np.array(c['p']) + d * (H - .009)), axis=1) / .0075, 0, 1)))
def illumina(pz, F_):
    """quanto ogni angolo di faccia è illuminato da ciascuna fiamma (con le ombre)"""
    from raggi import Raggi; from vedi import triangoli
    osta = [p for p in pz if 'stoppino' not in p.nome]; VV, FF, o = [], [], 0
    for p in osta: t = triangoli(p)[0]; VV.append(p.V); FF.append(t + o); o += len(p.V)
    R = Raggi(np.concatenate(VV), np.concatenate(FF)); g = np.random.default_rng(1)
    for p in pz:
        T, A, f = triangoli(p); n = np.cross(p.V[T[:, 1]] - p.V[T[:, 0]], p.V[T[:, 2]] - p.V[T[:, 0]]); N = np.zeros_like(p.V); [np.add.at(N, T[:, k], n) for k in range(3)]; n = nz(n); lu = np.zeros((len(p.UV), 3)); nc = np.zeros((len(p.UV), 3)); nc[A.reshape(-1)] = np.repeat(n, 3, 0); vi = np.array([x for q in p.F for x in q]); Nv = nz(N)[vi]; Nv = np.where((Nv * nc).sum(1, keepdims=True) < .5, nc, Nv); P = p.V[vi]; ce = p.mat[0] == 'cera'
        for i, w in enumerate(F_):
            v = 0
            for j in range(5):
                q = w + [0, 0, .008 + .008 * j] + g.normal(size=3) * .002; D_ = q - P; d = np.linalg.norm(D_, axis=1); u = D_ / d[:, None]; co = (u * Nv).sum(1); co = np.clip((co + .35) / 1.35, 0, 1) if ce else np.clip(co, 0, 1); li = ~R.colpito(P + Nv * .0012 + u * .0010, u, d - .004) if len(P) else 0; v = v + co * li * (.062 / np.maximum(d, .03)) ** 2 / 5
            if ce:                                                      # la cera si accende da dentro nei primi 3 cm sotto la fiamma
                c = CERI[i]; a, _, _ = _asse(c); z = c['h'] - (P - c['p']) @ a; rr = np.linalg.norm(P - c['p'] - a * ((P - c['p']) @ a)[:, None], axis=1); v = v * .55 + 1.0 * np.exp(-np.maximum(z, 0) / .0125) * (rr < c['r'] * 1.35)
            lu[:, i] = np.clip(v, 0, 1)
        p.luce = lu
def minuteria_sx():
    from vedi import triangoli
    o = []; q = piastra_P(np.array([SMAX - .026]), np.array([.40]))[0]; n = nz(np.array([.25, 1., .1])); o.append(L.unisci([FE.borchia(q, n, .0058, .0034, 'ottone', 'x', 6), L.tubo(np.array([q + n * .0050 + np.array([0, 0, .0105]), q + n * .0056, q + n * .0050 - np.array([0, 0, .0105])]), .0013, 4, mat='acciaio_scuro', su=n)], 'spa_perno').osso('LeftSpallaccio'))
    a = piastra_P(np.array([.030]), np.array([.62]))[0]; C = np.array([a + [.006, -.004, -.004], a + [-.006, -.0045, .0015], [.118, a[1] - .004, a[2] + .004], [.106, a[1] - .008, a[2] + .001]]); C = np.stack([curva([0, 1, 2, 3], C[:, k])(np.linspace(0, 3, 9)) if np.all(np.diff(C[:, k]) != 0) else np.interp(np.linspace(0, 3, 9), range(4), C[:, k]) for k in range(3)], 1); N = np.tile(nz(np.array([.05, -.45, .9])), (9, 1)); st = L.nastro(C, N, .020, .0028, 'cuoio', 'spa_cinghia_bretella'); w = liscio(st.V[:, 0], .120, .131); st.pesi(LeftSpallaccio=w, Spine=1 - w); o.append(st); fb = fibbia(C[3] + N[0] * .0030, N[0], C[4] - C[3], .020, 'spa_fibbia_bretella'); o.append(fb.osso('LeftSpallaccio')); return o
def rotella():
    """disco che copre l'ascella destra, appeso alla bretella"""
    h = rad(-47); c = M.punto_busto(h, 1.392, .024); n = nz(np.array([np.sin(h), -np.cos(h), .10])); R = .0525; pr = [(R - .004, -.0030), (R + .0012, -.0012), (R + .0014, .0016), (R - .0022, .0032), (R - .0062, .0012), (R * .60, .0085), (.0125, .0128), (.0118, .0165), (.0070, .0200), (0, .0212)]; d = L.tornio(pr, 18, (c, n), 'acciaio', 'spa_rotella'); d.angolo = 50; m = Mappa(d, 0, .0004); u = nz(np.array([0, 0, 1.]) - n * n[2]); e = np.cross(n, u); r_ = m.f(lambda P: np.linalg.norm((P - c) - ((P - c) @ n)[:, None] * n, axis=1)); a_ = m.f(lambda P: np.arctan2((P - c) @ e, (P - c) @ u)); m.T.alza(.0010 * np.cos(a_ * 11) * np.clip((r_ - .015) / .012, 0, 1) * np.clip((.046 - r_) / .008, 0, 1)); m.T.maschera('ottone', np.clip((.0130 - r_) / .0006, 0, 1) * m.m); d.osso('Spine'); a = c + u * (R - .012) - n * .001; b = np.array([-.106, M.punto_busto(rad(-41), 1.478, .012)[1], 1.482]); t = np.linspace(0, 1, 6)[:, None]; C = a + (b - a) * t + np.array([-.1, -.6, .3]) * (.008 * np.sin(np.pi * t)); l = L.nastro(C, np.tile(nz(np.array([-.45, -.85, .25])), (6, 1)), .014, .0026, 'cuoio', 'spa_rotella_laccio').osso('Spine'); return [d, l]
def sinistra():
    pz = []; S, V = griglia_piastra(); p = L.piastra(piastra_P(S, V), sp=.0020, orlo=dict(giu=.0044, sx=.0030, dx=.0030), seg=3, interno=.22, fuori=lambda P: np.stack([np.minimum(P[..., 0], CX), np.full(P.shape[:-1], CY), np.minimum(P[..., 2], 1.50)], -1), mat='acciaio', nome='spa_vassoio').osso('LeftSpallaccio'); p.densita = 1.3; dett_piastra(p); c, ve = corona_ventola(); c.densita, ve.densita = 1.3, 1.5; dett_corona(c); dett_ventola(ve)
    pz += [p, c, ve]; cer = cera_colata(); cer.densita = 1.35; dett_cera(cer); pz.append(cer); global WICK; WICK = []; mon = []
    for i, x in enumerate(CERI): k, s, w = cero(x, i); k.nome, s.nome = f'spa_cero{i + 1}', f'spa_stoppino{i + 1}'; k.densita = 1.5; dett_cero(k, x); WICK.append(w); pz += [k.osso('LeftSpallaccio'), s.osso('LeftSpallaccio')]
    for i, x in enumerate(MONCHI): k, s, w = cero(x, i, True); mon += [k, s]
    m = L.unisci(mon, 'spa_moncherini'); m.angolo = 180; m.osso('LeftSpallaccio'); pz.append(m); illumina(pz, WICK)
    q = [(.074, .134, .1020, .0850, .0985, .0820), (.112, .167, .0965, .0800, .0915, .0765), (.146, .197, .0895, .0745, .0835, .0705)]
    for i, (t0, t1, a0, b0, a1, b1) in enumerate(q): l = lama_sp(t0, t1, a0, b0, a1, b1, f'spa_lama{i + 1}', orlo=.0032 if i == 2 else 0).osso(f'LeftLama{i + 1}'); dett_lama(l, 1, i == 2); pz.append(l)
    pz += cinghia_bicipite(.149, 112, 248, .0745, .0690, .020, 'spa_cinghia_braccio', 'LeftLama3')
    return pz + minuteria_sx()
def destra():
    pz = []; q = np.r_[122, 98, 74, 52, 34, 22, 13, 8, 4]; th = rad(np.r_[-q, 0, q[::-1]]); H, V = gr(th, np.r_[0, .07, .20, .36, .54, .72, .88, 1.0]); t = mor(mor(-.074, -.022, liscio(np.abs(H), rad(12), rad(88))), .056, V) + .013 * np.exp(-(np.abs(H) / rad(15)) ** 1.35) * liscio(V, .5, 1) + .012 * liscio(H, rad(60), rad(110)) * liscio(V, .6, 1); f = np.sqrt(np.clip(1 - (np.clip(.036 - t, 0, 1) / .134) ** 2.2, 0, 1)); r = ovale(H, .0905, .083) * f + .0025 - .007 * np.exp(-(V / .16) ** 1.5) + .0055 * np.exp(-(np.abs(H) / rad(6)) ** 1.3) * liscio(V, .02, .4) - .002 * np.exp(-((np.abs(H) - rad(15)) / rad(6)) ** 2) * liscio(V, .05, .5) + .002 * liscio(V, .85, 1)
    c = L.piastra(B.punto(H, t, r), sp=.0018, orlo=dict(su=.0034), seg=3, interno=.3, fuori=_fuoriB, nome='c').osso('LeftSpallaccio'); c.densita = 1.1; dett_coppa(c); pz.append(L.specchia(c, 'spa_coppa'))
    q = [(.030, .084, .0905, .0805, .0885, .0795), (.066, .116, .0865, .0775, .0830, .0750), (.098, .146, .0810, .0730, .0765, .0700)]
    for i, (t0, t1, a0, b0, a1, b1) in enumerate(q): l = lama_sp(t0, t1, a0, b0, a1, b1, 'l', orlo=.0030 if i == 2 else 0, ang=120).osso(f'LeftLama{i + 1}'); dett_lama(l, 0, i == 2); pz.append(L.specchia(l, f'spa_lama{i + 1}_dx'))
    for x in cinghia_bicipite(.128, 114, 246, .0745, .0690, .020, 'k', 'LeftLama3'): pz.append(L.specchia(x, x.nome.replace('k', 'spa_cinghia_braccio_dx', 1)))
    return pz + rotella()
def ossa_extra():
    o = {}
    for i, w in enumerate(WICK): o[f'Cero{i + 1}'] = dict(padre='LeftSpallaccio', p=[round(float(x), 5) for x in SC.b2g(w)], y=[0, 1, 0], z=[0, 0, 1])
    json.dump(o, open(os.path.join(CAV, 'ws/ossa_extra_spalle.json'), 'w'), indent=1); return o
def costruisci(): pz = sinistra() + destra(); ossa_extra(); return pz
if __name__ == '__main__':
    import time, parti_io as IO; from vedi import vedi; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('spalle', pz)
