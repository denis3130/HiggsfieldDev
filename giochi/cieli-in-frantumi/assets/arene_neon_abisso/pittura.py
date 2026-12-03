#!/usr/bin/env python3
# Texture dipinte col codice per le arene «Viale dei Neon» e «Abisso di Corallo» (js/arene_neon_abisso.js).
# Tutto deterministico (semi fissi): rifarlo dà gli stessi file. Serve Python 3 con numpy, opencv e Pillow.
#
# Uso:  python3 pittura.py [neon|abisso|tutte]
#
# Neon
#   neon_insegne.webp     2048x2048 RGB, atlante delle insegne. Tre canali che lo shader colora a parte:
#                         R = tubi principali (con il loro bagliore), G = tubi secondari (cornici, accenti),
#                         B = pannello illuminato (cassonetto). Celle (pixel, y in giù), contenuto a 48 px dal bordo:
#                           verticali 8 x (256x1024) in y 0..1023;  orizzontali 4:1  2 x (1024x256) in y 1024..1279;
#                           orizzontali 2:1  4 x (512x256) in y 1280..1535;  quadrate 8 x (256x256) in y 1536..1791;
#                           strisce LED 2 x (2048x128) in y 1792..2047 (si ripetono in x).
#   neon_distributori.webp 1024x512 RGB: quattro fronti di distributori automatici (256x512) con marchi inventati.
#   neon_asfalto.webp      512x512 (lineare, si ripete): R grana dell'asfalto (0.5 = 1), G sassolini lucidi, B crepe.
# Abisso
#   abisso_caustiche.webp  512x512 (lineare, si ripete): R e G due reti di caustiche, B granelli della sabbia.
#   abisso_ventagli.webp   1024x1024 RGBA: quattro gorgonie a ventaglio (512x512), bianche (il colore lo dà lo shader).
#   abisso_pietra.webp     512x512 (lineare, si ripete): R chiazze e grana della pietra (0.5 = tono medio), G buchi e
#                          crepe (1 = pietra piena), B croste di alghe coralline.
#   abisso_lontano.webp    2048x1024 RGBA (lineare): le sagome oltre il ciglio su tre archi di cilindro (centro x 0, z 14,
#                          colonne con la densità di dipingi.py): L1 raggio 62, quote -14…22, in y 0..639 (tutta la
#                          larghezza); L2 raggio 112, quote -24…44, in y 640..1023, x 0..1023; L3 raggio 185, quote
#                          -36…74, in y 640..1023, x 1024..2047. R = luce (0 ombra, 1 bordo in controluce), G = coralli
#                          caldi, B = R, A = copertura. Il colore (acqua più scura o più chiara) lo mette lo shader.
#
# Uso solo per le texture nuove dell'abisso (non tocca le altre):  python3 pittura.py abisso2
import math
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arene_voidrise2'))
import dipingi as D  # noqa: E402

QUI = os.path.dirname(os.path.abspath(__file__))
D.QUI = QUI
F = np.float32
FONT = '/usr/share/fonts/opentype/inter/'
SS = 2                      # sovracampionamento dei tratti
PAD = 48                    # margine delle celle (spazio per il bagliore)


def salva_rgb(nome, rgb, qualita=92, senza_perdita=False):
    # senza_perdita: per le texture coi canali indipendenti (il webp con perdita mescola un poco i canali)
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
    p = os.path.join(QUI, nome)
    if senza_perdita:
        im.save(p, 'WEBP', lossless=True, quality=100, method=6)
    else:
        im.save(p, 'WEBP', quality=qualita, method=6)
    print(f'  {nome}: {im.size[0]}x{im.size[1]} {os.path.getsize(p) / 1024:.0f} KB')


# =============================================================================================
# Tratti antialias su una tela 8 bit sovracampionata
# =============================================================================================
class Tela:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.c = np.zeros((h * SS, w * SS), np.uint8)

    def _p(self, pts):
        return (np.asarray(pts, np.float64) * SS * 16).round().astype(np.int32).reshape(-1, 1, 2)

    def linea(self, pts, sp, chiusa=False, v=255):
        cv2.polylines(self.c, [self._p(pts)], chiusa, v, thickness=max(1, int(round(sp * SS))), lineType=cv2.LINE_AA, shift=4)

    def poligono(self, pts, v=255):
        cv2.fillPoly(self.c, [self._p(pts)], v, lineType=cv2.LINE_AA, shift=4)

    def cerchio(self, c, r, sp, v=255):
        cx, cy = int(round(c[0] * SS * 16)), int(round(c[1] * SS * 16))
        cv2.circle(self.c, (cx, cy), int(round(r * SS * 16)), v, -1 if sp < 0 else max(1, int(round(sp * SS))), cv2.LINE_AA, 4)

    def ellisse(self, c, ax, ang, a0, a1, sp, v=255):
        cx, cy = int(round(c[0] * SS * 16)), int(round(c[1] * SS * 16))
        cv2.ellipse(self.c, (cx, cy), (int(ax[0] * SS * 16), int(ax[1] * SS * 16)), ang, a0, a1, v,
                    -1 if sp < 0 else max(1, int(round(sp * SS))), cv2.LINE_AA, 4)

    def testo(self, s, font, alto, cx, cy, corsivo=0.0, spazio=0):
        """testo centrato in (cx, cy), alto circa 'alto' pixel (altezza delle maiuscole)."""
        f = ImageFont.truetype(FONT + font, int(alto * SS * 1.38))
        im = Image.new('L', (self.w * SS, self.h * SS), 0)
        g = ImageDraw.Draw(im)
        if spazio:
            larg = sum(g.textlength(ch, font=f) for ch in s) + spazio * SS * (len(s) - 1)
            x = cx * SS - larg / 2
            bb = g.textbbox((0, 0), 'H', font=f)
            y = cy * SS - (bb[1] + bb[3]) / 2
            for ch in s:
                g.text((x, y), ch, fill=255, font=f)
                x += g.textlength(ch, font=f) + spazio * SS
        else:
            bb = g.textbbox((0, 0), s, font=f)
            hb = g.textbbox((0, 0), 'H', font=f)
            g.text((cx * SS - (bb[0] + bb[2]) / 2, cy * SS - (hb[1] + hb[3]) / 2), s, fill=255, font=f)
        a = np.array(im)
        if corsivo:
            M = np.float32([[1, -corsivo, corsivo * cy * SS], [0, 1, 0]])
            a = cv2.warpAffine(a, M, (a.shape[1], a.shape[0]), flags=cv2.INTER_LINEAR)
        self.c = np.maximum(self.c, a)

    def larghezza_testo(self, s, font, alto):
        f = ImageFont.truetype(FONT + font, int(alto * SS * 1.38))
        g = ImageDraw.Draw(Image.new('L', (8, 8)))
        bb = g.textbbox((0, 0), s, font=f)
        return (bb[2] - bb[0]) / SS

    def mappa(self):
        return cv2.resize(self.c.astype(F) / 255, (self.w, self.h), interpolation=cv2.INTER_AREA)


def bagliore(m, forte=1.0):
    """tubo acceso: il nucleo pieno e un alone a tre raggi."""
    g = 0.5 * D.sfoca(m, 2.5) + 0.42 * D.sfoca(m, 7.0) + 0.3 * D.sfoca(m, 15.0)
    return np.clip(m + g * forte, 0, 1).astype(F)


def bordo_cella(w, h, pad=PAD - 6):
    """finestra che porta a zero il bagliore sui bordi della cella (niente tagli netti sul quadrato)."""
    x = np.minimum(np.arange(w), w - 1 - np.arange(w)).astype(F)
    y = np.minimum(np.arange(h), h - 1 - np.arange(h)).astype(F)
    return (D.ss(0, pad, y)[:, None] * D.ss(0, pad, x)[None, :]).astype(F)


def rett_tondo(x0, y0, x1, y1, r, n=8):
    """contorno di un rettangolo con gli angoli arrotondati (punti in senso orario)."""
    pts = []
    for cx, cy, a0 in [(x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)]:
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


