# decal.py: Ren's drawn face as a texture, taken from his eye-detail panel (ren_testa_dettagli.png): his left eye and
# brow (the cleaner one) cleaned of the hair strands that cross it, mirrored for his right eye; the nose and the mouth;
# everything on flat skin. Front projection: the texture covers the face plane x in [-X0, X0], y in [Y0, Y1] (metres).
import numpy as np, os
from PIL import Image
import scipy.ndimage as ndi
from skimage.restoration import inpaint_biharmonic

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, '..', 'ren', 'lab', 'ref', 'ren_testa_dettagli.png')
PANEL = (517, 532, 1017, 992)                     # the eye-detail panel in the sheet
# panel pixels -> metres: iris centres at (135, 179.6) and (363.3, 179.6) = x -/+0.0275, eye line y 1.6154
CXP, EYP, MPP = 249.2, 179.6, 0.0002409
SKIN = np.array([252, 186, 137], float)
# texture: the face plane
X0, Y0, Y1 = 0.066, 1.535, 1.655
RES = 1024                                         # px across 2*X0 (0.129 mm/px)

def pannello():
    return np.asarray(Image.open(REF).convert('RGB').crop(PANEL)).astype(float)

def m2p(x, y):
    """metres -> panel px"""
    return CXP + x / MPP, EYP - (y - 1.6154) / MPP

def capelli_mask(A, dil=3):
    """hair pixels (the purple strands and their black outlines)"""
    hair_cols = np.array([[71, 55, 65], [100, 76, 95], [56, 42, 52], [120, 92, 112]], float)
    d = np.min(np.linalg.norm(A[..., None, :] - hair_cols[None, None], axis=-1), -1)
    sat = A.max(-1) - A.min(-1)
    viola = (d < 26) & (A[..., 2] - A[..., 1] >= 5) & (A[..., 0] - A[..., 1] >= 8)   # purple (greys and orange shadows are not)
    viola = ndi.binary_opening(viola, iterations=1)
    lab, n = ndi.label(viola); sz = ndi.sum(viola, lab, range(1, n + 1))
    viola = np.isin(lab, np.where(sz >= 12)[0] + 1)
    nero = A.max(-1) < 60
    bordo = ndi.binary_dilation(viola, iterations=dil) & nero
    return viola | bordo

def pulisci(A, M, r=7):
    """the masked pixels rebuilt from around (biharmonic), then each snapped to the nearest of the colours actually
    present around it (so a brow stays black and the crease stays brown: no colour from elsewhere comes in)"""
    out = A.copy()
    for c in range(3):
        out[..., c] = inpaint_biharmonic(A[..., c] / 255.0, M) * 255.0
    H, W = M.shape
    for y, x in zip(*np.where(M)):
        y0, y1, x0, x1 = max(y - r, 0), min(y + r + 1, H), max(x - r, 0), min(x + r + 1, W)
        win = A[y0:y1, x0:x1][~M[y0:y1, x0:x1]]
        if len(win) == 0: continue
        out[y, x] = win[np.argmin(np.linalg.norm(win - out[y, x], axis=1))]
    return out

from PIL import ImageDraw

# his left eye, traced from the class maps of the eye-detail panel (panel px). The eye itself (lids, white, iris,
# pupil, lights) is kept from his drawing (OCCHIO, with the strand that crosses it rebuilt); the brow, the crease
# shadow and the crease line are redrawn as clean shapes on his edges (a strand crosses them in the drawing)
OCCHIO = [(281, 186), (298, 186), (316, 181), (322, 177), (350, 160), (376, 154), (400, 147), (424, 143), (440, 141),
          (448, 142), (450, 150), (447, 162), (440, 180), (430, 190), (410, 201), (400, 206), (376, 207),
          (346, 207), (328, 207), (318, 206), (304, 206), (298, 207), (289, 203), (283, 193)]
SOPRACCIGLIO = [(281, 183.5), (292, 176), (304, 171), (316, 164), (322, 161), (346, 148), (376, 129), (400, 114),
                (424, 105), (436, 101), (442, 98.5), (482, 82), (482, 83.5), (441, 112.5), (436, 113.5), (424, 120.5),
                (400, 134.5), (376, 151.5), (350, 162), (322, 181), (316, 185), (304, 188.5), (298, 189.5),
                (292, 187.5), (286, 186.5)]
PIEGA = [(352, 162), (376, 151), (400, 134), (424, 120), (436, 113), (442, 112), (466, 103), (449, 141.5),
         (442, 143), (436, 144), (424, 146), (400, 150), (376, 157), (352, 166)]
LINEA_PIEGA = [(384, 147.2), (392, 145.6), (400, 144.0), (410, 141.8), (420, 140.0), (428, 139.0), (434, 138.8)]
NASO = [(238, 240), (252, 240), (253, 300), (262, 311), (277, 311), (278, 325), (262, 327), (254, 337), (244, 337),
        (230, 325), (216, 304), (226, 280), (236, 252)]
BOCCA = [(198, 362), (306, 362), (306, 384), (276, 394), (276, 410), (230, 410), (230, 394), (198, 384)]
# the strand that crosses his left eye in the drawing (its body over the brow, its thin tip across the white)
CIOCCA = [(402, 92), (401, 112), (403, 124), (401, 148), (399, 155), (394, 163), (391, 171), (390, 180), (397, 180),
          (399, 171), (403, 163), (407, 157), (410, 148), (413, 136), (414, 124), (419, 112), (425, 92)]
