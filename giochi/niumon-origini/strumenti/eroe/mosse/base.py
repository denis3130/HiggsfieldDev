# pulizia dei movimenti: rotazioni assolute dal riposo per 22 ossa, piedi piantati con IK, braccia fuori dalla felpa, sguardo, cicli, radice
from corpo import *; import json
from scipy.spatial.transform import Rotation as Ro, RotationSpline; from scipy.interpolate import PchipInterpolator,CubicHermiteSpline; from scipy.ndimage import gaussian_filter1d as gf1; from scipy.spatial import cKDTree
NB=len(CO); rad=np.radians; SX=np.diag([-1.,1,1]); LATI=('Left','Right')
def rm(v): v=np.asarray(v,float); return Ro.from_rotvec(v.reshape(-1,3)).as_matrix().reshape(v.shape+(3,))
def rv(R): R=np.asarray(R,float); return Ro.from_matrix(R.reshape(-1,3,3)).as_rotvec().reshape(R.shape[:-1])
def quat(R): # continui nel tempo
    q=Ro.from_matrix(R.reshape(-1,3,3)).as_quat().reshape(R.shape[:-2]+(4,)); 
    for t in range(1,len(q)): s=np.sign((q[t]*q[t-1]).sum(-1,keepdims=True)); s[s==0]=1; q[t]*=s
    return q
def Ry(a): a=np.asarray(a,float); return rm(np.stack([0*a,a,0*a],-1))
def Rx(a): a=np.asarray(a,float); return rm(np.stack([a,0*a,0*a],-1))
def gau(x,s,per=False): return x if s<=0 or len(x)<3 else gf1(x,s,axis=0,mode='wrap' if per else 'nearest')
def disp(x,s): # gaussiana con estensione dispari: gli estremi restano esatti
    n=len(x); r=min(n-1,int(4*s)+1); e=np.concatenate([2*x[:1]-x[r:0:-1],x,2*x[-1:]-x[-2:-r-2:-1]]); return gf1(e,s,axis=0,mode='nearest')[r:r+n]
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def tras(a,b): # rotazione minima a->b, vettoriale
    a,b=u(a),u(b); c=np.cross(a,b); s=np.linalg.norm(c,axis=-1,keepdims=True); d=(a*b).sum(-1,keepdims=True); return rm(c/np.maximum(s,1e-9)*np.arctan2(s,d))
def fk(R,H):
    X=np.empty((len(R),NB,3)); X[:,0]=H
    for b in range(1,NB): p=PC[b]; X[:,b]=X[:,p]+R[:,p]@(QC[b]-QC[p])
    return X
def loc(R): L=R.copy(); L[:,1:]=np.swapaxes(R[:,PC[1:]],-1,-2)@R[:,1:]; return L
def glo(L):
    R=L.copy()
    for b in range(1,NB): R[:,b]=R[:,PC[b]]@L[:,b]
    return R
def yawp(R): f=R[...,:,2]; return np.arctan2(f[...,0],f[...,2]),np.arcsin(np.clip(f[...,1],-1,1)) # yaw, pendenza (su +)
# ---- lettura e pieghe delle dita
def ricci(R52):
    C=np.zeros((len(R52),2,5))
    for k,s in enumerate(LATI):
        ax=terna(Pd,s)[:,1]*(1 if s=='Left' else -1)
        for j,d in enumerate(DITA):
            tot=0; p=R52[:,K[s+'Hand']]
            for i in(1,2,3): q=R52[:,K[f'{s}Hand{d}{i}']]; v=rv(np.swapaxes(p,-1,-2)@q)@ax; tot=tot+np.degrees(np.clip(v,-.5,2.2)); p=q
            C[:,k,j]=np.clip((tot-8)/(62 if j==0 else 225),0,1)
    return C
def prendi(k,a=0,b=None): R,H=carica(k); b=len(R)-1 if b is None else b; R,H=R[a:b+1],H[a:b+1]; return dict(R=R[:,IC].copy(),H=H.copy(),C=ricci(R))
def copia(c): return {k:v.copy() for k,v in c.items()}
def taglia(c,a,b): return {k:v[a:b+1].copy() for k,v in c.items()}
def unisci(*cc): return {k:np.concatenate([c[k] for c in cc]) for k in('R','H','C')}
# ---- tempo
def campiona(c,t): # t frazionario sulla sorgente
    T=len(c['R']); x=np.arange(T); t=np.clip(t,0,T-1); L=loc(c['R']); O=np.empty((len(t),NB,3,3))
    for b in range(NB): O[:,b]=RotationSpline(x,Ro.from_matrix(L[:,b]))(t).as_matrix()
    return dict(R=glo(O),H=PchipInterpolator(x,c['H'],axis=0)(t) if T<4 else CubicSp(x,c['H'],t),C=np.stack([np.interp(t,x,c['C'].reshape(T,-1)[:,i]) for i in range(10)],1).reshape(-1,2,5))
def CubicSp(x,y,t):
    from scipy.interpolate import CubicSpline; return CubicSpline(x,y,axis=0)(t)
def warp(c,punti): # [(fotogramma uscita, fotogramma sorgente)...] monotona e liscia
    p=np.array(punti,float); n=int(p[-1,0]); return campiona(c,PchipInterpolator(p[:,0],p[:,1])(np.arange(n+1)))
