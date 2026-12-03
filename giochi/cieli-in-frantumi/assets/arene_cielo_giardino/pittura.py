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
GI_COLLINE = dict(R=72.0, y0=-1.0, y1=31.0)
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
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 6), colore('#b493b6'), colore('#e8c3cf'), colore('#ffe2bc'), colore('#fff6e0'),
                                       forza_luce=1.0, spessore_px=16, morbido=2.0)
    rgb = mix(rgb, rgb * colore('#d6d4f0') * 1.04, ss(18, 36, E) * 0.4)        # in alto più freddi
    rgb = rgb * grana(H, W, 1563, 0.03, ripeti=True)[..., None]
    alfa = ss(0.03, 0.6, dens) * 0.9 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


def gi_foschia(yaw_px):
    """colore della foschia: azzurro lavanda lontano dal sole, crema dorata verso il sole."""
    vic = np.exp(-((np.asarray(yaw_px, F) - GI_SOLE[0]) / 30) ** 2)
    return mix(tinta(vic, colore('#c4c8e2')), tinta(vic, colore('#f8e2c6')), vic), vic


def gi_luce_monti(m, ombra, chiaro, caldo, neb0, neb_base, base_nebbia, yaw_px, seme, neve=None):
    """tono di un rilievo visto in controluce morbido: lato in luce (verso il sole a sinistra, un po' di traverso) più
    chiaro e caldo, lato in ombra azzurro; filo di luce radente sulle creste; foschia (azzurra, dorata verso il sole)
    che cresce in basso. neb0: foschia di fondo, neb_base: quanta in più ai piedi (sotto base_nebbia)."""
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    S = D.dir_mondo(GI_SOLE[0], GI_SOLE[1] + 14)
    perp = S[None, None] - np.sum(S * v, -1, keepdims=True) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.8 + np.array([0, 0.6, 0], F) + v * 0.1
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    hh, ww = d.shape
    pa, pb = tratti(hh, ww, 60, 30, 2.5, seme), tratti(hh, ww, -60, 30, 2.5, seme + 1)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * L, -1) + pen * 0.25
    lato = ss(0.0, 0.4, nl)
    c = mix(tinta(d, ombra), tinta(d, chiaro), lato)
    fo, vic = gi_foschia(yaw_px)
    c = mix(c, tinta(d, caldo), lato * (0.15 + 0.5 * vic))
    if neve is not None:
        q, sotto = neve
        ripido = n[..., 1]
        canali = ss(0.6, 0.68, rumore(hh, ww, 9, seme + 4, 3, cella_y=16))
        sopra = ss(q - 6, q + 6, h + (rumore(hh, ww, 26, seme + 5, 3) - 0.5) * 16)
        nv = sopra * np.maximum(ss(0.74, 0.88, ripido) * 0.8, canali * ss(0.35, 0.55, ripido) * 0.55)
        nv = sfoca(nv, 1.2)
        c = mix(c, mix(tinta(d, sotto), tinta(d, colore('#f6e8ea')), lato), nv * 0.75)
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente ** 1.5 * ss(0.4, 0.7, nl) * 2.0, 0, 1)
    c = mix(c, tinta(d, colore('#ffe8cc')), bordo * (0.2 + 0.3 * vic))
    c = c * (1 + pen[..., None] * 0.07)
    neb = np.clip(neb0 + ss(base_nebbia[1], base_nebbia[0], h) * neb_base + vic * 0.18, 0, 0.92)
    return mix(c, fo, neb)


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
    c = Campo(-1000, 1000, -1050, 250, 2400, 1560, base=-30)
    # la catena di fondo (più chiara) e davanti una catena più bassa e più azzurra; le cime più alte ai lati e una al
    # centro, che si vede nella sella tra le colline
    fondo = [(-92, 7.0, 640, 1.9), (-74, 8.6, 620, 1.7), (-58, 6.4, 640, 1.9), (-40, 7.6, 620, 1.8), (-24, 6.2, 640, 2.0),
             (-9, 7.4, 620, 1.7), (5, 6.0, 640, 1.9), (19, 8.2, 620, 1.8), (34, 9.6, 640, 1.7), (50, 7.4, 620, 1.9),
             (66, 8.8, 640, 1.8), (84, 7.2, 620, 2.0), (102, 7.8, 640, 2.0)]
    for i, (yaw, el, d, lg) in enumerate(fondo):
        gi_monte(c, yaw, el, d, lg, 1600 + i, pend=1.05, denti=0.13)
    davanti = [(-84, 4.2, 470, 2.0), (-63, 4.8, 450, 1.9), (-47, 3.6, 470, 2.1), (-31, 4.4, 450, 2.0), (-16, 3.4, 470, 2.2),
               (-2, 4.6, 450, 1.8), (12, 3.6, 470, 2.0), (27, 5.0, 450, 1.9), (44, 4.2, 470, 2.0), (60, 5.2, 450, 1.9),
               (78, 4.0, 470, 2.1), (96, 4.6, 450, 2.0)]
    for i, (yaw, el, d, lg) in enumerate(davanti):
        gi_monte(c, yaw, el, d, lg, 1660 + i, pend=1.0, denti=0.12)
    k = np.clip((c.h + 20) / 60, 0, 1)
    c.h = (c.h + (creste(c.rumore(60, 1620, 4)) * 7 + creste(c.rumore(18, 1621, 3)) * 2.5 - 4.5) * k).astype(F)
    # colline tonde davanti (a 230-320 m), coperte di bosco (bozzi piccoli)
    for i, (yaw, el, d, rx, rz) in enumerate([(-70, 1.6, 260, 70, 40), (-44, 2.2, 300, 80, 45), (-14, 1.3, 280, 90, 40),
                                              (12, 1.7, 300, 70, 40), (40, 2.3, 270, 75, 45), (70, 1.7, 290, 80, 40)]):
        gi_dosso(c, yaw, el, d, rx, rz)
    bosco = np.clip((360 - np.hypot(c.X, c.Z - CAMV[2])) / 40, 0, 1) * np.clip((c.h + 4) / 6, 0, 1)
    c.h = (c.h + (c.rumore(7, 1622, 3) - 0.5) * 2.2 * bosco).astype(F)
    m = rilievo_su_arco(arco, c, 150, 900, K=900, vuoto=-24, sfuma=8)
    dist = m['d']
    vicine = ss(390, 340, dist)                         # le colline davanti: verdazzurre e più scure
    davanti_ = ss(560, 520, dist) * (1 - vicine)         # la catena davanti
    col_f = gi_luce_monti(m, colore('#8090c0'), colore('#b4bddf'), colore('#ead0cc'), 0.42, 0.45, (-10, 30), arco.TH, 1641,
                          neve=(60.0, colore('#c2c8e6')))
    col_d = gi_luce_monti(m, colore('#6a7fb2'), colore('#9aa9d4'), colore('#dcc2c8'), 0.32, 0.5, (-14, 22), arco.TH, 1643)
    col_c = gi_luce_monti(m, colore('#5f7f96'), colore('#89a6a4'), colore('#d4c8a8'), 0.22, 0.55, (-18, 6), arco.TH, 1645)
    col = mix(mix(col_f, col_d, davanti_), col_c, vicine)
    col = col * grana(arco.H, W, 1647, 0.03)[..., None]
    return arco, col, m['alfa']


