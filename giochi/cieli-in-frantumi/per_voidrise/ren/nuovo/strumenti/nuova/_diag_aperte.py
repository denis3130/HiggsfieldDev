import numpy as np, viste, calotta
from PIL import Image
rows = []
for n in ('fronte', 'profilo', 'retro'):
    im = viste.immagine(n).astype(float); s = viste.VISTE[n]['s']
    out = im.copy()
    for r_cm, col in ((1.1, (255, 0, 0)), (1.6, (0, 160, 255)), (2.2, (0, 200, 0))):
        m = calotta.silhouette(n, int(round(r_cm * 0.01 / s)))
        import scipy.ndimage as ndi
        e = m & ~ndi.binary_erosion(m, iterations=2)
        out[e] = col
    k = 520 / im.shape[0]
    rows.append(Image.fromarray(out.astype(np.uint8)).resize((int(im.shape[1] * k), 520)))
W = sum(r.size[0] for r in rows); c = Image.new('RGB', (W, 520), 'white'); x = 0
for r in rows: c.paste(r, (x, 0)); x += r.size[0]
c.save('_aperte.png')
