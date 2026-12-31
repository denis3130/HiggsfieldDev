"""Sicurezza e primo soccorso: estintore, idrante a cassetta, valigetta, cartello del pavimento bagnato, transenna, carrello delle pulizie, pannello per l'arma."""
import math, random
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio, triangolo, croce, omino_scivola, estintore_segno, idrante_segno
from pittura import rgb, salto


# ---------------------------------------------------------------- estintore con supporto e cartello
@arredo('estintore', lato=512, ss=3, suono='metallo', muro=True, suolo=False, ao_max=.1, solidi=[[-.10, -.24, -.62, .10, 0, .02]], note="Da parete: origine al centro del retro, all'altezza del gancio (metterlo a 0,95 m da terra). Pezzo «bombola» separato dal supporto; il cartello sta 0,85 m piu' su.")
def estintore():
    y = -.118; r = .080; b = tornio([(0, .012), (.050, .008), (.066, 0), (.076, .003), (.079, .012), (r, .03), (r, .385), (.0775, .408), (.068, .432), (.050, .452), (.030, .462), (.026, .466), (.026, .478)], 28, (0, y, -.60), 'rosso', zona='bombola', liscio=60, peso=1.3)
    z = -.60 + .478; b += cilindro(.021, .040, (0, y, z), 14, .003, mat='ottone', peso=1.2) + scatola(.030, .060, .024, (0, y - .008, z + .028), .005, 'nero', 1.3) + davanti(cilindro(.010, .012, n=12, s=.002, senza='b', mat='ottone'), 0, y - .036, z + .034)
    # maniglia, leva, spina, manometro, manichetta
    for zz, d, m in ((z + .056, 0, 'nero'), (z + .086, 9, 'rosso')): b += muovi(gira(scatola(.022, .150, .0035, (0, .045, 0), .0015, m, 1.3) + scatola(.0035, .13, .012, (-.0105, .045, -.010), .001, m, .8) + scatola(.0035, .13, .012, (.0105, .045, -.010), .001, m, .8), d, 'x'), 0, y - .010, zz)
    b += tubo(np.c_[np.zeros(12) + .030, y + .012 * np.cos(np.arange(12) * math.pi / 6) - .008, z + .060 + .012 * np.sin(np.arange(12) * math.pi / 6)], .0013, 4, mat='ottone', chiuso=True) + tondo((-.018, y - .008, z + .060), (.030, y - .008, z + .060), .0018, 5, mat='ottone')
    b += muovi(gira(tornio([(.0175, 0), (.0175, .009), (.0150, .011), (.0142, .008), (0, .008)], 16, mat='cromo', zona='manometro', liscio=40, peso=2), 90, 'y'), .016, y + .004, z + .036)
    b += tubo(raccorda([(-.012, y, z + .034), (-.070, y - .006, z + .036), (-.105, y - .012, z - .06), (-.092, y - .020, z - .25), (-.088, y - .020, z - .315)], .045, 5), .0085, 8, mat='gomma', zona='manichetta') + muovi(gira(tornio([(.0095, 0), (.011, .006), (.013, .05), (.0175, .085), (.0165, .087), (0, .070)], 12, mat='nero', zona='cono', liscio=50), 180, 'x'), -.088, y - .020, z - .312) + tubo(np.c_[cerchio(r + .0015, 24), np.zeros(24)] + [0, y, -.60 + .235], .0028, 5, mat='nero', chiuso=True, zona='elastico')
    b = con(b, parte='bombola'); L = b + scatola(.045, .004, .19, (0, -.002, -.20), .001, 'zinco', .9, senza='r', zona='supporto') + scatola(.030, .030, .004, (0, -.017, -.105), .001, 'zinco') + scatola(.030, .004, .026, (0, -.034, -.105), .001, 'zinco')
    for q in (-.175, -.055): L += vite((0, -.004, q), .0055, mat='cromo')
    # cartello
    L += scatola(.25, .0018, .31, (0, -.0012, .58), .0004, 'cartello', 1.3, senza='rb', zona='cartello')
    for x in (-.112, .112):
        for q in (.595, .875): L += vite((x, -.0022, q), .0032, mat='cromo')
    return L, dip_estintore


