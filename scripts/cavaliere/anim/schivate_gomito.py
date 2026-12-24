import re
from mosse_schivate import *
import mosse_schivate as Z
g=posa_guardia(); R,P=g.mondo()
v=_g=nz(P['LeftFoot'][0]-P['LeftUpLeg'][0]); k=P['LeftLeg'][0]-P['LeftUpLeg'][0]; k=nz(k-v*(k@v)); print('ginocchio guardia S (x destra)',np.round(k*FL,3))
src=open(Z.__file__).read()
for p in ((.9,-.15,.6),):
    s=src.replace('(.90, -.15, .60)',str(p)); ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); T=ns['mosse']()
    o=[]
    for n in ('Knockdown','GetUp'):
        M=T[n]; R,P=M.mondo(); y=P['RightForeArm'][:,1]; m=slice(20,None) if n=='Knockdown' else slice(0,30); q=y[m]; W=R['RightForeArm'].astype(float); dr=np.degrees(np.arccos(np.clip((np.einsum('tij,tij->t',W[1:],W[:-1])-1)/2,-1,1)))
        o.append((n,'gomito cm',round(100*q.min(),1),round((q.argmin()+m.start)/60,2),'fine/inizio',round(100*y[-1 if n=='Knockdown' else 0],1),'giro max',round(dr.max(),0),round(dr.argmax()/60,2)))
    print(p,o)
