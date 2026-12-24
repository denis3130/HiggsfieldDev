# arena.py: mette insieme il chiostro, cuoce ombre morbide e sporco, scrive assets/arena/arena[_bassa].json e maschera.webp
# uso: python arena.py [alta|bassa]     (x = est, z = sud, metri; il finestrone è a nord, z = -10.4)
import sys, os, json, base64, numpy as np, numba as nb, cv2
from forme import *; from pezzi import *
BASSA = 'bassa' in sys.argv; G = np.random.default_rng(1207); USCITA = os.path.join(QUI, '..', '..', 'assets', 'arena'); q = lambda a, b: b if BASSA else a
Z = {}                                                                 # zone: nome -> (materiale, Rete)
def zona(n, m='pietra'): return Z.setdefault(n, (m, Rete()))[1]
cerchi, segmenti = [], []                                              # collisioni: [x, z, raggio, altezza] e [x0, z0, x1, z1, mezzo spessore, altezza]
XM, ZM = 13.2, 10.4; PX, PZ = 7.4, (-7.2, -2.2, 2.8, 7.8)
FN = ((-XM, 0, -ZM), (1, 0, 0), (0, 1, 0), (0, 0, 1)); FS = ((XM, 0, ZM), (-1, 0, 0), (0, 1, 0), (0, 0, -1)); FO = ((-XM, 0, ZM), (0, 0, -1), (0, 1, 0), (1, 0, 0)); FE = ((XM, 0, -ZM), (0, 0, 1), (0, 1, 0), (-1, 0, 0))
def quota(px, py, n=.35, seme=0): r = np.random.default_rng(seme); f = r.normal(0, n, 400); return lambda x: np.interp(x, px, py) + f[int(x * 1.7) % 400]
def arco(R, fr, xc, luce, imposta, freccia, prof, y0=0., tratto=None, n=22, **k):
    """mostra di un vano ad arco acuto; tratto = (da, a) frazioni della linea se ne resta solo un pezzo"""
    P, N = arco_acuto(luce, imposta, freccia, n, y0)
    if tratto: a, b = (int(t * (len(P) - 1)) for t in tratto); P, N = P[a:b + 1], N[a:b + 1]
    corri(R, G, su(fr, P + [xc, 0]), dir2(fr, N), np.array(fr[3], float), prof, **k)
def corso(R, fr, x0, x1, y, prof, z=0., **k): x = np.arange(x0, x1 + .01, .3); x[-1] = x1; corri(R, G, su(fr, np.c_[x, np.full(len(x), y)], z), np.tile(np.array(fr[1 + 1], float), (len(x), 1)), np.array(fr[3], float), prof, **k)
def spezza(fr, buchi, x0, x1, y): 
    """tratti di cornice liberi dai vani alla quota y"""
    t = [(x0, x1)]
    for b in buchi:
        i = b(y)
        if i: t = [s for a, c in t for s in ((a, min(c, i[0])), (max(a, i[1]), c)) if s[1] - s[0] > .3]
    return t

# ================================================================ muro nord: finestrone e nicchie
R = zona('nord'); C = XM; luce, imp, fre, dav = 5.6, 4.9, 4.4, 1.95
cimaN = quota([0, 2, 3.4, 5.5, 7.2, 8.4, 9.6, 11, 13.2, 15.4, 17, 18.4, 20.2, 22, 24, 26.4], [4.6, 5.6, 7.0, 6.2, 8.4, 10.6, 11.0, 11.3, 11.5, 11.2, 10.4, 8.4, 7.9, 6.4, 7.0, 5.2], .28, 3)
nic = [(C - 5.05, 1.9, 3.1, 1.5), (C + 5.05, 1.9, 3.1, 1.5)]; lan = [(C - 10.2, 1.25, 4.0, 1.4), (C + 10.2, 1.25, 4.0, 1.4)]
buchi = [vuoto_acuto(C, luce + .3, imp, fre + .15, dav)] + [vuoto_acuto(x, w + .2, i, f + .1, .75) for x, w, i, f in nic] + [vuoto_acuto(x, w + .25, i, f + .12, 2.2) for x, w, i, f in lan]
muro(R, G, FN, 2 * XM, 11.7, 1.1, buchi, cimaN, q(1.5, 0), retro=False, muschio=.05)
arco(R, FN, C, luce, imp, fre, P_FINESTRA, dav, n=26, concio=.46, tono=.10, seme=1)
corso(R, FN, C - luce / 2 - .45, C + luce / 2 + .45, dav, [(-.16, -.02), (-.15, .16), (-.10, .20), (-.02, .20), (.02, .14), (.10, -.2), (.16, -.6), (.2, -1.1)], tono=.08, seme=2)
for x, w, i, f in nic:
    arco(R, FN, x, w, i, f, P_NICCHIA, .75, n=12, concio=.36, tono=.06, seme=3); muro(R, G, ((-XM + x - w / 2 - .15, .7, -ZM - .52), *FN[1:]), w + .3, 4.2, .2, (), None, 0, retro=False, tono=-.12); corso(R, FN, x - w / 2 - .3, x + w / 2 + .3, .74, [(-.16, -.02), (-.14, .10), (-.04, .13), (.02, .10), (.03, -.6)], tono=.05, seme=5)
for x, w, i, f in lan: arco(R, FN, x, w, i, f, P_NICCHIA[:-1] + [(0, -1.1)], 2.2, n=12, concio=.36, tono=.05, seme=6); corso(R, FN, x - w / 2 - .25, x + w / 2 + .25, 2.2, [(-.14, -.02), (-.12, .09), (-.03, .12), (.04, .05), (.2, -1.1)], seme=7)
for a, b in spezza(FN, buchi[:3] + [lambda y: (C - PX - .5, C - PX + .5), lambda y: (C + PX - .5, C + PX + .5)], 0, 2 * XM, 1.0): corso(R, FN, a, b, .62, P_ZOCCOLO, tono=-.04, muschio=.2, seme=8)
for a, b in [(3.2, 5.4), (6.4, 9.9), (16.5, 20.0), (21.2, 24.4)]: corso(R, FN, a, b, 5.05, P_CORNICE, tono=.03, seme=9, rotto=(.15, .15))
# traforo: quattro luci, due archi maggiori, rosone; qualche pezzo manca
T = zona('traforo'); fT = ((-XM, 0, -ZM - .48), *FN[1:]); LP = 1.3
def barra(P, N, **k): corri(T, G, su(fT, P), dir2(fT, N), AV, P_TRAFORO, concio=.55, amp=.004, morsi=.012, muschio=0, tono=.05, **k)
def linea(a, b, n=6): t = np.linspace(0, 1, n)[:, None]; P = np.array(a) * (1 - t) + np.array(b) * t; d = norma((P[1] - P[0])[None])[0]; return P, np.tile([d[1], -d[0]], (n, 1))
barra(*linea((C, dav), (C, 6.35), 10), seme=20); barra(*linea((C - 1.4, dav), (C - 1.4, 4.75), 7), seme=21); barra(*linea((C + 1.4, dav), (C + 1.4, 2.75), 4), seme=22, rotto=(0, .25)); barra(*linea((C + 1.4, 4.75), (C + 1.4, 4.1), 4), seme=23, rotto=(0, .22))
for x, tr in ((C - 2.1, 0), (C - .7, 0), (C + .7, 0), (C + 2.1, (0, .62))):
    P, N = arco_acuto(1.4, 4.55, 1.15, 9, 4.55)
    if tr: k = int(tr[1] * len(P)); P, N = P[:k], N[:k]
    barra(P + [x, 0], N, seme=24, rotto=(0, .15 if tr else 0))
    if not tr:
        for s in (-1, 1): a = np.linspace(np.pi * .9, np.pi * 2.0, 7); barra(np.c_[x + s * (.37 + .24 * np.cos(a) * 1), 4.98 + .20 * np.sin(a) * 1.0 + .0], np.c_[np.cos(a) * s, np.sin(a)], seme=25)
