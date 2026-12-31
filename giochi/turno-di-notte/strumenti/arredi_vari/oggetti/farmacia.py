"""Farmacia: scaffale pieno di medicinali, scaffale svuotato e mucchio di scatole a terra. Un atlante solo per tutti e tre."""
import json, math, os, random
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio
from pittura import rgb, salto
import stampati as st

LX, LY, HZ = 1.00, .42, 1.98                         # scaffale
RIPIANI = (.09, .44, .79, 1.13, 1.45, 1.76)
FORMATI = [(.115, .055, .022), (.120, .062, .030), (.105, .050, .048), (.095, .045, .055), (.140, .075, .035), (.085, .060, .050), (.150, .060, .045), (.110, .080, .028)]  # larga, alta, profonda (scatola sdraiata col fronte in vista)
FL = [(.026, .085), (.030, .105), (.021, .068), (.034, .125)]                    # flaconi: raggio, altezza


def scatola_farmaco(k, senza=''):
    """Scatola k (0..21), stesa: fronte in alto, lato lungo stampato davanti."""
    w, h, d = FORMATI[k % len(FORMATI)]
    return [replace(q, copia=('farmaco', k, q.zona[-1])) for q in scatola(w, h, d, (0, 0, 0), 0, 'cartone', 1.5, senza=senza, pesi=dict(a=1.35, b=1.35, s=1.1, d=1.1), zone={f: f'farm{k:02d}{g}' for f, g in zip('frsdab', 'ffssaa')})]


def in_piedi(k, senza=''):
    """La stessa scatola in piedi sul lato lungo, col fronte verso chi guarda."""
    w, h, d = FORMATI[k % len(FORMATI)]; return muovi(gira(scatola_farmaco(k, senza), 90, 'x'), 0, 0, h / 2)


def flacone_3d(k):
    r, h = FL[k % 4]; L = tornio([(0, 0), (r - .002, 0), (r, .002), (r, h * .74), (r * .92, h * .80), (r * .55, h * .86), (r * .55, h * .87)], 14, mat='flacone', zona=f'flac{k}', liscio=60, peso=1.3) + tornio([(r * .64, h * .87), (r * .64, h * .985), (r * .58, h), (0, h)], 14, mat='tappo', zona=f'tapf{k}', liscio=30, peso=1.)
    return [replace(q, copia=('flac', k, i)) for i, q in enumerate(L)]


def telaio():
    """Montanti forati, ripiani piegati, fianchi e fondo di lamiera, zoccolo."""
    L = []; m = estruso([(0, 0), (.034, 0), (.034, .002), (.002, .002), (.002, .034), (0, .034)], HZ, r=0, mat='telaio', senza='b', zona='montante', peso=.75, taglio=.2)
    for sx in (0, 1):
        for sy in (0, 1): q = specchia(m, 'x', stessa=True) if sx else m; q = specchia(q, 'y', stessa=True) if sy else q; L += [replace(p, copia=('mont', i)) for i, p in enumerate(muovi(q, (LX / 2 if sx else -LX / 2), (LY / 2 if sy else -LY / 2), 0))]
    for z in RIPIANI + (HZ - .035,): L += [replace(p, copia=('rip', i)) for i, p in enumerate(scatola(LX - .008, LY - .006, .030, (0, 0, z - .030), .0018, 'telaio', .62, pesi=dict(b=.2, r=.25, f=.95), zona='ripiano'))]
    for k, (via, peso) in enumerate((('rsdab', .42), ('fsdab', .16))): L += con(scatola(LX - .01, .0015, HZ - .06, (0, LY / 2 - .003, .04), 0, 'telaio', peso, senza=via, zona='fondo'), copia=('fondo', k))
    f = [replace(p, copia=('fia', i)) for i, p in enumerate(scatola(.0015, LY - .02, HZ - .06, (-LX / 2 + .001, 0, .04), 0, 'telaio', .42, senza='frab', zona='fianco'))]; L += f + specchia(f, 'x', stessa=True)
    return L


def cartellino(x, z, k): return [replace(p, copia=('cart', k)) for p in lastra(.075, .024, (x, -LY / 2 + .0012, z - .0155), 'cartellino', 2., f'cart{k}')]


