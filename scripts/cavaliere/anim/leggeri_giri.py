# giri per fotogramma delle ossa del braccio D, primi n fotogrammi
import sys; from leggeri_base import *
M = leggi('leggeri', sys.argv[1]); a, b = int(sys.argv[2]), int(sys.argv[3])
def ang(A, B): return math.degrees(math.acos(max(-1, min(1, (np.trace(A.T @ B) - 1) / 2))))
Q = [M.istante(i / 60) for i in range(a, b + 1)]; W = [q.mondo() for q in Q]
for k in range(1, len(Q)):
    o = {}
    for n in ('RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'):
        p = PADRE[n] if 'PADRE' in globals() else None
        o[n] = round(ang(W[k - 1][0][n][0], W[k][0][n][0]), 1)
    P = W[k][1]; print(a + k, o, 'gomito', np.round(P['RightForeArm'][0] - P['RightArm'][0], 2).tolist(), 'polso', np.round(P['RightHand'][0] - P['RightArm'][0], 2).tolist())