for x in (C - 1.4, C + 1.4): P, N = arco_acuto(2.8, 4.75, 2.5, 13, 4.75); barra(P + [x, 0], N, seme=26)
a = np.linspace(-.35, 2 * np.pi - 1.35, 24); barra(np.c_[C + 1.02 * np.cos(a), 7.62 + 1.02 * np.sin(a)], np.c_[np.cos(a), np.sin(a)], seme=27, rotto=(.2, .2))
for k in range(6):
    t0 = k * np.pi / 3 + np.pi / 6
    if k == 5: continue
    u = np.linspace(-2.2, 2.2, 9); c = np.array([C + .62 * np.cos(t0), 7.62 + .62 * np.sin(t0)]); barra(np.c_[c[0] + .34 * np.cos(t0 + u), c[1] + .34 * np.sin(t0 + u)], np.c_[np.cos(t0 + u), np.sin(t0 + u)], seme=28 + k)

# ================================================================ muro est (intero, con finestre e volta crollata) e ovest (sfondato)
R = zona('est'); fin = [(5.7, 1.7, 3.9, 1.7), (10.7, 1.7, 3.9, 1.7), (15.7, 1.7, 3.9, 1.7)]; bE = [vuoto_acuto(x, w + .25, i, f + .12, 2.35) for x, w, i, f in fin]; cE = quota([0, 3, 5, 7, 9, 12, 14, 16, 18, 20.8], [6.6, 6.2, 6.9, 6.0, 6.7, 6.3, 7.1, 5.9, 5.0, 5.6], .3, 5)
def parete(R, fr, fin, buchi, cima, L, seme, salta=lambda s: False):
    muro(R, G, fr, L, 7.4, .95, buchi, cima, q(1.5, 0), retro=False, muschio=.12)
    for x, w, i, f in fin:
        arco(R, fr, x, w, i, f, P_NICCHIA[:-1] + [(0, -.95)], 2.35, n=12, concio=.38, tono=.05, seme=seme); corso(R, fr, x - w / 2 - .3, x + w / 2 + .3, 2.35, [(-.14, -.02), (-.12, .11), (-.03, .14), (.04, .06), (.2, -.95)], seme=seme + 1)
        f2 = (np.array(fr[0], float) - .42 * np.array(fr[3], float), *fr[1:]); K = dict(concio=.5, amp=.004, morsi=.012, tono=.04)
        P, N = linea((x, 2.4), (x, 4.0), 6); corri(R, G, su(f2, P), dir2(f2, N), np.array(fr[3], float), P_TRAFORO, **K)
        for s in (-1, 1): P, N = arco_acuto(w / 2, 3.95, .85, 7, 3.95); corri(R, G, su(f2, P + [x + s * w / 4, 0]), dir2(f2, N), np.array(fr[3], float), P_TRAFORO, **K)
        a = np.linspace(0, 2 * np.pi, 13); corri(R, G, su(f2, np.c_[x + .22 * np.cos(a), 5.0 + .22 * np.sin(a)]), dir2(f2, np.c_[np.cos(a), np.sin(a)]), np.array(fr[3], float), P_TRAFORO, tappi=False, **K)
    for a, b in spezza(fr, [lambda y, s=s: (s - .2, s + .2) for s in (3.2, 8.2, 13.2, 18.2)], 0, L, 1): 
        if not salta((a + b) / 2): corso(R, fr, a, b, .55, P_ZOCCOLO, tono=-.04, muschio=.25, seme=seme + 2)
parete(R, FE, fin, bE, cE, 2 * ZM, 40)
R = zona('ovest'); cO = quota([0, 2.6, 3.6, 4.6, 5.8, 7.4, 9.2, 10.6, 11.6, 12.6, 14, 17, 19, 20.8], [5.4, 4.6, 2.9, 1.5, .95, .7, .85, 1.3, 2.4, 4.4, 5.9, 6.4, 5.6, 6.3], .16, 8); fO = [(15.1, 1.7, 3.9, 1.7)]; parete(R, FO, fO, [vuoto_acuto(x, w + .25, i, f + .12, 2.35) for x, w, i, f in fO], cO, 2 * ZM, 50)
def lesena(R, fr, s, alto=3.1):
    """mezza colonna al muro con basetta e capitello"""
    p = np.array(fr[0], float) + s * np.array(fr[1], float); r = Rete(); th = np.linspace(0, 2 * np.pi, q(18, 12), endpoint=False); O = lambda y, ro, g=0, k=0: (y, 0, 1, ro, g, k); Y = [.55, 1.25, 1.95, 2.62]
    S = [O(0, .30), O(.34, .30), O(.38, .26), O(.42, .24, 1), (.47, .06, 0, .3, 0, 0), (.53, .0, 0, .3, 0, 0)] + [w for k in range(3) for w in ((Y[k] + .012, 0, 0, .2, 0, k), (Y[k + 1] - .012, 0, 0, .2, 0, k), (Y[k + 1], 0, 0, .2, 1, k))] + [(2.65, .03, 0, .2, 0, 4), (2.69, .0, 0, .2, 1, 4), (2.82, .03, .2, .22, 0, 4), (2.94, .06, .7, .24, 0, 4), O(2.97, .27), O(3.06, .28), O(3.10, .26), O(3.101, .02)]
    giro(r, G, S, th, np.full(len(th), .145), int(s * 9), .004, .02); f = foglia(); [r.unisci(f, mat((0, 2.68, 0), a) @ mat((0, 0, .15), 0, 0, 0, .72)) for a in np.arange(4) * np.pi / 2 + .4]; R.unisci(r, mat(p + np.array(fr[3], float) * .10))
    return p + np.array(fr[3], float) * .16 + SU * 3.08
