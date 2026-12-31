"""Atrio e sala d'attesa: file di sedie, banco dell'accettazione, telefono, radio, cassetta delle offerte, giornali."""
import math
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio, croce
from pittura import rgb, salto, misto


# ---------------------------------------------------------------- fila di quattro sedie
@arredo('sedie_attesa', suono='metallo', ao_max=.3, solidi=[[-1.14, -.30, 0, 1.14, .30, .46], [-1.14, .12, .46, 1.14, .32, .84]], note='Quattro posti su una trave, 2,30 m; si siede guardando verso +z.')
def sedie_attesa():
    L = tubo([(-1.17, .04, .335), (1.17, .04, .335)], .030, 4, mat='nero', zona='trave', taglio=3, su=(0, 1, 1)); p = .57
    # seduta e schienale di lamiera curva e forata, tutta d'un pezzo
    prof = raccorda([(0, -.275, .405), (0, -.262, .438), (0, -.16, .440), (0, .125, .418), (0, .205, .60), (0, .285, .825), (0, .305, .838)], [.02, .10, .10, .30, .02], 3)[:, 1:]; u = np.array([-1, -.94, -.6, 0, .6, .94, 1.]); w = .262; d = np.gradient(prof, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([-d[:, 1], d[:, 0]], 1); s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    cunetta = .014 * (1 - u ** 2)[None] * np.clip(np.minimum(s_, s_[-1] - s_) / .10, 0, 1)[:, None] - .010 * (np.abs(u) > .97)[None]; X = np.tile(u * w, (len(prof), 1)); Y = prof[:, None, 0] - nn[:, None, 0] * cunetta; Zz = prof[:, None, 1] - nn[:, None, 1] * cunetta; G = np.stack([X, Y, Zz], -1); U = np.stack(np.broadcast_arrays(u[None] * w, s_[:, None]), -1)
    g = superficie(G, U=U, mat='forata', peso=1.25, zona='guscio'); r = [replace(q, P=q.P - q.N * .0018, N=-q.N, T=q.T[:, ::-1], U=q.U * [-1, 1], peso=.6, zona='guscio_retro') for q in g]; g = [replace(q, copia=('guscio', i)) for i, q in enumerate(g + r)]
    for k in range(4):
        x = (k - 1.5) * p; L += muovi(g, x, 0, 0) + scatola(.14, .16, .010, (x, .02, .372), .002, 'nero', .8) + scatola(.028, .20, .024, (x - .08, .02, .378), .003, 'nero', .8) + scatola(.028, .20, .024, (x + .08, .02, .378), .003, 'nero', .8)
        for q in (-1, 1): L += tubo(raccorda([(x + q * .264, .125, .43), (x + q * .264, .20, .61), (x + q * .264, .277, .82)], .3, 3), .008, 6, mat='cromo', zona='bordo', stesse=True)
    # braccioli cromati ad anello, saldati alla trave, e gambe
    for k in range(5): x = (k - 2) * p; L += tubo(raccorda([(x, .06, .335), (x, .145, .640), (x, -.215, .640), (x, -.190, .372), (x, .03, .335)], [.05, .05, .06], 5), .0125, 8, mat='cromo', zona='bracciolo', piatto=.7) + scatola(.044, .27, .020, (x, -.045, .643), .008, 'nero', 1.1, zona='poggia')
    for x in (-.855, .855):
        L += tubo(raccorda([(x, -.265, .030), (x, -.02, .075), (x, .04, .335)], .05, 4), .021, 10, mat='cromo', piatto=.75, zona='gamba') + tubo(raccorda([(x, .285, .030), (x, .09, .075), (x, .04, .335)], .05, 4), .021, 10, mat='cromo', piatto=.75, zona='gamba')
        for y in (-.262, .282): L += cilindro(.026, .022, (x, y, 0), 12, .003, mat='nero')

    def dipingi(t):
        i = t.dove('forata'); t.metallo(i, (176, 178, 180), .36, righe=.35, lungo='v'); u = t.U[i]; a, b = np.abs(u[:, 0]), u[:, 1]; c = b / .0125; riga = np.floor(c); q = np.hypot(((u[:, 0] / .0125 + .5 * (riga % 2)) % 1 - .5), c % 1 - .5) * .0125; dentro = (a < .215) & (((b > .075) & (b < .30)) | ((b > .43) & (b < .72))); m = salto(.0034 - q, -.0005, .0005) * dentro; t.C[i] = misto(t.C[i], rgb(12, 12, 13), m); t.M[i] *= 1 - m; t.R[i] += m * .4; t.oc[i] *= 1 - .8 * m; t.H[i] -= m * .0014
        t.metallo(t.dove('cromo'), (206, 206, 205), .20, graffi=.6); t.plastica(t.dove('nero'), rgb(26, 27, 29), .5); t.sporco(forza=.5, basso=.05); t.polvere(forza=.5); t.ditate(t.dove(('cromo', 'forata')), .6, .3); g = i[(t.N[i][:, 2] > .5)]; t.velo(g, salto(t.rum(g, 9, 4, 9), .64, .78) * .28, rgb(92, 82, 70), .7, .4)
    return L, dipingi


# ---------------------------------------------------------------- banco dell'accettazione ad angolo
@arredo('banco_accettazione', lato=2048, suono='legno', ao_max=.3, senza_ombra=('vetro',), qualita=88, solidi=[[-2.0, -.55, 0, 2.0, .15, .78], [-2.0, -.55, .78, 2.0, -.25, 1.10], [1.30, .15, 0, 2.0, 1.85, .78], [1.70, .15, .78, 2.0, 1.85, 1.10], [-1.98, -.44, 1.10, 1.9, -.40, 1.92], [1.86, -.40, 1.10, 1.90, 1.80, 1.92]],
        punti=dict(schermo_1=(-1.15, .02, .752), schermo_2=(.62, .02, .752), schermo_3=(1.62, .95, .752), telefono=(-.45, -.02, .752), insegna=(0, -.50, 2.10)),
        note="Banco a L: braccio lungo 4,00 m sul fronte (+z), braccio corto di 1,70 m che torna indietro a destra di chi guarda; piano di lavoro a 0,75 m, ripiano del pubblico a 1,10, vetri fino a 1,92, insegna luminosa sopra. Chi lavora sta dietro. punti.schermo_1..3 e telefono: dove appoggiare computer e telefono (girati di 180 gradi, il 3 di 90).")
def banco_accettazione():
    L = []; F = -.55
    # fronte: pannelli di laminato con giunti (tre disegni che si ripetono), zoccolo rientrato, fascia colorata
    n = 5; w = 4.0 / n; pannello = lambda k: [replace(q, copia=('pannello', k % 3, i)) for i, q in enumerate(scatola(w - .004, .022, .93, (0, .011, .115), .0015, 'legno', 1.3, senza='rb', zona='pannello', caso=k % 3))]
    for k in range(n): L += muovi(pannello(k), -2.0 + w * (k + .5), F) + scatola(w - .004, .010, .040, (-2.0 + w * (k + .5), F - .003, .835), .002, 'alluminio', .8, senza='r', zona='fascia', caso=k)
    L += scatola(3.94, .04, .11, (0, F + .06, 0), .002, 'zoccolo', .5, senza='rb') + scatola(.04, 2.28, .11, (1.95, F + 1.20, 0), .002, 'zoccolo', .5, senza='rb')
    for k in range(3): L += muovi(gira(pannello(k + 1), 90), 2.0, F + .40 + k * .80)
    L += scatola(.70, .022, 1.045, (1.65, F + 2.389, 0), .002, 'bianco', .55, zona='testata') + scatola(.022, .70, 1.045, (-1.989, F + .35, 0), .002, 'bianco', .6, zona='testata')
    # ripiano del pubblico con testa tonda in curva, e piano di lavoro: ognuno e' in due pezzi, col giunto nell'angolo
    cont = [(-2.03, F - .05), (1.90, F - .05)] + [(1.90 + .13 * math.sin(a), F + .08 - .13 * math.cos(a)) for a in np.linspace(.2, math.pi / 2, 5)] + [(2.03, F + .30), (-2.03, F + .30)]
    for c, h, z, nome, peso in ((cont, .038, 1.045, 'ripiano', 1.2), ([(1.69, F + .30), (2.03, F + .30), (2.03, F + 2.42), (1.69, F + 2.42)], .038, 1.045, 'ripiano', 1.2), ([(-1.978, F + .07), (1.978, F + .07), (1.978, F + .70), (-1.978, F + .70)], .028, .722, 'piano', 1.), ([(1.30, F + .70), (1.978, F + .70), (1.978, F + 2.378), (1.30, F + 2.378)], .028, .722, 'piano', 1.)):
        sopra, sotto, *lati = estruso(c, h, (0, 0, z), .0025, mat=nome, zona=nome, peso=peso, taglio=2.1); L += [sopra, replace(sotto, peso=.2)] + lati
    L += scatola(3.95, .018, .31, (0, F + .09, .745), .001, 'bianco', .45, senza='fb', zona='schiena') + scatola(.018, 2.05, .31, (1.905, F + 1.32, .745), .001, 'bianco', .45, senza='db', zona='schiena')
    # dietro: cassettiere, ripiani, vani per le gambe, passacavi
    for x in (-1.72, .10): L += scatola(.44, .52, .60, (x, F + .43, .11), .002, 'bianco', .5, senza='fb', zona='cassettiera') + [q for j in range(3) for q in scatola(.425, .018, .188, (x, F + .699, .115 + j * .197), .002, 'bianco', 1, senza='f', zona='cassetto', caso=j) + muovi(gira(maniglia_arco(0, 0, 0, .13, .022, .0045, n=6), 180), x, F + .708, .23 + j * .197)]
    L += scatola(.50, .44, .60, (1.68, F + 1.85, .11), .002, 'bianco', .45, zona='cassettiera'); L += scatola(3.94, .012, .60, (0, F + .05, .12), .001, 'bianco', .2, senza='fb', zona='interno')
    for x in (-.80, .95): L += scatola(.022, .58, .61, (x, F + .40, .11), .001, 'bianco', .4, senza='b')
    for x, y in ((-1.15, .02), (.62, .02)): L += cilindro(.032, .004, (x + .30, y + .03, .750), 16, .001, mat='nero', senza='b')
    # vetri con montanti d'alluminio, feritoia passacarte e fori per parlare
    zv, hv = 1.083, .84; M = (-1.98, -1.20, -.40, .40, 1.20, 1.90); yv = F + .11
    for x in M: L += scatola(.030, .030, hv, (x, yv, zv), .003, 'alluminio', .9, zona='montante')
    for y in (.62, 1.22, 1.82): L += scatola(.030, .030, hv, (1.90, F + y, zv), .003, 'alluminio', .9, zona='montante')
    L += scatola(3.91, .034, .030, (-.04, yv, zv + hv), .003, 'alluminio', .7, zona='corrente') + scatola(.034, 1.74, .030, (1.90, F + .97, zv + hv), .003, 'alluminio', .7, zona='corrente')
    for k in range(5): a, b = M[k], M[k + 1]; L += lastra(b - a - .026, hv - .13, ((a + b) / 2, yv, zv + .13 + (hv - .13) / 2), 'vetro', .55, f'vetro_{k}', caso=k) + scatola(b - a - .03, .008, .012, ((a + b) / 2, yv, zv + .122), .001, 'alluminio', .8)
    for y0, y1 in ((.125, .605), (.635, 1.205), (1.235, 1.805)): L += lastra(y1 - y0, hv - .01, (1.90, F + (y0 + y1) / 2, zv + hv / 2), 'vetro', .5, 'vetro_lato', 'd')
    # insegna luminosa appesa al corrente, numeri degli sportelli
    L += scatola(2.60, .07, .24, (0, yv, zv + hv + .06), .006, 'insegna', 1.05, zona='insegna') + [q for x in (-.9, .9) for q in scatola(.03, .03, .035, (x, yv, zv + hv + .028), .002, 'alluminio')]
    for k, x in enumerate((-.80, .80)): L += scatola(.13, .012, .13, (x, yv - .012, zv + hv - .155), .003, 'numero', 1.4, zona=f'numero{k}')
    # cose sul ripiano: disinfettante, moduli, avvisi attaccati al vetro
    L += tornio([(0, 0), (.030, 0), (.034, .006), (.034, .11), (.028, .125), (.012, .13), (.012, .150)], 16, (1.42, F + .20, 1.084), 'gel', zona='gel', liscio=50, peso=1.3) + scatola(.018, .050, .012, (1.42, F + .185, 1.234), .003, 'bianco', 1) + cilindro(.006, .02, (1.42, F + .20, 1.226), 8, .001, mat='bianco')
    for k in range(6): L += muovi(gira(lastra(.148, .21, (0, 0, .0006 * (k + 1)), 'moduli', 1.4 if k == 5 else .2, 'modulo' if k == 5 else 'mucchio', 'a'), k * 1.7 - 4), -.98, F + .175, 1.0835)
    L += lastra(.21, .297, (.10, yv - .0045, zv + .47), 'avviso', 1.7, 'avviso') + lastra(.21, .148, (-1.58, yv - .0045, zv + .52), 'avviso', 1.7, 'orari')

    def dipingi(t):
        i = t.dove('legno'); t.da_foto(i, 'Wood090A', .9, 1, tinta=(146, 121, 92), ruv=.42, rilievo=.25); a = t.rum(i, 4, 4, 3); t.R[i] += (a - .5) * .14 + t.foto(i, 'Fingerprints005', 'Opacity', .5)[:, 0] * .16; t.C[i] *= (.88 + .24 * a)[:, None]; s = np.exp(-t.sp[i] / .004) * salto(t.rum(i, 40, 3, 5), .5, .68); t.velo(i, s, rgb(196, 176, 142), .8); g = np.exp(-(t.P[i][:, 2] - .115) / .10) * salto(t.rum(i, 22, 3, 6, (1, 1, 3)), .5, .66); t.velo(i, g * .22, rgb(70, 62, 52), .7)
        i = t.dove(('bianco',)); t.plastica(i, rgb(206, 208, 204), .42, grana=.2, macchie=.04); i = t.dove(('ripiano', 'piano')); t.plastica(i, rgb(214, 214, 208), .34, grana=.15, macchie=.04, graffi=.9); f = i[t.N[i][:, 2] > .8]; t.velo(f, salto(t.foto(f, 'SurfaceImperfections004', 'Opacity', .8)[:, 0], .35, .8) * .35, rgb(150, 124, 92), .5); e = t.dove(zona=('ripiano_lato', 'piano_lato')); t.plastica(e, rgb(36, 84, 116), .45); P = t.P[e]; g = e[((np.abs(P[:, 1] + .25) < .004) & (P[:, 0] > 1.691) & (P[:, 2] > 1)) | ((np.abs(P[:, 1] - .15) < .004) & (P[:, 0] > 1.301) & (P[:, 2] < 1))]; t.C[g] = rgb(96, 90, 80)
        t.metallo(t.dove('alluminio'), (184, 186, 188), .36, righe=.6); t.metallo(t.dove('cromo')); t.plastica(t.dove('nero'), rgb(28, 29, 31), .5); t.plastica(t.dove('zoccolo'), rgb(40, 42, 45), .5); i = t.dove('gel'); t.C[i] = rgb(196, 220, 226); t.R[i] = .2; F_ = Foglio(900, 480); [F_.r(x - 150, 60, x + 150, 400, (0, 120, 150)) or F_.t(x, 180, 'GEL MANI', 'Inter-Black', 56, (255, 255, 255)) or F_.t(x, 260, 'igienizzante', 'Inter-Medium', 38, (255, 255, 255)) for x in (225, 675)]; e = i[np.abs(t.N[i][:, 2]) < .4]; u = t.U[e]; t.stampa(e, F_.im, float(u[:, 0].min() + u[:, 0].max()) / 2, .062, .2136, .105)
        # insegna
        i = t.dove(zona='insegna'); F_ = Foglio(2600, 240, (20, 92, 140)); F_.incolla(croce(170), 70, 35); F_.t(1360, 122, 'ACCETTAZIONE', 'Inter-Black', 176, (255, 255, 255), largo=1900); F_.r(0, 224, 2600, 240, (232, 170, 40)); t.C[i] = rgb(196, 198, 196); t.R[i] = .35; f = i[t.N[i][:, 1] < -.7]; t.stampa(f, F_.im); x = t.U[f][:, 0]; k = .55 + .30 * np.abs(np.cos(x / 1.3 * math.pi * 1.5)) ** .5; k *= 1 - .66 * salto(x + .10 * (t.rum(f, 5, 2) - .5), .58, .90); t.luce(f, np.clip(t.C[f] * k[:, None], 0, 1)); t.C[f] *= .45
        for k in range(2): i = t.dove(zona=f'numero{k}'); t.C[i] = rgb(20, 92, 140); t.R[i] = .35; f = i[t.N[i][:, 1] < -.7]; t.stampa(f, Foglio(260, 260, (20, 92, 140)).t(130, 134, str(k + 1), 'Inter-Black', 200, (255, 255, 255)).im)
        i = t.dove(zona='mucchio'); t.C[i] = rgb(226, 226, 220); t.R[i] = .85; i = t.dove(zona='modulo'); F_ = Foglio(592, 840, (232, 232, 226)); F_.t(40, 54, 'MODULO DI ACCESSO', 'Inter-Black', 34, (20, 60, 100), 'lm'); F_.t(552, 54, 'PS/2', 'Inter-Bold', 26, (20, 60, 100), 'rm')
        for r, s in enumerate(('Cognome e nome', 'Nato/a il', 'Residente in', 'Telefono', 'Motivo dell\'accesso', 'Allergie', 'Terapie in corso', 'Contatto con persone morse?', 'Firma')): y = 116 + r * 78; F_.t(40, y, s, 'Inter-SemiBold', 20, (40, 40, 44), 'lm'); F_.r(40, y + 42, 552, y + 44, (120, 120, 124))
        t.C[i] = rgb(232, 232, 226); t.stampa(i, F_.im); t.R[i] = .85
        i = t.dove(zona='avviso'); F_ = Foglio(840, 1188, (244, 240, 226)); F_.r(0, 0, 840, 170, (190, 26, 20)); F_.t(420, 88, 'AVVISO', 'Inter-Black', 120, (255, 255, 255)); F_.t(420, 400, 'Chi presenta\nmorsi o febbre alta\nlo dica SUBITO\nall\'operatore', 'Inter-Bold', 74, (24, 24, 26)); F_.t(420, 760, 'Non restare\nin sala d\'attesa', 'Inter-Black', 82, (190, 26, 20)); F_.t(420, 1040, 'Ospedale Civile Santa Elvira', 'Inter-SemiBold', 38, (60, 60, 64)); F_.t(420, 1100, 'Direzione sanitaria', 'Inter-Regular', 34, (60, 60, 64)); t.C[i] = rgb(244, 240, 226); t.stampa(i, F_.im); t.R[i] = .8
        i = t.dove(zona='orari'); F_ = Foglio(840, 592, (244, 244, 240)); F_.t(420, 90, 'ORARIO VISITE', 'Inter-Black', 80, (20, 92, 140)); F_.t(420, 260, '12:30 – 13:30\n18:30 – 19:30', 'Inter-Bold', 84, (24, 24, 26)); F_.d.line((90, 200, 750, 330), fill=(180, 20, 16), width=14); F_.d.line((90, 330, 750, 200), fill=(180, 20, 16), width=14); F_.t(420, 480, 'SOSPESO', 'Shadows', 150, (180, 20, 16)); t.C[i] = rgb(244, 244, 240); t.stampa(i, F_.im); t.R[i] = .8
        # vetri: impronte, fori per parlare
        i = t.dove('vetro'); g = t.foto(i, 'Fingerprints003', 'Opacity', .45)[:, 0]; p = t.foto(i, 'SurfaceImperfections002', 'Opacity', .9)[:, 0]; t.C[i] = rgb(206, 216, 218); t.R[i] = .05 + g * .3 + p * .1; bordo = np.exp(-np.maximum(0, .355 - np.abs(t.U[i][:, 1])) / .02) * .10; t.velatura(i, np.clip(.045 + g * .14 * salto(t.rum(i, 3, 3), .35, .7) + p * .05 + bordo, 0, .5)); j = t.dove(zona=('vetro_1', 'vetro_3')); u = t.U[j]; q = np.minimum.reduce([np.hypot(u[:, 0] - .018 * a, u[:, 1] + .06 - .018 * b) for a in range(-3, 4) for b in range(-3, 4) if a * a + b * b < 11]); m = salto(.0052 - q, -.0006, .0006); t.C[j] = misto(t.C[j], rgb(150, 156, 158), m); t.T[j] = np.maximum(t.T[j], np.exp(-np.abs(q - .0052) / .0009) * .75)
        z = t.dove(('legno', 'bianco', 'ripiano', 'piano', 'alluminio', 'zoccolo', 'insegna', 'nero', 'numero')); t.sporco(z, .5, basso=.10); t.polvere(z, .6); t.ditate(t.dove(('ripiano', 'piano', 'alluminio')), .7, .4)
    return L, dipingi


# ---------------------------------------------------------------- radio portatile
@arredo('radio', lato=512, ss=3, suono='plastica', mobile=True, solidi=[], note='Radio da tavolo a pile, 0,30 x 0,08 x 0,19 m.')
def radio():
    W, D, H = .300, .078, .185; L = morbida(W, D, H, .012, (0, 0, .004), 3, 1, mat='rosso', pesi=dict(f=1.5, r=.8, b=.5), zona='corpo') + scatola(W - .02, .004, H - .022, (0, -D / 2 - .001, .015), .003, 'nero', 1.6, senza='r', zona='fronte')
    L += davanti(tornio([(.050, 0), (.052, .004), (.049, .006), (.046, .002), (.030, .0045), (0, .006)], 28, mat='griglia', zona='altoparlante', liscio=50, peso=1.5), -.082, -D / 2 - .003, .088) + scatola(.128, .003, .046, (.066, -D / 2 - .003, .116), .002, 'scala', 2, senza='r', zona='scala')
    for x, r in ((.028, .013), (.122, .0165)): L += davanti(tornio([(r, 0), (r, .013), (r * .86, .0155), (0, .0155)], 20, mat='cromo', zona='manopola', liscio=30, peso=1.4), x, -D / 2 - .003, .056)
    for k in range(4): L += scatola(.013, .006, .008, (.052 + k * .0155, -D / 2 - .004, .052), .0015, 'cromo', 1.4, senza='r')
    L += tubo(raccorda([(-.135, 0, H - .012), (-.135, .0, H + .040), (.135, 0, H + .040), (.135, 0, H - .012)], .014, 3), .0062, 8, mat='nero', piatto=.7, zona='manico'); a = np.array([.128, D / 2 - .010, H + .002]); b = a + np.array([.12, .03, .36]); L += tubo([a, a + (b - a) * .4], .0030, 6, mat='cromo') + tubo([a + (b - a) * .4, a + (b - a) * .75], .0022, 5, mat='cromo') + tubo([a + (b - a) * .75, b], .0015, 5, mat='cromo') + cilindro(.0035, .006, tuple(b - [0, 0, .003]), 8, .001, mat='cromo') + cilindro(.006, .008, (a[0], a[1], H), 10, .001, mat='nero')
    for x in (-.11, .11): L += scatola(.04, D - .012, .005, (x, 0, 0), .001, 'nero', .6, senza='a')

    def dipingi(t):
        t.plastica(t.dove('rosso'), rgb(150, 34, 28), .36, macchie=.05, graffi=.8, lucida_usura=.7); t.plastica(t.dove('nero'), rgb(26, 27, 29), .45); t.metallo(t.dove('cromo'), (200, 200, 198), .26); i = t.dove('griglia'); t.plastica(i, rgb(34, 35, 37), .5); r = np.hypot(t.U[i][:, 0], t.U[i][:, 1]); c = t.U[i] / .0038; q = np.hypot(c[:, 0] % 1 - .5, c[:, 1] % 1 - .5); m = (q < .32) & (r < .047); t.C[i] *= np.where(m, .2, 1)[:, None]; t.H[i] -= m * .0006
        i = t.dove('scala'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(1024, 368, (240, 232, 200)); F.t(40, 70, 'FM', 'Inter-Bold', 48, (150, 34, 28), 'lm'); F.t(40, 290, 'OM', 'Inter-Bold', 48, (30, 60, 110), 'lm'); F.r(150, 184, 980, 190, (30, 30, 32))
        for k, (a, b) in enumerate(((88, 530), (92, 700), (96, 900), (100, 1100), (104, 1300), (108, 1600))): x = 190 + k * 148; F.t(x, 70, str(a), 'Inter-SemiBold', 46, (30, 30, 32)); F.r(x - 3, 116, x + 3, 184, (30, 30, 32)); F.r(x - 3, 190, x + 3, 240, (30, 30, 32)); F.t(x, 290, str(b), 'Inter-SemiBold', 40, (30, 30, 32))
        F.r(596, 96, 606, 316, (210, 30, 24)); t.C[i] = rgb(30, 30, 32); t.R[i] = .2; t.stampa(f, F.im); t.luce(f, np.clip(t.C[f] * .62, 0, 1)); t.C[f] *= .5
        i = t.dove(zona='fronte'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(1120, 652); F.t(672, 610, 'VOLUME', 'Inter-SemiBold', 26, (206, 206, 200)); F.t(1036, 610, 'SINTONIA', 'Inter-SemiBold', 26, (206, 206, 200)); F.t(824, 330, 'Melodia 3', 'Pacifico', 78, (226, 200, 130)); t.stampa(f, F.im)
        # dietro: feritoie, sportello delle pile e targhetta
        r = t.dove(zona='corpo'); r = r[t.N[r][:, 1] > .7]; q = np.c_[-t.P[r][:, 0], t.P[r][:, 2]]; F = Foglio(1200, 740); F.r(300, 390, 800, 650, None, (52, 10, 9), 12, tondo=26); F.r(500, 374, 600, 410, (52, 10, 9), tondo=10)
        for k in range(16): F.r(140 + k * 60, 100, 168 + k * 60, 270, (22, 6, 5), tondo=13)
        t.stampa(r, F.im, 0, .0965, .30, .185, su=q, alto=-.0012, ruv=.7); F = Foglio(1200, 740); F.t(550, 490, '4 PILE DA 1,5 V', 'Inter-Bold', 50, (232, 206, 200)); F.t(550, 566, '+  -   +  -', 'Inter-Bold', 50, (232, 206, 200))
        F.r(860, 430, 1130, 610, (198, 198, 192), tondo=8); F.t(995, 474, 'Melodia 3', 'Inter-Bold', 42, (30, 30, 32)); F.t(995, 528, 'Radiotecnica Valsera', 'Inter-Medium', 24, (30, 30, 32)); F.t(995, 570, 'Matr. 20817', 'Inter-Medium', 24, (30, 30, 32)); t.stampa(r, F.im, 0, .0965, .30, .185, su=q, usura=.2)
        t.sporco(forza=.5, basso=.02); t.polvere(forza=.7); t.ditate(forza=.4)
    return L, dipingi


# ---------------------------------------------------------------- cassetta delle offerte
@arredo('cassetta', lato=512, ss=3, suono='metallo', muro=True, suolo=False, solidi=[[-.13, -.13, -.17, .13, 0, .17]], ao_max=.12, note='Cassetta delle offerte da parete: origine al centro del retro (col centro a 1,30 m).')
def cassetta():
    W, D, H = .25, .11, .32; L = scatola(W, D, H, (0, -D / 2, -H / 2), .004, 'verde', 1, senza='r', pesi=dict(f=1.6), zona='corpo') + muovi(gira(scatola(W + .012, D + .03, .006, (0, -D / 2 - .012, 0), .002, 'verde', 1, zona='tetto'), 9, 'x'), 0, 0, H / 2 + .012) + scatola(.115, .010, .020, (0, -D - .003, .090), .003, 'cromo', 1.5, senza='r', zona='bocchetta') + lastra(.088, .0045, (0, -D - .0084, .100), 'buio', 1, 'fessura') + serratura(0, -D, -.125, .011)
    L += tubo(raccorda([(-.011, -D - .004, -.150), (-.011, -D - .012, -.140), (.011, -D - .012, -.140), (.011, -D - .004, -.150)], .005, 2), .0022, 6, mat='cromo')

    def dipingi(t):
        t.vernice(t.dove('verde'), rgb(24, 74, 58), .40, .75, ruggine=.6, sotto=(136, 134, 128)); t.metallo(t.dove('cromo'), (200, 198, 190), .3); i = t.dove(('buio', 'nero')); t.C[i] = rgb(6, 6, 7); t.R[i] = .9; i = t.dove(zona='corpo'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(1000, 1280); F.r(110, 470, 890, 990, (240, 236, 222), tondo=18); F.t(500, 590, 'OFFERTE', 'Playfair', 150, (24, 74, 58), peso=800); F.r(230, 690, 770, 696, (24, 74, 58)); F.t(500, 790, 'per i bambini\ndel reparto di pediatria', 'Inter-SemiBold', 54, (40, 44, 44)); F.t(500, 928, 'Associazione Luce di Notte', 'Inter-Medium', 38, (40, 44, 44)); t.stampa(f, F.im, 0, 0, W, H, usura=.25, ruv=.5); t.sporco(forza=.55, basso=0); t.polvere(forza=.8); t.colature(t.dove('verde'), .3); t.ditate(forza=.4)
    return L, dipingi
