"""Decalcomanie: sangue, sporco (colature, aloni, strisciate), danni (crepe e vernice scrostata). Ogni foglio e' un atlante; POSTI dice dove sta ogni pezzo e quanto e' grande dal vero.

    bl strumenti/guscio/decalchi.py [sangue sporco danni]

POSTI[foglio][nome] = (x0, y0, x1, y1 in punti su 2048 con y verso il basso, larghezza in metri, altezza in metri)."""
import os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tessuti import rumore, sfuma, leggi, normale, segno, mix, dolce, rgb, salva_colore, salva_normale, salva_orm, nd

N = 2048
POSTI = dict(
    sangue=dict(pozza=(0, 0, 1024, 1024, 1.5, 1.5), trascinata=(1024, 0, 2048, 512, 2.6, 1.3), trascinata_b=(1024, 512, 2048, 1024, 2.6, 1.3), mano=(0, 1024, 512, 1536, .24, .24), mano_mossa=(512, 1024, 1024, 1536, .34, .34), mano_giu=(1024, 1024, 1536, 2048, .40, .80),
                schizzo=(1536, 1024, 2048, 1536, .9, .9), schizzo_b=(1536, 1536, 2048, 2048, 1.0, 1.0), suole=(0, 1536, 512, 2048, .75, .75), colata=(512, 1536, 1024, 2048, .8, .8)),
    sporco=dict(colatura=(0, 0, 512, 1024, .8, 1.6), colature=(512, 0, 1536, 1024, 2.0, 2.0), goccia_a=(1536, 0, 1792, 1024, .25, 1.0), goccia_b=(1792, 0, 2048, 1024, .25, 1.0), alone=(0, 1024, 1024, 2048, 1.6, 1.6),
                strisci=(1024, 1024, 2048, 1280, 2.0, .5), ruota=(1024, 1280, 2048, 1536, 2.4, .6), umido=(1024, 1536, 2048, 2048, 2.4, 1.2)),
    danni=dict(crepa=(0, 0, 512, 2048, .7, 2.8), crepa_b=(512, 0, 1024, 1024, .7, 1.4), crepa_c=(512, 1024, 1024, 2048, .7, 1.4), scrostato=(1024, 0, 2048, 1024, 1.1, 1.1), scrostato_b=(1024, 1024, 1536, 1536, .5, .5), scrostato_c=(1536, 1024, 2048, 1536, .45, .45), risalita=(1024, 1536, 2048, 2048, 1.8, .9)))

fuori = lambda k, w, m=.06: np.minimum(1, np.minimum.outer(np.minimum(np.arange(k), np.arange(k)[::-1]) / (k * m), np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * m))).astype(np.float32)     # 0 al bordo della casella


def piega(a, k, w, giro=0):
    """Una fonte quadrata portata alla casella k x w."""
    from PIL import Image
    return np.asarray(Image.fromarray(np.rot90(a, giro)).resize((w, k), Image.LANCZOS)).clip(0, 1)


def pozza(k, w, seme, raggio=.27, satelliti=70):
    """Spessore di una pozza: macchia unita coi lobi, un rivolo che segue la pendenza, gocce attorno."""
    g = np.random.default_rng(seme); y, x = np.mgrid[0:k, 0:w].astype(np.float32); y = y / k - .5; x = x / w - .5; f = np.zeros((k, w), np.float32)
    for _ in range(11): a, r = g.uniform(0, 2 * np.pi), g.uniform(0, raggio * .95); s = g.uniform(.25, .62) * raggio; f += np.exp(-((x - np.cos(a) * r) ** 2 + (y - np.sin(a) * r * .8) ** 2) / (s * s) * 2.0)
    for i in range(16): s = .040 - i * .0014; f += np.exp(-((x - raggio * .6 - i * .017) ** 2 + (y - .05 - np.sin(i * .45) * .02 - i * .005) ** 2) / (s * s) * 1.6) * .75
    f = f / 1.5 + rumore((k, w), seme + 1, .20, .012, 1.8) * .07; t = dolce(f, .46, .53) * (.55 + .45 * dolce(f, .5, 1.5))
    for _ in range(satelliti):
        a, r = g.uniform(0, 2 * np.pi), raggio * (1.0 + abs(g.normal(0, .30))); s = g.lognormal(-5.6, .55); u, v = (x - np.cos(a) * r) * np.cos(a) + (y - np.sin(a) * r) * np.sin(a), -(x - np.cos(a) * r) * np.sin(a) + (y - np.sin(a) * r) * np.cos(a); t = np.maximum(t, dolce(-np.hypot(u / g.uniform(1, 2.4), v), -s, -s * .72) * .7)
    return t


