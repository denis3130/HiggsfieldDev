"""Superfici degli arredi medici: ogni punto della texture conosce la sua posizione vera (metri), e qui diventa colore, ruvidita', metallo, rilievo.

Nome di una superficie: «tipo:#colore|voce=valore|...», per esempio «abs:#d9dad3|graffi=.5». I colori sono sRGB.
Foto dei materiali: ambientCG (CC0). Polvere, graffi, sporco negli angoli e spigoli consumati sono calcolati sulla forma.
"""
import math, os
import cv2
import numpy as np

CARTELLE = ['/opt/asset/arredi_medici/acg', '/opt/asset/guscio/acg']


def foto(nome, mappa='Color'):
    """Percorso di una mappa ambientCG."""
    for b in CARTELLE:
        d = f'{b}/{nome}'
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if mappa in f and f.endswith('.jpg'): return f'{d}/{f}'
    raise FileNotFoundError(f'{nome} {mappa}')


def esa(c):
    c = c.lstrip('#'); return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def sale(x, a, b):
    """0 sotto `a`, 1 sopra `b`, morbido in mezzo (anche al contrario, se a > b)."""
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- rumore e foto

_VOL, _FOTO = {}, {}


def rumore(P, scala, ottave=4, seme=0, allunga=(1, 1, 1), ruvido=.5):
    """Rumore morbido 0..1 nello spazio; `scala` = macchie al metro."""
    n = 32; tot = np.zeros(len(P), np.float32); amp, som = 1.0, 0.0
    for o in range(ottave):
        k = (seme * 31 + o) % 977
        if k not in _VOL: _VOL[k] = np.random.default_rng(1000 + k).random((n, n, n), dtype=np.float32).reshape(-1)
        V = _VOL[k]; f = scala * 2 ** o; Q = [(P[:, a] * (allunga[a] * f) + 7.13 * (a + 1) + k * .37).astype(np.float32) for a in range(3)]
        I = [np.floor(q) for q in Q]; F = [q - i for q, i in zip(Q, I)]; F = [x * x * (3 - 2 * x) for x in F]; I = [i.astype(np.int32) % n for i in I]; J = [(i + 1) % n for i in I]
        r = 0
        for a, wa in ((I[0], 1 - F[0]), (J[0], F[0])):
            for b, wb in ((I[1], 1 - F[1]), (J[1], F[1])):
                ab = (a * n + b) * n; w = wa * wb; r = r + w * (V[ab + I[2]] * (1 - F[2]) + V[ab + J[2]] * F[2])
        tot += r * amp; som += amp; amp *= ruvido
    x = tot / som; return np.clip((x - .5) * (1 + .28 * (ottave - 1)) + .5, 0, 1)


