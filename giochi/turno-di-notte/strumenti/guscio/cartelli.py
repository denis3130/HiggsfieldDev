"""Segnaletica, targhe, avvisi e manifesti dell'ospedale (tutto inventato), in un atlante solo; piu' il cartello luminoso di uscita e le strisce guida a terra.

    bl strumenti/guscio/cartelli.py

POSTI[nome] = (x0, y0, x1, y1 in punti su 2048 con y verso il basso, larghezza in metri, altezza in metri): lo legge anche costruisci.py."""
import json, math, os, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

N, K = 2048, 2                                  # si disegna al doppio e si rimpicciolisce
OSPEDALE = 'Ospedale Civile Santa Elvira'
PETROLIO, BIANCO, CREMA, ROSSO, VERDE, BLU, GIALLO, NERO = (22, 74, 80), (238, 238, 232), (226, 220, 204), (172, 30, 28), (0, 116, 74), (24, 74, 140), (238, 190, 26), (26, 26, 26)

# nome: (metri larghezza, metri altezza, punti per metro)
MISURE = dict(
    t_degenza=(1.30, .24, 560), t_operatoria=(1.30, .24, 560), t_radiologia=(1.30, .24, 560), t_farmacia=(1.30, .24, 560), t_ambulatorio=(1.30, .24, 560), t_tecnico=(1.30, .24, 560), t_corridoio=(1.30, .24, 560), t_uscita=(1.30, .24, 560),
    direzioni=(1.0, 1.15, 560), accettazione=(1.5, .30, 520), pianta=(.60, .45, 900), donare=(.50, .70, 720), mani=(.30, .42, 860), visite=(.30, .42, 860), turni=(.297, .21, 1000), avviso_a=(.21, .297, 1000), avviso_b=(.21, .297, 1000), avviso_c=(.21, .297, 1000),
    fumare=(.40, .20, 700), estintore=(.20, .30, 700), raggi=(.30, .40, 700), tensione=(.30, .40, 700), vietato=(.30, .40, 700), silenzio=(.35, .16, 700), spingere=(.18, .05, 900), tirare=(.18, .05, 900), allarme=(.12, .12, 900), quadro=(.40, .56, 600),
    n_101=(.16, .16, 900), n_102=(.16, .16, 900), n_103=(.16, .16, 900), n_104=(.16, .16, 900), n_105=(.16, .16, 900), n_106=(.16, .16, 900), biologico=(.20, .20, 700), ossigeno=(.24, .12, 700))


def disponi():
    """Mette i cartelli su righe, dal piu' alto al piu' basso."""
    P = {}; x = y = alto = 4
    for n, (w, h, d) in sorted(MISURE.items(), key=lambda v: -v[1][1] * v[1][2]):
        a, b = round(w * d), round(h * d)
        if x + a + 4 > N: x = 4; y += alto + 6; alto = 0
        P[n] = (x, y, x + a, y + b, w, h); x += a + 6; alto = max(alto, b)
    if y + alto > N: raise SystemExit(f'cartelli: atlante pieno ({y + alto})')
    return P


