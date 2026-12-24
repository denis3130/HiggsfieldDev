# dipingi.py: i materiali del cavaliere, dipinti in numpy per ogni texel. Il rumore è in 3D sulla posizione a riposo: niente cuciture.
import numpy as np, numba as nb

@nb.njit(fastmath=True, cache=True)
def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 1274126177 + s * 974634777) & 0xFFFFFFFF; n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF; n = ((n ^ (n >> 16)) * 2654435769) & 0xFFFFFFFF; return ((n >> 8) & 0xFFFFFF) / 16777215.0
@nb.njit(parallel=True, fastmath=True, cache=True)
def _val(P, f, s):
    n = len(P); o = np.empty(n, np.float32)
    for q in nb.prange(n):
        x, y, z = P[q, 0] * f[0] + 71.3, P[q, 1] * f[1] + 37.7, P[q, 2] * f[2] + 13.1; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x - i, y - j, z - k; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); c = c * c * c * (c * (c * 6 - 15) + 10)
        v = 0.0
        for d in range(8):
            u, w, t = d & 1, (d >> 1) & 1, (d >> 2) & 1; v += _h(i + u, j + w, k + t, s) * (a if u else 1 - a) * (b if w else 1 - b) * (c if t else 1 - c)
        o[q] = v
    return o
@nb.njit(parallel=True, fastmath=True, cache=True)
def _cel(P, f, s):
    n = len(P); o = np.empty((n, 3), np.float32)
    for q in nb.prange(n):
        x, y, z = P[q, 0] * f + 11.7, P[q, 1] * f + 5.3, P[q, 2] * f + 9.1; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); d1 = d2 = 9.0; c = 0.0
        for u in (-1, 0, 1):
            for w in (-1, 0, 1):
                for t in (-1, 0, 1):
                    a, b, e = i + u, j + w, k + t; dx, dy, dz = a + _h(a, b, e, s) - x, b + _h(a, b, e, s + 1) - y, e + _h(a, b, e, s + 2) - z; d = dx * dx + dy * dy + dz * dz
                    if d < d1: d2 = d1; d1 = d; c = _h(a, b, e, s + 3)
                    elif d < d2: d2 = d
        o[q, 0] = np.sqrt(d1); o[q, 1] = np.sqrt(d2); o[q, 2] = c
    return o
def rumore(P, f, ott=4, s=0, k=.5):
    """fbm 0..1 circa, media .5; f = frequenza (cicli al metro), numero o terna"""
    f = np.broadcast_to(np.asarray(f, np.float64), (3,)).astype(np.float64).copy(); P = np.asarray(P, np.float64); v = 0; a = 1; t = 0
    for o in range(ott): v = v + a * _val(P, f * 2 ** o, s + o * 7); t += a; a *= k
    return v / t
