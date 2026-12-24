import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, scheletro as SC
# mano, polso, gomito, ginocchio e caviglia sinistri nel riferimento del bacino (riposo), posa per posa
for m, t in AM.POSE:
    X = AM.matrici(m, t); H = np.linalg.inv(X['Hips']); out = []
    for n in ('LeftForeArm', 'LeftHand', 'LeftHandMiddle1', 'LeftLeg', 'LeftFoot'):
        p = H @ X[n] @ np.r_[M.G(n), 1]; out.append(f'{n[4:]:12s}({p[0]*100:6.1f}{p[1]*100:6.1f}{p[2]*100:6.1f})')
    gi = X['Hips'][:3, :3] @ np.array([0, 0, 1.]); inc = np.degrees(np.arctan2(-gi[1], gi[2]))
    print(f'{m:10s}{t:5.2f} bacino avanti {inc:5.1f}  ' + ' '.join(out))