def immagine(nome, mappa='Color'):
    k = (nome, mappa)
    if k not in _FOTO:
        a = cv2.imread(foto(nome, mappa) if not nome.startswith('/') else nome, cv2.IMREAD_COLOR); _FOTO[k] = cv2.cvtColor(a, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    return _FOTO[k]


def campiona(img, u, v, texel, ripeti=True):
    """Legge un'immagine in (u, v) 0..1 (v verso l'alto); `texel` = quanti pixel dell'immagine copre un punto della texture: se tanti, prima la rimpicciolisce."""
    h, w = img.shape[:2]
    if texel > 1.35:
        f = 1 / min(texel, min(h, w) / 4); img = cv2.resize(img, (max(4, round(w * f)), max(4, round(h * f))), interpolation=cv2.INTER_AREA); h, w = img.shape[:2]
    n = len(u); L = 8192; r = math.ceil(n / L); X, Y = np.zeros(r * L, np.float32), np.zeros(r * L, np.float32)
    if ripeti: u, v = u - np.floor(u), v - np.floor(v)
    X[:n] = u * w - .5; Y[:n] = (1 - v) * h - .5
    o = cv2.remap(img, X.reshape(r, L), Y.reshape(r, L), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP if ripeti else cv2.BORDER_REPLICATE)
    return o.reshape(r * L, -1)[:n]


class Punti:
    """I punti della texture che hanno una certa superficie."""
    def __init__(s, **k): s.__dict__.update(k); s.n = len(s.P)
    def r(s, scala, ottave=4, seme=0, allunga=(1, 1, 1)): return rumore(s.P, scala, ottave, seme + s.seme, allunga)
    def ruv(s, su, sv, ottave=2, seme=0):
        """Rumore steso sulle UV (metri): per le righe della satinatura o della trama."""
        return rumore(np.stack([s.U[:, 0] * su, s.U[:, 1] * sv, np.full(s.n, .5, np.float32)], 1), 1, ottave, seme + s.seme)
    def foto(s, nome, passo, mappa='Color', grigio=False, giro=0, dx=0.0, dy=0.0):
        a = math.radians(giro); u, v = s.U[:, 0] / passo, s.U[:, 1] / passo; u, v = u * math.cos(a) - v * math.sin(a) + dx, u * math.sin(a) + v * math.cos(a) + dy
        I = immagine(nome, mappa); o = campiona(I, u, v, s.t / (passo / I.shape[1])); return o.mean(1) if grigio else o
    def rilievo(s, nome, passo, forza=1.0, giro=0):
        """Inclinazioni (x, y) di una normale fotografata, gia' girate come l'isola nella texture."""
        q = s.foto(nome, passo, 'NormalGL', giro=giro) * 2 - 1; a = math.radians(-giro) + s.th; x, y = q[:, 0] / np.maximum(q[:, 2], .2), q[:, 1] / np.maximum(q[:, 2], .2)
        return np.stack([x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)], 1) * forza


def mischia(a, b, k):
    k = np.asarray(k, np.float32); return a + (np.asarray(b, np.float32) - a) * (k[:, None] if a.ndim == 2 and k.ndim == 1 else k)


def tinta(S, c, var=.05, scala=4): return np.clip(esa(c)[None] * (1 + var * 2 * (S.r(scala, 4, 3) - .5))[:, None], 0, 1)


# ---------------------------------------------------------------- vissuto

SPORCO, POLVERE, RUGGINE = np.array([.27, .235, .19], np.float32), np.array([.60, .585, .55], np.float32), np.array([.38, .215, .12], np.float32)


def vissuto(S, C, R, M, H, o, graffio=.10, terra=1.0):
    """Sporco negli angoli e vicino a terra, polvere sopra, aloni, graffi. `o`: voci della superficie (polvere, sporco, graffi, aloni: 1 = normale)."""
    k = lambda n, b=1.0: float(o.get(n, b)); z = S.P[:, 2] + S.z0; n1, n2 = S.r(26, 4, 11), S.r(5, 3, 12)
    if k('graffi'):
        g = S.foto('Scratches003', .42, grigio=True) * sale(n2, .42, .72) + .7 * S.foto('Scratches005', .55, grigio=True, giro=37) * sale(1 - n2, .45, .75); g = np.clip(g * 1.3, 0, 1) * k('graffi')
        C = np.clip(C + graffio * g[:, None], 0, 1); R = np.clip(R + .16 * g * (1 - R), 0, 1); H = H - g * 1.2e-5
    if k('aloni'):
        a = S.foto('Fingerprints004', .5, grigio=True) * sale(S.r(7, 3, 13), .5, .75) + .55 * S.foto('Smear002', .8, grigio=True, giro=15) * sale(S.r(3, 3, 14), .45, .7)
        R = np.clip(R + .22 * a * k('aloni') * (1 - R), .02, 1)
    d = np.clip((1 - S.ao) * 1.5 - .12, 0, 1) * (.35 + .9 * n1) + terra * .55 * sale(z, .16, .0) * sale(n1, .3, .75); d = np.clip(d * k('sporco') * .62, 0, .8)
    d = d * (.45 + .55 * sale(C.mean(1), .12, .45)); C = mischia(C, SPORCO * (.7 + .6 * n2)[:, None], d); R = R + (.85 - R) * d * .7; M = M * (1 - d * .75)
    p = sale(S.N[:, 2], .35, .95) * (.25 + .75 * sale(S.r(9, 4, 15), .3, .75)) * (.55 + .45 * S.ao) * .20 * k('polvere')
    C = mischia(C, POLVERE, p); R = R + (.9 - R) * p * 1.9 * (R < .9); M = M * (1 - p * .8)
    return C, np.clip(R, .03, 1), np.clip(M, 0, 1), H


