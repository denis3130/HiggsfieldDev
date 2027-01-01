# Toppe: dove la stoffa si tira (ascelle, cima della spalla) i punti a maglia verrebbero larghi come una scala. Quella parte si ridistende su un cartamodello suo, in scala vera, e si lavora a maglia da capo.
from maglia import *
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components as cc
def tiro(V,F,U):
    """allungamento massimo della stoffa (3D / cartamodello) per faccia e per vertice"""
    e1,e2=(U[F[:,1]]-U[F[:,0]])*MUV,(U[F[:,2]]-U[F[:,0]])*MUV; E1,E2=V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]; d=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; ok=np.abs(d)>1e-4; d=np.where(ok,d,1.)
    a=(E1*e2[:,1:2]-E2*e1[:,1:2])/d[:,None]; b=(E2*e1[:,0:1]-E1*e2[:,0:1])/d[:,None]; g,h,k=(a*a).sum(1),(a*b).sum(1),(b*b).sum(1); s=np.sqrt(.5*(g+k+np.sqrt((g-k)**2+4*h**2))); s=np.where(ok,s,1.).clip(0,6)
    A=np.linalg.norm(np.cross(E1,E2),axis=1)/2+1e-6; i,inv=salda(V,.9); f=inv[F]; n=len(i); w=np.bincount(f.ravel(),np.repeat(A,3),n); t=np.bincount(f.ravel(),np.repeat(A*s,3),n)/np.maximum(w,1e-9); return s,t[inv],i,inv
def stendi(v,f,giri=25):
    """mesh (v,f) -> piano in mm senza stirarla: conforme (LSCM) e poi ARAP"""
    n=len(v); a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]; x=b-a; lx=np.linalg.norm(x,axis=1)+1e-9; x=x/lx[:,None]; q=c-a; cx=(q*x).sum(1); cy=np.sqrt(np.maximum((q*q).sum(1)-cx**2,1e-8)); L=np.stack([np.zeros(len(f))+0j,lx+0j,cx+1j*cy],1); A2=lx*cy
    W=np.stack([L[:,2]-L[:,1],L[:,0]-L[:,2],L[:,1]-L[:,0]],1)/np.sqrt(A2)[:,None]; M=coo_matrix((W.ravel(),(np.repeat(np.arange(len(f)),3),f.ravel())),shape=(len(f),n)).tocsc(); p=[int(v[:,1].argmax()),int(v[:,1].argmin())]; zp=np.array([0,-1j*np.linalg.norm(v[p[0]]-v[p[1]])]); lib=np.setdiff1d(np.arange(n),p); Mf,Mp=M[:,lib],M[:,p]; z=np.zeros(n,complex); z[p]=zp; z[lib]=splu((Mf.conj().T@Mf+1e-10*diags(np.ones(len(lib)))).tocsc()).solve(-(Mf.conj().T@(Mp@zp)))
    cot=np.stack([np.real(np.conj(L[:,(k+1)%3]-L[:,k])*(L[:,(k+2)%3]-L[:,k]))/A2 for k in range(3)],1).clip(.05,20)          # angolo in k: pesa il lato opposto (k+1,k+2)
    I,J,C=np.concatenate([f[:,(k+1)%3] for k in range(3)]),np.concatenate([f[:,(k+2)%3] for k in range(3)]),np.concatenate([cot[:,k] for k in range(3)]); K=coo_matrix((np.r_[-C,-C],(np.r_[I,J],np.r_[J,I])),shape=(n,n)).tocsc(); K=K-diags(np.asarray(K.sum(1)).ravel()); lu=splu((K+1e-9*diags(np.ones(n))).tocsc())
    for _ in range(giri):
        R=np.zeros(len(f),complex)
        for k in range(3): i,j=(k+1)%3,(k+2)%3; R+=cot[:,k]*(z[f[:,j]]-z[f[:,i]])*np.conj(L[:,j]-L[:,i])
        R/=np.abs(R)+1e-12; r=np.zeros(n,complex)
        for k in range(3): i,j=(k+1)%3,(k+2)%3; e=cot[:,k]*R*(L[:,j]-L[:,i]); np.add.at(r,f[:,j],e); np.add.at(r,f[:,i],-e)
        z=lu.solve(r.real)+1j*lu.solve(r.imag); z-=z.mean()
    g=np.array([np.polyfit(np.real(z),v[:,1],1)[0],np.polyfit(np.imag(z),v[:,1],1)[0]]); B=np.c_[np.real(z),np.imag(z),np.ones(n)]; g=np.linalg.lstsq(B,v[:,1],rcond=None)[0][:2]; z=z*np.exp(1j*(-np.pi/2-np.arctan2(g[1],g[0]))); q=np.stack([np.real(z),np.imag(z)],1); return q-q.min(0)       # giu' = +v
