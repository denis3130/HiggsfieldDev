"""Carte dell'ospedale, giornali e copertine: tutto inventato (persone, testate, ditte)."""
import math, random
import numpy as np, cv2
from PIL import Image, ImageDraw
from etichette import Foglio, croce
from stampati import ritaglio, sfumo
BIANCO, INCH, BLU, ROSSO = (240, 239, 233), (34, 34, 38), (22, 70, 124), (176, 26, 22); PENNA, PENNA2 = (26, 40, 120), (24, 24, 30)
W, H = 840, 1188


def intesta(F, sotto='U.O. Medicina Generale', y=40):
    F.incolla(croce(84, (255, 255, 255), (0, 128, 84)), 44, y); F.t(146, y + 26, 'OSPEDALE CIVILE SANTA MARTA', 'Inter-Black', 32, INCH, 'lm'); F.t(146, y + 62, sotto, 'Inter-Medium', 23, (90, 90, 96), 'lm'); F.r(40, y + 100, F.w - 40, y + 103, (0, 128, 84)); return F


def a_mano(F, x, y, s, px=40, c=PENNA, giro=0, font='Caveat', anc='lm'):
    return F.t(x, y, s, font, px, c, anc, giro=giro) if not giro else F.t(x, y, s, font, px, c, 'mm', giro=giro)


def firma(F, x, y, seme, l=170, c=PENNA):
    R = random.Random(seme); p = []; k = 0.
    for i in range(46): k += R.uniform(.25, .75); p.append((x + l * i / 46 + 9 * math.cos(k * 2.1), y + 17 * math.sin(k * 1.7) * R.uniform(.5, 1.2) - (14 if i in (4, 5, 21) else 0)))
    F.d.line(p, fill=c, width=3, joint='curve'); return F


def timbro(F, x, y, righe, c=(60, 40, 130), giro=-9, r=78):
    T = Foglio(400, 400); T.d.ellipse((200 - r, 200 - r, 200 + r, 200 + r), outline=(*c, 190), width=5); T.d.ellipse((214 - r, 214 - r, 186 + r, 186 + r), outline=(*c, 170), width=2); T.t(200, 200, righe, 'Inter-Bold', 19, (*c, 200)); im = T.im.rotate(giro, Image.BICUBIC); F.im.alpha_composite(im, (int(x - 200), int(y - 200))); return F


def cartella_clinica():
    F = intesta(Foglio(W, H, BIANCO), 'Cartella clinica   n. 4471/B'); y = 176; dati = (('Cognome e nome', 'Ferri Alida'), ('Data di nascita', '14/03/1961'), ('Ricovero', '29/12   ore 21:40'), ('Reparto / letto', 'Degenza 2   letto 6'), ('Medico', 'dott.ssa Bianchin'))
    for a, b in dati: F.t(52, y, a, 'Inter-SemiBold', 23, INCH, 'lm'); F.r(300, y + 20, 790, y + 22, (150, 150, 154)); a_mano(F, 312, y - 2, b, 42); y += 56
    F.r(40, y + 4, 800, y + 40, (0, 128, 84)); F.t(52, y + 22, 'DIARIO CLINICO', 'Inter-Black', 22, (255, 255, 255), 'lm'); y += 74
    for a, b, c in (('29/12  21:40', 'morso al braccio sx, febbre 38,4', PENNA), ('30/12  02:15', 'febbre 40,1 - confusa, non riconosce il marito', PENNA), ('30/12  05:50', 'agitazione estrema: contenzione ai polsi', PENNA2), ('30/12  06:20', 'POLSO ASSENTE', PENNA2), ('30/12  06:31', 'si è alzata', PENNA2)): F.t(52, y, a, 'CourierPrime', 23, INCH, 'lm'); a_mano(F, 236, y, b, 37 if len(b) > 22 or c == PENNA else 50, c); F.r(40, y + 28, 800, y + 29, (190, 190, 192)); y += 62
    for k in range(5): F.r(40, y + 28 + k * 62, 800, y + 29 + k * 62, (190, 190, 192))
    timbro(F, 640, 1040, 'SANTA MARTA\nDEGENZA 2'); firma(F, 420, 1110, 4); return F.im