def ruggine(S, C, R, M, H, quanta, dove):
    """Punti di ruggine dove `dove` (0..1) e' alto: giunti, saldature, ruote."""
    a = 1.06 - .62 * np.clip(dove, 0, 1) * min(1.2, quanta + .25); m = sale(S.r(55, 5, 21), a, a + .14); v = S.r(190, 3, 22)
    C = mischia(C, RUGGINE * (.65 + .8 * v)[:, None], m * .92); return C, R + (.88 - R) * m, M * (1 - m * .9), H + m * (v - .4) * 6e-5


def spigolo(S, larghezza=.0014, soglia=.5, scala=75):
    """Maschera degli spigoli consumati a chiazze."""
    return np.exp(-(S.sp / larghezza) ** 1.3) * sale(S.r(scala, 4, 31), soglia, soglia + .16)


# ---------------------------------------------------------------- superfici: (S, colore, voci) -> colore, ruvido, metallo, altezza (m), inclinazioni

def vernice(S, c, o):
    """Lamiera verniciata a polvere: buccia fine, scheggiature sugli spigoli."""
    C = mischia(tinta(S, c, .035), esa('#cdb98d'), .05 * S.r(2.5, 3, 5)); R = float(o.get('r', .40)) + .10 * (S.r(30, 3, 6) - .5); M = np.zeros(S.n, np.float32); H = 1.4e-5 * S.r(260, 2, 7)
    w = spigolo(S, .0016, .60 - .12 * float(o.get('spigoli', 1))) * min(1, float(o.get('spigoli', 1)))
    C = mischia(C, np.array([.40, .385, .37], np.float32) * (.75 + .5 * S.r(120, 2, 8))[:, None], w); R = R + .18 * w; M = M + .55 * w; H = H - w * 7e-5
    if o.get('ruggine'): C, R, M, H = ruggine(S, C, R, M, H, float(o['ruggine']), np.clip(np.minimum((1 - S.ao) * 1.2, .42) + .5 * w + .45 * sale(S.P[:, 2] + S.z0, .15, .02), 0, 1))
    return (*vissuto(S, C, R, M, H, o), None)


def abs_(S, c, o):
    """Plastica stampata satinata, un poco ingiallita, spigoli lisciati dalle mani."""
    g = S.foto('Plastic013A', .35, 'Roughness', True); C = mischia(tinta(S, c, .03), esa('#c9b27c'), float(o.get('giallo', 1)) * .07 * sale(S.r(1.8, 3, 5), .3, .8)); R = float(o.get('r', .44)) + .12 * (g - g.mean()) + .07 * (S.r(20, 3, 6) - .5)
    H = 1.6e-5 * S.r(900, 1, 7); w = spigolo(S, .002, .42); C = np.clip(C * (1 + .05 * w[:, None]), 0, 1); R = R - .08 * w
    s = S.foto('Smear004', .7, grigio=True, giro=80) * sale(S.r(4, 3, 9), .58, .78) * float(o.get('strisci', 1)); C = mischia(C, [.16, .16, .17], .35 * s); M = np.zeros(S.n, np.float32)
    return (*vissuto(S, C, R, M, H, o, .06), S.rilievo('Plastic013A', .35, .35))


