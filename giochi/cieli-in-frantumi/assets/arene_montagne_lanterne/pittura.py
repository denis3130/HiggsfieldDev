#!/usr/bin/env python3
# Fondali dipinti col codice per «Cengia delle Nebbie» (montagne) e «Gola delle Lanterne» (lanterne), le due arene di
# js/arene_montagne_lanterne.js. Usa gli strumenti di ../arene_voidrise2/dipingi.py (rumore, luce, archi, cielo, rilievo)
# e scrive i .webp in questa cartella. Tutto è deterministico (semi fissi): rifarlo dà gli stessi file.
#
# Uso:  python3 pittura.py [montagne|lanterne|tutte] [--prova DIR]
#   --prova DIR: scrive anche in DIR le texture in .png (per guardarle) e un'anteprima della camera di base.
#
# Geometria (la stessa del modulo JS e di dipingi.py):
#   - camera di base: (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40, 16:9;
#   - cielo: u = yaw su 360°, v = elevazione tra -12° e 78°; nuvole alte: fascia che si ripete ogni 120° (-2°…46°);
#   - livelli su archi di cilindro col centro in (x 0, z 14): colonna u con l'angolo θ (più pixel al centro), riga v con
#     la quota tra y0 e y1; le file di cuscini del mare di nuvole: u lineare nell'angolo, si ripete ogni 'periodo' gradi.
# La Cengia resta quella della miniatura di Denis (assets/arene_voidrise/arena_montagne.webp, che qui si legge solo):
# il bagliore del tramonto basso tra le cime un poco a sinistra del centro, la coppia di cime a sinistra, il grande
# massiccio a destra, la cima scura al centro davanti, il mare di nuvole tra le valli.
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arene_voidrise2'))
import dipingi as D  # noqa: E402

D.QUI = os.path.dirname(os.path.abspath(__file__))   # così D.salva scrive in questa cartella

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from dipingi import (colore, ss, mix, tinta, sfoca, sfoca_x, rumore, creste, grana, tratti, cuci_x, salva, rampa,  # noqa: E402
                     griglia_cielo, griglia_nuvole, Arco, altezza_arco, pennellata, dipingi_nuvole, NUV_PERIODO, NUV_EL,
                     TH_MAX, Campo, theta_da_u, bordi_luce, normali, luce)

cv2.setNumThreads(1)          # la macchina è condivisa: niente lavori in parallelo
F = np.float32
QUI = D.QUI
CAMV = np.array([0.0, 3.5, 14.0])
PROVA = None


