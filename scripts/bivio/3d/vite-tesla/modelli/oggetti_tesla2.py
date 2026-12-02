# oggetti_tesla2.py [solo,questi]: i modelli nuovi del video su Tesla rifatto (2/12, «graficamente voglio di più»). Stesse regole di
# oggetti_tesla.py: ogni modello è UNA superficie sola (forme di distanza unite con raccordi morbidi, estratta e lisciata), misure in metri
# a misura dei pupazzetti (un adulto è alto circa 1 m, le porte 1,75 m, i soffitti 2,6 m). Il colore lo dà il film con le texture
# proiettate sui tre assi (look.js): qui conta la forma. I pezzi finiscono in modelli/dati insieme a quelli di oggetti_tesla.py.
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
import pupazzi as PZ
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, estrai
OUT = os.path.join(QUI, 'dati'); os.makedirs(OUT, exist_ok=True); PZ.OUT = OUT
SOLO = set(sys.argv[1].split(',')) if len(sys.argv) > 1 else None
def fai(nome, f, lo, hi, passo, colore, max_tri=9000, giri=5):
    if SOLO and nome not in SOLO: return
    v, t = estrai(f, lo, hi, passo, giri, max_tri); PZ.salva(nome, v, t, colore); print(nome, len(v), 'vertici', flush=True)
A = {'x': 0, 'y': 1, 'z': 2}
def cilindro(P, c, r, h, asse='y'):
    q = P - np.asarray(c, float); a = A[asse]; rest = [k for k in range(3) if k != a]
    d = np.stack([np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - r, np.abs(q[:, a]) - h], 1)
    return np.minimum(d.max(1), 0) + np.linalg.norm(np.maximum(d, 0), axis=1)
def toro(P, c, R, r, asse='y'):
    q = P - np.asarray(c, float); a = A[asse]; rest = [k for k in range(3) if k != a]
    d = np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - R; return np.sqrt(d ** 2 + q[:, a] ** 2) - r
def cono(P, c, r1, r2, h, asse='y'):
    """tronco di cono: raggio r1 in fondo (asse -h), r2 in cima (+h)"""
    q = P - np.asarray(c, float); a = A[asse]; rest = [k for k in range(3) if k != a]
    qx = np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2); qy = q[:, a]
    k1 = np.array([r2, h]); k2 = np.array([r2 - r1, 2 * h])
    cax = qx - np.minimum(qx, np.where(qy < 0, r1, r2)); cay = np.abs(qy) - h
    t = np.clip(((k1[0] - qx) * k2[0] + (k1[1] - qy) * k2[1]) / (k2 @ k2), 0, 1)
    cbx = qx - k1[0] + k2[0] * t; cby = qy - k1[1] + k2[1] * t
    s = np.where((cbx < 0) & (cay < 0), -1.0, 1.0)
    return s * np.sqrt(np.minimum(cax ** 2 + cay ** 2, cbx ** 2 + cby ** 2))
def tubo(P, pts, r):
    """un tubo che passa per i punti (capsule in fila, unite con raccordo)"""
    d = None
    for a, b in zip(pts[:-1], pts[1:]):
        c = capsula(P, a, b, r); d = c if d is None else smin(d, c, r * 0.8)
    return d
def ruota_y(P, ang):
    c, s = np.cos(ang), np.sin(ang); Q = P.copy(); Q[:, 0] = c * P[:, 0] + s * P[:, 2]; Q[:, 2] = -s * P[:, 0] + c * P[:, 2]; return Q
def scava(f, g, k=0.004): return smax(f, -g, k)

# ================================================================ l'albergo
def applique(P):
    """la lampada a muro: piastra, braccio curvo, coppa a tulipano (la luce la fa il film); il muro è a z = 0, la lampada verso +z"""
    d = scatola(P, [0, 0, 0.008], [0.045, 0.08, 0.008], 0.006)
    d = smin(d, tubo(P, [[0, -0.02, 0.012], [0, -0.05, 0.07], [0, 0.0, 0.13], [0, 0.03, 0.15]], 0.009), 0.01)
    coppa = smax(cono(P, [0, 0.075, 0.15], 0.018, 0.06, 0.05), -cono(P, [0, 0.085, 0.15], 0.012, 0.054, 0.05), 0.003)
    d = smin(d, coppa, 0.01)
    return smin(d, sfera(P, [0, 0.02, 0.15], 0.016), 0.008)
fai('applique', applique, [-0.08, -0.12, -0.01], [0.08, 0.15, 0.22], 0.0022, '#C9A24E', 7000)

def porta_pannelli(P):
    """l'anta di una porta coi quattro pannelli in rilievo (0,8 × 1,75 × 0,05), centrata in x e z, dal pavimento in su"""
    d = scatola(P, [0, 0.875, 0], [0.4, 0.875, 0.025], 0.006)
    for x in (-0.18, 0.18):
        for y, h in ((1.32, 0.33), (0.5, 0.36)):
            d = scava(d, scatola(P, [x, y, 0.03], [0.13, h, 0.012], 0.01), 0.006)      # la cornice incavata
            d = smin(d, scatola(P, [x, y, 0.02], [0.1, h - 0.03, 0.008], 0.012), 0.004)  # il pannello in rilievo
    return d
fai('porta_pannelli', porta_pannelli, [-0.42, -0.01, -0.04], [0.42, 1.77, 0.05], 0.005, '#4A2C1C', 9000)

def cornice(P, w=0.5, h=0.38):
    """la cornice dorata di un quadro (il dipinto lo fa il film): w × h, profondità 0,05"""
    est = scatola(P, [0, 0, 0.022], [w / 2, h / 2, 0.022], 0.012)
    d = scava(est, scatola(P, [0, 0, 0.03], [w / 2 - 0.05, h / 2 - 0.05, 0.05], 0.004), 0.01)
    d = smin(d, smax(toro(P, [0, 0, 0.044], 0.0, 0.0), d, 0), 0.0) if False else d
    for k in range(10):                                                          # le perline dorate lungo il bordo
        for s in (-1, 1): d = smin(d, sfera(P, [-w / 2 + 0.04 + k * (w - 0.08) / 9, s * (h / 2 - 0.025), 0.044], 0.008), 0.004)
    return d
