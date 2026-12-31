"""Grafica delle confezioni: merendine e bibite del distributore, scatole e flaconi della farmacia. Marche tutte inventate."""
import math, random
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
from etichette import Foglio, car
import pittura


def ritaglio(nome, x0, y0, x1, y1):
    """Pezzo di una foto con la sua sagoma (frazioni del lato)."""
    c = pittura.leggi_foto(nome, 'Color')[0]; a = pittura.leggi_foto(nome, 'Opacity')[0][..., :1]; h, w = c.shape[:2]; f = np.dstack([c, a]); return Image.fromarray((f[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] * 255).astype(np.uint8), 'RGBA')


def sfumo(w, h, a, b, giro=0, raggi=None):
    """Fondo sfumato da a (sopra) a b (sotto); raggi: colore dei raggi di luce."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = np.clip((y / h * math.cos(math.radians(giro)) + x / w * math.sin(math.radians(giro))), 0, 1)[..., None]; c = np.array(a, np.float32) * (1 - t) + np.array(b, np.float32) * t
    if raggi is not None: an = np.arctan2(y - h * .56, x - w * .5); k = (np.sin(an * 14) > 0).astype(np.float32) * np.clip(np.hypot(x - w / 2, y - h * .56) / w, 0, 1) * .5; k = cv2.GaussianBlur(k, (0, 0), 2)[..., None]; c = c * (1 - k) + np.array(raggi, np.float32) * k
    F = Foglio(w, h); F.im = Image.fromarray(np.dstack([c, np.full((h, w), 255)]).astype(np.uint8), 'RGBA'); F.d = ImageDraw.Draw(F.im); return F


def scritta(F, x, y, testo, font, px, c, bordo=None, sp=6, giro=0, largo=None, ombra=None, peso=None):
    """Marchio grosso con contorno, anche storto."""
    f = car(font, px, peso)
    while largo and F.d.textlength(testo, font=f) + 2 * sp > largo and px > 8: px *= .95; f = car(font, px, peso)
    b = f.getbbox(testo, stroke_width=int(sp)); m = int(sp) + 14; T = Image.new('RGBA', (b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m)); d = ImageDraw.Draw(T)
    if ombra: d.text((m - b[0] + px * .05, m - b[1] + px * .06), testo, font=f, fill=ombra, stroke_width=int(sp if bordo else 0), stroke_fill=ombra)
    d.text((m - b[0], m - b[1]), testo, font=f, fill=c, stroke_width=int(sp) if bordo else 0, stroke_fill=bordo)
    if giro: T = T.rotate(giro, expand=True, resample=Image.BICUBIC)
    F.im.alpha_composite(T, (max(0, int(x - T.width / 2)), max(0, int(y - T.height / 2)))) if T.width <= F.w and T.height <= F.h else F.im.paste(T, (int(x - T.width / 2), int(y - T.height / 2)), T); return F


def patatina(L, seme=0, c=(236, 188, 84)):
    """Patatina dipinta: ellisse ondulata con bordo piu' scuro."""
    R = np.random.default_rng(seme); y, x = np.mgrid[0:L, 0:L].astype(np.float32) / L * 2 - 1; a = np.arctan2(y, x * .82); r = np.hypot(x / .95, y / .74) * (1 + .05 * np.sin(3 * a + R.uniform(0, 6)) + .03 * np.sin(7 * a)); m = np.clip((1 - r) * L * .12, 0, 1); o = .5 + .5 * np.sin(x * 17 + 4 * y + R.uniform(0, 6)); g = pittura.leggi_foto('SurfaceImperfections016', 'Opacity')[0][..., 0]; g = cv2.resize(g, (L, L)); k = .80 + .16 * o + .22 * (g - .4) - .34 * np.clip(r - .72, 0, 1) * 2.4
    return Image.fromarray(np.dstack([np.clip(np.array(c, np.float32) * k[..., None], 0, 255), m * 255]).astype(np.uint8), 'RGBA').rotate(R.uniform(0, 360), resample=Image.BICUBIC)