def prova(nome, rgb, alfa=None, scala=0.5):
    """scrive una copia .png (rimpicciolita) da guardare, con l'alfa su un fondo a scacchi."""
    if not PROVA:
        return
    os.makedirs(PROVA, exist_ok=True)
    rgb = np.clip(rgb, 0, 1)
    if alfa is not None:
        h, w = alfa.shape
        sc = ((np.indices((h, w)).sum(0) // 16) % 2).astype(F) * 0.12 + 0.2
        rgb = rgb * alfa[..., None] + sc[..., None] * (1 - alfa[..., None])
    im = (rgb * 255 + 0.5).astype(np.uint8)
    if scala != 1:
        im = cv2.resize(im, (int(im.shape[1] * scala), int(im.shape[0] * scala)), interpolation=cv2.INTER_AREA)
    Image.fromarray(im).save(os.path.join(PROVA, nome + '.png'))


def wrap(a):
    return (np.asarray(a, F) + 180) % 360 - 180


# =============================================================================================
# Strumenti presi dalle arene nuove (copiati da ../arene_cielo_giardino/pittura.py): bolle e file di cuscini
# =============================================================================================
def bolle_px(H, W, bolle, periodico=False):
    """unione di ellissi in pixel [(cx, cy, rx, ry)]: m = 1 - d² della bolla più «dentro» (-4 fuori da tutte) e rilievo
    a cupola (ogni bolla è una mezza sfera alta min(rx, ry) pixel)."""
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


def fascia_masse(W, H, seme, asp, larghe, alte, bolla, varchi, colori, alt=0.9, oro='#ffcf86', varco_largo=1.0, fondo=0.16):
    """fila del mare di nuvole che si ripete in orizzontale: masse di misure diverse che si fondono una nell'altra,
    orlate di bolle (il cavolfiore); tra una massa e l'altra qualche varco da cui sale la luce. Le misure sono in pixel
    «a vista»: in orizzontale si dividono per asp (così le bolle restano tonde sullo schermo).
    colori: ombra (piede), corpo, luce (cime), orlo."""
    rng = np.random.default_rng(seme)
    Wv = W * asp
    Y, X = np.mgrid[0:H, 0:W].astype(F)
    v = 1 - Y / H
    xv = (np.arange(W, dtype=F) + 0.5) * asp
    centri_v = (rng.uniform(0, 1) + np.arange(varchi) / max(1, varchi) + rng.uniform(-0.08, 0.08, varchi)) % 1.0 * Wv
    larg_v = rng.uniform(0.9, 1.4, varchi) * H * 0.55 * varco_largo

    def dist_varco(x):
        if varchi == 0:
            return np.full_like(np.asarray(x, F), 1e9)
        d = np.abs(((np.asarray(x, F)[..., None] - centri_v + Wv / 2) % Wv) - Wv / 2) - larg_v
        return d.min(-1)
    masse = []
    x = rng.uniform(0, H)
    while x < Wv:
        hw = rng.uniform(*larghe) * H
        hh = rng.uniform(*alte) * (rng.uniform(1.0, 1.35) if rng.random() < 0.18 else 1.0)
        c = x + hw * 0.7
        if dist_varco(c) > hw * 0.25:
            masse.append((c, hw, min(1.0, hh)))
        x += hw * rng.uniform(0.75, 1.35)
    prof = np.full(W, 0.0, F)
    for (c, hw, hh) in masse:
        for cc in (c - Wv, c, c + Wv):
            t = (xv - cc) / hw
            dome = np.clip(1 - t * t, 0, 1) ** 0.55
            prof = np.maximum(prof, hh * dome)
    u = (np.arange(W) + 0.5) / W
    ond = np.zeros(W, F)
    for k, amp in [(int(Wv / (H * 0.6)), 0.06), (int(Wv / (H * 0.25)), 0.03)]:
        ond += amp * np.sin(2 * math.pi * (k * u + rng.uniform(0, 1)))
    fondo = fondo * ss(0.0, H * 0.4, dist_varco(xv))
    prof = np.maximum(prof + ond * (prof > 0.1), fondo)
    prof_px = H * alt * np.clip(prof, 0.04, 1.0)
    bolle = []
    x = 0.0
    while x < Wv:
        i = int(x / asp) % W
        rel = prof_px[i] / (H * alt)
        r = bolla * rng.uniform(0.55, 1.4) * (0.45 + 0.75 * rel)
        cy = H - prof_px[i] + r * rng.uniform(0.7, 0.95)
        bolle.append((x / asp, cy, r * rng.uniform(1.0, 1.3) / asp, r))
        yy, rr = cy, r
        while yy < H + rr and rng.random() < 0.8:
            r2 = min(bolla * 1.6, rr * rng.uniform(0.9, 1.3))
            yy += rr * rng.uniform(0.8, 1.25)
            bolle.append(((x + rng.uniform(-0.7, 0.7) * rr) / asp, yy, r2 * rng.uniform(1.1, 1.45) / asp, r2))
            rr = r2
        x += r * rng.uniform(0.5, 0.85)
    m, ril = bolle_px(H, W, bolle, periodico=True)
    cima = (H - prof_px)[None, :]
    pieno = np.clip((Y - cima - 10) / 10, -4, 1)
    m = np.maximum(m, pieno)
    ril = np.maximum(ril, np.clip((Y - cima) * 0.25, 0, 5))
    n1 = rumore(H, W, W / 64, seme + 1, 4, ripeti=True) - 0.5
    n2 = rumore(H, W, W / 200, seme + 3, 3, ripeti=True) - 0.5
    # bordi sfumati (non ritagliati) e le bolle che si fondono in masse morbide: dipinte, non batuffoli col contorno;
    # niente grana fine sull'orlo
    dens = ss(-0.3, 0.24, m + n1 * 0.06 + n2 * 0.12)
    N = normali(sfoca(ril, 3.2) + n1 * 1.5 + n2 * 2.5, 1.0)
    dif = luce(N, (0.0, 0.75, -0.3))
    va = v / alt + n1 * 0.08
    # il corpo: viola in basso (nella foschia) e nelle pance; ogni gobba prende la luce dove guarda in su, così dentro la
    # massa si leggono le gobbe una sopra l'altra
    c = mix(tinta(v, colori[0]), tinta(v, colori[1]), ss(0.05, 0.55, va))
    c = mix(c, tinta(v, colori[2]), ss(0.32, 0.86, dif) * ss(0.1, 0.5, va) * 0.92)
    c = c * (0.9 + 0.14 * ss(0.1, 0.8, dif))[..., None]
    # le pieghe tra una gobba e l'altra, in ombra viola
    dog = sfoca(ril, 1.5) - sfoca(ril, 6.0)
    piega = np.maximum(ss(6.0, 0.0, sfoca(ril, 2.0)) * ss(0.25, 0.6, va), ss(-0.5, -4.0, dog))
    c = mix(c, tinta(v, colori[0]), piega * 0.45)
    # le cime accese dal sole: una luce larga e morbida sull'orlo in alto, non un filo
    rim = bordi_luce(dens, (0.0, -1.0), 11.0, 5.0)
    c = mix(c, tinta(v, colori[3]), rim * 0.5 * ss(0.3, 0.7, va))
    dv = dist_varco(xv)[None, :]
    if varchi:
        dc = np.abs(((xv[:, None] - centri_v + Wv / 2) % Wv) - Wv / 2)
        k = np.argmin(dc - larg_v, -1)
        g = np.exp(-(dc[np.arange(W), k] / (larg_v[k] * 0.9)) ** 2)[None, :]
    else:
        g = np.zeros((1, W), F)
    sale = ss(0.14, 0.36, v) * np.exp(-np.maximum(v - 0.36, 0) / 0.22)
    oro_ = tinta(v, colore(oro))
    vicino = np.exp(-np.maximum(dv, 0) / (H * 0.45)) * (dv < H * 1.2)
    c = mix(c, mix(oro_, tinta(v, colori[3]), 0.3), (vicino * sale * 0.45).astype(F))
    luce_varco = (g * sale * 0.7).astype(F)
    c = mix(c, oro_, luce_varco * (1 - dens))
    dens = np.maximum(dens, luce_varco)
    c = c * grana(H, W, seme + 2, 0.012, ripeti=True)[..., None]
    return c, dens


def fascia_cumuli(W, H, seme, asp, larghe, alte, bolla, varchi, colori, alt=0.9, oro='#ffcf86', varco_largo=1.0, fondo=0.16):
    """fila del mare di nuvole dipinta come fa un pittore: la sagoma dei cumuli (le stesse masse di fascia_masse), poi
    le gobbe tonde dipinte dal fondo in avanti, file su file (ogni gobba copre il piede di quella dietro): ognuna ha la
    cima accesa dal sole basso, il corpo lilla e la pancia in ombra viola, l'orlo in alto che si accende; le file più
    basse sono più in ombra. Bordi sfumati, niente contorno né grana; tra un cumulo e l'altro i varchi da cui sale la
    luce. Le misure sono in pixel «a vista» (in orizzontale si dividono per asp). colori: ombra, corpo, luce, orlo."""
    rng = np.random.default_rng(seme)
    Wv = W * asp
    Y, X = np.mgrid[0:H, 0:W].astype(F)
    v = 1 - Y / H
    xv = (np.arange(W, dtype=F) + 0.5) * asp
    centri_v = (rng.uniform(0, 1) + np.arange(varchi) / max(1, varchi) + rng.uniform(-0.08, 0.08, varchi)) % 1.0 * Wv
    larg_v = rng.uniform(0.9, 1.4, varchi) * H * 0.55 * varco_largo

    def dist_varco(x):
        if varchi == 0:
            return np.full_like(np.asarray(x, F), 1e9)
        d = np.abs(((np.asarray(x, F)[..., None] - centri_v + Wv / 2) % Wv) - Wv / 2) - larg_v
        return d.min(-1)
    masse = []
    x = rng.uniform(0, H)
    while x < Wv:
        hw = rng.uniform(*larghe) * H
        hh = rng.uniform(*alte) * (rng.uniform(1.0, 1.35) if rng.random() < 0.18 else 1.0)
        cc = x + hw * 0.7
        if dist_varco(cc) > hw * 0.25:
            masse.append((cc, hw, min(1.0, hh)))
        x += hw * rng.uniform(0.75, 1.35)
    prof = np.full(W, 0.0, F)
    for (cc, hw, hh) in masse:
        for c3 in (cc - Wv, cc, cc + Wv):
            t = (xv - c3) / hw
            prof = np.maximum(prof, hh * np.clip(1 - t * t, 0, 1) ** 0.55)
    fondo = fondo * ss(0.0, H * 0.4, dist_varco(xv))
    prof = np.maximum(prof, fondo)
    prof_px = H * alt * np.clip(prof, 0.04, 1.0)
    cima = H - prof_px
    ombra, corpo, luce_, orlo = [np.asarray(k, F) for k in colori]
    c = np.zeros((H, W, 3), F) + ombra
    a = np.zeros((H, W), F)

    def gobba(cx, cy, rx, ry, buio, prima):
        # una gobba: in alto l'orlo sfumato e la luce a spicchio, in basso si scioglie nel corpo (niente contorno sotto
        # né ai lati, così le gobbe si fondono e non sembrano palle)
        for x0 in (cx - W, cx, cx + W):
            i0, i1 = max(0, int(x0 - rx) - 1), min(W, int(x0 + rx) + 2)
            j0, j1 = max(0, int(cy - ry) - 1), min(H, int(cy + ry * 1.6) + 2)
            if i1 <= i0 or j1 <= j0:
                continue
            xs = ((np.arange(i0, i1, dtype=F) + 0.5 - x0) / rx)[None, :]
            ys = ((np.arange(j0, j1, dtype=F) + 0.5 - cy) / ry)[:, None]
            d2 = xs * xs + np.minimum(ys, 0) ** 2
            m = ss(1.0, 0.78, d2) * ss(1.55, 0.35, ys)
            if m.max() <= 0:
                continue
            # in controluce: il davanti della gobba è in ombra lilla e viola (più scura in basso), la luce del sole basso
            # sta in uno spicchio lungo l'orlo in alto, che sul bordo si accende di pesca
            col = mix(tinta(d2, corpo), tinta(d2, ombra), ss(-0.2, 1.25, ys) * 0.85)
            col = mix(col, tinta(d2, luce_), ss(0.2, 0.75, d2) * ss(0.2, -0.5, ys) * (1 - buio) * 0.92)
            orl = ss(0.5, 0.88, d2) * ss(0.0, -0.6, ys) * (1.0 if prima else 0.5) * (1 - buio * 0.6)
            col = mix(col, tinta(d2, orlo), orl * 0.85)
            c[j0:j1, i0:i1] = mix(c[j0:j1, i0:i1], col, m)
            a[j0:j1, i0:i1] = np.maximum(a[j0:j1, i0:i1], m)
    # le file di gobbe, dal fondo (la sagoma in alto) in avanti; la prima segue la cima delle masse ed è fatta di gobbe
    # di misure molto diverse
    for k in range(3):
        x = rng.uniform(0, bolla)
        while x < Wv:
            i = int(x / asp) % W
            rel = prof_px[i] / (H * alt)
            r = bolla * rng.uniform(0.5, 1.6) * (0.55 + 0.6 * rel) * (1.25 if k == 0 else 1.0 + 0.35 * k)
            cy = cima[i] + r * (0.95 + 1.2 * k) * rng.uniform(0.85, 1.15)
            if cy - r < H:
                gobba(x / asp, cy, r * rng.uniform(1.2, 1.6) / asp, r, min(0.85, k * 0.32), k == 0)
            x += r * rng.uniform(0.9, 1.5) * (1.3 if k else 0.8)
    # sotto le gobbe il corpo pieno, che scende nella foschia viola
    pieno = ss(0.0, 1.0, (Y - cima[None, :] - bolla * 2.4) / (bolla * 1.2))
    c = mix(c, tinta(v, ombra), pieno * (1 - a) )
    a = np.maximum(a, pieno)
    c = mix(c, tinta(v, ombra), ss(0.35, 0.0, v) * 0.55)
    dens = np.clip(sfoca(a, 1.2), 0, 1)
    # i varchi: da sotto sale la luce dorata
    dc = np.abs(((xv[:, None] - centri_v + Wv / 2) % Wv) - Wv / 2) if varchi else None
    if varchi:
        k = np.argmin(dc - larg_v, -1)
        g = np.exp(-(dc[np.arange(W), k] / (larg_v[k] * 0.9)) ** 2)[None, :]
    else:
        g = np.zeros((1, W), F)
    sale = ss(0.14, 0.36, v) * np.exp(-np.maximum(v - 0.36, 0) / 0.22)
    oro_ = tinta(v, colore(oro))
    luce_varco = (g * sale * 0.7).astype(F)
    c = mix(c, oro_, luce_varco * (1 - dens))
    dens = np.maximum(dens, luce_varco)
    c = c * grana(H, W, seme + 2, 0.008, ripeti=True)[..., None]
    return c, dens


# =============================================================================================
# CENGIA DELLE NEBBIE — tramonto d'alta quota: il sole appena sotto la cresta lontana, un poco a sinistra del centro;
# la neve delle cime rosa e oro dalla parte del bagliore, azzurra in ombra; nuvole scure e grandi in alto, orlate di
# pesca da sotto; il mare di nuvole tra le valli, lilla in ombra e rosa sulle cime.
# =============================================================================================
ML_SOLE = (-4.0, 1.5)          # yaw, elevazione del sole (gradi): gli stessi numeri sono nel modulo JS (MO.sole)
ML_ALZA = -14                  # come dipingi.MO_ALZA: miniatura ingrandita (1280x560) → camera di base


def ml_vicino(yaw, largo=32.0):
    return np.exp(-(wrap(np.asarray(yaw, F) - ML_SOLE[0]) / largo) ** 2).astype(F)


def ml_orizzonte(yaw):
    """colore dell'orizzonte (e della foschia) per ogni yaw: oro vicino al sole, rosa, poi malva e viola lontano."""
    dd = np.abs(wrap(np.asarray(yaw, F) - ML_SOLE[0]))
    return rampa(dd, [(0, '#ffcf96'), (7, '#ffbf8e'), (16, '#f7a88e'), (30, '#e6939a'), (52, '#c788a6'), (85, '#a281ad'), (130, '#8a7cab'), (180, '#7a75a6')])


def ml_cielo(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#c58d9e'), (-2, '#dc9898'), (0, '#e7a196'), (3, '#df989c'), (7, '#c48ca2'), (12, '#9f7ca3'),
                      (18, '#7b6c9d'), (26, '#5f5992'), (38, '#4a4784'), (55, '#383874'), (78, '#2b2c62')])
    c = mix(alto, ml_orizzonte(yaw), ss(10, -1, el) * 0.88)
    dy = wrap(yaw - ML_SOLE[0])
    de = el - ML_SOLE[1]
    largo = np.exp(-(dy / 36) ** 2 - (np.maximum(de, 0) / 14) ** 2 - (np.minimum(de, 0) / 5) ** 2)
    medio = np.exp(-(dy / 13) ** 2 - (de / 5.5) ** 2)
    cuore = np.exp(-(dy / 5) ** 2 - (de / 3.0) ** 2)
    c = mix(c, colore('#f4a582'), largo * 0.42)
    c = mix(c, colore('#ffc58e'), medio * 0.62)
    c = mix(c, colore('#fff0c8'), cuore * 0.8)
    return c


def montagne_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = ml_cielo(Y, E)
    v = rumore(H, W, 128, 2101, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.05 * ss(-4, 14, E)[..., None])
    return np.clip(c, 0, 1)


def montagne_nuvole(W=2048, H=1024):
    """fascia alta che scorre piano (si ripete ogni 120°): banchi grandi e scuri sopra le cime, orlati di pesca e d'oro
    da sotto (il sole è basso, sotto di loro); strisce sottili e accese sull'orizzonte davanti al bagliore; cirri alti
    appena rosati. Il sole, nella fascia, sta a (-4 mod 120) = 116°: lì le nuvole sono più accese."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    # banchi grandi: (yaw, el, mezza larghezza, altezza, forza)
    for i, (yc, ec, lg, al, f) in enumerate([(98, 14.5, 26, 6.5, 1.0), (74, 18.5, 30, 8, 0.95), (20, 15.0, 26, 7, 0.9),
                                             (46, 21.0, 24, 6, 0.85), (114, 24.5, 22, 6, 0.85), (60, 11.0, 15, 3.6, 0.8),
                                             (4, 25.0, 24, 6, 0.75), (88, 29.0, 22, 6, 0.7), (33, 10.0, 13, 3.2, 0.75),
                                             (40, 31.5, 28, 7, 0.6), (104, 35.0, 24, 6, 0.55), (10, 36.5, 20, 5, 0.5)]):
        dens = np.maximum(dens, D.cumulo(Y, E, yc, ec, lg, al, 2200 + i) * f)
    # strisce lunghe e sottili (le più basse passano davanti al bagliore)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([(112, 4.2, 16, 0.42, -0.012, 0.1, 0.85), (122 - 120, 6.8, 12, 0.35, -0.01, 0.0, 0.7),
                                                        (96, 6.0, 15, 0.5, -0.015, 0.0, 0.7), (55, 8.0, 20, 0.6, -0.02, 0.2, 0.7),
                                                        (16, 9.0, 18, 0.55, -0.02, 0.1, 0.6), (70, 40, 26, 1.2, -0.04, 0.0, 0.42),
                                                        (28, 42, 24, 1.0, -0.03, 0.0, 0.38)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=2250 + i) * f)
    n1 = rumore(H, W, 64, 2261, 5, cella_y=36, ripeti=True)
    n2 = rumore(H, W, 16, 2262, 3, ripeti=True)
    dens = np.clip(dens * (0.55 + 0.7 * n1) * (0.85 + 0.3 * n2) - 0.05, 0, 1)
    dens = sfoca(dens, 1.1)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 8), colore('#4c4470'), colore('#776a96'), colore('#f0a49c'), colore('#ffd4b6'),
                                       forza_luce=1.05, spessore_px=18, morbido=2.0)
    # vicino al sole gli orli diventano oro; più in alto le nuvole sono più fredde e scure
    vic = np.exp(-((((Y - (ML_SOLE[0] % NUV_PERIODO)) + 60) % 120 - 60) / 26) ** 2).astype(F)
    rgb = mix(rgb, rgb * colore('#ffd2a0') * 1.18, vic * acceso * 0.65)
    rgb = mix(rgb, rgb * colore('#b8b4e0'), ss(22, 42, E) * 0.35)
    rgb = rgb * grana(H, W, 2263, 0.035, ripeti=True)[..., None]
    alfa = ss(0.03, 0.6, dens) * 0.97 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


# ---- I monti: rilievo vero (creste con il profilo concavo, costole e canaloni lungo la pendenza, neve dove tiene)
#      visto dalla camera di base e «cotto» sugli archi; luce di traverso verso il bagliore, ombre azzurre, fili d'oro
#      sulle creste che si stagliano, foschia che sale dal mare di nuvole. ----
ML_LIV = {
    'lontano': dict(R=400.0, y0=-24.0, y1=90.0),
    'catena': dict(R=270.0, y0=-24.0, y1=110.0),
    'medio': dict(R=150.0, y0=-24.0, y1=26.0),
}


def ml_dir(mx, my):
    """punto della miniatura (1280x560) → (yaw, el) visto dalla camera di base."""
    yaw, el = D.schermo_dir(mx, my + ML_ALZA)
    return float(yaw), float(el)


def ml_cresta(c, punti, pend, p=0.8, d0=24.0, fondo=-30.0):
    """cresta: spezzata [(x, z, quota)]; ai lati la superficie scende col profilo concavo (ripida in cima, più dolce in
    basso: pend·d0·(d/d0)^p), unita al campo col massimo. Si calcola solo nel riquadro dove può superare 'fondo'."""
    P = np.asarray(punti, np.float64)
    dxc = (c.x1 - c.x0) / (c.nx - 1)
    dzc = (c.z1 - c.z0) / (c.nz - 1)
    for i in range(len(P) - 1):
        ax, az, ah = P[i]
        bx, bz, bh = P[i + 1]
        top = max(ah, bh)
        if top <= fondo:
            continue
        dmax = d0 * ((top - fondo) / (pend * d0)) ** (1 / p)
        i0 = max(0, int((min(ax, bx) - dmax - c.x0) / dxc))
        i1 = min(c.nx, int((max(ax, bx) + dmax - c.x0) / dxc) + 2)
        j0 = max(0, int((min(az, bz) - dmax - c.z0) / dzc))
        j1 = min(c.nz, int((max(az, bz) + dmax - c.z0) / dzc) + 2)
        if i1 <= i0 or j1 <= j0:
            continue
        X = c.X[j0:j1, i0:i1]
        Z = c.Z[j0:j1, i0:i1]
        vx, vz = bx - ax, bz - az
        L2 = vx * vx + vz * vz + 1e-9
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / L2, 0, 1)
        dx, dz = X - (ax + t * vx), Z - (az + t * vz)
        d = np.sqrt(dx * dx + dz * dz)
        h = ah + t * (bh - ah) - pend * d0 * (d / d0) ** p
        c.h[j0:j1, i0:i1] = np.maximum(c.h[j0:j1, i0:i1], h.astype(F))


def ml_monte(c, yaw, el, d, larg, seme, pend=1.15, denti=0.14, fondo=-30.0):
    """un monte con la cima vista dalla camera di base a (yaw, el), distante d: creste che scendono dalla cima (due
    davanti, due ai lati, una dietro, uno sperone corto), con qualche gendarme lungo le creste."""
    x, z = d * math.sin(math.radians(yaw)), CAMV[2] - d * math.cos(math.radians(yaw))
    H = CAMV[1] + d * math.tan(math.radians(el)) + 1.0
    r = np.random.default_rng(seme)
    L = max(20.0, (H - fondo) * larg * 0.75)
    rami = [(-30 + r.uniform(-14, 14), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-28, 28)),
            (32 + r.uniform(-14, 14), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-28, 28)),
            (-100 + r.uniform(-12, 10), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-18, 18)),
            (98 + r.uniform(-10, 12), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-18, 18)),
            (180 + r.uniform(-25, 25), L, 0.2, 0),
            (r.uniform(-8, 8), L * 0.75, 0.1, r.uniform(-14, 14))]
    for ang, Lr, fine, curva in rami:
        n = 10
        pts = []
        for i in range(n + 1):
            t = i / n
            a = math.radians(ang + curva * t)
            dente = (r.random() - 0.35) * denti * (H - fondo) * math.sin(t * math.pi) if 0 < i < n else 0
            pts.append((x + math.sin(a) * Lr * t, z + math.cos(a) * Lr * t, fondo + (H - fondo) * (1 - (1 - fine) * t ** 0.85) + dente))
        ml_cresta(c, pts, pend * (0.85 + 0.3 * r.random()), fondo=fondo)
    return x, z, H


def rumore_toro(N, cx, cy, seme, ottave=3):
    """rumore a valori che si ripete in x e in y (N×N): cx, cy celle per lato dell'ottava più grande."""
    rng = np.random.default_rng(seme)
    out = np.zeros((N, N), F)
    a, tot = 1.0, 0.0
    for _ in range(ottave):
        g = rng.random((cy, cx), dtype=F)
        g = np.concatenate([g[-2:], g, g[:2]], 0)
        g = np.concatenate([g[:, -2:], g, g[:, :2]], 1)
        up = cv2.resize(g, ((cx + 4) * N // cx, (cy + 4) * N // cy), interpolation=cv2.INTER_CUBIC)
        out += a * up[2 * N // cy:2 * N // cy + N, 2 * N // cx:2 * N // cx + N]
        tot += a
        a *= 0.5
        cx, cy = cx * 2, cy * 2
    out /= tot
    m, s = out.mean(), out.std() + 1e-6
    return np.clip(0.5 + (out - m) / s * 0.18, 0, 1).astype(F)


def ml_dettaglio(c, seme, k0, k1, a_grandi, a_fini, a_canali, cella_canali=(2.0, 26.0)):
    """costole e canaloni: rumore a creste a due scale (più forte in alto) e scanalature lungo la pendenza (rumore
    stirato nella direzione in cui scende il versante), solo sui versanti ripidi."""
    k = np.clip((c.h - k0) / (k1 - k0), 0, 1)
    g = creste(c.rumore(60, seme, 4))
    f = creste(c.rumore(16, seme + 1, 3))
    c.h = (c.h + (g * a_grandi + f * a_fini - (a_grandi + a_fini) * 0.42) * k).astype(F)
    dxc = (c.x1 - c.x0) / (c.nx - 1)
    hs = sfoca(c.h, 4.0)
    gz, gx = np.gradient(hs, dxc)
    pend = np.sqrt(gx * gx + gz * gz)
    ang = np.arctan2(gz, gx)
    ca, sa = np.cos(ang), np.sin(ang)
    lungo = c.X * ca + c.Z * sa
    trav = -c.X * sa + c.Z * ca
    N = 1024
    T = rumore_toro(N, 64, 6, seme + 2, 3)
    mx = ((trav / (64 * cella_canali[0])) * N) % N
    mz = ((lungo / (6 * cella_canali[1])) * N) % N
    s = cv2.remap(T, mx.astype(F), mz.astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    s = creste(s)
    ripido = ss(0.45, 1.3, pend)
    c.h = (c.h + (s - 0.45) * a_canali * k * ripido).astype(F)


def ml_neve(c, q, seme, larghezza=14.0):
    """quanta neve (0…1) sul campo: sopra la quota q (che ondeggia), sui versanti che la tengono (pendenza dei versanti
    larghi) e nei canaloni; poca sulle costole spazzate dal vento. Torna anche la cavità e la pendenza dei versanti
    larghi (per la luce a grandi piani)."""
    dxc = (c.x1 - c.x0) / (c.nx - 1)
    hs = sfoca(c.h, 5.0)
    gz, gx = np.gradient(hs, dxc)
    ny = 1 / np.sqrt(1 + gx * gx + gz * gz)
    cav = (sfoca(c.h, 3.0) - c.h) / dxc
    cav2 = (sfoca(c.h, 12.0) - c.h) / (dxc * 4)
    r = c.rumore(40, seme, 3)
    alt = ss(q - larghezza, q + larghezza * 0.6, c.h + (r - 0.5) * 26)
    # i grandi campi di neve: versanti larghi non troppo ripidi, canaloni grandi; le costole grandi restano roccia.
    # Soglia stretta: macchie dal bordo netto, come pennellate (niente puntinato)
    hg = sfoca(c.h, 9.0)
    gz2, gx2 = np.gradient(hg, dxc)
    nyg = 1 / np.sqrt(1 + gx2 * gx2 + gz2 * gz2)
    cavg = (sfoca(c.h, 16.0) - hg) / (dxc * 6)
    fine = c.rumore(10, seme + 1, 3) - 0.5
    val = (nyg - 0.56) * 3.0 + cavg * 1.2 + fine * 0.4 + (cav * 0.25)
    neve = alt * ss(-0.05, 0.08, val)
    hb = sfoca(c.h, 9.0)
    bz, bx = np.gradient(hb, dxc)
    return dict(neve=np.clip(sfoca(neve, 0.8), 0, 1).astype(F), cav=np.clip(cav + cav2 * 0.5, -2, 2).astype(F),
                sgx=bx.astype(F), sgz=bz.astype(F))


def campiona(c, A, X, Z):
    mx = ((X - c.x0) / (c.x1 - c.x0) * (c.nx - 1)).astype(F)
    mz = ((Z - c.z0) / (c.z1 - c.z0) * (c.nz - 1)).astype(F)
    return cv2.remap(A, mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def ml_rilievo(arco, c, campi, d0, d1, K=900, ss_=2, e=0.6, vuoto=-1e9, sfuma=4.0):
    """come dipingi.rilievo_su_arco (per ogni colonna si cammina lungo il raggio dalla camera di base e si tiene il primo
    campione che copre ogni riga), in più legge i campi del mondo in 'campi' (neve, cavità) nel punto visto."""
    W2, H2 = arco.W * ss_, arco.H * ss_
    th = np.radians(theta_da_u((np.arange(W2) + 0.5) / W2))
    yr = arco.y1 - (np.arange(H2) + 0.5) / H2 * (arco.y1 - arco.y0)
    dk = d0 * (d1 / d0) ** (np.arange(K) / (K - 1))
    X = (CAMV[0] + np.sin(th)[None] * dk[:, None]).astype(F)
    Z = (CAMV[2] - np.cos(th)[None] * dk[:, None]).astype(F)
    Hh = c(X, Z)
    ya = CAMV[1] + arco.R * (Hh - CAMV[1]) / dk[:, None]
    Ym = np.maximum.accumulate(ya, axis=0)
    idx = np.empty((H2, W2), np.int32)
    for j in range(W2):
        idx[:, j] = np.searchsorted(Ym[:, j], yr, side='left')
    dy = (arco.y1 - arco.y0) / H2
    alfa = np.clip((Ym[-1][None, :] - yr[:, None]) / dy + 0.5, 0, 1).astype(F)
    k = np.minimum(idx, K - 1)
    prendi = lambda A: np.take_along_axis(A, k, axis=0)
    if vuoto > -1e8:
        hk = np.take_along_axis(Hh, k, axis=0)
        alfa = alfa * ss(vuoto, vuoto + sfuma, hk).astype(F)
    hx = (c(X + e, Z) - c(X - e, Z)) / (2 * e)
    hz = (c(X, Z + e) - c(X, Z - e)) / (2 * e)
    n = np.stack([-prendi(hx), np.ones((H2, W2), F), -prendi(hz)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    mappe = dict(alfa=alfa, x=prendi(X), z=prendi(Z), h=prendi(Hh), d=dk[k].astype(F))
    for nome, A in campi.items():
        mappe[nome] = prendi(campiona(c, A, X, Z))
    giu = lambda A: cv2.resize(A.astype(F), (arco.W, arco.H), interpolation=cv2.INTER_AREA)
    out = {kk: giu(v) for kk, v in mappe.items()}
    nn = giu(n)
    out['n'] = nn / np.linalg.norm(nn, axis=-1, keepdims=True)
    v = np.stack([CAMV[0] - out['x'], CAMV[1] - out['h'], CAMV[2] - out['z']], -1)
    out['v'] = v / np.linalg.norm(v, axis=-1, keepdims=True)
    # spigoli che si stagliano (sopra c'è il cielo o un monte più lontano): lì il controluce accende un filo
    a_sopra = np.concatenate([np.zeros((1, arco.W), F), out['alfa'][:-1]], 0)
    d_sopra = np.concatenate([out['d'][:1] * 3, out['d'][:-1]], 0)
    salto = np.maximum(1 - a_sopra, ss(0.04, 0.16, (d_sopra - out['d']) / out['d']) * a_sopra)
    filo = np.zeros_like(salto)
    for s, w in [(0, 1.0), (1, 0.85), (2, 0.6), (3, 0.35), (4, 0.15)]:
        filo = np.maximum(filo, np.concatenate([np.zeros((s, arco.W), F), salto[:arco.H - s]], 0) * w)
    out['filo'] = (filo * out['alfa']).astype(F)
    return out


def ml_cresta_piena(m, fascia):
    """sotto il profilo che si staglia, le prime righe vedono tutte lo stesso punto della cresta (e quella del bordo,
    mezza trasparente, è mescolata col vuoto dietro): lì il tono veniva diverso dal versante, un filo come il bordo di un
    ritaglio. Per le prime 'fascia' righe (e per il trasparente sopra) si prendono le mappe delle righe sotto la fascia."""
    a = m['alfa']
    hh, ww = a.shape
    cima = np.argmax(a > 0.01, axis=0)
    cima = np.where(a.max(0) > 0.01, cima, hh - 1)
    righe = np.arange(hh)[:, None]
    rif = (cima + fascia)[None, :]
    # specchiate sotto la fascia (così la fascia ha le stesse variazioni del versante, non un tono unico)
    k = np.minimum(np.where(righe < rif, 2 * rif - np.maximum(righe, cima[None, :]), righe), hh - 1)
    out = dict(m)
    for nome, A in m.items():
        if nome in ('alfa', 'filo') or not isinstance(A, np.ndarray) or A.shape[:2] != (hh, ww):
            continue
        kk = k if A.ndim == 2 else k[..., None].repeat(A.shape[2], 2)
        out[nome] = np.take_along_axis(A, kk, axis=0)
    return out


def ml_tono(m, yaw_px, pal, seme):
    """luce del tramonto di traverso (verso il bagliore) sulla roccia e sulla neve, ombre azzurre, fili d'oro sulle
    creste che si stagliano e sui versanti radenti, pennellate lungo la pendenza, foschia dal mare di nuvole."""
    if pal.get('cresta_piena'):
        m = ml_cresta_piena(m, pal['cresta_piena'])
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    neve, cav = m['neve'], m['cav']
    nb = np.stack([-m['sgx'], np.ones_like(d), -m['sgz']], -1)
    nb /= np.linalg.norm(nb, axis=-1, keepdims=True)
    S = D.dir_mondo(ML_SOLE[0], ML_SOLE[1] + 12)
    perp = S[None, None] - np.sum(S * v, -1, keepdims=True) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.9 + np.array([0, 0.25, 0], F) + v * 0.05
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    hh, ww = d.shape
    pa, pb = tratti(hh, ww, 64, 30, 2.0, seme), tratti(hh, ww, -64, 30, 2.0, seme + 1)
    pen = np.where(nb[..., 0] > 0, pa, pb)
    nl_g = np.sum(nb * L, -1)
    nl = nl_g + (np.sum(n * L, -1) - nl_g) * pal.get('fine', 0.55) + pen * 0.15
    # il sole è basso: lo prendono solo le parti alte (sotto la linea dell'ombra, che ondeggia, tutto è in ombra azzurra)
    if pal.get('sole_h'):
        ondina = (rumore(hh, ww, 48, seme + 7, 3) - 0.5) * pal['sole_h'][2]
        alto = ss(pal['sole_h'][0], pal['sole_h'][1], h + ondina)
        nl = nl * alto + (nl * 0.35 - 0.4) * (1 - alto)     # in ombra resta un poco di forma (la luce del cielo)
    lato = ss(-0.02, 0.3, nl)
    vic = ml_vicino(yaw_px, pal.get('vic', 34.0))
    roccia = mix(tinta(d, colore(pal['r_ombra'])), tinta(d, colore(pal['r_luce'])), lato)
    roccia = roccia * (1 - 0.22 * ss(0.1, 1.0, cav))[..., None]
    roccia = mix(roccia, roccia * colore('#ffd8c0') * 1.1, lato * vic * 0.4)
    n_luce = mix(tinta(d, colore(pal['n_luce'])), tinta(d, colore(pal['n_oro'])), vic * 0.6)
    t_neve = ss(-0.12, 0.4, nl)
    nevec = mix(tinta(d, colore(pal['n_ombra'])), tinta(d, colore(pal.get('n_mezzo', '#c7a3c6'))), ss(0.0, 0.5, t_neve))
    nevec = mix(nevec, n_luce, ss(0.45, 1.0, t_neve))
    nevec = nevec * (1 - 0.1 * ss(0.2, 1.2, cav))[..., None]
    c = mix(roccia, nevec, neve)
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente ** 1.5 * ss(0.35, 0.7, nl) * 2.0, 0, 1)
    vb = ml_vicino(yaw_px, pal['bordo_largo']) if pal.get('bordo_largo') else vic
    c = mix(c, tinta(d, colore(pal['bordo'])), bordo * (pal.get('bordo_base', 0.2) + 0.45 * vb))
    c = c * (1 + pen[..., None] * 0.07)
    # il filo di controluce sugli spigoli che si stagliano: più forte verso il sole, più caldo sulla neve
    # con 'filo_largo' resta solo vicino al sole (dove il controluce ha senso), con 'filo_sfoca' è sfumato
    if pal.get('filo_largo'):
        fb = pal.get('filo_base', 0.3)
        filo = m['filo'] * (pal.get('filo', 0.6) * (fb + (1 - fb) * ml_vicino(yaw_px, pal['filo_largo'])))
    else:
        filo = m['filo'] * (pal.get('filo', 0.6) * (0.3 + 0.7 * vic))
    if pal.get('filo_sfoca'):
        filo = sfoca(np.ascontiguousarray(filo, F), pal['filo_sfoca'])
    c = mix(c, tinta(d, colore(pal['bordo'])), np.clip(filo, 0, 1))
    orizz = ml_orizzonte(yaw_px)
    neb = 1 - np.exp(-np.maximum(d - pal['neb_da'], 0) / pal['neb_scala'])
    c = mix(c, orizz, np.clip(neb * pal['neb_max'], 0, 0.9))
    # la nebbia che sale dal mare di nuvole: lilla, rosata verso il sole
    nb_col = mix(tinta(d, colore(pal.get('nebbia', '#ad91b6'))), tinta(d, colore('#e7a8a0')), vic * pal.get('nebbia_sole', 0.7))
    c = mix(c, nb_col, np.clip(ss(pal['base'][1], pal['base'][0], h) * pal['base_forza'], 0, 0.95))
    return c


# Tavolozze dei tre livelli. sole_h: il sole basso prende solo le parti più alte di (quota da, quota a, ondeggio): sotto,
# ombra azzurra; nebbia: la foschia lilla che sale dal mare di nuvole (base: tra le quote base[1] e base[0]).
ML_PAL = {
    'catena': dict(r_ombra='#2a2a4a', r_luce='#5c4c6c', n_ombra='#4e5690', n_mezzo='#7c7aac', n_luce='#f6bcb2', n_oro='#ffcf9c', bordo='#ffd8b0',
                   neb_da=200, neb_scala=900, neb_max=0.3, base=(-12, 10), base_forza=0.6, filo=0.7, fine=0.25, nebbia='#968ab6',
                   nebbia_sole=0.35, sole_h=(18, 46, 22)),
    'lontano': dict(r_ombra='#5a5890', r_luce='#9a809e', n_ombra='#7a80b8', n_mezzo='#a09cc4', n_luce='#ffd0c4', n_oro='#ffd8b0', bordo='#ffe8cc',
                    neb_da=150, neb_scala=500, neb_max=0.45, base=(-12, 12), base_forza=0.6, filo=0.55, fine=0.3, nebbia='#a296c0',
                    nebbia_sole=0.4, sole_h=(12, 40, 20)),
    'medio': dict(r_ombra='#1c1b31', r_luce='#463c5e', n_ombra='#465082', n_mezzo='#6a6c9c', n_luce='#d0a4aa', n_oro='#f0b58c', bordo='#ffcc9a',
                  neb_da=120, neb_scala=2000, neb_max=0.12, base=(-16, -6), base_forza=0.55, filo=0.5, filo_base=0.0, filo_largo=6.0, filo_sfoca=1.8, bordo_base=0.06, bordo_largo=8.0, cresta_piena=5,
                  vic=24.0, nebbia='#5e557f',
                  nebbia_sole=0.3, fine=0.4, sole_h=(0, 16, 10)),
}


def ml_campo_catena():
    c = Campo(-640, 640, -720, 240, 2560, 1920, base=-30)
    vette = []
    # sinistra: la coppia di cime e la cresta che le unisce (come nella miniatura)
    for i, (mx, my, d, lg) in enumerate([(240, 165, 300, 1.4), (380, 132, 310, 1.3), (470, 178, 300, 1.2), (110, 210, 300, 1.5), (-40, 240, 310, 1.7), (560, 220, 290, 1.3)]):
        yaw, el = ml_dir(mx, my)
        vette.append(ml_monte(c, yaw, el, d, lg, 2300 + i))
    # destra: il grande massiccio (la cima esce in alto) con le spalle
    for i, (mx, my, d, lg) in enumerate([(948, 12, 300, 1.1), (850, 70, 290, 1.2), (1050, 92, 295, 1.1), (1150, 140, 300, 1.2), (760, 150, 280, 1.3),
                                         (1250, 175, 305, 1.3), (1380, 200, 310, 1.5), (700, 205, 275, 1.4)]):
        yaw, el = ml_dir(mx, my)
        vette.append(ml_monte(c, yaw, el, d, lg, 2320 + i, denti=0.16, pend=1.3))
    for yaw in (-100, -80, -62, 75, 95):
        ml_monte(c, yaw, 5.5, 320, 1.4, 2350 + abs(yaw), pend=0.95, denti=0.12)
    ml_dettaglio(c, 2360, -30, 50, 12.0, 1.8, 6.0, cella_canali=(2.4, 28.0))
    return c, vette


def ml_mappe(quale, W=2048):
    """il rilievo di un livello visto dalla camera di base: (arco, mappe, vette)."""
    o = ML_LIV[quale]
    vette = []
    if quale == 'catena':
        arco = Arco(o['R'], o['y0'], o['y1'], W, altezza_arco(o['R'], o['y0'], o['y1'], W))
        c, vette = ml_campo_catena()
        m = ml_rilievo(arco, c, ml_neve(c, 20.0, 2370, 12.0), 150, 700, K=900, vuoto=-20, sfuma=6)
    elif quale == 'lontano':
        arco = Arco(o['R'], o['y0'], o['y1'], W, altezza_arco(o['R'], o['y0'], o['y1'], W))
        c = Campo(-820, 820, -900, 300, 2200, 1600, base=-30)
        for i, (mx, my, d, lg) in enumerate([(-120, 250, 520, 2.2), (30, 236, 500, 2.0), (140, 250, 520, 2.2), (300, 232, 540, 2.4), (500, 214, 560, 2.2),
                                             (640, 228, 560, 2.4), (1150, 205, 540, 2.0), (1320, 230, 520, 2.4), (1500, 250, 520, 2.4)]):
            yaw, el = ml_dir(mx, my)
            ml_monte(c, yaw, el, d, lg, 2400 + i, pend=0.95, denti=0.1)
        for yaw in (-100, -80, 80, 100):
            ml_monte(c, yaw, 4.0, 520, 1.6, 2450 + abs(yaw), pend=0.85, denti=0.1)
        ml_dettaglio(c, 2460, -10, 60, 7.0, 2.5, 2.6)
        m = ml_rilievo(arco, c, ml_neve(c, 18.0, 2470, 12.0), 200, 820, K=800, vuoto=-20, sfuma=7)
    else:
        # la cima scura al centro, davanti al bagliore: la piramide grande con le spalle e le cime minori dietro
        arco = Arco(o['R'], o['y0'], o['y1'], W, 512)
        c = Campo(-420, 420, -420, 180, 2100, 1500, base=-30)
        for i, (mx, my, d, lg) in enumerate([(600, 250, 165, 1.9), (500, 296, 160, 2.0), (712, 290, 162, 1.9), (400, 326, 170, 2.4),
                                             (820, 318, 170, 2.3)]):
            yaw, el = ml_dir(mx, my)
            ml_monte(c, yaw, el, d, lg, 2500 + i, denti=0.18, pend=1.2)
        ml_dettaglio(c, 2560, -16, 14, 10.0, 2.6, 6.0, cella_canali=(1.2, 14.0))
        campi = ml_neve(c, -6.0, 2570, larghezza=10.0)
        m = ml_rilievo(arco, c, campi, 80, 400, K=800, vuoto=-20, sfuma=6)
    return arco, m, vette


def montagne_livello(quale, seme, W=2048):
    arco, m, vette = ml_mappe(quale, W)
    col = ml_tono(m, arco.TH, ML_PAL[quale], seme)
    return arco, col * grana(arco.H, W, seme + 10, 0.03)[..., None], m['alfa'], vette


# ---- Le file di cuscini del mare di nuvole (raggio, y0, y1, periodo in gradi, W, H): gli stessi numeri nel modulo JS ----
ML_CUSCINI = [
    ('montagne_cuscini1.webp', 52.0, -14.0, 1.5, 50.0, 1024, 256),
    ('montagne_cuscini2.webp', 85.0, -16.0, -1.5, 56.0, 1024, 192),
    ('montagne_cuscini3.webp', 140.0, -18.0, -3.0, 64.0, 1024, 128),
]
# la quarta fila (raggio 230, davanti alla catena) riusa la terza, spostata


def montagne_cuscini():
    out = []
    for i, (nome, R, y0, y1, per, W, H) in enumerate(ML_CUSCINI):
        gradi_v = math.degrees((y1 - y0) / R)
        asp = (H / gradi_v) / (W / per)
        # ombra (le pance viola), corpo, luce (le cime al sole), orlo
        col = [['#382e62', '#5c4e86', '#e8a4b2', '#ffd4ac'], ['#41376c', '#685a90', '#dea4b2', '#ffd4b2'],
               ['#4e447a', '#7a6c9e', '#cfa6b6', '#ffd8c0']][i]
        larghe = [(0.35, 0.95), (0.4, 1.1), (0.4, 1.1)][i]
        alte, alt = [((0.78, 1.0), 0.96), ((0.6, 1.0), 0.9), ((0.45, 1.0), 0.9)][i]
        bolla = [46, 27, 20][i] * H / 256 * (2 if H <= 128 else 1)
        # le file vicine sono alte nella vista rispetto al loro giro: varchi più stretti, se no restano vuote
        rgb, a = fascia_cumuli(W, H, 2600 + i, asp, larghe, alte, bolla, [1, 2, 1][i], [colore(h) for h in col], alt,
                               varco_largo=[0.35, 0.6, 1.0][i], fondo=[0.4, 0.32, 0.16][i])
        out.append((nome, rgb, a))
    return out


def genera_montagne():
    print('montagne')
    c = montagne_cielo()
    salva('montagne_cielo.webp', c, qualita=92)
    prova('m_cielo', c, scala=1)
    nr, na = cuci_x(*montagne_nuvole())
    salva('montagne_nuvole.webp', nr, na, qualita=88)
    prova('m_nuvole', nr, na)
    arco, col, a, _ = montagne_livello('lontano', 2480)
    salva('montagne_lontano.webp', col, a, qualita=88)
    prova('m_lontano', col, a)
    arco, col, a, vette = montagne_livello('catena', 2380)
    salva('montagne_catena.webp', col, a, qualita=88)
    prova('m_catena', col, a)
    print('  vette della catena (x, z, quota):', [(round(x, 1), round(z, 1), round(h, 1)) for x, z, h in vette[:8]])
    arco, col, a, _ = montagne_livello('medio', 2580)
    salva('montagne_medio.webp', col, a, qualita=88)
    prova('m_medio', col, a)
    for nome, rgb, a in montagne_cuscini():
        r2, a2 = cuci_x(rgb, a)
        salva(nome, r2, a2, qualita=88)
        prova(nome.replace('.webp', ''), r2, a2, scala=1)


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--prova' in args:
        i = args.index('--prova')
        PROVA = args[i + 1]
        del args[i:i + 2]
    quali = args or ['tutte']
    if 'montagne' in quali or 'tutte' in quali:
        genera_montagne()
