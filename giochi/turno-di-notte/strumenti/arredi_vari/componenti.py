"""Pezzi che tornano in tanti arredi: maniglie, serrature, rotelle, piedini, cavi, carta e stoffa."""
import math, random
import numpy as np
from scipy.spatial import ConvexHull
from forme import *


def davanti(L, x, y, z):
    """Mette sul fronte (piano y, rivolto a -Y) una cosa costruita in piedi sull'asse Z."""
    return muovi(gira(L, 90, 'x'), x, y, z)


def maniglia_arco(x, y, z, w=.11, sporge=.026, r=.0052, vert=False, mat='cromo', n=8, zona='maniglia'):
    L = tubo(raccorda([(-w / 2, .001, 0), (-w / 2, -sporge, 0), (w / 2, -sporge, 0), (w / 2, .001, 0)], sporge * .45, 4), r, n, mat=mat, tappi=False, zona=zona)
    for q in (-w / 2, w / 2): L += davanti(cilindro(r * 1.75, .003, n=10, s=.0008, senza='b', mat=mat, zona=zona), q, 0, 0)
    return muovi(gira(L, 90, 'y') if vert else L, x, y, z)


def serratura(x, y, z, r=.0105, mat='cromo'):
    L = tornio([(r, 0), (r, .004), (r * .9, .005), (r * .66, .005), (r * .62, .0035), (0, .0035)], 14, mat=mat, zona='serratura', peso=1.5) + scatola(r * .3, r * .95, .0004, (0, 0, .0036), 0, 'nero', senza='bfrsd', zona='toppa')
    return davanti(L, x, y, z)


def rotella(p, r=.04, l=.024, giro=0, mat='gomma', mozzo='grigio_plastica', telaio='zinco', n=18, freno=False):
    """Ruota piroettante: p e' il punto a terra sotto il perno."""
    k = r * .62; L = tornio([(r * .52, -l * .36), (r * .56, -l / 2), (r - .003, -l / 2), (r, -l / 2 + .004), (r, l / 2 - .004), (r - .003, l / 2), (r * .56, l / 2), (r * .52, l * .36)], n, (0, 0, 0), mat, asse='x', zona='ruota')
    L += gira(cilindro(r * .54, l * .74, (0, 0, -l * .37), n, .001, mat=mozzo, zona='mozzo'), 90, 'y') + gira(cilindro(.006, l + .012, (0, 0, -l / 2 - .006), 8, .001, mat=telaio), 90, 'y')
    for x in (-1, 1): L += muovi(estruso(rettangolo(r * .62, r * 1.35, [.004, .004, .012, .012], c=(0, r * .55)), .0025, r=.0006, mat=telaio, verso='d', zona='forcella'), x * (l / 2 + .003) - .00125, 0, 0)
    L = muovi(L, 0, k, r) + scatola(l + .012, r * 1.05, .003, (0, k * .55, 2 * r + .012), .001, telaio, zona='forcella') + cilindro(.012, .016, (0, 0, 2 * r + .014), 12, .001, mat=telaio)
    if freno: L += muovi(gira(scatola(l + .01, .05, .006, (0, 0, 0), .002, 'rosso', zona='freno'), -24, 'x'), 0, k + r * .9, 2 * r - .004)
    return muovi(gira(L, giro), *p)


def piedino(p, r=.018, h=.02, mat='gomma'):
    return tornio([(0, 0), (r, 0), (r, h * .3), (r * .7, h * .5), (r * .5, h)], 12, p, mat, zona='piedino')


def cavo(punti, r=.003, mat='gomma', n=6, raggio=.03, **k):
    return tubo(raccorda(punti, raggio, 4), r, n, mat=mat, zona='cavo', **k)


