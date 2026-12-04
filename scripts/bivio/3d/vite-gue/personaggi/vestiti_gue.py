# vestiti_gue.py: i vestiti nuovi dei pupazzetti di «E se fossi nato come Guè Pequeno?» (sera del 4/12, «migliora i vestiti bro»:
# più dettagli sugli stessi vestiti e look da rapper diversi per epoca). Pantaloni veri al posto dei bastoncini (jeans larghi con le
# pieghe che si accumulano sulla scarpa, tuta col polsino e la banda, cargo con le tasche sulle cosce, pantaloni eleganti con la
# piega stirata), magliette e felpe col collo e gli orli a coste e le pieghe della stoffa, giacche (bomber, giubbotto di pelle,
# piumino a spicchi, giacca della tuta, giacca aperta sulla maglietta), sneakers con la suola e i lacci, scarponcini, scarpe
# eleganti. Niente marche.
# Ogni pezzo è UNA superficie sola (forme di distanza unite con raccordi morbidi, come la mano). Le parti di un altro colore o di
# un'altra stoffa dello stesso pezzo (suola, lacci, cerniera, bande, calzino) sono «regioni»: i triangoli si salvano ordinati per
# regione e pezzi.json dice dove comincia ogni gruppo (gruppi) e di che colore e stoffa è (regioni); sets/pupazzo.js dà a ogni
# gruppo il suo materiale. Le maniche lunghe e quelle corte le fa sets/pupazzo.js a ogni posa (seguono il braccio).
# Ogni funzione rende (f, lo, hi, parti): parti = [(regione, maschera), ...], applicate in ordine (l'ultima vince).
import numpy as np
from skimage.measure import marching_cubes
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola

def caso(i, s=0.0):
    x = np.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - np.floor(x)
def liscio(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- estrazione a banda stretta (dettagli fini senza milioni di conti)
def _su(D, k, n):
    """ingrandisce D di k lungo l'asse 0 (interpolazione lineare), fino a n campioni"""
    i = np.arange(n) / k; i0 = np.minimum(np.floor(i).astype(int), D.shape[0] - 2); t = (i - i0).astype(np.float32)
    sh = (-1,) + (1,) * (D.ndim - 1)
    return D[i0] * (1 - t.reshape(sh)) + D[i0 + 1] * t.reshape(sh)

def estrai(f, lo, hi, passo, giri=8, max_tri=30000, k=4, banda=1.6):
    """come pupazzi.estrai, ma la distanza si calcola fine solo vicino alla superficie: prima una griglia grossa (passo × k),
    poi i punti fini entro banda × passo grosso dalla superficie; il resto prende il valore interpolato (basta il segno)"""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    dims = np.ceil((hi - lo) / passo).astype(int) + 1
    dc = np.ceil((dims - 1) / k).astype(int) + 2
    gc = [lo[i] + passo * k * np.arange(dc[i]) for i in range(3)]
    X, Y, Z = np.meshgrid(*gc, indexing='ij')
    Dc = f(np.stack([X, Y, Z], -1).reshape(-1, 3)).reshape(dc).astype(np.float32)
    D = _su(Dc, k, dims[0]); D = _su(D.transpose(1, 0, 2), k, dims[1]).transpose(1, 0, 2); D = _su(D.transpose(2, 1, 0), k, dims[2]).transpose(2, 1, 0)
    D = np.ascontiguousarray(D)
    idx = np.nonzero(np.abs(D) < banda * passo * k)
    for s in range(0, len(idx[0]), 1_500_000):                       # a blocchi, per non riempire la memoria
        ii = tuple(a[s:s + 1_500_000] for a in idx)
        P = np.stack([lo[j] + passo * ii[j] for j in range(3)], 1)
        D[ii] = f(P)
    v, tri, _, _ = marching_cubes(D, 0.0, spacing=(passo,) * 3, gradient_direction='ascent'); v += lo
    del D
    n = len(v); A = sparse.coo_matrix((np.ones(len(tri) * 3), (np.r_[tri[:, 0], tri[:, 1], tri[:, 2]], np.r_[tri[:, 1], tri[:, 2], tri[:, 0]])), shape=(n, n))
    nc, lab = connected_components(A, directed=False); big = np.bincount(lab).argmax(); keep = lab == big
    tri = tri[keep[tri[:, 0]]]; nuovo = -np.ones(n, int); nuovo[keep] = np.arange(keep.sum()); v = v[keep]; tri = nuovo[tri]
    n = len(v); A = sparse.coo_matrix((np.ones(len(tri) * 6), (np.r_[tri[:, 0], tri[:, 1], tri[:, 2], tri[:, 1], tri[:, 2], tri[:, 0]],
                                                              np.r_[tri[:, 1], tri[:, 2], tri[:, 0], tri[:, 0], tri[:, 1], tri[:, 2]])), shape=(n, n)).tocsr()
    A.data[:] = 1; deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1; Mm = sparse.diags(1 / deg) @ A
    for _ in range(giri): v = v + 0.55 * (Mm @ v - v); v = v - 0.58 * (Mm @ v - v)
    if len(tri) > max_tri:
        import fast_simplification
        v, tri = fast_simplification.simplify(v.astype(np.float64), tri.astype(np.int64), target_reduction=1 - max_tri / len(tri))
    fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]); nn = np.zeros_like(v)
    for j in range(3): np.add.at(nn, tri[:, j], fn)
    if (nn * (v - v.mean(0))).sum(1).mean() < 0: tri = tri[:, ::-1].copy()
    return v.astype('<f4'), tri.astype('<u4')

