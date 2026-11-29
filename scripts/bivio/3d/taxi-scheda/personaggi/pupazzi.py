# pupazzi.py [cartella]: i pezzi dei pupazzetti della serie del taxi, nello stile del video B (data/horror/VIDEO_B_stile.md):
# capelli, vestiti, cappello, scarpe e mani. Ogni pezzo è UNA superficie sola (regola dei modelli del 25/11): forme di distanza unite
# con raccordi morbidi, superficie estratta coi marching cubes e lisciata. La testa tonda, la faccia disegnata e le gambe/braccia a
# stecchino li fa il codice JS (sets/pupazzo.js). Misure in metri, origine a terra tra i piedi, y in alto, la faccia guarda +z.
# Uscita: pezzi.json (per ogni pezzo vertici, triangoli, colore) e un .bin per pezzo (pos f4×3, uv f4×2, idx u4×3).
import sys, os, json
import numpy as np
from skimage.measure import marching_cubes
from scipy import sparse
from scipy.sparse.csgraph import connected_components

QUI = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, 'dati')
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- forme di distanza
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sfera(P, c, r): return np.linalg.norm(P - np.asarray(c, float), axis=1) - r
def ellissoide(P, c, r):
    r = np.asarray(r, float); q = (P - np.asarray(c, float)) / r
    k0 = np.linalg.norm(q, axis=1); k1 = np.linalg.norm(q / r, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def capsula(P, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a = np.asarray(a, float); b = np.asarray(b, float)
    pa = P - a; ba = b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1); r = ra + (rb - ra) * h
    return np.linalg.norm(pa - np.outer(h, ba), axis=1) - r
def scatola(P, c, half, r):
    q = np.abs(P - np.asarray(c, float)) - (np.asarray(half, float) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def sotto(P, y): return P[:, 1] - y          # >0 sopra il piano: con smax(f, y0 - P.y) si taglia via quello che sta sotto y0

def estrai(f, lo, hi, passo, giri=10):
    """superficie f = 0 nel box [lo, hi]: marching cubes, pezzo più grande, lisciatura di Taubin, facce verso fuori"""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    dims = np.ceil((hi - lo) / passo).astype(int) + 1
    g = [lo[i] + passo * np.arange(dims[i]) for i in range(3)]
    X, Y, Z = np.meshgrid(*g, indexing='ij'); P = np.stack([X, Y, Z], -1).reshape(-1, 3)
    D = f(P).reshape(dims)
    v, tri, _, _ = marching_cubes(D, 0.0, spacing=(passo,) * 3, gradient_direction='ascent'); v += lo
    n = len(v); A = sparse.coo_matrix((np.ones(len(tri) * 3), (np.r_[tri[:, 0], tri[:, 1], tri[:, 2]], np.r_[tri[:, 1], tri[:, 2], tri[:, 0]])), shape=(n, n))
    nc, lab = connected_components(A, directed=False); big = np.bincount(lab).argmax(); keep = lab == big
    tri = tri[keep[tri[:, 0]]]; nuovo = -np.ones(n, int); nuovo[keep] = np.arange(keep.sum()); v = v[keep]; tri = nuovo[tri]
    n = len(v); A = sparse.coo_matrix((np.ones(len(tri) * 6), (np.r_[tri[:, 0], tri[:, 1], tri[:, 2], tri[:, 1], tri[:, 2], tri[:, 0]],
                                                              np.r_[tri[:, 1], tri[:, 2], tri[:, 0], tri[:, 0], tri[:, 1], tri[:, 2]])), shape=(n, n)).tocsr()
    A.data[:] = 1; deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1; Mm = sparse.diags(1 / deg) @ A
    for _ in range(giri): v = v + 0.55 * (Mm @ v - v); v = v - 0.58 * (Mm @ v - v)
    fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]); nn = np.zeros_like(v)
    for j in range(3): np.add.at(nn, tri[:, j], fn)
    if (nn * (v - v.mean(0))).sum(1).mean() < 0: tri = tri[:, ::-1].copy()
    return v.astype('<f4'), tri.astype('<u4')

