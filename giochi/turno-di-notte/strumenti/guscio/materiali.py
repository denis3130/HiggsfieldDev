"""Fa i materiali dell'ospedale: legge le fonti CC0 (Poly Haven, ambientCG, ShareTextures; vedi scarica.py), le lavora e scrive assets/materiali/*.webp e dati/materiali.json.

    bl strumenti/guscio/materiali.py                  tutti
    bl strumenti/guscio/materiali.py smalto linoleum  solo quelli (materiali.json si aggiorna sempre per intero)

Ogni ricetta e' una funzione m_<nome>() che salva le texture; le definizioni per il gioco stanno in MATERIALI, in fondo."""
import json, os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tessuti import rumore, sfuma, leggi, ridim, ripeti, piatto, normale, cavita, segno, linee, mix, dolce, rgb, salva_colore, salva_normale, salva_orm, GIOCO, FONTI, nd
from decalchi import crepa

N = 2048
ZOCCOLO = 1.30                    # altezza dello smalto lavabile: la texture «smalto» e' alta due zoccoli (varianti A sotto e B sopra)


# Le pendenze vere di un muro sono piu' piccole di quello che sta in 8 bit: si salvano moltiplicate e il gioco le riporta giu' con normaleForza.
ESALTA = dict(intonaco=5, smalto=8, piastrelle=6, linoleum=40, graniglia=30, controsoffitto=1, metallo=20, acciaio=60, porte=12)


def assi_m(n, passo):             # coordinate in metri dei punti: x verso destra, y verso l'alto
    a = (np.arange(n, dtype=np.float32) + .5) / n * passo; return a[None, :], passo - a[:, None]


# ---------------------------------------------------------------- pareti
def m_intonaco():
    """Idropittura bianco sporco data a rullo su intonaco vecchio."""
    P = 2.6; grana = leggi('ms/th_plastered_wall/height.bin', N); grana = (grana - sfuma(grana, 9)); grana /= grana.std()
    rullo = rumore(N, 11, .004, .0016, .6); onde = rumore(N, 12, .28, .05, 1.6); passate = rumore(N, 13, .09, .02, 1, (.35, 3))
    stucco = dolce(rumore(N, 14, .16, .02, 1.3), 1.5, 2.1)                                     # rappezzi piu' lisci
    h = rullo * 5e-5 * (1 - stucco * .75) + grana * 2.2e-5 * (1 - stucco * .6) + onde * 3.2e-4 + passate * 3e-5
    botte = dolce(rumore(N, 15, .009, .004, .3), 3.55, 3.9); h -= botte * 5e-4
    foto = leggi('ms/th_plastered_wall/basecolor.bin', N, True).mean(-1); foto = foto / sfuma(foto, 60)
    largo, medio, giallo = rumore(N, 16, .5, .08, 1.4), rumore(N, 17, .08, .01, 1.2), rumore(N, 18, .35, .06, 1.5)
    ritocco = np.zeros((N, N), np.float32); g = np.random.default_rng(19)                    # ritocchi dati col rullo piccolo: un bianco appena diverso, coi bordi a pettine
    for _ in range(9): segno(ritocco, g.uniform(0, N), g.uniform(0, N), g.uniform(.12, .55) * N / P, g.uniform(.045, .10) * N / P, g.choice([1.57, 0, 1.5, .1]) + g.normal(0, .06), g.uniform(.5, 1), g, g.normal(0, .05), .9)
    capelli = np.zeros((N, N), np.float32)                                                   # cavillature sottili come capelli
    for x, y, k, da, fine in ((60, 90, 900, (.2, .1), (.7, .95)), (1080, 1000, 820, (.1, .8), (.9, .3)), (1240, 60, 620, (.4, .05), (.55, .9))): capelli[y:y + k, x:x + k] = nd.gaussian_filter(crepa(k, k, 190 + x, da, fine, 6, -9)[0], .7)
    v = 1 + largo * .018 + medio * .015 + passate * .010 + (foto - 1) * .42 + rullo * .010 - stucco * .022 + ritocco * .030 - capelli * .20
    c = rgb(219, 215, 203)[None, None] * v[..., None]; c = mix(c, c * np.array([1, .975, .90], np.float32), dolce(giallo, .3, 2.2) * .8); c = mix(c, rgb(150, 142, 128), botte * .55)
    salva_colore(c, 'intonaco_c.webp', 82); salva_normale(normale(h, P, ESALTA['intonaco']), 'intonaco_n.webp', lato=1024)
    r = np.clip(.88 + medio * .012 - stucco * .10 + rullo * .01, .6, 1); salva_orm(cavita(h, 6, 900), r, 0.0, 'intonaco_orm.webp', lato=1024)


