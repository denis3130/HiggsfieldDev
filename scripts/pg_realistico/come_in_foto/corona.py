# Prolunga fino alla cima della testa le ciocche copiate dall'inquadratura del ritratto (che le taglia in alto), per la figura intera.
# corona.py entra.pkl esce.pkl [viso.npz]
import sys,pickle,numpy as np
from scipy.spatial import cKDTree
from testa import Testa
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def cute(T):
    """punti e normali della testa (solo la calotta, dove passano i capelli)"""
    co=np.asarray(T.co,float); f=np.asarray(T.fc); f=f[:,:3]; n=np.zeros_like(co); q=np.cross(co[f[:,1]]-co[f[:,0]],co[f[:,2]]-co[f[:,0]]); [np.add.at(n,f[:,i],q) for i in range(3)]; n=nz(n); m=(co[:,1]>20)&(co[:,2]<125)&(np.abs(co[:,0])<92); return co[m],n[m]
def appoggia(X,h,C,N,k=12):
    """porta i punti X all'altezza h sopra la cute (media di k vicini: superficie liscia)"""
    kd=cKDTree(C); d,i=kd.query(X.reshape(-1,3),k=k,workers=-1); w=1/(d+2.); w/=w.sum(1,keepdims=True); c=(C[i]*w[...,None]).sum(1); n=nz((N[i]*w[...,None]).sum(1)); x=X.reshape(-1,3); s=((x-c)*n).sum(1); return (x+n*(h.ravel()-s)[:,None]).reshape(X.shape)
def liscia(P,s=6.):
    """toglie gli scalini di profondita' (la profondita' viene da una mappa): si liscia lungo ogni capello, piu' in profondita' che di lato"""
    from scipy.ndimage import gaussian_filter1d as gf
    P=P.astype(float); K=P.shape[1]; e=np.concatenate([2*P[:,:1]-P[:,24:0:-1],P,2*P[:,-1:]-P[:,-2:-26:-1]],1); g=np.stack([gf(e[...,0],s*.45,axis=1),gf(e[...,1],s*.45,axis=1),gf(e[...,2],s*1.6,axis=1)],-1)[:,24:24+K]; return g
def corona(Q,T,K=46,cima=(10.,150.,-34.),alto=13.5,soglia=97.,seme=5):
    rg=np.random.default_rng(seme); C,N=cute(T); S=Q['strato']; P,R_,ti=liscia(S[1]),np.asarray(S[2],float),np.asarray(S[3],float); a=P[:,0]; m=(a[:,1]>soglia); P0=P[m].astype(float); n=len(P0); a=P0[:,0]; t=nz(P0[:,6]-P0[:,0]); lat=(a[:,0]-cima[0])
    W=np.array(cima)+np.stack([.16*lat+rg.normal(0,5.,n),0*lat,rg.normal(0,9.,n)-.10*np.abs(lat)],1); L=np.linalg.norm(W-a,axis=1)[:,None]; s=np.linspace(0,1,K)[None,:,None]; p1=a-t*L*.38; p2=W+nz(np.stack([.35*lat/40.,0*lat,np.ones(n)],1))*L*.36; a_,W_,p1,p2=a[:,None],W[:,None],p1[:,None],p2[:,None]
    X=(1-s)**3*a_+3*(1-s)**2*s*p1+3*(1-s)*s*s*p2+s**3*W_                                                    # dalla ciocca alla cima, con la stessa direzione della ciocca
    kd=cKDTree(C); d0,i0=kd.query(a,k=12); c0=C[i0].mean(1); n0=nz(N[i0].mean(1)); h0=((a-c0)*n0).sum(1); hw=alto+rg.normal(0,1.5,n)-3.*rg.random(n)**2; u=ss(0,.75,s[...,0]); h=h0[:,None]*(1-u)+hw[:,None]*u
    for _ in range(3):
        X=appoggia(X,h,C,N); X[:,0]=a
        for _ in range(6): X[:,1:-1]=.25*X[:,:-2]+.5*X[:,1:-1]+.25*X[:,2:]
    T0=X[:,::-1]; P1=np.concatenate([T0[:,:-1],P0],1); j=T0.shape[1]-1                                       # si salda alla ciocca vera e si liscia la giunta
    for _ in range(14): P1[:,j-8:j+9]=np.concatenate([P1[:,j-8:j-7],.25*P1[:,j-8:j+7]+.5*P1[:,j-7:j+8]+.25*P1[:,j-6:j+9],P1[:,j+8:j+9]],1)
    r=R_[m] if R_.ndim==2 else np.repeat(R_[m][:,None],P.shape[1],1); rp=np.median(r[:,20:70],1); r1=np.concatenate([np.repeat(rp[:,None],j,1),r],1); g=ss(j+30,j+6,np.arange(r1.shape[1]))[None]; r1=np.maximum(r1,rp[:,None]*g); r1[:,:6]*=np.linspace(.4,1,6)[None]; print('prolungate',n,'ciocche; altezza in cima',P1[:,:j,1].max().round(1),'passo massimo',np.linalg.norm(np.diff(P1,axis=1),axis=2).max().round(1))
    return ('corona',P1.astype('f4'),r1.astype('f4'),ti[m].astype('f4')),('strato',P[~m].astype('f4'),R_[~m].astype('f4'),ti[~m].astype('f4'))