def celle(P, f, s=0): return _cel(np.asarray(P, np.float64), float(f), s)      # colonne: distanza dalla più vicina, dalla seconda, numero a caso della cella
def liscio(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(a) and np.shape(a)[-1:] == (3,) and np.ndim(t) else t; return np.asarray(a) * (1 - t) + np.asarray(b) * t
def esa(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)

# palette: scuro, medio, chiaro (sRGB) - la fissa la scheda del personaggio
TINTE = dict(acciaio=('#413E39', '#857F75', '#C8C2B6'), acciaio_scuro=('#282624', '#56524C', '#98938A'), ottone=('#35281A', '#7D6037', '#C49D62'), cuoio=('#1E1511', '#432F24', '#6E4E38'), cuoio_chiaro=('#38271D', '#6E4E38', '#97745A'), lana=('#261214', '#4C2326', '#774642'), lana_scura=('#171412', '#332D2A', '#574F48'), lino=('#2A251E', '#574F42', '#8A7F6D'),
             cera=('#755C3C', '#BFA678', '#E6D6B0'), maglia=('#1F1E1D', '#66635E', '#A9A59C'), nero=('#070708', '#0D0D0F', '#17171A'), ferro=('#1D1B1A', '#3B3937', '#6C6864'), legno=('#1D130C', '#3A2718', '#5C4029'), pelle=('#7A5040', '#B07F66', '#D2A387'), lama=('#5C5C5A', '#A6A6A2', '#E6E6E1'), corda=('#3A2E1E', '#6B573B', '#94805E'))

class Punti:
    """tutto quello che serve a un materiale: P posizione a riposo (z su), N normale, XY metri nel piano del pezzo, AO 0..1, CU curvatura (+ sporgente) 0..1, BO vicinanza a un orlo 0..1, H altezza disegnata (m), INT = faccia interna"""
    def __init__(s, **k): s.__dict__.update(k)
    def __getitem__(s, m): return Punti(**{k: (v[m] if isinstance(v, np.ndarray) else v) for k, v in s.__dict__.items()})

def _metallo(p, tinta, seme, ruvido=(.30, .62), ruggine=.35, bozze=1.0, graffi=1.0, spazz=1.0):
    P, XY = p.P, p.XY; n3 = (len(P), 3); sc, me, ch = (np.broadcast_to(esa(c), n3) for c in TINTE[tinta]); g = rumore(P, 9, 4, seme); m = rumore(P, 42, 4, seme + 50); f = rumore(P, 260, 3, seme + 90); Q = np.c_[XY, np.zeros(len(XY))]
    spz = rumore(Q, (45, 1400, 1), 3, seme + 3); cav = np.clip(1 - p.AO, 0, 1); scava = np.clip(-p.H / .0006, 0, 1); spor = np.clip(p.H / .0012, 0, 1); orlo = np.clip(p.BO * .9 + p.CU * .8 + spor * .45, 0, 1)
    # aloni: acqua e olio asciugati sul ferro, dentro più scuro e ruvido, con il contorno netto
    al = rumore(P + .05 * np.stack([rumore(P, 13, 3, seme + k) - .5 for k in (201, 202, 203)], 1), 15, 5, seme + 210, .55); filo = np.exp(-((al - .545) / .010) ** 2); dentro = liscio(al, .54, .565)
    # usura del bordo: a chiazze, dove battono mani e colpi, mai un contorno continuo
    us = rumore(P, 26, 3, seme + 130); luc = liscio(orlo * (.30 + .70 * m + .75 * liscio(us, .42, .66)) + .30 * (f - .5) * (orlo > .15), .42, .92)
    t = np.clip(.50 + .24 * (g - .5) + .26 * (m - .5) + .26 * (f - .5) - .55 * cav - .55 * scava - .11 * dentro - .10 * filo, 0, 1); c = mix(sc, me, liscio(t, .02, .60)); c = mix(c, ch, luc * .62); c = c * (1 + .13 * spazz * (spz - .5))[:, None]
    r = ruvido[0] + (ruvido[1] - ruvido[0]) * np.clip(.40 + .45 * (m - .5) + .55 * (f - .5) + .30 * dentro + .45 * cav - .5 * luc + .35 * (spz - .5) * spazz, 0, 1); me_ = np.ones(len(P), np.float32); h = np.zeros(len(P), np.float32)
    # martellature larghe e basse, poi urti piccoli e punti mangiati dalla ruggine
    if bozze: ce = celle(P, 34, seme + 5); h += bozze * (-.00022 * liscio(ce[:, 0], .75, .1) - .00010 * (g - .5)); ur = celle(P, 60, seme + 6); h -= bozze * .00045 * liscio(ur[:, 0], .22, .02) * (ur[:, 2] > .86)
    pu = celle(P, 300, seme + 8); bu = liscio(pu[:, 0], .34, .10) * (pu[:, 2] > .74) * liscio(al + .25 * cav, .52, .62); h -= .00016 * bu; c = c * (1 - .42 * bu)[:, None]; r = r + .22 * bu
    # graffi: rumore molto allungato tagliato in cima, in tre direzioni
    if graffi:
        for a, ss in ((.5, 11), (2.2, 12), (-.35, 13)):
            R = np.c_[XY[:, 0] * np.cos(a) - XY[:, 1] * np.sin(a), XY[:, 0] * np.sin(a) + XY[:, 1] * np.cos(a), np.zeros(len(XY))]; q = rumore(R, (22, 900, 1), 1, seme + ss); q2 = rumore(R, (6, 60, 1), 2, seme + ss + 20); gr = liscio(q, .950, .985) * liscio(q2, .48, .60) * graffi; h -= .00012 * gr; c = mix(c, ch, gr * .55); r = r * (1 - .25 * gr)
    # patina bruna negli incavi e ruggine a chiazze col bordo netto
    pat = np.clip(liscio(cav + .55 * scava + .45 * (m - .5) + .25 * (f - .5), .30, .72), 0, 1); c = mix(c, np.broadcast_to(esa('#1A130E'), n3), pat * .75); r = r + .22 * pat; me_ = me_ - .55 * pat
    if ruggine:
        k = liscio(.60 * m + .50 * g + .38 * cav - .30 * luc + .30 * f, 1.06 - .42 * ruggine, 1.15 - .42 * ruggine); rc = mix(np.broadcast_to(esa('#291811'), n3), np.broadcast_to(esa('#5A3823'), n3), liscio(f, .3, .7)); c = mix(c, rc, k * .85); r = r * (1 - k) + .88 * k; me_ = me_ * (1 - .85 * k); h += k * .00016 * (f - .3)
    return c, np.clip(r, .12, 1), np.clip(me_, 0, 1), h

def _sporco(p, c, r, m, seme=7, forza=1.0):
    """terra e fango dal basso, polvere sulle facce verso l'alto, fuliggine leggera in alto a sinistra (le candele)"""
    P = p.P; g = rumore(P, 16, 4, seme); f = rumore(P, 90, 3, seme + 9); z = P[:, 2]; k = liscio(.55 - z + .55 * (g - .5) + .15 * (f - .5), .12, .52) * forza; fa = mix(np.broadcast_to(esa('#1F1812'), (len(P), 3)), np.broadcast_to(esa('#4A3B2B'), (len(P), 3)), f); k = np.clip(k * (.45 + .8 * f), 0, .92); c = mix(c, fa, k); return c, r * (1 - k) + .93 * k, m * (1 - k)

def acciaio(p): c, r, m, h = _metallo(p, 'acciaio', 1, (.34, .64), .30); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def acciaio_scuro(p): c, r, m, h = _metallo(p, 'acciaio_scuro', 2, (.38, .68), .38); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def ferro(p): c, r, m, h = _metallo(p, 'ferro', 3, (.45, .75), .75, 1.4); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def lama(p): c, r, m, h = _metallo(p, 'lama', 4, (.16, .42), .10, .25, 1.4, 1.6); return c, r, m, h
def ottone(p):
    c, r, m, h = _metallo(p, 'ottone', 5, (.30, .60), 0, .5); k = liscio((1 - p.AO) + .6 * (rumore(p.P, 70, 3, 77) - .5) + .4 * np.clip(-p.H / .0005, 0, 1), .45, .95); c = mix(c, np.broadcast_to(esa('#24281C'), c.shape), k * .7); c, r, m = _sporco(p, c, r, m, forza=.7); return c, r + .2 * k, m * (1 - .6 * k), h
def _cuoio(p, tinta, seme):
    sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE[tinta]); g = rumore(p.P, 20, 4, seme); f = rumore(p.P, 420, 2, seme + 5); ce = celle(p.P, 620, seme); cr = celle(p.P, 150, seme + 3); gr = liscio(ce[:, 1] - ce[:, 0], .02, .30); crep = liscio(cr[:, 1] - cr[:, 0], .07, .0) * liscio(g, .48, .66); orlo = np.clip(p.BO + .9 * p.CU + np.clip(p.H / .002, 0, .4), 0, 1); cav = 1 - p.AO
    c = mix(sc, me, liscio(.45 + .7 * (g - .5) + .15 * (f - .5) - .5 * cav, .15, .75)); lo = liscio(orlo * (.6 + .8 * rumore(p.P, 130, 3, seme + 8)), .35, .9); c = mix(c, ch, lo * .8 + .12 * (gr - .5)); c = c * (1 - .55 * crep)[:, None]; r = np.clip(.62 + .18 * (g - .5) - .16 * lo + .2 * crep, .3, 1); h = .00012 * (gr - 1) - .0004 * crep + .0001 * (f - .5); c, r, _ = _sporco(p, c, r, np.zeros(len(c))); return c, r, np.zeros(len(c)), h
