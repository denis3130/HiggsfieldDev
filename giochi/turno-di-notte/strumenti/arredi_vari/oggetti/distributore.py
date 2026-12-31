"""Distributore automatico di merendine e bibite (oggetto del gioco) e distributore d'acqua a boccione."""
import math, random
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio
from pittura import rgb, salto, misto
import stampati as st

VX, VW, VZ0, VZ1 = -.11, .62, .50, 1.68   # vetrina: centro x, larghezza, sotto e sopra
PY = -.27                                 # filo davanti dei prodotti


def busta(w, h, d, nu=4, nv=6, seme=0, **k):
    """Sacchetto gonfio visto da davanti, coi lembi saldati piatti sopra e sotto."""
    R = random.Random(seme); u, v = np.meshgrid(np.linspace(-1, 1, nu + 1), np.r_[-1, np.linspace(-.90, .90, nv - 1), 1]); g = np.clip(1 - np.abs(u) ** 2.6, 0, 1) ** .55 * np.clip(1 - (np.abs(v) / .93) ** 3.5, 0, 1) ** .6
    x = u * w / 2 * (1 - .05 * g.max(1, keepdims=True) * (np.abs(v) < .92)); y = -d * g - .004 * np.sin(5 * u + R.uniform(0, 6)) * np.abs(v) ** 4; return superficie(np.stack([x, y, (v + 1) * h / 2], -1), U=np.stack([u * w / 2, (v + 1) * h / 2], -1), **k)


def spirale(r, giri, passo, n=9, filo=.0019):
    t = np.arange(int(giri * n) + 1) / n; a = t * 2 * math.pi - math.pi / 2; return tubo(np.stack([r * np.cos(a), t * passo, r * np.sin(a) + r], 1), filo, 3, mat='filo', zona='spirale', taglio=.8, stesse=True, tappi=False)


def lattina_3d(**k): return tornio([(.0235, 0), (.031, .010), (.033, .016), (.033, .098), (.0285, .108), (.0265, .1135)], 12, mat='stampato', liscio=60, **k) + con(tornio([(.0265, .1135), (.0245, .1135), (.0235, .1095), (0, .1095)], 12, mat='allu', liscio=30), zona='coperchio', copia=None)


def bottiglia_3d(k, **q):
    return tornio([(.027, 0), (.0325, .006), (.0325, .058), (.0312, .060), (.0312, .130), (.0325, .132), (.0318, .150), (.0215, .178), (.0135, .190), (.0135, .197)], 12, mat='pet', liscio=60, **q) + tornio([(.0135, .197), (.0152, .198), (.0152, .2125), (.0142, .214), (0, .214)], 12, mat='tappo', zona=f'tappo{k}', liscio=30)


RIGHE = [  # (quota del ripiano, colonne, tipo)
    (1.455, 4, 'sac', (0, 5, 3, 6)), (1.245, 4, 'sac', (1, 0, 4, 7)), (1.095, 8, 'bar', (0, 1, 2, 3, 4, 5, 6, 0)), (.915, 5, 'min', (2, 7, 5, 6, 2)), (.775, 8, 'lat', (0, 0, 1, 2, 3, 3, 4, 5)), (.535, 6, 'bot', (0, 1, 2, 3, 4, 5))]
PREZZI = dict(sac='1,20', bar='0,90', min='1,00', lat='1,30', bot='1,00')


@arredo('distributore', lato=2048, suono='vetro', solidi=[[-.45, -.40, 0, .45, .40, 1.85]], senza_ombra=('vetro',), ao_max=.3, punti=dict(cerniera_sportello=(-.11, -.386, .418), uscita=(-.11, -.46, .30), luce=(-.11, -.62, 1.15)), qualita=88,
        note="Largo 0,90, profondo 0,80 (col centro a 0,40 dal muro il retro lo tocca giusto), alto 1,85. Interno e insegna accesi (emissivi). Pezzo «sportello»: gira attorno all'asse x che passa per punti.cerniera_sportello (si spinge in dentro: rotation.x da 0 a +0,7). punti.uscita: dove compare l'arma; punti.luce: dove mettere la luce vera (fredda, circa 5600 K).")