def ripiena(Q,T,n=9000,K=60,seme=9,cima=(10.,150.,-34.),alto=11.5):
    """capelli che coprono la cima e scendono dietro e ai lati: riempiono la riga, che nel ritratto resta fuori inquadratura"""
    rg=np.random.default_rng(seme); C,N=cute(T); a=rg.uniform(-np.pi,np.pi,n); d=np.stack([np.sin(a),0*a,np.cos(a)],1); lu=rg.uniform(85,150,n); s=np.linspace(0,1,K); W=np.array(cima)+np.stack([rg.normal(0,6,n),0*a,rg.normal(0,8,n)],1); X=W[:,None]+d[:,None]*(lu[:,None]*s[None])[...,None]; X[...,1]-=70*(lu[:,None]/150*s[None])**2; h=(alto+rg.normal(0,1.6,(n,1))-2.5*rg.random((n,1)))*(1-.75*ss(.35,.95,s[None]*lu[:,None]/110.)); ta=rg.uniform(84,128,n)[:,None]            # scendendo si infila sotto i capelli dei lati
    for _ in range(4):
        X=appoggia(X,np.broadcast_to(h,X.shape[:2]).copy(),C,N)
        for _ in range(4): X[:,1:-1]=.25*X[:,:-2]+.5*X[:,1:-1]+.25*X[:,2:]
    k=~((X[...,2]>74)|(X[...,1]<ta)).cumsum(1).astype(bool); L=k.sum(1); ok=L>14; r=np.where(k,.055,0)*np.minimum(1,np.maximum(0,(L[:,None]-np.arange(K)[None])/12.)); r[:,:4]*=np.linspace(.4,1,4); X=np.where(k[...,None],X,np.take_along_axis(X,np.maximum(L-1,0)[:,None,None].repeat(3,2),1)); return ('ripiena',X[ok].astype('f4'),r[ok].astype('f4'),rg.random(n)[ok].astype('f4'))
if __name__=='__main__':
    P=np.load(sys.argv[3] if len(sys.argv)>3 else 'viso_g1.npz')['P'].astype(float); T=Testa(P,2); L=pickle.load(open(sys.argv[1],'rb')); Q={q[0]:q for q in L}; r=np.asarray(Q['strato'][2]); print('raggi strato',r.shape,np.percentile(r,[1,25,50,75,99]).round(3)); print('raggi capelli',np.percentile(np.asarray(Q['capelli'][2]),[1,25,50,75,99]).round(3)); co,st=corona(Q,T); ri=ripiena(Q,T); rb=ripiena(Q,T,n=11000,seme=19,alto=8.4); rb=('ripiena_b',*rb[1:]); fu=[(q[0],liscia(q[1],4.).astype('f4') if q[0]=='ciocche' else q[1],q[2],q[3]) if q[0]!='strato' else st for q in L if q[0]!='fili_luce']+[co,ri,rb]; pickle.dump(fu,open(sys.argv[2],'wb')); [print(q[0],q[1].shape) for q in fu]