fai('cornice', cornice, [-0.27, -0.21, -0.01], [0.27, 0.21, 0.06], 0.0025, '#B8913E', 7000)

def consolle(P):
    """il tavolino da corridoio a muro: piano con bordo, gambe curve, ripiano basso"""
    d = scatola(P, [0, 0.62, 0], [0.32, 0.018, 0.14], 0.008)
    for x in (-0.28, 0.28):
        for z in (-0.1, 0.1): d = smin(d, tubo(P, [[x, 0.6, z], [x * 1.02, 0.35, z * 1.15], [x * 0.98, 0.1, z * 1.2], [x * 1.05, 0.0, z * 1.25]], 0.014), 0.012)
    return smin(d, scatola(P, [0, 0.18, 0], [0.28, 0.01, 0.12], 0.005), 0.01)
fai('consolle', consolle, [-0.36, -0.01, -0.2], [0.36, 0.66, 0.2], 0.004, '#5A3420', 7000)

def vaso(P):
    """il vaso di porcellana (sul tavolino)"""
    d = smin(ellissoide(P, [0, 0.1, 0], [0.07, 0.09, 0.07]), cilindro(P, [0, 0.2, 0], 0.035, 0.04), 0.03)
    d = smin(d, toro(P, [0, 0.24, 0], 0.045, 0.01), 0.01)
    d = smin(d, cilindro(P, [0, 0.012, 0], 0.045, 0.012), 0.02)
    return scava(d, cilindro(P, [0, 0.26, 0], 0.03, 0.06), 0.005)
fai('vaso', vaso, [-0.09, -0.01, -0.09], [0.09, 0.27, 0.09], 0.0022, '#E8E2D4', 5000)
def fiori(P):
    """il mazzo di fiori nel vaso: steli e corolle (una superficie sola)"""
    d = None
    for i in range(9):
        a = i * 2.39996; r = 0.03 + 0.05 * ((i * 37) % 10) / 10; x, z = r * np.cos(a), r * np.sin(a); y = 0.36 + 0.08 * ((i * 53) % 10) / 10
        s = tubo(P, [[0, 0.22, 0], [x * 0.5, 0.3, z * 0.5], [x, y, z]], 0.004); c = ellissoide(P, [x, y + 0.012, z], [0.03, 0.02, 0.03])
        s = smin(s, c, 0.01); d = s if d is None else smin(d, s, 0.006)
    return d
fai('fiori', fiori, [-0.14, 0.2, -0.14], [0.14, 0.5, 0.14], 0.0025, '#C2384A', 6000)

def palma(P):
    """la palma in vaso dell'albergo: vaso (dal film) e fronde ad arco"""
    d = cilindro(P, [0, 0.35, 0], 0.025, 0.35)
    for i in range(9):
        a = i * 2.39996; up = 0.55 + 0.25 * ((i * 41) % 10) / 10; dx, dz = np.cos(a), np.sin(a)
        pts = [[0, 0.6, 0], [dx * 0.15, up + 0.25, dz * 0.15], [dx * 0.35, up + 0.18, dz * 0.35], [dx * 0.5, up - 0.05, dz * 0.5]]
        st = tubo(P, pts, 0.008)
        for k, (px, py, pz) in enumerate(pts[1:]):
            st = smin(st, ellissoide(P, [px, py, pz], [0.07 + 0.02 * k, 0.012, 0.07 + 0.02 * k]), 0.02)
        d = smin(d, st, 0.01)
    return d
fai('palma', palma, [-0.62, 0.0, -0.62], [0.62, 1.15, 0.62], 0.005, '#3E6A34', 9000)
def vaso_palma(P):
    d = cono(P, [0, 0.16, 0], 0.13, 0.17, 0.16)
    d = smin(d, toro(P, [0, 0.32, 0], 0.17, 0.02), 0.01)
    return scava(d, cilindro(P, [0, 0.36, 0], 0.15, 0.06), 0.006)
fai('vaso_palma', vaso_palma, [-0.2, -0.01, -0.2], [0.2, 0.35, 0.2], 0.003, '#7A3A26', 5000)

def letto2(P):
    """il letto d'albergo: testiera di legno curva, pediera, longheroni (il materasso e la coperta sono a parte)"""
    d = scatola(P, [0, 0.6, -0.9], [0.5, 0.6, 0.03], 0.02)
    d = smax(d, -(ellissoide(P, [0, 1.2, -0.9], [0.62, 0.28, 0.2]) * -1), 0) if False else d
    d = smax(d, ellissoide(P, [0, 0.55, -0.9], [0.62, 0.72, 0.3]), 0.02)             # la cima arcuata della testiera
    for x in (-0.33, 0, 0.33): d = scava(d, scatola(P, [x, 0.72, -0.86], [0.12, 0.2, 0.01], 0.02), 0.006)
    d = smin(d, scatola(P, [0, 0.36, 0.9], [0.5, 0.36, 0.03], 0.02), 0.01)           # la pediera
    for s in (-1, 1): d = smin(d, scatola(P, [s * 0.5, 0.25, 0], [0.025, 0.05, 0.9], 0.01), 0.01)
    for x in (-0.5, 0.5):
        for z in (-0.9, 0.9): d = smin(d, cilindro(P, [x, 0.55 if z < 0 else 0.4, z], 0.035, 0.55 if z < 0 else 0.4), 0.01)
    return d
fai('letto2', letto2, [-0.56, -0.01, -0.96], [0.56, 1.3, 0.96], 0.005, '#4A2A18', 10000)
def materasso(P):
    """materasso, cuscino e coperta rimboccata con le pieghe (una superficie sola)"""
    d = scatola(P, [0, 0.36, 0], [0.47, 0.08, 0.86], 0.05)
    d = smin(d, ellissoide(P, [0, 0.47, -0.66], [0.34, 0.07, 0.14]), 0.04)           # il cuscino
    cop = scatola(P, [0, 0.41, 0.22], [0.5, 0.05, 0.66], 0.04)                      # la coperta che scende ai lati
    cop = cop + 0.012 * np.sin(P[:, 2] * 18 + P[:, 0] * 4)
    return smin(d, cop, 0.03)