def cuoio(p): return _cuoio(p, 'cuoio', 21)
def cuoio_chiaro(p): return _cuoio(p, 'cuoio_chiaro', 22)
def _tessuto(p, tinta, seme, passo=.0026, sbiadito=.6, ruvido=.93):
    """trama a saia (twill): fili in diagonale, di misura vera; scolorito in alto e sulle pieghe, sporco in basso"""
    sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE[tinta]); x, y = p.XY[:, 0] / passo, p.XY[:, 1] / passo; w = rumore(p.P, 60, 2, seme) * .8; tw = .5 + .5 * np.cos(2 * np.pi * (x + y * .5 + w)); fi = .5 + .5 * np.cos(2 * np.pi * (y * 1.0 + .25 * np.sin(2 * np.pi * x))); g = rumore(p.P, 7, 4, seme + 2); m = rumore(p.P, 45, 3, seme + 4); f = rumore(p.P, 700, 1, seme + 6); cav = 1 - p.AO
    c = mix(sc, me, liscio(.62 + .42 * (g - .5) + .22 * (m - .5) - .8 * cav, .1, .8)); luc = np.clip(sbiadito * liscio(.55 * g + .3 * m + .9 * p.CU + .5 * p.BO, .52, 1.05), 0, 1); c = mix(c, ch, luc); c = c * (.80 + .22 * tw + .10 * fi + .10 * (f - .5))[:, None]; h = .00022 * tw + .00010 * fi + .00016 * (f - .5) + .0006 * (m - .5); r = np.clip(ruvido + .05 * (m - .5), 0, 1); c, r, _ = _sporco(p, c, r, np.zeros(len(c)), forza=1.15); return c, r, np.zeros(len(c)), h