def metti(F, im, x, y, w, giro=0, ombra=True):
    im = im.resize((int(w), max(1, int(im.height * w / im.width))), Image.LANCZOS); im = im.rotate(giro, expand=True, resample=Image.BICUBIC) if giro else im
    if ombra: o = Image.new('RGBA', im.size, (0, 0, 0, 0)); o.putalpha(im.getchannel('A').point(lambda v: int(v * .45)).filter(ImageFilter.GaussianBlur(w * .03))); F.im.alpha_composite(o, (max(0, int(x - im.width / 2 + w * .04)), max(0, int(y - im.height / 2 + w * .06))))
    F.im.alpha_composite(im, (max(0, int(x - im.width / 2)), max(0, int(y - im.height / 2)))); return F


W_, H_ = 360, 520   # sacchetti


def sacchetto(nome, sotto, a, b, font, col, bordo, foto=None, seme=0, raggi=None, peso_g=40):
    F = sfumo(W_, H_, a, b, raggi=raggi); R = random.Random(seme)
    if foto == 'patatine':
        for i in range(11): metti(F, patatina(170, seme * 20 + i, (238, 190, 88) if seme % 3 else (222, 150, 70)), W_ * R.uniform(.16, .84), H_ * R.uniform(.62, .84), 150)
    elif foto == 'salatelli':
        for i in range(16): x, y, g = W_ * R.uniform(.15, .85), H_ * R.uniform(.62, .84), R.uniform(0, 180); s = Image.new('RGBA', (150, 26)); d = ImageDraw.Draw(s); d.rounded_rectangle((0, 3, 149, 22), 10, fill=(164, 92, 38)); d.rounded_rectangle((4, 5, 145, 11), 4, fill=(206, 136, 66)); [d.rectangle((k, 8 + k % 5, k + 4, 11 + k % 5), fill=(250, 246, 236)) for k in range(12, 140, 13)]; metti(F, s, x, y, 150, g)
    elif foto == 'biscotti':
        for i, (cx, cy) in enumerate(((.25, .70), (.74, .72), (.5, .80), (.42, .64))): q = ((i * 1) % 3) * .345; metti(F, ritaglio('CookieSet001', .015 + q, .17, .325 + q, .49), W_ * cx, H_ * cy, 150, R.uniform(0, 360))
    elif foto == 'noccioline':
        for i in range(20): x, y = W_ * R.uniform(.12, .88), H_ * R.uniform(.62, .84); s = Image.new('RGBA', (90, 60)); d = ImageDraw.Draw(s); d.ellipse((2, 6, 84, 54), fill=(150, 88, 42)); d.ellipse((10, 10, 70, 36), fill=(196, 128, 66)); d.ellipse((20, 13, 46, 24), fill=(226, 168, 104)); metti(F, s, x, y, 78, R.uniform(0, 180))
    F.r(0, 0, W_, 26, tuple(int(v * .82) for v in a)); F.r(0, H_ - 26, W_, H_, tuple(int(v * .72) for v in b)); scritta(F, W_ / 2, H_ * .30, nome, font, 108, col, bordo, 7, giro=6, largo=W_ - 26, ombra=(0, 0, 0, 120))
    F.t(W_ / 2, H_ * .455, sotto, 'Inter-Bold', 25, col, largo=W_ - 40); F.d.ellipse((W_ - 92, 38, W_ - 22, 108), fill=(255, 214, 40)); F.t(W_ - 57, 73, f'{peso_g}\ng', 'Inter-Black', 22, (180, 24, 20), sp=-2); F.t(16, H_ - 44, f'{peso_g} g ℮', 'Inter-SemiBold', 15, col, 'lm'); return F.im


