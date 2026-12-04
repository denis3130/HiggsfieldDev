# orecchio_tex.py: the inside of the ear (concha, antihelix, tragus and their lines) from his profile drawing, laid
# on the ear as a decal seen from the side: the texture covers z 0..0.056, y 1.560..1.636 (the profile drawing's own
# calibration). Hair is told from lines by colour (purple) and thickness (dark patches wider than ~2 mm); what is
# hair becomes plain skin, the dark shapes enclosed by the ear stay. Colours brought to the face texture's skin.
# Output: ../anteprima/orecchio.png (stays out of the repository: it is his drawing)
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__))
Z0, Z1, Y0, Y1 = 0.000, 0.056, 1.560, 1.636
S_MM = 0.000402
def px(z, y): return (445 - (z - 0.026) / S_MM, 398 - (y - 1.615) / S_MM)
def costruisci(k=4):
    a = np.asarray(Image.open(os.path.join(HERE, '..', 'rif_profilo.png')).convert('RGB')).astype(float)
    c0, r0 = px(Z1, Y1); c1, r1 = px(Z0, Y0)
    # resampled on an exact grid (k pixels per drawing pixel)
    W, H = int(round((c1 - c0) * k)), int(round((r1 - r0) * k))
    cc = c0 + (np.arange(W) + 0.5) / k - 0.5; rr = r0 + (np.arange(H) + 0.5) / k - 0.5
    R, C = np.meshgrid(rr, cc, indexing='ij')
    img = np.stack([ndi.map_coordinates(a[:, :, i], [R, C], order=3, mode='nearest') for i in range(3)], -1).clip(0, 255)
    lum = img.mean(2)
    dark = lum < 70
    thick = ndi.binary_opening(dark, structure=np.ones((5 * k, 5 * k)))
    thick = ndi.binary_dilation(thick, iterations=k) & dark
    purple = (img[:, :, 2] > img[:, :, 1] + 12) & (lum < 140)
    hair = thick | purple
    hair = ndi.binary_opening(hair, iterations=k // 2)
    # the ear: what is not hair, with the dark shapes it encloses
    pelle = ~hair
    lab, n = ndi.label(pelle)
    zc, yc = 0.030, 1.600                                         # the concha
    i0 = int((Y1 - yc) / (Y1 - Y0) * H); j0 = int((Z1 - zc) / (Z1 - Z0) * W)
    keep = lab == lab[i0, j0]
    keep = ndi.binary_fill_holes(keep)
    # skin colour of the face texture (the decal must not change the skin's tone)
    tex = np.asarray(Image.open(os.path.join(HERE, '..', 'anteprima', 'faccia.png')).convert('RGB')).astype(float)
    pf = tex[2:8, 2:8].reshape(-1, 3).mean(0)
    chiaro = keep & (lum > 170)
    pd = np.median(img[chiaro], 0)
    img = img * (pf / pd)[None, None]
    # the ear's outer line stays: orecchio_uv.py lays it exactly on the model's rim (without it the rim had no line
    # where the model's own outline does not show). Nothing lighter than the skin: the drawing's thin highlights
    # along the rims read as white lines
    img[keep & (img.mean(2) > pf.mean() - 4)] = pf
    # only the ear: below it (the jaw's shadow, y < 1.578) and in front of the tragus (the cheek's lines, z > 0.047)
    # plain skin, and the specks of hair left at the edge of the temple too
    Hh, Ww = keep.shape
    zz = Z1 - (np.arange(Ww) + 0.5) / Ww * (Z1 - Z0); yy = Y1 - (np.arange(Hh) + 0.5) / Hh * (Y1 - Y0)
    fuori = (yy[:, None] < 1.578) | (zz[None, :] > 0.047)
    viola = (img[:, :, 2] > img[:, :, 1] + 8) & (img.mean(2) < 170)
    # a grey tuft of hair left in front of the ear's top (z 0.041-0.046, y 1.5955-1.6045): grey, unlike the ear's
    # warm lines (near black) and their warm edges
    lm = img.mean(2)
    ciuffo = ((zz[None, :] > 0.0405) & (zz[None, :] < 0.047) & (yy[:, None] > 1.5955) & (yy[:, None] < 1.6045)
              & (lm > 50) & (lm < 215) & (np.abs(img[:, :, 0] - img[:, :, 1]) < 28))
    img[fuori | viola | ciuffo] = pf
    # the drawing's faint tones (soft peach blotches, a few points from the skin) are plain skin: stretched over
    # the curl of the rim they showed as smudges from behind. The shading and the lines stay
    img[keep & (np.abs(img - pf).sum(2) < 40)] = pf
    out = np.where(keep[:, :, None], img, pf[None, None]).clip(0, 255).astype(np.uint8)
    return out, keep, pf, pd
if __name__ == '__main__':
    out, keep, pf, pd = costruisci()
    Image.fromarray(out).save(os.path.join(HERE, '..', 'anteprima', 'orecchio.png'))
    print('ear decal', out.shape, 'skin face', pf.round(), 'skin drawing', pd.round(), 'ear px', keep.sum())
    Image.fromarray(out).resize((out.shape[1] * 2, out.shape[0] * 2)).save(os.path.join(HERE, '_orecchio_tex.png'))