def lana(p): return _tessuto(p, 'lana', 31)
def lana_scura(p): return _tessuto(p, 'lana_scura', 32, .0024, .45)
def lino(p): return _tessuto(p, 'lino', 33, .0018, .5)
def corda(p): sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE['corda']); t = .5 + .5 * np.cos(2 * np.pi * (p.XY[:, 1] / .006 + p.XY[:, 0] / .006)); g = rumore(p.P, 200, 3, 41); return mix(sc, mix(me, ch, g), liscio(t, .1, .8)) * (1 - .4 * (1 - p.AO))[:, None], np.full(len(p.P), .92), np.zeros(len(p.P)), .0007 * t
def maglia(p):
    """cotta di maglia 4 in 1: anelli veri di 9 mm, file alterne inclinate; y = verso di caduta"""
    dx, dy, R, r = .0072, .0052, .0042, .00085; x, y = p.XY[:, 0], p.XY[:, 1]; best = np.full(len(x), -1., np.float32); ton = np.zeros(len(x), np.float32); fila0 = np.floor(y / dy)
    for q in (-1, 0, 1, 2):
        j = fila0 + q; sf = (j % 2) * dx / 2; i0 = np.round((x - sf) / dx)
        for a in (-1, 0, 1):
            i = i0 + a; ux, uy = x - (i * dx + sf), (y - j * dy) * 1.0; d = np.hypot(ux, uy * 1.02); k = 1 - ((d - R) / r) ** 2; incl = (uy / R) * (1 if True else -1) * np.where(j % 2 == 0, 1, -1); al = np.where(k > 0, np.sqrt(np.maximum(k, 0)) * .5 + .5 * (.5 + .5 * incl), -1); s = al > best; best = np.where(s, al, best); ton = np.where(s, (np.sin(i * 12.9 + j * 78.2) * 43758.5) % 1, ton)
    v = best < 0; sc, me, ch = (np.broadcast_to(esa(c), (len(x), 3)) for c in TINTE['maglia']); g = rumore(p.P, 30, 3, 44); cav = 1 - p.AO; c = mix(sc, me, liscio(best * .9 + .3 * (ton - .5) + .4 * (g - .5) - .5 * cav, .15, .8)); c = mix(c, ch, liscio(best, .78, 1.) * .6); c = np.where(v[:, None], esa('#0A0A0B'), c); ru = liscio(g + .3 * ton + .3 * cav, .78, 1.05); c = mix(c, np.broadcast_to(esa('#3E281B'), c.shape), ru * .55 * ~v); r = np.where(v, .95, .42 + .2 * (1 - best) + .3 * ru); m = np.where(v, 0., 1 - .7 * ru); h = np.where(v, -.0012, .0011 * best - .0004); c, r, m = _sporco(p, c, r, m); return c, np.clip(r, 0, 1), m, h