def strisciata(k, w, seme, larga=.55):
    """Un corpo trascinato: fasce di sangue sempre piu' povere, tagliate dai vestiti e dalle dita, con sbavature e ondeggiamenti."""
    g = np.random.default_rng(seme); u = (np.arange(w, dtype=np.float32) + .5) / w; v = (np.arange(k, dtype=np.float32) + .5) / k - .5; onda = nd.gaussian_filter1d(np.interp(u, np.linspace(0, 1, 7), g.normal(0, .06, 7)), w / 12); V = v[:, None] - onda[None]
    righe = nd.gaussian_filter1d(g.standard_normal((4096,)), 9); righe = righe / righe.std(); R = np.interp(V.ravel() * 2600 + 2048, np.arange(4096), righe).reshape(V.shape).astype(np.float32); fini = rumore((k, w), seme + 1, .6, .003, .8, (16, .5)); macro = rumore((k, w), seme + 2, .5, .03, 1.3, (2.2, .5))
    largo = larga * (.80 + .22 * nd.gaussian_filter1d(np.interp(u, np.linspace(0, 1, 6), g.uniform(-1, 1, 6)), w / 14))[None]; f = np.clip(1.15 - (np.abs(V) / (largo / 2)) ** 2.6, 0, 1); cala = np.interp(u, [0, .05, .16, .55, .85, 1], [0, .75, 1.0, .72, .38, 0])[None]; t = cala * f * 1.25 + R * .20 * f + fini * .20 + macro * .16 - .54
    larghe = np.interp(V.ravel() * 420 + 900, np.arange(4096), righe).reshape(V.shape).astype(np.float32); velo = np.clip(1.25 - (np.abs(V) / (largo / 2)) ** 3, 0, 1) * np.interp(u, [0, .04, .18, .6, .9, 1], [0, .8, 1, .85, .35, 0])[None] * dolce(larghe * .45 + macro * .45 + fini * .20, -2.3, .6) * .215      # sotto le righe resta un velo sottile e continuo
    t = dolce(t, 0, .85); s = piega(leggi('acg/Smear001/1K-JPG_Color.jpg'), k, w); return np.maximum(np.clip(t * (.55 + 1.3 * s) * .95, 0, 1), velo) * fuori(k, w, .05)


def suola(k, w, seme):
    """Due impronte di scarpa insanguinate, una dopo l'altra."""
    y, x = np.mgrid[0:k, 0:w].astype(np.float32); X, Y = x / w * .75, y / k * .75; t = np.zeros((k, w), np.float32); m = rumore((k, w), seme + 1, .08, .006, 1.1)
    for cx, cy, a, sx, f in ((.24, .52, .10, 1, 1.0), (.50, .20, -.06, -1, .62)):
        c, s = np.cos(a), np.sin(a); u = ((X - cx) * c + (Y - cy) * s) * sx; v = -(X - cx) * s + (Y - cy) * c                       # v: verso il tacco
        piede = ((u / (.050 + .004 * np.sin(v * 20))) ** 2 + ((v + .055) / .098) ** 2) < 1; tacco = ((u / .034) ** 4 + ((v - .105) / .036) ** 4) < 1; arco = (np.abs(u - .012) < .020) & (np.abs(v - .045) < .05); q = (piede | tacco).astype(np.float32) + arco * .35 * (~(piede | tacco)); q = nd.gaussian_filter(q, 1.2)
        disegno = .5 + .5 * np.sign(np.sin((v + np.abs(u) * .5) * 2 * np.pi / .0125)); disegno = nd.gaussian_filter(disegno.astype(np.float32), .9); t = np.maximum(t, q * (.25 + .75 * disegno) * dolce(m, -1.5, .7) * f * .75)
    return t


