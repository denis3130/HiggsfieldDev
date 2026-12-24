# pezzi.py: gli elementi dell'arena (pilastri, archi, statue, ceri, lanterna, cancello...), ognuno in coordinate proprie
import numpy as np
from forme import *

OR = np.array([1., 0, 0]); SU = np.array([0, 1., 0]); AV = np.array([0, 0, 1.])
# profili: a = verso fuori dal vano, b = verso chi guarda
P_FINESTRA = [(.50, -.03), (.50, .06), (.40, .15), (.29, .09), (.25, .01), (.19, -.05), (.12, -.02), (.05, -.12), (.09, -.19), (.0, -.32), (.0, -1.12)]
P_NICCHIA = [(.34, -.03), (.33, .05), (.25, .09), (.18, .01), (.12, -.04), (.07, -.02), (.03, -.09), (.0, -.20), (.0, -.52)]
_m = [(.42, -.03), (.42, .06), (.33, .11), (.24, .0), (.16, -.05), (.10, -.02), (.05, -.10), (.09, -.18), (.0, -.27)]
P_ARCATA = _m + [(a, -.80 - b) for a, b in _m[::-1]]
P_CORNICE = [(-.10, -.02), (-.09, .05), (-.02, .09), (.03, .15), (.07, .16), (.08, .11), (.13, -.02)]      # a = in alto, b = sporgenza
P_ZOCCOLO = [(-.5, .13), (.0, .13), (.05, .11), (.08, .05), (.12, .035), (.17, -.02)]
P_COSTOLA = [(-.02, -.13), (.10, -.13), (.14, -.05), (.21, .0), (.14, .05), (.10, .13), (-.02, .13)]
P_TRAFORO = [(.075, -.03), (.070, .04), (.022, .10), (-.022, .10), (-.070, .04), (-.075, -.03), (.075, -.03)]

def sezione(n, scala=1.):
    """fascio: nucleo, quattro colonne grandi sugli assi, quattro sottili sulle diagonali"""
    th = np.linspace(0, 2 * np.pi, n, endpoint=False); r = np.full(n, .345)
    for a, d, q in [(k * np.pi / 2, .335, .135) for k in range(4)] + [((k + .5) * np.pi / 2, .365, .082) for k in range(4)]:
        c = np.cos(th - a) * d; s = np.sin(th - a) * d; dd = q * q - s * s; r = np.where((dd > 0) & (c > 0), np.maximum(r, c + np.sqrt(np.maximum(dd, 0))), r)
    return th, r * scala

H_CAP = 3.10                                                                                        # quota del piano d'imposta delle arcate
def pilastro(G, seme, n=40, rotto=None):
    """pilastro a fascio: plinto ottagono, base attica, rocchi, capitello a foglie, abaco. rotto = quota della frattura"""
    R = Rete(); th, r = sezione(n); O = lambda y, ro, g=0: (y, 0, 1, ro, g, 0)
    S = [O(-.06, .64), O(.20, .64), O(.23, .615), O(.25, .585, 1), O(.27, .60), O(.33, .60), (.37, .115, .55, .585, 0, 0), (.41, .055, .1, .55, 1, 0), (.44, .075, 0, .5, 0, 0), (.48, .07, 0, .5, 0, 0), (.52, .012, 0, .5, 0, 0)]
    y, k = .52, 1
    while y < 2.30: h = min(G.uniform(.55, .80), 2.44 - y); h = h if 2.44 - y - h > .25 else 2.44 - y; S += [(y + .012, 0, 0, .5, 0, k), (y + h - .014, 0, 0, .5, 0, k), (y + h, 0, 0, .5, 1, k)]; y += h; k += 1
    S += [(2.455, .03, 0, .5, 0, k), (2.49, .035, 0, .5, 0, k), (2.515, .0, 0, .5, 1, k), (2.62, .01, 0, .5, 0, k), (2.76, .045, .15, .56, 0, k), (2.88, .10, .45, .60, 0, k), (2.90, .10, .5, .60, 1, k), O(2.925, .62), O(2.96, .655), O(3.02, .665), O(3.05, .64), O(3.10, .64)]
    tg = None
    if rotto: S = [q for q in S if q[0] < rotto + .35]; tg = lambda t: rotto + .22 * np.sin(t + seme) + (rumore(np.c_[np.sin(t) * .5, np.cos(t) * .5, t * 0], 3, 3, seme) - .5) * .7
    giro(R, G, S, th, r, seme, .005, .035, taglio=tg)
    if not rotto:
        f = foglia(); [R.unisci(f, mat((0, 2.50, 0), a) @ mat((0, 0, d), G.normal(0, .06), G.normal(0, .05), 0, G.uniform(.92, 1.08))) for a, d in [(q * np.pi / 4, .43 if q % 2 == 0 else .40) for q in range(8)] if G.random() > .12]
        c = np.array([[0, 3.1, 0]]); a = np.linspace(0, 2 * np.pi, 9)[:-1] + np.pi / 8; V = np.r_[np.c_[np.sin(a) * .69, np.full(8, 3.1), np.cos(a) * .69], c]; metti_libera(R, V, [[i, (i + 1) % 8, 8] for i in range(8)])
    return R
