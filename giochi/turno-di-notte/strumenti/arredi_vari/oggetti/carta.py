"""Carta e cartone: fogli sparsi, giornali e riviste, scatoloni."""
import math, random, json, os
import numpy as np
from PIL import Image
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio
from pittura import rgb, salto
import documenti as doc
POSE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'pose')
def pose(n): return [np.array(m) for m in json.load(open(f'{POSE}/{n}.json'))]


# ---------------------------------------------------------------- fogli per terra: un atlante solo per i quattro gruppi
MIS = [(.21, .297)] * 4 + [(.21, .1485)] + [(.21, .297)] * 2


def foglio(k, x, y, g, liv=0, curva=.004, seme=0, piega=False, retro=False):
    """Documento k (retro=True: caduto a faccia in giu'). liv: quanti fogli ha sotto."""
    w, h = MIS[k]; n = (6, 8) if curva > .02 else (3, 4); L = foglio_carta(w, h, curva, seme, 'retro' if retro else 'foglio', *n, retro=curva > .02, zona='bianco' if retro else f'doc{k}'); L = [replace(p, copia=('dietro', w * h) if retro or i else ('doc', k), mat='retro' if i else p.mat) for i, p in enumerate(L)]
    if piega: L = [replace(p, P=p.P + np.c_[np.zeros((len(p.P), 2)), .010 * np.exp(-np.abs(p.P[:, 1]) / .035)]) for p in L]; L = [replace(p, N=normali_griglia(p.P.reshape(n[1] + 1, n[0] + 1, 3)).reshape(-1, 3) * (-1 if i else 1)) for i, p in enumerate(L)]
    return muovi(gira(L, g), x, y, .0007 * liv)


def cartellina(x, y, g, liv=0):
    u, v = np.meshgrid(np.array([-.24, -.16, -.08, -.02, 0, .02, .08, .16, .24]), np.linspace(-.165, .165, 3)); z = .0010 + .0075 * np.exp(-np.abs(u) / .02) + .004 * np.maximum(0, np.abs(u) - .1) * 4; L = superficie(np.stack([u, v, z], -1), U=np.stack([u, v], -1), mat='cartellina', zona='cartellina', retro=False); return muovi(gira([replace(p, copia=('cartellina',)) for p in L], g), x, y, .0007 * liv)


def palla(x, y, g): return [replace(p, copia=('palla', n)) for n, p in enumerate(muovi(gira(accartocciato((0, 0, 0), .034, 4, 'palla'), g), x, y))]


def dipingi_fogli(t):
    for k, f in enumerate(doc.DOCUMENTI): i = t.dove(zona=f'doc{k}'); t.C[i] = rgb(*doc.BIANCO); t.stampa(i, f())
    i = t.dove('cartellina'); t.C[i] = rgb(206, 178, 122); t.stampa(i, doc.cartellina_im()); t.C[i] *= (.86 + .28 * t.rum(i, 9, 4))[:, None]; i = t.dove('retro'); t.C[i] = rgb(226, 224, 216); t.accartocciata(t.dove('palla'), (226, 224, 216)); i = np.arange(t.n); t.R[:] = .88; t.rilievo(i, 'Paper001', .25, .8)
    q = salto(t.rum_uv(i, 9, 9, 4, 3), .52, .74) * .30; t.velo(i, q, rgb(150, 128, 92)); q = salto(t.rum_uv(i, 26, 26, 4, 8), .60, .74) * .24; t.velo(i, q, rgb(96, 86, 72))
    # orme di scarpe, un alone di caffe', gocce di sangue seccato
    for zona, x, y, g, f in (('doc0', .045, .03, 24, .75), ('doc3', -.03, .05, -160, .6), ('doc5', .02, -.05, 8, .7), ('doc6', -.05, -.06, 74, .5), ('bianco', .02, .01, -30, .8), ('cartellina', -.10, .02, 15, .6)):
        for q in np.unique(t.k[t.dove(zona=zona)]): j = t.dove(zona=zona); j = j[t.k[j] == q]; t.stampa(j, doc.orma(int(q), sinistra=x < 0), x, y, .108, .288, ruv=.85, forza=f * .62, giro=g)
    j = t.dove(zona='doc1'); d = np.abs(np.hypot(t.U[j][:, 0] - .045, t.U[j][:, 1] + .09) - .037); t.velo(j, np.exp(-(d / .0016) ** 2) * (.35 + .4 * t.rum_uv(j, 60, 60, 3)), rgb(110, 70, 34))
    R = random.Random(9)
    for zona, n in (('doc0', 26), ('doc5', 12)):
        j = t.dove(zona=zona); a, b = R.uniform(-.05, .05), R.uniform(-.12, -.02); m = np.zeros(len(j), np.float32)
        for k in range(n): r = R.uniform(.0012, .0055) if k else .016; s = .06 * R.random() ** .5 * (k > 0); q = R.uniform(0, 6.28); d = np.hypot(t.U[j][:, 0] - a - s * math.cos(q), (t.U[j][:, 1] - b - s * math.sin(q)) * R.uniform(.75, 1)); d += (t.rum_uv(j, 150, 150, 3, k) - .5) * r * .6; m = np.maximum(m, salto(r - d, 0, .0008) * (.72 + .28 * np.exp(-np.abs(r - d) / .0008)))
        t.velo(j, m * .92, rgb(74, 14, 10), .5)


