# oggetti_gue.py [solo,questi]: i modelli dei set del video «E se fossi nato come Guè Pequeno?» (4/12). Stesse regole dei modelli di
# Tesla (vite-tesla/modelli/oggetti_tesla2.py): ogni modello è UNA superficie sola (forme di distanza unite con raccordi morbidi,
# estratta e lisciata), misure in metri a misura dei pupazzetti (un adulto è alto circa 1 m, una scrivania 0,43, un'auto lunga 2,8).
# Il colore e i materiali li dà il film: qui conta la forma. I pezzi finiscono in modelli/dati.
import sys, os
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
def tubo(P, pts, r):
    d = None
    for a, b in zip(pts[:-1], pts[1:]):
        c = capsula(P, a, b, r); d = c if d is None else smin(d, c, r * 0.8)
    return d
def scava(f, g, k=0.004): return smax(f, -g, k)
def ruota_x(P, ang, c=(0, 0, 0)):
    c = np.asarray(c, float); Q = P - c; co, si = np.cos(ang), np.sin(ang); R = Q.copy()
    R[:, 1] = co * Q[:, 1] - si * Q[:, 2]; R[:, 2] = si * Q[:, 1] + co * Q[:, 2]; return R + c

# ================================================================ musica: microfoni, casse, campionatore, giradischi, stereo
def microfono_asta(P):
    """l'asta del microfono da palco: base tonda, palo, il microfono in cima inclinato verso chi canta (+z); alto 0,86"""
    d = cilindro(P, [0, 0.008, 0], 0.085, 0.008)
    d = smin(d, cilindro(P, [0, 0.42, 0], 0.007, 0.41), 0.01)
    d = smin(d, sfera(P, [0, 0.83, 0], 0.012), 0.006)                                           # il morsetto
    d = smin(d, capsula(P, [0, 0.83, 0.0], [0, 0.855, 0.07], 0.011, 0.014), 0.006)             # il corpo del microfono
    return smin(d, sfera(P, [0, 0.862, 0.085], 0.022), 0.006)                                  # la griglia
fai('microfono_asta', microfono_asta, [-0.1, -0.01, -0.1], [0.1, 0.9, 0.12], 0.0035, '#1E1E22', 8000)

def microfono(P):
    """il microfono a mano: impugnatura lunga 0,12 lungo +y, la griglia tonda in cima"""
    d = capsula(P, [0, 0, 0], [0, 0.1, 0], 0.011, 0.015)
    return smin(d, sfera(P, [0, 0.118, 0], 0.024), 0.006)
fai('microfono', microfono, [-0.03, -0.015, -0.03], [0.03, 0.15, 0.03], 0.0016, '#2A2A2E', 4000)

def cassa(P):
    """la cassa acustica (0,32 × 0,52 × 0,28): due coni e il tweeter davanti (+z), spigoli smussati"""
    d = scatola(P, [0, 0.26, 0], [0.16, 0.26, 0.14], 0.018)
    for y, r in ((0.15, 0.1), (0.36, 0.075)):
        d = scava(d, smax(sfera(P, [0, y, 0.14 + r * 1.6], r * 1.9), -(P[:, 2] - 0.06), 0.004), 0.008)   # il cono incavato
        d = smin(d, sfera(P, [0, y, 0.09], r * 0.32), 0.01)                                           # la cupola del cono
    d = scava(d, sfera(P, [0, 0.47, 0.16], 0.03), 0.004)
    return d
fai('cassa', cassa, [-0.18, -0.01, -0.16], [0.18, 0.54, 0.17], 0.004, '#1C1C1F', 9000)