def lucida(S, c, o):
    """Plastica liscia e lucida."""
    C = tinta(S, c, .03); R = float(o.get('r', .22)) + .08 * (S.r(24, 3, 6) - .5); return (*vissuto(S, C, R, np.zeros(S.n, np.float32), np.zeros(S.n, np.float32), o, .07), None)


def gomma(S, c, o):
    C = tinta(S, c, .10, 14); R = float(o.get('r', .74)) + .12 * (S.r(60, 3, 6) - .5); H = 3e-5 * S.r(500, 2, 7); C = mischia(C, [.42, .41, .39], .22 * sale(S.r(40, 4, 8), .48, .8) * float(o.get('polvere', 1)))
    return (*vissuto(S, C, R, np.zeros(S.n, np.float32), H, o, .05), None)


def cromo(S, c, o):
    """Tubo cromato: specchio con velature, puntini di ossido, ruggine leggera nei giunti bassi."""
    C = tinta(S, c, .02); R = float(o.get('r', .13)) + .10 * sale(S.r(16, 4, 6), .45, .85) + .05 * S.foto('Metal049A', .3, 'Roughness', True); M = np.full(S.n, 1.0, np.float32); H = np.zeros(S.n, np.float32)
    p = sale(S.r(420, 2, 8), .74, .86) * sale(S.r(9, 3, 9), .5, .75); C = mischia(C, [.33, .28, .22], .6 * p); R = R + .35 * p; M = M - .4 * p
    C, R, M, H = ruggine(S, C, R, M, H, float(o.get('ruggine', .35)), np.clip(np.minimum((1 - S.ao) * .9, .45) + .35 * sale(S.P[:, 2] + S.z0, .25, .03), 0, 1))
    return (*vissuto(S, C, R, M, H, o, .03), None)


def acciaio(S, c, o):
    """Acciaio inox satinato: righe lungo u, aloni di acqua e disinfettante."""
    g = S.foto('Metal009', .5, 'Roughness', True); f = S.foto('Metal009', .5); C = np.clip(esa(c)[None] * (.6 + .4 * f / f.mean()), 0, 1); s = S.ruv(5, 900, 2, 4); C = np.clip(C * (1 + .07 * (s - .5))[:, None], 0, 1)
    R = float(o.get('r', .30)) + .20 * (g - g.mean()) + .09 * (s - .5) + .12 * sale(S.r(6, 4, 6), .5, .8); M = np.full(S.n, 1.0, np.float32); H = 5e-6 * s
    al = sale(np.abs(S.r(5, 4, 17) - .5), .045, .0) * sale(S.r(2.4, 2, 18), .45, .65); C = np.clip(C * (1 - .10 * al)[:, None], 0, 1); R = R + .16 * al
    if o.get('ruggine'): C, R, M, H = ruggine(S, C, R, M, H, float(o['ruggine']), np.clip((1 - S.ao) * 1.1, 0, 1))
    return (*vissuto(S, C, R, M, H, o, .05), None)


def ottone(S, c, o):
    C = tinta(S, c, .12, 18); C = mischia(C, [.27, .22, .13], .5 * sale(S.r(30, 4, 6), .45, .8)); return (*vissuto(S, C, .34 + .25 * S.r(40, 3, 7), np.full(S.n, .95, np.float32), np.zeros(S.n, np.float32), o, .06), None)


def vinile(S, c, o):
    """Finta pelle da ambulatorio: grana, pieghe, lucida dove ci si appoggia."""
    n = o.get('foto', 'Leather018'); p = float(o.get('passo', .30)); g = S.foto(n, p, 'Roughness', True); h = S.foto(n, p, 'Displacement', True); C = tinta(S, c, .05, 5); C = np.clip(C * (.93 + .14 * h)[:, None], 0, 1)
    R = float(o.get('r', .40)) + .22 * (g - g.mean()) + .12 * (S.r(6, 3, 6) - .5); w = spigolo(S, .004, .5, 40); C = mischia(C, np.clip(esa(c) * 1.25 + .06, 0, 1), .35 * w); R = R + .1 * w
    pg = sale(np.abs(rumore(S.P + .012 * (S.r(14, 3, 41)[:, None] - .5), 11, 2, S.seme + 42) - .5), .035, .0) * sale(S.r(3, 2, 43), .5, .75); H = -9e-5 * pg; C = np.clip(C * (1 - .10 * pg)[:, None], 0, 1)
    return (*vissuto(S, C, R, np.zeros(S.n, np.float32), H, o, .05), S.rilievo(n, p, float(o.get('grana', .55))))


