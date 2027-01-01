# dal "progetto" del volto (misure volute) ai coefficienti ICT piu' probabili (minimi quadrati con freno)
import numpy as np
from misure import LM,misure
Z=np.load('ict.npz'); N,I=Z['N'],Z['I']; NL=N[LM]; IL=I[:,LM]      # (100,68,3)
def riga(f): return f(NL),np.array([f(IL[k]) for k in range(100)])
MIS={
 'zigomi':(lambda L:L[16,0]-L[0,0]),'guancia':(lambda L:L[14,0]-L[2,0]),'mandibola':(lambda L:L[12,0]-L[4,0]),'mento_l':(lambda L:L[10,0]-L[6,0]),'mento_p':(lambda L:L[9,0]-L[7,0]),
 'viso_h':(lambda L:L[27,1]-L[8,1]),'terzo_inf':(lambda L:L[33,1]-L[8,1]),'naso_h':(lambda L:L[27,1]-L[33,1]),'filtro':(lambda L:L[33,1]-L[51,1]),
 'occhio_l':(lambda L:(L[39,0]-L[36,0]+L[45,0]-L[42,0])/2),'occhio_h':(lambda L:(L[37,1]-L[41,1]+L[38,1]-L[40,1]+L[43,1]-L[47,1]+L[44,1]-L[46,1])/4),'canti':(lambda L:L[42,0]-L[39,0]),'tilt':(lambda L:(L[36,1]-L[39,1]+L[45,1]-L[42,1])/2),
 'naso_l':(lambda L:L[35,0]-L[31,0]),'naso_z':(lambda L:L[30,2]-L[33,2]),'naso_punta':(lambda L:L[30,1]-L[33,1]),'sella':(lambda L:L[27,2]-(L[39,2]+L[42,2])/2),
 'bocca_l':(lambda L:L[54,0]-L[48,0]),'lab_s':(lambda L:L[51,1]-L[62,1]),'lab_i':(lambda L:L[66,1]-L[57,1]),'lab_sz':(lambda L:L[51,2]-L[33,2]),'lab_iz':(lambda L:L[57,2]-L[8,2]),
 'sopr':(lambda L:(L[19,1]-L[37,1]+L[24,1]-L[44,1])/2),'arcata_z':(lambda L:(L[19,2]-L[37,2]+L[24,2]-L[44,2])/2),
}
def progetta(t,lam=.05,pesi={},c0=None,simm=True,nmax=100):
    A=[];b=[]
    for k,v in t.items():
        m0,g=riga(MIS[k]); w=pesi.get(k,1.)/ .10            # tolleranza 1 mm
        A.append(g[:nmax]*w); b.append((v-m0)*w)
    if simm:                                                 # simmetria sx/dx come vincolo morbido
        cop=[(0,16),(2,14),(4,12),(6,10),(36,45),(39,42),(31,35),(48,54),(19,24),(50,52),(56,58)]
        for i,j in cop:
            for ax in (0,1,2):
                sgn=1 if ax==0 else -1; f=lambda L:L[i,ax]+sgn*L[j,ax]; m0,g=riga(f); A.append(g[:nmax]*3); b.append(-m0*3)
    A=np.array(A); b=np.array(b); c=np.linalg.solve(A.T@A+lam*len(A)*np.eye(nmax),A.T@b); return np.pad(c,(0,100-nmax))
def forma(c): return N+np.tensordot(c,I,1)
