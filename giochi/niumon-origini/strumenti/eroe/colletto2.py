import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.ndimage import gaussian_filter,gaussian_filter1d; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
t=time.time(); b=np.load('prove3d/tripo/m.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I']; h=np.load('testa_messa.npz'); p,n,uu,ii=h['P'],h['N'],h['U'],h['I']; O=np.load('collo_O.npz'); ti,cost=O['ti'],O['cost']
def salda(P,pp=50000): _,w=np.unique(np.round(P*pp).astype(np.int64),axis=0,return_inverse=True); return w.reshape(-1)
W=salda(P); IW=W[I]; ino=np.zeros(len(I),bool); ino[ti[cost<=1.6]]=True
def parti(J,ns): e=np.concatenate([J[:,[0,1]],J[:,[1,2]]]); return connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(ns,ns)),directed=False)[1]
R=~ino; cc=parti(IW[R],W.max()+1); piede=cc[W[np.argmin(P[:,1])]]; corpo=np.zeros(len(I),bool); corpo[np.where(R)[0][cc[IW[R][:,0]]==piede]]=True; print('triangoli corpo',corpo.sum(),'collo O',ino.sum(),'testa vecchia',(~corpo&~ino).sum(),round(time.time()-t,1))
# K: punti comuni tra O e corpo
vo=np.zeros(W.max()+1,bool); vo[IW[ino].ravel()]=True; vc=np.zeros(W.max()+1,bool); vc[IW[corpo].ravel()]=True; vk=vo&vc; pw=np.zeros((W.max()+1,3)); pw[W]=P; K=pw[vk]; AX=np.array([.003,-.015]); th=np.arctan2(K[:,0]-AX[0],K[:,2]-AX[1]); rk=np.hypot(K[:,0]-AX[0],K[:,2]-AX[1]); print('K',len(K),'y',K[:,1].min().round(4),K[:,1].max().round(4),'r',rk.min().round(3),rk.max().round(3))
NT,NY=720,240; Y0,Y1=1.36,1.54; TH=(np.arange(NT)+.5)/NT*2*np.pi-np.pi; YY=np.linspace(Y0,Y1,NY); yk=np.full(NT,np.nan); rkk=np.full(NT,np.nan)
bb=((th+np.pi)/(2*np.pi)*NT).astype(int)%NT; good=(K[:,1]>1.39)&(rk<.085)
for i in range(NT):
    m=good&(np.minimum(abs(bb-i),NT-abs(bb-i))<=1)
    if m.any(): yk[i]=np.median(K[m,1]); rkk[i]=np.median(rk[m])
g=np.isfinite(yk); f=lambda a:np.interp(np.arange(NT),np.where(g)[0],a[g],period=NT); yk=gaussian_filter1d(f(yk),3,mode='wrap'); rkk=gaussian_filter1d(f(rkk),3,mode='wrap'); print('K vuoti',(~g).sum(),'y per giro ogni 45',yk[::90].round(4),'r',rkk[::90].round(4))
def raggi(P,I,neg=False):   # r(giro, altezza): primo muro visto dall'asse, solo facce che guardano fuori
    s=rs.EmbreeScene(); TriangleMesh(s,P.astype(np.float32),I.astype(np.int32)); o=np.zeros((NT*NY,3),np.float32); d=np.zeros_like(o); a=np.repeat(TH,NY); o[:,0],o[:,1],o[:,2]=AX[0],np.tile(YY,NT),AX[1]; d[:,0],d[:,2]=np.sin(a),np.cos(a); q=s.run(o,d,output=1); r=np.full(NT*NY,np.nan); k=q['primID']>=0; r[k]=q['tfar'][k]; return r.reshape(NT,NY)
co=P[I].mean(1); fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-15)
ro=raggi(P,I[ino&(co[:,1]<1.55)&(fn[:,1]>-.55)]); 
# testa nuova: tolgo il tappo e il labbro in fondo
cn=p[ii].mean(1); gn=np.cross(p[ii[:,1]]-p[ii[:,0]],p[ii[:,2]]-p[ii[:,0]]); gn/=np.maximum(np.linalg.norm(gn,axis=1,keepdims=True),1e-15); collo=(cn[:,1]<1.55)&(np.hypot(cn[:,0]-AX[0],cn[:,2]-AX[1])<.075); rad=(gn[:,0]*(cn[:,0]-AX[0])+gn[:,2]*(cn[:,2]-AX[1]))/np.maximum(np.hypot(cn[:,0]-AX[0],cn[:,2]-AX[1]),1e-6)
tappo=collo&(cn[:,1]<1.455)&(gn[:,1]<-.75); rn=raggi(p,ii[(cn[:,1]<1.56)&~tappo&(gn[:,1]>-.55)])
yb=np.full(NT,np.nan); lab=collo&~tappo&(rad>.2)&(cn[:,1]<1.47); bt=((np.arctan2(cn[lab,0]-AX[0],cn[lab,2]-AX[1])+np.pi)/(2*np.pi)*NT).astype(int)%NT; ymn=np.full(NT,9.); np.minimum.at(ymn,bt,cn[lab,1]); yb=gaussian_filter1d(ymn,5,mode='wrap'); print('fondo collo nuovo ogni 45',yb[::90].round(4))
np.savez('collo_griglia.npz',ro=ro,rn=rn,yk=yk,rkk=rkk,yb=yb,TH=TH,YY=YY,AX=AX,corpo=corpo,ino=ino,tappo=tappo)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as pl
F,ax=pl.subplots(2,4,figsize=(17,8))
for k,i in enumerate(range(0,NT,90)): a=ax.flat[k]; a.plot(ro[i],YY,label='vecchio'); a.plot(rn[i],YY,label='nuovo'); a.axhline(yk[i],c='r',lw=.7); a.axhline(yb[i],c='g',lw=.7); a.set_title(f'giro {np.degrees(TH[i]):.0f}'); a.set_xlim(.02,.12)
ax.flat[0].legend(); pl.tight_layout(); pl.savefig('collo_profili.jpg',dpi=80); print(round(time.time()-t,1))
