# stoffe_pittura.py: quello che si vede da vicino sulle stoffe nuove. Lana dipinta filo per filo (tinta che cambia, fondo delle pieghe più scuro, creste consunte), orli infangati, rammendi,
# e il ricamo: una finestra gotica col traforo pieno a punto raso e i cordoncini attorno, in filo d'oro spento e consumato. Niente bordi chiari e niente striscia di taglio: sono quelli che facevano le righe bianche.
import numpy as np, numba as nb, cv2, os, sys
import tela, dipingi as D, stoffe_maglia as SM
from lamiera import nz, liscio, campana
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
esa = lambda h: D.esa(h)
def rum(T, f, o=3, s=0, k=3, piega=None):
    """rumore sulla tela, calcolato un pixel ogni k e poi ingrandito"""
    x, y = T.X[::k, ::k], T.Y[::k, ::k]; f = np.broadcast_to(f, 2); r = D.rumore(np.stack([x.ravel(), y.ravel(), 0 * x.ravel() + s * .37], 1), (f[0], f[1], 1.), o, s).reshape(x.shape); return cv2.resize(r.astype(np.float32), (T.w, T.h), interpolation=cv2.INTER_LINEAR)
def spezzata(P, passo):
    P = np.asarray(P, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(l[-1] / passo)); u = np.linspace(0, l[-1], n); Q = np.stack([np.interp(u, l, P[:, k]) for k in (0, 1)], 1); t = nz(np.gradient(Q, axis=0)); return Q, t, np.stack([-t[:, 1], t[:, 0]], 1)
def rampa(q, stop):
    x = np.array([a for a, _ in stop]); c = np.array([esa(b) for _, b in stop]); return np.stack([np.interp(q, x, c[:, k]) for k in range(3)], -1).astype(np.float32)

# ------------------------------------------------------------ filo
@nb.njit(cache=True, fastmath=True)
def _timbra(R, K, O, S, x0, y0, passo):
    """S: ax ay bx by raggio altezza r g b forza oro. Un punto di filo alla volta, il dopo sopra il prima"""
    H, W = R.shape
    for i in range(len(S)):
        ax, ay, bx, by, r, h, cr, cg, cb, fo, oro = S[i]; cx, cy = (ax + bx) / 2, (ay + by) / 2; l = max(np.hypot(bx - ax, by - ay), 1e-9); tx, ty = (bx - ax) / l, (by - ay) / l; m_ = l / 2 + r * 1.4
        i0, i1 = max(int((cx - m_ - x0) / passo), 0), min(int((cx + m_ - x0) / passo) + 2, W); j0, j1 = max(int((cy - m_ - y0) / passo), 0), min(int((cy + m_ - y0) / passo) + 2, H)
        for j in range(j0, j1):
            for k in range(i0, i1):
                dx, dy = x0 + (k + .5) * passo - cx, y0 + (j + .5) * passo - cy; u = dx * tx + dy * ty; q = min(max(u, -l / 2), l / 2); d = np.hypot(dx - q * tx, dy - q * ty) / r
                if d >= 1.15: continue
                m = min(max((1.15 - d) / .4, 0.), 1.) * fo; c = np.sqrt(max(1 - d * d, 0.)); a = 1 - .5 * min(abs(u) / (l / 2 + 1e-9), 1.) ** 3; R[j, k] = max(R[j, k], h * (.3 + .7 * c) * a * fo); v = .58 + .54 * c * a
                K[j, k, 0] = K[j, k, 0] * (1 - m) + cr * v * m; K[j, k, 1] = K[j, k, 1] * (1 - m) + cg * v * m; K[j, k, 2] = K[j, k, 2] * (1 - m) + cb * v * m; K[j, k, 3] = max(K[j, k, 3], m); O[j, k] = O[j, k] * (1 - m) + oro * m
