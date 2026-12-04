# dipingi.py: the hair painted with his drawings. Every vertex takes its colour from the views that see it (front:
# ren.png; back: ren_retro.png; sides: the profile panel; over the face: the front panel, which is what the face was
# painted from), weighted by how squarely it faces each of them; a view that cannot see it (hidden by hair or head)
# does not paint it.
import numpy as np, os
from PIL import Image
import scipy.ndimage as ndi
from scipy.ndimage import map_coordinates
import classi, scolpisci as sc, griglia4
from capelli import C0
HERE = os.path.dirname(os.path.abspath(__file__))
S = classi.S
SF = (1.6154 - 1.54) / (628 - 425)

def px_pannello(x, y): return 398 + x / SF, 425 + (1.6154 - y) / SF

def zona_viso(x, y):
    """1 over the face (where the front panel paints the fringe), fading out at the temples and above the forehead"""
    def ss(a, b, t): t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    return (1 - ss(0.066, 0.086, np.abs(x))) * (1 - ss(1.690, 1.715, y)) * ss(1.53, 1.55, y)

def tessiture(out_dir):
    """the four drawings as textures: hair colour kept, everything else filled with the nearest hair colour (so a
    vertex at the edge never picks the background); alpha = 1 on hair"""
    out = {}
    imF, CF = classi.carica('fronte'); imB, CB = classi.carica('retro'); imP, CP = classi.carica('profilo')
    imQ = np.asarray(Image.open(os.path.join(HERE, 'rif_fronte.png')).convert('RGB')); CQ = classi.classifica(imQ, riga_max=600)
    for nome, im, C in (('F', imF, CF), ('B', imB, CB), ('P', imP, CP), ('Q', imQ, CQ)):
        hair = C == classi.CAPELLI
        fill = riempi(im[..., :3].astype(np.float32), hair).astype(np.uint8)
        Image.fromarray(np.ascontiguousarray(fill[..., :3]), 'RGB').save(os.path.join(out_dir, 'capelli_%s.png' % nome))   # RGB: no browser alpha games
        morbido = ndi.gaussian_filter(ndi.binary_dilation(hair, iterations=3).astype(np.float32), 2.0)
        out[nome] = (morbido, im.shape[1], im.shape[0])     # the drawn hair, a little wider and soft at its edge
    return out

def riempi(im, m, livelli=8):
    """the colours of the drawn hair spread smoothly over the rest of the image (push-pull: averages at coarser and
    coarser scales fill the holes), so a surface the drawing does not cover gets a plausible hair colour, not a
    smear of its black outline"""
    H, W = m.shape
    piramide = [(im * m[..., None], m.astype(np.float32))]
    for _ in range(livelli):
        c, w = piramide[-1]
        if min(c.shape[:2]) < 4: break
        h2, w2 = c.shape[0] // 2 * 2, c.shape[1] // 2 * 2
        c2 = c[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 3).sum((1, 3)); w2_ = w[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2).sum((1, 3))
        piramide.append((c2, w2_))
    c, w = piramide[-1]; col = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(piramide[:-1]):
        su = np.repeat(np.repeat(col, 2, 0), 2, 1)
        su = np.pad(su, ((0, c.shape[0] - su.shape[0]), (0, c.shape[1] - su.shape[1]), (0, 0)), mode='edge')
        su = ndi.gaussian_filter(su, (1.0, 1.0, 0))
        own = c / np.maximum(w, 1e-6)[..., None]; a = np.clip(w, 0, 1)[..., None]
        col = own * a + su * (1 - a)
    out = col.copy(); out[m] = im[m]; return out

def mappe_profondita(assi, occ):
    """for each of the four directions, the coordinate of the first occupied voxel seen from that side"""
    xs, ys, zs = assi
    anyz = occ.any(2); anyx = occ.any(0)
    zF = np.where(anyz, zs[len(zs) - 1 - np.argmax(occ[:, :, ::-1], 2)], -np.inf)
    zB = np.where(anyz, zs[np.argmax(occ, 2)], np.inf)
    xL = np.where(anyx, xs[len(xs) - 1 - np.argmax(occ[::-1], 0)], -np.inf)
    xR = np.where(anyx, xs[np.argmax(occ, 0)], np.inf)
    return zF, zB, xL, xR