fai('materasso', materasso, [-0.56, 0.2, -0.9], [0.56, 0.56, 0.92], 0.006, '#E8E2D2', 9000)

def comodino(P):
    d = scatola(P, [0, 0.3, 0], [0.18, 0.3, 0.17], 0.015)
    d = scava(d, scatola(P, [0, 0.45, 0.17], [0.15, 0.07, 0.02], 0.01))              # il cassetto
    d = smin(d, sfera(P, [0, 0.45, 0.18], 0.015), 0.005)
    return d
fai('comodino', comodino, [-0.21, -0.01, -0.2], [0.21, 0.62, 0.22], 0.004, '#5A3420', 5000)
def abat_jour(P):
    """la lampada da comodino: piede tornito e paralume (la luce la fa il film)"""
    d = smin(cilindro(P, [0, 0.01, 0], 0.07, 0.01), ellissoide(P, [0, 0.09, 0], [0.05, 0.07, 0.05]), 0.02)
    d = smin(d, cilindro(P, [0, 0.2, 0], 0.008, 0.08), 0.01)
    pa = smax(cono(P, [0, 0.32, 0], 0.12, 0.07, 0.07), -cono(P, [0, 0.32, 0], 0.11, 0.06, 0.08), 0.003)
    return smin(d, smin(pa, tubo(P, [[0, 0.27, 0], [0.06, 0.27, 0], [-0.06, 0.27, 0]], 0.004), 0.005), 0.01)
fai('abat_jour', abat_jour, [-0.14, -0.01, -0.14], [0.14, 0.41, 0.14], 0.0025, '#D8C8A0', 6000)

def termosifone(P):
    """il termosifone di ghisa a colonne sotto la finestra"""
    d = None
    for i in range(12):
        x = -0.33 + i * 0.06; c = scatola(P, [x, 0.3, 0], [0.022, 0.25, 0.06], 0.02); d = c if d is None else smin(d, c, 0.004)
    d = smin(d, scatola(P, [0, 0.52, 0], [0.36, 0.025, 0.05], 0.015), 0.01)
    d = smin(d, scatola(P, [0, 0.08, 0], [0.36, 0.025, 0.05], 0.015), 0.01)
    for x in (-0.33, 0.33): d = smin(d, cilindro(P, [x, 0.03, 0], 0.025, 0.04), 0.01)
    return d
fai('termosifone', termosifone, [-0.4, -0.01, -0.09], [0.4, 0.58, 0.09], 0.004, '#B8B2A6', 7000)

def tenda(P, w=0.55, h=1.7):
    """un telo di tenda pesante con le pieghe verticali (alto h, largo w), raccolto da un cordone a un terzo dell'altezza"""
    y = P[:, 1]; stretto = 1 - 0.45 * np.exp(-((y - h * 0.33) / 0.18) ** 2)
    x = P[:, 0] / stretto
    onda = 0.035 * np.sin(x * 26 + 0.3) + 0.015 * np.sin(x * 61)
    d = np.abs(P[:, 2] - onda) - 0.012
    d = smax(d, np.abs(x) - w / 2, 0.01); d = smax(d, np.abs(y - h / 2) - h / 2, 0.01)
    return smin(d, toro(P, [0, h * 0.33, 0], w * 0.28, 0.014, 'y'), 0.01)
fai('tenda', tenda, [-0.32, -0.01, -0.1], [0.32, 1.72, 0.1], 0.005, '#7A1E26', 9000)

def armadio(P):
    d = scatola(P, [0, 0.9, 0], [0.45, 0.9, 0.25], 0.012)
    d = smin(d, scatola(P, [0, 1.83, 0], [0.48, 0.035, 0.28], 0.01), 0.01)
    for x in (-0.22, 0.22):
        d = scava(d, scatola(P, [x, 1.0, 0.25], [0.18, 0.62, 0.012], 0.02), 0.006)
        d = smin(d, sfera(P, [x * 0.12, 0.95, 0.26], 0.014), 0.004)
    d = scava(d, scatola(P, [0, 0.2, 0.25], [0.4, 0.1, 0.012], 0.02), 0.006)
    return d
fai('armadio', armadio, [-0.5, -0.01, -0.3], [0.5, 1.88, 0.3], 0.006, '#4E2E1C', 8000)

def scrittoio(P):
    """la scrivania della camera: piano, gambe tornite, cassetti"""
    d = scatola(P, [0, 0.62, 0], [0.45, 0.02, 0.25], 0.01)
    d = smin(d, scatola(P, [0, 0.54, 0.0], [0.42, 0.06, 0.22], 0.01), 0.01)
    for x in (-0.4, 0.4):
        for z in (-0.2, 0.2): d = smin(d, smin(cilindro(P, [x, 0.27, z], 0.018, 0.27), sfera(P, [x, 0.3, z], 0.03), 0.02), 0.01)
    for x in (-0.22, 0.22): d = smin(d, sfera(P, [x, 0.54, 0.23], 0.012), 0.004)
    return d
fai('scrittoio', scrittoio, [-0.48, -0.01, -0.28], [0.48, 0.66, 0.28], 0.004, '#4A2A18', 7000)
def libri(P, n=14):
    """una fila di libri in piedi (dorsi di altezze diverse; i colori li dà la texture a strisce del film)"""
    d = None; x = -0.0
    for i in range(n):
        w = 0.018 + 0.012 * ((i * 37) % 10) / 10; h = 0.13 + 0.06 * ((i * 53) % 10) / 10; inc = 0.12 if i == n - 2 else 0
        Q = P.copy(); Q[:, 0] -= x + w / 2; c = np.cos(inc); s = np.sin(inc); Qx = c * Q[:, 0] - s * Q[:, 1]; Qy = s * Q[:, 0] + c * Q[:, 1]; Q[:, 0] = Qx; Q[:, 1] = Qy
        b = scatola(Q, [0, h / 2, 0], [w / 2 - 0.001, h / 2, 0.065], 0.004); d = b if d is None else smin(d, b, 0.002); x += w
    return d