def barretta(nome, sotto, a, b, font, col, bordo, seme=0, dentro=(92, 50, 26)):
    """Merendina alta e stretta (sta in piedi nella spirale)."""
    w, h = 170, 520; F = sfumo(h, w, a, b, giro=20); x = h * .82
    for k in range(3): F.d.rounded_rectangle((x - 62 + k * 34, 50, x - 24 + k * 34, w - 30), 8, fill=dentro); F.d.rounded_rectangle((x - 58 + k * 34, 54, x - 34 + k * 34, w - 76), 6, fill=tuple(min(255, int(v * 1.5)) for v in dentro)); F.d.rectangle((x - 60 + k * 34, w * .52, x - 26 + k * 34, w * .60), fill=(238, 214, 168))
    scritta(F, h * .40, w * .46, nome, font, 92, col, bordo, 6, giro=5, largo=h * .62, ombra=(0, 0, 0, 120)); F.t(h * .40, w * .84, sotto, 'Inter-Bold', 21, col, largo=h * .6)
    for q in (0, h - 20): F.r(q, 0, q + 20, w, tuple(int(v * .8) for v in a)); [F.d.line((q + k, 0, q + k, w), fill=tuple(int(v * .6) for v in a), width=2) for k in range(2, 20, 5)]
    return F.im.rotate(90, expand=True)


def lattina(nome, sotto, a, b, font, col, bordo=None, segno=None, seme=0):
    """Fascia intera della lattina (giro completo 0,205 x 0,115 m); il marchio sta due volte."""
    F = sfumo(840, 470, a, b, giro=8)
    for x in (210, 630):
        if segno == 'onda':
            for k in range(5): F.d.line([(x - 210 + q, 330 + k * 24 + 20 * math.sin(q / 33 + k * .6)) for q in range(0, 420, 6)], fill=(*col, 150), width=7)
        if segno == 'cerchi':
            R = random.Random(seme)
            for k in range(26): r = R.uniform(4, 22); q, y = x + R.uniform(-150, 150), R.uniform(270, 450); F.d.ellipse((q - r, y - r, q + r, y + r), outline=(*col, 190), width=3)
        if segno == 'limone':
            for q, y, r in ((x - 62, 356, 62), (x + 66, 376, 52)):
                F.d.ellipse((q - r, y - r, q + r, y + r), fill=(250, 216, 50)); F.d.ellipse((q - r * .86, y - r * .86, q + r * .86, y + r * .86), fill=(255, 246, 170))
                for g in range(8): t = g * math.pi / 4; F.d.polygon([(q + r * .12 * math.cos(t), y + r * .12 * math.sin(t)), (q + r * .78 * math.cos(t - .3), y + r * .78 * math.sin(t - .3)), (q + r * .78 * math.cos(t + .3), y + r * .78 * math.sin(t + .3))], fill=(250, 222, 80))
        scritta(F, x, 170, nome, font, 120, col, bordo, 6, giro=8, largo=370, ombra=(0, 0, 0, 110)); F.t(x, 262, sotto, 'Inter-Bold', 23, col, largo=330)
    F.t(420, 236, 'Agitare non serve. Servire fresca.  330 ml', 'Inter-Medium', 15, col, giro=90); F.barre(12, 380, 90, 46, seme, numero=False); return F.im


def bottiglia(nome, sotto, a, b, font, col, bordo=None, seme=0):
    """Etichetta avvolgente della bottiglia (0,205 x 0,07 m), due volte il marchio."""
    F = sfumo(840, 290, a, b, giro=0)
    for x in (210, 630): scritta(F, x, 120, nome, font, 100, col, bordo, 5, largo=370, ombra=(0, 0, 0, 80)); F.t(x, 206, sotto, 'Inter-Bold', 23, col, largo=340); F.t(x, 246, '500 ml ℮', 'Inter-Medium', 18, col)
    F.barre(396, 190, 60, 60, seme, numero=False); return F.im


