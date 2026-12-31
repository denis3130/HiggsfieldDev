"""Etichette, pannelli e schermi disegnati per gli arredi medici: testi generici in italiano, nessun marchio vero."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter


def car(n, peso='Regular'): return ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{peso}.otf', n)


def aperta(w, h, fondo): I = Image.new('RGB', (w, h), fondo); return I, ImageDraw.Draw(I)


def pronta(I): return np.asarray(I.convert('RGB'), np.float32) / 255


def scritto(d, x, y, n, rng, col=(30, 36, 92), alto=3.2, largo=2):
    """Riga scritta a mano, illeggibile."""
    p = [(x + k * 5, y + float(rng.normal(0, alto))) for k in range(n)]
    for i in range(0, len(p) - 1):
        if i % 7 != 6: d.line((p[i], p[i + 1]), fill=col, width=largo)


def barre(d, x, y, w, h, seme):
    rng = np.random.default_rng(seme); q = x
    while q < x + w: s = int(rng.integers(1, 5)); d.rectangle((q, y, q + s - 1, y + h), fill=(24, 24, 26)); q += s + int(rng.integers(1, 5))


def sacca(titolo, sotto, ml, colore=(34, 76, 130), fondo=(206, 214, 214)):
    """Stampa sulla sacca da infusione: titolo, tacche dei millilitri, riquadro a mano."""
    I, d = aperta(460, 780, fondo); d.rectangle((40, 60, 420, 74), fill=colore); g = 37
    while d.textlength(titolo, font=car(g, 'Bold')) > 372: g -= 1
    d.text((230, 112), titolo, font=car(g, 'Bold'), fill=colore, anchor='mm'); d.text((230, 156), sotto, font=car(23), fill=colore, anchor='mm'); d.text((230, 206), f'{ml} ml', font=car(46, 'Bold'), fill=colore, anchor='mm')
    for i, t in enumerate(('Uso endovenoso. Sterile e apirogena.', 'Non usare se la soluzione non è limpida', 'o se il contenitore è danneggiato.')): d.text((230, 250 + i * 24), t, font=car(17), fill=colore, anchor='mm')
    n = 8
    for i in range(n + 1): y = 340 + i * 44; d.line((40, y, 40 + (52 if i % 2 == 0 else 30), y), fill=colore, width=4); (i % 2 == 0) and d.text((100, y), f'{ml * i // n if i else 0}', font=car(20, 'SemiBold'), fill=colore, anchor='lm')
    d.rectangle((190, 350, 420, 560), outline=colore, width=3); rng = np.random.default_rng(ml)
    for i, t in enumerate(('Paziente', 'Letto', 'Ora')): d.text((200, 362 + i * 66), t, font=car(17), fill=colore); scritto(d, 206, 402 + i * 66, int(rng.integers(12, 36)), rng, largo=3)
    d.text((230, 590), 'LOTTO 7K214  SCAD. 11/28', font=car(18), fill=colore, anchor='mm'); barre(d, 130, 612, 200, 54, ml); return pronta(I)


def monitor(piatto=False, w=640, h=480):
    """Schermo del monitor dei parametri: tre tracce e i numeri."""
    I, d = aperta(w, h, (3, 6, 9)); V, C, G, B, R = (70, 235, 110), (70, 205, 240), (240, 205, 70), (225, 230, 235), (240, 80, 70); d.rectangle((0, 0, w, 30), fill=(16, 26, 36)); d.text((10, 6), 'LETTO 14', font=car(17, 'SemiBold'), fill=B); d.text((w - 10, 6), '03:47:12', font=car(17, 'SemiBold'), fill=B, anchor='ra'); d.text((230, 6), 'ADULTO', font=car(17), fill=(150, 165, 180)); X = np.arange(0, 440)
    gauss = lambda x, m, s, a: a * np.exp(-((x - m) / s) ** 2); t = (X % 108).astype(float); rng = np.random.default_rng(2)
    ecg = np.zeros(440) if piatto else gauss(t, 24, 6, 7) - gauss(t, 41, 2.2, 9) + gauss(t, 46, 2.6, 62) - gauss(t, 51.5, 2.6, 17) + gauss(t, 76, 9, 13); ecg = ecg + rng.normal(0, .5, 440); pl = np.zeros(440) if piatto else (np.clip(np.sin((t - 20) / 108 * 2 * np.pi), -.2, 1) * 30 + gauss(t, 66, 9, 9)); re = np.zeros(440) if piatto else np.sin(X / 440 * 2 * np.pi * 1.9) * 20
    for i in range(0, 440, 40): d.line((i, 34, i, h - 74), fill=(9, 20, 26))
    for i in range(34, h - 74, 40): d.line((0, i, 440, i), fill=(9, 20, 26))
    for y0, a, col, n in ((150, ecg, V, 'II   x1'), (276, pl, C, 'Pleth'), (372, re, G, 'Resp')):
        for lar, k in ((5, .28), (2, 1.0)): d.line([(float(x), float(y0 - a[x])) for x in X if not 300 < x < 318], fill=tuple(int(c * k) for c in col), width=lar)
        d.text((8, y0 - 78 if y0 < 200 else y0 - 58), n, font=car(15), fill=col)
    d.line((448, 34, 448, h - 74), fill=(40, 54, 66)); q = '---' if piatto else None
    for y0, n, v, u, col, g in ((40, 'FC', q or '58', 'bpm', V, 82), (170, 'SpO2', q or '91', '%', C, 66), (284, 'RESP', q or '11', 'rpm', G, 50), ): d.text((458, y0), n, font=car(18, 'SemiBold'), fill=col); d.text((w - 34, y0 + 14), v, font=car(g, 'SemiBold'), fill=col, anchor='ra'); d.text((w - 6, y0 + 4), u, font=car(13), fill=col, anchor='ra')
    d.line((0, h - 72, w, h - 72), fill=(40, 54, 66)); d.text((10, h - 66), 'PNI  mmHg', font=car(16), fill=B); d.text((10, h - 46), q or '88 / 51', font=car(36, 'SemiBold'), fill=B); d.text((180, h - 30), '' if piatto else '(63)', font=car(20), fill=B); d.text((270, h - 66), 'TEMP  °C', font=car(16), fill=B); d.text((270, h - 46), q or '35.4', font=car(36, 'SemiBold'), fill=B)
    d.rounded_rectangle((430, h - 62, w - 8, h - 10), 6, fill=(150, 26, 22) if piatto else (120, 92, 18)); d.text(((422 + w) / 2, h - 36), 'ASISTOLIA' if piatto else 'SpO2 BASSA', font=car(22, 'Bold'), fill=(255, 240, 230), anchor='mm')
    A = pronta(I); f = pronta(I.filter(ImageFilter.GaussianBlur(5))); return np.clip(A + f * .35, 0, 1)