def m_smalto():
    """Zoccolo a smalto lavabile: due varianti alte 1,30 m una sopra l'altra, con lo sporco dove si forma davvero (battiscopa, paraurti dei carrelli, mani)."""
    P = 2 * ZOCCOLO; g = np.random.default_rng(5); _, y = assi_m(N, P); y = np.repeat(y % ZOCCOLO, N, 1); px = N / P
    rullo = rumore(N, 21, .0055, .002, .6); onde = rumore(N, 22, .24, .045, 1.5); cola = rumore(N, 23, .05, .006, 1, (.12, 3.2)); medio = rumore(N, 24, .10, .008, 1.2); largo = rumore(N, 25, .5, .1, 1.3)
    h = rullo * 2.6e-5 + onde * 3.0e-4 + medio * 3e-5
    # strisciate di carrelli e barelle: fasce a 12-32 cm, 45-60 cm, 78-100 cm
    gomma, graffi, stacchi = (np.zeros((N, N), np.float32) for _ in range(3))
    for q, lo, hi, L, W in ((120, .10, .34, (.03, .55), (.003, .022)), (60, .40, .62, (.03, .30), (.002, .012)), (70, .74, 1.02, (.03, .60), (.003, .018)), (26, .05, 1.2, (.02, .12), (.002, .008))):
        for _ in range(q): segno(gomma, g.uniform(0, N), N - (g.integers(0, 2) * ZOCCOLO + g.uniform(lo, hi)) * px, g.uniform(*L) ** 1.4 * px * 1.6 + 8, g.uniform(*W) * px + 1.2, g.normal(0, .035), g.uniform(.25, 1), g, g.normal(0, .02))
    for q, lo, hi in ((46, .08, .40), (34, .60, 1.05)):
        for _ in range(q): segno(graffi, g.uniform(0, N), N - (g.integers(0, 2) * ZOCCOLO + g.uniform(lo, hi)) * px, g.uniform(.03, .34) * px, g.uniform(1.2, 2.6), g.normal(0, .06), g.uniform(.4, 1), g, g.normal(0, .03), .35)
    # colpi che hanno portato via lo smalto: si vede l'intonaco
    base = rumore(N, 26, .05, .0022, 1.35) + rumore(N, 28, .25, .1, 1) * .55; prob = .75 * np.exp(-((y - .22) / .10) ** 2) + .55 * np.exp(-((y - .90) / .09) ** 2) + .45 * np.exp(-(y / .05) ** 2); stacchi = dolce(base + prob * 1.1, 3.75, 3.84)
    bordo = np.clip(sfuma(stacchi, 2.2) - stacchi, 0, 1) * 2; h -= stacchi * 2.6e-4 + graffi * 6e-5
    fondo = np.exp(-y / .055) * (.75 + .25 * largo) + .55 * np.exp(-y / .20) * dolce(medio + cola * .8, -.6, 2.2); fondo = np.clip(fondo, 0, 1); schizzi = dolce(ripeti(leggi('acg/SurfaceImperfections012/1K-JPG_Color.jpg'), 4, N) * np.exp(-y / .20) * 1.6, .30, .80)
    colate = dolce(cola + largo * .5, 1.35, 2.9) * dolce(y, .02, .5) * .5; mani = dolce(medio * .7 + largo * .7, .4, 2.0) * np.exp(-((y - 1.12) / .16) ** 2)
    foto = leggi('ms/st_plaster_036/basecolor.bin', N, True).mean(-1); foto = foto / sfuma(foto, 90)
    for nome, col, sotto in (('smalto_verde', (108, 139, 131), (198, 193, 178)), ('smalto_crema', (198, 189, 166), (172, 168, 156))):
        v = 1 + largo * .022 + medio * .012 + cola * .014 + (foto - 1) * .35 + rullo * .010; c = rgb(*col) * v[..., None]
        c = mix(c, c * np.array([.93, .90, .80], np.float32), np.clip(colate + mani * .55, 0, 1)); c = mix(c, rgb(74, 68, 57), fondo * .66); c = mix(c, rgb(66, 60, 50), schizzi * .34)
        c = mix(c, rgb(38, 37, 36), np.clip(gomma * .62, 0, 1)); c = mix(c, rgb(*sotto) * (1 + medio[..., None] * .05), np.clip(stacchi * .95 + graffi * .42, 0, 1)); c = mix(c, rgb(60, 56, 48), bordo * .5 * (stacchi < .5))
        salva_colore(c, nome + '_c.webp', 82)
    dita = leggi('acg/Fingerprints009/1K-JPG_Opacity.jpg', N); stracci = np.zeros((N, N), np.float32)
    for _ in range(90): segno(stracci, g.uniform(0, N), g.uniform(0, N), g.uniform(.25, .7) * px, g.uniform(.04, .11) * px, g.normal(0, .5), g.uniform(.4, 1), g, g.normal(0, .25), .8)
    r = .33 + rullo * .012 + largo * .022 + medio * .02 + dita * .16 * np.exp(-((y - 1.1) / .3) ** 2) + stracci * .075 - mani * .05 + fondo * .34 + gomma * .14 + schizzi * .2 + stacchi * .5 + graffi * .15
    salva_normale(normale(h, P, ESALTA['smalto']), 'smalto_n.webp', lato=1024); salva_orm(cavita(h, 5, 700) * (1 - fondo * .25), np.clip(r, .12, .95), 0.0, 'smalto_orm.webp', 84)


def m_piastrelle():
    """Piastrelle bianche 15x15 lucide: ognuna un po' storta (i riflessi si spezzano), fuga grigia sporca, qualche cavillo."""
    P, K = 2.4, 16; g = np.random.default_rng(8); n = N; u = (np.arange(n, dtype=np.float32) + .5) / n * K; i = np.floor(u).astype(int); f = u - i; d = np.minimum(f, 1 - f) * P / K
    D = np.minimum(d[None, :], d[:, None]); I, J = np.meshgrid(i, i); fx, fy = np.meshgrid(f - .5, f - .5); T = lambda s, a=1.0: (g.standard_normal((K, K)) * s * a).astype(np.float32)[J, I]
    fuga = 1 - dolce(D, .0010, .0019); cus = -.00055 * (1 - dolce(D, .0012, .0062)); medio = rumore(n, 31, .06, .006, 1.2); largo = rumore(n, 32, .5, .08, 1.4); fine = rumore(n, 33, .006, .0015, .4)
    h = cus + (fx * T(.0060) + fy * T(.0060)) * P / K + T(.00016) + rumore(n, 34, .045, .012, 1.0) * 1.1e-5 + fine * 1.5e-6; h = np.where(fuga > .5, -.0014 + fine * 6e-5, h)
    cavillo = linee(n, 35, 420, 60, 1, 2.2) * (g.random((K, K)) < .10)[J, I] * (1 - fuga); scuro = dolce(largo + medio * .7, .2, 2.4)
    c = rgb(222, 224, 216) * (1 + T(.014) + medio * .006 + fine * .006)[..., None] * (1 + np.stack([T(.004), T(.002), T(.009)], -1)); c = mix(c, c * np.array([.95, .92, .80], np.float32), scuro * .55); c = mix(c, rgb(128, 118, 98), cavillo * .42)
    col_fuga = mix(rgb(158, 154, 143), rgb(92, 84, 70), dolce(medio * .8 + largo, -.6, 2.0)) * (1 + fine * .08)[..., None]; alone = (1 - dolce(D, .0015, .010)) * (1 - fuga); c = mix(c, c * np.array([.90, .87, .78], np.float32), alone * (.25 + .5 * scuro)); c = mix(c, col_fuga, fuga)
    r = .10 + medio * .012 + dolce(largo * .8 + rumore(n, 36, .12, .01, 1.2, (3, .5)) * .8, 0, 2.6) * .20 + leggi('acg/Fingerprints009/1K-JPG_Opacity.jpg', n) * .10 + T(.012); r = np.clip(np.where(fuga > .5, .86, r + cavillo * .1), .06, .95)
    salva_colore(c, 'piastrelle_c.webp', 82, 1024); salva_normale(normale(h, P, ESALTA['piastrelle']), 'piastrelle_n.webp', 90); salva_orm(np.clip(1 - fuga * .45 - alone * .10, 0, 1), r, 0.0, 'piastrelle_orm.webp', lato=1024)


