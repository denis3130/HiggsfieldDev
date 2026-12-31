"""Piante: il ficus secco della sala d'attesa e la siepe del cortile."""
import math, random
from dataclasses import replace
import numpy as np
from forme import *
from pittura import rgb, salto
from registro import arredo
from etichette import Foglio
import verde


def doppia(L):
    """Aggiunge il rovescio di una foglia: stessa pittura e stesse normali, cosi' la luce non si spegne da dietro."""
    return L + [replace(p, T=p.T[:, ::-1]) for p in L]


# ---------------------------------------------------------------- pianta secca
def foglia_secca(k, R, w=.036, l=.078):
    """Foglia appesa per il gambo nell'origine, punta in basso, accartocciata."""
    a, b = R.uniform(.25, .9), R.uniform(-.35, .5); g = [[(u * w / 2 * math.cos(a * abs(u)), -abs(u) * w / 2 * math.sin(a) - b * l * (1 - v) ** 2, -l * (1 - v)) for u in (-1, 0, 1)] for v in (0, .5, 1)]
    U = [[(u * w / 2, v * l) for u in (-1, 0, 1)] for v in (0, .5, 1)]; return [replace(p, copia=('foglia', k), zona=f'foglia{k}') for p in superficie(g, U=U, mat='foglia', peso=1.9, caso=k)]


