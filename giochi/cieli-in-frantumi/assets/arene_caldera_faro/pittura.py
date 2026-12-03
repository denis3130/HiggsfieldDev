#!/usr/bin/env python3
# Fondali dipinti di «Caldera di Brace» e «Faro della Tempesta» (js/arene_caldera_faro.js), arene originali di
# «Cieli in frantumi». Usa gli strumenti di assets/arene_voidrise2/dipingi.py (non modificato): rumore, sfocature,
# luce di bordo, archi e camera di base, rilievi visti dalla camera e «cotti» su un arco, nuvole dipinte.
# Tutto è deterministico (semi fissi): rifarlo dà gli stessi file.
#
# Uso:  python3 pittura.py [caldera|faro|tutte] [nomi delle texture di quell'arena; caldera: cielo fumi nube vulcano
#       lontane vicine terrazza crosta lava cascate fulmini; faro: cielo nubi scud costa molo granito spruzzo casa]
#       [--anteprima DIR] [--veloce]
#   --anteprima DIR: scrive in DIR la vista della camera di base ricostruita in Python (solo fondale).
#   --veloce: texture a metà risoluzione (per provare la composizione).
#
# Geometria (la stessa di js/arene_caldera_faro.js, tienila allineata): camera di base (0, 3.5, 14) che guarda
# (0, 2.5, 0), fov 40; archi col centro in (x 0, z 14); cielo u = yaw su 360°, v = elevazione tra -12° e 78°;
# fascia dei fumi/nuvole: si ripete ogni 120°, elevazione -2°…46°.
import math
import os
import sys

sys.dont_write_bytecode = True                      # niente __pycache__ nella cartella di dipingi.py
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', 'arene_voidrise2'))
import cv2                                            # noqa: E402
import numpy as np                                    # noqa: E402
from PIL import Image                                 # noqa: E402
import dipingi as D                                   # noqa: E402
from dipingi import (F, colore, ss, mix, tinta, sfoca, sfoca_x, rumore, creste, grana, tratti, bordi_luce,  # noqa: E402
                     normali, cuci_x, rampa, dipingi_nuvole, pennellata, cumulo, Campo, cresta, monte, Arco,
                     altezza_arco, rilievo_su_arco, griglia_cielo, griglia_nuvole, dir_mondo, yaw_el, base_camera,
                     raggio, proietta, campiona_cielo, componi_anteprima, CAM, NUV_EL, NUV_PERIODO, CIELO_EL)

D.QUI = QUI                                           # D.salva scrive nella cartella di queste arene
VELOCE = '--veloce' in sys.argv
LARGO = 1024 if VELOCE else 2048


def salva(nome, rgb, alfa=None, qualita=92):
    return D.salva(nome, rgb, alfa, qualita)


def salva_dati(nome, rgb, alfa, qualita=92):
    """come salva, ma l'alfa è un dato (le crepe accese), non una trasparenza: niente sbavatura dei colori e l'RGB
    resta esatto anche dove l'alfa è 0 (se no il codificatore lo butta e la texture viene a quadrettoni)."""
    arr = np.concatenate([np.clip(rgb, 0, 1), np.clip(alfa, 0, 1)[..., None]], -1)
    im = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), 'RGBA')
    pth = os.path.join(QUI, nome)
    im.save(pth, 'WEBP', quality=qualita, method=6, alpha_quality=100, exact=True)
    print(f'  {nome}: {im.size[0]}x{im.size[1]} {os.path.getsize(pth) / 1024:.0f} KB')
    return pth


def rumore_xy(X, Z, scala_m, seme):
    return D.rumore_xy(X, Z, scala_m, seme)


_RUM_LOC = {}


def rumore_loc(X, Z, scala_m, seme, ottave=3):
    """rumore liscio nel mondo vicino (±50 m), con la risoluzione adatta alla scala: serve per
    i dettagli fini della terrazza, che rumore_xy (0,8 m per pixel) non risolve. 16 pixel per cella: l'ottava più
    fine resta sopra il pixel, così ingrandita non fa quadretti."""
    key = (scala_m, seme, ottave)
    passo = scala_m / 16.0
    if key not in _RUM_LOC:
        n = int(math.ceil(100 / passo)) + 1
        _RUM_LOC[key] = rumore(n, n, 16, 700 + seme, ottave)
    g = _RUM_LOC[key]
    return cv2.remap(g, ((X + 50) / passo).astype(F), ((Z + 50) / passo).astype(F), cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REFLECT)


def voronoi(X, Z, cella, seme, jit=0.85):
    """Voronoi su una griglia di celle (lato 'cella' metri) con un punto a caso per cella: F1, F2 (metri) e un numero
    0…1 per la cella più vicina. X, Z in metri (griglie)."""
    rng = np.random.default_rng(seme)
    gx0, gz0 = int(math.floor(X.min() / cella)) - 2, int(math.floor(Z.min() / cella)) - 2
    nx, nz = int(math.ceil(X.max() / cella)) - gx0 + 3, int(math.ceil(Z.max() / cella)) - gz0 + 3
    px = (rng.random((nz, nx)) - 0.5) * jit + 0.5
    pz = (rng.random((nz, nx)) - 0.5) * jit + 0.5
    ident = rng.random((nz, nx)).astype(F)
    ci = np.floor(X / cella).astype(np.int32) - gx0
    cj = np.floor(Z / cella).astype(np.int32) - gz0
    f1 = np.full(X.shape, 1e9, F)
    f2 = np.full(X.shape, 1e9, F)
    idv = np.zeros(X.shape, F)
    cx1 = np.zeros(X.shape, F)
    cz1 = np.zeros(X.shape, F)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ii, jj = ci + di, cj + dj
            qx = (ii + gx0 + px[jj, ii]) * cella
            qz = (jj + gz0 + pz[jj, ii]) * cella
            d = np.sqrt((X - qx) ** 2 + (Z - qz) ** 2).astype(F)
            piu = d < f1
            f2 = np.where(piu, f1, np.minimum(f2, d))
            idv = np.where(piu, ident[jj, ii], idv)
            cx1 = np.where(piu, qx, cx1)
            cz1 = np.where(piu, qz, cz1)
            f1 = np.where(piu, d, f1)
    return f1, f2, idv, cx1, cz1


# =============================================================================================
# CALDERA DI BRACE — notte dentro la caldera: terrazza di lava raffreddata, lago di lava più in basso, pareti ad
# anello illuminate da sotto, due cascate di lava, in fondo il vulcano grande con la colonna e la nube di cenere.
# =============================================================================================
CA_LAGO = -2.0                      # quota del lago di lava
CA_VULC = (7.0, 5.4)                # yaw, elevazione della bocca del vulcano lontano (base della colonna)
CA_CASCATE = ((-27.0, 42.0), (29.0, 43.0))   # yaw e altezza sul lago delle due cascate di lava (pareti vicine)
CA_VICINE = dict(R=150, y0=-12, y1=84)
CA_LONTANE = dict(R=300, y0=-16, y1=104)
CA_VULCANO = dict(R=380, y0=-20, y1=96)
CA_NUBE = dict(yaw=(-100.0, 100.0), el=(6.0, 40.0))   # finestra della nube di cenere nel cielo
CA_TERRAZZA = (-40.0, 40.0, -22.0, 16.0)              # x0, x1, z0 (lontano, riga 0), z1 (vicino)


def ca_orizzonte(yaw):
    """colore della foschia rossa sopra il lago per ogni yaw (più calda verso il vulcano)."""
    dd = np.abs(((np.asarray(yaw, F) - CA_VULC[0] + 180) % 360) - 180)
    return rampa(dd, [(0, '#9a3424'), (25, '#7c2a28'), (60, '#5e2030'), (120, '#461a2e'), (180, '#3a162a')])


def ca_cielo_col(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#3e1424'), (-2, '#561c28'), (2, '#4a1a2c'), (6, '#3a1630'), (12, '#2c1230'),
                      (20, '#22102c'), (34, '#180c24'), (55, '#120a1c'), (78, '#0d0816')])
    c = mix(alto, ca_orizzonte(yaw), ss(12, -1, el) * 0.75)
    dy = ((yaw - CA_VULC[0] + 180) % 360) - 180
    c = mix(c, colore('#b4401e'), np.exp(-(dy / 14) ** 2 - (np.maximum(el - CA_VULC[1], 0) / 8) ** 2) * 0.4)
    return c


def ca_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = ca_cielo_col(Y, E)
    v = rumore(H, W, 96, 1301, 3, cella_y=10, ripeti=True)
    v2 = rumore(H, W, 40, 1302, 3, cella_y=6, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.12 + (v2 - 0.5)[..., None] * 0.05)
    return np.clip(c, 0, 1)


def ca_fumi(W=2048, H=512):
    """fascia dei fumi (si ripete ogni 120°): veli di fumo bassi sopra le pareti, accesi di rosso da sotto, e pochi
    sbuffi sottili più in alto; molto trasparenti (tra i fumi si vedono le stelle)."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([
            (10, 7.0, 30, 1.6, 0.0, 0.3, 0.8), (52, 9.5, 26, 1.3, -0.02, 0.0, 0.7), (92, 6.0, 34, 1.8, 0.01, -0.2, 0.75),
            (30, 13.0, 22, 1.0, -0.03, 0.3, 0.5), (75, 15.5, 26, 1.1, -0.02, 0.0, 0.45), (112, 12.0, 20, 0.9, 0.0, 0.2, 0.5),
            (40, 4.2, 18, 0.9, 0.0, 0.0, 0.6), (100, 3.6, 16, 0.8, 0.0, 0.0, 0.55), (64, 22.0, 30, 1.0, -0.04, 0.0, 0.3),
            (5, 26.0, 26, 0.9, -0.03, 0.0, 0.28)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=1310 + i) * f)
    n1 = rumore(H, W, 90, 1321, 4, cella_y=16, ripeti=True)
    n2 = rumore(H, W, 20, 1322, 3, cella_y=5, ripeti=True)
    dens = dens * (0.3 + 1.0 * ss(0.25, 0.75, n1)) * (0.75 + 0.4 * n2)
    dens = np.clip((dens - 0.06) * 1.2, 0, 1)
    dens = sfoca_x(dens, 2.5, ripeti=True)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 5), colore('#170e1a'), colore('#2a1826'), colore('#7a3026'), colore('#b2522e'),
                                       forza_luce=0.8, spessore_px=10, morbido=1.5)
    # più in basso (vicino al lago) i fumi sono più rossi
    rgb = mix(rgb, rgb * colore('#ff9a7a') * 1.2, ss(14, 2, E) * 0.45)
    rgb = rgb * grana(H, W, 1323, 0.03, ripeti=True)[..., None]
    alfa = ss(0.03, 0.8, dens) * 0.7 * ss(NUV_EL[0], NUV_EL[0] + 4, E) * ss(NUV_EL[1], NUV_EL[1] - 8, E)
    return rgb, alfa


def ca_nube(W=2048, H=512):
    """la nube di cenere a ombrello sopra il vulcano (finestra yaw -100…100, elevazione 6…40): ventre basso e
    gonfio, acceso d'arancio da sotto vicino alla colonna, viola scuro lontano; sfrangiata ai lati."""
    y0, y1 = CA_NUBE['yaw']
    e0, e1 = CA_NUBE['el']
    yaw = (y0 + (np.arange(W) + 0.5) / W * (y1 - y0)).astype(F)
    el = (e1 - (np.arange(H) + 0.5) / H * (e1 - e0)).astype(F)
    Y, E = np.meshgrid(yaw, el)
    dy = Y - CA_VULC[0]
    # ventre: bordo basso irregolare (rumore, non festoni); sale allontanandosi dalla colonna
    lobi = rumore(1, W, W / 18, 1331, 4)[0] - 0.5
    lobi2 = rumore(1, W, W / 60, 1332, 3)[0] - 0.5
    lat = np.abs(dy)
    base = 10.6 + 3.4 * (np.abs(yaw - CA_VULC[0]) / 70) ** 1.3 + lobi * 2.4 + lobi2 * 1.4
    base = base - 2.2 * np.exp(-((yaw - CA_VULC[0]) / 6) ** 2)          # sopra la colonna la nube scende a prenderla
    n0 = rumore(H, W, 60, 1330, 4, cella_y=24) - 0.5
    sotto = E - base[None, :] + n0 * 2.2
    dens = ss(-0.4, 2.6, sotto)
    # pochi rigonfiamenti appesi al ventre, di misure diverse e deformati dal rumore
    rng = np.random.default_rng(1333)
    for _ in range(18):
        yc = rng.uniform(-70, 80)
        b = float(np.interp(yc, yaw, base))
        rx, ry = rng.uniform(3, 9), rng.uniform(0.7, 1.5)
        q = 1 - ((Y - yc) / rx) ** 2 - ((E - b - ry * 0.2 + n0 * 1.5) / ry) ** 2
        dens = np.maximum(dens, np.clip(q, 0, 1) ** 0.5 * rng.uniform(0.6, 0.95))
    # lati sfrangiati, più rada lontano dalla colonna; in alto sfuma
    n1 = rumore(H, W, 120, 1334, 4, cella_y=50)
    n2 = rumore(H, W, 28, 1335, 3, cella_y=14)
    dens = dens * (0.55 + 0.6 * n1) * (0.8 + 0.3 * n2)
    dens = dens * ss(98, 55, lat + (n1 - 0.5) * 30) * ss(e1, e1 - 6, E)
    dens = np.clip(dens * 1.25 - 0.08, 0, 1)
    dens = sfoca(dens, 1.2)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 8), colore('#120a12'), colore('#1e121a'), colore('#4a1e22'), colore('#7a3226'),
                                       forza_luce=0.7, ripeti=False, spessore_px=14, morbido=2.0)
    # la luce dell'eruzione solo vicino alla colonna: il ventre lì è arancio, poi rosso cupo, poi viola scuro
    vic = np.exp(-(dy / 11) ** 2)
    med = np.exp(-(dy / 30) ** 2)
    sotto_luce = ss(4.0, 0.0, sotto) * ss(0.15, 0.6, dens)             # il ventre è acceso, la cima no
    rgb = mix(rgb, colore('#e2662c'), vic * sotto_luce * 0.75)
    rgb = mix(rgb, colore('#ffb064'), vic ** 3 * ss(2.0, 0.0, sotto) * ss(0.2, 0.6, dens) * 0.6)
    rgb = mix(rgb, colore('#6a2422'), med * (1 - vic) * sotto_luce * 0.55)
    rgb = mix(rgb, rgb * colore('#ff9a62') * 1.6, vic * acceso * 0.5)
    rgb = rgb * grana(H, W, 1336, 0.04)[..., None]
    alfa = ss(0.02, 0.5, dens)
    return rgb, alfa


def ca_campo_anello(campo, R0, Hfn, seme, w=30.0, dente=1.0):
    """parete ad anello attorno alla camera: per ogni direzione (yaw) il piede a distanza R0(yaw) e l'orlo alto
    Hfn(yaw) sopra il lago (dove Hfn < 0 la parete non c'è); parete quasi a picco con cenge, speroni e canaloni,
    falda di detriti al piede, orlo quasi piano."""
    X, Z = campo.X, campo.Z
    th = np.degrees(np.arctan2(X, -(Z - CAM[2])))
    r = np.hypot(X, Z - CAM[2])
    r0 = R0(th)
    Hh = Hfn(th)
    # speroni e canaloni: il piede si avvicina e si allontana (creste nel verso dello yaw)
    s1 = creste(rumore(1, 4096, 4096 / 70, seme, 3)[0])
    s2 = creste(rumore(1, 4096, 4096 / 190, seme + 1, 3)[0])
    u = ((th + 180) / 360 * 4095).astype(np.int32).clip(0, 4095)
    sper = (s1[u] * 0.65 + s2[u] * 0.35)
    r0 = r0 - sper * w * 0.5 * dente
    t = np.clip((r - r0) / (w * (0.75 + 0.5 * sper)), 0, 2.0)
    # profilo: falda di detriti in basso (fino al 14%), parete a picco, orlo arrotondato e poi piano
    prof = np.where(t < 0.16, (t / 0.16) ** 1.4 * 0.14,
                    0.14 + 0.86 * np.clip((t - 0.16) / 0.84, 0, 1) ** 0.6)
    # cenge: gradini orizzontali sulla parete
    cenge = 0.03 * np.sin(prof * 37 + sper * 3.0) + 0.015 * np.sin(prof * 83 + sper * 5.0)
    prof = np.clip(prof + cenge * ss(0.18, 0.4, prof) * ss(1.0, 0.85, prof), 0, 1.0)
    h = np.where(Hh > 0, CA_LAGO - 3 + (Hh + 3) * prof, CA_LAGO - 8)
    campo.h = np.maximum(campo.h, h.astype(F))
    return th, r