fai('libri', libri, [-0.01, -0.01, -0.08], [0.42, 0.21, 0.08], 0.0022, '#7A3A2E', 7000)
def carte(P):
    """un mucchio di fogli sparsi e un calamaio con la penna (sulla scrivania)"""
    d = scatola(P, [0, 0.004, 0], [0.11, 0.004, 0.15], 0.002)
    for k, (x, z, a) in enumerate(((0.08, -0.04, 0.3), (-0.06, 0.06, -0.4), (0.02, 0.1, 0.9))):
        Q = ruota_y(P - np.array([x, 0.006 + 0.003 * k, z]), a); d = smin(d, scatola(Q, [0, 0, 0], [0.1, 0.0025, 0.14], 0.002), 0.003)
    d = smin(d, smin(cilindro(P, [0.2, 0.03, -0.08], 0.028, 0.03), sfera(P, [0.2, 0.065, -0.08], 0.012), 0.01), 0.01)
    return smin(d, capsula(P, [0.2, 0.07, -0.08], [0.16, 0.16, -0.04], 0.004), 0.004)
fai('carte', carte, [-0.2, -0.01, -0.22], [0.25, 0.18, 0.22], 0.0025, '#EDE6D6', 6000)

# ================================================================ l'officina di Edison (1884)
def dinamo2(P):
    """la dinamo di Edison («Mary Ann dalle gambe lunghe»): basamento, due colonne magnetiche alte, giogo, indotto e puleggia.
    Il rame delle colonne è dinamo2_rame (a parte, stesso posto)"""
    d = scatola(P, [0, 0.06, 0], [0.32, 0.06, 0.2], 0.02)                            # il basamento di ghisa
    for x in (-0.13, 0.13): d = smin(d, cilindro(P, [x, 0.75, 0], 0.075, 0.08), 0.02)  # le teste delle colonne
    d = smin(d, scatola(P, [0, 0.86, 0], [0.24, 0.04, 0.1], 0.02), 0.02)             # il giogo in cima
    d = smin(d, scatola(P, [0, 0.2, 0], [0.24, 0.07, 0.11], 0.02), 0.02)             # le espansioni polari
    d = smin(d, cilindro(P, [0, 0.2, 0], 0.085, 0.13, 'z'), 0.01)                    # l'indotto
    d = smin(d, cilindro(P, [0, 0.2, 0.2], 0.012, 0.08, 'z'), 0.006)                 # l'albero
    d = smin(d, cilindro(P, [0, 0.2, 0.3], 0.07, 0.025, 'z'), 0.008)                 # la puleggia
    for x in (-0.13, 0.13): d = smin(d, cilindro(P, [x, 0.45, 0], 0.05, 0.3), 0.01)  # i nuclei (sotto il rame)
    return d
fai('dinamo2', dinamo2, [-0.36, -0.01, -0.24], [0.36, 0.92, 0.36], 0.004, '#2A2C30', 9000)
def dinamo2_rame(P):
    d = None
    for x in (-0.13, 0.13):
        c = cilindro(P, [x, 0.45, 0], 0.07, 0.24) + 0.002 * np.sin(P[:, 1] * 400); d = c if d is None else smin(d, c, 0.02)
    return smin(d, scatola(P, [0, 0.45, 0], [0.13, 0.03, 0.03], 0.01), 0.02)
fai('dinamo2_rame', dinamo2_rame, [-0.22, 0.19, -0.09], [0.22, 0.71, 0.09], 0.0035, '#B8743A', 8000)

def albero_trasmissione(P, L=9.0):
    """l'albero di trasmissione sotto il soffitto: barra lunga, supporti appesi, pulegge (lungo x, a y = 0)"""
    d = cilindro(P, [0, 0, 0], 0.025, L / 2, 'x')
    for k in range(7):
        x = -L / 2 + 0.6 + k * (L - 1.2) / 6
        d = smin(d, tubo(P, [[x, 0, 0], [x, 0.35, 0]], 0.018), 0.02)               # il supporto appeso al soffitto
        d = smin(d, scatola(P, [x, 0.36, 0], [0.08, 0.02, 0.08], 0.01), 0.01)
        d = smin(d, smax(cilindro(P, [x + 0.25, 0, 0], 0.16, 0.05, 'x'), -cilindro(P, [x + 0.25, 0, 0], 0.11, 0.06, 'x'), 0.005), 0.01)
        d = smin(d, cilindro(P, [x + 0.25, 0, 0], 0.035, 0.05, 'x'), 0.01)
        for a in range(4):                                                         # i raggi della puleggia
            an = a * np.pi / 4; d = smin(d, capsula(P, [x + 0.25, np.cos(an) * 0.13, np.sin(an) * 0.13], [x + 0.25, -np.cos(an) * 0.13, -np.sin(an) * 0.13], 0.01), 0.006)
    return d
fai('albero_trasmissione', albero_trasmissione, [-4.6, -0.2, -0.2], [4.9, 0.4, 0.2], 0.008, '#3A3B40', 12000)
def cinghia(P, L=1.9):
    """la cinghia di cuoio dalla puleggia in alto (y = 0) a quella della macchina (y = -L): un anello lungo e piatto"""
    q = P.copy(); q[:, 1] = np.clip(q[:, 1], -L, 0) - q[:, 1]
    return np.maximum(np.abs(np.hypot(P[:, 1] - np.clip(P[:, 1], -L, 0), P[:, 2]) - 0.14 + 0.0 * q[:, 1]) - 0.006, np.abs(P[:, 0]) - 0.03)
fai('cinghia', cinghia, [-0.05, -2.1, -0.18], [0.05, 0.18, 0.18], 0.005, '#4A2A18', 6000)

def banco(P):
    """il banco da lavoro: piano spesso, gambe robuste, traversa, morsa"""
    d = scatola(P, [0, 0.62, 0], [0.8, 0.04, 0.32], 0.01)
    for x in (-0.72, 0.72):
        for z in (-0.25, 0.25): d = smin(d, scatola(P, [x, 0.3, z], [0.04, 0.3, 0.04], 0.008), 0.01)
    d = smin(d, scatola(P, [0, 0.15, 0], [0.72, 0.03, 0.27], 0.008), 0.01)
    d = smin(d, scatola(P, [0.6, 0.7, 0.3], [0.08, 0.05, 0.04], 0.01), 0.01)        # la morsa
    d = smin(d, capsula(P, [0.6, 0.7, 0.34], [0.6, 0.7, 0.44], 0.01), 0.006)
    return smin(d, capsula(P, [0.55, 0.7, 0.44], [0.65, 0.7, 0.44], 0.008), 0.004)