def uv_cilindro(v, c, h0, h1):
    u = np.arctan2(v[:, 0] - c[0], v[:, 2] - c[2]) / (2 * np.pi) + 0.5; w = (v[:, 1] - h0) / (h1 - h0)
    return np.stack([u, w], 1).astype('<f4')

PEZZI = {}
def salva(nome, v, tri, colore, uv=None, extra=None):
    if uv is None: uv = np.zeros((len(v), 2), '<f4')
    open(os.path.join(OUT, nome + '.bin'), 'wb').write(v.tobytes() + uv.astype('<f4').tobytes() + tri.tobytes())
    PEZZI[nome] = dict(v=int(len(v)), t=int(len(tri)), colore=colore, **(extra or {}))
    print(f'{nome:22s} {len(v):6d} vertici {len(tri):6d} triangoli')

# ---------------------------------------------------------------- capelli
def regione(P, c, avanti, lati, dietro):
    """distanza (circa) dalla zona dei capelli: davanti sopra avanti, ai lati sopra lati, dietro sopra dietro (in n.y)"""
    q = P - c; n = q / np.linalg.norm(q, axis=1, keepdims=True).clip(1e-9)
    w = np.clip((n[:, 2] + 0.05) / 0.45, 0, 1); w = w * w * (3 - 2 * w)
    wd = np.clip((-n[:, 2] - 0.2) / 0.5, 0, 1)
    ymin = lati + (avanti - lati) * w + (dietro - lati) * wd
    return (ymin - n[:, 1]) * 0.16

def capelli_ricci(c, R, seme=3):
    """nuvola di riccioli neri sopra e dietro la testa; la fronte e gli occhi restano liberi"""
    rg = np.random.default_rng(seme); c = np.asarray(c, float)
    av, la, di = 0.42, -0.05, -0.38
    pts = []
    while len(pts) < 85:
        d = rg.normal(size=3); d /= np.linalg.norm(d)
        w = np.clip((d[2] + 0.05) / 0.45, 0, 1); w = w * w * (3 - 2 * w); wd = np.clip((-d[2] - 0.2) / 0.5, 0, 1)
        if d[1] < la + (av - la) * w + (di - la) * wd + 0.06: continue
        pts.append(d)
    pts = np.array(pts); rr = 0.036 + 0.014 * rg.random(len(pts))
    def f(P):
        out = smax(sfera(P, c, R + 0.014), regione(P, c, av, la, di), 0.008)
        for p, r in zip(pts, rr): out = smin(out, sfera(P, c + p * (R + 0.012), r), 0.014)
        return out
    return f, c - R - 0.09, c + R + 0.09

def capelli_lisci(c, R, lato=1):
    """capelli lisci neri con la riga e la frangia che scende di lato sulla fronte"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        calotta = smax(d - (R + 0.02 + 0.012 * np.clip(n[:, 1], 0, 1)), regione(P, c, 0.5, -0.12, -0.45), 0.01)
        frangia = ellissoide(P, c + [-0.035 * lato, 0.115, 0.105], [0.11, 0.045, 0.05])
        frangia = smax(frangia, sfera(P, c, R + 0.035), 0.01)                      # aderisce alla fronte
        return smin(calotta, frangia, 0.03)
    return f, c - R - 0.06, c + R + 0.08

def capelli_biondi(c, R):
    """ciuffo biondo alzato davanti, corto ai lati, qualche ciocca morbida"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        out = smax(d - (R + 0.014), regione(P, c, 0.5, 0.0, -0.3), 0.01)
        ciuffo = ellissoide(P, c + [0.01, 0.15, 0.06], [0.09, 0.06, 0.08])
        out = smin(out, ciuffo, 0.03)
        for a, b in [([-0.05, 0.15, 0.08], [-0.07, 0.21, 0.12]), ([0.04, 0.16, 0.08], [0.06, 0.22, 0.13]), ([0.0, 0.16, 0.02], [0.0, 0.225, 0.06])]:
            out = smin(out, capsula(P, c + a, c + b, 0.034, 0.016), 0.03)
        return out
    return f, c - R - 0.06, c + R + 0.12

