import sys,time,io,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *
t=time.time(); d=np.load('prove3d/seed/m.npz'); P,N,U,I=d['P'],d['N'],d['U'],d['I']; T=np.asarray(Image.open('prove3d/seed/col.png'))
# pezzi staccati della superficie (saldando i punti uguali)
q=np.round(P*20000).astype(np.int64); k=q[:,0]*7919*7919+q[:,1]*7919+q[:,2]; _,w=np.unique(k,return_inverse=True)
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
J=w[I]; n=w.max()+1; e=np.concatenate([J[:,[0,1]],J[:,[1,2]]]); nc,lab=connected_components(coo_matrix((np.ones(len(e),np.int8),(e[:,0],e[:,1])),shape=(n,n)),directed=False)
lt=lab[J[:,0]]; c=np.bincount(lt); o=np.argsort(-c)[:14]; print('pezzi',nc,'maggiori',[(int(c[i]),np.round(P[I[lt==i].reshape(-1)].min(0),2).tolist(),np.round(P[I[lt==i].reshape(-1)].max(0),2).tolist()) for i in o]); print('t',round(time.time()-t,1))
p,nn,u,i,us,er=riduci(P,N,U,I,60000); print('ridotto',len(p),len(i),er,round(time.time()-t,1)); np.savez('corpo_60k.npz',P=p,N=nn,U=u,I=i)
b=io.BytesIO(); Image.fromarray(T).resize((2048,2048),Image.LANCZOS).save(b,'JPEG',quality=93); scrivi_glb('corpo_60k.glb',p,nn,u,i,b.getvalue()); 
v=Vedi(p,i,nn,u,T); foglio([[v.foto(0,0,(0,.875,0),1.15,(560,900),'argilla'),v.foto(0,0,(0,.875,0),1.15,(560,900)),v.foto(35,8,(0,1.55,0),.42,(700,900),'argilla'),v.foto(35,8,(0,1.55,0),.42,(700,900))]],'corpo_60k.jpg'); print('fatto',round(time.time()-t,1))