SACCHETTI = [
    dict(nome='Patabù', sotto='PATATINE SALATE', a=(214, 32, 28), b=(142, 12, 18), font='TitanOne', col=(255, 238, 120), bordo=(110, 8, 10), foto='patatine', seme=1, raggi=(244, 92, 40)),
    dict(nome='Salatelli', sotto='BASTONCINI AL FORNO', a=(24, 92, 168), b=(10, 44, 104), font='Baloo', col=(255, 255, 255), bordo=(8, 32, 84), foto='salatelli', seme=2, raggi=(70, 150, 214), peso_g=45),
    dict(nome='Noccì', sotto='ARACHIDI TOSTATE', a=(246, 190, 36), b=(226, 128, 18), font='Lobster', col=(112, 44, 14), bordo=(255, 244, 210), foto='noccioline', seme=3, raggi=(255, 226, 120), peso_g=50),
    dict(nome='Rustì', sotto='GUSTO PAPRICA', a=(236, 104, 20), b=(168, 38, 14), font='Bungee', col=(255, 255, 255), bordo=(120, 26, 8), foto='patatine', seme=4, raggi=(255, 170, 50)),
    dict(nome='Verdelle', sotto='LIME E PEPE ROSA', a=(120, 182, 48), b=(40, 112, 44), font='Righteous', col=(255, 255, 240), bordo=(24, 74, 28), foto='patatine', seme=5, raggi=(196, 226, 110)),
    dict(nome='Nonna Elda', sotto='BISCOTTI DI FROLLA', a=(248, 236, 208), b=(222, 176, 112), font='Kaushan', col=(140, 40, 28), bordo=(255, 252, 240), foto='biscotti', seme=6, peso_g=60),
    dict(nome='Mielotto', sotto='BISCOTTI AL MIELE', a=(255, 206, 64), b=(236, 146, 28), font='Pacifico', col=(255, 255, 255), bordo=(150, 74, 10), foto='biscotti', seme=7, raggi=(255, 232, 150), peso_g=55),
    dict(nome='Blu Notte', sotto='CRACKERS AL SESAMO', a=(34, 42, 96), b=(16, 18, 52), font='Oswald', col=(250, 214, 96), bordo=(12, 14, 44), foto='biscotti', seme=8, raggi=(60, 74, 150), peso_g=35)]
BARRETTE = [
    dict(nome='Zucrì', sotto='CARAMELLO E RISO', a=(206, 26, 60), b=(140, 10, 40), font='Lobster', col=(255, 255, 255), bordo=(96, 4, 26)), dict(nome='Wafrì', sotto='NOCCIOLA', a=(238, 150, 30), b=(204, 86, 16), font='TitanOne', col=(255, 246, 214), bordo=(120, 44, 6)),
    dict(nome='Nerone', sotto='FONDENTE 70%', a=(44, 28, 22), b=(18, 12, 10), font='Playfair', col=(226, 184, 98), bordo=(20, 12, 10)), dict(nome='Isolotta', sotto='COCCO E LATTE', a=(90, 190, 214), b=(24, 120, 168), font='Baloo', col=(255, 255, 255), bordo=(8, 72, 110)),
    dict(nome='Tris', sotto='TRE STRATI', a=(120, 40, 140), b=(66, 16, 92), font='Bungee', col=(255, 220, 70), bordo=(46, 8, 66)), dict(nome='Fiordì', sotto='LATTE E CEREALI', a=(246, 242, 230), b=(206, 222, 236), font='Pacifico', col=(24, 88, 168), bordo=(255, 255, 255)), dict(nome='Mentolì', sotto='CIOCCO E MENTA', a=(26, 130, 96), b=(8, 72, 56), font='Righteous', col=(224, 255, 232), bordo=(4, 48, 36))]