def liscia(c,s=.8,sh=None,per=False,ossa=None):
    c=copia(c); sh=s if sh is None else sh; L=loc(c['R']); T=len(L); r=int(np.ceil(3*max(s,.01))); w=np.exp(-.5*(np.arange(-r,r+1)/max(s,.01))**2); w/=w.sum(); V=np.zeros((T,NB,3)); i=np.arange(T); Lt=np.swapaxes(L,-1,-2)
    for k in range(-r,r+1):
        if k: j=(i+k)%T if per else np.clip(i+k,0,T-1); V+=w[k+r]*rv(Lt@L[j])
    M=L@rm(V)
    if ossa is not None: m=np.ones(NB,bool); m[ossa]=False; M[:,m]=L[:,m]
    c['R']=glo(M); c['H']=gau(c['H'],sh,per); return c
# ---- spazio
def gira(c,g): c=copia(c); M=Ry(rad(g)); c['R']=M@c['R']; c['H']=c['H']@M.T if M.ndim==2 else np.einsum('tij,tj->ti',M,c['H']); return c
def gira_t(c,g): # rotazione che cambia nel tempo, integrando il cammino cosi' che non derapi
    c=copia(c); M=Ry(rad(np.asarray(g,float))); H=c['H']; d=np.diff(H,axis=0); Mm=Ry(rad((g[1:]+g[:-1])/2)); o=H.copy(); o[0]=M[0]@H[0]; o[1:]=o[0]+np.cumsum(np.einsum('tij,tj->ti',Mm,d),0); o[:,1]=H[:,1]; c['R']=M[:,None]@c['R']; c['H']=o; return c
def sposta(c,x=0,y=0,z=0): c=copia(c); c['H']=c['H']+np.array([x,y,z]); return c
SPE=np.array([KC[o.replace('Left','@').replace('Right','Left').replace('@','Right')] for o in CO])
def specchia(c): c=copia(c); c['R']=SX@c['R'][:,SPE]@SX; c['H']=c['H']*np.array([-1,1,1]); c['C']=c['C'][:,::-1].copy(); return c
def ruota_ossa(R,D,nomi): # rotazione assoluta D[t,3,3] applicata alle ossa date
    for n in nomi: R[:,KC[n]]=D@R[:,KC[n]]
SU=['Neck','Head']+[s+k for s in LATI for k in('Shoulder','Arm','ForeArm','Hand')]
def schiena(c,g,w=1.): # raddrizza (g>0) il busto di g gradi attorno all'asse laterale del petto
    c=copia(c); R=c['R']; T=len(R); f=R[:,KC['Spine2'],:,2].copy(); f[:,1]=0; f=u(f); a=np.cross(np.array([0,1.,0]),f); g=-rad(g)*np.broadcast_to(np.asarray(w,float),(T,))
    for n,k in(('Spine',.34),('Spine1',.67),('Spine2',1)): R[:,KC[n]]=rm(a*(g*k)[:,None])@R[:,KC[n]]
    ruota_ossa(R,rm(a*g[:,None]),SU); return c
def torci(c,g,w=1.,su=True): # gira il petto (yaw) lasciando il bacino
    c=copia(c); R=c['R']; T=len(R); g=rad(np.broadcast_to(np.asarray(g,float),(T,)))*np.broadcast_to(np.asarray(w,float),(T,)); 
    for n,k in(('Spine',.34),('Spine1',.67),('Spine2',1)): R[:,KC[n]]=Ry(g*k)@R[:,KC[n]]
    ruota_ossa(R,Ry(g),SU); return c
def sguardo(c,kp=.8,ky=.75,pend=-5,yaw=0,w=1.,liscio=2.,lim=62,far=(100,150)): # testa avanti: parziale e liscia
    c=copia(c); R=c['R']; T=len(R); w=np.broadcast_to(np.asarray(w,float),(T,)); h=KC['Head']; y,p=yawp(R[:,h]); y=np.unwrap(y); yc,_=yawp(R[:,KC['Spine2']]); y=y-2*np.pi*np.round((y-yc)/(2*np.pi)) if T else y
    y=np.angle(np.exp(1j*y)); dy=(rad(yaw)-y)*ky; dp=(rad(pend)-p)*kp; far=ss(rad(far[1]),rad(far[0]),np.abs(y)); dy*=w*far; dp*=w; dy=gau(dy,liscio); dp=gau(dp,liscio)
    A=Ry(y+dy)@Rx(-(p+dp)); f=A[...,:,2]; D=tras(R[:,h][...,:,2],f); v=rv(D)
    r=(R[:,h][...,:,0])[:,1]; # rollio residuo: dimezzato
    R2=D@R[:,h]; ax=R2[...,:,2]; rol=np.arcsin(np.clip(R2[:,1,0],-1,1)); D=rm(-ax*(rol*.5*w)[:,None])@D
    rel=np.degrees(np.linalg.norm(rv(np.swapaxes(R[:,KC['Spine2']],-1,-2)@D@R[:,h]),axis=-1)); k=np.minimum(1,lim/np.maximum(rel,1)); v=rv(D)*gau(k,1.5)[:,None]
    R[:,KC['Neck']]=rm(v*.45)@R[:,KC['Neck']]; R[:,h]=rm(v)@R[:,h]; return c