POSTI = disponi()
F = {'n': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf', 'b': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', 's': '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 'r': '/usr/share/fonts/opentype/inter/Inter-Regular.otf', 'm': '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf'}


class Foglio:
    """Un cartello da disegnare in centimetri (origine in alto a sinistra)."""
    def __init__(s, w, h, d, fondo): s.w, s.h, s.k = w * 100, h * 100, d * K / 100; s.im = Image.new('RGB', (round(w * d) * K, round(h * d) * K), fondo); s.d = ImageDraw.Draw(s.im)
    def car(s, c, cm): return ImageFont.truetype(F[c], max(6, round(cm * s.k)))
    def testo(s, x, y, t, cm, col, c='b', a='la'): s.d.text((x * s.k, y * s.k), t, font=s.car(c, cm), fill=col, anchor=a)
    def largo(s, t, cm, c='b'): return s.d.textlength(t, font=s.car(c, cm)) / s.k
    def adatta(s, t, cm, massimo, c='b'): return cm if s.largo(t, cm, c) <= massimo else cm * massimo / s.largo(t, cm, c)
    def rett(s, x0, y0, x1, y1, col=None, bordo=None, sp=.1, r=0): s.d.rounded_rectangle([v * s.k for v in (x0, y0, x1, y1)], r * s.k, fill=col, outline=bordo, width=max(1, round(sp * s.k)))
    def poli(s, p, col): s.d.polygon([(x * s.k, y * s.k) for x, y in p], fill=col)
    def linea(s, p, col, sp): s.d.line([(x * s.k, y * s.k) for x, y in p], fill=col, width=max(1, round(sp * s.k)), joint='curve')
    def cerchio(s, x, y, r, col=None, bordo=None, sp=.1): s.d.ellipse([(x - r) * s.k, (y - r) * s.k, (x + r) * s.k, (y + r) * s.k], fill=col, outline=bordo, width=max(1, round(sp * s.k)))
    def righe(s, x, y, t, cm, col, largo, c='n', passo=1.32):
        for par in t.split('\n'):
            r = ''
            for p in par.split(' '):
                if s.largo((r + ' ' + p).strip(), cm, c) > largo: s.testo(x, y, r, cm, col, c); y += cm * passo; r = p
                else: r = (r + ' ' + p).strip()
            s.testo(x, y, r, cm, col, c); y += cm * passo
        return y

    def freccia(s, x, y, l, gr, col):
        a = math.radians(gr); u, v = (math.sin(a), -math.cos(a)), (math.cos(a), math.sin(a)); q = lambda f, g: (x + u[0] * f * l + v[0] * g * l, y + u[1] * f * l + v[1] * g * l)
        s.poli([q(.5, 0), q(.02, .44), q(-.10, .30), q(.14, .09), q(-.5, .09), q(-.5, -.09), q(.14, -.09), q(-.10, -.30), q(.02, -.44)], col)

    def marchio(s, x, y, r, col, dentro):                      # croce smussata in un tondo: il marchio dell'ospedale
        s.cerchio(x, y, r, col); a, b = r * .20, r * .60; s.rett(x - a, y - b, x + a, y + b, dentro, r=a * .5); s.rett(x - b, y - a, x + b, y + a, dentro, r=a * .5)


def omino(s, x, y, h, col):
    """Persona che corre verso sinistra, alta h, piedi a y."""
    u = h / 10; P = lambda *v: [(x + a * u, y - b * u) for a, b in v]; s.cerchio(x - 1.2 * u, y - 9.0 * u, .95 * u, col)
    s.linea(P((-.6, 7.4), (.7, 4.3)), col, 2.0 * u); s.linea(P((-.5, 7.4), (-2.3, 6.2), (-3.4, 7.0)), col, .85 * u); s.linea(P((-.2, 7.5), (1.7, 6.7), (2.3, 5.2)), col, .85 * u); s.linea(P((.5, 4.4), (-1.4, 3.3), (-1.7, .9), (-2.7, .8)), col, 1.05 * u); s.linea(P((.8, 4.4), (1.5, 2.5), (3.6, 1.9), (3.9, 2.7)), col, 1.05 * u)
    for a, b in ((-.6, 7.4), (.7, 4.3), (-1.4, 3.3), (1.5, 2.5)): s.cerchio(x + a * u, y - b * u, .55 * u if b < 4 else .98 * u, col)


def uscita(w, h, d):
    s = Foglio(w, h, d, VERDE); m = .9; s.rett(m, m, s.w - m, s.h - m, None, BIANCO, .28, .6); s.rett(s.w * .60, 2.6, s.w * .60 + 7.2, s.h - 2.4, BIANCO); s.poli([(s.w * .60 + 1.0, 3.6), (s.w * .60 + 5.4, 5.0), (s.w * .60 + 5.4, s.h - 2.4), (s.w * .60 + 1.0, s.h - 2.4)], VERDE); omino(s, s.w * .60 - 2.6, s.h - 2.6, s.h * .66, BIANCO); s.freccia(s.w * .16, s.h * .52, s.h * .50, -90, BIANCO); return s.im


def targa(w, h, d, t, sotto, col=PETROLIO, freccia=None, codice=''):
    s = Foglio(w, h, d, col); s.rett(0, 0, s.h, s.h, tuple(int(v * .8) for v in col)); s.marchio(s.h / 2, s.h / 2, s.h * .33, BIANCO, tuple(int(v * .8) for v in col)); q = s.w - s.h - 6 - (12 if codice else 0); c = s.adatta(t, 8.6, q); s.testo(s.h + 3.2, s.h * .40, t, c, BIANCO, 'b', 'lm'); s.testo(s.h + 3.4, s.h * .76, sotto, 3.4, (196, 214, 212), 'n', 'lm')
    if codice: s.testo(s.w - 3.5, s.h * .5, codice, 11, (196, 214, 212), 'b', 'rm')
    return s.im


def direzioni(w, h, d):
    s = Foglio(w, h, d, PETROLIO); s.rett(0, 0, s.w, 17, (17, 58, 63)); s.marchio(10, 8.5, 5.6, BIANCO, (17, 58, 63)); s.testo(19, 6.4, 'Ospedale Civile', 4.4, (196, 214, 212), 'n', 'lm'); s.testo(19, 11.6, 'Santa Elvira', 5.6, BIANCO, 'b', 'lm'); y = 25
    for gr, t, sotto, c in ((0, 'Degenza', 'Medicina generale  ·  letti 1-12', (212, 170, 52)), (0, 'Sala operatoria', 'Accesso riservato', (188, 66, 56)), (0, 'Radiologia', 'Raggi X  ·  Ecografia', (92, 150, 190)), (0, 'Farmacia interna', 'Ritiro dalle 8 alle 13', (112, 166, 98)), (90, 'Ambulatorio', 'Piccola chirurgia', None), (-90, 'Locale tecnico', 'Solo personale autorizzato', None)):
        s.freccia(9, y + 5.6, 8.4, gr, BIANCO); s.testo(18, y + 3.4, t, 6.4, BIANCO, 'b', 'lm'); s.testo(18, y + 9.4, sotto, 3.0, (196, 214, 212), 'n', 'lm')
        if c: s.rett(s.w - 9, y + 1.4, s.w - 4, y + 9.4, c)
        y += 14.6; s.linea([(4, y - .8), (s.w - 4, y - .8)], (70, 112, 116), .14)
    return s.im


def pianta(w, h, d):
    """Pianta di evacuazione vera, disegnata da mappa.json."""
    import tessuti
    M = json.load(open(os.path.join(tessuti.GIOCO, 'dati', 'mappa.json'))); s = Foglio(w, h, d, (244, 244, 240)); s.rett(0, 0, s.w, 5.2, VERDE); s.testo(2, 2.6, 'PIANO DI EVACUAZIONE', 2.7, BIANCO, 'b', 'lm'); s.testo(s.w - 2, 2.6, 'PIANO TERRA', 2.0, BIANCO, 'n', 'rm'); k = 34.5 / 41; X = lambda x: 4 + (x + 13) * k * 1.0; Y = lambda z: 7.2 + (z + 30) * k
    T = dict(atrio=(226, 236, 230), corridoio=(214, 236, 220), trasversale=(214, 236, 220))
    for q in M['stanze']: s.rett(X(q['x0']), Y(q['z0']), X(q['x1']), Y(q['z1']), T.get(q['id'], (236, 236, 230)))
    for m in M['muri']:
        if m['y0'] > 1 or m['y1'] < 1: continue
        a, b, c, e = m['a'], m['b'], m['q'] - m['s'] / 2, m['q'] + m['s'] / 2; r = (a, c, b, e) if m['asse'] == 'x' else (c, a, e, b); s.rett(X(r[0]), Y(r[1]), X(r[2]), Y(r[3]), (40, 44, 44))
    for p in ([(-6, -24), (-5, -19), (0, -17.8), (0, 9)], [(6, -24), (6, -18.4), (0, -17.8)], [(6, -12), (6, -4), (6.4, 3), (.6, 9)], [(-6, -12), (-6, -4), (-6.4, 3), (-.6, 9)]):
        s.linea([(X(a), Y(b)) for a, b in p], (0, 130, 80), .34)
        for (a, b), (c, e) in zip(p, p[1:]): s.freccia(X((a + c) / 2), Y((b + e) / 2), 1.5, math.degrees(math.atan2(c - a, b - e)), (0, 130, 80))
    for q in M['stanze']: cx, cz = (q['x0'] + q['x1']) / 2, (q['z0'] + q['z1']) / 2; t = 'Corr.' if q['id'] == 'corridoio' else q['nome']; c = .72 if q['id'] == 'corridoio' else .92; w2 = s.largo(t, c, 'n') / 2 + .2; yy = Y(cz) - (2.2 if q['id'] != 'corridoio' else 0); s.rett(X(cx) - w2, yy - .7, X(cx) + w2, yy + .7, (244, 244, 240), r=.2); s.testo(X(cx), yy, t, c, (70, 74, 74), 'n', 'mm')
    s.cerchio(X(1.2), Y(6), .62, ROSSO); x = 25.5; s.testo(x, 8.5, 'Siete qui', 1.5, NERO, 'b', 'lm'); s.cerchio(x + 9.5, 8.5, .62, ROSSO); s.testo(x, 11.5, 'In caso di incendio', 1.7, ROSSO); s.righe(x, 14, 'Mantenere la calma. Dare l\'allarme con il pulsante più vicino.\nNon usare gli ascensori.\nSeguire i cartelli verdi fino al punto di raccolta nel piazzale nord.\nAccompagnare chi non può camminare da solo.', 1.12, (50, 50, 50), 31.5); s.testo(x, 31, 'Numero unico di emergenza', 1.3, (60, 60, 60), 'n'); s.testo(x, 33, '112', 7.5, ROSSO); s.testo(x + 16, 39.5, 'Rev. 4', .9, (120, 120, 120), 'n'); s.rett(0, 0, s.w, s.h, None, (150, 152, 150), .3); return s.im


def manifesto_donare(w, h, d):
    s = Foglio(w, h, d, (150, 24, 28)); im = np.asarray(s.im, np.float32); k, q = im.shape[:2]; y, x = np.mgrid[0:k, 0:q]; im = im * (1.15 - .55 * y / k)[..., None]; s.im = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im); cx, cy, r = 25, 33, 9.5
    p = [(cx + r * math.sin(t) * (1 if abs(t) > 1.2 else math.sin(abs(t) / 1.2 * math.pi / 2) ** .8), cy - r * math.cos(t) * (1 if abs(t) > 1.2 else 1 + (1 - abs(t) / 1.2) ** 1.5 * 1.15)) for t in np.linspace(-math.pi, math.pi, 160)]; s.poli(p, (238, 232, 226)); s.d.arc([(cx - 6) * s.k, (cy - 5) * s.k, (cx + 6) * s.k, (cy + 6.5) * s.k], 95, 165, fill=(196, 60, 56), width=round(.9 * s.k))
    s.testo(25, 50, 'DONARE IL SANGUE', 4.0, BIANCO, 'b', 'mm'); s.testo(25, 54.6, 'salva una vita. Ogni notte.', 2.7, (244, 214, 206), 'n', 'mm'); s.linea([(8, 58.4), (42, 58.4)], (214, 130, 124), .12); s.testo(25, 61.2, 'Centro trasfusionale, piano terra', 1.7, (244, 224, 218), 'n', 'mm'); s.testo(25, 63.8, 'tutti i giorni dalle 7.30 alle 11', 1.7, (244, 224, 218), 'n', 'mm'); s.marchio(5, 66, 2, BIANCO, (110, 20, 22)); s.testo(8.2, 66, OSPEDALE, 1.35, (244, 224, 218), 'n', 'lm'); return s.im