LATTINE = [
    dict(nome='Kolarè', sotto='LA COLA DI NOTTE', a=(150, 14, 22), b=(70, 4, 12), font='Kaushan', col=(255, 255, 255), bordo=(70, 4, 10), segno='onda'), dict(nome='Limonissa', sotto='LIMONATA FRIZZANTE', a=(40, 150, 74), b=(12, 92, 52), font='Lobster', col=(255, 244, 120), bordo=(6, 62, 34), segno='limone'),
    dict(nome='Frizzola', sotto='ARANCIATA', a=(250, 140, 20), b=(220, 82, 10), font='TitanOne', col=(255, 255, 255), bordo=(150, 50, 4), segno='cerchi', seme=3), dict(nome='Turbina', sotto='BEVANDA ENERGETICA', a=(20, 22, 28), b=(44, 50, 62), font='Stencil', col=(170, 240, 40), bordo=(10, 12, 16), segno='onda'),
    dict(nome='Tè Brumello', sotto='TÈ ALLA PESCA', a=(246, 214, 160), b=(232, 150, 92), font='Playfair', col=(116, 44, 20), bordo=(255, 246, 226), segno='onda'), dict(nome='Tonica 9', sotto='ACQUA TONICA', a=(228, 232, 236), b=(150, 168, 184), font='Oswald', col=(20, 60, 120), bordo=(255, 255, 255), segno='cerchi', seme=5)]
BOTTIGLIE = [
    dict(nome='Rugiadella', sotto='ACQUA NATURALE', a=(222, 240, 250), b=(120, 186, 226), font='Pacifico', col=(14, 74, 146), bordo=(255, 255, 255)), dict(nome='Lunaria', sotto='ACQUA FRIZZANTE', a=(30, 74, 150), b=(12, 36, 92), font='Righteous', col=(255, 255, 255), bordo=(8, 24, 66)),
    dict(nome='Kolarè', sotto='LA COLA DI NOTTE', a=(150, 14, 22), b=(90, 6, 14), font='Kaushan', col=(255, 255, 255), bordo=(70, 4, 10)), dict(nome='Frizzola', sotto='ARANCIATA', a=(255, 156, 30), b=(236, 104, 14), font='TitanOne', col=(255, 255, 255), bordo=(150, 50, 4)),
    dict(nome='Tè Brumello', sotto='TÈ AL LIMONE', a=(250, 226, 120), b=(226, 178, 60), font='Playfair', col=(104, 46, 16), bordo=(255, 250, 224)), dict(nome='Vigorina', sotto='SALI MINERALI', a=(70, 190, 200), b=(20, 120, 150), font='Bungee', col=(255, 255, 255), bordo=(8, 70, 92))]
LIQUIDI = [(.80, .88, .90), (.80, .88, .92), (.13, .05, .03), (.92, .46, .10), (.55, .30, .10), (.35, .78, .84)]