def campionatore(P):
    """il campionatore (0,3 × 0,22): un cuneo basso coi 16 tasti di gomma, lo schermo incavato e le manopole"""
    d = scatola(P, [0, 0.02, 0], [0.15, 0.02, 0.11], 0.008)
    d = smin(d, scatola(P, [0, 0.035, -0.07], [0.15, 0.02, 0.04], 0.008), 0.01)
    for i in range(4):
        for j in range(4): d = smin(d, scatola(P, [-0.075 + i * 0.033, 0.044, 0.0 + j * 0.026 - 0.01], [0.013, 0.006, 0.01], 0.004), 0.002)
    d = scava(d, scatola(P, [0.06, 0.058, -0.07], [0.06, 0.005, 0.025], 0.003), 0.002)
    for i in range(3): d = smin(d, cilindro(P, [0.06 + (i - 1) * 0.03, 0.04, 0.05], 0.008, 0.012), 0.003)
    return d
fai('campionatore', campionatore, [-0.17, -0.01, -0.13], [0.17, 0.08, 0.13], 0.0022, '#2E3036', 9000)

def giradischi(P):
    """il giradischi (0,36 × 0,28): la base, il piatto col disco, il braccio"""
    d = scatola(P, [0, 0.03, 0], [0.18, 0.03, 0.14], 0.01)
    d = smin(d, cilindro(P, [-0.04, 0.068, 0], 0.115, 0.008), 0.004)
    d = smin(d, cilindro(P, [-0.04, 0.08, 0], 0.012, 0.01), 0.003)
    d = smin(d, cilindro(P, [0.14, 0.075, -0.08], 0.016, 0.015), 0.004)
    return smin(d, tubo(P, [[0.14, 0.09, -0.08], [0.13, 0.09, 0.02], [0.08, 0.085, 0.07]], 0.005), 0.004)
fai('giradischi', giradischi, [-0.2, -0.01, -0.16], [0.2, 0.12, 0.16], 0.0025, '#2A2A30', 9000)

def stereo(P):
    """lo stereo portatile anni '90 (0,46 × 0,24 × 0,11): due casse tonde davanti (+z), il vano della cassetta, il manico"""
    d = scatola(P, [0, 0.12, 0], [0.23, 0.1, 0.055], 0.03)
    for x in (-0.14, 0.14):
        d = scava(d, sfera(P, [x, 0.11, 0.12], 0.08), 0.006)
        d = smin(d, sfera(P, [x, 0.11, 0.035], 0.028), 0.01)
    d = scava(d, scatola(P, [0, 0.12, 0.06], [0.045, 0.035, 0.012], 0.004), 0.003)
    d = smin(d, tubo(P, [[-0.17, 0.2, 0], [-0.15, 0.29, 0], [0.15, 0.29, 0], [0.17, 0.2, 0]], 0.012), 0.01)
    for i in range(5): d = smin(d, scatola(P, [-0.06 + i * 0.03, 0.215, 0.03], [0.009, 0.008, 0.012], 0.003), 0.002)
    return d
fai('stereo', stereo, [-0.26, -0.01, -0.08], [0.26, 0.32, 0.1], 0.003, '#2A2B30', 9000)

def monitor_spia(P):
    """la spia da palco: un cuneo basso con la griglia verso chi canta (−z… il film la gira)"""
    q = P.copy(); q = ruota_x(q, -0.5, (0, 0.08, 0))
    d = scatola(q, [0, 0.08, 0], [0.22, 0.08, 0.16], 0.02)
    return smax(d, -P[:, 1], 0.004)
fai('monitor_spia', monitor_spia, [-0.25, -0.01, -0.25], [0.25, 0.26, 0.25], 0.004, '#18181B', 7000)

def faro(P):
    """il faro da palco (PAR): un barattolo nero con la forcella; la luce esce lungo −y (il film lo gira)"""
    d = cilindro(P, [0, -0.06, 0], 0.07, 0.09)
    d = scava(d, cilindro(P, [0, -0.16, 0], 0.058, 0.03), 0.004)
    d = smin(d, toro(P, [0, -0.145, 0], 0.07, 0.008), 0.004)
    d = smin(d, tubo(P, [[-0.085, -0.06, 0], [-0.085, 0.07, 0], [0.085, 0.07, 0], [0.085, -0.06, 0]], 0.008), 0.006)
    return smin(d, cilindro(P, [0, 0.1, 0], 0.012, 0.03), 0.004)
