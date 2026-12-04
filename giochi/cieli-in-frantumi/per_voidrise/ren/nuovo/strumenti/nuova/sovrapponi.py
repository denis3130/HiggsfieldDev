# overlays of the skin on his drawings: profile (rif_profilo.png, his left side) and front (FRONTE of the 3-view sheet)
import os, sys, numpy as np, scipy.ndimage as ndi
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import vista
REF = os.path.join(HERE, '..', '..', 'ren', 'lab', 'ref')
def _bordo(P, T, yaw, W, H, box, base, col):
    im, _ = vista.render([(P, T, (0.98, 0.74, 0.53))], yaw=yaw, size=(W, H), box=box, outline=False, bg=(0, 0, 0))
    m = np.asarray(im).sum(2) > 0
    e = m ^ ndi.binary_erosion(m, iterations=2)
    base = base.copy(); base[e] = col; return base, im
def profilo(P, T, out, ear_z=0.026, col=(255, 30, 30)):
    S_PX, EAR_PX, EYE_PX, EYE_Y = 0.000402, 445, 398, 1.615
    W, H = 735, 720
    cx = (W / 2 - EAR_PX) * S_PX - ear_z; cy = (EYE_PX - H / 2) * S_PX + EYE_Y
    box = (cx - W * S_PX / 2, cx + W * S_PX / 2, cy - H * S_PX / 2, cy + H * S_PX / 2)
    base = np.asarray(Image.open(os.path.join(HERE, '..', 'rif_profilo.png')).convert('RGB'))
    b, im = _bordo(P, T, 90, W, H, box, base, col)
    Image.fromarray(b).save(out)
    toon, _ = vista.render([(P, T, (0.98, 0.74, 0.53))], yaw=90, size=(W, H), box=box, outline=True, bg=(230, 230, 235), smooth=True)
    Image.blend(Image.fromarray(base), toon, 0.5).save(out.replace('.png', '_mix.png'))
def fronte(P, T, out, col=(255, 30, 30)):
    S_PX, CX, EYE_PX, EYE_Y = 0.000545, 902.5, 377.5, 1.6164
    x0, y0, x1, y1 = 640, 120, 1165, 700
    W, H = x1 - x0, y1 - y0
    xa = (x0 - CX) * S_PX; xb = (x1 - CX) * S_PX; ya = EYE_Y - (y1 - EYE_PX) * S_PX; yb = EYE_Y - (y0 - EYE_PX) * S_PX
    base = np.asarray(Image.open(os.path.join(REF, 'ren_testa_3viste.png')).convert('RGB').crop((x0, y0, x1, y1)))
    b, im = _bordo(P, T, 0, W, H, (xa, xb, ya, yb), base, col)
    Image.fromarray(b).save(out)
    toon, _ = vista.render([(P, T, (0.98, 0.74, 0.53))], yaw=0, size=(W, H), box=(xa, xb, ya, yb), outline=True, bg=(230, 230, 235), smooth=True)
    Image.blend(Image.fromarray(base), toon, 0.5).save(out.replace('.png', '_mix.png'))
if __name__ == '__main__':
    f = sys.argv[1]; tag = sys.argv[2]; ear = float(sys.argv[3]) if len(sys.argv) > 3 else 0.026
    s = np.load(f); P, T = s['P'], s['T']; keep = P[T][:, :, 1].min(1) > 1.40
    profilo(P, T[keep], os.path.join(HERE, 'ov_prof_%s.png' % tag), ear_z=ear)
    fronte(P, T[keep], os.path.join(HERE, 'ov_fronte_%s.png' % tag))
