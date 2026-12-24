import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO
# quanto si muove la vita della corazza (Spine) rispetto alla falda (Falda) e al bacino, posa per posa: traslazione del centro a z 1.12 e angolo
c = np.array([0, M.Y0, 1.12, 1.])
for m, t in AM.POSE:
    X = AM.matrici(m, t); out = []
    for a, b in (('Spine', 'Falda'), ('Falda', 'Hips'), ('Spine', 'Hips')):
        R = np.linalg.inv(X[b]) @ X[a]; d = (R @ c - c)[:3] * 1000; an = np.degrees(np.arccos(np.clip((np.trace(R[:3, :3]) - 1) / 2, -1, 1))); tw = np.degrees(np.arctan2(R[1, 0] - R[0, 1], R[0, 0] + R[1, 1])); out.append(f'{a[:5]:5s}/{b[:5]:5s} d({d[0]:6.1f}{d[1]:6.1f}{d[2]:6.1f}) mm  {an:5.1f}deg (giro {tw:5.1f})')
    print(f'{m:10s}{t:5.2f}  ' + '  '.join(out))