for s in (3.2, 8.2, 13.2, 18.2):
    b = lesena(zona('est'), FE, s); [costola(zona('est'), G, b, -np.pi / 2 + d, 3.1, G.uniform(.42, .85), .04, int(s)) for d in (-.75, 0, .75) if G.random() > .15]
for s in (2.2, 13.2, 18.2):
    b = lesena(zona('ovest'), FO, s); [costola(zona('ovest'), G, b, np.pi / 2 + d, 3.1, G.uniform(.4, .8), .04, int(s) + 5) for d in (-.75, 0, .75) if G.random() > .2]

# ================================================================ muro sud e cancello
R = zona('sud'); bS = [vuoto_acuto(C, 3.4, 2.6, 2.5, 0)] + [vuoto_acuto(C + s * d, 2.1, 1.9, 1.5, .5) for s in (-1, 1) for d in (4.9, 8.9)]; cS = quota([0, 3, 6, 8, 10, 13.2, 16, 17.5, 20, 23, 26.4], [5.4, 5.9, 5.0, 5.6, 6.3, 6.9, 6.4, 5.3, 4.3, 5.3, 4.9], .25, 12)
muro(R, G, FS, 2 * XM, 7.2, .95, bS, cS, q(1.5, 0), retro=False, muschio=.1); arco(R, FS, C, 3.2, 2.6, 2.4, P_FINESTRA, 0, n=16, concio=.42, tono=.08, seme=61)
for s in (-1, 1):
    for d in (4.9, 8.9): x = C + s * d; arco(R, FS, x, 1.9, 1.9, 1.4, P_NICCHIA, .5, n=10, concio=.36, tono=.05, seme=62); muro(R, G, ((XM - x + 1.1, .4, ZM + .5), *FS[1:]), 2.2, 3.3, .2, (), None, 0, retro=False, tono=-.10); corso(R, FS, x - 1.2, x + 1.2, .5, [(-.14, -.02), (-.12, .16), (-.03, .19), (.02, .15), (.03, -.6)], tono=.05, seme=63)
for x in (-2.75, 2.75): contrafforte(R, G, x, ZM + .05, .85, .72, 5.0 if x < 0 else 4.3, -1, .04)
for x in (-6.9, 6.9): contrafforte(R, G, x, ZM + .05, .7, .5, 3.9, -1, .02)
FE_ = zona('ferro', 'ferro'); FE_.unisci(cancello(3.2, 2.6, 2.4, G), mat((0, 0, ZM + .42)))
corso(R, FS, C - 1.65, C + 1.65, .03, [(-.12, .5), (.05, .5), (.07, .2), (.07, -.4), (.05, -1.0)], tono=.02, seme=66)

# ================================================================ arcate della navata
def arcata(R, x, vista, imb, cima, z0, z1, buchi):
    """muro sopra le arcate, tra z0 e z1; vista = verso di chi guarda dal centro"""
    if vista < 0: fr = ((x - .4, 0, z0), (0, 0, 1), (0, 1, 0), (-1, 0, 0)); s = lambda z: z - z0
    else: fr = ((x + .4, 0, z1), (0, 0, -1), (0, 1, 0), (1, 0, 0)); s = lambda z: z1 - z
    muro(R, G, fr, z1 - z0, 6.6, .8, [vuoto_acuto(s(z), w + .3, H_CAP, f + .15, 0) for z, w, f in buchi], lambda t: cima(z0 + t if vista < 0 else z1 - t), 0, retro='grezzo', base=H_CAP, corso=(.28, .40), largo=(.42, .85), manca=.0)
    return fr, s
campate = [(-8.75, 2.35, 1.75), (-4.7, 3.95, 2.45), (.3, 3.95, 2.45), (5.3, 3.95, 2.45)]
rE = np.random.default_rng(4).normal(0, .14, 99); cimaE = lambda z: np.interp(z, [-10.4, -8, -6.5, -4, -2, 0, 2.2, 3.0, 3.7, 4.4], [6.6, 6.2, 6.5, 6.1, 6.5, 6.25, 6.4, 5.4, 4.3, 3.0]) + rE[int(z * 1.6 + 40)]
cimaO = lambda z: np.interp(z, [-10.4, -8.6, -7.4, -4.6, -3.2, -2.2, -1.3, -.6, .1], [5.4, 5.9, 6.4, 6.2, 6.5, 5.6, 5.0, 4.1, 3.0]) + rE[int(z * 1.6 + 60)]
R = zona('arcE'); fr, s = arcata(R, PX, -1, None, cimaE, -ZM, 4.6, campate[:3] + [(5.3, 3.95, 2.45)])
for i, (z, w, f) in enumerate(campate[:3]): arco(R, fr, s(z), w, H_CAP, f, P_ARCATA, H_CAP, n=q(15, 9), tono=.07, seme=70 + i)
arco(R, fr, s(5.3), 3.95, H_CAP, 2.45, P_ARCATA, H_CAP, tratto=(0, .27), n=q(15, 9), tono=.07, seme=74, rotto=(0, .3))
R = zona('arcO'); fr, s = arcata(R, -PX, 1, None, cimaO, -ZM, .4, campate[:3])
for i, (z, w, f) in enumerate(campate[:2]): arco(R, fr, s(z), w, H_CAP, f, P_ARCATA, H_CAP, n=q(15, 9), tono=.07, seme=80 + i)
arco(R, fr, s(.3), 3.95, H_CAP, 2.45, P_ARCATA, H_CAP, tratto=(.66, 1), n=q(15, 9), tono=.07, seme=84, rotto=(.3, 0))
arco(R, ((-PX + .4, 0, 0), (0, 0, -1), (0, 1, 0), (1, 0, 0)), -5.3, 3.95, H_CAP, 2.45, P_ARCATA, H_CAP, tratto=(0, .20), n=q(15, 9), tono=.07, seme=85, rotto=(0, .3))
nt = q(32, 24)
for x, n, rot in ((PX, 'arcE', {3: 2.05}), (-PX, 'arcO', {2: 1.25})):
    for i, z in enumerate(PZ):
        zona(n).unisci(pilastro(G, 90 + i + int(x), nt, rot.get(i)), mat((x, 0, z), G.uniform(-.02, .02), G.normal(0, .004), G.normal(0, .004))); cerchi.append([x, z, .60, rot.get(i, 9)])
        if i not in rot: [costola(zona(n), G, (x + np.sign(x) * .42, 3.08, z), np.sign(x) * np.pi / 2 + d, 3.1, G.uniform(.35, .75), .04, i) for d in (-.75, 0, .75) if G.random() > .3]
    zona(n).unisci(pilastro(G, 97 + int(x), nt), mat((x, 0, -ZM + .02))); cerchi.append([x, -ZM, .62, 9])