# ---------------------------------------------------------------- regioni
def vicino(f, tol=0.0016): return lambda P: np.abs(f(P)) < tol
def dentro(f, m=0.0): return lambda P: f(P) < m

def salva(PZ, nome, v, tri, colore, stoffa, parti=(), regioni=None, uv=None, extra=None):
    """salva il pezzo coi triangoli ordinati per regione; regioni = {n: {colore, stoffa}} per le regioni 1, 2, ..."""
    reg = np.zeros(len(v), int); V = v.astype(float)
    for r, m in parti: reg[m(V)] = r
    a, b, c = reg[tri[:, 0]], reg[tri[:, 1]], reg[tri[:, 2]]
    rt = np.where(a == b, a, np.where(b == c, b, np.where(a == c, a, np.maximum(np.maximum(a, b), c))))
    o = np.argsort(rt, kind='stable'); tri = tri[o]; rt = rt[o]
    gruppi = [[int(np.searchsorted(rt, r)) * 3, int((rt == r).sum()) * 3, int(r)] for r in np.unique(rt)]
    ex = dict(extra or {}); ex['stoffa'] = stoffa
    if len(gruppi) > 1:
        usate = set(int(g[2]) for g in gruppi)
        ex['gruppi'] = gruppi; ex['regioni'] = {str(k): val for k, val in (regioni or {}).items() if k in usate}
    PZ.salva(nome, v, np.ascontiguousarray(tri), colore, uv, ex)

# ---------------------------------------------------------------- forme comuni
def toro(P, c, R, r):
    """anello orizzontale (collo a coste, orli): centro c, raggio R, spessore r"""
    q = P - np.asarray(c, float)
    return np.sqrt((np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2) - R) ** 2 + q[:, 1] ** 2) - r

def solco(P, a, b, r): return capsula(P, a, b, r)

# ---------------------------------------------------------------- pantaloni
# k: (coscia, ginocchio, fondo) × raggio della gamba; pieghe: quante si accumulano in fondo (A: quanto sporgono); orlo: (dietro,
# davanti) rispetto alla caviglia; ez: quanto il fondo si allunga avanti e indietro (copre la scarpa)
TAGLI = {
    'jeans':    dict(k=(1.16, 1.04, 1.08), pieghe=2, orlo=(-0.022, -0.014), ez=0.38, A=0.10),
    'larghi':   dict(k=(1.30, 1.22, 1.30), pieghe=4, orlo=(-0.032, -0.018), ez=0.30, A=0.15),
    'cargo':    dict(k=(1.28, 1.18, 1.20), pieghe=3, orlo=(-0.026, -0.016), ez=0.30, A=0.12),
    'tuta':     dict(k=(1.22, 1.08, 0.88), pieghe=0, orlo=(-0.012, -0.012), ez=0.10, A=0.0),
    'eleganti': dict(k=(1.10, 1.02, 1.04), pieghe=1, orlo=(-0.020, -0.014), ez=0.38, A=0.06),
}

def gambe_di(sp, posa, fase, coscia):
    """anca, ginocchio e caviglia di ogni gamba nella posa (piedi | seduto | passo): gli stessi punti dei pantaloni di prima"""
    cy, hx, cav = sp['cy'], sp['hx'], sp['caviglia']
    out = []
    for s in (-1, 1):
        anca = np.array([s * hx * 0.5, cy - 0.01, 0.0])
        if posa == 'seduto': gin = np.array([s * hx * 0.5, cy - 0.03, coscia]); cv = np.array([s * hx * 0.52, cav, coscia + 0.012])
        elif posa == 'passo':
            dz = -s * fase * 0.075; gin = np.array([s * hx * 0.52, (cy + cav) / 2, dz * 0.45]); cv = np.array([s * hx * 0.55, cav, dz])
        else: gin = np.array([s * hx * 0.53, (cy + cav) / 2 + 0.004, 0.004]); cv = np.array([s * hx * 0.55, cav, 0.0])
        out.append((s, anca, gin, cv))
    return out