# =============================================================================================
# Una scrittura inventata: segni fatti di 2-4 tratti su una griglia 3x4 (sembra un alfabeto, non lo è)
# =============================================================================================
TRATTI = [
    [(0, 0), (1, 0)], [(0, .5), (1, .5)], [(0, 1), (1, 1)], [(.15, .25), (.85, .25)], [(.2, .75), (.8, .75)],
    [(0, 0), (0, 1)], [(.5, 0), (.5, 1)], [(1, 0), (1, 1)], [(.5, 0), (.5, .5)], [(.5, .5), (.5, 1)],
    [(0, 0), (1, 1)], [(1, 0), (0, 1)], [(.5, 0), (0, .6)], [(.5, 0), (1, .6)], [(0, .4), (.6, 1)],
    [(1, 0), (1, .7), (.6, 1)], [(0, .3), (.4, .3), (.4, 1)], [(.2, 0), (.2, .5), (1, .5)], [(1, .5), (.5, 1), (0, 1)],
    [(0, 1), (.5, .5), (1, 1)], [(.3, .1), (.7, .4)], [(.7, .55), (.25, .95)], [(0, .5), (.35, .2), (.65, .8), (1, .5)],
]


def glifi(n, seme):
    rng = np.random.default_rng(seme)
    out, visti = [], set()
    while len(out) < n:
        k = int(rng.integers(2, 4)) + (1 if rng.random() < 0.3 else 0)
        sc = tuple(sorted(int(i) for i in rng.choice(len(TRATTI), k, replace=False)))
        if sc in visti:
            continue
        visti.add(sc)
        g = [TRATTI[i] for i in sc]
        if rng.random() < 0.25:
            g = g + [('punto', (float(rng.choice([.2, .5, .8])), float(rng.choice([.15, .85]))))]
        out.append(g)
    return out


def disegna_glifo(t, g, x, y, s, sp):
    for tr in g:
        if tr[0] == 'punto':
            t.cerchio((x + tr[1][0] * s, y + tr[1][1] * s), sp * 0.9, -1)
        else:
            t.linea([(x + px * s, y + py * s) for px, py in tr], sp)


# =============================================================================================
# Atlante delle insegne
# =============================================================================================
def cella_verticale(k):
    W, H = 256, 1024
    R, G, B = Tela(W, H), Tela(W, H), Tela(W, H)
    x0, y0, x1, y1 = PAD, PAD, W - PAD, H - PAD
    cw = x1 - x0
    pannello = None
    if k == 0:      # cassonetto chiaro con i segni scuri, cornice al neon
        pannello = 0.92
        G.linea(rett_tondo(x0 + 3, y0 + 3, x1 - 3, y1 - 3, 14), 5, True)
        gl = glifi(5, 101)
        s = cw * 0.62
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + (cw - s) / 2, y0 + 40 + i * (s + 52), s, 13)
    elif k == 1:    # segni a tubo dentro una cornice tonda
        G.linea(rett_tondo(x0 + 4, y0 + 4, x1 - 4, y1 - 4, 30), 5, True)
        gl = glifi(5, 202)
        s = cw * 0.58
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + (cw - s) / 2, y0 + 50 + i * (s + 72), s, 7)
    elif k == 2:    # segni a tubo, puntini tra i segni e un cerchio in cima
        gl = glifi(5, 303)
        s = cw * 0.66
        G.cerchio((W / 2, y0 + 40), 26, 5)
        G.cerchio((W / 2, y0 + 40), 9, -1)
        for i, g in enumerate(gl):
            yy = y0 + 110 + i * (s + 60)
            disegna_glifo(R, g, x0 + (cw - s) / 2, yy, s, 8)
            if i < 4:
                G.cerchio((W / 2, yy + s + 30), 5, -1)
    elif k == 3:    # cassonetto scuro con i segni accesi
        pannello = 0.5
        G.linea(rett_tondo(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 6), 4, True)
        gl = glifi(5, 404)
        s = cw * 0.6
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + (cw - s) / 2, y0 + 44 + i * (s + 66), s, 8)
    elif k == 4:    # scala: segni con le traverse e due binari ai lati
        G.linea([(x0 + 6, y0), (x0 + 6, y1)], 4)
        G.linea([(x1 - 6, y0), (x1 - 6, y1)], 4)
        gl = glifi(6, 505)
        s = cw * 0.55
        passo = (y1 - y0) / 6
        for i, g in enumerate(gl):
            yy = y0 + i * passo
            disegna_glifo(R, g, x0 + (cw - s) / 2, yy + (passo - s) / 2, s, 7)
            if i:
                G.linea([(x0 + 6, yy), (x1 - 6, yy)], 3)
    elif k == 5:    # parola inventata in verticale, lettera per lettera, con doppia cornice
        G.linea(rett_tondo(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 22), 4, True)
        G.linea(rett_tondo(x0 + 14, y0 + 14, x1 - 14, y1 - 14, 12), 3, True)
        parola = 'KIRAMO'
        passo = (y1 - y0 - 60) / len(parola)
        for i, ch in enumerate(parola):
            R.testo(ch, 'Inter-Light.otf', 96, W / 2, y0 + 30 + passo * (i + 0.5))
    elif k == 6:    # segni in alto e frecce che scendono verso l'ingresso
        gl = glifi(3, 606)
        s = cw * 0.66
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + (cw - s) / 2, y0 + 30 + i * (s + 60), s, 8)
        for j in range(3):
            yy = y1 - 250 + j * 70
            G.linea([(x0 + 18, yy), (W / 2, yy + 46), (x1 - 18, yy)], 7)
    else:           # due colonne di segni, una per colore
        gl = glifi(14, 707)
        s = cw * 0.38
        for i, g in enumerate(gl):
            col, riga = i % 2, i // 2
            t = R if col == 0 else G
            disegna_glifo(t, g, x0 + 8 + col * (s + 24), y0 + 30 + riga * (s + 72), s, 6)
    r = bagliore(R.mappa())
    g = bagliore(G.mappa())
    b = np.zeros((H, W), F)
    if pannello is not None:
        yy = np.linspace(0, 1, H, dtype=F)[:, None]
        pan = np.zeros((H, W), np.uint8)
        cv2.fillPoly(pan, [np.int32(rett_tondo(x0 + 6, y0 + 6, x1 - 6, y1 - 6, 10)).reshape(-1, 1, 2)], 255, cv2.LINE_AA)
        pan = D.sfoca(pan.astype(F) / 255, 1.0)
        luce = pannello * (0.86 + 0.14 * np.sin(yy * math.pi)) * (0.92 + 0.08 * D.rumore(H, W, 60, 900 + k))
        if k == 0:      # segni scuri ritagliati nel pannello chiaro
            b = pan * luce * (1 - 0.88 * R.mappa())
            r = r * 0.0 + bagliore(np.zeros((H, W), F))
        else:
            b = pan * luce
    return np.stack([r, g, b], -1) * bordo_cella(W, H)[..., None]