class Filo:
    """raccoglie i punti di filo e li stende tutti insieme"""
    def __init__(s, T, seme=1): s.T, s.g, s.S = T, np.random.default_rng(seme), []; s.R = np.zeros_like(T.H); s.K = np.zeros((T.h, T.w, 4), np.float32); s.O = np.zeros_like(T.H)
    def punto(s, a, b, r=.0008, h=.0007, c=(.5, .4, .25), forza=1., oro=0.): s.S.append((a[0], a[1], b[0], b[1], r, h, c[0], c[1], c[2], forza, oro))
    def cordoncino(s, linea, r=.0010, h=.0010, tinta=None, usura=None, oro=1., passo=1.5, forza=1.):
        """cordoncino a due capi fermato da punti piccoli: fili in diagonale uno dopo l'altro"""
        Q, t, n = spezzata(linea, r * passo)
        for i in range(len(Q)):
            u = 0. if usura is None else usura(Q[i]); 
            if u > .72: continue
            c = (tinta(s.g.random() * .55 + .45 * (1 - u)) if callable(tinta) else np.asarray(tinta)) * s.g.uniform(.86, 1.1); s.punto(Q[i] - t[i] * r * 1.1 - n[i] * r * .55, Q[i] + t[i] * r * 1.1 + n[i] * r * .55, r * .62, h, c, forza * (1 - .55 * u), oro)
    def filza(s, linea, passo, lung, r, tinta, h=.0007, manca=.1, storto=.0005):
        """punti a mano in fila, un po' storti"""
        Q, t, n = spezzata(linea, passo)
        for i in range(len(Q) - 1):
            if s.g.random() < manca: continue
            a = Q[i] + n[i] * s.g.normal(0, storto); b = Q[i] + t[i] * lung * s.g.uniform(.8, 1.15) + n[i] * s.g.normal(0, storto); s.punto(a, b, r, h, np.asarray(tinta) * s.g.uniform(.75, 1.15))
    def filo_libero(s, P, r, tinta, h=.0010, oro=0.):
        Q, t, n = spezzata(P, .0016); [s.punto(Q[i], Q[i + 1], r, h, np.asarray(tinta) * s.g.uniform(.88, 1.1), 1., oro) for i in range(len(Q) - 1)]
    def stendi(s, dens=1., ombra=.0011, metallo=.30):
        """mette rilievo e colore sulla Tela, con un filo d'ombra attorno"""
        T = s.T; 
        if s.S: _timbra(s.R, s.K, s.O, np.array(s.S, np.float64), float(T.x0), float(T.y0), float(T.passo))
        a = s.K[..., 3]; o = np.clip(cv2.GaussianBlur(a, (0, 0), ombra / T.passo) * 1.5 - a, 0, 1); T.colore(esa('#0E0607'), o * .60); w = a[..., None]; T.C[..., :3] = T.C[..., :3] * (1 - w) + s.K[..., :3] / np.maximum(w, 1e-4) * w if False else T.C[..., :3] * (1 - w) + np.clip(s.K[..., :3] / np.maximum(w, 1e-3), 0, 1) * w; T.C[..., 3] = np.maximum(T.C[..., 3], a); T.H += s.R * dens
        if metallo: T.maschera('ottone', cv2.GaussianBlur(s.O * a, (0, 0), .6) * metallo)

# ------------------------------------------------------------ il ricamo
def _arco(w, ym, R, y0=0., n=40):
    """arco a sesto acuto: mezza larghezza w, imposta a ym, raggio R; poligono dal basso a sinistra su e giù a destra"""
    a = np.linspace(0, np.arccos((R - w) / R), n); sx = np.stack([(R - w) - R * np.cos(a), ym + R * np.sin(a)], 1); sx = np.r_[[[-w, y0]], sx]; return np.r_[sx, (sx * [-1, 1])[::-1][1:]]
def _lobato(P, c, cuspidi, prof=.24, largo=.16):
    """cuspidi che rientrano: attorno a c, agli angoli dati (0 = in alto)"""
    D_ = P - c; r = np.linalg.norm(D_, axis=1); a = np.arctan2(D_[:, 0], D_[:, 1]); k = np.zeros(len(P))
    for q in cuspidi: k = np.maximum(k, np.exp(-np.abs(a - q) / largo))
    return c + D_ * (1 - prof * k * (P[:, 1] > c[1] - .012))[:, None]
