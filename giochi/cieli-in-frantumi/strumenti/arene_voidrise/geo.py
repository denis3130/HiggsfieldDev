# Geometria della camera di riferimento (miniatura): z 14, y 3.5, fov 40, guarda (0, 2.5, 0), formato del dipinto.
import numpy as np
W, H = 1672, 941
A = W / H
C0 = np.array([0.0, 3.5, 14.0])
T0 = np.array([0.0, 2.5, 0.0])
f = T0 - C0; f /= np.linalg.norm(f)
r = np.array([1.0, 0.0, 0.0])
u = np.cross(r, f)
t = np.tan(np.radians(20.0))

def dir_px(px, py):
    """direzione (non normalizzata, d.f = 1) del pixel (px, py) (coordinate continue: 0..W, 0..H)"""
    nx = px / W * 2 - 1
    ny = 1 - py / H * 2
    return f[None] * 1.0 + np.outer(nx * t * A, r) + np.outer(ny * t, u) if np.ndim(px) else f + r * nx * t * A + u * ny * t

def proietta(P):
    """punto del mondo -> (px, py) nel dipinto (continui)"""
    d = np.asarray(P, float) - C0
    zc = d @ f
    nx = (d @ r) / zc / (t * A)
    ny = (d @ u) / zc / t
    return (nx + 1) / 2 * W, (1 - ny) / 2 * H

def riga_pavimento(z):
    """riga del dipinto dove la camera di riferimento vede il pavimento (y = 0) alla profondità z"""
    return proietta([0.0, 0.0, z])[1]

def punto_pavimento(px, py):
    d = dir_px(px, py)
    s = -C0[1] / d[1]
    return C0 + s * d

if __name__ == '__main__':
    for z in [6.17, 1.25, 0, -1.0, -1.2, -1.6, -2.0]:
        print('z', z, 'riga', round(riga_pavimento(z), 2))
    print('orizzonte riga', proietta([0, 3.5, -1e6])[1])
    print('punto pav riga 725.5', punto_pavimento(836, 725.5), 'riga 941', punto_pavimento(836, 941))
    print('f', f, 'u', u)