# ---------------------------------------------------------------- farmacia: scatole
FARMACI = [  # nome, principio inventato, dose, confezione, colori, stile
    ('Febrizan', 'paracetrile', '500 mg', '20 compresse', (206, 34, 38), (255, 255, 255), 0), ('Dolvanix', 'ketolerina', '80 mg', '30 bustine', (236, 128, 24), (255, 255, 255), 1), ('Tussirel', 'levobronina', '15 ml', 'sciroppo 200 ml', (46, 140, 86), (250, 252, 246), 2),
    ('Gastrenol', 'omeplazina', '20 mg', '14 capsule', (120, 58, 150), (255, 255, 255), 3), ('Cardiplena', 'bisofrololo', '2,5 mg', '28 compresse', (22, 78, 150), (244, 248, 252), 0), ('Amoxarin', 'amoxidilina', '1 g', '12 compresse', (26, 138, 160), (255, 255, 255), 1),
    ('Sedalquil', 'lormetazina', '1 mg', '20 compresse', (54, 62, 120), (238, 240, 250), 2), ('Otofluin', 'gocce auricolari', '10 ml', '1 flacone', (240, 178, 30), (255, 255, 255), 3), ('Vitarosa C', 'acido ascorbico', '1000 mg', '20 effervescenti', (246, 150, 20), (255, 250, 226), 1), ('Ferrolux', 'ferro gluconato', '80 mg', '30 compresse', (150, 28, 34), (252, 244, 240), 2),
    ('Cortivane', 'betasolone', '4 mg', '10 compresse', (90, 100, 110), (255, 255, 255), 0), ('Probionda', 'fermenti lattici', '10 fl.', 'uso orale', (86, 170, 66), (255, 255, 255), 3), ('Eparibloc', 'enoxaprina', '4000 UI', '6 siringhe', (0, 98, 122), (240, 250, 252), 0), ('Diurelax', 'furosenide', '25 mg', '30 compresse', (64, 130, 200), (255, 255, 255), 2),
    ('Colliridol', 'lacrime artificiali', '0,5 ml', '20 monodose', (90, 190, 220), (255, 255, 255), 1), ('Antistil', 'cetirazina', '10 mg', '20 compresse', (206, 60, 130), (255, 250, 252), 0), ('Micoderma', 'econazina', '1%', 'crema 30 g', (232, 90, 50), (255, 252, 248), 3), ('Reumaflan', 'diclofelina', '50 mg', '30 compresse', (24, 50, 100), (255, 255, 255), 1),
    ('Glicostat', 'metforina', '850 mg', '40 compresse', (130, 150, 40), (252, 254, 244), 2), ('Tirovale', 'levotirossa', '75 mcg', '50 compresse', (196, 120, 160), (255, 255, 255), 0), ('Bronchilen', 'salbutelolo', '100 mcg', 'spray 200 dosi', (30, 110, 190), (238, 246, 254), 3), ('Rinovalsa', 'soluzione nasale', '15 ml', 'spray', (60, 170, 170), (255, 255, 255), 2)]
DITTE = ('Laboratori Valsera', 'Farmaceutici Brenta Alta', 'Officina Medica Loreno', 'Istituto Serico Padano')