def pantaloni2(sp, taglio='jeans', posa='piedi', fase=0, coscia=0.18, seme=0):
    cy, hx, hz, r = sp['cy'], sp['hx'], sp['hz'], sp['r']
    T = TAGLI[taglio]; kc, kg, kf = T['k']; orlo_d, orlo_a = T['orlo']
    gambe = gambe_di(sp, posa, fase, coscia)
    lb = hx * (1.06 if taglio in ('larghi', 'cargo') else 1.0)
    sotto_cav = 0.03

    def gamba(P, s, anca, gin, cv):
        # la coscia: tubo dall'anca al ginocchio (da seduti, le pieghe sull'inguine e sopra il ginocchio)
        ba = gin - anca; L1 = float(ba @ ba); h = np.clip(((P - anca) @ ba) / L1, 0, 1); q = anca + np.outer(h, ba)
        rr = r * (kc + (kg - kc) * h)
        if posa == 'seduto': rr = rr + r * 0.07 * np.exp(-((h - 0.15) / 0.06) ** 2) + r * 0.05 * np.exp(-((h - 0.85) / 0.05) ** 2)
        if T['A'] > 0:                                                        # la stoffa non è un tubo perfetto: due onde lunghe e morbide
            th1 = np.arctan2((P - q)[:, 0] * s, (P - q)[:, 2])
            rr = rr + r * 0.035 * np.sin(h * 5.0 + caso(s, seme) * 6) * np.cos(th1 * 2 + caso(s + 2, seme) * 6)
        d1 = np.linalg.norm(P - q, axis=1) - rr
        # lo stinco: dal ginocchio a sotto la caviglia (l'orlo lo taglia); in fondo si allarga avanti e indietro e fa le pieghe
        fondo = cv + np.array([0, -sotto_cav, 0]); bb = fondo - gin; L = float(np.sqrt(bb @ bb)); h2 = np.clip(((P - gin) @ bb) / (L * L), 0, 1)
        q2 = gin + np.outer(h2, bb); D = P - q2
        y_cav = (gin[1] - cv[1]) / (gin[1] - fondo[1])                       # dove sta la caviglia lungo lo stinco (0..1)
        w = liscio(y_cav - 0.32, y_cav, h2)
        D[:, 2] = (D[:, 2] + 0.006 * w) / (1 + T['ez'] * w)                 # il fondo più lungo avanti e indietro, un po' verso il tallone
        rr2 = r * (kg + (kf - kg) * np.clip(h2 / y_cav, 0, 1))
        if taglio == 'tuta':                                                  # il polsino elastico: la stoffa gonfia sopra, stretta in fondo
            rr2 = rr2 + r * 0.14 * np.exp(-((h2 - (y_cav - 0.14)) / 0.06) ** 2) - r * 0.12 * liscio(y_cav - 0.08, y_cav - 0.03, h2)
        th = np.arctan2(D[:, 0] * s, D[:, 2])
        for i in range(T['pieghe']):                                          # le pieghe che si accumulano sulla scarpa, un po' storte
            y0 = cv[1] + 0.006 + i * (0.017 if taglio == 'larghi' else 0.021)
            h0 = (gin[1] - y0) / (gin[1] - fondo[1])
            hh = h2 + (D[:, 0] * (caso(i, seme + s) - 0.5) * 0.9 + D[:, 2] * (caso(i + 7, seme + s) - 0.5) * 1.1) / L
            giro = 0.55 + 0.45 * np.cos(th * 2 + caso(i + 3, seme) * 6.28)
            rr2 = rr2 + r * T['A'] * (1 - i * 0.1) * giro * np.exp(-((hh - h0) / (0.007 / L)) ** 2)
        if T['A'] > 0:                                                        # le pieghe morbide dietro il ginocchio
            rr2 = rr2 + r * 0.06 * np.exp(-((h2 - 0.05) / 0.035) ** 2) * np.clip(-np.cos(th), 0, 1)
        d2 = np.linalg.norm(D, axis=1) - rr2
        g = smin(d1, d2, r * 0.5)
        if taglio == 'eleganti':                                              # la piega stirata davanti
            g = smin(g, capsula(P, anca + [0, -0.04, r * kc * 0.97], cv + [0, 0.006, r * kf * 0.96], 0.0018), 0.004)
        # l'orlo: più basso dietro (copre il tallone), più alto davanti (appoggia sulla scarpa)
        zz = np.clip((P[:, 2] - cv[2]) / (r * kf * 1.3), -1, 1)
        yc = cv[1] + (orlo_d + orlo_a) / 2 + (orlo_a - orlo_d) / 2 * zz
        return smax(g, yc - P[:, 1], 0.003)

    def bacino(P):
        b = scatola(P, [0, cy, 0], [lb, 0.045, hz * 1.04], 0.035)
        return smin(b, smax(b - 0.0025, np.abs(P[:, 1] - (cy + 0.036)) - 0.008, 0.002), 0.002)   # la cintura dei pantaloni, che segue i fianchi

    def tasche_dietro(P):
        out = None
        for s in (-1, 1):
            e = scatola(P, [s * lb * 0.46, cy - 0.014, -hz * 1.04 - 0.0005], [0.02, 0.022, 0.003], 0.0045)
            out = e if out is None else np.minimum(out, e)
        return out

    def tasche_cargo(P):
        out = None
        for (s, anca, gin, cv) in gambe:
            m = anca + (gin - anca) * 0.56; fuori = r * kc * 0.93; e = scatola(P, m + [s * fuori, 0, 0.003], [0.0065, 0.028, 0.022], 0.0055)
            e = smin(e, scatola(P, m + [s * (fuori + 0.0025), 0.026, 0.003], [0.007, 0.0065, 0.024], 0.0035), 0.002)   # la patta
            out = e if out is None else np.minimum(out, e)
        return out

    def banda(P):                                                             # la banda della tuta lungo il fianco
        out = None
        for (s, anca, gin, cv) in gambe:
            a = np.array([s * (lb + 0.002), cy + 0.03, 0.0]); b1 = anca + [s * r * kc, -0.02, 0]
            b2 = gin + [s * r * kg, 0, 0]; b3 = cv + [s * r * kf * 1.02, 0.004, 0]
            e = np.minimum(np.minimum(capsula(P, a, b1, 0.007), capsula(P, b1, b2, 0.007)), capsula(P, b2, b3, 0.007))
            out = e if out is None else np.minimum(out, e)
        return out

    def f(P):
        d = bacino(P)
        for (s, anca, gin, cv) in gambe: d = smin(d, gamba(P, s, anca, gin, cv), 0.022)
        if taglio in ('jeans', 'larghi', 'cargo'): d = smin(d, tasche_dietro(P), 0.002)
        if taglio == 'cargo': d = smin(d, tasche_cargo(P), 0.003)
        return d

    parti = [(1, dentro(banda, 0.0005))] if taglio == 'tuta' else []
    zf = max(abs(g[3][2]) for g in gambe)
    lo = [-hx - 0.12, sp['caviglia'] - 0.05, -hz - 0.08 - zf]; hi = [hx + 0.12, cy + 0.07, hz + 0.08 + zf]
    return f, lo, hi, parti

