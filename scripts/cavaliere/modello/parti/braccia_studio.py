import sys,os; sys.path[:0]=['parti','.']
import numpy as np, braccia as B
def dens(p):
    V=p.griglia if hasattr(p,'griglia') else p.V
    P=[]
    for f in p.F:
        q=p.V[list(f)]; q=np.vstack([q,q.mean(0)[None],(q+np.roll(q,1,0))/2]); P.append(q)
    return np.vstack(P)
a,b=B.cannone_alto()[0],B.cannone_basso()[0]; c=B.coppa(True); c2=B.coppa(False)
def t(P):
    q=P-B.g_j; return q@B.g_x,q@B.g_e,q@B.g_d
for n,p in (('alto',a),('basso',b)):
    x,e,d=t(dens(p)); ro=np.hypot(e,d); print(n,[(k,round(1000*x[(ro*1000>=k)&(ro*1000<k+5)].max(),1)) for k in range(20,95,5) if ((ro*1000>=k)&(ro*1000<k+5)).any()])
for n,p in (('sin',c),('des',c2)):
    x,e,d=t(dens(p)); ro=np.hypot(e,d); m=x>.045; print(n,[(k,round(1000*x[m&(ro*1000>=k)&(ro*1000<k+5)].min(),1)) for k in range(0,100,5) if (m&(ro*1000>=k)&(ro*1000<k+5)).any()])
print(B.M.BR.L)