def cera(p):
    sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE['cera']); g = rumore(p.P, 30, 4, 51); f = rumore(p.P, 160, 3, 52); cav = 1 - p.AO; c = mix(sc, me, liscio(.6 + .6 * (g - .5) - .8 * cav, .1, .75)); c = mix(c, ch, liscio(p.CU + .5 * p.BO + .4 * (f - .5), .35, .9) * .6); s = liscio(rumore(p.P, 55, 3, 53) + .4 * cav, .62, .95); c = mix(c, np.broadcast_to(esa('#5A4630'), c.shape), s * .45); return c, np.clip(.38 + .25 * f + .25 * s, 0, 1), np.zeros(len(c)), .00025 * (f - .5)
def legno(p): sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE['legno']); v = rumore(p.P, (90, 90, 5), 4, 61); c = mix(sc, me, liscio(v, .3, .7)); c = mix(c, ch, np.clip(p.BO + p.CU, 0, 1) * .5); return c * (1 - .4 * (1 - p.AO))[:, None], .7 + .2 * (v - .5), np.zeros(len(c)), .0004 * (v - .5)
def nero(p): c = np.broadcast_to(esa('#08080A'), (len(p.P), 3)).copy(); return c, np.full(len(c), .95), np.zeros(len(c)), np.zeros(len(c))
def pelle(p): sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in TINTE['pelle']); g = rumore(p.P, 60, 4, 71); return mix(me, mix(sc, ch, g), .5), np.full(len(p.P), .55), np.zeros(len(p.P)), .0001 * (rumore(p.P, 900, 2, 72) - .5)
def ruggine(p): f = rumore(p.P, 260, 3, 81); return mix(np.broadcast_to(esa('#291811'), (len(f), 3)), np.broadcast_to(esa('#66402A'), (len(f), 3)), f), .85 + .1 * f, .08 * np.ones(len(f)), .0002 * f
def fuliggine(p): c = np.broadcast_to(esa('#0D0B0A'), (len(p.P), 3)).copy(); return c, np.full(len(c), .9), np.zeros(len(c)), np.zeros(len(c))
def sangue(p): f = rumore(p.P, 120, 3, 91); return mix(np.broadcast_to(esa('#1C0505'), (len(f), 3)), np.broadcast_to(esa('#4A0C0B'), (len(f), 3)), f), .45 + .3 * f, np.zeros(len(f)), .00005 * f
MATERIALI = dict(acciaio=acciaio, acciaio_scuro=acciaio_scuro, ferro=ferro, lama=lama, ottone=ottone, cuoio=cuoio, cuoio_chiaro=cuoio_chiaro, lana=lana, lana_scura=lana_scura, lino=lino, corda=corda, maglia=maglia, cera=cera, legno=legno, nero=nero, pelle=pelle, ruggine=ruggine, fuliggine=fuliggine, sangue=sangue)