def capelli_vecchio(c, R):
    """ciuffi bianchi sopra le orecchie e dietro, la cima pelata"""
    c = np.asarray(c, float)
    def f(P):
        out = None
        for a in [[-0.15, 0.0, -0.02], [0.15, 0.0, -0.02], [-0.11, 0.02, -0.1], [0.11, 0.02, -0.1], [0.0, 0.03, -0.15]]:
            s = ellissoide(P, c + a, [0.05, 0.045, 0.055]); out = s if out is None else smin(out, s, 0.025)
        return out
    return f, c - R - 0.08, c + R + 0.08

def coppola(c, R):
    """il berretto piatto del tassista"""
    c = np.asarray(c, float)
    def f(P):
        corona = ellissoide(P, c + [0, 0.1, -0.01], [R * 1.08, 0.075, R * 1.1])
        corona = smax(corona, c[1] + 0.07 - P[:, 1], 0.01)
        visiera = ellissoide(P, c + [0, 0.085, 0.14], [0.11, 0.016, 0.07])
        return smin(corona, visiera, 0.02)
    return f, c - R - 0.05, c + R + 0.12

# ---------------------------------------------------------------- vestiti
def maglietta(sp, maniche='corte'):
    """busto e maniche in un pezzo solo; sp: misure del busto"""
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']; sy = sp['spalla']; fondo = sp['fondo']
    def f(P):
        corpo = scatola(P, [0, cy, 0], [hx, hy, hz], min(hx, hz) * 0.7)
        if sp.get('pancia'): corpo = smin(corpo, ellissoide(P, [0, cy - hy * 0.25, hz * 0.3], [hx * 0.95, hy * 0.75, hz * 1.05]), 0.03)
        for s in (-1, 1):
            if maniche == 'corte': m = capsula(P, [s * hx * 0.8, sy, 0], [s * (hx + 0.06), sy - 0.07, 0.0], sp['rm'], sp['rm'] * 0.88)
            else: m = smin(capsula(P, [s * hx * 0.8, sy, 0], sp['gomito'] * np.array([s, 1, 1]), sp['rm'], sp['rm'] * 0.85),
                           capsula(P, sp['gomito'] * np.array([s, 1, 1]), sp['polso'] * np.array([s, 1, 1]), sp['rm'] * 0.85, sp['rm'] * 0.75), 0.02)
            corpo = smin(corpo, m, 0.03)
        if sp.get('colletto'): corpo = smin(corpo, capsula(P, [0, cy + hy - 0.01, -0.02], [0, cy + hy + 0.05, -0.03], sp['colletto'], sp['colletto'] * 0.92), 0.03)
        return smax(corpo, fondo - P[:, 1], 0.006)
    lo = [-hx - 0.2, fondo - 0.02, -hz - 0.1]; hi = [hx + 0.2, cy + hy + 0.08, hz + 0.1]
    return f, lo, hi

def gilet(sp):
    """gilet nero aperto davanti, appena più largo della camicia"""
    cy, hx, hy, hz = sp['cy'], sp['hx'] + 0.008, sp['hy'] - 0.01, sp['hz'] + 0.008
    def f(P):
        corpo = scatola(P, [0, cy, 0], [hx, hy, hz], min(hx, hz) * 0.7)
        if sp.get('pancia'): corpo = smin(corpo, ellissoide(P, [0, cy - hy * 0.25, hz * 0.3], [hx * 0.95, hy * 0.75, hz * 1.07]), 0.03)
        guscio = smax(corpo, -(corpo + 0.012), 0.002)                                   # un guscio di 12 mm
        apertura = np.maximum(np.abs(P[:, 0]) - 0.025 - 0.12 * np.clip((P[:, 1] - (cy - 0.02)) / (hy * 1.1), 0, 1), -P[:, 2])  # lo scollo a V davanti
        guscio = smax(guscio, -apertura, 0.004)
        buchi = np.minimum(*[sfera(P, [s * hx, cy + hy * 0.55, 0], 0.055) for s in (-1, 1)])          # i giromanica
        return smax(smax(guscio, -buchi, 0.004), sp['fondo'] + 0.01 - P[:, 1], 0.004)
    return f, [-hx - 0.05, sp['fondo'] - 0.02, -hz - 0.05], [hx + 0.05, cy + hy + 0.05, hz + 0.05]

