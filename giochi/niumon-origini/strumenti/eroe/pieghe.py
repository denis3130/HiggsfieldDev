import numpy as np,heapq,numba as nb; from scipy.sparse import coo_matrix
def regione(P,I,m,giri=10):   # m = triangoli da considerare; torna indici, vicini, normali ammorbidite, centri
    ti=np.where(m)[0]; J=I[ti]; us,inv=np.unique(J,return_inverse=True); J=inv.reshape(-1,3); q=P[us]; _,w=np.unique(np.round(q*50000).astype(np.int64),axis=0,return_inverse=True); w=w.reshape(-1); J=w[J]; ns=w.max()+1; ps=np.zeros((ns,3)); ps[w]=q
    fn=np.cross(ps[J[:,1]]-ps[J[:,0]],ps[J[:,2]]-ps[J[:,0]]); e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); f=np.tile(np.arange(len(J)),3); k=np.minimum(e[:,0],e[:,1])*ns+np.maximum(e[:,0],e[:,1]); o=np.argsort(k); k,f=k[o],f[o]; m=k[1:]==k[:-1]; A,B=f[:-1][m],f[1:][m]
    G=coo_matrix((np.ones(2*len(A)),(np.r_[A,B],np.r_[B,A])),shape=(len(J),len(J))).tocsr(); dg=np.maximum(np.asarray(G.sum(1)).ravel(),1); sn=fn.copy()
    for _ in range(giri): sn=.4*sn+.6*(G@sn)/dg[:,None]
    sn/=np.maximum(np.linalg.norm(sn,axis=1,keepdims=True),1e-12); return ti,G,sn,ps[J].mean(1)
@nb.njit(cache=True)
def _cresci(ip,ix,sn,cc,seme,mx,kc,kv,kl):
    n=len(sn); cost=np.full(n,np.inf); H=[(0.,np.int64(0))]; H.pop()
    for s in seme: cost[s]=0; heapq.heappush(H,(0.,np.int64(s)))
    while H:
        d,i=heapq.heappop(H)
        if d>cost[i] or d>mx: continue
        for j in ix[ip[i]:ip[i+1]]:
            dt=min(1.,max(-1.,(sn[i]*sn[j]).sum())); dn=np.arccos(dt); con=((sn[j]-sn[i])*(cc[j]-cc[i])).sum(); l=np.sqrt(((cc[j]-cc[i])**2).sum()); x=d+(kc if con<0 else kv)*max(0.,dn-.02)+l*kl
            if x<cost[j]: cost[j]=x; heapq.heappush(H,(x,np.int64(j)))
    return cost
def cresci(G,sn,cc,seme,mx=2.5,kc=6.,kv=.25,kl=.5): return _cresci(G.indptr,G.indices,sn,cc,np.asarray(seme,np.int64),mx,kc,kv,kl)