def tela(S, c, o):
    """Stoffa tessuta (lenzuola, tende): trama fotografata, colore non uniforme, macchie a parte."""
    n = o.get('foto', 'Fabric032'); p = float(o.get('passo', .12)); f = S.foto(n, p, grigio=True); C = np.clip(tinta(S, c, .035, 6) * (1 + float(o.get('trama', .5)) * (f / f.mean() - 1))[:, None], 0, 1); C = mischia(C, esa('#c8b48c'), .05 * sale(S.r(4, 4, 5), .45, .8))
    o = {'graffi': 0, 'aloni': 0, 'polvere': .4, 'sporco': .8, **o}; return (*vissuto(S, C, np.full(S.n, float(o.get('r', .93)), np.float32), np.zeros(S.n, np.float32), 5e-5 * S.r(120, 3, 7), o), S.rilievo(n, p, float(o.get('grana', .6))))


def ceramica(S, c, o):
    C = tinta(S, c, .015); R = float(o.get('r', .09)) + .10 * sale(S.r(12, 4, 6), .5, .85); cal = sale(S.r(45, 4, 7) + .25 * (1 - S.ao), .66, .9); C = mischia(C, [.80, .77, .69], .4 * cal); R = R + .3 * cal
    return (*vissuto(S, C, R, np.zeros(S.n, np.float32), 1.2e-5 * S.r(40, 2, 8), {'graffi': .4, **o}, .02), None)


def legno(S, c, o):
    """Laminato effetto legno: disegno fotografato sotto una pellicola satinata."""
    f = S.foto(o.get('foto', 'Wood056'), float(o.get('passo', .7)), giro=float(o.get('giro', 0))); C = np.clip(mischia(f, esa(c)[None] * (f.mean(1) / f.mean())[:, None], float(o.get('tinta', .55))), 0, 1); R = float(o.get('r', .36)) + .08 * (S.r(30, 3, 6) - .5)
    w = spigolo(S, .0018, .55); C = mischia(C, [.42, .33, .22], .6 * w); return (*vissuto(S, C, R + .2 * w, np.zeros(S.n, np.float32), -8e-5 * w, o, .07), None)


def carta(S, c, o):
    C = tinta(S, c, .04, 8); return (*vissuto(S, C, np.full(S.n, float(o.get('r', .82)), np.float32), np.zeros(S.n, np.float32), 4e-5 * S.r(30, 4, 7), {'graffi': 0, 'aloni': 0, **o}), None)


DISEGNI = {}


def disegno(S, c, o):
    """Immagine disegnata (etichette, pannelli): le UV in metri partono dall'angolo in basso a sinistra della targa. DISEGNI[nome] = (immagine, larghezza, altezza)."""
    I, w, h = DISEGNI[c]; q = campiona(I[..., :3], np.clip(S.U[:, 0] / w % 50, 0, 1), np.clip(S.U[:, 1] / h, 0, 1), S.t / (w / I.shape[1]), False); C = np.clip(q * (1 + .05 * (S.r(9, 3, 4) - .5))[:, None], 0, 1)
    R = np.full(S.n, float(o.get('r', .42)), np.float32) + .08 * (S.r(30, 3, 6) - .5); w = spigolo(S, .003, .5) * float(o.get('spigoli', .5)); C = mischia(C, [.78, .77, .73], .6 * w)
    return (*vissuto(S, C, R, np.zeros(S.n, np.float32), np.zeros(S.n, np.float32), {'graffi': .6, **o}, .06), None)


