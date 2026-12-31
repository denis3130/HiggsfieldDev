"""Mobili e macchine da ufficio: schedario, armadietti, scrivania, sedia, computer, stampante, orologio, televisore, cestino."""
import random, math
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from pittura import rgb, salto
from PIL import Image
from etichette import Foglio


def cartellino(testo, w=360, h=150, font='Caveat', px=86):
    F = Foglio(w, h, (236, 229, 208)); F.r(0, 0, w, 24, (178, 52, 44)); F.t(w / 2, h * .6, testo, font, px, (28, 34, 82), peso=700 if font == 'Caveat' else None, largo=w - 30); return F.im


@arredo('schedario', note="Schedario a quattro cassetti; il terzo dall'alto e' aperto con le cartelle dentro.", solidi=[[-.235, -.31, 0, .235, .31, 1.33], [-.22, -.6, .37, .22, -.31, .7]])
def schedario():
    W, D, H = .47, .62, 1.33; R = random.Random(4); g = 'grigio'; zoc = .055; pas = (H - zoc - .02) / 4; ap = {1: .27}
    L = scatola(W - .03, D - .04, zoc, (0, .005, 0), .002, 'nero', .4, senza='ab', zona='zoccolo')
    L += scatola(W, D, H - zoc, (0, 0, zoc), .004, g, 1., senza='fb', pesi=dict(r=.45, s=.8, d=.8, a=.8), zona='mantello'); y0 = -D / 2; t = .014
    for x in (-1, 1): L += scatola(t, .02, H - zoc, (x * (W / 2 - t / 2), y0 + .01, zoc), .0015, g, 1., senza='rba', zona='telaio')
    for i in range(5): L += scatola(W - 2 * t, .02, .016, (0, y0 + .01, zoc + i * pas + (0 if i < 4 else .004)), .0015, g, 1., senza='rsd', zona='telaio')
    for i in range(4):
        z = zoc + i * pas + .017; h = pas - .018; o = ap.get(i, 0); w = W - 2 * t - .003; y = y0 - .012 - o
        L += scatola(w + .012, .021, h, (0, y + .0085, z), .0035, g, 1.35, senza='r', zona=f'fronte{i}', caso=i) + maniglia_arco(0, y - .002, z + h * .5); zc = z + h * .76
        L += [q for dx, dz, a, b in ((0, .019, .082, .004), (0, -.019, .082, .004), (-.039, 0, .004, .034), (.039, 0, .004, .034)) for q in scatola(a, .003, b, (dx, y - .003, zc + dz - b / 2), .0008, 'cromo', 1., senza='r', zona='cornice')] + lastra(.076, .036, (0, y - .0022, zc), 'carta', 2.4, f'cartellino{i}')
        if i == 3: L += serratura(.17, y - .002, z + h * .8)
        if o:
            L += vano(W - 2 * t, D - .06, h + .002, (0, y0 + (D - .06) / 2 + .004, z - .001), 'f', 'interno', .35, 'vano')
            for x in (-1, 1): L += scatola(.0025, D - .1, h * .62, (x * (w / 2 - .012), y + .018 + (D - .1) / 2, z + .012), 0, 'zinco', .6, zona='sponda')
            L += scatola(w - .026, D - .1, .002, (0, y + .018 + (D - .1) / 2, z + .012), 0, 'zinco', .5, senza='b', zona='fondo') + scatola(w - .026, .0025, h * .62, (0, y + .018 + D - .1, z + .012), 0, 'zinco', .5, zona='fondo') + scatola(w - .02, .002, h - .03, (0, y + .0205, z + .012), 0, 'zinco', .6, senza='fb', zona='interno_fronte')
            for k in range(11):
                yy = y + .045 + k * .0212 + R.uniform(-.003, .003); inc = R.uniform(-7, 9) + (12 if k in (5, 6) else 0); alt = h * .60 + R.uniform(-.006, .006); f = scatola(w - .045, .0035, alt, (R.uniform(-.004, .004), yy, z + .016), 0, f'cartella{k % 4}', .8, senza='b', zona='cartella', caso=k)
                f += scatola(.06, .0016, .016, (-.13 + (k * .058) % .26, yy, z + .016 + alt - .001), 0, 'carta', 1.4, senza='b', zona='linguetta', caso=k)
                if k % 3 == 1: f += scatola(w - .06, .0012, alt + .012, (.006, yy + .0035, z + .016), 0, 'carta', .6, senza='b', zona='fogli', caso=k)
                L += gira(f, inc, 'x', (0, yy, z + .016))

    def dipingi(t):
        i = t.dove('grigio'); t.vernice(i, rgb(172, 174, 166), .44, .4, graffi=.7, macchie=.04, ruggine=.3)
        for k in range(4):
            j = t.dove(zona=f'fronte{k}'); t.rialzo(j, t.rett(j, 0, 0, W - .06, pas - .05, .01), -.0006, .002); v = t.U[j]; r = np.hypot(v[:, 0] * .8, v[:, 1]); t.velo(j, np.exp(-(r / .07) ** 2) * salto(t.rum(j, 45, 4, 5), .35, .75) * .5, rgb(96, 90, 80), .6)
        t.vernice(t.dove('nero'), rgb(38, 38, 40), .55, .4); t.vernice(t.dove('interno'), rgb(150, 152, 146), .5, .2); t.metallo(t.dove('cromo'), (186, 186, 184), .24, graffi=.8); t.zincato(t.dove('zinco'))
        for k, c in enumerate(((201, 172, 118), (118, 146, 158), (196, 150, 132), (208, 196, 150))): t.da_foto(t.dove(f'cartella{k}'), 'Paper005', .4, tinta=c, ruv=.86, rilievo=.5)
        t.da_foto(t.dove('carta'), 'Paper001', .5, tinta=(224, 221, 210), ruv=.88, rilievo=.3)
        for k, s in enumerate(('S – Z', 'M – R', 'E – L', 'A – D')): t.stampa(t.dove(zona=f'cartellino{k}'), cartellino(s), ruv=.8)
        t.sporco(forza=.7, basso=.08); t.colature(t.dove('grigio'), .1); t.polvere(forza=.6); t.ditate(t.dove('grigio'), .6)
    return L, dipingi


