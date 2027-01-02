"""L'ambulanza che si apre («Codice rosso»): vano sanitario illuminato, facce interne dei portelli e rampa. Sta dentro la carrozzeria di «ambulanza» (stesso riferimento): le porte fuori le ritaglia il gioco da quel modello."""
import math, random
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio, croce
from pittura import rgb, salto, misto

Z0, Z1, Y0, Y1, X1 = .555, 2.455, -.80, 2.75, 1.06     # pavimento, soffitto, parete verso la cabina, apertura, mezza larghezza


@arredo('ambulanza_vano', lato=1024, suono='metallo', mobile=True, suolo=False, solidi=[], ao_max=.5, raggi=40, qualita=88, punti=dict(luce=(0, 1.6, 2.2)),
        note='Sta dentro «ambulanza». Pezzi: «porta_s», «porta_d» (facce interne, cerniera a |x| 1,02 z -2,80), «rampa» (distesa: esce verso -z da z -2,80 y 0,55, da inclinare di 21,9 gradi), «pedana» (per la porta di ingresso: da y 0 z 0 scende di 10 cm in 88 verso +z). Luce propria già calcolata.')
def ambulanza_vano():
    L = vano(2 * X1, Y1 - Y0, Z1 - Z0, (0, (Y0 + Y1) / 2, Z0), senza='r', mats=dict(a='soffitto', b='pavimento'), mat='parete', pesi=dict(a=.5, b=.9), peso=.8, zona='vano')
    for s in (-1, 1): L += scatola(.085, .050, 1.93, (s * 1.022, 2.768, .55), .006, 'telaio', .6)
    L += scatola(2.12, .050, .050, (0, 2.768, 2.425), .006, 'telaio', .5) + scatola(2.0, .085, .030, (0, 2.758, .526), .004, 'soglia', 1.1)
    # panca a sinistra di chi entra
    L += scatola(.46, 2.10, .40, (-.83, 1.45, Z0), .006, 'mobile', .7, senza='br'); L += [q for k in range(3) for q in scatola(.010, .62, .30, (-.597, .78 + k * .67, Z0 + .05), .004, 'mobile', .8, senza='d', caso=k)]
    L += morbida(.475, 2.06, .085, .028, (-.825, 1.45, Z0 + .40), 2, 3, mat='cuscino', zona='seduta', peso=.8) + morbida(.075, 2.06, .34, .026, (-1.018, 1.45, 1.17), 2, 3, mat='cuscino', zona='schienale', peso=.8)
    for y in (.80, 1.45, 2.10): L += scatola(.030, .048, .010, (-.60, y, 1.042), .002, 'nero', .8) + tubo(raccorda([(-.98, y, 1.18), (-.94, y, 1.055), (-.66, y, 1.050), (-.585, y, 1.030)], .03, 3), .0025, 5, mat='cinghia', peso=.8, piatto=7.)
    # mobili a destra: cassetti, piano, pensili
    L += scatola(.33, 3.10, .74, (.895, .78, Z0), .006, 'mobile', .6, senza='brd')
    for k in range(4):
        y = -.44 + k * .76
        for j, (h, z) in enumerate(((.20, .03), (.20, .25), (.22, .47))): L += scatola(.016, .735, h, (.724, y, Z0 + z), .004, 'mobile', .9, senza='d', caso=k * 3 + j) + scatola(.012, .16, .016, (.711, y, Z0 + z + h - .05), .003, 'nero', .8, senza='d')
    L += scatola(.37, 3.10, .030, (.875, .78, 1.295), .008, 'metallo', .8, senza='d') + scatola(.26, 3.10, .70, (.93, .78, 1.73), .006, 'mobile', .6, senza='rd')
    for k in range(4): L += lastra(.66, .56, (.7985, -.38 + k * .775, 2.08), 'plexi', 1.7, f'plexi{k}', 's') + scatola(.008, .69, .018, (.796, -.38 + k * .775, 1.782), .002, 'metallo', .8, senza='d') + scatola(.008, .69, .018, (.796, -.38 + k * .775, 2.362), .002, 'metallo', .8, senza='d')
    # sul piano e alla parete: guanti, aspiratore, prese dell'ossigeno, disinfettante
    for k, c in enumerate(('guanti_a', 'guanti_b', 'guanti_c')): L += scatola(.10, .235, .085, (.99, 1.95 - k * .26, 1.50), .004, c, 1.5, senza='d')
    L += scatola(.14, .30, .26, (.96, 1.02, 1.325), .016, 'grigio', 1.1, senza='b') + cilindro(.058, .20, (.86, .74, 1.325), 16, .003, mat='vasetto', peso=1.) + cilindro(.062, .022, (.86, .74, 1.525), 16, .004, mat='nero', peso=.8) + tubo(raccorda([(.86, .74, 1.545), (.86, .76, 1.60), (.93, .90, 1.62), (.95, 1.00, 1.56)], .03, 4), .005, 7, mat='nero', peso=.6)
    for k in range(3): L += scatola(.020, .30, .09, (1.046, .30 - k * .42, 1.46), .006, 'grigio', 1., senza='d') + [q for j, c in enumerate(('verde', 'bianco_', 'giallo')) for q in scatola(.014, .036, .036, (1.030, .21 - k * .42 + j * .09, 1.487), .006, c, .9, senza='d')]
    L += cilindro(.034, .15, (.84, 2.14, 1.325), 14, .006, mat='blu', peso=1.1) + cilindro(.010, .05, (.84, 2.14, 1.475), 8, .001, mat='bianco_', peso=.6) + scatola(.06, .014, .012, (.822, 2.14, 1.52), .002, 'bianco_', .6)
    # in fondo: bombole, estintore, zaino, finestrino verso la cabina
    for k, x in enumerate((-.93, -.755)): L += tornio([(.074, 0), (.076, .01), (.076, .74), (.066, .79), (.034, .83), (.022, .84), (.022, .87)], 20, (x, -.67, Z0), mat='bombola', zona=f'bombola{k}', liscio=40, peso=.8) + cilindro(.018, .05, (x, -.67, Z0 + .865), 10, .002, mat='ottone', peso=.6)
    for z in (.80, 1.25): L += scatola(.40, .012, .035, (-.845, -.588, z), .002, 'metallo', .7)
    L += morbida(.34, .21, .48, .05, (-.33, -.66, Z0), 3, 2, gonfia=dict(f=.03, a=.01), mat='zaino', zona='zaino', peso=1.) + morbida(.26, .06, .22, .024, (-.33, -.525, Z0 + .08), 2, 1, mat='zaino', zona='tasca', peso=1.)
    L += tornio([(.050, 0), (.052, .008), (.052, .34), (.040, .39), (.016, .41), (.016, .44)], 16, (.20, -.68, Z0), mat='estintore', zona='estintore', liscio=40, peso=.9) + scatola(.085, .025, .020, (.215, -.68, Z0 + .44), .004, 'nero', .7)
    L += scatola(.72, .020, .46, (-.18, Y0 + .008, 1.62), .010, 'nero', .6, senza='f') + lastra(.64, .38, (-.18, Y0 + .020, 1.85), 'finestrino', .8, 'finestrino', 'r')
    # soffitto: due strisce di luce, maniglione giallo, gancio per le flebo; a terra le guide della barella
    for s in (-1, 1): L += scatola(.135, 2.90, .022, (s * .44, .95, 2.434), .004, 'telaio', .4, senza='a') + lastra(.105, 2.82, (s * .44, .95, 2.4335), 'led', .6, 'led', 'b') + scatola(.052, 2.30, .012, (s * .30, 1.55, Z0 + .001), .002, 'metallo', .9, senza='b')
    L += tubo(raccorda([(0, -.30, 2.45), (0, -.30, 2.345), (0, 2.30, 2.345), (0, 2.30, 2.45)], .05, 5), .0155, 12, mat='giallo', peso=.7, tappi=False) + [q for y in (.55, 1.40) for q in tubo([(0, y, 2.45), (0, y, 2.35)], .010, 8, mat='giallo', peso=.6, tappi=False)]
    # portelli, faccia interna
    for s, n in ((-1, 'porta_s'), (1, 'porta_d')):
        D = scatola(.965, .040, 1.86, (s * .505, 2.771, .585), .008, 'porta', .8, zone=dict(f='porta_f'), zona='porta_b') + morbida(.72, .018, .60, .008, (s * .53, 2.745, .72), 2, 1, mat='porta', zona='pannello', peso=.8, senza='r') + lastra(.44, .67, (s * .525, 2.7495, 1.935), 'vetro_satinato', 1., 'vetro', 'f') + scatola(.50, .008, .024, (s * .525, 2.747, 1.582), .003, 'nero', .6, senza='r') + scatola(.50, .008, .024, (s * .525, 2.747, 2.266), .003, 'nero', .6, senza='r')
        D += [q for x in (-.238, .238) for q in scatola(.024, .008, .70, (s * .525 + x, 2.747, 1.585), .003, 'nero', .6, senza='r')] + tubo(raccorda([(s * .14, 2.750, 1.18), (s * .14, 2.700, 1.18), (s * .14, 2.700, 1.50), (s * .14, 2.750, 1.50)], .022, 4), .0095, 9, mat='giallo', peso=.7, tappi=False) + scatola(.05, .016, .11, (s * .075, 2.744, 1.02), .004, 'nero', .8, senza='r'); L += con(D, parte=n)
    # rampa: piano di alluminio mandorlato con i bordi rialzati
    R = scatola(.80, 1.46, .016, (0, 3.53, .534), .003, 'rampa', .9, zone=dict(a='rampa_a')) + [q for s in (-1, 1) for q in scatola(.022, 1.46, .046, (s * .411, 3.53, .528), .004, 'bordo_rampa', .8)] + scatola(.80, .05, .006, (0, 4.272, .528), .002, 'bordo_rampa', .8); L += con(R, parte='rampa')
    # pedana dell'ingresso: dal pavimento dentro (y 0, z 0) scende di 10 cm verso +z
    D = gira(scatola(1.54, .88, .012, (0, -.44, -.012), .003, 'rampa', .8, zone=dict(a='rampa_a'), senza='b') + [q for s in (-1, 1) for q in scatola(.040, .88, .004, (s * .748, -.44, 0), .001, 'bordo_rampa', .7, senza='b')], 6.5, 'x'); return L + con(D, parte='pedana'), dipingi


