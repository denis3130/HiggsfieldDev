# orecchio_contorno.py: the ear's outline seen from the side, in the model's units (z, y), from his profile drawing.
# Where the ear meets the hair (its back rim and its top) the outline is the edge of the ear's skin, found as in
# orecchio_tex.py (hair told by colour and thickness). Where the ear has no line of its own (in front it runs into the
# cheek, and its lobe sits on the jaw's line) two hand-placed lines close it: the root, where the ear joins the
# head, and the lobe's lower edge. They are read from a local file next to the outline, as they are traced on his
# drawing:   {"radice": [[z, y], ...] bottom to top, "lobo": [[z, y], ...] back to front, and optionally
# "aggiunte": [[[z, y], ...], ...], polygons of ear hidden under the hair (the front of the helix's top)}
# Output (local, it is traced from his drawing): {"contorno": [[z, y], ...] (counter-clockwise seen from +x),
# "radice": [0/1 per point: 1 on the attached front edge]}
#   python3 orecchio_contorno.py mano.json out.json [overlay.png]
import os, sys, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage import measure
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import orecchio_tex as ot

def maschera_pelle(k=4):
    """the ear's skin with the shapes it encloses (orecchio_tex's rule), on the decal's grid"""
    a = np.asarray(Image.open(os.path.join(HERE, '..', 'rif_profilo.png')).convert('RGB')).astype(float)
    c0, r0 = ot.px(ot.Z1, ot.Y1); c1, r1 = ot.px(ot.Z0, ot.Y0)
    W, H = int(round((c1 - c0) * k)), int(round((r1 - r0) * k))
    cc = c0 + (np.arange(W) + 0.5) / k - 0.5; rr = r0 + (np.arange(H) + 0.5) / k - 0.5
    R, C = np.meshgrid(rr, cc, indexing='ij')
    img = np.stack([ndi.map_coordinates(a[:, :, i], [R, C], order=3, mode='nearest') for i in range(3)], -1).clip(0, 255)
    lum = img.mean(2)
    dark = lum < 70
    thick = ndi.binary_opening(dark, structure=np.ones((5 * k, 5 * k)))
    thick = ndi.binary_dilation(thick, iterations=k) & dark
    purple = (img[:, :, 2] > img[:, :, 1] + 12) & (lum < 140)
    hair = ndi.binary_opening(thick | purple, iterations=k // 2)
    zz = ot.Z1 - (np.arange(W) + 0.5) / W * (ot.Z1 - ot.Z0); yy = ot.Y1 - (np.arange(H) + 0.5) / H * (ot.Y1 - ot.Y0)
    return ~hair, zz, yy, img

def lato_di(pl, Z, Y, verso):
    """True on the side of the polyline pl (a function z(y) for 'radice', y(z) for 'lobo') that belongs to the ear"""
    pl = np.asarray(pl, float)
    if verso == 'radice':                      # the ear is behind the root: z < z_root(y)
        o = np.argsort(pl[:, 1]); return Z < np.interp(Y, pl[o, 1], pl[o, 0])
    o = np.argsort(pl[:, 0]); return Y > np.interp(Z, pl[o, 0], pl[o, 1])   # above the lobe's lower edge

def contorno(mano, n=96, liscio_mm=0.8, k=4):
    pelle, zz, yy, img = maschera_pelle(k)
    Z, Y = np.meshgrid(zz, yy)
    from skimage.draw import polygon
    for pg in mano.get('aggiunte', []):                 # ear hidden by the hair, added by hand
        pg = np.asarray(pg, float)
        rr, cc = polygon(np.interp(pg[:, 1], yy[::-1], np.arange(len(yy))[::-1]),
                         np.interp(pg[:, 0], zz[::-1], np.arange(len(zz))[::-1]), pelle.shape)
        pelle = pelle.copy(); pelle[rr, cc] = True
    m = pelle & lato_di(mano['radice'], Z, Y, 'radice') & lato_di(mano['lobo'], Z, Y, 'lobo')
    lab, _ = ndi.label(m)
    i0 = np.argmin(np.abs(yy - 1.600)); j0 = np.argmin(np.abs(zz - 0.030))          # the concha
    m = lab == lab[i0, j0]
    h = (ot.Z1 - ot.Z0) / len(zz)                                                     # metres per cell
    disco = lambda r: (np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r)
    m = ndi.binary_fill_holes(ndi.binary_closing(m, structure=disco(int(round(0.0012 / h)))))
    m = ndi.binary_opening(m, structure=disco(int(round(0.0008 / h))))
    c = max(measure.find_contours(m.astype(float), 0.5), key=len)                   # rows, cols
    P = np.c_[np.interp(c[:, 1], np.arange(len(zz)), zz), np.interp(c[:, 0], np.arange(len(yy)), yy)]
    # smoothed along the outline, then laid out evenly
    s = max(1.0, liscio_mm * 1e-3 / np.median(np.linalg.norm(np.diff(P, axis=0), axis=1)))
    P = np.c_[ndi.gaussian_filter1d(P[:, 0], s, mode='wrap'), ndi.gaussian_filter1d(P[:, 1], s, mode='wrap')]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[P, P[:1]], axis=0), axis=1))]
    t = np.linspace(0, d[-1], n, endpoint=False)
    Q = np.c_[np.interp(t, d, np.r_[P[:, 0], P[:1, 0]]), np.interp(t, d, np.r_[P[:, 1], P[:1, 1]])]
    # counter-clockwise seen from +x: there z grows to the left, so in (-z, y) the signed area is positive
    a = 0.5 * np.sum(-Q[:, 0] * np.roll(Q[:, 1], -1) + np.roll(Q[:, 0], -1) * Q[:, 1])
    if a < 0: Q = Q[::-1]
    # attached where the outline runs along the root line (within 1 mm)
    r = np.asarray(mano['radice'], float); o = np.argsort(r[:, 1])
    rad = np.abs(Q[:, 0] - np.interp(Q[:, 1], r[o, 1], r[o, 0])) < 0.0010
    return Q, rad, img, zz, yy

