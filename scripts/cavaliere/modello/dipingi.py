# dipingi.py: i materiali del cavaliere, dipinti in numpy per ogni texel. Il rumore è in 3D sulla posizione a riposo: niente cuciture.
# Ogni materiale prende un Punti (vedi sotto) e ritorna (colore sRGB 0..1, ruvidità, metallo, altezza in metri).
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

@nb.njit(parallel=True, fastmath=True, cache=True)
def _tagli(X, f, s, quanti, ang, sparso, lungo, largo):
    """colpi di lama: per ogni punto (profondità 0..1, sbavatura chiara sul labbro 0..1). X in metri nel piano del pezzo, f celle al metro, quanti 0..1 per punto, ang verso in radianti"""
    n = len(X); o = np.zeros((n, 2), np.float32)
    for q in nb.prange(n):
        x, y = X[q, 0] * f + 31.7, X[q, 1] * f + 17.3; i, j = int(np.floor(x)), int(np.floor(y))
        for u in (-1, 0, 1):
            for w in (-1, 0, 1):
                a, b = i + u, j + w
                if _h(a, b, 7, s) > quanti[q]: continue
                t = ang + (_h(a, b, 3, s) - .5) * sparso; L = lungo * (.35 + .9 * _h(a, b, 4, s)) * f; dx, dy = x - a - _h(a, b, 1, s), y - b - _h(a, b, 2, s); l = dx * np.cos(t) + dy * np.sin(t); e = l / L
                if abs(e) > 1: continue
                d = (-dx * np.sin(t) + dy * np.cos(t) + .25 * (_h(a, b, 5, s) - .5) * l * l) / f; k = 1 - e * e; r = largo * (.5 + .8 * _h(a, b, 6, s)) * (.35 + .65 * k); z = d / r
                if abs(z) < 1: v = (1 - z * z) * k; o[q, 0] = max(o[q, 0], v)
                v = np.exp(-((z - 1.7) / .7) ** 2) * k; o[q, 1] = max(o[q, 1], v)
    return o
@nb.njit(parallel=True, fastmath=True, cache=True)
def _botte(P, f, s, quanti, rmin, rmax):
    """ammaccature tonde: profondità in metri. P in metri (3D), f celle al metro"""
    n = len(P); o = np.zeros(n, np.float32)
    for q in nb.prange(n):
        x, y, z = P[q, 0] * f + 3.1, P[q, 1] * f + 8.7, P[q, 2] * f + 5.9; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); t = 0.
        for u in (-1, 0, 1):
            for w in (-1, 0, 1):
                for v in (-1, 0, 1):
                    a, b, c = i + u, j + w, k + v
                    if _h(a, b, c, s + 4) > quanti: continue
                    dx, dy, dz = x - a - _h(a, b, c, s), y - b - _h(a, b, c, s + 1), z - c - _h(a, b, c, s + 2); g = _h(a, b, c, s + 3); r = rmin + (rmax - rmin) * g * g; d = (dx * dx + dy * dy + dz * dz) / (f * f) / (r * r)
                    if d < 1: t += r * (.05 + .07 * _h(a, b, c, s + 5)) * (1 - d) ** 2
        o[q] = t
    return o

# palette: scuro, medio, chiaro (sRGB) - la fissa la scheda del personaggio
TINTE = dict(acciaio=('#413E39', '#857F75', '#C8C2B6'), acciaio_scuro=('#282624', '#56524C', '#98938A'), ottone=('#35281A', '#7D6037', '#C49D62'), cuoio=('#1E1511', '#432F24', '#6E4E38'), cuoio_chiaro=('#38271D', '#6E4E38', '#97745A'), lana=('#261214', '#4C2326', '#774642'), lana_scura=('#171412', '#332D2A', '#574F48'), lino=('#2A251E', '#574F42', '#8A7F6D'),
             cera=('#755C3C', '#BFA678', '#E6D6B0'), maglia=('#1F1E1D', '#66635E', '#A9A59C'), nero=('#070708', '#0D0D0F', '#17171A'), ferro=('#1D1B1A', '#3B3937', '#6C6864'), legno=('#1D130C', '#3A2718', '#5C4029'), pelle=('#7A5040', '#B07F66', '#D2A387'), lama=('#5C5C5A', '#A6A6A2', '#E6E6E1'), vetro=('#1A0E06', '#5A2E10', '#B4682A'), corda=('#3A2E1E', '#6B573B', '#94805E'))