@arredo('pianta', lato=1024, suono='plastica', senza_ombra=('foglia',), solidi=[[-.19, -.19, 0, .19, .19, .40], [-.06, -.06, .40, .06, .06, 1.2]], note='Ficus secco nel vaso, con le foglie cadute attorno. Le foglie sono ritagliate con la trasparenza «a taglio».')
def pianta():
    R = random.Random(41); L = tornio([(.10, .012), (.150, .008), (.182, .012), (.196, .040), (.190, .041), (.178, .020), (.125, .016)], 28, mat='sottovaso', zona='sottovaso', liscio=40) + tornio([(.118, .012), (.128, .016), (.168, .290), (.186, .293), (.189, .332), (.181, .337), (.173, .331), (.166, .262)], 28, mat='vaso', zona='vaso', liscio=40)
    r = [.170, .12, .07, 0]; a = np.linspace(0, 2 * math.pi, 25); L += superficie([[(q * math.cos(t), q * math.sin(t), .272 + (.022 * (1 - q / .17) + .006 * math.sin(3 * t + q * 40)) * (q > 0) + .026 * (q == 0)) for t in a] for q in r], U=[[(q * math.cos(t), q * math.sin(t)) for t in a] for q in r], mat='terra', zona='terra', peso=1.2); foglie = []; rami = []
    def appendi(p, n, forza=1.):
        for _ in range(n): g = trasforma(muovi(foglia_secca(R.randrange(5), R), 0, 0, 0), matrice_giro(R.uniform(0, 360)) @ matrice_giro(R.uniform(-12, 58) * forza, 'x')); k = R.uniform(.75, 1.15); foglie.extend(trasforma(g, np.diag([k, k, k, 1.]) + np.array([[0, 0, 0, p[0]], [0, 0, 0, p[1]], [0, 0, 0, p[2]], [0, 0, 0, 0]])))
    def ramo(p, d, l, r0, passi, cade):
        """Percorso che si piega a caso e cede in basso."""
        Q = [np.array(p, float)]; d = np.array(d, float) / np.linalg.norm(d)
        for i in range(passi): d = d + np.array([R.gauss(0, .20), R.gauss(0, .20), R.gauss(0, .12) - cade * i / passi]); d /= np.linalg.norm(d); Q.append(Q[-1] + d * l / passi)
        return np.array(Q), np.linspace(r0, r0 * .35, passi + 1)
    for k in range(3):
        f = 2 * math.pi * k / 3; T = [(.021 * math.cos(f + t * 11.5), .021 * math.sin(f + t * 11.5), .27 + .50 * t) for t in np.linspace(0, 1, 17)]; d = np.array(T[-1]) - T[-2]; Q, q = ramo(T[-1], [math.cos(f + 11.5) * .55, math.sin(f + 11.5) * .55, 1.1], .58, .0085, 7, .10); L += tubo(T, .0115, 7, mat='legno', zona='tronco', tappi=False, taglio=.6) + tubo(Q, q, 6, mat='legno', zona='ramo', tappi=False)
        for i in range(1, 8):
            for _ in range(1 + (i > 2)):
                g = R.uniform(0, 2 * math.pi); S, s = ramo(Q[i], [math.cos(g), math.sin(g), R.uniform(.1, .8)], R.uniform(.12, .30) * (1.1 - i * .05), max(.0022, q[i] * .5), 4, .55); L += tubo(S, s, 4, mat='legno', zona='rametto', tappi=False); rami.append(S)
    for S in rami: [appendi(S[i], R.choice((0, 1, 1)) + (i == 4)) for i in (2, 3, 4)]
    for n in range(24): d, g = (R.uniform(.03, .13), R.uniform(0, 360)) if n < 7 else (R.uniform(.21, .46), R.uniform(0, 360)); z = .296 if n < 7 else .006; foglie += muovi(gira(gira(muovi(foglia_secca(n % 5, R), 0, 0, .039), R.choice((-1, 1)) * R.uniform(82, 96), 'x'), R.uniform(0, 360)), d * math.cos(g), d * math.sin(g), z + .010)
    L += doppia(foglie) + muovi(gira(gira(tondo((0, 0, -.06), (0, 0, .10), .0022, 5, mat='stecco') + scatola(.085, .0016, .055, (0, -.003, .075), .0004, 'cartellino', 2.2, zona='cartellino'), 7, 'y'), -14), .055, -.105, .285)
    for x, y, g in ((-.075, -.095, 30), (-.052, -.112, -50)): L += muovi(gira(tondo((-.012, 0, 0), (.004, 0, 0), .0038, 7, mat='filtro') + tondo((.004, 0, 0), (.012, 0, .002), .0036, 7, mat='cenere'), g), x, y, .288)

    def dipingi(t):
        i = t.dove('vaso'); t.plastica(i, rgb(140, 78, 54), .58, macchie=.08, graffi=.7); z = t.P[i][:, 2]; m = salto(t.rum(i, 9, 5, 3, (1, 1, .4)) + .5 * np.exp(-np.abs(z - .29) / .03) - .1, .5, .8); t.velo(i, m * .5, rgb(206, 194, 176), .9); t.plastica(t.dove('sottovaso'), rgb(112, 62, 44), .6, graffi=.6); i = t.dove('sottovaso'); q = np.hypot(t.P[i][:, 0], t.P[i][:, 1]); t.velo(i, salto(t.rum(i, 14, 5) + (q < .186) * .25, .52, .7) * .75, rgb(168, 152, 128), .95)
        i = t.dove('terra'); t.da_foto(i, 'Ground048', .5, tinta=(66, 52, 40)); c = np.abs(t.rum(i, 13, 3, 5) - .5); t.velo(i, salto(.012 - c, 0, .012) * .85, rgb(20, 15, 11), 1.); t.H[i] -= salto(.014 - c, 0, .014) * .004; t.R[i] = .97
        i = t.dove('legno'); t.da_foto(i, 'Bark007', .16, tinta=(120, 102, 82)); t.C[i] *= (.8 + .4 * t.rum(i, 30, 3))[:, None]; t.R[i] = .85; t.velo(t.dove(zona=('ramo', 'rametto')), .35, rgb(104, 84, 62))
        for k in range(5): i = t.dove(zona=f'foglia{k}'); f = verde.ritagli([verde.SECCHE[k]], 460)[0]; a = np.asarray(f, np.float32) / 255; j, z = verde.stampa_foglie(t, i, (a, a[..., 1])); t.C[j] = np.clip(t.C[j] * [.98, 1.0, 1.0], 0, 1); t.H[j] = z * .0009; t.R[j] = .72
        t.C[t.dove('stecco')] = rgb(176, 146, 104); t.C[t.dove('filtro')] = rgb(196, 140, 78); i = t.dove('cenere'); t.C[i] = np.where(t.rum(i, 300, 2)[:, None] > .5, rgb(210, 208, 202), rgb(60, 58, 56)); i = t.dove('cartellino'); t.C[i] = rgb(232, 226, 206); F = Foglio(850, 550, (234, 228, 208)); F.t(425, 170, 'La annaffia Nadia', 'Shadows', 110, (30, 40, 110), largo=780); F.t(425, 340, 'il martedì. Grazie!', 'Shadows', 110, (30, 40, 110), largo=760); F.t(425, 470, 'Sala d\'attesa', 'Inter-Bold', 44, (120, 116, 106)); t.stampa(i[t.N[i][:, 1] < -.5], F.im); t.R[i] = .85
        e = t.dove(('vaso', 'sottovaso', 'terra', 'cartellino')); t.sporco(e, .6, basso=.05); t.polvere(e, .7); t.polvere(t.dove('legno'), .5)
    return L, dipingi