# ---------------------------------------------------------------- armadietti dello spogliatoio
@arredo('armadietto_spogliatoio', note='Tre ante; quella di destra e\' socchiusa.', solidi=[[-.45, -.25, 0, .45, .25, 1.8]])
def armadietto():
    W, D, H, P = .9, .5, 1.8, .11; w = W / 3; y0 = -D / 2; L = []; s = .012
    for x in (-W / 2 + .02, -W / 6, W / 6, W / 2 - .02):
        for y in (-D / 2 + .025, D / 2 - .025): L += scatola(.03, .03, P, (x, y, 0), .002, 'grigio', .6, senza='ab', zona='gamba')
    L += scatola(W, D, H - P, (0, 0, P), .003, 'grigio', .8, senza='fb', pesi=dict(r=.35, a=.6), zona='mantello')
    L += scatola(W, .018, .03, (0, y0 + .009, P), .0015, 'grigio', 1, senza='rsd', zona='telaio') + scatola(W, .018, .03, (0, y0 + .009, H - .03), .0015, 'grigio', 1, senza='rsda', zona='telaio')
    for i in range(4): L += scatola(s if 0 < i < 3 else s * .8, .018, H - P, (-W / 2 + i * w + (s * .4 if i == 0 else -s * .4 if i == 3 else 0), y0 + .009, P), .0015, 'grigio', 1, senza='rab', zona='telaio')
    hA = H - P - .066; zA = P + .033; lA = w - s - .004
    for i in range(3):
        xc = -W / 2 + (i + .5) * w; A = scatola(lA, .016, hA, (0, 0, 0), .0025, 'azzurro', 1.25, zona=f'anta{i}', zone=dict(r='anta_dentro'), pesi=dict(r=.8 if i == 2 else .2), mats=dict(r='azzurro'), caso=i)
        A += [q for dz, a, b in ((.0165, .066, .0025), (-.0165, .066, .0025)) for q in scatola(a, .0025, b, (0, -.0085, hA * .765 + dz - b / 2), .0006, 'cromo', 1, senza='r', zona='cornice')] + lastra(.062, .03, (0, -.0084, hA * .765), 'carta', 2.6, f'nome{i}')
        xs = lA / 2 - .034; A += scatola(.034, .005, .078, (xs, -.0095, hA * .5), .0015, 'cromo', 1.2, senza='r', zona='piastrina') + serratura(xs, -.012, hA * .5 + .058, .0085) + scatola(.007, .012, .03, (xs, -.017, hA * .5 + .008), .0015, 'cromo', 1, zona='linguetta')
        if i == 1:  # lucchetto
            z = hA * .5 - .03; A += tubo(raccorda([(xs - .012, -.02, z), (xs - .012, -.02, z + .032), (xs + .012, -.02, z + .032), (xs + .012, -.02, z)], .0115, 5), .003, 8, mat='cromo', zona='lucchetto') + morbida(.036, .014, .032, .003, (xs, -.02, z - .03), 2, 1, mat='ottone', zona='lucchetto')
        for z in (.12, hA * .5, hA - .12): A += tondo((-lA / 2 - .002, -.004, z - .03), (-lA / 2 - .002, -.004, z + .03), .0045, 8, mat='cromo', zona='cerniera')
        A = gira(A, -38, 'z', (-lA / 2, .008, 0)) if i == 2 else A; L += muovi(A, xc, y0 + .004, zA)
    # dentro l'armadietto aperto: ripiano, asta, camice appeso, scatola e zoccoli
    x = W / 3; L += vano(w - s, D - .03, H - P - .03, (x, .006, P + .015), 'f', 'interno', .55, 'vano') + scatola(w - s, D - .05, .018, (x, .01, 1.46), .001, 'interno', .7, senza='sdr', zona='ripiano') + tondo((x - w / 2 + s / 2, .02, 1.40), (x + w / 2 - s / 2, .02, 1.40), .008, 10, mat='cromo', zona='asta')
    u, v = np.meshgrid(np.linspace(0, 1, 23), np.linspace(0, 1, 9)); pie = np.sin(u * 7 * math.pi) * (.35 + .65 * v) * .045 + np.sin(u * 17 + v * 2) * .010; larg = .05 + .19 * np.minimum(1, v * 2.4) ** .5
    L += superficie(np.stack([x + (u - .5) * larg * 1.05, .02 + pie - .03 * v, 1.375 - .88 * v - .02 * np.sin(u * 5)], -1)[::-1], mat='stoffa', retro=True, zona='camice', peso=.9) + tubo(raccorda([(x, .02, 1.36), (x, .02, 1.415), (x + .012, .02, 1.425), (x + .014, .02, 1.405)], .008, 3), .0018, 5, mat='cromo')
    L += scatola(.19, .28, .11, (x - .01, 0, 1.478), .002, 'cartone', .9, senza='b', zona='scatola') + morbida(.2, .26, .035, .016, (x - .005, -.01, 1.588), 2, 2, mat='asciugamano', zona='asciugamano', gonfia={'a': .008})

    def dipingi(t):
        t.vernice(t.dove('grigio'), rgb(150, 153, 152), .46, .4, graffi=.6, macchie=.05, ruggine=.35); t.vernice(t.dove('interno'), rgb(148, 151, 150), .5, .25, graffi=.4)
        t.vernice(t.dove('azzurro'), rgb(84, 116, 130), .42, .55, sotto=(140, 142, 140), graffi=1., macchie=.05, ruggine=.25)
        for k in range(3):
            j = t.dove(zona=f'anta{k}'); U = t.U[j]
            for z0 in (hA * .40, -hA * .40):  # feritoie stampate: labbro in fuori sopra, buio sotto
                for r in range(6):
                    y = z0 + (r - 2.5) * .019; d = t.rett(j, 0, y, .145, .0075, .0037); m = salto(d, -.0008, .0008); t.C[j] *= (1 - .88 * m)[:, None]; t.R[j] += m * .3; t.oc[j] *= 1 - .8 * m; l = t.rett(j, 0, y + .0062, .152, .009, .0045); t.H[j] += salto(l, -.003, .002) * .0022; t.velo(j, salto(l, -.001, .001) * (1 - m) * .18, rgb(150, 178, 188))
            t.rialzo(j, t.rett(j, 0, 0, lA - .03, hA - .03, .008), .0007, .003); q = np.hypot(U[:, 0] - xs, (U[:, 1] - .02) * .6); t.velo(j, np.exp(-(q / .05) ** 2) * salto(t.rum(j, 40, 4, 9), .35, .7) * .5, rgb(62, 60, 54), .6)
            t.velo(j, np.exp(-(U[:, 1] + hA / 2) / .10) * salto(t.rum(j, 28, 3, 13, (1, 1, .3)), .52, .72) * .5, rgb(40, 38, 36), .7)
        t.metallo(t.dove('cromo'), (182, 182, 180), .28, graffi=.8); t.metallo(t.dove('ottone'), (176, 142, 74), .34, graffi=.9)
        t.da_foto(t.dove('carta'), 'Paper001', .5, tinta=(228, 224, 212), ruv=.88, rilievo=.3); t.da_foto(t.dove('cartone'), 'Cardboard002', .7, tinta=(168, 132, 92), ruv=.9); t.da_foto(t.dove('stoffa'), 'Fabric034', .5, tinta=(206, 210, 208), ruv=.92, rilievo=.7); t.da_foto(t.dove('asciugamano'), 'Fabric043', .25, tinta=(122, 156, 142), ruv=.95, rilievo=1.4)
        for k, s in enumerate(('G. Ferri', 'M. Solari', 'Ausiliario 3')): t.stampa(t.dove(zona=f'nome{k}'), cartellino(s, 330, 160, px=70), ruv=.8)
        t.sporco(forza=.7, basso=.10); t.colature(t.dove(('grigio', 'azzurro')), .12); t.polvere(forza=.7); t.ditate(t.dove('azzurro'), .6)
    return L, dipingi