def riempi(ripiani, seme=1, pieno=1.):
    """Mette sui ripiani pile e file di scatole, con qualche buco e qualche scatola storta. Le facce che non si vedono mancano."""
    R = random.Random(seme); L = []; k = R.randrange(22)
    for n, z in enumerate(ripiani):
        alto = (RIPIANI + (HZ - .035,))[RIPIANI.index(z) + 1] - .030 - z - .015; x = -LX / 2 + .042; g = 0
        while x < LX / 2 - .09:
            k = (k + R.choice((1, 3, 5, 7))) % 22; w, h, d = FORMATI[k % len(FORMATI)]; tipo = R.random(); g += 1
            if x + w > LX / 2 - .035: break
            if R.random() > pieno: x += R.uniform(.06, .16); continue
            if tipo < .46:      # pila di scatole stese, testata in vista
                righe = max(2, int(alto / d * R.uniform(.6, 1)))
                for q in range(righe): L += muovi(gira(scatola_farmaco(k, 'rb'), R.uniform(-2.2, 2.2)), x + w / 2, -LY / 2 + .024 + h / 2 + R.uniform(0, .008), z + q * d + .0003)
                if h < .07: L += [p for q in range(righe - R.randint(0, 2)) for p in muovi(scatola_farmaco(k, 'frb'), x + w / 2 + R.uniform(-.003, .003), -LY / 2 + .030 + h * 1.5 + .01, z + q * d + .0003)] if R.random() < .3 else []
                x += w + R.uniform(.005, .014)
            elif tipo < .82 and h < alto:    # fila di scatole in piedi, fronte in vista
                for j in range(R.randint(2, 4)): L += muovi(gira(in_piedi(k, 'bf' if j == 0 else 'bfsd'), R.uniform(-3, 3)), x + w / 2, -LY / 2 + .022 + d / 2 + j * (d + .002), z + .0003)
                for q in range(1, min(R.randint(1, 4), int(alto / h))): L += muovi(gira(in_piedi(k, 'b'), R.uniform(-4, 4)), x + w / 2, -LY / 2 + .024 + d / 2, z + q * (h + .0004) + .0004)
                x += w + R.uniform(.005, .014)
            else:               # flaconi
                f = R.randrange(4); r = FL[f][0]
                for c in range(R.randint(2, 4)):
                    if x + r > LX / 2 - .05: break
                    for j in range(2): L += muovi(gira(flacone_3d(f), 180 + R.uniform(-30, 30)), x + r, -LY / 2 + .026 + r + j * (2 * r + .003), z + .0003)
                    x += 2 * r + .004
                x += .008
        for q, X in enumerate((-.36, -.12, .13, .37)): L += cartellino(X + R.uniform(-.02, .02), z, (n * 4 + q) % 8)
    return L


def dipingi(t):
    i = t.dove('telaio'); t.vernice(i, rgb(196, 200, 198), .42, .45, sotto=(126, 124, 120), ruggine=.35, macchie=.06); j = t.dove(zona='montante*'); z = t.P[j][:, 2]; u = t.U[j]
    q = (np.abs((z / .05) % 1 - .5) < .16) & (np.minimum(np.abs(np.abs(t.P[j][:, 0]) - LX / 2 + .017), np.abs(np.abs(t.P[j][:, 1]) - LY / 2 + .017)) < .0045); t.C[j] *= np.where(q, .12, 1)[:, None]; t.oc[j] *= np.where(q, .3, 1); t.H[j] -= q * .0012
    e = t.dove(zona='ripiano'); u = t.U[e]; f = t.N[e][:, 2] > .8; g = salto(t.rum(e, 4, 4, 5), .35, .75) * f; t.velo(e, g * .30, rgb(120, 112, 98), .75)
    for k in range(22):
        w, h, d = FORMATI[k % len(FORMATI)]; n = 700 / w
        for f, (a, b), v in (('a', (w, h), 'fronte'), ('f', (w, d), 'sopra'), ('s', (h, d), 'sopra')):
            i = t.dove(zona=f'farm{k:02d}{f}'); t.C[i] = rgb(st.FARMACI[k][5]); t.stampa(i, st.farmaco(k, int(a * n), int(b * n), v), 0, 0, a, b); t.R[i] = .38 + .15 * t.rum(i, 30, 3, k); s = np.exp(-t.sp[i] / .0016) * salto(t.rum(i, 90, 3, k + 1), .4, .65); t.velo(i, s * .6, rgb(214, 206, 190), .85); t.H[i] += (t.rum_uv(i, 50, 50, 3, k) - .5) * 2.5e-4
        i = t.dove(zona=f'farm{k:02d}s'); t.solco(i, t.U[i][:, 1], .0008, .0004, .5)
    for k in range(4):
        i = t.dove(zona=f'flac{k}'); r, h = FL[k]; scuro = k in (0, 3); t.C[i] = rgb((92, 48, 18) if scuro else (232, 232, 226)); t.R[i] = .14 if scuro else .4; t.velo(i, salto(t.U[i][:, 1], h * .72, h * .74) * (0 if scuro else .25), rgb(200, 204, 206)); q = i[(t.N[i][:, 2] < .4) & (t.P[i][:, 2] - t.P[i][:, 2].min() < h * .76)]; u = t.U[q][:, 0]
        if len(q): t.stampa(q, st.flacone(k), float(u.min() + u.max()) / 2, h * .40, 2 * math.pi * r, h * .52, ruv=.45)
        i = t.dove(zona=f'tapf{k}'); t.plastica(i, rgb((236, 236, 232) if k != 1 else (30, 90, 170)), .42); t.H[i] += np.where(np.abs(t.N[i][:, 2]) < .5, np.sin(np.arctan2(t.P[i][:, 1], t.P[i][:, 0]) * 40) * .0002, 0)
    N = ('ANTIBIOTICI', 'CARDIOLOGIA', 'ANALGESICI', 'GASTRO', 'COLLIRI', 'SEDATIVI', 'VITAMINE', 'POMATE')
    for k in range(8): i = t.dove(zona=f'cart{k}'); F = Foglio(750, 240, (246, 244, 232)); F.r(0, 0, 750, 52, (0, 118, 92)); F.t(375, 26, 'FARMACIA INTERNA', 'Inter-Bold', 34, (255, 255, 255)); F.t(30, 142, N[k], 'Inter-Bold', 88, (24, 26, 30), 'lm', largo=560); F.t(710, 142, f'{chr(65 + k)}{k + 1}', 'Inter-Bold', 80, (0, 118, 92), 'rm'); t.stampa(i, F.im); t.R[i] = .5
    s = t.dove(('telaio', 'cartellino')); t.sporco(s, .55, basso=.10); t.polvere(s, .75); s = t.dove(('cartone', 'flacone', 'tappo')); t.polvere(s, .35)


