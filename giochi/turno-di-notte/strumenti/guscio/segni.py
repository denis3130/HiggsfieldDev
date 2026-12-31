"""Decalcomanie: sangue, sporco, danni. Ogni macchia sta su un piano solo (un muro o il pavimento) e prende la luce di quel piano."""
import numpy as np
from forme import V, Forma, posa, piano
from decalchi import POSTI

QUOTE = dict(danni=.0018, sporco=.0024, strisce=.0012, sangue=.0030)      # quanto sono staccate dal muro: chi sta sopra vince


def ritaglio(foglio, nome): x0, y0, x1, y1, w, h = POSTI[foglio][nome]; return (x0 / 2048, 1 - y1 / 2048, x1 / 2048, 1 - y0 / 2048), w, h


def macchia(S, l, foglio, nome, c, y, scala=1., piega=0., specchio=False, muro=0., taglio=None):
    """Su un muro, col centro a (c, y). taglio: (y0, y1) quote oltre cui si taglia (per non salire sul soffitto o scendere sul pavimento)."""
    uv, w, h = ritaglio(foglio, nome); w, h = w * scala, h * scala; a, b = -h / 2, h / 2; v0, v1 = uv[1], uv[3]
    if taglio: lo, hi = max(a, taglio[0] - y), min(b, taglio[1] - y); v0, v1 = v0 + (v1 - v0) * (lo - a) / h, v0 + (v1 - v0) * (hi - a) / h; a, b = lo, hi
    f = piano((-w / 2, a, 0), (1, 0, 0), (0, 1, 0), [0, w], [0, b - a]).ritaglio(uv[0], v0, uv[2], v1, specchio=specchio); S.decalco(l, foglio).metti(f, foglio, l.posa(c, y, muro + QUOTE[foglio], piega))


def a_terra(S, st, foglio, nome, x, z, giro=0., scala=1., su=0., specchio=False):
    uv, w, h = ritaglio(foglio, nome); w, h = w * scala, h * scala; f = piano((-w / 2, 0, h / 2), (1, 0, 0), (0, 0, -1), [0, w], [0, h]).ritaglio(*uv, asse=(0, 2), specchio=specchio); f = Forma(f.P, f.F, [np.stack([u[:, 0], uv[1] + uv[3] - u[:, 1]], 1) for u in f.U], True); S.decalco(st, foglio).metti(f, foglio, posa(x, QUOTE[foglio] + su, z, giro))


def striscia(S, st, k, punti, larga=.08):
    """Striscia guida colorata sul pavimento lungo una spezzata (k: 0 giallo, 1 rosso, 2 azzurro, 3 verde)."""
    p = [V(x, 0, z) for x, z in punti]; n = len(p); P, L = [], 0; F, U = [], []
    for i in range(n):
        a = (p[i] - p[i - 1]) / np.linalg.norm(p[i] - p[i - 1]) if i else None; b = (p[i + 1] - p[i]) / np.linalg.norm(p[i + 1] - p[i]) if i < n - 1 else None; s = [np.cross(V(0, 1, 0), d) for d in (a, b) if d is not None]; t = sum(s); t = t / (t @ t) * len(s); L += np.linalg.norm(p[i] - p[i - 1]) if i else 0; P += [p[i] - t * larga / 2, p[i] + t * larga / 2]; U += [(L / 2, 1 - (k + 1) / 4 + .004), (L / 2, 1 - k / 4 - .004)]
    U = np.array(U); F = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n - 1)]; S.decalco(st, 'strisce').metti(Forma(np.array(P) + V(0, QUOTE['strisce'] + k * .00005, 0), F, [U[f] for f in F], True), 'strisce')
