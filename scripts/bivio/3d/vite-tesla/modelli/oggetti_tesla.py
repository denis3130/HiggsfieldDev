# oggetti_tesla.py [cartella] [solo,questi]: i modelli del video su Tesla. Come oggetti.py del taxi: ogni modello è UNA superficie sola
# (forme di distanza unite con raccordi morbidi, superficie estratta, lisciata e alleggerita). Misure in metri, a misura dei pupazzetti
# (un adulto è alto circa 0,95-1,05 m). Il letto, gli alberi, il lampione e la valigia si riusano dal taxi.
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
import pupazzi as PZ
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, estrai
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, 'dati')
os.makedirs(OUT, exist_ok=True); PZ.OUT = OUT
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
def fai(nome, f, lo, hi, passo, colore, max_tri=8000, giri=6):
    if SOLO and nome not in SOLO: return
    v, t = estrai(f, lo, hi, passo, giri, max_tri); PZ.salva(nome, v, t, colore)
def toro(P, c, R, r, asse='y'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - R; return np.sqrt(d ** 2 + q[:, a] ** 2) - r
def cilindro(P, c, r, h, asse='y'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.stack([np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - r, np.abs(q[:, a]) - h], 1)
    return np.minimum(d.max(1), 0) + np.linalg.norm(np.maximum(d, 0), axis=1)
def tetto(P, c, half, alto):
    """tetto a due spioventi: il prisma sopra una scatola (cresta lungo z)"""
    c = np.asarray(c, float); q = P - c
    sp = (np.abs(q[:, 0]) * alto + q[:, 1] * half[0]) / np.hypot(alto, half[0]) - alto * half[0] / np.hypot(alto, half[0])
    return np.maximum(np.maximum(sp, -q[:, 1]), np.abs(q[:, 2]) - half[2])

# ================================================================ i piccioni: fermo e in volo (stesso corpo; il colore lo dà il film)
def piccione_corpo(P):
    c = ellissoide(P, [0, 0.055, 0], [0.045, 0.042, 0.072])
    c = smin(c, sfera(P, [0, 0.1, 0.052], 0.026), 0.022)                                   # la testa
    c = smin(c, capsula(P, [0, 0.098, 0.074], [0, 0.093, 0.094], 0.007, 0.003), 0.004)      # il becco
    c = smin(c, ellissoide(P, [0, 0.052, -0.082], [0.028, 0.008, 0.045]), 0.012)            # la coda
    for s in (-1, 1): c = smin(c, capsula(P, [s * 0.016, 0.03, 0.005], [s * 0.018, 0.0, 0.01], 0.005), 0.008)   # le zampe
    return c
def piccione(P):
    c = piccione_corpo(P)
    for s in (-1, 1): c = smin(c, ellissoide(P, [s * 0.04, 0.062, -0.012], [0.014, 0.03, 0.062]), 0.012)    # le ali chiuse
    return c
def piccione_volo(P):
    c = piccione_corpo(P)
    for s in (-1, 1): c = smin(c, ellissoide(P, [s * 0.1, 0.08, 0.0], [0.09, 0.008, 0.045]), 0.02)          # le ali aperte
    return c
fai('piccione', piccione, [-0.08, -0.01, -0.14], [0.08, 0.14, 0.12], 0.0028, '#8C909A', 5000)
fai('piccione_volo', piccione_volo, [-0.22, -0.01, -0.14], [0.22, 0.14, 0.12], 0.0028, '#8C909A', 5000)

# ================================================================ la culla di legno a dondolo
def culla(P):
    g = scatola(P, [0, 0.16, 0], [0.15, 0.08, 0.26], 0.04)
    g = smax(g, -scatola(P, [0, 0.22, 0], [0.12, 0.09, 0.23], 0.03), 0.01)                  # scavata dentro
    for z in (-0.18, 0.18): g = smin(g, smax(toro(P, [0, 0.36, z], 0.34, 0.016, 'z'), P[:, 1] - 0.09, 0.01), 0.02)   # i pattini
    return g
fai('culla', culla, [-0.35, -0.01, -0.32], [0.35, 0.28, 0.32], 0.005, '#8A5A36')
# il fagottino del neonato (le fasce bianche); la testa la fa il film
def fagotto(P):
    return smin(ellissoide(P, [0, 0.0, 0], [0.06, 0.05, 0.12]), ellissoide(P, [0, 0.01, 0.09], [0.07, 0.055, 0.04]), 0.03)
fai('fagotto', fagotto, [-0.1, -0.08, -0.16], [0.1, 0.09, 0.16], 0.003, '#EFE9DA', 4000)

# ================================================================ la lampada a olio (la fiamma la fa il film)
def lampada(P):
    b = smin(cilindro(P, [0, 0.03, 0], 0.045, 0.03) - 0.008, ellissoide(P, [0, 0.08, 0], [0.04, 0.03, 0.04]), 0.02)
    v = ellissoide(P, [0, 0.15, 0], [0.032, 0.06, 0.032]); v = smax(v, -ellissoide(P, [0, 0.15, 0], [0.026, 0.055, 0.026]), 0.003)
    return smin(b, v, 0.01)
fai('lampada', lampada, [-0.07, -0.01, -0.07], [0.07, 0.23, 0.07], 0.002, '#B08A3C', 4000)

# ================================================================ la casa del villaggio e la chiesa (muri bianchi, tetti rossi)
def casa_muri(P):
    m = scatola(P, [0, 0.9, 0], [1.4, 0.9, 1.0], 0.04)
    for x in (-0.7, 0.7): m = smax(m, -scatola(P, [x, 1.0, 1.0], [0.22, 0.28, 0.06], 0.02), 0.01)   # le finestre
    m = smax(m, -scatola(P, [0, 0.55, 1.0], [0.22, 0.55, 0.06], 0.02), 0.01)                        # la porta
    return smin(m, scatola(P, [0.85, 2.3, -0.3], [0.13, 0.5, 0.13], 0.02), 0.02)                    # il camino
fai('casa_muri', casa_muri, [-1.5, -0.02, -1.1], [1.5, 2.9, 1.1], 0.025, '#DCD2C2', 9000)
def casa_tetto(P): return tetto(P, [0, 1.78, 0], [1.6, 0, 1.15], 0.95) - 0.02
fai('casa_tetto', casa_tetto, [-1.75, 1.7, -1.25], [1.75, 2.8, 1.25], 0.025, '#7A3E2E', 6000)
def chiesa_muri(P):
    m = scatola(P, [0, 1.3, 0], [1.6, 1.3, 2.6], 0.04)
    m = smin(m, scatola(P, [0, 2.6, 2.9], [0.75, 2.6, 0.75], 0.03), 0.02)                            # il campanile
    m = smax(m, -scatola(P, [0, 4.3, 3.65], [0.3, 0.45, 0.1], 0.02), 0.01)                           # la cella delle campane
    m = smax(m, -scatola(P, [0, 4.3, 2.15], [0.3, 0.45, 0.1], 0.02), 0.01)
    for z in (-1.6, -0.4, 0.8): m = smax(m, -scatola(P, [1.6, 1.6, z], [0.1, 0.5, 0.2], 0.05), 0.01)
    return m
fai('chiesa_muri', chiesa_muri, [-1.75, -0.02, -2.75], [1.75, 5.3, 3.75], 0.03, '#E2D8C8', 12000)
def chiesa_tetto(P):
    t = tetto(P, [0, 2.58, 0], [1.75, 0, 2.7], 1.2) - 0.02
    q = P - np.array([0, 5.18, 2.9]); pir = np.maximum(np.abs(q[:, 0]) + np.abs(q[:, 2]) * 0 + q[:, 1] * 0.38 - 0.8, -q[:, 1])
    pir = np.maximum(np.maximum(np.abs(q[:, 0]), np.abs(q[:, 2])) + q[:, 1] * 0.42 - 0.82, -q[:, 1])
    t = np.minimum(t, pir)
    return smin(t, capsula(P, [0, 6.9, 2.9], [0, 7.4, 2.9], 0.03), 0.02)                            # la croce (l'asta)
fai('chiesa_tetto', chiesa_tetto, [-1.9, 2.5, -2.85], [1.9, 7.5, 3.8], 0.03, '#6E3A2C', 9000)

# ================================================================ la nave a vapore del 1884 (scafo scuro, ponte chiaro, ciminiere)
def nave_scafo(P):
    q = P.copy(); w = 1.3 - 0.9 * np.clip((q[:, 2] - 3.5) / 3.0, 0, 1)                             # la prua si stringe
    s = np.maximum(np.maximum(np.abs(q[:, 0]) - w, np.abs(q[:, 1] - 0.7) - 0.75), np.abs(q[:, 2] - 0.5) - 6.5)
    s = smax(s, -(q[:, 1] - 0.05 + 0.4 * (np.abs(q[:, 0]) / 1.3) ** 2), 0.05)                       # la chiglia tonda
    return s - 0.03
fai('nave_scafo', nave_scafo, [-1.5, -0.1, -6.3], [1.5, 1.6, 7.2], 0.04, '#22232A', 9000)
def nave_ponte(P):
    p = scatola(P, [0, 1.75, -1.0], [0.9, 0.3, 2.4], 0.05)
    p = smin(p, scatola(P, [0, 2.2, -1.6], [0.6, 0.2, 1.0], 0.05), 0.03)
    for z in (-0.4, 0.4): p = np.minimum(p, capsula(P, [0, 1.5, 3.5 + z * 6], [0, 5.5, 3.5 + z * 6], 0.06))   # gli alberi
    return p
fai('nave_ponte', nave_ponte, [-1.0, 1.4, -6.0], [1.0, 5.6, 6.4], 0.035, '#E6E0D2', 9000)
def nave_ciminiere(P):
    out = None
    for z in (-1.8, 0.2):
        c = cilindro(P, [0, 3.0, z], 0.32, 1.0) - 0.02
        c = smin(c, toro(P, [0, 3.85, z], 0.32, 0.05), 0.02)
        out = c if out is None else np.minimum(out, c)
    return out
fai('nave_ciminiere', nave_ciminiere, [-0.5, 1.9, -2.3], [0.5, 4.1, 0.7], 0.025, '#B5422E', 5000)

# ================================================================ la dinamo di Edison (i due magneti alti, l'indotto in basso)
def dinamo(P):
    b = scatola(P, [0, 0.04, 0], [0.18, 0.04, 0.14], 0.01)
    for x in (-0.07, 0.07): b = smin(b, cilindro(P, [x, 0.34, 0], 0.045, 0.24) - 0.01, 0.015)        # i magneti
    b = smin(b, scatola(P, [0, 0.6, 0], [0.13, 0.03, 0.06], 0.01), 0.01)                            # il giogo
    b = smin(b, cilindro(P, [0, 0.13, 0], 0.075, 0.1, 'z') - 0.01, 0.015)                           # l'indotto
    b = smin(b, cilindro(P, [0, 0.13, 0.15], 0.04, 0.04, 'z'), 0.01)                                # la puleggia
    return b
fai('dinamo', dinamo, [-0.22, -0.01, -0.2], [0.22, 0.66, 0.22], 0.004, '#3A3B44', 7000)
def dinamo_rame(P):
    out = None
    for x in (-0.07, 0.07):
        for y in np.arange(0.18, 0.52, 0.034): t = toro(P, [x, y, 0], 0.05, 0.012); out = t if out is None else np.minimum(out, t)
    return out
fai('dinamo_rame', dinamo_rame, [-0.14, 0.15, -0.08], [0.14, 0.55, 0.08], 0.0025, '#B8743A', 9000)

# ================================================================ la torre di Wardenclyffe (legno a traliccio, la cupola in cima)
def torre(P):
    out = None; H = 15.0
    r0, r1 = 3.0, 1.4
    pts = [(np.cos(a) , np.sin(a)) for a in np.arange(8) * np.pi / 4]
    for (cx, sz) in pts:                                                                          # gli otto montanti
        s = capsula(P, [cx * r0, 0, sz * r0], [cx * r1, H, sz * r1], 0.09); out = s if out is None else np.minimum(out, s)
    for y in np.arange(1.5, H, 2.2):                                                              # gli anelli
        r = r0 + (r1 - r0) * y / H; out = np.minimum(out, toro(P, [0, y, 0], r, 0.06))
    for i, (cx, sz) in enumerate(pts):                                                           # le diagonali
        cx2, sz2 = pts[(i + 1) % 8]
        for y0 in np.arange(0.0, H - 2, 4.4):
            y1 = y0 + 4.4; ra = r0 + (r1 - r0) * y0 / H; rb = r0 + (r1 - r0) * y1 / H
            out = np.minimum(out, capsula(P, [cx * ra, y0, sz * ra], [cx2 * rb, y1, sz2 * rb], 0.045))
    out = smin(out, cilindro(P, [0, H + 0.6, 0], 1.0, 0.6), 0.2)                                  # il collo
    return out
fai('torre', torre, [-3.3, -0.1, -3.3], [3.3, 16.4, 3.3], 0.05, '#7A5A3A', 30000, 3)
def torre_cupola(P):
    c = ellissoide(P, [0, 16.6, 0], [3.4, 1.9, 3.4]); return smax(c, 16.4 - P[:, 1], 0.1)
fai('torre_cupola', torre_cupola, [-3.6, 16.2, -3.6], [3.6, 18.7, 3.6], 0.04, '#8A8C92', 8000)

# ================================================================ mobili: scrivania, sedia, panchina, scatolone
def scrivania(P):
    d = scatola(P, [0, 0.4, 0], [0.5, 0.025, 0.28], 0.012)
    for x in (-0.36, 0.36): d = smin(d, scatola(P, [x, 0.2, 0], [0.12, 0.2, 0.25], 0.012), 0.01)
    return d
fai('scrivania', scrivania, [-0.55, -0.01, -0.32], [0.55, 0.45, 0.32], 0.006, '#5E3A24')
def sedia(P):
    s = scatola(P, [0, 0.24, 0], [0.12, 0.018, 0.12], 0.01)
    for x in (-0.1, 0.1):
        for z in (-0.1, 0.1): s = smin(s, capsula(P, [x, 0, z], [x, 0.24, z], 0.012), 0.008)
    s = smin(s, scatola(P, [0, 0.42, -0.11], [0.12, 0.16, 0.014], 0.01), 0.01)
    return s
fai('sedia', sedia, [-0.16, -0.01, -0.16], [0.16, 0.6, 0.16], 0.004, '#5E3A24', 5000)
def panchina(P):
    s = None
    for i, z in enumerate((-0.08, 0.0, 0.08)): b = scatola(P, [0, 0.26, z], [0.55, 0.012, 0.03], 0.008); s = b if s is None else np.minimum(s, b)
    for i, y in enumerate((0.38, 0.47)): s = np.minimum(s, scatola(P, [0, y, -0.13], [0.55, 0.03, 0.01], 0.008))
    for x in (-0.45, 0.45):
        g = capsula(P, [x, 0, 0.1], [x, 0.25, 0.08], 0.018); g = smin(g, capsula(P, [x, 0, -0.1], [x, 0.52, -0.15], 0.018), 0.02)
        s = smin(s, g, 0.015)
    return s
fai('panchina', panchina, [-0.6, -0.01, -0.2], [0.6, 0.56, 0.16], 0.005, '#6B4A2E', 7000)
def scatolone(P):
    b = scatola(P, [0, 0.11, 0], [0.16, 0.11, 0.12], 0.008)
    for s in (-1, 1): b = smin(b, scatola(P, [s * 0.2, 0.2, 0], [0.04, 0.006, 0.11], 0.004), 0.006)   # le alette aperte
    return b
fai('scatolone', scatolone, [-0.26, -0.01, -0.15], [0.26, 0.25, 0.15], 0.004, '#B48B5A', 4000)

# ================================================================ la bobina di Tesla (la copertina e il finale)
def bobina(P):
    b = cilindro(P, [0, 0.1, 0], 0.35, 0.1) - 0.02
    b = smin(b, cilindro(P, [0, 0.9, 0], 0.16, 0.8), 0.04)
    for y in np.arange(0.25, 1.65, 0.05): b = np.minimum(b, toro(P, [0, y, 0], 0.165, 0.012))
    b = smin(b, capsula(P, [0, 1.7, 0], [0, 1.95, 0], 0.03), 0.03)
    return np.minimum(b, toro(P, [0, 2.0, 0], 0.32, 0.13))
fai('bobina', bobina, [-0.5, -0.01, -0.5], [0.5, 2.2, 0.5], 0.008, '#7C5A3E', 12000)

# ================================================================ il biplano degli anni '30 (nel cielo immaginato)
def biplano(P):
    f = capsula(P, [0, 0, -0.9], [0, 0, 0.8], 0.14, 0.09)
    for y in (-0.16, 0.24): f = np.minimum(f, scatola(P, [0, y, 0.25], [1.2, 0.02, 0.22], 0.015))
    for x in (-0.7, 0.7): f = np.minimum(f, capsula(P, [x, -0.16, 0.25], [x, 0.24, 0.25], 0.02))
    f = np.minimum(f, scatola(P, [0, 0.03, -0.85], [0.42, 0.015, 0.12], 0.01))
    f = np.minimum(f, scatola(P, [0, 0.2, -0.85], [0.015, 0.18, 0.1], 0.01))
    return smin(f, cilindro(P, [0, 0, 0.85], 0.06, 0.05, 'z'), 0.03)
fai('biplano', biplano, [-1.3, -0.3, -1.05], [1.3, 0.45, 0.95], 0.012, '#6F6448', 8000)

nome_j = os.path.join(OUT, 'pezzi.json')
vecchio = json.load(open(nome_j)) if SOLO and os.path.exists(nome_j) else dict(pezzi={})
vecchio['pezzi'].update(PZ.PEZZI); vecchio['nota'] = "modelli del video su Tesla: ogni pezzo una superficie sola"
json.dump(vecchio, open(nome_j, 'w'), indent=1)
print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)
