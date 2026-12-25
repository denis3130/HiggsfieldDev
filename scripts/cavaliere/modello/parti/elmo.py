# elmo.py: bacinetto a punta arretrata, visiera a spegnitoio, camaglio, cuffia. Blender: z su, guarda -y, sua sinistra +x, metri.
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, math, lamiera as L, misure as M, tela, ferramenta as FE, parti_io as IO
from lamiera import nz, rad, liscio, campana, curva
from scipy.interpolate import PchipInterpolator, CubicSpline
PERNO = np.array([0, -.041, 1.776])                                                    # asse della visiera (x): centro del cerchio fronte-cocuzzolo
def scrivi_ossa():
    import scheletro as SC; f = os.path.join(os.path.dirname(IO.QUI), 'ossa_extra_elmo.json'); json.dump({'Visiera': dict(padre='Head', p=[float(x) for x in SC.b2g(PERNO)])}, open(f, 'w'))

# ------------------------------------------------------------------ guscio: piastra chiusa attorno a un polo, orlo arrotolato, feritoie, interno più rado
def guscio(P, polo, dentro, sp=.0018, r=.0038, seg=5, alza=.35, righe=None, buchi=(), labbro=.0032, mat='acciaio', mat_int='acciaio_scuro', nome='', interno_su=True, spinta=None, uv=None):
    """P (nv,nu,3): riga 0 = orlo, ultima riga = anello attorno al polo. dentro(P) = punto interno. righe: righe dell'interno. buchi: [(riga, [colonne])] celle tolte. spinta (nv,nu): quanto rientra la fodera"""
    P = np.asarray(P, float); nv, nu = P.shape[:2]; N = L.normali_griglia(P, True); N = N * np.sign(((P - dentro) * N).sum(-1).mean()); Pc = np.concatenate([P, P[:, :1]], 1); X = L.metri_griglia(Pc); 
    ventaglio = uv is not None; X = uv if ventaglio else X; du0 = nz(X[0] - X[1]) if ventaglio else np.tile([0., -1.], (nu + 1, 1))
    V = [P.reshape(-1, 3), np.asarray(polo, float)[None]]; F, UV, ti = [], [], []; tolte = {(i, k % nu) for i, kk in buchi for k in kk}; h = np.cross(P[1, 1] - P[1, 0], P[2, 0] - P[1, 0]) @ N[1, 0] > 0
    def f_(ids, uv, t): F.append(tuple(ids) if h else tuple(ids[::-1])); UV.extend(uv if h else uv[::-1]); ti.append(t)
    I = lambda i, k: i * nu + k % nu
    for i in range(nv - 1):
        for k in range(nu):
            if (i, k) in tolte: continue
            f_([I(i, k), I(i, k + 1), I(i + 1, k + 1), I(i + 1, k)], [X[i, k], X[i, k + 1], X[i + 1, k + 1], X[i + 1, k]], 0)
    pol = nv * nu; dp = np.linalg.norm(P[-1] - polo, axis=1).mean()
    for k in range(nu): f_([I(nv - 1, k), I(nv - 1, k + 1), pol], [X[-1, k], X[-1, k + 1], np.zeros(2) if ventaglio else (X[-1, k] + X[-1, k + 1]) / 2 + [0, dp]], 0)
    base = pol + 1; righe = list(range(nv)) if righe is None else righe; Q = P - N * sp - (N * spinta[..., None] if spinta is not None else 0); ni = {}; off = np.array([0, X[..., 1].max() - X[..., 1].min() + .05])
    for i in righe: V.append(Q[i]); ni[i] = base; base += nu
    for a, b in zip(righe[:-1], righe[1:]):
        for k in range(nu):
            if b == a + 1 and (a, k) in tolte: continue
            k2 = (k + 1) % nu; f_([ni[b] + k, ni[b] + k2, ni[a] + k2, ni[a] + k], [X[b, k] + off, X[b, k + 1] + off, X[a, k + 1] + off, X[a, k] + off], 2)
    if interno_su:
        V.append((np.asarray(polo) - nz(N[-1].mean(0)) * sp)[None]); b = righe[-1]
        for k in range(nu): f_([ni[b] + (k + 1) % nu, ni[b] + k, base], [X[b, k + 1] + off, X[b, k] + off, off if ventaglio else (X[b, k] + X[b, k + 1]) / 2 + off + [0, dp]], 2)
        base += 1
    # orlo arrotolato lungo la riga 0
    b = nz(P[0] - P[1]); t = nz(np.roll(P[0], -1, 0) - np.roll(P[0], 1, 0)); b = nz(b - t * (b * t).sum(1, keepdims=True)); n = N[0]; rr = np.broadcast_to(np.asarray(r, float), (nu,)); a0 = math.pi + math.asin(alza); ce = P[0] + b * (rr * math.cos(math.asin(alza)))[:, None] + n * (rr * alza)[:, None]; prec = I(0, 0) + np.arange(nu); ult = P[0]; lp = 0.
    for fi in np.linspace(a0, -rad(95), seg + 1)[1:]:
        q = ce + rr[:, None] * (math.cos(fi) * b + math.sin(fi) * n); l2 = lp + np.linalg.norm(q - ult, axis=1).mean(); nu_ = base + np.arange(nu); V.append(q); base += nu
        for k in range(nu): k2 = (k + 1) % nu; f_([nu_[k], nu_[k2], prec[k2], prec[k]], [X[0, k] + du0[k] * l2, X[0, k + 1] + du0[k + 1] * l2, X[0, k + 1] + du0[k + 1] * lp, X[0, k] + du0[k] * lp], 1)
        prec, ult, lp = nu_, q, l2
    for k in range(nu): k2 = (k + 1) % nu; f_([ni[righe[0]] + k, ni[righe[0]] + k2, prec[k2], prec[k]], [X[0, k] + du0[k] * (lp + .004), X[0, k + 1] + du0[k + 1] * (lp + .004), X[0, k + 1] + du0[k + 1] * lp, X[0, k] + du0[k] * lp], 1)
    # feritoie: labbro sporgente attorno al buco
    anelli = []
    for i, kk in buchi:
        g = [(i, k) for k in kk] + [(i, kk[-1] + 1)] + [(i + 1, k + 1) for k in reversed(kk)] + [(i + 1, kk[0])]; g = [(a, c % nu) for a, c in g]; pp = np.array([P[a, c] for a, c in g]); nn = np.array([N[a, c] for a, c in g]); xx = np.array([X[a, c] for a, c in g]); m = len(g); cm = pp.mean(0); tt = nz(np.roll(pp, -1, 0) - np.roll(pp, 1, 0)); bb = np.cross(tt, nn); bb = nz(bb * np.sign(((cm - pp) * bb).sum(1).mean())); e0 = np.array([I(a, c) for a, c in g]); fin = np.array([ni[a] + c for a, c in g]); tx = nz(np.roll(xx, -1, 0) - np.roll(xx, 1, 0)); bx = np.stack([-tx[:, 1], tx[:, 0]], 1); bx = bx * np.sign(((xx.mean(0) - xx) * bx).sum(1).mean()); prec = e0; u = 0.
        for db, dn, du in ((.0010, labbro, .0035), (.0026, labbro * .92, .0052), (.0030, -.0002, .0085)):
            nu_ = base + np.arange(m); V.append(pp + bb * db + nn * dn); base += m
            for k in range(m): k2 = (k + 1) % m; ids = [prec[k], prec[k2], nu_[k2], nu_[k]]; _q(F, UV, ti, V, ids, [xx[k] + bx[k] * u, xx[k2] + bx[k2] * u, xx[k2] + bx[k2] * du, xx[k] + bx[k] * du], 1, h, k == 0 and None)
            prec, u = nu_, du
        for k in range(m): k2 = (k + 1) % m; _q(F, UV, ti, V, [prec[k], prec[k2], fin[k2], fin[k]], [xx[k] + bx[k] * u, xx[k2] + bx[k2] * u, xx[k2] + bx[k2] * (u + .002), xx[k] + bx[k] * (u + .002)], 1, h, None)
        anelli.append((pp, nn, bb))
    p = L.Pezzo(np.concatenate(V), F, UV, ti, mat, nome); L._orienta(p); p.mat[p.tipo == 2] = mat_int; p.isola = np.where(p.tipo == 2, 1, 0); p.P, p.N, p.X, p.off, p.anelli = P, N, X, off, anelli; return p