fai('faro', faro, [-0.1, -0.19, -0.09], [0.1, 0.14, 0.09], 0.003, '#151518', 7000)

def americana(P):
    """un pezzo di traliccio d'alluminio lungo 2 m (lungo x): quattro tubi e i traversi a zig-zag"""
    d = None
    for y in (-0.08, 0.08):
        for z in (-0.08, 0.08):
            c = capsula(P, [-1.0, y, z], [1.0, y, z], 0.012); d = c if d is None else np.minimum(d, c)
    for i in range(10):
        x0, x1 = -1.0 + i * 0.2, -1.0 + (i + 1) * 0.2
        for (y0, z0), (y1, z1) in (((-0.08, 0.08), (0.08, 0.08)), ((-0.08, -0.08), (0.08, -0.08)), ((0.08, -0.08), (0.08, 0.08)), ((-0.08, -0.08), (-0.08, 0.08))):
            a, b = ([x0, y0, z0], [x1, y1, z1]) if i % 2 == 0 else ([x0, y1, z1], [x1, y0, z0])
            d = np.minimum(d, capsula(P, a, b, 0.006))
    return d
fai('americana', americana, [-1.02, -0.1, -0.1], [1.02, 0.1, 0.1], 0.0045, '#B8BCC2', 12000, giri=2)

# ================================================================ casa e lavoro: televisore, macchina da scrivere, computer, divano
def tv_vecchia(P):
    """il televisore a tubo (0,46 × 0,38 × 0,38): lo schermo bombato incavato davanti (+z) a sinistra, le manopole a destra, le antenne"""
    d = scatola(P, [0, 0.19, 0], [0.23, 0.19, 0.17], 0.03)
    d = smin(d, scatola(P, [0, 0.19, -0.16], [0.17, 0.14, 0.08], 0.05), 0.03)                 # il retro del tubo
    d = scava(d, scatola(P, [-0.04, 0.2, 0.18], [0.155, 0.13, 0.03], 0.03), 0.01)
    d = smin(d, ellissoide(P, [-0.04, 0.2, 0.13], [0.15, 0.125, 0.03]), 0.01)                # il vetro bombato
    for y in (0.27, 0.2, 0.13): d = smin(d, cilindro(P, [0.17, y, 0.175], 0.016, 0.012, 'z'), 0.004)
    d = smin(d, sfera(P, [0, 0.385, -0.02], 0.03), 0.01)
    for s in (-1, 1): d = smin(d, capsula(P, [0, 0.39, -0.02], [s * 0.16, 0.62, -0.05], 0.004), 0.006)
    return d
fai('tv_vecchia', tv_vecchia, [-0.26, -0.01, -0.26], [0.26, 0.65, 0.22], 0.004, '#4A3424', 10000)

def macchina_scrivere(P):
    """la macchina da scrivere (0,3 × 0,24): il corpo a cuneo, quattro file di tasti tondi davanti (+z), il rullo col foglio dietro"""
    q = ruota_x(P, 0.35, (0, 0.04, 0.05))
    d = scatola(q, [0, 0.04, 0.0], [0.15, 0.04, 0.11], 0.02)
    for r in range(4):
        for i in range(10 - (r % 2)):
            d = smin(d, cilindro(P, [-0.12 + i * 0.026 + (r % 2) * 0.013, 0.05 + r * 0.016, 0.1 - r * 0.028], 0.009, 0.006), 0.003)
    d = smin(d, cilindro(P, [0, 0.11, -0.06], 0.025, 0.17, 'x'), 0.006)
    for s in (-1, 1): d = smin(d, cilindro(P, [s * 0.18, 0.11, -0.06], 0.018, 0.012, 'x'), 0.004)
    return d
fai('macchina_scrivere', macchina_scrivere, [-0.21, -0.01, -0.12], [0.21, 0.16, 0.14], 0.0025, '#2C3A34', 9000)