def _fiamma(b, h, w, n=60, piega=0.):
    """la forma a fiamma del traforo: punta sopra, punta sotto, pancia in basso"""
    u = np.linspace(0, 1, n); q = w * np.sin(np.pi * u ** .72) ** .95 * (1 - .15 * u); ax = piega * np.sin(np.pi * u); sx = np.stack([b[0] - q + ax, b[1] + h * u], 1); dx = np.stack([b[0] + q + ax, b[1] + h * u], 1); return np.r_[sx, dx[::-1]]
def _virgola(A, w, n=50):
    """apertura curva a goccia lungo l'asse A (3-4 punti)"""
    from scipy.interpolate import CubicSpline
    A = np.asarray(A, float); u = np.linspace(0, 1, n); c = CubicSpline(np.linspace(0, 1, len(A)), A)(u); t = nz(np.gradient(c, axis=0)); no = np.stack([-t[:, 1], t[:, 0]], 1); q = w * np.sin(np.pi * u ** .62) ** .9; return np.r_[c - no * q[:, None], (c + no * q[:, None])[::-1]]
def traforo(W=.166, Hh=.246):
    """contorno esterno e aperture della finestra, in metri, origine al centro del davanzale"""
    w = W / 2; R = W * .97; ym = Hh - np.sqrt(R * R - (R - w) ** 2); fuori = _arco(w, ym, R); cor = .0080; B = .0048                                                             # cornice, costole
    x1 = w - cor; lw = (x1 - B / 2) / 2; lx = B / 2 + lw; ly = .080; lr = lw * 1.62; luce = _arco(lw, ly, lr, .0085); luce = _lobato(np.c_[np.interp(np.linspace(0, 1, 260), np.linspace(0, 1, len(luce)), luce[:, 0]), np.interp(np.linspace(0, 1, 260), np.linspace(0, 1, len(luce)), luce[:, 1])], np.array([0, ly + lw * .25]), (-.98, .98), .27, .15); s, d = luce + [-lx, 0], luce + [lx, 0]
    return fuori, [s, d, _fiamma((0, .1165), .1025, .0215), _virgola([[-.0605, .1335], [-.0510, .1545], [-.0345, .1760], [-.0215, .2040]], .0098), _virgola([[.0605, .1335], [.0510, .1545], [.0345, .1760], [.0215, .2040]], .0098)]