def sovrapponi(Q, rad, mano, out, S=5):
    im = Image.open(os.path.join(HERE, '..', 'rif_profilo.png')).convert('RGB')
    c0, r0 = ot.px(0.060, 1.634); c1, r1 = ot.px(0.002, 1.566)
    c0, r0, c1, r1 = int(c0), int(r0), int(c1), int(r1)
    im = im.crop((c0, r0, c1, r1)).resize(((c1 - c0) * S, (r1 - r0) * S), Image.LANCZOS); d = ImageDraw.Draw(im)
    f = lambda z, y: ((ot.px(z, y)[0] - c0) * S, (ot.px(z, y)[1] - r0) * S)
    for nome, col in (('radice', (0, 200, 0)), ('lobo', (0, 120, 255))):
        d.line([f(*p) for p in mano[nome]], fill=col, width=2)
    for pg in mano.get('aggiunte', []):
        d.line([f(*p) for p in pg + pg[:1]], fill=(200, 0, 200), width=1)
    pts = [f(*p) for p in Q]
    for i in range(len(pts)):
        d.line([pts[i], pts[(i + 1) % len(pts)]], fill=(255, 40, 40) if not rad[i] else (255, 200, 0), width=3)
    im.save(out)

if __name__ == '__main__':
    mano = json.load(open(sys.argv[1]))
    Q, rad, *_ = contorno(mano)
    json.dump(dict(contorno=np.round(Q, 6).tolist(), radice=rad.astype(int).tolist()), open(sys.argv[2], 'w'))
    print('outline: %d points, z %.4f..%.4f, y %.4f..%.4f, attached %d' % (len(Q), Q[:, 0].min(), Q[:, 0].max(),
          Q[:, 1].min(), Q[:, 1].max(), rad.sum()))
    if len(sys.argv) > 3: sovrapponi(Q, rad, mano, sys.argv[3])
