# where the jaw's underside is: per angle around the neck, the rim (the outer face turns to face down) and the junction
# (the underside meets the neck), measured on the exported skin
import json, base64, sys, numpy as np, spiega, luce
M = json.load(open('../anteprima/_calva.json')); p = M['pelle']
P = np.frombuffer(base64.b64decode(p['p']), np.float32).reshape(-1, 3).astype(float)
T = np.frombuffer(base64.b64decode(p['i']), np.uint32 if p['i32'] else np.uint16).reshape(-1, 3).astype(np.int64)
A = spiega.adiacenza(T, len(P)); N = luce.media(A, luce.normali(P, T), int(sys.argv[1]) if len(sys.argv) > 1 else 2)
x, y, z = P.T; zc = luce.COLLO_Z0 + luce.COLLO_PEND * (y - 1.5)
th = np.degrees(np.arctan2(np.abs(x), z - zc)); r = np.hypot(x, z - zc)
rho = np.stack([x, np.zeros_like(x), z - zc], 1) / np.maximum(r, 1e-9)[:, None]
t = np.degrees(np.arctan2(-N[:, 1], (N * rho).sum(1)))          # 0 facing out, 90 facing down
k = luce.k_collo(P); orecchio = spiega.orecchio(P)
for tb in range(0, 125, 5):
    sl = (np.abs(th - tb) < 2.5) & (y > 1.48) & (y < 1.60) & (k > 1.0) & (orecchio < 0.2)
    giu = sl & (t > 45)
    if not giu.any(): print(tb, 'none'); continue
    ymin = y[giu].min(); cl = giu & (y < ymin + 0.03)
    i = np.where(cl)[0]; o = np.argsort(r[i]); n = max(2, len(i) // 6)
    out, inn = i[o[-n:]], i[o[:n]]
    print('th %3d  rim y %.4f r %.4f | junction y %.4f r %.4f | n %d  (k at junction %.2f)' % (tb, y[out].mean(), r[out].mean(), y[inn].mean(), r[inn].mean(), len(i), k[inn].mean()))