def foglio_macchina(P):
    """il foglio infilato nel rullo (curvo, sottile)"""
    return scatola(ruota_x(P, -0.25, (0, 0.13, -0.07)), [0, 0.2, -0.08], [0.105, 0.09, 0.002], 0.001)
fai('foglio_macchina', foglio_macchina, [-0.12, 0.09, -0.16], [0.12, 0.31, -0.02], 0.0025, '#F2EEE4', 4000, giri=2)

def monitor_crt(P):
    """il monitor del computer anni '90 (0,32 × 0,3 × 0,3) con lo schermo incavato davanti (+z) e il piede"""
    d = scatola(P, [0, 0.2, 0], [0.16, 0.15, 0.1], 0.02)
    d = smin(d, scatola(P, [0, 0.2, -0.12], [0.12, 0.11, 0.08], 0.04), 0.02)
    d = scava(d, scatola(P, [0, 0.21, 0.11], [0.125, 0.105, 0.02], 0.015), 0.006)
    return smin(d, scatola(P, [0, 0.025, 0], [0.09, 0.025, 0.08], 0.015), 0.02)
fai('monitor_crt', monitor_crt, [-0.18, -0.01, -0.22], [0.18, 0.37, 0.13], 0.0035, '#D6D0C0', 9000)

def tastiera(P):
    d = scatola(P, [0, 0.012, 0], [0.16, 0.012, 0.055], 0.006)
    for r in range(4):
        for i in range(13): d = smin(d, scatola(P, [-0.144 + i * 0.024, 0.026, -0.036 + r * 0.024], [0.009, 0.004, 0.009], 0.003), 0.002)
    return d
fai('tastiera', tastiera, [-0.17, -0.005, -0.07], [0.17, 0.04, 0.07], 0.0022, '#D6D0C0', 8000)

def divano(P):
    """il divano (1,3 × 0,55 × 0,6): seduta a 0,27, due cuscini, schienale e braccioli morbidi; davanti è +z"""
    d = scatola(P, [0, 0.12, 0], [0.65, 0.12, 0.3], 0.05)
    for x in (-0.3, 0.3): d = smin(d, scatola(P, [x, 0.22, 0.03], [0.29, 0.06, 0.25], 0.05), 0.02)
    d = smin(d, scatola(P, [0, 0.38, -0.23], [0.62, 0.17, 0.09], 0.07), 0.04)
    for s in (-1, 1): d = smin(d, scatola(P, [s * 0.6, 0.3, 0], [0.07, 0.12, 0.29], 0.06), 0.03)
    return smax(d, -P[:, 1] + 0.02, 0.01)
fai('divano', divano, [-0.7, -0.01, -0.34], [0.7, 0.58, 0.34], 0.007, '#5A3A2E', 9000)

def poltrona_tv(P):
    """la poltrona dello studio TV: un guscio tondo moderno, seduta a 0,27, davanti +z"""
    d = ellissoide(P, [0, 0.3, -0.02], [0.3, 0.3, 0.28])
    d = scava(d, ellissoide(P, [0, 0.42, 0.08], [0.24, 0.3, 0.26]), 0.03)
    d = smax(d, -(P[:, 1] - 0.08), 0.02)
    d = smax(d, P[:, 1] - 0.55, 0.03)
    d = smin(d, cilindro(P, [0, 0.04, -0.02], 0.08, 0.04), 0.02)
    d = smin(d, cilindro(P, [0, 0.008, -0.02], 0.2, 0.008), 0.01)
    return smin(d, scatola(P, [0, 0.24, 0.02], [0.22, 0.04, 0.2], 0.04), 0.03)
fai('poltrona_tv', poltrona_tv, [-0.33, -0.01, -0.33], [0.33, 0.6, 0.3], 0.005, '#D0CCC4', 9000)

