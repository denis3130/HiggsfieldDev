"""Arredi che partono dalla forma di modelli liberi (Sketchfab, CC BY): sedia da ufficio, telefono, divano. Misure, pezze e pittura sono rifatte qui."""
import math
from dataclasses import replace
import numpy as np
from forme import *
from registro import arredo
from etichette import Foglio
from pittura import rgb, salto, misto
import fonti


def strappo(t, i, a, b, ra, rb, seme=0, spugna=(168, 140, 88)):
    """Tessuto o pelle strappati con la gommapiuma che esce: a, b coordinate dei pixel i attorno al centro, ra e rb i raggi."""
    d = np.hypot(a / ra, b / rb) + (t.rum(i, 45, 4, seme) - .5) * 1.1; m = salto(1 - d, 0, .10); orlo = salto(1 - np.abs(d - 1.06) / .16, 0, 1); f = t.foto(i, 'Sponge002', 'Color', .10) @ np.array([.3, .59, .11], np.float32)
    t.velo(i, orlo * .7, rgb(205, 196, 178), .95); t.H[i] += orlo * .0012 - m * .004; t.C[i] = misto(t.C[i], rgb(spugna) * (.25 + f * 1.1)[:, None], m); t.R[i] += (.97 - t.R[i]) * m; t.M[i] *= 1 - m


def nastro(testo, w, h, c, penna):
    """Striscia di nastro coi bordi strappati e una scritta a mano."""
    F = Foglio(int(w * 5000), int(h * 5000)); R = np.random.default_rng(len(testo)); y = np.linspace(4, F.h - 4, 14); s = [(4 + R.uniform(0, 9), v) for v in y]; d = [(F.w - 4 - R.uniform(0, 9), v) for v in y[::-1]]; F.d.polygon(s + d, fill=(*c, 255))
    if testo: F.t(F.w / 2, F.h * .52, testo, 'Shadows', int(F.h * .62), penna, largo=F.w * .9)
    return F.im