def finestra(T, cx, y0, seme=4, W=.166, Hh=.246, dens=1., kg=.90):
    """il traforo pieno a punto raso, i cordoncini, la piombatura sottile nelle luci. Filo d'oro spento, consumato a chiazze"""
    fuori, luci = traforo(W, Hh); fuori, luci, W, Hh = fuori * kg, [q * kg for q in luci], W * kg, Hh * kg; O = np.array([cx, y0]); mo = [q + O for q in luci]; fu = fuori + O; F_ = Filo(T, seme); g = F_.g; T.C = np.zeros((T.h, T.w, 4), np.float32) if T.C is None else T.C
    # usura: chiazze, più forte in basso a destra (ci batte il fodero) e sulla costa della schiena
    n1, n2 = rum(T, 17, 3, seme + 5), rum(T, 85, 2, seme + 6); X, Y = T.X - cx, T.Y - y0; us = np.clip(.10 + 1.9 * (n1 - .50) + .55 * (n2 - .5) + .50 * liscio(X, .010, .085) * liscio(Y, .110, .0) + .20 * campana(X + .030, 0, .012), 0, 1).astype(np.float32)
    def usura(p): i, j = int((p[0] - T.x0) / T.passo), int((p[1] - T.y0) / T.passo); return float(us[min(max(j, 0), T.h - 1), min(max(i, 0), T.w - 1)])
    campo = T.dentro(fu, .0012); pietra = np.clip(T.dentro(fu, 0) - sum(T.dentro(q, 0) for q in mo), 0, 1); dentro = np.clip(campo - cv2.GaussianBlur(pietra, (0, 0), 1.), 0, 1)
    # dietro il ricamo la lana ha preso meno luce: dentro le aperture è più scura e più rossa
    T.colore(esa('#230A0F'), dentro * .58); T.colore(esa('#1A080B'), cv2.GaussianBlur(pietra, (0, 0), .0012 / T.passo) * .80)
    # piombatura: losanghe di filo semplice nelle due luci
    oro = lambda q: esa('#4B3B25') * (1 - min(1, 2 * q)) + esa('#8E7444') * min(1, 2 * q) if q < .5 else esa('#8E7444') * (2 - 2 * q) + esa('#C2A568') * (2 * q - 1)
    for k in (0, 1):
        P = mo[k]; a, b = P.min(0), P.max(0); q = SM.dentro
        for sg in (1, -1):
            for o in np.arange(-.20, .20, .0128):
                L = np.stack([np.linspace(a[0], b[0], 60), a[1] + o + sg * 1.32 * np.linspace(0, b[0] - a[0], 60) + (0 if sg > 0 else (b[0] - a[0]) * 1.32)], 1); m = q(P, L)
                for i in np.where(m[:-1] & m[1:])[0]:
                    u = usura(L[i])
                    if u < .50 and g.random() > .06: F_.punto(L[i], L[i + 1], .00048, .0004, oro(.28 + .22 * g.random()), .62 * (1 - u), .5)
    # punto raso: fili fitti di traverso alle costole, dal bordo verso la mezzeria
    m8 = (pietra > .5).astype(np.uint8); cc, _ = cv2.findContours(m8, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); jj, ii = np.where(m8 > 0); Bq, Bl, ba = [], [], 0.; linee = []
    for c in cc:
        c = c[:, 0].astype(float)
        if len(c) < 80: continue
        c = np.stack([gaussian_filter1d(c[:, k], 3.5, mode='wrap') for k in (0, 1)], 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))] * T.passo; Bq.append(c); Bl.append(l + ba); ba += l[-1] + 1.; linee.append(np.stack([T.x0 + (c[:, 0] + .5) * T.passo, T.y0 + (c[:, 1] + .5) * T.passo], 1))
    d, i = cKDTree(np.concatenate(Bq)).query(np.stack([ii, jj], 1).astype(float), workers=2); d = d * T.passo; l = np.concatenate(Bl)[i] + .45 * d + .00025 * (n2[jj, ii] - .5); passo = .00125; idn = np.floor(l / passo).astype(np.int64); f = l / passo - idn; h1 = (np.sin(idn * 12.9898) * 43758.5453) % 1; h2 = (np.sin(idn * 78.233 + 3.1) * 12543.123) % 1; k = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); u = us[jj, ii]; via = (u + .32 * (h2 - .5) > .60) | (h2 > .985); to = np.clip(.40 + .34 * (h1 - .5) + .30 * (n1[jj, ii] - .5) - .30 * u + .12 * np.clip(d / .003, 0, 1), .05, .8); c = np.where((to < .5)[:, None], esa('#43341F') * (1 - 2 * to)[:, None] + esa('#87703F') * (2 * to)[:, None], esa('#87703F') * (2 - 2 * to)[:, None] + esa('#BFA367') * (2 * to - 1)[:, None]) * (.55 + .55 * k)[:, None]; al = np.where(via, 0., 1 - .45 * u); K = F_.K; K[jj, ii, :3] = c * al[:, None]; K[jj, ii, 3] = al; F_.R[jj, ii] = np.where(via, 0., .0010 * (.35 + .65 * k) * np.clip(d / .0008, .25, 1)); F_.O[jj, ii] = np.where(via, 0., .85)
    # buchi dell'ago dove il filo non c'è più
    bu = via & (np.abs(d - .0007) < .00035) & (k > .75); T.C[jj[bu], ii[bu], :3] = esa('#080304'); T.C[jj[bu], ii[bu], 3] = 1; T.H[jj[bu], ii[bu]] -= .0005 * dens
    # i cordoncini attorno
    ch = lambda q: oro(.40 + .52 * q)
    for L in linee: L = np.r_[L, L[:1]]; est = np.linalg.norm(np.ptp(L, axis=0)) > .22; F_.cordoncino(L, .00125 if est else .00095, .0013, ch, lambda p: usura(p) * .95, .9)
    # davanzale: due cordoni e una fila di punti a spiga
    for y, a, r in ((-.0040, .0110, .00125), (-.0118, .0060, .00105)): F_.cordoncino(np.array([[cx - W / 2 - a, y0 + y], [cx + W / 2 + a, y0 + y]]), r, .0013, ch, lambda p: usura(p) * .95, .9)
    for x in np.arange(-W / 2 - .005, W / 2 + .005, .0036):
        for sg in (1, -1):
            a = np.array([cx + x, y0 - .0079]); 
            if usura(a) < .62 and g.random() > .05: F_.punto(a, a + [.0024, sg * .0026], .00075, .0008, oro(.30 + .4 * g.random()), 1 - .4 * usura(a), .8)
    # nodini alle punte delle cuspidi e in cima
    for q in ((0, Hh + .0065), (-W / 2 - .0068, .1040 * kg), (W / 2 + .0068, .1040 * kg), (-W / 2 - .0068, .0), (W / 2 + .0068, .0)):
        p = O + q
        for a in np.linspace(0, 2 * np.pi, 7)[:-1]: F_.punto(p + .0011 * np.array([np.cos(a), np.sin(a)]), p + .0011 * np.array([np.cos(a + 1.2), np.sin(a + 1.2)]), .0009, .0016, oro(.65 + .2 * g.random()), 1., .9)
    # fili sciolti
    for a, P in ((.0006, [[.071, .012], [.079, .002], [.074, -.012], [.081, -.024], [.078, -.034]]), (.0005, [[.030, .003], [.034, -.010], [.029, -.021]]), (.0005, [[-.052, .118], [-.058, .108], [-.055, .097]])): F_.filo_libero(np.asarray(P) * kg + O, a, oro(.5), .0010, .8)
    F_.stendi(dens); return us