def distributore():
    L = []; zc = .95; H = 1.80
    # mobile
    L += scatola(.90, .725, H, (0, .0375, .05), .006, 'mobile', .55, senza='fb', pesi=dict(r=.12, a=.3), zona='cassa', zone=dict(s='fianco', d='fianco'))
    for x in (-.38, .38):
        for y in (-.27, .33): L += con(cilindro(.022, .052, (x, y, 0), 10, .003, mat='gomma', peso=.4), copia=None)
    # porta: telaio con la vetrina e la bocca di prelievo
    bocca = rettangolo(.50, .20, .008, 2, (VX, .322 - zc)); vetrina = rettangolo(VW, VZ1 - VZ0, .012, 3, (VX, (VZ0 + VZ1) / 2 - zc)); L += estruso(rettangolo(.90, H, .010, 3), .070, (0, -.33, zc), .004, [vetrina, bocca], 'porta', verso='f', senza='b', zona='porta', peso=1.15, peso_lato=.8)
    # insegna luminosa
    L += scatola(.84, .016, .118, (0, -.402, 1.703), .004, 'insegna', 1.7, senza='r', zona='insegna')
    # colonna dei comandi
    cx = .325; L += estruso(rettangolo(.176, .90, .012, 3, (cx, 1.20)), .008, (0, -.400, 0), .002, mat='nero', verso='f', senza='b', zona='colonna', peso=1.7)
    y = -.408; L += scatola(.146, .010, .062, (cx, y - .001, 1.555), .003, 'nero', 1.6, senza='r', zona='cornice') + lastra(.128, .044, (cx, y - .0066, 1.586), 'display', 3., 'display')
    for r in range(4):
        for c in range(3): L += scatola(.034, .007, .024, (cx + (c - 1) * .0405, y - .0025, 1.488 - r * .031), .0025, 'tasto', 2.2, senza='r', zona='tasto', caso=r * 3 + c)
    L += scatola(.150, .012, .115, (cx, y - .002, 1.243), .004, 'grigio', 1.5, senza='r', zona='banconote') + scatola(.086, .014, .012, (cx, y - .012, 1.284), .003, 'nero', 1.5, senza='r', zona='bocchetta') + lastra(.080, .004, (cx, y - .0195, 1.290), 'fessura', 1, 'fessura') + lastra(.056, .010, (cx, y - .0086, 1.334), 'verde_luce', 2., 'verde_luce')
    L += scatola(.105, .009, .085, (cx, y - .001, 1.135), .006, 'grigio', 1.6, senza='r', zona='tessera') + lastra(.07, .008, (cx, y - .0062, 1.206), 'azzurro_luce', 2., 'azzurro_luce')
    L += estruso(rettangolo(.070, .085, .006, 2, (cx - .034, 1.052)), .004, (0, y + .001, 0), .001, mat='acciaio', verso='f', senza='b', zona='monete', peso=1.8) + lastra(.0035, .032, (cx - .034, y - .0036, 1.062), 'fessura', 2, 'fessura') + davanti(cilindro(.0135, .010, n=14, s=.002, senza='b', mat='acciaio', peso=1.6, zona='rendi'), cx + .040, y, 1.052)
    L += serratura(cx + .040, y, 1.000, .012, 'acciaio') + scatola(.11, .012, .070, (cx, y - .002, .800), .006, 'grigio', 1.3, senza='r', zona='resto') + muovi(gira(scatola(.082, .003, .046, (0, 0, -.046), .001, 'acciaio', 1.4, zona='flap'), 9, 'x'), cx, y - .014, .861)
    # battuta e bocca di prelievo
    L += vano(.50, .27, .20, (VX, -.265, .222), 'f', 'buio', .5, 'vasca') + estruso(rettangolo(.548, .248, .012, 3, (VX, .322)), .010, (0, -.400, 0), .003, [rettangolo(.478, .178, .006, 2, (VX, .322))], 'nero', verso='f', senza='b', zona='bordo_bocca', peso=1.1)
    sp = scatola(.472, .010, .172, (0, 0, -.172), .003, 'sportello', 1.7, zona='sportello', parte='sportello') + tubo(raccorda([(-.20, -.005, -.158), (-.20, -.018, -.158), (.20, -.018, -.158), (.20, -.005, -.158)], .008, 2), .0045, 6, mat='nero', zona='labbro', tappi=False, parte='sportello'); L += muovi(gira(sp, 4, 'x'), VX, -.3925, .408)
    # griglia di sfogo in basso
    for k in range(5): L += scatola(.78, .006, .008, (0, -.401, .078 + k * .018), .002, 'nero', .5, senza='r', zona='griglia', caso=k)
    # interno
    d0, d1 = -.33, .22; L += vano(VW, d1 - d0, VZ1 - VZ0, (VX, (d0 + d1) / 2, VZ0), 'f', 'interno', .42, 'interno', dict(b=.35, a=.3))
    for s in (-1, 1): L += scatola(.014, .016, 1.14, (VX + s * (VW / 2 - .009), d0 + .018, .52), .002, 'led', .35, zona='led', senza='b')
    L += scatola(.56, .016, .012, (VX, d0 + .018, 1.664), .002, 'led', .35, zona='led')
    for r, (z, n, tipo, quali) in enumerate(RIGHE):
        p = (VW - .02) / n; L += scatola(VW - .012, .46, .006, (VX, PY + .23, z - .006), .001, 'interno', .5, senza='bsd', pesi=dict(f=.6), zona='ripiano', caso=r) + muovi(gira(scatola(VW - .012, .003, .032, (0, 0, -.018), .0008, 'prezzi', 2.6, senza='r', zona=f'prezzi{r}'), -12, 'x'), VX, PY - .008, z - .010)
        for c in range(n):
            x = VX - (VW - .02) / 2 + p * (c + .5); k = quali[c]; vuota = (r, c) in ((1, 2), (2, 5)); R = random.Random(r * 20 + c); dy = R.uniform(-.006, .008)
            if c and tipo not in ('lat',) and r < 5: L += scatola(.0015, .40, .030, (x - p / 2, PY + .21, z), 0, 'interno', .2, senza='bfr', zona='divisorio')
            if tipo == 'sac':
                if not (r == 0 and c == 0): L += [replace(q, copia=('spi', .052)) for q in muovi(spirale(.052, 3.4, .052), x, PY + .006, z + .003)]
                if not vuota:
                    b = busta(.126, .186, .026, 4, 6, k, mat='stampato', peso=2.1, zona=f'sac{k}')
                    for j in (0, 1): L += [replace(q, copia=('sac', k)) for q in muovi(gira(gira(b, R.uniform(-4, 4), 'z'), -3, 'x'), x, PY + .030 + j * .056 + dy, z + .004)]
            elif tipo == 'min':
                L += [replace(q, copia=('spi', .040)) for q in muovi(spirale(.040, 3.4, .048, 8), x, PY + .006, z + .003)]; b = busta(.100, .148, .020, 4, 6, k, mat='stampato', peso=2.1, zona=f'sac{k}')
                for j in (0, 1): L += [replace(q, copia=('min', k)) for q in muovi(gira(gira(b, R.uniform(-5, 5), 'z'), -3, 'x'), x, PY + .028 + j * .050 + dy, z + .004)]
            elif tipo == 'bar':
                L += [replace(q, copia=('spi', .026)) for q in muovi(spirale(.026, 2.5, .040, 7, .0016), x, PY + .006, z + .003)]
                if not vuota:
                    b = busta(.046, .128, .011, 3, 5, k, mat='stampato', peso=2.2, zona=f'bar{k}')
                    for j in (0, 1): L += [replace(q, copia=('bar', k)) for q in muovi(gira(gira(b, R.uniform(-6, 6), 'z'), -2, 'x'), x, PY + .024 + j * .041 + dy, z + .004)]
            elif tipo == 'lat':
                b = lattina_3d(peso=1.5, zona=f'lat{k}')
                for j in (0, 1): L += [replace(q, copia=('lat', k if q.mat == 'stampato' else 'top', i)) for i, q in enumerate(muovi(gira(b, R.uniform(-25, 25)), x, PY + .042 + j * .069, z))]
            else:
                b = bottiglia_3d(k, peso=1.5, zona=f'bot{k}')
                for j in ((0, 1) if c % 2 == 0 else (0,)): L += [replace(q, copia=('bot', k, i)) for i, q in enumerate(muovi(gira(b, R.uniform(-20, 20)), x, PY + .040 + j * .070, z))]
    # una busta rimasta incastrata tra la spirale e il vetro
    L += [replace(q, copia=('sac', 0)) for q in muovi(gira(gira(busta(.126, .186, .026, 4, 6, 0, mat='stampato', peso=2.1, zona='sac0'), 24, 'y'), 16, 'x'), VX - .235, PY - .036, 1.452)] + [replace(q, copia=('spi', .052)) for q in muovi(spirale(.052, 3.4, .052), VX - .225, PY + .006, 1.458)]
    L += lastra(VW + .004, VZ1 - VZ0 + .004, (VX, -.368, (VZ0 + VZ1) / 2), 'vetro', .8, 'vetro')
    # foglio attaccato col nastro
    L += muovi(gira(lastra(.135, .095, (0, 0, 0), 'carta', 1.9, 'avviso'), 3, 'y'), .325, -.4095, .690)

    def dipingi(t):
        i = t.dove('mobile'); t.vernice(i, rgb(44, 47, 52), .42, .4, sotto=(92, 91, 89)); t.vernice(t.dove('porta'), rgb(26, 28, 31), .36, .35, sotto=(84, 83, 81)); t.plastica(t.dove('nero'), rgb(20, 21, 22), .40, macchie=.04); t.plastica(t.dove('grigio'), rgb(92, 95, 98), .46); t.plastica(t.dove('buio'), rgb(30, 31, 33), .62); t.plastica(t.dove('sportello'), rgb(32, 33, 36), .42, graffi=.9, lucida_usura=.6); t.gomma(t.dove('gomma')); t.metallo(t.dove('acciaio'), (186, 185, 182), .32, righe=.6); t.metallo(t.dove('filo'), (176, 178, 180), .36, graffi=0); t.metallo(t.dove('allu'), (206, 207, 208), .30, graffi=.2)
        i = t.dove('interno'); t.vernice(i, rgb(206, 208, 208), .5, .1, graffi=.3); i = t.dove('fessura'); t.C[i] = rgb(4, 4, 5); t.R[i] = .8
        # fianchi con la pellicola stampata
        i = t.dove(zona='fianco'); F = Foglio(1450, 3600); d = F.d
        for k, c in ((0, (176, 28, 34)), (1, (224, 120, 30)), (2, (236, 190, 70))): d.polygon([(0, 2700 - k * 250), (1450, 1700 - k * 250), (1450, 1860 - k * 250), (0, 2860 - k * 250)], fill=c)
        F.t(725, 1050, 'SOSTA', 'Montserrat', 330, (236, 236, 232), peso=900); F.t(725, 1400, '24', 'Montserrat', 420, (236, 190, 70), peso=900); F.t(725, 3050, 'snack e bibite\ngiorno e notte', 'Montserrat', 120, (200, 202, 204), peso=600); t.stampa(i, F.im, usura=.35, ruv=.34)
        # insegna
        i = t.dove(zona='insegna'); F = Foglio(1680, 236, (176, 24, 30)); F.d.polygon([(890, 236), (1050, 0), (1120, 0), (960, 236)], fill=(232, 120, 30)); F.d.polygon([(990, 236), (1150, 0), (1680, 0), (1680, 236)], fill=(240, 188, 60)); F.t(60, 122, 'SOSTA 24', 'Montserrat', 168, (255, 255, 255), 'lm', peso=900); F.t(1640, 88, 'snack e bibite', 'Montserrat', 58, (120, 18, 22), 'rm', peso=800); F.t(1640, 152, 'giorno e notte', 'Montserrat', 44, (120, 18, 22), 'rm', peso=600)
        t.C[i] = rgb(176, 24, 30); t.R[i] = .28; f = i[t.N[i][:, 1] < -.7]; t.stampa(f, F.im); u = t.U[f][:, 0]; k = .62 + .30 * np.exp(-((np.abs(u) - .21) / .17) ** 2) + .06 * t.rum(f, 3, 2); t.luce(f, t.C[f], k[:, None]); t.C[f] *= .5
        # comandi
        i = t.dove(zona='display'); F = Foglio(640, 220, (6, 10, 12)); F.t(24, 66, 'SCEGLI IL PRODOTTO', 'VT323', 78, (120, 235, 255), 'lm', largo=590); F.t(24, 150, 'credito  € 0,00', 'VT323', 78, (120, 235, 255), 'lm'); t.stampa(i, F.im, ruv=.12); t.luce(i, t.C[i], 1.); t.C[i] *= .3
        i = t.dove('tasto'); t.metallo(i, (170, 170, 168), .38, graffi=.3); S = '1 2 3 4 5 6 7 8 9 C 0 OK'.split(); ca = t.A.campo(lambda p: p.caso)
        for k, s in enumerate(S): j = i[(ca[i] == k) & (t.N[i][:, 1] < -.7)]; t.stampa(j, Foglio(136, 96).t(68, 50, s, 'Inter-Bold', 58 if len(s) < 2 else 44, (20, 20, 22)).im, 0, 0, .034, .024, usura=.5 if k in (0, 2, 4) else .2, ruv=.6)
        for z, c in (('verde_luce', (70, 255, 120)), ('azzurro_luce', (90, 190, 255))):
            i = t.dove(z); F = Foglio(280, 50)
            for k in range(5): F.d.polygon([(20 + k * 52, 6), (44 + k * 52, 25), (20 + k * 52, 44), (32 + k * 52, 44), (56 + k * 52, 25), (32 + k * 52, 6)], fill=c) if z == 'verde_luce' else F.d.ellipse((24 + k * 52, 15, 44 + k * 52, 35), fill=c)
            t.C[i] = rgb(16, 18, 18); t.stampa(i, F.im); t.luce(i, t.C[i], salto(t.C[i].max(1), .1, .4)[:, None])
        i = t.dove(zona='banconote'); t.stampa(i, Foglio(600, 460).t(300, 420, 'BANCONOTE  € 5  € 10', 'Inter-Bold', 40, (240, 240, 236)).im, 0, 0, .150, .115); i = t.dove(zona='tessera'); F = Foglio(420, 340)
        for k in range(4): F.d.arc((150 - k * 26, 130 - k * 26, 190 + k * 26, 170 + k * 26), -52, 52, fill=(240, 240, 236), width=11)
        F.t(210, 262, 'AVVICINA LA CARTA', 'Inter-Bold', 34, (240, 240, 236)); t.stampa(i, F.im, 0, 0, .105, .085)
        F = Foglio(1000, 5100); W = lambda x, z, s, q, c=(214, 214, 210): F.t(500 + (x - cx) / .176 * 1000, (1.65 - z) / .90 * 5100, s, 'Inter-SemiBold', q, c); W(cx - .034, .998, 'MONETE', 44); W(cx + .040, 1.078, 'RESTO', 44); W(cx, 1.632, 'CREDITO', 40); W(cx, .888, 'RITIRO RESTO', 46); W(cx, .782, 'Guasti: int. 214', 40, (236, 190, 70)); t.stampa(t.dove('nero', 'colonna'), F.im, cx, 1.20, .176, .90, usura=.2)
        # sportello
        i = t.dove(zona='sportello'); F = Foglio(1880, 690); F.r(20, 20, 1860, 670, None, (236, 190, 70), 10, 30); F.t(940, 270, 'PRELEVARE QUI', 'Montserrat', 170, (240, 240, 236), peso=800); F.t(940, 480, 'SPINGERE', 'Montserrat', 120, (236, 190, 70), peso=700)
        for s in (-1, 1): F.d.polygon([(940 + s * 640, 420), (940 + s * 720, 420), (940 + s * 680, 540)], fill=(236, 190, 70))
        f = i[t.N[i][:, 1] < -.7]; t.stampa(f, F.im, 0, 0, .470, .1725, usura=.45, ruv=.4)
        # cartellini dei prezzi
        for r, (z, n, tipo, quali) in enumerate(RIGHE):
            i = t.dove(zona=f'prezzi{r}'); t.plastica(i, rgb(28, 29, 31), .35, graffi=0); F = Foglio(2432, 128); p = (VW - .02) / n / (VW - .012) * 2432; x0 = (2432 - p * n) / 2
            for c in range(n): x = x0 + p * (c + .5); F.r(x - 105, 14, x + 105, 114, (246, 244, 236), tondo=8); F.r(x - 105, 14, x - 28, 114, (176, 28, 34), tondo=8); F.t(x - 66, 66, f'{r + 1}{c + 1}', 'Inter-Bold', 54, (255, 255, 255)); F.t(x + 38, 66, PREZZI[tipo], 'Inter-Bold', 58, (24, 24, 26))
            t.stampa(i, F.im, 0, 0, VW - .012, .032)
        # prodotti
        for k, q in enumerate(st.SACCHETTI):
            i = t.dove(zona=f'sac{k}'); im = st.sacchetto(**q); t.C[i] = .5; t.R[i] = .26
            for j in np.unique(t.k[i]): t.stampa(i[t.k[i] == j], im)
            u, v = t.U[i][:, 0], t.U[i][:, 1]; a = t.rum_uv(i, 34, 13, 3, 3); t.H[i] += np.abs(a - .5) * -.004; t.M[i] = .15
            for j in np.unique(t.k[i]): e = i[t.k[i] == j]; v = t.U[e][:, 1]; h = v.max(); m = (v < .010) | (v > h - .010); t.H[e] += np.where(m, .0004 * np.sin(t.U[e][:, 1] * 3500), 0)
        for k, q in enumerate(st.BARRETTE): i = t.dove(zona=f'bar{k}'); t.stampa(i, st.barretta(**q)); t.R[i] = .25; t.M[i] = .12; t.H[i] += np.abs(t.rum_uv(i, 60, 16, 3, 5) - .5) * -.0022
        for k, q in enumerate(st.LATTINE): i = t.dove(zona=f'lat{k}'); t.stampa(i, st.lattina(**q)); t.R[i] = .24; t.M[i] = .55; b = t.U[i][:, 1] > t.U[i][:, 1].max() - .011; t.velo(i, b, rgb(196, 198, 200), .3, 1.)
        i = t.dove(zona='coperchio'); r = np.hypot(t.U[i][:, 0], t.U[i][:, 1]); t.H[i] -= salto(np.abs(r - .0195), .0014, .0004) * .0007; q = (np.abs(t.U[i][:, 0]) < .0055) & (t.U[i][:, 1] > -.004) & (t.U[i][:, 1] < .015); t.H[i] += q * .0009; t.oc[i] *= np.where(q, 1, .9)
        for k, q in enumerate(st.BOTTIGLIE):
            i = t.dove(zona=f'bot{k}'); v = t.U[i][:, 1]; u = t.U[i][:, 0]; c = np.array(st.LIQUIDI[k], np.float32); t.C[i] = c * (.72 + .28 * np.abs(np.sin(u / .0325 * 1.0 + .6)))[:, None]; t.R[i] = .08; h = .172; t.velo(i, salto(v, h, h + .002), rgb(196, 212, 218), .1); m = float(u.min() + u.max()) / 2
            t.stampa(i, st.bottiglia(**q), m, .098, .2075, .070, ruv=.35)
            t.H[i] -= np.where(v < .055, .0008 * (np.sin(v * 520) > .4), 0); j = t.dove(zona=f'tappo{k}'); t.plastica(j, rgb((18, 70, 150) if k < 2 else (190, 30, 30) if k in (2, 4) else (240, 120, 20) if k == 3 else (240, 240, 240)), .4)
        # avviso scritto a mano
        i = t.dove(zona='avviso'); t.da_foto(i, 'Paper001', .4, tinta=(232, 228, 214), ruv=.85, rilievo=.4); F = Foglio(1080, 760); F.t(540, 250, 'NON DÀ', 'Shadows', 230, (24, 30, 90)); F.t(540, 500, 'IL RESTO!', 'Shadows', 230, (24, 30, 90), largo=960)
        for x, a in ((90, -30), (990, 24)): F.d.polygon([(x - 90, 40), (x + 90, 10), (x + 96, 74), (x - 84, 104)], fill=(214, 200, 150, 150))
        t.stampa(i, F.im)
        # luce interna: due strisce ai lati e una in alto
        for z in ('led',): i = t.dove(z); t.C[i] = rgb(240, 246, 250); t.R[i] = .5; t.luce(i, rgb(236, 246, 255), 1.)
        S = [((VX + s * (VW / 2 - .022), d0 + .022, z), (-s * .55, .83, 0), .012) for s in (-1, 1) for z in np.linspace(.56, 1.62, 9)] + [((VX + x, d0 + .022, 1.655), (0, .75, -.66), .011) for x in np.linspace(-.24, .24, 5)]; i = t.dove(('interno', 'stampato', 'allu', 'pet', 'tappo', 'prezzi', 'filo')); t.illumina(i, S, 2.3, .34, 1.15)
        # vetro: impronte e polvere
        i = t.dove('vetro'); f = t.foto(i, 'Fingerprints003', 'Opacity', .42)[:, 0]; p = t.foto(i, 'SurfaceImperfections002', 'Opacity', .8)[:, 0]; v = t.U[i][:, 1]; m = salto(np.minimum(np.abs(v + .59), np.abs(v - .59)), .10, .0); t.C[i] = rgb(196, 204, 208); t.R[i] = .06 + f * .3 + p * .2; t.velatura(i, np.clip(.035 + f * .10 * salto(t.rum(i, 3, 3), .4, .7) + p * .06 + m * .10, 0, .6)); t.M[i] = 0
        z = t.dove(('mobile', 'porta', 'nero', 'grigio', 'sportello', 'buio', 'acciaio', 'tasto', 'carta')); t.sporco(z, .5, basso=.16); t.colature(t.dove(('mobile', 'porta')), .28); t.polvere(z, .8); t.ditate(t.dove(('porta', 'nero', 'sportello', 'acciaio')), .7, .3)
    return L, dipingi