NERO = (21, 19, 21); OMBRA = (171, 110, 78)
SOTTO = [('poly', OMBRA, PIEGA)]
SOPRA = [('line', NERO, LINEA_PIEGA, 1.6), ('poly', NERO, SOPRACCIGLIO)]
NASO_V = [('poly', OMBRA, [(246, 224), (248, 224), (248, 246), (240, 246)]), ('line', NERO, [(248.6, 225), (248.6, 246)], 2.2)]

SS = 2                                             # the layers are built at 2x the panel resolution

def maschera(poli, shape, k=4, sfuma=1.2):
    """polygon mask (panel px) at SS x the panel resolution, drawn k x finer and averaged, then a little softened"""
    H, W = shape; H, W = H * SS, W * SS; im = Image.new('L', (W * k, H * k), 0); d = ImageDraw.Draw(im)
    for P in poli: d.polygon([(x * k * SS, y * k * SS) for x, y in P], fill=255)
    m = np.asarray(im.resize((W, H), Image.BOX)).astype(float) / 255.0
    return ndi.gaussian_filter(m, sfuma * SS) if sfuma > 0.05 else m

def vettori(lista, shape, k=4):
    """shapes at SS x the panel resolution, drawn k x finer on transparent, returned as (rgb, alpha)"""
    H, W = shape; H, W = H * SS, W * SS; im = Image.new('RGBA', (W * k, H * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = k * SS
    for v in lista:
        if v[0] == 'poly': d.polygon([(x * f, y * f) for x, y in v[2]], fill=v[1] + (255,))
        else: d.line([(x * f, y * f) for x, y in v[2]], fill=v[1] + (255,), width=int(round(v[3] * f)), joint='curve')
    a = np.asarray(im.resize((W, H), Image.BOX)).astype(float)
    al = np.clip(a[..., 3] / 255.0, 0, 1); rgb = a[..., :3] / np.maximum(al[..., None], 1e-6)
    return rgb, al

def su(img):
    """a panel-resolution image brought to SS x (bicubic, no ringing past the input's range)"""
    H, W = img.shape[:2]; out = np.zeros((H * SS, W * SS) + img.shape[2:])
    from scipy.ndimage import zoom
    z = zoom(img, (SS, SS) + (1,) * (img.ndim - 2), order=3, grid_mode=True, mode='nearest')
    return np.clip(z, img.min(), img.max())

def sopra(base, abase, rgb, a):
    """'over' compositing of (rgb, a) on (base, abase)"""
    ao = a + abase * (1 - a)
    out = (rgb * a[..., None] + base * (abase * (1 - a))[..., None]) / np.maximum(ao[..., None], 1e-6)
    return out, ao

def texture(save=True):
    A = pannello(); sh = A.shape[:2]
    M = capelli_mask(A) | (maschera([CIOCCA], sh, sfuma=0)[::SS, ::SS] > 0.5)
    x0, y0, x1, y1 = (270, 88, 456, 214)
    mo0 = np.zeros(sh); mo0[:] = maschera([OCCHIO], sh, sfuma=0)[::SS, ::SS]
    reg = ndi.binary_dilation(mo0 > 0.5, iterations=4)
    B = A.copy(); B[y0:y1, x0:x1] = pulisci(A[y0:y1, x0:x1], M[y0:y1, x0:x1] & reg[y0:y1, x0:x1])
    B2 = su(B); A2 = su(A)
    mo = maschera([OCCHIO], sh, sfuma=0.7)
    # the eye layer (his left eye; both eyes are sampled from it): crease shadow, his drawn eye, crease line, brow
    rgb, al = vettori(SOTTO, sh)
    rgb, al = sopra(rgb, al, B2, mo)
    r2, a2 = vettori(SOPRA, sh); rgb, al = sopra(rgb, al, r2, a2)
    # the centre layer (as drawn): the nose with its top carried up under the fringe, the mouth
    mc = maschera([NASO, BOCCA], sh, sfuma=0.7)
    crgb, cal = A2, mc
    r3, a3 = vettori(NASO_V, sh); crgb, cal = sopra(crgb, cal, r3, a3)
    # the texture, sampled straight at its final resolution
    Wt = RES; Ht = int(round(RES * (Y1 - Y0) / (2 * X0))); can = np.tile(SKIN, (Ht, Wt, 1))
    jj, ii = np.meshgrid(np.arange(Wt) + 0.5, np.arange(Ht) + 0.5)
    xm = -X0 + jj * (2 * X0 / Wt); ym = Y1 - ii * ((Y1 - Y0) / Ht)
    from scipy.ndimage import map_coordinates
    def campiona(img, X, Y):
        # layer px (SS x panel) of panel coords X, Y
        return np.stack([map_coordinates(img[..., c], [Y * SS - 0.5, X * SS - 0.5], order=1, mode='constant', cval=0.0) for c in range(img.shape[2])], -1)
    Yp = EYP - (ym - 1.6154) / MPP
    occhi = campiona(np.dstack([rgb * al[..., None], al[..., None]]), CXP + np.abs(xm) / MPP, Yp)
    centro = campiona(np.dstack([crgb * cal[..., None], cal[..., None]]), CXP + xm / MPP, Yp)
    for L in (occhi, centro):
        a = np.clip(L[..., 3:], 0, 1); can = can * (1 - a) + L[..., :3]      # premultiplied
    img = Image.fromarray(np.clip(can, 0, 255).astype(np.uint8))
    if save: img.save(os.path.join(HERE, 'faccia_tex.png'))
    return img, M

if __name__ == '__main__':
    img, M = texture()
    A = pannello()
    vis = A.copy(); vis[M] = [0, 255, 0]
    Image.fromarray(vis.astype(np.uint8)).save(os.path.join(HERE, 'decal_mask.png'))
    print(img.size)
