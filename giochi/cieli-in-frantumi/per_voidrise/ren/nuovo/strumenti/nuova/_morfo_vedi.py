# the morph maps drawn as arrows over their textures (front, 3/4, side), to check them by eye
import numpy as np, cv2
from PIL import Image
C = np.load('_morfo_campi.npz'); N = 128
def sotto(f, W=768):
    im = Image.open(f).convert('RGBA').resize((W, W))
    a = np.asarray(im).astype(float) / 255
    bg = np.array([252, 186, 137]) / 255
    rgb = a[..., :3] * a[..., 3:] + bg * (1 - a[..., 3:])
    return cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2BGR).copy()
def frecce(img, G, col, passo=4, W=768):
    g = G.reshape(N, N, 2)
    for r in range(0, N, passo):
        for c in range(0, N, passo):
            dx, dy = g[r, c]
            if abs(dx) + abs(dy) < 0.003: continue
            x0 = (c + 0.5) / N * W; y0 = W - (r + 0.5) / N * W
            x1 = x0 + dx * W; y1 = y0 - dy * W
            cv2.arrowedLine(img, (int(x0), int(y0)), (int(x1), int(y1)), col, 1, tipLength=0.25)
    return img
fs = [('../anteprima/faccia.png', 'G_F', None), ('../anteprima/viso_tq.png', 'G_34', 'G_34P'), ('../anteprima/viso_pf.png', 'G_P', None)]
out = []
for f, a, b in fs:
    im = sotto(f); im = frecce(im, C[a], (255, 0, 0))
    if b: im = frecce(im, C[b], (0, 0, 255))
    out.append(im)
cv2.imwrite('_morfo_frecce.png', np.hstack([np.pad(o, ((0, 0), (0, 6), (0, 0)), constant_values=255) for o in out]))
