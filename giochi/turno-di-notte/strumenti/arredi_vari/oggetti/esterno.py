"""Fuori, nel cortile: ambulanza, lampione, siepe, muretto."""
import math, random
import numpy as np
from PIL import ImageOps
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio, croce
from pittura import rgb, salto, misto
import fonti


# ---------------------------------------------------------------- ambulanza
def ruota(x, y, l=.215, r=.343):
    """Gomma col disegno sulla spalla e cerchio di acciaio con i fori."""
    s = 1 if x > 0 else -1; L = tornio([(r * .60, .012), (r * .62, .002), (r * .90, 0), (r * .985, .018), (r, .045), (r, l - .045), (r * .985, l - .018), (r * .90, l)], 28, mat='gomma', zona='gomma', liscio=40) + tornio([(r * .605, .016), (r * .56, .030), (.150, .075), (.105, .050), (.068, .034), (.062, .006), (0, .004)][::-1], 28, mat='cerchio', zona='cerchio', liscio=40, peso=1.5)
    L = [replace(p, copia=('ruota', i)) for i, p in enumerate(L)]; L[1] = replace(L[1], N=-L[1].N, T=L[1].T[:, ::-1]) if L[1].N[:, 2].mean() > 0 else L[1]; return muovi(gira(L, -90 * s, 'y'), x, y, r)


FARO = ((50, 152, 293, 337), (613, 713, 293, 337))   # i fari nella foto di partenza (1024 x 1024)


def ambu_pezzi():
    S = .0092; L = []; M = matrice_giro(90)
    def metti(V, F, **k): return trasforma(fonti.pezze((V + [11, 0, 257.4]) * S, F, **k), M)
    for nome, V, F, C, U in fonti.leggi('ambu_rtw'):
        n = nome.split('_Sprinter')[0]
        if n in ('Body_Back2', 'Front_Body', 'Body_Top', 'pCube22'):
            V, F, j = fonti.salda(V, F, .02); q = V[F].mean(1); C, U = C[j], U[j] * 1024; davanti_ = n == 'Front_Body'; faro = davanti_ & np.any([(U[:, 0] > a) & (U[:, 0] < b) & (U[:, 1] > c) & (U[:, 1] < d) for a, b, c, d in FARO], 0); scuro = davanti_ & ~faro & (C.max(1) < 100) & ((q[:, 0] < -322) & (q[:, 2] < -146) & (np.abs(q[:, 1]) < 75) | (q[:, 2] < -185)); L += metti(V, F[~scuro & ~faro], mat='bianco', gradi=36, zona=n)
            if davanti_: L += metti(V, F[scuro], mat='paraurti', gradi=36, zona='paraurti') + con(metti(V, F[faro], mat='faro', peso=1.6, zona='faro'), parte='fari')
        elif n.startswith('Glass'): L += metti(*fonti.salda(V, F, .02)[:2], mat='vetro', peso=.5, zona='vetro')
        elif n.startswith('Window'): L += metti(*fonti.alleggerisci(V, F, 60, .02), mat='finestra', peso=1.2, zona='finestra')
        elif n.startswith('Inner'): L += metti(*fonti.salda(V, F, .02)[:2], mat='interno', peso=.3, zona='interno')
        elif n in ('group2', 'BackMirror'): L += metti(*fonti.alleggerisci(V, F, 260, .02), mat='plastica', peso=.8, zona='specchio')
        elif n in ('pCube20', 'Opener', 'pCube26', 'pCube27', 'pCube28'): L += metti(*fonti.alleggerisci(V, F, 60, .02), mat='plastica', peso=.6, zona=n)
        elif n in ('BackStep', 'pCube21', 'pCube29', 'pCube30', 'pCube31'): L += metti(*fonti.alleggerisci(V, F, 150, .02), mat='metallo', peso=.7, zona=n)
        elif n in ('Blinker', 'pCube18', 'pCube38', 'pCube39', 'pCube16'): L += metti(*fonti.alleggerisci(V, F, 40, .02), mat='arancio', peso=.6, zona=n)
    return L