def banco_scuola(P):
    """il banco di scuola: il piano 0,6 × 0,4 a 0,42, il ripiano sotto, le gambe di metallo"""
    d = scatola(P, [0, 0.415, 0], [0.3, 0.015, 0.2], 0.006)
    d = smin(d, scatola(P, [0, 0.33, -0.02], [0.27, 0.006, 0.16], 0.004), 0.004)
    for x in (-0.27, 0.27):
        for z in (-0.17, 0.17): d = smin(d, capsula(P, [x, 0, z], [x, 0.41, z], 0.012), 0.006)
        d = smin(d, capsula(P, [x, 0.06, -0.17], [x, 0.06, 0.17], 0.009), 0.006)
    return d
fai('banco_scuola', banco_scuola, [-0.32, -0.02, -0.22], [0.32, 0.44, 0.22], 0.004, '#C9A878', 9000)

def sedia_scuola(P):
    """la sedia di scuola: seduta a 0,26, schienale curvo (dietro, −z), gambe di metallo"""
    d = scatola(P, [0, 0.255, 0], [0.13, 0.012, 0.13], 0.008)
    d = smin(d, scatola(P, [0, 0.47, -0.135], [0.12, 0.06, 0.01], 0.008), 0.004)
    for x in (-0.115, 0.115):
        for z in (-0.115, 0.115): d = smin(d, capsula(P, [x, 0, z], [x, 0.25, z], 0.009), 0.004)
        d = smin(d, capsula(P, [x, 0.25, -0.12], [x, 0.44, -0.135], 0.008), 0.004)
    return d
fai('sedia_scuola', sedia_scuola, [-0.15, -0.02, -0.16], [0.15, 0.54, 0.15], 0.003, '#3A6A8C', 8000)

def canestro(P):
    """il canestro del cortile: il palo, il tabellone a 1,9, il ferro tondo davanti (+z) e la retina"""
    d = capsula(P, [0, 0, -0.35], [0, 2.0, -0.35], 0.04)
    d = smin(d, capsula(P, [0, 1.85, -0.35], [0, 1.95, -0.08], 0.03), 0.02)
    d = smin(d, scatola(P, [0, 2.0, -0.06], [0.36, 0.24, 0.02], 0.01), 0.02)
    d = smin(d, toro(P, [0, 1.84, 0.14], 0.13, 0.008), 0.01)
    d = smin(d, capsula(P, [0, 1.84, -0.04], [0, 1.84, 0.01], 0.01), 0.01)
    # la retina: un cono vuoto a maglie
    q = P - np.array([0, 1.84, 0.14]); r = np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2); y = -q[:, 1]
    rr = 0.13 - 0.05 * np.clip(y / 0.2, 0, 1); guscio = np.maximum(np.abs(r - rr) - 0.003, np.maximum(-y, y - 0.2))
    ang = np.arctan2(q[:, 2], q[:, 0]); maglie = np.maximum(np.abs(np.sin(ang * 8 + y * 22)) - 0.35, np.abs(np.sin(ang * 8 - y * 22)) - 0.35)
    return smin(d, np.maximum(guscio, maglie * 0.02), 0.004)
fai('canestro', canestro, [-0.4, -0.02, -0.42], [0.4, 2.28, 0.3], 0.007, '#2E5A8A', 12000)

def scaffale_metallo(P):
    """lo scaffale del magazzino (1,4 × 2,0 × 0,5): quattro montanti forati e quattro ripiani"""
    d = None
    for x in (-0.68, 0.68):
        for z in (-0.23, 0.23):
            c = scatola(P, [x, 1.0, z], [0.02, 1.0, 0.02], 0.004); d = c if d is None else np.minimum(d, c)
    for y in (0.08, 0.68, 1.28, 1.88): d = smin(d, scatola(P, [0, y, 0], [0.7, 0.018, 0.25], 0.004), 0.004)
    return d
fai('scaffale_metallo', scaffale_metallo, [-0.72, -0.02, -0.27], [0.72, 2.02, 0.27], 0.008, '#6A7480', 9000)