# ================================================================ statue, altare dei ceri, tombe, macerie
S = zona('statue'); ZS = -9.35
st = statua(q(2700, 1500)); S.unisci(st, mat((5.05, .85, ZS), -.10, 0, 0, 1.12)); S.unisci(piedistallo(G, 5), mat((5.05, 0, ZS)))
S.unisci(statua(q(1300, 800), 1.02), mat((-5.05, .85, ZS), .12, 0, 0, 1.12)); S.unisci(piedistallo(G, 6), mat((-5.05, 0, ZS))); S.unisci(statua(q(1500, 800), 1.02, True), mat((-2.35, .36, -8.35), -.30, 0, 0, 1.12) @ mat((0, 0, 0), 0, -.30, 1.50))
cerchi += [[5.05, ZS, .66, 3.4], [-5.05, ZS, .66, 2.0], [-3.95, -7.95, .60, .7]]
for (y0, y1, d, w) in ((0, .17, 1.9, 6.2), (.17, .34, 1.45, 5.2)):                                                         # due gradini
    for k in range(2):
        x = -w / 2
        while x < w / 2 - .05: l = min(G.uniform(.7, 1.25), w / 2 - x); l = l if w / 2 - x - l > .35 else w / 2 - x; sasso(S, G, (x + l / 2, (y0 + y1) / 2 + G.normal(0, .006), -ZM + d - .24 - k * .47), (l / 2 - .003, (y1 - y0) / 2, .235), None, .026, (1, .10, np.clip(.56 + G.normal(0, .1), 0, 1), .45), amp=.006); x += l
AL = zona('altare'); 
for k, x in enumerate((-1.25, 0, 1.25)): sasso(AL, G, (x, .34 + .40, -ZM + .42), (.30, .40, .30), None, .03, (1, 0, .5, .5), amp=.008)
sasso(AL, G, (-.62, .34 + .89, -ZM + .42), (1.12, .085, .43), None, .028, (1, .05, .66, .5), amp=.006); sasso(AL, G, (1.12, .34 + .875, -ZM + .44), (.60, .085, .43), mat((1.12, 1.2, -9.96), .03, 0, -.03) @ mat((-1.12, -1.2, 9.96)), .028, (1, .05, .62, .5), amp=.006)
segmenti.append([-2.9, -ZM + .85, 2.9, -ZM + .85, .95, .34])
P_ = zona('tombe'); lp = [lapide(1, q(560, 320)), lapide(2, q(440, 280), .27, .92, False), lapide(3, q(560, 320), .34, 1.2)]
tb = [(-11.9, -6.6, 1.35, .10, .05, 0), (-10.6, -7.8, .9, -.12, .10, 2), (-9.5, -4.6, 1.2, .06, -.13, 1), (-11.6, -3.3, 1.5, -.16, .07, 0), (-11.2, 7.6, 1.9, .14, -.06, 2), (-9.6, 8.7, 2.5, -.08, .16, 1), (-10.4, 2.1, 1.2, .55, .1, 1)]
for x, z, ry, rx, rz, k in tb: P_.unisci(lp[k], mat((x, -.06, z), ry, rx, rz), (.5 + G.normal(0, .08), .5)); segmenti.append([x - .22 * np.cos(ry), z + .22 * np.sin(ry), x + .22 * np.cos(ry), z - .22 * np.sin(ry), .14, 1.1])
P_.unisci(sarcofago(q(1500, 800)), mat((10.3, 0, .3), np.pi / 2 + .04)); P_.unisci(coperchio(q(800, 400)), mat((10.14, .80, .52), np.pi / 2 + .24, .02, 0))
segmenti.append([10.3, -.55, 10.3, 1.15, .52, .9]); segmenti.append([10.0, .2, 10.2, 1.2, .5, 1.0])
M_ = zona('macerie'); sassi = [masso(k, q(40, 32)) for k in range(5)]; grossi = [masso(k + 20, q(90, 70)) for k in range(3)]
def mucchio(x, z, rx, rz, alto, nb, ng, np_, gira=0):
    """macerie: conci interi, massi, scaglie; più alti al centro"""
    for k in range(nb + ng + np_):
        u = G.normal(0, .42, 2) if k < nb + ng else G.normal(0, .72, 2); px, pz = u[0] * rx, u[1] * rz; X = x + px * np.cos(gira) + pz * np.sin(gira); Zz = z - px * np.sin(gira) + pz * np.cos(gira); h = alto * np.exp(-(u ** 2).sum() * 1.5) * G.uniform(.45, 1); C_ = (1, .18, np.clip(.55 + G.normal(0, .12), 0, 1), np.clip(.5 + G.normal(0, .15), 0, 1)); r = G.uniform(-.5, .5, 2) if k < nb else G.uniform(0, 6.28, 2)
        if k < nb: d = (G.uniform(.22, .42), G.uniform(.14, .2), G.uniform(.18, .3)); blocco(M_, G, (0, 0, 0), d, mat((X, h * .8 + d[1] * .55, Zz), G.uniform(0, 6.28), r[0], r[1]), .04, C_, amp=.012)
        else: o = grossi[G.integers(3)] if k < nb + ng else sassi[G.integers(5)]; e = G.uniform(.20, .38) if k < nb + ng else G.uniform(.045, .15); M_.unisci(o, mat((X, h * .85 + e * .25, Zz), G.uniform(0, 6.28), r[0], r[1], e), (C_[2], C_[3]))
mucchio(-12.6, 2.2, 1.0, 3.2, .75, q(24, 14), q(10, 5), q(44, 16)); mucchio(-7.0, 1.0, 1.0, 1.4, .42, q(9, 6), q(5, 3), q(24, 9)); mucchio(7.7, 6.2, 1.0, 1.2, .40, q(8, 5), q(5, 3), q(20, 8)); mucchio(11.9, -9.3, .9, .7, .8, q(9, 5), q(4, 2), q(16, 6)); mucchio(12.4, 8.9, .8, 1.0, .6, q(8, 5), q(4, 2), q(14, 6)); mucchio(-3.3, -8.6, 1.5, .6, .12, 0, q(3, 1), q(14, 6)); mucchio(-12.2, 9.4, .8, .7, .6, q(7, 4), q(3, 2), q(12, 5))
for _ in range(q(55, 20)):                                                                                            # scaglie sparse, lontano dal centro
    a = G.uniform(0, 6.28); r = G.uniform(.75, 1.02); X, Zz = np.cos(a) * 12.6 * r, np.sin(a) * 9.6 * r; e = G.uniform(.03, .09); M_.unisci(sassi[G.integers(5)], mat((X, e * .2, Zz), a * 7, a * 3, 0, e), (.6, .5))