# ---------------------------------------------------------------- sedia da ufficio
@arredo('sedia_ufficio', lato=1024, suono='stoffa', mobile=True, ao_max=.25, crediti=['uff_ahmed'], solidi=[[-.27, -.30, 0, .27, .26, .50], [-.27, .20, .50, .27, .36, 1.06]], note='Sedia girevole con braccioli; si siede guardando verso +z.')
def sedia_ufficio():
    _, V, F, _, _ = fonti.leggi('uff_ahmed')[0]; P = fonti.parti(V + [0, 0, .531], F); L = []; quanti = lambda n: [q for q in P if len(q[1]) == n]; basso = lambda q: np.hypot(q[0][:, 0].mean(), q[0][:, 1].mean() + .315) < .03
    for n, tri, mat, zona, peso in ((6680, 1100, 'plastica', 'base', .8), (2260, 1000, 'plastica', 'braccioli', 1.), (1092, 260, 'plastica', 'guscio', .5), (384, 200, 'plastica', 'barra', .8), (1536, 700, 'stoffa', 'schienale', 1.2), (896, 460, 'stoffa', 'sedile', 1.4)): L += fonti.pezze(*fonti.alleggerisci(*quanti(n)[0], tri), mat=mat, zona=zona, peso=peso)
    ruota = [p for n, tri, mat in ((940, 50, 'plastica'), (880, 60, 'plastica'), (682, 90, 'gomma')) for V, F in filter(basso, quanti(n)) for p in fonti.pezze(*fonti.alleggerisci(V + [0, .3135, 0], F, tri), mat=mat, zona='ruota')]; ruota = [replace(p, copia=('ruota', i)) for i, p in enumerate(ruota)]
    for k in range(5): a = math.radians(-90 + 72 * k); L += muovi(gira(ruota, 72 * k + (25, -40, 10, 60, -15)[k]), .2835 * math.cos(a), -.030 + .2835 * math.sin(a), 0)

    def dipingi(t):
        i = t.dove('plastica'); t.plastica(i, rgb(30, 31, 34), .55, graffi=.9); t.gomma(t.dove('gomma')); i = t.dove(zona='braccioli'); t.velo(i, salto(t.P[i][:, 2], .66, .69) * salto(t.rum(i, 16, 4), .35, .65) * .6, rgb(78, 78, 80), .36); i = t.dove(zona='base'); t.velo(i, salto(t.N[i][:, 2], .4, .9) * salto(t.rum(i, 24, 4), .5, .7) * .5, rgb(84, 84, 86), .7)
        i = t.dove('stoffa'); t.da_foto(i, 'Fabric030', .16, tinta=(36, 54, 84), rilievo=1.3); t.C[i] *= (.84 + .32 * t.rum(i, 6, 4, 2))[:, None]; t.R[i] = np.clip(t.R[i] + .1, .78, .98); x, y, z = t.P[i].T; s = z < .62
        consumo = np.exp(-(((x / .16) ** 2 + ((y + .06) / .17) ** 2))) * s; t.velo(i, consumo * (.25 + .5 * t.rum(i, 30, 4, 3)), rgb(96, 108, 126), .9); t.velo(i, s * salto(np.exp(-(((x - .07) / .085) ** 2 + ((y + .02) / .06) ** 2)) + (t.rum(i, 26, 4, 9) - .5) * .5, .38, .46) * .55, rgb(28, 22, 18), .8)
        j = t.dove(zona='sedile'); q = t.P[j]; strappo(t, j, q[:, 0] + .165, q[:, 1] + .255, .055, .022, 5); j = t.dove(zona='schienale'); j = j[t.N[j][:, 1] > .7]; t.stampa(j, nastro('Accettazione, non spostare', .26, .038, (214, 200, 160), (30, 34, 90)), 0, .93, .26, .038, su=np.c_[-t.P[j][:, 0], t.P[j][:, 2]], ruv=.8, alto=.0004)
        t.sporco(forza=.5, basso=.05); t.polvere(forza=.55); t.ditate(t.dove(zona='braccioli'), .5, .3)
    return L, dipingi


# ---------------------------------------------------------------- telefono
def filo_a_spirale(punti, r=.0050, passo=.0056, n=7):
    """Filo della cornetta: tubo col raggio che sale e scende a ogni spira."""
    Q = raccorda(punti, .02, 5); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; u = np.arange(0, s[-1], passo / 2); P = np.stack([np.interp(u, s, Q[:, k]) for k in range(3)], 1); return tubo(P, np.where(np.arange(len(P)) % 2, r, r * .70), n, mat='filo', zona='filo', peso=.9)


@arredo('telefono', lato=1024, suono='plastica', mobile=True, solidi=[], ao_max=.12, crediti=['tel_ptish'], note='Telefono da scrivania con la cornetta sganciata, 0,30 x 0,29 m; origine sul piano dove poggia. La spia rossa dei messaggi e\' accesa.')
def telefono():
    _, V, F, _, _ = fonti.leggi('tel_ptish')[0]; P = fonti.parti(V * [-.01, -.01, .01], F, 1e-5); L = []
    for q, n, zona in ((P[1], 800, 'corpo'), (P[2], 680, 'cornetta')): L += fonti.pezze(*fonti.alleggerisci(*q, n, 1e-5), mat='guscio', zona=zona)
    for q in P[3:]: L += fonti.pezze(*fonti.alleggerisci(*q, 26, 1e-5), mat='tasto', zona='tasto', peso=2.2)
    L += filo_a_spirale([(-.028, -.074, .012), (-.030, -.120, .0055), (.025, -.135, .0055), (.046, -.085, .0055), (.044, -.030, .0060), (.060, -.010, .016)]); return muovi(L, -.065, -.02, 0), dip_telefono