def scaffale(seme):
    """Quello che si vede dietro il plexiglas: due ripiani di garze, bende, siringhe, tubi."""
    R = random.Random(seme); F = Foglio(660, 560, (172, 178, 180)); F.r(0, 268, 660, 286, (214, 218, 218)); F.r(0, 544, 660, 560, (214, 218, 218)); C = ((232, 236, 236), (214, 226, 234), (62, 128, 176), (226, 232, 226), (34, 140, 104), (222, 180, 62), (196, 62, 44), (240, 240, 236), (150, 176, 192))
    for base in (266, 542):
        x = 10
        while x < 640:
            w, h = R.randint(38, 104), R.randint(70, 205); w = min(w, 648 - x); c = C[R.randrange(len(C))]; F.r(x, base - h, x + w - 4, base, c); F.r(x, base - h, x + w - 4, base - h + 5, tuple(min(255, q + 18) for q in c)); F.r(x + 6, base - h * .72, x + w - 10, base - h * .40, (246, 246, 244))
            if w > 50: F.righe(x + 9, base - h * .68, x + w - 13, 3, max(7, h * .08), (70, 76, 82), seme=R.randrange(99))
            if R.random() < .45: F.r(x + 6, base - h * .30, x + w - 10, base - h * .22, C[R.randrange(2, 7)])
            x += w + R.choice((0, 0, 3, 14))
    return F