# ------------------------------------------------------------ la lana
VINO = [(0, '#1B0A0C'), (.22, '#331519'), (.45, '#532427'), (.65, '#693536'), (.85, '#7C4A45'), (1, '#8A5E56')]
SCURA = [(0, '#12100E'), (.22, '#221E1B'), (.45, '#342E2A'), (.65, '#463E38'), (.85, '#584F47'), (1, '#685F56')]
FODERA = [(0, '#120C0B'), (.35, '#1E1514'), (.65, '#2A1E1C'), (1, '#372926')]
def pieghe(T, m, z, scale=((.007, 1.), (.024, 1.))):
    """quanto ogni punto sta in cresta (+) o in fondo a una piega (-), a due misure"""
    fit = m['fit']; P, N = fit['P'], fit['N']; dt = (fit['t'][-1] - fit['t'][0]) / (len(fit['t']) - 1); ds = (fit['s'][1] - fit['s'][0]) * float(np.mean(z.W(fit['t']))); o = []
    for q, _ in scale: Ps = np.stack([cv2.GaussianBlur(P[..., k], (0, 0), q / ds, sigmaY=q / dt, borderType=cv2.BORDER_REPLICATE) for k in range(3)], -1); o.append(SM.riporta(T, m, ((P - Ps) * N).sum(-1) / q))
    return o
def tessuto(T, m, z, stop, seme, dens, grana=1., forte=1., su=0.):
    """tinta della lana: mai uguale, scura in fondo alle pieghe, consunta (ma non chiara) sulle creste"""
    c1, c2 = pieghe(T, m, z); a, b, c, st, y1, y2, y3 = rum(T, 6.5, 4, seme), rum(T, 24, 3, seme + 1), rum(T, 90, 2, seme + 2, 2), rum(T, (46, 5), 3, seme + 3), rum(T, (420, 13), 2, seme + 4, 1), rum(T, (15, 420), 2, seme + 5, 1), rum(T, 260, 2, seme + 6, 1); a0 = rum(T, 2.6, 2, seme + 7); al_ = rum(T, 11, 3, seme + 8); cr = np.clip(c2 * 3.2, -1, 1); cf = np.clip(c1 * 3.0, -1, 1); logoro = liscio(.55 * a + .45 * b + .28 * cr + .16 * cf, .56, .86)
    q = .43 + su + .55 * (a0 - .5) + .72 * (a - .5) + .50 * (b - .5) + .26 * (c - .5) + .22 * (st - .5) + .07 * forte * cr + .05 * forte * cf + .13 * logoro; C = rampa(np.clip(q, 0, 1), stop); f = 1 + grana * (.26 * (y1 - .5) + .22 * (y2 - .5) + .16 * (y3 - .5)); f = f * (1 - .24 * forte * np.clip(-cr, 0, 1) ** 1.4) * (1 - .15 * forte * np.clip(-cf, 0, 1)); alone = np.exp(-((al_ - .60) / .010) ** 2) * .16 + liscio(al_, .60, .63) * .09; f = f * (1 - alone); T.C = np.zeros((T.h, T.w, 4), np.float32); T.C[..., :3] = np.clip(C * f[..., None], 0, 1); T.C[..., 3] = .94
    T.H += (dens * grana * (.00034 * (y1 - .5) + .00030 * (y2 - .5) + .00035 * (y3 - .5) + .0011 * (c - .5) + .0022 * (b - .5))).astype(np.float32); return dict(a=a, b=b, c=c, cr=cr, cf=cf, logoro=logoro)