fai('banco', banco, [-0.85, -0.01, -0.37], [0.85, 0.77, 0.47], 0.005, '#5E3E26', 9000)
def attrezzi(P):
    """gli attrezzi sul banco: martello, chiavi, pinze, un rotolo di filo"""
    d = smin(capsula(P, [-0.3, 0.012, 0], [-0.1, 0.012, 0.05], 0.009), scatola(P, [-0.1, 0.02, 0.05], [0.04, 0.018, 0.015], 0.006), 0.006)
    for k, (x, z, a) in enumerate(((0.05, -0.08, 0.4), (0.15, -0.02, -0.3))):
        Q = ruota_y(P - np.array([x, 0.008, z]), a); c = smin(scatola(Q, [0, 0, 0], [0.08, 0.004, 0.008], 0.003), toro(Q, [0.085, 0, 0], 0.016, 0.006, 'y'), 0.004); d = smin(d, c, 0.01)
    d = smin(d, toro(P, [0.32, 0.03, 0.05], 0.05, 0.025, 'y'), 0.01)
    return smin(d, scatola(P, [0.05, 0.004, 0.05], [0.35, 0.004, 0.12], 0.002), 0.004)    # la base che li tiene insieme (un panno)
fai('attrezzi', attrezzi, [-0.4, -0.01, -0.16], [0.42, 0.07, 0.2], 0.0025, '#4A4C52', 7000)
def scaffale(P):
    """lo scaffale di legno con quattro ripiani (barattoli e bottiglie sono a parte)"""
    d = None
    for y in (0.02, 0.5, 0.98, 1.46, 1.9): c = scatola(P, [0, y, 0], [0.6, 0.02, 0.17], 0.005); d = c if d is None else smin(d, c, 0.01)
    for x in (-0.6, 0.6): d = smin(d, scatola(P, [x, 0.96, 0], [0.025, 0.96, 0.17], 0.005), 0.01)
    return smin(d, scatola(P, [0, 0.96, -0.16], [0.6, 0.96, 0.01], 0.004), 0.01)
fai('scaffale', scaffale, [-0.64, -0.01, -0.2], [0.64, 1.94, 0.2], 0.006, '#5A3A22', 8000)
def barattoli(P):
    """una fila di barattoli e bottiglie (su un ripiano: y = 0)"""
    d = None; x = -0.52
    for i in range(10):
        kind = (i * 7) % 3; r = 0.04 + 0.015 * ((i * 13) % 4) / 4
        if kind == 0: c = smin(cilindro(P, [x, 0.08, 0], r, 0.08), cilindro(P, [x, 0.17, 0], r * 0.8, 0.012), 0.01)
        elif kind == 1: c = smin(smin(cilindro(P, [x, 0.09, 0], r * 0.85, 0.09), cono(P, [x, 0.21, 0], r * 0.85, 0.016, 0.04), 0.02), cilindro(P, [x, 0.27, 0], 0.016, 0.025), 0.01)
        else: c = smin(ellissoide(P, [x, 0.07, 0], [r, 0.07, r]), cilindro(P, [x, 0.15, 0], r * 0.5, 0.025), 0.02)
        d = c if d is None else smin(d, c, 0.004); x += 2 * r + 0.035
    return smin(d, scatola(P, [0, 0.003, 0], [0.6, 0.003, 0.06], 0.002), 0.004)
fai('barattoli', barattoli, [-0.62, -0.01, -0.08], [0.62, 0.31, 0.08], 0.003, '#6A8A6A', 8000)
def barile(P):
    y = P[:, 1]; r = 0.17 + 0.03 * np.cos((y - 0.25) / 0.25 * np.pi / 2)
    d = np.maximum(np.hypot(P[:, 0], P[:, 2]) - r, np.abs(y - 0.25) - 0.25)
    for yy in (0.06, 0.18, 0.32, 0.44): d = smin(d, toro(P, [0, yy, 0], 0.17 + 0.03 * np.cos((yy - 0.25) / 0.25 * np.pi / 2), 0.008), 0.004)
    return d
fai('barile', barile, [-0.22, -0.01, -0.22], [0.22, 0.52, 0.22], 0.004, '#6A4428', 6000)
def bobina_filo(P):
    """il rocchetto di filo di rame"""
    d = smin(cilindro(P, [0, 0.12, 0], 0.09, 0.1, 'x'), cilindro(P, [0.11, 0.12, 0], 0.12, 0.012, 'x'), 0.006)
    return smin(d, cilindro(P, [-0.11, 0.12, 0], 0.12, 0.012, 'x'), 0.006)
fai('bobina_filo', bobina_filo, [-0.14, -0.01, -0.14], [0.14, 0.26, 0.14], 0.003, '#B8743A', 5000)
def lavagna(P):
    """la lavagna su cavalletto (il disegno lo fa il film)"""
    d = scatola(P, [0, 1.05, 0], [0.5, 0.35, 0.02], 0.01)
    d = smin(d, scava(scatola(P, [0, 1.05, 0], [0.54, 0.39, 0.03], 0.01), scatola(P, [0, 1.05, 0.03], [0.5, 0.35, 0.04], 0.004)), 0.004)
    for x in (-0.42, 0.42): d = smin(d, tubo(P, [[x, 1.45, 0.0], [x * 1.15, 0.0, 0.18]], 0.02), 0.01)
    d = smin(d, tubo(P, [[0, 1.45, -0.02], [0, 0.0, -0.45]], 0.02), 0.01)
    return smin(d, scatola(P, [0, 0.64, 0.06], [0.48, 0.012, 0.05], 0.005), 0.006)
fai('lavagna', lavagna, [-0.62, -0.01, -0.5], [0.62, 1.5, 0.28], 0.006, '#4A3020', 8000)