def dipingi(t):
    bianco, n = rgb(226, 230, 229), np.arange(t.n); i = t.dove(('parete', 'soffitto', 'telaio', 'mobile', 'porta')); t.plastica(i, bianco, .42, macchie=.02, graffi=.45); j = t.dove('mobile'); t.tinta(j, rgb(206, 214, 219)); t.tinta(t.dove('telaio'), rgb(196, 200, 202))
    i = t.dove('parete'); P = t.P[i]
    for y in (-.05, .90, 1.85): t.solco(i, np.where(np.abs(t.N[i][:, 0]) > .5, np.abs(P[:, 1] - y), 1), .008, .002, .6)
    t.velo(i, (np.abs(t.N[i][:, 0]) > .5) * salto(.045 - np.abs(P[:, 2] - 1.66), 0, .003) * (P[:, 0] < 0), rgb(206, 74, 28), .35)
    i = t.dove('pavimento'); t.plastica(i, rgb(82, 94, 106), .55, graffi=.9); g = t.rum(i, 260, 2, 3); t.velo(i, salto(g, .66, .74) * .55, rgb(168, 178, 186)); t.velo(i, salto(.30 - g, 0, .06) * .5, rgb(40, 46, 54)); P = t.P[i]; q = salto(t.rum(i, 6, 5, 8, (1, .45, 1)) - .10 * np.abs(P[:, 1] - 1.9), .50, .62); t.velo(i, q * .85, rgb(74, 10, 8), .28); t.velo(i, salto(t.rum(i, 38, 3, 12), .74, .80) * .8 * (P[:, 1] > .8), rgb(90, 12, 9), .3)
    t.metallo(t.dove(('soglia', 'rampa', 'metallo')), (186, 188, 190), .36, righe=.2); i = t.dove(('soglia',)); t.rilievo(i, 'DiamondPlate001', .35, 1.); i = t.dove(zona='rampa_a'); t.rilievo(i, 'DiamondPlate001', .40, 1.3); t.velo(i, t.foto(i, 'DiamondPlate001', 'Color', .40)[:, 0] * .0 + salto(t.rum(i, 5, 4, 2), .5, .8) * .35, rgb(96, 92, 86)); i = t.dove('bordo_rampa'); t.vernice(i, rgb(232, 176, 24), .45, .7); q = ((t.P[i][:, 1] / .12) % 1) < .5; t.C[i] = np.where(q[:, None], t.C[i], rgb(26, 26, 27))
    i = t.dove('cuscino'); t.plastica(i, rgb(190, 62, 30), .40, grana=1.2, graffi=.5); P = t.P[i]
    for y in (.765, 1.45, 2.135): d = np.abs(P[:, 1] - y - .342 + .342); t.solco(i, d, .012, .004, .7)
    t.velo(i, salto(t.rum(i, 7, 5, 21), .66, .74) * .8, rgb(84, 12, 9), .3)
    for m, c, r in (('nero', (30, 31, 33), .5), ('grigio', (150, 158, 162), .45), ('bianco_', (232, 234, 232), .35), ('blu', (36, 92, 168), .3), ('giallo', (236, 180, 28), .38), ('verde', (40, 140, 90), .4)):
        i = t.dove(m)
        if len(i): t.plastica(i, rgb(*c), r)
    t.metallo(t.dove('ottone'), (176, 140, 70), .35); i = t.dove('cinghia'); t.plastica(i, rgb(34, 36, 40), .8); i = t.dove('vasetto'); t.C[i] = rgb(196, 210, 208); t.R[i] = .12; t.velo(i, salto(1.40 - t.P[i][:, 2], 0, .004) * .9, rgb(112, 22, 16), .1)
    i = t.dove('bombola'); t.vernice(i, rgb(228, 230, 228), .36, .5); t.velo(i, salto(t.P[i][:, 2] - 1.29, 0, .004), rgb(240, 242, 240)); F = Foglio(300, 420, (0, 0, 0, 0)); F.t(150, 90, 'O₂', 'Inter-Black', 120, (20, 60, 130)); F.t(150, 210, 'OSSIGENO\nMEDICINALE', 'Inter-Bold', 42, (30, 34, 40))
    for k, x in enumerate((-.93, -.755)): j = t.dove(zona=f'bombola{k}'); a = np.arctan2(t.P[j][:, 0] - x, t.P[j][:, 1] + .67); t.stampa(j, F.im, 0, 1.02, .16, .224, su=np.c_[-a * .076, t.P[j][:, 2]], ruv=.4)
    i = t.dove('estintore'); t.vernice(i, rgb(190, 24, 18), .28, .5); a = np.arctan2(t.P[i][:, 0] - .20, t.P[i][:, 1] + .68) * .052; t.velo(i, (np.abs(a) < .055) * (np.abs(t.P[i][:, 2] - .74) < .07), rgb(236, 232, 220), .5)
    i = t.dove('zaino'); t.plastica(i, rgb(196, 38, 26), .78, grana=1.6); f = t.dove(zona='zaino'); t.velo(f, salto(.020 - np.abs(t.P[f][:, 2] - .90), 0, .002), rgb(222, 226, 222), .3); f = t.dove(zona='tasca'); f = f[t.N[f][:, 1] > .6]; t.stampa(f, croce(300).convert('RGBA') if hasattr(croce(300), 'convert') else croce(300), .33, .745, .11, .11, su=np.c_[-t.P[f][:, 0], t.P[f][:, 2]])
    for k, c in enumerate(((52, 112, 188), (60, 150, 110), (150, 84, 160))):
        i = t.dove(f'guanti_{"abc"[k]}'); t.C[i] = rgb(*c); t.R[i] = .5; F = Foglio(470, 170, c); F.t(150, 60, 'GUANTI', 'Inter-Black', 60, (255, 255, 255)); F.t(150, 116, 'nitrile, taglia ' + 'SML'[k], 'Inter-Medium', 30, (235, 240, 245)); F.d.ellipse((310, 45, 440, 125), fill=(240, 240, 238)); F.d.ellipse((330, 58, 420, 112), fill=(30, 40, 60)); j = i[t.N[i][:, 0] < -.8]; t.stampa(j, F.im)
    for k in range(4): i = t.dove(zona=f'plexi{k}'); t.stampa(i, scaffale(k + 3).im); t.R[i] = .14; d = t.rett(i, 0, 0, .66, .56); t.velo(i, 1 - salto(d, .010, .013), rgb(60, 64, 68)); t.velo(i, np.exp(-((t.U[i][:, 0]) / .006) ** 2) * .8, rgb(150, 156, 160))
    i = t.dove('finestrino'); t.C[i] = rgb(16, 20, 24); t.R[i] = .08
    # portelli: fasce rifrangenti che si vedono quando sono aperti
    i = t.dove(zona=('porta_f', 'pannello')); i = i[t.N[i][:, 1] < -.5]; P = t.P[i]; z = P[:, 2]; c = (((np.abs(P[:, 0]) + z) / .15) % 1) < .5; q = salto(.095 - np.abs(z - 1.42), 0, .003) * (np.abs(np.abs(P[:, 0]) - .52) < .43); t.velo(i, q, None, .3); t.C[i] = np.where((q > .5)[:, None], np.where(c[:, None], rgb(214, 40, 22), rgb(236, 196, 28)), t.C[i])
    i = t.dove('vetro_satinato'); t.C[i] = rgb(188, 200, 206); t.R[i] = .3; z = t.dove(('parete', 'mobile', 'porta', 'telaio', 'soffitto')); t.sporco(z, .30, (96, 88, 74), basso=.25, angoli=.8); t.polvere(z, .12); mani = t.dove(zona=('porta_f', 'pannello')); t.velo(mani, salto(t.rum(mani, 9, 5, 31, (1, 1, .35)), .68, .75) * .85 * (t.P[mani][:, 2] < 1.35), rgb(88, 12, 9), .3)
    # luce: due strisce sul soffitto
    S = [((s * .44, y, 2.425), (0, 0, -1), .34) for s in (-1, 1) for y in np.linspace(-.30, 2.25, 6)]; tutto = t.dove(('parete', 'soffitto', 'pavimento', 'telaio', 'soglia', 'mobile', 'metallo', 'cuscino', 'nero', 'grigio', 'bianco_', 'blu', 'giallo', 'verde', 'ottone', 'cinghia', 'vasetto', 'bombola', 'estintore', 'zaino', 'guanti_a', 'guanti_b', 'guanti_c', 'plexi', 'finestrino', 'porta', 'vetro_satinato')); t.illumina(tutto, S, 1., .16)
    i = t.dove('led'); t.C[i] = rgb(250, 252, 255); t.luce(i, rgb(244, 250, 255), 1.); i = t.dove(('porta', 'vetro_satinato')); t.E[i] *= .55; i = t.dove(('rampa', 'bordo_rampa')); t.E[i] = 0