# rocchi caduti del pilastro ovest
for (x, z, ry, l, rl) in ((-6.0, 4.0, .5, .62, .2), (-5.35, 5.15, 1.15, .55, 1.3), (-8.6, 3.5, -.5, .5, .7)):
    r = Rete(); th, ra = sezione(nt); O = lambda y, k: (y, 0, 1, .02, 0, 0); giro(r, G, [O(-l / 2, 0), (-l / 2, -.16, 0, .3, 0, 0), (-l / 2, -.015, 0, .3, 1, 0), (-l / 2 + .02, 0, 0, .3, 0, 0), (0, 0, 0, .3, 0, 0), (l / 2 - .02, 0, 0, .3, 0, 0), (l / 2, -.015, 0, .3, 1, 0), (l / 2, -.16, 0, .3, 0, 0), O(l / 2, 0)], th, ra, int(z * 7), .010, .06, (1, .12, .58, .5)); M_.unisci(r, mat((x, .36, z), ry) @ mat((0, 0, 0), 0, np.pi / 2, 0) @ mat((0, 0, 0), rl)); cerchi.append([x, z, .46, .8])
segmenti += [[-12.7, -1.2, -12.7, 6.4, .95, 1.2], [-7.4, .1, -6.9, 1.9, .55, .7], [7.4, 5.7, 7.9, 6.9, .55, .6], [11.4, -9.6, 12.6, -8.9, .7, 1.2], [12.4, 8.2, 12.6, 9.8, .7, 1.0], [-12.6, 8.8, -11.8, 9.8, .6, 1.0]]

# ================================================================ mensole con ceri, lanterna
W = zona('cera', 'cera'); mc = [ceri(1, q(340, 240), 9, .30, (.06, .34)), ceri(2, q(270, 190), 6, .20, (.05, .26)), ceri(3, q(290, 200), 8, .34, (.03, .16)), ceri(4, q(220, 160), 4, .15, (.08, .42))]
def cera(k, x, y, z, ry=0, s=1.): W.unisci(mc[k], mat((x, y, z), ry, 0, 0, s))
for z, k in ((-4.7, 0), (.3, 2), (5.3, 1)):
    sasso(zona('est'), G, (XM - .17, 1.32, z), (.22, .05, .62), None, .02, (1, .05, .64, .5), amp=.004); [sasso(zona('est'), G, (XM - .10, 1.15, z + d), (.12, .12, .07), None, .03, (1, 0, .5, .5), amp=.004) for d in (-.42, .42)]; cera(k, XM - .20, 1.37, z + .08, np.pi / 2, .95)
    if z != .3: cera(3, XM - .18, 1.37, z - .42, .4)
cera(0, -1.05, 1.315, -9.97, .1, 1.15); cera(2, .05, 1.315, -9.93, 0, 1.1); cera(1, 1.05, 1.295, -9.96, 2.0, 1.1); cera(3, -1.55, 1.315, -9.85, 1.); cera(0, -2.15, .34, -9.6, .4, 1.2); cera(1, 2.0, .34, -9.7, 3.4, 1.25); cera(2, .75, .34, -9.35, 3.1, 1.0); cera(3, -.6, .34, -9.3, 2.2); cera(2, -1.6, .17, -8.75, .3, .9); cera(1, 2.6, .17, -8.72, 1.); cera(1, 4.45, .85, -8.98, .7, .9); cera(3, 5.55, .85, -8.95, .2, .9); cera(1, 9.35, .02, 1.35, .2, 1.0)
LX, LZ = -2.9, 6.3; B_ = zona('lanternaPietra'); th = np.linspace(0, 2 * np.pi, 24, endpoint=False); O = lambda y, r, g=0, k=0: (y, 0, 1, r, g, k)
giro(B_, G, [O(-.05, .50), O(.13, .50), O(.16, .47), O(.18, .40, 1), O(.20, .39, 0, 1), O(.42, .375, 0, 1), O(.45, .35, 0, 1), O(.46, .20, 0, 1), O(.45, .02, 0, 1)], th, np.full(24, .4), 7, .010, .05, (1, .10, .56, .5), mat((LX, 0, LZ), .2))
asta, corpo, vetro, gan, (y0, y1) = lanterna(); ML = mat((LX, .40, LZ), -.55); FE_.unisci(asta, ML); GAN = ML[:3, :3] @ gan + ML[:3, 3]
zona('lanternaCorpo', 'ferro').unisci(corpo); zona('lanternaVetro', 'vetro').unisci(vetro); cera(1, LX - .10, .455, LZ + .10, .5, 1.0); cera(3, LX + .20, .445, LZ - .12, 2., .8); cera(2, LX + .28, .0, LZ + .52, 2.4, .9); cera(3, LX - .55, 0, LZ + .15, 1.4, .8)
cl = Rete(); cl.unisci(ceri(9, 260, 1, .02, (.20, .21)), mat((0, 0, 0), 0, 0, 0, 1.15)); V9 = cl.tutto()[0]; zona('lanternaCero', 'cera').unisci(cl, mat((-(V9[:, 0].min() + V9[:, 0].max()) / 2, y0, -(V9[:, 2].min() + V9[:, 2].max()) / 2))); cerchi.append([LX, LZ, .50, 1.1])

# ================================================================ piante (carte con trasparenza): ciuffi ed edera secca
E = zona('piante', 'piante')
def carta(c, ry, w, h, u0, u1, v0, v1, curva=0., sg=(2, 3), nn=None, piega=0.):
    a, b = np.meshgrid(np.linspace(-.5, .5, sg[0] + 1), np.linspace(0, 1, sg[1] + 1)); a, b = a.ravel(), b.ravel(); z = curva * b ** 2 + piega * np.abs(a) ** 2 * 2; M = mat(c, ry); V = np.c_[a * w, b * h, z] @ M[:3, :3].T + M[:3, 3]; N = np.tile(M[:3, :3] @ (nn if nn is not None else np.array([0, .8, .6])), (len(V), 1)); T = np.c_[u0 + (u1 - u0) * (a + .5), v0 + (v1 - v0) * b]; t = G.uniform(.3, .7); E.metti(V, griglia(sg[1] + 1, sg[0] + 1), N, T, np.c_[.45 + .55 * b, b * 0, b * 0 + t, b * 0 + G.random()])
posti = []
for _ in range(q(210, 60)):
    k = G.random()
    if k < .42: X, Zz = G.uniform(-12.4, -8.4), G.uniform(-9.6, 9.6)
    elif k < .62: X, Zz = G.uniform(-12.6, 12.6), G.choice([-1, 1]) * G.uniform(8.9, 9.95)
    elif k < .80: X, Zz = G.uniform(11.6, 12.9), G.uniform(-9.6, 9.6)
    else: i = G.integers(4); a = G.uniform(0, 6.28); X, Zz = G.choice([-1, 1]) * PX + np.cos(a) * .74, PZ[i] + np.sin(a) * .74
    if abs(X) < 1.8 and Zz > 8: continue
    if abs(X) < 3.2 and Zz < -8: continue
    posti.append((X, Zz)); s = G.uniform(.42, .95) * (1.25 if G.random() < .12 else 1); k = G.integers(3); ry = G.uniform(0, 3.14)
    for j in range(2): carta((X, -.03, Zz), ry + j * 1.57, .60 * s, .44 * s, k / 6 + .003, (k + 1) / 6 - .003, .004, .40, G.uniform(-.1, .1), (1, 1))
