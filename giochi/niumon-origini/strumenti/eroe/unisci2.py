# la V della maglietta: separo per forma (pieghe) maglietta/pelle dal bordo del cappuccio
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
import heapq
t=time.time(); b=np.load('prove3d/tripo/m.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I']; TB=np.asarray(Image.open('prove3d/tripo/col.png').convert('RGB'))
c=P[I].mean(1); z=(c[:,1]>1.30)&(c[:,1]<1.56)&(np.abs(c[:,0])<.16); ti=np.where(z)[0]; J=I[ti]; us,inv=np.unique(J,return_inverse=True); J=inv.reshape(-1,3); p=P[us]
q=np.round(p*50000).astype(np.int64); _,w=np.unique(q,axis=0,return_inverse=True); w=w.reshape(-1); J=w[J]; ns=w.max()+1; ps=np.zeros((ns,3)); ps[w]=p
fn=np.cross(ps[J[:,1]]-ps[J[:,0]],ps[J[:,2]]-ps[J[:,0]]); ar=np.linalg.norm(fn,axis=1); fn/=np.maximum(ar,1e-15)[:,None]
e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); f=np.tile(np.arange(len(J)),3); k=np.minimum(e[:,0],e[:,1])*ns+np.maximum(e[:,0],e[:,1]); o=np.argsort(k); k,f=k[o],f[o]; m=k[1:]==k[:-1]; A,B=f[:-1][m],f[1:][m]
G=coo_matrix((np.ones(2*len(A)),(np.r_[A,B],np.r_[B,A])),shape=(len(J),len(J))).tocsr(); dg=np.maximum(np.asarray(G.sum(1)).ravel(),1)
sn=fn*ar[:,None]
for _ in range(14): sn=.4*sn+.6*(G@sn)/dg[:,None]
sn/=np.maximum(np.linalg.norm(sn,axis=1,keepdims=True),1e-12); cc=c[ti]
# seme: davanti, al centro della V
v=Vedi(P,I,N,U,TB); O=np.array([[.003,1.392,2.]],np.float32); D=np.array([[0,0,-1.]],np.float32); s=v.sc.run(O,D,output=1); s0=int(np.where(ti==s['primID'][0])[0][0]); print('seme',cc[s0],sn[s0])
# crescita con costo = piega concava attraversata
cost=np.full(len(J),np.inf); cost[s0]=0; H=[(0.,s0)]; ip,ix=G.indptr,G.indices
while H:
    d,i=heapq.heappop(H)
    if d>cost[i] or d>1.2: continue
    for j in ix[ip[i]:ip[i+1]]:
        dn=np.arccos(min(1,max(-1,float(sn[i]@sn[j])))); con=float((sn[j]-sn[i])@(cc[j]-cc[i])); l=float(np.linalg.norm(cc[j]-cc[i])); x=d+(3. if con<0 else 1.)*max(0,dn-.012)+l*.6
        if x<cost[j]: cost[j]=x; heapq.heappush(H,(x,j))
print('crescita',round(time.time()-t,1)); C=np.full((len(I),3),.75,np.float32); q=np.clip(cost/1.2,0,1); ok=np.isfinite(cost); C[ti[ok]]=np.stack([1-q[ok],.2+.0*q[ok],q[ok]],1)
np.savez('v_costo.npz',ti=ti,cost=cost)
via=np.load('via1.npy'); r=Vedi(P,I[~via],N,U,TB); r2=Vedi(P,I[~via],N,None,None,C[~via]); k=(0,1.41,.03); L=.20
foglio([[r.foto(0,30,k,L,(620,560),'argilla'),r.foto(0,30,k,L,(620,560)),r2.foto(0,30,k,L,(620,560),'zona')],[r.foto(0,5,k,L,(620,560),'argilla'),r.foto(0,5,k,L,(620,560)),r2.foto(0,5,k,L,(620,560),'zona')]],'attacco2.jpg'); print(round(time.time()-t,1))
