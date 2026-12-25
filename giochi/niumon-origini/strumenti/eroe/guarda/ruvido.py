# quanto si sciupa la pelle in ogni posa del gioco: per ogni punto, spostamento rispetto ai vicini tolto il giro dell'osso (mm)
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe/mosse'); from braccia import *; import glob
import numba as nb
D0='/tmp/claude-0/s/894799763055/scratchpad/eroe/'; sys.path.append(D0)
def rete(P,L0):
    _,w=np.unique(np.round(P*20000).astype(np.int64),axis=0,return_inverse=True); w=w.reshape(-1); ns=w.max()+1; J=w[L0]; e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0); e=e[e[:,0]!=e[:,1]]; a=np.r_[e[:,0],e[:,1]]; b=np.r_[e[:,1],e[:,0]]; o=np.argsort(a,kind='stable'); a,b=a[o],b[o]; ini=np.searchsorted(a,np.arange(ns+1)); rap=np.zeros(ns,int); rap[w[::-1]]=np.arange(len(P))[::-1]; return w,rap,ini,b
@nb.njit(parallel=True,fastmath=True,cache=True)
def ruv(P,o,w,M,ini,vic,p,r,st):
    n=len(P); B=np.empty((n,3,3))
    for i in nb.prange(n):
        for a in range(3):
            for c in range(3):
                s=0.
                for k in range(o.shape[1]): s+=w[i,k]*M[o[i,k],a,c]
                B[i,a,c]=s
            s=0.
            for k in range(o.shape[1]):
                m=M[o[i,k]]; s+=w[i,k]*(m[a,0]*P[i,0]+m[a,1]*P[i,1]+m[a,2]*P[i,2]+m[a,3])
            p[i,a]=s
    for i in nb.prange(n):
        d0=np.zeros(3); d1=np.zeros(3); g=ini[i+1]-ini[i]; mx=0.
        if g==0: r[i]=0; st[i]=1; continue
        for j in range(ini[i],ini[i+1]):
            k=vic[j]; l0=0.; l1=0.
            for a in range(3): u0=P[k,a]-P[i,a]; u1=p[k,a]-p[i,a]; d0[a]+=u0; d1[a]+=u1; l0+=u0*u0; l1+=u1*u1
            q=(l1/max(l0,1e-9))**.5
            if l0>4e-6: mx=max(mx,max(q,1/max(q,1e-3)))
        # rotazione: B con le colonne normalizzate
        s=0.
        for a in range(3):
            v=0.
            for c in range(3): v+=B[i,a,c]*d0[c]
            s+=((d1[a]-v)/g)**2
        r[i]=s**.5*1000; st[i]=mx
def pose(da='gioco2',n=3,solo=None):
    L=[]
    for f in sorted(glob.glob(D0+f'mosse/{da}/*.npz')):
        k=f.split('/')[-1][:-4]
        if solo and k not in solo: continue
        z=np.load(f); T=len(z['Q'])
        for t in np.unique(np.linspace(0,T-1,n+2)[1:-1].round().astype(int)): L.append((k,int(t),Ro.from_quat(z['Q'][t]).as_matrix(),z['dita'][t].astype(float),z['bacino'][t].astype(float)))
    return L