# ---------------------------------------------------------------- scrivania
@arredo('scrivania', suono='legno', note='Piano a 0,74 m. Il davanti e\' il lato di chi siede (cassetti a sinistra); il pannello sta dietro.', solidi=[[-.75, -.375, .70, .75, .375, .745], [-.72, -.34, .12, -.30, .34, .70], [.68, -.36, 0, .74, .36, .70], [-.75, .30, .36, .75, .34, .70]])
def scrivania():
    W, D, H = 1.5, .75, .74; L = morbida(W, D, .026, .004, (0, 0, H - .026), 1, 1, mat='laminato', peso=1.2, pesi=dict(b=.25), zona='piano', mats=dict(b='truciolato')); z = H - .026
    for x in (-1, 1):
        for y in (-1, 1): L += scatola(.04, .04, z, (x * (W / 2 - .045), y * (D / 2 - .05), .008), .003, 'grigio', .8, senza='ab', zona='gamba') + piedino((x * (W / 2 - .045), y * (D / 2 - .05), 0), .02, .012)
        L += scatola(.03, D - .14, .04, (x * (W / 2 - .045), 0, z - .04), .002, 'grigio', .6, senza='fra', zona='telaio') + scatola(.03, D - .14, .03, (x * (W / 2 - .045), 0, .10), .002, 'grigio', .6, senza='fr', zona='telaio')
    for y in (-1, 1): L += scatola(W - .13, .03, .04, (0, y * (D / 2 - .05), z - .04), .002, 'grigio', .6, senza='sda', zona='telaio')
    # si costruisce col pannello davanti e i cassetti dietro, poi si gira
    L += scatola(W - .14, .018, .36, (0, -D / 2 + .055, z - .37), .001, 'laminato', .8, zona='pannello'); x = .50; h = (z - .17) / 3
    L += scatola(.42, .56, z - .15, (x, .05, .145), .002, 'grigio', .7, senza='r', zona='cassettiera')
    for i in range(3):
        c = scatola(.405, .02, h - .006, (0, 0, 0), .003, 'laminato', 1.1, zona='cassetto', senza='r', caso=i) + maniglia_arco(0, -.01, (h - .006) * .62, .11, .024, .005); c += serratura(.16, -.01, (h - .006) * .78, .009) if i == 2 else []
        L += muovi(gira(c, 180), x, .05 + .28 + .008 + (.035 if i == 1 else 0), .155 + i * h)
    L = gira(L, 180)

    def dipingi(t):
        i = t.dove('laminato'); t.da_foto(i, 'Wood090A', 1.3, ruv=.42, rilievo=.15, tinta=(166, 141, 110)); a = t.rum(i, 5, 4, 3); t.R[i] = .40 + (a - .5) * .2 + t.foto(i, 'Fingerprints003', 'Opacity', .5)[:, 0] * .22
        q = salto(t.foto(i, 'Scratches002', 'Opacity', .7)[:, 0], .15, .7) * .8; t.velo(i, q * .5, rgb(206, 186, 156), .6); t.H[i] -= q * 3e-5; b = np.exp(-t.sp[i] / .003) * salto(t.rum(i, 45, 3, 5), .5, .7); t.velo(i, b * .8, rgb(116, 84, 54), .8)
        j = t.dove('laminato', 'piano'); g = t.foto(j, 'SurfaceImperfections006', 'Opacity', .42)[:, 0]; k = t.rum(j, 3, 2, 17); t.velo(j, salto(g, .1, .6) * salto(k, .5, .6) * .55, rgb(84, 56, 34), .3)
        t.da_foto(t.dove('truciolato'), 'Chipboard005', .6, tinta=(168, 134, 92), ruv=.9); t.vernice(t.dove('grigio'), rgb(120, 123, 126), .45, .4, graffi=.7); t.metallo(t.dove('cromo'), (180, 180, 178), .3); t.gomma(t.dove(('gomma', 'nero')))
        t.sporco(forza=.6, basso=.09); t.polvere(forza=.55); t.ditate(t.dove('laminato'), .6)
    return L, dipingi


