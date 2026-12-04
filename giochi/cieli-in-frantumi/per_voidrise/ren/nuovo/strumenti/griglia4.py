# griglia4.py: the hair grid of the fourth version (deeper at the back than the old one, for the bigger mop) and the
# skin distance field on it (the cached field of the old grid, padded: far from the skin it only has to be positive)
import numpy as np, os
import capelli as cp
HERE = os.path.dirname(os.path.abspath(__file__))
def griglia():
    phi, (xs, ys, zs) = cp.cranio(); h = xs[1] - xs[0]
    pad_x, pad_y, pad_zb, pad_zf = 10, 6, 20, 4            # cells added: x both sides, top, back, front
    xs2 = np.r_[xs[0] - h * np.arange(pad_x, 0, -1), xs, xs[-1] + h * np.arange(1, pad_x + 1)]
    ys2 = np.r_[ys, ys[-1] + h * np.arange(1, pad_y + 1)]
    zs2 = np.r_[zs[0] - h * np.arange(pad_zb, 0, -1), zs, zs[-1] + h * np.arange(1, pad_zf + 1)]
    phi2 = np.pad(phi, ((pad_x, pad_x), (0, pad_y), (pad_zb, pad_zf)), mode='edge')
    # add the distance travelled into the padding (keeps it a growing distance away from the skin)
    X, Y, Z = np.meshgrid(xs2, ys2, zs2, indexing='ij', sparse=True)
    ex = np.maximum(np.maximum(xs[0] - X, X - xs[-1]), 0); ey = np.maximum(Y - ys[-1], 0)
    ez = np.maximum(np.maximum(zs[0] - Z, Z - zs[-1]), 0)
    phi2 = phi2 + np.sqrt(ex ** 2 + ey ** 2 + ez ** 2)
    return phi2.astype(np.float32), [xs2, ys2, zs2]
def griglia_fine(h=0.0015):
    """the same box at a finer step; the skin field interpolated (it is smooth)"""
    from scipy.ndimage import map_coordinates
    phi, assi = griglia(); o = np.array([a[0] for a in assi]); h0 = assi[0][1] - assi[0][0]
    ax = [np.arange(a[0], a[-1] + 1e-9, h) for a in assi]
    X, Y, Z = np.meshgrid(*ax, indexing='ij')
    idx = np.stack([(X - o[0]) / h0, (Y - o[1]) / h0, (Z - o[2]) / h0])
    f = map_coordinates(phi, idx, order=1, mode='nearest').astype(np.float32)
    return f, ax

if __name__ == '__main__':
    phi, a = griglia(); print(phi.shape, [(round(v[0], 3), round(v[-1], 3)) for v in a])
