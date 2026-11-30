# oggetti2.py [cartella]: i modelli nuovi dell'episodio 2 del taxi. Come oggetti.py dell'episodio 1: ogni modello è UNA superficie sola
# (regola dei modelli del 25/11): forme di distanza unite con raccordi morbidi, superficie estratta coi marching cubes, lisciata e
# alleggerita. Misure in metri, a misura dei pupazzetti (alti 0,92 m): valigie, zaini e borsoni dei turisti, la barella, la radio
# dell'uomo enorme, le fascette sotto il sedile, la cuffia del chirurgo.
# Uscita: pezzi.json e un .bin per pezzo (pos f4×3, uv f4×2, idx u4×3). Il taxi e gli altri pezzi dell'episodio 1 restano in
# ../../taxi-ep1/modelli/dati (sets/modelli.js li legge tutti e due).
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-ep1', 'modelli'))
import pupazzi as PZ
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, estrai

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, 'dati')
os.makedirs(OUT, exist_ok=True)
PZ.OUT = OUT
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
def fai(nome, f, lo, hi, passo, colore, max_tri=8000, giri=6):
    if SOLO and nome not in SOLO: return
    v, t = estrai(f, lo, hi, passo, giri, max_tri); PZ.salva(nome, v, t, colore)

def toro(P, c, R, r, asse='z'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - R; return np.sqrt(d ** 2 + q[:, a] ** 2) - r
def cilindro(P, c, r, h, asse='y'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.stack([np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - r, np.abs(q[:, a]) - h], 1)
    return np.minimum(d.max(1), 0) + np.linalg.norm(np.maximum(d, 0), axis=1)

# ================================================================ la valigia rigida (in piedi sulle ruote): guscio con le costole, la maniglia, le ruote
def valigia(P):
    c = scatola(P, [0, 0.27, 0], [0.17, 0.22, 0.085], 0.035)
    for x in (-0.09, 0.0, 0.09): c = smin(c, scatola(P, [x, 0.27, 0.0], [0.012, 0.2, 0.091], 0.008), 0.01)   # le costole del guscio
    c = smin(c, scatola(P, [0, 0.27, 0], [0.175, 0.006, 0.092], 0.004), 0.006)                            # la cerniera in mezzo
    c = smin(c, toro(P, [0, 0.505, 0], 0.045, 0.011, 'z'), 0.012)                                        # la maniglia sopra
    for x in (-0.13, 0.13):
        for z in (-0.06, 0.06): c = smin(c, sfera(P, [x, 0.03, z], 0.022), 0.012)                      # le ruote
    return c
fai('valigia', valigia, [-0.22, -0.01, -0.13], [0.22, 0.58, 0.13], 0.006, '#3D6FB5')
# il borsone da viaggio, sdraiato: un cilindro morbido con le due maniglie e le cinghie
def borsone(P):
    c = capsula(P, [-0.2, 0.12, 0], [0.2, 0.12, 0], 0.12)
    c = smax(c, -(P[:, 1] - 0.015), 0.03)                                                                  # appoggiato: piatto sotto
    for x in (-0.08, 0.08): c = smin(c, toro(P, [x, 0.25, 0], 0.05, 0.01, 'x'), 0.012)
    for x in (-0.16, 0.16): c = smin(c, toro(P, [x, 0.12, 0], 0.124, 0.008, 'x'), 0.006)                  # le cinghie intorno
    return c
fai('borsone', borsone, [-0.36, -0.01, -0.16], [0.36, 0.32, 0.16], 0.006, '#2E5B3A')
# lo zaino in piedi: il corpo, la tasca davanti, il passante sopra, gli spallacci dietro
def zaino(P):
    c = ellissoide(P, [0, 0.2, 0], [0.13, 0.2, 0.08])
    c = smax(c, -(P[:, 1] - 0.012), 0.02)
    c = smin(c, ellissoide(P, [0, 0.13, 0.07], [0.1, 0.09, 0.045]), 0.02)                                 # la tasca davanti
    c = smin(c, toro(P, [0, 0.405, -0.01], 0.03, 0.008, 'z'), 0.01)                                       # il passante
    for x in (-0.065, 0.065): c = smin(c, capsula(P, [x, 0.34, -0.085], [x * 1.3, 0.06, -0.085], 0.014), 0.012)   # gli spallacci
    return c
fai('zaino', zaino, [-0.18, -0.01, -0.15], [0.18, 0.45, 0.15], 0.005, '#C8422E')

# ================================================================ la barella: il telaio coi piedi e le ruote, il materasso, il cuscino
def barella(P):
    m = scatola(P, [0, 0.52, 0], [0.24, 0.04, 0.62], 0.035)                                               # il materasso
    m = smin(m, scatola(P, [0, 0.575, -0.5], [0.16, 0.025, 0.09], 0.025), 0.02)                           # il cuscino
    t = scatola(P, [0, 0.46, 0], [0.26, 0.015, 0.66], 0.008)                                              # il piano del telaio
    for x in (-0.24, 0.24): t = smin(t, capsula(P, [x, 0.5, -0.66], [x, 0.5, 0.66], 0.014), 0.01)          # le sponde
    for x in (-0.2, 0.2):
        for z in (-0.55, 0.55):
            t = smin(t, capsula(P, [x, 0.46, z], [x, 0.06, z], 0.016), 0.012)                             # i piedi
            t = smin(t, sfera(P, [x, 0.035, z], 0.035), 0.01)                                             # le ruote
    for z in (-0.55, 0.55): t = smin(t, capsula(P, [-0.2, 0.15, z], [0.2, 0.15, z], 0.012), 0.01)          # le traverse
    return smin(m, t, 0.012)
fai('barella', barella, [-0.32, -0.01, -0.72], [0.32, 0.64, 0.72], 0.007, '#D9DEE2', 12000)

# ================================================================ la radio (ricetrasmittente) dell'uomo enorme, in mano o alla cintura
def radio(P):
    c = scatola(P, [0, 0.0, 0], [0.032, 0.06, 0.018], 0.012)
    c = smin(c, capsula(P, [0.016, 0.06, 0], [0.016, 0.135, 0], 0.006, 0.004), 0.006)                     # l'antenna
    c = smin(c, cilindro(P, [-0.014, 0.068, 0], 0.008, 0.008, 'y'), 0.004)                                # la manopola
    c = smax(c, -scatola(P, [0, -0.015, 0.02], [0.022, 0.028, 0.004], 0.003), 0.003)                       # la griglia dell'altoparlante
    return c
fai('radio', radio, [-0.05, -0.08, -0.03], [0.05, 0.15, 0.03], 0.0022, '#1E2024', 5000)

# ================================================================ le fascette sotto il sedile: tre sciolte (la striscia con la testa quadrata), sparpagliate,
# e due già chiuse ad anello con la coda che spunta dalla testa, larghe come un polso: la forma che tutti riconoscono al volo
def _dritta(P, p0, ang, L, r=0.0038):
    d = np.array([np.cos(ang), 0, np.sin(ang)]); p0 = np.asarray(p0, float)
    s = capsula(P, p0, p0 + d * L, r)
    return smin(s, sfera(P, p0 - d * 0.006, 0.0085), 0.003)                                                 # la testa (il lucchetto)
def _chiusa(P, c, n, u, R, coda, r=0.0038):
    c = np.asarray(c, float); n = np.asarray(n, float); n /= np.linalg.norm(n); u = np.asarray(u, float); u /= np.linalg.norm(u)
    q = P - c; h = q @ n; rad = q - np.outer(h, n)
    anello = np.sqrt((np.linalg.norm(rad, axis=1) - R) ** 2 + h ** 2) - r                                   # l'anello chiuso (normale n)
    testa = c + u * R
    anello = smin(anello, sfera(P, testa, 0.009), 0.003)
    return smin(anello, capsula(P, testa, testa + np.asarray(coda, float), r), 0.003)                        # la coda tirata, dritta
def fascette(P):
    # un mucchietto solo (una superficie: le sciolte si incrociano, le chiuse ci stanno appoggiate sopra)
    c = None
    for (cx, cz, ang, L) in ((0.09, -0.005, -0.18, 0.19), (0.1, 0.02, 0.35, 0.2), (0.11, -0.03, -0.6, 0.18)):      # le sciolte, incrociate
        d = np.array([np.cos(ang), 0, np.sin(ang)]); p0 = np.array([cx, 0.0042, cz]) - d * L / 2
        s = _dritta(P, p0, ang, L); c = s if c is None else smin(c, s, 0.005)   # raccordo morbido dove si incrociano
    c = smin(c, _chiusa(P, [0.12, 0.0042, 0.068], [0, 1, 0], [0, 0, -1], 0.034, [-0.12, 0, 0]), 0.005)        # una chiusa, sdraiata (la testa sulla sciolta)
    nn = np.array([0, 0.64, -0.77]); nn /= np.linalg.norm(nn); giu = np.array([0, -0.767, -0.641])
    base = np.array([0.185, 0.0042, 0.02 + 0.365 * 0.085])                                                  # dove tocca la sciolta
    c = smin(c, _chiusa(P, base - giu * 0.034, nn, [1, 0, 0], 0.034, [0, 0.077, 0.064]), 0.005)              # una chiusa in piedi, la coda per aria
    return c
fai('fascette', fascette, [-0.03, -0.004, -0.095], [0.245, 0.12, 0.155], 0.0012, '#EDEDE6', 30000)

# ================================================================ la cuffia del chirurgo (sulla testa del pupazzo: centro [0, 0.8, 0], raggio 0.165)
def cuffia(P):
    c = np.array([0, 0.8, 0.0]); R = 0.165
    g = sfera(P, c + [0, 0.012, -0.004], R + 0.016)
    g = np.maximum(g, -(sfera(P, c, R + 0.004)))                                                           # un guscio sopra la testa
    q = P - c; taglio = (0.07 - q[:, 1]) - 0.05 * np.clip(-q[:, 2] / R, 0, 1)                             # davanti sopra le sopracciglia, dietro più giù
    g = smax(g, taglio, 0.01)
    g = smin(g, toro(P, c + [0, 0.07, 0], R + 0.004, 0.009, 'y'), 0.01)                                   # il bordo arrotolato
    return g
fai('cuffia', cuffia, [-0.21, 0.55, -0.21], [0.21, 1.0, 0.21], 0.0026, '#7DB8A8', 7000)

json.dump(dict(pezzi=PZ.PEZZI, nota="modelli nuovi dell'episodio 2 del taxi: ogni pezzo una superficie sola"),
          open(os.path.join(OUT, 'pezzi.json' if not SOLO else 'pezzi_parziale.json'), 'w'), indent=1)
print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)