def _q(F, UV, ti, V, ids, uv, t, h, _): F.append(tuple(ids) if h else tuple(ids[::-1])); UV.extend(uv if h else uv[::-1]); ti.append(t)

def giro_chiuso(ctrl, n, extra=None):
    """curva chiusa simmetrica: ctrl = [(th gradi, z)] da davanti (0) a dietro (180). Ritorna th, z di n colonne (n pari) per ascissa curva: 0 = davanti, n/2 = dietro. extra: frazioni 0..1 della mezza curva al posto di quelle uniformi"""
    c = np.array(ctrl, float); q = np.linspace(0, 1, 600); s0 = np.linspace(0, 1, len(c)); P0 = M.punto_elmo(rad(c[:, 0]), c[:, 1]); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P0, axis=0), axis=1))]; s0 /= s0[-1]; f = PchipInterpolator(s0, c); D = f(q); P = M.punto_elmo(rad(D[:, 0]), D[:, 1]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, 1, n // 2 + 1) if extra is None else np.asarray(extra); th, z = (np.interp(u * l[-1], l, D[:, k]) for k in (0, 1)); return np.r_[rad(th), -rad(th[1:-1][::-1])], np.r_[z, z[1:-1][::-1]], np.r_[u, 2 - u[1:-1][::-1]], l[-1]

# ------------------------------------------------------------------ coppo
BORDO = [(0, 1.7725), (14, 1.7710), (25, 1.7665), (32, 1.7580), (36.5, 1.7430), (39.5, 1.720), (42.5, 1.697), (47, 1.675), (55, 1.657), (67, 1.6470), (88, 1.6420), (112, 1.6385), (145, 1.6335), (180, 1.6300)]
FASCIA = .019                                                                          # quota del cordone in rilievo sopra l'orlo della nuca
def su_coppo(th, z, gioco=0.):
    """superficie esterna del coppo: base comune + costola mediana, vita leggera sopra la nuca, punta tirata indietro"""
    th, z = np.broadcast_arrays(np.asarray(th, float), np.asarray(z, float)); P = M.punto_elmo(th, z); x = np.abs(P[..., 0]); a = np.abs(np.arctan2(np.sin(th), np.cos(th))); dietro = liscio(a, rad(60), rad(110))
    k = .0060 * np.exp(-(x / .0105) ** 1.15) * liscio(z, 1.905, 1.875) * np.where(a < rad(90), .12 + .88 * liscio(z, 1.784, 1.812), 1); g = gioco + k - .0050 * campana(z, 1.672, .022) * dietro + .0050 * liscio(z, 1.655, 1.630) * dietro
    y0 = M.elmo(th, z)[1]; d = np.stack([P[..., 0], P[..., 1] - y0, 0 * x], -1); l = np.linalg.norm(d, axis=-1, keepdims=True); return P + d / np.maximum(l, 1e-6) * g[..., None]
def coppo():
    n = 56; H = n // 2; u = np.linspace(0, 1, H + 1); u[1], u[2] = .013, .036; u[3:9] = .078, .118, .150, .177, .204, .240; u[9:H - 2] = np.linspace(.292, .925, H - 11); u[H - 2], u[H - 1] = .966, .988; th, z, s, l = giro_chiuso(BORDO, n, u); thT = np.pi * np.where(s <= 1, s, s - 2); thT = np.sign(thT) * np.pi * np.interp(np.abs(thT) / np.pi, [0, .19, .42, .75, 1], [0, .19, .43, .77, 1]); thT[H] = np.pi; th[H] = np.pi
    zz = np.linspace(1.62, 1.9058, 400); pr = M.punto_elmo(np.full(400, rad(125)), zz); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; v = np.r_[0, .030, .065, .11, np.linspace(.19, .93, 8), .985]; a0 = np.interp(z, zz, al); Z = np.interp(a0 + (al[-1] - a0) * v[:, None], al, zz); q = liscio(v, .03, .85)[:, None]; T = th + (thT - th) * q; P = su_coppo(T, Z)
    # il cordone sopra l'orlo (solo guance e nuca), l'ammaccatura vecchia alla tempia sinistra e quella della nuca
    N = L.normali_griglia(P, True); N *= np.sign(((P - [0, -.05, 1.74]) * N).sum()); am = lambda c, w, h: -h * np.exp(-(np.linalg.norm((P - c) / w, axis=-1)) ** 2); P = P + N * (am(np.array([.094, -.075, 1.812]), .024, .0040) + am(np.array([.052, .062, 1.772]), .021, .0026) + am(np.array([-.080, .015, 1.835]), .018, .0022))[..., None]
    sp = np.zeros(P.shape[:2]); sp[1] = .003; sp[2:] = .007; p = guscio(P, [0, .0065, 1.9088], np.array([0, -.05, 1.74]), r=.0028 + .0010 * liscio(np.abs(th), rad(38), rad(62)), righe=[0, 1, 3, 5], interno_su=False, spinta=sp, mat_int='lino', nome='elm_coppo', seg=4); p.osso('Head'); p.angolo = 62; p.densita = 1.5; p.densita_interno = .4; p.bordo = (th, z, s); return p
def tela_coppo(p):
    T = tela.Tela(p); X, N, P = p.X, p.N, p.P; n = P.shape[1]; rng = np.random.default_rng(7); x0 = X[0, 0, 0]; fr = np.linspace(0, 1, 400); xr = X[0, :, 0]; yr = lambda x, d: np.full_like(np.asarray(x, float), d); PC = np.concatenate([P[0], P[0][:1]]); th = np.degrees(np.arctan2(PC[:, 0], -(PC[:, 1] + .05))); arco = np.linalg.norm(np.diff(PC, axis=0), axis=1); 
    # ribattini della fodera, passo 3 cm: sulla fronte vicino all'orlo, dietro sopra il cordone
    q = np.arange(xr[0] + .012, xr[-1] - .008, .030); q -= q.mean() - (xr[0] + xr[-1]) / 2
    for x in q: a = abs(np.interp(x, xr, np.unwrap(np.radians(th))) * 57.2958) % 360; a = min(a, 360 - a); T.ribattino(x, .0125 if a < 62 else .0300, .0034, .0016, mat='ottone' if a >= 62 else None)
    g = np.degrees(np.unwrap(np.radians(th))); ga = np.minimum(np.abs(g) % 360, 360 - np.abs(g) % 360); i1 = np.where(ga > 62)[0]; xa, xb = xr[i1[0]], xr[i1[-1]]; T.linea([(xa, .0225), (xb, .0225)], .0046, .0013); T.linea([(xa, .0258), (xb, .0258)], .0016, -.0006); T.linea([(xa, .0192), (xb, .0192)], .0016, -.0006)
    T.linea([(xr[i1[-1]] + .008, .0072), (xr[-1], .0072)], .0014, -.0005); T.linea([(xr[0], .0072), (xr[i1[0]] - .008, .0072)], .0014, -.0005)
    opaco(T, liscio(T.Y, .0004, -.0010).astype(np.float32))
    # solchi che accompagnano la costola sulla nuca (x = 0 è la mezzeria dietro)
    yT = X[:, n // 2, 1]; 
    for s_ in (-1, 1): T.linea([(s_ * .0125, .034), (s_ * .0135, .10), (s_ * .0110, .20), (s_ * .004, .285)], .0020, -.00028)
    return T
def opaco(T, m, q=.72):
    """toglie il filo bianco troppo uguale dagli orli: tratti scuriti e tratti lucidi"""
    import dipingi as D, cv2; k = 8; h, w = T.H.shape; g = D.rumore(np.c_[(T.X[::k, ::k]).ravel(), (T.Y[::k, ::k]).ravel(), np.zeros(T.X[::k, ::k].size)], (38, 38, 1), 3, 17).reshape(T.X[::k, ::k].shape).astype(np.float32); g = cv2.resize(g, (w, h)); T.maschera('acciaio_scuro', m * np.clip(q + 1.6 * (g - .45), .15, .95)); return T
def vela(T, m, rgb, a):
    """velatura di colore sopra la tinta che c'è già"""
    m = np.clip(m, 0, 1)[..., None] * a; C0 = np.zeros(T.H.shape + (4,), np.float32) if T.C is None else T.C; al = 1 - (1 - C0[..., 3:]) * (1 - m); T.C = np.concatenate([(C0[..., :3] * C0[..., 3:] * (1 - m) + np.array(rgb, np.float32) * m) / np.maximum(al, 1e-6), al], 2).astype(np.float32)
def orlo_bruno(T, p, a=.62, largo=.0010):
    """gli orli arrotolati (facce di tipo 1) sono bruniti: senza, la vicinanza allo spigolo li schiarisce fino al filo bianco da fumetto"""
    import cv2, dipingi as D; ini = np.cumsum([0] + [len(f) for f in p.F]); m = np.zeros(T.H.shape, np.uint8)
    for i in np.where((p.tipo == 1) & (p.isola == 0))[0]: cv2.fillPoly(m, [np.round(T.px(p.UV[ini[i]:ini[i + 1]]) * 16).astype(np.int32).reshape(-1, 1, 2)], 255, cv2.LINE_8, 4)
    m = cv2.dilate(m, np.ones((3, 3), np.uint8)); m = np.maximum(m.astype(np.float32) / 255, cv2.GaussianBlur(m, (0, 0), largo / T.passo).astype(np.float32) / 255); k = 8; g = D.rumore(np.c_[T.X[::k, ::k].ravel(), T.Y[::k, ::k].ravel(), np.zeros(T.X[::k, ::k].size)], (55, 55, 1), 3, 23).reshape(T.X[::k, ::k].shape).astype(np.float32); g = cv2.resize(g, T.H.shape[::-1]); vela(T, m * np.clip(1.25 - 1.1 * np.clip((g - .5) * 3, 0, 1), .3, 1), [.115, .108, .10], a)
def colpo_riparato(T):
    """nuca, a sinistra della costola: una spaccatura chiusa con una pezza a losanga e sei ribattini; il taglio esce ai due capi"""
    c = np.array([.052, .128]); a = rad(-34); R = lambda x, y: c + np.array([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)]); po = [R(x, y) for x, y in ((-.0300, -.0035), (-.0215, -.0150), (.002, -.0165), (.0235, -.0135), (.0305, .0015), (.0220, .0145), (-.004, .0160), (-.0235, .0125))]
    m = T.dentro(po, .0002); m2 = T.dentro(po, .0016); T.linea([R(-.062, .004), R(-.045, .0012), R(-.030, .002), R(0, 0), R(.03, -.001), R(.052, -.0035), R(.070, -.002)], .0023, -.0012); T.H = T.H * (1 - m) + m * (.0014 + .0003 * m2); T.maschera('acciaio_scuro', m * .42); T.H -= .0007 * np.clip(T.dentro(po, .0022) - m, 0, 1) * 2
    for x, y in ((-.0240, -.0015), (-.013, -.0112), (.012, -.0112), (.0245, .0005), (.0125, .0105), (-.0135, .0100)): u = R(x, y); T.ribattino(u[0], u[1], .0029, .0015, sede=True)
def graffi(T, quali, prof=-.0004):
    for x0, y0, x1, y1, b in quali: u = np.linspace(0, 1, 9); T.linea(np.c_[x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + b * np.sin(np.pi * u)], .0011, prof)

# ------------------------------------------------------------------ visiera
PUNTA = np.array([0, -.2700, 1.6900]); OCCHIO = np.array([0, -.020, 1.690]); TX, TZ = .64, .83
def _campo(P, gioco):
    r, y0 = M.elmo(np.arctan2(P[..., 0], -(P[..., 1] - M.elmo(0 * P[..., 0], P[..., 2])[1])), P[..., 2]); dh = (np.hypot(P[..., 0], P[..., 1] - y0) - r - gioco) * .92; q = P - PUNTA; a = nz(np.array([0, 1, .02])); h = q @ a; h = h - .012 * np.logaddexp(0, (h - .112) / .012); qz = q[..., 2] - .02 * q[..., 1]; rr = np.sqrt((q[..., 0] / TX) ** 2 + (qz / TZ) ** 2 + 1e-10); dc = (rr - h) * .56; k = .020; e = np.clip(.5 + .5 * (dc - dh) / k, 0, 1); return dc * (1 - e) + dh * e - k * e * (1 - e)
def raggio_visiera(D, gioco):
    lo, hi = np.full(D.shape[:-1], .02), np.full(D.shape[:-1], .34)
    for _ in range(26): m = (lo + hi) / 2; f = _campo(OCCHIO + D * m[..., None], gioco); lo = np.where(f < 0, m, lo); hi = np.where(f < 0, hi, m)
    return OCCHIO + D * ((lo + hi) / 2)[..., None]
_br = [(90 + 57.3 * (.0100 + .0187 * math.sin(q)) / .107, 1.7760 + .0187 * math.cos(q)) for q in rad(np.array([0, 30, 60, 90, 120, 150, 180]))]
CV = [(0, 1.7855), (18, 1.7862), (38, 1.7885), (58, 1.7915), (74, 1.7935)] + _br + [(85, 1.7500), (78.5, 1.7330), (74.5, 1.7090), (69.5, 1.6850), (60, 1.6610), (47, 1.6405), (31, 1.6240), (15, 1.6155), (0, 1.6130)]
SLIT = dict(z=1.7300, incl=.075, mezza=.0076, x0=.0092, x1=.0735)
def griglia_dolce(dE, dI, dp, H, kc=4, nr=25, giri=2500):
    """direzioni fra l'orlo dE e l'anello dI senza pieghe: griglia ellittica (Winslow) nel piano azimutale attorno alla punta. Le rette orlo-anello si incrociavano sotto il braccio del perno e la lamiera si ripiegava"""
    e1 = np.array([1., 0, 0]); e2 = nz(np.cross(dp, e1)); e2 *= np.sign(e2[2]); pia = lambda D: (lambda c: np.stack([D @ e1, D @ e2], -1) / np.maximum(np.sin(c), 1e-9)[..., None] * c[..., None])(np.arccos(np.clip(D @ dp, -1, 1))); n = len(dE); tc = np.arange(n * kc) / kc
    fit = lambda A: PchipInterpolator(np.arange(-2, n + 3), np.take(A, np.arange(-2, n + 3), 0, mode='wrap'))(tc); E, I = fit(pia(dE)), fit(pia(dI)); v = np.linspace(0, 1, nr)[:, None, None]; A = E * (1 - v) + I * v; O = [A.copy()]
    for g in range(giri):
        xi = (np.roll(A, -1, 1) - np.roll(A, 1, 1))[1:-1] / 2; et = (A[2:] - A[:-2]) / 2; al, ga, be = (et ** 2).sum(-1), (xi ** 2).sum(-1), (xi * et).sum(-1); mi = (np.roll(A, -1, 1)[2:] - np.roll(A, 1, 1)[2:] - np.roll(A, -1, 1)[:-2] + np.roll(A, 1, 1)[:-2]) / 4
        nu = (al[..., None] * (np.roll(A, -1, 1) + np.roll(A, 1, 1))[1:-1] + ga[..., None] * (A[2:] + A[:-2]) - 2 * be[..., None] * mi) / np.maximum(2 * (al + ga), 1e-12)[..., None]; A[1:-1] += .8 * (nu - A[1:-1])
    A = A[:, ::kc]; A = (A + np.roll(A[:, ::-1], 1, 1) * [-1, 1]) / 2 if H else A; L_ = np.concatenate([np.zeros((1, n)), np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=2), 0)]); L_ /= L_[-1]
    def f(t): q = np.stack([[np.interp(t, L_[:, j], A[:, j, k]) for k in (0, 1)] for j in range(n)]); c = np.linalg.norm(q, axis=1, keepdims=True); return dp * np.cos(c) + (q[:, :1] * e1 + q[:, 1:] * e2) * np.sin(c) / np.maximum(c, 1e-9)
    B = np.stack([(lambda d: pia(d))(f(t)) for t in (0, .14, .36, .68, 1)]); C = np.concatenate([B, B[:, :1]], 1); u, w = C[1:, 1:] - C[:-1, :-1], C[1:, :-1] - C[:-1, 1:]; ar = u[..., 0] * w[..., 1] - u[..., 1] * w[..., 0]; sg = np.sign(np.median(ar)); print('celle ripiegate:', int((ar * sg <= 0).sum())); return f
