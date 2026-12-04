# both pictures pulled to the in-between shape (t), their dark marks overlaid: red = first, blue = second, black = both;
# the in-between positions of the picked points as green dots. Usage: python3 _morf_meta.py <pairs.json> <t> <out> [box]
import sys, json, numpy as np, cv2
from PIL import Image
import _morf_prova as MP
cfg = json.load(open(sys.argv[1])); t = float(sys.argv[2]); out = sys.argv[3]
A = np.asarray(Image.open(cfg['a']).convert('RGB')).astype(np.float32)
B = np.asarray(Image.open(cfg['b']).convert('RGB')).astype(np.float32)
pa = np.array([c[0] for c in cfg['coppie']], float); pb = np.array([c[1] for c in cfg['coppie']], float)
anc = np.array(cfg['ancore'], float)
H, W = A.shape[:2]; xx, yy = MP.griglia(W, H)
pt = (1 - t) * pa + t * pb
wa = MP.deforma(A, MP.campo(pt, pa, anc), 1.0, xx, yy); wb = MP.deforma(B, MP.campo(pt, pb, anc), 1.0, xx, yy)
da = wa.mean(2) < 110; db = wb.mean(2) < 110
ov = np.full(A.shape, 255, np.uint8); ov[da] = (230, 60, 60); ov[db] = (60, 60, 230); ov[da & db] = (30, 30, 30)
ov = cv2.cvtColor(ov, cv2.COLOR_RGB2BGR)
for i, (x, y) in enumerate(pt):
    cv2.circle(ov, (int(round(x)), int(round(y))), 4, (0, 170, 0), -1); cv2.putText(ov, str(i), (int(x) + 5, int(y) - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 120, 0), 1)
box = list(map(int, sys.argv[4].split(','))) if len(sys.argv) > 4 else cfg.get('box', [0, 0, W, H])
cv2.imwrite(out, ov[box[1]:box[3], box[0]:box[2]])
