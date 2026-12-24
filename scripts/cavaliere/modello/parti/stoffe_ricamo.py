# stoffe_ricamo.py: quello che si vede da vicino sulle stoffe. Il ricamo punto per punto (finestra gotica col cero, la fiamma scucita), cuciture degli orli, lana scolorita, bruciature, cera, toppa.
import numpy as np, cv2, os, sys
import tela, dipingi as D
from lamiera import nz, liscio, campana
esa = lambda h: D.esa(h)
def rum(T, f, o=3, s=0, k=4):
    """rumore sulla tela, calcolato un pixel ogni k e poi ingrandito"""
    x, y = T.X[::k, ::k], T.Y[::k, ::k]; f = np.broadcast_to(f, 2); r = D.rumore(np.stack([x.ravel(), y.ravel(), 0 * x.ravel() + s * .37], 1), (f[0], f[1], 1.), o, s).reshape(x.shape); return cv2.resize(r.astype(np.float32), (T.w, T.h), interpolation=cv2.INTER_LINEAR)
def spezzata(P, passo):
    P = np.asarray(P, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(l[-1] / passo)); u = np.linspace(0, l[-1], n); Q = np.stack([np.interp(u, l, P[:, k]) for k in (0, 1)], 1); t = nz(np.gradient(Q, axis=0)); return Q, t, np.stack([-t[:, 1], t[:, 0]], 1)
class Ago:
    """disegna punti di filo veri su una Tela: altezza tonda, colore diverso per ogni punto, buchi dove il filo manca"""
    def __init__(s, T, seme=1): s.T = T; T.C = np.zeros((T.h, T.w, 4), np.float32) if T.C is None else T.C; s.g = np.random.default_rng(seme); s.oro = np.zeros_like(T.H); s.sc, s.me, s.ch = esa('#4A3C28'), esa('#8F7647'), esa('#C6AB72')
    def punto(s, a, b, r=.0009, h=.0007, luce=None, tinta=None, forza=1.):
        T = s.T; a, b = np.asarray(a, float), np.asarray(b, float); c = (a + b) / 2; l = np.linalg.norm(b - a); A, B = T._riquadro(c[0], c[1], l / 2 + r * 2)
        X, Y = T.X[A, B], T.Y[A, B]
        if X.size == 0: return
        t = (b - a) / max(l, 1e-9); dx, dy = X - c[0], Y - c[1]; u = dx * t[0] + dy * t[1]; q = np.clip(u, -l / 2, l / 2); d = np.hypot(dx - q * t[0], dy - q * t[1]) / r; m = np.clip((1.12 - d) / .35, 0, 1) * forza; arco = 1 - .55 * (np.abs(u) / (l / 2 + 1e-9)).clip(0, 1) ** 3; luce = s.g.uniform(.25, .95) if luce is None else luce; co = s.sc + (s.me - s.sc) * min(1, luce * 2) + (s.ch - s.me) * max(0, luce * 2 - 1) if tinta is None else np.asarray(tinta); k = np.sqrt(np.clip(1 - d * d, 0, 1)); T.H[A, B] = np.where(d < 1, np.maximum(T.H[A, B], h * (.35 + .65 * k) * arco), T.H[A, B]); co = co * (.62 + .5 * (k * arco))[..., None]; w = m[..., None]; T.C[A, B, :3] = T.C[A, B, :3] * (1 - w) + co * w; T.C[A, B, 3] = np.maximum(T.C[A, B, 3], m)
        if tinta is None: s.oro[A, B] = np.maximum(s.oro[A, B], m)
    def buco(s, p, r=.0007, forza=.9):
        T = s.T; A, B = T._riquadro(p[0], p[1], r * 3); X, Y = T.X[A, B], T.Y[A, B]
        if X.size == 0: return
        d = np.hypot(X - p[0], Y - p[1]) / r; m = np.clip((1.3 - d) / .5, 0, 1) * forza; T.H[A, B] -= .0006 * m; w = m[..., None]; T.C[A, B, :3] = T.C[A, B, :3] * (1 - w) + esa('#0E0506') * w; T.C[A, B, 3] = np.maximum(T.C[A, B, 3], m)
    def fascia(s, linea, larg, passo=.0029, manca=None, inclina=.35, h=.0011, r=.0016, luce=(.2, .95)):
        """punto pieno: fili uno accanto all'altro di traverso alla linea. manca(p) -> probabilità che il filo non ci sia più"""
        Q, t, n = spezzata(linea, passo); w = np.broadcast_to(larg(np.linspace(0, 1, len(Q))) if callable(larg) else larg, (len(Q),)); onda = .5 + .5 * np.sin(np.arange(len(Q)) * .37 + s.g.uniform(0, 6))
        for i in range(len(Q)):
            d = nz(n[i] + t[i] * inclina); a, b = Q[i] - d * w[i] / 2 * s.g.uniform(.90, 1.06), Q[i] + d * w[i] / 2 * s.g.uniform(.90, 1.06)
            if manca is not None and s.g.random() < manca(Q[i]):
                s.buco(a); s.buco(b)
                if s.g.random() < .10: s.punto(a, a + d * w[i] * .4 + s.g.normal(0, .002, 2), r * .7, h * .6, .5)      # un moncone di filo
                continue
            s.punto(a, b, r, h, luce[0] + (luce[1] - luce[0]) * (.55 * onda[i] + .45 * s.g.random()))
    def catenella(s, linea, passo=.0046, r=.0010, manca=None, tinta=None, h=.0008):
        Q, t, n = spezzata(linea, passo)
        for i in range(len(Q) - 1):
            if manca is not None and s.g.random() < manca(Q[i]): s.buco(Q[i]); continue
            s.punto(Q[i] + t[i] * passo * .08, Q[i] + t[i] * passo * .86, r, h, None if tinta is None else .5, tinta)

