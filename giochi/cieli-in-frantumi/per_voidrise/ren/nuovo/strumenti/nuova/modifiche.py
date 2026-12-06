# modifiche.py: how the marks of one of the face's drawings moved between two versions of it (old.png -> new.png), so
# that the morph pairs picked on the old one can be carried onto the new one (riporta_coppie.py). The old drawing's
# marks are grouped into blobs; a blob whose pixels did not change keeps its place and is left out. For each one that
# changed: the best shift within 120 px (template matching), then an affine map refined from it by ECC on the blurred
# marks (a mark moved, or redrawn larger or smaller, is caught whole). Output, in texels (columns to the right, rows
# down; old texel -> new texel):
#   {"segni": [{"riquadro": [x0, x1, y0, y1], "affine": [[a, b, c], [d, e, f]], "cc": 0.99, "combacia": 0.97}, ...]}
# ("combacia": how much of the moved blob lies on the new drawing's marks, over their union), and a picture next to the
# output (.png) with the moved blobs over the new drawing: black where they agree, red old only, blue new only.
#   python3 modifiche.py <old.png> <new.png> <out.json>
import sys, json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
PELLE = np.array([252.0, 186.0, 137.0])
def leggi(f):
    """the marks (0..1) and the colours over flat skin"""
    im = Image.open(f)
    if 'A' in im.mode:
        T = np.asarray(im.convert('RGBA')).astype(float); a = T[..., 3] / 255
        return a, T[..., :3] * a[..., None] + PELLE * (1 - a[..., None])
    T = np.asarray(im.convert('RGB')).astype(float)
    L = T @ np.array([0.299, 0.587, 0.114])
    return np.clip((200 - L) / 100, 0, 1), T
def trova(a, b, ca, cb):
    sfoca = lambda m: cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3)
    A, B = sfoca(a), sfoca(b)
    cambiato = np.abs(ca - cb).max(2) > 30
    lab, n = ndi.label(ndi.binary_dilation(a > 0.3, iterations=8))
    H, W = a.shape
    segni = []
    for i, sl in enumerate(ndi.find_objects(lab)):
        blob = lab == i + 1
        if (a[blob] > 0.3).sum() < 50 or (cambiato & blob).sum() < 20: continue
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        # the best shift: the blob's own marks, looked for in the new drawing around where they were
        tpl = (a * blob)[y0:y1, x0:x1].astype(np.float32)
        Y0, Y1, X0, X1 = max(0, y0 - 120), min(H, y1 + 120), max(0, x0 - 120), min(W, x1 + 120)
        r = cv2.matchTemplate(b[Y0:Y1, X0:X1].astype(np.float32), tpl, cv2.TM_CCORR_NORMED)
        _, _, _, loc = cv2.minMaxLoc(r)
        dx, dy = loc[0] + X0 - x0, loc[1] + Y0 - y0
        # then the affine map, from the blob's blurred marks (with a margin) onto the new blurred marks
        m0, m1 = max(0, y0 - 30), min(H, y1 + 30); n0, n1 = max(0, x0 - 30), min(W, x1 + 30)
        t2 = (sfoca(a * blob))[m0:m1, n0:n1]
        warp = np.array([[1, 0, n0 + dx], [0, 1, m0 + dy]], np.float32)
        try:
            cc, warp = cv2.findTransformECC(t2, B, warp, cv2.MOTION_AFFINE,
                                            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 500, 1e-6), None, 1)
        except cv2.error:
            cc = float('nan'); warp = np.array([[1, 0, n0 + dx], [0, 1, m0 + dy]], np.float32)
        M = warp.astype(float); M[:, 2] -= M[:, :2] @ np.array([n0, m0], float)   # old texel -> new texel
        # how well it lands: the moved blob against the new marks around it, and the same for the blob left in place
        def combacia_con(M):
            mosso = cv2.warpAffine((a * blob).astype(np.float32), M.astype(np.float32), (W, H)) > 0.5
            nuovo = (b > 0.5) & ndi.binary_dilation(mosso, iterations=10)
            return (mosso & nuovo).sum() / max(1, (mosso | nuovo).sum())
        combacia = combacia_con(M); fermo = combacia_con(np.array([[1.0, 0, 0], [0, 1.0, 0]]))
        # a blob that did not move, only retouched in a corner, is left out: the map ECC finds for it is a slight
        # stretch toward the retouch, and would move the untouched rest by a few texels
        ang = np.array([[x0, y0, 1], [x1, y0, 1], [x0, y1, 1], [x1, y1, 1]], float)
        if np.abs(ang @ M.T - ang[:, :2]).max() < 0.25 or fermo >= max(0.9, combacia - 0.02): continue
        segni.append(dict(riquadro=[int(x0), int(x1), int(y0), int(y1)], affine=np.round(M, 5).tolist(),
                          cc=round(float(cc), 4), combacia=round(float(combacia), 3)))
    return segni
if __name__ == '__main__':
    fa, fb, out = sys.argv[1:4]
    a, ca = leggi(fa); b, cb = leggi(fb)
    segni = trova(a, b, ca, cb)
    json.dump(dict(segni=segni), open(out, 'w'), indent=1)
    # the check picture: every changed blob moved by its map, over the new drawing
    H, W = a.shape; mosso = np.zeros((H, W), bool)
    lab, _ = ndi.label(ndi.binary_dilation(a > 0.3, iterations=8))
    for s in segni:
        x0, x1, y0, y1 = s['riquadro']; blob = np.zeros((H, W), bool); blob[y0:y1, x0:x1] = True
        mosso |= cv2.warpAffine(((a > 0.5) & blob).astype(np.float32), np.array(s['affine'], np.float32), (W, H)) > 0.5
    fermi = (a > 0.5).copy()
    for s in segni:
        x0, x1, y0, y1 = s['riquadro']; fermi[y0:y1, x0:x1] = False
    vecchio = mosso | fermi; nuovo = b > 0.5
    o = np.full((H, W, 3), 236, np.uint8)
    o[vecchio & ~nuovo] = (225, 40, 40); o[nuovo & ~vecchio] = (40, 90, 230); o[vecchio & nuovo] = (25, 25, 25)
    Image.fromarray(o).save(out.rsplit('.', 1)[0] + '.png')
    for s in segni: print(s)
