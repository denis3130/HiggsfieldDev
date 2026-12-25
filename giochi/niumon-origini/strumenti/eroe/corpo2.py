import sys,time,io,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from raster import *
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
t=time.time(); d=np.load('prove3d/tripo/m.npz'); P,N,U,I=d['P'],d['N'],d['U'],d['I']; T=np.asarray(Image.open('prove3d/tripo/col.png').convert('RGB'))
q=np.round(P*50000).astype(np.int64); k=(q[:,0]+200000)*(1<<40)+(q[:,1]+1000)*(1<<20)+(q[:,2]+200000); _,w=np.unique(k,return_inverse=True); J=w[I]; n=w.max()+1; e=np.concatenate([J[:,[0,1]],J[:,[1,2]]]); nc,lab=connected_components(coo_matrix((np.ones(len(e),np.int8),(e[:,0],e[:,1])),shape=(n,n)),directed=False); lt=lab[J[:,0]]; c=np.bincount(lt); o=np.argsort(-c)[:16]
print('saldati',n,'pezzi',nc); 
for i in o: a=P[I[lt==i].reshape(-1)]; print(int(c[i]),a.min(0).round(3).tolist(),a.max(0).round(3).tolist())
np.save('tripo_pezzi.npy',lt)
Te,B=trova(U.astype(np.float64),I,4096,4096); np.savez('tripo_uv.npz',T=Te,B=B); print('coperto',(Te>=0).mean().round(3),round(time.time()-t,1)); Image.fromarray(T).resize((1024,1024),Image.LANCZOS).save('tripo_col1k.jpg',quality=92)
p,nn,u,i,us,er=riduci(P,N,U,I,60000); print('ridotto',len(p),len(i),er,round(time.time()-t,1)); np.savez('tripo_60k.npz',P=p,N=nn,U=u,I=i)
b=io.BytesIO(); Image.fromarray(T).resize((2048,2048),Image.LANCZOS).save(b,'JPEG',quality=93); scrivi_glb('tripo_60k.glb',p,nn,u,i,b.getvalue()); print('fatto',round(time.time()-t,1))
