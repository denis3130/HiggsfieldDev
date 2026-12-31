"""Pittura degli arredi: strati di materiali veri (foto ambientCG, CC0), usura sugli spigoli, sporco negli angoli, polvere
dall'alto, scritte. Lavora sui pixel di un Atlante. Colori in sRGB 0..1, rilievo in metri."""
import math, os, glob, sys
import numpy as np, cv2
from numba import njit
from scipy import ndimage
cv2.setNumThreads(1)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import esporta
FOTO = ['/opt/asset/guscio/acg', '/opt/asset/arredi_vari/acg']


def rgb(*c):
    """rgb(205, 208, 205) oppure rgb('c8ccc8') -> 0..1"""
    if len(c) == 1 and isinstance(c[0], str): c = [int(c[0][i:i + 2], 16) for i in (0, 2, 4)]
    elif len(c) == 1: c = c[0]
    return np.array(c, np.float32) / 255


def in_lineare(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4).astype(np.float32)
def in_srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055).astype(np.float32)
def salto(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def misto(a, b, k): k = np.asarray(k, np.float32); return a + (b - a) * (k[:, None] if np.ndim(a) == 2 or np.ndim(b) == 2 or (np.ndim(b) == 1 and len(b) == 3 and len(k) != 3) else k)


@njit(cache=True, fastmath=True)
def _fbm(P, sx, sy, sz, ott, seme):
    n = len(P); R = np.empty(n, np.float32)
    for i in range(n):
        x, y, z = P[i, 0] * sx + 100.3, P[i, 1] * sy + 100.7, P[i, 2] * sz + 100.1; a = .5; s = 0.; t = 0.
        for o in range(ott):
            xi, yi, zi = math.floor(x), math.floor(y), math.floor(z); fx, fy, fz = x - xi, y - yi, z - zi; ux, uy, uz = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10), fz * fz * fz * (fz * (fz * 6 - 15) + 10); v = 0.
            for d in range(8):
                dx, dy, dz = d & 1, (d >> 1) & 1, d >> 2; h = (np.int64(xi) + dx) * 374761393 + (np.int64(yi) + dy) * 668265263 + (np.int64(zi) + dz) * 2147483647 + (seme + o) * 1274126177; h = (h ^ ((h >> 13) & 0x7ffff)) * 1103515245; h = (h ^ (h >> 16)) & 0xffff
                v += (h / 65535.) * (ux if dx else 1 - ux) * (uy if dy else 1 - uy) * (uz if dz else 1 - uz)
            s += a * v; t += a; a *= .55; x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z = z * 2.03 + 9.7
        R[i] = s / t
    return R


@njit(cache=True, fastmath=True)
def _bilin(I, x, y, giro):
    """x, y in pixel (centro del primo pixel = 0). giro: ripete l'immagine, se no la ferma al bordo."""
    h, w, c = I.shape; n = len(x); R = np.empty((n, c), np.float32)
    for i in range(n):
        x0, y0 = math.floor(x[i]), math.floor(y[i]); fx, fy = x[i] - x0, y[i] - y0; a, b, d, e = int(x0), int(y0), int(x0) + 1, int(y0) + 1
        if giro: a %= w; d %= w; b %= h; e %= h
        else: a = min(max(a, 0), w - 1); d = min(max(d, 0), w - 1); b = min(max(b, 0), h - 1); e = min(max(e, 0), h - 1)
        for k in range(c): R[i, k] = (I[b, a, k] * (1 - fx) + I[b, d, k] * fx) * (1 - fy) + (I[e, a, k] * (1 - fx) + I[e, d, k] * fx) * fy
    return R


_foto = {}
def leggi_foto(nome, canale):
    k = (nome, canale)
    if k not in _foto:
        f = next((g[0] for d in FOTO for g in [sorted(glob.glob(f'{d}/{nome}/*_{canale}.*'))] if g), None)
        if f is None: raise FileNotFoundError(f'{nome} {canale}')
        im = cv2.imread(f, cv2.IMREAD_COLOR); _foto[k] = [cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32) / 255]
    return _foto[k]


