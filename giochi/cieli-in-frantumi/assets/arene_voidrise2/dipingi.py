#!/usr/bin/env python3
# Fondali dipinti delle arene Deserto, Foresta e Montagne di «Cieli in frantumi» (js/arene_voidrise2.js).
# Ogni arena è fatta di livelli dipinti col codice (rumore, sagome, luce di controluce, foschia, pennellate) nello
# stile delle miniature di Voidrise (assets/arene_voidrise/arena_*.webp), salvati qui come .webp:
#   <arena>_cielo (panorama del cielo), <arena>_nuvole (fascia di nuvole che scorre), i livelli del fondale su archi o
#   piani (lontano, medio, vicino, arco, catena, rocce…), <arena>_nebbia* (fasce di nebbia che scorrono), <arena>_suolo
#   (colore del terreno con la luce già dentro), <arena>_quota (quota del terreno a 16 bit: rosso alto, verde basso) e
#   la tessera che si ripete sul terreno (sabbia, muschio, ardesia: moltiplicatore lineare, 0.5 = 1).
# Serve Python 3 con numpy, opencv-python e Pillow. Tutto è deterministico (semi fissi): rifarlo dà gli stessi file.
#
# Uso:  python3 dipingi.py [deserto|foresta|montagne|tutte] [--anteprima DIR]
#   --anteprima DIR: oltre ai .webp scrive in DIR la vista della camera di base (1280x720) ricostruita in Python,
#                    per provare la composizione senza aprire il gioco.
#
# Geometria (la stessa di js/arene_voidrise2.js, tienila allineata):
#   - camera di base: (0, 3.5, 14) che guarda (0, 2.5, 0), fov 40, 16:9;
#   - i livelli lontani stanno su archi di cilindro verticali col centro in (x 0, z 14) e raggio R; la colonna u della
#     texture va con l'angolo θ (0 = dritto verso -z, + a destra) con più pixel al centro (densità 1/(1+(θ/50°)^4)
#     tra -110° e +110°); la riga v va con la quota y del mondo tra y0 (in basso) e y1 (in alto);
#   - i livelli «piani» (l'arco di roccia) sono rettangoli verticali a z fissa;
#   - cielo: u = yaw su 360°, v = elevazione tra -12° e 78°; nuvole: fascia che si ripete ogni 120° (elevazione -2°…46°).
import math
import os
import sys

import cv2
import numpy as np
from PIL import Image

F = np.float32
QUI = os.path.dirname(os.path.abspath(__file__))
cv2.setNumThreads(4)

# =============================================================================================
# Strumenti di base
# =============================================================================================

def colore(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)


def ss(a, b, x):
    """smoothstep (anche con a > b: allora scende)."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, F)
    if t.ndim and np.ndim(a) == 3 or (t.ndim and np.ndim(b) == 3):
        t = t[..., None]
    return a + (b - a) * t


def tinta(t, c):
    """immagine (h, w, 3) del colore c, grande come la mappa t."""
    return np.broadcast_to(c, t.shape + (3,)).astype(F).copy()


def sfoca(x, s):
    if s <= 0.3:
        return x
    if s > 24:                                       # sfocature grandi: rimpicciolisci, sfoca, ingrandisci
        k = s / 12
        h, w = x.shape[:2]
        p = cv2.resize(x, (max(4, int(w / k)), max(4, int(h / k))), interpolation=cv2.INTER_AREA)
        p = cv2.GaussianBlur(p, (0, 0), 12)
        return cv2.resize(p, (w, h), interpolation=cv2.INTER_CUBIC)
    return cv2.GaussianBlur(x, (0, 0), s)


def sfoca_x(x, s, ripeti=False):
    """Sfocatura solo orizzontale (per le texture che si ripetono in x: bordo avvolto)."""
    if ripeti:
        p = int(3 * s) + 2
        y = np.concatenate([x[:, -p:], x, x[:, :p]], axis=1)
        return cv2.GaussianBlur(y, (0, 0), sigmaX=s, sigmaY=0.01)[:, p:-p]
    return cv2.GaussianBlur(x, (0, 0), sigmaX=s, sigmaY=0.01)


def strato_rumore(rng, h, w, cx, cy, ripeti):
    cx, cy = max(cx, 1.0), max(cy, 1.0)
    if ripeti:
        n = max(1, int(round(w / cx)))
        gh = int(math.ceil(h / cy)) + 4
        g = rng.random((gh, n), dtype=F)
        g = np.concatenate([g[:, -2:], g, g[:, :2]], axis=1)
        W2, H2 = (n + 4) * w // n, int(round(gh * cy))
        up = cv2.resize(g, (W2, H2), interpolation=cv2.INTER_CUBIC)
        x0 = 2 * w // n
        y0 = int(round(2 * cy))
        return up[y0:y0 + h, x0:x0 + w]
    gw, gh = int(math.ceil(w / cx)) + 4, int(math.ceil(h / cy)) + 4
    g = rng.random((gh, gw), dtype=F)
    up = cv2.resize(g, (int(round(gw * cx)), int(round(gh * cy))), interpolation=cv2.INTER_CUBIC)
    x0, y0 = int(round(2 * cx)), int(round(2 * cy))
    return up[y0:y0 + h, x0:x0 + w]


def rumore(h, w, cella, seme=0, ottave=4, pers=0.5, cella_y=None, ripeti=False, lac=2.0):
    """fBm di rumore a valori (bicubico), 0…1 circa. cella: grandezza della cella più grande in pixel."""
    rng = np.random.default_rng(seme)
    out = np.zeros((h, w), F)
    a, tot = 1.0, 0.0
    cx, cy = float(cella), float(cella_y or cella)
    for _ in range(ottave):
        out += a * strato_rumore(rng, h, w, cx, cy, ripeti)
        tot += a
        a *= pers
        cx /= lac
        cy /= lac
    out /= tot
    # allarga un poco la distribuzione (il bicubico la stringe verso il centro)
    m, s = out.mean(), out.std() + 1e-6
    return np.clip(0.5 + (out - m) / s * 0.18, 0, 1).astype(F)


def creste(n):
    """rumore a creste (1 sulle creste)."""
    return (1 - np.abs(n * 2 - 1)) ** 2


def grana(h, w, seme, forza=0.03, ripeti=False):
    """grana fine della carta + pennellate lunghe: moltiplicatore attorno a 1."""
    g = rumore(h, w, 2, seme, ottave=2, ripeti=ripeti) - 0.5
    p = rumore(h, w, 40, seme + 1, ottave=3, cella_y=5, ripeti=ripeti) - 0.5
    return (1 + forza * (g * 0.6 + p * 1.6)).astype(F)


def tratti(h, w, angolo, lung=40, largo=3, seme=0, ottave=3):
    """pennellate orientate: rumore allungato lungo 'angolo' (gradi, 0 = orizzontale), media 0."""
    D = int(math.hypot(h, w)) + 8
    n = rumore(D, D, lung, seme, ottave, cella_y=largo)
    M = cv2.getRotationMatrix2D((D / 2, D / 2), angolo, 1.0)
    r = cv2.warpAffine(n, M, (D, D), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    y0, x0 = (D - h) // 2, (D - w) // 2
    return (r[y0:y0 + h, x0:x0 + w] - 0.5).astype(F)


def bordi_luce(maschera, dir2, largo=3.0, morbido=1.5):
    """Luce di bordo (controluce) su una sagoma: 1 sul bordo che guarda verso dir2 (vettore 2D in pixel, y in giù)."""
    m = sfoca(maschera, morbido)
    gy, gx = np.gradient(m)
    n = np.sqrt(gx * gx + gy * gy) + 1e-6
    verso = np.clip(-(gx * dir2[0] + gy * dir2[1]) / n, 0, 1)      # la normale esce dalla sagoma: -grad
    bordo = maschera - cv2.erode(maschera, np.ones((3, 3), np.uint8), iterations=max(1, int(largo)))
    bordo = sfoca(np.clip(bordo, 0, 1), morbido * 0.7)
    return np.clip(bordo * verso * maschera * 1.4, 0, 1).astype(F)


def normali(Hmap, k=1.0):
    gy, gx = np.gradient(Hmap * k)
    n = np.stack([-gx, gy, np.ones_like(Hmap)], -1)                 # x a destra, y in su, z verso chi guarda
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def luce(N, L):
    L = np.asarray(L, F)
    L = L / np.linalg.norm(L)
    return (N[..., 0] * L[0] + N[..., 1] * L[1] + N[..., 2] * L[2]).astype(F)


def sbava(rgb, alfa, passi=6):
    """Allarga i colori nelle zone trasparenti (niente aloni scuri col filtro bilineare e le mipmap)."""
    rgb = rgb.copy()
    a = (alfa > 0.02).astype(F)
    for _ in range(passi):
        k = sfoca(a, 2.0)[..., None] + 1e-5
        media = sfoca(rgb * a[..., None], 2.0) / k
        nuovo = (k[..., 0] > 0.02) & (a < 0.5)
        rgb[nuovo] = media[nuovo]
        a = np.maximum(a, nuovo.astype(F))
    if (a < 0.5).any():
        m = rgb[a > 0.5].mean(0) if (a > 0.5).any() else np.zeros(3, F)
        rgb[a < 0.5] = m
    return rgb


def cuci_x(rgb, alfa=None, banda=128):
    """Rende una texture ripetibile in x senza cucitura: la striscia di destra (larga 'banda') sfuma sopra quella di
    sinistra e poi si toglie, e l'immagine torna larga com'era (allungata di banda/larghezza, ricampionata col bordo
    avvolto). I colori si mescolano pesati con l'alfa, così non nascono aloni. Serve perché sfocature e luci di bordo
    non avvolgono il bordo e lasciavano un salto visibile dove la fascia di nuvole o di nebbia si ripete."""
    h, w = rgb.shape[:2]
    a = np.ones((h, w), F) if alfa is None else alfa.astype(F)
    pm = (rgb * a[..., None]).astype(F)
    t = (np.arange(banda, dtype=F) + 0.5) / banda
    t = t * t * (3 - 2 * t)
    W2 = w - banda
    pm2, a2 = pm[:, :W2].copy(), a[:, :W2].copy()
    pm2[:, :banda] = pm[:, W2:] * (1 - t)[None, :, None] + pm[:, :banda] * t[None, :, None]
    a2[:, :banda] = a[:, W2:] * (1 - t)[None, :] + a[:, :banda] * t[None, :]
    mx = np.broadcast_to(((np.arange(w, dtype=F) + 0.5) * (W2 / w) - 0.5)[None, :], (h, w)).astype(np.float32)
    my = np.broadcast_to(np.arange(h, dtype=np.float32)[:, None], (h, w)).astype(np.float32)
    pm3 = cv2.remap(pm2.astype(np.float32), mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    a3 = np.clip(cv2.remap(a2.astype(np.float32), mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP), 0, 1)
    if alfa is None:
        return np.clip(pm3, 0, 1).astype(F)
    rgb3 = np.where(a3[..., None] > 1e-4, pm3 / np.maximum(a3[..., None], 1e-4), 0)
    return np.clip(rgb3, 0, 1).astype(F), a3.astype(F)


def salva(nome, rgb, alfa=None, qualita=94):
    rgb = np.clip(rgb, 0, 1)
    if alfa is not None:
        alfa = np.clip(alfa, 0, 1)
        rgb = sbava(rgb, alfa)
        arr = np.concatenate([rgb, alfa[..., None]], -1)
        im = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), 'RGBA')
    else:
        im = Image.fromarray((rgb * 255 + 0.5).astype(np.uint8), 'RGB')
    p = os.path.join(QUI, nome)
    im.save(p, 'WEBP', quality=qualita, method=6, alpha_quality=100)
    print(f'  {nome}: {im.size[0]}x{im.size[1]} {os.path.getsize(p) / 1024:.0f} KB')
    return p


# =============================================================================================
# Camera di base, archi e piani
# =============================================================================================
CAM = np.array([0, 3.5, 14.0])
GUARDA = np.array([0, 2.5, 0.0])
FOV = 40.0
ZC = 14.0                         # centro degli archi
TH_S, TH_MAX = 50.0, 110.0        # densità della colonna u: 1/(1+(θ/TH_S)^4) tra -TH_MAX e +TH_MAX
_TH = np.linspace(-TH_MAX, TH_MAX, 8001)
_CUM = np.concatenate([[0], np.cumsum(0.5 * (1 / (1 + (_TH[1:] / TH_S) ** 4) + 1 / (1 + (_TH[:-1] / TH_S) ** 4)) * np.diff(_TH))])
_CUM /= _CUM[-1]


def u_da_theta(th):
    return np.interp(th, _TH, _CUM)


def theta_da_u(u):
    return np.interp(u, _CUM, _TH)


def base_camera(W=1280, H=720, pos=CAM, guarda=GUARDA, fov=FOV):
    f = guarda - pos
    f = f / np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    t = math.tan(math.radians(fov / 2))
    return dict(pos=np.asarray(pos, float), f=f, r=r, u=u, t=t, W=W, H=H, a=W / H)


def raggio(cam, px, py):
    nx = (np.asarray(px) + 0.5) / cam['W'] * 2 - 1
    ny = 1 - (np.asarray(py) + 0.5) / cam['H'] * 2
    d = cam['f'] + np.multiply.outer(nx * cam['t'] * cam['a'], cam['r']) + np.multiply.outer(ny * cam['t'], cam['u'])
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def proietta(cam, P):
    P = np.asarray(P, float) - cam['pos']
    z = P @ cam['f']
    x = P @ cam['r'] / (z * cam['t'] * cam['a'])
    y = P @ cam['u'] / (z * cam['t'])
    return (x + 1) / 2 * cam['W'] - 0.5, (1 - y) / 2 * cam['H'] - 0.5


def su_arco(o, d, R):
    """intersezione dei raggi (o, d) con il cilindro verticale di raggio R e centro (0, ZC): (θ gradi, y)."""
    ox, oz = o[0], o[2] - ZC
    dx, dz = d[..., 0], d[..., 2]
    a = dx * dx + dz * dz
    b = 2 * (ox * dx + oz * dz)
    c = ox * ox + oz * oz - R * R
    t = (-b + np.sqrt(np.maximum(b * b - 4 * a * c, 0))) / (2 * a)
    x, z, y = ox + t * dx, oz + t * dz, o[1] + t * d[..., 1]
    return np.degrees(np.arctan2(x, -z)), y


class Arco:
    """Livello su un arco di cilindro: R raggio, y0..y1 quote, W×H pixel della texture."""

    def __init__(self, R, y0, y1, W, H):
        self.R, self.y0, self.y1, self.W, self.H = R, y0, y1, W, H
        self.th = theta_da_u((np.arange(W) + 0.5) / W).astype(F)      # θ di ogni colonna
        self.y = (y1 - (np.arange(H) + 0.5) / H * (y1 - y0)).astype(F)  # quota di ogni riga (riga 0 in alto)
        self.TH = np.broadcast_to(self.th[None], (H, W))
        self.Y = np.broadcast_to(self.y[:, None], (H, W))
        self.dens = (1 / (1 + (self.th / TH_S) ** 4)).astype(F)        # pixel per grado relativi al centro
        self.pxgrado = W / (np.trapezoid(1 / (1 + (_TH / TH_S) ** 4), _TH))   # pixel per grado al centro

    def col(self, th):
        return u_da_theta(th) * self.W - 0.5

    def riga(self, y):
        return (self.y1 - y) / (self.y1 - self.y0) * self.H - 0.5

    def da_schermo(self, sx, sy, cam=None):
        """punto (sx, sy) della camera di base → (θ, y) sull'arco."""
        cam = cam or base_camera()
        d = raggio(cam, np.asarray(sx, float), np.asarray(sy, float))
        return su_arco(cam['pos'], d, self.R)