def polvere(T, m, forza, colore='#8B7466'):
    """polvere posata dove la stoffa guarda in su (spalle, fianchi sotto la cintura), a chiazze"""
    fit = m['fit']; nz_ = SM.riporta(T, m, fit['N'][..., 2]); n = rum(T, 13, 3, 611); k = rum(T, 120, 2, 612, 2); T.colore(esa(colore), np.clip(liscio(nz_, .05, .45) * liscio(n + .3 * (k - .5), .38, .66), 0, 1) * forza)
def fodera(p, seme):
    """il rovescio: tela scura, senza pieghe dipinte. Si vede quando la coda vola"""
    if not (p.isola == 1).any(): return
    T = tela.Tela(p, isola=1, passo=.0016); q = .45 + .7 * (rum(T, 7, 3, seme) - .5) + .4 * (rum(T, 40, 2, seme + 1) - .5); f = 1 + .22 * (rum(T, (260, 12), 2, seme + 2, 1) - .5); T.C = np.zeros((T.h, T.w, 4), np.float32); T.C[..., :3] = np.clip(rampa(np.clip(q, 0, 1), FODERA) * f[..., None], 0, 1); T.C[..., 3] = .95
def fango(T, linea, r, dens, alto=.15, forza=1., secco='#574635', umido='#1B1210'):
    """dall'orlo in su: ultimo dito quasi nero e sfilacciato, poi bagnato con la riga d'acqua mossa, poi schizzi di fango secco"""
    d = T.distanza_linea(linea, False, alto * 1.6); n, k, sp = rum(T, 9, 3, 401), rum(T, 45, 3, 402), rum(T, 210, 3, 403, 2); h = d / alto + 1.1 * (n - .5) + .35 * (k - .5); um = liscio(h, 1.0, .25); T.colore(esa(umido), um * .62 * forza); T.colore(esa('#120B09'), np.clip(1 - d / (.010 + .012 * k), 0, 1) * .75); se = liscio(k + .55 * (sp - .5) - .35 * np.clip(d / alto, 0, 1.4), .47, .60) * liscio(d, alto * 1.35, alto * .30); T.colore(esa(secco), se * .50 * forza); sz = liscio(sp, .70, .76) * liscio(d, alto * 1.5, alto * .4); T.colore(esa(secco), sz * .55 * forza); T.H += (dens * (.0006 * se + .0005 * sz)).astype(np.float32); fr = np.clip(1 - d / (.007 + .008 * k), 0, 1); x = np.sin(2 * np.pi * T.X / .0022 + 7 * k); T.H -= (dens * .00055 * fr * (x > 0)).astype(np.float32); T.C[..., :3] *= (1 - .35 * fr * (x > 0))[..., None]; return d
