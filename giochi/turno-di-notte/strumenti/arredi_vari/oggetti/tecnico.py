"""Locale tecnico: quadro elettrico, caldaia, tubi e condotti a moduli."""
import math, random
import numpy as np
from forme import *
from componenti import *
from generatore import strumento, lungo_x
from registro import arredo
from etichette import Foglio, triangolo, fulmine
from pittura import rgb, salto, misto


# ---------------------------------------------------------------- quadro elettrico da parete
@arredo('quadro_elettrico', suono='metallo', muro=True, suolo=False, lato=1024, senza_ombra=('vetro',), ao_max=.12, solidi=[[-.40, -.24, -.60, .40, 0, .60]], note='Da parete: origine al centro del retro (metterlo col centro a 1,40 m). Sportello col vetro fume\', interruttori scattati.')
def quadro_elettrico():
    W, H, D = .80, 1.20, .21; L = scatola(W, D - .02, H, (0, -(D - .02) / 2, -H / 2), .004, 'grigio', .6, senza='fr', pesi=dict(a=.5, b=.4), zona='cassa'); y0 = -(D - .02)
    # telaio dello sportello con la finestra, cerniere, serrature
    L += muovi(estruso(rettangolo(W - .006, H - .006, .006, 2), .020, fori=[rettangolo(W - .20, H - .30, .012, 3, (0, .04))], r=.003, mat='grigio', verso='f', senza='b', zona='sportello', peso=1.15), 0, y0 - .002, 0)
    for z in (-.40, 0, .40): L += davanti(gira(cilindro(.007, .07, n=8, mat='acciaio'), -90, 'x'), -W / 2 - .004, y0 - .012, z)
    for z in (-.30, .30): L += davanti(tornio([(.016, 0), (.016, .003), (.012, .006), (0, .006)], 16, mat='acciaio', zona='serratura', peso=1.8) + scatola(.004, .012, .001, (0, 0, .006), 0, 'buio', senza='b'), W / 2 - .045, y0 - .022, z)
    # dentro: fondo, file di interruttori
    fw, fh = W - .20, H - .30; zc = .04; L += vano(fw + .06, .075, fh + .06, (0, y0 + .0375 + .001, zc - fh / 2 - .03), 'f', 'interno', .7, 'interno')
    R = random.Random(4)
    for r in range(5):
        z = zc + .345 - r * .172; L += scatola(.56, .030, .045, (0, y0 + .058, z - .0225), .002, 'corpo_int', 1.8, senza='rb', zona=f'fila{r}') + scatola(.56, .044, .086, (0, y0 + .066, z - .043), .002, 'corpo_int', 1.6, senza='rb', zona=f'base{r}'); n = 20; x = -.266
        for c in range(n):
            if (r, c) in ((1, 7), (2, 12), (2, 13), (4, 16), (4, 17), (4, 18), (4, 19)): continue
            giu = R.random() < .28 or r == 3; L += [replace(q, copia=('levetta', r == 0 and c < 4, i)) for i, q in enumerate(muovi(gira(scatola(.0095, .013, .010, (0, -.004, -.005), .0015, 'levetta_rossa' if r == 0 and c < 4 else 'levetta', 1.6, senza='r', zona='levetta'), -28 if giu else 28, 'x'), x + c * .028, y0 + .040, z + (-.006 if giu else .006)))]
        L += scatola(.58, .002, .020, (0, y0 + .046, z + .058), 0, 'etichette', 2.2, senza='rsdab', zona=f'etichette{r}')
    L += lastra(fw + .004, fh + .004, (0, y0 - .012, zc), 'vetro', .6, 'vetro')
    # tubi che entrano dall'alto
    for x, r in ((-.24, .024), (-.15, .016), (-.09, .016), (.18, .032)): L += tondo((x, -.09, H / 2 - .002), (x, -.09, H / 2 + .55), r, 12, mat='tubo', zona='canala', tappi=False) + cilindro(r * 1.35, .022, (x, -.09, H / 2 - .001), 14, .003, mat='tubo', zona='pressacavo')

    def dipingi(t):
        t.vernice(t.dove('grigio'), rgb(156, 161, 160), .44, .55, ruggine=.35); t.vernice(t.dove('interno'), rgb(120, 124, 126), .55, .2); t.metallo(t.dove('acciaio')); i = t.dove('buio'); t.C[i] = rgb(6, 6, 7); t.plastica(t.dove('tubo'), rgb(118, 122, 124), .5); t.plastica(t.dove('levetta'), rgb(28, 29, 31), .4, graffi=0); t.plastica(t.dove('levetta_rossa'), rgb(190, 30, 24), .4, graffi=0); t.plastica(t.dove('corpo_int'), rgb(206, 206, 200), .42)
        for r in range(5):
            for z, h in ((f'fila{r}', .045), (f'base{r}', .086)):
                i = t.dove(zona=z); f = i[t.N[i][:, 1] < -.7]; u = t.U[f]; k = (u[:, 0] + .28) / .028; t.solco(f, (k % 1 - .5) * .028 - np.where(k % 1 > .5, .014, -.014), .0014, .0012, .7)
                if z.startswith('base'):
                    F = Foglio(2240, 344); A = ('C10', 'C16', 'C16', 'C10', 'C32')
                    for c in range(20): x = 56 + c * 112; F.t(x, 40, A[(c + r) % 5], 'Inter-Bold', 34, (30, 34, 40)); F.d.ellipse((x - 9, 306, x + 9, 324), fill=(60, 60, 58)); F.d.ellipse((x - 9, 62, x + 9, 80), fill=(60, 60, 58)); F.r(x - 34, 280, x + 34, 296, (30, 90, 160) if (c * 7 + r) % 3 else (200, 90, 30))
                    t.stampa(f, F.im, 0, 0, .56, .086)
            i = t.dove(zona=f'etichette{r}'); F = Foglio(2320, 80, (238, 236, 226)); N = (('GENERALE', 'SALA 1', 'SALA 2', 'OPERATORIA', 'RISERVA'), ('LUCI ATRIO', 'LUCI CORRIDOIO', 'LUCI DEGENZA', 'EMERGENZA', 'PRESE'), ('RADIOLOGIA', 'FARMACIA', 'FRIGO', 'POMPA', 'CALDAIA'), ('GRUPPO ELETTR.', 'SCAMBIO', 'UPS', 'ALLARME', 'PORTE'), ('ASCENSORE', 'MONTALETTIGHE', 'ESTERNO', 'INSEGNA', 'LIBERO'))[r]
            for c, s in enumerate(N): F.t(232 + c * 464, 42, s, 'Inter-SemiBold', 42, (24, 26, 30)); F.r(c * 464, 0, c * 464 + 4, 80, (120, 120, 116))
            t.C[i] = rgb(238, 236, 226); t.stampa(i, F.im)
        i = t.dove(zona='sportello'); F = Foglio(1600, 2400); F.incolla(triangolo(230, fulmine()), 150, 2085); F.r(420, 2110, 1130, 2290, (246, 200, 20), (20, 20, 20), 6); F.t(775, 2160, 'QUADRO GENERALE', 'Inter-Black', 62, (20, 20, 20)); F.t(775, 2236, '400 V  -  NON APRIRE SOTTO TENSIONE', 'Inter-Bold', 30, (20, 20, 20)); F.r(1190, 2110, 1440, 2290, (240, 240, 236)); F.t(1315, 2160, 'QE 01', 'Inter-Black', 62, (20, 20, 20)); F.t(1315, 2236, 'piano terra', 'Inter-SemiBold', 34, (20, 20, 20)); t.stampa(i, F.im, 0, 0, W, H, usura=.2, ruv=.4)
        i = t.dove('vetro'); t.C[i] = rgb(30, 34, 36); g = t.foto(i, 'Fingerprints003', 'Opacity', .4)[:, 0]; t.R[i] = .08 + g * .3; t.velatura(i, .34 + g * .12 + .12 * t.foto(i, 'SurfaceImperfections002', 'Opacity', .6)[:, 0]); z = t.dove(('grigio', 'interno', 'tubo', 'corpo_int', 'etichette', 'acciaio')); t.sporco(z, .55, basso=0); t.polvere(z, .8); t.colature(t.dove('grigio'), .35); t.ditate(t.dove('grigio'), .5, .3)
    return L, dipingi


