"""Ricette fisiche per un ritratto fotorealistico in Cycles (provate con Blender/bpy 5.3.1).

UNITA': ogni funzione che crea materiali vuole u = unita' di scena per millimetro
        (scena in cm, come ICT-FaceKit: u=0.1 | scena in mm: u=1 | scena in metri: u=0.001).
COLORI: sempre lineari Rec.709 (lo spazio di lavoro di Blender). Gli attributi colore FLOAT_COLOR vanno scritti lineari.
ATTRIBUTI: dove un parametro accetta una stringa, e' il nome di un attributo di vertice (colore o valore).

Dipendenze: numpy, scipy. bpy si importa solo dentro le funzioni che creano nodi, cosi' colore e sviluppo girano anche fuori da Blender.
"""
import numpy as np, math
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree

# =====================================================================================================================
# 1. COLORE: melanina + emoglobina -> albedo
# =====================================================================================================================
# Due strati (epidermide 80 micron con melanina, derma semi-infinito con sangue), trasporto risolto con raddoppio-addizione,
# 380-780 nm a passi di 10. Assorbimenti: melanine 6.6e11 l^-3.33 e 2.9e15 l^-4.75 cm^-1, scattering ridotto
# 36.4*(0.48 (l/500)^-4 + 0.52 (l/500)^-0.22) cm^-1 (Aliaga et al. 2022, arXiv 2201.10695, app. A), base 0.244+85.3 exp(-(l-154)/66.2) (Jacques),
# emoglobina di S. Prahl (omlc.org, tabella ripresa da MNE-Python, BSD-3), CMF CIE 1931 di Wyman et al. 2013, illuminante D65.
_L = np.arange(380, 781, 10.)
_HBO = np.array([109564, 167748, 266232, 466840, 480360, 246072, 102580, 62816, 44480, 33209, 26629, 23684, 20933, 20035, 24202, 39957, 53236, 43016,
                 32613, 44496, 50104, 14401, 3200, 1506, 942, 610, 442, 368, 319.6, 294, 277.6, 276, 290, 314, 348, 390, 446, 518, 586, 650, 710.])
_HB = np.array([145232, 167780, 223296, 303956, 407560, 528600, 413280, 103292, 23389, 16156, 14550, 16684, 20862, 25774, 31590, 39036, 46592, 53412,
                53788, 45072, 37020, 28324, 14677, 9443.6, 6509.6, 5148.8, 4345.2, 3750.1, 3226.6, 2795.1, 2407.9, 2052, 1794.3, 1540.5, 1325.9, 1102.2,
                1115.9, 1405.2, 1548.5, 1311.9, 1075.4])
_D65 = np.array([49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.80, 104.79, 107.69, 104.41, 104.05,
                 100., 96.33, 95.79, 88.69, 90.01, 89.60, 87.70, 83.29, 83.70, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61, 74.35, 61.60, 69.89, 75.09, 63.59,
                 46.42, 66.81, 63.38])
_XYZ2RGB = np.array([[3.2409699, -1.5373832, -.4986108], [-.9692436, 1.8759675, .0415551], [.0556301, -.2039770, 1.0569715]])


def _pesi_rgb():
    g = lambda m, a, b: np.exp(-.5 * ((_L - m) / np.where(_L < m, a, b)) ** 2)
    X = 1.056 * g(599.8, 37.9, 31.) + .362 * g(442., 16., 26.7) - .065 * g(501.1, 20.4, 26.2)
    Y = .821 * g(568.8, 46.9, 40.5) + .286 * g(530.9, 16.3, 31.1)
    Z = 1.217 * g(437., 11.8, 36.) + .681 * g(459., 26., 13.8)
    P = _XYZ2RGB @ (np.stack([X, Y, Z]) * _D65)
    return P / P.sum(1, keepdims=True)


def _strato(tau, om, mu, w):
    """Riflessione e trasmissione di uno strato isotropo (matrici sui coseni mu), per raddoppio."""
    E = np.eye(len(mu)); U = np.ones((len(mu), 1)); k = max(0, int(np.ceil(np.log2(max(float(tau.max()), 1e-9) / 2e-3))))
    d = (tau / 2 ** k)[..., None, None]; o = om[..., None, None]; Bm = d * .5 * o * w[None] * U / mu[:, None]; A = d * E / mu[:, None] - Bm
    Pi = np.linalg.inv(E + A / 2); a = Pi @ (E - A / 2); b = Pi @ (Bm / 2)
    T = np.linalg.inv(E - b @ b) @ (a + b @ b); R = b + b @ T
    for _ in range(k):
        K = np.linalg.inv(E - R @ R); R, T = R + T @ K @ R @ T, T @ K @ T
    return R, T


def riflettanza_pelle(Vm, Vb, spessore_um=80., eumelanina=.7, deossi=.25, n=1.4, N=6):
    """Spettro (len(Vm), len(Vb), 41) della luce che riesce dal corpo della pelle, senza lo specolare. Vm, Vb = frazioni di volume."""
    Vm = np.atleast_1d(Vm).astype(float); Vb = np.atleast_1d(Vb).astype(float); mc = math.sqrt(1 - 1 / n ** 2)
    a, wa = np.polynomial.legendre.leggauss(N); mu = np.r_[mc * (a + 1) / 2, mc + (1 - mc) * (a + 1) / 2]; w = np.r_[wa * mc / 2, wa * (1 - mc) / 2]
    base = .244 + 85.3 * np.exp(-(_L - 154) / 66.2); eu, ph = 6.6e11 * _L ** -3.33, 2.9e15 * _L ** -4.75
    hb = 2.303 * 150 / 64500 * (deossi * _HB + (1 - deossi) * _HBO); ms = 36.4 * (.48 * (_L / 500) ** -4 + .52 * (_L / 500) ** -.22)
    mae = Vm[:, None] * (eumelanina * eu + (1 - eumelanina) * ph) + (1 - Vm[:, None]) * base; mad = Vb[:, None] * hb + (1 - Vb[:, None]) * base
    Rd = _strato(np.full(mad.shape, 262.), ms / (ms + mad), mu, w)[0]; Re, Te = _strato(spessore_um * 1e-4 * (mae + ms), ms / (ms + mae), mu, w)
    Re, Te, Rd = Re[:, None], Te[:, None], Rd[None]; E = np.eye(len(mu)); R = Re + Te @ np.linalg.inv(E - Rd @ Re) @ Rd @ Te
    s2 = n * n * (1 - mu * mu); c = np.sqrt(np.maximum(1 - s2, 0)); F = np.where(s2 >= 1, 1., (((n * mu - c) / (n * mu + c)) ** 2 + ((n * c - mu) / (n * c + mu)) ** 2) / 2)
    I0 = np.where(mu > mc, 1., 0.); su = np.einsum('...ij,...jk,k->...i', np.linalg.inv(E - R * F[None]), R, I0)
    return (su * (1 - F) * mu * w).sum(-1) / (I0 * mu * w).sum()


_GM = np.linspace(.12, .77, 27); _GB = np.linspace(.16, .75, 27); _GO = np.array([.08, .25, .5, .8]); _LUT = None


def _lut():
    global _LUT
    if _LUT is None:
        P = _pesi_rgb().T; _LUT = np.log(np.stack([np.maximum(riflettanza_pelle(_GM ** 3, _GB ** 4, deossi=o) @ P, 1e-4) for o in _GO], 2))
    return _LUT


def pelle_colore(melanina=.021, emoglobina=.0078, deossi=.25, guadagno=1.05):
    """(melanina, emoglobina) -> albedo diffuso lineare RGB. Numeri singoli o mappe della stessa forma.
    melanina   = frazione di volume dei melanosomi nell'epidermide (0.002 pallidissima, 0.02 chiara-olivastra, 0.07 lentiggine, 0.2 scura)
    emoglobina = frazione di volume di sangue nel derma (0.006 fronte, 0.013 guancia, 0.08 labbra)
    deossi     = quota di sangue venoso (0.25 normale, 0.45 occhiaia, 0.1 guancia arrossata)
    guadagno   = 1.05 porta il modello sulle misure spettrofotometriche di pelle chiara (scarto residuo circa 2 punti di L*)."""
    m, b, o = np.broadcast_arrays(np.asarray(melanina, float), np.asarray(emoglobina, float), np.asarray(deossi, float)); lut = _lut()
    c = [np.interp(np.cbrt(np.maximum(m, 1e-9)), _GM, np.arange(len(_GM))).ravel(), np.interp(np.maximum(b, 1e-9) ** .25, _GB, np.arange(len(_GB))).ravel(), np.interp(o, _GO, np.arange(len(_GO))).ravel()]
    out = np.stack([np.exp(map_coordinates(lut[..., k], c, order=1, mode='nearest')) for k in range(3)], -1) * guadagno
    return np.clip(out, 0, .95).reshape(m.shape + (3,))


# Valori per zona: donna di circa 25 anni, pelle chiara-olivastra calda.  mel, hb, deossi | rugosita' residua, livello speculare, coat (sebo), forza pori
ZONE = dict(
    fronte=(.0215, .0072, .25, .47, .46, .16, .80), guancia=(.0180, .0120, .20, .52, .38, .08, 1.0), naso=(.0190, .0165, .22, .43, .52, .24, 1.25),
    orecchio=(.0170, .0190, .22, .52, .36, .05, .5), palpebra=(.0185, .0140, .35, .50, .36, .06, .35), sotto_occhio=(.0205, .0155, .45, .54, .32, .03, .35),
    mento=(.0205, .0110, .25, .49, .42, .14, 1.0), collo=(.0270, .0056, .25, .56, .32, .02, .7), labbro_inf=(.0125, .0560, .18, .40, .46, .45, .0),
    labbro_sup=(.0165, .0660, .20, .43, .44, .30, .0), lentiggine=(.0600, .0100, .25, 0, 0, 0, 0))

# Cycles 5.3: colore di base -> colore che esce davvero (lastra piana, IOR 1.4, vista a 35 gradi, senza specolare). Misurato qui con 400 spp.
_TA = np.array([0, .03, .06, .1, .15, .2, .3, .4, .5, .6, .7, .8, .9, 1.])
_TRW = np.array([0, .0252, .0492, .0830, .1259, .1696, .2597, .3535, .4511, .5527, .6574, .7652, .8605, .90])
_TSK = np.array([0, .0285, .0555, .0936, .1413, .1895, .2869, .3852, .4859, .5874, .6889, .7971, .8955, .911])


def compensa_albedo(rgb, metodo='RANDOM_WALK'):
    """Colore voluto -> Base Color da dare al Principled. In 5.3 il Random Walk esce piu' scuro e piu' saturo del Base Color (-13% R, -17% G, -19% B sulla pelle)."""
    return np.interp(np.asarray(rgb, float), _TSK if metodo == 'RANDOM_WALK_SKIN' else _TRW, _TA)


# --- controllo colore
def lab(c):
    X = np.asarray(c, float) @ np.linalg.inv(_XYZ2RGB).T / np.array([.95047, 1., 1.08883]); f = np.where(X > .008856, np.cbrt(np.maximum(X, 1e-9)), 7.787 * X + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def da_lab(q):
    q = np.asarray(q, float); fy = (q[..., 0] + 16) / 116; f = np.stack([fy + q[..., 1] / 500, fy, fy - q[..., 2] / 200], -1)
    return (np.where(f > .206893, f ** 3, (f - 16 / 116) / 7.787) * np.array([.95047, 1., 1.08883])) @ _XYZ2RGB.T


def srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= .0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)


def da_srgb(s):
    s = np.asarray(s, float); return np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)