# campi nuovi: chi non li dà (vecchi chiamanti) riceve questi valori neutri
_NEUTRI = dict(RO=0., DO=1., AC=1., CN=0., V1=0., V2=0., V3=0., BZ=1., COLA=0., CAL=0.)
class Punti:
    """tutto quello che serve a un materiale: P posizione a riposo (z su), N normale, XY metri nel piano del pezzo, AO ombra larga 0..1, CU curvatura (+ sporgente) 0..1, BO vicinanza a un orlo 0..1, H altezza disegnata (m).
    In più: RO 1 sull'orlo arrotolato, DO metri dall'orlo, AC ombra di contatto 0..1 (1 = libero), CN incavo 0..1, V1 V2 V3 numeri del pezzo -1..1 (tono, ruvidità, altro), BZ quanto è martellato, COLA sporco che scende da ribattini e bordi 0..1, CAL calore dei ceri 0..1"""
    def __init__(s, **k): s.__dict__.update(k)
    def __getitem__(s, m): return Punti(**{k: (v[m] if isinstance(v, np.ndarray) else v) for k, v in s.__dict__.items()})
    def __getattr__(s, n):
        if n in _NEUTRI and 'P' in s.__dict__: v = np.full(len(s.__dict__['P']), _NEUTRI[n], np.float32); s.__dict__[n] = v; return v
        raise AttributeError(n)
def _b(h, n): return np.broadcast_to(esa(h), (n, 3))
def _tre(t, n): return tuple(_b(c, n) for c in TINTE[t])
def _piano(p): return np.c_[p.XY[:, 0] + 3.7 * p.V2, p.XY[:, 1] + 2.9 * p.V3, np.zeros(len(p.XY))]      # il piano del pezzo, spostato pezzo per pezzo: due pezzi uguali non hanno gli stessi segni

def _calore(c, r, x):
    """colori del rinvenimento: paglia, bronzo, viola, azzurro, poi fuliggine dove la fiamma lecca. x 0..1"""
    n = len(c); g = lambda a, b: np.exp(-((x - a) / b) ** 2)
    for a, b, t, k in ((.30, .10, (1.10, 1.0, .74), .55), (.46, .10, (1.02, .80, .60), .70), (.60, .09, (.86, .76, .78), .45), (.76, .12, (.74, .80, .90), .55)): c = c * (1 + (np.array(t, np.float32) - 1) * (g(a, b) * k)[:, None])
    s = liscio(x, .80, 1.02); return mix(c, _b('#14110F', n), s * .8), r + .25 * s, s

