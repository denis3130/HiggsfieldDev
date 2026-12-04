# _flusso.py: denser pairs from the hand-picked ones. The first picture is pulled to the second's shape by the spline
# through the picked pairs; what is still off between the two (the brows' and eyes' outlines) is measured by optical
# flow, and points on the second picture's marks get their partner through flow and spline together.
# Usage: python3 _flusso.py <pairs.json> <out pairs.json> [step px]
import sys, json, numpy as np, cv2
from PIL import Image
import _morf_prova as MP
cfg = json.load(open(sys.argv[1])); out = sys.argv[2]; passo = int(sys.argv[3]) if len(sys.argv) > 3 else 12
A = np.asarray(Image.open(cfg['a']).convert('RGB')).astype(np.float32)
B = np.asarray(Image.open(cfg['b']).convert('RGB')).astype(np.float32)
pa = np.array([c[0] for c in cfg['coppie']], float); pb = np.array([c[1] for c in cfg['coppie']], float)
anc = np.array(cfg['ancore'], float)
H, W = A.shape[:2]; xx, yy = MP.griglia(W, H)
back = MP.campo(pb, pa, anc)
A2 = MP.deforma(A, back, 1.0, xx, yy)                                   # the first picture in the second's shape
grigio = lambda im: cv2.GaussianBlur(im.mean(2).astype(np.float32), (0, 0), 1.2)
gA, gB = grigio(A2), grigio(B)
# (flow from the second to the pulled first: B(x) ~ A2(x + f(x)))
f = cv2.calcOpticalFlowFarneback(gB, gA, None, 0.5, 5, 25, 8, 7, 1.5, 0)
# the points: on the second picture's marks (dark or white, not skin), a grid
pelle = np.array([252, 186, 137], np.float32)
segno = np.linalg.norm(B - pelle, axis=2) > 60
segno = cv2.dilate(segno.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
x0, y0, x1, y1 = cfg.get('box', [0, 0, W, H])
nuove = []
for y in range(y0 + passo // 2, y1, passo):
    for x in range(x0 + passo // 2, x1, passo):
        if not segno[y, x]: continue
        fy, fx = f[y, x, 1], f[y, x, 0]
        q = np.array([[x + fx, y + fy]])
        a = q[0] + back(q)[0]
        if min(np.hypot(*(pb - [x, y]).T)) < passo: continue            # the hand-picked point there wins
        nuove.append([[round(float(a[0]), 1), round(float(a[1]), 1)], [float(x), float(y)]])
cfg2 = dict(cfg); cfg2['coppie'] = cfg['coppie'] + nuove; cfg2['out'] = cfg['out'].replace('.png', '_d.png')
json.dump(cfg2, open(out, 'w'))
print('flow max %.1f px, mean on marks %.1f; pairs %d + %d' % (np.abs(f).max(), np.abs(f[segno]).mean(), len(cfg['coppie']), len(nuove)))