def manifesto_mani(w, h, d):
    s = Foglio(w, h, d, (240, 242, 240)); s.rett(0, 0, s.w, 6.2, BLU); s.testo(15, 3.1, 'LAVARSI LE MANI', 3.0, BIANCO, 'b', 'mm'); passi = ('Bagnare le mani', 'Prendere il sapone', 'Palmo contro palmo', 'Dorso e dita', 'Attorno ai pollici', 'Punte e unghie', 'Sciacquare bene', 'Asciugare con carta')
    for i, t in enumerate(passi):
        x, y = 1.6 + (i % 2) * 14, 7.6 + (i // 2) * 7.9; s.rett(x, y, x + 12.8, y + 7.1, BIANCO, (150, 176, 206), .12, .4); s.cerchio(x + 1.7, y + 1.7, 1.1, BLU); s.testo(x + 1.7, y + 1.7, str(i + 1), 1.4, BIANCO, 'b', 'mm'); s.testo(x + 6.4, y + 6.0, t, 1.02, (40, 52, 70), 'n', 'mm')
        for m in (-1, 1): s.d.rounded_rectangle([(x + 6.6 + m * 1.6 - 1.2) * s.k, (y + 2.2 + (i % 3) * .3) * s.k, (x + 6.6 + m * 1.6 + 1.2) * s.k, (y + 5.0) * s.k], .8 * s.k, fill=(226, 190, 164), outline=(120, 88, 70), width=max(1, round(.08 * s.k))); [s.rett(x + 6.6 + m * 1.6 - 1.1 + f * .58, y + 1.2 + abs(f - 1.4) * .22, x + 6.6 + m * 1.6 - .66 + f * .58, y + 2.9, (226, 190, 164), (120, 88, 70), .07, .2) for f in range(4)]
        if i in (0, 6): [s.linea([(x + 4.6 + g * 1.1, y + .8), (x + 4.4 + g * 1.1, y + 1.9)], (90, 150, 214), .14) for g in range(5)]
    s.testo(15, 40.4, 'Quaranta secondi: il tempo di fermare un\'infezione', .98, (60, 70, 84), 'n', 'mm'); return s.im


def orario_visite(w, h, d):
    s = Foglio(w, h, d, CREMA); s.rett(1, 1, s.w - 1, s.h - 1, None, PETROLIO, .25); s.marchio(15, 5.4, 2.6, PETROLIO, CREMA); s.testo(15, 10.6, 'ORARIO DI VISITA', 2.9, PETROLIO, 'b', 'mm')
    for i, (a, b) in enumerate((('Feriali', '13.00 - 14.00'), ('', '18.30 - 19.30'), ('Festivi', '11.00 - 12.00'), ('', '15.00 - 17.00'))): y = 15 + i * 3.6; s.testo(3.4, y, a, 1.9, NERO, 'b', 'lm'); s.testo(26.6, y, b, 2.0, NERO, 'n', 'rm'); s.linea([(3, y + 1.7), (27, y + 1.7)], (170, 164, 148), .08)
    s.righe(3.2, 31, 'Due persone alla volta per ogni letto. I bambini sotto i 12 anni non entrano in reparto. Alla fine dell\'orario si è pregati di lasciare le stanze.', 1.2, (70, 66, 58), 23.6); return s.im


def turni(w, h, d):
    g = np.random.default_rng(3); s = Foglio(w, h, d, (240, 239, 232)); s.testo(1.4, 1.2, 'TURNO DI NOTTE  ·  Pronto soccorso', 1.25, NERO); s.testo(28.3, 1.4, 'dicembre', .95, (80, 80, 80), 'n', 'ra'); nomi = ('Marchetti A.', 'Bellandi C.', 'Fusaro L.', 'Dott. Orsini', 'Tebaldi M.', 'Grandi S.', 'Dott.ssa Valli', 'Corvino P.', 'Renna E.'); x0, y0, cw, ch = 7.2, 4.2, .68, 1.62
    for i in range(31): s.testo(x0 + (i + .5) * cw, y0 - .55, str(i + 1), .46, (70, 70, 70), 'n', 'mm')
    for j, n in enumerate(nomi):
        y = y0 + j * ch; s.testo(1.4, y + ch / 2, n, .82, NERO, 'n', 'lm')
        for i in range(31): x = x0 + i * cw; f = g.random(); s.rett(x, y, x + cw, y + ch, (206, 214, 222) if f < .34 else None, (130, 130, 130), .035); f < .34 and s.testo(x + cw / 2, y + ch / 2, 'N', .62, NERO, 'b', 'mm')
    x = x0 + 30 * cw; s.d.ellipse([(x - .5) * s.k, (y0 - .3) * s.k, (x + cw + .5) * s.k, (y0 + 9 * ch + .3) * s.k], outline=(186, 34, 34), width=round(.13 * s.k)); s.testo(1.4, 19.4, 'La notte del 31 servono tutti. Chi può si trattenga.', .92, (186, 34, 34), 'b', 'lm'); return s.im


def avviso(w, h, d, titolo, corpo, firma, col=NERO):
    s = Foglio(w, h, d, (242, 241, 235)); s.marchio(3.1, 3.0, 1.35, PETROLIO, (242, 241, 235)); s.testo(5.2, 2.4, OSPEDALE, .95, (60, 70, 70), 'b', 'lm'); s.testo(5.2, 3.7, 'Direzione sanitaria', .8, (90, 96, 96), 'n', 'lm'); s.linea([(1.8, 5.2), (19.2, 5.2)], (120, 124, 124), .06); s.testo(10.5, 8.4, titolo, s.adatta(titolo, 2.5, 17), col, 'b', 'mm'); y = s.righe(2.2, 11.4, corpo, 1.18, (44, 44, 44), 16.8); s.testo(18.8, max(y + 1.6, 25), firma, .95, (60, 60, 60), 'n', 'ra'); return s.im


def pericolo(w, h, d, segno, titolo, sotto):
    s = Foglio(w, h, d, (244, 243, 238)); cx = s.w / 2; s.poli([(cx, 2.2), (cx + 12.2, 23), (cx - 12.2, 23)], NERO); s.poli([(cx, 4.4), (cx + 10.4, 22), (cx - 10.4, 22)], GIALLO)
    if segno == 'raggi':
        for a in (90, 210, 330): s.d.pieslice([(cx - 5) * s.k, (16 - 5) * s.k, (cx + 5) * s.k, (16 + 5) * s.k], a - 30, a + 30, fill=NERO)
        s.cerchio(cx, 16, 1.7, GIALLO); s.cerchio(cx, 16, 1.0, NERO)
    else: s.poli([(cx + 1.4, 9), (cx - 3.0, 16.2), (cx - .2, 15.8), (cx - 1.5, 20.6), (cx - 2.6, 19.6), (cx - 1.6, 21.8), (cx + .9, 20.8), (cx - .4, 20.6), (cx + 2.6, 13.8), (cx - .2, 14.2)], NERO)
    s.rett(1.6, 25.6, s.w - 1.6, s.h - 1.6, GIALLO, NERO, .22, .4); s.testo(cx, 29.4, titolo, s.adatta(titolo, 3.1, s.w - 5), NERO, 'b', 'mm'); s.testo(cx, 34.2, sotto, s.adatta(sotto, 1.7, s.w - 5, 'n'), NERO, 'n', 'mm'); return s.im


def divieto(w, h, d, tipo, titolo, sotto=''):
    s = Foglio(w, h, d, (244, 243, 238)); l = s.w < s.h; r = s.w * .36 if l else s.h * .38; cx, cy = (s.w / 2, r + 2.4) if l else (r + 1.6, s.h / 2); s.cerchio(cx, cy, r, BIANCO, ROSSO, r * .19)
    if tipo == 'fumo': s.rett(cx - r * .62, cy + r * .02, cx + r * .36, cy + r * .20, NERO); s.rett(cx + r * .42, cy + r * .02, cx + r * .58, cy + r * .20, NERO); s.linea([(cx + r * .50, cy - r * .06), (cx + r * .44, cy - r * .24), (cx + r * .56, cy - r * .38), (cx + r * .48, cy - r * .52)], NERO, r * .06)
    else: s.cerchio(cx, cy - r * .46, r * .15, NERO); s.rett(cx - r * .20, cy - r * .28, cx + r * .20, cy + r * .20, NERO, r=.6); s.rett(cx - r * .17, cy, cx - r * .03, cy + r * .66, NERO); s.rett(cx + r * .03, cy, cx + r * .17, cy + r * .66, NERO)
    a = r * .905 * math.sqrt(.5); s.linea([(cx - a, cy - a), (cx + a, cy + a)], ROSSO, r * .19)
    if l: s.testo(cx, 28, titolo, s.adatta(titolo, 3.4, s.w - 3), ROSSO, 'b', 'mm'); s.righe(3, 31.4, sotto, 1.75, NERO, s.w - 6)
    else: s.testo(2 * r + 3.6, s.h * .36, titolo.split('\n')[0], 3.2, ROSSO, 'b', 'lm'); s.testo(2 * r + 3.6, s.h * .56, titolo.split('\n')[1], 3.2, ROSSO, 'b', 'lm'); s.testo(2 * r + 3.6, s.h * .80, sotto, 1.2, NERO, 'n', 'lm')
    return s.im


def estintore(w, h, d):
    s = Foglio(w, h, d, ROSSO); s.rett(.8, .8, s.w - .8, s.h - .8, None, BIANCO, .25, .5); cx = 9; s.rett(cx - 3, 9.5, cx + 3, 23, BIANCO, r=1.4); s.rett(cx - 1.1, 7.2, cx + 1.1, 10, BIANCO); s.linea([(cx - 2.6, 5.6), (cx + 1.6, 6.6), (cx + 3.6, 5.2)], BIANCO, .7); s.linea([(cx + .8, 7.6), (cx + 5.0, 8.8), (cx + 5.6, 15.5)], BIANCO, .8); s.testo(s.w / 2, 26.4, 'ESTINTORE', 2.5, BIANCO, 'b', 'mm'); return s.im


def numero(w, h, d, n, t): s = Foglio(w, h, d, PETROLIO); s.rett(0, 12, 16, 16, (232, 232, 226)); s.testo(8, 6.0, n, 7.6, BIANCO, 'b', 'mm'); s.testo(8, 14, t, s.adatta(t, 1.9, 14.4), PETROLIO, 'b', 'mm'); return s.im


def disegna(n, w, h, d):
    T = dict(t_degenza=('DEGENZA', 'Medicina generale', PETROLIO, 'D'), t_operatoria=('SALA OPERATORIA', 'Accesso riservato al personale sterile', (120, 30, 30), 'O'), t_radiologia=('RADIOLOGIA', 'Raggi X  ·  Ecografia', PETROLIO, 'R'), t_farmacia=('FARMACIA INTERNA', 'Suonare e attendere', PETROLIO, 'F'), t_ambulatorio=('AMBULATORIO', 'Piccola chirurgia  ·  Medicazioni', PETROLIO, 'A'), t_tecnico=('LOCALE TECNICO', 'Centrale termica  ·  Gruppo elettrogeno', (64, 66, 66), 'T'), t_corridoio=('REPARTI', 'Radiologia  ·  Farmacia  ·  Degenza  ·  Sala operatoria', PETROLIO, ''), t_uscita=('USCITA', 'Pronto soccorso  ·  Piazzale ambulanze', PETROLIO, ''))
    if n in T: t, s, c, k = T[n]; return targa(w, h, d, t, s, c, codice=k)
    if n.startswith('n_1'): q = dict(n_101=('101', 'Ambulatorio'), n_102=('102', 'Radiologia'), n_103=('103', 'Farmacia'), n_104=('104', 'Degenza'), n_105=('105', 'Sala operatoria'), n_106=('106', 'Locale tecnico'))[n]; return numero(w, h, d, *q)
    if n == 'accettazione': s = Foglio(w, h, d, (17, 58, 63)); s.marchio(15, 15, 9, BIANCO, (17, 58, 63)); s.testo(30, 12, 'ACCETTAZIONE', 12, BIANCO, 'b', 'lm'); s.testo(30.5, 23, 'Prendere il numero e attendere la chiamata', 4.0, (196, 214, 212), 'n', 'lm'); return s.im
    if n == 'avviso_a': return avviso(w, h, d, 'ASCENSORE B FUORI SERVIZIO', 'Si avvisa la gentile utenza che l\'ascensore B resterà fermo fino a nuova comunicazione.\nPer raggiungere i piani superiori usare la scala A, in fondo al corridoio nord. Le barelle passano dal montacarichi di servizio.\nCi scusiamo per il disagio.', 'Ufficio tecnico', (150, 30, 28))
    if n == 'avviso_b': return avviso(w, h, d, 'ACCESSI SOSPESI', 'Per disposizione della Direzione sanitaria da questa sera l\'accesso ai reparti è sospeso.\nI pazienti con febbre alta, confusione o ferite da morso vanno portati subito in isolamento. Non restare mai soli con loro.\nChi è stato morso deve dirlo.', 'Il direttore sanitario', (150, 30, 28))
    if n == 'avviso_c': return avviso(w, h, d, 'RISCALDAMENTO', 'I lavori all\'impianto termico proseguono fino a fine mese.\nNelle ore notturne la temperatura nei reparti può scendere: coperte in più si trovano nell\'armadio della biancheria, stanza 104.', 'Ufficio tecnico')
    if n == 'raggi': return pericolo(w, h, d, 'raggi', 'RAGGI X', 'Non entrare con la luce rossa accesa')
    if n == 'tensione': return pericolo(w, h, d, 'folgore', '400 V', 'Pericolo di morte')
    if n == 'fumare': return divieto(w, h, d, 'fumo', 'VIETATO\nFUMARE', 'In tutto l\'edificio')
    if n == 'vietato': return divieto(w, h, d, 'uomo', 'VIETATO L\'ACCESSO', 'alle persone non autorizzate')
    if n == 'silenzio': s = Foglio(w, h, d, PETROLIO); s.testo(s.w / 2, 6.4, 'SILENZIO', 6.4, BIANCO, 'b', 'mm'); s.testo(s.w / 2, 12.6, 'i malati riposano', 2.6, (196, 214, 212), 'n', 'mm'); return s.im
    if n in ('spingere', 'tirare'): s = Foglio(w, h, d, (228, 228, 222)); s.testo(s.w / 2, s.h / 2, n.upper(), 2.7, PETROLIO, 'b', 'mm'); return s.im
    if n == 'allarme': s = Foglio(w, h, d, ROSSO); s.rett(1.6, 1.6, 10.4, 10.4, (236, 236, 230), r=.5); s.cerchio(6, 6, 2.4, (30, 30, 30)); s.testo(6, 9.4, 'ROMPERE IL VETRO', .82, NERO, 'b', 'mm'); s.testo(6, 2.7, 'ALLARME', 1.3, ROSSO, 'b', 'mm'); return s.im
    if n == 'biologico': s = Foglio(w, h, d, GIALLO); s.rett(.5, .5, 19.5, 19.5, None, NERO, .3); [s.cerchio(10 + 3.3 * math.sin(math.radians(a)), 8.6 - 3.3 * math.cos(math.radians(a)), 3.0, None, NERO, .85) for a in (0, 120, 240)]; s.cerchio(10, 8.6, 1.0, GIALLO); s.cerchio(10, 8.6, 2.3, None, NERO, .4); s.testo(10, 17, 'RISCHIO BIOLOGICO', 1.65, NERO, 'b', 'mm'); return s.im
    if n == 'ossigeno': s = Foglio(w, h, d, (244, 243, 238)); s.rett(0, 0, s.w, 3.6, BLU); s.testo(12, 1.8, 'O2  OSSIGENO', 2.1, BIANCO, 'b', 'mm'); s.testo(12, 6.4, 'Non usare fiamme libere', 1.6, NERO, 'n', 'mm'); s.testo(12, 9.4, 'Valvola di zona: chiudere solo in emergenza', .95, NERO, 'n', 'mm'); return s.im
    if n == 'quadro':                                             # stampa sbiadita: una marina
        s = Foglio(w, h, d, (206, 208, 200)); k, q = s.im.size[1], s.im.size[0]; import tessuti as T2; y, x = np.mgrid[0:k, 0:q].astype(np.float32); y /= k; x /= q; m = T2.rumore((k, q), 5, .4, .01, 1.4, (.7, 2.4)); cielo = np.stack([.72 - .2 * y, .76 - .13 * y, .74 - .05 * y], -1) + m[..., None] * .025; mare = np.stack([.30 + .1 * y, .44 + .06 * y, .47 + .05 * y], -1) + (T2.rumore((k, q), 6, .2, .004, .9, (.25, 5)) * .035)[..., None]; monte = (y > .47 - .10 * np.exp(-((x - .25) / .22) ** 2) - .06 * np.exp(-((x - .7) / .2) ** 2) + m * .004) & (y < .52); a = np.where((y > .52)[..., None], mare, cielo); a = np.where(monte[..., None], np.array([.45, .52, .53]), a); b = .10; dentro = (x > b) & (x < 1 - b) & (y > b * .7) & (y < 1 - b * .7); a = np.where(dentro[..., None], a, np.array([.84, .83, .78])); return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return dict(direzioni=direzioni, pianta=pianta, donare=manifesto_donare, mani=manifesto_mani, visite=orario_visite, turni=turni, estintore=estintore)[n](w, h, d)


def consuma(a, seme, carta):
    """Sporco, graffi e scolorito: nessun cartello e' nuovo. a: colori lineari."""
    from tessuti import rumore, dolce, mix, linee, rgb
    k, w = a.shape[:2]; m = rumore((k, w), seme, .4, .02, 1.3); f = rumore((k, w), seme + 1, .05, .004, 1.0); a = a * (1 + m * .02 + f * .008)[..., None]; a = mix(a, a * np.array([.84, .79, .68], np.float32), dolce(m + f * .4, .0, 2.4) * (.9 if carta else .55))
    y, x = np.mgrid[0:k, 0:w].astype(np.float32); bordo = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, k - 1 - y)); a = mix(a, a * np.array([.70, .66, .58], np.float32), np.exp(-bordo / 5) * .6)
    if carta:                                                     # piega in quattro e nastro adesivo ai lati
        for q, z in ((np.abs(y - k * .5), 1), (np.abs(x - w * .5), 1)): a = a * (1 - np.exp(-q / 1.2) * .16 + np.exp(-((q - 3) / 1.6) ** 2) * .03)[..., None]
        for cx, cy in ((.12, .02), (.88, .02), (.12, .985), (.88, .985)): q = (np.abs(x - cx * w) < w * .07) & (np.abs(y - cy * k) < k * .028); a = mix(a, np.broadcast_to(rgb(204, 190, 150), a.shape), q.astype(np.float32) * .55)
    else: a = mix(a, np.broadcast_to(rgb(200, 200, 194), a.shape), linee(max(k, 32), seme + 2, 5, 60, 1, .5, max(w, 32))[:k, :w] * .45)
    return a


