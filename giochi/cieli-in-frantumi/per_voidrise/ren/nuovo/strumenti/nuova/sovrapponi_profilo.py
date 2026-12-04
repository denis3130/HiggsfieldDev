# the 3D skin seen from his left, at the profile drawing's scale (eye-chin anchored, ear at the drawing's ear),
# drawn as a red outline over rif_profilo.png
import sys, numpy as np, scipy.ndimage as ndi
from PIL import Image
sys.path.insert(0, '.'); import vista
S_PX = 0.000402                     # metres per pixel of rif_profilo (eye 398 -> chin 622 = 1.615 -> 1.525)
EAR_PX, EAR_Z, EYE_PX, EYE_Y = 445, 0.06, 398, 1.615
def box_profilo(W=735, H=720, s=S_PX):
    cx = (W / 2 - EAR_PX) * s - EAR_Z; cy = (EYE_PX - H / 2) * s + EYE_Y
    return (cx - W * s / 2, cx + W * s / 2, cy - H * s / 2, cy + H * s / 2)
def contorno(P, T, out, rif='rif_profilo.png', col=(255, 30, 30), yaw=90):
    W, H = 735, 720
    im, _ = vista.render([(P, T, (0.98, 0.74, 0.53))], yaw=yaw, size=(W, H), box=box_profilo(), outline=False, bg=(0, 0, 0))
    m = np.asarray(im).sum(2) > 0
    e = m ^ ndi.binary_erosion(m, iterations=2)
    base = np.asarray(Image.open(rif).convert('RGB')).copy()
    base[e] = col
    Image.fromarray(base).save(out); return m
if __name__ == '__main__':
    s = np.load(sys.argv[1] if len(sys.argv) > 1 else 'pelle.npz'); P, T = s['P'], s['T']
    keep = P[T][:, :, 1].min(1) > 1.40
    contorno(P, T[keep], sys.argv[2] if len(sys.argv) > 2 else 'nuova/ov_profilo.png')