@arredo('fogli_1', raggi=24, qualita=88, suono='carta', mobile=True, solidi=[], ao_max=.02, senza_ombra=('foglio', 'retro', 'cartellina', 'palla'), note='Carte sparse a terra, circa 1,1 x 0,8 m. I quattro gruppi usano lo stesso atlante (quello di fogli_1).')
def fogli_1():
    L = cartellina(-.12, .02, 12) + foglio(0, -.22, -.01, 20, 3) + foglio(3, .02, .04, -7, 5, .010, 2) + foglio(1, .30, .16, -38, 0, .006, 3) + foglio(4, .36, -.17, 65, 0, .030, 4) + foglio(5, -.02, -.31, 82, 0, .006, 5) + foglio(2, -.50, -.20, -24, 0, .034, 6) + foglio(0, .12, .33, 5, 0, .005, 7, retro=True) + foglio(6, .20, -.02, 28, 1, .006, 8) + palla(-.44, .22, 80); return L, dipingi_fogli


@arredo('fogli_2', atlante='fogli_1', suono='carta', mobile=True, solidi=[], note='Carte a terra, striscia lunga: circa 1,6 x 0,6 m (lungo un corridoio).')
def fogli_2():
    P = [(1, -.70, .05, 14, 0, .006), (2, -.42, -.12, -52, 0, .005), (5, -.24, .10, 9, 1, .007), (0, .02, -.04, 74, 0, .036), (6, .22, .14, -18, 0, .006), (3, .44, -.10, 33, 0, .006), (4, .58, .10, -70, 1, .005), (2, .76, -.02, 6, 0, .032)]; L = [q for n, (k, x, y, g, l, c) in enumerate(P) for q in foglio(k, x, y, g, l, c, 20 + n)]; return L + foglio(1, -.08, .24, 40, 0, .005, 31, retro=True) + palla(.36, .22, 200) + palla(-.58, -.24, 7), None


@arredo('fogli_3', atlante='fogli_1', suono='carta', mobile=True, solidi=[], note='Pila scivolata: circa 0,7 x 0,6 m.')
def fogli_3():
    L = []
    for n, k in enumerate((2, 1, 6, 3, 2, 5, 0)): L += foglio(k, -.13 + n * .042, .06 - n * .022, 8 - n * 9, n, .004, 40, retro=n in (1, 4))
    return L + foglio(4, .30, .19, 24, 0, .006, 51) + foglio(1, -.24, -.20, 70, 0, .038, 52) + palla(.28, -.22, 130), None


@arredo('fogli_4', atlante='fogli_1', suono='carta', mobile=True, solidi=[], note='Pochi fogli: circa 0,8 x 0,5 m.')
def fogli_4():
    return foglio(5, -.16, .02, -16, 0, .006, 60) + foglio(3, .15, .06, 41, 0, .034, 61) + foglio(6, .32, -.14, 100, 0, .006, 62) + foglio(4, -.34, -.12, 12, 0, .007, 63) + foglio(2, .02, -.18, 66, 1, .006, 64, retro=True) + palla(-.12, .23, 310), None


