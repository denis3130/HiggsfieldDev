#!/usr/bin/env python3
# Fondali dipinti col codice per «Il Cielo Spezzato» (cielo) e «Giardino dei Petali» (giardino), le due arene di
# js/arene_cielo_giardino.js. Usa gli strumenti di ../arene_voidrise2/dipingi.py (rumore, sagome, luce, archi, cielo)
# e scrive i .webp in questa cartella. Tutto è deterministico (semi fissi): rifarlo dà gli stessi file.
#
# Uso:  python3 pittura.py [cielo|giardino|comune|tutte] [--anteprima DIR]
#
# Geometria (la stessa di js/arene_cielo_giardino.js e di dipingi.py):
#   - cielo: u = yaw su 360°, v = elevazione tra -12° e 78°; nuvole: fascia che si ripete ogni 120° (-2°…46°);
#   - livelli su archi di cilindro col centro in (x 0, z 14): colonna u con l'angolo θ (più pixel al centro), riga v con
#     la quota tra y0 e y1;
#   - crepe del cielo: mappa a parte (yaw -100°…100°, elevazione -4°…76°): R = distanza con segno dal bordo delle crepe
#     (0.5 = sul bordo, sotto = dentro la crepa; ±2°), G = distanza lungo la crepa dall'epicentro (0…120°), B = numero
#     del frammento di cielo spostato (0 = nessuno).
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arene_voidrise2'))
import dipingi as D  # noqa: E402

D.QUI = os.path.dirname(os.path.abspath(__file__))   # così D.salva scrive in questa cartella

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from dipingi import (colore, ss, mix, tinta, sfoca, sfoca_x, rumore, creste, grana, tratti, bordi_luce, normali,  # noqa: E402
                     luce, cuci_x, salva, rampa, griglia_cielo, griglia_nuvole, Arco, TelaArco, altezza_arco,
                     pennellata, dipingi_nuvole, CIELO_EL, NUV_EL, NUV_PERIODO, TH_MAX, Campo, rilievo_su_arco)

F = np.float32
QUI = D.QUI


def salva_lossless(nome, rgb8):
    p = os.path.join(QUI, nome)
    Image.fromarray(rgb8, 'RGB').save(p, 'WEBP', lossless=True, quality=100, method=6)
    print(f'  {nome}: {rgb8.shape[1]}x{rgb8.shape[0]} {os.path.getsize(p) / 1024:.0f} KB (senza perdite)')


# =============================================================================================
# IL CIELO SPEZZATO — tramonto dorato sopra un mare di nuvole; il sole basso appena a sinistra del centro.
# =============================================================================================
CI_SOLE = (-6.0, 3.5)          # yaw, elevazione del sole (gradi): gli stessi numeri sono nel modulo JS
CR_YAW = (-100.0, 100.0)       # mappa delle crepe: yaw ed elevazione coperti
CR_EL = (-4.0, 76.0)
CR_RANGE = 2.0                 # gradi di distanza codificati (±)
CR_LUNGO = 120.0               # gradi di distanza lungo la crepa codificati


def ci_orizzonte(yaw):
    dd = np.abs(((np.asarray(yaw, F) - CI_SOLE[0] + 180) % 360) - 180)
    return rampa(dd, [(0, '#ffd68a'), (12, '#ffc886'), (30, '#fbb389'), (60, '#f2a08f'), (100, '#de93a0'), (180, '#bd8dae')])


def ci_cielo(yaw, el):
    """oro sull'orizzonte attorno al sole, pesca e rosa più su, poi lilla, pervinca e un azzurro profondo allo zenit:
    le crepe (filo chiaro, dentro la notte) si leggono bene sul blu."""
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#eeae8a'), (-3, '#f5b98a'), (0, '#fac08a'), (4, '#f6b08c'), (8, '#eda398'), (12, '#dd9ca8'),
                      (17, '#c29abb'), (23, '#9f98c9'), (31, '#7f8fc8'), (44, '#647fbe'), (60, '#4c69ad'), (78, '#3b589a')])
    c = mix(alto, ci_orizzonte(yaw), ss(12, -2, el) * 0.85)
    dyaw = (yaw - CI_SOLE[0] + 180) % 360 - 180
    de = el - CI_SOLE[1]
    largo = np.exp(-(dyaw / 38) ** 2 - (np.maximum(de, 0) / 15) ** 2 - (np.minimum(de, 0) / 6) ** 2)
    medio = np.exp(-(dyaw / 12) ** 2 - (de / 6.0) ** 2)
    cuore = np.exp(-(dyaw / 4.5) ** 2 - (de / 3.2) ** 2)
    c = mix(c, colore('#ffc47a'), largo * 0.5)
    c = mix(c, colore('#ffdc98'), medio * 0.6)
    c = mix(c, colore('#fff2cc'), cuore * 0.85)
    return c


def cielo_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = ci_cielo(Y, E)
    v = rumore(H, W, 128, 11, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.05 * ss(-5, 14, E)[..., None])
    return np.clip(c, 0, 1)