def visiera():
    c = np.array(CV, float); d0 = M.punto_elmo(rad(c[:, 0]), c[:, 1]); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(d0, axis=0), axis=1))]; s0 /= s0[-1]; f = PchipInterpolator(s0, c); q = np.linspace(0, 1, 800); D = f(q); P = M.punto_elmo(rad(D[:, 0]), D[:, 1], .007); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; l /= l[-1]
    n = 54; H = n // 2; nt = 12; gi = lambda t: np.interp(t, D[:np.argmax(D[:, 0]) + 1, 0], l[:np.argmax(D[:, 0]) + 1]); gz = lambda z: l[np.argmax((D[:, 1] < z) & (D[:, 0] > 95))]; w1 = np.r_[np.linspace(0, .86, nt) ** .94, 1] * gi(_br[1][0]); giu = l[np.argmax((D[:, 1] < 1.7583) & (D[:, 0] < 97.5) & (l > gi(104.)))]; w = np.r_[w1, gz(_br[2][1]), gz(_br[3][1]), gz(_br[4][1]), giu]; k = H + 1 - len(w); w = np.r_[w, giu + (1 - giu) * np.linspace(0, 1, k + 1)[1:] ** .97]; assert len(w) == H + 1; per = lambda w: np.stack([np.interp(w, l, P[:, i]) for i in range(3)], 1); B = per(w)
    # anello di mezzo: sopra segue le due labbra della feritoia, sotto gira attorno alla punta
    xs = np.r_[0, np.linspace(SLIT['x0'], SLIT['x1'], nt - 1), SLIT['x1'] + .010]; ms = SLIT['mezza'] * np.r_[1, .72, np.ones(nt - 3), .66, .60]
    def su_y(x, z):
        lo, hi = np.full(len(x), -.30), np.full(len(x), -.03)
        for _ in range(24): m = (lo + hi) / 2; q = _campo(np.stack([x, m, z], 1), .0066); lo = np.where(q > 0, m, lo); hi = np.where(q > 0, hi, m)
        return np.stack([x, (lo + hi) / 2, z], 1)
    zc = SLIT['z'] + SLIT['incl'] * (xs - .03) - .25 * np.maximum(xs - SLIT['x1'], 0); dA, dB = (nz(su_y(xs, zc + s * ms) - OCCHIO) for s in (1, -1)); dp = nz(PUNTA - OCCHIO); ang = lambda d: np.arccos(np.clip(d @ dp, -1, 1))
    def slerp(a, b, t): o = np.arccos(np.clip((a * b).sum(-1), -1, 1))[..., None]; return (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.maximum(np.sin(o), 1e-9)
    ff = np.unwrap(np.arctan2(P[:, 2] - OCCHIO[2], P[:, 0])); fe = math.atan2(dA[-1][2] + dB[-1][2], 2 * dA[-1][0]); m = H + 1 - len(xs); u = np.linspace(0, 1, m + 1)[1:]; fg = fe + (-math.pi / 2 - fe) * u; ag = ang(dA[-1] + dB[-1]) if False else None; bd = nz(per(np.interp(-fg, -ff, l)) - OCCHIO); q = .56 - .10 * liscio(u, 0, .5); al = ang(bd) * q; aA, aB = ang(dA[-1:])[0], ang(dB[-1:])[0]; mm = liscio(u, 0, .45); al = (aA + aB) / 2 * (1 - mm) + al * mm; ve = np.stack([np.cos(fg), 0 * fg, np.sin(fg)], 1); ri = lambda x: nz(dp * np.cos(x)[:, None] + ve * np.sin(x)[:, None]); g_ = np.interp(u, [0, 1], [(aA - aB) / 2 * 1.0 + .035, .075]); dA = np.r_[dA, ri(al + g_)]; dB = np.r_[dB, ri(al - g_)]; sp_ = lambda X: np.concatenate([X, (X[1:-1] * [-1, 1, 1])[::-1]]); B, dA, dB = sp_(B), sp_(dA), sp_(dB); B, dA, dB = (np.roll(x, H, 0) for x in (B, dA, dB))      # colonna 0 = sotto il mento, H = fronte
    db = nz(B - OCCHIO); orl = lambda t: .0066 + .0016 * liscio(np.abs(B[:, 2] - 1.783), .012, .006) + .0035 * liscio(B[:, 2], 1.68, 1.625) * (1 - t); Dg = griglia_dolce(db, dA, dp, H); R = [raggio_visiera(Dg(t), orl(t) if t < .5 else .0076 - .001 * t) for t in (0, .14, .36, .68, 1)] + [raggio_visiera(slerp(dB, dp[None], t), .0066) for t in (0, .18, .37, .57, .76, .90, .985)]; G = np.stack(R)
    celle = [k for k in range(H + 1, H + nt - 1)]; altre = sorted((2 * H - 1 - k) for k in celle)
    ro = np.cumsum(np.concatenate([np.linalg.norm(G[-1] - PUNTA, axis=1)[None], np.linalg.norm(np.diff(G[::-1], axis=0), axis=2)]), 0)[::-1]; Gc = np.concatenate([G, G[:, :1]], 1); roc = np.concatenate([ro, ro[:, :1]], 1); ds = np.linalg.norm(np.diff(Gc[6], axis=0), axis=1) / ((roc[6, 1:] + roc[6, :-1]) / 2); psi = np.r_[0, np.cumsum(ds)]; psi -= psi[-1] / 2; psi *= min(1, (2 * np.pi - .11) / (psi[-1] - psi[0])); X = np.stack([roc * np.sin(psi), roc * np.cos(psi)], -1)
    p = guscio(G, PUNTA + [0, -.001, 0], OCCHIO, sp=.0018, r=.0033, seg=4, uv=X, righe=[0, 1, 2, 3, 4, 5, 8, 11], buchi=[(4, altre), (4, celle)], mat_int='acciaio_scuro', nome='elm_visiera'); p.osso('Visiera'); p.densita = 1.5; p.densita_interno = .5; p.G, p.H = G, H; return p
def su_uv(p, fitto=7):
    """funzione che porta punti dello spazio vicini alla superficie nelle UV del pezzo (e viceversa)"""
    from scipy.spatial import cKDTree
    P = np.concatenate([p.P, p.P[:, :1]], 1); X = p.X; t = (np.arange(fitto) + .5) / fitto; a, b = np.meshgrid(t, t, indexing='ij'); w = [((1 - a) * (1 - b)), ((1 - a) * b), (a * (1 - b)), (a * b)]; S = lambda A: sum(A[i0, k0][:, :, None, None] * q[None, None, :, :, None] for (i0, k0), q in zip(((slice(0, -1), slice(0, -1)), (slice(0, -1), slice(1, None)), (slice(1, None), slice(0, -1)), (slice(1, None), slice(1, None))), w)).reshape(-1, A.shape[-1]); Q, U = S(P), S(X); kt = cKDTree(Q)
    def f(C): d, i = kt.query(np.asarray(C, float), k=6); v = 1 / (d + 1e-5) ** 2; return (U[i] * v[..., None]).sum(-2) / v.sum(-1)[..., None]
    return f
GOCCIA = [(math.copysign(abs(math.cos(q)) ** 1.0, math.cos(q)) * .0033 * (1 - .74 * max(0, math.sin(q)) ** 1.1), 0.0060 * math.sin(q) + (.0018 if math.sin(q) > .97 else 0)) for q in np.linspace(0, 2 * np.pi, 28, endpoint=False)]
def tela_visiera(p):
    T = tela.Tela(p); f = su_uv(p); I = tela.Tela(p, isola=1, passo=.0008); r_ = np.hypot(T.X, T.Y); cer = lambda r, larg, h: np.sqrt(np.clip(1 - ((r_ - r) / (larg / 2)) ** 2, 0, 1)).astype(np.float32) * h
    T.H += cer(.0335, .0042, .0011) + cer(.0302, .0013, -.0006) + cer(.0368, .0013, -.0006)                       # cordone tornito vicino alla punta, come sullo spegnitoio
    # riga parallela all'orlo
    P0 = p.P[1] * .62 + p.P[0] * .38; Lr = f(np.concatenate([P0, P0[:1]])); Lr = Lr[1:-1]; T.linea(Lr, .0014, -.0006)
    bordo = T.distanza_linea(p.X[0], False, .02); est = 1 - T.dentro(p.X[0], .0004); opaco(T, (est * (bordo < .0195)).astype(np.float32))
    # quindici gocce, tre file da cinque, solo a destra
    y0 = lambda x, z: (lambda a: a[1])(_su_visiera(x, z)); fori = []
    for i in range(3):
        for j in range(5):
            x, z = -(.0265 + .0118 * j + .0055 * (i % 2)), 1.7075 - .0165 * i - .0012 * j; c = _su_visiera(x, z); s_ = _su_visiera(x, z + .004); u0, u1 = f([c, s_]); d = nz(u1 - u0); n = np.array([d[1], -d[0]]); fori.append((c, [u0 + n * a + d * b for a, b in GOCCIA]))
    m = T.dentro([q for _, q in fori], .0002); gr = T.dentro([q for _, q in fori], .0011); T.H += .0009 * np.clip(gr * 1.6, 0, 1) * (1 - m) - .0024 * m; T.maschera('nero', np.clip(m * 1.3, 0, 1)); T.maschera('fuliggine', .30 * T.dentro([q for _, q in fori], .0045) * (1 - m))
    I.maschera('nero', I.dentro([np.asarray(q) + p.off for _, q in fori], .0004)); I.maschera('fuliggine', .35 * np.exp(-(np.hypot(I.X, I.Y - p.off[1]) / .075) ** 2))
    # colpi parati: graffi in diagonale sul lato sinistro, più fitti sopra il cono
    for x0, z0, x1, z1, b in ((.020, 1.764, .066, 1.746, .003), (.030, 1.712, .078, 1.690, -.002), (.036, 1.706, .070, 1.692, .001), (.048, 1.672, .078, 1.659, .002), (.070, 1.772, .096, 1.752, .001)):
        q = np.linspace(0, 1, 14); T.linea(f(np.stack([_su_visiera(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + b * math.sin(math.pi * t)) for t in q])), .0010, -.00030)
    return T
def _su_visiera(x, z):
    lo, hi = -.30, -.02
    for _ in range(26): m = (lo + hi) / 2; g = _campo(np.array([x, m, z]), .0066) > 0; lo, hi = (m, hi) if g else (lo, m)
    return np.array([x, (lo + hi) / 2, z])

def foglia(P, X, tipo, dentro, chiuso=False, mat='lino', nome=''):
    """superficie a una faccia da una griglia che comprende già i risvolti (tipo per riga: 0 fuori, 1 bordo, 2 interno). X (nv-1, nu, 2, 2...) = UV per angolo"""
    nv, nu = P.shape[:2]; nc = nu if chiuso else nu - 1; F, UV, ti = [], [], []; N = L.normali_griglia(P, chiuso); r = [i for i in range(nv) if tipo[min(i, nv - 2)] == 0]; h = ((P[r] - (dentro[r] if np.ndim(dentro) == 3 else dentro)) * N[r]).sum() > 0
    for i in range(nv - 1):
        for k in range(nc): a = [i * nu + k, i * nu + (k + 1) % nu, (i + 1) * nu + (k + 1) % nu, (i + 1) * nu + k]; u = [X[i, k, 0], X[i, k, 1], X[i + 1, k, 1], X[i + 1, k, 0]]; F.append(tuple(a if h else a[::-1])); UV += u if h else u[::-1]; ti.append(tipo[i])
    p = L.Pezzo(P.reshape(-1, 3), F, UV, ti, mat, nome); p.P = P; p.X = X; return p

# ------------------------------------------------------------------ minuteria
def dentro_coppo(P): return P * [0, 0, 1] + [0, -.05, 0]
def minuteria(cop, vis):
    o = []; th, z, s = cop.bordo
    # verticelli e cordone
    q = np.linspace(rad(76), rad(284), 14); zb = lambda t: np.interp(np.abs(np.arctan2(np.sin(t), np.cos(t))), th[:len(th) // 2 + 1], z[:len(th) // 2 + 1]); pun = lambda t, dz, g: su_coppo(t, zb(t) + dz, g); vz = []
    for t in q: C = pun(t, .0085, .0035); N = nz((C - [0, -.05, C[2]])); vz.append(L.tornio([(.0040, -.001), (.0034, .0020), (.0027, .0058), (.0, .0072)], 6, (C, N), 'ottone'))
    o.append(L.unisci(vz, 'elm_verticelli').osso('Head'))
    tt = np.linspace(rad(72), rad(288), 40); C = pun(tt, .0085 + .0018 * np.sin(np.linspace(0, np.pi * 26, 40)), .0068); c = L.tubo(C, .0019, 4, mat='corda', nome='elm_cordone'); o.append(c.osso('Head'))
    # perni della visiera
    for s_, nm in ((1, 'sx'), (-1, 'dx')):
        C = np.array([s_ * (M.elmo(rad(90), PERNO[2])[0] + .0080), PERNO[1], PERNO[2]]); b = L.tornio([(.0118, -.002), (.0118, .0010), (.0104, .0022), (.0086, .0022), (.0078, .0040), (.0056, .0060), (.0, .0068)], 12, (C, (s_, 0, .06)), 'ottone', f'elm_perno_{nm}'); o.append(b.osso('Visiera'))
    b = L.tornio([(.0074, -.0115), (.0080, -.0095), (.0062, -.0078), (.0034, -.0050), (.0030, -.0022), (.0050, .0004), (.0054, .0030), (.0040, .0056), (.0, .0066)], 10, (PUNTA + [0, -.004, 0], (0, -1, -.02)), 'ottone', 'elm_bottone'); o.append(b.osso('Visiera'))
    c = M.punto_elmo(rad(-66), 1.690, .0075); n = nz(c - [0, -.05, 1.690]); d = np.array([0, .95, -.26]); d = nz(d - n * (d @ n)); q = np.array([0, .28, .52, .74, .91, 1.]); C = c + d * (-.007 + .026 * q)[:, None] + n * (.0010 + .0085 * q ** 2.0)[:, None]; t = L.tubo(C, np.array([.0098, .0096, .0092, .0084, .0062, .0028]), 6, mat='acciaio_scuro', nome='elm_linguetta', su=n, schiaccia=.17); o.append(t.osso('Visiera')); return o

# ------------------------------------------------------------------ camaglio
def camaglio(cop):
    n = 52; a = (np.linspace(-180, 180, n, endpoint=False) - 45 + 180) % 360 - 180; th, z, _ = cop.bordo; H = len(th) // 2; tb, zbb = np.degrees(th[:H + 1]), z[:H + 1]; A = np.abs(a); f = lambda xs, ys: PchipInterpolator(xs, ys)(np.clip(a, xs[0], xs[-1])); r_ = np.radians(a); di = np.stack([np.sin(r_), -np.cos(r_), 0 * r_], 1); cen = np.array([0, -.036, 0])
    # bordo alto: striscia di cuoio sul coppo da |a|>62, poi laccio libero sotto il mento
    tt = np.linspace(-180, 180, 1441); zz = np.interp(np.abs(tt), tb, zbb); Pb = su_coppo(rad(tt), zz, .0026); ab = np.degrees(np.arctan2(Pb[:, 0], -(Pb[:, 1] + .036))); o = np.argsort(ab); td = np.interp(a, ab[o], tt[o]); att = liscio(A, 45, 59)[:, None]; at2 = liscio(A, 58, 74)
    E = lambda dz, g: su_coppo(rad(td), np.interp(np.abs(td), tb, zbb) + dz, g); lib = lambda r, z: cen + di * r[:, None] + np.stack([0 * z, 0 * z, z], 1)
    k = f([-180, -66, -52, -36, -18, 0, 18, 36, 52, 66, 180], [.100, .100, .0985, .104, .1125, .1155, .1125, .104, .0985, .100, .100]); kz = f([-180, -66, -52, -36, -18, 0, 18, 36, 52, 66, 180], [1.64, 1.640, 1.630, 1.6095, 1.596, 1.5915, 1.596, 1.6095, 1.630, 1.640, 1.64])
    R0 = E(.0015 + .0145 * at2, .0020 + .0010 * at2) * att + lib(k, kz) * (1 - att); R1 = E(-.0025 + .0045 * at2, .0036 + .0010 * at2) * att + lib(k + .0030, kz - .0045) * (1 - att); R2 = E(-.0070, .0026) * att + lib(k - .001, kz - .012) * (1 - att)
    rn = f([-180, -140, -100, -60, -25, 0, 25, 60, 100, 140, 180], [.0860, .0880, .0880, .0850, .0800, .0785, .0800, .0850, .0880, .0880, .0860]); zn = f([-180, -140, -100, -60, -25, 0, 25, 60, 100, 140, 180], [1.590, 1.600, 1.606, 1.590, 1.569, 1.563, 1.569, 1.590, 1.606, 1.600, 1.590])
    rh = f([-180, -150, -125, -100, -78, -55, -30, 0, 30, 55, 78, 100, 125, 150, 180], [.166, .176, .200, .213, .210, .180, .152, .142, .142, .146, .143, .139, .146, .162, .166]); zh = f([-180, -150, -125, -100, -78, -55, -30, 0, 30, 55, 78, 100, 125, 150, 180], [1.472, 1.482, 1.512, 1.566, 1.562, 1.490, 1.455, 1.438, 1.462, 1.500, 1.540, 1.560, 1.545, 1.490, 1.472])
    rm = f([-180, -150, -120, -100, -78, -55, -30, 0, 30, 55, 78, 100, 120, 150, 180], [.140, .142, .150, .150, .146, .134, .126, .1215, .124, .126, .128, .130, .134, .138, .140]); zm = f([-180, -150, -120, -100, -78, -55, -30, 0, 30, 55, 78, 100, 120, 150, 180], [1.527, 1.535, 1.572, 1.589, 1.584, 1.552, 1.512, 1.488, 1.510, 1.545, 1.566, 1.578, 1.570, 1.532, 1.527])
    N3, N4, N5 = lib(rn, zn), lib(rm, zm), lib(rh, zh); v = np.linspace(0, 1, 11); gr = [R0, R1, R2]; n0 = R2; W = np.stack([n0, N3, N4, N5]); s = np.array([0, .30, .66, 1.]); sp = [CubicSpline(s, W[:, k_], axis=0, bc_type='natural')(v) for k_ in range(n)]; S = np.stack(sp, 1); G = np.concatenate([np.stack(gr[:2]), S]); return G, a
def anelli(x, y):
    """lo stesso disegno di anelli di dipingi.maglia: serve a tingere d'ottone solo il filo e non i vuoti"""
    dx, dy, R, r = .0072, .0052, .0042, .00085; best = np.full(x.shape, -1., np.float32); f0 = np.floor(y / dy)
    for q in (-1, 0, 1, 2):
        j = f0 + q; sf = (j % 2) * dx / 2; i0 = np.round((x - sf) / dx)
        for a in (-1, 0, 1): ux, uy = x - ((i0 + a) * dx + sf), y - j * dy; d = np.hypot(ux, uy * 1.02); k = 1 - ((d - R) / r) ** 2; inc = (uy / R) * np.where(j % 2 == 0, 1, -1); best = np.maximum(best, np.where(k > 0, np.sqrt(np.maximum(k, 0)) * .5 + .5 * (.5 + .5 * inc), -1))
    return best, None
def sp_scaglia(G): return np.exp(-((np.abs(G[..., 0]) - .084) ** 2 + (G[..., 1] - .018) ** 2) / .019 ** 2)      # sopra le punte delle scaglie delle bretelle
def fai_camaglio(cop):
    G, a = camaglio(cop); nv, n = G.shape[:2]; r = np.radians(a); v = np.linspace(0, 1, 11); m = np.r_[0, 0, liscio(v, .42, 1.0)][:, None]; hh = np.r_[0, 0, campana(v, .20, .13)][:, None]; di = np.stack([np.sin(r), -np.cos(r), 0 * r], 1)
    pie = m * (.0040 * np.sin(5 * r + .7) + .0032 * np.sin(9 * r + 2.1) + .0020 * np.sin(14 * r)) * np.where(np.abs(a) < 0, 1, 1); G = G + di[None] * (pie + hh * .0016 * np.sin(17 * r + 1))[..., None]; G[..., 2] += (m[:, 0] ** 3)[:, None] * .0045 * np.sin(7 * r + .4)
    import elmo_quote as Q_; from scipy.ndimage import map_coordinates, gaussian_filter1d as gf1; TQ = gf1(np.maximum(Q_.T, 1.40), .7, axis=0, mode='wrap'); TQ = np.maximum(TQ, np.maximum(Q_.T, 1.40) - .004); rq = np.hypot(G[..., 0], G[..., 1] + .036); aq = np.degrees(np.arctan2(G[..., 0], -(G[..., 1] + .036))); hq = map_coordinates(TQ, [((aq + 180) / 7.5) % 48, np.clip((rq - .085) / .0075, 0, 20)], order=1, mode='grid-wrap') + .0062; k = liscio(rq, .096, .112) * liscio(np.arange(nv), 3, 5)[:, None]; d = hq - G[..., 2]; q_ = .004 * np.logaddexp(0, d / .004); q_ = np.maximum(gf1(gf1(q_, 1.3, axis=1, mode='wrap'), .8, axis=0, mode='nearest'), q_ - .002); G[..., 2] += k * q_; sn = liscio(aq, 62, 78) * liscio(aq, 132, 116) * liscio(rq, .124, .132); G[..., 2] = np.where(sn > 0, np.minimum(G[..., 2], 1.5715 * sn + 1.62 * (1 - sn)), G[..., 2]); G[..., 2] += .0055 * sp_scaglia(G) * liscio(np.arange(nv), 2, 4)[:, None]
    N = L.normali_griglia(G, True); N *= np.sign(((G - (G * [0, 0, 1] + [0, -.036, 0])) * N).sum()); t = .0042; G = np.concatenate([(G[0] - N[0] * t - (G[0] - G[1]) * .3)[None], (G[0] - N[0] * t * .5 + nz(G[0] - G[1]) * .0012)[None], G, (G[-1] - N[-1] * t * .6 + nz(G[-1] - G[-2]) * .0016)[None], (G[-1] - N[-1] * t + (G[-2] - G[-1]) * .55)[None]]); nv = len(G)
    # UV a quattro teli (davanti, dietro, fianchi): gli anelli restano quasi della misura vera
    H_ = np.concatenate([np.zeros((1, n)), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)]); X = np.zeros((nv, n, 2, 2)); sg = np.linalg.norm(np.roll(G, -1, 1) - G, axis=2); C_ = np.concatenate([np.zeros((nv, 1)), np.cumsum(sg, 1)], 1)
    for q in range(4):
        ks = np.arange(q * 13, q * 13 + 13); lr = C_[:, ks[-1] + 1] - C_[:, ks[0]]; med = .5 * lr.mean() + .5 * lr
        for c_ in (0, 1): X[:, ks, c_, 0] = (C_[:, ks + c_] - C_[:, ks[:1]]) / lr[:, None] * med[:, None] - med[:, None] / 2 + q * .6; X[:, ks, c_, 1] = -(.6 * H_[:, (ks + c_) % n] + .4 * H_.mean(1)[:, None])
    tip = [2, 1] + [0] * (nv - 5) + [1, 2]; p = foglia(G, X, tip, G * [0, 0, 1] + [0, -.036, 0], True, 'maglia', 'elm_camaglio'); p.foglio = 'B'; p.densita = 1.15; p.G = G; fr = np.arange(len(p.F)) // n; p.mat[fr <= 2] = 'cuoio'; p.mat[fr == nv - 3] = 'ottone'
    T = tela.Tela(p, passo=.0006); bst, _ = anelli(T.X, T.Y); yh = X[nv - 3, :, 0, 1].mean(); from scipy.interpolate import LinearNDInterpolator
    bo = np.concatenate([np.c_[X[nv - 3, q * 13:q * 13 + 13, 0], np.zeros(13)] for q in range(4)]); o_ = np.argsort(bo[:, 0]); yb = np.interp(T.X[0], bo[o_, 0], bo[o_, 1])[None]; me = np.clip((.0235 - (T.Y - yb)) / .0012, 0, 1) * (bst > 0); T.C = np.dstack([np.asarray(c, np.float32) * (.42 + .85 * np.clip(bst, 0, 1)) for c in (.50, .385, .215)] + [me * .86]).astype(np.float32)
    z = p.V[:, 2]; al = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] + .036))); fro = liscio(np.abs(al), 70, 30); t = np.clip((z - np.interp(np.abs(al), [0, 60, 100, 180], [1.560, 1.580, 1.596, 1.580])) / np.interp(np.abs(al), [0, 60, 180], [.032, .040, .040]), 0, 1); h = t * t * (3 - 2 * t); lo = 1 - h; nk = lo * liscio(z, np.interp(np.abs(al), [0, 60, 100, 180], [1.500, 1.520, 1.560, 1.520]), np.interp(np.abs(al), [0, 60, 100, 180], [1.575, 1.592, 1.602, 1.592])) * .75
    rr = np.hypot(p.V[:, 0], p.V[:, 1] + .036); nk = nk * np.where(z < np.interp(np.abs(al), [0, 60, 100, 180], [1.563, 1.590, 1.604, 1.588]), liscio(rr, .115, .092), 1) * (1 - .8 * sp_scaglia(p.V) * (z < 1.612)); sd = lo * liscio(rr, .145, .185) * liscio(-al, 45, 80) * liscio(-al, 150, 118) * .85; p.pesi(Head=h, neck=nk, RightSpallaccio=sd * (1 - 0 * nk), Spine=np.clip(lo - nk - sd, 0, 1)); s = sum(p.W.values()); p.W = {k: w / s for k, w in p.W.items()}; return p