# ---------------------------------------------------------------- sopra (busto; le maniche le fa pupazzo.js a ogni posa)
def busto_base(sp, larga=1.0, lungo=0.0, gonfio=0.0):
    cy, hy = sp['cy'], sp['hy']; hx = sp['hx'] * larga; hz = sp['hz'] * (1 + (larga - 1) * 1.1) + gonfio * 0.004
    top = cy + hy; fondo = sp['fondo'] - lungo
    m = dict(cy=cy, hx=hx, hy=hy, hz=hz, top=top, fondo=fondo)
    def f(P):
        c = scatola(P, [0, (top + fondo - 0.04) / 2, 0], [hx, (top - fondo + 0.04) / 2, hz], min(hx, hz) * 0.72)
        if sp.get('pancia'): c = smin(c, ellissoide(P, [0, cy - hy * 0.25, hz * 0.3], [hx * 0.95, hy * 0.75, hz * 1.05]), 0.03)
        return c
    return f, m

def spalle(P, sp, larga):
    """l'attacco delle maniche sulle spalle (le maniche vere le fa pupazzo.js); nei vestiti larghi la spalla scende un po'"""
    sy = sp['spalla'] - (larga - 1) * 0.08; rm = sp['rm'] * (1 + (larga - 1) * 1.3); hx = sp['hx']; out = None
    for s in (-1, 1):
        e = capsula(P, [s * hx * 0.75, sy - 0.01, 0], [s * hx * 0.98, sy - 0.04, 0.0], rm, rm * 0.95)
        out = e if out is None else np.minimum(out, e)
    return out