def m_sangue():
    n = N; t = np.zeros((n, n), np.float32); P = POSTI['sangue']; dove = lambda q: (slice(P[q][1], P[q][3]), slice(P[q][0], P[q][2])); lati = lambda q: (P[q][3] - P[q][1], P[q][2] - P[q][0])
    t[dove('pozza')] = pozza(*lati('pozza'), 201); t[dove('trascinata')] = strisciata(*lati('trascinata'), 211); t[dove('trascinata_b')] = strisciata(*lati('trascinata_b'), 221, .42)[:, ::-1]
    M = leggi('acg/Fingerprints004/1K-JPG_Opacity.jpg'); k, w = lati('mano'); t[dove('mano')] = piega(M, k, w) * .95; m = piega(M, k, w); sb = np.max([np.roll(np.roll(m, int(i * 2.6), 0), int(i * .9), 1) * (1 - i / 26) * (.75 if i else 1) for i in range(0, 26, 1)], 0); t[dove('mano_mossa')] = np.clip(np.maximum(m * .85, sb * (.45 + .55 * dolce(rumore((k, w), 231, .4, .004, .8, (.12, 6)), -1, 1))), 0, 1) * fuori(k, w, .04)
    k, w = lati('mano_giu'); m = np.zeros((k, w), np.float32); m[20:20 + 440, 36:36 + 440] = piega(M, 440, 440); col = np.maximum.accumulate(m, 0); y = np.arange(k, dtype=np.float32)[:, None]; righe = rumore((k, w), 232, .5, .004, .7, (.08, 9)); scia = nd.gaussian_filter1d(col, 2, axis=1) * np.clip(1 - np.maximum(y - 240, 0) / 660, 0, 1) ** 1.2 * dolce(righe + .25, -.9, 1.1) * .8; t[dove('mano_giu')] = np.maximum(m * .7, scia) * fuori(k, w, .03)
    S9, S12 = leggi('acg/SurfaceImperfections009/1K-JPG_Color.jpg'), leggi('acg/SurfaceImperfections012/1K-JPG_Color.jpg')
    for q, S, cx, cy, s in (('schizzo', S9, .40, .55, .26), ('schizzo_b', S12, .5, .42, .30)):
        k, w = lati(q); yy, xx = np.mgrid[0:k, 0:w] / k; d = np.hypot(xx - cx, (yy - cy) * 1.2) / s; F = piega(np.roll(S, (170, 90), (0, 1)), k, w); vic = np.clip(1.25 - d * .75, 0, 1); t[dove(q)] = dolce(F, .62 - vic * .45, .80 - vic * .35) * dolce(1.9 - d, 0, .9) * .9 * fuori(k, w, .05)
    t[dove('suole')] = suola(*lati('suole'), 241); k, w = lati('colata'); C = leggi('acg/SurfaceImperfections010/1K-JPG_Color.jpg')[:, :512]; C = piega(C, k, w); X = np.linspace(0, 1, w)[None]; Y = np.linspace(0, 1, k)[:, None]; fine = np.interp(X[0], np.linspace(0, 1, 14), np.random.default_rng(5).uniform(.35, 1.0, 14))[None]; t[dove('colata')] = np.clip(C * dolce(fine - Y, 0, .08) * dolce(np.minimum(X, 1 - X), .02, .12) * 1.0 * dolce(Y, .0, .03), 0, 1)
    orlo = np.clip(t - nd.gaussian_filter(t, 4), 0, 1); vario = rumore(n, 251, .05, .004, 1.1); spesso = np.clip(t * (1 + vario * .10) + orlo * .8, 0, 1)
    c = mix(np.broadcast_to(rgb(138, 24, 13), (n, n, 3)), rgb(88, 9, 7), dolce(spesso, .15, .60)); c = mix(c, rgb(46, 4, 4), dolce(spesso, .58, 1.0) * .85); a = np.clip(dolce(t, .02, .30) * (.62 + .38 * dolce(t, .15, .6)), 0, .985)
    salva_colore(c, 'sangue_c.webp', 84, None, a); alto = nd.gaussian_filter(dolce(t, .12, .75), 1.6); salva_normale(normale(alto * .0011 + vario * dolce(t, .3, .8) * 2.4e-5, 1.5), 'sangue_n.webp', 86, 1024); r = np.clip(.62 - dolce(t, .15, .75) * .50 + vario * .02, .08, .8); salva_orm(1.0, r, 0.0, 'sangue_orm.webp', 80, 1024)


