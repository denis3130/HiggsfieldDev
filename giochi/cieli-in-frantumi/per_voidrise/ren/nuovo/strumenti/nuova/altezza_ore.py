# How far each point of the ear's flap stands off the head (mm), for the outline's pushback: the height over a
# smooth head fitted under the ear with the ear left out (as slitta.py does, on the machine). Written into the model
# as 'oh' (Uint8, 0.1 mm per step, 0 off the ear).   python3 altezza_ore.py <model.json in> <model.json out>
import sys, json, base64, numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
ZC = 0.0448
def main(src, dst):
    M = json.load(open(src)); A = M['pelle']
    dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float); ofl = dec('ofl', np.float32).astype(float)
    sx = np.where(P[:, 0] < 0, -1.0, 1.0); Q = P * np.stack([sx, np.ones_like(sx), np.ones_like(sx)], 1)
    ear = ofl > 0.5
    phi = np.degrees(np.arctan2(Q[:, 0], Q[:, 2] - ZC)); y = Q[:, 1]; r = np.hypot(Q[:, 0], Q[:, 2] - ZC)
    dE, _ = cKDTree(Q[ear]).query(Q)
    tr = (~ear) & (dE > 0.004) & (phi > 30) & (phi < 178) & (y > 1.566) & (y < 1.695)
    X = np.stack([np.radians(phi) * 0.06, y], 1)
    R = RBFInterpolator(X[tr], r[tr], kernel='thin_plate_spline', neighbors=80, smoothing=1e-9)
    h = np.zeros(len(P)); h[ear] = (r[ear] - R(X[ear])) * 1000
    print('ear height over the head (mm): min %.2f, 10%% %.2f, 50%% %.2f, 90%% %.2f, max %.2f' % (
        h[ear].min(), *np.percentile(h[ear], [10, 50, 90]), h[ear].max()))
    q = np.clip(np.round(np.maximum(h, 0) * 10), 0, 255).astype(np.uint8)
    A['oh'] = base64.b64encode(q.tobytes()).decode()
    json.dump(M, open(dst, 'w'), separators=(',', ':')); print(dst)
    return P, h, ear
if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