def _metallo(p, tinta, seme, ruvido=(.30, .62), ruggine=.35, bozze=1.0, graffi=1.0, spazz=1.0, orli=1.0):
    P = p.P; n = len(P); sc, me, ch = _tre(tinta, n); g = rumore(P, 8, 3, seme); m = rumore(P, 38, 4, seme + 50); f = rumore(P, 230, 3, seme + 90); Q = _piano(p); u = rumore(P, 120, 2, seme + 130); gm = liscio(rumore(P, 95, 3, seme + 240, .6) + .22 * (f - .5) + .30 * (g - .5), .45, .555) - .5; cura = .45 + .55 * np.minimum(p.BZ, 1)
    cav = np.clip(1 - p.AO, 0, 1); con = np.clip(1 - p.AC, 0, 1); scava = np.clip(-p.H / .0006, 0, 1); spor = np.clip(p.H / .0012, 0, 1); RO = p.RO * orli; fac = 1 - RO
    spz = rumore(Q, (30, 460, 1), 3, seme + 3, .6)
    # aloni: acqua e olio asciugati sul ferro, dentro più scuro e ruvido, con il contorno netto; macchie piccole dello stesso tipo
    al = rumore(P + .05 * np.stack([rumore(P, 13, 2, seme + k) - .5 for k in (201, 202, 203)], 1), 13, 4, seme + 210, .55); filo = np.exp(-((al - .545) / .010) ** 2) * fac; dentro = liscio(al, .53, .56) * fac; mc = liscio(rumore(P, 52, 3, seme + 220, .55) + .22 * (g - .5) + .18 * cav, .580, .625) * fac
    # dove due lame sfregano (la fascia appena fuori da quella che copre), sui colmi e a chiazze larghe dove passa lo straccio: lucido
    sfr = liscio(con + .25 * (m - .5), .06, .22) * (1 - liscio(con, .30, .60)) * fac; zona = liscio(rumore(P, 17, 3, seme + 170) + .20 * (u - .5), .50, .58); col = liscio(p.CU * 1.1 + .35 * spor + .45 * (u - .5), .42, .95) * fac * (.35 + .65 * zona)
    acq = rumore(P * np.array([1, 1, .09]), 55, 3, seme + 62) - .5; t = np.clip(.62 + .27 * p.V1 + .22 * (g - .5) + .10 * (m - .5) - .13 * cura * gm + .28 * (f - .5) + .26 * acq + .10 * sfr + .05 * zona - .46 * cav - .50 * con - .5 * scava - .07 * dentro - .07 * filo - .08 * mc, 0, 1.3); c = mix(sc, me, np.minimum(t, 1) ** .9); c = mix(c, ch, np.clip(.8 * (t - .72), 0, .45)); q = .09 * p.V3; c = c * (1 + .15 * spazz * (spz - .5) + np.stack([q, .15 * q, -q], 0)).T; c = mix(c, ch, col * .42)
    r = np.clip(.46 + .24 * p.V2 + .20 * (m - .5) + .26 * (g - .5) + .26 * cura * gm + .50 * (f - .5) + .45 * acq + .20 * dentro + .14 * mc + .35 * cav + .32 * con - .40 * sfr - .18 * zona - .34 * col + .34 * (spz - .5) * spazz, 0, 1); r = ruvido[0] + (ruvido[1] - ruvido[0]) * r; me_ = 1 - .12 * mc; h = np.zeros(n, np.float32)
    # martellature: onde larghe e basse che rompono i riflessi, poi colpi tondi
    if bozze: h += bozze * p.BZ * fac * (.00080 * (rumore(P, 24, 2, seme + 5, .40) - .5) + .00036 * (rumore(P, 78, 2, seme + 7) - .5) - .00030 * (g - .5)) - bozze * .000022 * fac * gm; h -= bozze * fac * np.minimum(p.BZ, 1.4) * _botte(np.asarray(P, np.float64), 22., seme + 6, .22, .006, .017)
    pu = celle(P, 260, seme + 8); bu = liscio(pu[:, 0], .36, .10) * (pu[:, 2] > .74) * liscio(al + .25 * cav, .52, .62); h -= .00020 * bu; c = c * (1 - .42 * bu)[:, None]; r = r + .22 * bu
    # graffi fini: rumore molto allungato tagliato in cima, in tre direzioni; colpi di lama: pochi, più a sinistra, quasi tutti in diagonale
    if graffi:
        for a, ss in ((.5, 11), (2.2, 12), (-.35, 13)):
            R = np.c_[Q[:, 0] * np.cos(a) - Q[:, 1] * np.sin(a), Q[:, 0] * np.sin(a) + Q[:, 1] * np.cos(a), Q[:, 2]]; q = rumore(R, (15, 400, 1), 1, seme + ss); q2 = rumore(R, (5, 40, 1), 2, seme + ss + 20); gr = liscio(q, .80, .99) * liscio(q2, .50, .62) * graffi * fac; h -= .00012 * gr; c = mix(c, ch, gr * .42); r = r * (1 - .24 * gr)
        k = _tagli(np.asarray(Q[:, :2], np.float64), 13., seme + 31, np.where(P[:, 0] > .05, .20, .09) * graffi, .75, 1.1, .034, .0013); ta, lab = k[:, 0] * fac, k[:, 1] * fac; h += -.00055 * ta + .00020 * lab; c = mix(c, _b('#1C1815', n), ta * .55); c = mix(c, ch, lab * .50 * (.4 + .6 * u)); r = r + .12 * ta - .10 * lab
    # sporco: patina bruna negli incavi, solco nero accanto all'orlo, colature sotto ribattini e bordi
    stri = rumore(P * np.array([1, 1, .07]), 150, 3, seme + 61); gola = np.exp(-p.DO / .0032) * fac * np.clip(.25 + 1.1 * (u - .25), 0, 1); cola = np.clip(p.COLA * (.15 + 1.7 * liscio(stri, .34, .66)), 0, 1) * fac
    pat = liscio(1.0 * cav + 1.0 * con + .55 * scava + .45 * (m - .5) + .25 * (f - .5), .30, .95); c = mix(c, _b('#1A130E', n), np.clip(.66 * pat + .55 * gola, 0, .85)); c = mix(c, _b('#2B2019', n), .62 * cola); r = r + .20 * pat + .18 * gola + .20 * cola; me_ = me_ - .45 * pat - .35 * gola - .40 * cola
    if ruggine:
        sede = np.clip(.75 * np.exp(-p.DO / .007) * fac + 1.0 * cola + .55 * con + .5 * scava, 0, 1); pt = celle(P, 210, seme + 90); pt = liscio(pt[:, 0] + .25 * (f - .5), .40, .16) * (pt[:, 2] > .80) * liscio(rumore(P, 19, 3, seme + 91) + .10 * (m - .5) + .12 * cav, .60, .66) * fac; k = np.maximum(liscio(.45 * m + .30 * f + .22 * g + .52 * sede, .92 - .30 * ruggine, 1.05 - .30 * ruggine), .85 * pt * min(1, 3 * ruggine)); rc = mix(_b('#2C1A12', n), _b('#6A4128', n), liscio(f, .3, .7)); c = mix(c, rc, k * .80); r = r * (1 - k) + .88 * k; me_ = me_ * (1 - .85 * k); h += k * .00016 * (f - .3)
    # orlo arrotolato: brunito, più scuro e ruvido della piastra; consumato solo a tratti, dove battono mani e colpi, e mai fino al bianco
    if orli:
        sch = liscio(rumore(P, 21, 2, seme + 140) + .30 * (u - .5) + .12 * (f - .5) - .25 * cav, .55, .64); br = np.clip(.50 + .55 * (m - .5) + .5 * (u - .5), 0, 1); c = mix(c, mix(mix(c, sc, .55), _b('#241C16', n), .40 * br), RO); c = mix(c, me, RO * sch * .75); r = mix(r, mix(.68 + .16 * (f - .5) + .10 * (m - .5), .46 + .12 * (f - .5), sch), RO)
    if np.any(p.CAL > .02): c, r, s = _calore(c, r, np.clip(p.CAL + .22 * (g - .5) + .16 * (m - .5), 0, 1.1) * (p.CAL > .02)); me_ = me_ * (1 - .7 * s)
    return c.astype(np.float32), np.clip(r, .12, 1).astype(np.float32), np.clip(me_, 0, 1).astype(np.float32), h.astype(np.float32)

