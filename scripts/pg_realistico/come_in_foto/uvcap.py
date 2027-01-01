# Dal capo scaricato (mesh con uv) alle mappe posizione/normale nello spazio uv. Tutto in mm nel sistema del personaggio (x sua sinistra, y su, z avanti).
from base import *; import numba as nb
@nb.njit(cache=True)
def _raster(U,P,N,F,n,pos,nor,cnt,prof):
    for t in range(len(F)):
        a,b,c=F[t]; x0,y0=U[a,0]*n-.5,U[a,1]*n-.5; x1,y1=U[b,0]*n-.5,U[b,1]*n-.5; x2,y2=U[c,0]*n-.5,U[c,1]*n-.5
        d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-12: continue
        for i in range(max(0,int(np.ceil(min(y0,y1,y2)-1e-6))),min(n-1,int(np.floor(max(y0,y1,y2)+1e-6)))+1):
            for j in range(max(0,int(np.ceil(min(x0,x1,x2)-1e-6))),min(n-1,int(np.floor(max(x0,x1,x2)+1e-6)))+1):
                w1=((j-x0)*(y2-y0)-(x2-x0)*(i-y0))/d; w2=((x1-x0)*(i-y0)-(j-x0)*(y1-y0))/d; w0=1-w1-w2
                if w0<-1e-5 or w1<-1e-5 or w2<-1e-5: continue
                p=w0*prof[a]+w1*prof[b]+w2*prof[c]
                if cnt[i,j]==0 or p>pos[i,j,3]:
                    for k in range(3): pos[i,j,k]=w0*P[a,k]+w1*P[b,k]+w2*P[c,k]; nor[i,j,k]=w0*N[a,k]+w1*N[b,k]+w2*N[c,k]
                    pos[i,j,3]=p
                cnt[i,j]+=1
def salda(V,tol=.02):
    """vertici doppi (cuciture uv, pezzi spezzati) -> indice del vertice unico"""
    q=np.round(V/tol).astype('i8'); _,i,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); return i,inv.ravel()
def normali(V,F):
    i,inv=salda(V); f=inv[F]; v=V[i]; nn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); a=np.stack([np.bincount(f.ravel(),np.repeat(nn[:,k],3),len(v)) for k in range(3)],1); return norm(a)[inv]
def mappa(V,F,U,n=2048,prof=None):
    N=normali(V,F); prof=np.zeros(len(V)) if prof is None else prof; pos=np.zeros((n,n,4)); nor=np.zeros((n,n,3)); cnt=np.zeros((n,n),'i4'); _raster(U.astype(float),V.astype(float),N,F.astype('i8'),n,pos,nor,cnt,prof.astype(float)); return pos[...,:3],norm(nor),cnt,N
if __name__=='__main__':
    z=np.load('abiti/maglione/mesh.npz'); k=z['O']<6; F=z['F'][k]; V=z['V']*1000.; t=time.time(); P,N,c,_=mappa(V,F,z['U'],1024); print('raster',time.time()-t,'coperti',(c>0).mean(),'strati',np.bincount(np.minimum(c.ravel(),6)))
    from PIL import Image; from scipy.ndimage import label
    m=c>0; lab,nl=label(m); print(nl)
    for i in range(1,nl+1):
        s=lab==i
        if s.sum()<300: continue
        ii,jj=np.nonzero(s); y=P[s][:,1]; print(i,s.sum(),'v',ii.min()/1024,ii.max()/1024,'u',jj.min()/1024,jj.max()/1024,'dy/dv',np.polyfit(ii/1024,y,1)[0].round(0),'xyz',P[s].min(0).round(0),P[s].max(0).round(0),'z medio normale',N[s][:,2].mean().round(2),'strati',np.bincount(c[s])[:5])
    Image.fromarray(np.vstack([np.uint8(np.clip(c,0,4)*60),np.uint8(np.where(m,(P[...,1]-800)/3,0).clip(0,255))])[::-1]).save('uvcap.png')
