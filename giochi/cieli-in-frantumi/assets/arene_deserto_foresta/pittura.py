#!/usr/bin/env python3
# Dipinti col codice per la «Radura dei Giganti» rifatta (js/arene_deserto_foresta.js). Il deserto usa solo i dipinti
# di prima (assets/arene_voidrise2/, in sola lettura); qui nascono le tre texture nuove della foresta:
#   - foresta_fondo.webp     il fondale opaco su un arco di cilindro (r 110, y -8…70, centro x 0 z 14): il bagliore del
#                            sole basso dietro il bosco, quattro file di tronchi sempre più persi nella foschia azzurra,
#                            la volta lontana coi buchi di luce, i raggi tra i tronchi, la nebbia bassa. Sotto y 1,5 è
#                            solo foschia: gli shader leggono lì (riga di y 0,8) il colore della nebbia di ogni direzione;
#   - foresta_ciuffi.webp    l'atlante delle masse di fogliame (2×2 celle: due masse a cumulo, una dal contorno più
#                            frastagliato, una tenda che pende): R luce morbida, G ombra, B fino a 0,5 la fascia
#                            morbida dove la massa si assottiglia, da 0,75 le poche foglie della frangia che il
#                            controluce accende, A sagoma (lobi fusi, contorno a ciuffi di foglie, qualche buco);
#   - foresta_lettiera.webp  il sottobosco che si ripete (4 m per lato): terra, muschio, foglie cadute, rametti.
# Usa gli attrezzi di ../arene_voidrise2/dipingi.py (rumore, archi, tronchi, volta) senza cambiarli. Tutto è
# deterministico (semi fissi); niente processi paralleli (cv2 a un filo solo).
#
# Uso:  PYTHONDONTWRITEBYTECODE=1 python3 pittura.py [fondo|ciuffi|lettiera|tutte]
import math
import os
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', 'arene_voidrise2'))
import dipingi as D  # noqa: E402

D.QUI = QUI                                  # D.salva scrive in questa cartella
import cv2  # noqa: E402
import numpy as np  # noqa: E402

cv2.setNumThreads(1)
F = np.float32
from dipingi import colore, ss, mix, tinta, sfoca, rumore, rampa, Arco, TelaArco, altezza_arco  # noqa: E402

SOLE = (4.0, 7.0)                            # yaw, elevazione del bagliore (come FO_SOLE nel modulo)
FONDO = (110.0, -8.0, 70.0)                  # raggio, quote (come FO.fondo nel modulo)


# ---------------------------------------------------------------------------------------------
# Il fondale
# ---------------------------------------------------------------------------------------------
def fo_cielo(TH, EL):
    c = rampa(EL, [(-8, '#56616b'), (2, '#5d6872'), (8, '#57616b'), (16, '#454d56'), (26, '#333a41'), (40, '#262b30'), (60, '#1d2125')])
    dy, de = TH - SOLE[0], EL - SOLE[1]
    largo = np.exp(-(dy / 42) ** 2 - (de / 20) ** 2)
    medio = np.exp(-(dy / 15) ** 2 - (de / 9) ** 2)
    cuore = np.exp(-(dy / 5.5) ** 2 - (de / 4.5) ** 2)
    c = mix(c, colore('#8f8379'), largo * 0.55)
    c = mix(c, colore('#dcaa78'), medio * 0.78)
    return mix(c, colore('#fde7c4'), cuore * 0.95)


def fo_nebbia(TH, EL):
    """colore della foschia: grigio azzurra, calda verso il bagliore"""
    dy, de = TH - SOLE[0], EL - SOLE[1]
    g = np.exp(-(dy / 26) ** 2 - (de / 16) ** 2)
    return mix(rampa(EL, [(-8, '#66727c'), (6, '#5e6a74'), (20, '#4b545d'), (45, '#363d44')]), tinta(EL, colore('#d4b089')), g * 0.85)