def edera(fr, s, y, w, h, k, d=.04): p = np.array(fr[0], float) + s * np.array(fr[1], float) + SU * y + d * np.array(fr[3], float); n = np.array(fr[3], float); carta(p, np.arctan2(n[0], n[2]) + G.normal(0, .03), w, h, .5 + k * .25 + .003, .75 + k * .25 - .003, .996 if h < 0 else .004, .004 if h < 0 else .996, .06, (2, 4), np.array([0, .25, 1.]), .10)
for fr, s, y, w, h in ((FO, 13.6, 3.6, 2.6, 3.0), (FO, 16.9, 2.7, 2.4, 3.4), (FO, 19.4, .0, 2.4, 3.6), (FO, 1.0, 1.9, 2.4, 3.2), (FE, 1.4, .0, 2.5, 3.8), (FE, 8.3, 3.7, 2.3, 2.7), (FE, 13.0, 3.5, 2.6, 3.0), (FE, 18.9, .0, 2.6, 3.8), (FN, 1.0, .0, 2.3, 3.8), (FN, 5.4, 3.6, 1.9, 2.6), (FN, 20.6, 4.2, 2.2, 3.0), (FN, 25.2, 1.5, 2.2, 3.6), (FS, 2.4, 2.6, 2.6, 3.0), (FS, 6.4, .2, 2.2, 3.6), (FS, 10.6, 3.2, 2.0, 2.6), (FS, 16.6, 2.4, 2.4, 3.2), (FS, 20.2, 1.0, 2.4, 3.3), (FS, 25.0, .0, 2.4, 3.8)): edera(fr, s, y, w, h, G.integers(2), .10)
# sagome lontane oltre le brecce: alberi morti e rovine, carte scure immerse nella nebbia
B2 = zona('fondale', 'fondale')
def sagoma(x, z, w, h, k, y=-.3, gira=False): ry = np.arctan2(-x, -z); M = mat((x, y, z), ry); V = np.array([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]]) @ M[:3, :3].T + M[:3, 3]; u = [k / 4 + .002, (k + 1) / 4 - .002]; u = u[::-1] if gira else u; B2.metti(V, [[0, 1, 2], [0, 2, 3]], None, [[u[0], .004], [u[1], .004], [u[1], .996], [u[0], .996]], (1, 0, .5, .5))
for x, z, h, k, g in ((-19, 3.5, 8.5, 0, 0), (-22, -1.5, 9.5, 1, 1), (-17.5, 7.6, 6.5, 1, 0), (-26, 6, 11, 0, 1), (-31, 1, 13, 1, 0), (-18.5, -5, 8, 0, 1), (-21, 12, 9, 1, 1), (20, -8, 11, 0, 0), (22, 3, 11, 1, 0), (19, 9, 9, 0, 1), (-3, 17, 7.5, 1, 0), (3.6, 20, 9, 0, 0), (0, 26, 11, 1, 1), (9, 18, 9.5, 1, 1), (-10, 19, 9, 0, 1), (9, -21, 13, 1, 0), (-12, -20, 12.5, 0, 1), (16, -17, 12, 0, 0), (1, -34, 13, 0, 1)): sagoma(x, z, h * .92, h, k, gira=g)
for x, z, w, h, k in ((-44, 13, 24, 22, 2), (-36, -14, 20, 15, 3), (38, -12, 22, 23, 2), (34, 14, 20, 14, 3), (-9, 46, 26, 20, 3), (-16, -42, 26, 27, 2)): sagoma(x, z, w, h, k)

# ================================================================ suolo
def suolo(x, z):
    P = np.c_[np.ravel(x), np.zeros(np.size(x)), np.ravel(z)]; h = .06 * (rumore(P, .16, 2, 5) - .5) + .035 * (rumore(P, .55, 2, 6) - .5); X, Zz = P[:, 0], P[:, 2]
    h = h + .09 * liscio(-X, 9.2, 11.5) * rumore(P, .5, 2, 7) + .05 * liscio(np.abs(X), 11.6, 13) + .04 * liscio(np.abs(Zz), 8.8, 10)
    for px, pz, r, d in POZZE: h = h - d * np.exp(-((X - px) ** 2 + (Zz - pz) ** 2) / r ** 2)
    f = np.maximum(np.abs(X) - 14.2, np.abs(Zz) - 11.4); h = h + (1.2 * (rumore(P, .06, 2, 8) - .5) - .12) * liscio(f, 0, 8); return h.reshape(np.shape(x))
POZZE = [(.9, -3.6, 1.9, .055), (-2.4, .8, 1.3, .045), (3.6, 1.6, 1.5, .05), (-1.4, 4.2, 1.0, .035), (1.9, 6.6, 1.2, .04), (9.9, -4.2, 1.5, .05), (10.6, 4.6, 1.3, .045), (-4.6, -5.0, 1.3, .045), (4.9, -6.1, 1.0, .035)]

@nb.njit(parallel=True, fastmath=True, cache=True)
def _ombra(P, N, vox, ori, pas, rag, passi, seme):
    """ombra morbida: raggi a coseno nella griglia di voxel; 1 = cielo aperto"""
    n = len(P); o = np.empty(n, np.float32); sx, sy, sz = vox.shape
    for q in nb.prange(n):
        nx, ny, nz = N[q]; w = 0.0
        if abs(ny) < .9: ax, ay, az = nz, 0.0, -nx
        else: ax, ay, az = 0.0, -nz, ny
        l = np.sqrt(ax * ax + ay * ay + az * az); ax /= l; ay /= l; az /= l; bx, by, bz = ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax; g = ((q * 7919) % 1000) / 1000.0 * 6.283
        for k in range(rag):
            u = (k + .5) / rag; r = np.sqrt(u); a = 2.399963 * k + g; c, s = r * np.cos(a), r * np.sin(a); t = np.sqrt(1 - u); dx, dy, dz = c * ax + s * bx + t * nx, c * ay + s * by + t * ny, c * az + s * bz + t * nz; vis = 1.0; d = pas * 1.9
            for i in range(passi):
                x = int((P[q, 0] + dx * d - ori[0]) / pas); y = int((P[q, 1] + dy * d - ori[1]) / pas); z = int((P[q, 2] + dz * d - ori[2]) / pas)
                if x < 0 or y < 0 or z < 0 or x >= sx or y >= sy or z >= sz: break
                if vox[x, y, z]: vis = min(1.0, i / passi) ** 1.3; break
                d += pas * (1 + i * .10)
            w += vis
        o[q] = w / rag
    return o