# ---------------------------------------------------------------- sedia da visitatore
@arredo('sedia', suono='stoffa', mobile=True, note='Sedia impilabile da visitatore.', solidi=[[-.25, -.26, 0, .25, .28, .47], [-.24, .17, .47, .24, .3, .82]])
def sedia():
    L = []; r = .0115
    for s in (-1, 1):
        x = s * .235; L += tubo(raccorda([(x * 1.04, -.255, .008), (x, -.205, .432), (x, .205, .428)], .05, 6), r, 10, mat='tubo', piatto=.8, zona='telaio', taglio=.6)
        L += tubo(raccorda([(x * 1.04, .285, .008), (x, .195, .43), (x * .97, .262, .80)], .16, 6), r, 10, mat='tubo', piatto=.8, zona='telaio', taglio=.6)
        for y in (-.256, .286): L += tornio([(0, 0), (.0165, 0), (.0165, .026), (.0135, .030)], 10, (x * 1.04, y, 0), 'gomma', zona='puntale')
    for y in (-.16, .15): L += tondo((-.235, y, .425), (.235, y, .425), .009, 8, mat='tubo', zona='telaio')
    fs = lambda P: P + np.c_[np.zeros(len(P)), np.zeros(len(P)), -.10 * np.maximum(0, -P[:, 1] - .10) ** 1.5 * 6 + .25 * (P[:, 0] ** 2) - .006]
    L += morbida(.465, .43, .052, .022, (0, -.012, .436), 3, 5, {'a': .012}, 'stoffa', 1.2, dict(b=.3), zona='seduta', forma=fs, mats=dict(b='plastica')) + scatola(.44, .40, .012, (0, -.01, .427), .003, 'plastica', .4, senza='a', zona='fondo')
    sc = morbida(.455, .045, .27, .02, (0, 0, 0), 3, 5, {'f': .010}, 'stoffa', 1.2, dict(r=.8), mats=dict(r='plastica'), zona='schienale'); piega = lambda P: P + np.c_[np.zeros(len(P)), -.55 * P[:, 0] ** 2 + .028, np.zeros(len(P))]
    sc = salda_normali([replace(p, P=piega(p.P), N=p.N + np.c_[1.1 * p.P[:, 0] * np.sign(p.N[:, 1] + 1e-9) * np.abs(p.N[:, 1]), np.zeros(len(p.P)), np.zeros(len(p.P))]) for p in sc]); L += muovi(gira(sc, -10.5, 'x'), 0, .218, .535)

    def dipingi(t):
        t.vernice(t.dove('tubo'), rgb(30, 30, 32), .38, .55, sotto=(120, 119, 116), largo=.006); i = t.dove('tubo'); t.scheggia(i, .2, (120, 119, 116))
        i = t.dove('stoffa'); t.da_foto(i, 'Fabric030', .16, tinta=(44, 62, 88), rilievo=1.3); a = t.rum(i, 6, 4, 2); t.C[i] *= (.86 + .3 * a)[:, None]; t.R[i] = np.clip(t.R[i] + .1, .75, .98)
        k = salto(t.rum(i, 9, 3, 8), .62, .72) * .35; t.velo(i, k, rgb(36, 38, 42), .8); j = t.dove('stoffa', 'seduta'); u = np.exp(-(np.hypot(t.U[j][:, 0], t.U[j][:, 1]) / .13) ** 2); t.velo(j, u * .22, rgb(96, 108, 126), .7)
        t.plastica(t.dove('plastica'), rgb(28, 28, 30), .6); t.gomma(t.dove('gomma')); t.metallo(t.dove('cromo')); t.sporco(forza=.55, basso=.08); t.polvere(forza=.55, c=(128, 124, 116))
    return L, dipingi


# ---------------------------------------------------------------- computer
TASTI = [  # (x, y, larghezza, scritta) in passi da 19 mm; y in su
    *[(x, 5.35, 1, s) for x, s in zip((0, 2, 3, 4, 5, 6.5, 7.5, 8.5, 9.5, 11, 12, 13, 14, 15.25, 16.25, 17.25), 'Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Stamp Bloc Pausa'.split())],
    *[(i, 4, 1, s) for i, s in enumerate('\\ 1 2 3 4 5 6 7 8 9 0 \' ì'.split())], (13, 4, 2, '←'), (0, 3, 1.5, 'Tab'), *[(1.5 + i, 3, 1, s) for i, s in enumerate('Q W E R T Y U I O P è +'.split())], (13.5, 3, 1.5, 'Invio'),
    (0, 2, 1.75, 'Maiusc'), *[(1.75 + i, 2, 1, s) for i, s in enumerate('A S D F G H J K L ò à ù'.split())], (13.75, 2, 1.25, ''), (0, 1, 1.25, '⇧'), *[(1.25 + i, 1, 1, s) for i, s in enumerate('< Z X C V B N M , . -'.split())], (12.25, 1, 2.75, '⇧'),
    (0, 0, 1.25, 'Ctrl'), (1.25, 0, 1.25, ''), (2.5, 0, 1.25, 'Alt'), (3.75, 0, 6.25, ''), (10, 0, 1.25, 'Alt Gr'), (11.25, 0, 1.25, ''), (12.5, 0, 1.25, ''), (13.75, 0, 1.25, 'Ctrl'),
    *[(15.25 + i, 4 - j, 1, s) for j, r in enumerate((('Ins', '↖', 'Pag↑'), ('Canc', 'Fine', 'Pag↓'))) for i, s in enumerate(r)], (16.25, 1, 1, '↑'), (15.25, 0, 1, '←'), (16.25, 0, 1, '↓'), (17.25, 0, 1, '→'),
    *[(18.5 + i, 4 - j, 1, s) for j, r in enumerate(('Num / * -'.split(), '7 8 9'.split(), '4 5 6'.split(), '1 2 3'.split())) for i, s in enumerate(r)], (21.5, 2.5, 1, '+'), (21.5, .5, 1, '↵'), (18.5, 0, 2, '0'), (20.5, 0, 1, ',')]