def fila(tela, rgb, rng, passo, larghezze, yt, svasa, nebbia, seme, vuoto_al_sole=0.0, bordo=0.5, rami=0):
    """una fila di tronchi alla stessa distanza (nebbia 0…1), dipinti sopra rgb (che cambia)"""
    scuro = colore('#1a1f25')
    S = 4
    mr = np.zeros((tela.H * S, tela.W * S), np.uint8) if rami else None
    th = -D.TH_MAX - rng.uniform(0, passo)
    k = 0
    while th < D.TH_MAX + passo:
        th += passo * (rng.uniform(0.25, 0.45) if rng.random() < 0.22 else rng.uniform(0.6, 1.7))   # a volte due vicini
        k += 1
        if vuoto_al_sole and abs(th - SOLE[0]) < vuoto_al_sole and rng.random() < 0.75:
            continue
        w0 = rng.uniform(*larghezze)
        sl, m, nx, t = D.tronco(tela, th, -8, yt + rng.uniform(-6, 4), w0, w0 * rng.uniform(0.55, 0.75), rng.uniform(-1.2, 1.2), svasa, seme + k)
        TH, Y = tela.TH[sl], tela.Y[sl]
        EL = np.degrees(np.arctan2(Y - 3.5, tela.a.R))
        neb = fo_nebbia(TH, EL)
        c = mix(tinta(m, scuro), neb, nebbia)
        # tondo del tronco e controluce sul bordo verso il bagliore
        c = c * (0.85 + 0.15 * np.sqrt(np.clip(1 - nx * nx, 0, 1)))[..., None]
        lato = 1.0 if th < SOLE[0] else -1.0
        vicino = math.exp(-((th - SOLE[0]) / 30) ** 2)
        caldo = ss(0.5, 0.97, nx * lato) * bordo * (0.25 + 0.75 * vicino) * (1 - nebbia * 0.7)
        c = mix(c, tinta(m, colore('#f2c690')), caldo)
        c = mix(c, neb, ss(0.45, 1.0, t) * 0.5)                      # salendo si perdono nella foschia
        rgb[sl] = rgb[sl] * (1 - m[..., None]) + c * m[..., None]
        for r in range(rami):
            if rng.random() < 0.5:
                continue
            y = rng.uniform(16, 34)
            verso = 1 if rng.random() < 0.5 else -1
            L = rng.uniform(3, 7)
            pts = D.curva_pt([(th, y), (th + verso * L * 0.5, y + rng.uniform(1.5, 3.5)), (th + verso * L, y + rng.uniform(4, 8))], 20)
            D.ramo(mr, tela, pts, w0 * 0.32, w0 * 0.08, seme + 500 + k * 7 + r)
    if rami:
        m = cv2.resize(mr.astype(F) / 255, (tela.W, tela.H), interpolation=cv2.INTER_AREA)
        EL = np.degrees(np.arctan2(tela.Y - 3.5, tela.a.R))
        cr = mix(tinta(m, scuro), fo_nebbia(tela.TH, EL), min(1.0, nebbia + 0.05))
        rgb[:] = rgb * (1 - m[..., None]) + cr * m[..., None]


def raggi(tela, xs, ys, angoli, seme):
    """raggi di luce che scendono a ventaglio dal bagliore (gradi dalla verticale), rotti dal rumore"""
    X = (tela.TH + D.TH_MAX) * tela.K
    Yp = (tela.a.y1 - tela.Y) * tela.Ky
    dx, dy = X - xs, Yp - ys
    phi = np.degrees(np.arctan2(dx, np.maximum(dy, 1e-3)))
    d = np.hypot(dx, dy)
    tot = np.zeros_like(X)
    rng = np.random.default_rng(seme)
    for a in angoli:
        w = rng.uniform(2.5, 6.0)
        tot += np.exp(-((phi - a) / w) ** 2) * rng.uniform(0.5, 1.0)
    rotto = 0.5 + 0.5 * rumore(tela.H, tela.W, 60, seme + 1, 3)
    return (tot * rotto * ss(70, 260, d) * np.exp(-d / (tela.H * 1.1))).astype(F)