def culla_ospedale(P):
    """la culla dell'ospedale: la vaschetta trasparente (il film la fa di vetro) sul carrello di metallo con le ruote"""
    d = None
    for x in (-0.18, 0.18):
        for z in (-0.1, 0.1):
            c = capsula(P, [x, 0.04, z], [x * 0.9, 0.45, z * 0.9], 0.01); d = c if d is None else smin(d, c, 0.004)
            d = smin(d, sfera(P, [x, 0.03, z], 0.025), 0.006)
    d = smin(d, scatola(P, [0, 0.12, 0], [0.19, 0.008, 0.11], 0.004), 0.006)
    d = smin(d, scatola(P, [0, 0.46, 0], [0.18, 0.012, 0.1], 0.006), 0.006)
    return d
fai('culla_ospedale', culla_ospedale, [-0.22, -0.01, -0.14], [0.22, 0.5, 0.14], 0.003, '#C8CCD2', 8000)

def vaschetta(P):
    """la vaschetta della culla (guscio aperto in alto): 0,36 × 0,2, alta 0,16, sopra il carrello"""
    est = scatola(P, [0, 0.55, 0], [0.18, 0.08, 0.1], 0.04); inn = scatola(P, [0, 0.58, 0], [0.165, 0.08, 0.085], 0.035)
    return smax(est, -inn, 0.004)
fai('vaschetta', vaschetta, [-0.2, 0.45, -0.12], [0.2, 0.65, 0.12], 0.0035, '#E8F0F4', 6000)

def albero_natale(P):
    """l'abete di Natale della piazza (alto 3,6): cinque palchi di rami a cono, la punta, il tronco corto"""
    q = P.copy(); r = np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2); d = None
    for i, (y0, h, rb) in enumerate(((0.35, 1.1, 1.05), (0.95, 0.95, 0.85), (1.5, 0.85, 0.66), (2.0, 0.75, 0.48), (2.45, 0.7, 0.32))):
        y = q[:, 1] - y0; k = np.clip(y / h, 0, 1)
        frange = 0.04 * np.sin(np.arctan2(q[:, 2], q[:, 0]) * 14 + i)
        c = np.maximum(r - rb * (1 - k) - frange * (1 - k), np.maximum(-y, y - h)) * 0.8
        d = c if d is None else smin(d, c, 0.06)
    return smin(d, capsula(P, [0, 0, 0], [0, 0.45, 0], 0.12), 0.05)
fai('albero_natale', albero_natale, [-1.15, -0.02, -1.15], [1.15, 3.2, 1.15], 0.02, '#1F4A2E', 12000)

# ================================================================ la notte: l'auto sportiva gialla, l'insegna, il bancone
def _sportiva_corpo(P):
    z, y, x = P[:, 2], P[:, 1], P[:, 0]
    alto = np.interp(z, [-1.4, -1.2, -0.75, -0.3, -0.15, 0.45, 1.0, 1.4], [0.42, 0.5, 0.53, 0.72, 0.73, 0.52, 0.45, 0.31])   # il profilo di fianco
    larg = np.interp(z, [-1.4, -1.0, 0.8, 1.4], [0.55, 0.6, 0.6, 0.5])
    d = smax(smax(y - alto, 0.12 - y, 0.05), smax(np.abs(x) - larg, np.abs(z) - 1.4, 0.12), 0.08)
    abit = np.abs(x) - np.interp(y, [0.5, 0.74], [0.6, 0.38])                            # l'abitacolo si stringe in alto
    return smax(d, np.minimum(y - 0.53, abit), 0.05)
