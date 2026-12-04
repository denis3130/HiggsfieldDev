# classi.py: every pixel of his drawings sorted into background / skin / hair / other (eyes, clothes), for carving the
# hair out of the views and for painting it with the drawings themselves.
import numpy as np, os
from PIL import Image
import scipy.ndimage as ndi
S = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad'
HERE = os.path.dirname(os.path.abspath(__file__))
SFONDO, PELLE, CAPELLI, ALTRO = 0, 1, 2, 3

def _maschere(im):
    a = im.astype(float); R, G, B = a[..., 0], a[..., 1], a[..., 2]
    bg = np.median(np.r_[a[:4].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)], 0)
    lum = 0.3 * R + 0.59 * G + 0.11 * B
    sfondo = np.abs(a - bg).sum(-1) < 30
    pelle = (R > 120) & (R - B > 45) & (R >= G) & (G >= B - 5) & ~sfondo
    teal = (G > R + 15) & (B > R + 5)
    scuro = (lum < 125) & ~teal
    viola = (B - G >= 4) & (R - G >= 6) & (lum < 160)
    capelli = (scuro | viola) & ~pelle & ~sfondo
    # thin dark lines (outlines) inside skin are not hair: open the hair mask, keep big blobs
    cap = ndi.binary_opening(capelli, iterations=2)
    lab, n = ndi.label(cap); sizes = ndi.sum(cap, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.where(sizes > 400)[0])
    # pixels of the outlines next to the hair belong to it (the drawn edge of the locks)
    keep = keep | (capelli & ndi.binary_dilation(keep, iterations=3))
    return keep, capelli, pelle, sfondo
def classifica(im, riga_max=None):
    keep, capelli, pelle, sfondo = _maschere(im)
    if riga_max is not None:                     # only the hair blobs that reach above the chin (not neck shadows)
        lab, n = ndi.label(keep); tops = ndi.minimum_position(np.ones_like(lab), lab, range(1, n + 1))
        ok = [i + 1 for i, t in enumerate(tops) if t[0] < riga_max]; keep = np.isin(lab, ok)
    C = np.full(keep.shape, ALTRO, np.uint8); C[sfondo] = SFONDO; C[pelle] = PELLE; C[keep] = CAPELLI
    linee = capelli & ~keep
    C[linee & ndi.binary_dilation(pelle, iterations=3)] = PELLE
    # light highlights inside a lock look like background: background pixels closed in by hair (a gap of a few
    # pixels) are hair
    chiuso = ndi.binary_closing(C == CAPELLI, iterations=3)
    C[(C == SFONDO) & chiuso] = CAPELLI
    return C

def carica(nome):
    f = {'fronte': S + '/ren/lab/ref/ren.png', 'retro': S + '/ren/lab/ref/ren_retro.png',
         'profilo': os.path.join(HERE, 'rif_profilo.png')}[nome]
    im = np.asarray(Image.open(f).convert('RGB'))
    if nome in ('fronte', 'retro'): im = im[0:330, 300:720]       # the head (offset 300, 0)
    return im, classifica(im, riga_max=215 if nome in ('fronte', 'retro') else 560)

if __name__ == '__main__':
    pal = np.array([[255, 255, 255], [250, 190, 140], [80, 40, 120], [0, 200, 120]], np.uint8)
    ims = []
    for nome in ('fronte', 'retro', 'profilo'):
        im, C = carica(nome); v = pal[C]
        ims.append(Image.fromarray(np.concatenate([im, v], 1)))
    W = max(i.size[0] for i in ims); H = sum(i.size[1] for i in ims); c = Image.new('RGB', (W, H), 'white'); y = 0
    for i in ims: c.paste(i, (0, y)); y += i.size[1]
    c.save('classi_prova.png'); print(c.size)