@arredo('ambulanza', lato=2048, suono='metallo', ao_max=.5, qualita=88, senza_ombra=('vetro',), solidi=[[-1.22, -3.13, 0, 1.22, 3.1, 2.8]], punti=dict(lampo_davanti=(0, -1.12, 2.68), lampo_dietro_s=(-1.0, 2.86, 2.66), lampo_dietro_d=(1.0, 2.86, 2.66), faro_s=(-.86, -3.0, .80), faro_d=(.86, -3.0, .80), vano=(0, 1.0, 1.7)), crediti=['ambu_rtw'],
        note="Lunga 6,26 m, il muso guarda verso +z. Pezzi a parte: «lampeggiante_a» e «lampeggiante_b» (le luci blu, da accendere a turno con emissiveIntensity) e «fari». Vetri della cabina trasparenti; i finestrini del vano sono accesi. punti: dove mettere le luci vere.")
def ambulanza():
    L = ambu_pezzi()
    for y in (-2.213, 1.225):
        for s in (-1, 1): L += ruota(s * 1.095, y)
    L += [q for s in (-1, 1) for q in scatola(.03, .96, .50, (s * 1.02, -2.213, .30), .002, 'buio', .1, senza='fr')] + scatola(2.0, 5.2, .02, (0, .2, .42), .002, 'buio', .1, senza='a')
    # cabina: due sedili, cruscotto e volante
    for s in (-1, 1): L += morbida(.50, .50, .16, .05, (s * .52, -1.62, .82), 2, 1, mat='sedile', peso=.4) + muovi(gira(morbida(.48, .14, .68, .05, (0, 0, 0), 2, 1, mat='sedile', peso=.4) + morbida(.26, .10, .19, .04, (0, 0, .71), 2, 1, mat='sedile', peso=.4), -12, 'x'), s * .52, -1.40, .95)
    L += muovi(gira(tubo(np.c_[cerchio(.20, 16), np.zeros(16)], .014, 6, mat='plastica', chiuso=True, peso=.5) + scatola(.38, .05, .02, (0, 0, -.02), .008, 'plastica', .5), 62, 'x'), -.52, -2.06, 1.22)
    # barra lampeggiante sul tetto della cabina, luci agli angoli dietro e sui fianchi
    z = 2.525; L += morbida(1.50, .24, .035, .012, (0, -1.13, z), 2, 1, mat='plastica', zona='base_barra') + scatola(.32, .20, .085, (0, -1.13, z + .035), .012, 'bianco', 1.2, zona='centro_barra')
    for s in (-1, 1): L += con(morbida(.57, .22, .095, .035, (s * .455, -1.13, z + .034), 3, 1, mat='lampo', peso=1.1, zona='lampo'), parte='lampeggiante_a' if s < 0 else 'lampeggiante_b')
    for s in (-1, 1):
        p = 'lampeggiante_b' if s < 0 else 'lampeggiante_a'; L += scatola(.24, .06, .14, (s * 1.045, 2.815, 2.60), .012, 'plastica', .8, senza='f', zona='base_lampo') + con(scatola(.20, .045, .10, (s * 1.045, 2.862, 2.62), .014, 'lampo', 1.3, senza='f', zona='lampo'), parte=p)
        for y in (-.55, 2.15): L += scatola(.018, .22, .11, (s * 1.212, y, 2.605), .004, 'plastica', .8, zona='base_lampo') + con(scatola(.014, .19, .085, (s * 1.226, y, 2.6175), .005, 'lampo', 1.2, zona='lampo'), parte=p)
        # luci dietro, targa
        L += scatola(.13, .022, .42, (s * 1.105, 2.793, .74), .005, 'stop', 1.5, senza='f', zona='stop', parte='fari')
        for k in range(2): L += davanti(cilindro(.055, .03, n=16, s=.006, senza='b', mat='stop', zona=f'tondo{k}', parte='fari'), 0, 0, 0) and gira(davanti(cilindro(.055, .03, n=16, s=.006, senza='b', mat='stop', zona=f'tondo{k}', parte='fari'), -s * (.74 - k * .14), -2.785, 2.655), 180)
    L += gira(scatola(.52, .008, .11, (0, -2.80, .62), .001, 'targa', 1.6, senza='r', zona='targa'), 180) + scatola(.52, .008, .11, (0, -3.135, .47), .001, 'targa', 1.6, senza='r', zona='targa')
    return L, dip_ambulanza


