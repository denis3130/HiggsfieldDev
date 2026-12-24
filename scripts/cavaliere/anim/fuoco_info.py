from chiavi import *
np.set_printoptions(precision=3,suppress=True)
for n in NOMI:
    if 'Hand' in n and n[-1] in '123': continue
    if n.startswith(('Manto','Gonna')): continue
    print(n,PAD[n],PB[n],round(float(np.linalg.norm(OFF[n])),3))
print(PRESA['presa'])
g=guardia(.5); R,P=g.mondo()
for n in ('Hips','Spine','Head','LeftArm','RightArm','PresaD','LeftHand','RightFoot','RightLeg','LeftLeg'): print(n,P[n][0])
print('wick',[stoppino(g,k)[0] for k in (1,2,3)])
import parti_io
for n in ('_sagoma_testa','_sagoma_spalle','_sagoma_busto','_sagoma_gambe','_sagoma_braccia','_sagoma_armi','armi'):
    for p in parti_io.leggi(n): 
        V=SC.b2g(p.V) if hasattr(SC,'b2g') else p.V
        print(n,p.nome,len(p.V),V.min(0),V.max(0),list(p.W)[:5])
