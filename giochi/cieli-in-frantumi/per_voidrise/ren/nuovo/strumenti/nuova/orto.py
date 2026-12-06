# orto.py: orthographic pictures of one of the face's drawings laid on a head model, in the frames the morph pairs are
# picked on (morfo.QUADRI: 17 and 60 degrees, 0.125 mm a pixel), without the browser: per pixel the front-most skin
# point (a G-buffer), its texture coordinates as the page lays that drawing, the drawing there over flat skin. Used to
# check the pairs against the head and the drawings as they are now (riporta_coppie.py), and for quick looks.
#   python3 orto.py <model.json> <frame 17|60> <drawing f|t|p> <drawing.png> <out.png>
# (f: the front drawing, laid by the original position p0; t: the 3/4 one, along 35 degrees; p: the side one, along 90)
import sys, numpy as np
from PIL import Image
import morfo
DIM = {17: (1280, 960), 60: (1280, 1160)}       # the pick pictures' size (width, height)
PELLE = np.array([252.0, 186.0, 137.0])          # the flat skin of the pick pictures
RIS = 0.0001                                      # G-buffer pixel: a little finer than the pictures' 0.125 mm
def gbuffer(P, I, P0, th):
    """the skin seen in frame th (only the triangles near the frame: a whole head this fine would not fit in memory)"""
    q = morfo.QUADRI[th]; W, H = DIM[th]; s = np.sin(np.radians(th))
    X, Y, D = morfo.proietta(P, th)
    xa = q['x0'] - 0.03 * s - 0.01; xb = xa + W * q['px'] + 0.02
    ya = q['y1'] - H * q['px'] - 0.01; yb = q['y1'] + 0.01
    dentro = lambda i: (X[i] > xa) & (X[i] < xb) & (Y[i] > ya) & (Y[i] < yb)
    k = dentro(I[:, 0]) | dentro(I[:, 1]) | dentro(I[:, 2])
    prima = morfo.RIS; morfo.RIS = RIS
    try: return morfo.GBuffer(X, Y, D, I[k], np.hstack([P, P0]))
    finally: morfo.RIS = prima
def punti(g, th):
    """the skin point (P, P0) seen at the centre of every pixel of frame th, row by row"""
    q = morfo.QUADRI[th]; W, H = DIM[th]
    c, r = np.meshgrid(np.arange(W) + 0.5, np.arange(H) + 0.5)
    Xs, Ys = morfo.da_schermo(np.stack([c.ravel(), r.ravel()], 1), q)
    return g(Xs, Ys)
def uv(a, quale):
    """texture coordinates (v up) of skin points (P, P0) in drawing f, t or p, as the page lays it"""
    if quale == 'f': return np.stack([(a[:, 3] + 0.066) / 0.132, (a[:, 4] - 1.535) / 0.12], 1)
    if quale == 't':
        X, Y, _ = morfo.proietta(a[:, :3], 35); return np.stack([(X + 0.135) / 0.14, (Y - 1.535) / 0.14], 1)
    return np.stack([(0.165 - a[:, 2]) / 0.14, (a[:, 1] - 1.535) / 0.14], 1)
def disegno(f):
    """a drawing as RGB over the flat skin (the 3/4 and side ones are marks over a clear ground)"""
    im = Image.open(f)
    if 'A' in im.mode:
        T = np.asarray(im.convert('RGBA')).astype(float); a = T[..., 3:] / 255
        return T[..., :3] * a + PELLE * (1 - a)
    return np.asarray(im.convert('RGB')).astype(float)
def campiona(T, u):
    """bilinear samples of picture T at texture coordinates u (v up); white off the skin"""
    h, w = T.shape[:2]
    x = u[:, 0] * w - 0.5; y = (1 - u[:, 1]) * h - 0.5
    ok = np.isfinite(x) & np.isfinite(y)
    out = np.full((len(u), 3), 255.0)
    x0 = np.clip(np.floor(x[ok]).astype(int), 0, w - 2); y0 = np.clip(np.floor(y[ok]).astype(int), 0, h - 2)
    fx = np.clip(x[ok] - x0, 0, 1)[:, None]; fy = np.clip(y[ok] - y0, 0, 1)[:, None]
    out[ok] = (T[y0, x0] * (1 - fx) * (1 - fy) + T[y0, x0 + 1] * fx * (1 - fy) + T[y0 + 1, x0] * (1 - fx) * fy
               + T[y0 + 1, x0 + 1] * fx * fy)
    return out
def figura(P, I, P0, th, quale, f):
    """the picture of drawing f (of kind quale) on the model, in frame th"""
    W, H = DIM[th]
    return campiona(disegno(f), uv(punti(gbuffer(P, I, P0, th), th), quale)).reshape(H, W, 3)
if __name__ == '__main__':
    fm, th, quale, f, out = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]
    Image.fromarray(figura(*morfo.carica(fm), th, quale, f).clip(0, 255).astype(np.uint8)).save(out)