def foglio_carta(w=.21, h=.297, curva=.01, seme=0, mat='carta', nu=4, nv=5, retro=True, **k):
    """Foglio appoggiato a terra con le pieghe di un foglio vero (uv dritte: ci si stampa sopra)."""
    R = random.Random(seme); a, b, c, d, f1, f2 = (R.uniform(-1, 1) for _ in range(6)); u, v = np.meshgrid(np.linspace(-.5, .5, nu + 1), np.linspace(-.5, .5, nv + 1))
    z = curva * (.5 + .5 * np.sin(3 * u + 2.2 * v * a + f1 * 3) * b + .6 * c * (u * 2) ** 2 + .6 * d * (v * 2) ** 2 + .35 * np.sin(5 * v + f2 * 3) * u * 2); z = np.maximum(z - z.min(), 0) + .0006
    return superficie(np.stack([u * w, v * h, z], -1), U=np.stack([u * w, v * h], -1), mat=mat, retro=retro, **k)


def sacco(r, z0, z1, giu=.10, seme=0, n=48, mat='sacco'):
    """Bordo di un sacco nero rivoltato sull'orlo (raggio esterno r) di un cestino tondo: superficie increspata, fuori e dentro."""
    R = np.random.default_rng(seme); th = np.linspace(0, 2 * math.pi, n + 1); f = sum(R.uniform(.3, 1) * np.sin(k * th + R.uniform(0, 6)) for k in (3, 5, 8, 11, 13, 17)); f /= np.abs(f).max(); f[-1] = f[0]; righe = []
    for s, (rr, z, a) in enumerate(((r - .003, z1 - giu, .006), (r + .005, z1 - giu * .62, .006), (r + .006, z1 - giu * .25, .004), (r + .0035, z1, .0015), (r - .002, z1 + .005, .0015), (r - .0125, z1 + .002, .0015), (r - .021, z1 - giu * .5, .005), (r * .80, z0 + (z1 - z0) * .45, .008), (r * .68, z0 + .03, .009))):
        g = np.roll(f[:-1], s % 3); g = np.r_[g, g[0]]; righe.append(np.stack([(rr + a * g) * np.cos(th), (rr + a * g) * np.sin(th), z + (.015 * g if s == 0 else 0) * np.ones(n + 1)], -1))
    L = superficie(np.array(righe), mat=mat, chiusa=True, zona='sacco'); return L + superficie(np.array([righe[-1] * [.99, .99, 1], righe[-1] * [.02, .02, 1] + [0, 0, -.012]]), mat=mat, chiusa=True, zona='sacco')


def accartocciato(p, r=.035, seme=0, mat='carta', n=64):
    """Palla di carta: tante facce spezzate, con le punte fuori e le pieghe dentro. Due pezze: meta' di sopra e meta' di sotto."""
    R = np.random.default_rng(seme); k = np.arange(n) + .5; c = 1 - 2 * k / n; a = k * 2.39996; D = np.stack([np.sqrt(1 - c * c) * np.cos(a), np.sqrt(1 - c * c) * np.sin(a), c], 1) + R.normal(0, .09, (n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
    T = ConvexHull(D).simplices; fuori = np.einsum('ij,ij->i', np.cross(D[T[:, 1]] - D[T[:, 0]], D[T[:, 2]] - D[T[:, 0]]), D[T].mean(1)) > 0; T = np.where(fuori[:, None], T, T[:, ::-1]); P = D * (r * R.uniform(.72, 1.06, n))[:, None]; L = []
    for s in (1, -1):
        t = T[D[T].mean(1)[:, 2] * s > 0]; Q, d = P[t], D[t]; N = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True)
        U = d[..., :2] * [s, 1] / np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-6)[..., None] * (np.arccos(np.clip(d[..., 2] * s, -1, 1)) * r)[..., None]; L.append(Pezza(Q.reshape(-1, 3), np.repeat(N, 3, 0), U.reshape(-1, 2), np.arange(len(t) * 3).reshape(-1, 3), mat=mat, zona='palla', caso=seme))
    return muovi(L, p[0], p[1], p[2] + r * .8)