def pantaloncini(sp):
    cy, hx, hz, fondo = sp['cy'], sp['hx'], sp['hz'], sp['fondo']
    def f(P):
        b = scatola(P, [0, cy, 0], [hx, 0.05, hz], 0.04)
        for s in (-1, 1): b = smin(b, capsula(P, [s * hx * 0.5, cy - 0.01, 0], [s * hx * 0.62, fondo + 0.01, 0.004], 0.048, 0.044), 0.02)
        return smax(b, fondo - P[:, 1], 0.005)
    return f, [-hx - 0.08, fondo - 0.02, -hz - 0.08], [hx + 0.08, cy + 0.08, hz + 0.08]

def pantaloni(sp):
    """pantaloni lunghi a tubo sottile (adulti); sp['r'] = raggio della gamba"""
    cy, hx, hz, r = sp['cy'], sp['hx'], sp['hz'], sp['r']
    def f(P):
        b = scatola(P, [0, cy, 0], [hx, 0.045, hz], 0.035)
        for s in (-1, 1): b = smin(b, capsula(P, [s * hx * 0.5, cy - 0.01, 0], [s * hx * 0.55, sp['caviglia'], 0.0], r * 1.15, r), 0.025)
        return smax(b, sp['caviglia'] - P[:, 1], 0.004)
    return f, [-hx - 0.1, sp['caviglia'] - 0.02, -hz - 0.1], [hx + 0.1, cy + 0.08, hz + 0.1]

def scarpa(x, misura, alta=False):
    l, w, h = misura
    def f(P):
        s = scatola(P, [x, h * 0.5, 0.012], [w, h * 0.5, l], min(w, h) * 0.8)
        s = smin(s, ellissoide(P, [x, h * 0.45, l * 0.75], [w * 1.02, h * 0.55, l * 0.4]), 0.01)
        if alta: s = smin(s, capsula(P, [x, h * 0.6, -l * 0.25], [x, h * 2.1, -l * 0.2], w * 0.9), 0.02)
        return s
    return f, [x - w - 0.04, -0.02, -l - 0.06], [x + w + 0.04, h * 2.6 + 0.04, l + 0.08]

# ---------------------------------------------------------------- mani (polso nell'origine, le dita verso -y, il palmo guarda +z)
def mano(s, dita_staccate=False):
    """mano da cartone a quattro dita; s = grandezza del palmo"""
    def f(P):
        palmo = ellissoide(P, [0, -s * 0.95, 0], [s * 0.95, s * 1.0, s * 0.5])
        polso = capsula(P, [0, 0.2 * s, 0], [0, -0.5 * s, 0], s * 0.42)
        m = smin(palmo, polso, s * 0.3)
        k = s * (0.12 if dita_staccate else 0.35)
        for i, dx in enumerate([-0.62, -0.21, 0.21, 0.62]):
            lung = [0.95, 1.12, 1.08, 0.88][i] * s
            a = [dx * s, -1.65 * s, 0.05 * s]; b = [dx * s * 1.05, -1.65 * s - lung, 0.28 * s]
            m = smin(m, capsula(P, a, b, s * 0.27, s * 0.22), k)
        m = smin(m, capsula(P, [0.85 * s, -0.75 * s, 0.15 * s], [1.45 * s, -1.25 * s, 0.55 * s], s * 0.27, s * 0.23), k)   # pollice
        return m
    return f, [-2.2 * s, -4.0 * s, -1.6 * s], [2.2 * s, 0.8 * s, 1.8 * s]