# ---------------------------------------------------------------- pavimenti
def pulizia(n, P, seme, forza=1.0):
    """Come si consuma un pavimento lucidato: passate di straccio ad arco, zone opache di passaggio, gocce asciugate. Da sommare alla ruvidita'."""
    g = np.random.default_rng(seme); px = n / P; C = np.zeros((n, n), np.float32)
    for _ in range(int(26 * P)): segno(C, g.uniform(0, n), g.uniform(0, n), g.uniform(.5, 1.25) * px, g.uniform(.05, .16) * px, g.normal(0, .22) + g.integers(0, 2) * np.pi / 2 * (g.random() < .3), g.uniform(.35, 1), g, g.normal(0, .35), .75)
    macchie = dolce(rumore(n, seme + 1, .30, .03, 1.3), .1, 2.4); gocce = leggi('acg/SurfaceImperfections001/1K-JPG_Color.jpg', n); gocce = dolce(gocce, .25, .75)
    return (C * .085 + macchie * .13 + gocce * .05 + rumore(n, seme + 2, .02, .004, .8) * .010) * forza


def m_linoleum():
    """Linoleum marmorizzato in teli da 2 m, giunti saldati, consumato dalle ruote. Il telo corre lungo V (verticale nell'immagine)."""
    P = 4.0; n = N; px = n / P; g = np.random.default_rng(41); x, _ = assi_m(n, P); x = np.repeat(x, n, 0)
    vero = leggi('ph/linoleum_brown/linoleum_brown_diff_1k.jpg', None, True).mean(-1); vero = ripeti(vero / sfuma(vero, 40), 3, n); vero = vero if vero.shape == (n, n) else ridim(vero, n)
    c = np.broadcast_to(rgb(143, 140, 129), (n, n, 3)).copy(); toni = ((172, 168, 155), (112, 111, 104), (156, 151, 137), (186, 182, 169), (126, 122, 111), (92, 91, 86))      # scaglie calandrate, allungate lungo il telo
    for k, t in enumerate(toni): q = (.35, .45, .1, 1.05, .3, 1.35)[k]; c = mix(c, rgb(*t), dolce(rumore(n, 42 + k, .0052 + .0016 * (k % 3), .0013, .5, (.62, 1.9)), q, q + .55) * (.85, .75, .8, .75, .7, .6)[k])
    c *= (vero ** .8 * (1 + rumore(n, 49, .5, .1, 1.4) * .025 + rumore(n, 48, .06, .015, 1.2, (.6, 2)) * .02))[..., None]
    telo = (x > P / 2).astype(np.float32); c *= (1 + (telo - .5) * .035)[..., None]                         # i due teli non hanno mai lo stesso tono
    dg = np.minimum(np.abs(x - P / 2), np.minimum(x, P - x)); giunto = 1 - dolce(dg, .0018, .0034); orlo = (1 - dolce(dg, .002, .016)) * (.5 + .5 * dolce(rumore(n, 50, .06, .008, 1.0, (.3, 4)), -.8, 1.2))
    gomma = np.zeros((n, n), np.float32)
    for _ in range(130): segno(gomma, g.uniform(0, n), g.uniform(0, n), g.uniform(.03, .22) * px, g.uniform(.004, .022) * px, g.uniform(0, np.pi), g.uniform(.25, 1), g, g.normal(0, .2), .7)
    for _ in range(26): segno(gomma, g.uniform(0, n), g.uniform(0, n), g.uniform(.6, 1.7) * px, g.uniform(.008, .016) * px, np.pi / 2 + g.normal(0, .12), g.uniform(.12, .5), g, g.normal(0, .12), .5)      # ruote
    graffi = linee(n, 51, 240, .35 * px, 1, .5); polvere = dolce(rumore(n, 52, .20, .02, 1.3), .5, 2.6); usura = dolce(rumore(n, 53, .35, .04, 1.3, (.7, 1.8)), .2, 2.0)
    c = mix(c, c * np.array([.80, .77, .70], np.float32), np.clip(polvere * .5 + usura * .25, 0, 1)); c = mix(c, rgb(40, 38, 35), gomma * .58); c = mix(c, rgb(186, 182, 170), graffi * .20); c = mix(c, rgb(66, 61, 52), orlo * .42); c = mix(c, rgb(120, 118, 108), giunto * .85)
    h = rumore(n, 54, .16, .03, 1.5) * 2.4e-4 + rumore(n, 55, .006, .002, .5) * 7e-6 + giunto * 1.4e-4 - orlo * 5e-5 - graffi * 2e-5; r = .20 + pulizia(n, P, 56) + usura * .10 + polvere * .14 + gomma * .16 + graffi * .12 + orlo * .22
    salva_colore(c, 'linoleum_c.webp', 66); salva_normale(normale(h, P, ESALTA['linoleum']), 'linoleum_n.webp', 90, 1024); salva_orm(1 - orlo * .18, np.clip(r, .09, .92), 0.0, 'linoleum_orm.webp', 84)