def finestra(T, cx, y0, W=.164, Hh=.226, seme=4):
    """finestra a lancetta larga W, alta Hh, centro cx, davanzale a y0"""
    A = Ago(T, seme); r = W * .96; yi = y0 + Hh - np.sqrt(r * r - (r - W / 2) ** 2)
    def arco(o):
        """contorno della lancetta rientrato di o metri: dal basso a sinistra, su fino alla punta, giù a destra"""
        w = W / 2 - o; R = r - o; an = np.arccos((r - W / 2) / R); a = np.linspace(0, an, 24); cxd = cx + (r - W / 2); si = np.stack([cxd - R * np.cos(a), yi + R * np.sin(a)], 1); L_ = np.r_[[[cx - w, y0 + o]], si]; return np.concatenate([L_, (L_ * [-1, 1] + [2 * cx, 0])[::-1][1:]])
    campo = T.dentro(np.r_[arco(.0)], .001); R1, R2 = rum(T, 26, 3, 5), rum(T, 9, 2, 6)
    # sotto il ricamo la lana ha preso meno sole: resta più scura e più rossa
    T.colore(esa('#A0665D'), campo * .62 * np.clip(.8 + .9 * (R2 - .5), 0, 1))
    # la fiamma che non c'è più
    fx, fy = cx + .001, y0 + .119; fh, fl = .074, .0245; u = np.linspace(0, 1, 40); piega = .013 * np.sin(np.pi * u) * u; prof = fl * np.sin(np.pi * u ** .56) ** .9 * (1 - .28 * u ** 2); sx, dx = np.stack([fx - prof + piega, fy + fh * u], 1), np.stack([fx + prof + piega, fy + fh * u], 1); goccia = np.concatenate([sx, dx[::-1]]); g = T.dentro(goccia, .0016); T.colore(esa('#2C070C'), np.clip(g * .97, 0, 1)); alone = np.clip(1 - T.distanza_linea(goccia, True, .008) / .005, 0, 1) * (1 - g); T.colore(esa('#7D4A45'), alone * .55); T.H -= .0005 * g; T.H += .00035 * np.clip(1 - T.distanza_linea(goccia, True, .006) / .0016, 0, 1)
    for giro, sc in ((goccia, 1.), (np.c_[(goccia[:, 0] - fx - .005) * .62 + fx + .005, (goccia[:, 1] - fy) * .66 + fy + .012], .8)):
        Q, t, n = spezzata(np.r_[giro, giro[:1]], .0034)
        for i in range(len(Q)):
            A.buco(Q[i] + n[i] * .0011 * (1 if i % 2 else -1), .00085 * sc, .95)
    for q in ((.12, 1, .55), (.17, 1, .9), (.60, -1, .7), (.655, -1, .35)):                      # quattro punti rimasti attaccati, e due fili che pendono
        i = int(q[0] * 39); l = (sx if q[1] > 0 else dx)[i]; A.punto(l + [-.004 * q[1], -.001], l + [.007 * q[1], .0022], .0012, .0011, q[2])
    for p in (np.array([[fx + .021, fy + .042], [fx + .026, fy + .034], [fx + .024, fy + .022], [fx + .030, fy + .012]]), np.array([[fx - .017, fy + .070], [fx - .022, fy + .058], [fx - .017, fy + .047], [fx - .020, fy + .040]])):
        Q, t, n = spezzata(p, .0025); [A.punto(Q[i], Q[i + 1], .0006, .0009, .35) for i in range(len(Q) - 1)]
    # consumo: tre strisce dove la stoffa piega e l'angolo in basso a destra
    def manca(p):
        x, y = p[0] - cx, p[1] - y0; m = .06 + .85 * campana(x + .046 - .10 * y, 0, .009) * (y > .03) + .75 * campana(x - .060 + .06 * y, 0, .008) * (y < .19) + .9 * liscio(x, .045, .085) * liscio(y, .055, .0) + .5 * campana(y, .235, .010); return min(m, .95)
    cera = lambda p: .015 + .40 * campana(p[1] - y0, .040, .004) * (p[0] > cx)
    # cornice: fascia di punto pieno, poi un cordoncino dentro; davanzale a due gradini
    A.fascia(arco(.0070), .0125, .0029, manca, .30, .0013); A.catenella(arco(.0185), .0050, .0011, lambda p: .10 + .8 * manca(p))
    dv = lambda y, w: np.array([[cx - w, y], [cx + w, y]]); A.fascia(dv(y0 + .002, W / 2 + .012), .0105, .0029, manca, .30, .0013); A.fascia(dv(y0 - .0125, W / 2 + .004), .0060, .0029, manca, -.3, .0011, luce=(.1, .6))
    # il cero: corpo a punto pieno in tre strisce, colature, piattello, stoppino nero
    b0, b1 = y0 + .020, y0 + .104
    for a, lu in ((-.0072, (.36, .66)), (.0072, (.58, .92))): A.fascia(np.array([[cx + a, b0], [cx + a, b1]]), .0150, .0029, cera, .12, .0012, luce=lu)
    for a, l in ((-.0142, .034), (.0128, .056)): A.fascia(np.array([[cx + a, b1 + .002], [cx + a * 1.03, b1 - l]]), lambda u: (.0058 + .0036 * campana(u, .82, .16)) * np.sqrt(np.clip((1.06 - u) / .12, 0, 1)), .0025, None, .1, .0021, luce=(.85, 1.))
    A.fascia(np.array([[cx - .0155, b1 + .001], [cx - .006, b1 + .0030], [cx + .006, b1 + .0030], [cx + .0155, b1 + .001]]), .0050, .0026, None, .2, .0019, luce=(.85, 1.))
    A.fascia(np.array([[cx - .056, b0 + .009], [cx - .036, b0 - .001], [cx, b0 - .004], [cx + .036, b0 - .001], [cx + .056, b0 + .009]]), .0095, .0029, None, .3, .0014, luce=(.2, .8)); A.catenella(np.array([[cx + .0005, b1 + .001], [cx + .002, b1 + .013]]), .004, .0012, None, esa('#1A1412'))
    T.maschera('ottone', A.oro * .42); return A