# ---------------------------------------------------------------- i sei
PERSONAGGI = {
    'tu': dict(R=0.16, testa=[0, 0.762, 0.0], spalle=0.585, anca=0.37, gambe='stecco', pelle='#F4EEE2', capelli='ricci',
               busto=dict(cy=0.49, hx=0.105, hy=0.122, hz=0.068, spalla=0.585, fondo=0.365, rm=0.047),
               sotto=dict(tipo='corti', cy=0.335, hx=0.1, hz=0.066, fondo=0.255),
               colori=dict(maglia='#C8452D', sotto='#C9B48A', scarpe='#F2F2EE', capelli='#3A3540')),
    'liscio': dict(R=0.16, testa=[0, 0.762, 0.0], spalle=0.585, anca=0.37, gambe='stecco', pelle='#F4EEE2', capelli='lisci',
                   busto=dict(cy=0.49, hx=0.105, hy=0.122, hz=0.068, spalla=0.585, fondo=0.365, rm=0.047),
                   sotto=dict(tipo='corti', cy=0.335, hx=0.1, hz=0.066, fondo=0.255), fantasia='hawaii',
                   colori=dict(maglia='#2F6FB3', sotto='#2B3448', scarpe='#E9E6DE', capelli='#141317')),
    'biondo': dict(R=0.16, testa=[0, 0.842, 0.0], spalle=0.665, anca=0.45, gambe='stecco', pelle='#F4EEE2', capelli='biondi',
                   busto=dict(cy=0.57, hx=0.108, hy=0.122, hz=0.068, spalla=0.665, fondo=0.445, rm=0.047),
                   sotto=dict(tipo='corti', cy=0.415, hx=0.103, hz=0.066, fondo=0.335),
                   colori=dict(maglia='#3E8E57', sotto='#4A4A52', scarpe='#F0EFEA', capelli='#F2C94C')),
    'tassista': dict(R=0.165, testa=[0, 0.80, 0.0], spalle=0.62, anca=0.39, gambe='tubo', pelle='#F2EADB', capelli=None, cappello=True,
                     busto=dict(cy=0.51, hx=0.118, hy=0.128, hz=0.078, spalla=0.618, fondo=0.37, rm=0.05, pancia=True),
                     sotto=dict(tipo='lunghi', cy=0.36, hx=0.11, hz=0.072, r=0.024, caviglia=0.05),
                     colori=dict(maglia='#9DC3EA', sotto='#4A4E57', scarpe='#1B1B1D', cappello='#6B6E75')),
    'enorme': dict(R=0.19, testa=[0, 1.205, 0.0], spalle=0.98, anca=0.56, gambe='grosse', pelle='#E9E1D2', capelli=None, manone=True,
                   busto=dict(cy=0.78, hx=0.215, hy=0.215, hz=0.135, spalla=0.97, fondo=0.55, rm=0.078, colletto=0.135,
                              gomito=np.array([0.33, 0.76, 0.03]), polso=np.array([0.35, 0.58, 0.06])),
                   sotto=dict(tipo='lunghi', cy=0.55, hx=0.19, hz=0.12, r=0.058, caviglia=0.075),
                   colori=dict(maglia='#2E2C33', sotto='#28334A', scarpe='#18171A')),
    'vecchio': dict(R=0.16, testa=[0, 0.76, 0.0], spalle=0.58, anca=0.37, gambe='tubo', pelle='#F2E9DA', capelli='vecchio',
                    busto=dict(cy=0.48, hx=0.104, hy=0.12, hz=0.07, spalla=0.58, fondo=0.36, rm=0.04,
                               gomito=np.array([0.15, 0.47, 0.02]), polso=np.array([0.17, 0.37, 0.04])),
                    sotto=dict(tipo='lunghi', cy=0.35, hx=0.1, hz=0.068, r=0.021, caviglia=0.05),
                    colori=dict(maglia='#8A5A3B', sotto='#BDAE8E', scarpe='#4A3426', capelli='#EFEDE8')),
}