def cielo_nuvole(W=2048, H=1024):
    """fascia alta che scorre: cirri sfrangiati accesi d'oro e di rosa da sotto, qualche banco di altocumuli a
    pecorelle, strisce basse e sottili sull'orizzonte. Rada: dietro si devono vedere le crepe."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    cirri = [(12, 31.0, 26, 1.1, -0.08, 0.6, 0.85), (40, 24.0, 18, 0.8, -0.06, 0.0, 0.7), (66, 36.5, 30, 1.3, -0.07, -0.5, 0.75),
             (92, 27.5, 22, 0.9, -0.09, 0.3, 0.8), (108, 39.0, 20, 1.0, -0.05, 0.0, 0.55), (28, 41.5, 24, 1.2, -0.04, 0.0, 0.5),
             (79, 19.0, 14, 0.55, -0.05, 0.2, 0.6), (55, 16.5, 12, 0.5, -0.03, 0.0, 0.5)]
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate(cirri):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=40 + i) * f)
    # fibre: i cirri si sfilacciano in fili obliqui
    fib = rumore(H, W, 96, 51, 4, cella_y=6, ripeti=True)
    fib2 = rumore(H, W, 30, 52, 3, cella_y=3, ripeti=True)
    dens = dens * (0.2 + 1.1 * ss(0.35, 0.75, fib)) * (0.75 + 0.4 * fib2)
    # strisce basse sull'orizzonte (passano dietro le torri)
    for i, (yc, ec, lung, sp, f) in enumerate([(20, 3.2, 26, 0.45, 0.7), (63, 5.0, 20, 0.5, 0.6), (101, 2.4, 30, 0.4, 0.7), (45, 7.5, 14, 0.35, 0.45)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, -0.01, 0.0, seme=70 + i) * f * (0.6 + 0.5 * fib2))
    dens = np.clip((dens - 0.05) * 1.2, 0, 1)
    dens = sfoca_x(dens, 1.5, ripeti=True)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 5), colore('#b9a0bc'), colore('#e9c2bf'), colore('#ffd8a6'), colore('#fff0cc'),
                                       forza_luce=1.0, spessore_px=10, morbido=1.2)
    # in alto più freddi (la luce del cielo azzurro), vicino all'orizzonte più dorati
    rgb = mix(rgb, rgb * colore('#c8d0f0') * 1.05, ss(22, 42, E) * 0.45)
    rgb = mix(rgb, rgb * colore('#ffe0b0') * 1.08, ss(10, 2, E) * 0.5)
    rgb = rgb * grana(H, W, 55, 0.035, ripeti=True)[..., None]
    alfa = ss(0.03, 0.7, dens) * 0.9 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


# ---- Torri di cumulonembi sull'orizzonte (arco a R = 380) ----
CI_TORRI = dict(R=380.0, y0=-70.0, y1=175.0)


def bolle_px(H, W, bolle, periodico=False):
    """unione di ellissi in pixel [(cx, cy, rx, ry)]: m = 1 - d² della bolla più «dentro» (-4 fuori da tutte) e rilievo
    a cupola (ogni bolla è una mezza sfera alta min(rx, ry) pixel). Calcolata solo nel riquadro di ogni bolla; con
    'periodico' le bolle che escono da un lato rientrano dall'altro."""
    m = np.full((H, W), -4.0, F)
    ril = np.zeros((H, W), F)
    for (cx, cy, rx, ry) in bolle:
        copie = [cx]
        if periodico:
            if cx - rx < 0:
                copie.append(cx + W)
            if cx + rx > W:
                copie.append(cx - W)
        for x0 in copie:
            i0, i1 = max(0, int(x0 - rx) - 1), min(W, int(x0 + rx) + 2)
            j0, j1 = max(0, int(cy - ry) - 1), min(H, int(cy + ry) + 2)
            if i1 <= i0 or j1 <= j0:
                continue
            xs = (np.arange(i0, i1, dtype=F) + 0.5 - x0) / rx
            ys = (np.arange(j0, j1, dtype=F) + 0.5 - cy) / ry
            d = 1 - (xs[None, :] ** 2 + ys[:, None] ** 2)
            m[j0:j1, i0:i1] = np.maximum(m[j0:j1, i0:i1], d)
            ril[j0:j1, i0:i1] = np.maximum(ril[j0:j1, i0:i1], np.sqrt(np.clip(d, 0, 1)) * min(rx, ry))
    return m, ril


def cumulo(rng, th0, el0, el1, largo):
    """un cumulo torreggiante in bolle (θ, el, rθ, rel) in gradi: poche masse grandi e diverse impilate che salgono
    (spostate a destra e a sinistra, più strette in alto), ognuna orlata di bolle piccole sulla metà alta e qualcuna sui
    fianchi (il cavolfiore); in cima la cupola più tonda. Le bolle piccole stanno sul bordo delle grandi: il profilo
    resta quello di una torre (niente orecchie)."""
    out = []
    H = el1 - el0
    masse = []
    r = largo * 0.6 * rng.uniform(0.92, 1.08)
    el = el0 + r * 0.5
    while True:
        c = th0 + rng.uniform(-0.18, 0.18) * largo * (0.4 + 0.6 * (el - el0) / H)
        if el + r >= el1:
            el = el1 - r
            masse.append((c, el, r))
            break
        masse.append((c, el, r))
        t = (el - el0) / H
        r2 = largo * (0.6 - 0.24 * min(1.0, t + 0.15)) * rng.uniform(0.85, 1.1)
        el += (r + r2) * rng.uniform(0.4, 0.5)
        r = r2
    for k, (c, el, r) in enumerate(masse):
        out.append((c, el, r, r * rng.uniform(0.88, 1.0)))
        nb = int(rng.integers(8, 13))
        for i in range(nb):
            a = math.radians(8 + 164 * (i + rng.uniform(-0.3, 0.3)) / (nb - 1))
            rb = r * rng.uniform(0.17, 0.3)
            dd = r * rng.uniform(0.8, 0.92)
            out.append((c + math.cos(a) * dd, el + math.sin(a) * dd * 0.95, rb, rb * rng.uniform(0.85, 1.05)))
        for s in (-1, 1):                                   # due bozzi sui fianchi, sotto il mezzo
            if rng.random() < 0.7:
                a = math.radians(rng.uniform(-35, 0))
                rb = r * rng.uniform(0.2, 0.3)
                out.append((c + s * math.cos(a) * r * 0.86, el + math.sin(a) * r * 0.86, rb, rb))
    # la base larga e bassa che affonda nel mare di nuvole
    for j in range(5):
        rb = largo * rng.uniform(0.32, 0.5)
        out.append((th0 + (j - 2) * largo * 0.4 + rng.uniform(-0.1, 0.1) * largo, el0 + rb * 0.3, rb * 1.2, rb * 0.6))
    return out