def tastiera():
    u = .019; w = 22.5 * u + .016; x0 = -22.5 * u / 2; P, N, T = [], [], []; L = scatola(w, .150, .012, (0, 0, 0), .003, 'nero', 1, senza='b', zona='base_tastiera')
    for x, y, l, s in TASTI:
        xa, xb = x0 + x * u + .0008, x0 + (x + l) * u - .0008; ya, yb = -.064 + y * u * .985 + .0008, -.064 + (y + 1) * u * .985 - .0008; b = len(P); z0, z1 = .0115, .0195; g = [(xa, ya, z0), (xb, ya, z0), (xb, yb, z0), (xa, yb, z0)]; h = [(xa + .0028, ya + .0028, z1), (xb - .0028, ya + .0028, z1), (xb - .0028, yb - .0018, z1), (xa + .0028, yb - .0018, z1)]
        P += h; N += [(0, 0, 1)] * 4; T += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
        for i in range(4):
            j = (i + 1) % 4; q = np.array([g[i], g[j], h[j], h[i]]); n = np.cross(q[1] - q[0], q[3] - q[0]); n /= np.linalg.norm(n); b = len(P); P += list(map(tuple, q)); N += [tuple(n)] * 4; T += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
    P = np.array(P); L += [Pezza(P, np.array(N, float), P[:, :2].copy(), np.array(T), mat='tasti', peso=1.7, zona='tasti')]; return L, (x0, u)


def schermata():
    """Programma inventato del pronto soccorso, con la notte che si vede dall'elenco."""
    F = Foglio(1184, 728, (222, 227, 231)); t = F.t; F.r(0, 0, 1184, 46, (22, 64, 96)); t(18, 23, 'ACCESSI PRONTO SOCCORSO', 'Inter-Bold', 22, (255, 255, 255), 'lm'); t(1166, 23, 'Turno di notte    02:47', 'Inter-Medium', 20, (190, 214, 230), 'rm')
    F.r(0, 46, 172, 728, (44, 84, 112))
    for i, s in enumerate(('Accettazione', 'Triage', 'Attesa', 'Ricoveri', 'Farmacia', 'Referti', 'Turni', 'Avvisi (9)')): F.r(0, 60 + i * 46, 172, 100 + i * 46, (24, 58, 82) if i == 2 else None); t(16, 80 + i * 46, s, 'Inter-Medium', 17, (255, 214, 90) if i == 7 else (226, 236, 242), 'lm')
    F.r(188, 58, 1168, 112, (150, 28, 24)); t(204, 85, 'AVVISO INTERNO  Bloccare i ricoveri. Chiudere le porte dei reparti. Non avvicinarsi ai pazienti agitati.', 'Inter-Bold', 19, (255, 255, 255), 'lm', largo=950)
    X = (200, 268, 520, 610, 742, 1160); y = 134; F.r(188, y, 1168, y + 32, (198, 207, 214))
    for x, s in zip(X, ('Cod.', 'Paziente', 'Arrivo', 'Reparto', 'Stato')): t(x, y + 16, s, 'Inter-Bold', 16, (40, 58, 70), 'lm')
    R = (('R', 'Vanetti Carlo', '23:52', 'Sala 1', 'morso alla mano, febbre 41,2'), ('A', 'Brusa Ines', '00:08', 'Attesa', 'confusa, non risponde al nome'), ('R', 'Vanetti Carlo', '00:31', 'Sala 1', 'DECEDUTO  00:29'), ('V', 'Dolci Matteo', '00:40', 'Attesa', 'frattura polso'), ('R', 'Vanetti Carlo', '00:44', '—', 'NON E\' IN SALA 1'), ('R', 'Dott.ssa Moro', '01:02', 'Sala 2', 'morso al collo'), ('A', 'Corsi Pietro', '01:15', 'Attesa', 'febbre 40,6  aggressivo'), ('R', 'Brusa Ines', '01:21', 'Attesa', 'DECEDUTA  01:19'), ('R', 'Dolci Matteo', '01:33', '—', 'disperso'), ('A', 'Ausiliario 3', '01:50', 'Degenza', 'chiuso nella stanza 6'), ('R', 'Dott.ssa Moro', '02:06', '—', 'DECEDUTA  02:01'), ('R', 'Dott.ssa Moro', '02:12', 'Corridoio', 'cammina'), ('', '', '02:31', '', 'nessun operatore collegato'))
    C = dict(R=(196, 30, 26), A=(240, 160, 20), V=(40, 150, 70))
    for i, r in enumerate(R):
        q = y + 34 + i * 40; F.r(188, q, 1168, q + 38, (240, 243, 245) if i % 2 else (231, 236, 239))
        if r[0]: F.r(200, q + 8, 246, q + 30, C[r[0]], tondo=4)
        grave = any(k in r[4] for k in ('DECED', 'NON', 'cammina', 'nessun'))
        for x, s, k in zip(X[1:], r[1:], (17, 17, 17, 17)): t(x, q + 19, s, 'Inter-Bold' if grave and x > 700 else 'Inter-Regular', k, (168, 26, 22) if grave and x > 700 else (34, 44, 52), 'lm', largo=400)
    F.r(188, 690, 1168, 718, (198, 207, 214)); t(204, 704, 'Rete: assente    Gruppo elettrogeno: non risponde    Ultimo salvataggio 02:31', 'Inter-Medium', 15, (80, 40, 36), 'lm'); return F.im


