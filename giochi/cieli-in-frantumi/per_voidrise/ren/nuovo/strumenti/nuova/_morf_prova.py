# _morf_prova.py: a test of the morph between two renders of the same view (front-only and 3/4-only at 17 degrees),
# in screen space: both images warped toward each other by thin-plate splines through corresponding points, colours
# cross-faded in the middle. Output: a strip of frames at several t, next to the plain cross-fade
import sys, json, numpy as np, cv2
from PIL import Image
from scipy.interpolate import RBFInterpolator
def campo(src, dst, anc):
    """displacement field defined at src points (value dst - src), zero at the anchors"""
    P = np.vstack([src, anc]); V = np.vstack([dst - src, np.zeros_like(anc)])
    return RBFInterpolator(P, V, kernel='thin_plate_spline', smoothing=0.0)
def griglia(W, H):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); return xx, yy
def deforma(img, f, t, xx, yy, passo=4):
    H, W = xx.shape
    ys, xs = np.mgrid[0:H:passo, 0:W:passo]
    d = f(np.stack([xs.ravel(), ys.ravel()], 1).astype(float)).reshape(ys.shape + (2,))
    d = cv2.resize(d.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    mx = (xx + t * d[..., 0]).astype(np.float32); my = (yy + t * d[..., 1]).astype(np.float32)
    return cv2.remap(img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
if __name__ == '__main__':
    cfg = json.load(open(sys.argv[1]))
    A = np.asarray(Image.open(cfg['a']).convert('RGB')).astype(np.float32)
    B = np.asarray(Image.open(cfg['b']).convert('RGB')).astype(np.float32)
    pa = np.array([c[0] for c in cfg['coppie']], float); pb = np.array([c[1] for c in cfg['coppie']], float)
    anc = np.array(cfg['ancore'], float)
    back = campo(pb, pa, anc)      # at a point shaped like B: where the same thing is in A
    fwd = campo(pa, pb, anc)       # at a point shaped like A: where the same thing is in B
    H, W = A.shape[:2]; xx, yy = griglia(W, H)
    box = cfg.get('box', [0, 0, W, H]); x0, y0, x1, y1 = box
    out = []
    esatto = cfg.get('esatto', 1)
    for t in cfg.get('t', [0.0, 0.3, 0.5, 0.7, 1.0]):
        c = float(np.clip((t - 0.3) / 0.4, 0, 1)); c = c * c * (3 - 2 * c)
        if esatto:
            # the in-between shape is the points' own in-between positions: each picture is pulled there by its own
            # spline (from those positions back to its points), not by a fraction of the full shift
            pt = (1 - t) * pa + t * pb
            wa = deforma(A, campo(pt, pa, anc), 1.0, xx, yy); wb = deforma(B, campo(pt, pb, anc), 1.0, xx, yy)
        else:
            wa = deforma(A, back, t, xx, yy); wb = deforma(B, fwd, 1 - t, xx, yy)
        m = wa * (1 - c) + wb * c
        x = A * (1 - c) + B * c                                         # the plain cross-fade, for comparison
        out.append(np.vstack([m[y0:y1, x0:x1], x[y0:y1, x0:x1]]))
    strip = np.hstack([np.pad(o, ((0, 0), (0, 6), (0, 0)), constant_values=255) for o in out])
    Image.fromarray(strip.clip(0, 255).astype(np.uint8)).save(cfg['out'])
    # the control points drawn on both images
    for f, p, o in [(cfg['a'], pa, cfg['out'].replace('.png', '_pa.png')), (cfg['b'], pb, cfg['out'].replace('.png', '_pb.png'))]:
        im = cv2.cvtColor(np.asarray(Image.open(f).convert('RGB')), cv2.COLOR_RGB2BGR).copy()
        for i, (x, y) in enumerate(p):
            cv2.circle(im, (int(round(x)), int(round(y))), 4, (0, 0, 255), -1)
            cv2.putText(im, str(i), (int(x) + 5, int(y) - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 0, 0), 1)
        for x, y in anc: cv2.circle(im, (int(x), int(y)), 4, (0, 160, 0), -1)
        cv2.imwrite(o, im[y0:y1, x0:x1])