# ---------------------------------------------------------------- caldaia
@arredo('caldaia', lato=2048, suono='metallo', ao_max=.3, solidi=[[-.48, -.55, 0, .48, .65, 1.42], [-.22, -.98, .28, .22, -.55, .80], [-.16, .28, 1.42, .16, .60, 3.2]], punti=dict(luce_fiamma=(0, -.61, 1.02)), note='Caldaia a terra; la canna fumaria arriva a 3,20 m (soffitto della centrale). Lo spioncino della fiamma e\' acceso (emissivo).')
def caldaia():
    L = []; W, D, H = .92, 1.14, 1.36; yf = -D / 2 + .05
    L += scatola(.88, D - .04, .08, (0, .05, 0), .006, 'grigio', .4, senza='ab', zona='zoccolo') + scatola(W, D, H - .08, (0, .05, .08), .014, 'lamiera', .75, senza='b', pesi=dict(r=.15, a=.4, f=1.0, s=.7, d=.7), zona='mantello')
    for s in (-1, 1):
        for y in (-.22, .28): L += scatola(.0012, .002, H - .12, (s * (W / 2 + .0002), y, .10), 0, 'buio', .3, senza='frab')
    # portello del focolare con bulloni, spioncino, bruciatore
    L += estruso(rettangolo(.62, .60, .06, 5), .045, (0, yf, .60), .006, mat='ghisa', verso='f', senza='b', zona='portello', peso=1.1) + bulloni([(x, yf - .045, .60 + z) for x, z in ((-.27, .24), (.27, .24), (-.27, -.24), (.27, -.24), (-.285, 0), (.285, 0), (0, .275))], .014, .012)
    for z in (.42, .78): L += scatola(.09, .05, .05, (-.345, yf - .022, z - .025), .008, 'ghisa', .9, senza='r')
    L += davanti(tornio([(.050, 0), (.050, .018), (.040, .024), (.034, .024), (.032, .010)], 20, mat='acciaio', zona='spioncino', liscio=40) + tornio([(.033, .012), (0, .012)], 20, mat='fiamma', zona='fiamma', peso=2), 0, yf - .045, .815)
    b = -.045 + yf; L += davanti(cilindro(.085, .10, n=20, s=.004, senza='b', mat='grigio_scuro'), 0, b, .52) + davanti(estruso(rettangolo(.30, .30, .03, 4), .020, r=.003, mat='grigio_scuro', zona='flangia'), 0, b - .10, .52) + morbida(.30, .24, .30, .035, (0, b - .24, .37), 3, 1, mat='arancio', zona='bruciatore', peso=1.2) + scatola(.10, .09, .12, (.17, b - .22, .42), .010, 'grigio_scuro', .9)
    L += lungo_x(tornio([(.095, 0), (.115, .008), (.115, .080), (.095, .088), (0, .088)], 22, mat='grigio_scuro', zona='ventola', liscio=30), -.235, b - .24, .52)
    for p, q in (([(.19, b - .26, .42), (.19, b - .30, .30), (.30, b - .20, .06), (.42, -.40, .03), (.52, -.10, .03)], 'gomma'), ([(.15, b - .28, .42), (.15, b - .33, .28), (.27, b - .24, .05), (.40, -.44, .03), (.54, -.14, .03)], 'gomma')): L += cavo(p, .010, q, raggio=.08, n=7)
    # quadro comandi in alto, inclinato
    L += scatola(.70, .05, .24, (0, yf - .026, 1.09), .008, 'quadro', 1.6, senza='r', zona='comandi')
    for k, x in enumerate((-.24, -.09)): L += strumento(x, yf - .051, 1.235, .048, f'manometro{k}')
    for k, x in enumerate((.05, .12, .19, .26)): L += davanti(tornio([(.012, 0), (.012, .005), (.009, .010), (0, .012)], 12, mat=('spia_verde', 'spia_rossa', 'spia_gialla', 'spia_spenta')[k], zona=f'spia{k}', liscio=60, peso=2), x, yf - .051, 1.265)
    for x in (.06, .17, .27): L += davanti(cilindro(.020, .014, n=16, s=.003, senza='b', mat='nero') + scatola(.007, .036, .012, (0, 0, .013), .002, 'nero'), x, yf - .051, 1.185)
    # tubi di mandata e ritorno coibentati, valvole, pompa
    for k, (x, y) in enumerate(((-.28, .30), (.28, .30))):
        L += cilindro(.060, .02, (x, y, H), 18, .003, mat='grigio_scuro') + tondo((x, y, H), (x, y, H + .32), .030, 12, mat='tubo_rosso' if k == 0 else 'tubo_blu', tappi=False, zona='attacco') + tornio([(.055, H + .10), (.055, H + .125), (.036, H + .13), (.036, H + .19), (.055, H + .195), (.055, H + .22)], 16, (x, y, 0), 'ghisa', zona='valvola', liscio=30) + tornio([(.033, H + .32), (.062, H + .322), (.062, 3.20)], 20, (x, y, 0), 'coibente', zona='coibente', peso=.7)
        L += tubo([(x, y - .04, H + .16), (x, y - .11, H + .16)], .008, 8, mat='acciaio') + davanti(tubo(np.c_[cerchio(.052, 18), np.zeros(18)], .0065, 6, mat='rosso', chiuso=True, zona='volantino') + scatola(.10, .010, .006, (0, 0, -.003), .002, 'rosso') + scatola(.010, .10, .006, (0, 0, -.003), .002, 'rosso'), x, y - .115, H + .16)
        for z in (1.9, 2.5, 3.05): L += muovi(tornio([(.062, -.010), (.0645, -.010), (.0645, .010), (.062, .010)], 20, mat='acciaio', zona='fascia', liscio=20), x, y, z)
    # canna fumaria d'acciaio a elementi
    q = [(.125, H - .02), (.125, 1.70), (.131, 1.70), (.131, 1.73), (.125, 1.73), (.125, 2.35), (.131, 2.35), (.131, 2.38), (.125, 2.38), (.125, 3.0), (.131, 3.0), (.131, 3.03), (.125, 3.03), (.125, 3.2)]; L += tornio(q, 24, (0, .46, 0), 'canna', zona='canna', liscio=30, peso=.85) + cilindro(.17, .012, (0, .46, H), 24, .003, mat='grigio_scuro')

    def dipingi(t):
        t.vernice(t.dove('lamiera'), rgb(136, 46, 36), .48, .7, ruggine=.8, macchie=.14, largo=.006); t.vernice(t.dove('grigio'), rgb(70, 74, 78), .5, .5, ruggine=.5); t.vernice(t.dove('grigio_scuro'), rgb(58, 62, 66), .5, .5, ruggine=.4); t.vernice(t.dove('quadro'), rgb(196, 198, 194), .42, .3); t.vernice(t.dove('arancio'), rgb(196, 86, 30), .42, .5); t.vernice(t.dove(('rosso', 'tubo_rosso')), rgb(170, 34, 28), .46, .4, ruggine=.5); t.vernice(t.dove('tubo_blu'), rgb(34, 76, 140), .46, .4, ruggine=.5); t.metallo(t.dove('ghisa'), (84, 82, 80), .62, macchie=.12); t.metallo(t.dove('acciaio'), (166, 164, 160), .38); t.metallo(t.dove('cromo'), (206, 206, 204), .2); t.plastica(t.dove('nero'), rgb(26, 27, 29), .42); t.gomma(t.dove('gomma')); i = t.dove('buio'); t.C[i] = rgb(16, 10, 9); t.R[i] = .9
        i = t.dove('canna'); t.metallo(i, (176, 176, 172), .34, righe=.7); q = np.exp(-np.abs(t.P[i][:, 2] - 1.36) / .35) * salto(t.rum(i, 7, 4), .3, .7); t.velo(i, q * .7, rgb(108, 82, 58), .55); i = t.dove('coibente'); t.da_foto(i, 'Fabric030', .35, tinta=(196, 194, 184), rilievo=.7); t.R[i] = .8; a = t.rum(i, 6, 4, 3); t.C[i] *= (.86 + .28 * a)[:, None]; t.H[i] += (t.rum_uv(i, 10, 8, 3, 2) - .5) * .004
        i = t.dove(zona='ventola'); r = np.hypot(t.U[i][:, 0], t.U[i][:, 1]); e = np.abs(t.N[i][:, 0]) > .8; q = e & (r < .085) & (r > .022) & (np.abs((r / .012) % 1 - .5) < .26); t.C[i] *= np.where(q, .12, 1)[:, None]; t.oc[i] *= np.where(q, .3, 1); t.H[i] -= q * .002
        i = t.dove('fiamma'); r = np.hypot(t.U[i][:, 0], t.U[i][:, 1]) / .033; a = t.rum(i, 90, 3, 2); c = misto(np.tile(rgb(255, 186, 70), (len(i), 1)), np.tile(rgb(220, 70, 14), (len(i), 1)), np.clip(r + (a - .5) * .8, 0, 1)); t.C[i] = c * .4; t.R[i] = .1; t.luce(i, c * (1 - .35 * r)[:, None])
        for k, (n, a, b, val) in enumerate((('°C', 0, 120, 78), ('bar', 0, 6, 1.4))):
            i = t.dove(zona=f'manometro{k}'); F = Foglio(420, 420, (238, 236, 226)); c = 210
            for j in range(13): g = math.radians(225 - j * 22.5); r1 = 148 if j % 2 == 0 else 160; F.d.line((c + 178 * math.cos(g), c - 178 * math.sin(g), c + r1 * math.cos(g), c - r1 * math.sin(g)), fill=(20, 20, 20), width=6); (F.t(c + 122 * math.cos(g), c - 122 * math.sin(g), f'{a + (b - a) * j / 12:g}', 'Inter-Bold', 28, (20, 20, 20)) if j % 2 == 0 else None)
            F.d.arc((36, 36, 384, 384), -45, 0, fill=(200, 30, 24), width=12); F.t(c, 300, n, 'Inter-Bold', 40, (20, 20, 20)); g = math.radians(225 - 270 * val / b); F.d.line((c - 34 * math.cos(g), c + 34 * math.sin(g), c + 150 * math.cos(g), c - 150 * math.sin(g)), fill=(20, 20, 20), width=9); F.d.ellipse((c - 20, c - 20, c + 20, c + 20), fill=(20, 20, 20)); t.C[i] = rgb(238, 236, 226); t.stampa(i, F.im); t.R[i] = .16; t.velo(i, salto(t.rum(i, 26, 3, k), .4, .8) * .25, rgb(150, 130, 84))
        for k, (c, f) in enumerate((((60, 255, 90), .0), ((255, 40, 26), 1.), ((255, 180, 40), .0), ((120, 120, 116), 0))): i = t.dove(zona=f'spia{k}'); t.C[i] = rgb(c) * (.45 if not f else 1); t.R[i] = .15; t.luce(i, rgb(c), f)
        i = t.dove(zona='comandi'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(2100, 720); X = lambda x: 1050 + x * 3000; Y = lambda z: 360 - (z - 1.21) * 3000; T = lambda x, z, s, p=30, c=(30, 34, 38), g='Inter-SemiBold': F.t(X(x), Y(z), s, g, p, c)
        for x, s in ((-.24, 'TEMPERATURA'), (-.09, 'PRESSIONE')): T(x, 1.165, s)
        for x, s in ((.05, 'MARCIA'), (.12, 'BLOCCO'), (.19, 'GAS'), (.26, 'RETE')): T(x, 1.240, s, 26)
        for x, s in ((.06, 'GENERALE'), (.17, 'POMPA'), (.27, 'ESTATE  INVERNO')): T(x, 1.148, s, 26)
        F.t(X(-.17), Y(1.112), 'TERMOFUOCHI LORENO', 'Montserrat', 60, (150, 44, 34), peso=900); t.stampa(f, F.im, 0, 0, .70, .24, usura=.2)
        i = t.dove(zona='mantello'); f = i[t.N[i][:, 0] > .8]; F = Foglio(1300, 500); F.t(650, 170, 'LORENO', 'Montserrat', 220, (232, 226, 212), peso=900); F.t(650, 330, 'generatore di calore  180 kW', 'Montserrat', 66, (232, 226, 212), peso=600); t.stampa(f, F.im, 0, .28, .72, .28, usura=.5); f = i[t.N[i][:, 0] < -.8]; t.stampa(f, F.im, 0, .28, .72, .28, usura=.5)
        z = t.dove(('lamiera', 'grigio', 'grigio_scuro', 'quadro', 'arancio', 'ghisa', 'acciaio', 'coibente', 'canna', 'rosso', 'tubo_rosso', 'tubo_blu', 'nero', 'gomma')); t.sporco(z, .75, (38, 31, 25), basso=.14); t.colature(t.dove(('lamiera', 'coibente', 'quadro')), .4); t.polvere(z, .9, (128, 118, 102)); q = t.dove('ghisa', 'portello'); t.velo(q, salto(t.rum(q, 8, 4, 9), .45, .75) * .6, rgb(96, 58, 34), .85, .2)
    return L, dipingi


# ---------------------------------------------------------------- tubi e condotti: moduli che combaciano ai capi (x = -1 e +1)
LINEE = [  # (y dal muro, quota, raggio, materiale)
    (-.115, .19, .062, 'coibente'), (-.080, .045, .030, 'rosso'), (-.070, -.055, .020, 'rame'), (-.070, -.125, .020, 'rame2'), (-.075, -.215, .026, 'zinco')]


def staffa(x):
    L = scatola(.041, .021, .56, (x, -.0105, -.27), .002, 'zinco', .8, senza='r', zona='binario')
    for y, z, r, m in LINEE: L += muovi(tornio([(r + .0005, -.011), (r + .003, -.011), (r + .003, .011), (r + .0005, .011)], 16, mat='zinco', asse='x', zona='collare', liscio=20), x, y, z) + scatola(.018, abs(y) - r - .016, .008, (x, -(abs(y) - r + .010) / 2 - .008, z - .004), .001, 'zinco') + bulloni([(x, y, z + r + .003)], .006, .005, 'z', 'acciaio')
    return L


def linee(a, b, quali=range(5)):
    L = []
    for k in quali: y, z, r, m = LINEE[k]; L += tubo([(a, y, z), (b, y, z)], r, 18 if r > .05 else 12, mat=m, zona=f'linea{k}', tappi=False, taglio=3)
    y, z, r, m = LINEE[0]
    for x in np.arange(a + .25, b, .5): L += muovi(tornio([(r, -.009), (r + .0022, -.009), (r + .0022, .009), (r, .009)], 18, mat='acciaio', asse='x', zona='reggetta', liscio=20), float(x), y, z) if 0 in quali else []
    return L


def pittura_tubi(t, acqua=1.0):
    """acqua: a che distanza dal capo sta l'etichetta dell'acqua calda (in un tratto senza collari)."""
    t.vernice(t.dove('rosso'), rgb(172, 32, 26), .42, .5, ruggine=.7, macchie=.08); t.zincato(t.dove('zinco'), .5); t.metallo(t.dove('acciaio'), (168, 166, 162), .4)
    for m, s in (('rame', 1), ('rame2', 5)): i = t.dove(m); t.metallo(i, (176, 108, 76), .36, macchie=.16, seme=s); a = salto(t.rum(i, 9, 4, s), .48, .72); t.velo(i, a * .75, rgb(92, 60, 46), .6, .7); t.velo(i, salto(t.rum(i, 16, 4, s + 3), .64, .78) * .8, rgb(86, 142, 122), .85, .1)
    i = t.dove('coibente'); t.metallo(i, (186, 188, 190), .38, macchie=.05, graffi=.7); u = t.U[i]; t.solco(i, u[:, 0] - (u[:, 0].min() + u[:, 0].max()) * .5, .002, .0012, .6); t.H[i] += (t.rum_uv(i, 7, 7, 3, 4) - .5) * .003; t.solco(i, ((u[:, 1] + .25) % 1.0) - .5, .003, .0015, .6)
    i = t.dove(zona='linea0'); F = Foglio(900, 200, (196, 40, 30)); F.t(420, 100, 'ACQUA CALDA', 'Inter-Black', 84, (255, 255, 255)); F.d.polygon([(780, 40), (880, 100), (780, 160)], fill=(255, 255, 255)); u = t.U[i]
    if len(i): t.stampa(i, F.im.rotate(90, expand=True), float(u[:, 0].min() + (u[:, 0].max() - u[:, 0].min()) * .30), float(u[:, 1].min()) + acqua, .062, .28, usura=.3)
    i = t.dove(zona='linea1'); F = Foglio(900, 150, (240, 240, 236)); F.t(420, 75, 'ANTINCENDIO', 'Inter-Black', 84, (176, 24, 20)); F.d.polygon([(790, 25), (880, 75), (790, 125)], fill=(176, 24, 20)); u = t.U[i]
    if len(i): t.stampa(i, F.im.rotate(90, expand=True), float(u[:, 0].min() + (u[:, 0].max() - u[:, 0].min()) * .30), float(u[:, 1].min()) + 1.3, .034, .20, usura=.3)
    t.sporco(forza=.6, basso=0); t.polvere(forza=1.1, c=(132, 122, 106)); t.colature(t.dove('zinco'), .3)


NT = " Da parete: origine al centro del retro. I moduli combaciano a x = -1 e +1. A soffitto si montano girandoli di 90 gradi attorno all'asse x."
@arredo('tubi_dritti', suono='metallo', muro=True, suolo=False, ao_max=.15, solidi=[], note='Modulo dritto lungo 2 m.' + NT)
def tubi_dritti(): return linee(-1, 1) + staffa(-.5) + staffa(.5), pittura_tubi


@arredo('tubi_valvole', suono='metallo', muro=True, suolo=False, ao_max=.15, solidi=[], note='Modulo dritto lungo 2 m con valvole a volantino e manometro.' + NT)
def tubi_valvole():
    L = linee(-1, 1, (0, 2, 3, 4)) + staffa(-.75) + staffa(.75); y, z, r, m = LINEE[1]; L += tubo([(-1, y, z), (-.20, y, z)], r, 12, mat=m, zona='linea1', tappi=False, taglio=3) + tubo([(.20, y, z), (1, y, z)], r, 12, mat=m, zona='linea1b', tappi=False, taglio=3)
    L += muovi(tornio([(r, -.21), (.062, -.21), (.062, -.192), (.038, -.186), (.042, -.10), (.060, -.05), (.060, .05), (.042, .10), (.038, .186), (.062, .192), (.062, .21), (r, .21)], 18, mat='rosso', asse='x', zona='saracinesca', liscio=45), 0, y, z) + muovi(gira(tornio([(.050, 0), (.050, .04), (.062, .045), (.062, .06), (.030, .075), (.022, .13), (.010, .135), (.008, .20)], 16, mat='rosso', zona='cappello', liscio=40), 90, 'x'), 0, y - .035, z)
    for x in (-.198, .198): L += bulloni([(x, y + .048 * math.cos(a), z + .048 * math.sin(a)) for a in np.arange(6) * math.pi / 3 + .3], .008, .014, 'x' if x < 0 else '-x')
    L += muovi(gira(tubo(np.c_[cerchio(.085, 24), np.zeros(24)], .009, 7, mat='volantino', chiuso=True, zona='volantino') + [q for k in range(3) for q in gira(scatola(.17, .014, .008, (0, 0, -.004), .002, 'volantino', zona='volantino'), 60 * k)] + cilindro(.016, .02, (0, 0, -.01), 12, .002, mat='volantino'), 90, 'x'), 0, y - .225, z)
    y, z, r, m = LINEE[2]; L += cilindro(.010, .05, (.48, y, z + r - .003), 10, .001, mat='rame') + strumento(.48, y + .018, z + .10, .036, 'manometro') + lungo_x(tornio([(r, -.035), (.030, -.030), (.030, .030), (r, .035)], 14, mat='ottone', zona='valvolina'), -.46, LINEE[3][0], LINEE[3][1]) + cilindro(.009, .03, (-.46, LINEE[3][0], LINEE[3][1] + .026), 8, .001, mat='ottone') + scatola(.11, .016, .006, (-.435, LINEE[3][0], LINEE[3][1] + .054), .003, 'volantino')

    def dipingi(t):
        t.vernice(t.dove('volantino'), rgb(24, 70, 150), .45, .7, ruggine=.6); t.metallo(t.dove('ottone'), (188, 152, 84), .38); t.metallo(t.dove('cromo'), (206, 206, 204), .2); i = t.dove(zona='manometro'); F = Foglio(300, 300, (238, 236, 226)); c = 150
        for j in range(11): g = math.radians(225 - j * 27); F.d.line((c + 128 * math.cos(g), c - 128 * math.sin(g), c + 104 * math.cos(g), c - 104 * math.sin(g)), fill=(20, 20, 20), width=5)
        F.t(c, 214, 'bar', 'Inter-Bold', 34, (20, 20, 20)); F.d.line((c + 18, c + 10, c - 92, c - 40), fill=(180, 26, 20), width=8); F.d.ellipse((c - 14, c - 14, c + 14, c + 14), fill=(20, 20, 20)); t.C[i] = rgb(238, 236, 226); t.stampa(i, F.im); t.R[i] = .16; pittura_tubi(t, .5)
    return L, dipingi


@arredo('tubi_curva', suono='metallo', muro=True, suolo=False, ao_max=.15, solidi=[], note="Curva: arriva da x = -1 come i moduli dritti e scende lungo il muro fino a 1,60 m sotto l'origine (a pavimento, se l'origine sta a 1,60)." + NT.split(' I moduli')[0])
def tubi_curva():
    L = []; X = (.12, -.02, -.12, -.19, -.28)
    for k, (y, z, r, m) in enumerate(LINEE): R = r * 2.2; L += tubo(raccorda([(-1, y, z), (X[k], y, z), (X[k], y, -1.60)], max(R, .05), 6), r, 18 if r > .05 else 12, mat=m, zona=f'linea{k}', tappi=False, taglio=3) + (muovi(tornio([(r, -.60), (r + .0022, -.60), (r + .0022, -.582), (r, -.582)], 18, mat='acciaio', zona='reggetta', liscio=20), X[k], y, 0) if k == 0 else [])
    b = scatola(.60, .021, .041, (-.08, -.0105, -.92), .002, 'zinco', .8, senza='r', zona='binario')
    for k, (y, z, r, m) in enumerate(LINEE): b += muovi(tornio([(r + .0005, -.011), (r + .003, -.011), (r + .003, .011), (r + .0005, .011)], 16, mat='zinco', zona='collare', liscio=20), X[k], y, -.90) + cilindro(r + .022, .006, (X[k], y, -1.60), 18, .001, mat='acciaio', zona='rosetta')
    return L + b + staffa(-.65), lambda t: pittura_tubi(t, .62)


@arredo('condotto_aria', suono='metallo', muro=False, suolo=False, ao_max=.2, solidi=[[-1, -.25, 0, 1, .25, .32]], note="Condotto dell'aria lungo 2 m, sezione 0,50 x 0,30: si appende al soffitto (origine al centro della faccia di sotto; i tiranti salgono di 0,60 m). Combacia a x = -1 e +1; ha una griglia di sotto.")
def condotto_aria():
    L = []; w, h = .50, .30
    for x in (-.5, .5): L += scatola(1.0, w, h, (x, 0, .01), .001, 'zinco', .8, senza='sd', zona='lamiera', caso=int(x > 0))
    for x in (-.985, 0, .985): L += muovi(gira(gira(estruso(rettangolo(w + .06, h + .06, .003, 1), .018, fori=[rettangolo(w - .01, h - .01)], r=.002, mat='zinco', zona='flangia'), 90, 'x'), 90, 'z'), x - .009, 0, .01 + h / 2)
    for x in (-.60, .60): L += scatola(.041, w + .16, .021, (x, 0, -.012), .002, 'zinco', .7) + [q for s in (-1, 1) for q in tondo((x, s * (w / 2 + .05), -.02), (x, s * (w / 2 + .05), .60), .005, 6, mat='acciaio', tappi=False) + bulloni([(x, s * (w / 2 + .05), .009)], .010, .008, 'z')]
    L += scatola(.44, .24, .014, (.25, 0, -.006), .003, 'griglia', 1.4, senza='a', zona='griglia') + lastra(w, h, (-.985, 0, .01 + h / 2), 'buio', .3, verso='s') + lastra(w, h, (.985, 0, .01 + h / 2), 'buio', .3, verso='d')

    def dipingi(t):
        t.zincato(t.dove('zinco'), .46, c=(186, 189, 191)); t.metallo(t.dove('acciaio')); i = t.dove('buio'); t.C[i] = rgb(14, 14, 15); t.R[i] = .95; i = t.dove(zona='lamiera'); u = np.abs(t.U[i]); q = u[:, 0] / .5 - u[:, 1] / np.where(np.abs(t.N[i][:, 2]) > .5, .25, .15); t.H[i] -= (1 - np.abs(q)).clip(.95, 1) * .02   # nervatura a croce delle lamiere
        t.vernice(t.dove('griglia'), rgb(206, 206, 200), .45, .3); i = t.dove(zona='griglia'); f = i[t.N[i][:, 2] < -.7]; v = t.U[f]; q = (t.rett(f, 0, 0, .40, .20) > 0) & (np.abs((v[:, 1] / .016) % 1 - .5) < .30); t.C[f] *= np.where(q, .07, 1)[:, None]; t.oc[f] *= np.where(q, .25, 1); t.H[f] -= q * .002; t.sporco(forza=.6, basso=0); t.polvere(forza=1.1); g = t.dove(zona='griglia'); t.velo(g, salto(t.rum(g, 12, 4, 7), .45, .7) * .5, rgb(70, 62, 52), .9)
    return L, dipingi