def _sporco(p, c, r, m, seme=7, forza=1.0):
    """fango fino a una spanna da terra, schizzi e polvere più su, polvere sulle facce che guardano in alto"""
    P = p.P; n = len(P); g = rumore(P, 16, 4, seme); f = rumore(P, 90, 3, seme + 9); z = P[:, 2]; fa = mix(_b('#1F1812', n), _b('#4A3B2B', n), f)
    k = liscio(.150 - z + .20 * (g - .5) + .05 * (f - .5), -.02, .07) * (.62 + .5 * f); po = liscio(.50 - z + .40 * (g - .5) + .20 * (f - .5), 0, .50) * (.22 + .55 * liscio(f, .4, .72)); ce = celle(P, 75, seme + 21); sp = liscio(ce[:, 0], .30, .16) * (ce[:, 2] > .90 + .1 * np.clip(z / .5, 0, 1)) * (z < .5)
    k = np.clip(np.maximum(np.maximum(k, po), .7 * sp) * forza, 0, .92); c = mix(c, fa, k); r = r * (1 - k) + .93 * k; m = m * (1 - k); d = liscio(p.N[:, 2] + .5 * (g - .5) + .3 * (f - .5), .55, 1.05) * .22 * forza; return mix(c, _b('#6A6156', n), d), r * (1 - d) + .95 * d, m * (1 - .7 * d)