# ================================================================ l'ufficio di Westinghouse e il tribunale
def libreria(P):
    """la libreria a muro con le ante a vetri aperte e cinque ripiani (i libri sono a parte)"""
    d = None
    for y in (0.04, 0.44, 0.84, 1.24, 1.64, 2.04): c = scatola(P, [0, y, 0], [0.7, 0.02, 0.2], 0.006); d = c if d is None else smin(d, c, 0.01)
    for x in (-0.7, 0, 0.7): d = smin(d, scatola(P, [x, 1.05, 0], [0.025, 1.05, 0.2], 0.006), 0.01)
    d = smin(d, scatola(P, [0, 1.05, -0.19], [0.7, 1.05, 0.012], 0.004), 0.01)
    return smin(d, scatola(P, [0, 2.12, 0.01], [0.75, 0.05, 0.23], 0.012), 0.01)        # la cimasa
fai('libreria', libreria, [-0.78, -0.01, -0.24], [0.78, 2.2, 0.26], 0.006, '#4A2A18', 9000)
def globo(P):
    """il mappamondo: il piede e il meridiano (la sfera con la mappa la fa il film)"""
    d = smin(cilindro(P, [0, 0.015, 0], 0.11, 0.015), cono(P, [0, 0.2, 0], 0.05, 0.02, 0.18), 0.02)
    an = np.arctan2(P[:, 1] - 0.55, P[:, 2]); m = np.abs(np.hypot(P[:, 1] - 0.55, P[:, 2]) - 0.19) - 0.008
    return smin(d, np.maximum(m, np.abs(P[:, 0]) - 0.012), 0.01)
fai('globo', globo, [-0.13, -0.01, -0.22], [0.13, 0.76, 0.22], 0.0025, '#8A6430', 6000)
def lampada_banchiere(P):
    """la lampada verde da scrivania: base, asta, paralume a mezzo cilindro (verde nel film)"""
    d = smin(scatola(P, [0, 0.012, 0], [0.09, 0.012, 0.06], 0.008), cilindro(P, [0, 0.12, -0.03], 0.008, 0.11), 0.01)
    pa = smax(np.maximum(cilindro(P, [0, 0.25, 0.02], 0.07, 0.13, 'x'), -P[:, 1] + 0.25), -cilindro(P, [0, 0.25, 0.02], 0.064, 0.14, 'x'), 0.003)
    return smin(d, pa, 0.01)
fai('lampada_banchiere', lampada_banchiere, [-0.15, -0.01, -0.1], [0.15, 0.33, 0.1], 0.0022, '#2E6A44', 6000)
def poltrona(P):
    """la poltrona di cuoio con i braccioli tondi"""
    d = scatola(P, [0, 0.25, 0], [0.32, 0.12, 0.3], 0.06)
    d = smin(d, scatola(P, [0, 0.62, -0.25], [0.32, 0.3, 0.07], 0.06), 0.04)
    for s in (-1, 1): d = smin(d, smin(scatola(P, [s * 0.32, 0.42, 0.0], [0.06, 0.1, 0.28], 0.05), cilindro(P, [s * 0.34, 0.52, 0], 0.07, 0.3, 'z'), 0.03), 0.03)
    for x in (-0.26, 0.26):
        for z in (-0.24, 0.24): d = smin(d, cono(P, [x, 0.06, z], 0.02, 0.03, 0.06), 0.01)
    return d
fai('poltrona', poltrona, [-0.44, -0.01, -0.36], [0.44, 0.95, 0.36], 0.005, '#5A2A1E', 8000)
def colonna(P, h=3.2):
    """la colonna di marmo scanalata con base e capitello (alta h)"""
    th = np.arctan2(P[:, 2], P[:, 0]); r = 0.17 + 0.008 * np.cos(th * 16)
    d = np.maximum(np.hypot(P[:, 0], P[:, 2]) - r, np.abs(P[:, 1] - h / 2) - h / 2 + 0.25)
    d = smin(d, scatola(P, [0, 0.06, 0], [0.26, 0.06, 0.26], 0.01), 0.02)
    d = smin(d, toro(P, [0, 0.16, 0], 0.19, 0.04), 0.02)
    d = smin(d, cono(P, [0, h - 0.17, 0], 0.18, 0.24, 0.08), 0.02)
    return smin(d, scatola(P, [0, h - 0.05, 0], [0.27, 0.05, 0.27], 0.01), 0.01)
fai('colonna', colonna, [-0.3, -0.01, -0.3], [0.3, 3.22, 0.3], 0.008, '#E6E0D4', 10000)
def sedia_alta(P):
    """la sedia dei giudici con lo schienale alto (cuoio nero)"""
    d = scatola(P, [0, 0.27, 0], [0.24, 0.05, 0.22], 0.04)
    d = smin(d, scatola(P, [0, 0.75, -0.2], [0.24, 0.45, 0.05], 0.06), 0.03)
    for x in (-0.2, 0.2):
        for z in (-0.18, 0.18): d = smin(d, cilindro(P, [x, 0.12, z], 0.02, 0.12), 0.01)
    return d
fai('sedia_alta', sedia_alta, [-0.3, -0.01, -0.28], [0.3, 1.24, 0.26], 0.005, '#1E1A1A', 7000)
def bandiera(P):
    """la bandiera sull'asta col pomo (il disegno lo fa il film): drappo mosso lungo x"""
    d = smin(cilindro(P, [0, 1.0, 0], 0.012, 1.0), sfera(P, [0, 2.03, 0], 0.03), 0.01)
    d = smin(d, cilindro(P, [0, 0.02, 0], 0.08, 0.02), 0.02)
    x = P[:, 0]; z = 0.04 * np.sin(x * 9) * np.clip(x / 0.6, 0, 1)
    tel = np.maximum(np.maximum(np.abs(P[:, 2] - z) - 0.006, np.abs(P[:, 1] - 1.7) - 0.25), np.abs(x - 0.33) - 0.33)
    return smin(d, tel, 0.01)
fai('bandiera', bandiera, [-0.1, -0.01, -0.08], [0.7, 2.07, 0.08], 0.004, '#C8C0B0', 7000)

