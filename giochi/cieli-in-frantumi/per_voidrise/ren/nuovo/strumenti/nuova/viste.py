# viste.py: his three drawings of the head as views with a scale, for laying the hair locks on them.
#   fronte : FRONTE panel of ren_testa_3viste.png (0.545 mm/px, eyes at 1.6164, centre x 902.5)
#   profilo: rif_profilo.png, his left side (0.402 mm/px, eye row 1.615, ear centre at z 0.026 after forma_testa)
#   retro  : ren_retro.png (1.22 mm/px, feet at 1490 px, centre x 507), seen from behind
# u is the drawing's horizontal axis in metres: model x for the front, model z for the profile, -x for the back
# (so u grows to the right of the drawing in every view).
import os, sys, numpy as np
from PIL import Image
import scipy.ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
REF = os.path.join(HERE, '..', '..', 'ren', 'lab', 'ref')
E1 = 0.026

VISTE = {
    'fronte': dict(file=os.path.join(REF, 'ren_testa_3viste.png'), crop=(600, 0, 1200, 700), s=0.000545,
                   u0=902.5, y0=377.5, Y0=1.6164, su=1.0, yaw=0),
    'profilo': dict(file=os.path.join(HERE, '..', 'rif_profilo.png'), crop=(0, 0, 735, 720), s=0.000402,
                    u0=445.0, y0=398.0, Y0=1.615, su=-1.0, uoff=E1, yaw=90),
    'retro': dict(file=os.path.join(REF, 'ren_retro.png'), crop=(330, 0, 690, 300), s=0.00122,
                  u0=507.0, y0=1490.0 - 1.615 / 0.00122, Y0=1.615, su=1.0, yaw=180),
}

def immagine(nome):
    v = VISTE[nome]; im = Image.open(v['file']).convert('RGB').crop(v['crop']); return np.asarray(im)

def px(nome, u, y):
    """metres (u, y) -> pixel (col, row) of the cropped image"""
    v = VISTE[nome]; c0, r0 = v['crop'][0], v['crop'][1]
    if nome == 'profilo': col = v['u0'] - (u - v['uoff']) / v['s']
    else: col = v['u0'] + u / v['s']
    row = v['y0'] - (y - v['Y0']) / v['s']
    return col - c0, row - r0

def metri(nome, col, row):
    v = VISTE[nome]; c0, r0 = v['crop'][0], v['crop'][1]; col = col + c0; row = row + r0
    if nome == 'profilo': u = v['uoff'] + (v['u0'] - col) * v['s']
    else: u = (col - v['u0']) * v['s']
    y = v['Y0'] - (row - v['y0']) * v['s']
    return u, y

def proietta(nome, P):
    """3D points -> (u, y) of the view (u: x front, z profile (his left side, face to the left), -x back)"""
    if nome == 'fronte': return P[:, 0], P[:, 1]
    if nome == 'profilo': return P[:, 2], P[:, 1]
    return -P[:, 0], P[:, 1]

def box(nome):
    """the cropped image as a vista.render box (screen x left->right in the turned model frame) and its size"""
    im = immagine(nome); H, W = im.shape[:2]
    ua, ybot = metri(nome, 0, H); ub, ytop = metri(nome, W, 0)
    if nome == 'profilo': ua, ub = -ua, -ub          # yaw 90: screen x = -z
    return (ua, ub, ybot, ytop), (W, H)

def capelli(nome):
    """the hair pixels of the drawing (dark purple / black, big blobs, outlines included)"""
    a = immagine(nome).astype(float); R, G, B = a[..., 0], a[..., 1], a[..., 2]
    bg = np.median(np.r_[a[:4].reshape(-1, 3), a[:, :4].reshape(-1, 3)], 0)
    lum = 0.3 * R + 0.59 * G + 0.11 * B
    sfondo = np.abs(a - bg).sum(-1) < 30
    pelle = (R > 120) & (R - B > 45) & (R >= G) & (G >= B - 5) & ~sfondo
    teal = (G > R + 15) & (B > R + 5)
    m = ((lum < 125) & ~teal | (B - G >= 4) & (R - G >= 6) & (lum < 160)) & ~pelle & ~sfondo
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.where(sz > 300)[0])
    m = ndi.binary_closing(m, iterations=3)
    return m
