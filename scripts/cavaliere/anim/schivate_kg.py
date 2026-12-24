from mosse_schivate import *
from schivate_statica import tw
from schivate_salti import salti
T=mosse()
for n in ('Knockdown','GetUp'):
    M=T[n]; rapporto(M,n); t,f=tw(M); R,P=M.mondo(); print('  giro tot',np.round(t[::6]).astype(int).tolist()); print('  polso',np.round(f[::6]).astype(int).tolist()); print('  gomito alto',np.round(100*P['RightForeArm'][::6,1]).astype(int).tolist()); print('  mano',np.round(100*P['PresaD'][::6,1]).astype(int).tolist()); print('  salti',[(round(float(r[0]),1),r[1],round(float(r[2]),2)) for r in salti(M,5)])
K,U=T['Knockdown'],T['GetUp']; a,b=knockdown(),None; b=getup(a); f=lambda n:float(np.degrees(np.arccos(np.clip((np.trace(a.L[n][-1].T@b.L[n][0])-1)/2,-1,1)))); print('giunta prima del raccordo',{n:round(f(n)) for n in ('RightArm','RightForeArm','RightHand')})