def farmaco(i, w, h, faccia='fronte'):
    """Disegna una faccia della scatola i (w, h in pixel). faccia: fronte, lato (stretta), sopra (linguetta)."""
    n, p, d, q, c, f, st = FARMACI[i % len(FARMACI)]; F = Foglio(w, h, f); g = min(w, h); nero = (32, 36, 42); ch = tuple(int(v + (255 - v) * .55) for v in c)
    if faccia == 'sopra': F.r(0, 0, w, h, f if st != 1 else c); F.t(w / 2, h * .42, n, 'Inter-Bold', h * .42, c if st != 1 else f, largo=w * .8); F.t(w / 2, h * .78, f'{d}  {q}', 'Inter-Medium', h * .2, nero if st != 1 else f, largo=w * .7); return F.im
    if faccia == 'lato':
        F.r(0, 0, w, h * .10, c); F.t(w / 2, h * .22, n, 'Inter-Bold', h * .13, c, largo=w * .86); F.t(w / 2, h * .34, d, 'Inter-SemiBold', h * .08, nero, largo=w * .8); F.righe(w * .1, h * .42, w * .9, 5, h * .055, nero, seme=i); F.r(w * .1, h * .74, w * .9, h * .95, (255, 255, 255)); F.barre(w * .16, h * .76, w * .68, h * .12, i); return F.im
    if st == 0: F.r(0, 0, w, h * .20, c); F.t(w * .05, h * .10, DITTE[i % 4], 'Inter-SemiBold', h * .07, f, 'lm', largo=w * .8); F.t(w * .05, h * .40, n, 'Inter-ExtraBold', h * .23, c, 'lm', largo=w * .74); F.t(w * .05, h * .60, p, 'Inter-Regular', h * .085, nero, 'lm', largo=w * .6); F.r(w * .05, h * .70, w * .42, h * .88, c, tondo=h * .03); F.t(w * .235, h * .79, d, 'Inter-Bold', h * .115, f, largo=w * .33); F.t(w * .95, h * .82, q, 'Inter-SemiBold', h * .085, nero, 'rm', largo=w * .45); F.d.polygon([(w * .80, h * .26), (w * .97, h * .26), (w * .90, h * .62), (w * .73, h * .62)], fill=ch)
    elif st == 1:
        F.r(0, h * .62, w, h, c); F.d.ellipse((w * .70, h * .10, w * 1.10, h * .95), fill=ch); F.d.ellipse((w * .78, h * .24, w * 1.02, h * .80), fill=f); F.t(w * .05, h * .30, n, 'Montserrat', h * .24, c, 'lm', peso=800, largo=w * .70); F.t(w * .05, h * .50, p, 'Inter-Italic', h * .085, nero, 'lm', largo=w * .6); F.t(w * .05, h * .75, d, 'Inter-Bold', h * .14, f, 'lm', largo=w * .5); F.t(w * .05, h * .90, q, 'Inter-Medium', h * .085, f, 'lm', largo=w * .55)
    elif st == 2:
        for k in range(4): F.d.line([(x, h * (.70 + k * .07) + h * .05 * math.sin(x / w * 7 + k * .7)) for x in range(0, w + 8, 8)], fill=c if k % 2 == 0 else ch, width=int(h * .045))
        F.r(0, 0, w * .035, h, c); F.t(w * .08, h * .24, n, 'Rubik', h * .24, c, 'lm', peso=700, largo=w * .82); F.t(w * .08, h * .43, f'{p}  {d}', 'Inter-Medium', h * .095, nero, 'lm', largo=w * .8); F.t(w * .08, h * .56, q, 'Inter-SemiBold', h * .085, nero, 'lm', largo=w * .7)
    else: F.d.polygon([(0, 0), (w * .42, 0), (w * .26, h), (0, h)], fill=c); F.t(w * .47, h * .26, n, 'Roboto', h * .25, c, 'lm', peso=700, largo=w * .50); F.t(w * .44, h * .46, p, 'Inter-Regular', h * .085, nero, 'lm', largo=w * .5); F.t(w * .41, h * .64, d, 'Inter-Bold', h * .13, nero, 'lm', largo=w * .5); F.t(w * .39, h * .82, q, 'Inter-Medium', h * .085, nero, 'lm', largo=w * .55); F.d.ellipse((w * .06, h * .30, w * .06 + h * .34, h * .64), outline=f, width=max(2, int(h * .03))); F.r(w * .06 + h * .08, h * .45, w * .06 + h * .26, h * .49, f); F.r(w * .06 + h * .15, h * .38, w * .06 + h * .19, h * .56, f)
    if i % 3 == 0: k = int(g * .26); F.r(w - k * 1.5, h - k * .42, w - k * .1, h - k * .06, (255, 255, 255), nero, 1); F.t(w - k * .8, h - k * .24, 'SSN  € 0,00', 'Inter-Medium', k * .2, nero)
    return F.im


def flacone(i, w=700, h=260):
    """Etichetta avvolgente di un flacone."""
    n, p, d, q, c, f, st = FARMACI[(i * 5 + 2) % len(FARMACI)]; F = Foglio(w, h, f)
    for x in (w * .25, w * .75): F.r(x - w * .24, 0, x + w * .24, h * .18, c); F.t(x, h * .38, n, 'Inter-ExtraBold', h * .2, c, largo=w * .42); F.t(x, h * .58, p, 'Inter-Medium', h * .1, (30, 34, 40), largo=w * .4); F.t(x, h * .75, d, 'Inter-Bold', h * .12, (30, 34, 40)); F.t(x, h * .91, DITTE[i % 4], 'Inter-Regular', h * .07, (60, 64, 70))
    return F.im
