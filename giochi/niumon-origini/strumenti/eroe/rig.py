# scheletro, pesi e movimenti da un GLB: posa della pelle a un tempo qualsiasi
import numpy as np, numba as nb
from glb import *
def q2m(q):
    x,y,z,w=[q[...,i] for i in range(4)]; M=np.empty(q.shape[:-1]+(3,3)); M[...,0,0]=1-2*(y*y+z*z); M[...,0,1]=2*(x*y-z*w); M[...,0,2]=2*(x*z+y*w); M[...,1,0]=2*(x*y+z*w); M[...,1,1]=1-2*(x*x+z*z); M[...,1,2]=2*(y*z-x*w); M[...,2,0]=2*(x*z-y*w); M[...,2,1]=2*(y*z+x*w); M[...,2,2]=1-2*(x*x+y*y); return M
def m2q(M):
    M=np.asarray(M); t=np.trace(M,axis1=-2,axis2=-1); q=np.empty(M.shape[:-2]+(4,)); K=np.stack([M[...,0,0],M[...,1,1],M[...,2,2],t],-1); c=np.argmax(K,-1)
    for i in np.ndindex(c.shape):
        m=M[i]; k=c[i]
        if k==3: v=[m[2,1]-m[1,2],m[0,2]-m[2,0],m[1,0]-m[0,1],1+t[i]]
        elif k==0: v=[1+m[0,0]-m[1,1]-m[2,2],m[0,1]+m[1,0],m[0,2]+m[2,0],m[2,1]-m[1,2]]
        elif k==1: v=[m[0,1]+m[1,0],1-m[0,0]+m[1,1]-m[2,2],m[1,2]+m[2,1],m[0,2]-m[2,0]]
        else: v=[m[0,2]+m[2,0],m[1,2]+m[2,1],1-m[0,0]-m[1,1]+m[2,2],m[1,0]-m[0,1]]
        q[i]=np.array(v)/np.linalg.norm(v)
    return q
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); d=np.abs(d).clip(0,1); th=np.arccos(d); s=np.sin(th); t=np.asarray(t)[...,None] if np.ndim(t) else t
    k=np.where(s<1e-5,(1-t),np.sin((1-t)*th)/np.maximum(s,1e-9)); l=np.where(s<1e-5,t,np.sin(t*th)/np.maximum(s,1e-9)); r=a*k+b*l; return r/np.linalg.norm(r,axis=-1,keepdims=True)
@nb.njit(parallel=True,fastmath=True,cache=True)
def _pelle(P,N,J,W,M,p,n):
    for i in nb.prange(len(P)):
        a=np.zeros(3); b=np.zeros(3)
        for k in range(J.shape[1]):
            w=W[i,k]
            if w<=0: continue
            m=M[J[i,k]]
            for r in range(3): a[r]+=w*(m[r,0]*P[i,0]+m[r,1]*P[i,1]+m[r,2]*P[i,2]+m[r,3]); b[r]+=w*(m[r,0]*N[i,0]+m[r,1]*N[i,1]+m[r,2]*N[i,2])
        l=(b[0]**2+b[1]**2+b[2]**2)**.5+1e-12
        for r in range(3): p[i,r]=a[r]; n[i,r]=b[r]/l
class Rig:
    def __init__(s,f):
        s.g=g=Glb(f); j=g.j; s.nodi=j['nodes']; s.nomi=[n.get('name',f'n{i}') for i,n in enumerate(s.nodi)]; s.G0,s.L0,s.P=g.mondo(); s.ord=[]; vis=set()
        def vai(i):
            if i in vis: return
            if s.P[i]>=0: vai(s.P[i])
            vis.add(i); s.ord.append(i)
        for i in range(len(s.nodi)): vai(i)
        s.T0=np.array([n.get('translation',[0,0,0]) for n in s.nodi],float); s.R0=np.array([n.get('rotation',[0,0,0,1]) for n in s.nodi],float); s.S0=np.array([n.get('scale',[1,1,1]) for n in s.nodi],float)
        s.skin=j['skins'][0]['joints'] if j.get('skins') else []; s.ibm=g.acc(j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float) if s.skin else None
        V=[[],[],[],[],[],[]]; n=0
        for nd in s.nodi:
            if 'mesh' not in nd: continue
            for pr in j['meshes'][nd['mesh']]['primitives']:
                A=pr['attributes']; p=g.acc(A['POSITION']).astype(np.float32); V[0].append(p); V[1].append(g.acc(A['NORMAL']).astype(np.float32) if 'NORMAL' in A else np.zeros_like(p)); V[2].append(g.acc(A['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in A else np.zeros((len(p),2),np.float32)); V[3].append(g.acc(pr['indices']).reshape(-1).astype(np.int64)+n)
                jj=[g.acc(A[k],False).astype(np.int32) for k in ('JOINTS_0','JOINTS_1') if k in A]; ww=[g.acc(A[k]).astype(np.float32) for k in ('WEIGHTS_0','WEIGHTS_1') if k in A]; V[4].append(np.concatenate(jj,1)); V[5].append(np.concatenate(ww,1)); n+=len(p)
        s.v,s.n,s.uv,s.i,s.J,s.W=[np.concatenate(x) for x in V]; s.i=s.i.reshape(-1,3).astype(np.int32); s.W=s.W/np.maximum(s.W.sum(1,keepdims=True),1e-9)
        s.clip=[s._clip(a) for a in j.get('animations',[])]
    def _clip(s,a):
        c={'nome':a.get('name',''),'can':[],'dur':0.,'da':1e9}
        for ch in a['channels']:
            sm=a['samplers'][ch['sampler']]; t=s.g.acc(sm['input']).reshape(-1).astype(float); o=s.g.acc(sm['output']).astype(float); 
            if sm.get('interpolation')=='CUBICSPLINE': o=o.reshape(len(t),3,-1)[:,1]
            c['can'].append((ch['target']['node'],ch['target']['path'],t,o,sm.get('interpolation','LINEAR'))); c['dur']=max(c['dur'],t[-1]); c['da']=min(c['da'],t[0])
        return c
    def locali(s,c,t):
        T,R,S=s.T0.copy(),s.R0.copy(),s.S0.copy()
        if c is not None:
            for n,p,k,o,ip in c['can']:
                i=np.clip(np.searchsorted(k,t,'right')-1,0,max(len(k)-2,0)); f=0 if len(k)<2 else np.clip((t-k[i])/max(k[i+1]-k[i],1e-9),0,1); a=o[i]; b=o[min(i+1,len(o)-1)]
                if ip=='STEP': f=0
                if p=='rotation': R[n]=slerp(a,b,float(f))
                elif p=='translation': T[n]=a+(b-a)*f
                elif p=='scale': S[n]=a+(b-a)*f
        return T,R,S
    def globali(s,T,R,S):
        M=np.zeros((len(T),4,4)); M[:,:3,:3]=q2m(R)*S[:,None,:]; M[:,:3,3]=T; M[:,3,3]=1; G=[None]*len(T)
        for i in s.ord: G[i]=M[i] if s.P[i]<0 else G[s.P[i]]@M[i]
        return np.array(G)
    def posa(s,c,t): return s.globali(*s.locali(c,t))
    def pelle(s,G):
        M=G[s.skin]@s.ibm; p=np.empty_like(s.v); n=np.empty_like(s.n); _pelle(s.v,s.n,s.J,s.W,M,p,n); return p,n
