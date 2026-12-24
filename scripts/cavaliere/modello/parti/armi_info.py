import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, misure as M, scheletro as SC, lamiera as L
np.set_printoptions(precision=3, suppress=True)
P=M.G('PresaD'); R=SC.g2b(M._S['R']['PresaD'].T).T
print('presa',P); 
for k,n in enumerate('xyz'): print(n, SC.g2b(M._S['R']['PresaD'][:,k]))
for n in ('RightHand','LeftUpLeg','LeftLeg','LeftFoot','Hips'): print(n,M.G(n))
d=L.corpo(); V=d['V']; W=d['W']; y=SC.g2b(M._S['R']['PresaD'][:,1])
print(M._S['nomi'])
import vedi
print(list(vedi._carica_pose()))
Mz=vedi.matrici_posa('guardia'); 
print({k:v for k,v in vedi.POSE['guardia'].items() if not isinstance(v,dict)}.keys())