def dip_estintore(t):
    t.vernice(t.dove('rosso'), rgb(186, 20, 18), .28, .55, sotto=(150, 148, 144), macchie=.04); t.plastica(t.dove('nero'), rgb(24, 24, 26), .42); t.metallo(t.dove('ottone'), (196, 160, 92), .34); t.metallo(t.dove('cromo'), (206, 206, 204), .24); t.gomma(t.dove('gomma'), (24, 24, 25), .6); t.zincato(t.dove('zinco'), .46)
    i = t.dove(zona='bombola'); m = i[np.abs(t.N[i][:, 2]) < .35]; F = Foglio(1500, 780); X = 1125
    F.r(X - 210, 20, X + 210, 760, (238, 236, 226)); F.r(X - 210, 20, X + 210, 150, (30, 60, 120)); F.t(X, 64, 'ESTINTORE A POLVERE', 'Inter-Black', 34, (255, 255, 255)); F.t(X, 112, '6 kg    34A 233B C', 'Inter-Bold', 30, (255, 255, 255))
    for k, s in enumerate(('1  Togliere la spina', '2  Impugnare la manichetta', '3  Premere la leva', '4  Dirigere alla base della fiamma')): y = 186 + k * 62; F.r(X - 196, y, X - 146, y + 48, (190, 26, 20)); F.t(X - 171, y + 24, str(k + 1), 'Inter-Black', 34, (255, 255, 255)); F.t(X - 132, y + 24, s[3:], 'Inter-Bold', 21, (24, 24, 26), 'lm', largo=330)
    for k, s in enumerate('ABC'): x = X - 140 + k * 140; F.r(x - 48, 446, x + 48, 540, (30, 60, 120)); F.t(x, 494, s, 'Inter-Black', 62, (255, 255, 255))
    F.righe(X - 190, 562, X + 190, 6, 19, (40, 40, 44), 14, seme=5, testo='non utilizzare su apparecchi sotto tensione oltre mille volt distanza minima un metro ricaricare dopo l uso anche parziale verificare ogni sei mesi la pressione conservare tra meno venti e piu sessanta gradi'); F.t(X, 715, 'ANTINCENDI VALSERA', 'Inter-Bold', 25, (30, 60, 120)); F.r(X + 300, 60, X + 375, 300, (246, 214, 60)); F.t(X + 337, 180, 'CONTROLLO  giugno', 'Inter-Bold', 24, (24, 24, 26), giro=90)
    u = t.U[m]; t.stampa(m, F.im, float(u[:, 0].min() + u[:, 0].max()) / 2, float(u[:, 1].min() + u[:, 1].max()) / 2 - .02, 2 * math.pi * .08, .26, ruv=.4, usura=.25)
    i = t.dove(zona='manometro'); r = np.hypot(t.U[i][:, 0], t.U[i][:, 1]); f = i[(np.abs(t.N[i][:, 0]) > .8) & (r < .0143)]; F = Foglio(200, 200, (236, 236, 230)); F.d.pieslice((14, 14, 186, 186), 180, 235, fill=(200, 40, 30)); F.d.pieslice((14, 14, 186, 186), 235, 305, fill=(50, 160, 70)); F.d.pieslice((14, 14, 186, 186), 305, 360, fill=(200, 40, 30)); F.d.ellipse((60, 60, 140, 140), fill=(236, 236, 230)); F.d.line((100, 100, 88, 24), fill=(20, 20, 20), width=8)
    if len(f): t.M[f] = 0; t.R[f] = .2; t.stampa(f, F.im, 0, 0, .0286, .0286)
    i = t.dove(zona='cartello'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(750, 930, (196, 24, 20)); F.r(24, 24, 726, 906, None, (255, 255, 255), 8); F.incolla(estintore_segno(620), 60, 70); F.t(375, 806, 'ESTINTORE N. 7', 'Inter-Black', 66, (255, 255, 255), largo=640); t.C[i] = rgb(196, 24, 20); t.R[i] = .42; t.stampa(f, F.im)
    t.sporco(forza=.45, basso=0); t.polvere(forza=.9); t.ditate(t.dove(('rosso', 'cartello')), .5, .3)


# ---------------------------------------------------------------- idrante a cassetta
@arredo('idrante', suono='metallo', muro=True, suolo=False, senza_ombra=('vetro',), ao_max=.14, solidi=[[-.29, -.21, -.34, .29, 0, .34]], note='Cassetta UNI 45 da parete: origine al centro del retro (metterla col centro a 1,10 m).')
def idrante():
    W, H, D = .56, .66, .20; L = scatola(W, D - .012, H, (0, -(D - .012) / 2, -H / 2), .004, 'rosso', .8, senza='fr', zona='cassa'); y = -(D - .012); L += muovi(estruso(rettangolo(W, H, .010, 2), .012, fori=[rettangolo(W - .10, H - .10, .010, 2)], r=.003, mat='rosso', verso='f', senza='b', zona='telaio', peso=1.5), 0, y, 0) + vano(W - .06, .165, H - .06, (0, y + .0835, -H / 2 + .03), 'f', 'interno', .7, 'interno')
    # manichetta arrotolata: spirale piatta vista di fronte
    t_ = np.linspace(0, 6.2 * 2 * math.pi, 150); r = .045 + .0205 * t_ / (2 * math.pi) * 1.02; L += muovi(tubo(np.stack([r * np.cos(t_), np.zeros(150), r * np.sin(t_)], 1), .024, 6, mat='manichetta', piatto=.36, su=(0, 1, 0), zona='manichetta', taglio=1.6, tappi=False), 0, y + .078, .055)
    L += tubo(raccorda([(.165, y + .078, .055), (.19, y + .075, -.08), (.12, y + .06, -.20), (.02, y + .06, -.215)], .06, 4), .017, 8, mat='manichetta', zona='manichetta') + muovi(gira(tornio([(.021, 0), (.021, .03), (.014, .04), (.013, .16), (.020, .20), (.017, .205), (0, .19)], 14, mat='ottone', zona='lancia', liscio=40), -90, 'y'), .02, y + .06, -.215)
    L += muovi(gira(tornio([(0, 0), (.028, 0), (.028, .05), (.034, .055), (.034, .075), (.022, .08), (.022, .11)], 16, mat='ottone', zona='rubinetto', liscio=30), 0), -.185, y + .10, -.27) + muovi(gira(tubo(np.c_[cerchio(.034, 18), np.zeros(18)], .005, 6, mat='rosso', chiuso=True) + scatola(.066, .008, .005, (0, 0, -.002), .001, 'rosso') + scatola(.008, .066, .005, (0, 0, -.002), .001, 'rosso'), 90, 'x'), -.185, y + .055, -.215)
    L += lastra(W - .096, H - .096, (0, y - .004, 0), 'vetro', .7, 'vetro') + davanti(cilindro(.012, .010, n=14, s=.002, senza='b', mat='cromo'), W / 2 - .024, y - .012, 0)
    L += scatola(.25, .0018, .25, (0, -.0012, H / 2 + .10), .0004, 'cartello', 1.2, senza='rb', zona='cartello')

    def dipingi(t):
        t.vernice(t.dove('rosso'), rgb(182, 22, 18), .36, .55, ruggine=.4, sotto=(120, 116, 110)); t.vernice(t.dove('interno'), rgb(150, 24, 20), .5, .1); t.metallo(t.dove('ottone'), (196, 160, 92), .34); t.metallo(t.dove('cromo')); i = t.dove('manichetta'); t.da_foto(i, 'Fabric030', .06, tinta=(206, 200, 184), rilievo=1.2); v = t.U[i][:, 0]; t.velo(i, salto(np.abs((v - v.min()) % .05 - .025), .0035, .0015) * .8, rgb(176, 40, 32), .85); t.velo(i, salto(t.rum(i, 14, 4, 5), .5, .75) * .5, rgb(120, 104, 80), .9)
        i = t.dove('vetro'); g = t.foto(i, 'Fingerprints003', 'Opacity', .35)[:, 0]; p = t.foto(i, 'SurfaceImperfections002', 'Opacity', .6)[:, 0]; t.C[i] = rgb(206, 214, 216); t.R[i] = .07 + g * .3; t.velatura(i, .10 + g * .16 + p * .12); F = Foglio(920, 1120)
        for y0, y1, testo, px in ((44, 156, 'IDRANTE', 96), (1022, 1090, 'ROMPERE IL VETRO IN CASO DI INCENDIO', 38)): F.r(60, y0, 860, y1, (240, 238, 232), tondo=10); F.t(460, (y0 + y1) / 2, testo, 'Inter-Black', px, (190, 22, 18), largo=760)
        j = t.stampa(i, F.im, usura=.12); t.T[j] = np.maximum(t.T[j], .95 * salto(np.abs(t.C[j] - rgb(206, 214, 216)).sum(1), .12, .38))
        i = t.dove(zona='cartello'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(750, 750, (196, 24, 20)); F.r(22, 22, 728, 728, None, (255, 255, 255), 8); F.incolla(idrante_segno(520), 130, 60); F.t(375, 652, 'IDRANTE N. 3', 'Inter-Black', 70, (255, 255, 255)); t.C[i] = rgb(196, 24, 20); t.R[i] = .42; t.stampa(f, F.im)
        z = t.dove(('rosso', 'interno', 'ottone', 'manichetta', 'cartello', 'cromo')); t.sporco(z, .5, basso=0); t.polvere(z, .9); t.ditate(t.dove('rosso'), .5, .3)
    return L, dipingi


# ---------------------------------------------------------------- valigetta del pronto soccorso
@arredo('valigetta_soccorso', lato=512, ss=3, suono='plastica', mobile=True, solidi=[], note='Valigetta 0,32 x 0,12 x 0,24 m in piedi; sdraiata si gira di 90 gradi.')
def valigetta_soccorso():
    W, D, H = .32, .115, .235; L = []
    for s in (-1, 1): L += muovi(morbida(W, D / 2 - .001, H, .016, (0, 0, 0), 3, 1, mat='verde', pesi=dict(f=1.4 if s < 0 else .5, r=1.4 if s > 0 else .2), senza='f' if s > 0 else 'r', zona='guscio'), 0, s * (D / 4 + .0005), .006)
    L += scatola(W - .012, .010, H - .012, (0, 0, .012), .004, 'grigio', .6, senza='fr', zona='giunto') + tubo(raccorda([(-.062, 0, H + .002), (-.058, 0, H + .034), (.058, 0, H + .034), (.062, 0, H + .002)], .014, 4), .0085, 10, mat='nero', zona='manico', piatto=.8)
    for x in (-.085, .085): L += scatola(.036, .030, .012, (x, 0, H + .004), .003, 'nero', 1) + scatola(.030, .006, .040, (x, -D / 2 - .0005, H - .038), .002, 'nero', 1.2, senza='r')
    for x in (-.10, .10): L += scatola(.03, .10, .008, (x, 0, 0), .002, 'nero', .6, senza='a')

    def dipingi(t):
        t.plastica(t.dove('verde'), rgb(10, 116, 66), .40, macchie=.04, graffi=.7); t.plastica(t.dove('grigio'), rgb(196, 198, 196), .5); t.plastica(t.dove('nero'), rgb(26, 27, 28), .46); i = t.dove(zona='guscio'); f = i[np.abs(t.N[i][:, 1]) > .75]; F = Foglio(1280, 940); F.incolla(croce(400, (255, 255, 255)), 440, 176); F.t(640, 650, 'PRONTO SOCCORSO', 'Inter-Black', 108, (255, 255, 255), largo=900); F.t(640, 734, 'cassetta di medicazione', 'Inter-SemiBold', 46, (255, 255, 255))
        for k in np.unique(t.k[f]): t.stampa(f[t.k[f] == k], F.im, 0, 0, W, H, ruv=.42, usura=.4)
        # riquadro in rilievo
        d = np.maximum(np.abs(t.P[i][:, 0]) - W / 2, np.abs(t.P[i][:, 2] - H / 2 - .006) - H / 2) + .032; t.H[i] -= salto(d, -.0015, .0015) * .0016; t.C[i] *= (1 - .2 * np.exp(-np.abs(d) / .0012))[:, None]
        t.sporco(forza=.5, basso=.03); t.polvere(forza=.6); t.ditate(forza=.4)
    return L, dipingi


# ---------------------------------------------------------------- cartello del pavimento bagnato
@arredo('cartello_bagnato', lato=1024, suono='plastica', mobile=True, solidi=[[-.14, -.15, 0, .14, .15, .6]], note='A cavalletto, 0,62 m.')
def cartello_bagnato():
    a = 13; h = .625; p = estruso([(-.140, 0), (-.095, 0), (-.080, .012), (.080, .012), (.095, 0), (.140, 0), (.126, .50), (.108, h - .02), (.090, h), (-.090, h), (-.108, h - .02), (-.126, .50)], .010, fori=[rettangolo(.090, .026, .012, 3, (0, h - .038))], r=.003, mat='giallo', verso='f', zona='anta', peso=1.2, liscio=25); L = []
    for s in (0, 1): q = muovi(gira(p, -a, 'x', (0, 0, h)), 0, -.006, 0); L += con(gira(q, 180 * s), caso=s)
    L += muovi(gira(cilindro(.007, .15, (0, 0, -.075), 10, .001, mat='giallo'), 90, 'y'), 0, 0, h - .012); lo = min(x.P[:, 2].min() for x in L); L = muovi(L, 0, 0, -lo) + tondo((-.10, -.075, .27), (-.10, .075, .27), .0025, 5, mat='nero')

    def dipingi(t):
        t.plastica(t.dove('giallo'), rgb(238, 186, 16), .44, macchie=.05, graffi=.9); t.plastica(t.dove('nero'), rgb(30, 30, 32)); i = t.dove(zona='anta'); F = Foglio(1120, 2500); F.incolla(triangolo(900, omino_scivola(400)), 110, 480); F.t(560, 1530, 'ATTENZIONE', 'Inter-Black', 160, (22, 22, 24), largo=980); F.t(560, 1720, 'PAVIMENTO', 'Inter-Bold', 128, (22, 22, 24)); F.t(560, 1880, 'BAGNATO', 'Inter-Bold', 128, (22, 22, 24)); F.r(140, 1990, 980, 2004, (22, 22, 24)); F.t(560, 2110, 'Impresa Pulizie Splendor Notte', 'Inter-Medium', 54, (22, 22, 24))
        for k in np.unique(t.k[i]): t.stampa(i[t.k[i] == k], F.im, 0, .3125, .28, .625, usura=.45, ruv=.5)
        t.sporco(forza=.7, basso=.06, c=(66, 56, 42)); t.polvere(forza=.6); t.ditate(forza=.4)
    return L, dipingi


# ---------------------------------------------------------------- transenna
@arredo('transenna', lato=512, ss=3, suono='metallo', mobile=True, solidi=[[-1.0, -.05, .10, 1.0, .05, 1.08]], note='Transenna zincata 2,00 x 1,08 m; i piedi sporgono 0,28 m davanti e dietro.')
def transenna():
    c = raccorda([(-.985, 0, .20), (-.985, 0, 1.062), (.985, 0, 1.062), (.985, 0, .20)], .10, 5); L = tubo(np.vstack([c, [(-.985, 0, .20)]])[:-1], .019, 10, mat='zinco', zona='telaio', tappi=False) + tondo((-.985, 0, .21), (.985, 0, .21), .0165, 8, mat='zinco', tappi=False, zona='telaio'); q = tondo((0, 0, .21), (0, 0, 1.05), .0078, 6, mat='zinco', zona='sbarra', tappi=False); n = 15
    for k in range(n): L += [replace(p, copia=('sb', k % 4, i)) for i, p in enumerate(muovi(q, -.985 + 1.97 * (k + 1) / (n + 1), 0, 0))]
    for x in (-.80, .80): L += tubo(raccorda([(x, -.28, .012), (x, -.24, .012), (x, -.03, .115), (x, .03, .115), (x, .24, .012), (x, .28, .012)], .04, 3), .012, 8, mat='zinco', zona='piede') + tondo((x, 0, .10), (x, 0, .22), .014, 8, mat='zinco', tappi=False)
    for z in (.40, .86): L += tubo(raccorda([(.985, 0, z), (1.035, 0, z), (1.035, 0, z - .05)], .015, 2), .007, 6, mat='zinco', zona='gancio') + muovi(tubo(np.c_[cerchio(.020, 12), np.zeros(12)], .005, 5, mat='zinco', chiuso=True), -1.022, 0, z - .02)
    L += scatola(.62, .004, .17, (0, -.013, .60), .001, 'targa', 1.5, zona='targa')

    def dipingi(t):
        t.zincato(t.dove('zinco'), .44); i = t.dove('zinco'); t.ruggine(i, salto(t.rum(i, 8, 4, 3), .60, .76) * .9); i = t.dove('targa'); t.vernice(i, rgb(214, 214, 208), .4, .5); F = Foglio(1860, 510, (214, 214, 208)); [F.d.polygon([(x, 0), (x + 130, 0), (x - 380 + 130, 510), (x - 380, 510)], fill=(196, 26, 22)) for x in range(0, 2400, 260)]; F.r(330, 120, 1530, 390, (236, 236, 230)); F.t(930, 255, 'ACCESSO VIETATO', 'Inter-Black', 124, (24, 24, 26), largo=1120)
        for k in np.unique(t.k[i[np.abs(t.N[i][:, 1]) > .7]]): j = i[(t.k[i] == k) & (np.abs(t.N[i][:, 1]) > .7)]; t.stampa(j, F.im, 0, 0, .62, .17, usura=.4)
        t.sporco(forza=.5, basso=.08); t.polvere(forza=.4)
    return L, dipingi


# ---------------------------------------------------------------- carrello delle pulizie
def filo_secchio(w, d, h, r, p, mat, k, su=1.12):
    """Secchio rettangolare stondato, aperto, con spessore: fuori, orlo e dentro."""
    n = 5; a, b = rettangolo(w, d, r, n), rettangolo(w * su, d * su, r * su, n); g = [(a * .92, 0), (a, .010), (b, h - .012), (b * 1.03, h - .010), (b * 1.03, h), (b * .965, h), (a * .93, .012)]; righe = [np.c_[np.vstack([c, c[:1]]), np.full(len(c) + 1, z)] for c, z in g]
    L = superficie(np.array(righe[:3]), mat=mat, chiusa=True, zona=k) + superficie(np.array(righe[2:6]), mat=mat, chiusa=True, zona=k) + superficie(np.array(righe[5:]), mat=mat, chiusa=True, zona=k + '_dentro', peso=.6); L += estruso(a * .93, .001, (0, 0, .011), 0, mat=mat, senza='bl', peso=.5, zona=k + '_fondo'); return muovi(L, *p)


@arredo('carrello_pulizie', suono='plastica', mobile=True, ao_max=.3, solidi=[[-.42, -.24, 0, .54, .24, .95]], note="Carrello a due secchi con strizzatore; il mocio e' appoggiato al manico e sporge fino a x = +0,66 e arriva a 1,48 m d'altezza.")
def carrello_pulizie():
    L = []; z = .125; BX, RX = .150, -.205
    for s in (-1, 1): L += tubo(raccorda([(-.40, s * .19, z), (.38, s * .19, z), (.42, s * .19, .93), (.42, 0, .95), (.42, 0, .951)], [.05, .05, .001], 5)[:-2], .012, 10, mat='cromo', zona='telaio', tappi=False)
    L += tondo((.42, -.19, .93), (.42, .19, .93), .012, 10, mat='cromo', tappi=False, zona='telaio') + tondo((-.40, -.19, z), (-.40, .19, z), .012, 10, mat='cromo', tappi=False) + tondo((0, -.19, z), (0, .19, z), .010, 8, mat='cromo', tappi=False) + tubo([(.42, -.13, .93), (.42, .13, .93)], .0165, 10, mat='gomma', zona='presa')
    for x in (-.36, .36):
        for y in (-.19, .19): L += rotella((x, y, 0), .036, .022, 35 if x < 0 else -12, 'gomma', 'grigio', 'zinco', 16)
    L += filo_secchio(.30, .27, .27, .04, (BX, 0, z + .014), 'blu', 'secchio_blu') + filo_secchio(.30, .27, .27, .04, (RX, 0, z + .014), 'rosso', 'secchio_rosso')
    for x, m, h, k in ((BX, 'acqua_pulita', .13, 1.0), (RX, 'acqua_sporca', .17, 1.022)): L += estruso(rettangolo(.30 * k, .27 * k, .04, 5), .001, (x, 0, z + h), 0, mat=m, senza='bl', zona=m, peso=1.3)
    for x in (-.205, .150): L += tubo(raccorda([(x - .150, -.155, z + .26), (x - .150, -.185, z + .20), (x + .150, -.185, z + .20), (x + .150, -.155, z + .26)], .03, 3), .003, 5, mat='cromo', zona='manico_secchio', tappi=False)
    # strizzatore a ganasce sul secchio rosso
    y0 = z + .285; L += scatola(.24, .05, .13, (RX, -.085, y0), .010, 'grigio', .9, zona='strizzatore') + scatola(.24, .05, .13, (RX, .085, y0), .010, 'grigio', .9, zona='strizzatore') + scatola(.018, .20, .10, (RX - .116, 0, y0 + .02), .004, 'grigio', .8) + scatola(.018, .20, .10, (RX + .116, 0, y0 + .02), .004, 'grigio', .8) + muovi(gira(scatola(.20, .010, .11, (0, 0, 0), .003, 'giallo', .9, zona='ganascia'), 16, 'x'), RX, -.050, y0 + .02) + muovi(gira(scatola(.20, .010, .11, (0, 0, 0), .003, 'giallo', .9, zona='ganascia'), -16, 'x'), RX, .050, y0 + .02)
    L += tubo(raccorda([(RX - .122, .07, y0 + .06), (RX - .150, .07, y0 + .06), (RX - .180, .07, y0 + .36)], .03, 4), .0095, 8, mat='cromo', zona='leva_strizz') + tubo([(RX - .1695, .07, y0 + .255), (RX - .180, .07, y0 + .36)], .0135, 8, mat='gomma')
    # mocio: manico appoggiato al telaio e frange nel secchio blu
    a, b = np.array([BX - .01, .02, .46]), np.array([.659, .142, 1.478]); L += tubo([a, b], .0125, 10, mat='giallo', zona='manico_mocio', taglio=3) + tubo([a + (b - a) * .93, b], .0140, 10, mat='gomma') + morbida(.13, .05, .055, .016, (BX - .017, .018, .415), 2, 1, mat='blu_scuro', zona='attacco'); R = random.Random(3)
    for k in range(26):
        g = 2 * math.pi * k / 26 + R.uniform(-.1, .1); r0, r1 = R.uniform(.018, .052), R.uniform(.075, .118); x, y = BX - .017, .018; L += tubo(raccorda([(x + r0 * math.cos(g), y + r0 * .45 * math.sin(g), .425), (x + r1 * .75 * math.cos(g), y + r1 * .65 * math.sin(g), .36), (x + r1 * math.cos(g), y + r1 * .85 * math.sin(g), .27 + R.uniform(-.01, .02))], .05, 2), .0095, 5, mat='frange', zona='frange', tappi=False, taglio=1)
    # flaconi in una vaschetta appesa fuori dal manico
    L += scatola(.11, .30, .10, (.487, 0, .60), .008, 'grigio', .8, zona='vaschetta', senza='a') + scatola(.10, .28, .002, (.487, 0, .625), 0, 'grigio', .4, senza='bfrsd')
    for k, (y, m) in enumerate(((-.09, 'flac_verde'), (0, 'flac_bianco'), (.09, 'flac_azzurro'))): L += tornio([(0, .0), (.036, 0), (.040, .006), (.040, .13), (.034, .155), (.014, .172), (.014, .185)], 14, (.487, y, .627), m, zona=m, liscio=50, peso=1.2) + scatola(.030, .055, .026, (.487, y - .010, .812), .005, 'rosso' if k == 0 else 'blu_scuro', 1) + scatola(.010, .012, .034, (.487, y - .030, .786), .002, 'grigio', .8)

    def dipingi(t):
        t.metallo(t.dove('cromo'), (198, 198, 196), .28); t.zincato(t.dove('zinco')); t.gomma(t.dove('gomma')); t.plastica(t.dove('grigio'), rgb(110, 114, 118), .5); t.plastica(t.dove('blu'), rgb(24, 78, 160), .46, macchie=.05); t.plastica(t.dove('rosso'), rgb(178, 30, 26), .46, macchie=.05); t.plastica(t.dove('giallo'), rgb(226, 178, 30), .46); t.plastica(t.dove('blu_scuro'), rgb(22, 50, 100), .46)
        i = t.dove('frange'); t.da_foto(i, 'Fabric030', .10, tinta=(158, 146, 124), rilievo=1.6); q = salto(.40 - t.P[i][:, 2], 0, .12); t.velo(i, q * .65, rgb(84, 74, 58), .55); t.H[i] += np.sin((t.U[i][:, 1] + t.U[i][:, 0] * .8) * 900) * .0006
        for m, c, x in (('acqua_pulita', (96, 118, 120), BX), ('acqua_sporca', (84, 52, 42), RX)):  # torbida, con la schiuma fine lungo i bordi
            i = t.dove(m); d = np.min((.150, .135) - np.abs(t.P[i][:, :2] - (x, 0)), 1); t.C[i] = rgb(c) * (.75 + .5 * t.rum(i, 9, 3, stira=(1, 2.2, 1)))[:, None]; t.R[i] = .06
            t.velo(i, .7 * salto(t.rum(i, 330, 2, 5) + .5 * t.rum(i, 24, 3, 4) - d * 12, .66, .84), rgb(186, 178, 164), .45)
        for m, c, s, sotto, k in (('flac_verde', (40, 140, 80), 'PAVIMENTI', 'detergente neutro', (255, 255, 255)), ('flac_bianco', (226, 228, 228), 'CANDEGGINA', 'non mescolare', (30, 70, 150)), ('flac_azzurro', (60, 140, 200), 'VETRI', 'detergente spray', (255, 255, 255))):
            i = t.dove(m); t.plastica(i, rgb(c), .34); F = Foglio(900, 360)
            for x in (225, 675): F.t(x, 170, s, 'Montserrat', 78, k, peso=900, largo=400); F.t(x, 250, sotto, 'Inter-Medium', 38, k)
            e = i[np.abs(t.N[i][:, 2]) < .3]; u = t.U[e]; t.stampa(e, F.im, float(u[:, 0].min() + u[:, 0].max()) / 2, .100, .251, .10, usura=.2)
        for z in ('secchio_blu', 'secchio_rosso'): i = t.dove(zona=(z + '*',)); d = t.P[i][:, 2]; t.velo(i, salto(np.abs(d - (.27 if 'blu' in z else .31)), .012, .002) * .4 * t.A.campo(lambda p: p.zona.endswith('dentro'))[i], rgb(96, 82, 62), .8)
        e = t.dove(('cromo', 'zinco', 'gomma', 'grigio', 'blu', 'rosso', 'giallo', 'blu_scuro', 'flac_*')); t.sporco(e, .8, (62, 52, 40), basso=.10); t.polvere(e, .5); t.colature(t.dove(('blu', 'rosso')), .4, (78, 60, 44))
    return L, dipingi


# ---------------------------------------------------------------- pannello a cui si appende l'arma comprabile
@arredo('quadretto_arma', suono='metallo', muro=True, suolo=False, ao_max=.12, solidi=[], punti=dict(arma=(0, -.055, .03), gancio_s=(-.20, -.075, -.045), gancio_d=(.20, -.075, -.045)), note="Pannello da parete 1,10 x 0,50 m: origine al centro del retro (metterlo col centro a 1,45 m). L'arma si appende con l'asse lungo x al centro di punti.arma, appoggiata sui due ganci (punti.gancio_s e gancio_d, 0,40 m tra loro). Il cartellino del prezzo e' vuoto apposta: ci scrive il gioco.")
def quadretto_arma():
    W, H = 1.10, .50; L = scatola(W - .03, .012, H - .03, (0, -.008, -(H - .03) / 2), .002, 'pannello', 1.1, senza='r', zona='pannello') + estruso(rettangolo(W, H, .012, 3), .030, fori=[rettangolo(W - .05, H - .05, .004, 2)], r=.003, mat='cornice', verso='f', senza='b', zona='cornice', peso=1.2, peso_lato=.7)
    for x in (-.525, .525):
        for z in (-.225, .225): L += vite((x, -.030, z), .0065, mat='cromo')
    for x in (-.20, .20): L += scatola(.034, .006, .070, (x, -.017, -.085), .002, 'nero', 1.3, senza='r', zona='piastrina') + tubo(raccorda([(x, -.018, -.050), (x, -.092, -.054), (x, -.098, -.016)], .016, 4), .0065, 10, mat='nero', zona='gancio') + tubo(raccorda([(x, -.024, -.0515), (x, -.092, -.0545), (x, -.0975, -.022)], .016, 4), .0088, 10, mat='gomma', zona='guaina') + vite((x, -.020, -.030), .004, mat='cromo') + vite((x, -.020, -.074), .004, mat='cromo')
    L += scatola(.24, .006, .075, (0, -.0165, -.205), .002, 'targhetta', 1.6, senza='r', zona='targhetta') + scatola(.30, .005, .045, (0, -.0165, .165), .002, 'striscia', 1.6, senza='r', zona='striscia')
    # piccola lampada in alto
    L += scatola(.42, .05, .022, (0, -.052, .252), .004, 'nero', .8, zona='lampada') + scatola(.05, .05, .012, (0, -.012, .254), .003, 'nero') + lastra(.39, .030, (0, -.052, .2515), 'luce', 1, 'luce', 'b')

    def dipingi(t):
        i = t.dove('pannello'); t.vernice(i, rgb(58, 66, 68), .5, .3, graffi=.9, macchie=.07); f = i[t.N[i][:, 1] < -.7]; u = t.U[f]; q = np.hypot((u[:, 0] / .025) % 1 - .5, (u[:, 1] / .025) % 1 - .5) * .025; m = salto(.0036 - q, -.0004, .0004) * (t.rett(f, 0, 0, W - .09, H - .09) > 0); t.C[f] *= (1 - .88 * m)[:, None]; t.oc[f] *= 1 - .8 * m; t.H[f] -= m * .0015
        t.vernice(t.dove('cornice'), rgb(116, 40, 34), .44, .8, sotto=(136, 134, 130), ruggine=.4); t.vernice(t.dove('nero'), rgb(26, 27, 29), .45, .5); t.gomma(t.dove('gomma')); t.metallo(t.dove('cromo')); i = t.dove('targhetta'); t.metallo(i, (196, 194, 188), .34, righe=.8); f = i[t.N[i][:, 1] < -.7]; d = t.rett(f, 0, 0, .222, .057, .004); t.solco(f, d, .0016, .0006, .7)
        i = t.dove('striscia'); t.vernice(i, rgb(214, 176, 40), .45, .4); f = i[t.N[i][:, 1] < -.7]; F = Foglio(1500, 225); F.t(750, 112, 'USO RISERVATO ALLA VIGILANZA', 'Stencil', 78, (24, 24, 26)); t.stampa(f, F.im, 0, 0, .30, .045, usura=.4)
        i = t.dove('luce'); t.C[i] = rgb(255, 244, 220); t.R[i] = .5; t.luce(i, rgb(255, 238, 206), 1.); t.sporco(forza=.5, basso=0); t.polvere(forza=.6); f = t.dove(('pannello', 'targhetta', 'striscia')); z = t.P[f]; e = (.05 + .40 * np.exp(-((z[:, 0]) / .30) ** 2)) * (.12 + .88 * salto(z[:, 2], -.32, .25)); t.luce(f, np.clip(t.C[f] * e[:, None] ** .45 * [1, .95, .84], 0, 1))
    return L, dipingi