def rivoli(k, w, m, seme, centri, lunghi, mm):
    """Acqua colata e asciugata: ogni rivolo ha il fondo appena velato, i bordi piu' scuri e una goccia in fondo. mm: larghezza media in punti. Ritorna (velo, orli)."""
    g = np.random.default_rng(seme); velo, orli = np.zeros((k, w), np.float32), np.zeros((k, w), np.float32); X = np.arange(w, dtype=np.float32)[None]; y = np.arange(k, dtype=np.float32)
    for _ in range(m):
        L = lunghi(g) * k; q = max(1.6, mm * g.lognormal(-.1, .40)); passo = np.cumsum(nd.gaussian_filter1d(g.normal(0, 1, k), 14)) * .55; x = centri(g) * w + passo - passo[0]; f = np.clip(g.uniform(.35, 1), 0, 1); vivo = 1 - dolce(y, L - 2, L); goccia = np.exp(-((y - L + q * 1.6) / (q * 2.2)) ** 2); fondo = np.sqrt(np.clip(1 - np.clip((y - L + q * 1.8) / (q * 1.8), 0, 1) ** 2, 0, 1)); largo = q * (1 + nd.gaussian_filter1d(g.normal(0, 1, k), 30) * 1.6 + goccia * .40) * fondo; d = np.abs(X - x[:, None]); forza = (vivo * f * np.interp(y / L, [0, .5, 1], [1, .75, .9]))[:, None]
        velo = np.maximum(velo, (1 - dolce(d, largo[:, None] - 1.6, largo[:, None] + 1.6)) * forza); orli = np.maximum(orli, np.exp(-((d - largo[:, None]) / 1.7) ** 2) * forza * (.55 + .45 * goccia[:, None]))
    return velo, orli


def marea(k, w, seme, dist, onde):
    """Macchia d'acqua asciugata: `dist` cresce verso fuori (1 = orlo). Tante linee di marea una dentro l'altra, morbide. Ritorna (velo, orli)."""
    velo, orli = np.zeros((k, w), np.float32), np.zeros((k, w), np.float32)
    for i, (r, f) in enumerate(onde):
        d = dist / r + rumore((k, w), seme + i, .45, .05, 1.7) * .10 + rumore((k, w), seme + 20 + i, .05, .008, 1.3) * .012; velo = np.maximum(velo, (1 - dolce(d, .93, 1.0)) * f); orli = np.maximum(orli, np.exp(-np.clip((1 - d) / .045, 0, 40)) * (d < 1) * dolce(1 - d, 0, .010) * f * (.35 + .65 * dolce(rumore((k, w), seme + 40 + i, .3, .03, 1.2), -1.3, 1.0)))
    return velo, orli