def ripiego(T, F_, linea, verso, dens, tinta, largo=.0125, seme=0):
    """orlo cucito dei lati: la stoffa girata fa un gradino, e i punti tirano"""
    d = T.distanza_linea(linea, False, .03); T.H += (dens * .0010 * np.clip((largo + .0012 - d) / .0022, 0, 1)).astype(np.float32); T.H -= (dens * .0006 * np.exp(-((d - largo - .0008) / .0011) ** 2)).astype(np.float32); T.C[..., :3] *= (1 - .30 * np.exp(-((d - largo - .0006) / .0013) ** 2))[..., None]; Q, t, n = spezzata(linea, .004); F_.filza(Q + n * verso * (largo - .0022), .0078, .0042, .00062, tinta, .0006, .10)
def rammendo(T, F_, P, dens, tinta, larg=.0052, passo=.0068):
    """uno strappo vecchio ricucito a punti grossi, con la stoffa che arriccia"""
    d = T.distanza_linea(P, False, .02); T.H += (dens * (.0011 * np.exp(-((d - .0026) / .0022) ** 2) - .0014 * np.exp(-(d / .0011) ** 2))).astype(np.float32); T.colore(esa('#0B0505'), np.exp(-(d / .0010) ** 2) * .85); Q, t, n = spezzata(P, passo); g = F_.g
    for i in range(len(Q)): a = Q[i] - n[i] * larg * g.uniform(.7, 1.15) + t[i] * g.normal(0, .0010); b = Q[i] + n[i] * larg * g.uniform(.7, 1.15) + t[i] * g.normal(.0012, .0010); F_.punto(a, b, .00085, .0016, np.asarray(tinta) * g.uniform(.75, 1.1))
def fili_sciolti(T, A, colore, seme):
    """fuori dal contorno ci sono solo i fili dell'orlo"""
    f = 1 - T.dentro(A, 0); n = rum(T, 160, 2, seme, 2); T.colore(esa(colore), f * .95); T.C[..., :3] *= (1 - f * .45 * (n < .5))[..., None]; T.H *= (1 - f)

def rotolo(p):
    """il risvolto tra le borchie: pieghe che girano attorno al rotolo e si stringono dentro i due fermagli"""
    T = tela.Tela(p, passo=.00045); de = p.vera; g = p.giro_; u = np.interp(T.X, g['x'], g['u']); per = np.interp(T.X, g['x'], g['per']); f = T.Y / per; n1, n2 = rum(T, 9, 3, 821), rum(T, 34, 2, 822); st = np.exp(-u / .13) + np.exp(-(1 - u) / .11)
    fa = 4.0 * f + 1.15 * u + .55 * (n1 - .5) + .10 * np.sin(9 * u); c = np.sqrt(np.cos(np.pi * fa) ** 2 + .018); fb = 9.0 * f - .8 * u + 1.1 * (n1 - .5) + .5 * (n2 - .5); c2 = np.sqrt(np.cos(np.pi * fb) ** 2 + .03); h = (.0030 + .0010 * st) * (c - .62) * per / .085 + (.0007 + .0011 * np.clip(st, 0, 1)) * (c2 - .62); T.H += (h * de).astype(np.float32)
    a, b, y1, y2, y3 = rum(T, 6.5, 4, 823), rum(T, 24, 3, 824), rum(T, (420, 13), 2, 825, 1), rum(T, (15, 420), 2, 826, 1), rum(T, 260, 2, 827, 1); fondo = np.clip((.55 - c) / .45, 0, 1); q = .44 + .60 * (a - .5) + .45 * (b - .5) + .11 * (c - .62) + .10 * liscio(.6 * a + .4 * b + .3 * (c - .6), .56, .84); C = rampa(np.clip(q, 0, 1), VINO); k = (1 + .26 * (y1 - .5) + .22 * (y2 - .5) + .16 * (y3 - .5)) * (1 - .42 * fondo ** 1.3) * (1 - .22 * np.clip((.5 - c2) / .4, 0, 1)); T.C = np.zeros((T.h, T.w, 4), np.float32); T.C[..., :3] = np.clip(C * k[..., None], 0, 1); T.C[..., 3] = .94; T.H += (de * (.00034 * (y1 - .5) + .00030 * (y2 - .5) + .00035 * (y3 - .5) + .0016 * (b - .5))).astype(np.float32)
    su = liscio(np.cos(2 * np.pi * f - .35), .45, .95) * liscio(rum(T, 13, 3, 828) + .3 * (rum(T, 120, 2, 829, 2) - .5), .40, .66); T.colore(esa('#8B7466'), su * .30)