def acciaio(p): c, r, m, h = _metallo(p, 'acciaio', 1, (.32, .70), .30); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def acciaio_scuro(p): c, r, m, h = _metallo(p, 'acciaio_scuro', 2, (.38, .74), .38); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def ferro(p): c, r, m, h = _metallo(p, 'ferro', 3, (.45, .78), .60, 1.2); c, r, m = _sporco(p, c, r, m); return c, r, m, h
def lama(p): c, r, m, h = _metallo(p, 'lama', 4, (.20, .48), .06, .20, 1.2, 1.6, .3); return c, r, m, h
def ottone(p):
    c, r, m, h = _metallo(p, 'ottone', 5, (.32, .64), 0, .4, .6); k = liscio((1 - p.AO) + .5 * (1 - p.AC) + .6 * (rumore(p.P, 70, 3, 77) - .5) + .4 * np.clip(-p.H / .0005, 0, 1), .40, .95); c = mix(c, _b('#24281C', len(c)), k * .7); c, r, m = _sporco(p, c, r, m, forza=.7); return c, np.clip(r + .2 * k, 0, 1), m * (1 - .6 * k), h
def _cuoio(p, tinta, seme):
    """cuoio vecchio: scuro e bruciato ai bordi, chiaro e lucido dove ha sfregato, crepe dove si piega"""
    P = p.P; n = len(P); sc, me, ch = _tre(tinta, n); g = rumore(P, 14, 3, seme); m = rumore(P, 60, 3, seme + 1); f = rumore(P, 330, 2, seme + 5); cr = celle(P, 150, seme + 3); cav = np.clip(1 - p.AO, 0, 1); con = np.clip(1 - p.AC, 0, 1); ri = 1 - np.abs(2 * rumore(P, 95, 3, seme + 11) - 1)
    crep = liscio(cr[:, 1] - cr[:, 0], .10, .0) * liscio(g + .4 * (m - .5), .52, .68) * liscio(rumore(P, 210, 2, seme + 17), .44, .62); piega = liscio(ri, .82, .97) * liscio(m, .42, .62); bo = np.clip(p.BO, 0, 1); CU = p.CU * (1 - p.RO); cons = liscio(.9 * CU + .55 * np.clip(p.H / .002, 0, 1) + .75 * (m - .5) + .55 * (g - .5) + .24 * (1 - bo), .30, .74); lucid = liscio(rumore(P, 24, 3, seme + 8) + .35 * CU - .5 * cav, .47, .62); mac = liscio(rumore(P, 40, 3, seme + 14), .57, .63)
    t = np.clip(.52 + .20 * p.V1 + .75 * (g - .5) + .50 * (m - .5) + .28 * (f - .5) - .45 * cav - .55 * con - .20 * mac, 0, 1); c = mix(sc, me, t); c = mix(c, ch, cons * .50); c = c * (1 - .34 * crep - .20 * piega - .50 * bo * (.6 + .8 * (m - .2)))[:, None] * (1 - .30 * p.RO)[:, None]; sgr = liscio(bo * (.3 + 1.2 * f) * liscio(g, .47, .62), .50, .85) * (1 - .8 * p.RO); c = mix(c, ch, sgr * .45)
    r = np.clip(.74 + .20 * (m - .5) + .25 * (f - .5) - .27 * lucid - .10 * cons + .16 * crep + .12 * cav + .12 * p.RO, .36, 1); h = .00022 * (f - .5) - .00026 * crep - .00022 * piega + .0004 * (m - .5); cola = np.clip(p.COLA * .8, 0, 1); c = c * (1 - .3 * cola)[:, None]; c, r, _ = _sporco(p, c, r, np.zeros(n)); return c, r, np.zeros(n), h