def m_graniglia():
    """Marmette di graniglia 40x40 lucidate a piombo: ogni mattonella col suo tono, la sua grana e un'inclinazione appena diversa."""
    P, K = 2.4, 6; n = N; g = np.random.default_rng(61); F = leggi('ms/st_terrazzo_light/basecolor.bin', None, True)
    c = np.zeros((n, n, 3), np.float32); h = np.zeros((n, n), np.float32); bordi = np.round(np.arange(K + 1) * n / K).astype(int); lucido = np.zeros((n, n), np.float32)
    for a in range(K):
        for b in range(K):
            y0, y1, x0, x1 = bordi[a], bordi[a + 1], bordi[b], bordi[b + 1]; L = 1180; X, Y = g.integers(60, 4096 // 3 - L - 60) + 4096 // 3 * g.integers(0, 3), g.integers(60, 2048 - L - 60) + 2048 * g.integers(0, 2)
            t = F[Y:Y + L, X:X + L]; t = np.rot90(t, g.integers(0, 4)); t = t[:, ::-1] if g.random() < .5 else t; t = np.stack([np.asarray(Image.fromarray(t[..., k]).resize((x1 - x0, y1 - y0), Image.LANCZOS)) for k in range(3)], -1); q = g.normal(0, .035)
            c[y0:y1, x0:x1] = t * (1 + q) * (1 + g.normal(0, .004, 3)); lucido[y0:y1, x0:x1] = g.normal(0, .030); yy, xx = np.mgrid[y0:y1, x0:x1]; h[y0:y1, x0:x1] = ((xx - (x0 + x1) / 2) * g.normal(0, .0026) + (yy - (y0 + y1) / 2) * g.normal(0, .0026)) * P / n
    c = np.maximum(c, 0) ** 1.12 * .72; gr = c.mean(-1, keepdims=True); c = gr + (c - gr) * .8; lum = c.mean(-1); grana = lum - sfuma(lum, 5); u = (np.arange(n) + .5) / n * K; f = np.abs(u - np.round(u)) * P / K; D = np.minimum(f[None], f[:, None]).astype(np.float32); D = D + rumore(n, 62, .012, .002, .8) * 2.0e-4
    fuga = 1 - dolce(D, .0007, .0015); alone = 1 - dolce(D, .001, .010); medio = rumore(n, 63, .05, .005, 1.2); largo = rumore(n, 64, .5, .06, 1.4); sporco = dolce(largo * .7 + medio * .7, .1, 2.6); gomma = np.zeros((n, n), np.float32); px = n / P
    for _ in range(80): segno(gomma, g.uniform(0, n), g.uniform(0, n), g.uniform(.03, .20) * px, g.uniform(.003, .018) * px, g.uniform(0, np.pi), g.uniform(.25, 1), g, g.normal(0, .2), .7)
    graffi = linee(n, 65, 160, .22 * px, 1, .5); rotti = dolce(rumore(n, 66, .02, .003, 1.0) + (1 - dolce(D, 0, .012)) * 1.35, 3.0, 3.25)
    c = mix(c, c * np.array([.80, .76, .67], np.float32), np.clip(sporco * .60 + alone * .45, 0, 1)); c = mix(c, rgb(36, 34, 32), gomma * .5); c = mix(c, rgb(66, 60, 51), np.clip(fuga + rotti, 0, 1)); c = mix(c, rgb(214, 210, 200), graffi * .10)
    h += rumore(n, 67, .05, .012, 1.2) * 1.4e-5 + grana * 2.0e-5; h = np.where(fuga > .5, -.0006, h) - rotti * .0008; r = .17 + lucido + pulizia(n, P, 68, .85) + sporco * .16 + alone * .10 + gomma * .16 + graffi * .10; r = np.where(fuga > .5, .85, r) + rotti * .5
    salva_colore(c, 'graniglia_c.webp', 80); salva_normale(normale(h, P, ESALTA['graniglia']), 'graniglia_n.webp', 90, 1024); salva_orm(1 - fuga * .4, np.clip(r, .07, .95), 0.0, 'graniglia_orm.webp', 84)


def m_controsoffitto():
    """Sedici pannelli 60x60 in fibra minerale (4 x 4), ognuno diverso: forellini, solchi, macchie d'acqua. Gli ultimi quattro sono lisci, lavabili."""
    P, K = 2.4, 4; n = N; s = n // K; g = np.random.default_rng(71); c = np.zeros((n, n, 3), np.float32); h = np.zeros((n, n), np.float32); r = np.zeros((n, n), np.float32); m = 3; import cv2
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32); D = np.minimum(np.minimum(xx, s - 1 - xx), np.minimum(yy, s - 1 - yy)) / s * .6
    for k in range(K * K):
        a, b = divmod(k, K); liscio = k >= 12; fori = np.zeros((s * m, s * m), np.float32); base = rumore(s, 700 + k, .5, .05, 1.3); fine = rumore(s, 720 + k, .02, .004, .6)
        if not liscio:
            for _ in range(2600): q = g.uniform(6, s - 6, 2) * m; cv2.circle(fori, (int(q[0]), int(q[1])), int(g.integers(1, 4)), float(g.uniform(.5, 1)), -1, cv2.LINE_AA)
            for _ in range(430):                                       # solchi: piccoli bruchi irregolari
                q = g.uniform(8, s - 8, 2) * m; an = g.normal(0, .5); pts = [q.copy()]
                for _ in range(int(g.integers(3, 9))): an += g.normal(0, .55); q = q + np.array([np.cos(an), np.sin(an)]) * g.uniform(3, 7); pts.append(q.copy())
                cv2.polylines(fori, [np.round(np.array(pts) * 16).astype(np.int32)], False, float(g.uniform(.6, 1)), int(g.integers(2, 6)), cv2.LINE_AA, 4)
        fori = cv2.resize(fori, (s, s), interpolation=cv2.INTER_AREA); macchia = np.zeros((s, s), np.float32); anello = macchia.copy()
        if k in (3, 6, 9):                                             # acqua: aloni con l'orlo bruno
            for q in range({3: 3, 6: 4, 9: 2}[k]):
                cx, cy, R = g.uniform(.1, .9, 2).tolist() + [g.uniform(.13, .40)]; d = np.hypot(xx / s - cx, yy / s - cy) / R + rumore(s, 740 + k * 7 + q, .6, .02, 1.5) * .13; dentro = 1 - dolce(d, .985, 1.0)
                macchia = np.maximum(macchia, dentro * (.45 + .3 * dolce(rumore(s, 750 + k + q, .3, .03, 1.2), -1, 1.5))); anello = np.maximum(anello, dentro * np.exp(-np.clip(1 - d, 0, 9) / .055) * (.45 + .55 * dolce(rumore(s, 760 + k * 5 + q, .4, .05, 1), -1.2, 1.0)))
        t = rgb(214, 212, 203) if not liscio else rgb(222, 222, 216); t = t * (1 + g.normal(0, .016) + base * .010 + fine * .012)[..., None]; t = mix(t, rgb(96, 92, 84), fori * .80); t = mix(t, rgb(186, 164, 124), macchia * .5); t = mix(t, rgb(120, 84, 44), anello * .72)
        if k == 9: t = mix(t, rgb(60, 58, 48), dolce(rumore(s, 790, .06, .006, 1.0) + macchia * 1.1, 2.1, 3.0) * .75)             # muffa
        t = mix(t, t * np.array([.84, .81, .74], np.float32), (1 - dolce(D, .002, .022)) * .6); y0, x0 = a * s, b * s
        c[y0:y0 + s, x0:x0 + s] = t; h[y0:y0 + s, x0:x0 + s] = -fori * .0011 + (fine * 3.0e-5 if not liscio else fine * 4e-6) + base * 1.2e-4 - macchia * 3e-4 + rumore(s, 780 + k, 1.0, .3, 2) * 5e-4; r[y0:y0 + s, x0:x0 + s] = (.93 if not liscio else .55) - macchia * .06
    salva_colore(c, 'controsoffitto_c.webp', 80); salva_normale(normale(h, P, ESALTA['controsoffitto']), 'controsoffitto_n.webp', 88, 1024)


# ---------------------------------------------------------------- legno, metalli, porte
ASSI = ((240, 294, 62, 706), (80, 125, 72, 682), (815, 865, 346, 904), (608, 659, 6, 698), (868, 916, 130, 736), (713, 759, 156, 766))   # tavole intere nella foto (in millesimi: y0, y1, x0, x1)