# ================================================================ il porto di New York (1884)
def nave2(P):
    """il piroscafo transatlantico: scafo col cassero, oblò, parapetti, due ciminiere, due alberi (lungo z, prua a +z; lungo 7 m)"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    larg = 0.62 * np.sqrt(np.clip(1 - (z / 3.6) ** 6, 0, 1)) * (1 - 0.25 * np.clip((z - 1.5) / 2, 0, 1))
    larg = larg * (0.75 + 0.25 * np.clip((y + 0.3) / 0.9, 0, 1))
    d = np.maximum(np.abs(x) - larg, np.abs(y - 0.3) - 0.62)
    d = np.maximum(d, np.abs(z) - 3.6)
    d = smin(d, scatola(P, [0, 1.12, -0.6], [0.42, 0.2, 1.6], 0.03), 0.02)           # la tuga
    for zz in (-1.3, 0.2): d = smin(d, cono(P, [0, 1.9, zz], 0.2, 0.17, 0.6), 0.03)     # le ciminiere
    for zz in (-2.6, 2.2): d = smin(d, smin(cilindro(P, [0, 2.4, zz], 0.035, 1.6), capsula(P, [-0.6, 3.1, zz], [0.6, 3.1, zz], 0.02), 0.02), 0.02)
    for s in (-1, 1): d = smin(d, capsula(P, [s * 0.55, 0.98, -3.3], [s * 0.45, 0.98, 3.2], 0.012), 0.01)
    return d
fai('nave2', nave2, [-0.72, -0.35, -3.7], [0.72, 4.05, 3.7], 0.022, '#1E1E22', 16000)

def ponte_brooklyn(P):
    """il ponte di Brooklyn (sullo sfondo, lungo x, 36 m): due torri di pietra coi due archi gotici, l'impalcato, le funi principali"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    d = scatola(P, [0, 4.2, 0], [18, 0.25, 0.7], 0.05)
    for tx in (-8.5, 8.5):
        t = scatola(P, [tx, 6, 0], [1.1, 6, 0.9], 0.05)
        for s in (-1, 1): t = scava(t, smin(scatola(P, [tx, 7.2, s * 0.42], [0.36, 2.4, 1.2], 0.02), sfera(P, [tx, 9.6, s * 0.42], 0.36) * 0 + cilindro(P, [tx, 9.6, s * 0.42], 0.36, 1.2, 'z'), 0.01), 0.02)
        t = smin(t, scatola(P, [tx, 12.2, 0], [1.25, 0.25, 1.0], 0.05), 0.05)
        d = smin(d, t, 0.05)
    for s in (-1, 1):
        ax = np.abs(x); cy = np.where(ax < 8.5, 4.6 + 7.4 * (ax / 8.5) ** 2, 12.0 - 7.4 * np.clip((ax - 8.5) / 9.5, 0, 1))
        d = smin(d, np.hypot(y - cy, z - s * 0.6) - 0.12, 0.05)
    return d
fai('ponte_brooklyn', ponte_brooklyn, [-18.5, 3.6, -1.4], [18.5, 12.6, 1.4], 0.06, '#8A7E70', 14000)

# ================================================================ la strada del 1934 e il cielo
def auto30(P):
    """l'automobile degli anni '30: cofano lungo, cabina, parafanghi tondi, fari, predellino, ruote (lungo z, muso a +z)"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    d = scatola(P, [0, 0.38, 0.25], [0.36, 0.12, 0.85], 0.08)                         # il corpo basso
    d = smin(d, scatola(P, [0, 0.62, -0.25], [0.34, 0.17, 0.42], 0.08), 0.05)        # la cabina
    d = smin(d, scatola(P, [0, 0.47, 0.75], [0.26, 0.1, 0.42], 0.08), 0.04)          # il cofano
    for s in (-1, 1):
        for zz in (0.75, -0.55): d = smin(d, smax(toro(P, [s * 0.38, 0.24, zz], 0.2, 0.09, 'x'), -(y - 0.2), 0.02), 0.05)   # i parafanghi
        d = smin(d, scatola(P, [s * 0.44, 0.17, 0.1], [0.06, 0.015, 0.55], 0.01), 0.03)   # il predellino
        d = smin(d, sfera(P, [s * 0.22, 0.55, 1.15], 0.07), 0.03)                       # i fari
    d = smin(d, scatola(P, [0, 0.42, 1.2], [0.2, 0.12, 0.03], 0.02), 0.03)           # la calandra
    d = smin(d, cilindro(P, [0, 0.42, -0.98], 0.17, 0.05, 'z'), 0.04)                 # la ruota di scorta dietro
    for s in (-1, 1):
        for zz in (0.75, -0.55): d = smin(d, cilindro(P, [s * 0.38, 0.17, zz], 0.17, 0.06, 'x'), 0.01)   # le ruote
    return d
fai('auto30', auto30, [-0.55, -0.01, -1.1], [0.55, 0.82, 1.3], 0.008, '#1E2A24', 12000)

def biplano2(P):
    """il biplano: fusoliera affusolata, due ali coi montanti, coda col timone, carrello con le ruote, elica (muso a +z)"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    r = 0.17 * np.clip(1 - ((z - 0.3) / 1.6) ** 2, 0.05, 1)
    d = np.maximum(np.hypot(x, (y - 0.02) * 1.15) - r, np.abs(z + 0.2) - 1.35)
    for yy in (-0.15, 0.32): d = smin(d, scatola(P, [0, yy, 0.35], [1.35, 0.022, 0.24], 0.02), 0.02)
    for s in (-1, 1):
        for xx in (0.55, 1.15): d = smin(d, capsula(P, [s * xx, -0.15, 0.4], [s * xx, 0.32, 0.36], 0.014), 0.01)
    d = smin(d, scatola(P, [0, 0.05, -1.45], [0.45, 0.015, 0.14], 0.015), 0.02)        # il piano di coda
    d = smin(d, scatola(P, [0, 0.25, -1.48], [0.015, 0.2, 0.12], 0.015), 0.02)         # il timone
    for s in (-1, 1): d = smin(d, smin(capsula(P, [s * 0.05, -0.12, 0.55], [s * 0.28, -0.42, 0.6], 0.014), cilindro(P, [s * 0.3, -0.45, 0.6], 0.1, 0.03, 'x'), 0.01), 0.01)
    d = smin(d, cilindro(P, [0, 0.0, 1.16], 0.05, 0.05, 'z'), 0.02)
    return smin(d, scatola(P, [0, 0.0, 1.22], [0.5, 0.04, 0.012], 0.015), 0.01)        # l'elica (ferma: nel film gira)
