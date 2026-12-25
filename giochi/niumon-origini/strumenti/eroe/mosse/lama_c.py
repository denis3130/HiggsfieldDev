# la lama non attraversa il corpo: distanza con segno di punti lungo la lama da busto, cosce, stinchi, testa, braccio sinistro, avambraccio destro; il polso la sposta quanto basta
from pose import *; from braccia import _tab,_FA
_B4=('Hips','Spine','Spine1','Spine2'); LS=np.linspace(.10,.95,18)
def _cap(p,a,b,r): # p [T,n,3], a,b [T,3]
    d=b-a; t=np.clip(np.einsum('tni,ti->tn',p-a[:,None],d)/np.maximum((d*d).sum(1),1e-9)[:,None],0,1); q=p-(a[:,None]+t[...,None]*d[:,None]); n=np.linalg.norm(q,axis=2)+1e-9; return n-r,q/n[...,None]
def corpo_dist(R52,X,p,escludi=()): # distanza dal corpo di punti [T,n,3] -> d[T,n], uscita [T,n,3], tipo
    out=[]; lim=[-9,(_FA[0]+_FA[1])/2+.03,(_FA[1]+_FA[2])/2,(_FA[2]+_FA[3])/2,9]; q=[np.einsum('tnj,tjk->tnk',p-X[:,K[o]][:,None],R52[:,K[o]])+Pd[o] for o in _B4]; w=np.stack([np.clip((q[i][...,1]-lim[i])/.06+.5,0,1)*np.clip((lim[i+1]-q[i][...,1])/.06+.5,0,1)+1e-6 for i in range(4)],-1); w/=w.sum(-1,keepdims=True); ql=sum(w[...,i:i+1]*q[i] for i in range(4)); d,f=_tab(INS['busto'],*INS['by'],ql,INS['ax']); val=(ql[...,1]>.78)&(ql[...,1]<1.40); RB=np.stack([R52[:,K[o]] for o in _B4],1); ib=w.argmax(-1); T=len(p); out.append((np.where(val,d,9.),np.einsum('tnij,tnj->tni',RB[np.arange(T)[:,None],ib],f),0))
    for z in LATI:
        b=K[z+'UpLeg']; ql=np.einsum('tnj,tjk->tnk',p-X[:,b][:,None],R52[:,b])+Pd[z+'UpLeg']; e=INS['coscia'][z]; d,f=_tab(e['t'],.48,.84,ql,e['ax']); val=(ql[...,1]>.48)&(ql[...,1]<.84); out.append((np.where(val,d,9.),np.einsum('tij,tnj->tni',R52[:,b],f),1)); d,f=_cap(p,X[:,K[z+'Leg']],X[:,K[z+'Foot']],.075); out.append((d,f,2))
    b=K['Head']; ql=np.einsum('tnj,tjk->tnk',p-X[:,b][:,None],R52[:,b])-np.array([0,.105,.012]); e=ql/np.array([.115,.155,.125]); n=np.linalg.norm(e,axis=-1)+1e-9; out.append(((n-1)*np.linalg.norm(ql,axis=-1)/n,np.einsum('tij,tnj->tni',R52[:,b],u(ql)),3))
    for a,b,r in(('LeftArm','LeftForeArm',.065),('LeftForeArm','LeftHand',.055),('LeftHand','LeftHandMiddle1',.05)): d,f=_cap(p,X[:,K[a]],X[:,K[b]],r); out.append((d,f,4))
    d,f=_cap(p,X[:,K['RightArm']],X[:,K['RightForeArm']],.065); out.append((d,f,5)); out=[o for o in out if o[2] not in escludi]; D=np.stack([o[0] for o in out]); j=D.argmin(0); F=np.stack([o[1] for o in out]); I,J=np.meshgrid(np.arange(D.shape[1]),np.arange(D.shape[2]),indexing='ij'); return D[j,I,J],F[j,I,J],np.array([o[2] for o in out])[j]
NOMI_=('busto','coscia','stinco','testa','braccio S','braccio D')
def lama_punti(c):
    R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd); a,b=X[:,K['RightHandPinky1']],X[:,K['RightHandIndex1']]; m=(X[:,K['RightHandMiddle1']]+X[:,K['RightHandRing1']])/2; v=u(b-a); return R,X,m[:,None]+v[:,None]*LS[None,:,None],v
def lama_corpo(c,escludi=()): # distanza minima lama-corpo per fotogramma
    R,X,p,v=lama_punti(c); d,f,t=corpo_dist(R,X,p,escludi); j=d.argmin(1); i=np.arange(len(d)); return d[i,j],t[i,j],LS[j]
def lama_via(c,marg=.03,giri=14,sig=1.3,mx=48,escludi=(),w=1.): # il polso sposta la lama fuori dal corpo
    app=c.get('app'); c=arr(c); k=KC['RightHand']; R0=c['R'][:,k].copy(); T=len(R0); V=np.zeros((T,3)); w=np.broadcast_to(np.asarray(w,float),(T,)); best=None
    for g in range(giri+1):
        R,X,p,v=lama_punti(c); d,f,t=corpo_dist(R,X,p,escludi); pen=np.maximum(0,marg-d); tot=(pen.max(1)**2).sum()
        if best is None or tot<best[0]: best=(tot,c['R'][:,k].copy(),V.copy())
        if g==giri or pen.max()<.002: break
        r=p-X[:,K['RightHand']][:,None]; a=np.cross(r,f); l=np.linalg.norm(r,axis=2,keepdims=True); dv=(a/np.maximum(l,.12)**2*pen[...,None]*pen[...,None]).sum(1)/np.maximum(pen.sum(1),1e-9)[:,None]; dv*=1.25*w[:,None]; pk=np.linalg.norm(dv,axis=1).max(); s=gau(dv,sig); s*=min(2.2,pk/max(np.linalg.norm(s,axis=1).max(),1e-9)); V=rv(rm(s)@rm(V)); n=np.linalg.norm(V,axis=1); V*=np.minimum(1,rad(mx)/np.maximum(n,1e-9))[:,None]; c['R'][:,k]=rm(V)@R0
    c['R'][:,k]=best[1]
    if app: c['app']=app
    return c,np.degrees(np.linalg.norm(best[2],axis=1)).max()
if __name__=='__main__':
    for n in sys.argv[1:]:
        c,r,dd=apriF(n); d,t,l=lama_corpo(c); i=d.argmin(); br=np.flatnonzero(d<.0); print(f'{n:16s} lama-corpo min {1000*d[i]:.0f}mm f{i} {NOMI_[t[i]]} a {l[i]:.2f}m  dentro ai fotogrammi',[(int(x),NOMI_[t[x]][:6],int(1000*d[x])) for x in br])