def m_legno():
    """Sei tavole da cantiere usate, una per fascia (2048 x 160 punti: 2,2 m x 17 cm); in fondo una fascia di legno di testa e, a destra (da 1900), il ferro dei chiodi."""
    B = leggi('ms/th_raw_plank_wall/basecolor.bin', None, True); H = leggi('ms/th_raw_plank_wall/height.bin'); R = leggi('ms/th_raw_plank_wall/roughness.bin'); W, F = 2048, 160; c = np.zeros((1024, W, 3), np.float32); h = np.zeros((1024, W), np.float32); r = np.full((1024, W), .8, np.float32)
    def taglia(a, q, w, k):
        y0, y1, x0, x1 = [int(v / 1000 * 4096) for v in q]; t = a[y0:y1, x0:x1]; f = lambda m: np.asarray(Image.fromarray(m).resize((w, k), Image.LANCZOS)); return np.stack([f(t[..., i]) for i in range(3)], -1) if a.ndim == 3 else f(t)
    for i, q in enumerate(ASSI): y = i * F; c[y:y + F] = taglia(B, q, W, F); h[y:y + F] = taglia(H, q, W, F); r[y:y + F] = taglia(R, q, W, F)
    testa = rumore((64, W), 81, .5, .004, .9, (1, .15)); c[960:] = rgb(142, 110, 74) * (1 + testa * .16)[..., None]; c[960:, 1900:] = rgb(104, 88, 76) * (1 + testa[:, 1900:] * .3)[..., None]; g = c.mean(-1, keepdims=True); c = g + (c - g) * .74; c = np.clip(c, 0, 1) ** 1.06 * .86
    sporco = dolce(rumore((1024, W), 82, .5, .01, 1.3, (3, .8)), -.2, 2.6); c = mix(c, c * np.array([.62, .57, .50], np.float32), sporco * .7); u = c.mean(-1); c = np.maximum(c, 0)
    a = (h - sfuma(h, 14)) * .010 + (u - sfuma(u, 3)) * .0022; salva_colore(c, 'legno_c.webp', 84); salva_normale(normale(a, 2.2, 1.0, 1.1), 'legno_n.webp', 88); salva_orm(cavita(a, 6, 260), np.clip(r * .55 + .42, .5, .95), 0.0, 'legno_orm.webp', 80)


def m_metallo():
    """Lamiera verniciata a forno, bianca, vissuta: si colora con la tinta. Ripetizione 1 m."""
    n = 1024; P = 1.0; buccia = rumore(n, 91, .010, .003, .6); medio = rumore(n, 92, .12, .008, 1.2); largo = rumore(n, 93, .6, .1, 1.3); segni = linee(n, 94, 90, 150, 1, .4); gocce = leggi('acg/SurfaceImperfections012/1K-JPG_Color.jpg', n)
    colpi = dolce(rumore(n, 95, .03, .002, 1.3) + rumore(n, 96, .4, .1, 1) * .5, 3.55, 3.7); orlo = np.clip(sfuma(colpi, 2.5) * 2 - colpi, 0, 1); sporco = dolce(largo + medio * .5, -.4, 3.0)
    c = rgb(226, 226, 221) * (1 + medio * .010 + largo * .012 + buccia * .004)[..., None]; c = mix(c, c * np.array([.82, .77, .66], np.float32), np.clip(sporco * .5 + gocce * .2, 0, 1)); c = mix(c, rgb(120, 118, 112), segni * .35); c = mix(c, rgb(104, 62, 38), np.clip(colpi + orlo * .45, 0, 1) * .85)
    h = buccia * 6e-6 - colpi * 9e-5 - segni * 1.5e-5; r = .36 + medio * .02 + sporco * .16 + gocce * .12 + segni * .12 + colpi * .45 + leggi('acg/Fingerprints009/1K-JPG_Opacity.jpg', n) * .10
    salva_colore(c, 'metallo_c.webp', 82); salva_normale(normale(h, P, ESALTA['metallo']), 'metallo_n.webp', 88); salva_orm(1.0, np.clip(r, .15, .95), 0.0, 'metallo_orm.webp', 82)


def m_acciaio():
    """Acciaio inox satinato: righe orizzontali fini, ditate, graffi. Ripetizione 60 cm."""
    n = 1024; P = .6; fine = rumore(n, 101, .5, .0012, .25, (40, .8)); fine /= fine.std(); medio = rumore(n, 102, .15, .01, 1.2); segni = linee(n, 103, 160, 170, 1, .7); dita = leggi('acg/Fingerprints009/1K-JPG_Opacity.jpg', n); stracci = leggi('acg/Smear002/1K-JPG_Color.jpg', n); stracci = dolce(stracci, .02, .35)
    c = rgb(196, 197, 196) * (1 + fine * .022 + medio * .006)[..., None]; c = mix(c, c * np.array([.90, .88, .84], np.float32), np.clip(dita * .30 + stracci * .15, 0, 1)); h = fine * 1.0e-6 - segni * 5e-6
    r = .31 + fine * .022 + medio * .006 + dita * .09 + stracci * .045 + segni * .10; salva_colore(c, 'acciaio_c.webp', 80); salva_normale(normale(h, P, ESALTA['acciaio']), 'acciaio_n.webp', 86); salva_orm(1.0, np.clip(r, .16, .8), 1.0, 'acciaio_orm.webp', 80)


def m_ferro():
    """Ferro verniciato e arrugginito: tubi, grate, staffe del locale tecnico. Ripetizione 1 m."""
    d = 'acg/PaintedMetal010/1K-JPG_'; n = 1024; c = leggi(d + 'Color.jpg', n, True); r = leggi(d + 'Roughness.jpg', n); m = leggi(d + 'Metalness.jpg', n); h = leggi(d + 'Displacement.jpg', n); g = c.mean(-1, keepdims=True); c = g + (c - g) * .75
    salva_colore(c * .92, 'ferro_c.webp', 82); salva_normale(normale(h, 1.0, .0022), 'ferro_n.webp', 86); salva_orm(cavita(h, 8, 1.5), np.clip(r * .8 + .15, .2, .95), m * .5, 'ferro_orm.webp', 80)


PORTE = dict(laminato=(0, 0, 1117, 2048, 1.2, 2.2), lamiera=(1117, 0, 2048, 2048, 1.0, 2.2))      # punti (x0, y0, x1, y1) e metri coperti