def linea(Q, *punti):
    """Distanza dei punti (n,2) da una spezzata."""
    p = np.array(punti, np.float32); d = np.full(len(Q), 9., np.float32)
    for a, b in zip(p[:-1], p[1:]): v = b - a; t = np.clip(((Q - a) @ v) / max(1e-9, float(v @ v)), 0, 1); d = np.minimum(d, np.linalg.norm(Q - a - t[:, None] * v, axis=1))
    return d


def mano(F, x, y, k, c, giro=0):
    """Impronta insanguinata di una mano che scivola in basso."""
    T = Foglio(400, 700); R = random.Random(int(x)); [T.d.ellipse((200 + a - r, 190 + b - r * 1.2, 200 + a + r, 190 + b + r * 1.2), fill=c) for a, b, r in ((-34, 30, 44), (26, 24, 46), (0, 62, 50))]
    for a, b, d, r in ((-78, -40, -96, 15), (-34, -78, -40, 16), (12, -86, 16, 16), (54, -66, 68, 15), (92, 30, 128, 17)): T.d.line((200 + a * .8, 200 + b * .4, 200 + d, 190 + b * 1.25), fill=c, width=r * 2); T.d.ellipse((200 + d - r, 190 + b * 1.25 - r, 200 + d + r, 190 + b * 1.25 + r), fill=c)
    for q in range(9): a = R.uniform(-70, 70); l = R.uniform(90, 400); T.d.polygon([(200 + a - 9, 250), (200 + a + 9, 250), (200 + a + 3, 250 + l), (200 + a - 2, 250 + l)], fill=(*c[:3], 150))
    F.incolla(T.im.rotate(giro), x - 200 * k, y - 200 * k, 400 * k); return F