# ---------------------------------------------------------------- riviste e giornali cascati dal tavolino
def rivista(w, h, d, k, seme):
    """Fascicolo: copertina che si alza un poco dal lato dell'apertura, pagine sui tre tagli, dorso tondo, quarta di copertina."""
    R = random.Random(seme); su = R.uniform(.004, .012); u, v = np.meshgrid(np.array([-.5, -.485, -.25, 0, .25, .42, .5]), np.linspace(-.5, .5, 5)); z = d - .0016 * (u < -.49) + su * np.clip(u + .12, 0, 1) ** 2 * (1 + .9 * v * R.choice((-1, 1))) * 2.6; g = superficie(np.stack([u * w, v * h, z], -1), U=np.stack([u * w, v * h], -1), mat='copertina', zona=f'cop{k}'); g[0].copia = ('cop', k)
    a = np.stack([u[0] * w, z[0]], 1); b = np.stack([u[0] * w, z[-1]], 1); L = g
    for q, y, s in ((a, -h / 2, 1), (b, h / 2, -1)): X = np.array([np.c_[q[:, 0], np.full(7, y), np.zeros(7)], np.c_[q[:, 0], np.full(7, y), q[:, 1] - .0003]]); L += superficie(X if s > 0 else X[::-1], U=np.stack([np.array([q[:, 0], q[:, 0]]) * s, np.array([np.zeros(7), np.full(7, .006)])[::s]], -1), mat='pagine', zona='taglio')
    L += superficie(np.array([[(w / 2, y * h, 0) for y in v[:, 0]], [(w / 2, y * h, zz - .0003) for y, zz in zip(v[:, 0], z[:, -1])]]), U=np.array([[(y * h, 0) for y in v[:, 0]], [(y * h, .006) for y in v[:, 0]]]), mat='pagine', zona='taglio_lungo') + lastra(h, d - .0016, (-w / 2, 0, (d - .0016) / 2), 'copertina', .6, f'dorso{k}', 's') + lastra(w, h, (0, 0, 0), 'copertina', .55, f'quarta{k}', 'b')
    for i, p in enumerate(L[1:]): p.copia = (('taglio', min(i, 2)) if i < 3 else ('dorso' if i == 3 else 'quarta', k, w))
    return L