@arredo('computer', suono='plastica', note='Si appoggia su un piano (origine alla base del monitor). Schermo acceso (emissivo).', solidi=[[-.25, -.03, 0, .25, .09, .47]], ao_max=.2)
def computer():
    L = []; W, H = .512, .322; z0 = .135; ci = muovi(estruso(rettangolo(W, H, .007), .014, fori=[rettangolo(W - .026, H - .032, .001, 1, (0, .004))], r=.0018, mat='nero', verso='f', senza='b', zona='cornice', peso=1.2), 0, 0, H / 2)
    ci += lastra(W - .024, H - .030, (0, -.005, H / 2 + .004), 'schermo', 2.7, 'schermo') + morbida(W, .026, H, .007, (0, .0125, 0), 2, 1, mat='nero', peso=.6, senza='f', zona='dietro') + morbida(.36, .034, .215, .013, (0, .036, .045), 3, 1, mat='nero', peso=.7, senza='f', zona='gobba')
    L += muovi(gira(ci, 6, 'x', (0, 0, H / 2)), 0, 0, z0) + gira(scatola(.066, .018, .22, (0, .062, .008), .004, 'nero', .8, senza='b', zona='collo'), -3, 'x', (0, .062, 0)) + estruso(rettangolo(.25, .185, .06, 6), .011, (0, .045, 0), .003, mat='nero', senza='b', zona='piede') + scatola(.09, .03, .09, (0, .055, .235), .004, 'nero', .5, zona='collo')
    ta, _ = tastiera(); L += muovi(gira(gira(ta, 3.6, 'x', (0, -.075, 0)), 2.5), -.03, -.235, .002)
    def fm(P): k = 1 - .22 * np.clip(P[:, 1] / .055, -1, 1) ** 2 * (P[:, 1] < 0) - .10 * np.clip(P[:, 1] / .055, 0, 1) ** 2; return np.c_[P[:, 0] * k, P[:, 1], P[:, 2] * (1 - .38 * np.clip(-P[:, 1] / .055, 0, 1) ** 2 - .22 * np.clip(P[:, 1] / .055, 0, 1) ** 2)]
    m = morbida(.061, .108, .037, .017, (0, 0, .001), 3, 2, mat='nero', forma=fm, zona='topo', peso=1.4) + muovi(cilindro(.0095, .007, (-.0035, 0, 0), 12, .001, mat='gomma', asse='x', zona='rotellina'), 0, -.030, .0285)
    L += muovi(gira(m, 8), .265, -.235, 0) + cavo([(.268, -.182, .008), (.255, -.09, .003), (.20, .0, .003), (.16, .16, .003), (.19, .24, .003)], .0021, raggio=.05) + cavo([(-.06, -.163, .008), (-.05, -.08, .003), (-.15, .02, .003), (-.14, .22, .003)], .0021, raggio=.05)
    L += cavo([(.03, .075, .33), (.03, .11, .28), (.05, .12, .10), (.08, .20, .004), (.16, .26, .004)], .0036, raggio=.05)

    def dipingi(t):
        t.plastica(t.dove(('nero', 'tasti')), rgb(32, 33, 35), .5, grana=.8, macchie=.05); t.gomma(t.dove('gomma'), (28, 28, 29)); i = t.dove('tasti'); F = Foglio(2240, 760); u = .019; k = 2240 / (22.5 * u + .016); x0 = 1120 - 22.5 * u / 2 * k
        for x, y, l, s in TASTI: F.t(x0 + (x + .23) * u * k if len(s) == 1 else x0 + (x + l / 2) * u * k, 380 - (-.064 + (y + .62) * u * .985) * k, s, 'Inter-Medium', 34 if len(s) == 1 else 22, (214, 214, 210), 'lm' if len(s) == 1 else 'mm')
        t.stampa(i, F.im, 0, 0, 2240 / k, 760 / k, usura=.35); a = salto(t.rum(i, 60, 2, 4), .4, .7) * salto(t.N[i][:, 2], .9, .99); t.R[i] -= a * .16
        i = t.dove('schermo'); im = schermata(); t.C[i] = rgb(8, 9, 10); t.R[i] = .16 + t.foto(i, 'Fingerprints003', 'Opacity', .3)[:, 0] * .2; C = t.C[i].copy(); t.stampa(i, im); t.luce(i, t.C[i], .92); t.C[i] = C
        i = t.dove(zona='cornice'); v = t.U[i]; d = np.hypot(v[:, 0] - W / 2 + .03, v[:, 1] + H / 2 - .006); t.luce(i, np.where((d < .0016)[:, None], rgb(90, 200, 255), 0).astype(np.float32))
        i = t.dove(zona='gobba')
        for k_ in range(9): d = t.rett(i, 0, .06 - k_ * .012, .26, .004, .002); m = salto(d, -.0004, .0004); t.C[i] *= (1 - .7 * m)[:, None]; t.oc[i] *= 1 - .7 * m; t.H[i] -= m * .0012
        i = t.dove('nero', 'topo'); m = np.exp(-(t.P[i][:, 0] * 0) ** 2); t.sporco(forza=.35, basso=.0); t.polvere(forza=.6, c=(140, 136, 128)); t.ditate(t.dove(('nero', 'tasti')), .5, .25)
    return L, dipingi