def dip_ambulanza(t):
    B, AR, BLU = rgb(222, 224, 221), rgb(206, 52, 24), rgb(18, 44, 96); i = t.dove('bianco'); t.vernice(i, B, .22, .25, sotto=(120, 118, 112), macchie=.02, graffi=.4, largo=.006); P = t.P[i]; x, y, z = P.T; N = t.N[i]; fianco, dietro = np.abs(N[:, 0]) > .55, N[:, 1] > .6; scatola_ = y > -1.0
    # fasce rifrangenti
    f = salto(.19 - np.abs(z - 1.06), 0, .004) + scatola_ * salto(.055 - np.abs(z - 2.66), 0, .004) * (np.abs(N[:, 2]) < .5); q = np.abs(((y + x) * 60) % 1 - .5) + np.abs((z * 60) % 1 - .5); t.velo(i, np.clip(f, 0, 1), AR, .34); t.C[i] *= (1 - f * .10 * (q > .8))[:, None]; g = salto(.011 - np.abs(z - 1.285), 0, .004); t.velo(i, g, BLU, .3)
    j = dietro & (z < 1.24) & (z > .62); c = (((np.abs(x) + z) / .15) % 1) < .5; t.C[i[j]] = np.where(c[j][:, None], rgb(214, 40, 22), rgb(236, 196, 28)); t.R[i[j]] = .34
    # giunti delle porte della cabina, del cofano, dello sportello del serbatoio
    k = np.flatnonzero(fianco & ~scatola_); d = linea(np.c_[y, z][k], (-1.14, .46), (-1.14, 2.08), (-1.62, 2.10), (-2.04, 1.52), (-1.98, 1.30), (-1.80, .98), (-1.76, .46), (-1.14, .46)); t.solco(i[k], d, .011, .006, .85); k = np.flatnonzero(~scatola_ & (N[:, 2] > .2)); d = linea(np.c_[np.abs(x), y][k], (.80, -2.42), (.66, -2.93)); t.solco(i[k], d, .010, .006, .8)
    k = np.flatnonzero(fianco & (x > 0) & scatola_); d = np.abs(np.maximum(np.abs(y[k] + .66) - .09, np.abs(z[k] - .68) - .09)); t.solco(i[k], d, .007, .004, .8)
    # scritte: fianchi, cofano (rovesciata, si legge nello specchietto), dietro
    def scritta(su, k, xc, zc, w, h, img, **q): t.stampa(i[k], img, xc, zc, w, h, su=su[k], ruv=.3, **q)
    F = Foglio(1500, 330); F.t(750, 165, 'SOCCORSO', 'Inter-Black', 290, (18, 44, 96), largo=1480); G = Foglio(420, 420, (0, 122, 78)); G.incolla(croce(400), 10, 10); V = Foglio(1500, 130); V.t(750, 62, 'Volontari del Soccorso di Valsera', 'Inter-Bold', 86, (18, 44, 96), largo=1480); C = Foglio(500, 200); C.t(250, 100, 'VS 07', 'Inter-Black', 150, (255, 255, 255))
    for s, a in ((-1, -y), (1, y)):
        su = np.c_[a, z]; k = np.flatnonzero(fianco & (np.sign(x) == s) & scatola_); c, w = (-1.17, 1.16) if s < 0 else (1.05, 2.30); scritta(su, k, c, 1.98, w, w * .22, F.im, usura=.12); scritta(su, k, c, 1.98 - w * .16, w, w * .0866, V.im, usura=.12)
        if s > 0: scritta(su, k, -.52, 1.90, .52, .52, G.im, usura=.1)
        k = np.flatnonzero(fianco & (np.sign(x) == s)); scritta(su, k, .12 if s < 0 else -.62, 1.06, .44, .176, C.im, usura=.1); k = np.flatnonzero(fianco & (np.sign(x) == s) & ~scatola_); scritta(su, k, s * -1.45, 1.40, .15, .15, G.im)
    k = np.flatnonzero(~scatola_ & (N[:, 1] < -.15) & (z > .9) & (z < 1.55)); bianca = Foglio(1500, 330); bianca.t(750, 165, 'SOCCORSO', 'Inter-Black', 290, (255, 255, 255), largo=1480); scritta(np.c_[x, y], k, 0, -2.75, .98, .215, ImageOps.mirror(bianca.im), usura=.1); k = np.flatnonzero(dietro); scritta(np.c_[-x, z], k, 0, 2.66, .46, .101, bianca.im, usura=.1)
    k = np.flatnonzero(~scatola_ & (N[:, 1] < -.2) & (z > 2.02)); scritta(np.c_[x, z], k, 0, 2.30, 1.0, .22, F.im, usura=.1)
    # paraurti, griglia, plastiche
    i = t.dove('paraurti'); t.plastica(i, rgb(44, 46, 49), .55, graffi=.8); q = t.P[i]; g = (np.abs(q[:, 0]) < .62) & (q[:, 2] > .72); r = np.abs((q[:, 2] / .045) % 1 - .5) * 2; t.C[i] *= np.where(g, .35 + .8 * salto(r, .25, .5), 1)[:, None]; t.H[i] -= g * (1 - salto(r, .25, .5)) * .004
    t.plastica(t.dove('plastica'), rgb(34, 36, 39), .5); t.plastica(t.dove('interno'), rgb(50, 52, 56), .7); t.plastica(t.dove('sedile'), rgb(46, 50, 62), .85); t.metallo(t.dove('metallo'), (168, 170, 172), .4); i = t.dove('buio'); t.C[i] = rgb(12, 12, 13); t.R[i] = .95; i = t.dove(zona='BackStep'); t.rilievo(i, 'DiamondPlate001', .35, 1.); t.gomma(t.dove('gomma')); i = t.dove('gomma'); r = np.hypot(t.P[i][:, 1] + 2.213, t.P[i][:, 2] - .343); t.velo(i, salto(np.abs(r - .30), .004, .001) * .4, rgb(70, 70, 70)); t.velo(i, salto(t.rum(i, 9, 4), .4, .7) * .5, rgb(92, 82, 68), .9)
    i = t.dove('cerchio'); t.vernice(i, rgb(158, 160, 162), .4, .5, sotto=(90, 80, 70)); u = t.P[i]; a = np.arctan2(u[:, 2] - .343, u[:, 1] + 2.213); r = np.hypot(u[:, 1] + 2.213, u[:, 2] - .343); fori = np.hypot(r * np.cos(a) - .158 * np.cos(np.round(a / (math.pi / 5)) * math.pi / 5), r * np.sin(a) - .158 * np.sin(np.round(a / (math.pi / 5)) * math.pi / 5)); m = salto(.021 - fori, -.002, .002); t.C[i] *= (1 - .92 * m)[:, None]; t.oc[i] *= 1 - .8 * m; dadi = np.hypot(r * np.cos(a) - .085 * np.cos(np.round(a / (math.pi / 3)) * math.pi / 3), r * np.sin(a) - .085 * np.sin(np.round(a / (math.pi / 3)) * math.pi / 3)); m = salto(.012 - dadi, -.001, .001); t.H[i] += m * .006; t.velo(i, m, rgb(96, 92, 86), .5, .6); t.velo(i, salto(t.rum(i, 12, 4), .4, .7) * .6, rgb(84, 70, 54), .85)
    # luci
    i = t.dove('faro'); u = t.P[i]; q = np.minimum(np.hypot(np.abs(u[:, 0]) - .86, u[:, 2] - .805), 9); t.C[i] = rgb(176, 182, 186) * (.7 + .3 * np.abs(np.sin(u[:, 0] * 240)))[:, None]; t.R[i] = .1; t.velo(i, salto(np.abs(q - .075), .006, .002), rgb(60, 62, 64)); t.luce(i, rgb(255, 240, 206), 1); t.E[i] *= (.12 + .75 * salto(.075 - q, 0, .03))[:, None]
    i = t.dove('arancio'); t.C[i] = rgb(224, 116, 16); t.R[i] = .2; t.luce(i, rgb(255, 130, 20), .25); i = t.dove('lampo'); t.C[i] = rgb(16, 46, 190) * (.8 + .25 * np.abs(np.sin(t.U[i][:, 0] * 180)))[:, None]; t.R[i] = .1; t.luce(i, rgb(40, 96, 255), 1); u = np.exp(-(((t.U[i][:, 0] / .09) % 1 - .5) / .22) ** 2); t.E[i] *= (.35 + .65 * u)[:, None]
    i = t.dove(zona='stop'); u = t.P[i][:, 2]; c = np.where((u > 1.03)[:, None], rgb(200, 22, 18), np.where((u > .90)[:, None], rgb(222, 110, 14), np.where((u > .84)[:, None], rgb(226, 226, 222), rgb(190, 18, 16)))); t.C[i] = c * (.75 + .3 * np.abs(np.sin(t.U[i][:, 0] * 380)))[:, None]; t.R[i] = .14; t.solco(i, np.minimum.reduce([np.abs(u - 1.03), np.abs(u - .90), np.abs(u - .84)]), .005, .001, .7); t.luce(i, rgb(255, 30, 16), 1); t.E[i] *= ((u > 1.03) * .55 + .02)[:, None]
    for k, c in enumerate(((200, 22, 18), (222, 110, 14))): i = t.dove(zona=f'tondo{k}'); t.C[i] = rgb(c); t.R[i] = .14; t.luce(i, rgb(c), .4 if k == 0 else .05)
    # finestrini satinati del vano acceso
    i = t.dove('finestra'); t.C[i] = rgb(196, 208, 212); t.R[i] = .35; u = t.U[i]; bordo = salto(np.maximum(np.abs(u[:, 0]) / np.abs(u[:, 0]).max(), np.abs(u[:, 1]) / np.abs(u[:, 1]).max()), .90, .93); t.velo(i, bordo, rgb(24, 25, 27), .5); luce = (.42 + .34 * salto(t.P[i][:, 2], 1.4, 2.3)) * (1 - bordo) * (.85 + .3 * t.rum(i, 5, 3)); F = Foglio(900, 1300); mano(F, 470, 560, 1.25, (92, 8, 6, 235), 12); mano(F, 230, 860, 1.1, (80, 8, 6, 200), -16); k = np.flatnonzero((t.N[i][:, 1] > .8) & (t.P[i][:, 0] < 0)); lo, hi = t.P[i[k]].min(0), t.P[i[k]].max(0); t.stampa(i[k], F.im, -(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, hi[0] - lo[0], hi[2] - lo[2], su=np.c_[-t.P[i[k]][:, 0], t.P[i[k]][:, 2]]); t.luce(i, t.C[i] * [.92, 1., 1.06]); t.E[i] *= luce[:, None]
    i = t.dove('targa'); f = i[np.abs(t.N[i][:, 1]) > .8]; t.C[i] = rgb(230, 230, 226); t.R[i] = .4; T = Foglio(1040, 220, (234, 234, 230)); T.r(0, 0, 76, 220, (24, 60, 150)); T.r(964, 0, 1040, 220, (24, 60, 150)); T.t(520, 114, 'VS 407 TN', 'Inter-Bold', 176, (20, 20, 22), largo=840)
    for k in np.unique(t.k[f]): t.stampa(f[t.k[f] == k], T.im)
    i = t.dove('vetro'); t.C[i] = rgb(30, 38, 42); t.R[i] = .06; g = t.foto(i, 'SurfaceImperfections002', 'Opacity', 1.4)[:, 0]; t.velatura(i, .42 + .25 * g); t.R[i] += g * .3
    z = t.dove(('bianco', 'plastica', 'paraurti', 'metallo', 'targa', 'stop', 'faro', 'arancio')); t.sporco(z, .55, (74, 64, 50), basso=.45, angoli=.7); h = t.P[z][:, 2]; m = np.exp(-np.maximum(h - .35, 0) / .30) * salto(t.rum(z, 7, 5, 9, (1, 1, .5)), .38, .66); t.velo(z, m * .7, rgb(112, 98, 78), .85); t.colature(z, .22, (90, 84, 74), fitto=26); t.polvere(z, .25)


# ---------------------------------------------------------------- lampione
@arredo('lampione', lato=1024, suono='metallo', solidi=[[-.12, -.12, 0, .12, .12, 2.4]], punti=dict(luce=(0, -1.02, 4.30)), note='Lampione da cortile alto 4,55 m, il braccio sporge verso +z di 1,2 m. Pezzo «lampada» = vetro acceso (luce al sodio). punti.luce: dove mettere la luce vera.')
def lampione():
    L = tornio([(.082, .02), (.082, .95), (.076, .98), (.060, 1.05), (.040, 4.10)], 16, mat='palo', zona='palo', liscio=40, peso=.9) + scatola(.30, .30, .02, (0, 0, 0), .003, 'palo', 1, senza='b', zona='piastra'); L += bulloni([(x, y, .020) for x in (-.12, .12) for y in (-.12, .12)], .016, .022, 'z', 'ferro')
    L += tubo(raccorda([(0, 0, 4.05), (0, 0, 4.46), (0, -.80, 4.50)], .30, 7), .030, 12, mat='palo', zona='braccio', tappi=False) + morbida(.24, .62, .11, .045, (0, -1.02, 4.44), 3, 2, gonfia=dict(a=.02), mat='testa', zona='testa', peso=1.1) + scatola(.26, .64, .018, (0, -1.02, 4.432), .004, 'ferro', 1, zona='cornice', senza='a') + tubo([(0, -.70, 4.497), (0, -.80, 4.50)], .040, 12, mat='ferro')
    L += con(morbida(.19, .50, .075, .035, (0, -1.03, 4.368), 3, 1, mat='lampada', zona='lampada', peso=1.3, senza='a'), parte='lampada')
    L += muovi(estruso(rettangolo(.075, .20, .008, 2), .004, r=.001, mat='palo', verso='f', senza='b', zona='sportello', peso=1.5), 0, -.0815, .62) + lastra(.10, .055, (0, -.0665, 1.92), 'targhetta', 1.6, 'targhetta') + cartaccia(.21, .297, 1.52)

    def dipingi(t):
        i = t.dove('palo'); t.vernice(i, rgb(58, 70, 66), .48, .8, ruggine=1., sotto=(96, 84, 74), largo=.006, macchie=.08); t.ruggine(i, salto(np.exp(-t.P[i][:, 2] / .10) + (t.rum(i, 26, 5, 4) - .5) * 1.5, .62, 1.05) * .8); t.vernice(t.dove('testa'), rgb(120, 126, 128), .45, .4); t.zincato(t.dove('ferro')); i = t.dove(zona='sportello'); t.solco(i, np.abs(t.rett(i, 0, 0, .062, .187, .006)), .003, .001, .8); t.solco(i, np.hypot(t.U[i][:, 0], t.U[i][:, 1] - .07) - .003, .006, .001, .9)
        i = t.dove('lampada'); t.C[i] = rgb(255, 214, 150); t.R[i] = .25; r = np.abs(((t.U[i][:, 0] + t.U[i][:, 1]) / .014) % 1 - .5) * 2; t.H[i] += r * .0012; t.luce(i, rgb(255, 178, 92), 1); q = np.exp(-(t.P[i][:, 0] / .07) ** 2) * np.exp(-((t.P[i][:, 1] + 1.03) / .20) ** 2); t.E[i] *= (.62 + .38 * q)[:, None]
        i = t.dove('targhetta'); t.C[i] = rgb(224, 224, 218); F = Foglio(400, 220, (226, 226, 220)); F.t(200, 112, 'P 14', 'Inter-Black', 150, (24, 24, 26)); t.stampa(i, F.im); t.R[i] = .5; i = t.dove('volantino'); t.C[i] = rgb(222, 218, 206); t.stampa(i, volantino()); t.R[i] = .9; t.rilievo(i, 'Paper004', .3, 1.2); q = salto(t.rum_uv(i, 22, 6, 4, 2), .5, .75); t.velo(i, q * .35, rgb(140, 124, 96)); e = t.dove(('palo', 'testa', 'ferro', 'targhetta')); t.sporco(e, .6, basso=.25); t.colature(e, .4); t.polvere(e, .3)
    return L, dipingi


def cartaccia(w, h, z):
    """Volantino avvolto sul palo."""
    r = .0605; a = np.linspace(-w / 2 / r, w / 2 / r, 9); v = np.linspace(-h / 2, h / 2, 4); g = np.array([[((r + .0015 + .006 * (abs(x) > 1.6)) * math.sin(x), -(r + .0015 + .006 * (abs(x) > 1.6)) * math.cos(x), z + q) for x in a] for q in v]); return superficie(g, U=np.array([[(x * r, q) for x in a] for q in v]), mat='volantino', zona='volantino', retro=.3)


def volantino():
    F = Foglio(840, 1188, (232, 228, 214)); F.t(420, 110, 'SMARRITO', 'Inter-Black', 150, (180, 26, 22)); d = F.d; g = (92, 94, 100); d.ellipse((250, 260, 590, 570), fill=g); d.polygon([(270, 330), (290, 200), (390, 280)], fill=g); d.polygon([(570, 330), (550, 200), (450, 280)], fill=g)
    for x in (345, 495): d.ellipse((x - 34, 380, x + 34, 440), fill=(210, 190, 70)); d.ellipse((x - 8, 384, x + 8, 436), fill=(16, 16, 18))
    d.polygon([(404, 470), (436, 470), (420, 490)], fill=(190, 120, 120)); F.t(420, 650, 'NEBBIA, gatto grigio', 'Inter-Black', 64, (24, 24, 26)); F.t(420, 760, 'Visto l\'ultima volta nel cortile\ndell\'ospedale. Non si fa toccare:\nha paura di tutti da martedì.', 'Inter-Bold', 42, (40, 40, 44)); F.r(0, 900, 840, 904, (90, 90, 94))
    for k in range(7): x = 60 + k * 120; F.t(x, 1040, 'Alida  int. 214', 'Inter-Bold', 32, (40, 40, 44), giro=90); d.line((x + 60, 904, x + 60, 1188), fill=(150, 150, 150), width=3)
    return F.im


# ---------------------------------------------------------------- muretto
@arredo('muretto', lato=512, ss=3, suono='intonaco', solidi=[[-1, -.16, 0, 1, .16, .55]], note='Muretto di cemento, modulo di 2,00 m (si affianca lungo x), alto 0,55. Il lato verso -z ha la scritta «NON ENTRATE»: si gira un modulo solo.')
def muretto():
    onda = lambda P: P + np.c_[np.zeros(len(P)), .004 * np.sin(P[:, 0] * 9) * (np.abs(P[:, 0]) < .98), np.zeros(len(P))]; L = morbida(2.0, .24, .47, .004, (0, 0, 0), 1, 6, mat='muro', forma=onda, zona='muro', senza='b') + morbida(2.0, .34, .08, .012, (0, 0, .47), 2, 6, mat='copertina', zona='cappello', pesi=dict(b=.5))

    def dipingi(t):
        i = t.dove('muro'); t.da_foto(i, 'Concrete034', 1.2, tinta=(142, 138, 130)); i = t.dove('copertina'); t.da_foto(i, 'Concrete016', .9, tinta=(158, 154, 146)); i = np.arange(t.n); m = salto(t.rum(i, 5, 5, 3) + .35 * np.exp(-t.P[i][:, 2] / .10) + .25 * (t.N[i][:, 2] > .6), .62, .82); f = t.foto(i, 'Moss001', 'Color', .5); t.C[i] = misto(t.C[i], f * .75, m * .8); t.R[i] += (.95 - t.R[i]) * m; s = np.exp(-t.sp[i] / .012) * salto(t.rum(i, 40, 3, 6), .5, .66); t.velo(i, s, rgb(176, 172, 162), .95); t.H[i] -= s * .003; t.colature(i, .55, (52, 50, 44), fitto=24, dall_alto=.47); t.sporco(i, .6, (50, 46, 38), basso=.12)
        F = Foglio(1400, 420); F.t(700, 210, 'NON ENTRATE', 'Shadows', 300, (150, 18, 14, 235), largo=1340); j = t.dove(zona='muro'); j = j[t.N[j][:, 1] > .8]; t.stampa(j, F.im, -.12, .235, 1.12, .336, su=np.c_[-t.P[j][:, 0], t.P[j][:, 2]], ruv=.45, usura=.5)
    return L, dipingi