def sportiva(P):
    """un'auto sportiva qualunque (lunga 2,8, larga 1,2, alta 0,74), senza marchi: muso basso verso +z, abitacolo a goccia, le ruote"""
    x = P[:, 0]
    d = _sportiva_corpo(P)
    d = scava(d, scatola(P, [0, 0.47, 0.95], [0.26, 0.03, 0.07], 0.02), 0.02)                # la presa d'aria sul cofano
    for zz in (-0.9, 0.9):
        d = scava(d, np.maximum(cilindro(P, [0, 0.21, zz], 0.27, 0.7, 'x'), 0.42 - np.abs(x)), 0.02)   # i passaruota (solo ai lati)
        d = smin(d, cilindro(P, [0, 0.21, zz], 0.05, 0.55, 'x'), 0.01)                       # l'asse: tiene attaccate le ruote
        for s in (-1, 1):
            d = smin(d, cilindro(P, [s * 0.52, 0.21, zz], 0.21, 0.075, 'x'), 0.01)            # la ruota
            d = scava(d, cilindro(P, [s * 0.6, 0.21, zz], 0.13, 0.02, 'x'), 0.01)              # il cerchio incavato
    return d
fai('sportiva', sportiva, [-0.66, 0.0, -1.45], [0.66, 0.8, 1.45], 0.011, '#F2C230', 14000)

def sportiva_vetri(P):
    """i vetri dell'abitacolo: un guscio sottile appena fuori dalla carrozzeria, solo dove ci sono i finestrini"""
    y, z = P[:, 1], P[:, 2]
    guscio = np.abs(_sportiva_corpo(P) - 0.006) - 0.004
    zona = np.maximum.reduce([0.555 - y, z - 0.42, -0.72 - z, y - 0.72])
    return smax(guscio, zona, 0.01)
fai('sportiva_vetri', sportiva_vetri, [-0.66, 0.5, -0.8], [0.66, 0.78, 0.5], 0.006, '#1A2230', 9000, giri=3)

def bottiglia_tequila(P):
    """la bottiglia di tequila: corpo squadrato a spigoli morbidi, collo, tappo (alta 0,34)"""
    d = scatola(P, [0, 0.12, 0], [0.065, 0.12, 0.045], 0.03)
    d = smin(d, capsula(P, [0, 0.22, 0], [0, 0.3, 0], 0.017), 0.03)
    return smin(d, cilindro(P, [0, 0.32, 0], 0.024, 0.022), 0.006)
fai('bottiglia_tequila', bottiglia_tequila, [-0.08, -0.01, -0.06], [0.08, 0.35, 0.06], 0.0022, '#D8E4E0', 7000)

def bicchierino(P):
    est = cilindro(P, [0, 0.03, 0], 0.022, 0.03); return smax(est, -cilindro(P, [0, 0.04, 0], 0.017, 0.03), 0.002)
fai('bicchierino', bicchierino, [-0.03, -0.005, -0.03], [0.03, 0.065, 0.03], 0.0012, '#E8F0F0', 3000)

# ================================================================ il teatro e la folla
def sedile_teatro(P):
    """la poltroncina del teatro (larga 0,32): seduta a 0,27, schienale imbottito dietro (−z), braccioli"""
    d = scatola(P, [0, 0.25, 0.02], [0.14, 0.04, 0.13], 0.03)
    d = smin(d, scatola(P, [0, 0.46, -0.12], [0.14, 0.2, 0.04], 0.035), 0.02)
    for s in (-1, 1): d = smin(d, scatola(P, [s * 0.155, 0.22, 0.0], [0.015, 0.11, 0.15], 0.008), 0.01)
    return d
fai('sedile_teatro', sedile_teatro, [-0.19, -0.01, -0.18], [0.19, 0.68, 0.17], 0.005, '#9A1E24', 6000)