# =====================================================================================================================
# 2. MICRO-RILIEVO: mattonelle ripetibili, altezza in millimetri
# =====================================================================================================================
# cell = lato medio delle celle (mm) | solco = profondita' dei solchi (mm) | an = stiramento verticale | pori per cm2 | rp = raggi dei pori (mm)
# pp = profondita' del poro (mm) | ond = ondulazione a 1 mm (mm) | righe = solchi orizzontali della fronte
STILI = dict(
    guancia=dict(cell=.55, solco=.026, an=1.35, pori=120, rp=(.045, .17), pp=.080, ond=.030, righe=0.),
    naso=dict(cell=.42, solco=.016, an=1.05, pori=210, rp=(.07, .20), pp=.095, ond=.022, righe=0.),
    fronte=dict(cell=.50, solco=.028, an=.70, pori=130, rp=(.04, .12), pp=.050, ond=.026, righe=.35),
    mento=dict(cell=.48, solco=.026, an=1.1, pori=150, rp=(.05, .15), pp=.070, ond=.040, righe=0.),
    collo=dict(cell=.75, solco=.034, an=.8, pori=60, rp=(.05, .10), pp=.035, ond=.030, righe=.15),
    labbra=dict(cell=.95, solco=.085, an=5.0, pori=0, rp=(.05, .1), pp=0., ond=.035, righe=0.))


def _rumore(n, s, rng):
    a = gaussian_filter(rng.standard_normal((n, n)).astype('f4'), s, mode='wrap'); return a / a.std()


def microrilievo(stile='guancia', T=24., n=1024, seme=1, **mod):
    """-> (altezza mm, cavita' 0..1, pori 0..1), tre matrici n x n ripetibili di lato T millimetri. Circa 4 s per n=1024."""
    p = {**STILI[stile], **mod}; r = np.random.default_rng(seme); px = n / T; y, x = np.mgrid[0:n, 0:n].astype('f4') / px
    wx, wy = (.10 * _rumore(n, .35 * px, r) + .035 * _rumore(n, .09 * px, r) for _ in range(2)); X, Y = (x + wx) % T, (y + wy) % T; lab_ = stile == 'labbra'

    def celle(c, an):
        ny = max(3, round(T / (c * an ** .5))); nx = max(3, round(T / (c / an ** .5))); i, j = np.mgrid[0:ny, 0:nx]
        q = np.stack([(j + .5 * (i % 2) + r.uniform(-.42, .42, i.shape) + .5) / nx * T % T, (i + r.uniform(-.42, .42, i.shape) + .5) / ny * T % T], -1).reshape(-1, 2)
        s = np.array([an ** .5, an ** -.5]); d, k = cKDTree(q * s, boxsize=T * s).query(np.stack([X.ravel(), Y.ravel()], 1) * s, k=2)
        return ((d[:, 1] - d[:, 0]) / 2).reshape(n, n), k[:, 0].reshape(n, n), len(q)

    e1, k1, m1 = celle(p['cell'], p['an']); e2 = celle(p['cell'] * .47, p['an'] ** .5)[0]; amp = np.clip(1 + .35 * _rumore(n, 1.6 * px, r), .35, 1.8)
    l1, l2 = (.11, .05) if lab_ else (.040, .024); cup = 1 - np.exp(-e1 / (.22 * p['cell']))
    h = p['solco'] * (.55 * cup - np.exp(-(e1 / l1) ** 1.3) - .42 * np.exp(-(e2 / l2) ** 1.3)) * amp + p['solco'] * .175 * r.standard_normal(m1)[k1] * cup
    por = np.zeros((n, n), 'f4'); ho = np.zeros((n, n), 'f4')
    if p['pori']:
        d0 = 10 / math.sqrt(p['pori']); q = r.uniform(0, T, (int(T * T / d0 ** 2 * 4.6), 2)); ok = np.ones(len(q), bool)
        for i, v in enumerate(cKDTree(q, boxsize=T).query_ball_point(q, d0 * .80)):
            if ok[i]: ok[[j for j in v if j > i]] = False
        q = q[ok]; R = np.exp(np.log(p['rp'][0]) + r.beta(1.3, 2.2, len(q)) * np.log(p['rp'][1] / p['rp'][0])); al = r.uniform(1., 1.55, len(q)); th = r.normal(0, .35, len(q))
        for (cx, cy), ra, a_, t_ in zip(q, R, al, th):
            w = int(math.ceil(4.2 * ra * a_ * px)); ix, iy = int(cx * px), int(cy * px); gx, gy = np.arange(ix - w, ix + w + 1), np.arange(iy - w, iy + w + 1)
            dx, dy = np.meshgrid(gx / px - cx, gy / px - cy); f = (dx * np.cos(t_) + dy * np.sin(t_)) ** 2 + ((dy * np.cos(t_) - dx * np.sin(t_)) / a_) ** 2; f /= ra * ra
            I = np.ix_(gy % n, gx % n); por[I] = np.maximum(por[I], np.exp(-.9 * f)); ho[I] -= (ra / .12) ** 1.2 * (np.exp(-.9 * f) + .28 * np.exp(-.16 * f))
        h = h * (1 - .75 * por) + p['pp'] * ho * (.9 + .1 * amp)
    h += p['ond'] * (.55 * _rumore(n, 1.1 * px, r) + .45 * _rumore(n, .42 * px, r)) + .0022 * _rumore(n, .030 * px, r) + .0035 * _rumore(n, .075 * px, r)
    if p['righe']:
        a = gaussian_filter(r.standard_normal((n, n)).astype('f4'), (.16 * px, 2.6 * px), mode='wrap'); h -= p['righe'] * .030 * np.exp(-np.abs(a / a.std()) * 3.2)
    h = gaussian_filter(h, .010 * px, mode='wrap'); h -= h.mean(); cav = np.clip((gaussian_filter(h, (.45 if lab_ else .16) * px, mode='wrap') - h) / (.07 if lab_ else .028), 0, 1)
    return h.astype('f4'), cav.astype('f4'), por


def pendenza(h, T):
    """Pendenza rms (un asse) di una mappa di altezza in mm."""
    px = h.shape[0] / T; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * px / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * px / 2; return float(np.sqrt((gx ** 2 + gy ** 2).mean() / 2))


def rugosita_residua(m_misurata=.30, pend_rms=.12):
    """Roughness di Blender quando una parte del rilievo e' gia' nel bump: la pelle misurata ha m (Beckmann) circa 0.30, m2 = 2*pend2 + residuo2; Roughness = sqrt(alpha)."""
    return math.sqrt(math.sqrt(max(m_misurata ** 2 - 2 * pend_rms ** 2, .01)))


# =====================================================================================================================
# 3. NODI: aiuti
# =====================================================================================================================
def _materiale(nome):
    import bpy, warnings
    m = bpy.data.materials.new(nome)
    if m.node_tree is None:
        with warnings.catch_warnings(): warnings.simplefilter('ignore'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); return m, nt, o.inputs['Surface']


def _nodo(nt, tipo, **ing):
    """Crea un nodo; le chiavi sono proprieta' del nodo o nomi di ingresso (_ al posto dello spazio). I valori possono essere socket."""
    n = nt.nodes.new('ShaderNode' + tipo)
    for k, v in ing.items():
        if hasattr(n, k) and k not in ('color', 'Color'): setattr(n, k, v)
        else: _metti(nt, n.inputs[int(k[1:]) if k[0] == 'i' and k[1:].isdigit() else k.replace('_', ' ')], v)
    return n


def _attr(nt, nome, colore=False):
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = nome; return a.outputs['Color' if colore else 'Fac']


def _metti(nt, ing, v):
    if isinstance(v, str): v = _attr(nt, v, ing.type == 'RGBA')
    if hasattr(v, 'is_output'): nt.links.new(v, ing)
    elif ing.type == 'RGBA': ing.default_value = tuple(v) + ((1.,) if len(v) == 3 else ())
    else: ing.default_value = v


def _m(nt, op, a, b=0., c=None, blocca=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = blocca
    for i, v in enumerate((a, b, c)):
        if v is not None: _metti(nt, n.inputs[i], v)
    return n.outputs[0]


def _immagine(nome, M):
    """Matrice (h,w) o (h,w,3) -> immagine float Non-Color in memoria."""
    import bpy
    M = np.asarray(M, 'f4'); M = np.repeat(M[..., None], 3, -1) if M.ndim == 2 else M; h, w = M.shape[:2]
    im = bpy.data.images.new(nome, w, h, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([M, np.ones((h, w, 1), 'f4')], -1).ravel()); im.update(); im.pack(); return im


_MICRO = {}
CARTELLA_CACHE = None      # se e' una cartella, le mattonelle di micro-rilievo si salvano li' (4-6 s l'una a 1024 px)
INTERPOLA_MICRO = 'Linear' # 'Cubic' solo per macro con meno di 0.03 mm per pixel


def immagine_micro(stile, T=24., n=1024, seme=1):
    """Mattonella di micro-rilievo come immagine Blender: R = altezza in mm, G = cavita', B = pori (in memoria, riusata)."""
    import bpy
    k = (stile, T, n, seme); im = _MICRO.get(k)
    try: im and im.name
    except ReferenceError: im = None
    if im is None:
        import os
        f = CARTELLA_CACHE and os.path.join(CARTELLA_CACHE, f'micro_{stile}_{T:g}_{n}_{seme}.npy')
        if f and os.path.exists(f): a = np.load(f)
        else:
            a = np.stack(microrilievo(stile, T, n, seme), -1)
            if f: np.save(f, a)
        im = _MICRO[k] = _immagine(f'micro_{stile}', a)
    return im


def _rilievo(nt, u, stili, tile, n, uv=None):
    """Somma pesata delle mattonelle. stili = {stile: peso o nome attributo}; il primo riempie quello che gli altri lasciano. -> altezza (mm), cavita', pori"""
    tc = nt.nodes.new('ShaderNodeTexCoord'); sc = nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'
    if uv: um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = uv[0]; nt.links.new(um.outputs[0], sc.inputs[0]); sc.inputs['Scale'].default_value = uv[1] / tile
    else: nt.links.new(tc.outputs['Object'], sc.inputs[0]); sc.inputs['Scale'].default_value = 1 / (tile * u)
    nomi = list(stili); resto = 1.; tot = [0., 0., 0.]; pesi = {}
    for s in nomi[1:]: pesi[s] = stili[s]; resto = _m(nt, 'SUBTRACT', resto, stili[s], blocca=True)
    pesi[nomi[0]] = resto if len(nomi) > 1 else 1.
    for s in nomi:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = immagine_micro(s, tile, n); t.interpolation = INTERPOLA_MICRO; t.extension = 'REPEAT'
        if not uv: t.projection = 'BOX'; t.projection_blend = .25
        nt.links.new(sc.outputs[0], t.inputs['Vector']); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sp.inputs[0])
        for i in range(3): v = sp.outputs[i] if len(nomi) == 1 else _m(nt, 'MULTIPLY', sp.outputs[i], pesi[s]); tot[i] = v if len(nomi) == 1 or s == nomi[0] else _m(nt, 'ADD', tot[i], v)
    return tot


def _secondari(nt, peso=1.):
    """Sottosuperficie piena solo sui raggi visti dalla camera o riflessi: sui rimbalzi diffusi basta la diffusa (-15% di tempo)."""
    return _m(nt, 'MULTIPLY', _m(nt, 'SUBTRACT', 1., nt.nodes.new('ShaderNodeLightPath').outputs['Is Diffuse Ray']), peso)