def cuoci():
    global VOX
    pas = .085; ori = np.array([-15., -.3, -12.4]); dim = np.ceil(np.array([30., 12.2, 24.8]) / pas).astype(int); vox = np.zeros(dim, np.bool_)
    def segna(P): I = ((P - ori) / pas).astype(int); m = ((I >= 0) & (I < dim)).all(1); I = I[m]; vox[I[:, 0], I[:, 1], I[:, 2]] = True
    for k, (m, R) in Z.items():
        if m in ('piante', 'fondale', 'vetro', 'ferro') or k.startswith('lanternaC') or k == 'traforo': continue
        V, _, _, _, F = R.tutto(); A, B, C3 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C3 - A), axis=1) / 2; n = np.clip(np.ceil(ar / (pas * pas * .22)).astype(int), 1, 4000); i = np.repeat(np.arange(len(F)), n); u, v = np.random.default_rng(1).random((2, len(i))); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; segna(A[i] + u[:, None] * (B - A)[i] + v[:, None] * (C3 - A)[i])
    VOX = (vox.copy(), pas, ori); vox[:, :int((.3 - .03) / pas), :] = True; return lambda P, N, r=48: _ombra(np.ascontiguousarray(P), np.ascontiguousarray(N), vox, ori, pas, r, 22, 0)

def cassa(tri):
    """guscio grossolano di tutta la pietra, appena più piccolo del vero: serve solo a gettare le ombre in una chiamata sola"""
    from skimage.measure import marching_cubes; from scipy.ndimage import gaussian_filter; from fast_simplification import simplify
    v, pas, ori = VOX; d = gaussian_filter(v.astype(np.float32), .75); V, F, _, _ = marching_cubes(d, .56); V, F = simplify(V.astype(np.float32), F.astype(np.int64), target_count=tri, agg=6); V = (V + .5) * pas + ori; return V, F
def visibili(V, N, T, C, F):
    """toglie i triangoli che nessuna camera dentro l'arena può vedere (danno le spalle a tutto il volume di gioco) o sepolti"""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); c = V[F].mean(1); ok = np.zeros(len(F), bool)
    for x in (-12.9, 12.9):
        for y in (.15, 4.2):
            for z in (-10.1, 10.1): ok |= ((np.array([x, y, z]) - c) * n).sum(1) > 0
    ok &= (C[F][..., 0].max(1) > .055); F = F[ok]; vox, pas, ori = VOX; r = np.random.default_rng(5); E = np.c_[r.uniform(-12.7, 12.7, 420), r.uniform(.4, 4.6, 420), r.uniform(-10, 10, 420)]; I = ((E - ori) / pas).astype(int); E = E[~vox[I[:, 0], I[:, 1], I[:, 2]]]
    n = norma(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); c = V[F].mean(1); ok = np.zeros(len(F), bool)
    for p in (c, *(c * .15 + V[F[:, k]] * .85 for k in range(3))): r_ = np.flatnonzero(~ok); ok[r_] = _visto(p[r_] + n[r_] * .03, n[r_], E, vox, ori, pas)
    F = F[ok]; u, i = np.unique(F, return_inverse=True); return V[u], N[u], T[u], C[u], i.reshape(-1, 3)
@nb.njit(parallel=True, fastmath=True, cache=True)
def _visto(P, N, occhi, vox, ori, pas):
    """vero se almeno un punto di vista dell'area di gioco vede il punto P"""
    o = np.zeros(len(P), np.bool_); sx, sy, sz = vox.shape
    for q in nb.prange(len(P)):
        for e in range(len(occhi)):
            dx, dy, dz = occhi[e, 0] - P[q, 0], occhi[e, 1] - P[q, 1], occhi[e, 2] - P[q, 2]; L = np.sqrt(dx * dx + dy * dy + dz * dz); dx /= L; dy /= L; dz /= L
            if dx * N[q, 0] + dy * N[q, 1] + dz * N[q, 2] <= -.05: continue
            d = .26; libero = True
            while d < L:
                x = int((P[q, 0] + dx * d - ori[0]) / pas); y = int((P[q, 1] + dy * d - ori[1]) / pas); z = int((P[q, 2] + dz * d - ori[2]) / pas)
                if 0 <= x < sx and 0 <= y < sy and 0 <= z < sz and vox[x, y, z]: libero = False; break
                d += pas * .8
            if libero: o[q] = True; break
    return o
def quant(V, N, T, C, F):
    """compatto: posizioni in millimetri (int16), normali int8, uv in 1/1024, sporco u8"""
    b = lambda a, t: base64.b64encode(np.ascontiguousarray(a.astype(t)).tobytes()).decode(); T = T - np.floor(T.mean(0)) if len(T) else T
    return dict(n=len(V), p=b(np.clip(np.round(V * 500 if np.abs(V).max() > 32 else V * 1000), -32767, 32767), '<i2'), s=.002 if np.abs(V).max() > 32 else .001, q=b(np.round(N * 127), 'i1'), t=b(np.round(T * 1024), '<i2'), c=b(np.round(np.clip(C, 0, 1) * 255), 'u1'), i=b(F, '<u2' if len(V) < 65536 else '<u4'), i32=int(len(V) >= 65536))