def m_porte():
    """Due facce di porta: laminato ocra consumato (reparti) e lamiera verniciata (locale tecnico). Lo sporco sta dove si tocca, si spinge e si sbatte."""
    n = 2048; g = np.random.default_rng(111); c = np.zeros((n, n, 3), np.float32); h = np.zeros((n, n), np.float32); r = np.zeros((n, n), np.float32); buccia, medio, largo = rumore(n, 112, .004, .0014, .6), rumore(n, 113, .09, .006, 1.2), rumore(n, 114, .5, .08, 1.3)
    for nome, (x0, y0, x1, y1, L, A) in PORTE.items():
        w, k = x1 - x0, y1 - y0; q = (slice(y0, y1), slice(x0, x1)); px = k / A; X = (np.arange(w, dtype=np.float32) + .5)[None] / w * L; Y = A - (np.arange(k, dtype=np.float32) + .5)[:, None] / k * A; X, Y = np.broadcast_to(X, (k, w)), np.broadcast_to(Y, (k, w)); B, M, G = buccia[q], medio[q], largo[q]
        gomma, graffi = np.zeros((k, w), np.float32), np.zeros((k, w), np.float32)
        for lo, hi, m in ((.03, .32, 70), (.36, .62, 26), (.78, 1.02, 40)):
            for _ in range(m): segno(gomma, g.uniform(0, w), k - g.uniform(lo, hi) * px, g.uniform(.04, .5) ** 1.3 * px * 1.5 + 6, g.uniform(.002, .014) * px + 1, g.normal(0, .05), g.uniform(.2, 1), g, g.normal(0, .03))
        for _ in range(60): segno(graffi, g.uniform(0, w), k - g.uniform(.05, 1.3) * px, g.uniform(.02, .30) * px, g.uniform(1.2, 2.4), g.normal(0, .5), g.uniform(.4, 1), g, g.normal(0, .05), .3)
        orlo = np.minimum(np.minimum(X, L - X), np.minimum(Y, A - Y)); basso = np.exp(-Y / .06) * .8 + np.exp(-Y / .25) * .35 * dolce(M, -.6, 1.8); mani = np.exp(-((Y - 1.12) / .22) ** 2) * dolce(sfuma(M, 9) * 1.4 + G * .8, -1.6, 2.6); rotto = dolce(rumore((k, w), 115, .03, .002, 1.2) + np.exp(-orlo / .007) * 2.6 + np.exp(-Y / .02) * .8, 3.0, 3.2)
        if nome == 'laminato': base = rgb(156, 122, 84); vena = rumore((k, w), 116, .4, .002, .8, (.25, 6)); t = base * (1 + vena * .035 + M * .012 + G * .02)[..., None]; sotto = rgb(98, 74, 52); rr = .38 + B * .008 + M * .015; hh = B * 7e-6 + vena * 5e-6
        else: base = rgb(126, 134, 131); t = base * (1 + M * .014 + G * .03)[..., None]; sotto = rgb(92, 58, 38); rr = .42 + B * .012 + M * .02; hh = B * 1.4e-5 + rumore((k, w), 117, .2, .05, 1.4) * 1.2e-4
        t = mix(t, t * np.array([.66, .60, .52], np.float32), np.clip(mani * .42 + G.clip(0, 2) * .12, 0, 1)); t = mix(t, rgb(52, 46, 39), np.clip(basso * .75, 0, 1)); t = mix(t, rgb(34, 32, 30), gomma * .55); t = mix(t, rgb(206, 192, 168) if nome == 'laminato' else rgb(168, 170, 168), graffi * .35); t = mix(t, sotto * (1 + M[..., None] * .15), rotto)
        c[q] = t; h[q] = hh - rotto * 5e-4 - graffi * 4e-5; r[q] = np.clip(rr + mani * -.06 + basso * .25 + gomma * .15 + graffi * .15 + rotto * .4, .15, .95)
    salva_colore(c, 'porte_c.webp', 82); salva_normale(normale(h, 2.2, ESALTA['porte']), 'porte_n.webp', 88, 1024); salva_orm(1.0, r, 0.0, 'porte_orm.webp', 82, 1024)


# ---------------------------------------------------------------- locale tecnico, soletta, esterno
def m_cemento():
    """Pavimento industriale in cemento liscio con macchie d'olio, crepe e aloni d'acqua. Ripetizione 3 m."""
    n = N; P = 3.0; c = leggi('ms/th_concrete_floor_worn_001/basecolor.bin', n, True); h = leggi('ms/th_concrete_floor_worn_001/height.bin', n); r = leggi('ms/th_concrete_floor_worn_001/roughness.bin', n); g = c.mean(-1, keepdims=True); c = g + (c - g) * .7
    olio = dolce(rumore(n, 121, .09, .012, 1.7) + rumore(n, 122, .4, .1, 1) * .7, 2.0, 3.6); umido = dolce(rumore(n, 123, .45, .05, 2.0), .3, 1.9); c = np.clip(c * 1.75, 0, .5); c = mix(c, c * .45, olio * .8); c = mix(c, c * np.array([.70, .70, .72], np.float32), umido * .7)
    salva_colore(c, 'cemento_c.webp', 78); salva_normale(normale(h, P, .006), 'cemento_n.webp', 86, 1024); salva_orm(cavita(h, 8, 1.2), np.clip(r * .72 + .10 - olio * .20 - umido * .22, .16, .95), 0.0, 'cemento_orm.webp', 80, 1024)


def m_grezzo():
    """Cemento a vista: soletta sopra il controsoffitto e muro di cinta. Ripetizione 2,5 m."""
    f = 'acg/Concrete034/1K-JPG_'; n = 1024; c = leggi(f + 'Color.jpg', n, True); c = piatto(c, 90) * .62; h = leggi(f + 'Displacement.jpg', n) if os.path.exists(os.path.join(FONTI, f + 'Displacement.jpg')) else c.mean(-1); salva_colore(c, 'grezzo_c.webp', 78); salva_normale(normale(h, 2.5, .012), 'grezzo_n.webp', 84)


def m_blocchi():
    """Muro di blocchi pitturato, chiaro: la tinta fa la fascia scura in basso. Blocchi 40 x 20 cm, ripetizione 2,4 m."""
    n = N; P = 2.4; g = np.random.default_rng(131); u = (np.arange(n, dtype=np.float32) + .5) / n * P; Y, X = np.meshgrid(P - u, u, indexing='ij'); riga = np.floor(Y / .2).astype(int); sf = (riga % 2) * .2; q = (X + sf) / .4; col = np.floor(q).astype(int) % 6; fx = np.abs(q - np.round(q)) * .4; fy = np.abs(Y / .2 - np.round(Y / .2)) * .2
    D = np.minimum(fx, fy) + rumore(n, 132, .01, .002, .8) * 6e-4; malta = 1 - dolce(D, .0045, .0085); T = g.standard_normal((12, 6)).astype(np.float32)[riga % 12, col]; poro = rumore(n, 133, .006, .0016, .5); medio, largo = rumore(n, 134, .10, .008, 1.2), rumore(n, 135, .5, .08, 1.4); buchi = dolce(poro + rumore(n, 136, .003, None, 0) * .5, 1.8, 2.4) * (1 - malta)
    h = -malta * .0035 + T * 3e-4 + poro * 1.1e-4 - buchi * 8e-4; sale = dolce(medio + largo * .8, 1.2, 2.8); c = rgb(196, 192, 180) * (1 + T * .012 + medio * .02 + largo * .02 + poro * .012)[..., None]; c = mix(c, c * np.array([.72, .68, .60], np.float32), np.clip(malta * .35 + buchi * .7 + dolce(largo, .4, 2.4) * .5, 0, 1)); c = mix(c, rgb(214, 211, 204), sale * .5)
    salva_colore(c, 'blocchi_c.webp', 78); salva_normale(normale(h, P, 1.0), 'blocchi_n.webp', 86, 1024); salva_orm(cavita(h, 9, 130), np.clip(.66 + medio * .04 + malta * .15 + buchi * .2, .4, .98), 0.0, 'blocchi_orm.webp', 78, 1024)