def dip_telefono(t):
    i = t.dove('guscio'); t.plastica(i, rgb(196, 188, 164), .46, macchie=.05, graffi=.6); q = t.P[i] + [.065, .02, 0]; x, y, z = q.T; alto = t.N[i][:, 2] > .8; corpo = x > .052; t.velo(i, salto(t.rum(i, 18, 4, 7), .45, .8) * .35, rgb(168, 146, 98)); su = q[:, :2]
    # griglia dell'altoparlante sulla cornetta, spia dei messaggi, etichette
    for c in ((-.030, -.045), (-.012, .125)): d = q[:, :2] - c; k = np.hypot(d[:, 0], d[:, 1]); buco = salto(.0011 - np.hypot((d[:, 0] / .0046 + .5) % 1 - .5, (d[:, 1] / .0046 + .5) % 1 - .5) * .0046, 0, .0004) * (k < .012) * alto * ~corpo * (z > .035); t.C[i] *= (1 - .85 * buco)[:, None]; t.H[i] -= buco * .0006
    k = i[alto & corpo]; su = su[alto & corpo]; d = np.abs(su - [.2015, .0985]); m = (d[:, 0] < .0042) & (d[:, 1] < .0017); t.C[k[m]] = rgb(220, 30, 20); t.luce(k[m], rgb(255, 40, 24), 1.); F = Foglio(220, 60); F.t(110, 30, 'MESSAGGI', 'Inter-Bold', 40, (90, 84, 70)); t.stampa(k, F.im, .183, .0985, .020, .0055, su=su)
    F = Foglio(1000, 640, (232, 228, 212)); F.t(500, 70, 'NUMERI INTERNI', 'Inter-Black', 74, (30, 50, 110)); F.r(40, 118, 960, 124, (30, 50, 110)); righe = (('201', 'Guardia medica'), ('207', 'Rianimazione'), ('214', 'Portineria'), ('230', 'Obitorio'), ('199', 'Radiologia'))
    for n, (a, b) in enumerate(righe): F.t(60, 180 + n * 96, a, 'Inter-Black', 66, (24, 24, 26), anc='lm'); F.t(230, 180 + n * 96, b, 'Inter-Bold', 58, (50, 50, 54), anc='lm')
    F.d.line((50, 282, 660, 270), fill=(170, 24, 20), width=9); F.d.line((220, 188, 700, 176), fill=(170, 24, 20), width=9); F.t(830, 224, 'muti!!', 'Shadows', 96, (170, 24, 20), giro=8); t.stampa(k, F.im, .1735, .1245, .058, .037, su=su, ruv=.4)
    i = t.dove('tasto'); t.plastica(i, rgb(44, 44, 47), .42, graffi=.5); q = t.P[i] + [.065, .02, 0]; k = i[t.N[i][:, 2] > .8]; su = q[t.N[i][:, 2] > .8][:, :2]
    for n, s in enumerate('123456789*0#'): F = Foglio(200, 140); F.t(100, 74, s, 'Inter-Bold', 120, (232, 232, 226)); t.stampa(k, F.im, .1521 + .022 * (n % 3), .0329 - .01955 * (n // 3), .0125, .00875, su=su, usura=.25)
    for n, s in enumerate(('RIP', 'MUTO', 'VOCE', 'NOTTE')): F = Foglio(260, 100); F.t(130, 52, s, 'Inter-Bold', 78, (226, 226, 220)); t.stampa(k, F.im, .1571 + .034 * (n % 2), .0836 - .0156 * (n // 2), .021, .0081, su=su)
    i = t.dove('filo'); t.plastica(i, rgb(172, 164, 142), .5); u = t.U[i]; o = np.sin((u[:, 1] / .0056 + u[:, 0] / .034) * 2 * math.pi); t.C[i] *= (.72 + .28 * o)[:, None]; t.H[i] += o * .0005; t.sporco(forza=.65, basso=.01); t.polvere(forza=.4); t.ditate(t.dove(('guscio', 'tasto')), .6, .25)


# ---------------------------------------------------------------- divano
@arredo('divano', lato=2048, suono='stoffa', ao_max=.3, crediti=['div_glez'], solidi=[[-1.11, -.54, 0, 1.11, .54, .52], [-1.11, .10, .52, 1.11, .54, 1.0]], note='Divano a due posti di pelle consumata, 2,22 m; si siede guardando verso +z.')
def divano():
    L = []
    for nome, V, F, _, _ in fonti.leggi('div_glez'): z = nome.split('_')[1]; L += fonti.pezze(*fonti.alleggerisci(V * .8, F, int(len(F) * (.72 if z in '1234' else .5)), 1e-5), mat='pelle', zona=f'parte{z}', peso=1.25 if z in '34' else 1.)
    return L, dip_divano


def dip_divano(t):
    i = t.dove('pelle'); t.da_foto(i, 'Leather030', .55, tinta=(78, 50, 40), rilievo=1.1); t.R[i] = np.clip(t.R[i] * .9, .34, .62); x, y, z = t.P[i].T; n = t.N[i]; seduta = salto(z, .30, .40) * salto(.56 - z, 0, .04) * (np.abs(x) < .90); braccio = (np.abs(x) > .90) * salto(z, .60, .72); schiena = (z > .55) * (np.abs(x) < .90) * salto(-n[:, 1], .2, .7) * .55
    c = np.exp(-(((np.abs(x) - .45) / .27) ** 2 + ((y + .20) / .22) ** 2)); usura = np.clip(seduta * (c + .55 * np.exp(-t.sp[i] / .03)) + braccio * salto(-y, -.2, .4) * .9 + schiena * np.exp(-((z - .84) / .12) ** 2), 0, 1); m = salto(usura + (t.rum(i, 9, 5, 3) - .5) * .8, .34, .85)
    f = t.foto(i, 'Leather033C', 'Color', .62); t.C[i] = misto(t.C[i], f * [1.02, .92, .84], m * .9); t.R[i] += m * .22; t.rilievo(i, 'Leather033C', .62, .9); t.C[i] *= (.86 + .28 * t.rum(i, 3, 3, 8))[:, None]
    # cuciture doppie sui cuscini
    for k in '1234':
        j = t.dove(zona=f'parte{k}'); d = np.abs(t.sp[j] - .016); t.solco(j, d, .004, .0016, .55); p = (t.P[j] @ np.array([1, .7, 1.], np.float32) / .009) % 1; t.velo(j, salto(.0012 - np.abs(t.sp[j] - .022), 0, .0006) * (p < .6) * .6, rgb(150, 118, 88), .8)
    j = t.dove(zona='parte3'); q = t.P[j]; a, b = q[:, 0] - .30, q[:, 1] + .30; r = math.radians(24); u, v = a * math.cos(r) + b * math.sin(r), b * math.cos(r) - a * math.sin(r); k = t.N[j][:, 2] > .4; strappo(t, j[k], u[k], v[k], .105, .016, 6)
    for g, dx in ((66, -.035), (71, .045)): t.stampa(j[k], nastro('', .20, .048, (150, 152, 154), None), dx, 0, .20, .048, su=np.c_[u, v][k], ruv=.32, giro=g, met=.35, alto=.0008)
    j = t.dove(zona='parte5'); j = j[t.N[j][:, 0] < .3]; q = t.P[j]; strappo(t, j, q[:, 1] + .53, q[:, 2] - .46, .045, .085, 11)
    s = t.dove(zona='parte4'); q = t.P[s]; t.velo(s, salto(np.exp(-(((q[:, 0] + .42) / .16) ** 2 + ((q[:, 1] + .10) / .11) ** 2)) + (t.rum(s, 14, 5, 4) - .5) * .5, .42, .50) * (t.N[s][:, 2] > 0) * .6, rgb(30, 20, 16), .7)
    t.sporco(forza=.6, basso=.06); t.polvere(forza=.55)