def referto():
    F = intesta(Foglio(W, H, BIANCO), 'Laboratorio Analisi   referto n. 88120'); F.t(52, 176, 'Paziente: 2207-F      Prelievo: 30/12  ore 03:05      URGENTE', 'Inter-SemiBold', 22, INCH, 'lm'); F.r(40, 206, 800, 244, (226, 230, 232))
    for x, s in ((52, 'ESAME'), (420, 'RISULTATO'), (590, 'UNITÀ'), (700, 'NORMALE')): F.t(x, 225, s, 'Inter-Bold', 19, INCH, 'lm')
    for k, (a, b, c, d, z) in enumerate((('Globuli bianchi', '41,8', '10³/µl', '4 - 10', 1), ('Globuli rossi', '4,1', '10⁶/µl', '4 - 5,5', 0), ('Emoglobina', '12,2', 'g/dl', '12 - 16', 0), ('Piastrine', '38', '10³/µl', '150 - 400', 1), ('Glicemia', '21', 'mg/dl', '70 - 100', 1), ('Creatinina', '1,0', 'mg/dl', '0,6 - 1,2', 0), ('Potassio', '9,4', 'mmol/l', '3,5 - 5', 1), ('Lattati', '18,6', 'mmol/l', '0,5 - 2', 1), ('Proteina C reattiva', '312', 'mg/l', '< 5', 1), ('Temperatura campione', '24', '°C', '', 0), ('Emocoltura', 'in corso', '', '', 0))):
        y = 272 + k * 45; F.t(52, y, a, 'Inter-Medium', 22, INCH, 'lm'); F.t(420, y, b + ('  *' if z else ''), 'Inter-Bold' if z else 'Inter-Medium', 23, ROSSO if z else INCH, 'lm'); F.t(590, y, c, 'Inter-Regular', 20, INCH, 'lm'); F.t(700, y, d, 'Inter-Regular', 20, INCH, 'lm'); F.r(40, y + 22, 800, y + 23, (206, 206, 208))
    F.t(52, 806, 'Nota del laboratorio', 'Inter-Bold', 22, INCH, 'lm'); F.righe(52, 830, 790, 3, 27, (70, 70, 74), 20, seme=2, testo='valori non compatibili con la vita si consiglia di ripetere il prelievo il campione continua a coagulare anche dopo diluizione avvisato il medico di guardia'); a_mano(F, 60, 980, 'ripetuto 3 volte. è giusto.', 58, ROSSO); a_mano(F, 60, 1050, 'chiamatemi  int. 214', 46, ROSSO); firma(F, 560, 1100, 9); F.barre(610, 52, 184, 44, 5, numero=False); return F.im


def consenso():
    F = intesta(Foglio(W, H, BIANCO), 'Direzione sanitaria'); F.t(W / 2, 190, 'CONSENSO INFORMATO AL TRATTAMENTO', 'Inter-Black', 31, INCH)
    for k in range(4): F.righe(52, 236 + k * 186, 790, 6, 25, (60, 60, 64), 18.5, seme=20 + k, testo='il sottoscritto dichiara di essere stato informato in modo chiaro sulla natura del trattamento sui benefici attesi e sui possibili rischi di aver potuto fare domande e di avere ricevuto risposte complete acconsente liberamente alla esecuzione delle cure proposte e puo revocare il consenso in ogni momento')
    for k, s in enumerate(('Acconsento', 'Non acconsento')): x = 60 + k * 300; F.r(x, 1000, x + 28, 1028, None, INCH, 3); F.t(x + 42, 1015, s, 'Inter-SemiBold', 24, INCH, 'lm')
    F.d.line((64, 1012, 74, 1026, 96, 990), fill=PENNA, width=5); F.t(52, 1100, 'Data e firma', 'Inter-SemiBold', 22, INCH, 'lm'); F.r(210, 1118, 790, 1120, (120, 120, 124)); a_mano(F, 224, 1094, '28/12', 40); firma(F, 420, 1094, 14, 220); return F.im