NOTE = 'Scaffale metallico 1,00 x 0,42 x 1,98 m; davanti verso +z. '
@arredo('scaffale_farmacia', lato=2048, suono='metallo', solidi=[[-.5, -.21, 0, .5, .21, 1.98]], ao_max=.16, qualita=88, senza_ombra=('cartellino', 'cartone', 'flacone', 'tappo'), note=NOTE + 'Piu\' scaffali si affiancano ogni 1,00 m.')
def scaffale_farmacia():
    L = telaio() + riempi(RIPIANI, 11); x = -.42; ci = {p.copia for p in L}   # sopra lo scaffale le facce e i flaconi non ancora in vista: servono agli altri due arredi
    for k in range(22):
        if any(('farmaco', k, f) not in ci for f in 'fsa'): L += muovi(gira(scatola_farmaco(k), 5 * (k % 3 - 1)), x + .06, -.12 + .04 * (k % 3), HZ - .0342); x += .16
    for f in range(4):
        if ('flac', f, 0) not in ci: L += muovi(flacone_3d(f), x + .04, -.10, HZ - .0342); x += .08
    return L, dipingi


@arredo('scaffale_vuoto', suono='metallo', solidi=[[-.5, -.21, 0, .5, .21, 1.98]], atlante='scaffale_farmacia', note=NOTE + "Svaligiato: poche scatole rimaste e cadute. Usa le texture di scaffale_farmacia.")
def scaffale_vuoto():
    L = telaio()
    for z in RIPIANI: L += [c for q, X in enumerate((-.36, .13)) for c in cartellino(X, z, (RIPIANI.index(z) * 4 + q * 2) % 8)]
    for k, z, x, y, a, tipo in ((3, 1.45, -.30, -.04, 24, 's'), (9, 1.45, -.17, .06, -8, 's'), (14, 1.13, .22, -.05, 70, 's'), (14, 1.13, .24, -.06, 62, '2'), (2, .79, -.33, .02, 12, 'p'), (17, .79, .30, .05, -35, 's'), (6, .44, -.10, -.04, 160, 's'), (11, .44, .05, -.09, 84, 's'), (20, .09, .28, 0, -18, 's'), (5, .09, .16, -.08, 40, 's'), (5, .09, .17, -.07, 25, '2'), (12, 1.76, .05, .02, 7, 's')):
        d = FORMATI[k % 8][2]; L += muovi(gira(in_piedi(k) if tipo == 'p' else scatola_farmaco(k), a), x, y, z + .0004 + (d if tipo == '2' else 0))
    for f, z, x, y, a in ((1, .79, -.02, -.10, 30), (3, .44, .33, .02, 200), (0, 1.13, -.28, -.08, 100)): r, h = FL[f]; L += muovi(gira(gira(flacone_3d(f), 90, 'y'), a), x, y, z + r + .0004)
    return L, dipingi


@arredo('scatole_medicinali', suono='carta', solidi=[], atlante='scaffale_farmacia', note='Mucchio di scatole e flaconi a terra, circa 1,0 x 0,9 m, senza solido. Usa le texture di scaffale_farmacia.')
def scatole_medicinali():
    M = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'pose/scatole.json'))); L = []   # cadute davvero: vedi cadi.py
    for n, m in enumerate(M): L += trasforma(scatola_farmaco((n * 7 + 3) % 22) if n < 64 else flacone_3d((n - 64) % 4), m)
    return L, dipingi
