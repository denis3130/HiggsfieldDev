import numpy as np
from PIL import Image
import classi, scolpisci as sc, griglia4
phi_c, assi = griglia4.griglia_fine(); xs, ys, zs = assi
phi = np.load('capelli6_phi.npy')
Cp = classi.carica('profilo')[1]
Z2, Y2 = np.meshgrid(zs, ys, indexing='ij')
cl = sc.campiona(Cp, *sc.px_profilo(Z2, Y2))          # (z, y)
pal = {0: (235, 235, 235), 1: (250, 200, 160), 2: (200, 170, 220), 3: (150, 220, 210)}
tiles = []
for xv in (0.06, 0.07, 0.08, 0.09, 0.10):
    i = np.argmin(np.abs(xs - xv))
    img = np.zeros((len(zs), len(ys), 3), np.uint8)
    for k, c in pal.items(): img[cl == k] = c
    img[phi_c[i].T < 0] = (200, 110, 60)
    img[phi[i].T < 0] = (60, 30, 60)
    img = np.transpose(img, (1, 0, 2))[::-1, ::-1]    # rows: y top-down; cols: front at left
    tiles.append(Image.fromarray(img).resize((len(zs) * 2, len(ys) * 2), Image.NEAREST))
W = sum(t.width for t in tiles); c = Image.new('RGB', (W + 8 * len(tiles), tiles[0].height), 'white'); x = 0
for t in tiles: c.paste(t, (x, 0)); x += t.width + 8
c.save('diag_orecchio.png'); print(c.size, ys[0], ys[-1], zs[0], zs[-1])