def grafica():
    F = Foglio(H, W, BIANCO); F.t(40, 46, 'GRAFICA DELLA TEMPERATURA', 'Inter-Black', 30, INCH, 'lm'); F.t(H - 40, 46, 'letto 6   Ferri A.', 'Inter-SemiBold', 24, INCH, 'rm'); x0, y0, x1, y1 = 100, 90, H - 40, 700
    for k in range(29): x = x0 + (x1 - x0) * k / 28; F.r(x, y0, x + (3 if k % 4 == 0 else 1), y1, (150, 190, 170) if k % 4 == 0 else (206, 222, 214))
    for k in range(29): y = y0 + (y1 - y0) * k / 28; F.r(x0, y, x1, y + (3 if k % 4 == 0 else 1), (150, 190, 170) if k % 4 == 0 else (206, 222, 214)); (k % 4 == 0) and F.t(84, y, str(42 - k // 4), 'Inter-Bold', 22, INCH, 'rm')
    t = [36.6, 36.8, 37.4, 38.4, 38.9, 39.6, 40.1, 40.9, 41.2, 41.4]; p = [(x0 + (x1 - x0) * k / 16, y0 + (42 - v) / 7 * (y1 - y0)) for k, v in enumerate(t)]; F.d.line(p, fill=PENNA, width=6, joint='curve'); [F.d.ellipse((x - 8, y - 8, x + 8, y + 8), fill=PENNA) for x, y in p]; q = [p[-1], (p[-1][0] + 60, y1 - 30), (x1 - 20, y1 - 26)]; F.d.line(q, fill=ROSSO, width=7, joint='curve'); a_mano(F, 860, 560, 'cammina.', 78, ROSSO); a_mano(F, 780, 640, '24° e cammina', 62, ROSSO); F.righe(100, 730, H - 60, 3, 28, (70, 70, 74), 20, seme=7, testo='polso pressione diuresi alvo terapia note della notte'); return F.im.rotate(90, expand=True)


def ricetta():
    c = (206, 74, 84); F = Foglio(W, 594, (247, 226, 222)); F.r(18, 18, W - 18, 576, None, c, 3); F.t(40, 52, 'SERVIZIO SANITARIO REGIONALE', 'Inter-Bold', 23, c, 'lm'); F.barre(520, 34, 280, 44, 8, c=(40, 40, 44), numero=False)
    for k, s in enumerate(('Cognome e nome', 'Indirizzo', 'Prescrizione')): y = 116 + k * 66 + (k == 2) * 6; F.t(40, y - 18, s, 'Inter-Medium', 16, c, 'lm'); F.r(40, y - 6, 800, y + 40 + (k == 2) * 180, None, c, 2)
    a_mano(F, 60, 128, 'Dal Molin Pietro', 44); a_mano(F, 60, 194, 'via dei Tigli 9', 40); a_mano(F, 60, 296, 'Amoxarin 1 g  cpr   1 x 3', 50); a_mano(F, 60, 358, 'Dolvanix fiale   al bisogno', 50); a_mano(F, 60, 420, 'NON lasciarlo da solo', 54, PENNA2); timbro(F, 650, 500, 'MEDICO DI\nGUARDIA', r=62); firma(F, 420, 530, 21, 160); return F.im


def appunto():
    F = Foglio(W, H, (243, 240, 222))
    for k in range(27): F.r(0, 100 + k * 40, W, 102 + k * 40, (176, 200, 220))
    F.r(110, 0, 113, H, (226, 150, 150))
    for k, (s, px) in enumerate((('Se leggi questo foglio', 62), ('la radio della farmacia', 62), ('non funziona più.', 62), ('', 0), ('Il generatore è in fondo,', 62), ('nel locale tecnico.', 62), ('Con la luce si aprono le porte.', 60), ('', 0), ('Loro sentono i rumori.', 70), ('NON CORRERE.', 96), ('', 0), ('Marta, turno di notte', 54))): px and a_mano(F, 140, 126 + k * 80, s, px, ROSSO if 'CORRERE' in s else PENNA2, font='Shadows' if 'CORRERE' in s else 'Caveat')
    return F.im


def evacuazione():
    F = Foglio(H, W, (250, 250, 246)); F.r(0, 0, H, 96, (0, 128, 84)); F.t(36, 48, 'PIANO DI EVACUAZIONE   PIANO TERRA', 'Inter-Black', 40, (255, 255, 255), 'lm'); L = lambda *q: F.d.line([(80 + x * 50, 150 + y * 46) for x, y in q], fill=INCH, width=9, joint='curve')
    L((0, 0), (16, 0), (16, 12), (0, 12), (0, 0)); L((0, 5), (6, 5)); L((7.4, 5), (16, 5)); L((0, 7), (5, 7)); L((6.4, 7), (16, 7)); [L((x, 0), (x, 5)) for x in (4, 8, 12)]; [L((x, 7), (x, 12)) for x in (5, 10.5)]
    for x, y, s in ((2, 2.5, 'FARMACIA'), (6, 2.5, 'RADIOLOGIA'), (10, 2.5, 'AMBULATORIO'), (14, 2.5, 'ATRIO'), (2.5, 9.5, 'LOCALE\nTECNICO'), (7.7, 9.5, 'DEGENZA'), (13.2, 9.5, 'SALA\nOPERATORIA')): F.t(80 + x * 50, 150 + y * 46, s, 'Inter-SemiBold', 19, (90, 90, 96))
    a = [(80 + x * 50, 150 + 6 * 46) for x in (1.5, 15)]; F.d.line(a, fill=(0, 150, 90), width=12); F.d.polygon([(a[1][0] + 30, a[1][1]), (a[1][0] - 6, a[1][1] - 22), (a[1][0] - 6, a[1][1] + 22)], fill=(0, 150, 90)); F.d.ellipse((390, 416, 420, 446), fill=ROSSO); F.t(436, 402, 'VOI SIETE QUI', 'Inter-Black', 18, ROSSO, 'lm'); F.righe(950, 160, 1160, 16, 30, (60, 60, 64), 19, seme=3, testo='mantenere la calma non usare gli ascensori seguire le frecce verdi chiudere le porte raggiungere il punto di raccolta nel cortile'); return F.im.rotate(90, expand=True)


def orma(seme=0, c=(58, 50, 42), sinistra=False):
    """Orma di suola sporca (300 x 800: 0,108 x 0,288 m): tasselli a zig-zag, tacco a righe, contatto irregolare."""
    y, x = np.mgrid[0:800, 0:300].astype(np.float32); t = y / 800; mezzo = np.interp(t, [0, .04, .13, .26, .40, .55, .68, .80, .92, .985, 1], [0, 62, 104, 122, 112, 80, 76, 90, 88, 40, 0]); centro = 150 + np.interp(t, [0, .25, .5, .75, 1], [18, 4, -16, -4, -2]); d = mezzo - np.abs(x - centro)
    z = np.abs(((y + 26 * np.abs(((x - centro) / 46) % 2 - 1)) / 27) % 1 - .5) * 27; r = np.abs((y / 22) % 1 - .5) * 22; punta, tacco = t < .57, t > .69; m = np.where(punta, np.clip(z - 4.5, 0, 1), np.where(tacco, np.clip(r - 3.5, 0, 1), 0)); m = np.maximum(m, (d < 9) & (punta | tacco)) * np.clip(d, 0, 1); R = np.random.default_rng(seme)
    n = sum(cv2.resize(R.random((int(800 / q) + 2, int(300 / q) + 2)).astype(np.float32), (300, 800), interpolation=cv2.INTER_CUBIC) * w for q, w in ((150, .42), (42, .28), (5, .30))); m = m * np.clip((n - .42) * 3.4, 0, 1) * (.4 + .6 * np.clip(d / 40, 0, 1)); im = np.dstack([np.full((800, 300, 3), c, np.float32), cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1) * 235]); return Image.fromarray((im[:, ::-1] if sinistra else im).astype(np.uint8), 'RGBA')


def cartellina_im():
    """Cartellina di cartone aperta, 0,48 x 0,33."""
    F = Foglio(1200, 825, (206, 178, 122)); F.r(598, 0, 602, 825, (166, 138, 88)); F.r(690, 150, 1110, 420, (240, 236, 224)); F.t(900, 190, 'CARTELLA CLINICA', 'Inter-Black', 36, INCH); a_mano(F, 730, 270, 'Ferri Alida', 74); a_mano(F, 730, 356, 'n. 4471/B', 56); F.t(900, 560, 'RISERVATO', 'Stencil', 92, ROSSO, giro=8); return F.im


# ---------------------------------------------------------------- giornali
def foto_grigia(im, w, h, c=1.):
    q = im.convert('L').resize((int(w), int(h)), Image.LANCZOS); return Image.eval(q, lambda v: int(max(0, min(255, 26 + (v - 128) * c + 100)))).convert('RGBA')


def giornale(testata, font, data, titolo, sotto, foto=None, seme=0, px=170, c=(28, 28, 30)):
    F = Foglio(1160, 1520, (224, 219, 204)); F.t(580, 104, testata, font, px, c, largo=1060); F.r(40, 190, 1120, 194, c); F.t(48, 214, data, 'Merri', 21, c, 'lm'); F.t(1112, 214, 'Anno XLI   n. 361   € 1,50', 'Merri', 21, c, 'rm'); F.r(40, 234, 1120, 237, c); F.t(580, 340, titolo, 'Merri', 92, c, peso=900, largo=1060); F.t(580, 456 if '\n' in titolo else 420, sotto, 'Merri', 33, c, largo=1040); y = 500
    if foto is not None: F.incolla(foto_grigia(foto, 636, 440, 1.1), 40, y); F.t(44, y + 456, 'Le ambulanze ferme davanti al pronto soccorso nella notte di ieri', 'Merri', 19, c, 'lm')
    for k in range(5): x = 40 + k * 218; a = y + (486 if k < 3 and foto is not None else 0); F.righe(x, a, x + 200, int((1480 - a) / 21), 21, (70, 70, 72), 15, 'Merri', seme * 10 + k, 'nella notte il pronto soccorso ha accolto decine di persone con ferite e febbre alta il prefetto invita i cittadini a restare in casa e a non avvicinare chi appare confuso le scuole restano chiuse fino a nuova comunicazione i medici chiedono rinforzi e la polizia presidia gli ingressi secondo i testimoni le aggressioni sarebbero iniziate alla stazione')
    return F.im


# ---------------------------------------------------------------- copertine (840 x 1120)
def tramonto(w, h, cielo=((250, 170, 90), (60, 60, 120)), monti=(30, 34, 52), seme=1):
    R = np.random.default_rng(seme); y = np.linspace(0, 1, h)[:, None, None]; a = np.array(cielo[1]) * (1 - y) + np.array(cielo[0]) * y; im = np.broadcast_to(a, (h, w, 3)).copy(); X = np.arange(w)
    for k in range(4):
        q = h * (.52 + .11 * k) + sum(h * .05 / (n * .8) * np.sin(X / w * n * 5 + R.uniform(0, 6)) for n in (1, 2, 3, 5, 9)); m = np.arange(h)[:, None] > q[None]; c = np.array(monti) * (.5 + .5 * k / 3) + np.array(cielo[0]) * (.42 - .13 * k); im[m] = c
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).convert('RGBA')