def ca_tono_pareti(m, yaw_px, vicine=True):
    """pareti della caldera: basalto viola-nero a strati, accese d'arancio dal lago (in basso e sulle facce rivolte
    al centro), cime scure contro il cielo con un filo di luce viola; foschia rossa bassa sopra il lago."""
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    x, z = m['x'], m['z']
    r = np.sqrt(x * x + (z - CAM[2]) ** 2) + 1e-3
    verso = np.stack([-x / r, np.zeros_like(r), -(z - CAM[2]) / r], -1)          # verso il centro (il lago)
    Ll = verso * 0.82 + np.array([0, -0.5, 0], F)
    Ll /= np.linalg.norm(Ll, axis=-1, keepdims=True)
    hh, ww = d.shape
    pa, pb = tratti(hh, ww, 75, 26, 2.5, 1341), tratti(hh, ww, -75, 26, 2.5, 1342)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * Ll, -1) + pen * 0.25
    alto = h - CA_LAGO
    # quanto arriva la luce del lago: forte in basso, si spegne presto salendo (in cima la roccia è quasi nera)
    giu = np.exp(-np.maximum(alto, 0) / (8.5 if vicine else 11.0))
    lago = np.clip(nl, 0, 1) * giu
    # cielo: le facce rivolte in su prendono un viola freddo
    cielo = ss(0.55, 0.95, n[..., 1])
    # strati di colate (bande orizzontali leggermente ondulate)
    ond = rumore(hh, ww, 90, 1343, 3) - 0.5
    fase = alto * (2 * math.pi / 5.2) + ond * 5.0 + pen * 1.5
    strato = 0.5 + 0.5 * np.sin(fase)
    strato2 = ss(0.82, 0.95, 0.5 + 0.5 * np.sin(alto * (2 * math.pi / 13.0) + ond * 3.0))
    base = mix(tinta(d, colore('#130c16')), tinta(d, colore('#1c131e')), strato * 0.45)
    base = mix(base, tinta(d, colore('#26161c')), strato2 * 0.4)
    # le facce verso il lago appena più chiare anche in alto (riflesso), quelle di lato più scure
    base = base * (0.8 + 0.35 * ss(-0.2, 0.7, nl))[..., None]
    c = mix(base, tinta(d, colore('#2e2640')), cielo * 0.5)
    # filo viola freddo sugli spigoli alti (il cielo da dietro)
    c = mix(c, tinta(d, colore('#4a3a66')), np.clip((1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 3 * ss(0.2, 0.7, n[..., 1]) * ss(12, 30, alto), 0, 1) * 0.5)
    calda1, calda2, calda3 = colore('#5a1a16'), colore('#b8401a'), colore('#ff8a38')
    c = mix(c, tinta(d, calda1), ss(0.03, 0.22, lago) * 0.8)
    c = mix(c, tinta(d, calda2), ss(0.2, 0.55, lago) * 0.85)
    c = mix(c, tinta(d, calda3), ss(0.55, 0.95, lago) * 0.8)
    # luce di taglio sui bordi rivolti al lago (filo arancio sugli speroni)
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.2
    c = mix(c, tinta(d, colore('#ff9a50')), np.clip(radente * ss(0.3, 0.7, nl) * giu * 1.8, 0, 1) * 0.55)
    c = c * (1 + pen[..., None] * 0.12)
    # foschia: rossa e calda in basso sopra il lago, viola-rossa con la distanza
    orizz = ca_orizzonte(yaw_px)
    nebbia_bassa = ss(7 if vicine else 10, -1.5, alto) * 0.5
    nebbia = 1 - np.exp(-np.maximum(d - (140 if vicine else 200), 0) / (520 if vicine else 380))
    c = mix(c, orizz, np.clip(nebbia * 0.75 + nebbia_bassa, 0, 0.9))
    return c


# ---- Le due cascate di lava sulle pareti vicine ----
# Canali che escono dalla gola nell'orlo, si allargano in pozze sui gradini di roccia, si dividono in lingue di
# larghezza diversa e finiscono a ventaglio nel lago. Coordinate dell'arco delle pareti vicine (R = 150): X metri lungo
# l'arco dal centro della cascata (verso gli yaw che crescono), Y quota sull'arco. La stessa forma va nella texture dei
# dati (caldera_cascate.webp: il JS ci fa scorrere la lava, con le croste) e nella parete dipinta (roccia accesa
# attorno, gradini con lo spigolo acceso e l'ombra sotto).
CA_CASC_X = 9.0                                     # mezza larghezza del riquadro di ogni cascata (m)
CA_CASC_Y = (-4.5, 39.5)                            # quote del riquadro
CA_CASC_TAU = 12.0                                  # secondi di viaggio che stanno in B = 1
CA_CASC_FORMA = (
    # sinistra (yaw -27): la lingua grande scende storta e si allarga in una pozza sul primo gradino; da lì trabocca
    # a destra (larga) e a sinistra (un filo che serpeggia); sul secondo gradino la lingua larga fa un'altra pozza e si
    # apre in un velo che scende a sinistra, più un rivolo a destra
    dict(rami=(((0.0, 39.2, 1.8), (-0.4, 36.0, 2.2), (0.2, 33.0, 2.6), (0.9, 30.6, 3.0), (0.4, 29.4, 4.2)),
               ((0.9, 28.9, 3.2), (1.6, 26.0, 2.5), (1.2, 23.0, 3.2), (1.8, 20.0, 2.3), (2.4, 17.4, 3.0), (1.8, 16.3, 4.4)),
               ((-1.4, 29.0, 1.5), (-2.4, 26.5, 0.9), (-2.1, 24.0, 1.2), (-3.0, 21.0, 0.8), (-3.6, 18.0, 1.1),
                (-3.8, 15.4, 1.4), (-4.6, 11.0, 0.9), (-5.0, 7.0, 1.3), (-5.6, 2.0, 2.2), (-6.2, -4.5, 3.0)),
               ((0.9, 15.6, 3.6), (-0.4, 12.8, 3.0), (-0.8, 9.6, 3.8), (-1.6, 6.4, 3.0), (-2.2, 3.2, 4.4), (-2.6, -4.5, 6.0)),
               ((3.4, 15.8, 1.5), (4.0, 12.0, 1.0), (4.4, 8.4, 1.4), (5.0, 4.0, 2.0), (5.6, -4.5, 3.0))),
         pozze=((0.4, 29.4, 5.4), (1.8, 16.3, 5.2)),
         gradini=((29.0, -5.0, 5.2), (15.6, -3.0, 6.4))),
    # destra (yaw 29): pozza larga sul primo gradino che trabocca in tre: un filo lungo a sinistra fino al lago, la
    # lingua di mezzo che fa un'altra pozza e scende in un velo largo, e un rivolo a destra da quella pozza
    dict(rami=(((0.0, 38.9, 2.2), (0.5, 35.5, 2.6), (0.2, 32.6, 3.0), (-0.6, 30.8, 3.4), (-0.8, 29.9, 4.6)),
               ((-2.8, 29.4, 1.8), (-3.6, 26.0, 1.3), (-3.2, 22.6, 1.6), (-4.0, 19.4, 1.2), (-4.4, 16.0, 1.6),
                (-5.0, 12.0, 1.2), (-5.4, 7.0, 1.8), (-6.0, 2.0, 2.6), (-6.4, -4.5, 3.2)),
               ((-0.2, 29.2, 3.2), (0.4, 26.0, 2.6), (0.0, 22.4, 3.4), (0.6, 19.0, 2.8), (1.0, 17.6, 3.4), (0.6, 16.7, 4.6)),
               ((0.2, 15.9, 4.2), (-0.4, 12.0, 4.8), (0.2, 8.0, 4.0), (-0.2, 4.0, 5.4), (-0.4, -4.5, 7.0)),
               ((2.9, 16.3, 1.2), (3.6, 12.6, 0.8), (4.2, 9.0, 1.0), (4.6, 4.0, 1.6), (5.0, -4.5, 2.4))),
         pozze=((-0.8, 29.9, 6.2), (0.6, 16.7, 5.6)),
         gradini=((30.4, -6.2, 4.6), (17.2, -3.8, 5.6))),
)


def ca_cascata_campi(k, X, Y):
    """campi della cascata k sui punti (X, Y) (metri dell'arco): copertura (0…1, bordo morbido), cuore (1 in mezzo
    alla lingua), pozza (1 sui gradini, dove la lava rallenta e si allarga), viaggio (secondi dalla cima: lento sulle
    pozze, svelto sui salti)."""
    f = CA_CASC_FORMA[k]
    X = np.asarray(X, F)
    Y = np.asarray(Y, F)
    sem = 1470 + 10 * k
    # le lingue non sono tubi: la larghezza cambia scendendo, il filo di mezzo serpeggia appena
    larg = 1 + 0.45 * (rumore_loc(X * 0.25, Y, 2.2, sem) - 0.5) + 0.2 * (rumore_loc(X * 0.25, Y, 0.8, sem + 1) - 0.5)
    Xs = X + 0.5 * (rumore_loc(X * 0.15, Y, 3.0, sem + 2) - 0.5)
    cov = np.zeros(X.shape, F)
    cuore = np.zeros(X.shape, F)
    for ramo in f['rami']:
        for (x0, y0, w0), (x1, y1, w1) in zip(ramo[:-1], ramo[1:]):
            dx, dy = x1 - x0, y1 - y0
            s = np.clip(((Xs - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy), 0, 1)
            d = np.hypot(Xs - (x0 + s * dx), Y - (y0 + s * dy))
            hw = 0.5 * (w0 + (w1 - w0) * s) * larg
            cov = np.maximum(cov, ss(hw + 0.22, hw - 0.22, d))
            cuore = np.maximum(cuore, np.clip(1 - d / hw, 0, 1))
    pozza = np.zeros(X.shape, F)
    for x0, y0, w in f['pozze']:
        e = np.hypot((Xs - x0) / (0.5 * w), (Y - y0) / 1.2) * (1 + 0.25 * (rumore_loc(X, Y, 0.9, sem + 3) - 0.5))
        p = ss(1.12, 0.82, e)
        pozza = np.maximum(pozza, p)
        cov = np.maximum(cov, p)
        cuore = np.maximum(cuore, 0.55 * ss(1.0, 0.2, e))
    # viaggio: tempo per arrivare alla quota Y (sui gradini la lava rallenta)
    ys = np.linspace(CA_CASC_Y[1], CA_CASC_Y[0], 2000)
    vel = np.full(ys.shape, 7.5)
    for x0, y0, w in f['pozze']:
        vel = vel - 6.2 * np.exp(-((ys - y0) / 1.3) ** 2)
    vel = np.maximum(vel, 1.1)
    tau = np.concatenate([[0.0], np.cumsum(np.diff(-ys) / (0.5 * (vel[1:] + vel[:-1]))) ])
    viaggio = np.interp(-Y, -ys, tau).astype(F)
    return np.clip(cov, 0, 1), np.clip(cuore, 0, 1), pozza, viaggio


def ca_cascate(W=256, H=512):
    """texture dei dati delle due cascate (una accanto all'altra): R copertura, G cuore, B viaggio / 12 s, A pozza.
    Senza perdite: sono numeri, non colori."""
    xs = ((np.arange(W) + 0.5) / W * 2 - 1) * CA_CASC_X
    ys = CA_CASC_Y[1] - (np.arange(H) + 0.5) / H * (CA_CASC_Y[1] - CA_CASC_Y[0])
    X, Y = np.meshgrid(xs.astype(F), ys.astype(F))
    pannelli = []
    for k in range(2):
        cov, cuore, pozza, viaggio = ca_cascata_campi(k, X, Y)
        pannelli.append(np.stack([cov, cuore, np.clip(viaggio / CA_CASC_TAU, 0, 1), 0.02 + 0.98 * pozza], -1))
    arr = np.concatenate(pannelli, 1)
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    pth = os.path.join(QUI, 'caldera_cascate.webp')
    im.save(pth, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    print(f'  caldera_cascate.webp: {im.size[0]}x{im.size[1]} {os.path.getsize(pth) / 1024:.0f} KB')


def ca_aggiungi_cascate(c, arco):
    """le cascate dipinte sulla parete (sotto la lava 3D che scorre): il canale rovente, la roccia accesa d'arancio
    attorno, i gradini di roccia (spigolo acceso dalle pozze, ombra sotto) e il bagliore alla base."""
    for k, (th0, _) in enumerate(CA_CASCATE):
        cols = np.nonzero(np.abs(arco.th - th0) < 7.5)[0]
        sl = slice(cols[0], cols[-1] + 1)
        TH = arco.TH[:, sl]
        Y = arco.Y[:, sl]
        X = ((TH - th0) * math.pi / 180 * CA_VICINE['R']).astype(F)
        cov, cuore, pozza, _ = ca_cascata_campi(k, X, Y)
        cc = c[:, sl]
        f = CA_CASC_FORMA[k]
        # gradini: lo spigolo segue la roccia (un po' storto), sopra la faccia piana accesa dalle pozze, sotto l'ombra
        vicino = cv2.GaussianBlur(cov, (0, 0), 6)                    # dove la lava è vicina, la roccia è accesa
        for yl, x0, x1 in f['gradini']:
            # lo spigolo del gradino: storto, a denti, e finisce sfrangiato
            lip = (yl + 0.9 * (rumore_loc(X * 0.7, X * 0.0 + yl, 2.0, 1480 + k) - 0.5)
                   + 0.35 * (rumore_loc(X * 1.3, X * 0.0 + yl, 0.6, 1482 + k) - 0.5))
            fine = rumore_loc(X * 0.9, X * 0.0 + yl, 1.0, 1484 + k) * 1.6
            lungo = ss(x0 - 0.4 - fine, x0 + 0.8, X) * ss(x1 + 0.4 + fine, x1 - 0.8, X)
            sopra = ss(lip - 0.05, lip + 0.15, Y) * ss(lip + 1.3, lip + 0.3, Y) * lungo
            sotto = ss(lip - 3.6, lip - 0.5, Y) * ss(lip + 0.02, lip - 0.25, Y) * lungo
            filo = ss(0.2, 0.0, np.abs(Y - lip)) * lungo
            cc = cc * (1 - 0.72 * sotto)[..., None]
            acceso = np.clip(vicino * 2.2, 0.15, 1)
            cc = mix(cc, tinta(Y, colore('#a8482a')), sopra * 0.55 * acceso)
            cc = mix(cc, tinta(Y, colore('#ffa860')), filo * 0.65 * acceso)
        # la roccia attorno alla lava accesa d'arancio (la luce cala in fretta allontanandosi)
        px_m_x = arco.pxgrado * float(np.mean(arco.dens[sl])) / (math.pi / 180 * CA_VICINE['R'])
        px_m_y = arco.H / (arco.y1 - arco.y0)
        alone = cv2.GaussianBlur(cov, (0, 0), sigmaX=2.2 * px_m_x, sigmaY=2.2 * px_m_y)
        alone2 = cv2.GaussianBlur(cov, (0, 0), sigmaX=0.7 * px_m_x, sigmaY=0.7 * px_m_y)
        cc = mix(cc, cc * colore('#ff8a46') * 2.3 + colore('#300a04'), np.clip(alone * 1.4, 0, 1) * 0.7)
        cc = mix(cc, tinta(Y, colore('#ff7a30')), np.clip(alone2 * 1.2 - cov, 0, 1) * 0.5)
        # il canale rovente sotto la lava 3D (i bordi sfrangiati della lava si posano su questo)
        cc = mix(cc, tinta(Y, colore('#b83a18')), cov * 0.9)
        cc = mix(cc, tinta(Y, colore('#ff9a40')), cov * cuore * 0.6)
        # bagliore alla base, dove la lava entra nel lago
        base = np.exp(-((Y - CA_LAGO) / 4.5) ** 2) * ss(9.0, 4.0, np.abs(X))
        cc = mix(cc, tinta(Y, colore('#ffb05a')), np.clip(base * 0.55, 0, 1))
        c[:, sl] = cc
    return c


def ca_vicine(W=LARGO):
    """le pareti vicine, a destra e a sinistra (al centro si aprono): alte, scure, con le cascate di lava."""
    R, y0, y1 = CA_VICINE['R'], CA_VICINE['y0'], CA_VICINE['y1']
    arco = Arco(R, y0, y1, W, W // 2)
    c = Campo(-300, 300, -260, 140, 1500, 1000, base=CA_LAGO - 6)

    def R0(th):
        return 156 + 9 * np.sin(np.radians(th) * 5.3 + 0.8) + 5 * np.sin(np.radians(th) * 11 + 2.1)

    rug = creste(rumore(1, 4096, 4096 / 90, 1356, 4)[0]) * 0.6 + rumore(1, 4096, 4096 / 30, 1357, 3)[0] * 0.4

    def Hfn(th):
        u = ((th + 180) / 360 * 4095).astype(np.int32).clip(0, 4095)
        orlo = 64 + 7 * np.sin(np.radians(th) * 7 + 1.0) + 4 * np.sin(np.radians(th) * 19) + (rug[u] - 0.45) * 16
        # sperone sull'apertura: una spalla bassa (24-34 m) e poi la parete piena
        sin_ = np.minimum(orlo, 30 + 4 * np.sin(th * 1.3) + 60 * ss(17.5, 20.5, -th)) * ss(12.6, 15.0, -th) ** 0.7
        des = np.minimum(orlo, 32 + 4 * np.sin(th * 1.1) + 60 * ss(21.5, 24.5, th)) * ss(16.6, 19.0, th) ** 0.7
        h = np.where(th < -12.6, sin_, np.where(th > 16.6, des, -10.0))
        # la gola a V nell'orlo da cui si versa la lava (fondo all'altezza della cascata)
        for a_, alto in CA_CASCATE:
            h = np.where(np.abs(th - a_) < 6, np.minimum(h, alto + 2.0 + 6.0 * np.abs(th - a_)), h)
        return h

    ca_campo_anello(c, R0, Hfn, 1350, w=24, dente=1.0)
    # torri e denti larghi sull'orlo (poche, tozze)
    rng = np.random.default_rng(1351)
    for k in range(22):
        th = rng.uniform(-100, -20) if k % 2 else rng.uniform(23, 100)
        d = float(R0(np.array(th)) + 22 + rng.uniform(0, 8))
        hb = float(Hfn(np.array(th)))
        if hb < 30 or min(abs(th - a) for a, _ in CA_CASCATE) < 7:
            continue
        x, z = d * math.sin(math.radians(th)), CAM[2] - d * math.cos(math.radians(th))
        monte(c, x, z, CA_LAGO + hb + rng.uniform(3, 8), [(rng.uniform(-60, 60), rng.uniform(8, 14), 0.75, rng.uniform(-20, 20)),
                                                         (180 + rng.uniform(-30, 30), 14, 0.7, 0)], 1360 + k, pend=2.6, denti=0.12)
    k = np.clip((c.h - CA_LAGO) / 30, 0, 1)
    c.h = (c.h + (creste(c.rumore(9, 1352, 4)) * 2.2 + creste(c.rumore(3, 1353, 3)) * 0.7 - 1.45) * k).astype(F)
    m = rilievo_su_arco(arco, c, 60, 330, K=900, vuoto=CA_LAGO - 2.5, sfuma=1.5)
    col = ca_tono_pareti(m, arco.TH, vicine=True)
    col = ca_aggiungi_cascate(col, arco)
    # fessure accese qua e là sulle facce basse
    fes = ss(0.93, 0.97, rumore(arco.H, W, 5, 1354, 3, cella_y=2)) * ss(30, 4, m['h'] - CA_LAGO) * ss(0.2, 0.5, m['n'][..., 2] * 0 + 1)
    col = mix(col, colore('#ff7a30'), fes * 0.8)
    col = col * grana(arco.H, W, 1355, 0.035)[..., None]
    return arco, col, m['alfa'], m


def ca_lontane(W=LARGO):
    """l'anello lontano della caldera: più velato, con la sella bassa al centro da cui si vede il vulcano."""
    R, y0, y1 = CA_LONTANE['R'], CA_LONTANE['y0'], CA_LONTANE['y1']
    arco = Arco(R, y0, y1, W, W // 4)
    c = Campo(-560, 560, -470, 200, 1400, 840, base=CA_LAGO - 6)

    def R0(th):
        return 305 + 18 * np.sin(np.radians(th) * 4.1 + 0.3) + 8 * np.sin(np.radians(th) * 9 + 1.4)

    rug = creste(rumore(1, 4096, 4096 / 120, 1376, 4)[0]) * 0.6 + rumore(1, 4096, 4096 / 40, 1377, 3)[0] * 0.4

    def Hfn(th):
        u = ((th + 180) / 360 * 4095).astype(np.int32).clip(0, 4095)
        sella = 9 + 2.5 * np.sin(np.radians(th) * 40)                                  # la sella bassa al centro
        lati = 76 + 9 * np.sin(np.radians(th) * 5 + 0.7) + 5 * np.sin(np.radians(th) * 13 + 2.0)
        k = ss(5, 27, np.abs(th - CA_VULC[0]) + (rug[u] - 0.45) * 7)
        return sella + (lati - sella) * k ** 1.2 + (rug[u] - 0.45) * 14 * k

    ca_campo_anello(c, R0, Hfn, 1370, w=40, dente=0.8)
    rng = np.random.default_rng(1371)
    for k in range(26):
        th = rng.uniform(-105, 105)
        hb = float(Hfn(np.array(th)))
        if hb < 60:
            continue
        d = float(R0(np.array(th)) + 40)
        x, z = d * math.sin(math.radians(th)), CAM[2] - d * math.cos(math.radians(th))
        monte(c, x, z, CA_LAGO + hb + rng.uniform(1, 4), [(rng.uniform(-60, 60), rng.uniform(26, 40), 0.75, 0), (180, 30, 0.7, 0)], 1380 + k, pend=1.2, denti=0.1)
    k = np.clip((c.h - CA_LAGO) / 30, 0, 1)
    c.h = (c.h + (creste(c.rumore(16, 1372, 4)) * 3.4 - 1.7) * k).astype(F)
    m = rilievo_su_arco(arco, c, 120, 600, K=900, vuoto=CA_LAGO - 2.5, sfuma=2)
    col = ca_tono_pareti(m, arco.TH, vicine=False)
    col = mix(col, colore('#3a2036'), 0.2 * ss(CA_LAGO + 10, CA_LAGO + 40, m['h']))
    col = mix(col, ca_orizzonte(arco.TH), 0.12)
    col = col * grana(arco.H, W, 1373, 0.03)[..., None]
    return arco, col, m['alfa'], m


def ca_vulcano(W=LARGO):
    """il vulcano grande, lontano, oltre la sella: cono scuro velato di viola, la bocca accesa, due colate."""
    R, y0, y1 = CA_VULCANO['R'], CA_VULCANO['y0'], CA_VULCANO['y1']
    arco = Arco(R, y0, y1, W, W // 4)
    c = Campo(-700, 700, -860, 160, 1400, 1020, base=-30)
    d0 = 470.0
    yaw = math.radians(CA_VULC[0])
    vx, vz = d0 * math.sin(yaw), CAM[2] - d0 * math.cos(yaw)
    Hs = CAM[1] + d0 * math.tan(math.radians(CA_VULC[1]))
    X, Z = c.X, c.Z
    rr = np.hypot(X - vx, Z - vz)
    ang = np.arctan2(X - vx, Z - vz)
    # profilo concavo da stratovulcano: ripido in cima, lungo e dolce alla base
    L = 78 * (1 + 0.1 * np.sin(ang * 3 + 0.5) + 0.06 * np.sin(ang * 7 + 1.0))
    cono = -30 + (Hs + 32) * np.exp(-rr / L)
    cono = cono - 5 * np.exp(-(rr / 14) ** 2)                                  # il cratere
    c.h = np.maximum(c.h, cono.astype(F))
    # costoloni e canaloni dalla cima
    monte(c, vx, vz, Hs - 6, [(a, 170, 0.0, cu) for a, cu in [(-40, 10), (25, -12), (75, 8), (-95, 6), (130, 0), (-150, 0)]], 1390, pend=0.55, denti=0.04)
    # coni minori e spalle ai lati
    for k, (dy, dd, hh) in enumerate([(-15, 520, 16), (27, 540, 20), (-30, 600, 22), (40, 580, 26)]):
        a = math.radians(CA_VULC[0] + dy)
        monte(c, dd * math.sin(a), CAM[2] - dd * math.cos(a), hh, [(-60, 70, 0.1, 10), (60, 70, 0.1, -10), (180, 60, 0.2, 0)], 1395 + k, pend=0.7, denti=0.1)
    kk = np.clip((c.h + 10) / 40, 0, 1)
    c.h = (c.h + (creste(c.rumore(26, 1391, 4)) * 3.2 + creste(c.rumore(8, 1392, 3)) * 1.0 - 2.1) * kk).astype(F)
    m = rilievo_su_arco(arco, c, 250, 900, K=900, vuoto=-26, sfuma=4)
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    hh_, ww_ = d.shape
    S = np.array([0.0, 0.25, 1.0], F)
    S /= np.linalg.norm(S)
    pa, pb = tratti(hh_, ww_, 62, 30, 2.5, 1393), tratti(hh_, ww_, -62, 30, 2.5, 1394)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * S, -1) + pen * 0.2
    col = mix(tinta(d, colore('#140c16')), tinta(d, colore('#2a1a28')), ss(0.1, 0.7, nl))
    # bocca accesa e colate che scendono nei canaloni
    xx, zz = m['x'], m['z']
    rr2 = np.hypot(xx - vx, zz - vz)
    bocca = ss(26, 8, rr2) * ss(Hs - 14, Hs - 3, h)
    col = mix(col, colore('#e2521e'), bocca * 0.9)
    col = mix(col, colore('#ffcf70'), ss(15, 5, rr2) * ss(Hs - 7, Hs - 1.5, h) * 0.85)
    a2 = np.degrees(np.arctan2(xx - vx, zz - vz))
    colata = np.zeros_like(h)
    for ac, larg, lung in [(16, 2.4, 150), (-26, 1.9, 120), (48, 1.4, 95)]:
        aa = ac + 8 * np.sin(rr2 * 0.03 + ac) + 3 * np.sin(rr2 * 0.11 + ac * 2)
        colata = np.maximum(colata, np.exp(-((a2 - aa) / larg) ** 2) * ss(lung, 25, rr2) * ss(8, 30, rr2))
    col = col * (1 + pen[..., None] * 0.08)
    # bagliore dell'eruzione sulle spalle alte, poca foschia viola-rossa (più in basso, sopra il lago)
    col = mix(col, colore('#8a3226'), ss(Hs - 45, Hs - 5, h) * ss(0.3, 0.9, n[..., 1]) * 0.3)
    orizz = ca_orizzonte(arco.TH)
    col = mix(col, orizz * 0.85, np.clip(0.16 + ss(14, -22, h) * 0.45, 0, 0.8))
    # le colate dopo la foschia: sono luce, la foschia le vela poco; alone caldo attorno, più chiare in alto
    alone = sfoca(colata, 2.5)
    col = mix(col, col * colore('#ff9a5a') * 1.8 + colore('#3a0c06'), np.clip(alone * 1.2, 0, 1) * 0.55)
    vela = 1 - 0.35 * ss(Hs - 40, Hs - 120, h)
    col = mix(col, colore('#ff6a24'), colata * 0.85 * vela)
    col = mix(col, colore('#ffd27a'), colata ** 2.5 * 0.75 * vela)
    col = col * grana(arco.H, W, 1396, 0.03)[..., None]
    return arco, col, m['alfa'], m


# ---- Terrazza: quota (la stessa di js/arene_caldera_faro.js) e colore dipinto ----
def ca_bordo_z(x):
    """z del bordo della terrazza (dove scende al lago) per ogni x."""
    x = np.asarray(x, F)
    ax = np.abs(x)
    return (-9.4 + 0.8 * np.sin(0.29 * x + 1.1) + 0.45 * np.sin(0.83 * x + 0.4) + 0.2 * np.sin(2.3 * x + 2.0)
            - 9.0 * ss(11, 26, ax)).astype(F)


CA_CALO = 0.8                       # quanto scende la terrazza dalla zona di lotta al bordo (il lago si vede di più)


def ca_quota(x, z):
    """quota della terrazza: piatta dove si combatte, poi scende piano verso il lago; ai lati sale in dossi di lava
    (dove stanno i cristalli)."""
    x, z = np.asarray(x, F), np.asarray(z, F)
    ax = np.abs(x)
    zb = ca_bordo_z(x)
    lontano = ss(0.3, 5.0, z - zb)                     # verso il bordo i dossi scendono: lo scalino resta basso
    lati = ss(13.5, 30, ax) * (1.6 + 0.9 * np.sin(0.23 * x + 1.3) + 0.5 * np.sin(0.41 * z + 0.17 * x))
    dietro = ss(16, 34, ax) * ss(-2, -16, z) * 1.5
    ond = 0.12 * np.sin(x * 0.5 + 0.7) * np.sin(z * 0.43 + 1.9) * ss(9, 16, ax)
    labbro = 0.16 * np.exp(-((z - zb - 0.45) / 0.5) ** 2)
    calo = CA_CALO * ss(-3.5, zb, z)
    return ((lati + dietro) * lontano + ond + labbro - calo).astype(F)


# righe e colonne della texture della terrazza non uniformi (seno iperbolico): più pixel dove la camera guarda da
# vicino (al centro, e davanti dove il suolo scorcia meno), meno ai lati e in fondo. Le stesse formule nel JS.
CA_AX, CA_AZ, CA_ZC = 7.0, 1.6, 4.0
CA_BX = math.asinh(CA_TERRAZZA[1] / CA_AX)
CA_T0 = math.asinh((CA_TERRAZZA[2] - CA_ZC) / CA_AZ)
CA_T1 = math.asinh((CA_TERRAZZA[3] - CA_ZC) / CA_AZ)


def ca_x_da_s(s):
    """x (m) della colonna s ∈ [-1, 1] della texture della terrazza: x = 7·sinh(b·s)."""
    return (CA_AX * np.sinh(CA_BX * np.asarray(s, F))).astype(F)


def ca_z_da_t(t):
    """z (m) della riga t ∈ [0, 1] (0 = in alto, il fondo): z = 4 + 1,6·sinh(t0 + (t1 - t0)·t)."""
    return (CA_ZC + CA_AZ * np.sinh(CA_T0 + (CA_T1 - CA_T0) * np.asarray(t, F))).astype(F)


def ca_s_da_x(x):
    return (np.arcsinh(np.asarray(x, F) / CA_AX) / CA_BX).astype(F)


def ca_t_da_z(z):
    return ((np.arcsinh((np.asarray(z, F) - CA_ZC) / CA_AZ) - CA_T0) / (CA_T1 - CA_T0)).astype(F)


CA_FUMAROLE = [(-12.6, -8.0), (-21.5, -1.5), (18.6, -4.2), (13.4, -9.6)]


def _finestra(xs, zs, x, z, r):
    """righe e colonne dei pixel entro r metri da (x, z) (le colonne non sono uniformi)."""
    i0, i1 = np.searchsorted(xs, x - r), np.searchsorted(xs, x + r)
    j0, j1 = np.searchsorted(zs, z - r), np.searchsorted(zs, z + r)
    return slice(max(j0 - 1, 0), min(j1 + 1, len(zs))), slice(max(i0 - 1, 0), min(i1 + 1, len(xs)))


CA_CORDE = [(-4.6, 4.6, 2.3), (5.2, 5.0, 2.0), (-2.5, -6.6, 2.8), (8.5, -6.0, 2.4), (-12.5, -3.0, 2.4)]   # lava a corda
CA_CENERE = [(-1.2, 5.0, 1.5), (2.8, 4.0, 1.2), (-8.0, 3.8, 1.6), (-6.5, -7.0, 1.8), (3.5, -7.5, 1.4), (9.5, -5.0, 1.5)]

CA_CRISTALLI = [(-14.6, -9.4), (-19, -6), (-23.5, 0.5), (-13.9, -4.4), (-29, -8), (14.8, -9.9), (20.5, -3), (25, 3),
                (14.3, -5.4), (30, -9)]                     # i gruppi di ossidiana 3D (cristalli() nel JS)


def ca_terrazza(W=LARGO, H=None):
    """colore del basalto della terrazza (luce già dentro) e, nell'alfa, la brace nelle crepe (0…1). Righe e colonne
    non uniformi (ca_x_da_s, ca_z_da_t). Basalto raffreddato: celle di raffreddamento a poligoni come il fango secco
    (crepe grandi col labbro e, in alcune lastre, una rete più fine), lobi di lava a corda lucidi, chiazze di cenere
    grigio chiaro dai bordi netti, sassi e scorie a facce, schegge di ossidiana; bruno, grigio, viola scuro e ruggine,
    lastra per lastra. Sotto i piedi dei lottatori meno contrasto (niente cenere chiara né corde, sassi piccoli); la
    brace sta solo in alcune crepe: accesa verso il lago, spenta verso la camera."""
    H = H or W // 2
    xs = ca_x_da_s((np.arange(W) + 0.5) / W * 2 - 1)
    zs = ca_z_da_t((np.arange(H) + 0.5) / H)
    X, Z = np.meshgrid(xs, zs)
    pmx = np.broadcast_to(np.gradient(xs).astype(F)[None, :], X.shape)    # metri per pixel (righe e colonne cambiano)
    pmz = np.broadcast_to(np.gradient(zs).astype(F)[:, None], X.shape)
    pm = np.maximum(pmx, pmz)
    ax = np.abs(X)
    zb = ca_bordo_z(X)
    dal_bordo = Z - zb                                              # metri dal bordo (positivo verso la camera)
    piedi = ss(11.5, 7.5, ax) * ss(-3.2, -1.4, Z) * ss(2.4, 1.1, Z)  # dove stanno i piedi dei lottatori
    lago = ss(7.0, 0.0, dal_bordo)
    lati = ss(11, 18, ax)

    def sfuma(e):
        """quanto cambia e (metri) da un pixel all'altro: la sfumatura dei bordi sottili."""
        gz_, gx_ = np.gradient(e)
        return (np.maximum(np.hypot(gx_, gz_), 0.25 * np.minimum(pmx, pmz)) * 0.75).astype(F)

    def per_lastra(v, k):
        """un numero 0…1 diverso per ogni lastra (v è il suo numero)."""
        return np.mod(v * k + 0.37 * k, 1.0).astype(F)

    # ---- celle di raffreddamento: Voronoi appena deformato (lati quasi dritti, incroci a T e a Y) ----
    wx = (rumore_loc(X, Z, 3.0, 1409) - 0.5) * 0.8 + (rumore_loc(X, Z, 0.8, 1411) - 0.5) * 0.18
    wz = (rumore_loc(X, Z, 3.0, 1412) - 0.5) * 0.8 + (rumore_loc(X, Z, 0.8, 1413) - 0.5) * 0.18
    Xw, Zw = X + wx, Z + wz
    f1, f2, id1, cx1, cz1 = voronoi(Xw, Zw, 1.9, 1401, jit=0.95)
    e1 = (f2 - f1) * 0.5                                            # metri dal bordo della lastra
    g1, g2, _, _, _ = voronoi(Xw + 0.35 * wz, Zw - 0.35 * wx, 0.62, 1414, jit=0.95)
    e2 = (g2 - g1) * 0.5
    # alcune lastre sono spaccate in pezzi; a chiazze le celle sono tutte fitte; altrove qualche crepa che muore dentro
    fitte = ss(0.56, 0.68, rumore_loc(X, Z, 5.0, 1439)) * (1 - 0.6 * piedi)
    rotta = np.maximum((per_lastra(id1, 7.31) > 0.62).astype(F), fitte)
    pezzi = np.maximum(rotta, ss(0.5, 0.58, rumore_loc(X, Z, 0.9, 1415)) * 0.85) * ss(0.03, 0.14, e1)
    w1 = (0.028 + 0.034 * rumore_loc(X, Z, 1.4, 1416)) * (1 + 0.8 * lago) * (1 - 0.3 * piedi)
    a1 = sfuma(e1)
    k1 = 1 - ss(w1 - a1, w1 + a1, e1)
    w2 = (0.01 + 0.009 * rumore_loc(X, Z, 1.1, 1417)) * (1 + 0.6 * fitte)
    a2 = sfuma(e2)
    k2 = (1 - ss(w2 - a2, w2 + a2, e2)) * pezzi
    # quota: lastre bombate col labbro appena rialzato prima della crepa, ognuna inclinata e alta a modo suo
    ang = id1 * 2 * math.pi
    incl = (Xw - cx1) * np.cos(ang) + (Zw - cz1) * np.sin(ang)
    Hq = 0.06 * ss(0.0, 0.3, e1) + (0.03 + 0.05 * per_lastra(id1, 2.93)) * incl + (per_lastra(id1, 3.71) - 0.5) * 0.03
    Hq = Hq + 0.012 * ss(0.02, 0.07, e1) * ss(0.2, 0.07, e1)
    Hq = Hq - 0.07 * k1 - 0.03 * k2 - 0.015 * ss(0.08, 0.0, e2) * pezzi
    Hq = Hq + (rumore_loc(X, Z, 5, 1402) - 0.5) * 0.2 + (rumore_loc(X, Z, 1.2, 1403) - 0.5) * 0.03
    rug = rumore(H, W, 2.5, 1450, 3) - 0.5                         # ruvido (nei pixel: fine dove la texture è fitta)
    Hq = Hq + rug * 0.014 * (1 - 0.4 * piedi)
    bolle = ss(0.74, 0.8, rumore(H, W, 2.0, 1455, 2)) * (1 - 0.6 * piedi)   # bollicine: buchetti nella crosta
    Hq = Hq - bolle * 0.012

    # ---- lava a corda: alcuni lobi della vecchia colata, con le pieghe ad arco girate verso il lago ----
    l1, l2, lid, lcx, lcz = voronoi(X + wx * 1.6, Z + wz * 1.6, 2.1, 1419, jit=0.9)
    # i lobi a corda: dove la camera li vede (davanti e dietro i lottatori, mai sotto i piedi) e qua e là ai lati
    lobo = ss(0.62, 0.66, rumore_loc(lcx, lcz, 10.0, 1418)) * ss(14, 20, np.abs(lcx))
    for zx, zz, zr in CA_CORDE:
        lobo = np.maximum(lobo, ss(zr, zr * 0.55, np.hypot(lcx - zx, lcz - zz)))
    lobo = lobo * (1 - ss(0.2, 0.6, piedi))
    el = (l2 - l1) * 0.5                                            # metri dal bordo del lobo
    flu = -0.5 * math.pi + (lid - 0.5) * 1.8
    du, dv = np.cos(flu), np.sin(flu)
    u_ = (X - lcx) * du + (Z - lcz) * dv
    v_ = -(X - lcx) * dv + (Z - lcz) * du
    passo = 0.34 + 0.14 * per_lastra(lid, 5.3)
    fase = (u_ + (0.45 + 0.35 * per_lastra(lid, 9.1)) * v_ * v_ + (rumore_loc(X, Z, 1.0, 1420) - 0.5) * 0.25) / passo
    corda = np.sin(math.pi * np.mod(fase, 1.0)) ** 0.7
    corda = corda * (0.85 + 0.15 * (0.5 + 0.5 * np.sin(2 * math.pi * (v_ / 0.11 + fase * 1.3))))   # attorcigliate
    corde = lobo * ss(0.03, 0.2, el) * ss(2.0, 4.0, passo / pm)  # dove i pixel non bastano, spariscono
    gonfio = 0.08 * np.sqrt(np.clip(el / 0.6, 0, 1))                 # ogni dito di lava è gonfio, col bordo che scende
    Hq = mix(Hq, Hq * 0.25 + gonfio + 0.045 * corda, ss(0.0, 0.05, el) * lobo)
    Hq = Hq - 0.03 * ss(0.05, 0.0, el) * lobo                       # tra un dito e l'altro un solco
    k1v = k1 * (1 - 0.8 * corde)
    k2v = k2 * (1 - corde)

    # ---- cenere: chiazze grigio chiaro dai bordi netti e frastagliati, un velo sottile attorno ----
    cz_ = rumore_loc(X, Z, 3.6, 1421) * 0.68 + rumore_loc(X, Z, 0.9, 1422) * 0.22 + rumore(H, W, 4, 1453, 2) * 0.1
    fascia = ss(12.5, 9.0, ax) * ss(-5.5, -4.0, Z) * ss(3.2, 2.2, Z)  # niente chiazze chiare nella fascia di lotta
    zona_c = (1 - fascia) * (1 - 0.75 * lago) * (1 - 0.7 * lobo)
    qui = np.zeros_like(X)
    for qx, qz, qr in CA_CENERE:
        qui = np.maximum(qui, ss(qr, qr * 0.35, np.hypot(X - qx, (Z - qz) * 1.3)))
    cz_ = cz_ + qui * 0.16
    cenere = ss(0.6, 0.62, cz_) * zona_c
    velo = ss(0.55, 0.62, cz_) * zona_c * 0.4
    Hq = mix(Hq, sfoca(Hq, 2.0), cenere * 0.75)
    k1v = k1v * (1 - 0.7 * cenere)
    k2v = k2v * (1 - 0.9 * cenere)
    cr_cen = ss(0.5, 0.6, cz_) * zona_c                              # attorno alla cenere le crepe ne sono piene

    # ---- brace: solo in alcune crepe grandi, accesa verso il lago e ai lati in fondo, spenta verso la camera ----
    brace_on = ss(0.4, 0.58, rumore_loc(X, Z, 2.4, 1424))
    vivo = np.maximum(ss(9.0, 0.5, dal_bordo) ** 1.3, 0.5 * lati * ss(1.0, -8.0, Z)) * ss(2.5, -1.0, Z)
    brace = np.clip(k1 * brace_on * vivo * (1 - cenere) * (1 - 0.9 * piedi), 0, 1).astype(F)

    # ---- sassi e scorie a facce (timbri nel mondo: righe e colonne non uniformi non contano) ----
    Hs = np.zeros_like(Hq)
    ms = np.zeros_like(Hq)
    cs_ = np.zeros(X.shape + (3,), F)                                # colore premoltiplicato
    omb = np.zeros_like(Hq)
    pori = rumore(H, W, 2.2, 1431, 2)
    rng = np.random.default_rng(1430)
    n = 7000
    sx = rng.uniform(-34, 34, n).astype(F)
    sz = rng.uniform(-21, 12, n).astype(F)
    sdb = sz - ca_bordo_z(sx)
    spi = ss(11.5, 7.5, np.abs(sx)) * ss(-3.2, -1.4, sz) * ss(2.4, 1.1, sz)
    sdav = ss(1.5, 4.5, sz)
    mucchi = ss(0.35, 0.7, rumore_loc(sx[None], sz[None], 2.5, 1462).reshape(-1))   # i sassi stanno a gruppi
    dens = (0.08 + 0.55 * np.maximum(np.maximum(ss(4.0, 0.0, sdb), ss(11, 20, np.abs(sx))), sdav))
    dens = dens * (0.25 + 1.5 * mucchi) * (1 - 0.75 * spi) * (sdb > 0.25)
    tieni = rng.random(n) < dens
    par = rng.random((n, 6))
    for k in np.nonzero(tieni)[0]:
        x_, z_ = float(sx[k]), float(sz[k])
        u, asp, rot, tipo, luce_, nfac = par[k]
        r = (0.035 + 0.1 * u ** 1.6 + 0.18 * u ** 6) * (1 - 0.5 * float(spi[k]))
        asp = 0.65 + 0.35 * asp
        rot *= math.pi
        rs, cs = _finestra(xs, zs, x_, z_, r * 1.5)
        if rs.stop <= rs.start or cs.stop <= cs.start:
            continue
        dx = X[rs, cs] - x_
        dz = Z[rs, cs] - z_
        c_, s_ = math.cos(rot), math.sin(rot)
        uu = (dx * c_ + dz * s_) / (r * asp)
        vv = (-dx * s_ + dz * c_) / r
        # sasso a facce: il minimo di qualche piano inclinato e un tetto piatto (spigoli netti, niente pagnotte)
        rf = np.random.default_rng(14630 + int(k))
        nf = 5 + int(nfac * 3)
        hh = np.full(uu.shape, 0.5 + 0.08 * rf.random(), F)
        for i in range(nf):
            ph = (i + (rf.random() - 0.5) * 0.55) / nf * 2 * math.pi
            sl = 0.85 + 0.4 * rf.random()
            hh = np.minimum(hh, 0.62 - sl * 0.62 * (uu * math.cos(ph) + vv * math.sin(ph)))
        aa = pm[rs, cs] / (r * asp) * 0.75
        m = ss(-aa, aa, hh)
        Hs[rs, cs] = np.maximum(Hs[rs, cs], r * 0.8 * np.clip(hh, 0, None))
        if tipo < 0.38:                                              # scoria rosso-bruna, porosa
            col = tinta(m, colore('#5f3528') * (0.8 + 0.4 * luce_)) * (1 - 0.5 * ss(0.58, 0.66, pori[rs, cs]))[..., None]
        elif tipo < 0.84:                                            # basalto scuro
            col = tinta(m, colore('#3b3334') * (0.8 + 0.45 * luce_))
        else:                                                        # sasso coperto di cenere
            col = tinta(m, colore('#6e6866') * (0.85 + 0.3 * luce_))
        cs_[rs, cs] = cs_[rs, cs] * (1 - m)[..., None] + col * m[..., None]
        ms[rs, cs] = ms[rs, cs] + m * (1 - ms[rs, cs])
        uo = np.hypot(dx - 0.4 * r, dz + 0.3 * r) / (r * 1.3)       # ombra dietro a destra (luce davanti a sinistra)
        omb[rs, cs] = np.maximum(omb[rs, cs], ss(1.35, 0.5, uo) * (1 - m))
        omb[rs, cs] = np.maximum(omb[rs, cs], ss(-0.22, 0.0, hh) * (1 - m) * 0.7)  # il sasso poggia: anello scuro
    # schegge di ossidiana: poligoni neri e lucidi, un lato acceso (arancio dal lago dietro, viola dal cielo)
    no = 900
    ox = rng.uniform(-32, 32, no).astype(F)
    oz = rng.uniform(-20, 11, no).astype(F)
    odb = oz - ca_bordo_z(ox)
    opi = ss(11.5, 7.5, np.abs(ox)) * ss(-3.2, -1.4, oz) * ss(2.4, 1.1, oz)
    vicino_cr = np.zeros(no, F)
    for cx_, cz_c in CA_CRISTALLI:
        vicino_cr = np.maximum(vicino_cr, ss(3.5, 1.0, np.hypot(ox - cx_, oz - cz_c)))
    od = (0.06 + 0.25 * ss(4, 0, odb) + 0.12 * ss(1.5, 4.5, oz) + 0.9 * vicino_cr) * (1 - 0.9 * opi) * (odb > 0.3)
    tieni = rng.random(no) < od
    par = rng.random((no, 6))
    for k in np.nonzero(tieni)[0]:
        x_, z_ = float(ox[k]), float(oz[k])
        r = 0.05 + 0.15 * par[k, 0] ** 1.5
        nv = 3 + int(par[k, 1] * 3)
        a0 = par[k, 2] * 2 * math.pi
        angs = (np.arange(nv) + (rng.random(nv) - 0.5) * 0.6) / nv * 2 * math.pi
        rad = r * (0.7 + 0.3 * rng.random(nv))
        al = 1.0 + 0.7 * par[k, 3]                                   # schegge allungate
        ca, sa = math.cos(a0), math.sin(a0)
        lx, lz = np.cos(angs) * rad * al, np.sin(angs) * rad
        vx, vz = lx * ca - lz * sa, lx * sa + lz * ca
        rs, cs = _finestra(xs, zs, x_, z_, r * al * 1.3)
        if rs.stop <= rs.start or cs.stop <= cs.start:
            continue
        dx = X[rs, cs] - x_
        dz = Z[rs, cs] - z_
        d = np.full(dx.shape, 1e9, F)
        for i in range(nv):
            j = (i + 1) % nv
            ex, ez = vx[j] - vx[i], vz[j] - vz[i]
            ln = math.hypot(ex, ez) + 1e-9
            d = np.minimum(d, ((dx - vx[i]) * -ez + (dz - vz[i]) * ex) / ln)   # positivo dentro (giro antiorario)
        sm = pm[rs, cs] * 0.6
        m = ss(-sm, sm, d)
        gdir = par[k, 4] * 2 * math.pi
        g = ss(0.35, 1.0, (dx * math.cos(gdir) + dz * math.sin(gdir)) / r)
        lampo = colore('#ff9a50') if math.sin(gdir) < -0.2 else colore('#9a88d8')
        col = tinta(m, colore('#0b0910')) + lampo * (g * 0.55 * (0.6 + 0.4 * par[k, 5]))[..., None]
        col = col + colore('#ffe8d0') * (ss(0.6, 0.05, np.abs(d - 0.004) / sm) * ss(0.1, 0.8, g) * 0.6)[..., None]   # filo
        cs_[rs, cs] = cs_[rs, cs] * (1 - m)[..., None] + col * m[..., None]
        ms[rs, cs] = ms[rs, cs] + m * (1 - ms[rs, cs])
        Hs[rs, cs] = np.maximum(Hs[rs, cs], 0.012 * m)
        uo = np.hypot(dx - 0.3 * r, dz + 0.25 * r) / (r * 1.4)
        omb[rs, cs] = np.maximum(omb[rs, cs], ss(1.3, 0.6, uo) * (1 - m) * 0.8)
    Hq = Hq + Hs

    # ---- colore: zone nette lastra per lastra (ognuna prende il tono della sua zona) più macchie e granelli ----
    zA = rumore_loc(X, Z, 6.5, 1407) * 0.75 + rumore_loc(cx1, cz1, 7.0, 1404) * 0.25
    zB = rumore_loc(X, Z, 4.2, 1405) * 0.75 + rumore_loc(cx1, cz1, 4.2, 1435) * 0.25
    zC = rumore_loc(X, Z, 5.5, 1406)
    alb = mix(tinta(X, colore('#2c2533')), tinta(X, colore('#4c3a2f')), ss(0.38, 0.62, zA))
    alb = mix(alb, tinta(X, colore('#4b4850')), ss(0.56, 0.7, zB) * 0.7)
    alb = mix(alb, tinta(X, colore('#583327')), np.clip(ss(0.62, 0.76, zC) * 0.6 + lago * 0.2, 0, 0.7))
    alb = alb * (1 + (per_lastra(id1, 5.17) - 0.5) * (0.16 - 0.08 * piedi))[..., None]
    alb = alb * (1 + (rumore_loc(X, Z, 0.7, 1452) - 0.5) * 0.3)[..., None]       # macchie dentro la lastra
    sp = rumore(H, W, 1.6, 1460, 1)
    alb = alb * (1 + 0.18 * ss(0.68, 0.8, sp) - 0.16 * ss(0.32, 0.2, sp))[..., None]   # granelli chiari e scuri
    zolfo = np.zeros_like(X)
    for fx, fz in CA_FUMAROLE:
        dd = np.hypot(X - fx, Z - fz)
        zolfo = np.maximum(zolfo, ss(3.2, 0.6, dd + (rumore_loc(X, Z, 0.8, 1406) - 0.5) * 1.8))
    alb = mix(alb, tinta(X, colore('#8a7838')), zolfo * 0.65)
    alb = mix(alb, tinta(X, colore('#c8b050')), ss(0.6, 0.95, zolfo) * 0.45)
    alb = mix(alb, tinta(X, colore('#2a2226')), corde * 0.8)                        # corde: basalto fresco, vetroso
    alb = alb * (1 + (corda - 0.5) * 0.5 * corde)[..., None]
    gc = rumore(H, W, 2.0, 1454, 2)
    cen_col = tinta(X, colore('#716c69')) * (0.8 + 0.4 * gc)[..., None]
    alb = mix(alb, cen_col, np.clip(cenere * 0.85 + velo, 0, 0.9))
    alb = alb * (1 - ms)[..., None] + cs_

    # ---- luce: cielo viola dall'alto, chiave calda davanti a sinistra (come i lottatori), lago arancio da dietro ----
    gz, gx = np.gradient(Hq, zs, xs)
    nrm = np.stack([-gx, np.ones_like(Hq), -gz], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

    def versore(v):
        v = np.array(v, F)
        return v / np.linalg.norm(v)
    nc = np.clip(np.sum(nrm * versore([0.1, 1.0, -0.2]), -1), 0, 1)
    nk = np.clip(np.sum(nrm * versore([-0.45, 0.62, 0.64]), -1), 0, 1)
    nl = np.sum(nrm * versore([0.0, 0.3, -1.0]), -1)
    ao = np.clip(1 - (0.56 * k1v + 0.36 * k2v) * (1 - 0.25 * piedi) - 0.45 * omb, 0, 1)
    k_lago = 0.12 + 0.88 * np.exp(-np.maximum(dal_bordo, 0) / 4.5)
    luce = (colore('#9088ba') * (0.42 + 0.5 * nc)[..., None] + colore('#b08a78') * (nk * 0.85)[..., None]
            + colore('#ff7a38') * (np.clip(nl * 2.0 + 0.25, 0, 1.6) * k_lago)[..., None])
    c = alb * luce * ao[..., None]
    # crepe attorno alla cenere: piene di cenere, fili grigi invece che neri
    c = mix(c, tinta(X, colore('#625c5a')) * (0.7 + 0.3 * nc)[..., None], k1 * cr_cen * (1 - brace_on * ss(0.0, 0.3, vivo)) * 0.75)
    # lucido: le corde e l'ossidiana riflettono il lago (le facce girate verso il fondo) e il cielo (quelle davanti)
    verso_lago = ss(0.12, 0.45, -nrm[..., 2])
    verso_cielo = ss(0.1, 0.4, nrm[..., 2])
    c = c + (colore('#ff8a48') * (verso_lago * (0.2 + 0.8 * k_lago) * 0.4)[..., None]
             + colore('#a08878') * (verso_cielo * ss(0.7, 1.0, corda) * 0.3)[..., None]) * corde[..., None]
    c = c + colore('#2a2440') * (cenere * 0.12)[..., None] * nc[..., None]
    # il bordo verso il lago: acceso d'arancio da sotto
    c = mix(c, colore('#ff8a3a'), ss(0.8, 0.0, dal_bordo) * 0.5)
    c = mix(c, colore('#ffc070'), ss(0.22, 0.0, dal_bordo) * 0.4)
    # alone caldo dipinto attorno alla brace (lo shader aggiunge il respiro)
    alone = sfoca(brace, 2.5)
    c = mix(c, c * colore('#ff9a6a') * 1.8 + colore('#2a0804'), np.clip(alone * 1.3, 0, 1) * 0.55)
    c = c * (1 + (rumore(H, W, 2, 1408, 2) - 0.5) * 0.06)[..., None]
    return np.clip(c, 0, 1), brace


def ca_crosta(N=1024):
    """tessera (4 m) del basalto visto da vicino: crepe sottili di raffreddamento a tratti (celle di ~27 cm),
    bollicine col labbro, granelli, grana. Moltiplicatore attorno a 0.5 (lo shader lo raddoppia); in media 0.5 e
    senza disegni larghi: ripetuta ogni 4 m non fa righe né quadri."""
    PM = 4.0 / N
    e, idv = voronoi_periodico(N, 15, 1426, 0.95)
    em = e * (4.0 / 15)                                              # metri dal bordo della cella
    larg = 0.003 + 0.004 * rumore(N, N, N / 9, 1427, 3, ripeti=True)
    on = ss(0.36, 0.56, rumore(N, N, N / 6, 1428, 3, ripeti=True))
    crepa = (1 - ss(larg - PM * 0.8, larg + PM * 0.8, em)) * on
    labbro = (1 - ss(larg + PM, larg + 4 * PM, em)) * (1 - crepa) * on
    m = (1.0 - 0.42 * crepa + 0.08 * labbro) * (0.94 + 0.12 * idv)
    b = ss(0.78, 0.84, rumore(N, N, 7, 1429, 2, ripeti=True))       # bollicine, col labbro chiaro dal lato lontano
    m = m * (1 - 0.38 * b) + 0.1 * np.roll(b, 2, axis=0) * (1 - b)
    gr = ss(0.8, 0.85, rumore(N, N, 4, 1432, 2, ripeti=True))       # granelli chiari con l'ombra dietro
    m = m * (1 + 0.3 * gr) * (1 - 0.18 * np.roll(gr, 2, axis=0) * (1 - gr))
    m = m * (1 + 0.1 * (rumore(N, N, 2, 1433, 2, ripeti=True) - 0.5))
    m = m / m.mean() * 0.5
    return np.clip(np.repeat(m[..., None], 3, -1), 0, 1).astype(F)


def voronoi_periodico(N, celle, seme, jit=0.8):
    """Voronoi che si ripete (celle × celle nella tessera N×N): distanza dal bordo della cella (in celle, circa
    (F2 - F1) / 2) e un numero 0…1 per cella."""
    rng = np.random.default_rng(seme)
    px = rng.random((celle, celle)) * jit + (1 - jit) / 2
    pz = rng.random((celle, celle)) * jit + (1 - jit) / 2
    ident = rng.random((celle, celle))
    Y, X = (np.mgrid[0:N, 0:N] + 0.5) / N * celle
    ci, cj = np.floor(X).astype(np.int32), np.floor(Y).astype(np.int32)
    f1 = np.full((N, N), 9.0)
    f2 = np.full((N, N), 9.0)
    idv = np.zeros((N, N))
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ii, jj = ci + di, cj + dj
            qx = ii + px[jj % celle, ii % celle]
            qz = jj + pz[jj % celle, ii % celle]
            d = np.sqrt((X - qx) ** 2 + (Y - qz) ** 2)
            piu = d < f1
            f2 = np.where(piu, f1, np.minimum(f2, d))
            idv = np.where(piu, ident[jj % celle, ii % celle], idv)
            f1 = np.where(piu, d, f1)
    return (f2 - f1) * 0.5, idv


def _celle_periodiche(N, punti, wx, wy):
    """Voronoi periodico (N×N) dei punti (pixel), col dominio deformato da (wx, wy) (pixel): indice del punto più
    vicino e distanza (pixel) dal bordo della cella, esatta (trasformata di distanza sui bordi, in 3×3 copie)."""
    semi = np.ones((3 * N, 3 * N), np.uint8)
    chi = np.zeros((3 * N, 3 * N), np.int32)
    for k, (px_, py_) in enumerate(punti):
        for oy in (0, N, 2 * N):
            for ox in (0, N, 2 * N):
                semi[int(py_) % N + oy, int(px_) % N + ox] = 0
                chi[int(py_) % N + oy, int(px_) % N + ox] = k
    _, lab = cv2.distanceTransformWithLabels(semi, cv2.DIST_L2, cv2.DIST_MASK_PRECISE, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs_ = np.nonzero(semi == 0)
    mappa = np.zeros(lab.max() + 1, np.int32)
    mappa[lab[ys, xs_]] = chi[ys, xs_]
    idx = mappa[lab][N:2 * N, N:2 * N]
    # dominio deformato: bordi curvi e frastagliati
    Y, X = np.mgrid[0:N, 0:N].astype(F)
    idx = cv2.remap(idx.astype(F), (X + wx).astype(F), (Y + wy).astype(F), cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP)
    idx = idx.astype(np.int32)
    bordo = (idx != np.roll(idx, 1, 0)) | (idx != np.roll(idx, 1, 1)) | (idx != np.roll(idx, -1, 0)) | (idx != np.roll(idx, -1, 1))
    tre = np.tile((~bordo).astype(np.uint8), (3, 3))
    d = cv2.distanceTransform(tre, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)[N:2 * N, N:2 * N]
    return idx, d


def ca_lava(N=1024):
    """tessera (128 m) del lago di lava, dati senza perdita: R = distanza dal bordo della placca (0…8 m → 0…1),
    G = numero della placca, B = distanza dal bordo delle crepe fini (celle di ~2,7 m; 0…1,33 m → 0…1),
    A = crosta rotta (dove le placche sono piccole la lava è più calda e più aperta).
    Placche di grandezze diverse (piccole a chiazze, grandi altrove), coi bordi curvi e frastagliati."""
    T = 128.0
    pm = T / N                                                       # metri per pixel
    rng = np.random.default_rng(1431)
    # semi su una griglia di 5 m, tenuti più o meno fitti a chiazze: placche da ~5 a ~16 m
    g = 26
    fitto = rumore(N, N, N / 2.5, 1434, 2, ripeti=True)
    punti = []
    for j in range(g):
        for i in range(g):
            px_, py_ = (i + 0.15 + 0.7 * rng.random()) * N / g, (j + 0.15 + 0.7 * rng.random()) * N / g
            p = 0.12 + 0.85 * ss(0.42, 0.62, fitto[int(py_), int(px_)])
            if rng.random() < p:
                punti.append((px_, py_))
    amp = 2.4 / pm
    wx = (rumore(N, N, N / 6, 1435, 3, ripeti=True) - 0.5) * 2 * amp + (rumore(N, N, N / 30, 1436, 2, ripeti=True) - 0.5) * 0.5 / pm
    wy = (rumore(N, N, N / 6, 1437, 3, ripeti=True) - 0.5) * 2 * amp + (rumore(N, N, N / 30, 1438, 2, ripeti=True) - 0.5) * 0.5 / pm
    idx, d = _celle_periodiche(N, punti, wx, wy)
    ids = rng.random(len(punti))
    # crepe fini (celle di ~2,7 m), appena deformate
    g2 = 48
    punti2 = [((i + 0.1 + 0.8 * rng.random()) * N / g2, (j + 0.1 + 0.8 * rng.random()) * N / g2) for j in range(g2) for i in range(g2)]
    _, d2 = _celle_periodiche(N, punti2, wx * 0.25, wy * 0.25)
    rotta = ss(0.4, 0.66, cv2.remap(fitto, (np.mgrid[0:N, 0:N][1] + wx).astype(F), (np.mgrid[0:N, 0:N][0] + wy).astype(F),
                                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP))
    # (alfa mai a zero: così nessun decodificatore butta via l'RGB sotto)
    rgb = np.stack([np.clip(d * pm / 8.0, 0, 1), ids[idx], np.clip(d2 * pm / 1.333, 0, 1), 0.02 + 0.98 * rotta], -1)
    print(f'    placche: {len(punti)} per tessera')
    im = Image.fromarray((rgb * 255 + 0.5).astype(np.uint8), 'RGBA')
    pth = os.path.join(QUI, 'caldera_lava.webp')
    im.save(pth, 'WEBP', lossless=True, method=6, exact=True)
    print(f'  caldera_lava.webp: {N}x{N} {os.path.getsize(pth) / 1024:.0f} KB')


def fulmini(N=512):
    """quattro fulmini ramificati (atlante 2×2): bianco con l'alone nell'alfa; si leggono anche piccoli."""
    tela = np.zeros((N, N), F)
    rng = np.random.default_rng(1501)
    S = 4
    for k in range(4):
        ox, oy = (k % 2) * N // 2, (k // 2) * N // 2
        m = np.zeros((N // 2 * S, N // 2 * S), np.uint8)
        tratti_ = []                                     # (punti, spessore): si disegnano alla fine

        def ramo(x, y, verso, lung, spess, liv):
            # a zig-zag: ogni tratto devia molto dal verso, il verso cambia poco (e tende in giù)
            pts = [(x, y)]
            passi = int(lung / 7) + 3
            for i in range(passi):
                verso = 0.85 * (verso + rng.uniform(-0.18, 0.18)) + 0.15 * (math.pi / 2)
                a = verso + rng.uniform(-0.85, 0.85)
                x += math.cos(a) * lung / passi
                y += math.sin(a) * lung / passi
                pts.append((x, y))
                if liv < 2 and i < passi - 2 and rng.random() < (0.2 if liv == 0 else 0.12):
                    ramo(x, y, verso + rng.choice([-1, 1]) * rng.uniform(0.45, 0.9), lung * (1 - i / passi) * rng.uniform(0.35, 0.6),
                         spess * 0.5, liv + 1)
            tratti_.append((pts, spess))
        ramo(N // 4 + rng.uniform(-16, 16), 4, math.pi / 2 + rng.uniform(-0.25, 0.25), N // 2 - 14, 3.4, 0)
        # il canale principale arriva sempre in fondo alla cella (nel gioco tocca il fianco del vulcano)
        fondo = tratti_[-1][0][-1][1]
        k_y = (N // 2 - 5 - 4) / max(fondo - 4, 1)
        for pts, spess in tratti_:
            for (x0, y0), (x1_, y1_) in zip(pts[:-1], pts[1:]):
                ya, yb = 4 + (y0 - 4) * k_y, 4 + (y1_ - 4) * k_y
                cv2.line(m, (int(x0 * S), int(ya * S)), (int(x1_ * S), int(yb * S)), 255, max(1, int(spess * S)), cv2.LINE_AA)
        core = cv2.resize(m.astype(F) / 255, (N // 2, N // 2), interpolation=cv2.INTER_AREA)
        tela[oy:oy + N // 2, ox:ox + N // 2] = np.maximum(core, 0.5 * sfoca(core, 2.0) * 2.4 + 0.3 * sfoca(core, 7) * 3.5)
    a = np.clip(tela, 0, 1)
    rgb = np.ones((N, N, 3), F)
    rgb = mix(tinta(a, colore('#b8c8ff')), rgb, ss(0.45, 0.95, a))
    return rgb, a


# ---- anteprima della Caldera (solo fondale: cielo, nube, livelli, lago piatto, terrazza dipinta) ----
def anteprima_caldera(dir_out, liv, cielo, fumi, nube, ter):
    nube_rgba = nube

    def cielo_fn(d):
        out = campiona_cielo(cielo.astype(F), fumi, d)
        yaw, el = yaw_el(d)
        h, w = nube_rgba.shape[:2]
        y0, y1 = CA_NUBE['yaw']
        e0, e1 = CA_NUBE['el']
        cu = ((yaw - y0) / (y1 - y0) * w - 0.5).astype(F)
        rv = ((e1 - el) / (e1 - e0) * h - 0.5).astype(F)
        cc = cv2.remap(nube_rgba.astype(F), cu, rv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        a = cc[..., 3:4]
        return out * (1 - a) + cc[..., :3] * a

    trgb = ter[..., :3] * (1 - ter[..., 3:4] * 0.6) + colore('#ff7a2a') * ter[..., 3:4] * 0.9   # crepe a metà respiro

    def suolo_fn(x, z, t, d):
        zb = ca_bordo_z(x)
        mx = ((ca_s_da_x(x) + 1) / 2 * trgb.shape[1] - 0.5).astype(F)           # righe e colonne non uniformi
        mz = (ca_t_da_z(z) * trgb.shape[0] - 0.5).astype(F)
        base = cv2.remap(trgb.astype(F), mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        lago = tinta(x, colore('#e0602a')) * (0.6 + 0.4 * rumore_xy(x, z, 6, 9)[..., None])
        return np.where((z < zb)[..., None], lago, base)

    componi_anteprima('caldera', liv, cielo_fn, suolo_fn, dir_out)


def genera_caldera(dir_ant=None, solo=()):
    """tutte le texture della Caldera, o solo quelle nominate (cielo fumi nube vulcano lontane vicine terrazza crosta
    lava cascate fulmini); l'anteprima solo quando si rifà tutto."""
    print('caldera')
    vuoi = lambda nome: not solo or nome in solo
    if vuoi('cielo'):
        cielo = ca_cielo()
        salva('caldera_cielo.webp', cielo, qualita=92)
    if vuoi('fumi'):
        fr, fa = cuci_x(*ca_fumi())
        salva('caldera_fumi.webp', fr, fa, qualita=90)
    if vuoi('nube'):
        nr, na = ca_nube()
        salva('caldera_nube.webp', nr, na, qualita=90)
    liv = []
    for nome, f in (('vulcano', ca_vulcano), ('lontane', ca_lontane), ('vicine', ca_vicine)):
        if vuoi(nome):
            arco, c, a, _ = f()
            salva(f'caldera_{nome}.webp', c, a, qualita=92)
            print(f'    R={arco.R} y {arco.y0}…{arco.y1}  {arco.W}x{arco.H}')
            liv.append((arco, np.concatenate([c, a[..., None]], -1)))
    if vuoi('terrazza'):
        tc, ta = ca_terrazza()
        salva_dati('caldera_terrazza.webp', tc, ta, qualita=92)
    if vuoi('crosta'):
        salva('caldera_crosta.webp', ca_crosta(), qualita=90)
    if vuoi('lava'):
        ca_lava()
    if vuoi('cascate'):
        ca_cascate()
    if vuoi('fulmini'):
        fr_, fa_ = fulmini()
        salva('fulmini.webp', fr_, fa_, qualita=92)
    if dir_ant and not solo:
        anteprima_caldera(dir_ant, liv, cielo, np.concatenate([fr, fa[..., None]], -1).astype(F),
                          np.concatenate([nr, na[..., None]], -1).astype(F), np.concatenate([tc, ta[..., None]], -1))


# =============================================================================================
# FARO DELLA TEMPESTA — notte di tempesta sul mare: testa di un molo di grossi blocchi di granito bagnati, mare grosso,
# il faro su uno scoglio alto a sinistra, la luna in uno squarcio tra le nuvole, una costa di scogliere a destra con
# poche finestre accese, cortine di pioggia lontane.
# =============================================================================================
FA_MARE = -2.4                       # quota del mare (il molo è a 0)
FA_LUNA = (-10.0, 11.0)              # yaw, elevazione della luna
FA_NUBI = dict(yaw=(-100.0, 100.0), el=(0.0, 36.0))   # finestra del banco di nuvole nel cielo
FA_COSTA = dict(R=260, y0=-10, y1=56)
FA_MOLO = (-18.0, 18.0, -8.0, 22.0)  # x0, x1, z0 (lontano, riga 0), z1 (vicino) della pianta del molo
FA_FINE, FA_LATO, FA_ANGOLO = -6.5, 17.0, 3.0         # fine del molo (z), mezza larghezza, raggio degli angoli


def fa_orizzonte(yaw):
    """foschia sul mare per ogni yaw: più chiara e argentata sotto la luna."""
    d = np.abs(((np.asarray(yaw, F) - FA_LUNA[0] + 180) % 360) - 180)
    return rampa(d, [(0, '#55667e'), (20, '#41506a'), (60, '#303c4e'), (120, '#252f3d'), (180, '#212a36')])


def fa_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    alto = rampa(E, [(-12, '#1a2430'), (-1, '#2a3646'), (2, '#28333f'), (8, '#1d2633'), (18, '#141b27'),
                     (35, '#0e131c'), (78, '#090d14')])
    c = mix(alto, fa_orizzonte(Y), ss(10, -1, E) * 0.8)
    dy = ((Y - FA_LUNA[0] + 180) % 360) - 180
    d = np.sqrt(dy ** 2 + (E - FA_LUNA[1]) ** 2)
    c = c + colore('#3a4a68') * (np.exp(-(d / 15) ** 2) * 0.6)[..., None] + colore('#7a8cb0') * (np.exp(-(d / 4.5) ** 2) * 0.55)[..., None]
    v = rumore(H, W, 80, 1601, 3, cella_y=12, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.1)
    return np.clip(c, 0, 1)


def _tessera(T, celle, seme):
    """rumore liscio (una sola ottava) che si ripete nei due versi: T×T pixel, 'celle' celle per lato."""
    rng = np.random.default_rng(seme)
    g = np.tile(rng.random((celle, celle)).astype(F), (3, 3))
    t = cv2.resize(g, (3 * T, 3 * T), interpolation=cv2.INTER_CUBIC)[T:2 * T, T:2 * T]
    return np.clip(0.5 + (t - t.mean()) / (t.std() + 1e-6) * 0.2, 0, 1).astype(np.float32)


def batuffoli(X, Z, cella, seme):
    """batuffoli morbidi: una gaussiana per cella (posto, grandezza e peso a caso), sommate sulle 9 celle vicine.
    Dà una densità liscia a cavolfiore, senza spigoli tra una cella e l'altra."""
    rng = np.random.default_rng(seme)
    gx0, gz0 = int(math.floor(X.min() / cella)) - 2, int(math.floor(Z.min() / cella)) - 2
    nx, nz = int(math.ceil(X.max() / cella)) - gx0 + 3, int(math.ceil(Z.max() / cella)) - gz0 + 3
    px = rng.random((nz, nx)) * 0.9 + 0.05
    pz = rng.random((nz, nx)) * 0.9 + 0.05
    pr = rng.random((nz, nx))
    pw = rng.random((nz, nx))
    ci = np.floor(X / cella).astype(np.int32) - gx0
    cj = np.floor(Z / cella).astype(np.int32) - gz0
    d = np.zeros(X.shape, F)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ii, jj = ci + di, cj + dj
            qx = (ii + gx0 + px[jj, ii]) * cella
            qz = (jj + gz0 + pz[jj, ii]) * cella
            sg = cella * (0.32 + 0.2 * pr[jj, ii])
            d += ((0.55 + 0.45 * pw[jj, ii]) * np.exp(-((X - qx) ** 2 + (Z - qz) ** 2) / (2 * sg ** 2))).astype(F)
    return d


def fa_nubi(W=2048, H=512):
    """il banco della tempesta visto da sotto, in prospettiva vera: il ventre delle nuvole è una superficie a quota HC
    sopra il mare, gonfia di bozzi; per ogni pixel (yaw, elevazione) si trova il punto del ventre e lo si dipinge.
    Vicino, in alto, i bozzi sono grandi; verso l'orizzonte si stringono, si schiacciano e sfumano nella foschia (le
    ottave più piccole del pixel si spengono: niente rumore che frigge). Lo squarcio della luna è un buco nel banco:
    i bordi sottili si accendono d'argento in controluce, i ventri attorno prendono la luce che entra dal buco.
    Sotto i banchi più scuri, lontano, pendono le cortine della pioggia."""
    y0, y1 = FA_NUBI['yaw']
    e0, e1 = FA_NUBI['el']
    pxx, pxy = W / (y1 - y0), H / (e1 - e0)
    yaw = (y0 + (np.arange(W) + 0.5) / pxx).astype(F)
    el = (e1 - (np.arange(H) + 0.5) / pxy).astype(F)
    Y, E = np.meshgrid(yaw, el)
    ym, em = FA_LUNA
    HC = 650.0
    er = np.radians(np.maximum(E, 0.3)).astype(np.float64)
    Dd = HC / np.tan(er)
    yr = np.radians(Y).astype(np.float64)
    PX, PZ = Dd * np.sin(yr), -Dd * np.cos(yr)
    impr = np.maximum(HC / np.sin(er) ** 2 * math.radians(1 / pxy), Dd * math.radians(1 / pxx))
    # il ventre a cavolfiore: batuffoli grandi con sopra i medi e i piccoli; le ottave più piccole dell'impronta del
    # pixel tornano alla media (niente rumore che frigge vicino all'orizzonte)
    alt = np.zeros(Y.shape, F)
    for k, (cella, amp, seme) in enumerate([(1000.0, 1.0, 1751), (420.0, 0.55, 1752), (170.0, 0.3, 1753)]):
        b = batuffoli(PX, PZ, cella, seme)
        w = (1 - ss(0.2 * cella, 0.6 * cella, impr))
        alt += (amp * (0.45 + (b - 0.45) * w)).astype(F)
    T = 512
    tess = [_tessera(T, 16, 1700 + i) for i in range(4)]

    def liscio(c_, i):
        Tm = 16 * c_
        u = (np.mod(PX / Tm + i * 0.37, 1.0) * T).astype(np.float32)
        v = (np.mod(PZ / Tm + i * 0.61, 1.0) * T).astype(np.float32)
        n = cv2.remap(tess[i], u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        return (0.5 + (n - 0.5) * (1 - ss(0.25 * c_, 0.8 * c_, impr))).astype(F)

    grande = liscio(6000.0, 0) * 0.6 + liscio(2800.0, 1) * 0.4      # masse grandi chiare e scure
    # lo squarcio: ellisse sul ventre (lungo la vista è più profonda); il bordo lo fanno i batuffoli stessi
    Dg = HC / math.tan(math.radians(10.2))
    ux, uz = math.sin(math.radians(ym)), -math.cos(math.radians(ym))
    gx, gz = Dg * ux, Dg * uz
    qa = (PX - gx) * ux + (PZ - gz) * uz
    qb = -(PX - gx) * uz + (PZ - gz) * ux
    r = np.sqrt((qb / 650.0) ** 2 + (qa / 1050.0) ** 2) + (liscio(700.0, 2) - 0.5) * 0.8
    buco = ss(1.35, 0.5, r)
    dens = 0.08 + alt * 0.62 + (grande - 0.5) * 0.3 - buco * 0.9
    cop = ss(0.38, 0.62, dens)                                      # copertura
    # luce: verso la luna (in pixel della texture), i batuffoli si accendono dalla parte dello squarcio
    dang = np.sqrt(((Y - ym) * np.cos(np.radians(E))) ** 2 + (E - em) ** 2)
    pm = np.exp(-(dang / 13.0) ** 2).astype(F)
    vx, vy = (ym - Y) * pxx, -(em - E) * pxy                        # verso la luna, in pixel (y in giù)
    lv = np.sqrt(vx * vx + vy * vy) + 1e-3
    passo = 3.0 + 4.0 * ss(2.0, 14.0, E)                            # vicino all'orizzonte i batuffoli sono piccoli
    Xp, Yp = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    ds = sfoca(dens, 1.2)
    vic1 = cv2.remap(ds, Xp + (vx / lv * passo).astype(np.float32), Yp + (vy / lv * passo).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    vic2 = cv2.remap(sfoca(dens, 2.5), Xp + (vx / lv * passo * 2.4).astype(np.float32), Yp + (vy / lv * passo * 2.4).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    acceso = ss(0.0, 0.3, dens - 0.55 * vic1 - 0.45 * vic2)
    dg = np.sqrt((PX - gx) ** 2 + (PZ - gz) ** 2)
    vic = np.exp(-dg / 2600.0).astype(F)
    # dove la nuvola è sottile passa la luna (più chiaro), i batuffoli spessi sono scuri
    spesso = ss(0.42, 0.95, sfoca(dens, 1.2))
    chiaro = mix(tinta(E, colore('#28323f')), tinta(E, colore('#4b5a73')), np.clip(vic * 1.2 + pm * 0.4, 0, 1))
    rgb = mix(chiaro, tinta(E, colore('#0d1118')), spesso)
    rgb = mix(rgb, tinta(E, colore('#0a0d13')), ss(0.42, 0.22, grande) * 0.45 * spesso)    # masse più cupe
    rgb = mix(rgb, tinta(E, colore('#344055')), np.clip(acceso * (0.5 + 0.3 * vic) * spesso, 0, 1))
    rgb = mix(rgb, tinta(E, colore('#7686a3')), np.clip(acceso * (vic * 1.1 + pm * 0.7) - 0.15, 0, 1))
    # argento: la nuvola sottile attorno allo squarcio si accende in controluce (un alone, non un filo)
    sottile = ss(0.8, 0.38, sfoca(dens, 2.0)) * cop
    rgb = mix(rgb, tinta(E, colore('#a3b2cc')), np.clip(sottile * (0.1 + 1.2 * pm) * (0.25 + 0.75 * vic), 0, 1) * 0.85)
    rgb = mix(rgb, tinta(E, colore('#e6edf8')), np.clip(sottile * pm * 1.6 - 0.75, 0, 1))
    # foschia: il banco lontano sfuma nel colore dell'orizzonte
    hz = (1 - np.exp(-Dd / 15000.0)).astype(F)
    orizz = fa_orizzonte(Y) * 0.92
    rgb = mix(rgb, orizz, hz * 0.88)
    # cortine di pioggia lontane: veli a strisce che pendono dal banco fino all'orizzonte
    righe = rumore(H, W, 6, 1721, 3, cella_y=90)
    for yc, larg, forza in [(-62.0, 12.0, 0.5), (-41.0, 7.0, 0.4), (3.0, 9.0, 0.32), (31.0, 6.0, 0.35), (56.0, 14.0, 0.5), (84.0, 10.0, 0.45)]:
        dy = (Y - yc) / larg
        vel = np.exp(-dy * dy * 2.2) * ss(5.5, 1.5, E) * ss(0.0, 0.6, E) * (0.55 + 0.6 * ss(0.35, 0.7, righe))
        rgb = mix(rgb, mix(orizz, tinta(E, colore('#1b2330')), 0.55), np.clip(vel * forza, 0, 1))
    rgb = rgb * grana(H, W, 1617, 0.03)[..., None]
    alfa = cop * ss(0.0, 1.2, E)
    return np.clip(rgb, 0, 1), np.clip(alfa, 0, 1)


def fa_scud(W=2048, H=512):
    """nuvolaglia bassa e sfilacciata che corre col vento (fascia che si ripete ogni 120°)."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([
            (8, 4.5, 26, 1.4, 0.02, 0.2, 0.8), (40, 7.0, 20, 1.2, -0.03, 0.0, 0.7), (70, 3.8, 30, 1.5, 0.0, -0.2, 0.75),
            (98, 9.0, 18, 1.0, -0.02, 0.3, 0.6), (25, 11.5, 16, 0.9, -0.04, 0.0, 0.5), (110, 5.5, 22, 1.2, 0.01, 0.0, 0.7),
            (55, 13.5, 14, 0.8, -0.03, 0.2, 0.4), (86, 2.6, 14, 0.8, 0.0, 0.0, 0.6)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=1620 + i) * f)
    n1 = rumore(H, W, 60, 1630, 4, cella_y=14, ripeti=True)
    n2 = rumore(H, W, 14, 1631, 3, cella_y=5, ripeti=True)
    dens = dens * (0.35 + 1.0 * ss(0.3, 0.75, n1)) * (0.7 + 0.45 * n2)
    dens = np.clip((dens - 0.08) * 1.3, 0, 1)
    dens = sfoca_x(dens, 2.0, ripeti=True)
    rgb, alfa, acceso = dipingi_nuvole(dens, (-2, -5), colore('#0f151d'), colore('#19212b'), colore('#36435a'), colore('#5e6e8c'),
                                       forza_luce=0.75, spessore_px=8, morbido=1.2)
    rgb = rgb * grana(H, W, 1632, 0.03, ripeti=True)[..., None]
    alfa = ss(0.03, 0.75, dens) * 0.85 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 10, E)
    return rgb, alfa


def fa_costa(W=LARGO):
    """la costa: a destra promontori di scogliera uno dietro l'altro (il primo col paese in cima: case coi tetti, il
    campanile, poche finestre accese), a sinistra in fondo una costa bassa. Controluce della luna: sagome scure col
    filo d'argento in cima, strati nella roccia, spuma al piede, foschia di pioggia più forte sui promontori lontani."""
    R, y0, y1 = FA_COSTA['R'], FA_COSTA['y0'], FA_COSTA['y1']
    arco = Arco(R, y0, y1, W, W // 4)
    c = Campo(-560, 560, -600, 90, 1600, 990, base=FA_MARE - 8)
    X, Z = c.X, c.Z
    TH = np.degrees(np.arctan2(X, -(Z - CAM[2])))
    DD = np.hypot(X, Z - CAM[2])
    rng = np.random.default_rng(1641)

    def rum_yaw(cella_gradi, seme, ott=3):
        n = rumore(1, 4096, cella_gradi / 220 * 4096, seme, ott)[0]
        return np.interp(TH, np.linspace(-110, 110, 4096), n).astype(F)

    def promontorio(t0, t1, d0, quota, seme, ripido=16.0, sporge=26.0):
        tt = (TH - t0) / (t1 - t0)
        fronte = (d0 + sporge * np.abs(tt * 2 - 1) ** 2.5 + (rum_yaw(6, seme) - 0.5) * 18
                  + (creste(rum_yaw(2.2, seme + 1, 4)) - 0.4) * 12 + (rum_yaw(0.8, seme + 5) - 0.5) * 4)
        dentro = DD - fronte
        ai_lati = ss(-0.03, 0.3, tt) * ss(1.03, 0.9, tt)
        cima = quota + (rum_yaw(9, seme + 2) - 0.5) * 14 + (rum_yaw(3, seme + 6) - 0.5) * 5 + 14 * ss(30, 170, dentro) * c.rumore(120, seme + 3, 3)
        rip = ripido * (0.6 + 0.8 * rum_yaw(3, seme + 4))
        prof = 0.25 * ss(-rip * 0.8, rip * 0.4, dentro) + 0.75 * ss(0, rip, dentro) ** 0.8   # scarpata in basso, ciglio tondo
        h = FA_MARE - 4 + (cima - FA_MARE + 4) * prof * ai_lati
        c.h = np.maximum(c.h, h.astype(F))
        return fronte

    fronte1 = promontorio(11.0, 40.0, 226.0, 30.0, 1642)                 # il primo, col paese
    promontorio(44.0, 84.0, 300.0, 36.0, 1647, ripido=20)                # il secondo, più lontano
    promontorio(80.0, 125.0, 380.0, 44.0, 1652, ripido=24)               # il terzo, quasi nella foschia
    promontorio(-112.0, -40.0, 400.0, 16.0, 1657, ripido=30, sporge=60)  # costa bassa a sinistra
    # faraglioni davanti al primo promontorio
    for k, (th_, d_, H_, r_) in enumerate([(8.6, 212.0, 13.0, 4.6), (11.4, 218.0, 19.0, 6.2), (14.0, 213.0, 8.0, 3.6)]):
        x_, z_ = d_ * math.sin(math.radians(th_)), CAM[2] - d_ * math.cos(math.radians(th_))
        ang = np.arctan2(Z - z_, X - x_)
        rr = r_ * (1 + 0.22 * np.sin(ang * 3 + k * 1.7) + 0.12 * np.sin(ang * 7 + k)) * (1 + (c.rumore(3, 1660 + k, 3) - 0.5) * 0.7)
        dist = np.hypot(X - x_, Z - z_)
        cima_ = H_ * (1 + (c.rumore(2.5, 1670 + k, 3) - 0.5) * 0.5) + 1.5 * np.round(c.rumore(4, 1675 + k, 2) * 3)
        col_ = FA_MARE - 3 + (cima_ - FA_MARE + 3) * ss(rr, rr * 0.86, dist)
        piede = FA_MARE - 1 + 4.0 * ss(rr * 1.7, rr * 0.95, dist) * c.rumore(1.5, 1680 + k, 2)
        c.h = np.maximum(c.h, np.maximum(col_, piede).astype(F))
    k = np.clip((c.h - FA_MARE) / 14, 0, 1)
    c.h = (c.h + (creste(c.rumore(10, 1663, 4)) * 2.6 - 1.3) * k).astype(F)
    m = rilievo_su_arco(arco, c, 120, 560, K=900, vuoto=FA_MARE - 0.6, sfuma=1.0)
    n, v, dd, hh = m['n'], m['v'], m['d'], m['h']
    Hh, Wh = dd.shape
    S = dir_mondo(np.array(FA_LUNA[0], F), np.array(FA_LUNA[1], F)).astype(F)
    nl = sfoca_x(np.sum(n * S, -1), 7)        # la luce sulle pareti cambia piano da colonna a colonna (niente righe)
    ripida = ss(0.55, 0.25, np.abs(n[..., 1]))
    # roccia in controluce: scura, i fianchi verso la luna un poco più chiari; strati orizzontali e fratture
    strati = rumore(Hh, Wh, 400, 1664, 3, cella_y=3) * 0.5 + 0.5 * np.sin(hh * 1.9 + rumore(Hh, Wh, 60, 1665, 3) * 4) * 0.5 + 0.25
    frat = ss(0.72, 0.86, rumore(Hh, Wh, 10, 1666, 2, cella_y=3.5))      # giunti a cengia, non a strisce verticali
    col = mix(tinta(dd, colore('#121821')), tinta(dd, colore('#1a2230')), ss(-0.5, 0.9, nl))
    col = col * (0.76 + 0.48 * strati)[..., None] * (1 - 0.2 * frat)[..., None]
    blocchi = rumore(Hh, Wh, 18, 1669, 3, cella_y=6)                 # sulle pareti: blocchi e cenge, larghi e bassi
    col = col * (1 + (blocchi - 0.5) * 0.55 * ripida)[..., None]
    col = mix(col, tinta(dd, colore('#28323f')), ss(0.6, 0.95, n[..., 1]) * 0.5)
    col = mix(col, tinta(dd, colore('#323d4d')), ss(0.45, 0.85, n[..., 1]) * ss(-0.2, 0.4, nl) * 0.45)
    # filo d'argento sul bordo di sopra della sagoma (la luna è dietro)
    a_ = m['alfa']
    cima_bordo = np.clip(a_ - np.roll(a_, 3, axis=0), 0, 1)
    cima_bordo = np.maximum(cima_bordo, 0.6 * np.clip(a_ - np.roll(a_, 6, axis=0), 0, 1))
    col = mix(col, tinta(dd, colore('#a9b7cf')), cima_bordo * 0.55)
    # spuma al piede: linea bianca rotta, più piena dove le onde battono
    sch = ss(FA_MARE + 1.6, FA_MARE + 0.1, hh) * ss(0.42, 0.66, rumore(Hh, Wh, 5, 1667, 3, cella_y=2))
    col = mix(col, tinta(dd, colore('#a8b6c4')), sch * 0.75)
    # foschia di pioggia: forte sui promontori lontani, un velo chiaro basso sul mare
    orizz = fa_orizzonte(arco.TH)
    nebbia = 1 - np.exp(-np.maximum(dd - 150, 0) / 210)
    bassa = ss(FA_MARE + 10, FA_MARE, hh) * 0.3
    col = mix(col, orizz, np.clip(nebbia * 0.85 + bassa, 0, 0.9))
    col = col * grana(Hh, Wh, 1668, 0.03)[..., None]
    # il paese sul primo promontorio: case e campanile dipinti come sagome, DIETRO la roccia (il ciglio le taglia)
    S4 = 4
    can = np.zeros((Hh * S4, Wh * S4, 3), np.float32)
    can_a = np.zeros((Hh * S4, Wh * S4), np.float32)
    fin = np.zeros((Hh * S4, Wh * S4), np.float32)

    def px(th_, y_):
        return float(arco.col(th_) + 0.5) * S4, float(arco.riga(y_) + 0.5) * S4

    def poli(pts, colr, maschera=can_a):
        p = np.array([[int(round(x * 1)), int(round(y))] for x, y in pts], np.int32)
        cv2.fillPoly(can, [p], [float(v_) for v_ in colr], lineType=cv2.LINE_8)
        cv2.fillPoly(maschera, [p], 1.0, lineType=cv2.LINE_8)

    def quota_in(th_, d_):
        x_, z_ = d_ * math.sin(math.radians(th_)), CAM[2] - d_ * math.cos(math.radians(th_))
        return float(c(np.array([[x_]], F), np.array([[z_]], F))[0, 0])

    case = []
    th_ = 15.5
    while th_ < 36.5:
        d_ = 236 + rng.uniform(4, 40)
        case.append((th_, d_))
        th_ += rng.uniform(0.9, 1.9)
    case.sort(key=lambda q: -q[1])                                  # le più lontane per prime
    for i, (th_, d_) in enumerate(case):
        lx = rng.uniform(6, 11)
        hcasa = rng.uniform(5, 9)
        base = quota_in(th_, d_) - 1.0
        dth = math.degrees(lx / d_) / 2
        y_b = CAM[1] + R * (base - CAM[1]) / d_
        y_t = CAM[1] + R * (base + hcasa - CAM[1]) / d_
        y_c = CAM[1] + R * (base + hcasa + lx * 0.35 - CAM[1]) / d_
        tono = rng.uniform(0.85, 1.15)
        fac = colore('#10151d') * tono
        tet = colore('#171e29') * tono
        (xa, ya), (xb, yb) = px(th_ - dth, y_b), px(th_ + dth, y_t)
        xc, ycm = px(th_, y_c)
        poli([(xa, ya), (xb, ya), (xb, yb), (xa, yb)], fac)
        if rng.random() < 0.75:
            poli([(xa - 2, yb), (xb + 2, yb), (xc, ycm)], tet)          # tetto a capanna
            cv2.line(can, (int(xa - 2), int(yb)), (int(xc), int(ycm)), [0.36, 0.41, 0.52], 2, cv2.LINE_8)   # filo di luna
        else:
            poli([(xa - 2, yb), (xb + 2, yb), (xb + 2, yb - 5), (xa - 2, yb - 5)], tet)
            cv2.line(can, (int(xa - 2), int(yb - 5)), (int(xb + 2), int(yb - 5)), [0.3, 0.35, 0.45], 2, cv2.LINE_8)
        if rng.random() < 0.5:                                         # comignolo
            cx_ = xa + (xb - xa) * rng.uniform(0.2, 0.8)
            poli([(cx_ - 3, yb - 4), (cx_ + 3, yb - 4), (cx_ + 3, yb - 22), (cx_ - 3, yb - 22)], tet * 0.9)
        # finestre accese (poche)
        if rng.random() < 0.55:
            for _ in range(int(rng.integers(1, 3))):
                fx_ = xa + (xb - xa) * rng.uniform(0.2, 0.8)
                fy_ = ya + (yb - ya) * rng.uniform(0.35, 0.7)
                cv2.rectangle(fin, (int(fx_ - 3), int(fy_ - 9)), (int(fx_ + 3), int(fy_ + 9)), 1.0, -1)
    # il campanile
    th_, d_ = 24.5, 262.0
    base = quota_in(th_, d_) - 1.0
    w2 = math.degrees(2.4 / d_)
    yb_, yt_, yp_ = [CAM[1] + R * (q - CAM[1]) / d_ for q in (base, base + 19, base + 25)]
    (xa, ya), (xb, yb) = px(th_ - w2, yb_), px(th_ + w2, yt_)
    xc, ycm = px(th_, yp_)
    poli([(xa, ya), (xb, ya), (xb, yb), (xa, yb)], colore('#11161e'))
    poli([(xa - 3, yb), (xb + 3, yb), (xc, ycm)], colore('#171e28'))
    cv2.line(can, (int(xa - 3), int(yb)), (int(xc), int(ycm)), [0.4, 0.45, 0.56], 2, cv2.LINE_8)
    cv2.rectangle(fin, (int((xa + xb) / 2 - 4), int(yb + 10)), (int((xa + xb) / 2 + 4), int(yb + 34)), 0.55, -1)
    giu = lambda A_: cv2.resize(A_, (Wh, Hh), interpolation=cv2.INTER_AREA)
    pa = giu(can_a)
    prgb = giu(can) / np.maximum(pa, 1e-4)[..., None]
    pf = giu(fin)
    prgb = mix(prgb, orizz, 0.12)                                   # sono lontane: un poco di foschia
    prgb = mix(prgb, colore('#ffc878'), np.clip(pf * 1.4, 0, 1))
    # roccia sopra le case (il ciglio le copre), case sopra il cielo
    alfa_tot = a_ + pa * (1 - a_)
    rgb_tot = (col * a_[..., None] + prgb * (pa * (1 - a_))[..., None]) / np.maximum(alfa_tot, 1e-4)[..., None]
    # alone delle finestre (anche sopra la roccia vicina)
    alone = sfoca(pf * (1 - a_ * 0.0), 2.5) * 2.2
    rgb_tot = rgb_tot + colore('#ff9a40') * (np.clip(alone, 0, 1) * 0.35)[..., None]
    alfa_tot = np.maximum(alfa_tot, np.clip(alone * 0.35, 0, 1))
    return arco, np.clip(rgb_tot, 0, 1), np.clip(alfa_tot, 0, 1), m


def fa_molo_sdf(X, Z):
    """distanza (metri) dal bordo del molo: negativa dentro. Rettangolo con gli angoli lontani arrotondati."""
    u = np.abs(X) - (FA_LATO - FA_ANGOLO)
    w = (FA_FINE + FA_ANGOLO) - Z
    return np.sqrt(np.maximum(u, 0) ** 2 + np.maximum(w, 0) ** 2) + np.minimum(np.maximum(u, w), 0) - FA_ANGOLO


def _h(*a):
    """numero 0…1 da interi (per lastre e blocchi)."""
    s = np.sin(sum(np.asarray(x, np.float64) * k for x, k in zip(a, (12.9898, 78.233, 37.719))) + 4.1414) * 43758.5453
    return (s - np.floor(s)).astype(F)


def fa_molo(W=LARGO, H=None):
    """la pianta del molo: lastre di granito a corsi sfalsati, coronamento di blocchi grandi col bordo arrotondato,
    giunti scuri, scheggiature, alghe e sale verso il mare; tutto bagnato. Nell'alfa le pozzanghere (specchi)."""
    H = H or W // 2
    x0, x1, z0, z1 = FA_MOLO
    X, Z = np.meshgrid(np.linspace(x0, x1, W).astype(F), np.linspace(z0, z1, H).astype(F))

    def rm(scala_m, seme, ottave=3):                            # rumore sulla griglia della texture (scala in metri)
        return rumore(H, W, scala_m / (x1 - x0) * W, 1700 + seme, ottave, cella_y=scala_m / (z1 - z0) * H)
    sdf = fa_molo_sdf(X, Z)
    e = -sdf                                                     # metri dal bordo, dentro
    centro = ss(12, 7, np.abs(X)) * ss(-5.5, -2.5, Z) * ss(9, 4, Z)
    wx = (rm(3.0, 1701) - 0.5) * 0.08
    wz = (rm(3.0, 1702) - 0.5) * 0.08
    # lastre: corsi di 0,9 m paralleli a x, lunghezze diverse per corso, sfalsate
    CORSO = 1.3
    riga = np.floor((Z + wz + 50) / CORSO)
    vz = ((Z + wz + 50) / CORSO) - riga
    lung = 2.1 + 1.5 * _h(riga, 3)
    sx = (X + wx + _h(riga, 7) * 7.0) / lung
    col_i = np.floor(sx)
    vx = sx - col_i
    gz = np.minimum(vz, 1 - vz) * CORSO                          # metri dal giunto
    gx = np.minimum(vx, 1 - vx) * lung
    giunto = np.minimum(gx, gz)
    id_l = _h(riga, col_i, 11)
    # coronamento: fascia di 1,1 m lungo il bordo, blocchi lunghi 1,6-2,6 m messi di traverso
    cor = e < 1.1
    lato = np.abs(X) > FA_LATO - FA_ANGOLO
    t_ = np.where(Z < FA_FINE + FA_ANGOLO, np.where(lato, np.arctan2(FA_FINE + FA_ANGOLO - Z, np.abs(X) - FA_LATO + FA_ANGOLO) * FA_ANGOLO + 20 * np.sign(X), X), Z + 40 * np.sign(X))
    lc = 2.1
    tc = t_ / lc
    gc = np.minimum(tc - np.floor(tc), 1 - (tc - np.floor(tc))) * lc
    giunto = np.where(cor, np.minimum(gc, np.abs(e - 1.1)), giunto)
    id_l = np.where(cor, _h(np.floor(tc), 5), id_l)
    # colore: granito grigio-azzurro, ogni lastra un poco diversa (alcune più calde, alcune più scure)
    alb = mix(tinta(X, colore('#5d646e')), tinta(X, colore('#6b6f74')), id_l)
    alb = mix(alb, tinta(X, colore('#6e665e')), ss(0.82, 0.95, _h(id_l, 2)) * 0.8)
    alb = mix(alb, tinta(X, colore('#474e58')), ss(0.75, 0.9, _h(id_l, 9)) * 0.8)
    alb = np.where(cor[..., None], mix(alb, tinta(X, colore('#6d737b')), 0.5), alb)
    macchie = rm(1.2, 1703)
    alb = alb * (0.9 + 0.2 * macchie)[..., None]
    # rilievo: ogni lastra un poco bombata e smussata ai giunti; coronamento arrotondato verso il mare
    Hq = 0.02 * ss(0.0, 0.1, giunto) + 0.012 * (_h(id_l, 4) - 0.5) + (rm(0.6, 1704) - 0.5) * 0.008
    Hq = Hq - np.where(cor, 0.25 * (1 - np.sqrt(np.clip(e / 0.35, 0, 1))), 0)
    gzz, gxx = np.gradient(Hq, (z1 - z0) / (H - 1), (x1 - x0) / (W - 1))
    n = np.stack([-gxx, np.ones_like(Hq), -gzz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = dir_mondo(np.array(FA_LUNA[0] - 20, F), np.array(30.0, F)).astype(F)
    nl = np.sum(n * L, -1)
    c = alb * (0.72 + 0.5 * ss(0.55, 1.0, nl))[..., None]
    # giunti: fessura scura e bagnata, ombra morbida attorno; schegge sugli spigoli
    sch = ss(0.55, 0.75, rm(0.35, 1705)) * ss(0.12, 0.02, giunto)
    c = c * (1 - 0.65 * ss(0.025, 0.0, giunto) - 0.2 * ss(0.09, 0.02, giunto) - 0.25 * sch)[..., None]
    # crepe in qualche lastra
    cre = creste(rm(1.6, 1706, 4))
    c = c * (1 - 0.45 * ss(0.94, 0.985, cre) * ss(0.7, 0.8, _h(id_l, 13)))[..., None]
    # verso il mare: alghe scure e sale (zona degli spruzzi)
    mare = ss(4.5, 0.3, e) * ss(FA_FINE + 9, FA_FINE + 1, Z + 0 * X) + ss(2.2, 0.2, e) * 0.6
    mare = np.clip(mare, 0, 1)
    alghe = mare * ss(0.45, 0.65, rm(1.4, 1707))
    c = mix(c, c * colore('#5a7a64') * 0.85, alghe * 0.7)
    sale = mare * ss(0.7, 0.8, rm(0.5, 1708)) * 0.5
    c = mix(c, tinta(X, colore('#9aa2a6')), sale)
    # quattro anelli d'ormeggio sul coronamento (ferro scuro)
    for ax_, az_ in [(-FA_LATO + 0.55, 2.0), (FA_LATO - 0.55, -1.0), (-6.5, FA_FINE + 0.55), (7.5, FA_FINE + 0.55)]:
        rr = np.hypot(X - ax_, Z - az_)
        anello = ss(0.05, 0.02, np.abs(rr - 0.2)) + ss(0.08, 0.04, rr) * 0.6
        c = mix(c, tinta(X, colore('#2a2422')), np.clip(anello, 0, 1) * 0.85)
        c = c * (1 - 0.3 * ss(0.45, 0.2, rr) * (1 - ss(0.05, 0.02, np.abs(rr - 0.2))))[..., None]
    # bagnato: tutto più scuro e più saturo
    c = c * 0.78
    c = c * grana(H, W, 1709, 0.03)[..., None]
    # pozzanghere: nei punti bassi e lungo qualche giunto; poche al centro, più verso il mare e i lati
    bassi = rm(2.2, 1710, 4) + (rm(0.7, 1711) - 0.5) * 0.25
    soglia = 0.74 - 0.06 * ss(6, 1, e) - 0.03 * ss(9, 14, np.abs(X)) + 0.08 * centro
    pozza = ss(soglia, soglia + 0.035, bassi)
    pozza = np.maximum(pozza, ss(0.022, 0.006, giunto) * ss(0.4, 0.6, rm(2.0, 1712)) * 0.7)
    pozza = pozza * ss(0.05, 0.3, e) * (1 - cor * 0.6)
    c = mix(c, c * 0.6, pozza * 0.5)                                # sotto l'acqua la pietra è più scura
    c = np.where((sdf > 0)[..., None], tinta(X, colore('#2a3036')), c)
    return np.clip(c, 0, 1), np.clip(pozza, 0, 1) * (sdf < 0)


def cuci_xy(rgb, banda=64):
    """tessera ripetibile in x e in y (cuci_x sulle colonne e poi sulle righe)."""
    r = cuci_x(rgb, None, banda)
    return np.transpose(cuci_x(np.transpose(r, (1, 0, 2)).copy(), None, banda), (1, 0, 2)).copy()


def fa_granito(N=512):
    """tessera (2,5 m) della grana del granito: puntini scuri (mica) e chiari (feldspato). Moltiplicatore, 0.5 = 1."""
    m = np.full((N, N), 1.0, F)
    scuri = ss(0.74, 0.8, rumore(N, N, 3, 1721, 2, ripeti=True))
    chiari = ss(0.75, 0.81, rumore(N, N, 3.5, 1722, 2, ripeti=True))
    m = m * (1 - 0.35 * scuri) * (1 + 0.25 * chiari)
    m = m * (1 + (rumore(N, N, 40, 1723, 4, ripeti=True) - 0.5) * 0.16)
    m = m * (1 + (rumore(N, N, 1.5, 1724, 2, ripeti=True) - 0.5) * 0.1)
    return cuci_xy(np.clip(np.stack([m, m * 1.0, m * 1.02], -1) * 0.5, 0, 1), 48)


def fa_spruzzo(N=512):
    """atlante 2×2 di sbuffi d'acqua (256×256 l'uno) per gli spruzzi: tanti batuffoli piccoli a ventaglio che partono
    dal punto d'urto in basso, sfrangiati da strisce che escono da lì (la lama d'acqua che si rompe), e goccioline
    attorno. Nell'alfa la densità (non tagliata: lo shader la erode mentre lo sbuffo si sfa); colore quasi uniforme,
    un poco più grigio dentro e acceso appena in alto a sinistra (la luna)."""
    C = N // 2
    out_rgb = np.zeros((N, N, 3), F)
    out_a = np.zeros((N, N), F)
    xs = ((np.arange(C) + 0.5) / C * 2 - 1).astype(F)
    X, Yy = np.meshgrid(xs, xs)                                  # Yy cresce verso il basso
    ang_ = np.arctan2(X, 0.95 - Yy)
    rad_ = np.hypot(X, 0.95 - Yy)
    for k in range(4):
        rng = np.random.default_rng(1741 + k)
        d = np.zeros((C, C), F)
        for _ in range(36):
            an = rng.normal(0, 0.5)
            rr = rng.uniform(0.04, 1.0) ** 0.75 * 1.3
            cx_, cy_ = math.sin(an) * rr * 0.72, 0.85 - math.cos(an) * rr * 0.92
            sg = rng.uniform(0.06, 0.17) * (1.2 - 0.45 * rr / 1.3)
            d += rng.uniform(0.45, 1.0) * np.exp(-((X - cx_) ** 2 + (Yy - cy_) ** 2) / (2 * sg * sg))
        d = d / np.percentile(d, 99.3)
        nst = rumore(C, C, 5, 1750 + k * 3, 3, cella_y=70)          # celle strette in x, lunghe in y
        mx = ((ang_ + 1.7) / 3.4 * (C - 1)).astype(F)
        my = (np.clip(rad_ / 2.1, 0, 1) * (C - 1)).astype(F)
        strisce = cv2.remap(nst, mx, my, cv2.INTER_LINEAR)
        d = d * (0.45 + 1.1 * strisce) * (0.7 + 0.6 * rumore(C, C, 9, 1760 + k * 3, 3))
        d = d * ss(1.0, 0.72, np.hypot(X, Yy * 0.95))
        dens = np.clip(d * 1.05 - 0.1, 0, 1) ** 0.85
        for _ in range(55):                                          # goccioline sul bordo del ventaglio
            an = rng.normal(0, 0.62)
            rr = rng.uniform(0.75, 1.55)
            gx_, gy_ = math.sin(an) * rr * 0.72, 0.85 - math.cos(an) * rr * 0.92
            if abs(gx_) > 0.93 or gy_ < -0.93:
                continue
            r_ = rng.uniform(0.008, 0.022)
            dens = np.maximum(dens, ss(r_, r_ * 0.3, np.hypot(X - gx_, Yy - gy_)) * rng.uniform(0.5, 0.9))
        sp = sfoca(dens, 5)
        sp2 = cv2.warpAffine(sfoca(dens, 3), np.float32([[1, 0, 5], [0, 1, 5]]), (C, C), borderMode=cv2.BORDER_CONSTANT)
        acceso = ss(0.0, 0.4, dens - sp2 * 0.95)
        rgb = mix(tinta(dens, colore('#c6d2dc')), tinta(dens, colore('#8e9eae')), ss(0.4, 1.0, sp) * 0.55)
        rgb = mix(rgb, tinta(dens, colore('#eef3f7')), np.clip(acceso * 0.55 + ss(0.3, 0.0, dens) * 0.25, 0, 1))
        r0, c0 = (k // 2) * C, (k % 2) * C
        out_rgb[r0:r0 + C, c0:c0 + C] = rgb
        out_a[r0:r0 + C, c0:c0 + C] = dens
    return out_rgb, out_a


def profilo_costa(file, fasce=128):
    """La quota più alta dipinta (centesimi dell'altezza, arrotondati in su) in ogni fascia verticale della costa:
    l'arco del gioco si ferma lì sopra, così non disegna il cielo trasparente."""
    a = np.asarray(Image.open(file).convert('RGBA'))[..., 3].astype(np.float32) / 255
    H, W = a.shape
    out = []
    for b in range(fasce):
        righe = np.where(a[:, b * W // fasce:(b + 1) * W // fasce].max(1) > 0.002)[0]
        out.append(0 if len(righe) == 0 else int(np.ceil((1 - righe.min() / H) * 100)))
    return ','.join(map(str, out))


def genera_faro(solo=()):
    print('faro')
    vuoi = lambda nome: not solo or nome in solo
    if vuoi('cielo'):
        salva('faro_cielo.webp', fa_cielo(), qualita=92)
    if vuoi('nubi'):
        nr, na = fa_nubi()
        salva('faro_nubi.webp', nr, na, qualita=90)
    if vuoi('scud'):
        sr, sa = cuci_x(*fa_scud())
        salva('faro_scud.webp', sr, sa, qualita=88)
    if vuoi('costa'):
        arco, c, a, _ = fa_costa()
        salva('faro_costa.webp', c, a, qualita=92)
        print(f'    R={arco.R} y {arco.y0}…{arco.y1}  {arco.W}x{arco.H}')
        print('    COSTA_PROFILO (in arene_caldera_faro.js):', profilo_costa(os.path.join(QUI, 'faro_costa.webp')))
    if vuoi('molo'):
        mc, ma = fa_molo()
        salva_dati('faro_molo.webp', mc, ma, qualita=92)
    if vuoi('granito'):
        salva('faro_granito.webp', fa_granito(), qualita=90)
    if vuoi('spruzzo'):
        pr, pa = fa_spruzzo()
        salva_dati('faro_spruzzo.webp', pr, pa, qualita=90)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--veloce']
    dir_ant = None
    if '--anteprima' in args:
        i = args.index('--anteprima')
        dir_ant = args[i + 1]
        del args[i:i + 2]
    quali = args or ['tutte']
    nomi = tuple(q for q in quali if q not in ('faro', 'tutte', 'caldera'))
    if 'caldera' in quali or 'tutte' in quali:
        genera_caldera(dir_ant, nomi if 'faro' not in quali else ())
    if 'faro' in quali or 'tutte' in quali:
        genera_faro(nomi if 'caldera' not in quali else ())