def m_asfalto():
    """Piazzale bagnato: asfalto scuro con pozzanghere lisce. Ripetizione 5 m."""
    n = 1024; P = 5.0; c = ripeti(leggi('acg/Asphalt025C/1K-JPG_Color.jpg', None, True), 2, n); h = ripeti(leggi('acg/Asphalt025C/1K-JPG_Displacement.jpg'), 2, n); acqua = dolce(rumore(n, 141, .40, .03, 1.7), .25, .55); c = c * .34; c = mix(c, c * .45, acqua)
    salva_colore(c, 'asfalto_c.webp', 72); salva_normale(normale(h * (1 - acqua), P, .010), 'asfalto_n.webp', 82); salva_orm(1.0, np.clip(.62 - acqua * .56 + rumore(n, 142, .05, .01, 1) * .03, .05, .9), 0.0, 'asfalto_orm.webp', 78)


def m_notte():
    """Fondale: cielo coperto e nebbia, file di alberi, tetti lontani, due lampioni annegati nella foschia; dalla meta' in su e' buio."""
    from PIL import ImageDraw, ImageFilter
    W, H = 2048, 512; g = np.random.default_rng(151); y = (np.arange(H, dtype=np.float32) + .5)[:, None] / H; nuvole = rumore((H, W), 152, .25, .02, 1.6, (2.2, .6)); c = np.ones((H, W, 3), np.float32) * (np.array([.0075, .0105, .0165], np.float32) * (.12 + 1.1 * np.clip((y - .50) / .40, 0, 1) ** 1.3)[..., None]) * (1 + nuvole * .16)[..., None]
    def rami(d, x, z, a, l, s, k):
        x1, z1 = x + np.cos(a) * l, z - np.sin(a) * l; d.line([(x, z), (x1, z1)], fill=255, width=max(1, int(s)))
        if k: [rami(d, x + (x1 - x) * t, z + (z1 - z) * t, a + g.normal(0, .55), l * g.uniform(.5, .8), s * .62, k - 1) for t in (g.uniform(.45, .8), g.uniform(.7, 1), 1.0)]
    for strato, (quanti, alto, tono) in enumerate(((150, 74, .66), (54, 118, .36))):
        M = Image.new('L', (W, H), 0); d = ImageDraw.Draw(M); suolo = int(H * (.86 + .03 * strato)); d.rectangle([0, suolo, W, H], fill=255)
        if strato == 0:
            for _ in range(16): x = g.uniform(0, W); w = g.uniform(60, 190); k = g.uniform(26, 70); d.rectangle([x, suolo - k, x + w, H], fill=255); d.polygon([(x - 6, suolo - k), (x + w / 2, suolo - k - w * .16), (x + w + 6, suolo - k)], fill=255)
        for _ in range(quanti): x = g.uniform(0, W); rami(d, x, suolo + 4, np.pi / 2 + g.normal(0, .06), alto * g.uniform(.22, .62), 2.5 + strato * 2, 6)
        m = np.asarray(M.filter(ImageFilter.GaussianBlur(1.6 - strato * .7)), np.float32) / 255; c = mix(c, c * tono, m)
    for x, z, f in ((330, 330, 1.0), (1420, 345, .7), (1010, 372, .35)):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); dx = np.minimum(np.abs(xx - x), W - np.abs(xx - x)); d = np.hypot(dx, yy - z); c = np.where(((dx < 1.6) & (yy > z) & (yy < H * .90))[..., None], c * .3, c); c = c + (np.exp(-d / 70) * .016 + np.exp(-(d / 3.2) ** 2) * .8 + .06 / (1 + (d / 9) ** 2.4))[..., None] * f * np.array([1.0, .78, .50], np.float32)
    salva_colore(np.clip(c * 14, 0, 1), 'notte_c.webp', 80)


def m_vetro():
    """Vetro sporco: aloni, colature, polvere sui bordi (1 m) e vetro retinato con la rete dentro (40 cm). L'alfa dice quanto si vede lo sporco."""
    n = 1024; aloni = dolce(leggi('acg/SurfaceImperfections003/1K-JPG_Color.jpg', n), .06, .5); gocce = leggi('acg/SurfaceImperfections012/1K-JPG_Color.jpg', n); colate = leggi('acg/Leaking003/1K-JPG_Opacity.jpg', n); dita = leggi('acg/Fingerprints009/1K-JPG_Opacity.jpg', n); a = np.clip(.15 + aloni * .22 + gocce * .16 + colate * .10 + dita * .06, 0, .7)
    c = mix(np.broadcast_to(rgb(28, 32, 33), (n, n, 3)), rgb(122, 120, 110), np.clip(aloni * .6 + gocce * .8 + colate * .4, 0, 1)); salva_colore(c, 'vetro_c.webp', 78, None, a)
    q = (np.arange(n, dtype=np.float32) + .5) / n * 32; f = np.abs(q - np.round(q)) * .4 / 32; D = np.minimum(f[None], f[:, None]) + rumore(n, 161, .03, .006, 1) * 6e-5; filo = 1 - dolce(D, .00022, .00055); a2 = np.clip(.18 + aloni * .10 + dita * .08 + filo * .75, 0, .95); c2 = mix(mix(np.broadcast_to(rgb(30, 36, 35), (n, n, 3)), rgb(120, 122, 114), aloni * .5), rgb(70, 72, 70), filo); salva_colore(c2, 'vetro_rete_c.webp', 82, None, a2)


def m_neon():
    """Vetro luminoso delle lampade: piu' scuro ai bordi, con la polvere e gli insetti morti che ci stanno sempre."""
    n = 256; g = np.random.default_rng(171); q = np.abs((np.arange(n) + .5) / n - .5) * 2; b = np.maximum(q[None], q[:, None]); a = 1 - .30 * dolce(b, .72, 1.0) + rumore(n, 172, .5, .08, 1.2) * .012; m = np.zeros((n, n), np.float32)
    for _ in range(26): segno(m, g.uniform(12, n - 12), g.uniform(n * .55, n - 6), g.uniform(3, 7), g.uniform(1.4, 2.6), g.uniform(0, 3), g.uniform(.3, .9), g)
    salva_colore((a * (1 - m * .8))[..., None] * np.array([1.0, .995, .97], np.float32), 'neon_c.webp', 84)