def copertina(testata, font, c, fondo, titoli, dentro=None, seme=0, peso=None, sopra=(255, 255, 255)):
    F = Foglio(840, 1120, (255, 255, 255)); F.im.paste(fondo.convert('RGBA').resize((840, 1120)), (0, 0)); F.d = ImageDraw.Draw(F.im)
    if dentro is not None: F.incolla(dentro, 420 - dentro.width / 2, 660 - dentro.height / 2)
    F.t(420, 120, testata, font, 190, c, peso=peso, largo=780); F.t(800, 24, 'n. 12   dicembre   € 2,20', 'Inter-SemiBold', 22, sopra, 'rm')
    for k, (x, y, s, px, col) in enumerate(titoli): F.t(x, y, s, 'Inter-Black' if k == 0 else 'Inter-Bold', px, col, 'lm' if x < 420 else 'rm')
    F.r(640, 1000, 806, 1090, (255, 255, 255)); F.barre(652, 1010, 142, 54, seme + 3); return F.im


def cucina():
    F = sfumo(840, 1120, (232, 92, 60), (250, 206, 130)); R = random.Random(4); F.d.ellipse((90, 430, 750, 1090), fill=(250, 248, 240)); F.d.ellipse((130, 470, 710, 1050), outline=(222, 216, 204), width=6)
    for k in range(9): b = ritaglio('CookieSet001', .015 + k % 3 * .345, .17, .325 + k % 3 * .345, .49).resize((250, 250)).rotate(R.uniform(0, 360), Image.BICUBIC, expand=True); F.incolla(b, 420 + 165 * math.cos(k * 2.4) * (k > 0) - b.width / 2, 760 + 165 * math.sin(k * 2.4) * (k > 0) - b.height / 2)
    return copertina('Buona Tavola', 'Lobster', (255, 255, 255), F.im, [(50, 270, '30 BISCOTTI DELLE FESTE', 46, (255, 255, 255)), (50, 330, 'Il brodo della domenica', 40, (255, 240, 200)), (50, 384, 'Cena in 15 minuti', 40, (255, 240, 200))], seme=1)