# ---- Strumenti per dipingere sulla tela di un arco (angolo uniforme): rilievo, proiezione, bolle con la luce ----
def rilievo_tela(tela, quota, d0, d1, K=700, ss_=2, e=0.5):
    """come dipingi.rilievo_su_arco, ma sulla tela uniforme nell'angolo (così alberi e padiglione si disegnano sopra
    con le stesse coordinate): per ogni colonna si cammina lungo il raggio dalla camera e si tiene il primo campione
    che copre ogni riga."""
    a = tela.a
    W2, H2 = tela.W * ss_, tela.H * ss_
    th = np.radians((np.arange(W2) + 0.5) / (ss_ * tela.K) - TH_MAX)
    yr = a.y1 - (np.arange(H2) + 0.5) / (ss_ * tela.Ky)
    dk = d0 * (d1 / d0) ** (np.arange(K) / (K - 1))
    X = (CAMV[0] + np.sin(th)[None] * dk[:, None]).astype(F)
    Z = (CAMV[2] - np.cos(th)[None] * dk[:, None]).astype(F)
    Hh = quota(X, Z)
    ya = CAMV[1] + a.R * (Hh - CAMV[1]) / dk[:, None]
    Ym = np.maximum.accumulate(ya, axis=0)
    idx = np.empty((H2, W2), np.int32)
    for j in range(W2):
        idx[:, j] = np.searchsorted(Ym[:, j], yr, side='left')
    dy = 1 / (ss_ * tela.Ky)
    alfa = np.clip((Ym[-1][None, :] - yr[:, None]) / dy + 0.5, 0, 1).astype(F)
    k = np.minimum(idx, K - 1)
    prendi = lambda A: np.take_along_axis(A, k, axis=0)
    hx = (quota(X + e, Z) - quota(X - e, Z)) / (2 * e)
    hz = (quota(X, Z + e) - quota(X, Z - e)) / (2 * e)
    n = np.stack([-prendi(hx), np.ones((H2, W2), F), -prendi(hz)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    mappe = dict(alfa=alfa, x=prendi(X), z=prendi(Z), h=prendi(Hh), d=dk[k].astype(F))
    giu = lambda A: cv2.resize(A.astype(F), (tela.W, tela.H), interpolation=cv2.INTER_AREA)
    out = {kk: giu(v) for kk, v in mappe.items()}
    nn = giu(n)
    out['n'] = nn / np.linalg.norm(nn, axis=-1, keepdims=True)
    v = np.stack([CAMV[0] - out['x'], CAMV[1] - out['h'], CAMV[2] - out['z']], -1)
    out['v'] = v / np.linalg.norm(v, axis=-1, keepdims=True)
    return out


def gi_proietta(tela, P):
    """punto del mondo → (colonna, riga) sulla tela dell'arco, distanza dalla camera di base e pixel per metro."""
    P = np.asarray(P, F)
    d = P - CAMV
    dist = float(np.linalg.norm(d))
    th, y = D.su_arco(CAMV, (d / dist)[None], tela.a.R)
    cx, cy = tela.px(th[0], y[0])
    return float(cx), float(cy), dist, tela.K * 57.29578 / dist


GI_TONI_ALBERI = {
    # ombra, medio, luce, bordo (controluce), celle dell'atlante dei ciuffi (come le chiome 3D)
    'ciliegio': ('#b07294', '#e3a2bf', '#ffd9e6', '#fff2e2', (0, 1)),
    'ciliegio_chiaro': ('#bf8daa', '#eebcd0', '#fff0f3', '#fff6e8', (0, 1)),
    'verde': ('#4b6a4a', '#789760', '#b6cc84', '#f2e8b8', (2, 3)),
    'scuro': ('#31493f', '#486552', '#6f8a66', '#ddd5a8', (2, 3)),
    'acero': ('#4a1a2c', '#a8384e', '#f08e70', '#ffd4ac', (2, 3)),
}
GI_CHIAVE = np.array([-0.55, 0.65, 0.5]) / np.linalg.norm([-0.55, 0.65, 0.5])
_GI_CIUFFI = []


def gi_ciuffi():
    if not _GI_CIUFFI:
        img = np.asarray(Image.open(os.path.join(QUI, 'comune_ciuffi.webp')).convert('RGBA'), F) / 255
        _GI_CIUFFI.extend(img[(i // 2) * 256:(i // 2 + 1) * 256, (i % 2) * 256:(i % 2 + 1) * 256].copy() for i in range(4))
    return _GI_CIUFFI


def gi_foschia_punto(dist, yaw, y=5.0):
    """foschia di un punto dipinto: cresce con la distanza (da 44 m), verso il sole e in basso tra le colline."""
    fo, vic = gi_foschia(np.array([yaw], F))
    k = float(np.clip(0.02 + (dist - 44) / 330 + vic[0] * 0.1 + float(ss(3.0, -1.0, y)) * 0.12 * float(ss(60, 90, dist)), 0, 0.6))
    return fo[0], k


def gi_metti(rgb, alfa, dd, x0, y0, c, a, dist, margine=1.0):
    """incolla (c, a) sulla tela in (x0, y0) dove il terreno già dipinto non sta davanti (prova di profondità)."""
    H_, W_ = alfa.shape
    h, w = a.shape
    xs0, ys0, xs1, ys1 = max(0, x0), max(0, y0), min(W_, x0 + w), min(H_, y0 + h)
    if xs1 <= xs0 or ys1 <= ys0:
        return
    sc = c[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0]
    sa = a[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0]
    vis = ((alfa[ys0:ys1, xs0:xs1] < 0.5) | (dd[ys0:ys1, xs0:xs1] > dist - margine)).astype(F)
    aa = sa * vis
    rgb[ys0:ys1, xs0:xs1] = mix(rgb[ys0:ys1, xs0:xs1], sc, aa)
    alfa[ys0:ys1, xs0:xs1] = np.maximum(alfa[ys0:ys1, xs0:xs1], aa)
    dd[ys0:ys1, xs0:xs1] = np.where(aa > 0.5, np.minimum(dd[ys0:ys1, xs0:xs1], dist), dd[ys0:ys1, xs0:xs1])


def gi_albero(tela, rgb, alfa, dd, P, r, tipo, rng, schiaccia=0.78, tronco=1.0):
    """un albero dipinto come le chiome 3D: tronco e rami scuri, poi la chioma fatta di ciuffi dell'atlante (gli stessi
    delle chiome vere), colorati con le regole dello shader (luce dalla chiave davanti a sinistra, controluce sul bordo
    verso il sole, foschia con la distanza). P = centro della chioma, r = raggio (m)."""
    cx, cy, dist, s = gi_proietta(tela, P)
    R = r * s
    if R < 2.0:
        return
    yaw = math.degrees(math.atan2(P[0], CAMV[2] - P[2]))
    fo, kneb = gi_foschia_punto(dist, yaw, P[1])
    if tipo.endswith('!'):
        tipo, tronco, schiaccia = tipo[:-1], 0.0, 0.7
    ombra, medio, luce_, bordo, celle = GI_TONI_ALBERI[tipo]
    ombra, medio, luce_, bordo = (colore(h) for h in (ombra, medio, luce_, bordo))
    th = math.radians(yaw)
    dx_w = np.array([math.cos(th), 0, math.sin(th)])
    dz_w = np.array([-math.sin(th), 0, math.cos(th)])
    sole = D.dir_mondo(GI_SOLE[0], GI_SOLE[1])
    # tronco e rami (prima: la chioma li copre in alto)
    if tronco > 0:
        alto = r * schiaccia * 0.2
        base = P[1] - r * schiaccia - r * 0.75 * tronco
        bx, by = cx + rng.uniform(-0.12, 0.12) * R, cy + (P[1] - base) * s
        w = max(1.0, 0.11 * r * s)
        S4 = 4
        x0, y0 = int(cx - R * 1.2), int(cy - R * 0.4)
        ww, hh = int(R * 2.4) + 2, int(by - y0 + w + 3)
        m = np.zeros((hh * S4, ww * S4), np.float32)
        def linea(xa, ya, xb, yb, la, lb):
            n_ = 6
            for i in range(n_):
                t0, t1 = i / n_, (i + 1) / n_
                pa = ((xa + (xb - xa) * t0 - x0) * S4, (ya + (yb - ya) * t0 - y0) * S4)
                pb = ((xa + (xb - xa) * t1 - x0) * S4, (ya + (yb - ya) * t1 - y0) * S4)
                cv2.line(m, (int(pa[0]), int(pa[1])), (int(pb[0]), int(pb[1])), 1.0, max(1, int((la + (lb - la) * t0) * S4)), cv2.LINE_AA)
        tx, ty = cx + rng.uniform(-0.1, 0.1) * R, cy + R * 0.25
        linea(bx, by, tx, ty, w, w * 0.6)
        for k in range(3):
            ang = math.radians(rng.uniform(-150, -30))
            lr = R * rng.uniform(0.45, 0.7)
            linea(tx, ty, tx + math.cos(ang) * lr, ty + math.sin(ang) * lr * 0.8, w * 0.55, w * 0.2)
        m = cv2.resize(m, (ww, hh), interpolation=cv2.INTER_AREA)
        cl = mix(tinta(m, colore('#4a3b3f')), tinta(m, colore('#7a6258')), np.clip((np.arange(ww)[None, :] < (tx - x0)) * 0.6, 0, 1) * np.ones_like(m))
        cl = mix(cl, tinta(m, fo), kneb)
        gi_metti(rgb, alfa, dd, x0, y0, cl, m, dist + 0.3)
    # chioma: ciuffi in un ellissoide, dal fondo verso chi guarda
    atl = gi_ciuffi()
    n = int(np.clip(10 + R * 0.55, 12, 70))
    pts = []
    while len(pts) < n:
        x, y = rng.uniform(-1, 1, 2)
        if x * x + y * y <= 1:
            z = math.sqrt(max(0.0, 1 - x * x - y * y)) * rng.uniform(0.3, 1.0)
            pts.append((x, y, z))
    pts.sort(key=lambda p: p[2])
    for (x, y, z) in pts:
        lato = R * rng.uniform(0.62, 0.9)
        npx = max(3, int(round(lato)))
        cel = atl[int(celle[int(rng.integers(len(celle)))])]
        sp = cv2.resize(cel, (npx, npx), interpolation=cv2.INTER_AREA)
        if rng.random() < 0.5:
            sp = sp[:, ::-1]
        M = cv2.getRotationMatrix2D((npx / 2, npx / 2), rng.uniform(-35, 35), 1.0)
        sp = cv2.warpAffine(sp, M, (npx, npx), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        tr, tg, tb, ta = sp[..., 0], sp[..., 1], sp[..., 2], sp[..., 3]
        a = ss(0.35, 0.65, ta)
        nrm = x * 0.9 * dx_w + np.array([0, y * 0.9, 0]) + z * dz_w
        nrm = nrm / (np.linalg.norm(nrm) + 1e-6)
        lit = float(np.dot(nrm, GI_CHIAVE)) * 0.5 + 0.5
        l = lit * 0.75 + tr * 0.45 - tg * 0.35
        c = mix(tinta(l, ombra), tinta(l, medio), ss(0.2, 0.6, l))
        c = mix(c, tinta(l, luce_), ss(0.62, 0.95, l))
        c = c * (0.92 + 0.16 * rng.random())
        contro = float(ss(-0.1, 0.7, float(np.dot(nrm, sole)) + 0.25))
        c = mix(c, tinta(l, bordo), tb * contro * 0.85)
        c = mix(c, tinta(l, fo), kneb)
        px_, py_ = cx + x * R * 0.78, cy - y * R * 0.78 * schiaccia
        gi_metti(rgb, alfa, dd, int(round(px_ - npx / 2)), int(round(py_ - npx / 2)), c, a, dist - z * r * 0.5)


def gi_padiglione(tela, rgb, alfa, dd, P, foschia):
    """il padiglione sul poggio, visto di fronte: zoccolo di pietra a gradini, colonne di legno scuro, balaustra,
    architrave con un filo d'oro, tetto di ardesia con la gronda che si alza agli angoli e il pinnacolo d'oro. Luce
    dal sole a sinistra e dietro: davanti in ombra morbida, il fianco sinistro del tetto e i bordi accesi."""
    cx, cy, dist, s = gi_proietta(tela, P)
    S = 4                                                     # sovracampionamento
    Wm, Hm = 10.6, 7.4                                        # metri coperti dal disegno (largo, alto)
    w, h = int(Wm * s * S), int(Hm * s * S)
    k = s * S                                                 # pixel per metro nel disegno
    img = np.zeros((h, w, 3), np.float32)
    a = np.zeros((h, w), np.float32)
    ox, oy = w / 2, h - 0.2 * k                               # origine: centro della base
    P_ = lambda x, y: (int(round(ox + x * k)), int(round(oy - y * k)))
    def poli(punti, col, alfa_=1.0):
        pts = np.array([P_(x, y) for x, y in punti], np.int32)
        cv2.fillPoly(img, [pts], col.tolist(), cv2.LINE_AA)
        cv2.fillPoly(a, [pts], alfa_, cv2.LINE_AA)
    pietra, pietra_o = colore('#cdbfae'), colore('#a3958c')
    legno, legno_l = colore('#5a332e'), colore('#84503f')
    oro = colore('#d9a645')
    # zoccolo a gradini
    for i, (lx, y0, y1) in enumerate([(4.1, 0.0, 0.36), (3.75, 0.36, 0.7), (3.4, 0.7, 1.02)]):
        poli([(-lx, y0), (lx, y0), (lx, y1), (-lx, y1)], pietra_o)
        poli([(-lx, y1 - 0.07), (lx, y1 - 0.07), (lx, y1), (-lx, y1)], pietra)
    poli([(-0.7, 0.0), (0.7, 0.0), (0.6, 1.02), (-0.6, 1.02)], pietra * 0.95)          # la scala davanti
    for yy in (0.18, 0.4, 0.62, 0.84):
        poli([(-0.66, yy), (0.66, yy), (0.66, yy + 0.04), (-0.66, yy + 0.04)], pietra_o * 0.9)
    # pavimento e colonne
    poli([(-3.25, 1.02), (3.25, 1.02), (3.25, 1.22), (-3.25, 1.22)], legno * 0.8)
    for xc in (-2.95, -1.05, 1.05, 2.95):
        poli([(xc - 0.15, 1.22), (xc + 0.15, 1.22), (xc + 0.14, 3.85), (xc - 0.14, 3.85)], legno)
        poli([(xc - 0.15, 1.22), (xc - 0.07, 1.22), (xc - 0.07, 3.85), (xc - 0.14, 3.85)], legno_l)   # luce a sinistra
    # balaustra tra le colonne (non davanti alla scala)
    for (xa, xb) in ((-2.8, -1.2), (1.2, 2.8)):
        poli([(xa, 1.86), (xb, 1.86), (xb, 1.96), (xa, 1.96)], legno * 0.9)
        poli([(xa, 1.3), (xb, 1.3), (xb, 1.36), (xa, 1.36)], legno * 0.9)
        for xx in np.linspace(xa + 0.15, xb - 0.15, 5):
            poli([(xx - 0.03, 1.36), (xx + 0.03, 1.36), (xx + 0.03, 1.86), (xx - 0.03, 1.86)], legno * 0.85)
    # architrave, fregio d'oro, ombra sotto la gronda
    poli([(-3.3, 3.62), (3.3, 3.62), (3.3, 4.02), (-3.3, 4.02)], legno * 0.75)
    poli([(-3.3, 3.74), (3.3, 3.74), (3.3, 3.8), (-3.3, 3.8)], oro * 0.85)
    poli([(-4.6, 3.95), (4.6, 3.95), (4.4, 4.2), (-4.4, 4.2)], colore('#2e2a33'))
    # tetto: gronda che si alza agli angoli, falde concave fino al colmo, pinnacolo
    ard, ard_l, ard_o = colore('#4b5068'), colore('#8a8496'), colore('#3a3d52')
    gr = [(x, 4.18 + 0.55 * (abs(x) / 4.9) ** 3.2) for x in np.linspace(-4.9, 4.9, 41)]
    falda = [(x, 6.0 - 1.82 * (1 - max(0.0, 1 - (abs(x) - 1.5) / 3.4) ** 1.6) if abs(x) > 1.5 else 6.0) for x in np.linspace(4.9, -4.9, 41)]
    poli(gr + falda, ard)
    # la falda di sinistra presa dal sole, le righe delle tegole, il bordo della gronda chiaro
    poli([(x, y) for x, y in gr if x <= 0] + [(x, y) for x, y in falda if x <= 0][::-1][::-1], ard_l * 0.85, 1.0)
    for xx in np.linspace(-4.4, 4.4, 23):
        y_b = 4.18 + 0.55 * (abs(xx) / 4.9) ** 3.2
        y_t = 6.0 - 1.82 * (1 - max(0.0, 1 - (abs(xx) - 1.5) / 3.4) ** 1.6) if abs(xx) > 1.5 else 6.0
        cv2.line(img, P_(xx, y_b + 0.05), P_(xx * 0.62, y_t - 0.05), (ard_o * (0.9 if xx > 0 else 1.15)).tolist(), max(1, int(0.05 * k)), cv2.LINE_AA)
    for i in range(len(gr) - 1):
        cv2.line(img, P_(*gr[i]), P_(*gr[i + 1]), colore('#d8cfd6').tolist(), max(1, int(0.08 * k)), cv2.LINE_AA)
    poli([(-1.6, 5.95), (1.6, 5.95), (1.6, 6.12), (-1.6, 6.12)], ard_o)
    for sx in (-1, 1):
        poli([(sx * 1.6, 5.95), (sx * 1.95, 6.25), (sx * 1.75, 6.3), (sx * 1.5, 6.12)], oro)                 # riccioli d'oro sul colmo
    poli([(-0.12, 6.12), (0.12, 6.12), (0.05, 6.75), (-0.05, 6.75)], oro)
    cv2.circle(img, P_(0, 6.5), max(1, int(0.16 * k)), oro.tolist(), -1, cv2.LINE_AA)
    cv2.circle(a, P_(0, 6.5), max(1, int(0.16 * k)), 1.0, -1, cv2.LINE_AA)
    # bordo acceso verso il sole (sinistra) su tutta la sagoma
    piccola = (cv2.resize(img, (w // S, h // S), interpolation=cv2.INTER_AREA), cv2.resize(a, (w // S, h // S), interpolation=cv2.INTER_AREA))
    pc, pa = piccola
    rim = bordi_luce(pa, (-1.0, -0.3), 1.2, 0.7)
    pc = mix(pc, tinta(pa, colore('#ffe8c8')), rim * 0.55)
    fo, k_neb = foschia(dist, P[1] + 3)
    pc = mix(pc, tinta(pa, fo), k_neb)
    # sulla tela
    hh, ww = pa.shape
    X0, Y0 = int(round(cx - ww / 2)), int(round(cy - hh + 0.2 * s))
    H_, W_ = alfa.shape
    xs0, ys0 = max(0, X0), max(0, Y0)
    xs1, ys1 = min(W_, X0 + ww), min(H_, Y0 + hh)
    sub_c = pc[ys0 - Y0:ys1 - Y0, xs0 - X0:xs1 - X0]
    sub_a = pa[ys0 - Y0:ys1 - Y0, xs0 - X0:xs1 - X0]
    vis = ((alfa[ys0:ys1, xs0:xs1] < 0.5) | (dd[ys0:ys1, xs0:xs1] > dist - 4.0)).astype(F)
    aa = sub_a * vis
    rgb[ys0:ys1, xs0:xs1] = mix(rgb[ys0:ys1, xs0:xs1], sub_c, aa)
    alfa[ys0:ys1, xs0:xs1] = np.maximum(alfa[ys0:ys1, xs0:xs1], aa)
    dd[ys0:ys1, xs0:xs1] = np.where(aa > 0.5, dist, dd[ys0:ys1, xs0:xs1])


# ---- Il terreno dietro lo stagno: una sola quota per la riva (arco a R 44: da 44 a 72 m) e le colline (arco a R 72:
# da 72 a 300 m), così i due livelli combaciano. Dentro |θ| < GI_SPONDA la riva è la sponda lontana dello stagno (sassi
# tondi sull'acqua, l'approdo dei sassi da guado, prato con le azalee potate a cuscino); ai lati comincia con una siepe
# bassa (lì finisce il pavimento 3D, a 43 m) ----
GI_SPONDA = 28.0
GI_POGGIO = (14.0, 6.0, 82.0)    # yaw, elevazione della cima e distanza del poggio col padiglione
GI_AZALEE = ['#f4a2c4', '#e270aa', '#fbe6ee', '#f2a890', '#c9a8e4', '#f7c0d4', '#ea86b0']


def gi_punto(yaw, d):
    return d * math.sin(math.radians(yaw)), CAMV[2] - d * math.cos(math.radians(yaw))


class GiTerreno(Campo):
    def leggi(self, A, X, Z):
        mx = ((X - self.x0) / (self.x1 - self.x0) * (self.nx - 1)).astype(F)
        mz = ((Z - self.z0) / (self.z1 - self.z0) * (self.nz - 1)).astype(F)
        return cv2.remap(np.ascontiguousarray(A, F), mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def q1(self, x, z):
        return float(self(np.array([[x]], F), np.array([[z]], F))[0, 0])

    def finestra(self, x, z, r):
        i0 = max(0, int((z - r - self.z0) / (self.z1 - self.z0) * (self.nz - 1)))
        i1 = min(self.nz, int((z + r - self.z0) / (self.z1 - self.z0) * (self.nz - 1)) + 2)
        j0 = max(0, int((x - r - self.x0) / (self.x1 - self.x0) * (self.nx - 1)))
        j1 = min(self.nx, int((x + r - self.x0) / (self.x1 - self.x0) * (self.nx - 1)) + 2)
        return slice(i0, i1), slice(j0, j1)


_GI_T = []


def gi_terreno():
    if _GI_T:
        return _GI_T[0]
    c = GiTerreno(-320, 320, -320, 130, 2560, 1800, base=0.0)
    X, Z = c.X, c.Z
    dist = np.hypot(X, Z - CAMV[2])
    TH_ = np.degrees(np.arctan2(X, CAMV[2] - Z))
    ath = np.abs(TH_)
    rng = np.random.default_rng(1700)
    stagno = ss(GI_SPONDA + 1.0, GI_SPONDA - 1.0, ath)
    suolo = (np.clip(dist - 46, 0, None) * 0.03).astype(F)
    terra = (suolo + stagno * (-0.6 + 0.85 * ss(43.7, 45.6, dist))).astype(F)
    h = terra.copy()
    pietra = np.zeros_like(h)
    siepe = np.zeros_like(h)
    az = np.zeros_like(h)
    azc = np.zeros(h.shape + (3,), F)
    sponda = (stagno * ss(46.5, 45.0, dist)).astype(F)
    # la siepe bassa ai lati, dove finisce il pavimento
    fuori = ss(GI_SPONDA + 0.3, GI_SPONDA + 1.3, ath)
    rad = np.abs(dist - 45.05) / 0.85
    hs = (1.15 + (c.rumore(5, 1701, 3) - 0.5) * 0.7) * (0.86 + 0.14 * np.sqrt(np.clip(1 - rad ** 2, 0, 1))) * ss(1.0, 0.88, rad) * fuori
    siepe = np.maximum(siepe, ss(0.05, 0.25, hs))
    h = np.maximum(h, terra + hs).astype(F)
    # siepi potate dietro (archi attorno alla camera)
    for (t0, t1, d_, larg, alt) in [(-26, -9, 58.5, 1.4, 1.7), (6.5, 23, 57.0, 1.3, 1.45), (-56, -36, 53.0, 1.3, 1.6), (37, 57, 54.0, 1.3, 1.6)]:
        rad = np.abs(dist - d_) / (larg / 2)
        tang = np.maximum(0, np.maximum(t0 - TH_, TH_ - t1)) * (math.pi / 180) * d_ / (larg / 2)
        q = rad ** 2 + tang ** 2
        prof = alt * (0.85 + 0.15 * np.sqrt(np.clip(1 - rad ** 2, 0, 1))) * ss(1.0, 0.86, q)
        nuova = terra + prof
        sopra = (nuova > h) & (q < 1)
        h = np.where(sopra, nuova, h).astype(F)
        siepe = np.where(sopra, ss(1.0, 0.86, q), siepe)
    # azalee potate a cuscino (colori diversi), più fitte dietro lo stagno
    for i in range(54):
        th_ = rng.uniform(-66, 66)
        d_ = rng.uniform(46.8, 64.0)
        if abs(th_ - 6.6) < 3.0 and d_ < 53:
            continue
        r = rng.uniform(1.0, 2.5)
        hm = r * rng.uniform(0.55, 0.8)
        x, z = gi_punto(th_, d_)
        t = math.radians(th_)
        ca, sa = math.cos(t), math.sin(t)
        sl = c.finestra(x, z, r * 1.4 + 0.5)
        a_ = (X[sl] - x) * ca + (Z[sl] - z) * sa
        b_ = (X[sl] - x) * sa - (Z[sl] - z) * ca
        q = (a_ / (r * 1.35)) ** 2 + (b_ / (r * 0.95)) ** 2
        nuova = terra[sl] + hm * np.clip(1 - q, 0, 1) ** 0.62
        sopra = (nuova > h[sl]) & (q < 1)
        h[sl] = np.where(sopra, nuova, h[sl])
        az[sl] = np.where(sopra, ss(1.0, 0.9, q), az[sl])
        k = int(rng.choice(len(GI_AZALEE), p=[0.22, 0.18, 0.16, 0.1, 0.12, 0.12, 0.1]))
        azc[sl] = np.where(sopra[..., None], colore(GI_AZALEE[k]), azc[sl])
        siepe[sl] = np.where(sopra, 0, siepe[sl])
    # sassi tondi della sponda, sull'acqua
    th_ = -GI_SPONDA + 0.6
    while th_ < GI_SPONDA - 0.6:
        rr = rng.uniform(0.42, 0.85)
        d_ = 44.7 + rng.uniform(-0.25, 0.3)
        x, z = gi_punto(th_, d_)
        sl = c.finestra(x, z, rr * 1.2 + 0.3)
        q = ((X[sl] - x) ** 2 + (Z[sl] - z) ** 2) / (rr * rr)
        top = rng.uniform(-0.12, 0.3)
        nuova = -0.6 + (top + 0.6) * np.clip(1 - q, 0, 1) ** 0.45
        sopra = (nuova > h[sl]) & (q < 1)
        h[sl] = np.where(sopra, nuova, h[sl])
        pietra[sl] = np.where(sopra, ss(1.0, 0.8, q), pietra[sl])
        th_ += rr * 2.0 * 0.82 / d_ * 57.3 + rng.uniform(0, 0.4)
    # l'approdo dei sassi da guado e un sentierino di lastre che sale dalla riva
    for (th_, d_, lt, lr, top) in [(6.5, 44.5, 2.1, 1.1, -0.02), (7.1, 46.0, 1.5, 0.9, 0.3), (6.0, 47.4, 1.4, 0.8, 0.36), (6.8, 48.8, 1.4, 0.8, 0.42)]:
        x, z = gi_punto(th_, d_)
        t = math.radians(th_)
        ca, sa = math.cos(t), math.sin(t)
        sl = c.finestra(x, z, lt)
        a_ = (X[sl] - x) * ca + (Z[sl] - z) * sa
        b_ = (X[sl] - x) * sa - (Z[sl] - z) * ca
        q = np.maximum(np.abs(a_) / (lt / 2), np.abs(b_) / (lr / 2))
        q = np.maximum(q, np.hypot(a_ / (lt / 2), b_ / (lr / 2)) * 0.8)
        nuova = np.maximum(terra[sl], top) + 0.06 * ss(1.0, 0.85, q)
        sopra = q < 1
        h[sl] = np.where(sopra, np.maximum(h[sl], nuova), h[sl])
        pietra[sl] = np.where(sopra, ss(1.0, 0.85, q), pietra[sl])
        az[sl] = np.where(sopra, 0, az[sl])
    # colline (sopra il prato che sale piano)
    colli = np.zeros_like(h)
    terr = np.zeros_like(h)
    bosco = np.zeros_like(h)
    def poggio(yaw, el, d, rx, rz, terrazze=0.0, boschi=0.0, piatto=0.0, p=1.0):
        x, z = gi_punto(yaw, d)
        H = CAMV[1] + d * math.tan(math.radians(el))
        q = ((X - x) / rx) ** 2 + ((Z - z) / rz) ** 2
        g = np.exp(-np.power(q, p) * 1.3)
        hh = H * g
        if piatto > 0:
            hh = np.minimum(hh, H - piatto)
        colli[:] = np.maximum(colli, hh)
        w = np.exp(-q * 0.6)
        terr[:] = np.maximum(terr, w * terrazze)
        bosco[:] = np.maximum(bosco, w * boschi)
        return x, z, H - piatto
    poggio(-27, 7.4, 96, 34, 28, boschi=1.0, p=0.9)
    poggio(-47, 6.2, 92, 30, 26, boschi=1.0)
    poggio(-10, 4.0, 116, 30, 26, terrazze=1.0, p=1.1)
    poggio(2, 2.4, 150, 40, 30, boschi=0.6)
    xp, zp, hp = poggio(GI_POGGIO[0], GI_POGGIO[1], GI_POGGIO[2], 17, 15, terrazze=1.0, piatto=0.6, p=1.2)
    poggio(28, 7.0, 122, 36, 30, terrazze=1.0, p=1.0)
    poggio(46, 6.2, 100, 30, 26, boschi=1.0)
    poggio(66, 6.0, 96, 30, 26, boschi=1.0)
    poggio(84, 6.5, 100, 30, 26, boschi=1.0)
    poggio(-66, 6.0, 96, 30, 26, boschi=1.0)
    poggio(-84, 6.5, 100, 30, 26, boschi=1.0)
    hc = suolo + colli
    passo = 1.4
    kq = np.floor(hc / passo)
    f = hc / passo - kq
    ht = passo * (kq + ss(0.68, 1.0, f))
    tm = np.clip(terr * 1.4, 0, 1) * ss(1.0, 2.0, hc)
    hc = hc * (1 - tm) + ht * tm
    bm = np.clip(bosco * 1.3, 0, 1) * ss(0.8, 2.5, hc)
    hc = hc + (c.rumore(3.0, 1702, 3) - 0.5) * 1.6 * bm
    h = np.maximum(h, hc).astype(F)
    c.h = h
    c.terr, c.bosco = np.clip(terr * 1.4, 0, 1).astype(F), np.clip(bosco * 1.3, 0, 1).astype(F)
    c.pietra, c.siepe, c.az, c.azc, c.sponda = pietra.astype(F), siepe.astype(F), az.astype(F), azc, sponda
    c.padiglione = (xp, hp, zp)
    _GI_T.append(c)
    return c


def gi_tono(m, c):
    """colore del terreno dipinto (riva e colline): prato a chiazze, terrazze con le siepi, bosco a ciuffi con i ciliegi,
    azalee, siepi potate, sassi col muschio, terra bagnata sulla sponda; luce dal sole basso a sinistra (controluce
    morbido), filo di luce sulle creste, foschia."""
    n, v, d, h, X, Z = m['n'], m['v'], m['d'], m['h'], m['x'], m['z']
    hh, ww = d.shape
    TH = np.degrees(np.arctan2(X, CAMV[2] - Z))
    le = lambda A: c.leggi(A, X, Z)
    terr = le(c.terr) * ss(1.0, 2.0, h)
    bosco = le(c.bosco) * ss(0.8, 2.5, h)
    az, siepe, pietra, sponda = le(c.az), le(c.siepe), le(c.pietra), le(c.sponda)
    azc = le(c.azc)
    S = D.dir_mondo(GI_SOLE[0], GI_SOLE[1] + 16)
    perp = S[None, None] - np.sum(S * v, -1, keepdims=True) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.75 + np.array([0, 0.65, 0], F) + v * 0.15
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    pen = np.where(n[..., 0] > 0, tratti(hh, ww, 55, 26, 2.5, 1711), tratti(hh, ww, -55, 26, 2.5, 1712))
    nl = np.sum(n * L, -1) + pen * 0.22
    lato = ss(-0.05, 0.45, nl)
    r1 = rumore(hh, ww, 40, 1713, 4)
    r2 = rumore(hh, ww, 9, 1714, 3)
    T = lambda hx: tinta(d, colore(hx))
    # prato
    col = mix(mix(T('#5d7f60'), T('#6c875a'), r1), mix(T('#a3bf78'), T('#c0c98a'), r1), lato)
    col = col * (0.84 + 0.16 * ss(52, 75, d))[..., None]
    # terrazze: alzata con la siepe scura, filo chiaro in cima, file di cespugli e aiuole fiorite sui ripiani
    fr = (h / 1.4) % 1.0
    alzata = ss(0.04, 0.12, fr) * ss(0.98, 0.9, fr) * terr
    col = mix(col, mix(T('#3d5d42'), T('#5b7d4e'), lato), alzata * 0.9)
    cima = ss(0.72, 0.86, fr) * ss(0.98, 0.92, fr) * terr
    col = mix(col, mix(T('#789860'), T('#cddb96'), lato), cima * 0.8)
    ripiano = (1 - ss(0.02, 0.1, fr)) * terr
    righe = 0.5 + 0.5 * np.sin(X * 2.1 + Z * 0.7 + r2 * 3)
    col = mix(col, col * 0.86, ripiano * ss(0.35, 0.8, righe) * 0.6)
    aiuole = ss(0.66, 0.74, rumore(hh, ww, 14, 1715, 3)) * ripiano
    col = mix(col, mix(T('#d99ab8'), T('#b9a0d8'), r2), aiuole * 0.75)
    # bosco
    ciuffi = ss(0.35, 0.65, rumore(hh, ww, 5, 1716, 3))
    b_col = mix(T('#3c5944'), T('#6d8d5a'), lato * 0.7 + ciuffi * 0.3)
    rosa = ss(0.66, 0.74, rumore(hh, ww, 4, 1717, 3))
    b_col = mix(b_col, mix(T('#b98aa4'), T('#e8bccd'), lato), rosa * 0.45)
    tenero = ss(0.62, 0.72, rumore(hh, ww, 12, 1718, 3)) * (1 - rosa)
    b_col = mix(b_col, mix(T('#7b985c'), T('#b7cd84'), lato), tenero * 0.7)
    col = mix(col, b_col, bosco)
    # sponda: terra scura e muschio, bagnata vicino all'acqua
    col = mix(col, mix(T('#55574a'), T('#7f8a5e'), lato), sponda * 0.65)
    col = mix(col, T('#3c4442'), sponda * ss(0.05, -0.3, h) * 0.8)
    # siepi potate (foglioline fitte, cima presa dal sole)
    fogl = rumore(hh, ww, 1.6, 1731, 2)
    s_col = mix(T('#2f4c3a'), T('#668a4e'), lato) * (0.84 + 0.32 * fogl)[..., None]
    s_col = mix(s_col, T('#c2d488'), ss(0.55, 0.9, nl) * 0.45)
    col = mix(col, s_col, siepe)
    # azalee: il colore del cespuglio, in ombra più freddo, fiori a puntini, un po' di verde tra i fiori
    fio = rumore(hh, ww, 1.3, 1732, 2)
    nl0 = np.sum(n * L, -1)
    a_l = azc * (0.95 + 0.14 * fio)[..., None]
    a_o = azc * 0.6 + colore('#4a3c5c') * 0.25
    a_col = mix(a_o, a_l, ss(-0.15, 0.55, nl0))
    a_col = mix(a_col, T('#45663f'), ss(0.66, 0.82, 1 - fio) * 0.3 * ss(0.3, -0.1, nl0))
    a_col = mix(a_col, T('#fff1ec'), ss(0.62, 0.8, fio) * ss(0.2, 0.7, nl0) * 0.45)
    a_col = mix(a_col, T('#fff3ea'), ss(0.6, 0.95, nl0) * 0.2)
    col = mix(col, a_col, az)
    # sassi: grigio caldo, muschio sopra, bagnati in basso
    p_col = mix(mix(T('#857e8e'), T('#a2958f'), r2), mix(T('#e2d2be'), T('#f2e0c6'), r2), lato)
    musch = ss(0.55, 0.8, n[..., 1]) * ss(0.45, 0.6, rumore(hh, ww, 6, 1733, 3))
    p_col = mix(p_col, mix(T('#5c7a4a'), T('#a2bd6e'), lato), musch * 0.65)
    p_col = mix(p_col, T('#383a40'), ss(-0.1, -0.4, h) * 0.65)
    col = mix(col, p_col, pietra)
    # filo di luce radente sulle creste e sui bordi presi dal sole
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente ** 1.5 * ss(0.4, 0.7, nl) * 2.0, 0, 1)
    col = mix(col, T('#ffe8c4'), bordo * 0.35)
    col = col * (1 + (pen * (1 - az))[..., None] * 0.07)
    fo, vic = gi_foschia(TH)
    neb = np.clip(0.02 + (d - 44) / 330 + vic * 0.1 + ss(3.0, -1.0, h) * 0.12 * ss(60, 90, d), 0, 0.6)
    return mix(col, fo, neb), neb, lato


def gi_alberi(c):
    """gli alberi dipinti: pochi grandi sulla riva, scelti a mano, e tanti sulle colline (più fitti nel bosco)."""
    rng = np.random.default_rng(1740)
    al = []
    def metti(yaw, d, r, tipo):
        x, z = gi_punto(yaw, d)
        hb = c.q1(x, z)
        al.append((d, (x, hb + r * 0.78 + r * 0.72, z), r, tipo))
    for (yaw, d, r, tipo) in [(-17, 52.5, 3.4, 'ciliegio'), (21.5, 50.5, 2.2, 'acero'), (34, 48.5, 3.3, 'ciliegio_chiaro'),
                              (-41, 49, 3.2, 'ciliegio'), (-29.6, 46.0, 1.5, 'scuro'), (29.6, 46.0, 1.4, 'scuro'),
                              (-5, 61.5, 1.8, 'verde'), (5.5, 63, 2.1, 'verde'), (47, 58, 2.6, 'verde'), (-52, 57.5, 2.8, 'ciliegio_chiaro'),
                              (58, 51, 3.0, 'ciliegio'), (-64, 50, 3.0, 'ciliegio'), (72, 50, 2.6, 'verde'), (-78, 52, 2.8, 'scuro'),
                              (86, 54, 3.0, 'ciliegio_chiaro'), (-92, 52, 3.0, 'ciliegio'), (99, 52, 2.6, 'verde'), (-104, 54, 2.6, 'verde')]:
        metti(yaw, d, r, tipo)
    xp, hp, zp = c.padiglione
    n = 0
    while n < 150:
        yaw = rng.uniform(-100, 100)
        d = rng.uniform(70, 175)
        x, z = gi_punto(yaw, d)
        if math.hypot(x - xp, z - zp) < 8:
            continue
        b = c.leggi(c.bosco, np.array([[x]], F), np.array([[z]], F))[0, 0]
        t = c.leggi(c.terr, np.array([[x]], F), np.array([[z]], F))[0, 0]
        p = 0.12 + 0.8 * b - 0.1 * t
        if rng.random() > p:
            continue
        tipo = str(rng.choice(['ciliegio', 'ciliegio_chiaro', 'verde', 'scuro'], p=[0.38, 0.2, 0.24, 0.18]))
        r = rng.uniform(1.7, 3.0) if tipo != 'scuro' else rng.uniform(1.3, 2.1)
        metti(yaw, d, r, tipo)
        n += 1
    # il bosco: tanti alberi piccoli dove la maschera del bosco è piena
    k = 0
    while k < 420:
        yaw = rng.uniform(-105, 105)
        d = rng.uniform(72, 190)
        x, z = gi_punto(yaw, d)
        b = c.leggi(c.bosco, np.array([[x]], F), np.array([[z]], F))[0, 0]
        if rng.random() > ss(0.35, 0.8, b):
            continue
        tipo = str(rng.choice(['ciliegio', 'ciliegio_chiaro', 'verde', 'scuro'], p=[0.26, 0.12, 0.32, 0.3]))
        metti(yaw, d, rng.uniform(1.4, 2.4), tipo)
        k += 1
    # cespugli tondi sulla riva (senza tronco)
    for _ in range(34):
        yaw = rng.uniform(-70, 70)
        d = rng.uniform(46.5, 60)
        if abs(yaw - 6.6) < 3 and d < 53:
            continue
        x, z = gi_punto(yaw, d)
        r = rng.uniform(0.7, 1.3)
        al.append((d, (x, c.q1(x, z) + r * 0.62, z), r, str(rng.choice(['verde', 'scuro', 'verde'])) + '!'))
    for (dx_, dz_, r, tipo) in [(-4.8, -1.0, 1.8, 'scuro'), (5.0, -2.0, 1.6, 'scuro'), (-7.0, 3.0, 2.4, 'ciliegio'), (7.2, 2.0, 2.2, 'ciliegio_chiaro')]:
        x, z = xp + dx_, zp + dz_
        hb = c.q1(x, z)
        al.append((math.hypot(x, z - CAMV[2]), (x, hb + r * 1.5, z), r, tipo))
    al.sort(key=lambda a_: -a_[0])
    return al


def gi_iris(tela, rgb, alfa, dd, rng):
    """ciuffi di iris sulla sponda, davanti ai sassi: foglie a spada verde scuro e qualche fiore viola."""
    for _ in range(30):
        th_ = rng.uniform(-GI_SPONDA + 1, GI_SPONDA - 1)
        if abs(th_ - 6.5) < 1.8:
            continue
        x, z = gi_punto(th_, 44.4 + rng.uniform(0, 0.6))
        cx, cy, dist, s = gi_proietta(tela, (x, -0.35, z))
        S4 = 4
        hgt = rng.uniform(0.6, 1.0) * s
        w = int(hgt * 1.2) + 4
        hh = int(hgt * 1.3) + 4
        m = np.zeros((hh * S4, w * S4), np.float32)
        fiori = np.zeros_like(m)
        ox, oy = w / 2, hh - 1
        for k in range(int(rng.integers(6, 11))):
            a = math.radians(rng.uniform(-22, 22))
            L = hgt * rng.uniform(0.6, 1.0)
            bx = ox + rng.uniform(-0.15, 0.15) * hgt
            pts = [(bx + math.sin(a) * L * t + math.sin(a) * L * 0.25 * t * t, oy - math.cos(a) * L * t) for t in np.linspace(0, 1, 6)]
            for (xa, ya), (xb, yb), t in zip(pts[:-1], pts[1:], np.linspace(0, 1, 5)):
                cv2.line(m, (int(xa * S4), int(ya * S4)), (int(xb * S4), int(yb * S4)), 1.0, max(1, int(S4 * max(0.6, 0.06 * hgt * (1 - t)))), cv2.LINE_AA)
            if rng.random() < 0.45:
                fx, fy = pts[-1]
                cv2.circle(fiori, (int(fx * S4), int(fy * S4)), max(1, int(S4 * max(0.9, 0.07 * hgt))), 1.0, -1, cv2.LINE_AA)
        m = cv2.resize(m, (w, hh), interpolation=cv2.INTER_AREA)
        fiori = cv2.resize(fiori, (w, hh), interpolation=cv2.INTER_AREA)
        yy = np.linspace(0, 1, hh)[:, None] * np.ones((1, w), F)
        c = mix(tinta(m, colore('#2f4a3c')), tinta(m, colore('#7d9e5c')), (1 - yy) * 0.8)
        c = mix(c, tinta(m, colore('#6a4fa8')), fiori)
        c = mix(c, tinta(m, colore('#c7b2f0')), fiori * ss(0.5, 1.0, fiori) * 0.6)
        a = np.clip(np.maximum(m, fiori), 0, 1)
        gi_metti(rgb, alfa, dd, int(cx - ox), int(cy - oy), c, a, dist - 0.5, margine=1.5)


def gi_livello(o, d0, d1, K):
    arco = Arco(o['R'], o['y0'], o['y1'], 2048, altezza_arco(o['R'], o['y0'], o['y1'], 2048))
    tela = TelaArco(arco)
    c = gi_terreno()
    m = rilievo_tela(tela, c, d0, d1, K=K, ss_=2)
    col, neb, lato = gi_tono(m, c)
    alfa = m['alfa'].copy()
    dd = np.where(alfa > 0.5, m['d'], 1e9).astype(F)
    return arco, tela, c, col.astype(F).copy(), alfa, dd


def giardino_riva():
    arco, tela, c, rgb, alfa, dd = gi_livello(GI_RIVA, 44.0, 72.0, 420)
    rng = np.random.default_rng(1750)
    gi_iris(tela, rgb, alfa, dd, rng)
    for (dist, P, r, tipo) in gi_alberi(c):
        if dist < 72:
            gi_albero(tela, rgb, alfa, dd, P, r, tipo, rng)
    hh, ww = alfa.shape
    rgb = rgb * grana(hh, ww, 1755, 0.03)[..., None]
    out = tela.al_livello(np.concatenate([np.clip(rgb, 0, 1), alfa[..., None]], -1))
    return arco, out[..., :3], np.clip(out[..., 3], 0, 1)


def giardino_colline():
    arco, tela, c, rgb, alfa, dd = gi_livello(GI_COLLINE, 72.0, 300.0, 720)
    rng = np.random.default_rng(1760)
    xp, hp, zp = c.padiglione
    hh, ww = alfa.shape
    # il sentiero di lastre che sale a zig-zag al padiglione
    pts = []
    for i in range(9):
        t = i / 8
        xx = xp + (1.3 if i % 2 else -1.7) * (1 - t) * 3.0
        zz = zp + 15 - t * 12.0
        pts.append(gi_proietta(tela, (xx, c.q1(xx, zz) + 0.12, zz)))
    for (ax, ay, ad, as_), (bx, by, bd, bs) in zip(pts[:-1], pts[1:]):
        tmp = np.zeros((hh, ww), np.float32)
        cv2.line(tmp, (int(ax), int(ay)), (int(bx), int(by)), 1.0, max(1, int(round(0.45 * as_))), cv2.LINE_AA)
        gradini = 0.55 + 0.45 * (np.sin(np.arange(ww)[None, :] * 1.3 + np.arange(hh)[:, None] * 2.1) > -0.2)
        vis = tmp * (dd > min(ad, bd) - 3) * gradini
        fo, k = gi_foschia_punto(ad, GI_POGGIO[0], 8)
        rgb = mix(rgb, mix(tinta(tmp, colore('#a99c8c')), tinta(tmp, fo), k), vis * 0.7)
    dist_p = math.hypot(xp, zp - CAMV[2])
    fatto = False
    for (dist, P, r, tipo) in gi_alberi(c):
        if dist < 72:
            continue
        if not fatto and dist < dist_p:
            gi_padiglione(tela, rgb, alfa, dd, (xp, hp, zp), lambda dd_, y: gi_foschia_punto(dd_, GI_POGGIO[0], y))
            fatto = True
        gi_albero(tela, rgb, alfa, dd, P, r, tipo, rng)
    if not fatto:
        gi_padiglione(tela, rgb, alfa, dd, (xp, hp, zp), lambda dd_, y: gi_foschia_punto(dd_, GI_POGGIO[0], y))
    rgb = rgb * grana(hh, ww, 1765, 0.03)[..., None]
    out = tela.al_livello(np.concatenate([np.clip(rgb, 0, 1), alfa[..., None]], -1))
    return arco, out[..., :3], np.clip(out[..., 3], 0, 1)


def giardino_glicine(S=2):
    """atlante dei grappoli di glicine: 4 grappoli da 128x512 affiancati. Canali come i ciuffi: R = luce sui fiorellini
    (dall'alto a sinistra), G = ombra (il cuore del grappolo e tra i fiori), B = bordo dalla parte del sole, A = sagoma.
    Il grappolo pende dall'alto (v = 1 in cima): lo shader lo colora dal lilla chiaro in cima al viola scuro in punta."""
    Wc, Hc = 128 * S, 512 * S
    rgb = np.zeros((Hc, Wc * 4, 3), F)
    alfa = np.zeros((Hc, Wc * 4), F)
    for v in range(4):
        rng = np.random.default_rng(1800 + v)
        R_ = np.zeros((Hc, Wc), F)
        G_ = np.zeros((Hc, Wc), F)
        A_ = np.zeros((Hc, Wc), F)
        top = 10 * S
        L = rng.uniform(0.86, 0.96) * (Hc - top - 8 * S)
        hw = rng.uniform(0.36, 0.42) * Wc
        cx0 = Wc / 2
        piega = rng.uniform(-0.08, 0.08) * Wc
        larg = lambda t: hw * (0.55 + 0.45 * math.sin(math.pi * min(1.0, t * 1.6 + 0.12))) * (1 - t) ** 0.55 + 2.5 * S
        asse = lambda t: cx0 + piega * t * t
        # il cuore: un fuso scuro lungo l'asse (si vede tra i fiori)
        for j in range(Hc):
            t = (j - top) / L
            if 0 <= t <= 1:
                w = larg(t) * 0.38
                x0, x1 = int(asse(t) - w), int(asse(t) + w) + 1
                A_[j, max(0, x0):min(Wc, x1)] = 1.0
                G_[j, max(0, x0):min(Wc, x1)] = 1.0
        # il picciolo in cima
        cv2.line(A_, (int(cx0), 0), (int(cx0), int(top + 4 * S)), 1.0, max(1, int(2.5 * S)), cv2.LINE_AA)
        cv2.line(G_, (int(cx0), 0), (int(cx0), int(top + 4 * S)), 1.0, max(1, int(2.5 * S)), cv2.LINE_AA)
        fiori = []
        N = int(rng.integers(120, 140))
        for i in range(N):
            t = (i / N) ** 0.92
            phi = math.radians(i * 137.5 + rng.uniform(-12, 12))
            w = larg(t)
            x = asse(t) + math.sin(phi) * w * 0.74
            z = math.cos(phi)
            y = top + t * L + rng.uniform(-3, 3) * S
            r = (1 - 0.62 * t) * rng.uniform(11.0, 14.0) * S
            fiori.append((z, x, y, r, t))
        fiori.sort(key=lambda f: f[0])
        Y, X = np.mgrid[0:Hc, 0:Wc].astype(F)
        for (z, x, y, r, t) in fiori:
            x0, x1 = max(0, int(x - r * 1.3)), min(Wc, int(x + r * 1.3) + 2)
            y0, y1 = max(0, int(y - r * 1.3)), min(Hc, int(y + r * 1.3) + 2)
            xx, yy = X[y0:y1, x0:x1] - x, Y[y0:y1, x0:x1] - y
            # fiorellino a pisello: un vessillo tondo sopra e la carena sotto, un poco più stretta
            q1 = (xx / r) ** 2 + ((yy + r * 0.12) / (r * 0.78)) ** 2
            q2 = (xx / (r * 0.62)) ** 2 + ((yy - r * 0.45) / (r * 0.5)) ** 2
            q = np.minimum(q1, q2)
            m = ss(1.0, 0.82, q)
            luce_ = np.clip(0.6 + 0.4 * z, 0, 1) * (0.55 + 0.45 * ss(0.9, -0.6, (xx + yy) / r)) * (0.8 + 0.2 * (1 - t))
            ombra = ss(0.55, 1.0, q) * 0.6 + (q2 < q1) * 0.2 + max(0.0, -z) * 0.3
            R_[y0:y1, x0:x1] = mix(R_[y0:y1, x0:x1], luce_ * np.ones_like(q), m)
            G_[y0:y1, x0:x1] = mix(G_[y0:y1, x0:x1], ombra, m)
            A_[y0:y1, x0:x1] = np.maximum(A_[y0:y1, x0:x1], m)
        B_ = bordi_luce(A_, (-1.0, -0.6), 2.5 * S, 1.5 * S)
        sl = slice(v * Wc, (v + 1) * Wc)
        rgb[:, sl, 0], rgb[:, sl, 1], rgb[:, sl, 2] = R_, G_, B_
        alfa[:, sl] = A_
    rgb = cv2.resize(rgb, (128 * 4, 512), interpolation=cv2.INTER_AREA)
    alfa = cv2.resize(alfa, (128 * 4, 512), interpolation=cv2.INTER_AREA)
    return np.clip(rgb, 0, 1), np.clip(alfa, 0, 1)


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
    for nome, fn, o, q in [('lontano', giardino_lontano, GI_LONTANO, 92), ('colline', giardino_colline, GI_COLLINE, 92),
                           ('riva', giardino_riva, GI_RIVA, 93)]:
        f = f'giardino_{nome}.webp'
        if nome in quali:
            arco, c, a = fn()
            salva(f, c, a, qualita=q)
            livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
        elif dir_ant and os.path.exists(os.path.join(QUI, f)):
            img = np.asarray(Image.open(os.path.join(QUI, f)).convert('RGBA'), F) / 255
            livelli.append((Arco(o['R'], o['y0'], o['y1'], img.shape[1], img.shape[0]), img))
    if 'glicine' in quali:
        salva('giardino_glicine.webp', *giardino_glicine(), qualita=94)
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