def foglia():
    """foglia a uncino del capitello: sale lungo la campana e si arriccia in fuori"""
    R = Rete(); y = np.array([0, .14, .27, .35, .345, .295]); z = np.array([-.03, .02, .08, .16, .215, .205]); l = np.array([.035, .07, .075, .062, .055, .028]); s = np.array([.02, .027, .03, .036, .045, .028]); a = np.linspace(0, 2 * np.pi, 7); P = []
    T = norma(np.gradient(np.c_[y, z], axis=0))
    for i in range(6): P.append(np.c_[np.cos(a) * l[i], y[i] - T[i, 1] * np.sin(a) * s[i] * (1 + .5 * np.cos(2 * a)), z[i] + T[i, 0] * np.sin(a) * s[i] * (1 + .5 * np.cos(2 * a))])
    V = np.concatenate(P); F = griglia(6, 7); N = normali(V, F)
    if ((V - V.reshape(6, 7, 3)[:, :-1].mean(1).repeat(7, 0)) * N).sum() < 0: F = F[:, ::-1]
    R.metti(V, F, None, np.c_[V[:, 0], V[:, 1]] * UV * 1.5, (.9, 0, .56, .5)); return R

def costola(R, G, base, verso, raggio, archi, tono=0., seme=0):
    """nervatura di volta crollata: parte dal capitello e si ferma spezzata dopo `archi` radianti"""
    v = np.array([np.sin(verso), 0, np.cos(verso)]); u = np.linspace(0, archi, max(4, int(archi * raggio / .16))); P = np.asarray(base, float) + (raggio - raggio * np.cos(u))[:, None] * v + (raggio * np.sin(u))[:, None] * SU; f = np.cos(u)[:, None] * v - np.sin(u)[:, None] * SU
    corri(R, G, P, f, np.cross(SU, v), P_COSTOLA, concio=.44, tono=tono, rotto=(0, .22), seme=seme, morsi=.03)

def contrafforte(R, G, x, z, w, d, alto, verso=1, tono=0):
    """pilastro di muro a conci interi, con due riseghe spioventi"""
    y = 0.; sc = [(alto * .42, 1.), (alto * .78, .72), (alto, .46)]; j = 0
    while y < alto - .02:
        k = next(q for h, q in sc if y < h - .01); h = min(G.uniform(.36, .52), max(.2, next(H for H, q in sc if y < H - .01) - y)); dd = d * k; blocco(R, G, (x + G.normal(0, .008), y + h / 2, z + verso * dd / 2), (w / 2 + G.normal(0, .012), h / 2 - .002, dd / 2 + .04), None, .030, (1, 0, np.clip(.5 + tono + G.normal(0, .12), 0, 1), np.clip(.5 + G.normal(0, .15), 0, 1)), amp=.011); y += h; j += 1

