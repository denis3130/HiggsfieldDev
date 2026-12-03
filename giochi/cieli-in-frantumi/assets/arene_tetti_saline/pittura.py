#!/usr/bin/env python3
# Fondali dipinti col codice per «Tetti di Porto Vela» (tetti) e «Saline di Cristallo» (saline), le due arene di
# js/arene_tetti_saline.js. Usa gli strumenti di ../arene_voidrise2/dipingi.py (rumore, sagome, luce, archi, cielo)
# e scrive i .webp in questa cartella. Tutto è deterministico (semi fissi): rifarlo dà gli stessi file.
# Niente lavori in parallelo (una macchina condivisa): un solo processo.
#
# Uso:  python3 -B pittura.py [tetti|saline|tutte]
#
# Geometria (la stessa di js/arene_tetti_saline.js e di dipingi.py):
#   - cielo: u = yaw su 360°, v = elevazione tra -12° e 78°; nuvole: fascia che si ripete ogni 120° (-2°…46°);
#   - livelli su archi di cilindro col centro in (x 0, z 14): colonna u con l'angolo θ (più pixel al centro), riga v con
#     la quota tra y0 e y1.
import math
import os
import sys

sys.dont_write_bytecode = True                       # niente __pycache__ nella cartella degli altri
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arene_voidrise2'))
import dipingi as D  # noqa: E402

D.QUI = os.path.dirname(os.path.abspath(__file__))   # così D.salva scrive in questa cartella

import cv2  # noqa: E402
import numpy as np  # noqa: E402

from dipingi import (colore, ss, mix, tinta, sfoca, sfoca_x, rumore, grana, cuci_x, salva, rampa,  # noqa: E402
                     griglia_cielo, griglia_nuvole, Arco, NUV_EL, NUV_PERIODO, dipingi_nuvole, pennellata)

F = np.float32
cv2.setNumThreads(1)                                 # una macchina sola per cinque: un filo solo


# =============================================================================================
# TETTI DI PORTO VELA — tramonto rosa e oro sopra una baia; il sole basso sul mare, appena a destra del centro.
# =============================================================================================
TE_SOLE = (6.0, 3.0)            # yaw, elevazione del sole (gradi): gli stessi numeri sono nel modulo JS (TE.sole)


def te_orizzonte(yaw):
    dd = np.abs(((np.asarray(yaw, F) - TE_SOLE[0] + 180) % 360) - 180)
    return rampa(dd, [(0, '#ffd890'), (14, '#ffcb8c'), (32, '#ffb48a'), (60, '#f8a090'), (100, '#e894a2'), (180, '#cf90b4')])


def te_cielo(yaw, el):
    """oro attorno al sole basso, albicocca e salmone sull'orizzonte, rosa e malva più su, poi lilla e un pervinca
    profondo allo zenit."""
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#e8a48e'), (-3, '#f6b28a'), (0, '#ffc088'), (3, '#ffb888'), (7, '#ffa98c'), (12, '#f99a95'),
                      (18, '#ec8ea2'), (25, '#d384ae'), (33, '#ae7bb4'), (44, '#8a71b2'), (58, '#6763a8'), (78, '#4c5096')])
    m = lambda a, b, t: a + (b - a) * np.asarray(t, F)[..., None]
    c = m(alto, te_orizzonte(yaw), ss(11, -1, el) * 0.82)
    dyaw = (yaw - TE_SOLE[0] + 180) % 360 - 180
    de = el - TE_SOLE[1]
    largo = np.exp(-(dyaw / 42) ** 2 - (np.maximum(de, 0) / 17) ** 2 - (np.minimum(de, 0) / 6) ** 2)
    medio = np.exp(-(dyaw / 14) ** 2 - (de / 6.5) ** 2)
    cuore = np.exp(-(dyaw / 5.0) ** 2 - (de / 3.4) ** 2)
    c = m(c, colore('#ffc37e'), largo * 0.5)
    c = m(c, colore('#ffd890'), medio * 0.62)
    c = m(c, colore('#fff0c6'), cuore * 0.85)
    return c


def tetti_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = te_cielo(Y, E)
    v = rumore(H, W, 128, 2101, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.05 * ss(-4, 14, E)[..., None])
    # velature orizzontali appena più calde o più fredde (strati d'aria)
    s = rumore(H, W, 256, 2102, ottave=2, cella_y=6, ripeti=True)
    c = mix(c, c * colore('#ffe2c8') * 1.04, ss(0.55, 0.75, s) * ss(30, 4, E) * 0.5)
    return np.clip(c, 0, 1)


def metti_batuffolo(dens, yc, ec, rx, ry, periodo=120.0, el=NUV_EL):
    """un batuffolo gaussiano (yaw, el, raggi in gradi) nella fascia che si ripete: si calcola solo nella sua finestra."""
    H, W = dens.shape
    cx = yc / periodo * W
    cy = (el[1] - ec) / (el[1] - el[0]) * H
    sx = rx / periodo * W
    sy = ry / (el[1] - el[0]) * H
    x0, x1 = int(math.floor(cx - 3 * sx)), int(math.ceil(cx + 3 * sx)) + 1
    y0, y1 = max(0, int(math.floor(cy - 3 * sy))), min(H, int(math.ceil(cy + 3 * sy)) + 1)
    if y1 <= y0:
        return
    xs = np.arange(x0, x1)
    ys = np.arange(y0, y1)
    b = np.exp(-(((xs[None, :] + 0.5 - cx) / sx) ** 2) - (((ys[:, None] + 0.5 - cy) / sy) ** 2)).astype(F)
    cols = xs % W
    dens[y0:y1, cols] = np.maximum(dens[y0:y1, cols], b)