def _tinta_cavita(nt, colore, cav, por, macchie, u, forza=1.):
    """Solchi e pori un po' piu' scuri e piu' rossi; se macchie > 0 anche chiazze di sangue procedurali a 5 mm (le mappe ICT le hanno gia')."""
    k = _m(nt, 'MULTIPLY', _m(nt, 'ADD', _m(nt, 'MULTIPLY', cav, .60), _m(nt, 'MULTIPLY', por, .40)), _m(nt, 'MINIMUM', forza, 1.)); f = _nodo(nt, 'Mix', data_type='RGBA', blend_type='MULTIPLY'); f.inputs[0].default_value = 1.; _metti(nt, f.inputs[6], colore); z = None
    if macchie: tc = nt.nodes.new('ShaderNodeTexCoord'); n = _nodo(nt, 'TexNoise', Vector=tc.outputs['Object'], Scale=1 / (5. * u), Detail=3., Roughness=.62); z = _m(nt, 'MULTIPLY', _m(nt, 'SUBTRACT', n.outputs['Fac'], .5), macchie)
    cc = nt.nodes.new('ShaderNodeCombineColor')
    for i, (a, b) in enumerate(((.07, .10), (.14, .42), (.17, .40))): v = _m(nt, 'SUBTRACT', 1., _m(nt, 'MULTIPLY', k, a)); _metti(nt, cc.inputs[i], _m(nt, 'SUBTRACT', v, _m(nt, 'MULTIPLY', z, b)) if z is not None else v)
    nt.links.new(cc.outputs[0], f.inputs[7]); return f.outputs[2]


# =====================================================================================================================
# 4. PELLE E LABBRA
# =====================================================================================================================
def _chiusura(nt, u, colore, rugosita, spec, coat, coat_rug, raggio, scala, forza, stili, tile, n, uv, macchie, metodo, secondari, compensa):
    if compensa and not isinstance(colore, str) and not hasattr(colore, 'is_output'): colore = compensa_albedo(colore, metodo)
    h, cav, por = _rilievo(nt, u, stili, tile, n, uv); alt = _m(nt, 'MULTIPLY', h, forza)
    bu = _nodo(nt, 'Bump', Height=alt, Distance=u, Strength=1.); b2 = _nodo(nt, 'Bump', Height=alt, Distance=u, Strength=.55)     # il film di sebo riempie meta' del rilievo
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.subsurface_method = metodo; b.distribution = 'MULTI_GGX'
    ing = {'Base Color': _tinta_cavita(nt, colore, cav, por, macchie, u, forza), 'IOR': 1.40, 'Subsurface Weight': _secondari(nt) if secondari else 1., 'Subsurface Radius': raggio, 'Subsurface Scale': scala * u,
           'Subsurface Anisotropy': 0., 'Roughness': _m(nt, 'ADD', rugosita, _m(nt, 'MULTIPLY', cav, .10), blocca=True), 'Specular IOR Level': _m(nt, 'MULTIPLY', spec, _m(nt, 'SUBTRACT', 1., _m(nt, 'MULTIPLY', cav, .55))),
           'Coat Weight': _m(nt, 'MULTIPLY', coat, _m(nt, 'SUBTRACT', 1., _m(nt, 'MULTIPLY', cav, .5))), 'Coat Roughness': coat_rug, 'Coat IOR': 1.45, 'Normal': bu.outputs[0], 'Coat Normal': b2.outputs[0]}
    if metodo == 'RANDOM_WALK_SKIN': ing['Subsurface IOR'] = 1.4
    for k, v in ing.items(): _metti(nt, b.inputs[k], v)
    return b.outputs[0]


RAGGIO_PELLE = (1.0, .26, .20)        # mm, cammino libero medio per RANDOM_WALK 5.2+: riproduce il profilo misurato della pelle (vedi prove)
RAGGIO_PELLE_SKIN = (3.67, .54, .28)  # mm, cammino libero DIFFUSO, per RANDOM_WALK_SKIN
RAGGIO_LEGACY = (11.5, 3.0, 2.3)      # mm, circa lo stesso aspetto con RANDOM_WALK_LEGACY e con Blender <= 5.1 (li' il raggio viene diviso per 4 pi)


def materiale_pelle(nome='pelle', u=.1, colore=(.429, .269, .180), rugosita=.49, spec=.42, coat=.12, coat_rug=.30, raggio=RAGGIO_PELLE, scala=1., forza=1., stili=None, tile=24., n=1024, uv=None,
                    macchie=1., labbra=None, labbra_kw=None, metodo='RANDOM_WALK', secondari=True, compensa=True):
    """Pelle: Principled + Random Walk, due lobi speculari (base larga + coat stretto = sebo), micro-rilievo in mm, cavita' che tolgono riflesso.
    colore, rugosita, spec, coat, forza: numero (lineare) o nome di attributo. Se il colore e' un attributo va scritto gia' con compensa_albedo().
    stili = {'guancia': None, 'naso': 'z_naso', 'fronte': 'z_fronte'} mescola i rilievi con attributi 0..1. uv = ('UVMap', mm_per_unita_uv) al posto della proiezione a scatola.
    labbra = attributo 0..1: dove vale 1 usa materiale_labbra nello stesso materiale (labbra_kw = i suoi parametri)."""
    m, nt, out = _materiale(nome); sh = _chiusura(nt, u, colore, rugosita, spec, coat, coat_rug, raggio, scala, forza, stili or {'guancia': None}, tile, n, uv, macchie, metodo, secondari, compensa)
    if labbra:
        mx = nt.nodes.new('ShaderNodeMixShader'); _metti(nt, mx.inputs[0], labbra); nt.links.new(sh, mx.inputs[1]); kw = {'colore': colore if isinstance(colore, str) else None, **(labbra_kw or {})}
        nt.links.new(_chiusura_labbra(nt, u, secondari=secondari, uv=uv, **kw), mx.inputs[2]); sh = mx.outputs[0]
    nt.links.new(sh, out); return m


def _chiusura_labbra(nt, u, colore=None, umido=None, rugosita=.42, spec=.46, coat=.40, coat_rug=.20, forza=1., secondari=True, uv=None, tile=24., n=1024):
    colore = colore or tuple(pelle_colore(*ZONE['labbro_inf'][:3]))
    if umido: coat = _m(nt, 'ADD', coat, _m(nt, 'MULTIPLY', umido, 1 - coat), blocca=True); coat_rug = _m(nt, 'SUBTRACT', coat_rug, _m(nt, 'MULTIPLY', umido, coat_rug - .07))
    return _chiusura(nt, u, colore, rugosita, spec, coat, coat_rug, (1.1, .30, .26), 1., forza, {'labbra': None}, tile, n, uv, .8, 'RANDOM_WALK', secondari, True)


def materiale_labbra(nome='labbra', u=.1, **kw):
    """Labbra: solchi verticali ogni 1 mm circa profondi 0.085 mm, velo umido nel coat (0.40, rugosita' 0.20); umido = attributo 0..1 vicino alla linea di contatto (coat 1, rugosita' 0.07)."""
    m, nt, out = _materiale(nome); nt.links.new(_chiusura_labbra(nt, u, **kw), out); return m


# =====================================================================================================================
# 5. OCCHI
# =====================================================================================================================
# Misure (mm) di un occhio adulto: bulbo raggio 12.0; cornea raggio 7.8 (sporge 2.6 dal piano del limbo); iride visibile diametro 11.7 (raggio 5.85);
# iride piana 3.0-3.1 mm dietro l'apice della cornea; pupilla al tramonto 3.0-3.5 (raggio 1.5-1.75); anello limbare sfumato largo 0.7-1.0; menisco lacrimale alto 0.25.
OCCHIO = dict(R=12.0, Rc=7.8, limbo=5.85, sporgenza=2.62, prof_iride=3.05, pupilla=1.65, anello=.85, menisco=.25)


def _trasparente_alle_ombre(nt, sh, anche_diffusi=True):
    """Il vetro della cornea farebbe ombra sull'iride: raggi ombra e diffusi passano dritti."""
    lp = nt.nodes.new('ShaderNodeLightPath'); f = lp.outputs['Is Shadow Ray']
    if anche_diffusi: f = _m(nt, 'MAXIMUM', f, lp.outputs['Is Diffuse Ray'])
    t = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(f, mx.inputs[0]); nt.links.new(sh, mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2]); return mx.outputs[0]


def materiale_cornea(nome='cornea', ior=1.376, rugosita=.05, maschera=None, ombre_trasparenti=True):
    """Cornea + film lacrimale: vetro quasi liscio, IOR 1.376 (F0 2.5%). Rugosita' 0.05 e non 0: con 0 il riflesso del sole non si campiona (resta un puntino rumoroso). E' una superficie sola (non chiusa): iride e sclera stanno dentro lo stesso mezzo.
    maschera = attributo 1 sulla cornea -> 0 oltre il limbo (la calotta sfuma nella sclera senza bordo). ombre_trasparenti=False solo con caustiche_occhio()."""
    m, nt, out = _materiale(nome); g = _nodo(nt, 'BsdfGlass', Color=(1, 1, 1), Roughness=rugosita, IOR=ior); g.distribution = 'GGX'; sh = _trasparente_alle_ombre(nt, g.outputs[0]) if ombre_trasparenti else g.outputs[0]
    if maschera: t = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); _metti(nt, mx.inputs[0], maschera); nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(sh, mx.inputs[2]); sh = mx.outputs[0]
    nt.links.new(sh, out); return m


def caustiche_occhio(cornea, iride, luci):
    """Mezzaluna chiara vera sull'iride dal lato opposto alla luce, senza accendere le caustiche di tutta la scena (MNEE). Vale per le luci, non per il cielo."""
    cornea.is_caustics_caster = True; iride.is_caustics_receiver = True
    for l in luci: l.data.cycles.is_caustics_light = True


def materiale_sclera(nome='sclera', u=.1, colore='col', alfa='alfa', compensa=False):
    """Sclera: mai bianca. Colore lineare di partenza (0.55,0.47,0.41), vene e rosa agli angoli nella mappa (attributo), sottosuperficie corta, velo lacrimale nel coat (IOR 1.336, 0.07) appena ondulato.
    alfa = attributo 0..1: la sclera sfuma sopra la radice scura dell'iride e disegna da sola l'anello limbare."""
    m, nt, out = _materiale(nome)
    if not isinstance(colore, str): colore = compensa_albedo(colore)
    tc = nt.nodes.new('ShaderNodeTexCoord'); ns = _nodo(nt, 'TexNoise', Vector=tc.outputs['Object'], Scale=1 / (.9 * u), Detail=2.); bu = _nodo(nt, 'Bump', Height=ns.outputs['Fac'], Distance=.035 * u, Strength=1.)
    b = _nodo(nt, 'BsdfPrincipled', Base_Color=colore, Roughness=.45, IOR=1.40, Specular_IOR_Level=.10, Subsurface_Weight=_secondari(nt), Subsurface_Radius=(.9, .55, .38), Subsurface_Scale=u, Coat_Weight=1., Coat_IOR=1.336, Coat_Roughness=.07, Coat_Normal=bu.outputs[0])
    if alfa: _metti(nt, b.inputs['Alpha'], alfa)
    nt.links.new(b.outputs[0], out); return m


def materiale_iride(nome='iride', colore='col', rugosita=.55):
    """Iride: diffusa pura, quasi niente speculare (il riflesso lo fa la cornea)."""
    m, nt, out = _materiale(nome); b = _nodo(nt, 'BsdfPrincipled', Base_Color=colore, Roughness=rugosita, Specular_IOR_Level=.12); nt.links.new(b.outputs[0], out); return m