SCHELETRI = {}
for nome, p in PERSONAGGI.items():
    c = np.array(p['testa'], float); R = p['R']; col = p['colori']; big = nome == 'enorme'
    passo = 0.0045 if big else 0.0028
    if p.get('capelli') == 'ricci': f, lo, hi = capelli_ricci(c, R)
    elif p.get('capelli') == 'lisci': f, lo, hi = capelli_lisci(c, R)
    elif p.get('capelli') == 'biondi': f, lo, hi = capelli_biondi(c, R)
    elif p.get('capelli') == 'vecchio': f, lo, hi = capelli_vecchio(c, R)
    else: f = None
    if f is not None: v, t = estrai(f, lo, hi, 0.0024, 8); salva(f'{nome}_capelli', v, t, col['capelli'])
    if p.get('cappello'): f, lo, hi = coppola(c, R); v, t = estrai(f, lo, hi, 0.0024, 6); salva(f'{nome}_cappello', v, t, col['cappello'])
    b = p['busto']; maniche = 'lunghe' if 'gomito' in b else 'corte'
    f, lo, hi = maglietta(b, maniche); v, t = estrai(f, lo, hi, passo, 8)
    salva(f'{nome}_maglia', v, t, col['maglia'], uv_cilindro(v, [0, 0, 0], b['fondo'], b['cy'] + b['hy']), dict(fantasia=p.get('fantasia')))
    if p.get('gilet'): f, lo, hi = gilet(b); v, t = estrai(f, lo, hi, 0.0022, 4); salva(f'{nome}_gilet', v, t, col['gilet'])
    s = p['sotto']
    f, lo, hi = (pantaloncini(s) if s['tipo'] == 'corti' else pantaloni(s)); v, t = estrai(f, lo, hi, passo, 8); salva(f'{nome}_sotto', v, t, col['sotto'])
    misura = (0.062, 0.036, 0.042) if not big else (0.11, 0.07, 0.075)
    xp = 0.055 if not big else 0.105
    for lato, x in (('S', -xp), ('D', xp)):
        f, lo, hi = scarpa(x, misura, alta=big); v, t = estrai(f, lo, hi, 0.0024 if not big else 0.004, 6); salva(f'{nome}_scarpa{lato}', v, t, col['scarpe'])
    # dove attaccare braccia e gambe (per sets/pupazzo.js)
    if maniche == 'corte': spalla = [b['hx'] + 0.055, b['spalla'] - 0.065, 0.0]
    else: spalla = list(b['polso'] + np.array([0.0, -0.015, 0.0]))
    SCHELETRI[nome] = dict(R=R, testa=p['testa'], pelle=p['pelle'], gambe=p['gambe'], braccio=[float(x) for x in spalla],
                           maniche=maniche, anca=[float(xp), float(s.get('fondo', s.get('caviglia', 0.05))), 0.0],
                           caviglia=float(misura[2] * 1.05), mano=0.075 if big else 0.026, pezzi=[k for k in PEZZI if k.startswith(nome + '_')])

for nome, s, stacc in (('mano', 0.026, False), ('manona', 0.075, True)):
    f, lo, hi = mano(s, stacc); v, t = estrai(f, lo, hi, s * 0.06, 6); salva(nome, v, t, '#F4EEE2')

json.dump(dict(pezzi=PEZZI, scheletri=SCHELETRI, nota='pezzi dei pupazzetti del taxi (stile video B): ogni pezzo una superficie sola'),
          open(os.path.join(OUT, 'pezzi.json'), 'w'), indent=1)
print('fatto:', len(PEZZI), 'pezzi in', OUT)