def _livello(cat, l):
    while len(cat) <= l:
        a = cat[-1]; h, w = max(1, a.shape[0] // 2), max(1, a.shape[1] // 2); b = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); cat.append(b[..., None] if b.ndim == 2 else b)
        if h == 1 and w == 1: break
    return cat[min(l, len(cat) - 1)]


def quanto_basta(im, soglia, minimo):
    """Dimezza la mappa finche' non si nota (errore in 1/255 sul 95% dei punti diversi dal fondo), mai sotto il lato minimo."""
    im = im.astype(np.float32); r = im; pieni = np.abs(im - np.median(im.reshape(-1, 3)[::7], 0)).max(2) > .02
    while len(r) > minimo:
        p = cv2.resize(r, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); e = np.abs(cv2.resize(p, im.shape[1::-1]) - im).max(2)[pieni]
        if len(e) and np.percentile(e, 95) * 255 > soglia: break
        r = p
    return r


class Tela:
    def __init__(s, A):
        s.A = A; n = A.n; s.n = n; s.P, s.N, s.U, s.k = A.P, A.N, A.U, A.k; s.ao, s.sp, s.cv = A.ao, A.sp, A.cv
        s.C = np.full((n, 3), .5, np.float32); s.R = np.full(n, .6, np.float32); s.M = np.zeros(n, np.float32); s.H = np.zeros(n, np.float32); s.Su = np.zeros(n, np.float32); s.Sv = np.zeros(n, np.float32)
        s.oc = np.ones(n, np.float32); s.E = None; s.T = None; s.px = A.px_m[A.k].astype(np.float32)
        r = np.random.default_rng(7); s._sposta = np.array([r.random(2) + [.37 * A.pezze[i].caso, .61 * A.pezze[i].caso] for i in A.uni], np.float32); s.crediti = {}

    # -- scegliere i pixel
    def dove(s, mat=None, zona=None, se=None):
        """Indici dei pixel di certi materiali o zone (nome, elenco o inizio del nome con *)."""
        def va(x, q): q = [q] if isinstance(q, str) else q; return any(x == y or (y.endswith('*') and x.startswith(y[:-1])) for y in q)
        l = np.array([(mat is None or va(p.mat, mat)) and (zona is None or va(p.zona, zona)) and (se is None or bool(se(p))) for p in (s.A.pezze[i] for i in s.A.uni)]); return np.flatnonzero(l[s.k])

    def rum(s, i, scala, ott=4, seme=0, stira=(1, 1, 1)):
        """Rumore continuo nello spazio, 0..1 (media .5). scala: quante macchie per metro."""
        return _fbm(s.P[i], scala * stira[0], scala * stira[1], scala * stira[2], ott, seme)

    def rum_uv(s, i, su, sv, ott=4, seme=0):
        """Rumore lungo le uv in metri della pezza: diverso da pezza a pezza."""
        q = np.concatenate([s.U[i], (s.k[i] * 7.31 + seme)[:, None].astype(np.float32)], 1); return _fbm(q, su, sv, 1., ott, seme)

    def foto(s, i, nome, canale='Color', passo=1., ruota=0, fermo=False, da=None):
        """Valori della foto di un materiale, `passo` metri per ripetizione. Con da='P' la appoggia nello spazio (continua tra le facce)."""
        s.crediti[nome] = 1; cat = leggi_foto(nome, canale); h, w = cat[0].shape[:2]; l = max(0, int(round(math.log2(max(1., w / (passo * float(np.median(s.px[i[::97]])) if len(i) else 1.)))))) if len(i) else 0; I = _livello(cat, l); U = s.U[i] if da is None else s.scatola_uv(i)
        if ruota: U = np.stack([U[:, 1], -U[:, 0]], 1)
        q = U / passo + (0 if fermo else s._sposta[s.k[i]]); return _bilin(I, q[:, 0] * I.shape[1] - .5, -q[:, 1] * I.shape[0] * w / h - .5, True)

    def scatola_uv(s, i):
        N, P = np.abs(s.N[i]), s.P[i]; a = N.argmax(1); return np.where((a == 0)[:, None], P[:, [1, 2]], np.where((a == 1)[:, None], P[:, [0, 2]], P[:, [0, 1]]))

    def rilievo(s, i, nome, passo=1., forza=1., ruota=0, fermo=False):
        """Aggiunge il rilievo fine della foto (mappa normale)."""
        n = s.foto(i, nome, 'NormalGL', passo, ruota, fermo) * 2 - 1; z = np.maximum(n[:, 2], .25); a, b = -n[:, 0] / z * forza, -n[:, 1] / z * forza
        if ruota: a, b = -b, a
        s.Su[i] += a; s.Sv[i] += b

    # -- metodi base
    def tinta(s, i, c, k=1.):
        s.C[i] = misto(s.C[i], np.asarray(c, np.float32), np.broadcast_to(np.asarray(k, np.float32), (len(i),)))

    def velo(s, i, k, c=None, ruv=None, met=None):
        """Stende uno strato con forza k (0..1 per pixel)."""
        k = np.broadcast_to(np.asarray(k, np.float32), (len(i),))
        if c is not None: s.C[i] = s.C[i] + (np.asarray(c, np.float32) - s.C[i]) * k[:, None]
        if ruv is not None: s.R[i] += (ruv - s.R[i]) * k
        if met is not None: s.M[i] += (met - s.M[i]) * k

    # -- materiali
    def vernice(s, i, c, ruv=.42, scheggia=.35, sotto=(92, 90, 87), graffi=.5, macchie=.05, seme=1, ruggine=0., largo=.004):
        """Lamiera verniciata a polvere: buccia d'arancia, graffi, scheggiature sugli spigoli che scoprono il metallo."""
        c = np.asarray(c, np.float32); a = s.rum(i, 2.2, 4, seme); b = s.rum(i, 14, 4, seme + 3); s.C[i] = c * (1 + (a - .5)[:, None] * 2 * macchie + (b - .5)[:, None] * macchie); s.M[i] = 0; g = s.foto(i, 'Fingerprints005', 'Opacity', .5)[:, 0]
        s.R[i] = ruv + (a - .5) * .14 + (b - .5) * .1 + g * .18; s.Su[i] += (s.rum_uv(i, 420, 420, 2, seme) - .5) * .035; s.Sv[i] += (s.rum_uv(i, 420, 420, 2, seme + 9) - .5) * .035
        if graffi: q = salto(s.foto(i, 'Scratches003', 'Opacity', .62)[:, 0], .2, .75) * graffi * salto(s.rum(i, 3.1, 3, seme + 21), .35, .7); s.velo(i, q * .55, np.clip(c * .75 + .22, 0, 1), ruv + .2); s.H[i] -= q * 2e-5
        if scheggia: s.scheggia(i, scheggia, sotto, largo, seme, ruggine)

    def scheggia(s, i, forza=.35, sotto=(92, 90, 87), largo=.0035, seme=1, ruggine=0., met=1.):
        """Vernice saltata: a tratti lungo gli spigoli e, piu' rara, qualche botta in mezzo alla lamiera."""
        n = s.rum(i, 170, 4, seme + 5); m = salto(s.rum(i, 7, 3, seme + 6), .62 - .3 * forza, .82 - .2 * forza); d = np.exp(-s.sp[i] / largo); q = salto(d * (.25 + .75 * m) + (n - .5) * 1.5 * (.3 + .7 * d), .80, .92) * salto(d, .04, .2) * (.25 + .75 * m)
        b = salto(s.rum(i, 38, 3, seme + 8), .83 - .06 * forza, .87 - .06 * forza) * salto(n, .4, .55) * forza; q = np.maximum(q, b); s.velo(i, q, rgb(sotto) * (.85 + .3 * n[:, None]), .42, met); s.H[i] -= q * 6e-5
        if ruggine: r = q * salto(s.rum(i, 26, 3, seme + 31), .66 - ruggine * .3, .84 - ruggine * .25); s.velo(i, r, s.foto(i, 'Rust007', 'Color', .5) * .8, .85, .15)

    def metallo(s, i, c=(188, 187, 184), ruv=.34, foto=None, passo=.5, righe=0., lungo='u', graffi=.5, macchie=.06, seme=1):
        """Metallo nudo. righe: forza della spazzolatura lungo u o v."""
        a = s.rum(i, 3, 4, seme); s.C[i] = rgb(c) * (1 + (a - .5)[:, None] * macchie * 2); s.M[i] = 1; s.R[i] = ruv + (a - .5) * .16 + s.foto(i, 'Fingerprints005', 'Opacity', .45)[:, 0] * .2
        if foto: f = s.foto(i, foto, 'Color', passo).mean(1); s.C[i] *= (.55 + .9 * f / max(.05, float(f.mean())) * .5)[:, None]; s.R[i] += (f - f.mean()) * -.25
        if righe: r = s.rum_uv(i, *((6, 900) if lungo == 'u' else (900, 6)), 3, seme); s.R[i] += (r - .5) * .22 * righe; s.C[i] *= (1 + (r - .5) * .16 * righe)[:, None]; (s.Sv if lungo == 'u' else s.Su)[i] += (r - .5) * .12 * righe
        if graffi: q = salto(s.foto(i, 'Scratches005', 'Opacity', .5)[:, 0], .15, .7) * graffi; s.velo(i, q * .4, rgb(215, 214, 210), ruv + .12); s.H[i] -= q * 1.5e-5

    def zincato(s, i, ruv=.46, passo=.45, seme=1, c=(180, 183, 185)):
        f = s.foto(i, 'SheetMetal002', 'Color', passo).mean(1); a = s.rum(i, 4, 4, seme); s.C[i] = rgb(c) * (.94 + .20 * (f - .75) / .25 + (a - .5) * .10)[:, None]; s.M[i] = .6; s.R[i] = ruv + (f - .8) * -.35 + (a - .5) * .16

    def plastica(s, i, c, ruv=.48, grana=.5, macchie=.03, graffi=.35, seme=1, lucida_usura=.3):
        c = np.asarray(c, np.float32); a = s.rum(i, 5, 4, seme); s.C[i] = c * (1 + (a - .5)[:, None] * 2 * macchie); s.M[i] = 0; s.R[i] = ruv + (a - .5) * .08 + s.foto(i, 'Fingerprints008', 'Opacity', .5)[:, 0] * .14
        if grana: s.Su[i] += (s.rum_uv(i, 1500, 1500, 2, seme) - .5) * .12 * grana; s.Sv[i] += (s.rum_uv(i, 1500, 1500, 2, seme + 4) - .5) * .12 * grana
        if graffi: q = salto(s.foto(i, 'Scratches002', 'Opacity', .55)[:, 0], .22, .8) * graffi * salto(s.rum(i, 4, 3, seme + 11), .4, .72); s.velo(i, q * .6, np.clip(c * .8 + .16, 0, 1), ruv + .18); s.H[i] -= q * 2e-5
        if lucida_usura: q = np.exp(-s.sp[i] / .006) * salto(s.rum(i, 30, 3, seme + 13), .4, .7) * lucida_usura; s.velo(i, q, np.clip(c * 1.08 + .02, 0, 1), max(.2, ruv - .16))

    def gomma(s, i, c=(34, 34, 35), ruv=.82, seme=1):
        a = s.rum(i, 18, 4, seme); s.C[i] = rgb(c) * (.85 + .4 * a[:, None]); s.R[i] = ruv + (a - .5) * .14; s.M[i] = 0; s.Su[i] += (s.rum_uv(i, 900, 900, 2, seme) - .5) * .14; s.Sv[i] += (s.rum_uv(i, 900, 900, 2, seme + 1) - .5) * .14

    def da_foto(s, i, nome, passo=1., ruota=0, ruv=None, rilievo=1., tinta=None, satura=1., lum=1., met=0., fermo=False):
        """Materiale preso per intero da una foto (legno, tessuto, pelle, cartone, ruggine...). tinta: colore medio voluto."""
        c = s.foto(i, nome, 'Color', passo, ruota, fermo)
        if tinta is not None: g = c @ np.array([.3, .59, .11], np.float32); m = float(leggi_foto(nome, 'Color')[0].reshape(-1, 3).mean(0) @ np.array([.3, .59, .11])); c = np.clip(rgb(tinta) * (g / max(m, .02))[:, None] * (1 - satura * .0), 0, 1)
        elif satura != 1: g = c.mean(1, keepdims=True); c = g + (c - g) * satura
        s.C[i] = np.clip(c * lum, 0, 1); s.M[i] = met; s.R[i] = s.foto(i, nome, 'Roughness', passo, ruota, fermo)[:, 0] if ruv is None else ruv
        if rilievo: s.rilievo(i, nome, passo, rilievo, ruota, fermo)

    def accartocciata(s, i, c=(214, 210, 200)):
        """Carta appallottolata: grinze della foto; su meta' delle facce si vede il lato stampato, con le righe che cambiano verso a ogni piega."""
        s.da_foto(i, 'Paper003', .11, tinta=c, ruv=.86, rilievo=1.1); n = s.N[i]; a = np.modf(np.abs(np.sin(n @ np.array([12.99, 78.23, 37.72], np.float32)) * 437.5))[0] * 2 * math.pi; d = np.cross(n, [.31, .52, .80]); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); g = d * np.cos(a)[:, None] + np.cross(n, d) * np.sin(a)[:, None]
        q = np.abs((s.P[i] * g).sum(1) / .0046 % 1 - .5); s.velo(i, salto(q, .26, .18) * salto(s.rum(i, 240, 1, 3), .40, .50) * (a < math.pi) * .5, rgb(70, 72, 80))

    # -- vecchiaia
    def polvere(s, i=None, forza=.5, c=(134, 126, 113), seme=40):
        i = np.arange(s.n) if i is None else i; q = salto(s.N[i][:, 2], .25, .95) * (.35 + .65 * s.ao[i]) * salto(s.rum(i, 7, 4, seme), .12, .8) * forza; g = s.foto(i, 'SurfaceImperfections002', 'Opacity', .6)[:, 0]; q = np.clip(q * (.55 + .9 * g), 0, .92); s.velo(i, q, rgb(c), .93, 0.)

    def sporco(s, i=None, forza=.5, c=(52, 44, 34), basso=.12, seme=50, angoli=1.):
        """Nero negli angoli e dove si appoggia lo zoccolo, a macchie."""
        i = np.arange(s.n) if i is None else i; n = s.rum(i, 11, 5, seme); f = s.foto(i, 'SurfaceImperfections014', 'Opacity', .7)[:, 0]; o = np.clip((1 - s.ao[i]) * 1.25 - .12, 0, 1) * angoli; q = salto(o + (n - .5) * .7 + (f - .4) * .4, .32, 1.05) * .75
        if basso: z = s.P[i][:, 2] - s.P[:, 2].min(); q = np.maximum(q, np.exp(-z / basso) * salto(n * .6 + f * .6, .35, .8) * .7)
        q = np.maximum(q, salto(f * .7 + n * .6, .78, 1.1) * .35); q = np.clip(q * forza, 0, .95); s.velo(i, q, rgb(c), .8); s.M[i] *= 1 - .75 * q; return q

    def colature(s, i, forza=.4, c=(70, 58, 42), seme=60, fitto=60, dall_alto=None):
        """Righe verticali di sporco sui fianchi."""
        v = 1 - np.abs(s.N[i][:, 2]); n = s.rum(i, fitto, 3, seme, (1, 1, .035)); m = s.rum(i, 5, 3, seme + 1); q = salto(n + (m - .5) * .55, .62, .86) * v * forza
        if dall_alto is not None: q *= np.exp(-np.maximum(0, dall_alto - s.P[i][:, 2]) / .35)
        s.velo(i, q, rgb(c), .75)

    def ditate(s, i=None, forza=.5, passo=.35, nome='Fingerprints003', scura=.12):
        i = np.arange(s.n) if i is None else i
        g = s.foto(i, nome, 'Opacity', passo)[:, 0] * forza; s.R[i] = np.clip(s.R[i] + g * .3, .04, 1); s.C[i] *= (1 - g * scura)[:, None]

    def ruggine(s, i, q, nome='Rust007', passo=.45):
        """Ruggine vera dove q e' alto (0..1)."""
        q = np.clip(q, 0, 1); s.velo(i, q, s.foto(i, nome, 'Color', passo), .88, .12); s.H[i] += q * (s.rum(i, 300, 3, 71) - .4) * 1.6e-4

    # -- disegni sulla pezza (coordinate uv in metri della pezza)
    def solco(s, i, d, largo=.002, fondo=.001, buio=.75):
        """Incavo dove la distanza d (metri) e' minore di largo/2."""
        q = 1 - salto(np.abs(d), largo * .25, largo * .75); s.H[i] -= q * fondo; s.oc[i] *= 1 - q * buio; s.C[i] *= (1 - q * buio * .7)[:, None]; return q

    def rialzo(s, i, dentro, alto=.001, sfuma=.0015):
        """dentro: distanza dal bordo (positiva dentro la sagoma). Solleva (o scava, se negativo) la sagoma."""
        s.H[i] += salto(dentro, -sfuma / 2, sfuma / 2) * alto

    def rett(s, i, x, y, w, h, r=0.):
        """Distanza con segno dal bordo di un rettangolo centrato in x,y (positiva dentro)."""
        q = np.abs(s.U[i] - np.array([x, y], np.float32)) - np.array([w / 2 - r, h / 2 - r], np.float32); return r - (np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(np.maximum(q[:, 0], q[:, 1]), 0))

    def stampa(s, i, img, x=0., y=0., w=None, h=None, ruv=None, forza=1., giro=0, met=0., alto=0., usura=0., seme=80, su=None):
        """Stampa un'immagine (PIL RGB/RGBA) col centro in x,y (uv in metri) larga w e alta h; senza misure riempie la pezza.
        su: coordinate (n,2) da usare al posto delle uv (per esempio due assi dello spazio)."""
        if not len(i): return i
        a = np.asarray(img.convert('RGBA'), np.float32) / 255; a = np.concatenate([a[..., :3] * a[..., 3:], a[..., 3:]], 2); U = s.U[i] if su is None else np.asarray(su, np.float32)
        if w is None: lo, hi = U.min(0), U.max(0); x, y = (lo + hi) / 2; w, h = hi - lo
        q = U - np.array([x, y], np.float32)
        if giro: t = math.radians(-giro); q = np.stack([q[:, 0] * math.cos(t) - q[:, 1] * math.sin(t), q[:, 0] * math.sin(t) + q[:, 1] * math.cos(t)], 1)
        m = (np.abs(q[:, 0]) <= w / 2) & (np.abs(q[:, 1]) <= h / 2); j = i[m]; q = q[m]
        if not len(j): return j
        l = max(0, int(math.floor(math.log2(max(1., a.shape[1] / (w * float(np.median(s.px[j]))))) + .35))); I = _livello([a], l); v = _bilin(I, (q[:, 0] / w + .5) * I.shape[1] - .5, (.5 - q[:, 1] / h) * I.shape[0] - .5, False); k = v[:, 3] * forza
        if usura: k = k * (1 - usura * salto(s.rum(j, 60, 4, seme) + .25 * s.foto(j, 'Scratches002', 'Opacity', .4)[:, 0], .58, .74))
        s.C[j] = s.C[j] * (1 - k[:, None]) + v[:, :3] / np.maximum(v[:, 3:], 1e-4) * k[:, None]; s.M[j] += (met - s.M[j]) * k
        if ruv is not None: s.R[j] += (ruv - s.R[j]) * k
        if alto: s.H[j] += k * alto
        return j

    def luce(s, i, c, forza=1.):
        """Colore emesso (sRGB) sui pixel i: finisce nella mappa emissiva."""
        if s.E is None: s.E = np.zeros((s.n, 3), np.float32)
        s.E[i] = np.asarray(c, np.float32) * forza

    def illumina(s, i, lampade, forza=1., ambiente=.12, tetto=1.):
        """Luce propria di un vano: colore della superficie per la luce che arriva dai punti luce [(posizione, direzione, peso)], con le ombre."""
        r = s.A.raggi
        def arriva(P, N):
            E = np.zeros(len(P), np.float32)
            for q, n, w in lampade:
                v = np.asarray(q, np.float32) - P; d = np.linalg.norm(v, axis=1); v = v / d[:, None]; c = np.sum(v * N, 1) * np.clip(-(v @ np.asarray(n, np.float32)), .12, 1); k = np.flatnonzero(c > 1e-3); E[k] += w * c[k] / np.maximum(d[k], .06) ** 2 * ~r.coperto(P[k] + N[k] * 1e-3, v[k], d[k] - .012)
            return E
        E = s.A.rado(arriva, np.unique(s.k[i]))[i] * forza + ambiente * s.ao[i]; E = tetto * (1 - np.exp(-E / tetto)); s.luce(i, in_srgb(np.clip(in_lineare(np.clip(s.C[i], 0, 1)) * E[:, None], 0, 1)))

    def velatura(s, i, a):
        """Trasparenza dei vetri (0 = invisibile)."""
        if s.T is None: s.T = np.ones(s.n, np.float32)
        s.T[i] = a

    # -- immagini finali
    def salva(s, base, qualita=86, ombra_colore=.35, ombra=1.):
        """Scrive <base>_c, _n, _orm (e _e) .webp; ritorna le voci per il materiale."""
        A = s.A; L, ss = A.L, A.ss; vuoto = A.KK < 0; J = np.full((L, L), -1, np.int64); J[A.riga, A.col] = np.arange(s.n); y, x = ndimage.distance_transform_edt(vuoto, return_distances=False, return_indices=True); J = J[y, x]; del y, x
        def giu(a): G = a[J]; return G if ss == 1 else cv2.resize(G, (A.lato, A.lato), interpolation=cv2.INTER_AREA)
        # normali: rilievo (differenze centrali dentro la stessa isola) + pendenze delle foto, girate come l'isola
        G = A.griglia(s.H); K = A.KK; dx = np.zeros((L, L), np.float32); dy = np.zeros((L, L), np.float32)
        a = (K[:, 1:] == K[:, :-1]) & (K[:, 1:] >= 0); d = np.where(a, G[:, 1:] - G[:, :-1], 0); n = np.zeros((L, L), np.float32); dx[:, 1:] += d; dx[:, :-1] += d; n[:, 1:] += a; n[:, :-1] += a; dx /= np.maximum(n, 1)
        a = (K[1:] == K[:-1]) & (K[1:] >= 0); d = np.where(a, G[:-1] - G[1:], 0); n[:] = 0; dy[1:] += d; dy[:-1] += d; n[1:] += a; n[:-1] += a; dy /= np.maximum(n, 1)
        sx, sy = dx[A.riga, A.col] * s.px, dy[A.riga, A.col] * s.px; g = A.girata[s.k].astype(bool); sx += np.where(g, -s.Sv, s.Su); sy += np.where(g, s.Su, s.Sv); m = np.hypot(sx, sy); f = np.minimum(1, 3. / np.maximum(m, 1e-6)); Nm = np.stack([-sx * f, -sy * f, np.ones(s.n, np.float32)], 1); Nm /= np.linalg.norm(Nm, axis=1, keepdims=True)
        Nm = giu(Nm); Nm /= np.maximum(np.linalg.norm(Nm, axis=2, keepdims=True), 1e-6); ao = np.clip(s.ao * s.oc, 0, 1); C = in_lineare(np.clip(s.C, 0, 1)) * (1 - ombra_colore * (1 - ao))[:, None]; C = in_srgb(np.clip(giu(C), 0, 1))
        if s.T is not None: C = np.dstack([C, giu(s.T)])
        nome = os.path.basename(base); r = dict(colore=nome + '_c.webp', normale=nome + '_n.webp', orm=nome + '_orm.webp', metallo=1, ruvido=1); esporta.texture(C, base + '_c.webp', qualita=qualita); esporta.texture(quanto_basta(Nm * .5 + .5, 5, 128), base + '_n.webp', qualita=min(92, qualita + 4))
        esporta.texture(quanto_basta(np.dstack([giu(1 - ombra * (1 - ao)), np.clip(giu(s.R), .045, 1), np.clip(giu(s.M), 0, 1)]), 12, A.lato // 2), base + '_orm.webp', qualita=qualita - 4)
        if s.E is not None: esporta.texture(in_srgb(np.clip(giu(in_lineare(np.clip(s.E, 0, 1))), 0, 1)), base + '_e.webp', qualita=qualita + 2); r.update(emissiva=nome + '_e.webp', emissivo=[1, 1, 1])
        return r