def cuoio(p): return _cuoio(p, 'cuoio', 21)
def cuoio_chiaro(p): return _cuoio(p, 'cuoio_chiaro', 22)
def _tessuto(p, tinta, seme, passo=.0026, sbiadito=.6, ruvido=.93):
    """stoffa grossa tessuta a mano: fili di spessore e tinta diversi (si leggono come striature), saia in diagonale; scolorita sulle pieghe, consumata agli orli, macchiata e sporca in basso"""
    P = p.P; n = len(P); sc, me, ch = _tre(tinta, n); Q = p.XY; w = rumore(P, 22, 2, seme) * 1.6; x, y = Q[:, 0] / passo + w, Q[:, 1] / passo + .6 * w; z0 = np.zeros(n); u3 = np.ones(3); tr = .55 * _val(np.c_[x, y * .035, z0], u3, seme + 11) + .45 * _val(np.c_[x * .45, y * .02, z0], u3, seme + 13); td = .55 * _val(np.c_[x * .035, y, z0], u3, seme + 12) + .45 * _val(np.c_[x * .02, y * .45, z0], u3, seme + 14)
    tw = .5 + .5 * np.cos(2 * np.pi * (x + y * .5)); g = rumore(P, 6, 3, seme + 2); m = rumore(P, 34, 4, seme + 4); f = rumore(P, 420, 2, seme + 6); cav = np.clip(1 - p.AO, 0, 1); al = rumore(P + .06 * (np.stack([m, g, f], 1) - .5), (11, 11, 7), 4, seme + 21, .55); filo = np.exp(-((al - .56) / .012) ** 2); mac = liscio(rumore(P, (30, 30, 20), 4, seme + 23, .55) + .16 * (.8 - P[:, 2]), .585, .64)
    t = np.clip(.60 + .10 * p.V1 + .62 * (g - .5) + .40 * (m - .5) + .60 * (tr - .5) + .38 * (td - .5) + .34 * (f - .5) - .70 * cav - .40 * p.CN - .16 * liscio(al, .55, .58) - .14 * filo - .20 * mac, 0, 1); c = mix(sc, me, t); luc = np.clip(sbiadito * liscio(.50 * g + .30 * m + .95 * p.CU * (1 - p.RO) + .24 * (td - .5) + .26 * (tr - .5) + .14 * f, .50, 1.05), 0, 1); c = mix(c, ch, luc); c = c * (.90 + .10 * tw + .20 * (f - .5))[:, None]
    # orlo: consumato e sporco, con qualche filo chiaro
    bo = np.clip(p.BO, 0, 1); c = c * ((1 - .42 * bo * (.5 + 1.2 * (m - .2))) * (1 - .25 * p.RO))[:, None]; c = mix(c, ch, bo * liscio(f + .4 * (tr - .5), .62, .82) * .40 * (1 - .7 * p.RO)); unto = liscio(rumore(P, 13, 3, seme + 31) + .25 * (m - .5), .58, .72)
    h = .00020 * tw + .00080 * (tr - .5) + .00060 * (td - .5) + .00034 * (f - .5) + .0011 * (m - .5); r = np.clip(ruvido + .01 + .12 * (m - .5) + .18 * (f - .5) - .16 * unto - .06 * luc + .05 * cav, .5, 1); c, r, _ = _sporco(p, c * (1 - .16 * unto)[:, None], r, np.zeros(n), forza=1.0); return c, r, np.zeros(n), h
def lana(p): return _tessuto(p, 'lana', 31, .0036)
def lana_scura(p): return _tessuto(p, 'lana_scura', 32, .0034, .45)
def lino(p): return _tessuto(p, 'lino', 33, .0030, .5)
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
def vetro(p):
    """vetro soffiato spesso, opaco (il gioco non ha trasparenza: liquido e livello sono nella Tela): lucido, con ditate e polvere negli angoli"""
    sc, me, ch = _tre('vetro', len(p.P)); g = rumore(p.P, 70, 3, 101); f = rumore(p.P, 420, 2, 102); cav = np.clip(1 - p.AO, 0, 1); c = mix(mix(sc, me, liscio(g - .5 * cav, .25, .75)), ch, .35 * p.CU); s = liscio(g + .35 * (f - .5) + .45 * cav, .56, .92); return c, np.clip(.10 + .26 * s, .06, 1), np.full(len(c), .30) * (1 - .7 * s), .00003 * (g - .5)
MATERIALI = dict(vetro=vetro, acciaio=acciaio, acciaio_scuro=acciaio_scuro, ferro=ferro, lama=lama, ottone=ottone, cuoio=cuoio, cuoio_chiaro=cuoio_chiaro, lana=lana, lana_scura=lana_scura, lino=lino, corda=corda, maglia=maglia, cera=cera, legno=legno, nero=nero, pelle=pelle, ruggine=ruggine, fuliggine=fuliggine, sangue=sangue)