# ---------------------------------------------------------------- stampante multifunzione
@arredo('stampante', suono='plastica', note='Multifunzione da tavolo: si appoggia su un piano.', solidi=[[-.22, -.21, 0, .22, .21, .44]])
def stampante():
    b, s = 'bianco', 'scuro'; L = morbida(.44, .41, .215, .014, (0, 0, .012), 2, 1, mat=b, pesi=dict(r=.4, b=.2, f=1.3), zona='corpo') + scatola(.40, .37, .014, (0, 0, 0), .002, s, .3, senza='ab')
    L += scatola(.44, .17, .085, (0, .12, .222), .006, b, .7, senza='ab', zona='schiena') + scatola(.068, .26, .085, (-.185, -.075, .222), .006, b, .8, senza='abr', zona='spalla') + scatola(.38, .24, .004, (.03, -.08, .225), .001, s, .8, senza='b', zona='vassoio')
    L += morbida(.44, .41, .055, .012, (0, 0, .305), 2, 1, mat=b, pesi=dict(r=.4, b=.4), zona='scanner') + morbida(.425, .33, .058, .016, (0, .035, .362), 3, 1, mat=s, zona='coperchio', pesi=dict(r=.4)) + muovi(gira(scatola(.25, .17, .006, (0, 0, 0), .002, s, .8, zona='vassoio'), -24, 'x'), .02, .10, .445)
    for k in range(3): L += muovi(gira(foglio_carta(.21, .16, .004, k, zona='fogli', nu=3, nv=3), -24, 'x'), .02 + k * .002, .095, .449 + k * .0014)
    f = foglio_carta(.21, .25, .012, 7, zona='uscito', peso=1.5); L += muovi(f, .035, -.11, .230 - min(q.P[:, 2].min() for q in f))
    # pannello inclinato con schermino e tasti
    pn = scatola(.40, .085, .018, (0, 0, 0), .004, s, 1.4, senza='b', zona='pannello') + lastra(.075, .042, (-.05, .004, .0186), 'lcd', 2.6, 'lcd', 'a'); T_ = [(x, y) for x in (.03, .045, .060) for y in (-.018, -.005, .008, .021)] + [(-.13, .005), (-.155, .005)]
    for x, y in T_: pn += morbida(.011, .0085, .004, .0018, (x, y, .0172), 1, 1, mat='tasto', senza='b', zona='tasto')
    pn += cilindro(.011, .004, (.115, .004, .0172), 16, .0012, 'b', mat='verde', zona='avvio') + cilindro(.008, .004, (.148, .004, .0172), 14, .0012, 'b', mat='rosso', zona='stop'); L += muovi(gira(pn, 32, 'x'), 0, -.222, .315)
    L += scatola(.38, .012, .075, (0, -.208, .045), .003, b, 1.3, senza='r', zona='cassetto') + scatola(.13, .006, .016, (0, -.215, .098), .003, s, 1, senza='r', zona='presa')

    def dipingi(t):
        t.plastica(t.dove('bianco'), rgb(196, 194, 184), .46, macchie=.05); t.plastica(t.dove('scuro'), rgb(58, 61, 66), .5); t.plastica(t.dove('tasto'), rgb(150, 152, 154), .5); t.plastica(t.dove('verde'), rgb(46, 140, 78), .4); t.plastica(t.dove('rosso'), rgb(168, 44, 36), .4)
        i = t.dove('bianco'); g = salto(t.rum(i, 1.6, 2, 5), .3, .8); t.velo(i, g * .25, rgb(196, 180, 140)); t.da_foto(t.dove('carta'), 'Paper001', .5, tinta=(226, 225, 220), ruv=.86, rilievo=.3)
        F = Foglio(630, 750, (228, 227, 222)); F.t(40, 40, 'OSPEDALE CIVILE SANTA MARTA', 'Inter-Bold', 22, (30, 30, 30), 'lm'); F.t(40, 74, 'Comunicazione urgente a tutto il personale', 'Inter-Medium', 19, (30, 30, 30), 'lm'); F.r(40, 96, 590, 98, (30, 30, 30))
        F.righe(40, 120, 590, 5, 24, seme=3, testo='i pazienti deceduti nelle ultime ore non vanno spostati in obitorio senza due operatori presenti chiudere a chiave le sale dopo il decesso e avvisare subito la portineria'); F.t(315, 290, 'NON RESTATE SOLI CON LORO', 'Inter-Bold', 34, (20, 20, 20)); F.righe(40, 340, 590, 9, 24, seme=8, testo='chi e stato morso resti in isolamento in attesa di indicazioni il gruppo elettrogeno garantisce la luce per sei ore i telefoni interni non funzionano'); F.t(40, 640, 'La direzione sanitaria', 'Inter-Medium', 19, (30, 30, 30), 'lm'); t.stampa(t.dove(zona='uscito'), F.im)
        i = t.dove('lcd'); G = Foglio(300, 168, (150, 190, 170)); G.t(12, 34, 'ERRORE 13', 'Inter-Bold', 34, (16, 30, 26), 'lm'); G.t(12, 82, 'Carta inceppata', 'Inter-Medium', 27, (16, 30, 26), 'lm'); G.t(12, 122, 'Fogli in coda: 214', 'Inter-Medium', 27, (16, 30, 26), 'lm'); t.stampa(i, G.im, ruv=.2); t.luce(i, t.C[i], .55); t.velo(i, 1, rgb(30, 40, 36), .2)
        i = t.dove(zona='corpo'); a = t.N[i][:, 0] > .9; j = i[a]
        for k in range(8): d = t.rett(j, 0, .03 - k * .011, .14, .004, .002); m = salto(d, -.0004, .0004); t.C[j] *= (1 - .75 * m)[:, None]; t.oc[j] *= 1 - .7 * m
        t.solco(t.dove(zona='corpo'), t.U[t.dove(zona='corpo')][:, 1] - .02, .0016, .0008); t.sporco(forza=.45, basso=.03); t.polvere(forza=.6, c=(140, 134, 122)); t.ditate(t.dove(('bianco', 'scuro')), .6, .3)
    return L, dipingi


# ---------------------------------------------------------------- orologio da parete
def quadrante(L=900):
    F = Foglio(L, L, (238, 236, 226)); c = L / 2
    for i in range(60): a = math.radians(i * 6); r0 = .455 * L; r1 = (.41 if i % 5 == 0 else .438) * L; F.d.line([(c + r0 * math.sin(a), c - r0 * math.cos(a)), (c + r1 * math.sin(a), c - r1 * math.cos(a))], fill=(24, 24, 24), width=int(L * (.014 if i % 5 == 0 else .005)))
    for i in range(1, 13): a = math.radians(i * 30); F.t(c + .335 * L * math.sin(a), c - .335 * L * math.cos(a), str(i), 'Inter-SemiBold', L * .105, (24, 24, 24))
    F.t(c, c * 1.32, 'QUARZO', 'Inter-Medium', L * .028, (60, 60, 60)); return F.im


@arredo('orologio', lato=512, suono='plastica', muro=True, suolo=False, solidi=[], ao_max=.06, note="Da parete: origine al centro del retro. Le lancette sono pezzi a parte (lancetta_ore, lancetta_minuti, lancetta_secondi), gia' sulle 3:07; girano attorno all'asse z dell'oggetto, avanti con rotation.z negativa.")
def orologio():
    L = davanti(tornio([(.150, 0), (.1575, .004), (.1600, .020), (.1590, .034), (.1540, .0425), (.1490, .0420), (.1455, .036), (.1440, .012)], 40, mat='nero', zona='cassa', liscio=60) + tornio([(.146, .0125), (0, .0125)], 40, mat='quadrante', zona='quadrante', peso=2), 0, 0, 0)
    for n, a, l, c, w, y in (('ore', 93.5, .078, .018, .0088, .017), ('minuti', 42, .118, .022, .0060, .020), ('secondi', 0, .124, .036, .0016, .023)):
        k = w / 2; q = estruso([(-k, -c), (k, -c), (k * .72, l), (-k * .72, l)], .0014, r=.0003, mat='rosso' if n == 'secondi' else 'nero_lancetta', senza='b', zona='lancetta', parte='lancetta_' + n) + cilindro(.0062 if n != 'secondi' else .0042, .0026, (0, 0, 0), 14, .0005, 'b', mat='rosso' if n == 'secondi' else 'nero_lancetta', parte='lancetta_' + n); L += muovi(gira(gira(q, 90, 'x'), a, 'y'), 0, -y, 0)

    def dipingi(t):
        t.plastica(t.dove('nero'), rgb(34, 35, 37), .42); i = t.dove('quadrante'); t.C[i] = rgb(236, 234, 224); t.stampa(i, quadrante(), 0, 0, .292, .292); t.R[i] = .55; a = t.rum(i, 14, 4, 3); t.velo(i, a * .16, rgb(196, 178, 130)); t.plastica(t.dove('nero_lancetta'), rgb(22, 22, 23), .4, graffi=0); t.plastica(t.dove('rosso'), rgb(170, 30, 24), .4, graffi=0); t.sporco(forza=.4, basso=0); t.polvere(forza=.9)
    return L, dipingi