DOVE=lambda p: (np.abs(p[:,0])>95)&(p[:,1]>-470)                       # solo ascelle e spalle: ai bordi a coste la stoffa e' tirata di suo
def toppe(V,F,U,Nv,soglia=1.30,larga=2,minimo=250.,n=2048,np_=12,seme=11,giu=.8,vicino=None):
    """-> (fili a maglia delle toppe, allungamento per vertice)"""
    s,t,i,inv=tiro(V,F,U); v=V[i]; f=inv[F]; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); T=np.where(DOVE(v),t[i],1.); su=T>soglia; t=T[inv]
    for _ in range(larga): m=su[f].any(1)&ok; su=su.copy(); su[f[m].ravel()]=True
    k=su[f].all(1)&ok; e=np.concatenate([f[k][:,[0,1]],f[k][:,[1,2]]]); nc,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),len(v))),directed=False); out=[]; lf=l[f[k][:,0]]; fk=f[k]; A=np.linalg.norm(np.cross(v[fk[:,1]]-v[fk[:,0]],v[fk[:,2]]-v[fk[:,0]]),axis=1)/2
    for c in np.unique(lf):
        g=fk[lf==c]; a=A[lf==c].sum()
        if a<minimo: continue
        us,g2=np.unique(g,return_inverse=True); g2=g2.reshape(-1,3); q=stendi(v[us],g2); d=q[g2]; u_,w_=d[:,1]-d[:,0],d[:,2]-d[:,0]; a2=np.abs(u_[:,0]*w_[:,1]-u_[:,1]*w_[:,0]).sum()/2; print('toppa',len(g),'facce',round(a/100,1),'cm2 stesa',round(a2/100,1),'centro',v[us].mean(0).round().tolist(),'misura',q.max(0).round().tolist(),flush=True)
        if vicino is not None and not vicino(v[us]): continue
        P,N,m,_=mappa(v[us],g2,q/MUV+.01,n); N=np.where((m>0)[...,None],N,0); out+=filo(P-N*giu,N,m>0,np_=np_,seme=seme+int(c)%97,bordo=.3,tipo='rasata')
    return out,t
if __name__=='__main__':
    from figura_intera import *
    c=dict(FIG); MAG['spalla'],MAG['spalla_d']=c['spalla'],c['spalla_d']; MAG['giro']=c['giro']; MAG['alto']=-86.; MAG['bracci']=dict(L=(-7.,0.),R=(-11.,4.))
    V,F,Fi,U=maglione(); V=atteggia(stringi_polsi(V,F,U),c['giro']); Nv=normali(V,F); s,t,i,inv=tiro(V,F,U); print('tiro',np.percentile(t[np.unique(F)],[5,25,50,75,90,95,99]).round(2)); fr=Nv[:,2]>-.1
    for nome,k in dict(ascella_sx=(np.abs(V[:,0]+160)<35)&(np.abs(V[:,1]+290)<60),ascella_dx=(np.abs(V[:,0]-165)<35)&(np.abs(V[:,1]+290)<60),spalla_sx=(np.abs(V[:,0]+150)<40)&(V[:,1]>-190),spalla_dx=(np.abs(V[:,0]-150)<40)&(V[:,1]>-190),petto=(np.abs(V[:,0])<90)&(np.abs(V[:,1]+350)<60)&(V[:,2]>0)).items(): k=k&np.isin(np.arange(len(V)),np.unique(F)); print(nome,int(k.sum()),np.percentile(t[k],[10,50,90,99]).round(2))
    f_,t=toppe(V,F,U,Nv); print('fili',len(f_))