# ---------------------------------------------------------------- siepe
def ramo_verde(k):
    """Rametto che esce dalla siepe: gambo nell'origine, punta in alto piegata in avanti."""
    g = [[(x, -.10 * v * v, .27 * v - .02) for x in (-.12, .12)] for v in (0, .5, 1)]; return [replace(p, copia=('ramo', k), zona=f'rametto{k}') for p in superficie(g, U=[[(x, .29 * v) for x in (-.12, .12)] for v in (0, .5, 1)], mat='foglia', peso=1.5, caso=k)]


@arredo('siepe', lato=1024, ss=2, suono='stoffa', ao_max=.12, senza_ombra=('foglia',), qualita=82, solidi=[[-1, -.32, 0, 1, .32, 1.1]], note='Siepe di lauro, modulo di 2,00 x 0,75 m (si affianca lungo x), alta circa 1,20 (i rametti arrivano a 1,45). I rametti sporgenti hanno la trasparenza «a taglio».')
def siepe():
    R = random.Random(12); f = [R.uniform(0, 6) for _ in range(4)]
    def gobbe(P): x, y, z = P.T; z = np.maximum(z, 0); P = np.stack([x, y, z], 1); k = .045 * np.sin(x * math.pi * 2 + f[0]) * np.sin(z * 5 + y * 3 + f[1]) + .028 * np.sin(x * math.pi * 6 + f[2]) * np.sin(z * 9 + y * 6 + f[3]); return P + np.stack([np.zeros(len(P)), np.clip(y / .22, -1, 1) * salto(z, .02, .3), salto(z, .75, .95)], 1) * k[:, None]
    L = morbida(2.16, .50, 1.18, .15, (0, 0, -.16), 2, 9, mat='parete', forma=gobbe, zona='parete', senza='b'); ramo = [ramo_verde(k) for k in range(4)]; C = []
    for n in range(340):
        x, s = R.uniform(-1, 1), R.random(); k = R.uniform(.65, 1.1)
        if s < .70: lato = -1 if s < .35 else 1; p = (x, lato * .215, R.uniform(.02, .90)); M = matrice_giro(R.uniform(-45, 45) + (180 if lato > 0 else 0)) @ matrice_giro(R.uniform(4, 34) if R.random() < .45 else R.uniform(100, 155), 'x') @ matrice_giro(R.uniform(-60, 60), 'y'); su = [0, lato * .9, .45]
        else: p = (x, R.uniform(-.21, .21), .955); M = matrice_giro(R.uniform(0, 360)) @ matrice_giro(R.uniform(5, 62), 'x'); su = [0, p[1] * 1.6, 1.]
        M[:3, :3] *= k; M[:3, 3] = p; C += [replace(w, N=w.N * .4 + su) for w in trasforma(ramo[n % 4], M)]
    return L + doppia([replace(p, N=p.N / np.linalg.norm(p.N, axis=1, keepdims=True)) for p in C]), dip_siepe


def dip_siepe(t):
    i = t.dove('parete'); w = 1.4; T, Z = verde.siepe_piena(1600, 800, 2300, 104, 3)
    for k in np.unique(t.k[i]):
        j = i[t.k[i] == k]; u = np.stack([(t.U[j][:, 0] + .37 * k) % w - w / 2, t.U[j][:, 1] % (w / 2) - w / 4], 1); _, z = verde.stampa_foglie(t, j, (T, Z), x=0, y=0, w=w, h=w / 2, su=u); t.H[j] = z * .010
    t.T[i] = 1.; t.R[i] = .72; h = t.P[i][:, 2]; t.C[i] *= ((.42 + .5 * salto(h, 0, 1.)) * (.75 + .5 * t.rum(i, 4, 3)))[:, None]; t.velo(i, salto(.05 - h + .12 * t.rum(i, 12, 3), 0, .14) * .75, rgb(34, 28, 21), .95)
    for k in range(4): j, z = verde.stampa_foglie(t, t.dove(zona=f'rametto{k}'), verde.rametto(620, 750, 15, 215, 20 + k)); t.H[j] = z * .004; t.R[j] = .52; t.C[j] *= .92