# ---------------------------------------------------------------- distributore d'acqua
@arredo('distributore_acqua', suono='plastica', solidi=[[-.16, -.17, 0, .16, .17, 1.36]], senza_ombra=('vetro',), note='Boccione trasparente (materiale «vetro»), acqua a meta\'.')
def distributore_acqua():
    L = morbida(.31, .32, .90, .018, (0, .005, .03), 2, 1, mat='bianco', pesi=dict(r=.25, b=.1), zona='corpo', senza='b'); L += scatola(.29, .30, .03, (0, .005, 0), .003, 'scuro', .4, senza='ab')
    # vano dei rubinetti
    L += scatola(.262, .006, .28, (0, -.156, .575), .010, 'scuro', 1.3, senza='r', zona='quadro') + scatola(.235, .062, .020, (0, -.188, .590), .006, 'scuro', 1.2, zona='vaschetta') + lastra(.205, .045, (0, -.190, .6106), 'griglia', 1.6, 'griglia', 'a')
    for x, m in ((-.062, 'azzurro'), (.062, 'rosso')): L += muovi(gira(scatola(.034, .052, .030, (0, -.018, 0), .007, 'scuro', 1.4, zona='rubinetto'), 0), x, -.160, .770) + cilindro(.0075, .030, (x, -.196, .748), 10, .001, mat='scuro') + muovi(gira(morbida(.026, .046, .010, .004, (0, -.014, 0), 1, 1, mat=m, zona='leva', peso=1.6), -18, 'x'), x, -.176, .800)
    L += lastra(.17, .040, (0, -.1605, .835), 'targhetta', 2., 'targhetta')
    # colonna dei bicchieri
    L += muovi(tubo([(0, 0, 0), (0, 0, .34)], .040, 14, mat='tubo_bicchieri', zona='tubo', tappi=False), .205, -.03, .60) + cilindro(.044, .018, (.205, -.03, .588), 14, .003, mat='bianco') + cilindro(.044, .012, (.205, -.03, .938), 14, .003, mat='bianco') + scatola(.02, .05, .06, (.165, -.03, .72), .003, 'bianco')
    for k in range(3): L += tornio([(.024, 0), (.0345, .055 + 0), (.036, .056), (.036, .059), (.0335, .059), (.0235, .003), (0, .003)], 14, (.205, -.03, .548 - k * .009), 'carta', zona='bicchiere')
    # collare e boccione capovolto
    L += tornio([(.150, .925), (.142, .940), (.110, .946), (.078, .944), (.060, .935)], 24, (0, .005, 0), 'bianco', zona='collare', liscio=60); pr = [(.028, .925), (.028, .965), (.062, .985), (.118, 1.012), (.135, 1.035)]
    for k in range(4): z = 1.045 + k * .078; pr += [(.135, z), (.135, z + .052), (.129, z + .058), (.129, z + .070), (.135, z + .076)]
    pr += [(.135, 1.365), (.122, 1.385), (.100, 1.388), (.085, 1.378), (0, 1.374)]; L += tornio(pr, 24, (0, .005, 0), 'vetro', zona='boccione', liscio=70) + [replace(q, zona='pelo') for q in tornio([(.128, 1.176), (0, 1.176)], 24, (0, .005, 0), 'vetro')] + tornio([(.0, .97), (.058, .988), (.112, 1.016), (.127, 1.04), (.127, 1.176)], 24, (0, .005, 0), 'vetro', zona='acqua', liscio=70)

    def dipingi(t):
        t.plastica(t.dove('bianco'), rgb(208, 210, 206), .42, macchie=.05); t.plastica(t.dove('scuro'), rgb(48, 52, 58), .48); t.plastica(t.dove('azzurro'), rgb(38, 110, 200), .36); t.plastica(t.dove('rosso'), rgb(196, 38, 32), .36); i = t.dove('carta'); t.C[i] = rgb(236, 236, 232); t.R[i] = .7; t.plastica(t.dove('tubo_bicchieri'), rgb(150, 160, 166), .22)
        i = t.dove(zona='quadro'); d = t.rett(i, 0, 0, .262, .28, .010); t.H[i] -= salto(d, .010, .016) * .002; i = t.dove('griglia'); u = t.U[i][:, 0]; m = salto(np.abs((u / .012) % 1 - .5), .18, .28); t.C[i] = misto(np.tile(rgb(10, 10, 11), (len(i), 1)), np.tile(rgb(150, 152, 154), (len(i), 1)), m); t.R[i] = .5; t.H[i] += m * .001
        i = t.dove('targhetta'); F = Foglio(850, 200, (236, 238, 238)); F.t(130, 100, 'FREDDA', 'Inter-Bold', 44, (30, 96, 180)); F.t(720, 100, 'CALDA', 'Inter-Bold', 44, (190, 36, 30)); F.t(425, 70, 'ACQUA', 'Inter-ExtraBold', 60, (30, 40, 50)); F.t(425, 140, 'non per uso medico', 'Inter-Medium', 30, (60, 70, 80)); t.stampa(i, F.im); t.R[i] = .4
        i = t.dove(zona='corpo'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(620, 700); F.t(310, 260, 'Rugiadella', 'Pacifico', 120, (20, 84, 160)); F.t(310, 390, 'acqua di sorgente', 'Inter-Medium', 40, (60, 90, 120)); t.stampa(f, F.im, 0, -.20, .30, .34, usura=.25); d = t.rett(f, 0, -.185, .27, .46, .012); t.solco(f, d, .0025, .0012)
        s = t.dove(('bianco', 'scuro', 'griglia', 'azzurro', 'rosso', 'targhetta')); t.sporco(s, .5, basso=.12); t.polvere(s, .55); t.ditate(s, .5, .3); t.colature(t.dove('bianco'), .07)
        i = t.dove('vetro', 'boccione'); f = np.abs(t.N[i][:, 1]); t.C[i] = rgb(122, 178, 214); t.R[i] = .10 + t.foto(i, 'Fingerprints003', 'Opacity', .4)[:, 0] * .2; t.velatura(i, .15 + .06 * t.rum(i, 5, 3) + .16 * salto(np.abs((t.P[i][:, 2] - 1.045) % .078 - .064), .012, .004)); b = t.P[i][:, 2] < .985; t.velatura(i[b], .7); e = i[(t.P[i][:, 2] > 1.21) & (t.P[i][:, 2] < 1.33)]; F = Foglio(1700, 240)
        for x in (425, 1275): F.r(x - 200, 10, x + 200, 230, (240, 246, 250), tondo=16); F.t(x, 95, 'Rugiadella', 'Pacifico', 78, (20, 84, 160)); F.t(x, 190, '18 LITRI', 'Inter-Bold', 34, (40, 70, 110))
        u = t.U[e]; j = t.stampa(e, F.im, float(u[:, 0].min() + u[:, 0].max()) / 2, float(u[:, 1].min() + u[:, 1].max()) / 2, 2 * math.pi * .135, .115); k = np.zeros(t.n, bool); k[j] = 1; m = k & (np.abs(t.C - rgb(122, 178, 214)).sum(1) > .05); t.T[np.flatnonzero(m)] = .95
        i = t.dove('vetro', 'acqua'); t.C[i] = rgb(64, 132, 184); t.R[i] = .05; t.velatura(i, .36); i = t.dove('vetro', 'pelo'); t.C[i] = rgb(150, 200, 226); t.R[i] = .04; t.velatura(i, .5)
    return L, dipingi