def busto_xxl(sp, larga, lungo, seme=0):
    """la maglietta XXL (4/12 sera, «rifai meglio la maglietta»): non più una scatola ma stoffa che cade. La spalla scende verso
    il braccio (spalla scesa), sotto l'ascella la maglietta va giù dritta e si allarga appena verso l'orlo, le pieghe verticali
    nascono sotto il petto e crescono fino all'orlo (più fitte ai fianchi, dove la stoffa avanza), due pieghe oblique partono
    dalle ascelle, l'orlo segue le pieghe. Una superficie sola: sezione a rettangolo smussato che cambia con l'altezza."""
    cy, hy = sp['cy'], sp['hy']; hx = sp['hx'] * larga; hz = sp['hz'] * (1 + (larga - 1) * 0.9)
    top = cy + hy; fondo = sp['fondo'] - lungo; ya = sp['spalla'] - 0.07                  # ya: sotto l'ascella
    m = dict(cy=cy, hx=hx, hy=hy, hz=hz, top=top, fondo=fondo)
    rg = np.random.default_rng(seme + 11); ph = rg.random(8) * 2 * np.pi
    def pieghe(th, y):
        w = np.clip((cy + 0.05 - y) / (cy + 0.05 - fondo), 0, 1) ** 1.1            # niente sul petto, piene all'orlo
        fianchi = 0.65 + 0.7 * np.sin(th) ** 2
        g = (np.cos(5 * th + ph[0] + 6 * y) + 0.5 * np.cos(8 * th + ph[1] - 9 * y) + 0.12 * np.cos(13 * th + ph[2] + 12 * y))
        return 0.0068 * w * fianchi * g
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        t = np.clip((ya - y) / (ya - fondo), 0, 1)
        Wx = hx * (1 + 0.07 * t) + 0.006; Wz = hz * (1 + 0.08 * t); rc = np.minimum(Wx, Wz) * 0.74
        qx = np.abs(x) - (Wx - rc); qz = np.abs(z) - (Wz - rc)
        d = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, qz), 0) - rc
        th = np.arctan2(x, z)
        d = d - pieghe(th, y)
        for s in (-1, 1):                                                                 # le pieghe oblique dalle ascelle, davanti e dietro
            a = np.array([s * hx * 0.9, ya + 0.012]); b = np.array([s * hx * 0.38, ya - 0.075]); ab = b - a
            u = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / (ab @ ab), 0, 1)
            dl = np.hypot(x - a[0] - u * ab[0], y - a[1] - u * ab[1])
            d = d + 0.0017 * np.exp(-(dl / 0.0078) ** 2) * np.sin(np.pi * u) * liscio(Wz * 0.3, Wz * 0.8, np.abs(z))
        mm = np.maximum(np.abs(x) - 0.035, 0)                                            # la spalla scesa: si arrotonda verso il braccio
        ytop = top - 0.004 - 0.30 * mm - 1.4 * mm * mm                                    # (5/12: prima era uno spigolo, sembrava una gruccia)
        d = smax(d, y - ytop, 0.022)
        return d
    def orlo_y(P):                                                                        # dove finisce in basso: segue le pieghe
        th = np.arctan2(P[:, 0], P[:, 2])
        return fondo + 0.0035 * np.sin(3 * th + ph[3]) - 0.5 * pieghe(th, np.full(len(P), fondo))
    return f, m, orlo_y

def drappeggio(P, m, k=0.0026, onde=7, fase=0.7):
    """le pieghe verticali morbide della stoffa, più forti in basso (si tolgono dalla distanza)"""
    th = np.arctan2(P[:, 0], P[:, 2])
    w = np.clip((m['cy'] - P[:, 1]) / (m['cy'] - m['fondo'] + 1e-6), 0, 1) ** 1.3
    return k * w * np.cos(th * onde + fase)