def omino(P, su):
    """una persona del pubblico, semplice e lontana (alta 0,95): busto largo in alto, collo, testa staccata, gambe; braccia giù o alzate"""
    d = ellissoide(P, [0, 0.5, 0], [0.12, 0.17, 0.08])
    d = smin(d, ellissoide(P, [0, 0.62, 0], [0.15, 0.06, 0.08]), 0.05)                         # le spalle
    d = smin(d, capsula(P, [0, 0.64, 0], [0, 0.76, 0], 0.035), 0.02)                            # il collo
    d = smin(d, sfera(P, [0, 0.85, 0], 0.1), 0.015)                                           # la testa
    for s in (-1, 1):
        d = smin(d, capsula(P, [s * 0.055, 0.0, 0], [s * 0.06, 0.4, 0], 0.042), 0.02)
        if su: d = smin(d, capsula(P, [s * 0.13, 0.63, 0], [s * 0.24, 1.0, 0.02], 0.032, 0.028), 0.02)
        else: d = smin(d, capsula(P, [s * 0.14, 0.62, 0], [s * 0.17, 0.34, 0.02], 0.032, 0.028), 0.02)
    return d
fai('omino_giu', lambda P: omino(P, False), [-0.22, -0.02, -0.14], [0.22, 1.0, 0.14], 0.007, '#808080', 1500, giri=4)
fai('omino_su', lambda P: omino(P, True), [-0.26, -0.02, -0.14], [0.26, 1.06, 0.14], 0.007, '#808080', 1500, giri=4)

# ================================================================ il cane (dogo argentino bianco), due passi
def dogo(P, fase):
    """il dogo argentino (al garrese 0,36, lungo 0,6 verso +z): corpo muscoloso, testa larga col muso, orecchie corte, la coda; fase ±1 = passo"""
    d = ellissoide(P, [0, 0.34, 0], [0.1, 0.11, 0.24])
    d = smin(d, ellissoide(P, [0, 0.37, 0.14], [0.11, 0.12, 0.13]), 0.05)                       # il petto
    d = smin(d, capsula(P, [0, 0.4, 0.2], [0, 0.47, 0.27], 0.065), 0.05)                       # il collo
    d = smin(d, ellissoide(P, [0, 0.5, 0.3], [0.075, 0.07, 0.075]), 0.03)                      # la testa
    d = smin(d, ellissoide(P, [0, 0.47, 0.38], [0.045, 0.04, 0.06]), 0.02)                     # il muso
    for s in (-1, 1): d = smin(d, ellissoide(P, [s * 0.055, 0.56, 0.28], [0.018, 0.03, 0.02]), 0.01)   # le orecchie
    d = smin(d, capsula(P, [0, 0.38, -0.22], [0, 0.3, -0.36], 0.018, 0.01), 0.02)              # la coda
    for zz, lato_avanti in ((0.13, True), (-0.15, False)):
        for s in (-1, 1):
            a = fase * s * (1 if lato_avanti else -1) * 0.09
            d = smin(d, capsula(P, [s * 0.06, 0.3, zz], [s * 0.06, 0.15, zz + a * 0.6], 0.032, 0.026), 0.02)
            d = smin(d, capsula(P, [s * 0.06, 0.15, zz + a * 0.6], [s * 0.06, 0.02, zz + a], 0.024, 0.02), 0.015)
            d = smin(d, ellissoide(P, [s * 0.06, 0.018, zz + a + 0.015], [0.025, 0.016, 0.032]), 0.01)
    return d
fai('dogo_A', lambda P: dogo(P, 1), [-0.14, -0.01, -0.4], [0.14, 0.62, 0.46], 0.004, '#F4F2EC', 9000)
fai('dogo_B', lambda P: dogo(P, -1), [-0.14, -0.01, -0.4], [0.14, 0.62, 0.46], 0.004, '#F4F2EC', 9000)

# l'indice dei pezzi: si aggiunge a quello che c'è (più processi in parallelo, uno dopo l'altro scrivono senza perdere niente)
import json, fcntl
nome_j = os.path.join(OUT, 'pezzi.json')
with open(os.path.join(OUT, '.blocco'), 'w') as bl:
    fcntl.flock(bl, fcntl.LOCK_EX)
    vecchio = json.load(open(nome_j)) if os.path.exists(nome_j) else dict(pezzi={})
    vecchio['pezzi'].update(PZ.PEZZI); json.dump(vecchio, open(nome_j, 'w'), indent=1)
print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)
