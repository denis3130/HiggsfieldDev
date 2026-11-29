# oggetti.py [cartella]: i modelli dei set dell'episodio 1 del taxi, nello stile del video B. Ogni modello è UNA superficie sola
# (regola dei modelli del 25/11): forme di distanza unite con raccordi morbidi, superficie estratta coi marching cubes, lisciata e
# alleggerita (gli stessi attrezzi dei pupazzi: ../../taxi-scheda/personaggi/pupazzi.py).
# Il taxi: muso verso +z, tetto in su (+y), il lato del guidatore è +x (in Italia si guida a sinistra: guardando avanti la sinistra
# è +x). Misure in metri, a misura dei pupazzetti (alti 0,92 m, l'uomo enorme 1,4 m): il taxi è un cab squadrato alto 1,45 m.
# Uscita: pezzi.json e un .bin per pezzo (pos f4×3, uv f4×2, idx u4×3), come i pupazzi.
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
import pupazzi as PZ
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, estrai

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, 'dati')
os.makedirs(OUT, exist_ok=True)
PZ.OUT = OUT
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
def fai(nome, f, lo, hi, passo, colore, max_tri=12000, giri=6, uv=None):
    if SOLO and nome not in SOLO: return
    v, t = estrai(f, lo, hi, passo, giri, max_tri); PZ.salva(nome, v, t, colore, uv(v) if uv else None)

def ruota(P, c, asse, ang):
    """P ruotato di -ang intorno all'asse (x|y|z) passante per c: per inclinare una forma di ang"""
    q = P - np.asarray(c, float); a = -ang; ca, sa = np.cos(a), np.sin(a); out = q.copy()
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[asse]
    out[:, i] = ca * q[:, i] - sa * q[:, j]; out[:, j] = sa * q[:, i] + ca * q[:, j]
    return out + np.asarray(c, float)