def cielo_torri(W=2048, H=1024):
    arco = Arco(CI_TORRI['R'], CI_TORRI['y0'], CI_TORRI['y1'], W, H)
    tela = TelaArco(arco)
    rng = np.random.default_rng(301)
    R = arco.R
    yq = lambda el: 3.5 + R * math.tan(math.radians(el))           # quota sull'arco di un'elevazione vista dalla camera
    bolle_g = []
    # (θ, cima, larghezza): due grandi torri ai lati del sole, altre più basse e lontane, due piccole vicino al sole
    for (th, el_top, lg) in [(-30, 12.5, 6.0), (-41, 7.0, 3.8), (25, 11.0, 5.6), (36.5, 6.5, 3.5), (-56, 13.5, 6.2),
                             (54, 12.5, 6.0), (-81, 9.5, 5.0), (80, 10.5, 5.0), (-102, 7.5, 4.6), (102, 7.0, 4.6),
                             (-67, 5.5, 3.3), (67, 6.0, 3.3), (12.5, 3.6, 2.5), (-17.5, 3.0, 2.3)]:
        bolle_g += cumulo(rng, th, -2.4, el_top, lg)
    # cuscini bassi lungo tutto l'orizzonte: il bordo lontano del mare di nuvole
    for th in np.arange(-112, 113, 1.9):
        r = rng.uniform(1.0, 2.4)
        bolle_g.append((th + rng.uniform(-0.8, 0.8), -1.4 + rng.uniform(-0.3, 0.7), r, r * rng.uniform(0.4, 0.7)))
    K = tela.K
    bolle = []
    for (t, e, rt, re) in bolle_g:
        cx, cy = tela.px(t, yq(e))
        bolle.append((float(cx), float(cy), rt * K, re * K))
    m, ril = bolle_px(tela.H, tela.W, bolle)
    n1 = rumore(tela.H, tela.W, 22, 302, 4) - 0.5
    n2 = rumore(tela.H, tela.W, 6, 303, 3) - 0.5
    dens = ss(-0.02, 0.08, m + n1 * 0.14 + n2 * 0.08)
    dens = dens * ss(yq(-3.8), yq(-1.8), tela.Y)                 # la base affonda nella foschia del mare di nuvole
    # rilievo: cupole delle bolle (in pixel) più i lobi piccoli del rumore
    rp = sfoca(ril, 1.5) + n2 * 3 + n1 * 6
    N = normali(rp, 1.0)
    # controluce: il sole è dietro le torri, basso. Le facce verso di noi sono in ombra (lilla), le facce che guardano
    # il sole prendono la pesca e l'oro, l'orlo verso il sole e le cime si accendono.
    lato = np.clip((CI_SOLE[0] - tela.TH) / 5, -1, 1)
    Lx, Ly, Lz = lato * 0.85, np.full_like(lato, 0.4), np.full_like(lato, -0.3)
    nL = np.sqrt(Lx * Lx + Ly * Ly + Lz * Lz)
    dif = (N[..., 0] * Lx + N[..., 1] * Ly + N[..., 2] * Lz) / nL
    vicino_sole = np.exp(-((tela.TH - CI_SOLE[0]) / 30) ** 2)
    alt = np.clip((tela.Y - yq(-1.5)) / (yq(13) - yq(-1.5)), 0, 1)
    c = mix(tinta(dens, colore('#9b86b0')), tinta(dens, colore('#c896b0')), ss(-0.5, -0.05, dif))
    c = mix(c, tinta(dens, colore('#e6a3a2')), ss(-0.1, 0.3, dif))
    c = mix(c, tinta(dens, colore('#ffc893')), ss(0.25, 0.65, dif) * (0.5 + 0.5 * vicino_sole))
    c = mix(c, c * colore('#c4b6e4') * 1.05, ss(0.45, 0.0, alt) * 0.45)    # basi più fredde
    c = mix(c, c * colore('#ffecd0') * 1.12, ss(0.5, 1.0, alt) * 0.4)     # cime più calde
    rim = np.maximum(bordi_luce(dens, (-1.0, -0.3), 3.0, 1.2) * (tela.TH > CI_SOLE[0]),
                     bordi_luce(dens, (1.0, -0.3), 3.0, 1.2) * (tela.TH <= CI_SOLE[0]))
    rim = np.maximum(rim, bordi_luce(dens, (0.0, -1.0), 2.0, 1.0) * 0.55)
    c = mix(c, tinta(dens, colore('#fff0c4')), np.clip(rim * (0.65 + 0.6 * vicino_sole), 0, 1))
    orizz = ci_orizzonte(tela.TH)
    c = mix(c, orizz, ss(0.42, 0.0, alt) * 0.55 + 0.08)             # foschia in basso e in lontananza
    c = c * grana(tela.H, tela.W, 305, 0.025)[..., None]
    out = tela.al_livello(np.concatenate([c, dens[..., None]], -1))
    return arco, out[..., :3], out[..., 3]


# ---- Rete delle crepe del cielo ----
CR_EPI = [(-16.0, 11.5, 1.0), (14.0, 10.0, 0.72), (-41.0, 14.0, 0.55), (48.0, 12.5, 0.55), (-74.0, 9.0, 0.4), (82.0, 15.0, 0.35)]
CR_W_MIN = 0.045               # mezza larghezza minima di una crepa (gradi)
CR_W = (2048, 768)             # pixel della mappa delle crepe


def rete_crepe():
    """crepe come in un vetro colpito: da ogni epicentro crepe radiali lunghe e dritte con qualche piega secca, pochi
    anelli spezzati (corde dritte tra due radiali vicine) solo vicino al centro, qualche scheggia mancante attorno al
    buco; poche lunghe crepe che attraversano la volta da un epicentro all'altro. Il primo epicentro è il più grande.
    Torna (crepe, buchi): crepe = [(punti [(yaw, el)], mezze larghezze, distanza lungo all'inizio)], buchi = poligoni."""
    rng = np.random.default_rng(779)
    crepe, buchi = [], []

    def ce(el):
        return max(0.35, math.cos(math.radians(el)))

    def a_cielo(ey, ee, x, y):                      # coordinate locali (gradi «veri») → yaw, el
        return (ey + x / ce(ee + y), ee + y)

    rami = []                                       # biforcazioni: (ey, ee, x, y, angolo, lunghezza, larghezza, distanza)

    def radiale(ey, ee, a, r0, lung, w0, x0=None, y0=None, L0=None, rami_ok=True):
        x, y = (math.cos(math.radians(a)) * r0, math.sin(math.radians(a)) * r0) if x0 is None else (x0, y0)
        ang = a
        L = r0 if L0 is None else L0
        Lfin = L + lung if L0 is not None else lung
        loc, ws = [(x, y)], [max(CR_W_MIN, w0)]
        while L < Lfin:
            st = rng.uniform(0.9, 1.7)
            ang += rng.normal(0, 0.7)
            if rng.random() < 0.09:
                ang += rng.choice([-1, 1]) * rng.uniform(5, 12)        # piega secca
            ang += (a - ang) * 0.06                                    # resta radiale
            x += math.cos(math.radians(ang)) * st
            y += math.sin(math.radians(ang)) * st
            L += st
            if ee + y < -1.2 or ee + y > CR_EL[1] - 2:
                break
            loc.append((x, y))
            w = max(CR_W_MIN, w0 * max(0.0, 1 - (L - (L0 or 0)) / max(1e-3, Lfin - (L0 or 0))) ** 0.75)
            ws.append(w)
            if rami_ok and L > r0 + 3 and Lfin - L > 6 and rng.random() < 0.035:
                rami.append((ey, ee, x, y, ang + rng.choice([-1, 1]) * rng.uniform(16, 32), (Lfin - L) * rng.uniform(0.3, 0.6), w * 0.7, L))
        return loc, ws

    def incrocio(loc, rr):
        """punto (locale) dove la radiale attraversa il raggio rr."""
        for i in range(len(loc) - 1):
            r1, r2 = math.hypot(*loc[i]), math.hypot(*loc[i + 1])
            if (r1 - rr) * (r2 - rr) <= 0 and r1 != r2:
                t = (rr - r1) / (r2 - r1)
                return (loc[i][0] + (loc[i + 1][0] - loc[i][0]) * t, loc[i][1] + (loc[i + 1][1] - loc[i][1]) * t)
        return None

    for k, (ey, ee, f) in enumerate(CR_EPI):
        n = int(round(5 + 6 * f)) + (3 if k == 0 else 0)
        passo_a = 360 / n
        a0 = rng.uniform(0, 360)
        angoli = [(a0 + i * passo_a + rng.uniform(-0.3, 0.3) * passo_a) % 360 for i in range(n)]
        r_buco = 0.45 + 1.3 * f + (0.8 if k == 0 else 0.0)        # il buco grande: quasi 5° di apertura
        anelli = [r_buco * 1.8, r_buco * 3.0] if k == 0 else ([r_buco * 1.9] if f > 0.6 else [])
        prob = [0.8, 0.5] if k == 0 else [0.5]
        w0 = 0.06 + 0.17 * f
        locali = []
        for i, a in enumerate(angoli):
            lung = (8 + 22 * f) * rng.uniform(0.6, 1.2) * (1.5 if i % 2 == 0 else 0.8)
            if 200 < a < 340:                                     # verso il basso: fino all'orizzonte
                lung = max(lung, (ee + 2) * 1.35)
            if 60 < a < 120:                                      # verso l'alto: lunghe, per le inquadrature alte
                lung = max(lung, 22 + 30 * f)
            loc, ws = radiale(ey, ee, a, r_buco * 0.7, lung, w0)
            locali.append(loc)
            crepe.append(([a_cielo(ey, ee, *p) for p in loc], ws, r_buco * 0.7))
        for ka, rr in enumerate(anelli):
            for i in range(n):
                if rng.random() > prob[ka]:
                    continue
                p, q = incrocio(locali[i], rr), incrocio(locali[(i + 1) % n], rr)
                if p is None or q is None:
                    continue
                m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
                m = (m[0] * (1 + rng.uniform(0.0, 0.1)), m[1] * (1 + rng.uniform(0.0, 0.1)))
                w = max(CR_W_MIN, w0 * 0.4)
                crepe.append(([a_cielo(ey, ee, *p), a_cielo(ey, ee, *m), a_cielo(ey, ee, *q)], [w, w, w], rr))
        # il buco: poligono a stella con le punte lungo le radiali
        poli = []
        for i, a in enumerate(angoli):
            r = r_buco * rng.uniform(1.0, 1.3)
            poli.append(a_cielo(ey, ee, math.cos(math.radians(a)) * r, math.sin(math.radians(a)) * r))
            a2 = a + ((angoli[(i + 1) % n] - a) % 360) / 2
            r = r_buco * rng.uniform(0.5, 0.8)
            poli.append(a_cielo(ey, ee, math.cos(math.radians(a2)) * r, math.sin(math.radians(a2)) * r))
        buchi.append(poli)
        # schegge mancanti: celle del primo anello
        if f >= 0.7 and anelli:
            for i in rng.choice(n, 3 if f > 0.9 else 1, replace=False):
                A, B = locali[i], locali[(i + 1) % n]
                p, q = incrocio(A, anelli[0]), incrocio(B, anelli[0])
                if p is None or q is None:
                    continue
                buchi.append([a_cielo(ey, ee, *A[0]), a_cielo(ey, ee, *p), a_cielo(ey, ee, *q), a_cielo(ey, ee, *B[0])])

    for (ey, ee, x, y, ang, lung, w, L) in rami:
        loc, ws = radiale(ey, ee, ang, 0, lung, w, x0=x, y0=y, L0=L, rami_ok=False)
        if len(loc) > 1:
            crepe.append(([a_cielo(ey, ee, *p) for p in loc], ws, L))

    def traversa(P, Q, w, a0):
        pts, ws = [P], [w]
        n = int(math.hypot(Q[0] - P[0], Q[1] - P[1]) / 2.5) + 2
        arco_ = rng.uniform(0.8, 2.2)
        for i in range(1, n):
            t = i / n
            x = P[0] + (Q[0] - P[0]) * t + rng.normal(0, 0.06)
            y = P[1] + (Q[1] - P[1]) * t + math.sin(t * math.pi) * arco_ + rng.normal(0, 0.05)
            pts.append((x, y))
            ws.append(max(CR_W_MIN, w * (1 - 0.6 * math.sin(t * math.pi))))
        pts.append(Q)
        ws.append(w)
        crepe.append((pts, ws, a0))
    E = CR_EPI
    for (i, j, w) in [(0, 1, 0.08), (0, 2, 0.06)]:
        (ay, ae, fa), (by, be, fb) = E[i], E[j]
        s = 1 if by > ay else -1
        P = (ay + s * (0.45 + 1.3 * fa) * 1.2, ae + rng.uniform(0.3, 1.2))
        Q = (by - s * (0.45 + 1.3 * fb) * 1.2, be + rng.uniform(0.3, 1.0))
        traversa(P, Q, w, 2.0)
    return crepe, buchi