def materiale_caruncola(nome='caruncola', u=.1):
    """Caruncola e piega semilunare nell'angolo interno: mucosa rosa sempre bagnata. Senza, l'angolo dell'occhio sembra un taglio nella plastica."""
    return materiale_gengive(nome, u, (.50, .185, .140), 1., .18)


def crea_caruncola(centro, verso_naso, avanti, alto, u=.1, lung=3.2, alt=2.3, spess=1.7, seme=3, materiale=None):
    """Gobbetta rosa 3.2 x 2.3 x 1.7 mm nell'angolo interno (centro in scena, tre versori). ICT: centro circa (+-2.20, 3.27, 9.06) cm sulla testa neutra."""
    import bpy
    r = np.random.default_rng(seme); a = np.linspace(0, np.pi, 25)[:, None]; b = np.linspace(0, 2 * np.pi, 48, endpoint=False)[None]; X = np.cos(a) * np.ones_like(b); Y = np.sin(a) * np.cos(b); Z = np.sin(a) * np.sin(b); q = 1 + .10 * gaussian_filter(r.standard_normal((25, 48)), (2, 3), mode=('nearest', 'wrap')) / .16
    B = [np.asarray(v, float) / np.linalg.norm(v) for v in (verso_naso, alto, avanti)]; P = (X[..., None] * B[0] * lung / 2 * (1 + .25 * X[..., None]) + Y[..., None] * B[1] * alt / 2 * (1 - .35 * X[..., None]) + Z[..., None] * B[2] * spess / 2) * q[..., None] * u + np.asarray(centro, float)
    i, j = np.mgrid[0:24, 0:48]; k = i * 48 + j; k2 = i * 48 + (j + 1) % 48; F = np.stack([k, k2, k2 + 48, k + 48], -1).reshape(-1, 4); p = P.reshape(-1, 3); c0 = p.mean(0); f0 = p[F]; F = F if (np.cross(f0[:, 2] - f0[:, 0], f0[:, 3] - f0[:, 1]) * (f0.mean(1) - c0)).sum() > 0 else F[:, ::-1]; me = bpy.data.meshes.new('caruncola'); me.from_pydata(P.reshape(-1, 3).tolist(), [], F.tolist()); me.update(); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.materials.append(materiale or materiale_caruncola(u=u))
    o = bpy.data.objects.new('caruncola', me); bpy.context.scene.collection.objects.link(o); return o


def materiale_lacrima(nome='lacrima', ior=1.336):
    """Menisco lacrimale lungo il bordo della palpebra e velo sulla caruncola: acqua, liscia."""
    return materiale_cornea(nome, ior, 0.)


IRIDE = dict(castano=dict(fuori=(.072, .033, .014), dentro=(.140, .068, .027), anello=(.016, .009, .006)), castano_scuro=dict(fuori=(.045, .020, .009), dentro=(.095, .042, .016), anello=(.012, .007, .005)),
             nocciola=dict(fuori=(.110, .070, .026), dentro=(.200, .100, .030), anello=(.020, .014, .010)))


def geometria_occhio(R=12.0, Rc=7.8, limbo=5.85, prof_iride=3.05, pupilla=1.65, colore='castano', luce=None, caustica=1.1, vene=.7, lato=1, seme=1, na=720):
    """Occhio parametrico in mm, asse ottico +Z, X verso destra, Y in alto. -> {'cornea','sclera','iride','pupilla'}: (vertici, quad, {attributo: valori}).
    luce = (x, y) direzione della luce vista dall'occhio: schiarisce l'iride dal lato opposto (mezzaluna rifratta) senza caustiche. lato = +1 se il naso e' verso -X."""
    r = np.random.default_rng(seme); th = np.linspace(0, 2 * np.pi, na, endpoint=False); ell = 1 / np.sqrt(np.cos(th) ** 2 + (np.sin(th) / .955) ** 2); zc = math.sqrt(R * R - limbo ** 2) - math.sqrt(Rc * Rc - limbo ** 2)
    giro = lambda n, s: gaussian_filter1d(r.standard_normal(na), s * na / 360, mode='wrap') if n == 0 else gaussian_filter(r.standard_normal((n, na)), s, mode=('nearest', 'wrap')); norm = lambda a: a / a.std()

    def griglia(rad, z):                                       # rad, z: (n, na) -> vertici e quad
        n = rad.shape[0]; V = np.stack([rad * np.cos(th), rad * np.sin(th), z], -1).reshape(-1, 3); i, j = np.mgrid[0:n - 1, 0:na]; a = i * na + j; b = i * na + (j + 1) % na; return V, np.stack([a, a + na, b + na, b], -1).reshape(-1, 4)

    def guscio(q):                                             # raggio dall'asse -> quota della superficie esterna (sclera + cornea raccordate)
        zs = np.sqrt(np.maximum(R * R - q * q, 0)); zk = zc + np.sqrt(np.maximum(Rc * Rc - q * q, 0)); return (zs + zk + np.sqrt((zs - zk) ** 2 + .10 ** 2)) / 2
    out = {}; q = np.r_[np.linspace(.0, limbo + 1.6, 90)][:, None] * ell; V, F = griglia(q, guscio(q)); m = np.clip((limbo + .95 - q / ell) / 1.0, 0, 1); out['cornea'] = (V, F, dict(cornea=(m * m * (3 - 2 * m)).ravel()))
    # sclera
    f0 = math.asin(4.9 / R); f = np.r_[np.linspace(f0, f0 + 9.5 / R, 150), np.linspace(f0 + 9.5 / R, math.radians(108), 40)[1:]][:, None] * np.ones(na); q = (R - .03) * np.sin(f); q = q * (ell * (1 - np.clip((q - limbo) / 4, 0, 1)) + np.clip((q - limbo) / 4, 0, 1)); z = (R - .03) * np.cos(f)
    V, F = griglia(q, z); X, Y = V[:, 0], V[:, 1]; bordo = limbo + .10 * norm(giro(0, 9.)) + .05 * norm(giro(0, 2.)); a = np.clip(((q / ell) - (bordo - .55)) / .95, 0, 1); a = (a * a * (3 - 2 * a)).ravel(); s = (R * f).ravel(); d = s - R * math.asin(limbo / R)
    c = np.tile(np.array([.55, .47, .41]), (len(V), 1)); g = np.exp(-np.maximum(d, 0) / 1.1)[:, None]; c = c * (1 - .55 * g) + np.array([.36, .34, .33]) * .55 * g; naso = np.clip((-lato * X - 6.5) / 6, 0, 1); temp = np.clip((lato * X - 8.0) / 6, 0, 1); k_ = (.75 * naso + .45 * temp)[:, None]
    c = c * (1 - k_) + np.array([.50, .31, .26]) * k_; c *= 1 + .05 * norm(giro(f.shape[0], (7, 14))).ravel()[:, None]
    if vene:
        P = []; W = []; A = []                                 # vene: cammini tortuosi dalla periferia verso il limbo, nel piano (arco, angolo)
        for _ in range(int(46 * vene)):
            t = r.choice([0, np.pi]) + r.normal(0, .62) if r.random() < .8 else r.uniform(0, 2 * np.pi); ss = r.uniform(12, 17); p = ss * np.array([np.cos(t), np.sin(t)]); v = -p / ss; fin = R * math.asin(limbo / R) + abs(r.normal(.5, 1.7)); w = r.uniform(.035, .085); al = r.uniform(.25, .75); rami = [(p, v, w, al, 0)]
            while rami:
                p, v, w, al, liv = rami.pop(); curva = 0.
                for _ in range(260):
                    if np.hypot(*p) < fin or w < .018: break
                    curva = .82 * curva + r.normal(0, .17); an = curva * .55; v = np.array([v[0] * math.cos(an) - v[1] * math.sin(an), v[0] * math.sin(an) + v[1] * math.cos(an)]); v = v * .93 - .07 * p / np.hypot(*p); v /= np.hypot(*v); p = p + v * .07; P.append(p); W.append(w); A.append(al); w *= .9965
                    if liv < 2 and r.random() < .012: b_ = r.choice([-1, 1]) * r.uniform(.4, .9); rami.append((p, np.array([v[0] * math.cos(b_) - v[1] * math.sin(b_), v[0] * math.sin(b_) + v[1] * math.cos(b_)]), w * .7, al * .85, liv + 1))
        P, W, A = np.array(P), np.array(W), np.array(A); pp = np.stack([s * np.cos(np.arctan2(Y, X)), s * np.sin(np.arctan2(Y, X))], -1); dd, ii = cKDTree(P).query(pp, k=3, distance_upper_bound=.5); ok = np.isfinite(dd); ii = np.where(ok, ii, 0); kv = np.where(ok, A[ii] * np.exp(-(dd / W[ii]) ** 2), 0).max(1) * np.clip(d / .8, 0, 1)
        kv = np.maximum(kv, .22 * np.where(ok, np.exp(-(dd / (W[ii] * 5)) ** 2) * A[ii], 0).max(1)) * vene; kv = np.clip(kv, 0, .85)[:, None]; c = c * (1 - kv) + c * np.array([.80, .30, .27]) * kv
    out['sclera'] = (V, F, dict(col=compensa_albedo(np.clip(c, 0, 1)), alfa=a))
    # iride: fibre in rilievo, collaretto, cripte
    n = 150; t = np.linspace(0, 1, n)[:, None]; q = pupilla + t * (limbo + .75 - pupilla); fib = norm(giro(n, (26, .9))) + .55 * norm(giro(n, (9, .7))) + .5 * norm(giro(n, (40, 3.2))); fib = norm(fib); col = .33 + .035 * norm(giro(0, 7.)); cr = np.exp(-((t - col) / .035) ** 2)
    cripte = np.clip(norm(giro(n, (6, 5))) - 1.35, 0, 1) * np.clip((t - .30) / .1, 0, 1) * np.clip((.78 - t) / .1, 0, 1); solchi = sum(np.exp(-((t - (u_ + .012 * norm(giro(0, 14.)))) / .008) ** 2) for u_ in (.60, .71, .81)) * np.clip(.5 + norm(giro(0, 20.)) * .6, 0, 1)
    ril = .030 * fib * np.clip(t / .1, 0, 1) * np.clip((1 - t) / .25, .25, 1) + .07 * cr - .10 * cripte - .035 * solchi; zi = zc + Rc - prof_iride - .30 * t ** 1.2 + ril + .05 * np.exp(-(t / .025) ** 2); V, F = griglia(np.broadcast_to(q, (n, na)) * (ell * t + 1 - t), zi)
    I = IRIDE[colore] if isinstance(colore, str) else colore; sm = lambda v, a_, b_: (lambda w_: w_ * w_ * (3 - 2 * w_))(np.clip((v - a_) / (b_ - a_), 0, 1)); mix = lambda a_, b_, k0: np.asarray(a_) * (1 - k0[..., None]) + np.asarray(b_) * k0[..., None]
    K = np.broadcast_to(sm(t, .22, .62) + .10 * norm(giro(n, (12, 6))), (n, na)).clip(0, 1); c = mix(I['dentro'], I['fuori'], K) * np.exp(.34 * fib)[..., None] * (1 + .45 * cr - .55 * cripte - .30 * solchi)[..., None]; q_ = q * np.ones(na); an = np.clip((q_ - (limbo - 1.0 + .10 * norm(giro(0, 8.)))) / .9, 0, 1); c = mix(c, np.array(I['anello']), an ** 1.3); c = mix(c, np.array([.010, .006, .004]), np.exp(-((q_ - pupilla) / .13) ** 2))
    if luce is not None: l = np.asarray(luce, float); l = l / max(np.hypot(*l), 1e-6); cs = np.cos(th - math.atan2(-l[1], -l[0])); c *= (1 + caustica * np.clip(cs, 0, 1) ** 2 * sm(q_ / limbo, .35, .75))[..., None]
    out['iride'] = (V, F, dict(col=np.clip(c, 0, .9).reshape(-1, 3))); q = np.linspace(0, pupilla + .35, 6)[:, None] * np.ones(na); V, F = griglia(q, np.full_like(q, zc + Rc - prof_iride - .22)); out['pupilla'] = (V, F, dict(col=np.full((len(V), 3), .0015)))
    return out


