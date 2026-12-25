# fianchi della felpa: via le macchie chiare lucide e le bande nere dipinte (riflessi delle mani rimasti nel colore), le pieghe restano
import sys,time,os,shutil; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); import numpy as np, numba as nb; from PIL import Image; Image.MAX_IMAGE_PIXELS=None; from pesi4 import *; from scipy.sparse import coo_matrix; import robust_laplacian; from scipy.sparse.linalg import splu
t=time.time(); src=B+'corpo_col_macchie0.png'
if not os.path.exists(src): shutil.copy(B+'corpo_col.png',src)
O=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)/255; H=O.shape[0]; O=O**2.2; g=np.load(B+'gioco_unito.npz'); U=(g['U']%1.0000001).astype(float); Z=g['Z']; P=g['P'].astype(float); I=g['L0'][:int(g['nt'][0])]; I=I[(Z[I]==1).all(1)]; print('colore',O.shape,'triangoli felpa',len(I))
lum=O@np.array([.25,.55,.20],np.float32); LL=np.log(np.maximum(lum,1e-4))
# media del colore per triangolo (28 punti ciascuno)
k=6; b=np.array([(i,j,k-i-j) for i in range(k+1) for j in range(k+1-i)],float)/k; b=b*.94+.02; uv=np.einsum('bk,tkd->tbd',b,U[I]); px=np.clip((uv*H).astype(int),0,H-1); L=LL[px[...,1],px[...,0]].mean(1); a=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/2
_,w=np.unique(np.round(P*20000).astype(np.int64),axis=0,return_inverse=True); w=w.reshape(-1); u_,inv=np.unique(w[I],return_inverse=True); F=inv.reshape(-1,3); ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0]); n=len(u_); rap=np.zeros(n,int); rap[F.ravel()]=I.ravel(); X=P[rap]; s=np.zeros(n); q=np.zeros(n)
for j in range(3): np.add.at(s,F[:,j],L*a); np.add.at(q,F[:,j],a)
v=s/np.maximum(q,1e-12); Lp,M=robust_laplacian.mesh_laplacian(X,F[ok]); l=.012; lu=splu((M+l*l/2*Lp).tocsc()); f=v.copy()
for _ in range(2): f=lu.solve(M@f)
x,y,z=X.T; cen=(np.abs(x)<.09)&(y>1.0)&(y<1.32); rif=np.median(v[cen]); print('chiarezza di riferimento',round(float(np.exp(rif)),4)); _,d=pesi(stampa=False); A=np.zeros(len(P)); aa=(d['A']['Left']+d['A']['Right']); A[:int(g['na'])]=aa[d['inv']]; ma=ss(.080,.115,np.abs(x))*ss(.885,.92,y)*(1-ss(1.24,1.31,y))*(1-ss(.45,.75,A[rap])); print('fianchi: scarto prima',np.round(np.percentile((f-rif)[ma>.5],[1,10,50,90,99]),2),'centro',np.round(np.percentile((f-rif)[cen],[1,10,50,90,99]),2))
# campi per punto -> per pixel
cro=np.median(O[(px[cen[F].all(1)][...,1]).ravel(),(px[cen[F].all(1)][...,0]).ravel()],axis=0); cro=cro/(cro@np.array([.25,.55,.20])); print('tinta',cro.round(2))
@nb.njit(parallel=True,cache=True)
def stendi(uv,c,H,out,peso): # interpola 2 campi dentro ogni triangolo del foglio
    for t in nb.prange(len(uv)):
        x0,y0,x1,y1,x2,y2=uv[t,0,0]*H,uv[t,0,1]*H,uv[t,1,0]*H,uv[t,1,1]*H,uv[t,2,0]*H,uv[t,2,1]*H; D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(D)<1e-9: continue
        for yy in range(max(0,int(min(y0,y1,y2)-1.5)),min(H-1,int(max(y0,y1,y2)+1.5))+1):
            for xx in range(max(0,int(min(x0,x1,x2)-1.5)),min(H-1,int(max(x0,x1,x2)+1.5))+1):
                px,py=xx+.5,yy+.5; b1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/D; b2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/D; b0=1-b1-b2; m=min(b0,b1,b2); e=1.6/max(abs(D)**.5,1.)
                if m<-e: continue
                if m>=-1e-6 or peso[yy,xx]==0:
                    peso[yy,xx]=1 if m>=-1e-6 else max(peso[yy,xx],0); 
                    for j in range(c.shape[2]): out[yy,xx,j]=b0*c[t,0,j]+b1*c[t,1,j]+b2*c[t,2,j]
C=np.stack([ma,f-rif],1)[F].astype(np.float64); out=np.zeros((H,H,2),np.float32); pe=np.zeros((H,H),np.float32); stendi(U[I],C,H,out,pe); m=np.clip(out[...,0],0,1); lo=out[...,1]; q=m>.003; dd=LL[q]-rif; al=lo[q]; mm=m[q]
fine=dd-al                                                                  # le pieghe
base=np.where(al>0,.10*np.tanh(al/.10),-.30*np.tanh(-al/.30))               # la parte larga torna vicina al centro
su=base+np.where(fine>0,.16*np.tanh(fine/.16),-.42*np.tanh(-fine/.42))                          # e i riflessi stretti si spengono
nuovo=dd*(1-mm)+su*mm; c0=O[q]; r=np.exp(nuovo-dd)[:,None]; c1=c0*r; k_=(mm*np.maximum(np.maximum(ss(.10,.45,np.maximum(dd,al)),ss(.10,.45,nuovo-dd)),ss(-.7,-1.3,dd)))[:,None]; lu1=(c1@np.array([.25,.55,.20],np.float32))[:,None]; c1=c1*(1-k_)+cro*lu1*k_; O2=O.copy(); O2[q]=c1
Image.fromarray((np.clip(O2,0,1)**(1/2.2)*255+.5).astype(np.uint8)).save(B+'corpo_col.png'); print('pixel toccati',int(q.sum()),round(time.time()-t,1),'s')