def salute():
    F = sfumo(840, 1120, (236, 246, 226), (150, 204, 120)); b = ritaglio('LeafSet018', .34, .05, .62, .95).resize((330, 1060)).rotate(-28, Image.BICUBIC, expand=True); F.incolla(b, 160, 230); b = ritaglio('LeafSet009', 0, 0, .33, .47).resize((420, 600)).rotate(22, Image.BICUBIC, expand=True); F.incolla(b, -60, 560)
    return copertina('Sani e Sereni', 'Montserrat', (0, 110, 70), F.im, [(50, 260, 'DORMIRE BENE DI NOTTE', 46, (0, 90, 60)), (50, 318, 'Le erbe che aiutano davvero', 38, (40, 70, 50)), (50, 370, 'Camminare fa bene al cuore', 38, (40, 70, 50))], seme=2, peso=800, sopra=(0, 90, 60))


def viaggi():
    F = tramonto(840, 1120, ((255, 176, 96), (40, 60, 130))); return copertina('ORIZZONTI', 'Playfair', (255, 255, 255), F, [(50, 270, 'I LAGHI D\'INVERNO', 52, (255, 255, 255)), (50, 334, 'Dieci rifugi con vista', 40, (255, 236, 200)), (50, 388, 'Treni di notte', 40, (255, 236, 200))], seme=3, peso=800)