def foresta_fondo(W=2048):
    R, y0, y1 = FONDO
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    tela = TelaArco(arco)
    EL = np.degrees(np.arctan2(tela.Y - 3.5, R))
    rgb = fo_cielo(tela.TH, EL)
    rng = np.random.default_rng(7101)
    # la volta lontana: foglie scure e morbide in alto, coi buchi di luce verso il bagliore
    base = lambda th: 31 + 4 * np.sin(th * 0.07) + 3 * np.sin(th * 0.19 + 1) + 10 * np.exp(-((th - SOLE[0]) / 16) ** 2)
    mv, buco = D.volta(tela, base, 7111, 0.45, 4.0, 7)
    mv = sfoca(mv, 1.2)
    neb = fo_nebbia(tela.TH, EL)
    foglie = rumore(tela.H, tela.W, 7, 7120, 3)
    cv_ = mix(tinta(mv, colore('#161a1e')), neb, 0.22) * (0.8 + 0.4 * foglie)[..., None]
    glow = np.exp(-((tela.TH - SOLE[0]) / 20) ** 2)
    gy, gx = np.gradient(sfoca(mv, 1.5))
    sotto = np.clip(-gy * 5, 0, 1)                                       # il bordo basso della volta, in controluce
    cv_ = mix(cv_, tinta(mv, colore('#c89a6c')), np.clip(sfoca(buco, 2.0) * 1.2 + sotto * 0.6, 0, 1) * (0.12 + 0.5 * glow) * 0.6)
    rgb = mix(rgb, cv_, mv)
    # quattro file di tronchi, dalla più lontana
    fila(tela, rgb, rng, 2.8, (0.2, 0.34), 52, 0.3, 0.84, 7200)
    fila(tela, rgb, rng, 4.4, (0.38, 0.62), 56, 0.45, 0.68, 7300, vuoto_al_sole=3)
    # i raggi passano davanti alle file lontane e dietro alle vicine
    xs, ys = (SOLE[0] + D.TH_MAX) * tela.K, (y1 - (3.5 + R * math.tan(math.radians(SOLE[1])))) * tela.Ky
    r = raggi(tela, xs, ys, [-40, -27, -15, -4, 9, 21, 34], 7400)
    rgb = rgb + colore('#ffd8a2') * (r * 0.16)[..., None]
    fila(tela, rgb, rng, 6.5, (0.7, 1.05), 62, 0.6, 0.5, 7500, vuoto_al_sole=5, bordo=0.7, rami=1)
    fila(tela, rgb, rng, 10.0, (1.1, 1.6), 70, 0.85, 0.32, 7600, vuoto_al_sole=8, bordo=0.9, rami=2)
    # un velo di raggi anche davanti (più tenue) e la nebbia bassa che si mangia i piedi dei tronchi; sotto 1,5 m
    # solo foschia (è il colore della nebbia che leggono gli shader)
    rgb = rgb + colore('#ffd8a2') * (r * 0.05)[..., None]
    # ai lati, lontano dal bagliore, il bosco si fa più scuro e freddo
    lati = ss(25, 80, np.abs(tela.TH - SOLE[0]))
    rgb = rgb * (1 - 0.28 * lati)[..., None]
    neb = neb * (1 - 0.18 * lati)[..., None]
    nb = ss(10, 0, tela.Y) * (0.85 + 0.15 * rumore(tela.H, tela.W, 90, 7700, 3))
    nb = np.maximum(nb, ss(2.5, 1.2, tela.Y))
    rgb = rgb * D.grana(tela.H, tela.W, 7800, 0.025)[..., None]
    rgb = mix(rgb, neb * 1.04, nb)
    out = tela.al_livello(np.clip(rgb, 0, 1))
    D.salva('foresta_fondo.webp', out, qualita=90)