@arredo('giornali_riviste', raggi=24, qualita=88, suono='carta', mobile=True, solidi=[], ao_max=.02, senza_ombra=('copertina', 'pagine'), note='Mucchio di riviste e giornali caduti a terra, circa 0,7 x 0,6 m.')
def giornali_riviste():
    L = []; n = 0
    for k, M in enumerate(pose('riviste')):
        g = k % 3 == 0; w, h, d = (.29, .38, .006) if g else (.21, .28, .007); c = (6 + (k // 3) % 2) if g else n % 6; n += not g; L += trasforma(rivista(w, h, d, c, k), M)
    return L, dip_riviste


def dip_riviste(t):
    f = '/opt/lab/arredi_vari/ambulanza_notte.jpg'; foto = Image.open(f) if os.path.exists(f) else None; C = [f() for f in doc.COPERTINE] + [doc.giornale('La Gazzetta del Colle', 'Fraktur', 'Mercoledì 30 dicembre', 'FEBBRE E MORSI:\nOSPEDALI AL COLLASSO', 'Il prefetto: «Restate in casa. Non avvicinate chi appare confuso»', foto, 1), doc.giornale('Le Notizie di Valsera', 'Playfair', 'Giovedì 31 dicembre', 'LA NOTTE PIÙ LUNGA', 'Isolato il quartiere dell\'ospedale. Nessuna notizia dal personale di turno', None, 2, px=120)]
    for k, im in enumerate(C):
        i = t.dove(zona=f'cop{k}'); t.stampa(i, im); g = k > 5; t.R[i] = .85 if g else .30; f = t.foto(i, 'Fingerprints003', 'Opacity', .3)[:, 0]; t.R[i] += f * (0 if g else .3); q = salto(t.foto(i, 'Scratches002', 'Opacity', .35)[:, 0], .2, .8) * (0 if g else .6) + np.exp(-t.sp[i] / .0025) * salto(t.rum_uv(i, 40, 40, 3), .4, .7) * .8; t.velo(i, np.clip(q, 0, 1), rgb(232, 230, 224), .8); t.rilievo(i, 'Paper003', .3, .5 if g else .2)
        c = np.asarray(im.convert('RGB').resize((8, 8)), np.float32) / 255; i = t.dove(zona=(f'dorso{k}', f'quarta{k}')); t.C[i] = c[2:].mean((0, 1)); t.R[i] = .4
        i = t.dove(zona=f'quarta{k}'); F = Foglio(840, 1120, tuple(int(x * 255) for x in c[2:].mean((0, 1)))); F.righe(80, 120, 760, 18, 46, (250, 250, 246) if c.mean() < .55 else (50, 50, 54), 30, seme=k, testo='abbonatevi entro la fine del mese e riceverete in regalo il calendario del nuovo anno offerta valida fino a esaurimento delle scorte spedizione gratuita in tutta la provincia'); t.stampa(i, F.im)
    i = t.dove('pagine'); r = t.rum_uv(i, 3, 2600, 2, 5); t.C[i] = rgb(222, 216, 202) * (.66 + .5 * r)[:, None]; t.R[i] = .9; i = np.arange(t.n); t.velo(i, salto(t.rum_uv(i, 14, 14, 4, 8), .60, .76) * .30, rgb(96, 84, 66), .8); t.stampa(t.dove(zona='cop7'), doc.orma(3), .03, -.02, .108, .288, ruv=.85, forza=.7, giro=20); t.stampa(t.dove(zona='cop2'), doc.orma(5), -.03, .03, .108, .288, ruv=.8, forza=.5, giro=-70)


# ---------------------------------------------------------------- scatoloni
SCATOLONI = [(.46, .34, .32), (.40, .30, .26), (.34, .26, .22), (.46, .34, .32), (.30, .24, .18)]   # le stesse di cadi.py


def scatolone(k, aperto=False):
    w, d, h = SCATOLONI[k]; z = f'box{k}_'; T = dict(f=z + 'f', r=z + 'r', s=z + 's', d=z + 'd', a=z + 'a', b=z + 'b')
    if not aperto: return morbida(w, d, h, .0035, (0, 0, 0), 2, 3, gonfia=dict(f=.004, r=.003, s=.003, d=.004, a=-.005 if k < 2 else .004), mat='cartone', zone=T, pesi=dict(b=.35, r=.7))
    L = morbida(w, d, h, .003, (0, 0, 0), 2, 3, gonfia=dict(f=.007, r=.004, s=.003, d=.005), mat='cartone', zone=T, pesi=dict(b=.35), senza='a') + vano(w - .010, d - .010, h - .006, (0, 0, .005), 'a', 'cartone', .6, z + 'dentro')
    # falde aperte: due lunghe e due corte, piegate in fuori
    for lung, lat, g, ang in ((w, d / 2, 0, 118), (w, d / 2, 180, 152), (d, w / 2 - .02, 90, 104), (d, w / 2 - .02, 270, 160)):
        a = d / 2 if g in (0, 180) else w / 2; q = lung / 2 - .004; u, v = np.meshgrid(np.linspace(-q, q, 4), np.array([0, .3, .7, 1.]) * lat); r = math.radians(ang); c = .012 * np.sin(v / lat * math.pi / 2) * (1 + .4 * np.sin(u * 9 + g)); P = np.stack([u, -v * math.sin(r) - c * math.cos(r), -v * math.cos(r) + c * math.sin(r)], -1); s = superficie(P, U=np.stack([u, v], -1), mat='cartone', zona=z + 'falda_dentro', caso=g, peso=.8); s += [replace(p, P=p.P - p.N * .004, N=-p.N, T=p.T[:, ::-1], U=p.U * [-1, 1], zona=z + 'falda', peso=.8) for p in s]
        L += muovi(gira(muovi(s, 0, -a + .002, h - .003), g), 0, 0, 0)
    return L


@arredo('scatoloni', suono='carta', mobile=True, solidi=[[-.54, -.13, 0, -.06, .23, .82], [.02, -.10, 0, .52, .30, .33]], ao_max=.3, note='Cinque scatoloni: tre impilati (0,82 m), uno aperto accanto, uno piccolo caduto.')
def scatoloni():
    L = []
    for k, M in enumerate(pose('scatoloni')): L += trasforma(scatolone(k, aperto=k == 3), M)
    return L, dip_scatoloni


def dip_scatoloni(t):
    i = t.dove('cartone'); t.da_foto(i, 'Cardboard004', .5, tinta=(172, 134, 92), rilievo=1.); a = t.rum(i, 5, 4, 2); t.C[i] *= (.86 + .28 * a)[:, None]; t.R[i] = .86; q = np.exp(-t.sp[i] / .0035) * salto(t.rum(i, 60, 3, 4), .35, .65); t.velo(i, q * .55, rgb(206, 178, 138), .9); n = t.rum_uv(i, 3, 260, 2, 3); t.H[i] += (n - .5) * 5e-5
    SCRITTE = (('GUANTI NITRILE M', '10 x 100 pz'), ('SOLUZIONE FISIOLOGICA 0,9%', '20 x 500 ml'), ('GARZE STERILI', '50 bs'), ('CARTA PER STAMPANTE A4', '5 risme'), ('SIRINGHE 5 ml', '100 pz'))
    for k, (w, d, h) in enumerate(SCATOLONI):
        z = f'box{k}_'; e = 1000 / w; c = (54, 44, 36) if k % 2 else (24, 74, 120); F = Foglio(1000, h * e); F.t(60, h * e * .30, SCRITTE[k][0], 'Oswald', 92, c, 'lm', peso=700, largo=560); F.t(60, h * e * .30 + 92, SCRITTE[k][1], 'Oswald', 56, c, 'lm', peso=500); F.t(60, h * e - 78, 'FARMACEUTICI VALSERA', 'Inter-Bold', 30, c, 'lm')
        for q in range(2): x = 740 + q * 120; F.d.polygon([(x + 40, 60), (x + 86, 118), (x + 56, 118), (x + 56, 196), (x + 24, 196), (x + 24, 118), (x - 6, 118)], fill=c)
        F.r(716, 214, 936, 222, c)
        for lato in 'fr': j = t.dove(zona=z + lato); t.stampa(j, F.im, 0, 0, w, h, forza=.86, usura=.35, seme=k + 3)
        G = Foglio(d * e, h * e); G.t(d * e / 2, h * e * .42, 'FRAGILE', 'Stencil', 150, (176, 30, 24), largo=d * e * .8); G.t(d * e / 2, h * e * .42 + 110, 'maneggiare con cura', 'Inter-Bold', 40, (176, 30, 24), largo=d * e * .7); E = Foglio(520, 340, (240, 239, 232)); E.t(26, 48, 'OSPEDALE CIVILE SANTA MARTA', 'Inter-Black', 25, (20, 20, 22), 'lm'); E.t(26, 84, 'Magazzino farmacia - piano terra', 'Inter-Medium', 22, (20, 20, 22), 'lm'); E.r(20, 108, 500, 111, (20, 20, 22)); E.barre(60, 130, 400, 120, k + 30); E.t(26, 312, f'COLLO {k + 1} DI 5', 'Inter-Bold', 24, (20, 20, 22), 'lm')
        j = t.dove(zona=z + 'd'); t.stampa(j, G.im, 0, 0, d, h, forza=.86, usura=.4, seme=k + 9); j = t.dove(zona=z + 's'); x = .02 * (k % 3 - 1); t.stampa(j, E.im, x, h * .08, .13, .085, ruv=.6)
        if k == 3: continue
        # falde chiuse e nastro adesivo che scende sui lati corti
        j = t.dove(zona=(z + 'a', z + 'b')); t.solco(j, t.U[j][:, 1], .0026, .0016, .8); lontano = [(j, np.abs(t.U[j][:, 1]))] + [(m, np.where(t.U[m][:, 1] > h / 2 - .065 - .012 * t.rum_uv(m, 300, 1, 2), np.abs(t.U[m][:, 0]), 1.)) for m in (t.dove(zona=z + 's'), t.dove(zona=z + 'd'))]
        for m, dist in lontano: q = salto(.0245 - dist, -.0006, .0006); b = q * (.75 + .25 * t.rum_uv(m, 60, 60, 3, 9)); t.velo(m, b * .72, rgb(176, 128, 70) * (.9 + .2 * t.rum_uv(m, 8, 300, 2, 4))[:, None], .22); t.H[m] += q * .0002; t.Su[m] *= 1 - .7 * q; t.Sv[m] *= 1 - .7 * q
    i = np.arange(t.n); t.sporco(i, .5, basso=.02); t.polvere(i, .8); q = salto(t.rum(i, 6, 4, 77), .62, .70) * salto(.40 - t.P[i][:, 2], 0, .3); t.velo(i, q * .5, rgb(96, 70, 44), .8)