def crea_occhio(nome='occhio', centro=(0, 0, 0), direzione=(0, -1, 0), alto=(0, 0, 1), u=.1, materiali=None, **kw):
    """Costruisce l'occhio in scena (4 oggetti) con i materiali di questo file. direzione = verso cui guarda. -> dict di oggetti. Ruotarlo per lo sguardo: i due occhi convergono sul punto di fuoco."""
    import bpy
    g = geometria_occhio(**kw); z = np.asarray(direzione, float); z /= np.linalg.norm(z); x = np.cross(np.asarray(alto, float), z); x /= np.linalg.norm(x); B = np.stack([x, np.cross(z, x), z], 1)
    M = materiali or dict(cornea=materiale_cornea(maschera='cornea'), sclera=materiale_sclera(u=u), iride=materiale_iride(), pupilla=materiale_iride('pupilla')); out = {}
    for k, (V, F, A) in g.items():
        me = bpy.data.meshes.new(f'{nome}_{k}'); W = (V * u) @ B.T + np.asarray(centro, float); me.vertices.add(len(W)); me.vertices.foreach_set('co', W.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype='i4'))
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.materials.append(M[k])
        for a, v in A.items():
            v = np.asarray(v, 'f4'); t = me.attributes.new(a, 'FLOAT_COLOR' if v.ndim == 2 else 'FLOAT', 'POINT'); t.data.foreach_set('color' if v.ndim == 2 else 'value', (np.c_[v, np.ones(len(v), 'f4')] if v.ndim == 2 else v).ravel())
        out[k] = o = bpy.data.objects.new(f'{nome}_{k}', me); bpy.context.scene.collection.objects.link(o)
    return out


# =====================================================================================================================
# 6. DENTI, GENGIVE, PELI
# =====================================================================================================================
def materiale_denti(nome='denti', u=.1, colore=None, collo=None, saliva=.8):
    """Smalto: avorio L* 78 a* 2.5 b* 14, non bianco; IOR 1.62, rugosita' 0.22 sotto un velo di saliva (coat IOR 1.33, 0.06). collo = attributo 0..1 verso la gengiva: piu' giallo e saturo."""
    m, nt, out = _materiale(nome); c1 = np.maximum(da_lab((67, 4.0, 22)), 0); base = colore if isinstance(colore, str) else tuple(compensa_albedo(np.maximum(da_lab((78, 2.5, 14)), 0) if colore is None else np.asarray(colore, float)))
    if collo: f = _nodo(nt, 'Mix', data_type='RGBA'); _metti(nt, f.inputs[0], collo); _metti(nt, f.inputs[6], base); _metti(nt, f.inputs[7], tuple(compensa_albedo(c1))); base = f.outputs[2]
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = _nodo(nt, 'Mapping', Vector=tc.outputs['Object'], Scale=(.9 / u, .9 / u, 5. / u)); ns = _nodo(nt, 'TexNoise', Vector=mp.outputs[0], Scale=1., Detail=2.)   # perichimazie orizzontali
    bu = _nodo(nt, 'Bump', Height=ns.outputs['Fac'], Distance=.012 * u, Strength=1.)
    b = _nodo(nt, 'BsdfPrincipled', Base_Color=base, IOR=1.62, Roughness=.22, Specular_IOR_Level=.45, Subsurface_Weight=_secondari(nt), Subsurface_Radius=(1.1, .90, .70), Subsurface_Scale=.40 * u, Coat_Weight=saliva,
              Coat_IOR=1.33, Coat_Roughness=.06, Normal=bu.outputs[0]); nt.links.new(b.outputs[0], out); return m


def colore_denti_ict(V, F, seme=2, tono=0.):
    """Colore di base (gia' compensato) per i vertici dei denti ICT (17039-21450), un dente alla volta: collo piu' giallo, bordo tagliente piu' grigio e freddo, canini piu' scuri, piccole differenze.
    V = tutti i vertici, F = tutti i quad. tono in punti di L*. Si passa come attributo a materiale_denti(colore='col')."""
    from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import connected_components
    a, b = 17039, 21451; f = F[((F >= a) & (F < b)).all(1)] - a; n = b - a; e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); _, c = connected_components(csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); P = V[a:b]; r = np.random.default_rng(seme); L = np.zeros((n, 3)); st = lambda v, x, y: (lambda t: t * t * (3 - 2 * t))(np.clip((v - x) / (y - x), 0, 1))
    med = np.median(P[:, 1])
    for k in range(c.max() + 1):
        i = c == k; y = P[i, 1]; alto = y.mean() > med; t = (y - y.min()) / max(np.ptp(y), 1e-6); t = t if alto else 1 - t; x = abs(P[i, 0].mean())           # t = 0 bordo tagliente, 1 radice
        canino = math.exp(-((x - 1.75) / .32) ** 2); base = np.array([79 + tono - 2.5 * canino - 2.5 * st(x, 1.9, 2.8) + r.normal(0, .7), 2.6 + .8 * canino, 13.5 + 3.5 * canino + r.normal(0, .8)])
        col, inc = st(t, .45, .85)[:, None], (1 - st(t, .02, .20))[:, None]; L[i] = base + col * np.array([-4.5, 2.2, 5.5]) + inc * np.array([-3.5, -1.2, -4.5])
    return compensa_albedo(np.clip(da_lab(L), 0, .95))


def materiale_gengive(nome='gengive', u=.1, colore=None, bagnato=1., scala=.45):
    """Gengiva L* 48 a* 23 b* 14, sempre bagnata (coat 1, 0.10), buccia d'arancia 0.5 mm. Anche per l'interno della bocca: colore=(.20,.055,.05).
    scala = millimetri del raggio: sugli oggetti piccoli o sottili tenerla sotto 1/5 dello spessore, altrimenti il rosso scappa dal retro e la mucosa diventa grigia."""
    m, nt, out = _materiale(nome); c = tuple(compensa_albedo(np.maximum(da_lab((48, 23, 14)), 0) if colore is None else colore)); tc = nt.nodes.new('ShaderNodeTexCoord')
    ns = _nodo(nt, 'TexNoise', Vector=tc.outputs['Object'], Scale=1 / (.5 * u), Detail=2.); bu = _nodo(nt, 'Bump', Height=ns.outputs['Fac'], Distance=.05 * u, Strength=1.)
    b = _nodo(nt, 'BsdfPrincipled', Base_Color=c, IOR=1.40, Roughness=.35, Subsurface_Weight=_secondari(nt), Subsurface_Radius=(1.2, .32, .28), Subsurface_Scale=scala * u, Coat_Weight=bagnato, Coat_IOR=1.34, Coat_Roughness=.10,
              Normal=bu.outputs[0]); nt.links.new(b.outputs[0], out); return m


# Misure (mm). densita' per cm2; raggio alla radice -> alla punta; lunghezza
PELI = dict(peluria_guancia=dict(densita=110, lung=(.6, 1.8), raggio=(.010, .003), melanina=.12, rosso=.6, inclinazione=22), peluria_mandibola=dict(densita=130, lung=(1.0, 2.6), raggio=(.011, .003), melanina=.15, rosso=.6, inclinazione=20),
            peluria_fronte=dict(densita=150, lung=(.4, 1.0), raggio=(.008, .0025), melanina=.12, rosso=.6, inclinazione=25), sopracciglia=dict(numero=400, lung=(5., 9.), raggio=(.034, .006), melanina=.84, rosso=.38),
            ciglia_sup=dict(numero=130, lung=(7.5, 10.5), raggio=(.040, .004), melanina=.92, rosso=.3), ciglia_inf=dict(numero=75, lung=(4.5, 6.5), raggio=(.030, .004), melanina=.88, rosso=.3))


def materiale_peli(nome='peli', melanina=.80, rosso=.45, rugosita=.28, radiale=.35, casuale=.25, modello='CHIANG'):
    """Capelli, sopracciglia, ciglia, peluria: Principled Hair. melanina 0.12 peluria, 0.80 castano scuro, 0.92 ciglia."""
    m, nt, out = _materiale(nome); h = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); h.model = modello; h.parametrization = 'MELANIN'
    for k, v in {'Melanin': melanina, 'Melanin Redness': rosso, 'Roughness': rugosita, 'Radial Roughness': radiale, 'IOR': 1.55, 'Offset': math.radians(2.), 'Random Color': casuale, 'Random Roughness': .2}.items():
        if k in h.inputs and h.inputs[k].enabled: h.inputs[k].default_value = v
    nt.links.new(h.outputs[0], out); return m


# =====================================================================================================================
# 7. MAPPE DEL VOLTO PER ICT-FACEKIT (tessera UV 0, valgono per ogni identita' ed espressione perche' le UV sono le stesse)
# =====================================================================================================================
ICT_68 = [1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914, 2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075,
          1147, 4269, 3360, 1507, 1542, 1537, 1528, 1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841, 5702, 5711, 5533, 6216, 6207, 6470, 5517, 5966]
ICT_MM_UV = 308.    # millimetri di pelle per unita' UV sul viso (293-325 tra guancia, naso e fronte)


def _posizioni_uv(V, VT, F, FT, ris):
    """Rasterizza le posizioni 3D nello spazio UV: (ris, ris, 3) con v verso l'alto (riga 0 = v 0, come le immagini Blender) e maschera."""
    P = np.zeros((ris, ris, 3), 'f4'); M = np.zeros((ris, ris), bool); U = VT[FT] * ris - .5
    for a, b, c in ((0, 1, 2), (0, 2, 3)):
        for t, q in zip(U[:, [a, b, c]], V[F[:, [a, b, c]]]):
            x0, y0 = np.maximum(np.floor(t.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int), ris - 1)
            if x1 < x0 or y1 < y0: continue
            d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
            if abs(d) < 1e-9: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1) - t[0, 0], np.arange(y0, y1 + 1) - t[0, 1])
            u = (X * (t[2, 1] - t[0, 1]) - Y * (t[2, 0] - t[0, 0])) / d; v = (Y * (t[1, 0] - t[0, 0]) - X * (t[1, 1] - t[0, 1])) / d; k = (u >= -1e-3) & (v >= -1e-3) & (u + v <= 1.001)
            if k.any(): s = (slice(y0, y1 + 1), slice(x0, x1 + 1)); P[s][k] = q[0] + u[k][:, None] * (q[1] - q[0]) + v[k][:, None] * (q[2] - q[0]); M[s][k] = True
    return P, M