def cielo_crepe(S=4):
    """mappa delle crepe (RGB, senza perdite): R = distanza con segno dal bordo (0.5 sul bordo, meno dentro; ±1.2°),
    G = distanza lungo la crepa dall'epicentro (/120°), B = numero del frammento di cielo spostato (0 = nessuno)."""
    W, H = CR_W
    crepe, buchi = rete_crepe()
    Ws, Hs = W * S, H * S
    kx = Ws / (CR_YAW[1] - CR_YAW[0])
    ky = Hs / (CR_EL[1] - CR_EL[0])
    px = lambda p: ((p[0] - CR_YAW[0]) * kx, (CR_EL[1] - p[1]) * ky)
    mask = np.zeros((Hs, Ws), np.uint8)
    for pts, ws, a0 in crepe:
        for i in range(len(pts) - 1):
            a, b = px(pts[i]), px(pts[i + 1])
            sp = max(1, int(round((ws[i] + ws[i + 1]) * ky)))
            cv2.line(mask, (int(a[0] * 4), int(a[1] * 4)), (int(b[0] * 4), int(b[1] * 4)), 255, sp, cv2.LINE_AA, 2)
    for poli in buchi:
        P = np.array([px(p) for p in poli]) * 16
        cv2.fillPoly(mask, [np.round(P).astype(np.int32)], 255, cv2.LINE_AA, 4)
    dentro = (mask > 127).astype(np.uint8)
    d_fuori = cv2.distanceTransform(1 - dentro, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    d_dentro = cv2.distanceTransform(dentro, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    sdf = cv2.resize((d_fuori - d_dentro) / ky, (W, H), interpolation=cv2.INTER_AREA)
    cop = cv2.resize(mask.astype(F) / 255, (W, H), interpolation=cv2.INTER_AREA)
    del mask, dentro, d_fuori, d_dentro
    # distanza lungo la crepa: tratti disegnati a pezzetti di 0.25° col loro valore, poi il valore della sorgente più
    # vicina a ogni pixel
    kxc, kyc = W / (CR_YAW[1] - CR_YAW[0]), H / (CR_EL[1] - CR_EL[0])
    pxc = lambda p: ((p[0] - CR_YAW[0]) * kxc, (CR_EL[1] - p[1]) * kyc)
    lungo = np.zeros((H, W), F)
    for pts, ws, a0 in crepe:
        L = a0
        for i in range(len(pts) - 1):
            seg = math.hypot((pts[i + 1][0] - pts[i][0]) * max(0.35, math.cos(math.radians(pts[i][1]))), pts[i + 1][1] - pts[i][1])
            m = max(1, int(seg / 0.25))
            for s in range(m):
                t0, t1 = s / m, (s + 1) / m
                pa = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t0, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t0)
                pb = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t1, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t1)
                a, b = pxc(pa), pxc(pb)
                cv2.line(lungo, (int(round(a[0])), int(round(a[1]))), (int(round(b[0])), int(round(b[1]))), float(L + seg * t0) + 1e-3, 1, cv2.LINE_8)
            L += seg
    for poli in buchi:
        P = np.array([pxc(p) for p in poli])
        cv2.fillPoly(lungo, [np.round(P).astype(np.int32)], 0.0)
    sorg = lungo > 0
    _, lab = cv2.distanceTransformWithLabels((~sorg).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(sorg)
    val = np.zeros(lab.max() + 1, F)
    val[lab[ys, xs]] = lungo[ys, xs]
    lungo_tutto = val[lab]
    # frammenti spostati: le celle chiuse dalle crepe vicino agli epicentri; il pixel nella crepa prende il numero
    # della cella più vicina (così il confine cade in mezzo alla crepa, dove si vede l'altro cielo)
    libero = (cop < 0.15).astype(np.uint8)
    n, comp, stat, cen = cv2.connectedComponentsWithStats(libero, connectivity=4)
    yaw_px = CR_YAW[0] + (np.arange(W) + 0.5) / kxc
    el_px = CR_EL[1] - (np.arange(H) + 0.5) / kyc
    num = np.zeros(n, np.int32)
    k = 0
    for c in range(1, n):
        area = stat[c, cv2.CC_STAT_AREA]
        if area < 25 or area > 12000:
            continue
        cx, cy = cen[c]
        y0, e0 = yaw_px[min(W - 1, int(cx))], el_px[min(H - 1, int(cy))]
        vic = min(math.hypot((y0 - ey) * math.cos(math.radians(e0)), e0 - ee) / (5 + 13 * f) for ey, ee, f in CR_EPI)
        if vic > 1.0:
            continue
        k += 1
        num[c] = 1 + (k - 1) % 250
    fram_lib = num[comp] * libero
    _, lab2 = cv2.distanceTransformWithLabels(1 - libero, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(libero)
    val2 = np.zeros(lab2.max() + 1, np.int32)
    val2[lab2[ys, xs]] = fram_lib[ys, xs]
    fram = val2[lab2].astype(np.uint8)
    print(f'  crepe: {len(crepe)} tratti, {len(buchi)} buchi, {k} frammenti spostati')
    R = np.clip(0.5 + sdf / (2 * 1.2), 0, 1)
    G = np.clip(lungo_tutto / CR_LUNGO, 0, 1)
    return np.stack([np.round(R * 255), np.round(G * 255), fram], -1).astype(np.uint8)


def anteprima_crepe(dir_out, rgb8):
    """il cielo con le crepe (come le disegna lo shader, semplificato) tra yaw -60…60 ed el -5…30."""
    W, H = 1600, 640
    yaw = np.linspace(-60, 60, W).astype(F)
    el = np.linspace(30, -5, H).astype(F)
    Y, E = np.meshgrid(yaw, el)
    c = ci_cielo(Y, E)
    Wc, Hc = CR_W
    u = (Y - CR_YAW[0]) / (CR_YAW[1] - CR_YAW[0]) * Wc - 0.5
    v = (CR_EL[1] - E) / (CR_EL[1] - CR_EL[0]) * Hc - 0.5
    m = cv2.remap(rgb8.astype(F) / 255, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
    sdf = (m[..., 0] - 0.5) * 2 * 1.2
    dentro = ss(0.02, -0.02, sdf)
    alone = np.exp(-np.maximum(sdf, 0) / 0.18)
    c = mix(c, c * colore('#d8c8ff'), alone * 0.35)
    c = c * (1 - 0.18 * np.exp(-((sdf - 0.1) / 0.05) ** 2))[..., None]
    c = mix(c, tinta(sdf, colore('#120c34')), dentro)
    c = mix(c, tinta(sdf, colore('#eefcff')), np.exp(-(sdf / 0.04) ** 2) * 0.95)
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(os.path.join(dir_out, 'crepe_anteprima.png'))
    fr = cv2.remap(rgb8[..., 2].astype(F), u.astype(np.float32), v.astype(np.float32), cv2.INTER_NEAREST)
    pal = (np.random.default_rng(1).random((256, 3)) * 0.7 + 0.3)
    pal[0] = 0
    Image.fromarray((pal[fr.astype(int)] * 255).astype(np.uint8)).save(os.path.join(dir_out, 'crepe_frammenti.png'))


# ---- Il mare di nuvole: due fasce di cuscini che scorrono (controluce: corpo lilla e rosa, cime orlate d'oro) ----
def fascia_cuscini(W, H, seme, n, alt, colori):
    """fila di cuscini di nuvola che si ripete in orizzontale: un muro di nuvola con la cima ondulata (n gobbe grandi di
    altezza molto diversa, qualche tratto basso) orlata di bolle piccole e fitte che si sovrappongono (il cavolfiore);
    sotto la cima la nuvola è piena e sfuma nella foschia."""
    rng = np.random.default_rng(seme)
    Y, X = np.mgrid[0:H, 0:W].astype(F)
    v = 1 - Y / H                                   # 0 in basso, 1 in alto
    # profilo della cima (pixel dal basso), periodico: gobbe larghe + ondine
    u = (np.arange(W) + 0.5) / W
    prof = np.zeros(W, F)
    for k, amp in [(n, 0.5), (n * 2 + 1, 0.22), (n * 3 + 2, 0.12)]:
        for _ in range(2):
            prof += amp * np.sin(2 * math.pi * (k * u + rng.uniform(0, 1))) * rng.uniform(0.5, 1.0)
    prof = (prof - prof.min()) / (prof.max() - prof.min())
    prof = H * alt * (0.32 + 0.68 * prof ** 1.3)
    bolle = []
    x = 0.0
    while x < W:
        i = int(x) % W
        r = (10 + 26 * rng.random() ** 1.5) * (0.6 + 0.6 * prof[i] / (H * alt))
        cy = H - prof[i] + r * rng.uniform(0.75, 0.95)
        bolle.append((x, cy, r * rng.uniform(1.0, 1.35), r))
        # sotto la cima il corpo è fatto di gobbe sovrapposte fino al piede (si vede quando lo si guarda dall'alto)
        yy, rr = cy, r
        while yy < H + rr:
            r2 = min(40.0, rr * rng.uniform(0.9, 1.25))
            yy += rr * rng.uniform(0.75, 1.15)
            bolle.append((x + rng.uniform(-0.7, 0.7) * rr, yy, r2 * rng.uniform(1.1, 1.45), r2))
            rr = r2
        x += r * rng.uniform(0.55, 0.85)
    m, ril = bolle_px(H, W, bolle, periodico=True)
    # sotto la cima la nuvola è piena
    cima = (H - prof)[None, :]
    pieno = np.clip((Y - cima - 14) / 12, -4, 1)
    m = np.maximum(m, pieno)
    ril = np.maximum(ril, np.clip((Y - cima) * 0.25, 0, 5))
    n1 = rumore(H, W, W / 64, seme + 1, 4, ripeti=True) - 0.5
    n2 = rumore(H, W, W / 200, seme + 3, 3, ripeti=True) - 0.5
    dens = ss(-0.03, 0.06, m + n1 * 0.1 + n2 * 0.05)                 # piena fino in fondo: il piede è sotto il mare
    N = normali(sfoca(ril, 1.2) + n1 * 4 + n2 * 2, 1.0)
    dif = luce(N, (0.0, 0.75, -0.3))
    va = v / alt + n1 * 0.15                                    # quota relativa: in basso ombra, in alto luce
    c = mix(tinta(v, colori[0]), tinta(v, colori[1]), ss(0.1, 0.6, va))
    c = mix(c, tinta(v, colori[2]), ss(0.2, 0.75, dif) * ss(0.3, 0.75, va) * 0.95)
    # le gobbe del corpo: la cima di ognuna prende un po' di luce, il sotto e le pieghe tra l'una e l'altra in ombra
    c = mix(c, mix(tinta(v, colori[1]), tinta(v, colori[2]), 0.4), ss(0.3, 0.85, dif) * (1 - ss(0.3, 0.75, va)) * 0.55)
    c = c * (0.88 + 0.18 * ss(0.1, 0.8, dif))[..., None]
    dog = sfoca(ril, 1.0) - sfoca(ril, 4.0)
    piega = np.maximum(ss(6.0, 0.0, sfoca(ril, 2.0)) * ss(0.25, 0.6, va), ss(-0.3, -2.5, dog))
    c = mix(c, tinta(v, colori[0]) * 0.9, piega * 0.45)
    rim = bordi_luce(dens, (0.0, -1.0), 2.5, 1.0)
    c = mix(c, tinta(v, colori[3]), rim * 0.9)
    c = c * grana(H, W, seme + 2, 0.025, ripeti=True)[..., None]
    return c, dens


def cielo_mare():
    a = fascia_cuscini(2048, 256, 401, 9, 0.9, [colore('#a48fb8'), colore('#dea6b0'), colore('#fbc7a2'), colore('#ffe8b8')])
    b = fascia_cuscini(2048, 256, 402, 13, 0.85, [colore('#b29bc0'), colore('#e8b4b4'), colore('#fdd0aa'), colore('#fff0c8')])
    return a, b


def genera_cielo(dir_ant=None):
    print('cielo')
    salva('cielo_cielo.webp', cielo_cielo(), qualita=94)
    nr, na = cuci_x(*cielo_nuvole())
    salva('cielo_nuvole.webp', nr, na, qualita=92)
    arco, c, a = cielo_torri()
    salva('cielo_torri.webp', c, a, qualita=92)
    cr = cielo_crepe()
    salva_lossless('cielo_crepe.webp', cr)
    if dir_ant:
        anteprima_crepe(dir_ant, cr)
    (ar, aa), (br, ba) = cielo_mare()
    salva('cielo_mare1.webp', *cuci_x(ar, aa), qualita=92)
    salva('cielo_mare2.webp', *cuci_x(br, ba), qualita=92)


# =============================================================================================
# GIARDINO DEI PETALI — pomeriggio dorato di primavera: il sole basso a sinistra (dietro il grande ciliegio), foschia
# calda, monti azzurri lontani, colline a terrazze con le siepi e il padiglione sul poggio, la riva lontana dello stagno
# con le azalee. Tre livelli su archi (riva, colline, lontano): lo shader del cielo e quello dell'acqua li leggono col
# raggio (anche riflesso), come le torri del Cielo Spezzato.
# =============================================================================================
GI_SOLE = (-22.0, 8.0)          # yaw, elevazione del sole (gradi): gli stessi numeri sono nel modulo JS
GI_ACQUA = -0.35                # quota dell'acqua dello stagno
GI_RIVA = dict(R=44.0, y0=-1.0, y1=13.0)
GI_COLLINE = dict(R=72.0, y0=-6.0, y1=30.0)
GI_LONTANO = dict(R=400.0, y0=-40.0, y1=110.0)
CAMV = np.array([0.0, 3.5, 14.0])


def gi_orizzonte(yaw):
    dd = np.abs(((np.asarray(yaw, F) - GI_SOLE[0] + 180) % 360) - 180)
    return rampa(dd, [(0, '#ffe4a8'), (14, '#ffdba8'), (32, '#fccfac'), (60, '#f7c5b2'), (100, '#efbfbe'), (180, '#e4bfcc')])


def gi_cielo(yaw, el):
    """oro e crema attorno al sole basso, pesca e rosa più su, poi un lilla e un azzurro polvere allo zenit: più chiaro
    e velato del tramonto del Cielo Spezzato (è primavera e c'è foschia)."""
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#f7d8b8'), (-3, '#fddeb6'), (0, '#ffe4b8'), (3, '#fddbb8'), (7, '#facfbc'), (12, '#f4c5c3'),
                      (18, '#e9bccb'), (25, '#d6b7d6'), (33, '#c0b5dc'), (45, '#aab0dc'), (60, '#97a8d8'), (78, '#879dd0')])
    c = mix(alto, gi_orizzonte(yaw), ss(11, -2, el) * 0.8)
    dyaw = (yaw - GI_SOLE[0] + 180) % 360 - 180
    de = el - GI_SOLE[1]
    largo = np.exp(-(dyaw / 44) ** 2 - (np.maximum(de, 0) / 22) ** 2 - (np.minimum(de, 0) / 8) ** 2)
    medio = np.exp(-(dyaw / 15) ** 2 - (de / 8.5) ** 2)
    cuore = np.exp(-(dyaw / 5.5) ** 2 - (de / 4.5) ** 2)
    c = mix(c, colore('#ffdca2'), largo * 0.45)
    c = mix(c, colore('#ffe9b8'), medio * 0.6)
    c = mix(c, colore('#fff7e2'), cuore * 0.85)
    return c


def giardino_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = gi_cielo(Y, E)
    v = rumore(H, W, 128, 1511, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.04 * ss(-5, 14, E)[..., None])
    return np.clip(c, 0, 1)


def giardino_nuvole(W=2048, H=1024):
    """cumuli bassi e morbidi sopra le colline, accesi da sotto dal sole basso, qualche banco più alto e due strisce
    sottili: poche, il cielo resta aperto."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    for i, (yc, ec, lg, al, f) in enumerate([(8, 7.5, 13, 3.6, 0.8), (37, 9.0, 17, 4.6, 0.85), (64, 6.0, 11, 3.0, 0.75),
                                             (90, 10.5, 19, 5.0, 0.85), (113, 7.5, 12, 3.2, 0.7), (52, 17, 15, 3.6, 0.55),
                                             (100, 20, 17, 4.0, 0.5), (22, 22, 13, 3.2, 0.45)]):
        dens = np.maximum(dens, D.cumulo(Y, E, yc, ec, lg, al, 1500 + i) * f)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([(30, 29, 26, 1.1, -0.05, 0.3, 0.5), (76, 34, 30, 1.2, -0.04, -0.2, 0.45),
                                                        (106, 27, 20, 0.9, -0.06, 0.0, 0.4), (60, 3.5, 24, 0.5, -0.01, 0.0, 0.45)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=1550 + i) * f)
    n1 = rumore(H, W, 64, 1561, 5, cella_y=40, ripeti=True)
    n2 = rumore(H, W, 16, 1562, 3, ripeti=True)
    dens = np.clip(dens * (0.55 + 0.7 * n1) * (0.85 + 0.3 * n2) - 0.05, 0, 1)
    dens = sfoca(dens, 1.5)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 6), colore('#d2b4c8'), colore('#f5d8d6'), colore('#ffe8c6'), colore('#fff8e6'),
                                       forza_luce=1.0, spessore_px=16, morbido=2.0)
    rgb = mix(rgb, rgb * colore('#d6d4f0') * 1.04, ss(18, 36, E) * 0.4)        # in alto più freddi
    rgb = rgb * grana(H, W, 1563, 0.03, ripeti=True)[..., None]
    alfa = ss(0.03, 0.6, dens) * 0.9 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


def gi_luce_monti(m, ombra, chiaro, caldo, nebbia_d, base_nebbia, yaw_px, seme):
    """tono di un rilievo visto in controluce morbido: lato in luce (verso il sole a sinistra, un po' di traverso) più
    chiaro e caldo, lato in ombra azzurro; filo di luce radente sulle creste; foschia calda verso l'orizzonte con la
    distanza e in basso."""
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    S = D.dir_mondo(GI_SOLE[0], GI_SOLE[1] + 14)
    perp = S[None, None] - np.sum(S * v, -1, keepdims=True) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.8 + np.array([0, 0.6, 0], F) + v * 0.1
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    hh, ww = d.shape
    pa, pb = tratti(hh, ww, 60, 30, 2.5, seme), tratti(hh, ww, -60, 30, 2.5, seme + 1)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * L, -1) + pen * 0.2
    lato = ss(0.05, 0.38, nl)
    c = mix(tinta(d, ombra), tinta(d, chiaro), lato)
    vic = np.exp(-((yaw_px - GI_SOLE[0]) / 32) ** 2)
    c = mix(c, tinta(d, caldo), lato * (0.2 + 0.45 * vic))
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente ** 1.5 * ss(0.4, 0.7, nl) * 2.0, 0, 1)
    c = mix(c, tinta(d, colore('#ffe6c8')), bordo * 0.3)
    c = c * (1 + pen[..., None] * 0.06)
    orizz = gi_orizzonte(yaw_px)
    neb = 1 - np.exp(-np.clip(d - 80, 0, None) / nebbia_d * 1.4)
    neb = np.clip(neb + ss(base_nebbia[1], base_nebbia[0], h) * 0.9 + vic * 0.22, 0, 1)
    return mix(c, orizz * 0.98, neb * 0.85)


def gi_monte(c, yaw, el, d, larg, seme, pend=0.9, denti=0.08):
    """un monte con la cima vista dalla camera di base a (yaw, el), distante d: creste che scendono dalla cima."""
    x, z = d * math.sin(math.radians(yaw)), CAMV[2] - d * math.cos(math.radians(yaw))
    H = CAMV[1] + d * math.tan(math.radians(el)) + 1.0
    r = np.random.default_rng(seme)
    L = H * larg
    rami = [(-30 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-25, 25)),
            (32 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-25, 25)),
            (-100 + r.uniform(-12, 10), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-15, 15)),
            (98 + r.uniform(-10, 12), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-15, 15)),
            (180 + r.uniform(-25, 25), L, 0.2, 0),
            (r.uniform(-6, 6), L * 0.8, 0.08, r.uniform(-12, 12))]
    D.monte(c, x, z, H, rami, seme, pend=pend, denti=denti)


def gi_dosso(c, yaw, el, d, rx, rz, base=-6.0):
    """collina tonda (campana larga) con la cima a (yaw, el) vista dalla camera, distante d."""
    x, z = d * math.sin(math.radians(yaw)), CAMV[2] - d * math.cos(math.radians(yaw))
    H = CAMV[1] + d * math.tan(math.radians(el))
    g = np.exp(-(((c.X - x) / rx) ** 2 + ((c.Z - z) / rz) ** 2) * 1.6)
    c.h = np.maximum(c.h, (base + (H - base) * g).astype(F))


def giardino_lontano(W=2048):
    """monti azzurri lontani (a gruppi, con le cime più alte a destra e a sinistra) e davanti colline tonde e
    verdazzurre; tutto velato di foschia calda, più forte dalla parte del sole."""
    o = GI_LONTANO
    arco = Arco(o['R'], o['y0'], o['y1'], W, altezza_arco(o['R'], o['y0'], o['y1'], W))
    c = Campo(-950, 950, -1000, 250, 2300, 1500, base=-30)
    monti = [(-78, 4.6, 520, 2.1), (-60, 6.2, 540, 2.0), (-46, 4.4, 500, 1.8), (-33, 5.4, 560, 2.2), (-18, 3.6, 520, 2.0),
             (-6, 4.2, 560, 2.4), (8, 3.3, 520, 2.0), (21, 5.6, 540, 2.0), (33, 6.8, 560, 1.9), (47, 5.0, 520, 2.1),
             (62, 6.0, 540, 2.0), (80, 4.4, 520, 2.2), (98, 5.0, 520, 2.2), (-96, 5.2, 520, 2.2)]
    for i, (yaw, el, d, lg) in enumerate(monti):
        gi_monte(c, yaw, el, d, lg, 1600 + i, pend=0.85, denti=0.07)
    k = np.clip((c.h + 20) / 60, 0, 1)
    c.h = (c.h + (creste(c.rumore(70, 1620, 4)) * 6 - 3) * k).astype(F)
    # colline tonde davanti (a 230-320 m)
    for i, (yaw, el, d, rx, rz) in enumerate([(-70, 1.4, 260, 70, 40), (-44, 1.9, 300, 80, 45), (-14, 1.2, 280, 90, 40),
                                              (12, 1.6, 300, 70, 40), (40, 2.0, 270, 75, 45), (70, 1.5, 290, 80, 40)]):
        gi_dosso(c, yaw, el, d, rx, rz)
    m = rilievo_su_arco(arco, c, 150, 900, K=800, vuoto=-24, sfuma=8)
    vicine = ss(380, 330, m['d'])                       # le colline davanti: verdi e più scure
    col_m = gi_luce_monti(m, colore('#8496bd'), colore('#b2b7d4'), colore('#e2c0c4'), 520, (-20, 14), arco.TH, 1641)
    col_c = gi_luce_monti(m, colore('#73919f'), colore('#9fb5a9'), colore('#d6c6a8'), 900, (-24, 4), arco.TH, 1643)
    col = mix(col_m, col_c, vicine)
    col = col * grana(arco.H, W, 1645, 0.03)[..., None]
    return arco, col, m['alfa']


def gi_cielo_rgb(d):
    """il cielo (con le nuvole) nelle direzioni d, per le anteprime."""
    yaw, el = D.yaw_el(d)
    return gi_cielo(yaw, el)


def anteprima_giardino(dir_out, livelli, nome='giardino'):
    """vista della camera di base: cielo, livelli, acqua (riflette il cielo) e cortile grigio."""
    def suolo(x, z, dist, d):
        out = np.zeros(x.shape + (3,), F)
        acqua = z < -6
        yaw, el = D.yaw_el(d)
        rifl = gi_cielo(yaw, -el) * 0.8 + colore('#30504c') * 0.2
        out[:] = colore('#b9ab9c')
        out[acqua] = rifl[acqua]
        return out
    D.componi_anteprima(nome, livelli, gi_cielo_rgb, suolo, dir_out)


def genera_giardino(dir_ant=None, quali=('cielo', 'nuvole', 'lontano')):
    print('giardino')
    livelli = []
    if 'cielo' in quali:
        salva('giardino_cielo.webp', giardino_cielo(), qualita=94)
    if 'nuvole' in quali:
        nr, na = cuci_x(*giardino_nuvole())
        salva('giardino_nuvole.webp', nr, na, qualita=92)
    if 'lontano' in quali:
        arco, c, a = giardino_lontano()
        salva('giardino_lontano.webp', c, a, qualita=92)
        livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
    if dir_ant and livelli:
        anteprima_giardino(dir_ant, livelli)


# =============================================================================================
# COMUNE — atlante dei ciuffi delle chiome (2×2 celle da 256): 0-1 fiori di ciliegio, 2-3 foglie.
# Canali: R = luce dentro il ciuffo (volume illuminato dall'alto e fiorellini), G = ombra tra i fiori/foglie,
# B = vicinanza al bordo della sagoma (1 sul bordo), A = sagoma. Il colore lo mette lo shader.
# =============================================================================================
def ciuffo(seme, fiori=True, N=256, S=2):
    rng = np.random.default_rng(seme)
    M = N * S
    Y, X = np.mgrid[0:M, 0:M].astype(F)
    # inviluppo: unione di 6-8 cerchi attorno al centro (un grappolo irregolare)
    inv = np.full((M, M), -4.0, F)
    cerchi = [(0.5, 0.52, 0.27)]
    for _ in range(int(rng.integers(6, 9))):
        a = rng.uniform(0, 2 * math.pi)
        d = rng.uniform(0.12, 0.24)
        cerchi.append((0.5 + math.cos(a) * d, 0.52 + math.sin(a) * d * 0.85, rng.uniform(0.13, 0.2)))
    for cx, cy, r in cerchi:
        inv = np.maximum(inv, 1 - ((X / M - cx) ** 2 + (Y / M - cy) ** 2) / r ** 2)
    alfa = np.zeros((M, M), F)
    luce_ = np.zeros((M, M), F)
    ombra = np.zeros((M, M), F)
    n_el = 260 if fiori else 300
    for _ in range(n_el):
        x, y = rng.uniform(0.08, 0.92, 2)
        k = int(y * M) * M + int(x * M)
        if inv.flat[min(k, M * M - 1)] < -0.05:
            continue
        cx, cy = int(x * M), int(y * M)
        if fiori:
            r = rng.uniform(0.022, 0.034) * M
            rot = rng.uniform(0, 2 * math.pi)
            # cinque petali (ellissi) attorno al centro, ognuno con la tacca in punta
            for p in range(5):
                a = rot + p * 2 * math.pi / 5
                px_, py_ = cx + math.cos(a) * r * 0.55, cy + math.sin(a) * r * 0.55
                cv2.ellipse(alfa, (int(px_), int(py_)), (int(r * 0.62), int(r * 0.42)), math.degrees(a), 0, 360, 1.0, -1, cv2.LINE_AA)
                cv2.ellipse(luce_, (int(px_), int(py_)), (int(r * 0.5), int(r * 0.32)), math.degrees(a), 0, 360, float(rng.uniform(0.55, 1.0)), -1, cv2.LINE_AA)
            cv2.circle(ombra, (cx, cy), int(r * 0.22), 1.0, -1, cv2.LINE_AA)
        else:
            r = rng.uniform(0.03, 0.05) * M
            a = math.atan2(y - 0.52, x - 0.5) + rng.normal(0, 0.6)
            cv2.ellipse(alfa, (cx, cy), (int(r), int(r * 0.42)), math.degrees(a), 0, 360, 1.0, -1, cv2.LINE_AA)
            cv2.ellipse(luce_, (int(cx - math.sin(a) * r * 0.15), int(cy + math.cos(a) * r * 0.15)), (int(r * 0.8), int(r * 0.2)), math.degrees(a), 0, 360, float(rng.uniform(0.5, 1.0)), -1, cv2.LINE_AA)
    # il riempimento dentro l'inviluppo (il ciuffo non ha buchi grandi al centro)
    pieno = ss(0.12, 0.3, inv)
    alfa = np.maximum(alfa * ss(-0.08, 0.02, inv), pieno * 0.0 + pieno)
    luce_ = np.maximum(luce_, pieno * 0.35 * (0.6 + 0.8 * rumore(M, M, 10, seme + 1, 3)))
    # volume: più chiaro in alto, più scuro in basso e al centro sotto
    vol = np.clip(0.55 + 0.45 * ((0.55 - Y / M) * 1.8) + 0.2 * (inv - 0.4), 0, 1)
    R = np.clip(luce_ * 0.55 + vol * 0.55, 0, 1)
    G = np.clip(ombra * 0.8 + (1 - alfa) * 0.0 + ss(0.3, 0.9, inv) * 0.25 * ss(0.5, 0.75, Y / M), 0, 1)
    a8 = (alfa > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(a8, cv2.DIST_L2, 5) / S
    B = np.clip(1 - dist / 14.0, 0, 1) * alfa
    out = np.stack([R, G, B, np.clip(alfa, 0, 1)], -1)
    return cv2.resize(out, (N, N), interpolation=cv2.INTER_AREA)


def genera_comune():
    print('comune')
    celle = [ciuffo(901, True), ciuffo(902, True), ciuffo(903, False), ciuffo(904, False)]
    atl = np.zeros((512, 512, 4), F)
    for i, c in enumerate(celle):
        x, y = (i % 2) * 256, (i // 2) * 256
        atl[y:y + 256, x:x + 256] = c
    im = Image.fromarray((np.clip(atl, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    p = os.path.join(QUI, 'comune_ciuffi.webp')
    im.save(p, 'WEBP', lossless=True, quality=100, method=6)
    print(f'  comune_ciuffi.webp: 512x512 {os.path.getsize(p) / 1024:.0f} KB')


if __name__ == '__main__':
    args = sys.argv[1:]
    dir_ant = None
    if '--anteprima' in args:
        i = args.index('--anteprima')
        dir_ant = args[i + 1]
        del args[i:i + 2]
    quali = args or ['tutte']
    if 'comune' in quali or 'tutte' in quali:
        genera_comune()
    if 'cielo' in quali or 'tutte' in quali:
        genera_cielo(dir_ant)
    if 'mare' in quali:
        (ar, aa), (br, ba) = cielo_mare()
        salva('cielo_mare1.webp', *cuci_x(ar, aa), qualita=92)
        salva('cielo_mare2.webp', *cuci_x(br, ba), qualita=92)
    if 'crepe' in quali:
        cr = cielo_crepe()
        salva_lossless('cielo_crepe.webp', cr)
        if dir_ant:
            anteprima_crepe(dir_ant, cr)
    if 'giardino' in quali or 'tutte' in quali:
        genera_giardino(dir_ant, ('cielo', 'nuvole', 'lontano', 'colline', 'riva', 'glicine'))
    parti_g = [q[1:] for q in quali if q.startswith('g') and q != 'giardino']
    if parti_g:
        genera_giardino(dir_ant, parti_g)