def fodera(c):
    """l'interno del camaglio (fianchi e dietro), rivolto verso il collo: una faccia sola, scura; stessi pesi della maglia che ha davanti"""
    G = c.G; n = G.shape[1]; a = np.degrees(np.arctan2(G[5, :, 0], -(G[5, :, 1] + .036))); k = np.argsort(a % 360); k = k[(a[k] % 360 > 38) & (a[k] % 360 < 322)][::2]; P = G[[3, 5, 7, 9, 11, 12]][:, k]; di = P * [1, 1, 0] - [0, -.036, 0]; di = nz(di); P = P - di * .0050 - np.array([0, 0, .0012]); m = L.metri_griglia(P); X = np.stack([m, np.concatenate([m[:, 1:], m[:, -1:]], 1)], 2)
    p = foglia(P, X, [0] * (len(P) - 1) + [0], P + di * .5, False, 'lino', 'elm_fodera'); p.foglio = 'B'; p.densita = .45; from scipy.spatial import cKDTree; _, j = cKDTree(c.V).query(p.V); p.W = {o: np.asarray(w)[j].copy() for o, w in c.W.items()}
    T = tela.Tela(p); T.colore([.085, .070, .058], np.ones(T.H.shape, np.float32)); return p
# ------------------------------------------------------------------ cuffia
def cuffia():
    d = L.corpo(); from raggi import Raggi; R = d['alberi']['testa']; Rv = None
    try: from vedi import triangoli; q = [p for p in IO.leggi('viso') if p.nome == 'vis_pelle'][0]; Rv = Raggi(q.V, triangoli(q)[0])
    except Exception: pass
    nu, C = 31, np.array([0, -.050, 1.700]); u = np.linspace(-1, 1, nu); s = np.abs(u)
    # orlo sul viso: (th, z) sulla testa, dalla fronte alla mascella
    te = PchipInterpolator([0, .22, .40, .55, .72, .88, 1.], [0, 23, 37, 43, 51, 63, 75]); ze = PchipInterpolator([0, .22, .40, .55, .72, .88, 1.], [1.7580, 1.7550, 1.7440, 1.7200, 1.6830, 1.6480, 1.6180]); th = rad(te(s)) * np.sign(u); z = ze(s); O = np.stack([0 * z, 0 * z - .05, z], 1); D = np.stack([np.sin(th), -np.cos(th), 0 * th], 1); r = R.distanza(O, D, .3); r = np.where(np.isfinite(r), r, np.nan)
    if Rv is not None: r2 = Rv.distanza(O, D, .3); r = np.where(np.isfinite(r2), r2, r)
    i = np.where(~np.isnan(r))[0]; r = np.interp(np.arange(nu), i, r[i]); from scipy.ndimage import gaussian_filter1d as gf; r = gf(r, 1.4, mode='nearest'); r = (r + r[::-1]) / 2; E = O + D * (r + .0045)[:, None]
    # verso il coppo: l'orlo dell'apertura, due centimetri dentro
    sb = np.interp(s, [0, .22, .40, .55, .72, .88, 1], [0, 27, 37, 41, 46, 56, 70]); zb = np.interp(s, [0, .22, .40, .55, .72, .88, 1], [1.781, 1.776, 1.757, 1.722, 1.683, 1.652, 1.640]); F0 = M.punto_elmo(rad(sb) * np.sign(u), zb, -.0085); F1 = M.punto_elmo(rad(sb + 9) * np.sign(u), zb + .012 * liscio(s, .6, .2), -.0110); w_ = np.array([0, -1., 0]) * (1 - .10 * liscio(s, .4, .1))[:, None] + D * .45 + np.array([0, 0, -.55]) * liscio(s, .34, .12)[:, None]; w_ = nz(w_) * (1 - .55 * liscio(s, .74, 1.))[:, None]; K = M.punto_elmo(rad(sb) * np.sign(u), zb, -.0075) + np.array([0, .0085, .0]); F0 = K + D * -.001 + np.array([0, .012, 0]); G = [E + w_ * .0070, E + (K - E) * .40 + w_ * .0130, E + (K - E) * .80 + w_ * .0105, K + w_ * .001]; n_ = nz(D * [1, 1, 0]); o_ = K - E
    G = np.stack([E - n_ * .004 + nz(o_) * .001, E] + G + [F0, F1]); m = L.metri_griglia(G); X = np.stack([m, np.concatenate([m[:, 1:], m[:, -1:]], 1)], 2); p = foglia(G, X, [1] + [0] * (len(G) - 2), C, False, 'lino', 'elm_cuffia'); p.osso('Head'); p.foglio = 'B'; p.densita = 1.4; p.m = m
    T = tela.Tela(p); y = m[..., 1].mean(1); w = .0095; q = np.abs(np.sin(np.pi * T.X / w)); T.H += (.0017 * (q ** .6 - 1) * np.clip((T.Y - y[2]) / .004, 0, 1)).astype(np.float32); T.cucitura([(m[2, 0, 0] * .98, y[2] + .001), (m[2, -1, 0] * .98, y[2] + .001)], .0060, .0040, .0006, mat='corda'); T.colore([.60, .545, .455], np.full(T.H.shape, .62)); return p

def costruisci():
    scrivi_ossa(); c = coppo(); v = visiera(); T = tela_coppo(c); colpo_riparato(T); orlo_bruno(T, c); orlo_bruno(tela_visiera(v), v); ca = fai_camaglio(c); return [c, v] + minuteria(c, v) + [ca, fodera(ca), cuffia()]
if __name__ == '__main__':
    from vedi import vedi, incastri; import time; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('elmo', pz)
