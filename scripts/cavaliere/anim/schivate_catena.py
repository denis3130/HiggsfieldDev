from mosse_schivate import *
from schivate_corpo import quote
T=mosse(); dr=lambda W:np.degrees(np.arccos(np.clip((np.einsum('tij,tij->t',W[1:],W[:-1])-1)/2,-1,1)))
L1=leggi('leggeri','L1'); g=guardia(.4)
def prova(e,*z):
    c=catena(*z); R,P=c.mondo(); V=[k for k in ('Head','RightHand','LeftHand','LeftFoot','RightFoot','Hips')]
    m={k:round(float(dr(c.L[k]).max())) for k in ('RightArm','RightForeArm','RightHand','LeftUpLeg','RightUpLeg','Spine')}; q=quote(c); lo=min((round(100*float(v.min()),1),k,round(float(v.argmin())/c.fps,2)) for k,v in q.items()); print(e,round(c.dur,2),'giro max/fot',m,'piu basso',lo,'passo testa cm/fot',round(100*float(np.linalg.norm(np.diff(P['Head'],axis=0),axis=1).max()),1))
R=T['Roll']
prova('Roll da sola',(R,None)); prova('Roll>L1',(R,.50),(L1,None)); prova('Roll>Roll',(R,.50),(R,None)); prova('Backstep>L1',(T['Backstep'],.30),(L1,None)); prova('DodgeL>L1',(T['DodgeL'],.34),(L1,None)); prova('DodgeR>Roll',(T['DodgeR'],.34),(R,None)); prova('Hit>Roll',(T['Hit'],.30),(R,None)); prova('HitForte>guardia',(T['HitForte'],.80),(g,None)); prova('Knockdown>GetUp>L1',(T['Knockdown'],None),(T['GetUp'],1.10),(L1,None)); prova('L1 da sola',(L1,None))