# ---------------------------------------------------------------------------------------------
# L'atlante dei ciuffi di foglie (disegnati a 4×, poi rimpiccioliti: bordi lisci)
# ---------------------------------------------------------------------------------------------
def foglia(cx, cy, ang, lung, largo, punte=14):
    """contorno di una foglia ovale appuntita: base in (cx, cy), punta lungo ang; e la sua metà sinistra"""
    s = np.linspace(0, 1, punte)
    w = largo * np.sin(np.pi * s) ** 0.75 * (1 - 0.25 * s)
    ca, sa = math.cos(ang), math.sin(ang)
    sx, sy = -sa, ca
    a = np.stack([cx + ca * lung * s + sx * w, cy + sa * lung * s + sy * w], -1)
    b = np.stack([cx + ca * lung * s - sx * w, cy + sa * lung * s - sy * w], -1)[::-1]
    meta = np.stack([cx + ca * lung * s, cy + sa * lung * s], -1)[::-1]
    return np.concatenate([a, b]), np.concatenate([a, meta])


def ciuffo(seme, S=2048, appeso=False, foglia_k=1.0, n=230, schiaccia=1.0):
    """un ciuffo: foglie sparse dentro una sagoma tonda (o a goccia che pende), rivolte in fuori dal centro; prima
    quelle di dentro (in ombra), poi quelle di fuori (col bordo che il controluce accende); sotto, i rametti"""
    rng = np.random.default_rng(seme)
    can = np.zeros((4, S, S), F)                         # R luce, G ombra, B bordo, A
    c0 = np.array([S / 2, S * (0.2 if appeso else 0.5)])
    ond = [(k, rng.uniform(0.05, 0.12), rng.uniform(0, 6.3)) for k in (3, 5, 7)]

    def rmax(phi):
        return S * 0.36 * (1 + sum(a * math.cos(k * phi + f) for k, a, f in ond))

    foglie = []
    for i in range(n):
        if appeso:
            # goccia che pende: stretta in alto, larga e frangiata in basso
            v = rng.uniform(0, 1) ** 0.8
            larg = S * (0.1 + 0.3 * math.sin(min(1.0, v * 1.25) * math.pi * 0.62)) * (1 + 0.25 * (rng.random() - 0.5))
            px = c0[0] + rng.uniform(-1, 1) * larg
            py = c0[1] + v * S * 0.66
            aa = math.radians(90 + rng.uniform(-55, 55)) + (px - c0[0]) / S * 1.6
            fuori = max(abs(px - c0[0]) / max(larg, 1), v)
        else:
            phi = rng.uniform(0, 2 * math.pi)
            u = rng.uniform(0, 1)
            r = math.sqrt(u) * rmax(phi) * (0.92 if i < n * 0.8 else 1.0)
            if i >= n * 0.8:                              # l'ultimo quinto sul bordo, rivolto in fuori
                r = rmax(phi) * rng.uniform(0.78, 0.98)
            px, py = c0[0] + math.cos(phi) * r, c0[1] + math.sin(phi) * r * schiaccia
            aa = phi + rng.uniform(-0.7, 0.7)
            fuori = r / rmax(phi)
        l = S * rng.uniform(0.06, 0.088) * foglia_k * (0.85 + 0.3 * fuori)
        foglie.append((px - math.cos(aa) * l * 0.35, py - math.sin(aa) * l * 0.35, aa, l, l * rng.uniform(0.32, 0.44), fuori))
    q = lambda P: [np.round(np.asarray(P) * 4).astype(np.int32)]
    # i rametti (si vedono tra le foglie di dentro)
    for k in range(9 if not appeso else 7):
        a = (k / 9) * 2 * math.pi + rng.uniform(-0.3, 0.3) if not appeso else math.radians(90 + rng.uniform(-50, 50))
        L = (rmax(a) * 0.85) if not appeso else S * 0.55
        P = [c0 + np.array([math.cos(a), math.sin(a) * schiaccia]) * L * t + (np.array([0, S * 0.08 * t * t]) if appeso else 0) for t in np.linspace(0, 1, 6)]
        for j in range(5):
            w = max(2, int(S * 0.007 * (1 - 0.7 * j / 5)))
            A, B = tuple(int(v * 4) for v in P[j]), tuple(int(v * 4) for v in P[j + 1])
            for ch, v in ((0, 0.1), (1, 0.95), (2, 0.0), (3, 1.0)):
                cv2.line(can[ch], A, B, v, w, shift=2)
    foglie.sort(key=lambda f: f[5] + rng.uniform(-0.12, 0.12))
    for i, (px, py, aa, l, w, fuori) in enumerate(foglie):
        tutta, meta = foglia(px, py, aa, l, w)
        luce = rng.uniform(0.2, 0.8)
        ombra = float(np.clip(1.05 - fuori * 1.1 + rng.uniform(-0.1, 0.1), 0, 1))
        bordo = float(ss(0.55, 0.85, fuori))
        for ch, v in ((0, luce), (1, ombra), (2, bordo), (3, 1.0)):
            cv2.fillPoly(can[ch], q(tutta), v, shift=2)
        cv2.fillPoly(can[0], q(meta), min(1.0, luce + 0.15), shift=2)
        e = (int((px + math.cos(aa) * l * 0.85) * 4), int((py + math.sin(aa) * l * 0.85) * 4))
        cv2.line(can[0], (int(px * 4), int(py * 4)), e, max(0.0, luce - 0.16), max(2, int(S * 0.0025)), shift=2)
    return [cv2.resize(c, (S // 4, S // 4), interpolation=cv2.INTER_AREA) for c in can]


def massa(seme, S=2048, appeso=False, lobi=7, schiaccia=0.85, piccoli=False):
    """una massa di fogliame vista in controluce: lobi tondi fusi in una sagoma sola (sotto più piatta, sopra a cumulo;
    o una tenda che pende), il contorno frangiato da foglie rivolte in fuori, qualche buco vicino al bordo. Dentro poco
    dettaglio: R una luce morbida da sopra (ogni lobo la sua cupola), G l'ombra (in basso e in fondo alla massa),
    B la fascia morbida verso il contorno (fino a 0,5) e le poche foglie della frangia che si accendono (da 0,75)."""
    rng = np.random.default_rng(seme)
    N = S
    yy, xx = np.mgrid[0:N, 0:N].astype(F) + 0.5
    lob = []                                              # (cx, cy, rx, ry)
    if not appeso:
        cx, cy, R0 = N * 0.5, N * 0.6, N * 0.25
        lob.append((cx, cy, R0 * 1.05, R0 * schiaccia))
        for k in range(lobi):
            # i lobi sui fianchi e sopra (in alto è y piccola), più piccoli verso il basso
            a = math.radians(-180 + (k + rng.uniform(0.1, 0.9)) * 180 / lobi) if k < lobi - 2 else math.radians(rng.choice([rng.uniform(150, 175), rng.uniform(5, 30)]))
            r = R0 * rng.uniform(0.42, 0.62) * (0.55 if piccoli else 1.0) * (0.8 if math.sin(a) > 0.2 else 1.0)
            d = R0 * rng.uniform(0.78, 1.0)
            lob.append((cx + math.cos(a) * d * 1.15, cy + math.sin(a) * d * schiaccia, r, r * rng.uniform(0.85, 1.05)))
        if piccoli:                                       # tanti lobetti in più sul bordo: la sagoma più frastagliata
            for k in range(9):
                a = math.radians(rng.uniform(-190, 10))
                r = R0 * rng.uniform(0.2, 0.3)
                lob.append((cx + math.cos(a) * R0 * 1.25, cy + math.sin(a) * R0 * schiaccia * 1.15, r, r))
    else:
        # una tenda di fogliame che pende: attaccata stretta in alto, si apre scendendo in lingue di lunghezza diversa
        # (le esterne più corte e piegate in fuori)
        top = N * 0.1
        lob.append((N * 0.5, top + N * 0.07, N * 0.12, N * 0.08))
        nl = 5
        for k in range(nl):
            u = k / (nl - 1) - 0.5
            L = N * rng.uniform(0.36, 0.56) * (1.0 - 0.6 * abs(u))
            w = N * rng.uniform(0.065, 0.085) * (1.0 - 0.3 * abs(u))
            for q in range(8):
                t = q / 7
                x = N * (0.5 + u * (0.12 + 0.34 * t ** 0.8)) + math.sin(t * 3 + k * 1.7) * N * 0.015
                lob.append((x, top + N * 0.05 + L * t, w * (0.75 + 0.45 * math.sin(math.pi * min(1.0, t * 1.4))) * (1.0 - 0.35 * t), w * 0.95))
    m = np.zeros((N, N), F)
    for (lx, ly, rx, ry) in lob:
        m = np.maximum(m, (((xx - lx) / rx) ** 2 + ((yy - ly) / ry) ** 2 <= 1.0).astype(F))
    if not appeso:                                        # il sotto più piatto, ondulato
        fondo = N * (0.6 + 0.22 * schiaccia) + N * 0.025 * np.sin(xx / N * 9 + seme)
        m *= (yy < fondo)
    mu = (m > 0.5).astype(np.uint8)
    # le foglie del contorno, rivolte in fuori (la normale dal gradiente della sagoma sfocata)
    gy, gx = np.gradient(cv2.GaussianBlur(mu.astype(F), (0, 0), N * 0.012))
    cont, _ = cv2.findContours(mu, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    frangia = np.zeros((N, N), np.uint8)
    luceF = np.zeros((N, N), F)
    accF = np.zeros((N, N), F)                            # per foglia: quanto si accende in controluce
    q = lambda P: [np.round(np.asarray(P) * 4).astype(np.int32)]
    passo = max(4, int(N * 0.012))
    for c in cont:
        c = c[:, 0, :]
        for i in range(0, len(c), passo):
            if rng.random() < 0.22:                       # qua e là niente foglie fuori: il contorno a ciuffi, non a frangia
                continue
            px, py = float(c[i][0]), float(c[i][1])
            ix, iy = min(N - 1, int(px)), min(N - 1, int(py))
            nx, ny = -gx[iy, ix], -gy[iy, ix]
            l = math.hypot(nx, ny)
            if l < 1e-6:
                continue
            aa = math.atan2(ny / l, nx / l) + rng.uniform(-0.6, 0.6)
            if appeso:
                aa = aa * 0.5 + math.radians(90) * 0.5     # nella tenda le foglie pendono
            # foglie lunghe a ciuffetti (ogni tanto due o tre insieme, a ventaglio): il contorno frastagliato di foglie,
            # non la linea liscia di una nuvola
            for f in range(1 if rng.random() < 0.55 else int(rng.integers(2, 4))):
                af = aa + (f - 0.5) * rng.uniform(0.35, 0.6)
                ln = N * rng.uniform(0.035, 0.085) * (0.75 if piccoli else 1.0)
                bx, by = px - math.cos(af) * ln * 0.5, py - math.sin(af) * ln * 0.5
                tutta, _m = foglia(bx, by, af, ln, ln * rng.uniform(0.28, 0.4))
                cv2.fillPoly(frangia, q(tutta), 1, shift=2)
                cv2.fillPoly(luceF, q(tutta), rng.uniform(0.3, 0.75), shift=2)
                cv2.fillPoly(accF, q(tutta), rng.uniform(0, 1), shift=2)
    A = np.maximum(mu, frangia).astype(np.uint8)
    # la distanza dal contorno di fuori, presa prima dei buchi: la fascia del controluce sta solo sul bordo esterno
    d_fuori = cv2.distanceTransform(A, cv2.DIST_L2, 5)
    # qualche buco vicino al bordo (la luce passa tra le foglie)
    cand = np.argwhere((d_fuori > N * 0.035) & (d_fuori < N * 0.09))
    if len(cand):
        for k in range(int(rng.integers(4, 8))):
            y, x = cand[int(rng.integers(len(cand)))]
            r = N * rng.uniform(0.01, 0.022)
            cv2.ellipse(A, (int(x * 4), int(y * 4)), (int(r * 4), int(r * 0.7 * 4)), float(rng.uniform(0, 180)), 0, 360, 0, -1, shift=2)
    d = cv2.distanceTransform(A, cv2.DIST_L2, 5)
    Af = A.astype(F)
    ys = np.where(Af.any(1))[0]
    y0, y1 = (ys.min(), ys.max()) if len(ys) else (0, N)
    yn = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
    # B, due cose in un canale. Fino a 0,5: dove la massa si assottiglia verso il contorno di fuori e il controluce
    # passa, una fascia larga e morbida (non una riga; presa prima dei buchi, quindi attorno ai buchi niente), uguale
    # sulle foglie della frangia. Da 0,75 in su: una foglia della frangia su cinque, quelle che si accendono
    B = 0.5 * (1 - ss(0, N * 0.16, d_fuori))
    B = np.where((frangia > 0) & (accF > 0.8), 0.75 + 1.25 * (accF - 0.8), B)
    # la luce: una cupola morbida per lobo (in alto a ogni lobo), più chiaro in cima; un filo di rumore largo
    cup = np.zeros((N, N), F)
    for (lx, ly, rx, ry) in lob:
        cup = np.maximum(cup, np.exp(-(((xx - lx) / (rx * 0.8)) ** 2 + ((yy - (ly - ry * 0.35)) / (ry * 0.8)) ** 2)))
    cup = sfoca(cup, N * 0.035)                         # le cupole fuse: niente bolle dentro la massa
    nz = rumore(N, N, N * 0.08, seme + 7, 3)
    Rl = np.clip(0.18 + 0.4 * cup + 0.4 * (1 - yn) + (nz - 0.5) * 0.2, 0, 1)
    Rl = np.where(frangia > 0, np.maximum(Rl * 0.6, luceF), Rl)
    G = np.clip(0.12 + 0.45 * yn ** 1.3 + 0.35 * ss(N * 0.02, N * 0.2, d) + (nz - 0.5) * 0.15, 0, 1)
    G = np.where((frangia > 0) & (d < N * 0.02), G * 0.5, G)
    can = [Rl * Af, G * Af, B * Af, Af]
    return [cv2.resize(c.astype(F), (S // 4, S // 4), interpolation=cv2.INTER_AREA) for c in can]


def foresta_ciuffi():
    celle = [massa(8101, lobi=7), massa(8102, lobi=8, schiaccia=0.7), massa(8103, lobi=9, piccoli=True), massa(8104, appeso=True)]
    S = celle[0][0].shape[0]
    out = np.zeros((2 * S, 2 * S, 4), F)
    for i, c in enumerate(celle):
        x, y = (i % 2) * S, (i // 2) * S
        out[y:y + S, x:x + S] = np.stack(c, -1)
    # dove A è bassa i canali R, G, B sono quelli della foglia (sbava li allarga): niente aloni con le mipmap
    D.salva('foresta_ciuffi.webp', out[..., :3], out[..., 3], qualita=92)


# ---------------------------------------------------------------------------------------------
# Il sottobosco che si ripete
# ---------------------------------------------------------------------------------------------
def rumore_tondo(N, celle, seme, ottave=4):
    """fBm a valori che si ripete in x e in y (N pixel, 'celle' celle per lato all'ottava più grande)"""
    rng = np.random.default_rng(seme)
    out = np.zeros((N, N), F)
    a, tot = 1.0, 0.0
    for o in range(ottave):
        n = celle * 2 ** o
        g = rng.random((n, n), dtype=F)
        out += a * ingrandisci_tondo(g, N, cv2.INTER_CUBIC)
        tot += a
        a *= 0.5
    out /= tot
    m, s = out.mean(), out.std() + 1e-6
    return np.clip(0.5 + (out - m) / s * 0.18, 0, 1).astype(F)


def ingrandisci_tondo(img, S, interp=cv2.INTER_LINEAR):
    """ricampiona un'immagine che si ripete a S×S pixel, col bordo avvolto"""
    N = img.shape[0]
    c = ((np.arange(S, dtype=np.float32) + 0.5) * (N / S) - 0.5).astype(np.float32)
    mx, my = np.meshgrid(c, c)
    return cv2.remap(img.astype(np.float32), mx, my, interp, borderMode=cv2.BORDER_WRAP)


def foresta_lettiera(N=1024):
    S = 2 * N
    rng = np.random.default_rng(8201)
    n1 = ingrandisci_tondo(rumore_tondo(N, 4, 8202), S)
    n2 = ingrandisci_tondo(rumore_tondo(N, 16, 8203), S)
    n3 = ingrandisci_tondo(rumore_tondo(N, 128, 8205, 2), S)              # grana fine del muschio
    terra = mix(tinta(n1, colore('#332b22')), tinta(n1, colore('#43382b')), ss(0.3, 0.7, n2))
    terra = terra * (0.85 + 0.3 * n3)[..., None]
    muschio = mix(tinta(n1, colore('#2f3b22')), tinta(n1, colore('#4b5a2c')), ss(0.35, 0.75, n2))
    muschio = muschio * (0.7 + 0.6 * n3)[..., None]
    punti = ss(0.72, 0.8, ingrandisci_tondo(rumore_tondo(N, 256, 8206, 1), S))
    muschio = mix(muschio, tinta(n1, colore('#7d8a45')), punti * 0.5)
    zona = ss(0.5, 0.6, n1 + (n2 - 0.5) * 0.35)
    img = mix(terra, muschio, zona)
    pal = [colore(h) for h in ('#5e4330', '#7a5232', '#8f6c3c', '#6a3f29', '#56583a', '#7a6d4e', '#463628', '#87603a')]

    def disegna(poli, col):
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                p = np.round((poli + [ox, oy]) * 4).astype(np.int32)
                if p[:, 0].max() < 0 or p[:, 0].min() > S * 4 or p[:, 1].max() < 0 or p[:, 1].min() > S * 4:
                    continue
                cv2.fillPoly(img, [p], col.tolist(), shift=2)

    # rametti
    for _ in range(70):
        x, y = rng.uniform(0, S, 2)
        a = rng.uniform(0, math.pi)
        L = rng.uniform(50, 190)
        w = rng.uniform(4, 9)
        p = np.array([[x, y], [x + math.cos(a) * L, y + math.sin(a) * L]])
        q = np.array([-math.sin(a), math.cos(a)]) * w / 2
        c = colore('#3a3026') * rng.uniform(0.8, 1.25)
        disegna(np.array([p[0] + q, p[1] + q * 0.5, p[1] - q * 0.5, p[0] - q]), c * 0.7)
        disegna(np.array([p[0] + q * 0.9, p[1] + q * 0.45, p[1], p[0]]), c * 1.15)
    # foglie cadute: un tappeto dove non c'è muschio (sotto le vecchie, scure e spente; sopra le nuove), poche sul muschio
    grigio = colore('#3b332a')
    nf, NF = 0, 4200
    while nf < NF:
        x, y = rng.uniform(0, S, 2)
        if zona[int(y) % S, int(x) % S] > 0.5 and rng.random() < 0.92:
            continue
        nf += 1
        a = rng.uniform(0, 2 * math.pi)
        l = rng.uniform(20, 56)
        tutta, meta = foglia(x, y, a, l, l * rng.uniform(0.28, 0.45))
        vecchia = nf < NF * 0.5
        c = pal[rng.integers(len(pal))] * rng.uniform(0.75, 1.1)
        c = mix(c, grigio, 0.55) * rng.uniform(0.7, 0.9) if vecchia else mix(c, grigio, 0.2)
        disegna(tutta, c * 0.82)
        disegna(meta, c)
    img = img * (0.9 + 0.2 * ingrandisci_tondo(rumore_tondo(N, 64, 8204, 2), S))[..., None]
    out = cv2.resize(img, (N, N), interpolation=cv2.INTER_AREA)
    D.salva('foresta_lettiera.webp', np.clip(out, 0, 1), qualita=88)


if __name__ == '__main__':
    cosa = sys.argv[1] if len(sys.argv) > 1 else 'tutte'
    if cosa in ('fondo', 'tutte'):
        foresta_fondo()
    if cosa in ('ciuffi', 'tutte'):
        foresta_ciuffi()
    if cosa in ('lettiera', 'tutte'):
        foresta_lettiera()