FOTO_MODELLO = {}


def modello(S, c, o):
    """Texture che il modello scaricato aveva gia', lette con le sue UV. Voci: `luce` (moltiplica), `sat` (saturazione), `tinta` (#colore che moltiplica), `rm` (ruvidita' minima), `me` (metallo: 0 = mai), `n` (forza del rilievo)."""
    F = FOTO_MODELLO[c]; u, v = S.U[:, 0], S.U[:, 1]; leggi = lambda I: campiona(I, u, v, S.du * I.shape[1])
    C = leggi(F['c']) if 'c' in F else np.repeat(np.array(F['colore'], np.float32)[None], S.n, 0); g = C.mean(1, keepdims=True); C = g + (C - g) * float(o.get('sat', 1)); C = C * float(o.get('luce', 1))
    if 'tinta' in o: C = C * esa(o['tinta'])[None] * 1.15
    C = np.clip(C * (1 + .06 * (S.r(6, 3, 4) - .5))[:, None], 0, 1); q = leggi(F['orm']) if 'orm' in F else None; R = q[:, 1] if q is not None else np.full(S.n, F.get('ruvido', .5), np.float32); M = q[:, 2] if q is not None else np.full(S.n, F.get('metallo', 0.), np.float32); R = np.clip(np.maximum(R, float(o.get('rm', .12))) + float(o.get('r', 0)), .04, 1); M = np.clip(M * float(o.get('me', 1)), 0, 1); X = None
    if 'n' in F: n = leggi(F['n']) * 2 - 1; x, y = n[:, 0] / np.maximum(n[:, 2], .25), n[:, 1] / np.maximum(n[:, 2], .25); a = S.th; X = np.stack([x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)], 1) * float(o.get('n', 1))
    return (*vissuto(S, C, R, M, np.zeros(S.n, np.float32), {'sporco': .5, 'polvere': .8, 'graffi': .5, 'aloni': .6, **o}, .05), X)


def proietta(S, v, dove, img, angolo, asse_u, asse_v, largo, alto, ruvido=None, forza=1.0):
    """Stampa un'immagine RGBA (0..1) sui punti `dove` (indici o maschera), proiettata da davanti: `angolo` = basso a sinistra, assi unitari, misure in metri."""
    i = np.flatnonzero(dove) if np.asarray(dove).dtype == bool else dove; d = S.P[i] - np.array(angolo, np.float32); a, b = d @ np.array(asse_u, np.float32) / largo, d @ np.array(asse_v, np.float32) / alto; k = (a > 0) & (a < 1) & (b > 0) & (b < 1); i = i[k]
    if not len(i): return
    q = campiona(img, a[k], b[k], S.t * img.shape[1] / largo, False); f = (q[:, 3] if q.shape[1] > 3 else np.ones(len(i), np.float32)) * forza; v['C'][i] = mischia(v['C'][i], q[:, :3], f); v['M'][i] = v['M'][i] * (1 - f)
    if ruvido is not None: v['R'][i] = v['R'][i] + (ruvido - v['R'][i]) * f


TIPI = dict(vernice=vernice, abs=abs_, lucida=lucida, gomma=gomma, cromo=cromo, acciaio=acciaio, ottone=ottone, vinile=vinile, tela=tela, ceramica=ceramica, legno=legno, carta=carta, img=disegno, tex=modello)
BASE = dict(cromo='#d2d4d6', acciaio='#c6c8c9', ottone='#b9975a', gomma='#2b2b2c')


def valuta(nome, S):
    """Dal nome della superficie ai suoi valori nei punti `S`."""
    testa, *voci = nome.split('|'); tipo, _, c = testa.partition(':'); o = dict(v.split('=', 1) for v in voci)
    return TIPI[tipo](S, c or BASE.get(tipo, '#cccccc'), o)