# ---------------------------------------------------------------- definizioni per il gioco (dati/materiali.json)
def _d(base, passo, suono, tinta=(1, 1, 1), ruvido=1.0, metallo=0.0, forza=1.0, c=True, n=True, orm=True, **altro):
    d = dict(tinta=list(tinta), ruvido=ruvido, metallo=metallo, alfa='no', passo=passo, suono=suono)
    if c: d['colore'] = f'materiali/{base if c is True else c}_c.webp'
    if n: d['normale'] = f'materiali/{base}_n.webp'; d['normaleForza'] = round(forza / ESALTA.get(base, 1), 4)
    if orm: d['orm'] = f'materiali/{base}_orm.webp'
    return {**d, **altro}


VERNICE = dict(base='metallo', passo=1.0, forza=1.2)
MATERIALI = dict(
    intonaco=_d('intonaco', 2.6, 'intonaco', forza=1.8), smalto_verde=_d('smalto', 2.6, 'intonaco', c='smalto_verde', forza=1.5), smalto_crema=_d('smalto', 2.6, 'intonaco', c='smalto_crema', forza=1.5),
    piastrelle=_d('piastrelle', 2.4, 'piastrella', forza=1.4), linoleum=_d('linoleum', 4.0, 'linoleum', forza=1.5), linoleum_verde=_d('linoleum', 4.0, 'linoleum', (.70, .90, .80), forza=1.5), graniglia=_d('graniglia', 2.4, 'piastrella', forza=1.5),
    controsoffitto=_d('controsoffitto', 2.4, 'carta', ruvido=.94, orm=False), cemento=_d('cemento', 3.0, 'intonaco'), grezzo=_d('grezzo', 2.5, 'intonaco', ruvido=.93, orm=False), blocchi=_d('blocchi', 2.4, 'intonaco'), blocchi_scuri=_d('blocchi', 2.4, 'intonaco', (.30, .40, .38), ruvido=.7),
    bianco=_d(suono='metallo', tinta=(.88, .88, .85), **VERNICE), telaio=_d(suono='metallo', tinta=(.085, .165, .170), ruvido=.95, **VERNICE), grigio=_d(suono='metallo', tinta=(.36, .39, .39), **VERNICE), filetto=_d(suono='intonaco', tinta=(.060, .135, .135), ruvido=.95, **VERNICE), veneziana=_d(suono='metallo', tinta=(.74, .70, .58), doppio=True, **VERNICE),
    plastica=_d(suono='plastica', tinta=(.80, .79, .73), ruvido=1.05, **VERNICE), gomma=_d(suono='plastica', tinta=(.125, .165, .165), ruvido=1.45, **VERNICE), cavo=_d(suono='plastica', tinta=(.018, .018, .020), ruvido=1.4, **VERNICE), rosso=_d(suono='metallo', tinta=(.42, .030, .024), ruvido=.95, **VERNICE), sguscia=_d('linoleum', 4.0, 'linoleum', (.52, .56, .55), ruvido=1.15, forza=1.5),
    acciaio=_d('acciaio', .6, 'metallo', metallo=1.0, forza=1.2), alluminio=_d('acciaio', .6, 'metallo', (.80, .80, .79), ruvido=1.35, metallo=.95, forza=1.0), ferro=_d('ferro', 1.0, 'metallo', (.62, .66, .64)), tubo_rosso=_d('ferro', 1.0, 'metallo', (.55, .065, .045)), tubo_verde=_d('ferro', 1.0, 'metallo', (.13, .30, .19)), tubo_giallo=_d('ferro', 1.0, 'metallo', (.62, .42, .06)),
    porte=_d('porte', 2.2, 'legno', forza=1.4), legno=_d('legno', 2.2, 'legno'), vetro=_d('vetro', 1.0, 'vetro', ruvido=.10, n=False, orm=False, alfa='sfuma', doppio=True), vetro_rete=_d('vetro_rete', .4, 'vetro', ruvido=.12, n=False, orm=False, alfa='sfuma', doppio=True),
    cartelli=_d('cartelli', 1.0, 'plastica', ruvido=.42, n=False, orm=False), strisce=_d('strisce', 2.0, 'linoleum', ruvido=.36, n=False, orm=False, alfa='sfuma'), sangue=_d('sangue', 1.5, 'linoleum', alfa='sfuma'), sporco=_d('sporco', 1.6, 'intonaco', ruvido=.82, n=False, orm=False, alfa='sfuma'), danni=_d('danni', 1.1, 'intonaco', ruvido=.92, orm=False, alfa='sfuma'),
    asfalto=_d('asfalto', 5.0, 'intonaco'), notte=_d('notte', 1.0, 'intonaco', (0, 0, 0), c=False, n=False, orm=False, emissiva='materiali/notte_c.webp', emissivo=[.075, .075, .075]),
    neon=_d('neon', .6, 'vetro', (.80, .81, .78), ruvido=.35, n=False, orm=False, emissiva='materiali/neon_c.webp', emissivo=[11.2, 12.6, 13.0]), neon_emergenza=_d('neon', .3, 'vetro', (.80, .81, .78), ruvido=.35, n=False, orm=False, emissiva='materiali/neon_c.webp', emissivo=[5.2, 5.6, 5.0]),
    neon_spento=_d('neon', .6, 'vetro', (.62, .63, .61), ruvido=.35, n=False, orm=False), neon_vasca=_d('neon', .6, 'metallo', (.80, .81, .80), ruvido=.30, n=False, orm=False, emissivo=[1.75, 1.98, 2.05]), taglio_vetro=_d(suono='vetro', tinta=(.24, .36, .32), ruvido=.35, **VERNICE),
    uscita=_d('uscita', .42, 'plastica', (.5, .5, .5), ruvido=.35, n=False, orm=False, emissiva='materiali/uscita_c.webp', emissivo=[1.7, 4.6, 2.9]))


def scrivi_definizioni():
    f = os.path.join(GIOCO, 'dati', 'materiali.json'); json.dump(MATERIALI, open(f, 'w'), indent=1, ensure_ascii=False); T = {v for d in MATERIALI.values() for k, v in d.items() if k in ('colore', 'normale', 'orm', 'emissiva')}; manca = [t for t in sorted(T) if not os.path.exists(os.path.join(GIOCO, 'assets', t))]
    print(f'{f}: {len(MATERIALI)} materiali, {len(T)} texture, {sum(os.path.getsize(os.path.join(GIOCO, "assets", t)) for t in T if t not in manca) / 1e6:.1f} MB' + (f'; mancano {manca}' if manca else ''))


if __name__ == '__main__':
    fatte = {k[2:]: f for k, f in list(globals().items()) if k.startswith('m_')}; scelte = sys.argv[1:] or list(fatte)
    for k in scelte: t = time.time(); print('##', k, flush=True); fatte[k](); print(f'   {time.time() - t:.0f} s', flush=True)
    scrivi_definizioni()