def m_sporco():
    n = N; c = np.zeros((n, n, 3), np.float32) + rgb(74, 62, 44); a = np.zeros((n, n), np.float32); P = POSTI['sporco']; dove = lambda q: (slice(P[q][1], P[q][3]), slice(P[q][0], P[q][2])); lati = lambda q: (P[q][3] - P[q][1], P[q][2] - P[q][0]); g = np.random.default_rng(9)
    def acqua(q, velo, orli, chiaro, scuro, v=.30, o=.55): k, w = lati(q); a[dove(q)] = np.clip(velo * v + orli * o, 0, .9) * fuori(k, w, .03); c[dove(q)] = mix(np.broadcast_to(rgb(*chiaro), (k, w, 3)), rgb(*scuro), np.clip(orli * 1.2, 0, 1))
    k, w = lati('colatura'); y = np.linspace(0, 1, k)[:, None]; v, o = rivoli(k, w, 17, 301, lambda g: .5 + g.normal(0, .15), lambda g: g.uniform(.30, .92), 7); nube = np.exp(-((np.linspace(0, 1, w)[None] - .5) / .24) ** 2) * np.exp(-y / .16) * (.8 + .2 * rumore((k, w), 302, .3, .02, 1.3)); acqua('colatura', np.clip(v * .8 + nube * .8, 0, 1), o, (150, 124, 82), (88, 68, 42))
    k, w = lati('colature'); y = np.linspace(0, 1, k)[:, None]; X = np.linspace(0, 1, w)[None]; v, o = rivoli(k, w, 44, 311, lambda g: g.uniform(.10, .90), lambda g: np.clip(g.exponential(.24) + .10, 0, .94), 6); mv, mo = marea(k, w, 312, y / (.11 + .05 * np.sin(X * 9) + .03 * np.sin(X * 23 + 2)) * 1.0 + dolce(np.abs(X - .5), .34, .48) * 1.2, ((1, .9), (.55, .7))); acqua('colature', np.clip(np.maximum(v * .75, mv), 0, 1), np.maximum(o * .8, mo), (154, 128, 88), (92, 70, 44), .26, .50)
    for q, f in (('goccia_a', 'Leaking010A'), ('goccia_b', 'Leaking011A')):          # ruggine sotto una vite: la testa della vite resta fuori
        k, w = lati(q); s = leggi(f'acg/{f}/1K-JPG_Opacity.jpg'); X = int(s.sum(0).argmax()); s = np.roll(s, 512 - X, 1)[108:, 384:640]; s = piega(s, k, w); ruggine = rumore((k, w), 310, .4, .006, 1, (.2, 5)); a[dove(q)] = np.clip(s * 1.25, 0, .8) * fuori(k, w, .02); c[dove(q)] = rgb(112, 62, 28) * (1 + ruggine * .15)[..., None]
    k, w = lati('alone'); yy, xx = np.mgrid[0:k, 0:w].astype(np.float32) / k; d1, d2 = np.hypot(xx - .46, (yy - .46) * 1.12) / .36, np.hypot(xx - .64, (yy - .60) * 1.0) / .27; v1, o1 = marea(k, w, 320, d1, ((1, .8), (.72, .7), (.40, .6))); v2, o2 = marea(k, w, 420, d2, ((1, .7), (.62, .7))); acqua('alone', np.maximum(v1, v2), np.maximum(o1, o2), (172, 144, 96), (112, 78, 40), .42, .62)
    k, w = lati('strisci'); G = np.zeros((k, w), np.float32)
    for _ in range(46): segno(G, g.uniform(.12, .88) * w, np.clip(g.normal(.5, .14), .12, .88) * k, g.uniform(.06, .36) * w * .8, g.uniform(3, 18), g.normal(0, .04), g.uniform(.25, 1), g, g.normal(0, .03))
    a[dove('strisci')] = G * .78 * fuori(k, w, .06); c[dove('strisci')] = rgb(30, 29, 28)
    k, w = lati('ruota'); G = np.zeros((k, w), np.float32); u = np.arange(w)
    for y0, f in ((.30, .8), (.355, .55), (.70, .7)): curva = (y0 + .05 * np.sin(u / w * np.pi * 1.1 + y0 * 4)) * k; yy = np.arange(k)[:, None]; sp = 5 + 2 * np.sin(u / 90); G = np.maximum(G, np.exp(-((yy - curva[None]) / sp[None]) ** 2) * f * np.interp(u / w, [0, .1, .6, 1], [0, 1, .6, 0])[None])
    a[dove('ruota')] = np.clip(G * dolce(rumore((k, w), 351, .3, .004, .9, (.2, 2)), -1.6, .6) * .7, 0, 1); c[dove('ruota')] = rgb(28, 27, 26)
    k, w = lati('umido'); y = np.linspace(1, 0, k)[:, None]; X = np.linspace(0, 1, w)[None]; v, o = marea(k, w, 361, y / .62 + dolce(np.abs(X - .5), .20, .47) * .9, ((1, .7), (.70, .8), (.42, .9))); acqua('umido', v * np.clip(1.25 - y, 0, 1), o, (112, 100, 76), (96, 78, 48), .40, .42)
    salva_colore(c, 'sporco_c.webp', 80, None, a)