def cella_orizzontale(k, W, H):
    R, G, B = Tela(W, H), Tela(W, H), Tela(W, H)
    x0, y0, x1, y1 = PAD, PAD, W - PAD, H - PAD
    cx, cy = W / 2, H / 2
    b = np.zeros((H, W), F)
    if k == 0:      # NEBURA con la sottolineatura a onda e due stelline
        R.testo('NEBURA', 'Inter-Light.otf', 100, cx, cy - 6, spazio=18)
        pts = [(x0 + 40 + i * (x1 - x0 - 80) / 40, y1 - 10 - 8 * math.sin(i / 40 * math.pi * 2)) for i in range(41)]
        G.linea(pts, 5)
        for sx in (x0 + 18, x1 - 18):
            for a in range(4):
                an = a * math.pi / 4
                G.linea([(sx - 14 * math.cos(an), cy - 30 - 14 * math.sin(an)), (sx + 14 * math.cos(an), cy - 30 + 14 * math.sin(an))], 3)
    elif k == 1:    # cassonetto con VELUNE ritagliata, cornice al neon
        G.linea(rett_tondo(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 12), 5, True)
        T = Tela(W, H)
        T.testo('VELUNE', 'Inter-Black.otf', 104, cx, cy, spazio=16)
        pan = np.zeros((H, W), np.uint8)
        cv2.fillPoly(pan, [np.int32(rett_tondo(x0 + 8, y0 + 8, x1 - 8, y1 - 8, 8)).reshape(-1, 1, 2)], 255, cv2.LINE_AA)
        xx = np.linspace(0, 1, W, dtype=F)[None, :]
        b = D.sfoca(pan.astype(F) / 255, 1.0) * (0.8 + 0.2 * np.sin(xx * math.pi)) * (1 - 0.9 * T.mappa())
    elif k == 2:    # MIZULE in corsivo e un cuore
        R.testo('mizule', 'Inter-LightItalic.otf', 70, cx - 52, cy - 4)
        hx, hy = x1 - 40, cy
        pts = []
        for i in range(41):
            t = i / 40 * 2 * math.pi
            pts.append((hx + 2.1 * 16 * math.sin(t) ** 3, hy - 2.1 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
        G.linea(pts, 5, True)
    elif k == 3:    # quattro segni in fila dentro una cornice
        G.linea(rett_tondo(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 18), 4, True)
        gl = glifi(4, 808)
        s = (y1 - y0) * 0.6
        passo = (x1 - x0) / 4
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + i * passo + (passo - s) / 2, cy - s / 2, s, 7)
    elif k == 4:    # TAVORO e il numero, con una freccia
        R.testo('TAVORO', 'Inter-Medium.otf', 56, cx - 34, cy - 8, spazio=8)
        G.testo('24', 'Inter-Light.otf', 46, x1 - 30, cy - 8)
        G.linea([(x0 + 20, y1 - 18), (x1 - 80, y1 - 18)], 4)
        G.linea([(x1 - 100, y1 - 34), (x1 - 78, y1 - 18), (x1 - 100, y1 - 2)], 4)
    else:           # pannello basso con tre segni accesi e un bordo
        G.linea(rett_tondo(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 6), 4, True)
        gl = glifi(3, 909)
        s = (y1 - y0) * 0.62
        passo = (x1 - x0) / 3
        for i, g in enumerate(gl):
            disegna_glifo(R, g, x0 + i * passo + (passo - s) / 2, cy - s / 2, s, 8)
        pan = np.zeros((H, W), np.uint8)
        cv2.fillPoly(pan, [np.int32(rett_tondo(x0 + 8, y0 + 8, x1 - 8, y1 - 8, 4)).reshape(-1, 1, 2)], 255, cv2.LINE_AA)
        b = D.sfoca(pan.astype(F) / 255, 1.0) * 0.45
    r, g = bagliore(R.mappa()), bagliore(G.mappa())
    return np.stack([r, g, b], -1) * bordo_cella(W, H)[..., None]


def cella_quadrata(k):
    W = H = 256
    R, G = Tela(W, H), Tela(W, H)
    c = W / 2
    b = np.zeros((H, W), F)
    if k == 0:      # muso di gatto
        pts = []
        for i in range(33):
            a = math.pi * (0.15 + 1.7 * i / 32)
            pts.append((c + 58 * math.cos(a + math.pi / 2), c + 12 + 50 * math.sin(a + math.pi / 2)))
        R.linea([(c - 52, c - 14), (c - 46, c - 66), (c - 16, c - 36), (c + 16, c - 36), (c + 46, c - 66), (c + 52, c - 14)], 6)
        R.linea(pts, 6)
        G.ellisse((c - 22, c + 4), (8, 12), 0, 0, 360, -1)
        G.ellisse((c + 22, c + 4), (8, 12), 0, 0, 360, -1)
        for s in (-1, 1):
            for dy in (-6, 8):
                G.linea([(c + s * 30, c + 26), (c + s * 74, c + 20 + dy)], 3)
    elif k == 1:    # ciotola con le bacchette e il vapore
        R.ellisse((c, c + 6), (62, 46), 0, 0, 180, 6)
        R.linea([(c - 64, c + 6), (c + 64, c + 6)], 6)
        R.linea([(c - 22, c + 54), (c + 22, c + 54)], 5)
        G.linea([(c + 18, c - 2), (c + 70, c - 58)], 4)
        G.linea([(c + 30, c + 2), (c + 78, c - 46)], 4)
        for dx in (-34, -8, 18):
            G.linea([(c + dx + 6 * math.sin(i / 3), c - 16 - i * 6) for i in range(9)], 3)
    elif k == 2:    # luna e stella
        R.ellisse((c - 8, c), (58, 58), 0, 70, 290, 6)
        R.ellisse((c + 14, c), (44, 52), 0, 100, 260, 6)
        pts = []
        for i in range(11):
            r = 26 if i % 2 == 0 else 11
            a = -math.pi / 2 + i * math.pi / 5
            pts.append((c + 46 + r * math.cos(a), c - 30 + r * math.sin(a)))
        G.linea(pts, 4)
    elif k == 3:    # pesce (una carpa) dentro un cerchio
        G.cerchio((c, c), 74, 5)
        corpo = [(c - 50 + i * 2.6, c - 22 * math.sin(math.pi * i / 36) + 4 * math.sin(i / 5)) for i in range(37)]
        R.linea(corpo + [(c + 50, c + 18), (c + 50, c - 18), (c + 44, c)] + [(p[0], 2 * c - p[1]) for p in reversed(corpo)], 6, True)
        R.cerchio((c - 32, c - 4), 4, -1)
    elif k == 4:    # bicchiere da cocktail con l'oliva
        R.linea([(c - 54, c - 48), (c + 54, c - 48), (c, c + 12), (c - 54, c - 48)], 6)
        R.linea([(c, c + 12), (c, c + 56)], 6)
        R.linea([(c - 30, c + 58), (c + 30, c + 58)], 6)
        G.linea([(c - 4, c - 70), (c + 22, c - 22)], 3)
        G.cerchio((c + 14, c - 36), 9, -1)
    elif k == 5:    # lampada: disco pieno (semafori, lampioni)
        R.cerchio((c, c), 54, -1)
        yy, xx = np.mgrid[0:H, 0:W].astype(F)
        d = np.sqrt((xx - c) ** 2 + (yy - c) ** 2)
        b = np.clip(1 - d / 54, 0, 1) ** 0.5
    elif k == 6:    # occhio con le ciglia
        R.ellisse((c, c + 30), (70, 52), 0, 205, 335, 6)
        R.ellisse((c, c - 30), (70, 52), 0, 25, 155, 6)
        R.cerchio((c, c), 20, 5)
        R.cerchio((c, c), 7, -1)
        for a in (-60, -30, 0, 30, 60):
            an = math.radians(a - 90)
            G.linea([(c + 62 * math.cos(an), c + 4 + 62 * math.sin(an)), (c + 80 * math.cos(an), c + 4 + 80 * math.sin(an))], 4)
    else:           # freccia dentro un rombo
        G.linea([(c, c - 76), (c + 76, c), (c, c + 76), (c - 76, c), (c, c - 76)], 4)
        R.linea([(c - 40, c), (c + 34, c)], 7)
        R.linea([(c + 8, c - 26), (c + 36, c), (c + 8, c + 26)], 7)
    r, g = bagliore(R.mappa()), bagliore(G.mappa())
    return np.stack([r, g, b], -1) * bordo_cella(W, H, 40)[..., None]


def striscia_led(seme, parole):
    """2048x128 che si ripete in x: segni inventati e parole inventate (lo shader la fa a puntini)."""
    W, H = 2048, 128
    R = Tela(W, H)
    rng = np.random.default_rng(seme)
    x = 30.0
    gl = glifi(40, seme)
    i = 0
    while x < W - 120:
        if i % 7 == 3 and parole:
            p = parole[(i // 7) % len(parole)]
            w = R.larghezza_testo(p, 'Inter-SemiBold.otf', 70)
            if x + w > W - 60:
                break
            R.testo(p, 'Inter-SemiBold.otf', 70, x + w / 2, H / 2)
            x += w + 50
        else:
            disegna_glifo(R, gl[i % len(gl)], x, H / 2 - 36, 72, 9)
            x += 72 + 34 + rng.integers(0, 20)
        i += 1
    m = R.mappa()
    return np.stack([m, np.zeros_like(m), np.zeros_like(m)], -1)


def neon_insegne():
    A = np.zeros((2048, 2048, 3), F)
    for k in range(8):
        A[0:1024, k * 256:(k + 1) * 256] = cella_verticale(k)
    for k in range(2):
        A[1024:1280, k * 1024:(k + 1) * 1024] = cella_orizzontale(k, 1024, 256)
    for k in range(4):
        A[1280:1536, k * 512:(k + 1) * 512] = cella_orizzontale(k + 2, 512, 256)
    for k in range(8):
        A[1536:1792, k * 256:(k + 1) * 256] = cella_quadrata(k)
    A[1792:1920] = striscia_led(31, ['NEBURA', 'KIRAMO', 'VELUNE'])
    A[1920:2048] = striscia_led(47, ['TAVORO', 'MIZULE'])
    salva_rgb('neon_insegne.webp', A, 90)
    return A


# =============================================================================================
# Distributori automatici (marchi inventati)
# =============================================================================================
def distributore(k):
    W, H = 256, 512
    corpo = [D.colore('#d8263f'), D.colore('#1f4fd0'), D.colore('#e9ecf2'), D.colore('#12a98f')][k]
    scritta = ['KOSU', 'AQUORA', 'PELIVA', 'ZUNEO'][k]
    rng = np.random.default_rng(70 + k)
    img = np.zeros((H, W, 3), F) + corpo
    yy = np.linspace(0, 1, H, dtype=F)[:, None, None]
    xx = np.linspace(0, 1, W, dtype=F)[None, :, None]
    img *= 0.82 + 0.18 * (1 - np.abs(xx - 0.5) * 2) ** 0.5
    pil = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    g = ImageDraw.Draw(pil)
    # testata con il marchio
    chiaro = k == 2
    g.rounded_rectangle((14, 14, W - 14, 84), 10, fill=(250, 250, 255) if not chiaro else (30, 40, 70))
    f = ImageFont.truetype(FONT + 'Inter-Black.otf', 40 if len(scritta) < 6 else 34)
    bb = g.textbbox((0, 0), scritta, font=f)
    g.text(((W - (bb[2] - bb[0])) / 2 - bb[0], 49 - (bb[1] + bb[3]) / 2), scritta,
           fill=tuple(int(v * 255) for v in corpo) if not chiaro else (120, 220, 255), font=f)
    # vetrina illuminata con tre file di lattine e bottiglie
    g.rectangle((16, 96, W - 16, 338), fill=(236, 246, 255))
    for r in range(3):
        y = 106 + r * 78
        for c in range(6):
            x = 24 + c * 36
            col = tuple(int(v) for v in rng.choice([[255, 70, 90], [60, 150, 255], [255, 200, 40], [70, 220, 140], [255, 120, 30],
                                                    [180, 90, 255], [250, 250, 250], [40, 40, 60]]))
            if rng.random() < 0.5:      # lattina
                g.rounded_rectangle((x, y + 14, x + 26, y + 54), 4, fill=col)
                g.rectangle((x, y + 26, x + 26, y + 36), fill=(255, 255, 255))
            else:                       # bottiglia
                g.rounded_rectangle((x + 6, y + 4, x + 20, y + 16), 3, fill=col)
                g.rounded_rectangle((x + 1, y + 14, x + 25, y + 54), 6, fill=col)
                g.rectangle((x + 1, y + 30, x + 25, y + 40), fill=(255, 255, 255))
            g.rectangle((x + 2, y + 60, x + 24, y + 66), fill=(255, 60, 60) if rng.random() < 0.3 else (40, 200, 90))
        g.rectangle((16, y + 56, W - 16, y + 58), fill=(170, 180, 200))
    # pulsantiera, monete, sportello
    g.rounded_rectangle((W - 92, 352, W - 20, 430), 6, fill=(30, 30, 40))
    g.rectangle((W - 84, 360, W - 28, 380), fill=(40, 255, 160))
    for i in range(3):
        g.ellipse((W - 84 + i * 20, 392, W - 70 + i * 20, 406), fill=(220, 220, 230))
    g.rounded_rectangle((24, 440, W - 24, 496), 6, fill=(18, 18, 26))
    g.rectangle((34, 448, W - 34, 458), fill=(60, 60, 75))
    g.rounded_rectangle((24, 356, 120, 420), 4, fill=tuple(int(v * 160) for v in corpo))
    out = np.asarray(pil).astype(F) / 255
    out *= D.grana(H, W, 75 + k, 0.05)[..., None]
    return out


def neon_distributori():
    img = np.concatenate([distributore(k) for k in range(4)], axis=1)
    salva_rgb('neon_distributori.webp', img, 90)


# =============================================================================================
# Asfalto (si ripete)
# =============================================================================================
def neon_asfalto():
    N = 512
    grana = D.rumore(N, N, 3, 11, ottave=2, ripeti=True)
    macchie = D.rumore(N, N, 90, 12, ottave=4, ripeti=True)
    sassi = np.zeros((N, N), F)
    rng = np.random.default_rng(13)
    for _ in range(2600):
        x, y = rng.random() * N, rng.random() * N
        r = 0.6 + rng.random() ** 3 * 2.2
        v = 0.4 + rng.random() * 0.6
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                cv2.circle(sassi, (int((x + dx) * 4), int((y + dy) * 4)), int(r * 4), v, -1, cv2.LINE_AA, 2)
    crepe = np.zeros((N, N), np.uint8)
    for _ in range(7):
        x, y = rng.random() * N, rng.random() * N
        a = rng.random() * math.pi * 2
        pts = []
        for _ in range(16):
            pts.append((x, y))
            a += (rng.random() - 0.5) * 0.9
            x += math.cos(a) * 9
            y += math.sin(a) * 9
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                p = np.int32([[(px + dx) * 16, (py + dy) * 16] for px, py in pts]).reshape(-1, 1, 2)
                cv2.polylines(crepe, [p], False, 255, 1, cv2.LINE_AA, 4)
    crepe = crepe.astype(F) / 255
    R = 0.5 * (0.84 + 0.22 * grana + 0.18 * (macchie - 0.5) + 0.3 * sassi - 0.35 * crepe)
    G = np.clip(sassi * 0.9 + (grana - 0.5) * 0.3, 0, 1)
    B = np.clip(crepe + D.ss(0.62, 0.75, macchie) * 0.6, 0, 1)
    salva_rgb('neon_asfalto.webp', np.stack([R, G, B], -1), 88)


# =============================================================================================
# Abisso: caustiche (rete di Voronoi deformata, si ripete) e granelli di sabbia
# =============================================================================================
def onda_periodica(N, seme, termini=7, kmax=4):
    """Campo liscio periodico su [0,1)² (somma di onde con frequenze intere): deforma senza cuciture."""
    rng = np.random.default_rng(seme)
    yy, xx = np.mgrid[0:N, 0:N].astype(F) / N
    out = np.zeros((N, N), F)
    for _ in range(termini):
        kx, ky = (int(v) for v in rng.integers(-kmax, kmax + 1, 2))
        if kx == 0 and ky == 0:
            kx = 1
        out += (np.sin(2 * math.pi * (kx * xx + ky * yy) + rng.random() * 6.283) / math.hypot(kx, ky)).astype(F)
    return out / (np.abs(out).max() + 1e-6)


def voronoi_periodico(N, k, seme, deforma=0.0, jitter=0.42):
    """F1 e F2 (distanze dai due punti più vicini) per una griglia k×k di punti mossi a caso: celle uniformi, si ripete."""
    rng = np.random.default_rng(seme)
    gy, gx = np.mgrid[0:k, 0:k].astype(F)
    P = np.stack([(gx + 0.5 + (rng.random((k, k)) - 0.5) * 2 * jitter) / k,
                  (gy + 0.5 + (rng.random((k, k)) - 0.5) * 2 * jitter) / k], -1).reshape(-1, 2)
    yy, xx = np.mgrid[0:N, 0:N].astype(F) / N
    if deforma:
        xx = xx + onda_periodica(N, seme + 1) * deforma
        yy = yy + onda_periodica(N, seme + 2) * deforma
    f1 = np.full((N, N), 9, F)
    f2 = np.full((N, N), 9, F)
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            for q in P:
                d = np.sqrt((xx - q[0] - ox) ** 2 + (yy - q[1] - oy) ** 2)
                f2 = np.where(d < f1, f1, np.minimum(f2, d))
                f1 = np.minimum(f1, d)
    return f1, f2


def abisso_caustiche():
    N = 512
    out = []
    for seme, k in ((21, 6), (22, 9)):
        f1, f2 = voronoi_periodico(N, k, seme, deforma=0.035)
        e = (f2 - f1) * k                                  # in celle: 0 sul bordo
        linea = (1 - D.ss(0.0, 0.075, e)) ** 1.5
        alone = 1 - D.ss(0.0, 0.3, e)
        vivo = 0.6 + 0.4 * (onda_periodica(N, seme + 7, kmax=3) * 0.5 + 0.5)    # tratti più accesi e più spenti
        c = (linea * 0.9 + alone * 0.25) * vivo
        c = D.sfoca(c, 0.7)
        out.append(np.clip(c / np.percentile(c, 99.7), 0, 1))
    gr = D.rumore(N, N, 2.5, 23, ottave=2, ripeti=True)
    puntini = np.zeros((N, N), F)
    rng = np.random.default_rng(24)
    for _ in range(1400):
        x, y = rng.random() * N, rng.random() * N
        v = rng.random()
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                cv2.circle(puntini, (int((x + dx) * 4), int((y + dy) * 4)), int((0.5 + rng.random()) * 4), v, -1, cv2.LINE_AA, 2)
    sab = np.clip(0.5 + (gr - 0.5) * 0.5 + (puntini - 0.4) * 0.35, 0, 1)
    salva_rgb('abisso_caustiche.webp', np.stack([out[0], out[1], sab], -1), senza_perdita=True)


# =============================================================================================
# Abisso: gorgonie a ventaglio (un merletto fitto e piatto, con le nervature che si aprono dal piede)
# =============================================================================================
def voronoi_griglia(W, H, passo, seme, jitter=0.45):
    """F1 e F2 (in pixel) per una griglia di punti mossi a caso, cercando solo nelle celle vicine."""
    rng = np.random.default_rng(seme)
    nx, ny = int(W / passo) + 3, int(H / passo) + 3
    jx = (rng.random((ny, nx)) - 0.5) * 2 * jitter
    jy = (rng.random((ny, nx)) - 0.5) * 2 * jitter
    yy, xx = np.mgrid[0:H, 0:W].astype(F)
    cx = (xx / passo).astype(np.int32)
    cy = (yy / passo).astype(np.int32)
    f1 = np.full((H, W), 1e9, F)
    f2 = np.full((H, W), 1e9, F)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            gx = np.clip(cx + ox, 0, nx - 1)
            gy = np.clip(cy + oy, 0, ny - 1)
            d = np.hypot(xx - (gx + 0.5 + jx[gy, gx]) * passo, yy - (gy + 0.5 + jy[gy, gx]) * passo).astype(F)
            f2 = np.where(d < f1, f1, np.minimum(f2, d))
            f1 = np.minimum(f1, d)
    return f1, f2


def ventaglio(seme, W=512, H=512):
    rng = np.random.default_rng(seme)
    K = 2                                                   # lavoro a risoluzione doppia, poi riduco
    w, h = W * K, H * K
    bx, by = (W / 2 + (rng.random() - 0.5) * 24) * K, (H - 20) * K
    R = (H - 40) * (0.86 + rng.random() * 0.1) * K
    apertura = 1.12 + rng.random() * 0.18                   # mezza apertura (radianti dalla verticale)
    yy, xx = np.mgrid[0:h, 0:w].astype(F)
    dx, dy = xx - bx, by - yy
    rho = np.sqrt(dx * dx + dy * dy)
    th = np.arctan2(dx, dy)
    f = rng.random(3) * 6.283
    bordoR = lambda t: R * (0.84 + 0.07 * np.sin(3 * t + f[0]) + 0.04 * np.sin(7 * t + f[1]) + 0.025 * np.sin(13 * t + f[2])) \
        * np.clip(1 - (t / apertura) ** 2, 0, 1) ** 0.3
    bordo = bordoR(th)
    dentro = (1 - D.ss(-3.0 * K, 2.0 * K, rho - bordo)) * (np.abs(th) < apertura)
    # il merletto: celle di ~13 px con i bordi sottili, un po' più fitte vicino al piede
    f1, f2 = voronoi_griglia(w, h, 13 * K, seme + 3)
    e = f2 - f1
    rete = 1 - D.ss(0.7 * K, 1.9 * K, e)
    buchi = D.ss(0.28, 0.4, D.rumore(h, w, 60 * K, seme + 4, ottave=3))     # qualche zona più rada
    rete *= 0.55 + 0.45 * buchi
    T = Tela(w, h)
    # il piede e le nervature principali, che si dividono andando verso il bordo
    T.linea([(bx, by + 10 * K), (bx, by - 26 * K)], 9 * K)

    def nervatura(t0, r0, sp, liv):
        pts = []
        t = t0
        r = r0
        fine = float(bordoR(np.array(t))) * (0.97 - rng.random() * 0.05)
        while r < fine:
            pts.append((bx + math.sin(t) * r, by - math.cos(t) * r))
            r += 9 * K
            t += (rng.random() - 0.5) * 0.03
        if len(pts) > 1:
            T.linea(pts, sp)
        if liv < 2:
            for _ in range(1 + int(rng.random() < 0.5)):
                rr = r0 + (fine - r0) * (0.3 + rng.random() * 0.35)
                d = 1 if rng.random() < 0.5 else -1
                nervatura(t0 + d * (0.08 + rng.random() * 0.1), rr, max(1.6 * K, sp * 0.62), liv + 1)

    n = 7 + int(rng.random() * 3)
    for k in range(n):
        t0 = (-apertura + 2 * apertura * (k + 0.5) / n) * 0.78 + (rng.random() - 0.5) * 0.06
        nervatura(t0, 20 * K, 4.4 * K, 0)
    rami = T.mappa()
    a = np.clip(np.maximum(rete * dentro * 0.92, rami * 1.25), 0, 1)
    lum = 0.66 + 0.3 * np.clip(rho / R, 0, 1) + 0.1 * (D.rumore(h, w, 30 * K, seme + 5) - 0.5)
    rgb = np.stack([lum, lum * 0.97, lum * 0.95], -1)
    rgb = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)
    return rgb, a


def abisso_ventagli():
    rgb = np.zeros((1024, 1024, 3), F)
    a = np.zeros((1024, 1024), F)
    for k in range(4):
        r, al = ventaglio(41 + k)
        y, x = (k // 2) * 512, (k % 2) * 512
        rgb[y:y + 512, x:x + 512] = r
        a[y:y + 512, x:x + 512] = al
    D.salva('abisso_ventagli.webp', rgb, a, 90)


# =============================================================================================
# Abisso: pietra dell'arco e delle rovine (si ripete in x e in y)
# =============================================================================================
def rumore_periodico(N, celle, seme, ottave=4, pers=0.5, celle_y=None):
    """fBm di rumore a valori che si ripete in x e in y (celle: celle per lato dell'ottava più grande), 0…1 circa."""
    rng = np.random.default_rng(seme)
    out = np.zeros((N, N), F)
    a, tot = 1.0, 0.0
    nx, ny = celle, celle_y or celle
    for _ in range(ottave):
        g = np.tile(rng.random((ny, nx)).astype(F), (3, 3))
        up = cv2.resize(g, (3 * N, 3 * N), interpolation=cv2.INTER_CUBIC)
        out += a * up[N:2 * N, N:2 * N]
        tot += a
        a *= pers
        nx, ny = min(nx * 2, N), min(ny * 2, N)
    out /= tot
    m, s = out.mean(), out.std() + 1e-6
    return np.clip(0.5 + (out - m) / s * 0.18, 0, 1).astype(F)


def voronoi_rete(N, k, seme, jitter=0.45, deforma=0.0):
    """F1 e F2 (in celle) per una griglia periodica k×k di punti mossi a caso: si ripete, cerca solo le celle vicine."""
    rng = np.random.default_rng(seme)
    jx = ((rng.random((k, k)) - 0.5) * 2 * jitter).astype(F)
    jy = ((rng.random((k, k)) - 0.5) * 2 * jitter).astype(F)
    yy, xx = np.mgrid[0:N, 0:N].astype(F)
    xx = (xx + 0.5) * (k / N)
    yy = (yy + 0.5) * (k / N)
    if deforma:
        xx = xx + onda_periodica(N, seme + 1) * deforma * k
        yy = yy + onda_periodica(N, seme + 2) * deforma * k
    cx, cy = np.floor(xx).astype(np.int32), np.floor(yy).astype(np.int32)
    f1 = np.full((N, N), 9, F)
    f2 = np.full((N, N), 9, F)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            gx, gy = cx + ox, cy + oy
            px = gx + 0.5 + jx[gy % k, gx % k]
            py = gy + 0.5 + jy[gy % k, gx % k]
            d = np.hypot(xx - px, yy - py).astype(F)
            f2 = np.where(d < f1, f1, np.minimum(f2, d))
            f1 = np.minimum(f1, d)
    return f1, f2


def abisso_pietra():
    N = 512
    grandi = rumore_periodico(N, 3, 61, ottave=5)
    medie = rumore_periodico(N, 10, 62, ottave=3)
    grana = rumore_periodico(N, 90, 63, ottave=2)
    vene = rumore_periodico(N, 2, 64, ottave=4, celle_y=12)          # strati del sedimento, appena accennati
    R = 0.5 + (grandi - 0.5) * 1.05 + (medie - 0.5) * 0.55 + (grana - 0.5) * 0.22 + (D.creste(vene) - 0.45) * 0.16
    # crepe: pochi bordi di celle di Voronoi deformate, larghe dove il rumore lo vuole, e qualche capello sottile
    f1, f2 = voronoi_rete(N, 3, 65, deforma=0.09)
    larga = 0.012 + 0.03 * rumore_periodico(N, 6, 73, ottave=2)
    crepa = (1 - D.ss(0.0, larga, f2 - f1)) * D.ss(0.5, 0.62, rumore_periodico(N, 4, 66, ottave=3))
    f1, f2 = voronoi_rete(N, 6, 67, deforma=0.07)
    crepa2 = (1 - D.ss(0.0, 0.022, f2 - f1)) * D.ss(0.58, 0.68, rumore_periodico(N, 5, 68, ottave=3))
    # buchi: alveoli di misure diverse, radi, a gruppi
    f1, _ = voronoi_rete(N, 22, 69, jitter=0.45, deforma=0.02)
    r0 = 0.04 + 0.16 * D.ss(0.35, 0.8, rumore_periodico(N, 22, 74, ottave=1))
    buchi = (1 - D.ss(r0, r0 + 0.1, f1)) * D.ss(0.6, 0.72, rumore_periodico(N, 7, 70, ottave=2))
    G = D.sfoca(np.clip(1 - crepa * 0.8 - crepa2 * 0.45 - buchi * 0.7, 0, 1), 0.7)
    # croste di alghe coralline: noduli irregolari, raggruppati a chiazze dal bordo sfrangiato
    f1, _ = voronoi_rete(N, 16, 71, jitter=0.45, deforma=0.05)
    rr = 0.18 + 0.2 * rumore_periodico(N, 16, 75, ottave=2)
    noduli = 1 - D.ss(rr, rr + 0.18, f1)
    chiazze = D.ss(0.47, 0.6, rumore_periodico(N, 4, 72, ottave=5))
    B = D.sfoca(np.clip(chiazze * (0.25 + noduli * 0.75), 0, 1), 0.8)
    salva_rgb('abisso_pietra.webp', np.stack([np.clip(R, 0, 1), G, B], -1), senza_perdita=True)


# =============================================================================================
# Abisso: le sagome oltre il ciglio, dipinte su tre archi di cilindro (guglie, colonnato, muro con la finestra…)
# =============================================================================================
class Strato:
    """Un arco di cilindro dipinto sulla tela uniforme nell'angolo: θ in gradi (0 = dritto, + a destra), misure in metri."""

    def __init__(self, R, y0, y1, W, H, seme):
        self.R = R
        self.arco = D.Arco(R, y0, y1, W, H)
        self.tela = D.TelaArco(self.arco)
        h, w = self.tela.H, self.tela.W
        self.A = np.zeros((h, w), np.uint8)     # copertura
        self.C = np.zeros((h, w), np.uint8)     # coralli (tinta calda)
        self.K = np.zeros((h, w), np.uint8)     # fusti delle colonne (scanalature)
        self.J = np.zeros((h, w), np.uint8)     # giunti tra i blocchi (linee scure)
        self.rng = np.random.default_rng(seme)
        self.seme = seme

    def pt(self, th, dx, y):
        x, yy = self.tela.px(th + dx / self.R * 57.29578, y)
        return (float(x), float(yy))

    def poli(self, th, pts, quale='A', v=255):
        arr = np.round(np.asarray([self.pt(th, a, b) for a, b in pts], np.float64) * 16).astype(np.int32).reshape(-1, 1, 2)
        cv2.fillPoly(getattr(self, quale), [arr], v, lineType=cv2.LINE_AA, shift=4)

    def linea(self, th, pts, sp_m, quale='J', v=255):
        arr = np.round(np.asarray([self.pt(th, a, b) for a, b in pts], np.float64) * 16).astype(np.int32).reshape(-1, 1, 2)
        cv2.polylines(getattr(self, quale), [arr], False, v, thickness=max(1, int(round(sp_m * self.tela.Ky))), lineType=cv2.LINE_AA, shift=4)

    def profilo(self, n, ampiezza, nodi):
        k = self.rng.normal(0, 1, nodi + 2)
        return np.interp(np.linspace(0, 1, n), np.linspace(0, 1, nodi + 2), k) * ampiezza

    def scarpata(self, y_cresta, ruvido, y_fondo):
        """la scarpata che scende nel blu, lungo tutto l'arco"""
        ths = np.linspace(-112, 112, 900)
        ys = y_cresta + self.profilo(900, ruvido, 60) + self.profilo(900, ruvido * 0.25, 160)
        m = self.R / 57.29578
        self.poli(0, [(t * m, y) for t, y in zip(ths, ys)] + [(112 * m, y_fondo), (-112 * m, y_fondo)])

    def guglia(self, th, y0, y1, w0, storta=0.0, spalle=2, coralli=0, cima=None):
        """guglia di roccia: fianchi a tratti dritti con qualche ripiano che sporge, cima a punta, rotta o doppia"""
        rng, h = self.rng, y1 - y0
        cima = cima or ['punta', 'rotta', 'doppia'][int(rng.integers(0, 3))]
        lati, ripiani = [], []
        for segno in (-1, 1):
            pts, y = [], y0
            while y < y1 - h * 0.08:
                t = (y - y0) / h
                m = w0 / 2 * (1 - 0.84 * t) * rng.uniform(0.82, 1.15)
                if 0.15 < t < 0.8 and rng.random() < 0.12 * spalle:
                    sp = w0 / 2 * rng.uniform(0.18, 0.4)
                    pts += [(m, y), (m + sp, y + h * 0.012), (m + sp * 0.8, y + h * 0.035), (m * 0.9, y + h * 0.05)]
                    ripiani.append((segno * (m + sp * 0.5), y + h * 0.035))
                    y += h * 0.05
                else:
                    pts.append((m, y))
                y += h * rng.uniform(0.05, 0.13)
            fine = w0 / 2 * 0.16 * rng.uniform(0.7, 1.3)
            pts.append((fine, y1 - h * 0.05))
            # ruvido: ogni tratto spezzato in tre con un poco di rumore
            fitti = []
            for (xa, ya), (xb, yb) in zip(pts[:-1], pts[1:]):
                for k in range(3):
                    f = k / 3
                    fitti.append((xa + (xb - xa) * f + (rng.random() - 0.5) * w0 * 0.035 * (k > 0), ya + (yb - ya) * f))
            fitti.append(pts[-1])
            lati.append([(segno * x + storta * (yy - y0) ** 2 / h, yy) for x, yy in fitti])
        xs = storta * h
        if cima == 'punta':
            top = [(xs + rng.uniform(-0.1, 0.1) * w0, y1)]
        elif cima == 'rotta':
            top = [(xs - w0 * 0.07, y1 - h * 0.02), (xs - w0 * 0.02, y1 - h * 0.035), (xs + w0 * 0.05, y1 - h * 0.06)]
        else:
            top = [(xs - w0 * 0.06, y1), (xs - w0 * 0.01, y1 - h * 0.05), (xs + w0 * 0.04, y1 - h * 0.025)]
        self.poli(th, lati[0] + top + lati[1][::-1])
        for k in range(coralli):
            if k == 0:
                self.corallo(th, top[0][0], top[0][1] - h * 0.01, rng.uniform(0.5, 0.8) * max(1.0, w0 / 8), 'ventaglio' if rng.random() < 0.6 else 'cespuglio')
            elif ripiani:
                x, y = ripiani[int(rng.integers(0, len(ripiani)))]
                self.corallo(th, x, y, rng.uniform(0.5, 0.9) * max(0.8, w0 / 10), ['tavola', 'cespuglio', 'mensola'][int(rng.integers(0, 3))])

    def corallo(self, th, x, y, s, tipo=None):
        rng = self.rng
        tipo = tipo or ['tavola', 'ventaglio', 'cespuglio'][int(rng.integers(0, 3))]
        pezzi = []
        if tipo == 'tavola':
            pezzi.append([(x - s * 0.07, y - s * 0.2), (x + s * 0.07, y - s * 0.2), (x + s * 0.05, y + s * 0.3), (x - s * 0.05, y + s * 0.3)])
            pezzi.append([(x + math.cos(a) * s * 0.8, y + s * 0.3 + math.sin(a) * s * (0.12 if math.sin(a) > 0 else 0.06)) for a in np.linspace(0, 2 * math.pi, 28)])
        elif tipo == 'mensola':
            pezzi.append([(x + math.cos(a) * s * 0.8, y + math.sin(a) * s * (0.18 if math.sin(a) > 0 else 0.07)) for a in np.linspace(0, 2 * math.pi, 24)])
        elif tipo == 'ventaglio':
            ap = rng.uniform(1.0, 1.35)
            pezzi.append([(x, y - s * 0.1)] + [(x + math.sin(a) * s * (0.92 + 0.08 * rng.random()), y + math.cos(a) * s * (0.92 + 0.08 * rng.random())) for a in np.linspace(-ap, ap, 22)])
        else:
            for _ in range(7):
                a = rng.uniform(-1.1, 1.1)
                cx, cy, rr = x + math.sin(a) * s * 0.45, y + math.cos(a) * s * 0.4, s * rng.uniform(0.18, 0.3)
                pezzi.append([(cx + math.cos(b) * rr, cy + math.sin(b) * rr) for b in np.linspace(0, 2 * math.pi, 12)])
        for p in pezzi:
            self.poli(th, p)
            self.poli(th, p, 'C')

    def colonna(self, th, dx, y0, alta, r, rotta=0.0, capitello=True):
        rng, top = self.rng, y0 + alta
        if rotta > 0:
            xs = np.linspace(-r, r, 7)
            segno = 1 if rng.random() < 0.5 else -1
            cima = [(dx + x, top + segno * rotta * x / r * 0.5 + rng.uniform(-0.12, 0.12) * r) for x in xs]
        else:
            cima = [(dx - r * 0.93, top), (dx + r * 0.93, top)]
        pts = [(dx - r, y0)] + cima + [(dx + r, y0)]
        self.poli(th, pts)
        self.poli(th, pts, 'K')
        if capitello and rotta <= 0:
            self.poli(th, [(dx - r * 1.02, top - 0.04), (dx + r * 1.02, top - 0.04), (dx + r * 1.3, top + r * 0.42), (dx - r * 1.3, top + r * 0.42)])
            self.poli(th, [(dx - r * 1.45, top + r * 0.4), (dx + r * 1.45, top + r * 0.4), (dx + r * 1.45, top + r * 0.78), (dx - r * 1.45, top + r * 0.78)])
            self.linea(th, [(dx - r * 1.45, top + r * 0.41), (dx + r * 1.45, top + r * 0.41)], 0.05)
            return top + r * 0.78
        return top

    def gradoni(self, th, x0, x1, y_top, n, alzata, rientro):
        rng = self.rng
        for k in range(n):
            a, b = x0 + k * rientro * rng.uniform(0.8, 1.2), x1 - k * rientro * rng.uniform(0.8, 1.2)
            ya, yb = y_top - (n - k) * alzata, y_top - (n - k - 1) * alzata
            # spigolo rotto qua e là: una tacca nel bordo di sopra
            ta = rng.uniform(a + 1, b - 2)
            tw = rng.uniform(0.6, 1.4)
            self.poli(th, [(a, ya - 2), (a, yb), (ta, yb), (ta + 0.2, yb - alzata * 0.45), (ta + tw, yb - alzata * 0.4), (ta + tw + 0.15, yb), (b, yb), (b, ya - 2)])
            self.linea(th, [(a, yb - 0.02), (b, yb - 0.02)], 0.06)
            x = a + rng.uniform(0.5, 1.4)
            while x < b - 0.4:
                self.linea(th, [(x, ya), (x, yb)], 0.05)
                x += rng.uniform(1.2, 2.0)

    def muro(self, th, x0, x1, y0, ysx, ydx, finestra=None, corso=0.75):
        rng = self.rng
        pts, x = [(x0, y0)], x0
        while x < x1 - 0.1:
            w = min(x1 - x, rng.uniform(0.9, 1.7))
            f = (x + w / 2 - x0) / (x1 - x0)
            yt = y0 + max(1, round((ysx + (ydx - ysx) * f - y0) / corso + rng.uniform(-0.8, 0.8))) * corso
            pts += [(x, yt), (x + w, yt)]
            x += w
        pts.append((x1, y0))
        self.poli(th, pts)
        # i corsi dei blocchi: orizzontali e giunti verticali sfalsati
        y, k = y0 + corso, 0
        ymax = max(p[1] for p in pts)
        while y < ymax:
            self.linea(th, [(x0, y), (x1, y)], 0.05)
            xx = x0 + (0.6 if k % 2 else 1.2)
            while xx < x1:
                self.linea(th, [(xx, y - corso), (xx, y)], 0.05)
                xx += rng.uniform(1.4, 1.9)
            y += corso
            k += 1
        if finestra:
            cx, yb, w, h = finestra
            arco = [(cx - w / 2, yb), (cx - w / 2, yb + h - w / 2)]
            arco += [(cx + w / 2 * math.cos(a), yb + h - w / 2 + w / 2 * math.sin(a)) for a in np.linspace(math.pi, 0, 14)]
            arco += [(cx + w / 2, yb)]
            self.poli(th, arco, 'A', 0)

    def acquedotto(self, th, x0, campate, luce, pila, y0, y_imposta, y_cima, rotta):
        """arcate: pile larghe 'pila', campate larghe 'luce'; la campata 'rotta' ha il piano crollato"""
        larg = campate * (luce + pila) + pila
        self.poli(th, [(x0, y0), (x0, y_cima), (x0 + larg, y_cima), (x0 + larg, y0)])
        for k in range(campate):
            a = x0 + pila + k * (luce + pila)
            arco = [(a, y0 - 1), (a, y_imposta)] + [(a + luce / 2 + luce / 2 * math.cos(t), y_imposta + luce / 2 * math.sin(t)) for t in np.linspace(math.pi, 0, 12)] + [(a + luce, y0 - 1)]
            self.poli(th, arco, 'A', 0)
            if k == rotta:
                self.poli(th, [(a - 0.2, y_imposta + luce * 0.42), (a + luce * 0.3, y_cima + 0.1), (a + luce * 0.75, y_cima + 0.1), (a + luce + 0.2, y_imposta + luce * 0.3), (a + luce + 0.2, y_cima + 2), (a - 0.2, y_cima + 2)], 'A', 0)
        self.linea(th, [(x0, y_cima - 0.6), (x0 + larg, y_cima - 0.6)], 0.15)

    def componi(self, y_buio, y_chiaro, bordo=1.0):
        A = self.A.astype(F) / 255
        C = self.C.astype(F) / 255 * A
        K = self.K.astype(F) / 255
        J = self.J.astype(F) / 255
        h, w = A.shape
        V = 0.16 + 0.26 * D.ss(y_buio, y_chiaro, self.tela.Y)
        V = V + D.bordi_luce(A, (0, -1), largo=8, morbido=4) * 0.3
        V = V + D.bordi_luce(A, (0, -1), largo=2, morbido=0.8) * 0.5 * bordo
        V = V + D.bordi_luce(A, (-0.45, -0.9), largo=2, morbido=0.8) * 0.2 * bordo
        V = V + (D.rumore(h, w, 22, self.seme + 5, ottave=4) - 0.5) * 0.2
        Xm = self.tela.TH * self.R / 57.29578
        V = V + np.sin(Xm * 2 * math.pi / 0.3) * 0.05 * K
        V = V - J * 0.12
        img = np.stack([np.clip(V, 0, 1), np.clip(C, 0, 1), np.clip(V, 0, 1), A], -1)
        return np.clip(self.tela.al_livello(img), 0, 1)


def lontano_vicino():
    S = Strato(62, -14, 22, 2048, 640, 81)
    S.scarpata(-3.2, 1.2, -14)
    for th, y1, w0 in [(-100, 4, 10), (-88, 6, 9), (-75, 9, 8), (-64, 5, 10), (64, 6, 10), (77, 9, 8), (90, 5, 9), (101, 4, 10)]:
        S.guglia(th, -9, y1, w0, coralli=1)
    S.guglia(-44, -10, 9, 9, coralli=3)
    S.guglia(-37.5, -10, 16, 10, storta=0.03, spalle=3, coralli=4)
    S.guglia(-32, -10, 10.5, 7, coralli=2)
    S.muro(-25.5, -1.7, 1.7, -6, 9.2, 6.4)                         # torre crollata
    # colonnato sui gradoni (si vede nel varco tra la parete sinistra e l'arco)
    S.gradoni(-15, -5.2, 5.2, -2.0, 3, 0.55, 0.7)
    t1 = S.colonna(-15, -3.7, -2.0, 7.4, 0.58)
    S.colonna(-15, -1.55, -2.0, 4.6, 0.56, rotta=0.9)
    S.colonna(-15, 0.6, -2.0, 7.4, 0.58)
    S.colonna(-15, 2.7, -2.0, 2.3, 0.57, rotta=0.6)
    S.colonna(-15, 4.4, -2.0, 5.8, 0.55, rotta=1.1)
    S.poli(-15, [(-4.5, t1), (1.5, t1), (1.75, t1 + 0.35), (1.45, t1 + 0.55), (1.55, t1 + 0.8), (-4.5, t1 + 0.8)])
    S.linea(-15, [(-4.5, t1 + 0.42), (1.6, t1 + 0.42)], 0.06)
    S.corallo(-15, -2.6, t1 + 0.8, 0.9, 'ventaglio')
    S.corallo(-15, 0.9, t1 + 0.8, 0.7, 'cespuglio')
    # dentro l'arco: terrazze che scendono, una colonna spezzata e un moncone
    S.gradoni(-1, -7.5, 6.5, -1.1, 2, 0.6, 1.3)
    S.colonna(-3.6, 0, -1.1, 3.6, 0.55, rotta=0.7)
    S.colonna(4.2, 0, -1.1, 1.3, 0.55, rotta=0.4)
    # il muro con la finestra ad arco (nel varco a destra dell'arco) e due blocchi caduti
    S.muro(15.5, -4.6, 4.4, -5, 7.6, 2.4, finestra=(-0.5, 0.0, 2.2, 4.4))
    S.poli(15.5, [(4.9, -3.0), (6.2, -3.0), (6.3, -2.2), (5.0, -2.1)])
    S.poli(15.5, [(6.6, -3.0), (7.4, -3.0), (7.5, -2.5), (6.7, -2.4)])
    S.corallo(15.5, -3.6, 7.0, 0.8, 'cespuglio')
    S.guglia(26, -10, 13, 8.5, coralli=3)
    S.guglia(31.5, -10, 9, 7, coralli=2)
    S.guglia(41, -10, 7.5, 14, spalle=3, coralli=4)
    top = S.colonna(54, -1.3, -3, 5.2, 0.5)
    S.colonna(54, 1.4, -3, 3.4, 0.5, rotta=0.7)
    S.gradoni(54, -3, 3, -3, 1, 0.6, 0)
    return S.componi(-6, 14)


def lontano_medio():
    S = Strato(112, -24, 44, 1024, 384, 82)
    S.scarpata(-7, 2.5, -24)
    for th, y1, w0, st in [(-70, 22, 16, 0.0), (-52, 30, 14, 0.02), (-33, 38, 15, 0.04), (-21, 24, 11, -0.02), (9, 31, 12, 0.03),
                           (27, 41, 16, -0.03), (47, 28, 14, 0.0), (68, 24, 15, 0.02), (-90, 18, 18, 0.0), (88, 20, 18, 0.0)]:
        S.guglia(th, -18, y1, w0, storta=st, spalle=3, coralli=0)
    S.acquedotto(-7.5, -12, 4, 4.6, 1.7, -9, 4, 11.5, 2)
    return S.componi(-14, 30, bordo=0.8)


def lontano_lontano():
    S = Strato(185, -36, 74, 1024, 384, 83)
    S.scarpata(-14, 4, -36)
    for th, y1, w0, st in [(-80, 40, 28, 0.0), (-58, 48, 26, 0.02), (-38, 62, 24, 0.03), (-16, 44, 20, -0.02), (14, 66, 26, 0.02),
                           (36, 52, 22, -0.03), (60, 46, 24, 0.0), (82, 40, 28, 0.0)]:
        S.guglia(th, -28, y1, w0, storta=st, spalle=3, coralli=0)
    S.poli(1, [(-17, -20), (-16, 8), (-14.5, 12), (-15, 17), (-12, 21), (-6, 22.5), (-3, 21.5), (4, 23), (9, 21.8), (12, 18), (13.5, 11), (16, 6), (17, -20)])     # una mesa
    return S.componi(-20, 50, bordo=0.6)


def abisso_lontano():
    out = np.zeros((1024, 2048, 4), F)
    out[0:640] = lontano_vicino()
    out[640:1024, 0:1024] = lontano_medio()
    out[640:1024, 1024:2048] = lontano_lontano()
    # margini vuoti tra un livello e l'altro (niente sbavature col filtro e le mipmap)
    out[634:646, :, 3] = 0
    out[640:, 1020:1028, 3] = 0
    D.salva('abisso_lontano.webp', out[..., :3], out[..., 3], 92)


if __name__ == '__main__':
    quali = sys.argv[1] if len(sys.argv) > 1 else 'tutte'
    if quali in ('neon', 'tutte'):
        neon_insegne()
        neon_distributori()
        neon_asfalto()
    if quali in ('abisso', 'tutte'):
        abisso_caustiche()
        abisso_ventagli()
    if quali in ('abisso', 'abisso2', 'tutte'):
        abisso_pietra()
        abisso_lontano()