class Piano:
    """Livello su un rettangolo verticale a z fissa: x0..x1, y0..y1 (mondo), W×H pixel."""

    def __init__(self, z, x0, x1, y0, y1, W, H):
        self.z, self.x0, self.x1, self.y0, self.y1, self.W, self.H = z, x0, x1, y0, y1, W, H
        self.x = (x0 + (np.arange(W) + 0.5) / W * (x1 - x0)).astype(F)
        self.y = (y1 - (np.arange(H) + 0.5) / H * (y1 - y0)).astype(F)
        self.X = np.broadcast_to(self.x[None], (H, W))
        self.Y = np.broadcast_to(self.y[:, None], (H, W))

    def da_schermo(self, sx, sy, cam=None):
        cam = cam or base_camera()
        d = raggio(cam, np.asarray(sx, float), np.asarray(sy, float))
        t = (self.z - cam['pos'][2]) / d[..., 2]
        return cam['pos'][0] + t * d[..., 0], cam['pos'][1] + t * d[..., 1]

    def px(self, x, y):
        return (x - self.x0) / (self.x1 - self.x0) * self.W - 0.5, (self.y1 - y) / (self.y1 - self.y0) * self.H - 0.5


class TelaArco:
    """tela «uniforme nell'angolo» per dipingere un arco con gli strumenti di cv2: x = (θ + TH_MAX)·K, y = (y1 - y)·Ky,
    con K pixel per grado (come il centro della texture) e Ky pixel per metro (stessa scala angolare all'orizzonte).
    al_livello() la porta nella texture dell'arco (colonne non uniformi), sfocando prima i lati che si stringono."""

    def __init__(self, arco):
        self.a = arco
        self.K = arco.pxgrado
        self.Ky = self.K * (180 / math.pi) / arco.R
        self.W = int(math.ceil(2 * TH_MAX * self.K))
        self.H = int(math.ceil((arco.y1 - arco.y0) * self.Ky))
        x = (np.arange(self.W) + 0.5) / self.K - TH_MAX
        y = arco.y1 - (np.arange(self.H) + 0.5) / self.Ky
        self.TH, self.Y = np.meshgrid(x.astype(F), y.astype(F))

    def px(self, th, y):
        return (np.asarray(th) + TH_MAX) * self.K - 0.5, (self.a.y1 - np.asarray(y)) * self.Ky - 0.5

    def al_livello(self, img):
        a = self.a
        # sfocatura crescente verso i lati (dove la texture ha meno pixel per grado)
        k = 1 / np.maximum(a.dens, 1e-3)
        out = img.copy()
        for s, (t0, t1) in [(1.0, (1.4, 2.5)), (2.5, (2.5, 6)), (6, (6, 1e9))]:
            b = sfoca(img, s)
            col = np.clip((np.interp(np.arange(self.W), (a.th + TH_MAX) * self.K, k) - t0) / (t1 - t0), 0, 1)
            out = out * (1 - col[None, :, None] if img.ndim == 3 else 1 - col[None, :]) + (b * (col[None, :, None] if img.ndim == 3 else col[None, :]))
        X = ((a.TH + TH_MAX) * self.K - 0.5).astype(F)
        Yr = (np.broadcast_to(((a.y1 - a.y) * self.Ky - 0.5)[:, None], (a.H, a.W))).astype(F)
        return cv2.remap(out.astype(F), X, Yr, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def dir_mondo(yaw, el):
    """direzione (gradi) → vettore: yaw 0 = verso -z, + a destra; el + in su."""
    y, e = np.radians(yaw), np.radians(el)
    return np.stack([np.sin(y) * np.cos(e), np.sin(e) + 0 * y, -np.cos(y) * np.cos(e)], -1)


def yaw_el(d):
    return np.degrees(np.arctan2(d[..., 0], -d[..., 2])), np.degrees(np.arcsin(np.clip(d[..., 1], -1, 1)))


# ---------------------------------------------------------------------------------------------
# Cielo e nuvole: il cielo è una texture «a panorama» (u = yaw su 360°, v = elevazione tra CIELO_EL), le nuvole una
# fascia che si ripete ogni NUV_PERIODO gradi (u = yaw / periodo + scorrimento, v = elevazione tra NUV_EL).
# ---------------------------------------------------------------------------------------------
CIELO_EL = (-12.0, 78.0)
NUV_PERIODO = 120.0
NUV_EL = (-2.0, 46.0)


def griglia_cielo(W, H):
    yaw = (np.arange(W) + 0.5) / W * 360 - 180
    el = CIELO_EL[1] - (np.arange(H) + 0.5) / H * (CIELO_EL[1] - CIELO_EL[0])
    return np.meshgrid(yaw.astype(F), el.astype(F))


def griglia_nuvole(W, H):
    yaw = (np.arange(W) + 0.5) / W * NUV_PERIODO
    el = NUV_EL[1] - (np.arange(H) + 0.5) / H * (NUV_EL[1] - NUV_EL[0])
    return np.meshgrid(yaw.astype(F), el.astype(F))


def rampa(x, punti):
    """colore lungo una rampa: punti = [(x, '#rrggbb'), ...] con x crescente."""
    xs = np.array([p[0] for p in punti], F)
    cs = np.stack([colore(p[1]) for p in punti])
    x = np.asarray(x, F)
    return np.stack([np.interp(x, xs, cs[:, k]) for k in range(3)], -1).astype(F)


def dipingi_nuvole(dens, verso_luce, ombra, corpo, luce, bordo, forza_luce=1.0, ripeti=True, spessore_px=10, morbido=1.2):
    """Nuvole da una densità 0…1: alfa morbida, corpo scuro dove è spessa, bordo acceso dalla parte della luce
    (verso_luce: (dx, dy) in pixel verso il sole), con un filo più chiaro dove la nuvola è sottile."""
    dens = np.clip(dens, 0, 1).astype(F)
    alfa = ss(0.02, 0.55, dens)
    spessa = sfoca(dens, spessore_px)
    h, w = dens.shape
    dx, dy = verso_luce
    X, Y = np.meshgrid(np.arange(w, dtype=F), np.arange(h, dtype=F))
    vicino = cv2.remap(sfoca(dens, morbido), X + dx, Y + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP if ripeti else cv2.BORDER_REPLICATE)
    lontano = cv2.remap(sfoca(dens, morbido * 2), X + dx * 2.2, Y + dy * 2.2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP if ripeti else cv2.BORDER_REPLICATE)
    acceso = np.clip((dens - 0.6 * vicino - 0.4 * lontano) * 3.2 * forza_luce, 0, 1)
    acceso = ss(0.05, 0.75, acceso)
    rgb = mix(tinta(dens, corpo), tinta(dens, ombra), ss(0.35, 0.95, spessa))
    rgb = mix(rgb, tinta(dens, luce), acceso)
    rgb = mix(rgb, tinta(dens, bordo), acceso * ss(0.55, 0.15, dens) * 0.8)
    return rgb, alfa, acceso


# ---------------------------------------------------------------------------------------------
# Rilievo visto dalla camera di base e «cotto» su un arco: per ogni colonna (θ) si cammina lungo il raggio orizzontale
# dalla camera, si proietta la quota sull'arco e si tiene il primo campione che copre ogni riga (come i vecchi
# paesaggi a voxel). Torna le mappe per dipingerlo: copertura, distanza, punto del mondo, normale.
# ---------------------------------------------------------------------------------------------
class Campo:
    """Quota y su una griglia regolare in (x, z), letta in modo bilineare."""

    def __init__(self, x0, x1, z0, z1, nx, nz, base=0.0):
        self.x0, self.x1, self.z0, self.z1, self.nx, self.nz = x0, x1, z0, z1, nx, nz
        self.X, self.Z = np.meshgrid(np.linspace(x0, x1, nx).astype(F), np.linspace(z0, z1, nz).astype(F))
        self.h = np.full((nz, nx), base, F)

    def __call__(self, X, Z):
        mx = ((X - self.x0) / (self.x1 - self.x0) * (self.nx - 1)).astype(F)
        mz = ((Z - self.z0) / (self.z1 - self.z0) * (self.nz - 1)).astype(F)
        return cv2.remap(self.h, mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def rumore(self, cella_m, seme, ottave=5, pers=0.5, cella_z=None):
        cx = cella_m / (self.x1 - self.x0) * self.nx
        cz = (cella_z or cella_m) / (self.z1 - self.z0) * self.nz
        return rumore(self.nz, self.nx, cx, seme, ottave, pers, cella_y=cz)


def cresta(campo, punti, pend=1.0, ruvido=None):
    """Cresta: spezzata 3D [(x, z, h), ...]; la superficie scende di 'pend' metri per metro allontanandosi dalla
    spezzata (in pianta). Unita al campo col massimo: le facce si incontrano in spigoli netti (look sfaccettato)."""
    P = np.asarray(punti, F)
    X, Z = campo.X, campo.Z
    best = np.full(X.shape, -1e9, F)
    for i in range(len(P) - 1):
        ax, az, ah = P[i]
        bx, bz, bh = P[i + 1]
        vx, vz = bx - ax, bz - az
        L2 = vx * vx + vz * vz + 1e-9
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / L2, 0, 1)
        dx, dz = X - (ax + t * vx), Z - (az + t * vz)
        d = np.sqrt(dx * dx + dz * dz)
        h = ah + t * (bh - ah) - pend * d
        best = np.maximum(best, h)
    campo.h = np.maximum(campo.h, best)


def monte(campo, x, z, H, rami, seme, pend=1.1, denti=0.12):
    """Monte fatto di creste che partono dalla cima: rami = [(angolo, lunghezza, quota finale 0…1, curva), ...]
    (angolo 0 = verso la camera, + a destra della camera, in gradi). denti: guglie lungo le creste."""
    rng = np.random.default_rng(seme)
    for ang, L, fine, curva in rami:
        n = 9
        pts = []
        for i in range(n + 1):
            t = i / n
            a = math.radians(ang + curva * t)
            dente = (rng.random() - 0.35) * denti * H * math.sin(t * math.pi) if 0 < i < n else 0
            pts.append((x + math.sin(a) * L * t, z + math.cos(a) * L * t, H * (1 - (1 - fine) * t ** 0.85) + dente))
        cresta(campo, pts, pend * (0.85 + 0.3 * rng.random()))


def altezza_arco(R, y0, y1, W=2048):
    """righe della texture perché un pixel copra lo stesso angolo in verticale e in orizzontale (al centro)."""
    pxgrado = W / np.trapezoid(1 / (1 + (_TH / TH_S) ** 4), _TH)
    h = pxgrado * (y1 - y0) / (R * math.pi / 180)
    return int(2 ** round(math.log2(h)))

def rilievo_su_arco(arco, quota, d0, d1, K=700, ss_=2, e=0.6, vuoto=-1e9, sfuma=4.0):
    """(vuoto: sotto questa quota il terreno «non c'è»: sotto il piede dei monti il livello resta trasparente,
    con una sfumatura di 'sfuma' metri sull'arco)"""
    W2, H2 = arco.W * ss_, arco.H * ss_
    th = np.radians(theta_da_u((np.arange(W2) + 0.5) / W2))
    yr = arco.y1 - (np.arange(H2) + 0.5) / H2 * (arco.y1 - arco.y0)
    dk = d0 * (d1 / d0) ** (np.arange(K) / (K - 1))
    X = (CAM[0] + np.sin(th)[None] * dk[:, None]).astype(F)
    Z = (CAM[2] - np.cos(th)[None] * dk[:, None]).astype(F)
    Hh = quota(X, Z)
    ya = CAM[1] + arco.R * (Hh - CAM[1]) / dk[:, None]
    Ym = np.maximum.accumulate(ya, axis=0)
    idx = np.empty((H2, W2), np.int32)
    for j in range(W2):
        idx[:, j] = np.searchsorted(Ym[:, j], yr, side='left')
    dy = (arco.y1 - arco.y0) / H2
    alfa = np.clip((Ym[-1][None, :] - yr[:, None]) / dy + 0.5, 0, 1).astype(F)
    k = np.minimum(idx, K - 1)
    prendi = lambda A: np.take_along_axis(A, k, axis=0)
    # sotto il piede dei monti il terreno scende nel «vuoto» (quote < vuoto): lì il livello resta trasparente
    if vuoto > -1e8:
        hk = np.take_along_axis(Hh, k, axis=0)
        alfa = alfa * ss(vuoto, vuoto + sfuma, hk).astype(F)
    hx = (quota(X + e, Z) - quota(X - e, Z)) / (2 * e)
    hz = (quota(X, Z + e) - quota(X, Z - e)) / (2 * e)
    n = np.stack([-prendi(hx), np.ones((H2, W2), F), -prendi(hz)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    mappe = dict(alfa=alfa, x=prendi(X), z=prendi(Z), h=prendi(Hh), d=dk[k].astype(F))
    giu = lambda A: cv2.resize(A.astype(F), (arco.W, arco.H), interpolation=cv2.INTER_AREA)
    out = {kk: giu(v) for kk, v in mappe.items()}
    nn = giu(n)
    out['n'] = nn / np.linalg.norm(nn, axis=-1, keepdims=True)
    out['bordo_alto'] = Ym[-1]
    # direzione di vista (dal punto verso la camera) per ogni pixel
    v = np.stack([CAM[0] - out['x'], CAM[1] - out['h'], CAM[2] - out['z']], -1)
    out['v'] = v / np.linalg.norm(v, axis=-1, keepdims=True)
    return out


# =============================================================================================
# Anteprima: la vista della camera di base ricostruita in Python (cielo + nuvole, livelli, terreno)
# =============================================================================================

def campiona_cielo(cielo, nuvole, d, scorri=0.0):
    yaw, el = yaw_el(d)
    h, w = cielo.shape[:2]
    cu = ((yaw + 180) / 360 * w - 0.5).astype(F)
    rv = ((CIELO_EL[1] - el) / (CIELO_EL[1] - CIELO_EL[0]) * h - 0.5).astype(F)
    out = cv2.remap(cielo, cu, rv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if nuvole is not None:
        h2, w2 = nuvole.shape[:2]
        cu = (((yaw / NUV_PERIODO + scorri) % 1.0) * w2 - 0.5).astype(F)
        rv = ((NUV_EL[1] - el) / (NUV_EL[1] - NUV_EL[0]) * h2 - 0.5).astype(F)
        c = cv2.remap(nuvole, cu, rv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        a = c[..., 3:4] * ((el > NUV_EL[0]) & (el < NUV_EL[1]))[..., None]
        out = out * (1 - a) + c[..., :3] * a
    return out


def componi_anteprima(nome, livelli, cielo_fn, suolo_fn, dir_out, miniatura=None, W=1280, H=720, cam=None):
    """livelli: (Arco/Piano, rgba (h, w, 4)). cielo_fn(d) → rgb; suolo_fn(x, z, dist, d) → rgb (terreno opaco)."""
    cam = cam or base_camera(W, H)
    py, px = np.mgrid[0:H, 0:W]
    d = raggio(cam, px.astype(float), py.astype(float))
    out = cielo_fn(d).astype(F)
    t_suolo = np.where(d[..., 1] < -1e-6, -cam['pos'][1] / np.minimum(d[..., 1], -1e-6), np.inf)
    suolo = np.isfinite(t_suolo) & (t_suolo < 590)
    xs, zs = cam['pos'][0] + t_suolo * d[..., 0], cam['pos'][2] + t_suolo * d[..., 2]
    g = suolo_fn(np.where(suolo, xs, 0), np.where(suolo, zs, 0), np.where(suolo, t_suolo, 0), d)
    out[suolo] = g[suolo]
    elenco = []
    for liv, img in livelli:
        h, w = img.shape[:2]
        if isinstance(liv, Arco):
            ox, oz = cam['pos'][0], cam['pos'][2] - ZC
            dx, dz = d[..., 0], d[..., 2]
            a = dx * dx + dz * dz
            b = 2 * (ox * dx + oz * dz)
            c = ox * ox + oz * oz - liv.R ** 2
            tt = (-b + np.sqrt(np.maximum(b * b - 4 * a * c, 0))) / (2 * a)
            x, z, y = ox + tt * dx, oz + tt * dz, cam['pos'][1] + tt * d[..., 1]
            th = np.degrees(np.arctan2(x, -z))
            cu = (u_da_theta(th) * w - 0.5).astype(F)
            rv = ((liv.y1 - y) / (liv.y1 - liv.y0) * h - 0.5).astype(F)
            dentro = (np.abs(th) < TH_MAX) & (y > liv.y0) & (y < liv.y1)
            dist = liv.R
        else:
            tt = (liv.z - cam['pos'][2]) / d[..., 2]
            xx, yy = cam['pos'][0] + tt * d[..., 0], cam['pos'][1] + tt * d[..., 1]
            cu = ((xx - liv.x0) / (liv.x1 - liv.x0) * w - 0.5).astype(F)
            rv = ((liv.y1 - yy) / (liv.y1 - liv.y0) * h - 0.5).astype(F)
            dentro = (tt > 0) & (xx > liv.x0) & (xx < liv.x1) & (yy > liv.y0) & (yy < liv.y1)
            dist = cam['pos'][2] - liv.z
        elenco.append((dist, img, cu, rv, dentro, tt))
    elenco.sort(key=lambda e: -e[0])
    for _, img, cu, rv, dentro, tt in elenco:
        c = cv2.remap(img.astype(F), cu, rv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        a = (c[..., 3] * dentro * (t_suolo > tt))[..., None]
        out = out * (1 - a) + c[..., :3] * a
    os.makedirs(dir_out, exist_ok=True)
    img = (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(img).save(os.path.join(dir_out, f'{nome}_anteprima.png'))
    if miniatura:
        m = Image.open(miniatura).convert('RGB').resize((W, int(W * 140 / 320)), Image.LANCZOS)
        tela = Image.new('RGB', (W, H * 2 - 160 + 8), (20, 18, 26))
        tela.paste(m, (0, 0))
        tela.paste(Image.fromarray(img), (0, int(W * 140 / 320) + 8))
        tela.save(os.path.join(dir_out, f'{nome}_confronto.png'))
    return out


MINI = os.path.join(QUI, '..', 'arene_voidrise', 'arena_{}.webp')



def schermo_dir(sx, sy, cam=None):
    """pixel della camera di base (1280x720) → (yaw, el) in gradi."""
    cam = cam or base_camera()
    return yaw_el(raggio(cam, np.asarray(sx, float), np.asarray(sy, float)))


def mini(mx, my, alza=-46):
    """punto della miniatura ingrandita a 1280x560 → pixel della camera di base (alza: spostamento verticale)."""
    return mx, my + alza


# =============================================================================================
# DESERTO — «Dune dell'Arco Rosso»: tramonto viola e pesca, sole basso dietro la scena un poco a sinistra,
# montagne frastagliate a sinistra, cime chiare e lontane al centro, l'arco di arenaria a destra.
# =============================================================================================
DS_SOLE = (-4.6, 1.2)


def ds_orizzonte(yaw):
    """colore della foschia all'orizzonte per ogni yaw: pesca vicino al sole, rosa-malva lontano."""
    dd = np.abs(np.asarray(yaw, F) - DS_SOLE[0])
    return rampa(dd, [(0, '#f7c497'), (12, '#eeb28f'), (30, '#d79a8c'), (60, '#bb8a8e'), (110, '#a07f8f'), (180, '#8f7690')])


def ds_cielo(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#c48f8c'), (0, '#c79088'), (3, '#c48e8c'), (7, '#a08290'), (12, '#766a84'), (19, '#5d5571'), (32, '#4a4560'), (55, '#3c3a52'), (78, '#333147')])
    base = ds_orizzonte(yaw)
    c = mix(alto, base, ss(9, -1, el) * 0.85)
    dyaw = (yaw - DS_SOLE[0] + 180) % 360 - 180
    de = el - DS_SOLE[1]
    largo = np.exp(-(dyaw / 26) ** 2 - (np.maximum(de, 0) / 9) ** 2 - (np.minimum(de, 0) / 4) ** 2)
    medio = np.exp(-(dyaw / 9) ** 2 - (de / 4) ** 2)
    cuore = np.exp(-(dyaw / 2.2) ** 2 - (de / 1.6) ** 2)
    c = mix(c, colore('#fcbf8c'), largo * 0.75)
    c = mix(c, colore('#ffd9a8'), medio * 0.7)
    c = mix(c, colore('#fff3d8'), cuore * 0.9)
    return c


def deserto_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = ds_cielo(Y, E)
    # velature: fasce orizzontali appena più calde o fredde e grana di pennello (si ripetono in x)
    v = rumore(H, W, 128, 11, ottave=3, cella_y=10, ripeti=True)
    c = c * (1 + (v - 0.5)[..., None] * 0.06 * ss(-5, 12, E)[..., None])
    c = mix(c, c * colore('#ffe0c8') * 1.05, (rumore(H, W, 64, 12, 3, ripeti=True) * ss(30, 2, E) * 0.35))
    return np.clip(c, 0, 1)


def pennellata(Y, E, yc, ec, lung, spess, incl=0.0, curva=0.0, seme=0, periodo=NUV_PERIODO, sfrangia=0.25):
    """una nuvola a pennellata lunga: linea centrale inclinata e curva, spessore che si assottiglia alle punte."""
    dy = ((Y - yc + periodo / 2) % periodo) - periodo / 2
    u = np.clip(dy / lung, -1, 1)
    e0 = ec + incl * dy + curva * u * u
    r = np.random.default_rng(seme)
    k = [r.uniform(0, 6.3) for _ in range(4)]
    var = 1 + 0.25 * np.sin(u * 4.1 + k[0]) + 0.15 * np.sin(u * 9.3 + k[1])
    th = spess * np.clip(1 - u * u, 0, 1) ** 0.6 * var
    sopra = np.where(E > e0, 1.35, 0.8)                           # più morbida sopra, più netta sotto (luce da sotto)
    d = np.exp(-((E - e0) / (th * sopra + 1e-3)) ** 2 * 1.6)
    return d * (np.abs(dy) < lung)


def deserto_nuvole(W=2048, H=1024):
    """fascia di nuvole (si ripete ogni 120°): strisce scure e oblique accese di pesca da sotto, sfrangiate;
    cirri sottili; pochi banchi bassi e corti sull'orizzonte."""
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    tratti = [
        # grandi strisce scure in alto a sinistra (a t=0: yaw da -40° a -5°, cioè 80°…115° della fascia)
        (97, 18.0, 28, 2.0, -0.11, 0.0, 1.0), (91, 14.8, 22, 1.5, -0.10, -0.5, 0.9), (104, 12.4, 18, 1.2, -0.09, 0.3, 0.8),
        (84, 21.6, 18, 1.4, -0.12, 0.0, 0.85), (110, 9.8, 14, 0.9, -0.08, 0.2, 0.6), (77, 25.8, 16, 1.2, -0.12, 0.4, 0.7),
        (95, 29.0, 24, 1.6, -0.10, 0.0, 0.5),
        # a destra del sole: strisce più rade e cirri
        (30, 21.0, 20, 1.2, -0.07, 0.3, 0.7), (40, 16.5, 14, 0.9, -0.06, 0.0, 0.6), (18, 27.0, 24, 1.3, -0.06, -0.4, 0.55),
        (8, 34.0, 28, 1.8, -0.05, 0.0, 0.4), (62, 24.0, 16, 1.0, -0.08, 0.0, 0.45),
        # pochi banchi bassi e corti vicino all'orizzonte
        (66, 4.4, 9, 0.6, -0.02, 0.0, 0.7), (24, 3.2, 8, 0.5, -0.01, 0.1, 0.6), (113, 5.6, 7, 0.55, -0.01, 0.0, 0.55), (46, 6.8, 6, 0.45, -0.015, 0.0, 0.5),
    ]
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate(tratti):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=i) * f)
    # sfrangiatura: lungo la striscia la densità va e viene (pezzi e ciuffi), i bordi si rompono in fili
    n1 = rumore(H, W, 128, 99, 4, cella_y=14, ripeti=True)
    n2 = rumore(H, W, 24, 98, 3, cella_y=4, ripeti=True)
    n3 = rumore(H, W, 8, 97, 2, cella_y=2, ripeti=True)
    dens = dens * (0.25 + 1.05 * ss(0.2, 0.75, n1)) * (0.7 + 0.45 * n2) * (0.85 + 0.25 * n3)
    dens = np.clip((dens - 0.08) * 1.25, 0, 1)
    dens = sfoca_x(dens, 2.0, ripeti=True)
    dens = sfoca(dens, 1.0)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 4), colore('#4f4660'), colore('#6a5f77'), colore('#d9876a'), colore('#f8b892'), forza_luce=0.9, spessore_px=12, morbido=1.2)
    # vicino al sole i bordi sono più caldi e chiari
    vic = np.exp(-((((Y - (DS_SOLE[0] % NUV_PERIODO)) + 60) % 120 - 60) / 30) ** 2)
    rgb = mix(rgb, rgb * colore('#ffd2b4') * 1.15, np.maximum(ss(12, 3, E) * 0.45, vic * acceso * 0.5))
    rgb = rgb * grana(H, W, 3, 0.04, ripeti=True)[..., None]
    alfa = ss(0.03, 0.75, dens) * 0.95
    alfa = alfa * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


def ds_quota_lontana():
    """montagne lontane fatte di creste: la catena frastagliata a sinistra, cime chiare al centro, monti dietro l'arco."""
    c = Campo(-620, 620, -640, 160, 2480, 1600)
    cam = base_camera()
    def metti(mx, my, d, larg, seme, denti=0.22, pend=1.45):
        sx, sy = mini(mx, my)
        yaw, el = schermo_dir(sx, sy, cam)
        yaw, el = float(yaw), float(el)
        x, z = d * math.sin(math.radians(yaw)), CAM[2] - d * math.cos(math.radians(yaw))
        H = CAM[1] + d * math.tan(math.radians(el)) + 1.0
        r = np.random.default_rng(seme)
        L = H * larg
        rami = [(-32 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.04, r.uniform(-25, 25)),
                (34 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.04, r.uniform(-25, 25)),
                (-100 + r.uniform(-12, 10), L * r.uniform(1.3, 1.9), 0.12, r.uniform(-15, 15)),
                (98 + r.uniform(-10, 12), L * r.uniform(1.3, 1.9), 0.12, r.uniform(-15, 15)),
                (180 + r.uniform(-25, 25), L, 0.2, 0),
                (r.uniform(-6, 6), L * 0.75, 0.08, r.uniform(-12, 12))]
        monte(c, x, z, H, rami, seme, pend=pend, denti=denti)
    # catena a sinistra (più vicina, scura)
    for i, (mx, my, d, lg) in enumerate([(-170, 300, 250, 1.6), (-60, 262, 236, 1.2), (40, 268, 232, 1.1), (150, 226, 228, 1.0), (222, 188, 242, 1.1),
                                         (272, 212, 230, 0.9), (332, 266, 236, 1.0), (384, 298, 244, 1.2), (300, 244, 262, 1.0), (100, 254, 250, 1.1),
                                         (60, 312, 205, 1.4), (190, 318, 200, 1.3), (300, 322, 205, 1.3)]):
        metti(mx, my, d, lg, 100 + i)
    # cime chiare e lontane al centro
    for i, (mx, my, d, lg) in enumerate([(455, 262, 420, 1.7), (525, 292, 430, 2.0), (622, 280, 440, 1.8), (692, 300, 430, 2.0), (772, 312, 420, 2.2)]):
        metti(mx, my, d, lg, 200 + i, denti=0.1, pend=1.0)
    # dietro l'arco (si vedono nell'apertura) e più a destra
    for i, (mx, my, d, lg) in enumerate([(1012, 296, 360, 1.8), (1092, 250, 350, 1.6), (1162, 228, 345, 1.5), (1242, 262, 350, 1.7), (1332, 285, 360, 1.9), (1452, 300, 380, 2.0)]):
        metti(mx, my, d, lg, 300 + i)
    # ai lati, lontanissimo: colline basse
    for yaw in (-100, -82, -64, 72, 90, 106):
        d = 420
        monte(c, d * math.sin(math.radians(yaw)), CAM[2] - d * math.cos(math.radians(yaw)), 14 + abs(yaw) * 0.08,
              [(-60, 60, 0.1, 10), (60, 60, 0.1, -10), (180, 50, 0.2, 0)], int(abs(yaw)), pend=0.7, denti=0.1)
    # dettaglio: canaloni e spuntoni proporzionali all'altezza
    k = np.clip(c.h / 30, 0, 1)
    cr = creste(c.rumore(60, 8, 4))
    cr2 = creste(c.rumore(14, 9, 3))
    c.h = c.h + (cr * 6.0 + cr2 * 2.6 - 3.6) * k + (c.rumore(140, 10, 3) - 0.5) * 2.0
    c.h = np.maximum(c.h, -1.0).astype(F)
    return c


def ds_tono_monti(mappe, yaw_px):
    """montagne in controluce come nella miniatura: i lati verso il sole bruni e caldi, gli altri malva scuri,
    un filo arancio sulle creste accese; pennellate lungo i pendii; foschia rosa in basso e con la distanza."""
    n, v = mappe['n'], mappe['v']
    d, h = mappe['d'], mappe['h']
    S = dir_mondo(DS_SOLE[0], DS_SOLE[1] + 6)
    perp = S[None, None] - (np.sum(S * v, -1, keepdims=True)) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.85 + np.array([0, 0.5, 0], F) + v * 0.05
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    nl = np.sum(n * L, -1)
    hh, ww = d.shape
    # pennellate: sui pendii a sinistra di una cresta in un verso, a destra nell'altro
    pa, pb = tratti(hh, ww, 55, 30, 2.5, 31), tratti(hh, ww, -55, 30, 2.5, 32)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = nl + pen * 0.25
    lato = ss(0.1, 0.32, nl)
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente * ss(0.25, 0.6, nl) * 2.0, 0, 1)
    vicino = ss(330, 245, d)
    ombra = mix(tinta(d, colore('#7d6574')), tinta(d, colore('#4e4157')), vicino)
    caldo = mix(tinta(d, colore('#a87c7a')), tinta(d, colore('#7e5a5c')), vicino)
    c = mix(ombra, caldo, lato)
    c = mix(c, tinta(d, colore('#e48d60')), bordo * (0.3 + 0.7 * vicino))
    c = mix(c, c * colore('#cdbce0') * 1.08, np.clip(n[..., 1], 0, 1) ** 2 * (1 - lato) * 0.3 * vicino)
    c = c * (1 + pen[..., None] * 0.12)
    orizz = ds_orizzonte(yaw_px)
    nebbia = 1 - np.exp(-((d - 150) / 700).clip(0) * 1.4)
    nebbia = np.clip(nebbia + ss(16, -1, h) * 0.6, 0, 1)
    c = mix(c, orizz, nebbia * 0.85)
    dy = np.abs(yaw_px - DS_SOLE[0])
    c = mix(c, colore('#ffcf9e'), np.exp(-(dy / 12) ** 2) * 0.3 * ss(0, 25, h) * (1 - vicino))
    return c


def deserto_lontano(W=2048):
    R, y0, y1 = 330, -6, 70
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    q = ds_quota_lontana()
    m = rilievo_su_arco(arco, q, 120, 560, K=900)
    c = ds_tono_monti(m, arco.TH)
    c = c * grana(arco.H, W, 21, 0.035)[..., None]
    return arco, c, m['alfa'], m


# L'arco di arenaria: su un piano a z = -80. Le sagome sono ricalcate dalla miniatura (pixel a 1280x560).
DS_ARCO_ESTERNO = [(676, 405), (684, 340), (690, 300), (698, 262), (708, 226), (714, 190), (712, 162), (703, 140), (699, 118), (706, 100),
                   (722, 92), (742, 88), (760, 74), (782, 64), (818, 64), (840, 72), (856, 86), (861, 101), (872, 112), (884, 116), (902, 110),
                   (921, 100), (937, 88), (953, 76), (976, 64), (1001, 51), (1031, 37), (1062, 24), (1102, 9), (1142, -2), (1202, -12), (1262, -14),
                   (1310, -6), (1352, 20), (1378, 70), (1392, 150), (1394, 240), (1386, 330), (1376, 420), (1300, 440), (700, 440)]
DS_ARCO_INTERNO = [(962, 470), (960, 380), (957, 330), (957, 292), (961, 252), (959, 216), (969, 186), (984, 158), (1002, 138), (1029, 125), (1064, 119),
                   (1095, 123), (1125, 139), (1154, 163), (1177, 193), (1191, 222), (1196, 250), (1204, 290), (1210, 340), (1220, 390), (1230, 470)]
DS_ARCO_GRADINO = [(646, 410), (650, 330), (660, 290), (676, 270), (700, 268), (712, 300), (708, 420)]       # lastra bassa a sinistra
DS_ARCO_ALZA = -40
DS_ARCO_PIANO = (-80.0, -2.4, 74.1, -8.0, 38.1)     # z, x0, x1, y0, y1 del piano dell'arco


def poligono_ss(punti, W, H, ss_=4):
    m = np.zeros((H * ss_, W * ss_), np.uint8)
    p = np.round(np.asarray(punti) * ss_).astype(np.int32)
    cv2.fillPoly(m, [p], 255, lineType=cv2.LINE_AA)
    return m


def deserto_arco(W=2048, H=1024):
    piano = Piano(-80, 0, 0, 0, 0, W, H)
    conv = lambda pts: np.array([piano.da_schermo(*mini(mx, my, DS_ARCO_ALZA)) for mx, my in pts])
    est, inn, gra = conv(DS_ARCO_ESTERNO), conv(DS_ARCO_INTERNO), conv(DS_ARCO_GRADINO)
    z, x0, x1, y0, y1 = DS_ARCO_PIANO                     # (stessi numeri in js/arene_voidrise2.js)
    piano = Piano(z, x0, x1, y0, y1, W, H)
    print(f'  arco: piano z=-80, x {x0:.1f}…{x1:.1f}, y {y0:.1f}…{y1:.1f} ({(x1 - x0) / W * 100:.1f} cm/pixel)')
    S = 4
    topx = lambda P: np.stack(piano.px(P[:, 0], P[:, 1]), -1)
    ME = poligono_ss(topx(est), W, H, S)
    MI = poligono_ss(topx(inn), W, H, S)
    MG = poligono_ss(topx(gra), W, H, S)
    m4 = np.clip(ME.astype(F) - MI.astype(F) + MG.astype(F), 0, 255) / 255
    # bordo da roccia: soglia mossa dal rumore (tacche e spuntoni), poi giù a 1x
    Hs, Ws = m4.shape
    rr = rumore(Hs, Ws, 24 * S, 5, 4) - 0.5
    m4 = sfoca(m4, 2.5 * S)
    m4 = ss(0.5 + rr * 0.55 - 0.04, 0.5 + rr * 0.55 + 0.04, m4)
    maschera = cv2.resize(m4.astype(F), (W, H), interpolation=cv2.INTER_AREA)
    piena = (maschera > 0.5).astype(np.uint8)
    # Piani grandi e semplici come nella miniatura: il corpo scuro in controluce, più chiaro in alto a sinistra,
    # poche crepe verticali (linea scura col filo acceso a sinistra), filo arancio sui bordi verso il sole.
    dist = cv2.distanceTransform(piena, cv2.DIST_L2, 5).astype(F)
    Xw, Yw = piano.X, piano.Y
    cmx = W / (x1 - x0)                                   # pixel per metro
    rng = np.random.default_rng(12)
    # luce di volume dai bordi: la normale della sagoma (sfocata larga) guardata dal sole a sinistra
    def lato_sole(sigma, verso=(-1.0, -0.35)):
        m = sfoca(maschera, sigma)
        gy, gx = np.gradient(m)
        n = np.sqrt(gx * gx + gy * gy) + 1e-6
        return np.clip(-(gx * verso[0] + gy * verso[1]) / n, 0, 1) * ss(0.02, 0.2, n * sigma * 2.5)
    vol_largo = lato_sole(3.0 * cmx) * maschera
    vol_stretto = lato_sole(0.6 * cmx) * maschera
    # crepe verticali sul pilastro e sulla gamba destra; sulla campata linee che seguono la curva dell'arco
    crepa = np.zeros((H, W), F)
    filo_crepa = np.zeros((H, W), F)
    xs_crepe = [x0 + 6.5, x0 + 10.8, x0 + 15.2, x0 + 19.9, x0 + 24.6, x1 - 17.5, x1 - 12.8, x1 - 8.1]
    for i, xc in enumerate(xs_crepe):
        r2 = np.random.default_rng(100 + i)
        ya, yb = r2.uniform(-5, 4), r2.uniform(12, 34)
        n1 = rumore(H, W, 120, 200 + i, 3, cella_y=60) - 0.5
        dx = Xw - (xc + n1 * 1.4 + np.sin(Yw * 0.21 + i) * 0.25)
        lungo = ss(ya - 2, ya + 1, Yw) * ss(yb + 2, yb - 3, Yw)
        w = 0.1 + 0.12 * r2.random()
        crepa = np.maximum(crepa, ss(w * 2.0, w * 0.5, np.abs(dx)) * lungo)
        filo_crepa = np.maximum(filo_crepa, ss(-w * 4.0, -w * 1.5, dx) * ss(-w * 0.5, -w * 1.4, dx) * lungo)
    dist_m = dist / cmx
    span = ss(x0 + 22, x0 + 30, Xw) * ss(x1 - 14, x1 - 20, Xw) * ss(12, 16, Yw)
    for k, dd in enumerate((1.6, 3.8, 6.3)):
        nn = (rumore(H, W, 160, 300 + k, 3) - 0.5) * 0.8
        dl = dist_m - dd - nn
        crepa = np.maximum(crepa, ss(0.22, 0.06, np.abs(dl)) * span * 0.8)
        filo_crepa = np.maximum(filo_crepa, ss(-0.55, -0.22, dl) * ss(-0.05, -0.2, dl) * span * 0.7)
    pen = sfoca(tratti(H, W, 90, 90, 6, 41), 1.2)
    pen2 = sfoca(tratti(H, W, 25, 110, 7, 42), 1.5)
    macchie = rumore(H, W, 160, 10, 4)
    # piani: lastre larghe con toni appena diversi
    u = Xw / 5.5 + (rumore(H, W, 400, 6, 3) - 0.5) * 1.2
    lastra = np.floor(u)
    tono_lastra = (np.sin(lastra * 12.9898) * 43758.5453) % 1.0
    base = mix(tinta(dist, colore('#3f3039')), tinta(dist, colore('#57404a')), tono_lastra * 0.6 + macchie * 0.4)
    # più chiaro e più rosso in alto a sinistra, più scuro e viola in basso a destra
    alto_sx = np.clip((Yw - y0) / (y1 - y0) * 0.7 + (x1 - Xw) / (x1 - x0) * 0.5 - 0.3, 0, 1)
    base = mix(base, base * colore('#e0a8a0') * 1.35, alto_sx * 0.55)
    c = base * (1 + pen[..., None] * 0.1 + pen2[..., None] * 0.05)
    # strati appena accennati
    onde = Yw + (rumore(H, W, 220, 8, 3) - 0.5) * 2.5
    c = c * (1 - 0.06 * ss(0.0, 0.08, (onde / 3.1) % 1.0)[..., None] * ss(0.92, 0.85, (onde / 3.1) % 1.0)[..., None])
    c = mix(c, tinta(dist, colore('#8a5648')), vol_largo * 0.55)
    c = mix(c, tinta(dist, colore('#c46a46')), vol_stretto * 0.7)
    c = mix(c, tinta(dist, colore('#2e222b')), crepa * 0.7)
    c = mix(c, tinta(dist, colore('#b86a4c')), filo_crepa * 0.65)
    rim = bordi_luce(maschera, (-1.0, -0.35), largo=2.5, morbido=1.0)
    c = mix(c, tinta(dist, colore('#ffad72')), rim)
    # foschia: un velo per la distanza, più forte in basso (la base sparisce nella foschia della sabbia)
    orizz = ds_orizzonte(np.degrees(np.arctan2(piano.X, CAM[2] - (-80))))
    nebbia = 0.12 + 0.55 * ss(10, -4, Yw)
    c = mix(c, orizz * 0.95, nebbia)
    c = c * sfoca(grana(H, W, 43, 0.03), 1.2)[..., None]
    alfa = maschera * ss(-8, -3, Yw)
    return piano, c, alfa


# ---------------------------------------------------------------------------------------------
# Terreno: quota (esportata come texture a 16 bit: rosso = byte alto, verde = byte basso) e colore dipinto con la
# luce del tramonto già dentro; nel gioco la stessa quota muove i vertici e la foschia la fa lo shader.
# ---------------------------------------------------------------------------------------------
SUOLO_H = (-4.0, 28.0)          # quote codificabili


def salva_quota(nome, h, intervallo=None):
    lo, hi = intervallo or SUOLO_H
    v = np.clip((h - lo) / (hi - lo), 0, 1)
    q = np.round(v * 65535).astype(np.uint32)
    rgb = np.stack([(q >> 8) & 255, q & 255, np.zeros_like(q)], -1).astype(np.uint8)
    p = os.path.join(QUI, nome)
    Image.fromarray(rgb, 'RGB').save(p, 'WEBP', lossless=True, quality=100, method=6)
    print(f'  {nome}: {h.shape[1]}x{h.shape[0]} {os.path.getsize(p) / 1024:.0f} KB (quota {h.min():.1f}…{h.max():.1f} m)')


class Suolo:
    """griglia del terreno: x0..x1, z0 (lontano)..z1 (vicino); riga 0 = z0 (lontano), come la texture vista dall'alto."""

    def __init__(self, x0, x1, z0, z1, n):
        self.x0, self.x1, self.z0, self.z1, self.n = x0, x1, z0, z1, n
        self.X, self.Z = np.meshgrid(np.linspace(x0, x1, n).astype(F), np.linspace(z0, z1, n).astype(F))


DS_SUOLO = (-130.0, 130.0, -210.0, 40.0)


def ds_quota(X, Z):
    """dune: piana di lotta piatta; dietro creste parallele all'orizzonte che crescono con la distanza; a sinistra la
    grande duna in ombra; a destra la sabbia sale verso l'arco e ne copre i piedi."""
    r = lambda s, f: rumore_xy(X, Z, s, f)
    ax = np.abs(X)
    dietro = ss(-11, -30, Z)
    lati = ss(22, 46, ax) * (0.35 + 0.65 * ss(14, -8, Z))
    m = np.maximum(dietro, lati)
    u = -Z * 0.024 + 0.5 * np.sin(X * 0.017 + 0.6) + 0.22 * np.sin(X * 0.041 + 2.2) + 0.06 * np.sin(X * 0.11 - Z * 0.03)
    k = np.floor(u)
    f = u - k
    prof = np.where(f < 0.3, (f / 0.3) ** 0.75, ((1 - f) / 0.7) ** 1.8)
    inv = 0.25 + 0.75 * ss(0.3, 0.62, r(90, 1))
    alt = (1.5 + 2.6 * ss(-16, -90, Z)) * (1 - 0.85 * ss(-120, -190, Z))
    y = m * (prof * inv * alt + (r(30, 2) - 0.5) * 0.9)
    # la grande duna a mezzaluna a sinistra
    px, pz = X + 15, Z + 10
    s = px * -0.86 + pz * -0.5
    d = px * -0.5 + pz * 0.86 + 0.0032 * s * s
    Hd = 6.0 * np.clip(np.sin(np.pi * np.clip(s / 85, 0, 1)), 0, 1) ** 0.6
    p = np.where(d > 0, np.clip(1 - d / 7.5, 0, 1) ** 1.2, np.clip(1 + d / 28, 0, 1) ** 1.5)
    y = np.maximum(y, Hd * p)
    # a destra la sabbia sale verso l'arco e un monticello ne copre i piedi
    y = y + 1.2 * ss(10, 40, X) * ss(-20, -55, Z) * (1 - ss(-95, -130, Z))
    y = y + 1.8 * np.exp(-((X - 30) / 30) ** 2 - ((Z + 72) / 11) ** 2) + 1.4 * np.exp(-((X - 8) / 12) ** 2 - ((Z + 74) / 8) ** 2)
    # piana di lotta perfettamente piatta
    y = y + 2.2 * np.exp(-((X - 34) / 16) ** 2 - ((Z + 44) / 9) ** 2) + 1.6 * np.exp(-((X + 20) / 14) ** 2 - ((Z + 58) / 10) ** 2)
    y = y + 3.2 * ss(14, 60, X) * np.exp(-((Z + 40) / 16) ** 2)
    y = y + 2.0 * np.exp(-((X - 60) / 18) ** 2 - ((Z + 66) / 10) ** 2)
    piatto = ss(18, 13, ax) * ss(-15, -9, Z) * ss(26, 18, Z)
    return (y * (1 - piatto)).astype(F)


_RUM_XY = {}


def rumore_xy(X, Z, scala_m, seme):
    """rumore liscio nel mondo (x, z) letto da una griglia 1024² che copre ±400 m."""
    key = (scala_m, seme)
    if key not in _RUM_XY:
        _RUM_XY[key] = rumore(1024, 1024, scala_m / 800 * 1024, 500 + seme, 4)
    g = _RUM_XY[key]
    mx = ((X + 400) / 800 * 1023).astype(F)
    mz = ((Z + 400) / 800 * 1023).astype(F)
    return cv2.remap(g, mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def ds_tono_suolo(X, Z, Hh, N):
    """colore della sabbia col tramonto in controluce: piano color pesca medio, i fianchi verso la camera in ombra
    malva, i dorsi verso il sole accesi; l'ombra di una duna fuori campo in basso a sinistra; sassi e strisce di vento."""
    S = dir_mondo(DS_SOLE[0], DS_SOLE[1])
    xs = (Z - CAM[2]) * -math.tan(math.radians(-DS_SOLE[0]))          # x del sole a quella profondità
    lato = -np.tanh((X - xs) / 25.0)                                    # a destra del sole la luce viene da sinistra
    L = S[None, None] + np.array([0, 0.6, 0], F) + np.stack([lato * 0.55, 0 * lato, 0 * lato], -1)
    L = L / np.linalg.norm(L, axis=-1, keepdims=True)
    nl = np.sum(N * L, -1)
    r = lambda s, f: rumore_xy(X, Z, s, f)
    luce_ = ss(0.2, 0.75, nl + (r(6, 7) - 0.5) * 0.1)
    ombra = mix(tinta(X, colore('#5f4659')), tinta(X, colore('#7a5566')), r(40, 3))
    medio = mix(tinta(X, colore('#c07563')), tinta(X, colore('#cf8469')), r(25, 4))
    chiaro = mix(tinta(X, colore('#ec9670')), tinta(X, colore('#f3a87c')), r(30, 5))
    c = mix(ombra, medio, ss(0.0, 0.55, luce_))
    c = mix(c, chiaro, ss(0.6, 1.0, luce_))
    # macchie larghe: zone di sabbia più scura e più chiara
    c = c * (1 + (r(45, 9) - 0.5)[..., None] * 0.22)
    # verso l'orizzonte e verso il sole la sabbia si scalda e schiarisce
    yaw = np.degrees(np.arctan2(X, -(Z - CAM[2])))
    dist = np.hypot(X, Z - CAM[2])
    c = mix(c, c * colore('#ffd2b0') * 1.18, np.exp(-((yaw - DS_SOLE[0]) / 30) ** 2) * ss(20, 110, dist) * 0.5)
    # strisce lunghe del vento
    st = ss(0.55, 0.8, r(10, 12)) * ss(0.3, 0.7, r(60, 13))
    c = mix(c, c * colore('#ffe0c8') * 1.12, st * 0.35)
    inc = np.sin(Z * 2.1 + np.sin(X * 0.21) * 2.0 + r(12, 6) * 6.0)
    c = c * (1 + 0.03 * inc[..., None] * ss(0.3, 0.8, luce_)[..., None])
    # sassi mezzo sepolti: puntini scuri col bordo acceso, più fitti lontano dalla piana
    sp = ss(0.9, 0.93, r(1.2, 14)) * ss(14, 26, np.abs(X) + np.maximum(-Z - 12, 0) * 2)
    c = mix(c, tinta(X, colore('#4d3946')), sp * 0.8)
    return c


def deserto_suolo(N=1024):
    s = Suolo(*DS_SUOLO, N)
    Hh = ds_quota(s.X, s.Z)
    e = (s.x1 - s.x0) / (N - 1)
    gz, gx = np.gradient(Hh, e)
    n = np.stack([-gx, np.ones_like(Hh), -gz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    c = ds_tono_suolo(s.X, s.Z, Hh, n)
    c = c * grana(N, N, 61, 0.03)[..., None]
    q = cv2.resize(Hh, (512, 512), interpolation=cv2.INTER_AREA)
    return s, c, q, Hh


def deserto_sabbia(N=1024):
    """tessera ripetibile (9 m) delle increspature della sabbia: moltiplicatore lineare attorno a 0.5 (0.5 = 1)."""
    Y, X = np.mgrid[0:N, 0:N].astype(F)
    u = X / N * 2 * np.pi
    w = rumore(N, N, N / 4, 71, 3, ripeti=True)
    w2 = rumore(N, N, N / 8, 72, 3, ripeti=True)
    fase = Y / N * 2 * np.pi * 9 + np.sin(u * 2 + w * 6) * 1.6 + w2 * 4.0
    onda = np.sin(fase)
    cresta = ss(0.6, 0.98, onda)
    incavo = ss(-0.2, -0.9, np.cos(fase + 0.5))
    rotte = ss(0.3, 0.75, rumore(N, N, N / 6, 73, 3, ripeti=True)) * ss(0.2, 0.6, rumore(N, N, N / 2, 76, 2, ripeti=True))
    m = np.ones((N, N, 3), F)
    m = mix(m, m * colore('#c8b4d0') * 0.9, incavo * 0.45 * rotte)
    m = mix(m, m * colore('#fff0e0') * 1.1, cresta * 0.45 * rotte)
    g = rumore(N, N, 2, 74, 2, ripeti=True) - 0.5
    m = m * (1 + g[..., None] * 0.06)
    sassi = ss(0.88, 0.92, rumore(N, N, 4, 75, 2, ripeti=True))
    m = mix(m, m * colore('#8e6c80') * 0.85, sassi * 0.5)
    return np.clip(m * 0.5, 0, 1)


def anteprima_deserto(dir_out):
    cielo = deserto_cielo()
    nuv_rgb, nuv_a = deserto_nuvole()
    nuv = np.concatenate([nuv_rgb, nuv_a[..., None]], -1).astype(F)
    arco, lon, lon_a, _ = deserto_lontano()
    piano, arc, arc_a = deserto_arco()
    livelli = [(arco, np.concatenate([lon, lon_a[..., None]], -1)), (piano, np.concatenate([arc, arc_a[..., None]], -1))]
    def cielo_fn(d):
        return campiona_cielo(cielo.astype(F), nuv, d)
    s, suolo_c, _, Hh = deserto_suolo()
    def suolo_fn(x, z, t, d):
        yaw, el = yaw_el(d)
        mx = ((x - s.x0) / (s.x1 - s.x0) * (s.n - 1)).astype(F)
        mz = ((z - s.z0) / (s.z1 - s.z0) * (s.n - 1)).astype(F)
        base = cv2.remap(suolo_c.astype(F), mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        nebbia = 1 - np.exp(-np.maximum(t - 25, 0) / 180)
        return mix(base, ds_orizzonte(yaw), nebbia)
    componi_anteprima('deserto', livelli, cielo_fn, suolo_fn, dir_out, MINI.format('deserto'))


def genera_deserto(dir_ant=None):
    print('deserto')
    cielo = deserto_cielo()
    salva('deserto_cielo.webp', cielo, qualita=94)
    nrgb, na = cuci_x(*deserto_nuvole())
    salva('deserto_nuvole.webp', nrgb, na, qualita=94)
    arco, lon, lon_a, _ = deserto_lontano()
    salva('deserto_lontano.webp', lon, lon_a, qualita=94)
    print(f'    arco R={arco.R} y {arco.y0}…{arco.y1}')
    piano, arc, arc_a = deserto_arco()
    salva('deserto_arco.webp', arc, arc_a, qualita=94)
    s, suolo_c, q, _ = deserto_suolo()
    salva('deserto_suolo.webp', suolo_c, qualita=94)
    salva_quota('deserto_quota.webp', q)
    salva('deserto_sabbia.webp', deserto_sabbia(), qualita=94)
    if dir_ant:
        anteprima_deserto(dir_ant)


# =============================================================================================
# FORESTA — «Radura dei Giganti»: bosco scuro grigio-blu, alberi enormi che fanno da cornice, tronchi nella nebbia,
# il sole caldo dietro gli alberi al centro che passa tra le foglie.
# =============================================================================================
FO_SOLE = (4.0, 7.0)      # yaw, el del bagliore


def fo_cielo(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    c = rampa(el, [(-12, '#4a525b'), (0, '#56606a'), (6, '#4d5660'), (14, '#3b424a'), (26, '#2c3238'), (50, '#1f2428'), (78, '#181c20')])
    dy = (yaw - FO_SOLE[0] + 180) % 360 - 180
    de = el - FO_SOLE[1]
    largo = np.exp(-(dy / 34) ** 2 - (de / 16) ** 2)
    medio = np.exp(-(dy / 12) ** 2 - (de / 8) ** 2)
    cuore = np.exp(-(dy / 4.5) ** 2 - (de / 4) ** 2)
    c = mix(c, colore('#8a7f78'), largo * 0.6)
    c = mix(c, colore('#d9a77a'), medio * 0.75)
    c = mix(c, colore('#fbe0b8'), cuore * 0.9)
    return c


def foresta_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = fo_cielo(Y, E)
    v = rumore(H, W, 64, 31, ottave=3, ripeti=True)
    return np.clip(c * (1 + (v - 0.5)[..., None] * 0.05), 0, 1)


def tronco(tela, th, yb, yt, w0, w1, piega=0.0, svasa=0.6, seme=0):
    """tronco su una TelaArco: maschera AA, coordinata trasversale nx (-1…1) e t (0 alla base, 1 in cima).
    w0, w1: mezza larghezza in gradi alla base e in cima; piega: spostamento in gradi della cima."""
    K, Ky = tela.K, tela.Ky
    x0, _ = tela.px(th - max(w0 * (1 + svasa), w1) - abs(piega) - 1, 0)
    x1, _ = tela.px(th + max(w0 * (1 + svasa), w1) + abs(piega) + 1, 0)
    _, ya = tela.px(0, yt + 1)
    _, yb_ = tela.px(0, yb - 1)
    x0, x1 = max(0, int(x0)), min(tela.W, int(x1) + 1)
    ya, yb_ = max(0, int(ya)), min(tela.H, int(yb_) + 1)
    TH, Y = tela.TH[ya:yb_, x0:x1], tela.Y[ya:yb_, x0:x1]
    t = np.clip((Y - yb) / (yt - yb), 0, 1)
    r = np.random.default_rng(seme)
    ond = (np.sin(t * 7.0 + r.uniform(0, 6)) * 0.04 + np.sin(t * 17 + r.uniform(0, 6)) * 0.015) * (w0 + w1)
    cx = th + piega * t ** 1.5 + ond
    w = (w0 * (1 - t) + w1 * t) * (1 + svasa * np.exp(-t * 14) + 0.05 * np.sin(t * 40 + seme))
    d = (TH - cx) / np.maximum(w, 1e-4)
    m = np.clip((w - np.abs(TH - cx)) * K + 0.5, 0, 1) * (Y >= yb - 0.5) * (Y <= yt + 0.5)
    return (slice(ya, yb_), slice(x0, x1)), m.astype(F), np.clip(d, -1, 1).astype(F), t.astype(F)


def ramo(maschera, tela, punti, w0, w1, seme=0):
    """ramo: spezzata [(θ, y)] disegnata con spessore che va da w0 a w1 (gradi), sommata alla maschera (4x).
    Lungo il ramo la linea ondeggia un poco (rami storti) e lo spessore cala in fretta dopo l'attacco."""
    S = 4
    r = np.random.default_rng(seme)
    f1, f2 = r.uniform(0, 6.3), r.uniform(0, 6.3)
    n = len(punti)
    pts = []
    for i, (th, y) in enumerate(punti):
        t = i / max(1, n - 1)
        y = y + (math.sin(t * 9.0 + f1) * 0.35 + math.sin(t * 23.0 + f2) * 0.12) * math.sin(t * math.pi)
        pts.append(tela.px(th, y))
    for i in range(n - 1):
        t = i / max(1, n - 2)
        w = (w1 + (w0 - w1) * (1 - t) ** 1.8) * tela.K
        a = (int(pts[i][0] * S), int(pts[i][1] * S))
        b = (int(pts[i + 1][0] * S), int(pts[i + 1][1] * S))
        cv2.line(maschera, a, b, 255, max(1, int(w * 2 * S)), lineType=cv2.LINE_AA)


def curva_pt(punti, n=24):
    P = np.asarray(punti, float)
    t = np.linspace(0, 1, len(P))
    tt = np.linspace(0, 1, n)
    # Catmull-Rom semplice: interpolazione cubica a tratti
    out = []
    for k in range(n):
        u = tt[k] * (len(P) - 1)
        i = min(len(P) - 2, int(u))
        f = u - i
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f ** 3))
    return [tuple(p) for p in out]


def chioma(tela, centri, seme, frangia=0.5):
    """chiome: unione di macchie di foglie [(θ, y, rθ (gradi), ry (m))] con il bordo frastagliato. Torna la maschera."""
    m = np.full((tela.H, tela.W), -4.0, F)
    for (th, y, rt, ry) in centri:
        dx = (tela.TH - th) / rt
        dy = (tela.Y - y) / ry
        m = np.maximum(m, 1 - (dx * dx + dy * dy))
    n = rumore(tela.H, tela.W, 14, seme, 4) - 0.5
    n2 = rumore(tela.H, tela.W, 5, seme + 1, 3) - 0.5
    return ss(-0.02, 0.06, m + n * frangia * 0.6 + n2 * frangia * 0.35)


def volta(tela, base, seme, buchi=0.5, ampiezza=2.5, scala=10):
    """volta di foglie: tutto sopra la quota base(θ) (frastagliata dal rumore), con buchi da cui passa la luce.
    Torna (maschera, bordo dei buchi)."""
    n = rumore(tela.H, tela.W, scala * tela.K, seme, 5) - 0.5
    n2 = rumore(tela.H, tela.W, scala * tela.K * 0.3, seme + 1, 4) - 0.5
    y0 = base(tela.TH)
    m = ss(-0.6, 0.6, (tela.Y - y0) / ampiezza + n * 2.2 + n2 * 1.2)
    glow = np.exp(-((tela.TH - FO_SOLE[0]) / 20) ** 2)
    h = rumore(tela.H, tela.W, scala * tela.K * 0.5, seme + 2, 4)
    soglia = 0.62 - buchi * (0.12 + 0.2 * glow)
    buco = ss(soglia, soglia + 0.04, h) * ss(0.2, 0.8, m)
    m = np.clip(m - buco, 0, 1)
    return m.astype(F), buco.astype(F)


def fo_luce_tronco(nx, lato_sole, forte=1.0):
    """controluce su un tronco cilindrico: il bordo verso il bagliore acceso, l'altro con un filo freddo."""
    caldo = ss(0.45, 0.95, nx * lato_sole) * forte
    freddo = ss(0.7, 0.98, -nx * lato_sole) * 0.5
    return caldo, freddo


def foresta_livello(R, y0, y1, W, seme, alberi, rami_, chiome, toni, nebbia_base=(0, 8), nebbia_forza=0.6, bagliore=0.5, volta_=None, buchi_luce=0.0):
    """un piano della foresta: tronchi (con controluce verso il bagliore), rami, chiome, nebbia alla base."""
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    tela = TelaArco(arco)
    rgb = np.zeros((tela.H, tela.W, 3), F)
    alfa = np.zeros((tela.H, tela.W), F)
    corteccia = tratti(tela.H, tela.W, 90, 60, 2.5, seme + 3)
    macchie = rumore(tela.H, tela.W, 30, seme + 4, 3)
    for i, (th, yb, yt, w0, w1, piega, svasa) in enumerate(alberi):
        sl, m, nx, t = tronco(tela, th, yb, yt, w0, w1, piega, svasa, seme + 10 + i)
        lato = 1.0 if th < FO_SOLE[0] else -1.0
        vicino_sole = math.exp(-((th - FO_SOLE[0]) / 22) ** 2)
        caldo, freddo = fo_luce_tronco(nx, lato, toni.get('forza_bordo', 1.0))
        c = tinta(m, toni['tronco']) * (1 + corteccia[sl][..., None] * 0.35 + (macchie[sl][..., None] - 0.5) * 0.2)
        c = c * (0.82 + 0.18 * np.sqrt(np.clip(1 - nx * nx, 0, 1)))[..., None]
        c = mix(c, tinta(m, toni['bordo']), caldo * (0.35 + 0.65 * vicino_sole))
        c = mix(c, tinta(m, toni['freddo']), freddo * 0.6)
        # più in alto i tronchi spariscono nella foschia
        c = mix(c, tinta(m, toni['nebbia_alta']), ss(0.35, 1.0, t)[..., None][..., 0] * toni.get('sbiadisce', 0.3))
        a_old = alfa[sl]
        rgb[sl] = rgb[sl] * (1 - m[..., None]) + c * m[..., None]
        alfa[sl] = np.maximum(a_old, m)
    # rami (maschera a 4x)
    if rami_:
        S = 4
        mr = np.zeros((tela.H * S, tela.W * S), np.uint8)
        for k, (punti, w0, w1) in enumerate(rami_):
            ramo(mr, tela, curva_pt(punti, 28), w0, w1, seme + 900 + k)
        mr = cv2.resize(mr.astype(F) / 255, (tela.W, tela.H), interpolation=cv2.INTER_AREA)
        gy, gx = np.gradient(sfoca(mr, 1.5))
        sopra = np.clip(gy * 6, 0, 1)                                       # bordo in alto acceso
        c = tinta(mr, toni['ramo']) * (1 + corteccia[..., None] * 0.25)
        c = mix(c, tinta(mr, toni['bordo']), sopra * 0.6 * toni.get('luce_rami', 1.0))
        rgb = rgb * (1 - mr[..., None]) + c * mr[..., None]
        alfa = np.maximum(alfa, mr)
    # chiome
    if chiome:
        mc = chioma(tela, chiome, seme + 50, toni.get('frangia', 0.5))
        dist_sole = np.exp(-((tela.TH - FO_SOLE[0]) / 14) ** 2)
        gy, gx = np.gradient(sfoca(mc, 2.0))
        verso = np.clip(-(gx * np.sign(FO_SOLE[0] - tela.TH) * 1.0 + gy * -0.3) * 8, 0, 1)
        foglie = rumore(tela.H, tela.W, 6, seme + 60, 3)
        c = tinta(mc, toni['chioma']) * (0.85 + 0.3 * foglie[..., None])
        c = mix(c, tinta(mc, toni['foglie_luce']), ss(0.82, 0.95, foglie) * ss(0.5, 0.05, mc + 0.4) * toni.get('foglie', 0.4))
        c = mix(c, tinta(mc, toni['bordo']), verso * (0.08 + 0.7 * dist_sole) * toni.get('luce_chioma', 0.8) * 0.6)
        rgb = rgb * (1 - mc[..., None]) + c * mc[..., None]
        alfa = np.maximum(alfa, mc)
    # volta di foglie in alto, coi buchi da cui passa la luce (bordi dei buchi accesi vicino al bagliore)
    if volta_:
        mv, buco = volta(tela, *volta_)
        glow = np.exp(-((tela.TH - FO_SOLE[0]) / 13) ** 2)
        gy, gx = np.gradient(sfoca(mv, 1.5))
        bordo_basso = np.clip(-gy * 4, 0, 1)
        vicino_buco = sfoca(buco, 2.0)
        foglie = rumore(tela.H, tela.W, 5, seme + 80, 3)
        c = tinta(mv, toni['chioma']) * (0.85 + 0.3 * foglie[..., None])
        c = mix(c, tinta(mv, toni['bordo']), np.clip(vicino_buco * 1.6, 0, 1) * glow * 0.6)
        c = mix(c, tinta(mv, toni['bordo']), bordo_basso * (0.08 + 0.6 * glow) * 0.5)
        c = mix(c, tinta(mv, toni['foglie_luce']), ss(0.8, 0.92, foglie) * mv * (1 - glow) * 0.4)
        rgb = rgb * (1 - mv[..., None]) + c * mv[..., None]
        alfa = np.maximum(alfa, mv)
        if buchi_luce > 0:
            luce_b = np.clip(buco * glow * 1.4, 0, 1) * buchi_luce
            calda = mix(tinta(mv, colore('#f6cc98')), tinta(mv, colore('#fff0d0')), ss(0.2, 0.8, rumore(tela.H, tela.W, 3, seme + 85, 2)))
            rgb = rgb * (1 - luce_b[..., None]) + calda * luce_b[..., None]
            alfa = np.maximum(alfa, luce_b)
    # nebbia alla base (si mescola col colore della nebbia; resta opaca dove ci sono tronchi)
    nb = ss(nebbia_base[1], nebbia_base[0], tela.Y) * nebbia_forza
    glow = np.exp(-((tela.TH - FO_SOLE[0]) / 30) ** 2)
    neb_c = mix(tinta(nb, toni['nebbia']), tinta(nb, toni['nebbia_calda']), glow * bagliore)
    rgb = mix(rgb, neb_c, nb * alfa)
    rgb = rgb * grana(tela.H, tela.W, seme + 70, 0.03)[..., None]
    out = tela.al_livello(np.concatenate([rgb, alfa[..., None]], -1))
    return arco, out[..., :3], out[..., 3]


def grappoli(rng, punti, n_per, raggio_t, raggio_y, sparsi=1.0):
    """grappoli di foglie lungo una spezzata [(θ, y)]: tanti ciuffi piccoli invece di poche palle."""
    out = []
    P = curva_pt(punti, 30)
    for i in range(len(P)):
        if rng.random() > 0.55:
            continue
        th, y = P[i]
        for _ in range(n_per):
            out.append((th + rng.normal(0, raggio_t * sparsi), y + rng.normal(0, raggio_y * sparsi) + raggio_y * 0.4,
                        raggio_t * rng.uniform(0.5, 1.2), raggio_y * rng.uniform(0.5, 1.1)))
    return out


def foresta_lontano(W=2048):
    rng = np.random.default_rng(401)
    alberi = []
    for th in np.arange(-108, 110, 4.4):
        th = th + rng.uniform(-1.6, 1.6)
        alberi.append((th, -6, 60, rng.uniform(0.45, 0.85), rng.uniform(0.3, 0.55), rng.uniform(-1.5, 1.5), 0.4))
    chiome = []
    for th in np.arange(-110, 112, 3.0):
        if abs(th - FO_SOLE[0]) < 9 and rng.random() < 0.7:
            continue
        chiome.append((th + rng.uniform(-2, 2), rng.uniform(40, 56), rng.uniform(2.5, 5), rng.uniform(3, 7)))
    toni = dict(tronco=colore('#5a636e'), bordo=colore('#c2aa8e'), freddo=colore('#7a8696'), nebbia_alta=colore('#6a7480'), sbiadisce=0.45,
                ramo=colore('#4e5862'), chioma=colore('#434b55'), foglie_luce=colore('#7a8490'), nebbia=colore('#66707b'), nebbia_calda=colore('#cdb497'),
                luce_chioma=0.7, foglie=0.3, frangia=0.7)
    chiome = []
    base = lambda th: 27 + 4 * np.sin(th * 0.09) + 3 * np.sin(th * 0.23 + 1) + 6 * np.exp(-((th - FO_SOLE[0]) / 12) ** 2)
    return foresta_livello(150, -6, 60, W, 410, alberi, [], chiome, toni, nebbia_base=(-2, 24), nebbia_forza=0.7, bagliore=0.9,
                           volta_=(base, 411, 0.55, 3.5, 6), buchi_luce=0.9)


def foresta_medio(W=2048):
    rng = np.random.default_rng(402)
    alberi = [(-14, -5, 34, 2.0, 1.5, 0.8, 0.7), (-7.5, -5, 34, 1.5, 1.1, -0.5, 0.6), (3.5, -5, 34, 1.1, 0.8, 0.3, 0.5), (9.5, -5, 34, 2.1, 1.6, -0.8, 0.7),
              (15.5, -5, 34, 1.4, 1.0, 0.5, 0.6), (-24, -5, 34, 2.4, 1.7, 1.0, 0.8), (-38, -5, 34, 2.2, 1.6, -0.6, 0.7), (-52, -5, 34, 2.6, 1.8, 0.5, 0.8),
              (27, -5, 34, 2.3, 1.6, 0.6, 0.8), (40, -5, 34, 2.0, 1.4, -0.9, 0.7), (56, -5, 34, 2.6, 1.8, 0.4, 0.8), (-72, -5, 34, 2.8, 2.0, 0, 0.8),
              (74, -5, 34, 2.8, 2.0, 0, 0.8), (-96, -5, 34, 2.8, 2.0, 0, 0.8), (96, -5, 34, 2.8, 2.0, 0, 0.8)]
    rami_, chiome = [], []
    for th, yb, yt, w0, w1, pg, sv in alberi:
        for k in range(3):
            y = rng.uniform(11, 20)
            verso = 1 if rng.random() < 0.5 else -1
            L = rng.uniform(4, 9)
            pts = [(th + pg * 0.5, y), (th + verso * L * 0.45, y + rng.uniform(1.5, 3)), (th + verso * L, y + rng.uniform(3, 6))]
            rami_.append((pts, w0 * 0.3, w0 * 0.08))
            chiome += grappoli(rng, pts[1:], 3, 1.4, 1.2)
        chiome += [(th + rng.uniform(-3, 3), rng.uniform(22, 32), rng.uniform(3, 6), rng.uniform(3, 6)) for _ in range(3)]
    toni = dict(tronco=colore('#363d44'), bordo=colore('#e8b27a'), freddo=colore('#5b6572'), nebbia_alta=colore('#454d56'), sbiadisce=0.3,
                ramo=colore('#30373d'), chioma=colore('#272d32'), foglie_luce=colore('#5e6873'), nebbia=colore('#59626c'), nebbia_calda=colore('#b39c80'),
                luce_chioma=1.0, foglie=0.35, frangia=0.75)
    chiome = [c for c in chiome if c[1] < 22]
    base = lambda th: 14.5 + 2.5 * np.sin(th * 0.12) + 2 * np.sin(th * 0.31 + 2) + 3.0 * np.exp(-((th - FO_SOLE[0]) / 10) ** 2)
    return foresta_livello(70, -5, 40, W, 420, alberi, rami_, chiome, toni, nebbia_base=(-1, 9), nebbia_forza=0.6, bagliore=0.8,
                           volta_=(base, 421, 0.75, 2.2, 5), buchi_luce=0.35)


def foresta_vicino(W=2048):
    """i giganti vicini che fanno da cornice: due tronchi enormi ai lati, i rami che si incurvano sopra la radura."""
    rng = np.random.default_rng(403)
    alberi = [(-29, -4, 22, 4.6, 3.0, 2.0, 1.0), (21.5, -4, 22, 4.0, 2.8, -1.8, 1.0), (-52, -4, 22, 5.0, 3.4, 0.5, 0.9), (46, -4, 22, 4.8, 3.2, -0.5, 0.9),
              (-82, -4, 22, 5.5, 3.6, 0, 0.8), (80, -4, 22, 5.5, 3.6, 0, 0.8)]
    rami_ = [
        ([(-28, 12.0), (-20, 13.0), (-11, 14.0), (-3, 14.6), (5, 15.6)], 1.6, 0.35),
        ([(-28.5, 7.5), (-22, 8.6), (-15, 10.0), (-9, 11.5), (-4, 13.0)], 1.2, 0.25),
        ([(-29, 16.5), (-20, 18.0), (-8, 19.0), (2, 20.0)], 1.4, 0.4),
        ([(21, 10.5), (14, 11.8), (7, 13.0), (1, 14.2), (-4, 15.8)], 1.4, 0.3),
        ([(21.5, 6.5), (16, 7.8), (11, 9.2), (7, 10.8)], 0.95, 0.2),
        ([(22, 15.5), (13, 17.0), (4, 18.5), (-3, 19.8)], 1.2, 0.35),
        ([(-16, 13.6), (-14, 15.5), (-13, 17.5)], 0.45, 0.12), ([(-6, 14.5), (-5, 16.5), (-4.5, 18)], 0.4, 0.1), ([(9, 12.6), (8, 14.6), (7.5, 16.5)], 0.42, 0.1),
        ([(-12, 10.6), (-10, 9.0), (-9.5, 7.6)], 0.35, 0.08), ([(11, 9.0), (9.5, 7.6), (9, 6.4)], 0.3, 0.08),
    ]
    chiome = []
    for pts, w0, w1 in rami_[:6]:
        chiome += grappoli(rng, pts[2:], 4, 1.5, 0.75)
    chiome += [(th, rng.uniform(17, 22), rng.uniform(4, 8), rng.uniform(2, 3.5)) for th in np.arange(-40, 34, 5)]
    chiome += [(-34, 19, 8, 4), (28, 18, 8, 4), (-56, 18, 10, 5), (50, 18, 10, 5)]
    toni = dict(tronco=colore('#191c20'), bordo=colore('#8a7058'), freddo=colore('#343b44'), nebbia_alta=colore('#1e2226'), sbiadisce=0.05, forza_bordo=0.55,
                ramo=colore('#1d2125'), chioma=colore('#1a1e22'), foglie_luce=colore('#8a939c'), nebbia=colore('#3c434b'), nebbia_calda=colore('#6b6258'),
                luce_rami=0.7, luce_chioma=0.8, foglie=0.6, frangia=0.85)
    chiome = [c for c in chiome if c[1] < 18]
    base = lambda th: 12.0 + 1.2 * np.sin(th * 0.15) + 1.0 * np.sin(th * 0.4 + 1) + 1.5 * np.exp(-((th - FO_SOLE[0]) / 12) ** 2) - 3.5 * ss(16, 34, np.abs(th))
    return foresta_livello(34, -4, 22, W, 430, alberi, rami_, chiome, toni, nebbia_base=(-1, 4), nebbia_forza=0.3, bagliore=0.4,
                           volta_=(base, 431, 0.35, 1.4, 3))


FO_SUOLO = (-90.0, 90.0, -150.0, 30.0)


def fo_quota(X, Z):
    """sottobosco: piana di lotta piatta, fuori gobbe di muschio e radici, un poco più alto verso i giganti."""
    r = lambda s, f: rumore_xy(X, Z, s, f)
    ax = np.abs(X)
    fuori = np.maximum(ss(-10, -24, Z), ss(18, 30, ax))
    y = fuori * ((r(14, 21) - 0.4) * 2.2 + (r(5, 22) - 0.5) * 0.5)
    for gx, gz, R0 in [(-15, -8, 5.0), (16.5, -10, 5.0), (-31, -24, 6), (30, -30, 6)]:
        d = np.hypot(X - gx, Z - gz)
        y = y + 1.1 * np.exp(-(d / R0) ** 2)
    piatto = ss(17, 12, ax) * ss(-13, -8, Z) * ss(24, 16, Z)
    return np.maximum(y * (1 - piatto), -0.3).astype(F)


def fo_tono_suolo(X, Z, Hh, N):
    r = lambda s, f: rumore_xy(X, Z, s, f)
    terra = mix(tinta(X, colore('#2d312e')), tinta(X, colore('#363631')), r(9, 31))
    muschio = mix(tinta(X, colore('#2f3a31')), tinta(X, colore('#3c4a3a')), r(4, 32))
    c = mix(terra, muschio, ss(0.25, 0.8, r(11, 33)) * 0.55)
    c = c * (1 + (r(3, 37) - 0.5)[..., None] * 0.08)
    # radura: più chiara al centro, verso il fondo dove cade la luce più calda
    rad = np.exp(-(X / 15) ** 2 - ((Z + 3) / 13) ** 2)
    c = mix(c, c * colore('#c8c4b8') * 1.3, rad * 0.6)
    sentiero = np.exp(-((X - 2 - (Z + 10) * -0.05) / (3.5 + 0.06 * np.maximum(-Z, 0))) ** 2) * ss(-2, -20, Z) * ss(-90, -40, Z)
    c = mix(c, c * colore('#d8c8a8') * 1.35, sentiero * 0.45)
    # chiazze di sole (fisse; nel gioco lo shader le fa tremolare)
    ch = ss(0.55, 0.8, r(3.5, 34)) * ss(0.4, 0.7, r(15, 35)) * np.exp(-((X - 1) / 22) ** 2 - ((Z + 12) / 22) ** 2)
    c = mix(c, tinta(X, colore('#6f6450')), ch * 0.12)
    # foglie secche e rametti
    fo = ss(0.78, 0.84, r(0.6, 36))
    c = mix(c, tinta(X, colore('#5d4a38')), fo * 0.5)
    # bordi scuri verso il bosco e ombra sotto i giganti
    c = c * (1 - 0.45 * ss(16, 40, np.abs(X)))[..., None] * (1 - 0.35 * ss(-14, -45, Z))[..., None]
    for gx, gz, R0 in [(-15, -8, 7.0), (16.5, -10, 7.0)]:
        c = c * (1 - 0.35 * np.exp(-((X - gx) ** 2 + (Z - gz) ** 2) / R0 ** 2))[..., None]
    # rilievi: le gobbe col lato verso la luce (dal fondo) un poco più chiaro
    L = np.array([0.05, 0.7, -0.7], F)
    nl = np.sum(N * L / np.linalg.norm(L), -1)
    c = c * (0.85 + 0.3 * ss(0.3, 0.9, nl))[..., None]
    return c


def foresta_suolo(N=1024):
    s = Suolo(*FO_SUOLO, N)
    Hh = fo_quota(s.X, s.Z)
    e = (s.x1 - s.x0) / (N - 1)
    gz, gx = np.gradient(Hh, e)
    n = np.stack([-gx, np.ones_like(Hh), -gz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    c = fo_tono_suolo(s.X, s.Z, Hh, n) * grana(N, N, 81, 0.04)[..., None]
    return s, c, cv2.resize(Hh, (256, 256), interpolation=cv2.INTER_AREA), Hh


def foresta_muschio(N=1024):
    """tessera (6 m) del sottobosco: ciuffi di muschio, foglie, rametti. Moltiplicatore lineare attorno a 0.5."""
    m = np.ones((N, N, 3), F)
    ciuffi = rumore(N, N, 18, 91, 4, ripeti=True)
    m = mix(m, m * colore('#b8d0b0') * 1.15, ss(0.55, 0.7, ciuffi) * 0.5)
    m = mix(m, m * colore('#8a8a7a') * 0.8, ss(0.45, 0.3, ciuffi) * 0.4)
    rng = np.random.default_rng(92)
    foglie = np.zeros((N * 2, N * 2), np.uint8)
    col = np.zeros((N * 2, N * 2, 3), np.uint8)
    for _ in range(260):
        x, y = rng.uniform(0, N * 2, 2)
        a = rng.uniform(0, 180)
        L = rng.uniform(14, 30)
        tono = rng.choice([(150, 110, 70), (120, 95, 60), (170, 140, 90), (95, 85, 60)])
        for dx in (-N * 2, 0, N * 2):
            for dy in (-N * 2, 0, N * 2):
                cv2.ellipse(foglie, (int(x + dx), int(y + dy)), (int(L), int(L * 0.38)), a, 0, 360, 255, -1, cv2.LINE_AA)
                cv2.ellipse(col, (int(x + dx), int(y + dy)), (int(L), int(L * 0.38)), a, 0, 360, tuple(int(v) for v in tono), -1, cv2.LINE_AA)
    fm = cv2.resize(foglie, (N, N), interpolation=cv2.INTER_AREA).astype(F) / 255
    fc = cv2.resize(col, (N, N), interpolation=cv2.INTER_AREA).astype(F) / 255 / np.maximum(fm[..., None], 1e-3)
    m = mix(m, fc * 1.9, fm * 0.75)
    g = rumore(N, N, 2, 93, 2, ripeti=True) - 0.5
    m = m * (1 + g[..., None] * 0.12)
    return np.clip(m * 0.5, 0, 1)


def genera_foresta(dir_ant=None):
    print('foresta')
    salva('foresta_cielo.webp', foresta_cielo(), qualita=94)
    livelli = []
    for nome, f in (('foresta_lontano.webp', foresta_lontano), ('foresta_medio.webp', foresta_medio), ('foresta_vicino.webp', foresta_vicino)):
        arco, c, a = f()
        salva(nome, c, a, qualita=94)
        print(f'    R={arco.R} y {arco.y0}…{arco.y1}')
        livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
    s, sc, q, _ = foresta_suolo()
    salva('foresta_suolo.webp', sc, qualita=94)
    salva_quota('foresta_quota.webp', q)
    salva('foresta_muschio.webp', foresta_muschio(), qualita=94)
    if dir_ant:
        anteprima_foresta(dir_ant, livelli)


def anteprima_foresta(dir_out, livelli=None):
    cielo = foresta_cielo()
    if livelli is None:
        livelli = []
        for f in (foresta_lontano, foresta_medio, foresta_vicino):
            arco, c, a = f()
            livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
    def cielo_fn(d):
        return campiona_cielo(cielo.astype(F), None, d)
    def suolo_fn(x, z, t, d):
        yaw, el = yaw_el(d)
        base = mix(tinta(t, colore('#3a4038')), tinta(t, colore('#5a5a50')), np.exp(-(x / 12) ** 2 - ((z + 2) / 10) ** 2))
        nebbia = 1 - np.exp(-np.maximum(t - 10, 0) / 60)
        return mix(base, fo_cielo(yaw, 0.5 + 0 * yaw), nebbia)
    componi_anteprima('foresta', livelli, cielo_fn, suolo_fn, dir_out, MINI.format('foresta'))


# =============================================================================================
# MONTAGNE — «Cengia delle Nebbie»: crepuscolo viola, il sole appena tramontato dietro le cime a sinistra del centro,
# catena innevata a facce nette, banchi di nuvole tra le valli, rocce scure in primo piano.
# =============================================================================================
MO_SOLE = (-4.0, 2.0)
MO_ALZA = -14


def mo_orizzonte(yaw):
    dd = np.abs(np.asarray(yaw, F) - MO_SOLE[0])
    return rampa(dd, [(0, '#f6c2a4'), (14, '#e2a8a0'), (34, '#b896a6'), (70, '#968ca8'), (180, '#7e7a98')])


def mo_cielo(yaw, el):
    yaw, el = np.asarray(yaw, F), np.asarray(el, F)
    alto = rampa(el, [(-12, '#8d88a6'), (0, '#9a90aa'), (5, '#a4919f'), (11, '#857c95'), (20, '#686480'), (34, '#55526d'), (55, '#45435c'), (78, '#383750')])
    c = mix(alto, mo_orizzonte(yaw), ss(10, -1, el) * 0.8)
    dy = (yaw - MO_SOLE[0] + 180) % 360 - 180
    de = el - MO_SOLE[1]
    largo = np.exp(-(dy / 30) ** 2 - (np.maximum(de, 0) / 12) ** 2 - (np.minimum(de, 0) / 5) ** 2)
    medio = np.exp(-(dy / 11) ** 2 - (de / 5) ** 2)
    c = mix(c, colore('#f2b49a'), largo * 0.55)
    c = mix(c, colore('#ffd3b2'), medio * 0.6)
    return c


def montagne_cielo(W=1024, H=512):
    Y, E = griglia_cielo(W, H)
    c = mo_cielo(Y, E)
    v = rumore(H, W, 128, 41, ottave=3, cella_y=12, ripeti=True)
    return np.clip(c * (1 + (v - 0.5)[..., None] * 0.05), 0, 1)


def cumulo(Y, E, yc, ec, larg, alt, seme, periodo=NUV_PERIODO, bolle=9):
    """massa di nuvola a cumulo (base piatta, cima a bolle) nelle coordinate della fascia."""
    rng = np.random.default_rng(seme)
    dy = ((Y - yc + periodo / 2) % periodo) - periodo / 2
    d = np.zeros_like(Y)
    for i in range(bolle):
        u = i / (bolle - 1) * 2 - 1
        bx = u * larg * 0.8 + rng.uniform(-1, 1) * larg * 0.08
        h = alt * (1 - u * u) ** 0.7 * rng.uniform(0.6, 1.0)
        rx = larg * rng.uniform(0.22, 0.38)
        ry = max(h, alt * 0.25) * rng.uniform(0.7, 1.0)
        d = np.maximum(d, 1 - ((dy - bx) / rx) ** 2 - ((E - ec - h * 0.45) / ry) ** 2)
    base = ss(ec - alt * 0.15, ec + alt * 0.1, E)
    return np.clip(d, 0, 1) * base


def montagne_nuvole(W=2048, H=1024):
    Y, E = griglia_nuvole(W, H)
    dens = np.zeros((H, W), F)
    for i, (yc, ec, lg, al, f) in enumerate([(100, 11.5, 26, 7, 1.0), (78, 14.5, 30, 8, 0.95), (20, 12.5, 26, 7, 0.9), (48, 17, 22, 6, 0.85), (112, 18, 20, 6, 0.8),
                                             (62, 9.5, 16, 4, 0.8), (5, 20, 24, 6, 0.7), (88, 22, 22, 6, 0.7), (35, 9, 14, 3.5, 0.7), (40, 26, 30, 7, 0.6), (95, 28, 26, 6, 0.6)]):
        dens = np.maximum(dens, cumulo(Y, E, yc, ec, lg, al, 600 + i) * f)
    for i, (yc, ec, lung, sp, inc, cu, f) in enumerate([(55, 8.5, 20, 0.6, -0.02, 0.2, 0.75), (95, 7.0, 16, 0.5, -0.015, 0.0, 0.7), (15, 9.5, 18, 0.55, -0.02, 0.1, 0.6),
                                                        (70, 36, 26, 1.2, -0.04, 0.0, 0.45), (30, 39, 24, 1.0, -0.03, 0.0, 0.4)]):
        dens = np.maximum(dens, pennellata(Y, E, yc, ec, lung, sp, inc, cu, seme=650 + i) * f)
    n1 = rumore(H, W, 64, 661, 5, cella_y=40, ripeti=True)
    n2 = rumore(H, W, 16, 662, 3, ripeti=True)
    dens = np.clip(dens * (0.55 + 0.7 * n1) * (0.85 + 0.3 * n2) - 0.05, 0, 1)
    dens = sfoca(dens, 1.2)
    rgb, alfa, acceso = dipingi_nuvole(dens, (0, 7), colore('#5a5672'), colore('#837a95'), colore('#efb2aa'), colore('#ffd6c0'), forza_luce=1.0, spessore_px=18, morbido=2.0)
    vic = np.exp(-((((Y - (MO_SOLE[0] % NUV_PERIODO)) + 60) % 120 - 60) / 30) ** 2)
    rgb = mix(rgb, rgb * colore('#ffd8c8') * 1.12, vic * acceso * 0.5)
    rgb = rgb * grana(H, W, 63, 0.035, ripeti=True)[..., None]
    alfa = ss(0.03, 0.6, dens) * 0.97 * ss(NUV_EL[0], NUV_EL[0] + 3, E) * ss(NUV_EL[1], NUV_EL[1] - 6, E)
    return rgb, alfa


def mo_metti(c, mx, my, d, larg, seme, denti=0.18, pend=1.25, rami_extra=()):
    cam = base_camera()
    sx, sy = mini(mx, my, MO_ALZA)
    yaw, el = schermo_dir(sx, sy, cam)
    yaw, el = float(yaw), float(el)
    x, z = d * math.sin(math.radians(yaw)), CAM[2] - d * math.cos(math.radians(yaw))
    H = CAM[1] + d * math.tan(math.radians(el)) + 1.0
    r = np.random.default_rng(seme)
    L = H * larg
    rami = [(-30 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-25, 25)),
            (32 + r.uniform(-12, 12), L * r.uniform(0.9, 1.3), 0.05, r.uniform(-25, 25)),
            (-100 + r.uniform(-12, 10), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-15, 15)),
            (98 + r.uniform(-10, 12), L * r.uniform(1.3, 1.8), 0.15, r.uniform(-15, 15)),
            (180 + r.uniform(-25, 25), L, 0.2, 0),
            (r.uniform(-6, 6), L * 0.8, 0.08, r.uniform(-12, 12))] + list(rami_extra)
    monte(c, x, z, H, rami, seme, pend=pend, denti=denti)
    return x, z, H


def mo_tono(mappe, yaw_px, vicino_d=(260, 200), nebbia_d=700, base_nebbia=(-30, 6)):
    n, v = mappe['n'], mappe['v']
    d, h = mappe['d'], mappe['h']
    S = dir_mondo(MO_SOLE[0], MO_SOLE[1] + 10)
    perp = S[None, None] - (np.sum(S * v, -1, keepdims=True)) * v
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True) + 1e-6
    L = perp * 0.8 + np.array([0, 0.55, 0], F) + v * 0.1
    L /= np.linalg.norm(L, axis=-1, keepdims=True)
    hh, ww = d.shape
    pa, pb = tratti(hh, ww, 60, 30, 2.5, 71), tratti(hh, ww, -60, 30, 2.5, 72)
    pen = np.where(n[..., 0] > 0, pa, pb)
    nl = np.sum(n * L, -1) + pen * 0.2
    lato = ss(0.1, 0.32, nl)
    radente = (1 - np.clip(np.sum(n * v, -1), 0, 1)) ** 2.5
    bordo = np.clip(radente ** 1.5 * ss(0.4, 0.7, nl) * 2.0, 0, 1)
    vicino = ss(vicino_d[0], vicino_d[1], d)
    ombra = mix(tinta(d, colore('#4c536c')), tinta(d, colore('#30364c')), vicino)
    luce_ = mix(tinta(d, colore('#636a88')), tinta(d, colore('#454d66')), vicino)
    c = mix(ombra, luce_, lato)
    # neve: sopra una quota che ondeggia, sui piani poco ripidi e nei canaloni; in ombra azzurra, al sole rosata
    r1 = rumore(hh, ww, 30, 73, 3)
    q_neve = mappe['qneve'] if 'qneve' in mappe else 0.0
    ripido = n[..., 1]
    canali = ss(0.6, 0.64, rumore(hh, ww, 7, 74, 3, cella_y=36))
    sopra = ss(q_neve - 6, q_neve + 6, h + (r1 - 0.5) * 16)
    neve = sopra * np.maximum(ss(0.78, 0.88, ripido) * 0.85, canali * ss(0.35, 0.5, ripido) * 0.75)
    neve = neve * ss(0.25, 0.55, rumore(hh, ww, 24, 75, 3))
    neve_c = mix(tinta(d, colore('#646b86')), tinta(d, colore('#b3b4cc')), lato)
    c = mix(c, neve_c, neve * 0.85)
    c = mix(c, tinta(d, colore('#e2aeae')), bordo * (0.15 + 0.3 * vicino))
    c = c * (1 + pen[..., None] * 0.08)
    orizz = mo_orizzonte(yaw_px)
    nebbia = 1 - np.exp(-((d - 120) / nebbia_d).clip(0) * 1.4)
    nebbia = np.clip(nebbia + ss(base_nebbia[1], base_nebbia[0], h) * 0.85, 0, 1)
    c = mix(c, orizz * 0.95, nebbia * 0.85)
    return c


def montagne_lontano(W=2048):
    """cime lontane e chiare (a sinistra, al centro dietro il bagliore, a destra)."""
    R, y0, y1 = 400, -30, 90
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    c = Campo(-820, 820, -900, 300, 2200, 1600, base=-16)
    for i, (mx, my, d, lg) in enumerate([(-120, 250, 520, 2.2), (30, 236, 500, 2.0), (140, 250, 520, 2.2), (300, 232, 540, 2.4), (500, 214, 560, 2.2), (640, 228, 560, 2.4),
                                         (1150, 205, 540, 2.0), (1320, 230, 520, 2.4), (1500, 250, 520, 2.4)]):
        mo_metti(c, mx, my, d, lg, 700 + i, denti=0.1, pend=0.9)
    for yaw in (-100, -80, 80, 100):
        d = 520
        monte(c, d * math.sin(math.radians(yaw)), CAM[2] - d * math.cos(math.radians(yaw)), 40, [(-60, 80, 0.1, 10), (60, 80, 0.1, -10), (180, 60, 0.2, 0)], 750 + abs(yaw), pend=0.8, denti=0.1)
    k = np.clip((c.h + 20) / 60, 0, 1)
    c.h = (c.h + (creste(c.rumore(80, 76, 4)) * 7 - 3.5) * k).astype(F)
    m = rilievo_su_arco(arco, c, 200, 820, K=800, vuoto=-13, sfuma=7)
    m['qneve'] = 45.0
    col = mo_tono(m, arco.TH, vicino_d=(9e3, 8e3), nebbia_d=500, base_nebbia=(-20, 15))
    return arco, col * grana(arco.H, W, 77, 0.03)[..., None], m['alfa']


def montagne_catena(W=2048):
    """la catena principale: la coppia di cime a sinistra e il grande massiccio a destra, con la neve."""
    R, y0, y1 = 270, -40, 110
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    c = Campo(-640, 640, -720, 240, 2560, 1920, base=-16)
    # sinistra: due cime e la cresta che le unisce
    for i, (mx, my, d, lg) in enumerate([(240, 165, 300, 1.4), (380, 132, 310, 1.3), (470, 178, 300, 1.2), (110, 210, 300, 1.5), (-40, 240, 310, 1.7), (560, 220, 290, 1.3)]):
        mo_metti(c, mx, my, d, lg, 800 + i)
    # destra: il grande massiccio (cima in alto) con le spalle
    for i, (mx, my, d, lg) in enumerate([(948, 12, 300, 1.1), (850, 70, 290, 1.2), (1050, 92, 295, 1.1), (1150, 140, 300, 1.2), (760, 150, 280, 1.3),
                                         (1250, 175, 305, 1.3), (1380, 200, 310, 1.5), (700, 205, 275, 1.4)]):
        mo_metti(c, mx, my, d, lg, 820 + i, denti=0.16, pend=1.35)
    for yaw in (-100, -80, -62, 75, 95):
        d = 320
        monte(c, d * math.sin(math.radians(yaw)), CAM[2] - d * math.cos(math.radians(yaw)), 50, [(-60, 90, 0.1, 10), (60, 90, 0.1, -10), (180, 70, 0.2, 0)], 850 + abs(yaw), pend=0.9, denti=0.12)
    k = np.clip((c.h + 10) / 50, 0, 1)
    cr = creste(c.rumore(50, 86, 4))
    cr2 = creste(c.rumore(14, 87, 3))
    c.h = (c.h + (cr * 8 + cr2 * 3 - 5.5) * k).astype(F)
    m = rilievo_su_arco(arco, c, 150, 700, K=900, vuoto=-13, sfuma=7)
    m['qneve'] = 34.0
    col = mo_tono(m, arco.TH, vicino_d=(330, 280), nebbia_d=900, base_nebbia=(-28, 4))
    return arco, col * grana(arco.H, W, 88, 0.03)[..., None], m['alfa']


def montagne_medio(W=2048):
    """la cima scura al centro, davanti alle altre, con le nuvole attorno ai piedi."""
    R, y0, y1 = 150, -40, 50
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    c = Campo(-420, 420, -420, 180, 2100, 1500, base=-16)
    for i, (mx, my, d, lg) in enumerate([(600, 248, 160, 1.6), (520, 290, 150, 1.6), (700, 286, 156, 1.5), (420, 318, 150, 1.8)]):
        mo_metti(c, mx, my, d, lg, 900 + i, denti=0.2, pend=1.3)
    k = np.clip((c.h + 10) / 30, 0, 1)
    cr = creste(c.rumore(28, 96, 4))
    c.h = (c.h + (cr * 5 - 2.5) * k).astype(F)
    m = rilievo_su_arco(arco, c, 80, 400, K=800, vuoto=-13, sfuma=7)
    m['qneve'] = 10.0
    col = mo_tono(m, arco.TH, vicino_d=(9e3, 8e3 - 1e-3), nebbia_d=1600, base_nebbia=(-20, -2))
    # più scura e fredda delle altre (è più vicina)
    col = col * colore('#d8dcf0') * 0.92
    return arco, col * grana(arco.H, W, 98, 0.03)[..., None], m['alfa']


def fascia_nebbia(W, H, seme, cime, colori, sfrangia=0.5):
    """fascia di banchi di nebbia che si ripete in orizzontale (per farla scorrere): cime = [(u 0…1, altezza 0…1, largo)].
    In alto i cuscini con la cima chiara, in basso la nebbia si dirada (si vede quello che c'è sotto)."""
    Y, X = np.mgrid[0:H, 0:W].astype(F)
    u = X / W
    v = 1 - Y / H                                                     # 0 in basso, 1 in alto
    prof = np.full(W, 0.25, F)
    for (uc, h, lg) in cime:
        du = ((u[0] - uc + 0.5) % 1.0) - 0.5
        prof = np.maximum(prof, h * np.clip(1 - (du / lg) ** 2, 0, 1) ** 0.8)
    # cuscini piccoli sopra il profilo
    rng = np.random.default_rng(seme)
    for _ in range(26):
        uc, lg = rng.random(), rng.uniform(0.02, 0.05)
        du = ((u[0] - uc + 0.5) % 1.0) - 0.5
        base = np.interp(uc * W, np.arange(W), prof)
        prof = np.maximum(prof, (base + rng.uniform(0.02, 0.05)) * np.clip(1 - (du / lg) ** 2, 0, 1) ** 1.2)
    n = rumore(H, W, W / 24, seme, 5, ripeti=True)
    n2 = rumore(H, W, W / 96, seme + 1, 3, ripeti=True)
    prof = sfoca_x(prof[None, :], 6.0, ripeti=True)[0]
    bordo = prof[None, :] * (0.9 + 0.2 * n) + (n2 - 0.5) * 0.04 * sfrangia
    sotto = v - bordo
    dens = ss(0.05, -0.07, sotto) * (0.55 + 0.45 * ss(-0.75, -0.15, sotto)) * (0.75 + 0.25 * n)
    vicino_cima = ss(-0.3, -0.02, sotto)
    rgb = mix(tinta(v, colori[0]), tinta(v, colori[1]), vicino_cima)
    rgb = mix(rgb, tinta(v, colori[2]), ss(-0.06, -0.0, sotto) * (0.5 + 0.5 * n2))
    rgb = rgb * grana(H, W, seme + 2, 0.03, ripeti=True)[..., None]
    return rgb, dens.astype(F)


def montagne_nebbie():
    """due fasce di banchi di nuvole tra le valli (si ripetono ogni 60° e 50°)."""
    a = fascia_nebbia(2048, 256, 1001, [(0.05, 0.6, 0.3), (0.3, 0.72, 0.28), (0.55, 0.66, 0.3), (0.8, 0.74, 0.26)],
                      [colore('#76769a'), colore('#a59fbc'), colore('#d9cddc')])
    b = fascia_nebbia(2048, 256, 1002, [(0.1, 0.55, 0.18), (0.35, 0.7, 0.16), (0.6, 0.5, 0.2), (0.82, 0.66, 0.16)],
                      [colore('#66688a'), colore('#9894b0'), colore('#d2c6d8')])
    return a, b


def montagne_rocce(W=2048):
    """rocce scure vicine ai lati (la guglia a sinistra, sassi lungo il bordo) con i fili accesi dal tramonto."""
    R, y0, y1 = 44, -6, 20
    arco = Arco(R, y0, y1, W, altezza_arco(R, y0, y1, W))
    tela = TelaArco(arco)
    S = 4
    m = np.zeros((tela.H * S, tela.W * S), np.uint8)
    rng = np.random.default_rng(1101)
    def masso(th, yb, larg, alt, punte=6, irr=0.25):
        pts = []
        for i in range(punte + 1):
            t = i / punte
            x = th - larg / 2 + larg * t
            y = yb + alt * (math.sin(t * math.pi) ** 0.6) * (1 + rng.uniform(-irr, irr))
            pts.append(tela.px(x, y))
        pts.append(tela.px(th + larg / 2, yb - 3))
        pts.append(tela.px(th - larg / 2, yb - 3))
        cv2.fillPoly(m, [np.round(np.array(pts) * S).astype(np.int32)], 255, lineType=cv2.LINE_AA)
    # la guglia a sinistra e le rocce del primo piano (solo ai lati: al centro si vede la valle)
    pts = [tela.px(-33.5, -4), tela.px(-33.0, 2.5), tela.px(-32.2, 5.2), tela.px(-31.0, 6.8), tela.px(-29.8, 6.3), tela.px(-29.0, 4.4), tela.px(-28.2, 2.0), tela.px(-27.4, -4)]
    cv2.fillPoly(m, [np.round(np.array(pts) * S).astype(np.int32)], 255, lineType=cv2.LINE_AA)
    for th, yb, lg, al in [(-38, -2, 9, 8), (-25, -3, 6, 3.4), (-20, -3, 5, 2.4), (-15.5, -3, 3.5, 1.6), (22, -3, 6, 2.6), (28, -3, 7, 4.2), (34, -3, 8, 6.0),
                           (44, -2, 10, 6.5), (-55, -2, 12, 9), (54, -2, 12, 8), (-75, -2, 16, 10), (72, -2, 16, 10), (-95, -2, 20, 12), (95, -2, 20, 12)]:
        masso(th, yb, lg, al, punte=int(5 + lg / 2))
    # il palo (rovina) vicino alla guglia
    cv2.fillPoly(m, [np.round(np.array([tela.px(-23.1, -2), tela.px(-23.05, 4.6), tela.px(-22.75, 4.7), tela.px(-22.7, -2)]) * S).astype(np.int32)], 255, lineType=cv2.LINE_AA)
    mask = cv2.resize(m.astype(F) / 255, (tela.W, tela.H), interpolation=cv2.INTER_AREA)
    rr = rumore(tela.H, tela.W, 6, 1102, 4) - 0.5
    mask = ss(0.5 - 0.05 + rr * 0.3, 0.5 + 0.05 + rr * 0.3, sfoca(mask, 1.2))
    # volume: normali dalla sagoma sfocata + crepe; luce dal tramonto (dietro a sinistra del centro)
    Hm = sfoca(mask, 6) * 30 + rumore(tela.H, tela.W, 10, 1103, 4) * 10
    N = normali(Hm, 1.0)
    dirx = np.sign(MO_SOLE[0] - tela.TH)
    Ls = np.stack([dirx * 0.8, np.full_like(dirx, 0.45), np.full_like(dirx, -0.2)], -1)
    Ls /= np.linalg.norm(Ls, axis=-1, keepdims=True)
    dif = np.sum(N * Ls, -1)
    c = tinta(mask, colore('#25262f')) * (1 + (rumore(tela.H, tela.W, 20, 1104, 3) - 0.5)[..., None] * 0.3)
    c = mix(c, tinta(mask, colore('#3d3f50')), ss(0.0, 0.4, dif) * 0.8)
    c = mix(c, tinta(mask, colore('#a8705e')), ss(0.4, 0.7, dif) * 0.8)
    rim = np.maximum(bordi_luce(mask, (-1.0, -0.6), 2.0, 1.0) * (tela.TH < MO_SOLE[0]), bordi_luce(mask, (1.0, -0.6), 2.0, 1.0) * (tela.TH >= MO_SOLE[0]))
    c = mix(c, tinta(mask, colore('#f0a886')), rim * 0.85)
    # neve sui ripiani delle rocce
    c = mix(c, tinta(mask, colore('#b8b6cc')), ss(0.7, 0.85, N[..., 1]) * ss(0.4, 0.7, rumore(tela.H, tela.W, 4, 1105, 3)) * 0.7)
    c = mix(c, tinta(mask, colore('#5e5a74')), ss(2, -5, tela.Y)[..., None][..., 0] * 0.5)
    c = c * grana(tela.H, tela.W, 1106, 0.04)[..., None]
    out = tela.al_livello(np.concatenate([c, mask[..., None]], -1))
    return arco, out[..., :3], out[..., 3]


MO_SUOLO = (-90.0, 90.0, -120.0, 30.0)
MO_QUOTA = (-60.0, 30.0)                 # (stessi numeri in js/arene_voidrise2.js)


def mo_quota(X, Z):
    """la cengia: piana di lotta piatta; ai lati la roccia sale (a sinistra di più); il bordo a z ≈ -15 e poi lo strapiombo."""
    r = lambda s, f: rumore_xy(X, Z, s, f)
    bordo = -15 + 2.4 * np.sin(X * 0.13 + 0.5) + 1.4 * np.sin(X * 0.41 + 2.0)
    ax = np.abs(X)
    lato = np.where(X < 0, ss(17, 40, ax) * (8 + 8 * r(14, 51)), ss(19, 42, ax) * (5 + 6 * r(14, 52)))
    y = lato * ss(4, -8, Z)
    giu = np.maximum(bordo - Z, 0)
    y = y - (giu * 1.6) ** 1.3 * (1 - 0.6 * ss(18, 40, ax))
    y = y + (r(3, 53) - 0.5) * 0.3 * ss(12, 22, ax)
    piatto = ss(17, 12, ax) * ss(-11, -7, Z) * ss(24, 16, Z)
    return np.clip(y * (1 - piatto), MO_QUOTA[0], MO_QUOTA[1]).astype(F)


def mo_tono_suolo(X, Z, Hh, N):
    """la roccia della cengia: lastre larghe appena più chiare o più scure, poche crepe morbide, neve soffice ai lati e
    lungo il bordo, un velo di neve sparso; la luce rosa della valle verso il bordo."""
    r = lambda s, f: rumore_xy(X, Z, s, f)
    c = mix(tinta(X, colore('#4f5168')), tinta(X, colore('#5d5f78')), ss(0.3, 0.7, r(6, 61)))
    c = c * (1 + (r(1.6, 62) - 0.5)[..., None] * 0.12 + (r(14, 66) - 0.5)[..., None] * 0.16)
    # lastre: zone più chiare con il bordo morbido (pennellate larghe)
    lastra = ss(0.55, 0.65, r(3.5, 67))
    c = mix(c, c * colore('#d8d4e8') * 1.18, lastra * 0.45)
    # poche crepe morbide
    cr = creste(r(5, 63))
    c = mix(c, tinta(X, colore('#3e3f55')), ss(0.95, 0.99, cr) * 0.35)
    # neve: ai lati, sui ripiani e lungo il bordo; la piana di lotta resta roccia con un velo di neve
    n = r(8, 64)
    neve = np.maximum(ss(14, 22, np.abs(X)) * ss(0.5, 0.8, N[..., 1]) * ss(0.35, 0.6, n), ss(0.58, 0.72, n) * ss(9, 16, np.abs(X)))
    bordo = -15 + 2.4 * np.sin(X * 0.13 + 0.5) + 1.4 * np.sin(X * 0.41 + 2.0)
    neve = np.maximum(neve, ss(3, 0.5, Z - bordo) * ss(0.4, 0.62, n) * ss(-20, -12, Z))
    velo = ss(0.5, 0.8, r(2.2, 65)) * 0.28
    c = mix(c, tinta(X, colore('#c9c7da')), np.clip(neve * 0.85 + velo, 0, 1))
    c = mix(c, tinta(X, colore('#34364a')), ss(0.7, 0.35, N[..., 1]))
    L = np.array([-0.3, 0.6, -0.75], F)
    nl = np.sum(N * L / np.linalg.norm(L), -1)
    c = c * (0.85 + 0.25 * ss(0.3, 0.9, nl))[..., None]
    c = mix(c, c * colore('#ffd0c8') * 1.15, ss(-6, -14, Z) * 0.4)
    return c


def montagne_suolo(N=1024):
    s = Suolo(*MO_SUOLO, N)
    Hh = mo_quota(s.X, s.Z)
    e = (s.x1 - s.x0) / (N - 1)
    gz, gx = np.gradient(Hh, e)
    n = np.stack([-gx, np.ones_like(Hh), -gz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    c = mo_tono_suolo(s.X, s.Z, Hh, n) * grana(N, N, 111, 0.04)[..., None]
    return s, c, cv2.resize(Hh, (512, 512), interpolation=cv2.INTER_AREA), Hh


def montagne_ardesia(N=1024):
    """tessera (5 m) dell'ardesia: lastre spigolose, crepe col bordo chiaro, briciole di neve. Moltiplicatore attorno a 0.5."""
    m = np.ones((N, N, 3), F)
    rng = np.random.default_rng(121)
    can = np.zeros((N, N), F)
    for _ in range(40):
        x, y = rng.uniform(0, N, 2)
        r_ = rng.uniform(40, 110)
        pts = [(x + math.cos(a) * r_ * rng.uniform(0.6, 1.1), y + math.sin(a) * r_ * rng.uniform(0.6, 1.1)) for a in np.linspace(0, 2 * math.pi, 7)[:-1] + rng.uniform(0, 1)]
        v = rng.uniform(-0.12, 0.12)
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                tmp = np.zeros((N, N), np.uint8)
                cv2.fillPoly(tmp, [np.round(np.array(pts) + [dx, dy]).astype(np.int32)], 1)
                can = np.where(tmp > 0, v, can)
    m = m * (1 + can[..., None])
    cr = creste(rumore(N, N, N / 6, 122, 4, ripeti=True))
    m = mix(m, m * colore('#8a8aa4') * 0.8, ss(0.93, 0.985, cr) * 0.45)
    m = mix(m, m * colore('#ffffff') * 1.12, ss(0.89, 0.93, cr) * ss(0.985, 0.93, cr) * 0.3)
    briciole = ss(0.85, 0.9, rumore(N, N, 3, 123, 2, ripeti=True))
    m = mix(m, m * 1.5, briciole * 0.6)
    g = rumore(N, N, 2, 124, 2, ripeti=True) - 0.5
    return np.clip(m * (1 + g[..., None] * 0.08) * 0.5, 0, 1)


def anteprima_montagne(dir_out, livelli=None, cielo=None, nuv=None):
    cielo = montagne_cielo() if cielo is None else cielo
    if nuv is None:
        nr, na = montagne_nuvole()
        nuv = np.concatenate([nr, na[..., None]], -1).astype(F)
    if livelli is None:
        livelli = []
        for f in (montagne_lontano, montagne_catena, montagne_medio, montagne_rocce):
            arco, c, a = f()
            livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
    def cielo_fn(d):
        return campiona_cielo(cielo.astype(F), nuv, d)
    def suolo_fn(x, z, t, d):
        yaw, el = yaw_el(d)
        base = tinta(t, colore('#5a5c72'))
        return mix(base, mo_orizzonte(yaw), ss(20, 200, t))
    componi_anteprima('montagne', livelli, cielo_fn, suolo_fn, dir_out, MINI.format('montagne'))


def genera_montagne(dir_ant=None):
    print('montagne')
    cielo = montagne_cielo()
    salva('montagne_cielo.webp', cielo, qualita=94)
    nr, na = cuci_x(*montagne_nuvole())
    salva('montagne_nuvole.webp', nr, na, qualita=94)
    livelli = []
    for nome, f in (('montagne_lontano.webp', montagne_lontano), ('montagne_catena.webp', montagne_catena), ('montagne_medio.webp', montagne_medio), ('montagne_rocce.webp', montagne_rocce)):
        arco, c, a = f()
        salva(nome, c, a, qualita=94)
        print(f'    R={arco.R} y {arco.y0}…{arco.y1}')
        livelli.append((arco, np.concatenate([c, a[..., None]], -1)))
    (ar, aa), (br, ba) = montagne_nebbie()
    ar, aa = cuci_x(ar, aa)
    br, ba = cuci_x(br, ba)
    salva('montagne_nebbia1.webp', ar, aa, qualita=94)
    salva('montagne_nebbia2.webp', br, ba, qualita=94)
    s, sc, q, _ = montagne_suolo()
    salva('montagne_suolo.webp', sc, qualita=94)
    salva_quota('montagne_quota.webp', q, MO_QUOTA)
    salva('montagne_ardesia.webp', montagne_ardesia(), qualita=94)
    if dir_ant:
        anteprima_montagne(dir_ant, livelli, cielo, np.concatenate([nr, na[..., None]], -1).astype(F))


if __name__ == '__main__':
    args = sys.argv[1:]
    dir_ant = None
    if '--anteprima' in args:
        i = args.index('--anteprima')
        dir_ant = args[i + 1]
        del args[i:i + 2]
    quali = args or ['tutte']
    if 'deserto' in quali or 'tutte' in quali:
        genera_deserto(dir_ant)
    if 'foresta' in quali or 'tutte' in quali:
        genera_foresta(dir_ant)
    if 'montagne' in quali or 'tutte' in quali:
        genera_montagne(dir_ant)