def tetti_nuvole(W=2048, H=1024):
    """la fascia che scorre: cumuli bassi e larghi col ventre acceso d'oro dal sole che sta sotto, corpo rosa e cime
    malva; lunghe pennellate di altostrati più in alto (rosa e lilla, accese da sotto); strisce sottili sull'orizzonte
    che passano davanti al sole; qualche cirro alto. Il cielo resta aperto in mezzo."""
    Y, E = griglia_nuvole(W, H)
    # 1) cumuli bassi e larghi (base piatta, cima a bolle), sfrangiati
    cum = np.zeros((H, W), F)
    for i, (yc, ec, lg, al, f) in enumerate([(10, 5.5, 11, 4.0, 0.9), (44, 8.0, 15, 5.5, 0.95), (78, 4.5, 9, 3.2, 0.85),
                                             (103, 9.5, 13, 5.0, 0.9), (27, 13.5, 8, 3.0, 0.7), (63, 16.5, 9, 3.4, 0.65),
                                             (92, 19.0, 7, 2.6, 0.55), (115, 3.5, 6, 2.0, 0.7)]):
        cum = np.maximum(cum, D.cumulo(Y, E, yc, ec, lg, al, 2120 + i, bolle=11) * f)
    n1 = rumore(H, W, 64, 2131, 5, cella_y=36, ripeti=True)
    n2 = rumore(H, W, 14, 2132, 3, ripeti=True)
    cum = np.clip(cum * (0.5 + 0.75 * n1) * (0.82 + 0.35 * n2) - 0.06, 0, 1)
    # 2) altostrati: lunghe pennellate morbide e sfrangiate (niente chiazze a coriandoli), più fitte e più lunghe in
    #    alto, accese da sotto
    alto = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([
            (18, 23.0, 30, 1.5, -0.03, 0.4, 0.75), (66, 26.5, 36, 1.8, -0.02, -0.3, 0.7), (104, 20.5, 24, 1.2, -0.04, 0.3, 0.65),
            (42, 31.5, 28, 1.3, -0.04, 0.0, 0.55), (90, 33.5, 22, 1.1, -0.03, 0.3, 0.5), (3, 29.0, 16, 0.9, -0.02, -0.2, 0.5),
            (55, 17.0, 16, 0.8, -0.02, 0.1, 0.5), (117, 15.5, 12, 0.7, -0.03, 0.0, 0.45)]):
        alto = np.maximum(alto, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=2190 + i) * f)
    fib2 = rumore(H, W, 70, 2112, 4, cella_y=7, ripeti=True)
    alto = alto * (0.4 + 0.8 * ss(0.3, 0.72, fib2)) * (0.75 + 0.4 * rumore(H, W, 22, 2113, 3, cella_y=10, ripeti=True))
    # 3) cirri alti, sfilacciati in fili
    cir = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([(8, 38.0, 30, 0.9, -0.07, 0.5, 0.6), (52, 42.0, 26, 0.8, -0.05, -0.4, 0.5),
                                                       (95, 36.0, 22, 0.7, -0.08, 0.2, 0.5), (33, 31.0, 16, 0.6, -0.04, 0.0, 0.4)]):
        cir = np.maximum(cir, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=2140 + i) * f)
    fib = rumore(H, W, 90, 2150, 4, cella_y=5, ripeti=True)
    cir = cir * (0.15 + 1.1 * ss(0.38, 0.78, fib))
    dens = np.clip(np.maximum(np.maximum(cum, alto * 0.85), cir), 0, 1)
    dens = sfoca(dens, 1.0)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 7), colore('#9a6ca6'), colore('#e293b0'), colore('#ffc485'), colore('#fff1c8'),
                                       forza_luce=1.15, spessore_px=16, morbido=1.8)
    # in alto più fredde e lilla, in basso più dorate
    rgb = mix(rgb, rgb * colore('#c8c2f0') * 1.02, ss(18, 40, E) * 0.45)
    rgb = mix(rgb, rgb * colore('#ffe2b4') * 1.08, ss(12, 3, E) * 0.45)
    # 4) strisce sottili sull'orizzonte (una passa davanti al sole): malva chiaro col filo d'oro sotto, velate
    str_ = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, f) in enumerate([(14, 2.3, 26, 0.34, 0.8), (58, 3.6, 22, 0.4, 0.75), (97, 1.6, 18, 0.28, 0.7)]):
        str_ = np.maximum(str_, pennellata(Y, E, yc, ec, lung, sp, -0.004, 0.0, seme=2160 + i) * f)
    str_ = np.clip(str_ * (0.45 + 0.8 * rumore(H, W, 40, 2170, 3, cella_y=4, ripeti=True)), 0, 1)
    str_ = sfoca_x(str_, 2.5, ripeti=True)
    a_s = ss(0.08, 0.6, str_)
    sotto = np.clip(str_ - np.roll(str_, 5, axis=0), 0, 1)            # il bordo in basso (verso il sole) si accende
    col_s = mix(tinta(str_, colore('#c08cae')), tinta(str_, colore('#ffd49c')), ss(0.04, 0.3, sotto) * 0.85)
    rgb = mix(rgb, col_s, a_s * (1 - alfa * 0.5))
    alfa = np.maximum(alfa, a_s * 0.7)
    rgb = rgb * grana(H, W, 2180, 0.03, ripeti=True)[..., None]
    alfa = alfa * 0.95 * ss(NUV_EL[0], NUV_EL[0] + 2.5, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return cuci_x(rgb, alfa, banda=160)


# ---- La costa lontana su un arco: promontori in fila che sbiadiscono verso l'orizzonte, ai due lati della bocca della
# baia; più in là, sopra le colline vere, monti lilla nella foschia. Il bordo verso il sole si accende d'oro. ----
TE_COSTA = dict(R=330.0, y0=-14.0, y1=66.0)


def tetti_costa(W=2048, H=512):
    a = Arco(TE_COSTA['R'], TE_COSTA['y0'], TE_COSTA['y1'], W, H)
    th = a.th                                         # θ di ogni colonna (gradi)
    Yw = a.Y
    rgb = np.zeros((H, W, 3), F)
    alfa = np.zeros((H, W), F)
    foschia = te_orizzonte(th)                        # colore della foschia per colonna (dal cielo)
    foschia2 = te_cielo(th, np.full_like(th, 1.5))
    rng_seme = 2200

    def profilo(seme, cella, ott=4):
        r = rumore(1, W * 2, cella, seme, ottave=ott)[0]
        return r[::2]

    # strati: (soglia |θ| da cui comincia, salita, quota max, rumore, ombra, luce, foschia 0..1, seme)
    strati = [
        dict(t0=11.0, sale=0.55, hmax=10.0, amp=3.5, ombra='#b48aa8', luce='#ffd2a0', neb=0.56, seme=2201),
        dict(t0=16.0, sale=0.9, hmax=26.0, amp=6.0, ombra='#9a7aa6', luce='#ffc89a', neb=0.44, seme=2202),
        dict(t0=24.0, sale=1.3, hmax=58.0, amp=9.0, ombra='#86709f', luce='#ffbf96', neb=0.34, seme=2203),
    ]
    for k, s in enumerate(strati):
        d = np.abs(th) - s['t0']
        base = np.clip(d * s['sale'], 0, None)
        base = s['hmax'] * (1 - np.exp(-base / s['hmax']))
        n = profilo(s['seme'], 90 - 20 * k) - 0.5
        n2 = profilo(s['seme'] + 7, 18) - 0.5
        # la punta verso la bocca della baia scende in mare (sotto il pelo dell'acqua, -8)
        h = base - 9.5 * np.exp(-np.clip(d, 0, None) / 3.0) + (n * s['amp'] + n2 * s['amp'] * 0.3) * ss(0, 8, d)
        h = np.where(d > -2, h, -1e3)
        dentro = (Yw < h[None, :]).astype(F)
        dentro = sfoca(dentro, 0.7)
        # luce: il fianco che guarda il centro (il sole) si accende, l'altro resta in ombra (pendenza lisciata)
        hl = cv2.GaussianBlur(h.reshape(1, -1).astype(F), (0, 0), sigmaX=6, sigmaY=0.01)[0]
        dh = np.gradient(hl)
        verso_centro = np.sign(th) * dh                  # >0: il pendio sale allontanandosi dal centro (guarda il sole)
        lato_sole = ss(-0.01, 0.12, verso_centro)
        # la luce d'oro solo vicino alla cresta (niente strisce verticali giù per il pendio)
        cima = ss(4.0, 0.0, h[None, :] - Yw) * (0.6 + 0.4 * rumore(H, W, 12, s['seme'] + 5, 3))
        c = mix(tinta(dentro, colore(s['ombra'])), tinta(dentro, colore(s['luce'])), cima * lato_sole[None, :] * 0.8)
        # macchia scura a chiazze sui pendii (cespugli, pinete), che la foschia poi spegne
        mac = ss(0.5, 0.75, rumore(H, W, 26, s['seme'] + 9, 4, cella_y=10)) * ss(1.5, 6.0, h[None, :] - Yw)
        c = mix(c, c * colore('#8f7c9c'), mac * 0.35)
        c = mix(c, c * colore('#e7c6d6'), ss(0.45, 0.75, rumore(H, W, 40, s['seme'] + 3, 3, cella_y=12)) * 0.25)
        # foschia: più in basso più velato (la bruma sul mare), e di più per gli strati lontani
        fb = ss(h[None, :] - 2, -8.0, Yw) * 0.55 + s['neb']
        c = mix(c, foschia[None, :, :] * 0.55 + foschia2[None, :, :] * 0.45, np.clip(fb, 0, 0.92))
        # dove non c'è ancora niente il colore è quello dello strato (niente bordo scuro mescolato col nero)
        rgb = mix(rgb, c, np.maximum(dentro, 1 - alfa))
        alfa = np.maximum(alfa, dentro)
    # paesino lontano su uno dei capi: puntini chiari (case al sole) e qualche luce calda
    rng = np.random.default_rng(rng_seme)
    for _ in range(140):
        t = rng.uniform(-30, -19) if rng.random() < 0.6 else rng.uniform(21, 29)
        col = int(a.col(t))
        hh = None
        # quota della cresta di quella colonna (il primo pixel dentro dall'alto)
        colonna = alfa[:, col]
        idx = np.argmax(colonna > 0.5)
        if colonna[idx] < 0.5:
            continue
        y = idx + int(rng.uniform(2, 14))
        if y >= H - 2:
            continue
        luce = rng.random() < 0.18
        cc = colore('#fff0c0') if luce else mix(colore('#f6d4c4'), colore('#d9b4c6'), rng.random())
        cv2.rectangle(rgb, (col, y), (col + int(rng.integers(1, 3)), y + 1), tuple(float(v) for v in cc), -1)
        del hh
    rgb = rgb * grana(H, W, 2210, 0.025)[..., None]
    return np.clip(rgb, 0, 1), np.clip(alfa, 0, 1)


# ---- Atlante dei ciuffi (2×2 celle da 256): 0 buganvillea (brattee a tre), 1 foglie (limone, oleandro, macchia),
# 2 chioma di pino a ombrello (aghi a ciuffi, sotto piatta), 3 gerani (teste tonde di fiorellini).
# Canali: R = luce dentro il ciuffo (volume), G = fiore (1 brattea o petalo, 0 foglia), B = vicinanza al bordo della
# sagoma, A = sagoma. I colori li mette lo shader. ----
def _inviluppo(rng, M, n_min, n_max, r0, sparsi, cy=0.52, piatto=0.0):
    Y, X = np.mgrid[0:M, 0:M].astype(F) / M
    inv = np.full((M, M), -4.0, F)
    cerchi = [(0.5, cy, r0)]
    for _ in range(int(rng.integers(n_min, n_max))):
        a = rng.uniform(0, 2 * math.pi)
        d = rng.uniform(0.1, sparsi)
        cerchi.append((0.5 + math.cos(a) * d, cy + math.sin(a) * d * 0.8, rng.uniform(0.11, 0.19)))
    for cx, cy_, r in cerchi:
        inv = np.maximum(inv, 1 - ((X - cx) ** 2 + (Y - cy_) ** 2) / r ** 2)
    if piatto:
        inv = np.minimum(inv, (0.5 + piatto - Y) * 12)          # sotto tagliato dritto (pino)
    return inv, X, Y


def _canali(alfa, luce_, fiore, inv, Y, S, N):
    vol = np.clip(0.55 + 0.45 * ((0.55 - Y) * 1.8) + 0.2 * (inv - 0.4), 0, 1)
    R = np.clip(luce_ * 0.55 + vol * 0.55, 0, 1)
    a8 = (alfa > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(a8, cv2.DIST_L2, 5) / S
    B = np.clip(1 - dist / 14.0, 0, 1) * alfa
    out = np.stack([R, np.clip(fiore, 0, 1), B, np.clip(alfa, 0, 1)], -1)
    return cv2.resize(out, (N, N), interpolation=cv2.INTER_AREA)


def ciuffo_buganvillea(seme, N=256, S=2):
    """un ramo fiorito: sagoma sfrangiata, fogliame verde scuro dappertutto, le brattee a mazzetti con le foglie che si
    vedono in mezzo (non una palla tutta magenta)."""
    rng = np.random.default_rng(seme)
    M = N * S
    inv, X, Y = _inviluppo(rng, M, 7, 11, 0.22, 0.3)
    alfa = np.zeros((M, M), F)
    luce_ = np.zeros((M, M), F)
    fiore = np.zeros((M, M), F)
    # fogliame: foglie cuoriformi verde scuro, anche sul bordo (la sagoma si sfrangia di foglie)
    for _ in range(150):
        x, y = rng.uniform(0.06, 0.94, 2)
        if inv[int(y * M), int(x * M)] < -0.16:
            continue
        r = rng.uniform(0.028, 0.045) * M
        a = rng.uniform(0, 360)
        cv2.ellipse(alfa, (int(x * M), int(y * M)), (int(r), int(r * 0.6)), a, 0, 360, 1.0, -1, cv2.LINE_AA)
        cv2.ellipse(luce_, (int(x * M), int(y * M)), (int(r * 0.8), int(r * 0.3)), a, 0, 360, float(rng.uniform(0.25, 0.6)), -1, cv2.LINE_AA)
    # i mazzetti: pochi centri dentro la sagoma, le brattee attorno (gaussiane), fra un mazzetto e l'altro le foglie
    centri = []
    for _ in range(int(rng.integers(7, 11))):
        for _t in range(30):
            x, y = rng.uniform(0.15, 0.85, 2)
            if inv[int(y * M), int(x * M)] > 0.1:
                break
        centri.append((x, y, rng.uniform(0.04, 0.068)))
    punti = []
    for mx, my, sg in centri:
        for _ in range(int(rng.integers(14, 26))):
            punti.append((mx + rng.normal(0, sg), my + rng.normal(0, sg * 0.85)))
    for x, y in punti:
        if not (0.04 < x < 0.96 and 0.04 < y < 0.96) or inv[int(y * M), int(x * M)] < -0.05:
            continue
        cx, cy = x * M, y * M
        r = rng.uniform(0.026, 0.04) * M
        rot = rng.uniform(0, 2 * math.pi)
        for p in range(3):
            a = rot + p * 2 * math.pi / 3
            px_, py_ = cx + math.cos(a) * r * 0.5, cy + math.sin(a) * r * 0.5
            ang = math.degrees(a)
            cv2.ellipse(alfa, (int(px_), int(py_)), (int(r * 0.6), int(r * 0.48)), ang, 0, 360, 1.0, -1, cv2.LINE_AA)
            cv2.ellipse(fiore, (int(px_), int(py_)), (int(r * 0.6), int(r * 0.48)), ang, 0, 360, 1.0, -1, cv2.LINE_AA)
            cv2.ellipse(luce_, (int(px_ + math.cos(a) * r * 0.1), int(py_ + math.sin(a) * r * 0.1)), (int(r * 0.42), int(r * 0.3)), ang, 0, 360,
                        float(rng.uniform(0.5, 1.0)), -1, cv2.LINE_AA)
        cv2.circle(luce_, (int(cx), int(cy)), max(1, int(r * 0.14)), 1.0, -1, cv2.LINE_AA)
    pieno = ss(0.12, 0.3, inv)
    alfa = np.maximum(alfa * ss(-0.2, -0.02, inv), pieno)
    # dentro la sagoma: fiore dove i mazzetti sono fitti, foglia scura altrove
    dens = cv2.GaussianBlur(fiore, (0, 0), 7 * S)
    dens = dens / max(float(dens.max()), 1e-3)
    fiore = np.maximum(fiore * ss(-0.08, 0.02, inv), ss(0.3, 0.5, dens) * pieno)
    luce_ = np.maximum(luce_, pieno * 0.3 * (0.6 + 0.8 * rumore(M, M, 10, seme + 1, 3)))
    return _canali(alfa, luce_, fiore, inv, Y, S, N)


def ciuffo_foglie(seme, N=256, S=2):
    rng = np.random.default_rng(seme)
    M = N * S
    inv, X, Y = _inviluppo(rng, M, 6, 9, 0.27, 0.24)
    alfa = np.zeros((M, M), F)
    luce_ = np.zeros((M, M), F)
    for _ in range(320):
        x, y = rng.uniform(0.08, 0.92, 2)
        if inv[int(y * M), int(x * M)] < -0.05:
            continue
        r = rng.uniform(0.03, 0.05) * M
        a = math.atan2(y - 0.52, x - 0.5) + rng.normal(0, 0.6)
        cv2.ellipse(alfa, (int(x * M), int(y * M)), (int(r), int(r * 0.38)), math.degrees(a), 0, 360, 1.0, -1, cv2.LINE_AA)
        cv2.ellipse(luce_, (int(x * M - math.sin(a) * r * 0.15), int(y * M + math.cos(a) * r * 0.15)), (int(r * 0.8), int(r * 0.18)),
                    math.degrees(a), 0, 360, float(rng.uniform(0.5, 1.0)), -1, cv2.LINE_AA)
    pieno = ss(0.12, 0.3, inv)
    alfa = np.maximum(alfa * ss(-0.08, 0.02, inv), pieno)
    luce_ = np.maximum(luce_, pieno * 0.35 * (0.6 + 0.8 * rumore(M, M, 10, seme + 1, 3)))
    return _canali(alfa, luce_, np.zeros_like(alfa), inv, Y, S, N)


def ciuffo_pino(seme, N=256, S=2):
    """chioma di pino a ombrello: tanti ciuffi d'aghi a raggiera, sopra a cupola larga, sotto piatta."""
    rng = np.random.default_rng(seme)
    M = N * S
    Y, X = np.mgrid[0:M, 0:M].astype(F) / M
    inv = 1 - ((X - 0.5) / 0.46) ** 2 - ((Y - 0.62) / 0.36) ** 2
    inv = np.minimum(inv, (0.66 - Y) * 14)
    inv = inv + (rumore(M, M, 60, seme + 2, 3) - 0.5) * 0.6
    alfa = np.zeros((M, M), F)
    luce_ = np.zeros((M, M), F)
    for _ in range(170):
        x, y = rng.uniform(0.04, 0.96), rng.uniform(0.2, 0.68)
        if inv[int(y * M), int(x * M)] < -0.15:
            continue
        cx, cy = x * M, y * M
        r = rng.uniform(0.035, 0.06) * M
        for k in range(14):
            a = rng.uniform(math.pi * 1.05, math.pi * 1.95) if rng.random() < 0.8 else rng.uniform(0, 2 * math.pi)
            l = r * rng.uniform(0.6, 1.0)
            p2 = (int(cx + math.cos(a) * l), int(cy + math.sin(a) * l))
            cv2.line(alfa, (int(cx), int(cy)), p2, 1.0, max(1, int(S * 1.2)), cv2.LINE_AA)
            cv2.line(luce_, (int(cx), int(cy)), p2, float(0.4 + 0.6 * max(0, -math.sin(a))), max(1, int(S)), cv2.LINE_AA)
    pieno = ss(0.2, 0.45, inv)
    alfa = np.maximum(alfa * ss(-0.15, 0.0, inv), pieno)
    luce_ = np.maximum(luce_, pieno * 0.3 * (0.6 + 0.8 * rumore(M, M, 12, seme + 1, 3)))
    return _canali(alfa, luce_, np.zeros_like(alfa), np.clip(inv, -1, 1), Y, S, N)


def ciuffo_gerani(seme, N=256, S=2):
    rng = np.random.default_rng(seme)
    M = N * S
    inv, X, Y = _inviluppo(rng, M, 5, 8, 0.26, 0.24)
    alfa = np.zeros((M, M), F)
    luce_ = np.zeros((M, M), F)
    fiore = np.zeros((M, M), F)
    # foglie tonde a ventaglio
    for _ in range(60):
        x, y = rng.uniform(0.1, 0.9), rng.uniform(0.35, 0.92)
        if inv[int(y * M), int(x * M)] < -0.05:
            continue
        r = rng.uniform(0.045, 0.07) * M
        cv2.circle(alfa, (int(x * M), int(y * M)), int(r), 1.0, -1, cv2.LINE_AA)
        cv2.circle(luce_, (int(x * M - r * 0.2), int(y * M - r * 0.25)), int(r * 0.6), float(rng.uniform(0.35, 0.7)), -1, cv2.LINE_AA)
    # teste di fiorellini (in alto)
    for _ in range(9):
        x, y = rng.uniform(0.2, 0.8), rng.uniform(0.18, 0.55)
        R0 = rng.uniform(0.07, 0.1) * M
        for _k in range(16):
            a, d = rng.uniform(0, 2 * math.pi), rng.uniform(0, 1) ** 0.6 * R0
            fx, fy = x * M + math.cos(a) * d, y * M + math.sin(a) * d * 0.8
            r = rng.uniform(0.016, 0.024) * M
            cv2.circle(alfa, (int(fx), int(fy)), int(r), 1.0, -1, cv2.LINE_AA)
            cv2.circle(fiore, (int(fx), int(fy)), int(r), 1.0, -1, cv2.LINE_AA)
            cv2.circle(luce_, (int(fx - r * 0.2), int(fy - r * 0.2)), int(r * 0.6), float(rng.uniform(0.6, 1.0)), -1, cv2.LINE_AA)
    pieno = ss(0.2, 0.35, inv)
    alfa = np.maximum(alfa * ss(-0.08, 0.02, inv), pieno)
    luce_ = np.maximum(luce_, pieno * 0.3)
    return _canali(alfa, luce_, fiore, inv, Y, S, N)


def tetti_ciuffi():
    N = 256
    out = np.zeros((2 * N, 2 * N, 4), F)
    celle = [ciuffo_buganvillea(2301), ciuffo_foglie(2302), ciuffo_pino(2303), ciuffo_gerani(2304)]
    for k, c in enumerate(celle):
        i, j = k % 2, k // 2
        out[j * N:(j + 1) * N, i * N:(i + 1) * N] = c
    return out


def salva_dati_rgba(nome, arr):
    """canali di dati (non colori): webp senza perdite."""
    from PIL import Image
    p = os.path.join(D.QUI, nome)
    a8 = (np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a8, 'RGBA').save(p, 'WEBP', lossless=True, quality=100, method=6)
    print(f'  {nome}: {a8.shape[1]}x{a8.shape[0]} {os.path.getsize(p) / 1024:.0f} KB (senza perdite)')


def genera_tetti():
    print('tetti:')
    salva('tetti_cielo.webp', tetti_cielo(), qualita=92)
    rgb, a = tetti_nuvole()
    salva('tetti_nuvole.webp', rgb, a, qualita=88)
    rgb, a = tetti_costa()
    salva('tetti_costa.webp', rgb, a, qualita=88)
    salva_dati_rgba('tetti_ciuffi.webp', tetti_ciuffi())


# =============================================================================================
# SALINE DI CRISTALLO — mezzogiorno su una distesa di sale: cielo azzurro limpido che schiarisce in una foschia
# lilla sull'orizzonte, cumuli bianchi a cavolfiore con la pancia lilla, cirri alti; monti lontani nella foschia
# chiara, col miraggio che li stacca dalla piana.
# =============================================================================================
SA_SOLE = (-125.0, 52.0)        # yaw, elevazione del sole (alto, alle spalle a sinistra): come SA.sole nel modulo JS


def sa_cielo(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    c = rampa(el, [(-12, '#f0eff8'), (-0.5, '#f7f3f5'), (0.6, '#f4f1f7'), (2.0, '#eaedfa'), (4.5, '#dce7fc'),
                   (8, '#c8dcfa'), (13, '#b0cef8'), (20, '#94bcf4'), (30, '#78a8ee'), (44, '#5f94e7'),
                   (60, '#5085df'), (78, '#4678d6')])
    m = lambda a, b, t: a + (b - a) * np.asarray(t, F)[..., None]
    dyaw = np.abs(((yaw - SA_SOLE[0] + 180) % 360) - 180)
    # foschia lilla-rosa sull'orizzonte, di più dalla parte opposta al sole; proprio sull'orizzonte un velo caldo
    c = m(c, colore('#efe5f7'), ss(10, 0.5, el) * (0.3 + 0.35 * ss(50, 170, dyaw)))
    c = m(c, colore('#f8efea'), ss(2.5, 0.0, np.abs(el)) * 0.45)
    # verso il sole il cielo è più chiaro e lattiginoso
    c = m(c, colore('#dcecff'), np.exp(-(dyaw / 60) ** 2) * ss(0, 50, el) * 0.45)
    return c


def saline_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = sa_cielo(Y, E)
    v = rumore(H, W, 128, 3101, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.03 * ss(-4, 14, E)[..., None])
    return np.clip(c, 0, 1)


def _bolle_cumulo(rng, yc, eb, larg, alt, densita=0.9):
    """le bolle (sfere) di un cumulo: una fila larga sulla base piatta, poi bolle più piccole impilate a cupola;
    (yaw, el, raggio, profondità) in gradi."""
    rmax = alt * 0.46
    bolle = []
    nb = max(3, int(round(larg * 2 / (rmax * 1.25))))
    for i in range(nb):
        u = (i + 0.5) / nb * 2 - 1
        r = rmax * rng.uniform(0.7, 1.0) * (1 - 0.4 * u * u)
        bolle.append((yc + u * larg * 0.86 + rng.uniform(-0.15, 0.15) * r, eb + r * 0.62, r, rng.uniform(0.0, 0.35) * r))
    n = int(max(6, larg * alt * densita))
    for _ in range(n):
        u = rng.uniform(-1, 1) * rng.uniform(0.55, 1.0)
        cima = alt * (1 - u * u) ** 0.85
        t = rng.uniform(0.35, 1.0) ** 0.6
        r = rmax * rng.uniform(0.25, 0.75) * (1.15 - 0.55 * t)
        e = eb + max(r * 0.6, cima * t - r * 0.55)
        bolle.append((yc + u * larg * 0.8, e, r, rng.uniform(0.15, 0.55) * r + t * 0.2 * rmax))
    return bolle


def dipingi_cumuli(Y, E, nuvole, seme, luce=(-0.48, 0.56, 0.68)):
    """cumuli fatti di bolle fuse insieme (come in un film d'animazione): la superficie è l'unione morbida delle sfere
    (log-somma-esponenziale delle quote), così fra una bolla e l'altra ci sono valli morbide e non contorni da
    palline; piccoli bozzi a cavolfiore; luce in alto a sinistra bianca, sotto e a destra lilla, la base piatta più
    scura; quelli lontani più velati. nuvole: lista di (yaw, el della base, mezza larghezza, altezza, velo 0..1, seme).
    Restituisce (rgb, alfa) grandi come la fascia."""
    H, W = Y.shape
    pxx = W / NUV_PERIODO
    pxy = H / (NUV_EL[1] - NUV_EL[0])
    L = np.array(luce, F)
    L /= np.linalg.norm(L)
    rgb = np.zeros((H, W, 3), F)
    alfa = np.zeros((H, W), F)
    frangia = rumore(H, W, 10, seme, ottave=3, ripeti=True)
    bozzi = rumore(H, W, 14, seme + 1, ottave=2, ripeti=True)
    for (yc, eb, larg, alt, vel, sm) in nuvole:
        rng = np.random.default_rng(sm)
        bolle = _bolle_cumulo(rng, yc, eb, larg, alt)
        X0 = int(math.floor(min((b[0] - b[2]) * pxx for b in bolle))) - 5
        X1 = int(math.ceil(max((b[0] + b[2]) * pxx for b in bolle))) + 6
        Y0 = max(0, int(math.floor(min((NUV_EL[1] - b[1] - b[2]) * pxy for b in bolle))) - 5)
        Y1 = min(H, int(math.ceil(max((NUV_EL[1] - b[1] + b[2]) * pxy for b in bolle))) + 6)
        if Y1 <= Y0:
            continue
        h, w = Y1 - Y0, X1 - X0
        cols = np.arange(X0, X1) % W
        fr = frangia[Y0:Y1][:, cols]
        k = max(0.04, alt * 0.022)                                   # quanto si fondono le bolle (gradi)
        M = np.full((h, w), -1e6, np.float64)
        S = np.zeros((h, w), np.float64)
        A = np.zeros((h, w), F)
        e_col = (NUV_EL[1] - (np.arange(h)[:, None] + Y0 + 0.5) / pxy).astype(F)
        for (by, be, r, z0) in bolle:
            cx, cy = by * pxx - X0, (NUV_EL[1] - be) * pxy - Y0
            rx, ry = r * pxx, r * pxy
            xa, xb = max(0, int(math.floor(cx - rx - 3))), min(w, int(math.ceil(cx + rx + 3)) + 1)
            ya, yb = max(0, int(math.floor(cy - ry - 3))), min(h, int(math.ceil(cy + ry + 3)) + 1)
            if xb <= xa or yb <= ya:
                continue
            dx = ((np.arange(xa, xb)[None, :] + 0.5) - cx) / rx
            dy = (cy - (np.arange(ya, yb)[:, None] + 0.5)) / ry
            q0 = dx * dx + dy * dy
            q = q0 + (fr[ya:yb, xa:xb] - 0.5) * 0.16                 # il bordo sfrangiato (solo la sagoma)
            ab = ss(1.0, 1.0 - 3.0 / max(min(rx, ry), 1.0), q) * ss(eb - 0.12, eb + 0.3, e_col[ya:yb])
            z = z0 + r * np.sqrt(np.clip(1 - q0, 0, 1))
            dentro = ab > 1e-4
            zz = np.where(dentro, z + k * np.log(np.maximum(ab, 1e-4)), -1e6)   # sul bordo il peso sfuma
            Mw, Sw = M[ya:yb, xa:xb], S[ya:yb, xa:xb]
            Mn = np.maximum(Mw, zz)
            S[ya:yb, xa:xb] = Sw * np.exp((Mw - Mn) / k) + np.where(dentro, np.exp((zz - Mn) / k), 0.0)
            M[ya:yb, xa:xb] = Mn
            A[ya:yb, xa:xb] = np.maximum(A[ya:yb, xa:xb], ab)
        dent = A > 1e-3
        Hs = M + k * np.log(np.maximum(S, 1e-30))
        Hs = np.where(dent, Hs, np.min(np.where(dent, Hs, 1e9)) - k * 3).astype(F)
        Hs = Hs + (bozzi[Y0:Y1][:, cols] - 0.5) * alt * 0.0035
        gx = np.gradient(Hs, axis=1) * pxx
        gy = np.gradient(Hs, axis=0) * pxy
        g = np.sqrt(gx * gx + gy * gy)
        lim = np.minimum(1.0, 4.0 / np.maximum(g, 1e-6))
        nn = np.stack([-gx * lim, gy * lim, np.ones_like(gx)], -1)
        nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        lam = nn @ L
        c = mix(tinta(lam, colore('#9ca5dc')), tinta(lam, colore('#d9def6')), ss(-0.25, 0.15, lam))
        c = mix(c, tinta(lam, colore('#ffffff')), ss(0.32, 0.66, lam))
        c = c * (1 - 0.06 * ss(0.4, 0.0, nn[..., 2]))[..., None]         # appena più scuro dove gira via
        base = np.broadcast_to(e_col - eb, lam.shape)
        c = mix(c, c * colore('#c6cbef'), ss(3.2, 0.3, base) * 0.55)       # la parte bassa nell'ombra della nuvola
        c = mix(c, tinta(lam, colore('#aeb4e2')), ss(1.2, 0.0, base) * 0.8)  # la pancia piatta
        cielo = sa_cielo(np.zeros_like(e_col), e_col)
        c = mix(c, np.broadcast_to(cielo * 1.02, c.shape), vel * 0.55)
        # «sopra» in premoltiplicato (niente frangia scura sul bordo), poi si toglie l'alfa alla fine
        rgb[Y0:Y1, cols] = rgb[Y0:Y1][:, cols] * (1 - A)[..., None] + c * A[..., None]
        alfa[Y0:Y1, cols] = alfa[Y0:Y1][:, cols] * (1 - A) + A
    rgb = rgb / np.maximum(alfa, 1e-4)[..., None]
    return rgb, alfa


def saline_nuvole(W=2048, H=1024):
    """la fascia che scorre: tre cumuli grandi e qualche piccolo, bassi sull'orizzonte; cirri sottili più in alto;
    qualche striscia piatta e velata proprio sull'orizzonte (si vede tra i monti)."""
    Y, E = griglia_nuvole(W, H)
    nuv = [(8, 6.6, 9.5, 8.0, 0.0, 3201), (47, 7.4, 12.0, 9.6, 0.0, 3202), (88, 5.8, 8.0, 6.4, 0.08, 3203),
           (27, 4.0, 3.6, 2.6, 0.3, 3204), (66, 3.5, 4.6, 3.0, 0.35, 3205), (108, 4.6, 3.2, 2.2, 0.3, 3206),
           (36, 11.8, 2.4, 1.6, 0.15, 3207), (99, 13.2, 3.0, 1.9, 0.12, 3208), (117, 9.0, 2.2, 1.4, 0.2, 3209),
           (75, 2.4, 2.6, 1.3, 0.5, 3210), (16, 2.2, 2.0, 1.1, 0.5, 3211)]
    rgb_c, a_c = dipingi_cumuli(Y, E, nuv, 3220)
    # cirri: veli larghi e morbidi pettinati in fili (code di cavallo), rotti a tratti; mai una riga sola netta
    cir = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([(18, 29.0, 28, 2.0, -0.06, 0.9, 0.6), (60, 33.0, 24, 1.8, -0.05, -0.7, 0.55),
                                                       (100, 25.0, 22, 1.6, -0.07, 0.5, 0.55), (40, 20.0, 16, 1.3, -0.04, 0.3, 0.45),
                                                       (84, 37.0, 20, 1.7, -0.05, 0.6, 0.42)]):
        cir = np.maximum(cir, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=3240 + i) * f)
    fib = rumore(H, W, 90, 3250, 4, cella_y=4, ripeti=True)
    rotti = rumore(H, W, 170, 3251, 3, cella_y=36, ripeti=True)
    cir = cir * ss(0.4, 0.8, fib) * (0.3 + 0.95 * ss(0.36, 0.66, rotti))
    # strisce piatte sull'orizzonte
    st = np.zeros((H, W), F)
    for i, (yc, ec, lung, sp, f) in enumerate([(30, 1.6, 24, 0.35, 0.6), (78, 2.4, 20, 0.4, 0.55), (112, 1.3, 16, 0.3, 0.5)]):
        st = np.maximum(st, pennellata(Y, E, yc, ec, lung, sp, -0.004, 0.0, seme=3260 + i) * f)
    st = st * (0.45 + 0.8 * rumore(H, W, 40, 3270, 3, cella_y=4, ripeti=True))
    a_f = np.clip(np.maximum(ss(0.05, 0.7, cir) * 0.62, ss(0.06, 0.6, st) * 0.55), 0, 1)
    rgb_f = mix(tinta(cir, colore('#f4f7ff')), tinta(cir, colore('#e8e4f8')), ss(0.0, 0.5, st))
    # i cumuli davanti ai cirri
    rgb = mix(rgb_f, rgb_c, a_c)
    alfa = np.maximum(a_c, a_f * (1 - a_c))
    rgb = rgb * grana(H, W, 3280, 0.012, ripeti=True)[..., None]
    alfa = alfa * ss(NUV_EL[0], NUV_EL[0] + 2.5, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return np.clip(rgb, 0, 1).astype(F), np.clip(alfa, 0, 1).astype(F)


# ---- I monti lontani su un arco: catene vere (creste che scendono dalle cime, come in dipingi.py) viste dalla camera
# di base e «cotte» sull'arco; bassi e lontani al centro, massicci più alti ai lati. Il sole alto alle spalle a
# sinistra accende i versanti che guardano la camera e la sinistra; in ombra pervinca; la foschia chiara li vela con
# la distanza e verso il piede, dove il miraggio li stacca dalla piana con una fascia chiarissima. ----
SA_MONTI = dict(R=420.0, y0=-6.0, y1=66.0)


def sa_quota_monti():
    c = D.Campo(-1150, 1150, -1150, 320, 2300, 1470, base=0.0)

    def metti(yaw, d, el, larg, seme, denti=0.12, pend=0.8):
        x, z = d * math.sin(math.radians(yaw)), D.CAM[2] - d * math.cos(math.radians(yaw))
        H = D.CAM[1] + d * math.tan(math.radians(el))
        r = np.random.default_rng(seme)
        L = H * larg
        rami = [(-32 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.04, r.uniform(-25, 25)),
                (34 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.04, r.uniform(-25, 25)),
                (-100 + r.uniform(-12, 10), L * r.uniform(1.3, 1.9), 0.1, r.uniform(-15, 15)),
                (98 + r.uniform(-10, 12), L * r.uniform(1.3, 1.9), 0.1, r.uniform(-15, 15)),
                (180 + r.uniform(-25, 25), L, 0.2, 0),
                (r.uniform(-6, 6), L * 0.75, 0.06, r.uniform(-12, 12))]
        D.monte(c, x, z, H, rami, seme, pend=pend, denti=denti)

    # (yaw, distanza, elevazione della cima in gradi, larghezza)
    for i, (yw, d, el, lg) in enumerate([
            (-58, 690, 5.0, 1.8), (-47, 700, 6.4, 1.5), (-38, 730, 5.4, 1.4), (-30, 770, 5.9, 1.3), (-22, 830, 4.3, 1.4),
            (-15, 900, 2.9, 1.6), (-8, 980, 1.7, 2.0), (0, 1020, 1.2, 2.2), (7, 970, 1.9, 2.0), (14, 890, 3.1, 1.6),
            (21, 810, 4.7, 1.4), (29, 760, 6.1, 1.3), (37, 720, 5.3, 1.4), (47, 700, 6.6, 1.5), (58, 690, 5.2, 1.8),
            (-75, 660, 4.4, 2.0), (-92, 650, 3.6, 2.2), (-106, 640, 3.0, 2.2), (74, 660, 4.6, 2.0), (90, 650, 3.8, 2.2), (105, 640, 3.1, 2.2)]):
        metti(yw, d, el, lg, 3301 + i)
    # colline più vicine ai lati (fanno strato davanti ai massicci)
    for i, (yw, d, el, lg) in enumerate([(-44, 520, 1.9, 2.2), (-27, 540, 1.5, 2.4), (-62, 500, 2.2, 2.2),
                                         (25, 520, 1.6, 2.4), (41, 510, 2.1, 2.2), (60, 500, 2.0, 2.2)]):
        metti(yw, d, el, lg, 3340 + i, denti=0.08, pend=0.55)
    k = np.clip(c.h / 40, 0, 1)
    cr = D.creste(c.rumore(70, 3360, 4))
    cr2 = D.creste(c.rumore(18, 3361, 3))
    c.h = (c.h + (cr * 9 + cr2 * 3.5 - 6.0) * k).astype(F)
    c.h = np.maximum(c.h, 0.0).astype(F)
    return c


def sa_tono_monti(m, th_px):
    n, v, d, h = m['n'], m['v'], m['d'], m['h']
    hh, ww = d.shape
    S = D.dir_mondo(SA_SOLE[0], SA_SOLE[1]).astype(F)
    pa, pb = D.tratti(hh, ww, 55, 30, 2.5, 3370), D.tratti(hh, ww, -55, 30, 2.5, 3371)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * S, -1) + pen * 0.18
    lato = ss(0.3, 0.78, nl)
    vicino = ss(760, 520, d)
    # roccia calda (pesca e rosa al sole, viola in ombra): fa da contrappunto ai cristalli azzurri e viola
    ombra = mix(tinta(d, colore('#aba3d6')), tinta(d, colore('#a28fc6')), vicino)
    luce_ = mix(tinta(d, colore('#eedcd6')), tinta(d, colore('#f0cdbd')), vicino)
    c = mix(ombra, luce_, lato)
    # strati di roccia più rossa a fasce, appena accennati
    fasce = ss(0.55, 0.75, rumore(hh, ww, 60, 3373, 3, cella_y=8))
    c = mix(c, c * colore('#f4d2c6'), fasce * lato * 0.5)
    # sulle cime più alte e sui ripiani una polvere chiara (sale portato dal vento)
    r1 = rumore(hh, ww, 30, 3372, 3)
    chiaro = ss(55, 80, h + (r1 - 0.5) * 24) * ss(0.7, 0.88, n[..., 1])
    c = mix(c, mix(tinta(d, colore('#c6c1e6')), tinta(d, colore('#f8f0ec')), lato), chiaro * 0.45)
    # creste accese dal lato del sole
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    c = mix(c, tinta(d, colore('#fff2ea')), np.clip(radente * lato * 1.6, 0, 1) * 0.35)
    c = c * (1 + pen[..., None] * 0.07)
    # la piana ai piedi: sale chiarissimo
    piana = ss(2.5, 0.5, h)
    c = mix(c, tinta(d, colore('#f4f0f4')), piana)
    orizz = sa_cielo(th_px, np.full_like(th_px, 0.8))
    nebbia = 1 - np.exp(-((d - 380) / 900).clip(0) * 1.3)
    nebbia = np.clip(nebbia * 0.75 + ss(22, 0, h) * 0.45, 0, 0.92)
    return mix(c, orizz, nebbia)


def saline_monti(W=2048):
    R, y0, y1 = SA_MONTI['R'], SA_MONTI['y0'], SA_MONTI['y1']
    a = Arco(R, y0, y1, W, D.altezza_arco(R, y0, y1, W))
    q = sa_quota_monti()
    m = D.rilievo_su_arco(a, q, 300, 1150, K=900)
    c = sa_tono_monti(m, a.TH)
    Yw = a.Y
    # il miraggio al piede: una fascia chiarissima con qualche riga più scura (le colline riflesse, schiacciate)
    fascia = ss(3.4, 1.7, Yw)
    righe = ss(0.55, 0.75, rumore(a.H, W, 60, 3380, 3, cella_y=2)) * ss(1.0, 2.0, Yw) * ss(3.0, 2.2, Yw)
    c = mix(c, np.broadcast_to(colore('#f6f2f6'), c.shape), fascia)
    c = mix(c, np.broadcast_to(colore('#ddd3ee'), c.shape), righe * 0.3)
    c = c * grana(a.H, W, 3390, 0.02)[..., None]
    alfa = np.maximum(m['alfa'], ss(1.6, 0.6, Yw))
    return np.clip(c, 0, 1).astype(F), np.clip(alfa, 0, 1).astype(F)


def genera_saline():
    print('saline:')
    salva('saline_cielo.webp', saline_cielo(), qualita=92)
    rgb, a = saline_nuvole()
    salva('saline_nuvole.webp', rgb, a, qualita=88)
    rgb, a = saline_monti()
    salva('saline_monti.webp', rgb, a, qualita=88)


if __name__ == '__main__':
    quali = sys.argv[1] if len(sys.argv) > 1 else 'tutte'
    if quali in ('tetti', 'tutte'):
        genera_tetti()
    if quali in ('saline', 'tutte'):
        genera_saline()