def maglia2(sp, tipo='maglietta', larga=1.0, lungo=0.0, seme=0):
    """tipo: maglietta | felpa (cappuccio, tasca, lacci) | felpa_semplice | bomber | pelle | piumino | tuta | giacca_aperta"""
    gonfio = 1.0 if tipo == 'piumino' else 0.0
    if tipo == 'piumino': larga = max(larga, 1.14)
    larga_t = tipo == 'maglietta' and larga > 1.04
    if larga_t: fb, m, orlo_y = busto_xxl(sp, larga, lungo, seme)                   # la maglietta larga: stoffa che cade (4/12 sera)
    else: fb, m = busto_base(sp, larga, lungo, gonfio)
    hx, hy, hz, cy, top, fondo = m['hx'], m['hy'], m['hz'], m['cy'], m['top'], m['fondo']
    zip_ = tipo in ('bomber', 'piumino', 'tuta', 'pelle')
    a_collo = {'bomber': 0.018, 'tuta': 0.026, 'piumino': 0.034}.get(tipo, 0.0)
    a_orlo = {'felpa': 0.026, 'felpa_semplice': 0.024, 'bomber': 0.022, 'tuta': 0.016}.get(tipo, 0.0)

    rc = min(hx, hz) * 0.72
    zc_collo = {'felpa': 0.048}.get(tipo, 0.042 + gonfio * 0.006 if a_collo > 0 else 0.035)
    def fronte(y):
        """dove sta la superficie davanti a quell'altezza (lo spigolo in alto è arrotondato, la pancia sporge, il piumino è gonfio)"""
        y = np.asarray(y, float); dy = np.clip(y - (top - rc), 0, rc)
        z = hz - rc + np.sqrt(np.maximum(rc * rc - dy * dy, 0))
        if sp.get('pancia'):
            k = np.clip(1 - ((y - (cy - hy * 0.25)) / (hy * 0.75)) ** 2, 0, 1); z = np.maximum(z, hz * 0.3 + hz * 1.05 * np.sqrt(k))
        return z + (0.0065 if tipo == 'piumino' else 0.0)
    def davanti(x0, x1, y0, y1, off, n=16):
        """i punti di un cordone appoggiato sul davanti (cerniera, lacci), anche sul collo"""
        ys = np.linspace(y0, y1, n); xs = np.linspace(x0, x1, n); zs = fronte(ys) + off
        zs = np.where(ys > top - 0.006, np.maximum(zs, zc_collo + off), zs)
        return [np.array([a, b, c]) for a, b, c in zip(xs, ys, zs)]
    def cordone(P, punti, r):
        out = None
        for a, b in zip(punti[:-1], punti[1:]):
            e = capsula(P, a, b, r); out = e if out is None else np.minimum(out, e)
        return out
    if tipo == 'pelle': ZIP = davanti(-hx * 0.42, hx * 0.1, top - 0.006, fondo + 0.016, 0.0034, 18)
    else: ZIP = davanti(0, 0, top + a_collo - 0.003, fondo + 0.004, 0.0024, 24)
    LAC = [davanti(s * 0.016, s * 0.021, top - 0.003, cy + hy * 0.28, 0.0045, 10) for s in (-1, 1)]

    def collo(P):                                                             # il collo a coste (girocollo) o alto (giacche con la cerniera)
        if a_collo <= 0: return toro(P, [0, top - 0.002, -0.006], 0.041, 0.0058)
        a = capsula(P, [0, top - 0.006, -0.006], [0, top + a_collo, -0.009], 0.048 + gonfio * 0.006, 0.045 + gonfio * 0.006)
        return smax(a, -capsula(P, [0, top - 0.03, -0.006], [0, top + a_collo + 0.03, -0.009], 0.038), 0.002)
    def orlo(P):                                                              # la fascia a coste in fondo
        return scatola(P, [0, fondo + a_orlo / 2, 0], [hx - 0.0012, a_orlo / 2, hz - 0.0012], min(hx, hz) * 0.7)
    def cerniera(P): return cordone(P, ZIP, 0.0026)
    def tirante(P):                                                           # il tiretto, appeso al cursore in alto
        a = ZIP[2] + np.array([0, 0, 0.0028]); return capsula(P, a, a + [0, -0.017, 0.0016], 0.0032)
    def lacci(P): return np.minimum(cordone(P, LAC[0], 0.0034), cordone(P, LAC[1], 0.0034))
    def puntali(P):
        out = None
        for L_ in LAC:
            a = L_[-1]; e = capsula(P, a, a + [0, -0.012, 0.0005], 0.0041); out = e if out is None else np.minimum(out, e)
        return out
    def maglia_sotto(P):                                                      # la giacca aperta: la maglietta che si vede davanti
        aperto = np.abs(P[:, 0]) - (0.012 + 0.036 * np.clip((P[:, 1] - (cy - hy * 0.9)) / (hy * 1.8), 0, 1))
        return np.maximum(aperto, hz * 0.55 - P[:, 2])
    def f_xxl(P):                                                             # la maglietta larga: le pieghe le ha già busto_xxl
        d0 = fb(P); yo = orlo_y(P)
        d = smax(d0, yo - P[:, 1], 0.004)
        band = smax(smax(d0 - 0.0016, P[:, 1] - (yo + 0.011), 0.002), yo - P[:, 1], 0.002)   # l'orlo cucito, appena in rilievo
        d = smin(d, band, 0.002)
        return smin(d, collo(P), 0.004)
    def f(P):
        if larga_t: return f_xxl(P)
        d = fb(P)
        if tipo in ('felpa', 'felpa_semplice'): d = d - drappeggio(P, m, 0.0022, 6, caso(seme + 1) * 6)
        if tipo == 'piumino':                                                 # gli spicchi: gonfi tra una cucitura e l'altra
            d = d - 0.0065 * np.sqrt(np.abs(np.sin(np.pi * (P[:, 1] - fondo) / 0.036)))
        d = smin(d, spalle(P, sp, larga), 0.03)
        onda = 0.004 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 3 + caso(seme) * 6) if larga_t else 0.0
        d = smax(d, fondo + (a_orlo if a_orlo > 0 else 0.0) - P[:, 1] + onda, 0.005)
        if a_orlo > 0: d = smin(d, orlo(P), 0.002)
        elif tipo in ('maglietta', 'giacca_aperta'):                         # l'orlo cucito: un bordino appena in rilievo
            d = smin(d, smax(scatola(P, [0, fondo + 0.006, 0], [hx + 0.0016, 0.005, hz + 0.0016], min(hx, hz) * 0.72), fondo + onda - P[:, 1], 0.002), 0.002)
        if tipo == 'giacca_aperta':                                           # i revers della giacca e le tasche con la patta
            for s in (-1, 1):
                y0, y1 = top - 0.008, cy - hy * 0.62
                d = smin(d, capsula(P, [s * hx * 0.52, y0, float(fronte(y0)) - 0.001], [s * 0.016, y1, float(fronte(y1)) + 0.002], 0.0085, 0.005), 0.007)
                y2 = cy - hy * 0.6; d = smin(d, scatola(P, [s * hx * 0.56, y2, float(fronte(y2)) + 0.002], [hx * 0.26, 0.006, 0.0035], 0.003), 0.003)
        d = smin(d, collo(P), 0.004)
        if tipo == 'felpa':                                                   # il cappuccio abbassato dietro il collo, col bordo; la tasca a marsupio
            pad = ellissoide(P, [0, top - 0.026, -hz - 0.002], [hx * 0.64, 0.054, 0.021])   # il cappuccio appoggiato sulla schiena, con la conca
            cap = smax(pad, -ellissoide(P, [0, top - 0.016, -hz - 0.017], [hx * 0.44, 0.036, 0.012]), 0.004)
            d = smin(d, cap, 0.012)
            d = smin(d, toro(P, [0, top + 0.002, -0.006], 0.048, 0.0062), 0.008)
            zt = float(fronte(cy - hy * 0.52))
            d = smin(d, scatola(P, [0, cy - hy * 0.52, zt + 0.0025], [hx * 0.62, hy * 0.28, 0.0058], 0.0055), 0.004)
            for s in (-1, 1): d = smax(d, -solco(P, [s * hx * 0.6, cy - hy * 0.25, zt + 0.009], [s * hx * 0.47, cy - hy * 0.78, zt + 0.009], 0.0026), 0.0015)
            d = smin(d, lacci(P), 0.003); d = smin(d, puntali(P), 0.002)
        if zip_:
            d = smin(d, cerniera(P), 0.0015); d = smin(d, tirante(P), 0.0015)
        if tipo in ('bomber', 'piumino'):                                     # le tasche oblique con la patta
            for s in (-1, 1):
                y0, y1 = cy - hy * 0.2, cy - hy * 0.72
                d = smin(d, capsula(P, [s * hx * 0.36, y0, float(fronte(y0)) + 0.0032], [s * hx * 0.7, y1, float(fronte(y1)) + 0.0028], 0.0032), 0.002)
        if tipo == 'pelle':                                                   # i revers larghi e la cintura in fondo con la fibbia
            y0, y1 = top - 0.008, cy - 0.006
            for s in (-1, 1): d = smin(d, capsula(P, [s * hx * 0.6, y0, float(fronte(y0)) - 0.001], [s * hx * 0.12, y1, float(fronte(y1)) + 0.003], 0.0085, 0.005), 0.006)
            d = smin(d, scatola(P, [0, fondo + 0.012, 0], [hx + 0.003, 0.008, hz + 0.003], min(hx, hz) * 0.72), 0.002)
            d = smin(d, scatola(P, [hx * 0.5, fondo + 0.012, hz + 0.006], [0.0095, 0.0085, 0.0025], 0.002), 0.0015)
        return d

    parti = []
    if tipo == 'tuta':                                                        # le bande sopra le spalle (sulle maniche le fa pupazzo.js)
        parti.append((1, lambda P: (np.abs(P[:, 2]) < 0.0095) & (np.abs(P[:, 0]) > 0.047) & (P[:, 1] > sp['spalla'] - 0.03)))
    if tipo == 'giacca_aperta': parti.append((1, dentro(maglia_sotto, 0.0)))
    if tipo == 'felpa': parti += [(1, dentro(lacci, 0.0012)), (2, dentro(puntali, 0.0012))]
    if zip_: parti += [(2, dentro(cerniera, 0.0012)), (2, dentro(tirante, 0.0012))]
    lo = [-hx - 0.12, fondo - 0.03, -hz - 0.1]; hi = [hx + 0.12, top + 0.07, hz + 0.1]
    return f, lo, hi, parti, m