def _contorno(F, FT, VT, *archi):
    """Archi di indici ICT_68 -> poligono UV liscio (spline cubica per ogni arco, spigolo vivo dove due archi si incontrano: commessura, angoli dell'occhio)."""
    from scipy.interpolate import CubicSpline
    uv = {}; [uv.setdefault(int(a), int(b)) for a, b in zip(F.ravel(), FT.ravel())]; out = []
    for ids in archi:
        q = np.array([VT[uv[ICT_68[i]]] for i in ids]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; out.append(CubicSpline(t, q)(np.linspace(0, t[-1], 160)[:-1]))
    return np.concatenate(out)


def _dentro(poli, ris, sfuma_px):
    """Poligono UV -> maschera 0..1 sfumata."""
    from PIL import Image, ImageDraw
    im = Image.new('L', (ris, ris)); ImageDraw.Draw(im).polygon([(float(a * ris), float(b * ris)) for a, b in poli], fill=255); return gaussian_filter(np.asarray(im, 'f4') / 255, sfuma_px)


def mappe_volto_ict(V, VT, F, FT, ris=2048, seme=7, lentiggini=320, rossore=1., chiazze=.75, nei=2, zone=None, forza_lent=1.):
    """V, VT = vertici e UV della testa NEUTRA (cm); F, FT = quad del materiale M_Face (primi 9230). -> dizionario di matrici (riga 0 = v 0):
    albedo (lineare, colore voluto), base (lineare, gia' compensato per RANDOM_WALK), par (rugosita', speculare, coat), zone (naso, fronte, mento), lab (labbra, umido, forza del rilievo)."""
    from scipy.ndimage import distance_transform_edt, zoom
    r = np.random.default_rng(seme); Z = {**ZONE, **(zone or {})}; n = ris // 2; P, M = _posizioni_uv(V, VT, F, FT, n)
    P = P[tuple(distance_transform_edt(~M, return_distances=False, return_indices=True))]; x, y, z = np.moveaxis(P, -1, 0); ax = np.abs(x)
    g = lambda c, s: np.exp(-.5 * (((ax - c[0]) / s[0]) ** 2 + ((y - c[1]) / s[1]) ** 2 + ((z - c[2]) / s[2]) ** 2)); st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    w = dict(fronte=st(y, 5.0, 7.0) * st(z, 2., 5.), mento=np.clip(1.25 * g((0, -6.2, 10.8), (1.7, 1.2, 3.)), 0, 1), collo=np.maximum(st(-y, 7.4, 9.2) * st(10.2 - z, 0, 1.5), st(4.5 - z, 0, 2.5) * st(-y, 2, 5)),
             naso=np.clip(1.5 * np.maximum(g((0, .7, 12.2), (.95, 1.25, 1.6)), g((1.3, -.45, 11.2), (.5, .5, .8))), 0, 1), palpebra=np.clip(1.3 * g((3.1, 4.35, 9.3), (1.15, .50, 1.2)), 0, 1),
             sotto_occhio=np.clip(1.35 * g((2.75, 2.35, 9.2), (1.05, .42, 1.2)), 0, 1), orecchio=st(ax, 7.2, 7.8) * st(5.2 - z, 0, 1.5) * st(y, -2.4, -1.2) * st(6.2 - y, 0, 1.))
    p = np.broadcast_to(np.array(Z['guancia'], 'f4'), (n, n, 7)).copy()
    for k, v in w.items(): p += v[..., None] * (np.array(Z[k], 'f4') - p)
    p[..., 1] *= 1 + rossore * (.30 * g((3.9, .2, 9.7), (1.5, 1.2, 1.6)) + .22 * g((0, .3, 13.), (.7, .6, .9)) + .30 * g((1.45, -.7, 10.9), (.35, .5, .7)) + .10 * g((0, -2.0, 11.4), (1.2, .5, 1.)))
    p[..., 0] *= 1 + .10 * g((0, -1.9, 11.4), (1.8, .5, 1.2)); pal = sum(_dentro(_contorno(F, FT, VT, *a), n, 1.0 * n / ICT_MM_UV) for a in (((36, 37, 38, 39), (39, 40, 41, 36)), ((42, 43, 44, 45), (45, 46, 47, 42))))
    p[..., 1] *= 1 + 1.2 * pal; p[..., 2] = np.where(pal > .02, .22, p[..., 2])                                      # bordo delle palpebre, rosato
    su = lambda a: zoom(a, (2, 2) + (1,) * (a.ndim - 2), order=1, grid_mode=True, mode='nearest'); p = su(p); mm = ris / ICT_MM_UV
    q = [_rumore(ris, s * mm, r) for s in (4.0, 1.6, .7)]; hb = p[..., 1] * np.exp(chiazze * (.055 * q[0] + .085 * q[1] + .06 * q[2])); mel = p[..., 0] * np.exp(chiazze * (.045 * _rumore(ris, 5. * mm, r) + .045 * _rumore(ris, 1.2 * mm, r)))
    L = _dentro(_contorno(F, FT, VT, (48, 49, 50, 51, 52, 53, 54), (54, 55, 56, 57, 58, 59, 48)), ris, .45 * mm); Lp = zoom(P, (2, 2, 1), order=1, grid_mode=True, mode='nearest'); sopra = st(Lp[..., 1], -3.6, -3.2)
    inf, sup = np.array(Z['labbro_inf'], 'f4'), np.array(Z['labbro_sup'], 'f4'); qL = np.exp(.10 * q[1] + .10 * _rumore(ris, .45 * mm, r))
    lm, lh = inf[0] + (sup[0] - inf[0]) * sopra, (inf[1] + (sup[1] - inf[1]) * sopra) * qL; bordo = L * (1 - L) * 4; mel = mel + (lm - mel) * L + .0025 * bordo; hb = np.exp(np.log(hb) + (np.log(lh) - np.log(hb)) * L)
    # lentiggini: dense su naso e zigomi, forma irregolare, intensita' molto variabile (molte deboli, poche forti)
    if lentiggini or nei:
        d = su(np.clip(g((2.6, 1.0, 10.2), (1.9, 1.0, 2.)) + .9 * g((0, 1.6, 12.), (1., 1.1, 1.5)) + .25 * g((3.5, -.8, 9.6), (2., 1.4, 2.)) + .12 * g((0, 7.5, 10.), (3.5, 1.5, 2.)), 0, 1)); d[L > .05] = 0; d[su(M.astype('f4')) < .5] = 0; d = np.where(su(pal) > .02, 0, d)
        t = np.cumsum(d.ravel()); i = np.searchsorted(t, r.uniform(0, t[-1], lentiggini)); rr = np.exp(r.normal(np.log(.44), .36, lentiggini)).clip(.20, 1.0); aa = forza_lent * (.030 * r.beta(1.2, 3.6, lentiggini) + .003)
        mk = (su(M.astype('f4')) > .5) & (L < .02) & (Lp[..., 2] > 6); mk &= (np.abs(Lp[..., 0]) > 1.6) & (Lp[..., 1] < 2) & (Lp[..., 1] > -6); j = r.choice(np.flatnonzero(mk.ravel()[::7]) * 7, nei); i = np.r_[i, j]; rr = np.r_[rr, r.uniform(.6, .95, nei)]; aa = np.r_[aa, r.uniform(.10, .15, nei)]
        wx = .20 * q[2] + .14 * _rumore(ris, .30 * mm, r)
        for c, ra, a in zip(i, rr, aa):
            cy, cx = divmod(int(c), ris); k = int(3 * ra * mm) + 2; s = (slice(max(cy - k, 0), cy + k + 1), slice(max(cx - k, 0), cx + k + 1)); Y, X = np.mgrid[s]; e = np.hypot(X - cx, (Y - cy) * r.uniform(.75, 1.3)) / (ra * mm) + wx[s]; mel[s] += a / (1 + np.exp((e - 1) / (.26 if a < .09 else .13)))
    alb = pelle_colore(np.clip(mel, .002, .4), np.clip(hb, .002, .28), p[..., 2]).astype('f4'); base = compensa_albedo(alb).astype('f4')
    umido = _dentro(_contorno(F, FT, VT, (60, 61, 62, 63, 64), (64, 65, 66, 67, 60)), ris, 1.2 * mm); forza = p[..., 6] * (1 - .6 * su(pal)) * (1 - L) * su(.88 + .37 * g((1.9, .2, 10.5), (1.5, 1.7, 2.5)))
    return dict(albedo=alb, base=base, par=p[..., 3:6].astype('f4'), zone=np.stack([w['naso'], w['fronte'], w['mento']], -1).astype('f4'), lab=np.stack([L, np.clip(umido * 1.6, 0, 1), np.clip(forza / 1.5, 0, 1)], -1).astype('f4'), posizioni=P, maschera=M)


def immagini_volto(m):
    """Matrici di mappe_volto_ict -> immagini Blender a 8 bit: il colore in sRGB, il resto Non-Color."""
    import bpy
    out = {}
    for k in ('base', 'par', 'zone', 'lab'):
        a = srgb(m[k]) if k == 'base' else np.clip(m[k], 0, 1); h, w = a.shape[:2]; im = bpy.data.images.new('volto_' + k, w, h, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if k == 'base' else 'Non-Color'
        im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], -1).astype('f4').ravel()); im.update(); im.pack(); out[k] = im
    return out


def materiale_volto_ict(immagini, u=.1, nome='volto', uvmap='UVMap', tile=24., n=1024, forza=1., secondari=True, umido=True):
    """Materiale completo del viso ICT: pelle con mappe per zona + labbra, un solo Principled per parte, tutto su UV (308 mm per unita')."""
    m, nt, out = _materiale(nome); um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = uvmap

    def tex(k):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = immagini[k]; t.interpolation = 'Cubic' if k == 'base' else 'Linear'; t.extension = 'EXTEND'; nt.links.new(um.outputs[0], t.inputs[0])
        if k == 'base': return t.outputs[0]
        s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], s.inputs[0]); return s.outputs
    c, par, zo, la = tex('base'), tex('par'), tex('zone'), tex('lab'); f = _m(nt, 'MULTIPLY', la[2], 1.5 * forza); uv = (uvmap, ICT_MM_UV)
    a = _chiusura(nt, u, c, par[0], par[1], par[2], .30, RAGGIO_PELLE, 1., f, {'guancia': None, 'naso': zo[0], 'fronte': zo[1], 'mento': zo[2]}, tile, n, uv, 0., 'RANDOM_WALK', secondari, False)
    b = _chiusura_labbra(nt, u, colore=c, umido=la[1] if umido else None, secondari=secondari, uv=uv, tile=tile, n=n); mx = nt.nodes.new('ShaderNodeMixShader')
    for i, s in enumerate((la[0], a, b)): nt.links.new(s, mx.inputs[i])
    nt.links.new(mx.outputs[0], out); return m


# =====================================================================================================================
# 8. CAMERA E DENOISE
# =====================================================================================================================
def camera_ritratto(cam, occhio, u=.1, lente=85., f=2.8, sensore=36., lamelle=9):
    """Obiettivo e fuoco sull'occhio piu' vicino. Il fattore 1/(1000 u) serve perche' Cycles calcola l'apertura come se la scena fosse in metri: in cm f/2.8 -> fstop 0.028.
    Distanza: a 85 mm un volto con spalle in verticale sta a 1.4-1.8 m (140-180 unita' in cm). Profondita' di campo a 1.5 m: 52 mm a f/2.8, 37 mm a f/2, 26 mm a f/1.4."""
    from mathutils import Vector
    c = cam.data; c.lens = lente; c.sensor_width = sensore; c.dof.use_dof = True; c.dof.aperture_fstop = f / (1000 * u); c.dof.aperture_blades = lamelle; c.dof.aperture_rotation = .3
    d = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1)); c.dof.focus_distance = max(1e-4, (Vector(occhio) - cam.matrix_world.translation).dot(d)); return c.dof.focus_distance


def campionamento(scena, spp=128, seme=0, passate=True):
    """Impostazioni Cycles provate su CPU per la pelle: rimbalzi corti, niente caustiche, passate per il denoise conservate (si uniscono piu' semi in EXR e si toglie il rumore alla fine)."""
    c = scena.cycles; c.samples = spp; c.seed = seme; c.use_adaptive_sampling = False; c.use_denoising = False; c.max_bounces = 8; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 8; c.transparent_max_bounces = 24
    c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = .5; c.sample_clamp_indirect = 8.; c.sample_clamp_direct = 0.
    if passate:
        for v in scena.view_layers: v.cycles.denoising_store_passes = True