def _bordi(p):
    """contorno esterno del pezzo in metri di cartamodello, diviso in lati"""
    c = p.caduta; return lambda s, t: c.carta(np.asarray(s, float), np.asarray(t, float))
def filo(T, linea, seme, tinta, passo=.0085, manca=.12, r=.0009):
    A = Ago(T, seme); Q, t, n = spezzata(linea, passo)
    for i in range(len(Q) - 1):
        if A.g.random() < manca: A.buco(Q[i]); continue
        A.punto(Q[i] + t[i] * .0007 + n[i] * A.g.normal(0, .0005), Q[i] + t[i] * passo * .62 + n[i] * A.g.normal(0, .0006), r, .0007, .5, np.asarray(tinta) * A.g.uniform(.75, 1.15))
def lembo(T, m, linea, verso, seme, tinta=(.42, .25, .20)):
    """un bordo lungo rifinito: ripiego in rilievo e punti a mano"""
    d = T.distanza_linea(linea, False, .03); T.H += (.0009 * np.clip((.0145 - d) / .0016, 0, 1)).astype(np.float32); T.H -= (.0007 * np.exp(-((d - .0158) / .0012) ** 2)).astype(np.float32); T.colore(esa('#8A5852'), np.clip(1 - d / .0035, 0, 1) * .45 * (.4 + .9 * rum(T, 40, 2, seme))); Q, t, n = spezzata(linea, .004); filo(T, Q + n * verso * .0112, seme, tinta)