def crepa(k, w, seme, da, a, rami, schegge):
    """Crepa d'assestamento: linea spezzata a meta' tante volte (come una costa), rami sottili che si staccano di lato, vernice saltata lungo il percorso.
    da, a = capi in frazione del foglio. Ritorna (fessura, vernice caduta), 0..1."""
    import cv2
    g = np.random.default_rng(seme); C = np.zeros((k * 2, w * 2), np.float32)
    def linea(p, q, storta):
        P = np.array([p, q], float)
        for _ in range(9): M = (P[:-1] + P[1:]) / 2; D = P[1:] - P[:-1]; M += np.stack([-D[:, 1], D[:, 0]], 1) * g.normal(0, storta, (len(M), 1)); Q = np.empty((len(P) + len(M), 2)); Q[::2], Q[1::2] = P, M; P = Q
        return P
    def segna(P, spesso, fine):
        t = np.linspace(0, 1, len(P)); f = spesso * (1 - t) ** fine * np.exp(np.interp(t, np.linspace(0, 1, 40), g.normal(0, .34, 40))) * dolce(t, 0, .02)
        for i in range(len(P) - 1): u = float(f[i]); cv2.line(C, tuple(int(v * 32) for v in P[i]), tuple(int(v * 32) for v in P[i + 1]), min(1.0, u / 1.6), max(1, int(round(u))), cv2.LINE_AA, 4)
    tronco = linea((da[0] * w, da[1] * k), (a[0] * w, a[1] * k), .13); segna(tronco, 4.4, .55); L = np.hypot(*(tronco[-1] - tronco[0]))
    for _ in range(rami):
        i = int(g.uniform(.06, .86) * len(tronco)); v = tronco[min(i + 24, len(tronco) - 1)] - tronco[i]; b = np.arctan2(v[1], v[0]) + g.choice([-1, 1]) * g.uniform(.5, 1.25); l = L * g.uniform(.05, .26); q = tronco[i] + l * np.array([np.cos(b), np.sin(b)]); R = linea(tronco[i], q, .15); segna(R, g.uniform(1.3, 2.8), .8)
        if l > L * .13: j = int(g.uniform(.3, .7) * len(R)); b += g.choice([-1, 1]) * g.uniform(.5, 1.1); segna(linea(R[j], R[j] + l * .45 * np.array([np.cos(b), np.sin(b)]), .15), 1.2, .8)
    C = C.reshape(k, 2, w, 2).mean((1, 3)); d = nd.distance_transform_edt(C < .35).astype(np.float32); T = rumore((k, w), seme + 1, .14, .016, 1.5, (1, w / k)) * .55 + rumore((k, w), seme + 2, .018, .004, 1, (1, w / k)) * .10 + schegge - d / 24; return C, dolce(T, 0, .06)


def da_foto(f, tinta, soglia, dove, k, w, seme, giu=False):
    """Maschera della vernice caduta presa da una foto vera: `tinta(rgb)` separa vernice e intonaco, poi si ingrandisce e si ritaglia di netto.
    dove = (x, y, larga, alta) in punti della foto (che e' ripetibile: si puo' uscire dal bordo). Ritorna (maschera, bordo sollevato, colore)."""
    import cv2
    C = leggi(f, None, True); x, y, L, H = dove; C = np.roll(C, (-y, -x), (0, 1)); C = np.tile(C, (2, 2, 1))[:H, :L]; T = tinta(C).astype(np.float32); T = cv2.resize(T, (w, k), interpolation=cv2.INTER_CUBIC); T = sfuma(T, w / L * .45) + rumore((k, w), seme, .02, .0025, .9) * .06 * soglia
    u = np.minimum(np.linspace(0, w / k, w), np.linspace(w / k, 0, w))[None]; v = np.linspace(0, 1, k)[:, None]; orlo = np.minimum(u, v if giu else np.minimum(v, 1 - v)); T = T - soglia * 1.6 * (1 - dolce(orlo + rumore((k, w), seme + 9, .22, .012, 1.4, (1, w / k)) * .035, .05, .17))     # verso i bordi del foglio la vernice torna, frastagliata
    return dolce(T, soglia * .88, soglia * 1.12), dolce(sfuma(T, w / L * 1.4), soglia * .55, soglia * .80), cv2.resize(C, (w, k), interpolation=cv2.INTER_CUBIC)