def tutto():
    from tessuti import lin, salva_colore, rumore, dolce, mix, rgb
    A = np.zeros((N, N, 3), np.float32) + .5
    for i, (n, (x0, y0, x1, y1, w, h)) in enumerate(POSTI.items()):
        d = MISURE[n][2]; im = disegna(n, w, h, d).resize((x1 - x0, y1 - y0), Image.LANCZOS); a = consuma(lin(np.asarray(im, np.float32) / 255), 900 + i * 3, n.startswith(('avviso', 'turni', 'donare', 'mani'))); A[y0:y1, x0:x1] = a
        for q in range(1, 4): A[y0 - q, x0:x1], A[y1 - 1 + min(q, N - y1), x0:x1], A[y0:y1, x0 - q], A[y0:y1, min(x1 - 1 + q, N - 1)] = a[0], a[-1], a[:, 0], a[:, -1]      # margine: i mip non sbavano
    salva_colore(A, 'cartelli_c.webp', 84)
    im = uscita(.42, .21, 1220).resize((512, 256), Image.LANCZOS); salva_colore(lin(np.asarray(im, np.float32) / 255), 'uscita_c.webp', 88)
    # strisce guida: quattro colori, una fascia ciascuno; corrono lungo U (2 m), larghe 8 cm
    k, w = 256, 1024; c = np.zeros((k, w, 3), np.float32); u = rumore((k, w), 990, .3, .004, 1.1, (1.6, .8)); y = (np.arange(k) % 64) / 64
    for i, t in enumerate(((198, 160, 52), (164, 58, 48), (78, 128, 162), (98, 146, 88))): c[i * 64:(i + 1) * 64] = rgb(*t)
    c = c * (1 + rumore((k, w), 991, .5, .05, 1.2) * .03)[..., None]; c = mix(c, c * np.array([.62, .58, .52], np.float32), dolce(u, -.2, 2.4) * .7); b = np.minimum(y, 1 - y); a = dolce(b, .015, .05)[:, None] * (1 - dolce(u + (1 - dolce(b, 0, .16))[:, None] * 1.1, 1.7, 2.1)) * .93; salva_colore(c, 'strisce_c.webp', 82, None, np.clip(a, 0, 1))


if __name__ == '__main__': t = time.time(); tutto(); print(f'{len(POSTI)} cartelli, {time.time() - t:.0f} s')