def enigmi():
    F = Foglio(840, 1120, (250, 226, 60)); R = random.Random(11); n = 11; l = 62; x0, y0 = 420 - n * l / 2, 360; F.r(x0 - 8, y0 - 8, x0 + n * l + 8, y0 + n * l + 8, (20, 20, 22)); k = 0
    parole = {(i + (0 if v else q), j + (q if v else 0)): c for s, i, j, v in (('OSPEDALE', 1, 2, 0), ('NOTTE', 6, 4, 1), ('AIUTO', 1, 9, 0)) for q, c in enumerate(s)}
    for j in range(n):
        for i in range(n):
            nero = ((i * 3 + j * 5) % 11 == 4 or (i * 7 + j * 2) % 13 == 5) and (i, j) not in parole; F.r(x0 + i * l + 2, y0 + j * l + 2, x0 + (i + 1) * l - 2, y0 + (j + 1) * l - 2, (20, 20, 22) if nero else (255, 255, 255))
            if not nero and R.random() < .3: k += 1; F.t(x0 + i * l + 8, y0 + j * l + 14, str(k), 'Inter-SemiBold', 15, (20, 20, 22), 'lm')
    for (i, j), c in parole.items(): a_mano(F, x0 + i * l + l / 2, y0 + j * l + l / 2 + 4, c, 48, anc='mm')
    return copertina('ORE DI ENIGMI', 'Anton', (196, 26, 30), F.im, [(50, 262, '64 PAGINE DI PAROLE CROCIATE', 44, (20, 20, 22)), (50, 316, 'Rebus, quiz e giochi di logica', 36, (20, 20, 22))], seme=4, sopra=(20, 20, 22))