def m_danni():
    n = N; P = POSTI['danni']; c = np.zeros((n, n, 3), np.float32) + rgb(120, 112, 98); a = np.zeros((n, n), np.float32); h = np.zeros((n, n), np.float32); dove = lambda q: (slice(P[q][1], P[q][3]), slice(P[q][0], P[q][2])); lati = lambda q: (P[q][3] - P[q][1], P[q][2] - P[q][0])
    bruno = lambda C: (C[..., 0] - C[..., 2]) / (C.sum(-1) + 1e-3) + .16 * dolce(-C.mean(-1), -.12, -.05); consumata = 'ph/worn_plaster_wall/worn_plaster_wall_diff_1k.jpg'
    for q, s, p1, p2, r, z in (('crepa', 401, (.42, .0), (.60, .97), 15, -.22), ('crepa_b', 402, (.30, .0), (.72, .95), 9, -.12), ('crepa_c', 403, (.12, .04), (.86, .80), 5, -.40)): k, w = lati(q); C, giu = crepa(k, w, s, p1, p2, r, z); a[dove(q)] = np.clip(np.maximum(C * 1.25 + nd.gaussian_filter(C, 7) * .55, giu), 0, .97) * fuori(k, w, .012); grana = rumore((k, w), s + 5, .03, .003, 1); orlo = np.clip(nd.gaussian_filter(np.roll(1 - giu, 4, 0) * giu, 1.4), 0, 1); c[dove(q)] = mix(mix(np.broadcast_to(rgb(92, 82, 68), (k, w, 3)), rgb(168, 157, 138) * (1 + grana * .05 - orlo * .45)[..., None], giu), rgb(26, 22, 18), dolce(C, .10, .55)); h[dove(q)] = -C * .0014 - giu * .0008
    for q, f, t, z, d, s, chiaro in (('scrostato', consumata, bruno, .165, (770, 560, 420, 420), 411, 1), ('scrostato_b', consumata, bruno, .165, (150, 170, 250, 250), 421, 1), ('scrostato_c', consumata, bruno, .165, (370, 320, 240, 240), 431, 1), ('risalita', consumata, bruno, .165, (40, 744, 560, 280), 441, .85)):
        k, w = lati(q); m, m2, F = da_foto(f, t, z, d, k, w, s, q == 'risalita'); orlo = np.clip(m2 - m, 0, 1) * dolce(nd.gaussian_filter(m, 5), .03, .30); grana = rumore((k, w), s + 5, .02, .003, .8); macro = rumore((k, w), s + 6, .3, .02, 1.3); lum = F.mean(-1); lum = np.clip(lum / max(1e-3, float((lum * m).sum() / max(m.sum(), 1))), .45, 1.6); T = rgb(172, 160, 140) * chiaro * (lum ** .75 * (1 + grana * .04 + macro * .05))[..., None]
        sopra = np.clip(nd.gaussian_filter(np.roll(1 - m, 5, 0) * m, 1.6), 0, 1); T = T * (1 - .45 * sopra)[..., None]; T = mix(T, rgb(214, 210, 198), orlo * .9); a[dove(q)] = np.maximum(m, orlo * .75); c[dove(q)] = T; h[dove(q)] = -.0011 * m + orlo * .0004 + m * grana * 1.2e-4
    salva_colore(c, 'danni_c.webp', 82, None, np.clip(a, 0, 1)); salva_normale(normale(h, 2.2), 'danni_n.webp', 86, 1024)


if __name__ == '__main__':
    fatte = {k[2:]: f for k, f in list(globals().items()) if k.startswith('m_')}
    for k in sys.argv[1:] or list(fatte): t = time.time(); print('##', k, flush=True); fatte[k](); print(f'   {time.time() - t:.0f} s', flush=True)