def dipingi(pezzi, Z):
    P = {p.nome: p for p in pezzi}
    # panno alto col ricamo
    p = P['sto_manto_alto']; z, A = Z[p.nome][0], Z[p.nome][-1]; de = p.vera; T = tela.Tela(p, passo=.00032); m = SM.cuoci(p, z, T, sg=.080, amax=32.); k = tessuto(T, m, z, VINO, 11, de, 1., 1.2, .03); polvere(T, m, .30); fodera(p, 311); F_ = Filo(T, 12); q = lambda s, t: z.carta(np.asarray(s, float), np.asarray(t, float)); tt = np.linspace(.004, z.t[-1] - .012, 40); fil = (.30, .19, .16)
    ripiego(T, F_, q(tt * 0 + .996, tt), -1, de, fil); ripiego(T, F_, q(tt * 0 + .004, tt), 1, de, fil); ripiego(T, F_, q(np.linspace(.004, .996, 40), np.full(40, .0015)), -1, de, fil, .0145)
    c = Z['ricamo']; F_.stendi(de, metallo=0); finestra(T, c[0], c[1], dens=de)
    if 'sto_risvolto' in P: rotolo(P['sto_risvolto'])
    # code
    for nome, seme in (('sto_coda_lunga', 41), ('sto_coda_corta', 51)):
        p = P[nome]; z, li, H, A = Z[nome]; de = p.vera; T = tela.Tela(p, passo=.0005); m = SM.cuoci(p, z, T); tessuto(T, m, z, VINO, seme, de, 1.1, 1.); polvere(T, m, .22, '#7D6552'); fodera(p, 320 + seme); fango(T, H, None, de, .165 if 'lunga' in nome else .12, 1., '#4E3427'); F_ = Filo(T, seme + 1); tt = lambda b: np.linspace(z.t[0], -b[1] - .012, 40); q = lambda s, t: z.carta(np.asarray(s, float), np.asarray(t, float)); a_, b_ = tt(H[0]), tt(H[-1]); ripiego(T, F_, q(a_ * 0 + .004, a_), 1, de, (.26, .17, .14)); ripiego(T, F_, q(b_ * 0 + .996, b_), -1, de, (.26, .17, .14))
        if 'lunga' in nome: c = q([.70], [.36])[0]; rammendo(T, F_, c + np.array([[-.006, .052], [.002, .034], [-.003, .016], [.004, -.004], [-.001, -.022], [.005, -.040]]), de, (.40, .31, .22))
        for l in li: c = l['asse'][-1]; F_.filza(np.array([c + [-.004, .004], c + [.004, .006]]), .0022, .0030, .0007, (.33, .25, .19), manca=0)
        F_.stendi(de, metallo=0); fili_sciolti(T, A, '#2B1A16', seme + 9)
    # gonnella
    for j in range(4):
        p = P[f'sto_gonna{j}']; z, li, H, A = Z[p.nome]; de = p.vera; T = tela.Tela(p, passo=.0006); m = SM.cuoci(p, z, T, sg=.080, amax=26.); tessuto(T, m, z, SCURA, 80 + 7 * j, de, 1.35, 1.); fodera(p, 340 + j); fango(T, H, None, de, .12, 1., '#5A4C3D', '#14100E'); F_ = Filo(T, 90 + j); q = lambda s, t: z.carta(np.asarray(s, float), np.asarray(t, float)); a_ = np.linspace(.01, -H[0, 1] - .01, 30); b_ = np.linspace(.01, -H[-1, 1] - .01, 30); ripiego(T, F_, q(a_ * 0 + .004, a_), 1, de, (.21, .18, .15)); ripiego(T, F_, q(b_ * 0 + .996, b_), -1, de, (.21, .18, .15)); F_.stendi(de, metallo=0); fili_sciolti(T, A, '#1D1815', 97 + j)
    for n in ('sto_borchia_grande', 'sto_borchia_piccola'): T = tela.Tela(P[n], passo=.0003); T.H += (.00035 * (rum(T, 160, 2, 71, 2) - .5)).astype(np.float32)