# ---------------------------------------------------------------- scarpe (il calzino riempie lo spazio fino al pantalone)
def scarpa2(x, misura, stile='sneaker'):
    """stile: sneaker (suola bianca spessa, lacci, collo imbottito) | alta (scarponcino) | elegante (suola sottile, liscia)"""
    l, w, h = misura; zc = 0.012
    sh = h * {'alta': 0.30, 'sneaker': 0.30, 'elegante': 0.15}[stile]
    alto = h * (1.0 if stile != 'elegante' else 0.88)
    zcol = zc - l * 0.27
    def pend(z): return alto - (alto - h * 0.6) * liscio(zc - l * 0.15, zc + l * 0.85, z)   # il dorso del piede che scende verso la punta
    def suola(P):
        s = scatola(P, [x, sh * 0.5, zc], [w * 1.05, sh * 0.5, l * 1.02], min(w, sh) * 0.48)
        s = smin(s, ellissoide(P, [x, sh * 0.5, zc + l * 0.72], [w * 1.05, sh * 0.5, l * 0.4]), 0.006)
        if stile == 'alta': s = s + 0.0012 * (np.sin(P[:, 2] * 420) > 0.2) * liscio(0.005, 0.0, P[:, 1])   # i tasselli sotto
        return smax(s, -P[:, 1], 0.002)
    def tomaia(P):
        hh = (alto - sh) * 0.5
        ww = w * (0.88 if stile == 'elegante' else 0.97)
        u = scatola(P, [x, sh + hh, zc - l * 0.1], [ww, hh, l * 0.82], min(ww, hh) * 0.9)
        u = smin(u, ellissoide(P, [x, sh + 0.002, zc + l * 0.58], [ww * 0.98, (h - sh) * 0.66, l * 0.46]), 0.012)
        u = smax(u, P[:, 1] - pend(P[:, 2]), 0.008)
        return smax(u, sh * 0.5 - P[:, 1], 0.002)                          # sotto c'è la suola (la punta non buca il fondo)
    def collo(P): return toro(P, [x, alto - 0.0015, zcol], w * 0.64, 0.0048)
    def lacci(P):
        out = None; n = 5 if stile == 'alta' else 4
        for k in range(n):
            zz = zcol + l * 0.2 + k * l * 0.15
            yy = pend(zz) + 0.0018
            e = capsula(P, [x - w * 0.38, yy, zz], [x + w * 0.38, yy, zz + 0.006], 0.0024)
            out = e if out is None else np.minimum(out, e)
        return out
    def linguetta(P): return capsula(P, [x, alto + 0.003, zcol + l * 0.12], [x, pend(zc + l * 0.35), zc + l * 0.35], w * 0.4, w * 0.32)
    def gambale(P):                                                          # lo scarponcino: il gambale attorno alla caviglia
        g = capsula(P, [x, sh + 0.01, zcol], [x, h * 2.05, zcol - 0.002], w * 0.8, w * 0.74)
        return smax(g, -P[:, 1] + sh, 0.004)
    def calzino(P): return capsula(P, [x, alto - 0.01, zcol + 0.004], [x, 0.072, zcol + 0.004], 0.0165)
    def f(P):
        d = smin(tomaia(P), suola(P), 0.0025)
        if stile == 'alta':
            d = smin(d, gambale(P), 0.01)
            d = smin(d, toro(P, [x, h * 2.05, zcol - 0.002], w * 0.74, 0.0055), 0.004)
        if stile != 'elegante': d = smin(d, linguetta(P), 0.004)
        if stile == 'sneaker': d = smin(d, collo(P), 0.004)
        d = smin(d, lacci(P), 0.0015 if stile != 'elegante' else 0.001)
        if stile != 'alta': d = smin(d, calzino(P), 0.002)
        return d
    parti = [(1, dentro(suola, 0.0004)), (2, dentro(lacci, 0.0008))]
    if stile != 'alta': parti.append((3, lambda P: (P[:, 1] > alto + 0.004) & (np.abs(calzino(P)) < 0.004)))
    lo = [x - w - 0.04, -0.02, -l - 0.06]; hi = [x + w + 0.04, (h * 2.3 if stile == 'alta' else 0.09) + 0.03, l + 0.08]
    return f, lo, hi, parti