def stelle():
    F = sfumo(840, 1120, (22, 16, 60), (96, 40, 120)); R = random.Random(6); [F.d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 250, 220)) for x, y, r in ((R.uniform(0, 840), R.uniform(0, 1120), R.uniform(.8, 3)) for _ in range(260))]; F.d.ellipse((230, 500, 610, 880), fill=(250, 236, 190)); F.d.ellipse((320, 470, 690, 850), fill=(48, 26, 88))
    p = [(150, 520), (240, 610), (210, 740), (330, 820), (480, 930), (650, 900), (700, 760)]; F.d.line(p, fill=(250, 220, 140), width=4); [F.d.ellipse((x - 11, y - 11, x + 11, y + 11), fill=(255, 246, 210)) for x, y in p]
    return copertina('Stelle e Destini', 'Kaushan', (250, 220, 140), F.im, [(50, 270, 'L\'OROSCOPO DEL NUOVO ANNO', 44, (255, 255, 255)), (50, 326, 'Segno per segno: amore e lavoro', 36, (240, 220, 250))], seme=5)


def casa():
    F = sfumo(840, 1120, (238, 232, 222), (206, 192, 172)); d = F.d; d.rectangle((0, 860, 840, 1120), fill=(166, 128, 92)); [d.line((x - 200, 1120, 420 + (x - 420) * .55, 860), fill=(140, 104, 74), width=3) for x in range(-200, 1300, 110)]; d.rounded_rectangle((120, 640, 720, 930), 46, fill=(52, 96, 110)); d.rounded_rectangle((90, 740, 200, 960), 40, fill=(62, 110, 124)); d.rounded_rectangle((640, 740, 750, 960), 40, fill=(62, 110, 124)); d.rounded_rectangle((190, 800, 650, 900), 26, fill=(70, 122, 136)); d.rectangle((300, 440, 540, 600), fill=(250, 246, 238), outline=(60, 50, 44), width=9); d.ellipse((370, 470, 470, 570), fill=(214, 120, 70)); d.polygon([(642, 420), (742, 420), (770, 540), (614, 540)], fill=(240, 206, 130)); d.line((692, 540, 692, 760), fill=(50, 44, 40), width=8)
    return copertina('CASA QUIETA', 'Oswald', (176, 60, 40), F.im, [(50, 262, 'PICCOLE STANZE, GRANDI IDEE', 44, (60, 50, 44)), (50, 316, 'Il divano giusto per voi', 38, (60, 50, 44))], seme=6, peso=700, sopra=(60, 50, 44))


COPERTINE = (cucina, salute, viaggi, enigmi, stelle, casa)
DOCUMENTI = (cartella_clinica, referto, consenso, grafica, ricetta, appunto, evacuazione)