def denoise(img, albedo=None, normale=None, prefiltro='Accurate', qualita='High', rimetti=0., cartella=None):
    """OIDN attraverso il compositor di Blender, su matrici (h,w,3) con la riga 0 in alto. rimetti = quota di immagine rumorosa rimescolata (0.10-0.20 con >= 64 spp tiene vivi i pori)."""
    import bpy, tempfile, os
    prima = bpy.context.window.scene if bpy.context.window else bpy.context.scene; s = bpy.data.scenes.new('_denoise'); h, w = img.shape[:2]; ng = bpy.data.node_groups.new('_denoise', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    d = ng.nodes.new('CompositorNodeDenoise'); d.inputs['Prefilter'].default_value = prefiltro; d.inputs['Quality'].default_value = qualita; d.inputs['HDR'].default_value = True; ims = []
    for k, a in (('Image', img), ('Albedo', albedo), ('Normal', normale)):
        if a is None: continue
        im = _immagine('_dn_' + k, np.asarray(a)[::-1]); n = ng.nodes.new('CompositorNodeImage'); n.image = im; ng.links.new(n.outputs[0], d.inputs[k]); ims.append(im)
    o = ng.nodes.new('NodeGroupOutput'); ng.links.new(d.outputs[0], o.inputs[0]); s.compositing_node_group = ng; s.render.use_compositing = True; s.render.compositor_device = 'CPU'; s.render.compositor_denoise_device = 'CPU'; s.render.engine = 'CYCLES'; s.cycles.samples = 1; s.cycles.use_denoising = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; q = s.render.image_settings; q.media_type = 'IMAGE'; q.file_format = 'OPEN_EXR'; q.color_depth = '32'; q.color_mode = 'RGB'; f = os.path.join(cartella or tempfile.gettempdir(), f'_dn_{os.getpid()}.exr'); s.render.filepath = f
    cam = bpy.data.objects.new('_dn', bpy.data.cameras.new('_dn')); s.collection.objects.link(cam); s.camera = cam; bpy.ops.render.render(write_still=True, scene=s.name)
    im = bpy.data.images.load(f, check_existing=False); a = np.empty(w * h * im.channels, 'f4'); im.pixels.foreach_get(a); a = a.reshape(h, w, im.channels)[::-1, :, :3].copy()
    for x in ims + [im]: bpy.data.images.remove(x)
    bpy.data.scenes.remove(s); bpy.data.node_groups.remove(ng); bpy.data.objects.remove(cam); os.remove(f)
    return a if not rimetti else a * (1 - rimetti) + rimetti * np.asarray(img)[..., :3]


# =====================================================================================================================
# 9. PELI PIANTATI SULLA PELLE: peluria del viso, sopracciglia
# =====================================================================================================================
def curve_peli(nome, P, R, materiale=None):
    """P (n peli, k punti, 3) e R (n, k) raggi in unita' di scena -> oggetto Curves (peli veri per Cycles)."""
    import bpy
    n, k = P.shape[:2]; h = bpy.data.hair_curves.new(nome); h.add_curves([k] * n); h.attributes['position'].data.foreach_set('vector', np.asarray(P, 'f4').ravel())
    a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(R, 'f4').ravel()); o = bpy.data.objects.new(nome, h); bpy.context.scene.collection.objects.link(o)
    if materiale: h.materials.append(materiale)
    return o


def _campiona_superficie(obj, n, rng, uvmap='UVMap', peso_tri=None):
    """n punti uniformi per area sulla mesh valutata (suddivisione compresa): posizione e normale nel mondo, UV."""
    import bpy
    dg = bpy.context.evaluated_depsgraph_get(); e = obj.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); nt = len(me.loop_triangles); tv = np.empty(nt * 3, 'i4'); tl = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('vertices', tv); me.loop_triangles.foreach_get('loops', tl)
    co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); no = np.empty(len(me.vertices) * 3, 'f4'); me.vertex_normals.foreach_get('vector', no); uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[uvmap].uv.foreach_get('vector', uv); e.to_mesh_clear()
    M = np.array(obj.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; no = no.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); uv = uv.reshape(-1, 2); tv, tl = tv.reshape(-1, 3), tl.reshape(-1, 3)
    A = np.linalg.norm(np.cross(co[tv[:, 1]] - co[tv[:, 0]], co[tv[:, 2]] - co[tv[:, 0]]), axis=1) / 2
    if peso_tri is not None: A = A * peso_tri(uv[tl].mean(1))
    i = np.searchsorted(np.cumsum(A), rng.uniform(0, A.sum(), n)).clip(0, nt - 1); b = np.sqrt(rng.random(n)); c = rng.random(n); w = np.stack([1 - b, b * (1 - c), b * c], 1)[..., None]
    N = (no[tv[i]] * w).sum(1); return (co[tv[i]] * w).sum(1), N / np.linalg.norm(N, axis=1, keepdims=True), (uv[tl[i]] * w).sum(1), float(A.sum())


def _leggi_mappa(M, uv):
    h, w = M.shape[:2]; c = [np.clip(uv[:, 1], 0, 1) * h - .5, np.clip(uv[:, 0], 0, 1) * w - .5]; return np.stack([map_coordinates(M[..., k], c, order=1, mode='nearest') for k in range(M.shape[-1])], -1)


def _pelo(P, N, D, lung, incl, piega, k):
    """Pelo che esce dalla pelle con inclinazione incl (gradi) verso D (tangente) e si piega verso la pelle."""
    T = D - (D * N).sum(1, keepdims=True) * N; T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6); a = np.radians(incl)[:, None]; s = np.linspace(0, 1, k); out = [P - N * .04 * lung[:, None]]; ds = lung[:, None] / (k - 1)
    for j in range(1, k): b = a * (1 - piega * s[j]); out.append(out[-1] + ds * (np.cos(b) * T + np.sin(b) * N))
    return np.stack(out, 1)


def peluria_ict(obj, mappe, u=.1, densita=110, lunghezza=1., raggio=.010, seme=3, materiale=None, asse=None):
    """Peluria chiara del viso su una testa ICT (obj = mesh con UV ICT, mappe = mappe_volto_ict). densita' massima per cm2; lunghezze reali 0.4-2.2 mm.
    Si vede solo in controluce e sul bordo del viso: e' il segno che toglie l'effetto plastica al profilo. asse: funzione ICT(x,y,z) -> scena (predefinita x,-z,y)."""
    r = np.random.default_rng(seme); asse = asse or (lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)); st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    P, N, uv, A = _campiona_superficie(obj, 1000, r); n = int(A / (10 * u) ** 2 * densita); P, N, uv, _ = _campiona_superficie(obj, n, r); q = _leggi_mappa(mappe['posizioni'], uv); la = _leggi_mappa(mappe['lab'], uv)[:, 0]; zo = _leggi_mappa(mappe['zone'], uv); ma = _leggi_mappa(mappe['maschera'][..., None].astype('f4'), uv)[:, 0]
    x, y, z = q.T; ax = np.abs(x); sg = np.sign(x) + (x == 0); occhi = np.exp(-.5 * (((ax - 3.1) / 1.5) ** 2 + ((y - 3.5) / .75) ** 2)); lat = st(ax, 3.5, 6.5)
    rho = (.65 + .35 * lat) * (1 - .55 * zo[:, 0]) * (1 - np.clip(1.3 * occhi, 0, 1)) * (la < .05) * (z > -1) * (ma > .5); k = r.random(n) < rho; P, N, x, y, z, ax, sg, lat, zo = (a[k] for a in (P, N, x, y, z, ax, sg, lat, zo)); n = len(P)
    fr = st(y, 5., 7.); ba = np.exp(-.5 * (((ax - .9) / 1.1) ** 2 + ((y + 1.9) / .5) ** 2)); L = (1.15 + .75 * lat - .45 * fr - .25 * ba - .75 * zo[:, 0]) * np.exp(r.normal(0, .28, n)) * u * lunghezza; L *= 1 + 1.1 * st(ax, 6., 7.) * st(y, -1, 1.5)
    D = np.stack([sg * (.55 + .25 * lat), -.85 + 1.5 * fr, -.45 * lat - .1], -1) + r.normal(0, .22, (n, 3)); S = _pelo(P, N, _gira(obj, asse(D)), L, r.normal(24, 7, n).clip(8, 50), .75, 5)
    R = (raggio * u * np.exp(r.normal(0, .22, n)))[:, None] * np.array([1., .95, .8, .55, .2]); return curve_peli('peluria', S, R, materiale or materiale_peli('peluria', .12, .55, .35, .40, .3))


def _gira(obj, D):
    M = np.array(obj.matrix_world)[:3, :3]; return D @ (M / np.linalg.norm(M, axis=0)).T


def sopracciglia_ict(obj, mappe, u=.1, numero=400, spessore=1., arco=0., seme=5, materiale=None, asse=None):
    """Sopracciglia da donna su testa ICT: numero peli visibili per lato (piu' un 35% di peli fini), 5-9 mm, raggio 0.035 mm alla radice. All'attacco vanno in su, poi si coricano verso la tempia; le file alte scendono, le basse salgono."""
    r = np.random.default_rng(seme); asse = asse or (lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)); st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    cx = np.array([1.05, 2.3, 3.6, 4.75, 5.75]); cy = np.array([5.55, 5.86, 6.08 + arco, 5.86 + arco * .6, 5.22]); hw = np.array([.40, .42, .34, .21, .06]) * spessore; from scipy.interpolate import PchipInterpolator as PI; fy, fh, dy = PI(cx, cy), PI(cx, hw), PI(cx, cy).derivative()

    def dens(q):
        ax = np.abs(q[:, 0]); ok = (ax > cx[0] - .1) & (ax < cx[-1]) & (q[:, 2] > 5); c = np.clip(ax, cx[0], cx[-1]); v = (q[:, 1] - fy(c)) / np.maximum(fh(c), .03); t = (c - cx[0]) / (cx[-1] - cx[0]); return np.where(ok, np.clip(1.15 - np.abs(v) ** 2.2, 0, 1) * (.30 + .70 * st(t, .0, .16)) * (1 - .35 * st(t, .8, 1.)), 0), v, t
    pos = mappe['posizioni']; peso = lambda uv: (dens(_leggi_mappa(pos, uv))[0] > 0).astype(float) + 1e-9; S = []; T = []
    P, N, uv, _ = _campiona_superficie(obj, int(numero * 12), r, peso_tri=peso); q = _leggi_mappa(pos, uv); d, v, t = dens(q); k = r.random(len(d)) < d; P, N, q, v, t = P[k], N[k], q[k], v[k], t[k]; sg = np.sign(q[:, 0])
    ii = np.concatenate([np.flatnonzero(sg == s_)[:int(numero * 1.35)] for s_ in (-1, 1)]); P, N, q, v, t, sg = P[ii], N[ii], q[ii], v[ii], t[ii], sg[ii]; n = len(P); fini = r.random(n) < .26
    pend = np.degrees(np.arctan(dy(np.clip(np.abs(q[:, 0]), cx[0], cx[-1])))); a = 78 + (24 - 78) * st(t, .02, .30); a = a * (1 - st(t, .35, .8)) + (pend - 2) * st(t, .35, .8); a -= np.clip(v, -1, 1) * 24 * st(t, .10, .35); a = np.radians(a + r.normal(0, 7.5, n))
    L = (5.6 + 2.6 * st(t, .05, .4) - 3.0 * st(t, .72, 1.)) * np.exp(r.normal(0, .16, n)) * np.where(fini, .7, 1) * u; D = _gira(obj, asse(np.stack([sg * np.cos(a), np.sin(a), 0 * a], -1))); C = _pelo(P, N, D, L, r.normal(17, 4, n).clip(7, 30), .85, 8)
    # curva nel piano della pelle: i peli dell'attacco si piegano verso la tempia
    e = _gira(obj, asse(np.stack([sg, -.15 + 0 * sg, 0 * sg], -1))); e -= (e * N).sum(1, keepdims=True) * N; w = np.linspace(0, 1, 8)[None, :, None] ** 2; C = C + e[:, None] * w * (L * (.10 + .30 * (1 - st(t, .05, .35))) * np.exp(r.normal(0, .4, n)))[:, None, None]
    R = (.034 * u * np.where(fini, .5, 1) * np.exp(r.normal(0, .15, n)))[:, None] * np.array([.8, 1., 1., .95, .85, .68, .45, .16]); return curve_peli('sopracciglia', C, R, materiale or materiale_peli('sopracciglia', .84, .38, .30, .35, .35))


