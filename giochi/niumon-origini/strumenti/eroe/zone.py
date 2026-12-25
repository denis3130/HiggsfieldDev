# prova: quanto cambia la forma riducendo i triangoli (errore in millimetri, misurato coi raggi dal modello pieno)
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.spatial import cKDTree
import trimesh; t=time.time(); d=np.load('prove3d/tripo/m.npz'); P,N,U,I=d['P'],d['N'],d['U'],d['I']; rg=np.random.default_rng(1); ix=rg.choice(len(P),40000,replace=False)
for tri in (300000,200000,120000,60000):
    p,n,u,i,us,er=riduci(P,N,U,I,tri); m=trimesh.Trimesh(p,i,process=False); q,dist,_=trimesh.proximity.closest_point(m,P[ix][:8000]); print(tri,'punti',len(p),'triangoli',len(i),'errore medio mm',round(dist.mean()*1000,3),'99%',round(np.percentile(dist,99)*1000,3),'max',round(dist.max()*1000,2),round(time.time()-t,1)); np.savez(f'tripo_{tri//1000}k.npz',P=p,N=n,U=u,I=i)