if __name__ == '__main__':
    amb = cuoci(); out = dict(zone={}); tot = 0
    for k, (m, R) in Z.items():
        V, N, T, C_, F = R.tutto(); u = np.unique(F); 
        if m in ('pietra', 'ferro', 'cera') and not k.startswith('lanternaC'):
            C_[:, 0] *= np.clip(amb(V + N * .02, N) * 1.12, .05, 1)
        if m == 'pietra':
            # muschio dove la pietra guarda in su o sta vicino a terra; colature scure sotto le sporgenze; più scuro verso terra
            P = V; g = rumore(P, 1.3, 3, 40); f = rumore(P, 7, 3, 41); su_ = np.clip(N[:, 1], 0, 1); bas = 1 - liscio(P[:, 1], .05, 1.1); C_[:, 1] = np.clip(C_[:, 1] * .8 + .85 * liscio(su_ * .55 + bas * .42 + .9 * (g - .5) + .3 * (f - .5), .42, .95), 0, 1); col = rumore(P * [1, .10, 1], 2.4, 3, 44); C_[:, 2] = np.clip(C_[:, 2] - .34 * liscio(col, .52, .72) * (1 - su_) - .12 * bas + .10 * (rumore(P, .35, 2, 45) - .5) * 2, .02, 1)
        if m == 'pietra': V, N, T, C_, F = visibili(V, N, T, C_, F)
        out['zone'][k] = dict(m=m, **quant(V, N, T, C_, F)); tot += len(F); print(f'{k:16s}{m:9s}{len(F):7d} tri {len(V):7d} v')
    V, F = cassa(q(14000, 8000)); out['ombra'] = {k: v for k, v in quant(V, V * 0, V[:, :2] * 0, np.zeros((len(V), 1)), F).items() if k in 'npsi' or k == 'i32'}; print('ombra', len(F))
    # suolo: griglia fitta nell'arena, larga fuori
    fx = np.r_[-46, -36, -28, -22, -18, np.arange(-15.5, 15.51, q(.66, 1.0)), 18, 22, 28, 36, 46]; fz = np.r_[-46, -34, -24, -17, np.arange(-12.4, 12.41, q(.66, 1.0)), 17, 24, 34, 46]; X, Zz = np.meshgrid(fx, fz); Y = suolo(X, Zz); V = np.stack([X, Y, Zz], -1).reshape(-1, 3); F = griglia(len(fz), len(fx))[:, ::-1]; N = normali(V, F); C_ = np.tile([1, 0, .5, .5], (len(V), 1)).astype(float); den = (np.abs(V[:, 0]) < 14.8) & (np.abs(V[:, 2]) < 12.2); C_[den, 0] = 1
    out['zone']['suolo'] = dict(m='suolo', **quant(V, N, np.c_[V[:, 0], V[:, 2]] / 40, C_, F)); tot += len(F); print('suolo', len(F), 'totale', tot)
    # maschera del suolo: R tono e ombra, G terra e muschio, B acqua. Copre 32 x 26 m
    w, h = 2048, 1664; gx = (np.arange(w) + .5) / w * 32 - 16; gz = (np.arange(h) + .5) / h * 26 - 13; X, Zz = np.meshgrid(gx, gz); P = np.c_[X.ravel(), np.zeros(X.size), Zz.ravel()]; Yq = suolo(X, Zz).ravel(); W_ = P.copy(); W_[:, 1] = Yq + .03
    A = amb(W_, np.tile([0., 1, 0], (len(W_), 1)), 40); A[(np.abs(P[:, 0]) > 14.9) | (np.abs(P[:, 2]) > 12.2)] = 1; A = cv2.GaussianBlur(A.reshape(h, w), (0, 0), 1.6).ravel()
    L = np.load(os.path.join(QUI, 'lastre_indici.npz')); m = L['I'].shape[0]; ix, iz = np.floor(X / 4).astype(int), np.floor(Zz / 4).astype(int); I = L['I'][(np.mod(Zz / 4, 1) * m).astype(int), (np.mod(X / 4, 1) * m).astype(int)].astype(int); D = L['D'][(np.mod(Zz / 4, 1) * m).astype(int), (np.mod(X / 4, 1) * m).astype(int)]
    num = (I + 97 * (ix + 9) + 1777 * (iz + 9)) % 5000; r = np.random.default_rng(8).normal(0, 1, (5000, 2)); tono = np.clip(.5 + .095 * r[num, 0], .2, .8); bu = np.clip(r[num, 1] - 1.65, 0, 1) * 1.2                       # bu: lastre mancanti, resta la terra
    n1 = rumore(P, .42, 3, 61).reshape(h, w); n2 = rumore(P, 2.2, 3, 62).reshape(h, w); n3 = rumore(P, .16, 2, 63).reshape(h, w); ax, az = np.abs(X), np.abs(Zz)
    te = .29 + 1.05 * (n1 - .5) + .75 * (n2 - .5) + .55 * liscio(-X, 8.0, 10.2) + .34 * liscio(X, 11.2, 12.8) + .30 * liscio(az, 8.6, 10.2) + .55 * np.clip(.62 - A.reshape(h, w), 0, .5) - .16 * np.exp(-(X ** 2 / 26 + Zz ** 2 / 40)) + bu; te = np.maximum(te, liscio(np.maximum(ax - 13.6, az - 10.9), -.3, .3))
    ac = np.zeros((h, w)); [ac.__iadd__(np.exp(-(((X - px) ** 2 + (Zz - pz) ** 2) / (r_ * r_)) * .9) * 1.0) for px, pz, r_, d in POZZE]; ac = ac + .55 * (n1 - .5) + .30 * (n3 - .5) - .35 * liscio(te, .5, .9); tono = tono + .20 * (n3 - .5) * 2 - .10 * liscio(n2, .55, .75)
    ma = np.dstack([np.clip(tono * liscio(A.reshape(h, w) * 1.25, -.1, 1.0), 0, 1), np.clip(te, 0, 1), np.clip(ac, 0, 1)]); BASSA or cv2.imwrite(os.path.join(USCITA, 'maschera.webp'), (cv2.resize(ma, (1536, 1248), interpolation=cv2.INTER_AREA)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    # quote e superfici per il gioco, passo 0,25 m
    gx, gz = np.arange(-14, 14.01, .25), np.arange(-11, 11.01, .25); X2, Z2 = np.meshgrid(gx, gz); qy = np.round((suolo(X2, Z2)) * 1000).astype('<i2'); sm = lambda a: cv2.remap(a.astype(np.float32), ((X2 + 16) / 32 * w - .5).astype(np.float32), ((Z2 + 13) / 26 * h - .5).astype(np.float32), cv2.INTER_LINEAR); su_ = np.where(sm(ac) > .62, 2, np.where(sm(te) > .58, 1, 0)).astype('u1'); b = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    segmenti += [[-XM - 1, -ZM - .1, XM + 1, -ZM - .1, .12, 9], [-XM - 1, ZM + .1, XM + 1, ZM + .1, .12, 9], [XM + .1, -ZM - 1, XM + .1, ZM + 1, .12, 9], [-XM - .1, -ZM - 1, -XM - .1, -1.6, .12, 9], [-XM - .1, 6.8, -XM - .1, ZM + 1, .12, 9]]; segmenti += [[x, ZM - .3, x + .001, ZM + .2, .45, 5] for x in (-2.75, 2.75)] + [[x, ZM - .1, x + .001, ZM + .2, .38, 4] for x in (-6.9, 6.9)]
    out.update(cerchi=[[round(float(v), 3) for v in c] for c in cerchi], segmenti=[[round(float(v), 3) for v in s] for s in segmenti], griglia=dict(x0=-14, z0=-11, passo=.25, nx=len(gx), nz=len(gz), quote=b(qy), tipo=b(su_)), lanterna=dict(gancio=[round(float(v), 4) for v in GAN], y0=y0, y1=y1, base=[LX, LZ]))
    f = os.path.join(USCITA, 'arena_bassa.json' if BASSA else 'arena.json'); json.dump(out, open(f, 'w'), separators=(',', ':')); print(os.path.getsize(f) // 1024, 'KB', len(cerchi), len(segmenti))