fai('biplano2', biplano2, [-1.42, -0.58, -1.65], [1.42, 0.5, 1.3], 0.012, '#6F6448', 12000)

# ---------------------------------------------------------------- il piroscafo in quattro pezzi (ognuno una superficie sola, colori diversi)
def larg_scafo(y, z):
    l = 0.62 * np.sqrt(np.clip(1 - (z / 3.6) ** 6, 0, 1)) * (1 - 0.25 * np.clip((z - 1.5) / 2, 0, 1))
    return l * (0.75 + 0.25 * np.clip((y + 0.3) / 0.9, 0, 1))
def nave2_scafo(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; l = larg_scafo(y, z)
    d = np.maximum(np.maximum(np.abs(x) - l, np.abs(y - 0.3) - 0.62), np.abs(z) - 3.6)
    d = scava(d, np.maximum(np.maximum(np.abs(x) - (l - 0.04), y - 1.2), -(y - 0.9)), 0.01)        # il ponte un po' incassato dietro le murate
    for s in (-1, 1): d = smin(d, capsula(P, [s * 0.5, 1.0, -3.2], [s * 0.5, 1.0, 2.6], 0.012), 0.01)   # i corrimano
    return d
fai('nave2_scafo', nave2_scafo, [-0.72, -0.35, -3.7], [0.72, 1.06, 3.7], 0.016, '#1C1C20', 14000)
def nave2_tuga(P):
    d = scatola(P, [0, 1.12, -0.6], [0.42, 0.22, 1.6], 0.03)
    d = smin(d, scatola(P, [0, 1.45, 0.75], [0.5, 0.12, 0.3], 0.03), 0.02)           # la plancia
    for k in range(14): d = scava(d, scatola(P, [0.43, 1.15, -2.0 + k * 0.2], [0.02, 0.06, 0.05], 0.01), 0.004)
    for k in range(14): d = scava(d, scatola(P, [-0.43, 1.15, -2.0 + k * 0.2], [0.02, 0.06, 0.05], 0.01), 0.004)
    return d
fai('nave2_tuga', nave2_tuga, [-0.56, 0.86, -2.26], [0.56, 1.6, 1.1], 0.012, '#E8E2D2', 9000)
def nave2_ciminiere(P):
    d = scatola(P, [0, 1.33, -0.55], [0.12, 0.02, 0.8], 0.01)                       # la base che le unisce (nascosta sulla tuga)
    for zz in (-1.3, 0.2): d = smin(d, smin(cono(P, [0, 1.9, zz], 0.2, 0.17, 0.6), toro(P, [0, 2.48, zz], 0.17, 0.025), 0.01), 0.02)
    return d
fai('nave2_ciminiere', nave2_ciminiere, [-0.25, 1.28, -1.55], [0.25, 2.55, 0.45], 0.01, '#C8A66A', 8000)
def nave2_alberi(P):
    d = None
    for zz in (-2.6, 2.2):
        m = smin(cono(P, [0, 2.45, zz], 0.045, 0.028, 1.55), capsula(P, [-0.6, 3.1, zz], [0.6, 3.1, zz], 0.022), 0.02)
        for s in (-1, 1): m = smin(m, capsula(P, [0, 3.9, zz], [s * 0.5, 1.0, zz - 0.3], 0.014), 0.01)   # le sartie
        d = m if d is None else smin(d, m, 0.02)
    return smin(d, capsula(P, [0, 3.95, -2.6], [0, 3.95, 2.2], 0.016), 0.02)                            # lo straglio tra le due cime
fai('nave2_alberi', nave2_alberi, [-0.66, 0.85, -2.95], [0.66, 4.05, 2.3], 0.014, '#6A4A2A', 9000)

def cesto(P):
    """il cesto di vimini col fieno dove dorme la colomba (sul davanzale)"""
    d = smax(ellissoide(P, [0, 0.06, 0], [0.16, 0.09, 0.12]), -(P[:, 1] - 0.0), 0.01)
    d = scava(d, ellissoide(P, [0, 0.1, 0], [0.13, 0.07, 0.09]), 0.01)
    d = d + 0.003 * np.sin(P[:, 1] * 160) * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 30)
    return smin(d, ellissoide(P, [0, 0.07, 0], [0.12, 0.03, 0.08]) + 0.004 * np.sin(P[:, 0] * 220 + P[:, 2] * 170), 0.01)
fai('cesto', cesto, [-0.19, -0.01, -0.15], [0.19, 0.16, 0.15], 0.0025, '#A8844E', 6000)
def attaccapanni(P):
    """l'attaccapanni con la bombetta e il bastone di Tesla"""
    d = smin(cilindro(P, [0, 0.8, 0], 0.014, 0.8), cilindro(P, [0, 0.015, 0], 0.16, 0.015), 0.03)
    for a in range(4):
        an = a * np.pi / 2 + 0.4; d = smin(d, tubo(P, [[0, 1.48, 0], [np.cos(an) * 0.1, 1.55, np.sin(an) * 0.1], [np.cos(an) * 0.13, 1.6, np.sin(an) * 0.13]], 0.008), 0.01)
    cap = smin(ellissoide(P, [0.1, 1.66, 0.04], [0.075, 0.06, 0.085]), ellissoide(P, [0.1, 1.62, 0.04], [0.12, 0.012, 0.13]), 0.01)   # la bombetta
    d = smin(d, cap, 0.01)
    return smin(d, tubo(P, [[0.04, 1.45, -0.12], [0.06, 0.05, -0.16]], 0.009), 0.01)                          # il bastone appoggiato
fai('attaccapanni', attaccapanni, [-0.2, -0.01, -0.2], [0.24, 1.75, 0.2], 0.004, '#3A2416', 7000)

nome_j = os.path.join(OUT, 'pezzi.json')
vecchio = json.load(open(nome_j)) if os.path.exists(nome_j) else dict(pezzi={})
vecchio['pezzi'].update(PZ.PEZZI); json.dump(vecchio, open(nome_j, 'w'), indent=1)
print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)
