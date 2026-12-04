# punte.py: the tips of the locks on the outline of each drawing (sharp convex corners of the hair silhouette), with
# the notches on either side, in metres of the view (u, y)
import os, sys, numpy as np, scipy.ndimage as ndi
from skimage import measure
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import viste, calotta, sagome
from PIL import Image, ImageDraw

def contorno(nome):
    m = calotta.silhouette(nome, 0)
    c = measure.find_contours(np.pad(m.astype(float), 1), 0.5); c = max(c, key=len)[:, ::-1] - 1
    u, y = viste.metri(nome, c[:, 0], c[:, 1])
    P = np.stack([u, y], -1); P = sagome.ricampiona_chiuso(P, 0.0008)
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    return P[::-1] if area < 0 else P

def punte(nome, ymin):
    P = contorno(nome); tips, notch, ang = sagome.punte_tacche(P, k=10, amax=100, sep=12, ymin=ymin)
    return P, tips, notch

if __name__ == '__main__':
    out = {}
    for nome, ymin in (('fronte', 1.575), ('profilo', 1.53), ('retro', 1.54)):
        P, tips, notch = punte(nome, ymin)
        im = Image.fromarray(viste.immagine(nome)).convert('RGB'); d = ImageDraw.Draw(im)
        c, r = viste.px(nome, *P.T); d.line(list(zip(c, r)), fill=(0, 200, 0), width=1)
        lst = []
        for j, (t, na, nb) in enumerate(sagome.ciocche_vista(P, tips, notch)):
            sp, w, a, b = sagome.mezzaluna(P, t, na, nb)
            cc, rr = viste.px(nome, *sp.T); d.line(list(zip(cc, rr)), fill=(255, 0, 0), width=2)
            tc, tr = viste.px(nome, *P[t]); d.text((tc + 4, tr - 4), str(j), fill=(0, 0, 255))
            lst.append(dict(tip=P[t].tolist(), base=sp[-1].tolist(), w=float(w[-1]), linea=sp.tolist()))
        for q in notch:
            qc, qr = viste.px(nome, *P[q]); d.ellipse((qc - 3, qr - 3, qc + 3, qr + 3), fill=(0, 0, 255))
        im.save('punte_%s.png' % nome); out[nome] = lst
        print(nome, len(tips), 'tips')
    import json; json.dump(out, open('punte.json', 'w'))
