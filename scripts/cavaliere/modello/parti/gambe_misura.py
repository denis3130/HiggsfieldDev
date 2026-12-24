import sys; sys.path.insert(0,'../cav/modello')
import numpy as np, misure as M, lamiera as L, vedi
np.set_printoptions(precision=3,suppress=True,linewidth=200)
for n in ('Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase'): print(n, M.G(n))
for n,c in (('CO',M.CO),('ST',M.ST)):
    print(n,'A',c.A,'a',c.a,'L',c.L,'f',c.f,'s',c.s)
    for t in np.arange(-.02,c.L+.06,.03):
        P=c.A+c.a*t; print('t %.2f z %.3f y %.3f x %.3f r:'%(t,P[2],P[1],P[0]), 1000*c.raggio(L.rad([0,30,60,90,120,150,180,-150,-120,-90,-60,-30]),t))
d=L.corpo(); u=np.unique(d['Fc']); V=d['V'][u]; W=d['W']; pf=V[(V[:,0]>0)&(V[:,2]<.12)]
print('piede min',pf.min(0),'max',pf.max(0))
for y in np.arange(.06,-.28,-.02):
    q=V[(V[:,0]>.02)&(V[:,2]<.15)&(abs(V[:,1]-y)<.008)]
    if len(q): 
        lo=q[q[:,2]<.03]; print('y %.2f x %.3f..%.3f z %.3f..%.3f'%(y,q[:,0].min(),q[:,0].max(),q[:,2].min(),q[:,2].max()), 'basso x %.3f..%.3f'%(lo[:,0].min(),lo[:,0].max()) if len(lo) else '')
P=vedi._carica_pose(); print(list(P))
import scheletro as SC
S=vedi.scheletro()
for k in P:
    Mx=vedi.matrici_posa(k)
    # angolo ginocchio, piega punta, flessione coscia
    f=lambda n:Mx[n][:3,:3]
    def ang(a,b): D=f(a).T@f(b); return np.degrees(np.arccos(np.clip((np.trace(D)-1)/2,-1,1)))
    o=[]
    for X in ('Left','Right'):
        g=lambda n:M.G(X+n)
        a0=g('Leg'); 
        y=f(X+'UpLeg')@(M.G(X+'Leg')-M.G(X+'UpLeg')); fl=np.degrees(np.arctan2(-y[1],-y[2]))
        o.append('%s coscia %4.0f ginoc %4.0f cav %4.0f punta %4.0f'%(X[0],fl,ang(X+'UpLeg',X+'Leg'),ang(X+'Leg',X+'Foot'),ang(X+'Foot',X+'ToeBase')))
    print('%-14s'%k,' | '.join(o))