def ciglia_ict(obj, mappe, VT, F, FT, u=.1, sopra=115, sotto=62, lunghezza=1., seme=9, materiale=None, asse=None):
    """Ciglia vere sul bordo delle palpebre ICT: sopra 7-10.5 mm, sotto 4-6.5 mm, a gruppetti di 2-4 con le punte vicine, arricciate. VT, F, FT = UV e quad del viso."""
    r = np.random.default_rng(seme); asse = asse or (lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)); pos = mappe['posizioni']; oc = lambda uv: (lambda q: ((np.abs(np.abs(q[:, 0]) - 3.15) < 1.7) & (np.abs(q[:, 1] - 3.5) < .9) & (q[:, 2] > 7.5)).astype(float) + 1e-9)(_leggi_mappa(pos, uv))
    P, N, uv, _ = _campiona_superficie(obj, 160000, r, peso_tri=oc); al = cKDTree(uv); C = []; Rr = []; W = np.linspace(0, 1, 11)
    for sg, su_, giu in ((-1, (39, 38, 37, 36), (39, 40, 41, 36)), (1, (42, 43, 44, 45), (42, 47, 46, 45))):
        for arco_, n, alto in ((su_, sopra, True), (giu, sotto, False)):
            q = _contorno(F, FT, VT, arco_); t0 = np.sort(r.uniform(.05 if alto else .16, .985, n)); g = np.cumsum(r.random(n) < .42); cen = np.array([t0[g == i].mean() if (g == i).any() else 0 for i in range(g.max() + 1)])[g]; i = (t0 * (len(q) - 1)).astype(int); p = P[al.query(q[i])[1]]; no = N[al.query(q[i])[1]]
            p = p + no * .05 * u + _gira(obj, asse(np.stack([0 * t0, (1 if alto else -1) * r.uniform(.0, .8 if alto else .6, n), 0 * t0], -1))) * u; m = np.sin(np.pi * np.clip(t0 * .92 + .06, 0, 1)) ** .7; L = (5.4 + 3.6 * m * (.8 + .4 * t0) if alto else 3.2 + 2.2 * m) * np.exp(r.normal(0, .13, n)) * np.where(r.random(n) < .28, r.uniform(.5, .85, n), 1) * u * lunghezza
            fan = np.radians((-22 + 68 * t0 if alto else -14 + 50 * t0) + (6 if alto else 2) * (cen - t0) * 60 + r.normal(0, 7.5, n)); fr = _gira(obj, asse(np.stack([sg * np.sin(fan), 0 * fan, np.cos(fan)], -1))); up = _gira(obj, asse(np.stack([0 * t0, 1 + 0 * t0, 0 * t0], -1))); a0, a1 = (r.normal(-16, 8, n), r.normal(56, 13, n)) if alto else (r.normal(-34, 8, n), r.normal(-12, 9, n))
            c = [p]; [c.append(c[-1] + (L / 10)[:, None] * (np.cos(b)[:, None] * fr + np.sin(b)[:, None] * up)) for b in (np.radians(a0 + (a1 - a0) * w ** .85) for w in W[1:])]; C.append(np.stack(c, 1)); Rr.append(((.038 if alto else .027) * u * np.exp(r.normal(0, .12, n)))[:, None] * (1 - .92 * W ** 1.6))
    return curve_peli('ciglia', np.concatenate(C), np.concatenate(Rr), materiale or materiale_peli('ciglia', .93, .3, .25, .3, .1))


# =====================================================================================================================
# 10. SVILUPPO DA FOTO: immagine lineare (EXR) -> foto. Solo numpy e scipy
# =====================================================================================================================
def _sfoca(a, s):
    """Gaussiana separabile; per sigma grandi lavora su una copia ridotta."""
    if s <= 0: return a
    k = int(max(1, s // 5))
    if k == 1: return np.stack([gaussian_filter(a[..., c], s, mode='nearest') for c in range(a.shape[-1])], -1)
    h, w = a.shape[:2]; H, W = -(-h // k) * k, -(-w // k) * k; p = np.pad(a, ((0, H - h), (0, W - w), (0, 0)), 'edge').reshape(H // k, k, W // k, k, -1).mean((1, 3)); p = np.stack([gaussian_filter(p[..., c], s / k, mode='nearest') for c in range(a.shape[-1])], -1)
    y = (np.arange(h) + .5) / k - .5; x = (np.arange(w) + .5) / k - .5; Y, X = np.meshgrid(y, x, indexing='ij'); return np.stack([map_coordinates(p[..., c], [Y, X], order=1, mode='nearest') for c in range(a.shape[-1])], -1)


def curva_foto(v, contrasto=1.35, bianco=5.5, grigio=.18, uscita=.18):
    """Curva da macchina fotografica su valori lineari: pendenza `contrasto` sul grigio medio, spalla dolce, bianco pieno a `bianco` (5.5 = +4.9 EV sul grigio). Hill: A v^n / (v^n + s^n)."""
    n = contrasto; s_n = None
    for _ in range(40):                                        # risolve A e s: f(grigio)=uscita, f(bianco)=1, pendenza logaritmica sul grigio = contrasto
        s_n = (bianco ** n * grigio ** n * (1 - uscita)) / max(uscita * bianco ** n - grigio ** n, 1e-9) if n else 0; pend = n * (1 - grigio ** n / (grigio ** n + s_n)); n *= (contrasto / pend) ** .7
    A = (bianco ** n + s_n) / bianco ** n; x = np.maximum(v, 0) ** n; return A * x / (x + s_n)


def esposizione_auto(img, maschera=None, bersaglio=.36, percentile=60):
    """EV che porta la pelle (maschera) o l'immagine al valore lineare voluto prima della curva: pelle chiara al sole 0.34-0.42, cioe' circa +1 EV sul grigio medio."""
    Y = np.asarray(img)[..., :3] @ np.array([.2126, .7152, .0722]); Y = Y[maschera > .5] if maschera is not None else Y.ravel(); return float(np.log2(bersaglio / max(np.percentile(Y, percentile), 1e-6)))


def sviluppo_foto(img_linear, ev=0., bianco=(1., 1., 1.), contrasto=1.35, punto_bianco=5.5, tinta_tenuta=.35, saturazione=1.04, morbidezza=.42, bagliore=.020, alone=.055, vignetta=.28, aberrazione=.00022, grana=.013, grana_px=1.25, nero=.0035,
                  nitidezza=.45, nitidezza_px=.85, seme=0, uscita='uint8'):
    """(h, w, 3) lineare Rec.709, riga 0 in alto -> foto sRGB (uint8 o float 0..1). Pensata per 1600-3000 px di altezza; i valori in pixel si riferiscono all'immagine finale.
    ev esposizione | bianco guadagni RGB del bilanciamento | contrasto pendenza sul grigio medio (1.25 morbido, 1.35 camera neutra, 1.5 deciso) | punto_bianco lineare che diventa 255
    tinta_tenuta 0 = curva per canale (le luci scolorano come su pellicola), 1 = tinta intatta | morbidezza sfocatura dell'ottica (px) | bagliore luce diffusa nelle lenti (somma 1) | alone alone rosso-arancio dei bordi bruciati
    vignetta perdita agli angoli in EV | aberrazione scarto radiale rosso/blu (0.00022 = 0.3 px al bordo di 2400) | grana ampiezza sui mezzi toni (sRGB 0..1) | nitidezza maschera di contrasto"""
    a = np.nan_to_num(np.asarray(img_linear, 'f4')[..., :3], nan=0., posinf=1e3).clip(0, 1e3) * (2. ** ev) * np.asarray(bianco, 'f4'); h, w = a.shape[:2]; D = math.hypot(h, w); y, x = np.mgrid[0:h, 0:w].astype('f4'); cy, cx = (h - 1) / 2, (w - 1) / 2
    if aberrazione: a = np.stack([map_coordinates(a[..., c], [cy + (y - cy) * k, cx + (x - cx) * k], order=1, mode='nearest') if k != 1 else a[..., c] for c, k in enumerate((1 + aberrazione, 1, 1 - aberrazione * .8))], -1)
    if morbidezza: a = _sfoca(a, morbidezza)
    if bagliore: a = a * (1 - bagliore) + bagliore * (.50 * _sfoca(a, .004 * D) + .30 * _sfoca(a, .018 * D) + .20 * _sfoca(a, .08 * D))
    if vignetta: a = a * (2. ** (-vignetta * (((x - cx) ** 2 + (y - cy) ** 2) / (D / 2) ** 2)))[..., None]
    if alone: L = np.maximum(a @ np.array([.30, .59, .11], 'f4') - .9, 0); L = np.minimum(L, 6)[..., None]; a = a + alone * (.6 * _sfoca(L, .0016 * D) + .4 * _sfoca(L, .005 * D)) * np.array([1., .30, .06], 'f4')
    Y = np.maximum(a @ np.array([.2126, .7152, .0722], 'f4'), 1e-6)[..., None]; f = lambda v: curva_foto(v, contrasto, punto_bianco); b = f(a); fy = np.minimum(f(Y), 1); t = a * (fy / Y); m = t.max(-1, keepdims=True); t = fy + (t - fy) * np.where(m > 1, (1 - fy) / np.maximum(m - fy, 1e-6), 1); b = b * (1 - tinta_tenuta) + np.clip(t, 0, 1) * tinta_tenuta
    if saturazione != 1: g = (b @ np.array([.2126, .7152, .0722], 'f4'))[..., None]; b = g + (b - g) * saturazione
    b = srgb(nero + (1 - nero) * np.clip(b, 0, 1)).astype('f4')
    if nitidezza: l = (b @ np.array([.299, .587, .114], 'f4'))[..., None]; b = b + np.clip(nitidezza * (l - _sfoca(l, nitidezza_px)), -.06, .06)
    if grana:
        r = np.random.default_rng(seme); s = max(grana_px / 2.355, .3); g = lambda: (lambda q: q / q.std())(gaussian_filter(r.standard_normal((h, w)).astype('f4'), s)); l = b @ np.array([.299, .587, .114], 'f4'); amp = grana * (.35 + .65 * np.sqrt(np.clip(4 * l * (1 - l), 0, 1))) * np.clip(1.25 - l, .4, 1)
        lu = g(); b = b + amp[..., None] * (np.stack([lu, lu, lu], -1) * .88 + np.stack([g(), g(), g()], -1) * .42)
    b = np.clip(b, 0, 1); return b if uscita == 'float' else (b * 255 + np.random.default_rng(seme + 1).random(b.shape)).astype('u1')