def campo2(m, us, vs, u, v):
    hu = us[1] - us[0]; hv = vs[1] - vs[0]
    return map_coordinates(m.astype(np.float32), [(u - us[0]) / hu, (v - vs[0]) / hv], order=1, mode='nearest')

def dipingi(V, N, assi, phi_capelli, phi_testa, tex, tol=0.004, esp=4, pannello=False):
    xs, ys, zs = assi; x, y, z = V.T
    occ = (phi_capelli < 0) | (phi_testa < 0)
    zF, zB, xL, xR = mappe_profondita(assi, occ)
    finite = lambda a, fill: np.where(np.isfinite(a), a, fill)
    visF = z >= campo2(finite(zF, -9), xs, ys, x, y) - tol
    visB = z <= campo2(finite(zB, 9), xs, ys, x, y) + tol
    visL = x >= campo2(finite(xL, -9), ys, zs, y, z) - tol
    visR = x <= campo2(finite(xR, 9), ys, zs, y, z) + tol
    uv = {}
    def uvdi(nome, px, py):
        a, W, H = tex[nome]; al = map_coordinates(a, [py, px], order=1, mode='constant', cval=0.0)
        uv[nome] = np.stack([(px + 0.5) / W, 1 - (py + 0.5) / H], -1); return al
    aF = uvdi('F', *sc.px_fronte(x, y)); aB = uvdi('B', *sc.px_retro(x, y))
    aP = uvdi('P', *sc.px_profilo(z, y)); aQ = uvdi('Q', *px_pannello(x, y))
    nx, nz = N[:, 0], N[:, 2]
    wF = np.maximum(nz, 0) ** esp * visF * aF; wB = np.maximum(-nz, 0) ** esp * visB * aB
    wP = (np.maximum(nx, 0) ** esp * visL + np.maximum(-nx, 0) ** esp * visR) * aP
    zv = zona_viso(x, y) if pannello else np.zeros(len(V))
    wQ = wF * zv * np.clip(aQ * 1.5, 0, 1); wF = wF * (1 - zv)
    w0 = np.full(len(V), 0.03)
    W = np.stack([wF, wB, wP, wQ, w0], -1); W /= W.sum(1, keepdims=True)
    return uv, W

def pesi_vista(V, N, assi, phi_capelli, phi_testa, tex, tol=0.004, pav=0.08, esp=2):
    """for the viewer's view-dependent painting: per vertex, how well each drawing can paint it (visible from that
    side, inside what it draws as hair, facing it), for the front, back, his left and his right; the viewer then
    multiplies by how close the camera is to each drawing's direction, so each drawing is exact from its own side"""
    xs, ys, zs = assi; x, y, z = V.T
    occ = (phi_capelli < 0) | (phi_testa < 0)
    zF, zB, xL, xR = mappe_profondita(assi, occ)
    finite = lambda a, fill: np.where(np.isfinite(a), a, fill)
    visF = z >= campo2(finite(zF, -9), xs, ys, x, y) - tol
    visB = z <= campo2(finite(zB, 9), xs, ys, x, y) + tol
    visL = x >= campo2(finite(xL, -9), ys, zs, y, z) - tol
    visR = x <= campo2(finite(xR, 9), ys, zs, y, z) + tol
    uv = {}
    def uvdi(nome, px, py):
        a, W, H = tex[nome]; al = map_coordinates(a, [py, px], order=1, mode='constant', cval=0.0)
        uv[nome] = np.stack([(px + 0.5) / W, 1 - (py + 0.5) / H], -1); return np.clip(al, 0, 1)
    aF = uvdi('F', *sc.px_fronte(x, y)); aB = uvdi('B', *sc.px_retro(x, y)); aP = uvdi('P', *sc.px_profilo(z, y))
    nx, nz = N[:, 0], N[:, 2]
    f = lambda c: (pav + np.maximum(c, 0)) ** esp
    S = np.stack([f(nz) * visF * np.maximum(aF, 0.5), f(-nz) * visB * np.maximum(aB, 0.3),
                  f(nx) * visL * np.maximum(aP, 0.3), f(-nx) * visR * np.maximum(aP, 0.3)], -1)
    return uv, S