# ---------------------------------------------------------------- sculture
def _piangente(P, erosione=.010):
    """figura incappucciata che regge un cero spento: niente volto, solo il cavo del cappuccio"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; r = np.interp(y, [0, .35, 1.0, 1.35, 1.7, 1.9], [.40, .345, .27, .265, .29, .20]); a = np.hypot(x / 1.12, (z + .02 - .05 * np.clip(1 - y, 0, 1)) / .92); d = np.maximum((a - r) * .82, np.maximum(-y, y - 1.92))
    d = unione(d, ellisse(P, (0, 1.72, -.01), (.40, .20, .235)), .10)
    for s in (-1, 1):
        d = unione(d, capsula(P, (s * .345, 1.70, 0), (s * .37, 1.33, .07), .105, .115), .07); d = unione(d, capsula(P, (s * .37, 1.33, .07), (s * .085, 1.37, .33), .112, .098), .06); d = unione(d, ellisse(P, (s * .215, 1.17, .235), (.085, .235, .095)), .07)
    # pieghe: rumore stirato in verticale, più fondo verso terra
    q = np.c_[x * 1.0, y * .13 + .15 * np.abs(x), z]; n = np.abs(2 * rumore(q, 8.5, 2, 3) - 1); m = np.abs(2 * rumore(q, 17, 2, 8) - 1); pg = np.interp(y, [0, 1.0, 1.55, 1.75, 2.2], [1, .75, .55, .25, .1]); th = np.arctan2(x, z) + .22 * np.sin(y * 2.3 + x * 4); on = np.abs(np.sin(th * 6.5 + .9 * np.sin(th * 2 + y * .8))) ** .75; d = d + (.040 * (n - .32) + .012 * (m - .3)) * pg + .062 * (.62 - on) * pg * liscio(a, .10, .2) * (y < 1.62)
    c = ellisse(P, (0, 2.01, .03), (.158, .205, .185)); c = unione(c, ellisse(P, (0, 2.12, -.07), (.10, .13, .15)), .08); c = unione(c, ellisse(P, (0, 1.86, .0), (.21, .10, .19)), .07); c = c + .012 * (np.abs(2 * rumore(np.c_[x * 1.2, (y - z) * .5, z * .4], 15, 2, 5) - 1) - .3); d = unione(d, c, .05)
    d = meno(d, ellisse(P + 0, (0, 1.985, .175), (.098, .145, .125)), .025)
    # mani giunte sul cero
    for s in (-1, 1):
        for k in range(4): d = unione(d, capsula(P, (s * .062, 1.335 + k * .030, .375), (s * -.012, 1.335 + k * .030, .452), .0175), .010)
        d = unione(d, ellisse(P, (s * .055, 1.385, .37), (.035, .068, .062)), .02)
    d = unione(d, capsula(P, (0, 1.12, .405), (.004, 1.86, .400), .034), .006); d = unione(d, capsula(P, (.03, 1.80, .42), (.033, 1.62, .425), .011), .012)
    return d + erosione * (rumore(P, 7, 4, 11) - .5) * 1.6 + .03 * liscio(rumore(P, 3.4, 2, 19), .66, .76)
def statua(tri, taglio=None, sopra=False):
    f = lambda P: (_piangente(P) if taglio is None else np.maximum(_piangente(P), (1 if not sopra else -1) * (P[:, 1] - taglio - .25 * P[:, 0] - .16 * (rumore(P, 4, 3, 21) - .5) * 2) * .9))
    a, b = (-.56, -.03, -.48), (.56, 2.30, .56)
    if taglio is not None: a, b = ((-.56, taglio - .35, -.48), b) if sopra else (a, (.56, taglio + .35, .56))
    return scolpisci(f, a, b, .0135, tri, (1, 0, .66, .42), 1.5)
def piedistallo(G, seme, ro=.62, alto=.85, n=24):
    R = Rete(); th = np.linspace(0, 2 * np.pi, n, endpoint=False); O = lambda y, r, g=0, k=0: (y, 0, 1, r, g, k); a = alto
    giro(R, G, [O(-.05, ro), O(.16, ro), O(.19, ro - .03), O(.22, ro - .10), O(.24, ro - .10, 1), O(.26, ro - .11, 0, 1), O(a - .22, ro - .11, 0, 1), O(a - .20, ro - .11, 1, 1), O(a - .17, ro - .08, 0, 2), O(a - .13, ro - .02, 0, 2), O(a - .10, ro + .01, 0, 2), O(a - .02, ro + .01, 0, 2), O(a, ro - .02, 0, 2), (a, 0, 1, .02, 0, 2)], th, np.full(n, .5), seme, .005, .03); return R

def masso(seme, tri):
    G = np.random.default_rng(seme); d = [(norma(G.normal(0, 1, (1, 3)))[0], G.uniform(.55, .82)) for _ in range(7)]
    def f(P):
        q = scatola(P, (0, 0, 0), (.95, .62, .78), .12)
        for n, s in d: q = np.maximum(q, P @ n - s)
        return q + .16 * (rumore(P, 1.7, 3, seme) - .5) + .05 * (rumore(P, 6, 2, seme + 1) - .5)
    return scolpisci(f, (-1.1, -.9, -1), (1.1, .9, 1), .045, tri, (1, 0, .6, .5), UV)
def lapide(seme, tri, w=.31, h=1.05, croce=True):
    G = np.random.default_rng(seme)
    def f(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; s = h - w * 1.15; R0 = w * 1.35; ar = np.where(y > s, np.hypot(x + R0 - w, y - s) - R0, x - w); q = np.maximum(np.maximum(ar, -y - .1), np.abs(z) - .072) ; bo = np.maximum(ar + .055, np.abs(z - .075) - .022); d = meno(q, bo, .008)
        if croce: rr = np.hypot(P[:, 0], y - s * .98); cr = np.minimum(np.maximum(x - .030, np.abs(y - s * .72) - s * .52), np.maximum(np.abs(y - s * .98) - .030, x - .17)); cr = np.minimum(cr, np.abs(rr - .115) - .018); d = np.minimum(d, np.maximum(cr, np.abs(z - .05) - .020))
        else:
            for k in range(6): d = np.maximum(d, -np.maximum(np.maximum(x - .16 + .03 * (k % 3), np.abs(y - s * .85 + k * .075) - .011), np.abs(z - .052) - .012))
        return d + .020 * (rumore(P, 9, 3, seme) - .5) + .10 * liscio(rumore(P, 2.6, 2, seme + 4), .60, .74)
    return scolpisci(f, (-w - .05, -.12, -.12), (w + .05, h + .08, .12), .011, tri, (1, .1, .55, .45))
def sarcofago(tri):
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; d = scatola(P, (0, .13, 0), (1.12, .13, .46), .02); d = unione(d, scatola(P, (0, .46, 0), (1.03, .30, .385), .015), .015); d = unione(d, scatola(P, (0, .775, 0), (1.09, .035, .44), .015), .01); u = np.mod(x + .19, .38) - .19; a = np.maximum(np.where(y > .50, np.hypot(np.abs(u) + .10, y - .50) - .235, np.abs(u) - .135), .30 - y); n = np.maximum(a, .335 - np.abs(z)); n = np.maximum(n, np.abs(x) - .95); d = meno(d, n, .008); d = meno(d, scatola(P, (0, .78, 0), (.90, .45, .27), .02), .01)
        return d + .014 * (rumore(P, 7, 3, 4) - .5) + .07 * liscio(rumore(P, 2.3, 2, 6), .64, .78)
    return scolpisci(f, (-1.2, -.05, -.54), (1.2, .88, .54), .017, tri, (1, .05, .58, .45))
def coperchio(tri):
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; d = np.maximum(scatola(P, (0, .10, 0), (1.12, .10, .47), .015), (y - .20 + .16 * np.maximum(np.abs(z) - .16, 0) * 2.2)); c = np.minimum(np.maximum(np.abs(z) - .035, np.abs(x) - .80), np.maximum(np.abs(x - .38) - .035, np.abs(z) - .20)); d = unione(d, np.maximum(c, np.abs(y - .20) - .03), .012); return d + .012 * (rumore(P, 7, 3, 14) - .5) + .05 * liscio(rumore(P, 2.4, 2, 16), .66, .78)
    return scolpisci(f, (-1.2, -.03, -.54), (1.2, .28, .54), .017, tri, (1, .1, .66, .45))

def ceri(seme, tri, n=7, larga=.26, alti=(.08, .36)):
    """mucchio di ceri consumati saldati dalla loro cera: colature, crateri, stoppini neri"""
    G = np.random.default_rng(seme); K = []
    for _ in range(400):
        p = G.normal(0, .5, 2) * [larga, larga * .62]; r = G.uniform(.024, .044)
        if len(K) < n and np.hypot(p[0] / larga, p[1] / larga / .7) < 1 and all(np.hypot(*(p - k[0])) > r + k[1] - .008 for k in K): K.append((p, r, G.uniform(*alti) * (1.1 - .6 * np.hypot(*p) / larga), G.uniform(0, 7, 5)))
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; d = np.full(len(P), 9.)
        for p, r, h, a in K:
            q = np.hypot(x - p[0], z - p[1]); c = np.maximum(q - r * (1 + .10 * (rumore(P + p[0], 40, 2, seme) - .5) * 2), np.maximum(y - h, -y - .01)); c = meno(c, ellisse(P, (p[0], h + .006, p[1]), (r * .72, .017, r * .72)), .004); d = unione(d, c, .010)
            for k, t in enumerate(a[:3]): u = p + np.array([np.cos(t), np.sin(t)]) * r; l = h * (.35 + .6 * (np.sin(t * 9) * .5 + .5)); d = unione(d, capsula(P, (u[0], h - .008, u[1]), (u[0], h - l, u[1]), .0065, .010), .010)
            d = unione(d, ellisse(P, (p[0], 0, p[1]), (r * 2.1, .024, r * 1.9)), .02)
        return np.maximum(d + .004 * (rumore(P, 25, 2, seme + 3) - .5), -y)
    R = scolpisci(f, (-larga - .12, -.004, -larga * .7 - .12), (larga + .12, alti[1] * 1.12 + .03, larga * .7 + .12), .0058, tri, (1, 0, .55, .5), 1.)
    for p, r, h, a in K: tubo(R, [(p[0], h - .012, p[1]), (p[0] + .002, h + .008, p[1]), (p[0] + .008 * np.cos(a[0]), h + .018, p[1] + .006)], .0026, 3, (1, 0, 0, 0))
    return R

# ---------------------------------------------------------------- ferro
def punta(R, p, s=1., C=(1, 0, .5, .5)):
    y = np.array([-.03, 0, .012, .03, .055, .10, .20]) * s; r = np.array([.012, .024, .024, .012, .030, .024, .002]) * s; tubo(R, np.c_[np.zeros(7), y, np.zeros(7)] + np.asarray(p, float), r, 6, C, 3, 0, .55)
def cancello(luce, imposta, freccia, G):
    """due ante di barre a sezione quadra ritorta, traverse, volute e punte; larghe quanto il vano, chiuse da una catena"""
    R = Rete(); a = luce / 2 - .03; r = (a * a + freccia ** 2) / (2 * a); top = lambda x: imposta + np.sqrt(max(0, r * r - (abs(x) - a + r) ** 2)) - .10
    for s in (-1, 1):
        for x in (s * .03, s * (a - .02)): tubo(R, [(x, .06, 0), (x, top(x) - (.12 if abs(x) > .5 else .25), 0)], .024, 6)
        for y in (.16, 1.02, 1.16, 2.05): tubo(R, [(s * .03, y, 0), (s * (a - .02), y, 0)], .017, 4)
        n = 9
        for i in range(1, n):
            x = s * (.03 + (a - .05) * i / n); storto = G.normal(0, .010); h = top(x) - G.uniform(.18, .30); q = np.linspace(.10, h, 6); st = [0, 0] if G.random() > .14 else [G.uniform(-.05, .05), G.uniform(-.09, .09)]
            tubo(R, np.c_[x + storto * np.sin(q * 3) + st[0] * np.exp(-((q - 1.6) / .4) ** 2), q, st[1] * np.exp(-((q - 1.6) / .4) ** 2)], .0115, 4, torsione=.9 if i % 2 else 0); punta(R, (x, h, 0), .85 if i % 2 else 1.05)
            if i < n - 1 and i % 2: t = np.linspace(0, 4.6, 8); rr = .012 + .0105 * t; [tubo(R, np.c_[x + (a / n) * .55 * k + rr * np.cos(t) * k, 1.45 + w * (.10 - rr * np.sin(t)), np.zeros(8)], .0068, 3) for k in (-1, 1) for w in (-1, 1)]
    for k in range(9): t = np.linspace(0, 2 * np.pi, 7); q = k / 8; c = np.array([(q - .5) * .30, 1.10 - .16 * np.sin(np.pi * q), .045]); u = np.array([.024, .010 * np.cos(k), 0]); w = np.array([0, .4, 1.]) * .016 if k % 2 else np.array([0, 1., .2]) * .016; tubo(R, c + np.cos(t)[:, None] * u + np.sin(t)[:, None] * w, .0052, 4)
    return R
def lanterna():
    """pastorale di ferro piantato nella pietra; dal riccio pende una piccola cappella esagonale di ferro e vetro. Restituisce (asta, corpo, vetro): corpo e vetro hanno l'origine nel gancio"""
    A = Rete(); t = np.linspace(0, 1, 9); fusto = np.c_[.015 * np.sin(t * 3), t * 2.05, np.zeros(9)]; a = np.linspace(np.pi, -np.pi * 1.35, 22); ra = np.linspace(.27, .055, 22); ric = np.c_[.27 + ra * np.cos(a), 2.05 + ra * np.sin(a) * 1.12, np.zeros(22)]; P = np.r_[fusto, ric[1:]]; tubo(A, P, np.r_[np.linspace(.026, .020, 9), np.linspace(.020, .010, 21)], 8)
    for y, r in ((.42, .038), (1.18, .034), (1.23, .034), (1.95, .036)): tubo(A, [(0, y - .022, 0), (0, y - .012, 0), (0, y + .012, 0), (0, y + .022, 0)], [.022, r, r, .022], 8)
    for k in range(5): q = a[3 + k * 3]; rr = ra[3 + k * 3]; c = np.array([.27 + rr * np.cos(q), 2.05 + rr * np.sin(q) * 1.12, 0]); d = np.array([np.cos(q), np.sin(q), 0]); e = np.array([-d[1], d[0], 0]); u = np.linspace(0, 1, 5)[:, None]; tubo(A, c + d * u * .075 + e * .035 * np.sin(u * 2.4), [.012, .014, .012, .016, .006], 5)       # foglie a uncino sul riccio
    tubo(A, [(0, 1.62, 0), (.10, 1.72, 0), (.20, 1.80, .0), (.27, 1.79, 0)], [.010, .009, .008, .008], 6)
    gan = np.array([.27 + .0, 1.79, 0]); C = Rete(); V = Rete()
    for k in range(3): q = np.linspace(0, 2 * np.pi, 9); c = np.array([0, -.028 - k * .044, 0]); u = (OR if k % 2 else AV) * .013; tubo(C, c + np.cos(q)[:, None] * u + np.sin(q)[:, None] * SU * .027, .0048, 5)
    y1, y0, r = -.36, -.76, .135; an = np.arange(6) * np.pi / 3; E = lambda y, q: np.c_[np.sin(np.r_[an, 0]) * q, np.full(7, y), np.cos(np.r_[an, 0]) * q]
    for y, q, s in ((y1, r, .011), (y0, r, .013), (y0 - .035, r * .86, .009), (y1 + .012, r * 1.16, .008)): tubo(C, E(y, q), s, 5)
    for k, q in enumerate(an):
        d = np.array([np.sin(q), 0, np.cos(q)]); tubo(C, [d * r + SU * y for y in (y0 - .02, y0 + .13, y0 + .27, y1 + .02)], [.011, .009, .009, .011], 5); punta(C, d * r * 1.16 + SU * (y1 + .02), .42); tubo(C, [d * r + SU * y0, d * r * .8 + SU * (y0 - .06), d * r * .30 + SU * (y0 - .10), SU * (y0 - .13)], [.009, .008, .007, .006], 5)
        q2 = q + np.pi / 3; d2 = np.array([np.sin(q2), 0, np.cos(q2)]); A2, N2 = arco_acuto(1, .55, .42, 5); w = (A2[:, 0] + .5)[:, None]; pan = d * r * (1 - w) + d2 * r * w + SU * (y0 + (A2[:, 1] * .40 + .005))[:, None]; tubo(C, pan, .0055, 4)
        hh = y0 + .14; tubo(C, [d * r + SU * hh, d2 * r + SU * hh], .0045, 4)
        cu = np.array([[1.16, 0], [.80, .055], [.50, .12], [.26, .20], [.06, .27]]); cq = [d * r * u + SU * (y1 + .012 + v) for u, v in cu]; tubo(C, cq, [.009, .008, .008, .007, .006], 5); [tubo(C, [cq[i], cq[i] + d * .022 + SU * .012, cq[i] + d * .026 + SU * .030], [.006, .008, .004], 4) for i in (1, 2, 3)]
        t0 = [d * r * u * .985 + SU * (y1 + .010 + v) for u, v in cu]; t1 = [d2 * r * u * .985 + SU * (y1 + .010 + v) for u, v in cu]; W = np.array(t0 + t1); f = griglia(2, 5); f = np.r_[f, f[:, ::-1] + 10]; metti_libera(C, np.r_[W, W], f, None, (.8, 0, .4, .6), k=3.)                  # tetto di lamiera
        g = np.array([d * r * .97 + SU * (y0 + .01), d2 * r * .97 + SU * (y0 + .01), d2 * r * .97 + SU * (y1 - .005), d * r * .97 + SU * (y1 - .005)]); n = norma((d + d2)[None])[0]; V.metti(g, [[0, 1, 2], [0, 2, 3]], np.tile(n, (4, 1)), [[k, 0], [k + 1, 0], [k + 1, 1], [k, 1]])
    tubo(C, [SU * (y1 + .26), SU * (y1 + .30), SU * (y1 + .33), SU * (y1 + .345)], [.012, .022, .012, .008], 6); pf = E(y0 + .002, r)[:-1]; metti_libera(C, np.r_[pf, pf, [[0, y0 + .002, 0]]], [[i, (i + 1) % 6, 12] for i in range(6)] + [[(i + 1) % 6 + 6, i + 6, 12] for i in range(6)], k=3.)
    return A, C, V, gan, (y0, y1)
