# _orecchio_conf.py: the mesh ear seen exactly from the side, drawn over his profile drawing (same calibration):
# the triangles of the flap (standing out of the skull by more than 2 mm) in cyan, the rim of the flap in red.
# usage: python3 _orecchio_conf.py file.json out.png [side +1/-1]
import os, sys, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from _leggi import leggi
import testa_pulita as tp

Z0, Z1, Y0, Y1 = 0.000, 0.056, 1.555, 1.636
S_MM = 0.000402
def px(z, y): return (445 - (z - 0.026) / S_MM, 398 - (y - 1.615) / S_MM)

def main(f, out, lato=1, k=5):
    o, _ = leggi(f); P, T = o['P'], o['T']
    a = Image.open(os.path.join(HERE, '..', 'rif_profilo.png')).convert('RGB')
    c0, r0 = px(Z1, Y1); c1, r1 = px(Z0, Y0)
    crop = a.crop((int(c0), int(r0), int(c1) + 1, int(r1) + 1))
    W, H = crop.size; im = crop.resize((W * k, H * k), Image.LANCZOS)
    im = Image.blend(im, Image.new('RGB', im.size, (255, 255, 255)), 0.35)
    d = ImageDraw.Draw(im)
    def q(p): c, r = px(p[2], p[1]); return ((c - int(c0)) * k, (r - int(r0)) * k)
    sd = tp.sdf_uovo(P)
    flap = (sd > 0.002) & (lato * P[:, 0] > 0.050) & (P[:, 1] > 1.55) & (P[:, 1] < 1.64) & (P[:, 2] > -0.01) & (P[:, 2] < 0.06)
    tf = T[flap[T].all(1)]
    E = np.sort(np.concatenate([tf[:, [0, 1]], tf[:, [1, 2]], tf[:, [2, 0]]]), 1)
    u, cnt = np.unique(E, axis=0, return_counts=True)
    for e in u: d.line([q(P[e[0]]), q(P[e[1]])], fill=(0, 170, 200), width=1)
    for e in u[cnt == 1]: d.line([q(P[e[0]]), q(P[e[1]])], fill=(230, 0, 0), width=3)
    # outline of everything (silhouette rim of the whole side, any depth): faces of the side, x beyond 0.05
    im.save(out)
    pf = P[flap]
    print('flap verts', flap.sum(), 'z %.4f..%.4f y %.4f..%.4f' % (pf[:, 2].min(), pf[:, 2].max(), pf[:, 1].min(), pf[:, 1].max()))

if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]) if len(a) > 2 else 1)