# ---------------------------------------------------------------- televisore da parete
@arredo('televisore', suono='plastica', muro=True, suolo=False, solidi=[[-.49, -.31, -.30, .49, 0, .30]], ao_max=.2, note='Da parete (origine al centro del retro, sul muro); inclinato in basso di 9 gradi. Schermo acceso senza segnale.')
def televisore():
    W, H = .972, .566; tv = muovi(estruso(rettangolo(W, H, .004, 2), .010, fori=[rettangolo(W - .022, H - .034, 0, 1, (0, .006))], r=.0015, mat='nero', verso='f', senza='b', zona='cornice'), 0, 0, 0) + lastra(W - .020, H - .032, (0, -.004, .006), 'schermo', .85, 'schermo') + morbida(W, .030, H, .006, (0, .0145, -H / 2), 2, 1, mat='nero', peso=.35, senza='f', zona='dietro') + morbida(.62, .034, .34, .012, (0, .043, -.21), 2, 1, mat='nero', peso=.4, senza='f', zona='gobba')
    tv += scatola(.06, .012, .010, (0, -.004, -H / 2 - .008), .002, 'nero', 1, zona='sensore'); L = muovi(gira(tv, 9, 'x'), 0, -.235, 0)
    L += scatola(.12, .006, .24, (0, -.003, -.12), .001, 'ferro', .9, senza='r', zona='piastra') + scatola(.20, .008, .20, (0, -.166, -.10), .001, 'ferro', .5, zona='piastra')
    for s in (-1, 1): L += gira(scatola(.034, .17, .012, (0, -.086, -.006), .002, 'ferro', .8, zona='braccio'), s * 0, 'z') if s < 0 else []
    for q in ((-.04, .09), (.04, .09), (-.04, -.09), (.04, -.09)): L += vite((q[0], -.006, q[1]), .006, mat='cromo')
    L += cavo([(.12, -.17, -.10), (.12, -.10, -.18), (.06, -.02, -.24), (.05, -.006, -.30)], .0036, raggio=.05) + cavo([(.15, -.17, -.08), (.16, -.09, -.17), (.08, -.02, -.23), (.062, -.006, -.30)], .003, raggio=.05)

    def dipingi(t):
        t.plastica(t.dove('nero'), rgb(24, 24, 26), .34, macchie=.04); t.vernice(t.dove('ferro'), rgb(32, 33, 35), .5); t.metallo(t.dove('cromo')); t.gomma(t.dove('gomma'))
        F = Foglio(1280, 720, (12, 26, 92)); y, x = np.mgrid[0:720, 0:1280]; g = np.exp(-(((x - 640) / 760) ** 2 + ((y - 360) / 480) ** 2)); a = np.zeros((720, 1280, 4), np.uint8); a[..., 0] = 10 + 14 * g; a[..., 1] = 24 + 38 * g; a[..., 2] = 84 + 86 * g; a[..., 3] = 255; F.im.paste(Image.fromarray(a, 'RGBA')); F.r(410, 296, 870, 424, (232, 236, 240), tondo=8); F.t(640, 342, 'NESSUN SEGNALE', 'Inter-Bold', 44, (16, 34, 104)); F.t(640, 392, 'Sala d\'attesa  ·  ingresso 1', 'Inter-Medium', 25, (60, 74, 120)); F.t(1240, 40, 'AV 1', 'Inter-SemiBold', 36, (120, 230, 130), 'rm')
        i = t.dove('schermo'); t.stampa(i, F.im); t.luce(i, t.C[i], .85); t.C[i] = rgb(9, 10, 12); t.R[i] = .17 + t.foto(i, 'SurfaceImperfections002', 'Opacity', .5)[:, 0] * .22
        i = t.dove(zona='sensore'); d = np.hypot(t.P[i][:, 0] - .012, 0); t.luce(i, np.where((d < .0025)[:, None], rgb(255, 40, 30), 0).astype(np.float32)); t.sporco(forza=.3, basso=0); t.polvere(forza=1.)
    return L, dipingi


# ---------------------------------------------------------------- cestino
@arredo('cestino', suono='plastica', mobile=True, solidi=[[-.15, -.15, 0, .15, .15, .4]], note='Cestino col sacco nero e carta dentro.')
def cestino():
    L = tornio([(0, 0), (.122, 0), (.127, .005), (.130, .02), (.156, .385), (.163, .388), (.163, .400), (.158, .402), (.152, .398)], 28, mat='grigio', zona='secchio', liscio=45) + sacco(.163, 0, .402, .115, 3); R = random.Random(2)
    for k in range(7): a = k * 2.4; q = .075 * (k % 3) / 2 + .02; L += gira(accartocciato((q * math.cos(a), q * math.sin(a), .19 + .012 * k), R.uniform(.030, .046), k), R.uniform(0, 360), 'z', (q * math.cos(a), q * math.sin(a), 0))

    def dipingi(t):
        i = t.dove('grigio'); t.plastica(i, rgb(92, 96, 100), .5, graffi=.7); i = t.dove('sacco'); t.C[i] = rgb(24, 24, 27) * (.8 + .5 * t.rum(i, 20, 3)[:, None]); t.R[i] = .27 + .2 * t.rum(i, 30, 3, 4); h = t.rum_uv(i, 38, 9, 4, 5); t.H[i] += np.abs(h - .5) * -.0065; h = t.rum_uv(i, 90, 30, 3, 6); t.H[i] += h * .0012
        t.accartocciata(t.dove('carta')); t.sporco(forza=.55, basso=.05); t.polvere(t.dove('grigio'), .5)
    return L, dipingi