def pieghe_fini(T, forza, seme):
    """grinze della lana: lunghe, morbide, nel verso della caduta"""
    a = rum(T, (30, 5), 3, seme); b = rum(T, (75, 16), 2, seme + 1); c = rum(T, (14, 60), 3, seme + 2); T.H += (forza * (.0032 * (a - .5) + .0011 * (b - .5) + .0010 * (c - .5))).astype(np.float32)
def macchie(T, y_alto, y_basso, seme):
    a, b = rum(T, 7, 4, seme), rum(T, 38, 3, seme + 3); v = liscio(T.Y, y_basso, y_alto); T.colore(esa('#7A3E3A'), np.clip(.55 + 1.1 * (a - .5) + .5 * (b - .5), 0, .85) * .75); T.colore(esa('#A9766B'), np.clip(v * (.66 + .8 * (a - .5) + .5 * (b - .5)), 0, .9) * .72); T.colore(esa('#2C1315'), np.clip(1.5 * (.42 - a) + .8 * (.45 - b), 0, 1) * .50)

def dipingi(pezzi):
    P = {p.nome: p for p in pezzi}; p = P['sto_manto_alto']; m = _bordi(p); T = tela.Tela(p, passo=.00045); tv = p.tv; pieghe_fini(T, 1.1, 11); macchie(T, .0, -.30, 21)
    s = np.linspace(0, 1, 40); lembo(T, m, m(s * 0 + 1 - .004, np.linspace(.01, tv, 40)), -1, 31); lembo(T, m, m(s * 0 + .005, np.linspace(.01, tv, 40)), 1, 32)
    c = m([.525], [.0])[0]; T.colore(esa('#95605A'), liscio(T.Y, -.34, -.02) * np.clip(.35 + 1.5 * (rum(T, 9, 3, 77) - .5), 0, 1) * .55); finestra(T, c[0], -tv + .084)
    # code
    for nome, seme in (('sto_coda_lunga', 41), ('sto_coda_corta', 51)):
        p = P[nome]; m = _bordi(p); T = tela.Tela(p, passo=.0006); pieghe_fini(T, 1.2, seme); y1 = T.Y.max(); y0 = T.Y.min(); macchie(T, y1, y1 - .55, seme + 1); a, b = p.caduta.s[0], p.caduta.s[-1]; H = p.hem; hm = m(H[:, 0], H[:, 1])
        lembo(T, m, m(np.full(40, a + .002), np.linspace(tv, H[0, 1] - .004, 40)), 1, seme + 5); lembo(T, m, m(np.full(40, b - .002), np.linspace(tv, H[-1, 1] - .004, 40)), -1, seme + 6)
        do = T.distanza_linea(hm, False, .06); r1, r2 = rum(T, 60, 3, seme + 7), rum(T, 14, 3, seme + 8); T.colore(esa('#9A6A60'), np.clip(1 - do / (.004 + .008 * r1), 0, 1) * .55); T.H -= (.0009 * np.clip(1 - do / .006, 0, 1) * r1).astype(np.float32)
        bagn = np.clip(1 - do / .06 + 1.2 * (r2 - .5), 0, 1) * liscio(T.Y, y0 + .30, y0 + .04); T.colore(esa('#1E1410'), bagn * .75); T.colore(esa('#4B3A2A'), np.clip((r1 - .5) * 3.2 + .1, 0, 1) * liscio(T.Y, y0 + .16, y0 + .02) * .75)
        if nome == 'sto_coda_corta':
            # il lato dei ceri: orlo bruciato, buchi con l'alone, gocce di cera cadute dalla spalla
            q = np.clip(1 - do / (.010 + .024 * r2), 0, 1) * liscio(T.X, T.X.min() + .05, T.X.min() + .14); T.colore(esa('#2A1610'), np.clip(1 - do / (.026 + .03 * r2), 0, 1) * .75 * liscio(T.X, T.X.min() + .02, T.X.min() + .12)); T.colore(esa('#0D0908'), np.clip(q * 1.7, 0, 1) * .95)
            for bu in p.buchi:
                c = m([bu[0]], [bu[1]])[0]; d = np.hypot(T.X - c[0], T.Y - c[1]); T.colore(esa('#33190F'), np.clip(1 - (d - bu[2]) / (.012 + .02 * r1), 0, 1) * .85); T.colore(esa('#0B0807'), np.clip(1 - (d - bu[2]) / (.003 + .006 * r1), 0, 1) * .97)
            g = np.random.default_rng(7); xs, ys = T.X.min() + .02, T.X.max() - .02
            for i in range(5):
                x, y, r = g.uniform(xs + .04, ys), g.uniform(y1 - .34, y1 - .12), g.uniform(.0030, .0062); l = g.uniform(.0, .013); d = np.hypot(T.X - x, T.Y - np.clip(T.Y, y - l, y)) / r; k = np.sqrt(np.clip(1 - d * d, 0, 1)); T.H += (.0016 * k).astype(np.float32); T.maschera('cera', np.clip((1.05 - d) / .2, 0, 1))
        for (c0, t0, r_) in p.buchi:
            if nome == 'sto_coda_lunga': c = m([c0], [t0])[0]; d = np.hypot(T.X - c[0], T.Y - c[1]); T.colore(esa('#9A6A60'), np.clip(1 - (d - r_) / .004, 0, 1) * .6)
    # colletto
    p = P['sto_colletto']; T = tela.Tela(p, passo=.0005); a, b = rum(T, 16, 3, 61), rum(T, 60, 2, 62); T.colore(esa('#94625A'), np.clip(.55 + 1.2 * (a - .5) + .5 * (b - .5), 0, .85) * .75); T.H += (.0016 * (a - .5) + .0006 * (b - .5)).astype(np.float32); x0, x1 = T.X.min() + .008, T.X.max() - .008; yb = T.Y.min() + .006; lin = np.stack([np.linspace(x0, x1, 30), np.full(30, yb)], 1); u_ = P['sto_colletto'].metri[0]; o_ = np.argsort(u_[:, 0]); d_ = np.interp(T.X[0], u_[o_, 0], u_[o_, 1]); T.H += (.0008 * np.clip((.0125 - (T.Y - d_)) / .0015, 0, 1)).astype(np.float32); T.colore(esa('#9A6A60'), np.clip(1 - (T.Y - d_) / .004, 0, 1) * .5); filo(T, np.stack([u_[o_, 0], u_[o_, 1] + .0095], 1)[1:-1], 63, (.36, .21, .17))
    # borchie: battute a martello, un giro di fiammelle incise
    for n in ('sto_borchia_grande', 'sto_borchia_piccola'): T = tela.Tela(P[n], passo=.0003); T.H += (.0003 * (rum(T, 160, 2, 71, 2) - .5)).astype(np.float32)
    # gonnella
    for k in range(4):
        p = P[f'sto_gonna{k}']; m = _bordi(p); T = tela.Tela(p, passo=.0007); pieghe_fini(T, 1.7, 80 + k); a, b = rum(T, 8, 4, 85 + k), rum(T, 50, 3, 90 + k); y0 = T.Y.min(); T.colore(esa('#5C5148'), np.clip(1.4 * (a - .42) + .5 * (b - .5), 0, .8) * .5); H = p.hem; hm = m(H[:, 0], H[:, 1]); do = T.distanza_linea(hm, False, .06)
        T.colore(esa('#75685A'), np.clip(1 - do / (.005 + .010 * b), 0, 1) * .6); T.colore(esa('#54483B'), liscio(T.Y, y0 + .16, y0 + .01) * np.clip(.3 + 2.2 * (b - .45), 0, 1) * .75); fr = np.clip(1 - do / .016, 0, 1) * (np.sin(T.X * 2 * np.pi / .0032 + 5 * b) > .1); T.colore(esa('#141110'), fr * .55); T.H -= (.0010 * fr).astype(np.float32)
        q = np.linspace(.01, H[:, 1].min() - .02, 30); lembo(T, m, m(q * 0 + .006, q), 1, 95 + k, (.36, .31, .26)); lembo(T, m, m(q * 0 + .994, q), -1, 99 + k, (.36, .31, .26))
        if k == 0:                                                              # la toppa
            c = m([.42], [.325])[0]; an = .16; R = np.array([[np.cos(an), -np.sin(an)], [np.sin(an), np.cos(an)]]); q = np.array([[-.045, -.034], [-.015, -.037], [.043, -.033], [.046, .005], [.042, .036], [-.004, .034], [-.044, .037], [-.047, .002]]) @ R.T + c; M_ = T.dentro(q, .0006); T.colore(esa('#6B5A48'), M_ * .85); T.colore(esa('#3E342B'), M_ * np.clip(2 * (b - .5), 0, 1) * .6); T.H += (.0013 * M_).astype(np.float32); A = Ago(T, 5); Q, t, n = spezzata(np.r_[q, q[:1]], .0085); [A.punto(Q[i] - n[i] * .0045, Q[i] + n[i] * .0045 + t[i] * .0015, .0010, .0024, .5, (.62, .53, .40)) for i in range(len(Q)) if i not in (11, 12, 27)]