def toro(P, c, R, r, asse='z'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - R; return np.sqrt(d ** 2 + q[:, a] ** 2) - r
def cilindro(P, c, r, h, asse='y'):
    q = P - np.asarray(c, float); a = {'x': 0, 'y': 1, 'z': 2}[asse]; rest = [k for k in range(3) if k != a]
    d = np.stack([np.sqrt(q[:, rest[0]] ** 2 + q[:, rest[1]] ** 2) - r, np.abs(q[:, a]) - h], 1)
    return np.minimum(d.max(1), 0) + np.linalg.norm(np.maximum(d, 0), axis=1)

# ================================================================ il taxi
PAV, CINT, TETTO = 0.215, 0.80, 1.45          # pavimento dentro, linea dei finestrini, tetto
def taxi_pieno(P):
    basso = scatola(P, [0, 0.49, 0.0], [0.75, 0.31, 1.5], 0.15)
    cab = scatola(P, [0, 1.1, -0.2], [0.72, 0.35, 1.2], 0.17)
    n = np.array([0, 0.4, 0.65]); n /= np.linalg.norm(n)
    cab = smax(cab, (P - [0, 0.8, 0.98]) @ n, 0.06)                  # il parabrezza inclinato
    corpo = smin(basso, cab, 0.07)
    for z in (-1.0, 1.0):                                              # i passaruota
        arco = np.maximum(np.sqrt((P[:, 1] - 0.27) ** 2 + (P[:, 2] - z) ** 2) - 0.33, 0.5 - np.abs(P[:, 0]))
        corpo = smax(corpo, -arco, 0.03)
    return corpo
def taxi_scocca(P):
    corpo = taxi_pieno(P)
    guscio = np.maximum(corpo, -(corpo + 0.035))
    buchi = [scatola(P, [0, 1.11, 0.9], [0.6, 0.26, 0.55], 0.05),                    # parabrezza
             scatola(P, [0, 1.11, -1.45], [0.58, 0.25, 0.14], 0.05)]                  # lunotto
    for zc, hz in ((0.38, 0.25), (-0.3, 0.31), (-1.03, 0.2)):                         # finestrini: anteriori, posteriori, piccoli dietro
        buchi.append(scatola(P, [0, 1.1, zc], [1.0, 0.255, hz], 0.05))
    b = buchi[0]
    for x in buchi[1:]: b = np.minimum(b, x)
    guscio = smax(guscio, -b, 0.012)
    # le maniglie delle portiere (fuori) e gli specchietti
    for s in (-1, 1):
        for zc in (0.08, -0.62): guscio = smin(guscio, capsula(P, [s * 0.755, 0.72, zc - 0.07], [s * 0.755, 0.72, zc + 0.07], 0.016), 0.01)
        guscio = smin(guscio, ellissoide(P, [s * 0.86, 0.9, 0.66], [0.09, 0.055, 0.04]), 0.03)
        guscio = smin(guscio, capsula(P, [s * 0.72, 0.86, 0.66], [s * 0.82, 0.89, 0.66], 0.018), 0.02)
    return guscio
# le portiere: la scocca si divide in carrozzeria e quattro portiere (con 1,4 cm di fessura: si vede la linea della portiera)
PORTE = {'AS': (1, 0.375, 0.335), 'AD': (-1, 0.375, 0.335), 'PS': (1, -0.38, 0.35), 'PD': (-1, -0.38, 0.35)}   # lato (+1 = +x), z centro, mezza lunghezza
FESSURA = 0.014
def zona_porta(P, lato, zc, hz): return scatola(P, [lato * 0.95, 0.78, zc], [0.4, 0.58, hz], 0.01)
def carrozzeria(P):
    g = taxi_scocca(P)
    for lato, zc, hz in PORTE.values(): g = np.maximum(g, -(zona_porta(P, lato, zc, hz) - FESSURA / 2))
    return g
fai('taxi_scocca', carrozzeria, [-0.98, 0.1, -1.6], [0.98, 1.52, 1.6], 0.011, '#ECEBE4', 24000, 4)
for nome, (lato, zc, hz) in PORTE.items():
    fp = (lambda lato, zc, hz: lambda P: np.maximum(taxi_scocca(P), zona_porta(P, lato, zc, hz) + FESSURA / 2))(lato, zc, hz)
    x0, x1 = (0.5, 0.98) if lato > 0 else (-0.98, -0.5)
    fai('taxi_porta' + nome, fp, [x0, 0.15, zc - hz - 0.05], [x1, 1.45, zc + hz + 0.05], 0.009, '#ECEBE4', 5000, 4)

def paraurti(P):
    out = None
    for z in (-1.52, 1.52):
        b = scatola(P, [0, 0.34, z], [0.74, 0.06, 0.06], 0.05); out = b if out is None else np.minimum(out, b)
    return out
fai('taxi_paraurti', paraurti, [-0.85, 0.2, -1.65], [0.85, 0.48, 1.65], 0.01, '#3A3B40', 4000)

def sedili(P):
    # il divano dietro: base fino al pavimento, cuscino, schienale inclinato
    base = scatola(P, [0, 0.36, -0.62], [0.68, 0.14, 0.24], 0.04)
    cusc = scatola(P, [0, 0.45, -0.6], [0.68, 0.055, 0.26], 0.05)
    Q = ruota(P, [0, 0.49, -0.86], 'x', -0.13)
    schien = scatola(Q, [0, 0.82, -0.9], [0.68, 0.32, 0.075], 0.07)
    out = smin(smin(base, cusc, 0.03), schien, 0.05)
    # i due sedili davanti
    for x in (-0.36, 0.36):
        b = scatola(P, [x, 0.33, 0.3], [0.25, 0.12, 0.2], 0.04)
        c = scatola(P, [x, 0.45, 0.3], [0.27, 0.055, 0.23], 0.05)
        Q = ruota(P, [x, 0.49, 0.06], 'x', -0.16)
        s_ = scatola(Q, [x, 0.84, 0.03], [0.27, 0.33, 0.07], 0.07)
        pog = scatola(Q, [x, 1.27, 0.03], [0.17, 0.08, 0.06], 0.05)
        aste = np.minimum(capsula(Q, [x - 0.08, 1.12, 0.03], [x - 0.08, 1.22, 0.03], 0.012), capsula(Q, [x + 0.08, 1.12, 0.03], [x + 0.08, 1.22, 0.03], 0.012))
        sedile = smin(smin(smin(b, c, 0.03), s_, 0.05), np.minimum(pog, aste), 0.012)
        out = np.minimum(out, sedile)
    return out
fai('taxi_sedili', sedili, [-0.8, 0.2, -1.1], [0.8, 1.42, 0.62], 0.01, '#2B2A30', 16000)

def cruscotto(P):
    d = scatola(P, [0, 0.74, 0.93], [0.71, 0.11, 0.16], 0.06)
    d = smin(d, scatola(P, [0, 0.66, 0.74], [0.68, 0.05, 0.08], 0.04), 0.04)           # il bordo verso chi guida
    d = smin(d, ellissoide(P, [0.36, 0.84, 0.84], [0.2, 0.07, 0.1]), 0.04)             # la palpebra del quadro
    d = smin(d, scatola(P, [0, 0.45, 0.72], [0.12, 0.24, 0.16], 0.05), 0.05)           # il tunnel in mezzo
    return d
fai('taxi_cruscotto', cruscotto, [-0.8, 0.2, 0.5], [0.8, 0.95, 1.12], 0.01, '#1D1D22', 9000)

def volante(P):
    c = np.array([0.36, 0.79, 0.64]); Q = ruota(P, c, 'x', 0.45)                      # il piano del volante guarda chi guida (indietro e su)
    r = toro(Q, c, 0.15, 0.019, 'z')
    for a in (0, 2.2, -2.2): r = smin(r, capsula(Q, c, c + [0.15 * np.sin(a), -0.15 * np.cos(a) if a == 0 else 0.15 * np.cos(a) * 0.3, 0], 0.014), 0.02)
    r = smin(r, cilindro(Q, c + [0, 0, 0.02], 0.045, 0.025, 'z'), 0.02)
    r = smin(r, capsula(P, c + [0, 0, 0.03], [0.36, 0.72, 0.86], 0.025), 0.03)        # il piantone verso il cruscotto
    return r
fai('taxi_volante', volante, [0.12, 0.52, 0.4], [0.6, 1.02, 0.95], 0.004, '#17171A', 6000)

# ================================================================ l'autoscontro (una vaschetta con il paraurti di gomma)
def autoscontro(P):
    v = scatola(P, [0, 0.3, 0], [0.42, 0.16, 0.62], 0.16)
    v = smax(v, -scatola(P, [0, 0.5, -0.12], [0.33, 0.2, 0.36], 0.12), 0.05)          # dentro, dove ci si siede
    v = smin(v, scatola(P, [0, 0.42, 0.38], [0.36, 0.05, 0.18], 0.05), 0.03)           # il cofano col volante sopra
    v = smin(v, capsula(P, [0, 0.47, 0.32], [0, 0.6, 0.22], 0.016), 0.02)               # il piantone
    v = smin(v, capsula(P, [0, 0.45, -0.56], [0, 1.6, -0.56], 0.02), 0.03)              # l'asta che va alla rete
    return v
fai('autoscontro', autoscontro, [-0.6, 0.05, -0.85], [0.6, 1.7, 0.85], 0.01, '#E23B3B', 10000)
def gomma(P):
    q = P - [0, 0.17, 0]
    d = np.maximum(np.abs(np.sqrt(np.maximum(np.abs(q[:, 0]) - 0.32, 0) ** 2 + np.maximum(np.abs(q[:, 2]) - 0.52, 0) ** 2) - 0.14) - 0.06, np.abs(q[:, 1]) - 0.06)
    return d - 0.02
fai('autoscontro_gomma', gomma, [-0.6, 0.0, -0.8], [0.6, 0.35, 0.8], 0.01, '#202024', 6000)
def volantino(P):
    c = np.array([0, 0.62, 0.2]); Q = ruota(P, c, 'x', 0.7)
    return smin(toro(Q, c, 0.07, 0.012, 'z'), capsula(Q, c - [0.07, 0, 0], c + [0.07, 0, 0], 0.008), 0.01)
fai('autoscontro_volante', volantino, [-0.15, 0.5, 0.05], [0.15, 0.75, 0.35], 0.004, '#15151A', 3000)

# ================================================================ la cabina della ruota panoramica (una navicella aperta)
def navicella(P):
    v = scatola(P, [0, 0.35, 0], [0.62, 0.3, 0.45], 0.12)
    v = smax(v, -scatola(P, [0, 0.62, 0], [0.55, 0.32, 0.38], 0.08), 0.03)             # aperta sopra
    v = smin(v, scatola(P, [0, 0.31, -0.22], [0.55, 0.05, 0.16], 0.04), 0.03)           # la panca
    for x in (-0.58, 0.58): v = smin(v, capsula(P, [x, 0.6, 0], [x, 1.55, 0], 0.022), 0.03)   # le aste del tettuccio
    v = smin(v, scatola(P, [0, 1.6, 0], [0.7, 0.04, 0.5], 0.04), 0.03)                  # il tettuccio
    v = smin(v, capsula(P, [0, 1.64, 0], [0, 1.95, 0], 0.035), 0.03)                    # l'aggancio alla ruota
    return v
fai('navicella', navicella, [-0.8, -0.05, -0.65], [0.8, 2.05, 0.65], 0.012, '#2F86C9', 12000)

# ================================================================ il punching ball (il cabinato col pallone)
def cabinato(P):
    c = scatola(P, [0, 0.95, 0], [0.42, 0.95, 0.32], 0.06)
    c = smax(c, -scatola(P, [0, 1.45, 0.3], [0.32, 0.2, 0.08], 0.03), 0.02)           # lo schermo incassato
    c = smin(c, scatola(P, [0, 1.98, 0.1], [0.46, 0.1, 0.42], 0.05), 0.03)             # il cappello in alto
    c = smin(c, scatola(P, [0, 0.95, 0.42], [0.06, 0.06, 0.14], 0.03), 0.03)           # il braccio del pallone
    return c
fai('cabinato', cabinato, [-0.6, -0.05, -0.5], [0.6, 2.15, 0.7], 0.01, '#2C2C3A', 8000)
def pallone(P):
    return smin(ellissoide(P, [0, 0.0, 0], [0.17, 0.22, 0.17]), capsula(P, [0, 0.18, 0], [0, 0.32, 0], 0.03), 0.03)
fai('pallone', pallone, [-0.25, -0.3, -0.25], [0.25, 0.4, 0.25], 0.006, '#C8322E', 5000)

# ================================================================ il fucile del tiro a segno
def fucile(P):
    canna = capsula(P, [0, 0, 0.05], [0, 0.0, 0.62], 0.013)
    corpo = scatola(P, [0, -0.005, -0.02], [0.022, 0.035, 0.12], 0.015)
    calcio = scatola(ruota(P, [0, -0.03, -0.22], 'x', 0.2), [0, -0.035, -0.26], [0.022, 0.05, 0.13], 0.02)
    grilletto = toro(P, [0, -0.05, -0.04], 0.018, 0.004, 'x')
    return smin(smin(smin(canna, corpo, 0.02), calcio, 0.03), grilletto, 0.006)
fai('fucile', fucile, [-0.06, -0.14, -0.45], [0.06, 0.08, 0.68], 0.004, '#5A3A22', 6000)

# ================================================================ la coperta sul letto del vecchio tassista (letto, materasso, cuscino e coperta: un pezzo)
def letto(P):
    b = scatola(P, [0, 0.22, 0], [0.42, 0.12, 0.62], 0.04)                             # il materasso
    b = smin(b, scatola(P, [0, 0.4, 0.42], [0.3, 0.06, 0.13], 0.06), 0.03)              # il cuscino
    cop = scatola(P, [0, 0.36, -0.2], [0.45, 0.05, 0.45], 0.05)                         # la coperta col corpo sotto
    cop = smin(cop, ellissoide(P, [0, 0.38, -0.08], [0.17, 0.09, 0.3]), 0.08)
    cop = smin(cop, ellissoide(P, [0, 0.36, -0.45], [0.16, 0.07, 0.18]), 0.06)
    return smin(b, cop, 0.04)
fai('letto', letto, [-0.55, 0.05, -0.75], [0.55, 0.55, 0.65], 0.008, '#7A4E7E', 9000)

# ================================================================ alberi, il limone in vaso, il lampione
def albero(P):
    t = capsula(P, [0, 0, 0], [0.03, 1.1, 0.02], 0.09, 0.06)
    rg = np.random.default_rng(7); ch = None
    for i in range(9):
        c = np.array([0, 1.75, 0]) + rg.normal(size=3) * [0.42, 0.28, 0.42]; r = 0.42 + 0.18 * rg.random()
        s_ = sfera(P, c, r); ch = s_ if ch is None else smin(ch, s_, 0.18)
    return ch                                                          # la chioma (il tronco è albero_tronco, marrone)
fai('albero', albero, [-1.3, -0.05, -1.3], [1.3, 2.9, 1.3], 0.02, '#2F5A3A', 7000)
def albero_tronco(P): return capsula(P, [0, -0.05, 0], [0.03, 1.25, 0.02], 0.09, 0.06)
fai('albero_tronco', albero_tronco, [-0.2, -0.1, -0.2], [0.25, 1.35, 0.25], 0.01, '#5A3B26', 2000)
def limone(P):
    vaso = smax(cilindro(P, [0, 0.17, 0], 0.17, 0.17, 'y') - 0.01, -cilindro(P, [0, 0.36, 0], 0.13, 0.05, 'y'), 0.01)
    vaso = smin(vaso, toro(P, [0, 0.34, 0], 0.17, 0.025, 'y'), 0.01)
    return vaso
fai('limone_vaso', limone, [-0.25, -0.02, -0.25], [0.25, 0.42, 0.25], 0.006, '#B5562E', 4000)
def limone_chioma(P):
    t = capsula(P, [0, 0.25, 0], [0.0, 0.75, 0.0], 0.03, 0.022)
    ch = None
    for c, r in [([0, 0.95, 0], 0.26), ([0.16, 0.85, 0.05], 0.18), ([-0.15, 0.88, -0.04], 0.19), ([0.02, 1.1, 0.1], 0.17), ([-0.05, 0.86, 0.15], 0.16)]:
        s_ = sfera(P, c, r); ch = s_ if ch is None else smin(ch, s_, 0.08)
    return smin(t, ch, 0.05)
fai('limone_chioma', limone_chioma, [-0.45, 0.2, -0.45], [0.45, 1.35, 0.45], 0.008, '#3E7A3A', 6000)
def lampione(P):
    palo = capsula(P, [0, 0, 0], [0, 3.1, 0], 0.045, 0.035)
    base = cilindro(P, [0, 0.1, 0], 0.08, 0.1, 'y') - 0.01
    braccio = capsula(P, [0, 3.05, 0], [0.0, 3.25, 0.25], 0.03)
    braccio = smin(braccio, capsula(P, [0.0, 3.25, 0.25], [0.0, 3.2, 0.7], 0.028), 0.04)
    testa = ellissoide(P, [0, 3.14, 0.74], [0.13, 0.06, 0.2])
    return smin(smin(smin(palo, base, 0.04), braccio, 0.05), testa, 0.04)
fai('lampione', lampione, [-0.25, -0.02, -0.25], [0.25, 3.35, 1.0], 0.012, '#2C3036', 5000)

json.dump(dict(pezzi=PZ.PEZZI, nota="modelli dei set dell'episodio 1 del taxi: ogni pezzo una superficie sola"),
          open(os.path.join(OUT, 'pezzi.json' if not SOLO else 'pezzi_parziale.json'), 'w'), indent=1)
print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)
