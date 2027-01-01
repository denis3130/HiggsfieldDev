# Anteprima velocissima dei capelli (senza Cycles): z-buffer sovracampionato, Kajiya-Kay, ombre da griglia di densita'. Serve solo a regolare la pettinatura.
import numpy as np, numba as nb, math
from PIL import Image
@nb.njit(cache=True,fastmath=True)
def _tri(Q,N,F,col,Lc,W,H,Z,I):
    for t in range(len(F)):
        a,b,c=F[t]; ax,ay,az=Q[a]; bx,by,bz=Q[b]; cx,cy,cz=Q[c]; A=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if abs(A)<1e-9: continue
        x0=max(int(min(ax,bx,cx)),0); x1=min(int(max(ax,bx,cx))+1,W-1); y0=max(int(min(ay,by,cy)),0); y1=min(int(max(ay,by,cy))+1,H-1)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                w1=((x-ax)*(cy-ay)-(cx-ax)*(y-ay))/A; w2=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/A; w0=1-w1-w2
                if w0<0 or w1<0 or w2<0: continue
                z=w0*az+w1*bz+w2*cz
                if z<Z[y,x]:
                    Z[y,x]=z
                    for k in range(3): I[y,x,k]=(w0*Lc[a]+w1*Lc[b]+w2*Lc[c])*(w0*col[a,k]+w1*col[b,k]+w2*col[c,k])
@nb.njit(cache=True,parallel=True,fastmath=True)
def _luce(P,T,g,o,h,L,V,forza,rad,out):
    """colore per punto: diffusa + due lobi speculari, attenuata dalla densita' verso la luce"""
    n,K,_=P.shape; nx,ny,nz=g.shape
    for s in nb.prange(n):
        for i in range(K):
            tau=0.
            for q in range(1,15):
                x=int((P[s,i,0]+L[0]*q*6.-o[0])/h); y=int((P[s,i,1]+L[1]*q*6.-o[1])/h); z=int((P[s,i,2]+L[2]*q*6.-o[2])/h)
                if 0<=x<nx and 0<=y<ny and 0<=z<nz: tau+=g[x,y,z]
            tl=T[s,i,0]*L[0]+T[s,i,1]*L[1]+T[s,i,2]*L[2]; vx,vy,vz=V[0]-P[s,i,0],V[1]-P[s,i,1],V[2]-P[s,i,2]; q=math.sqrt(vx*vx+vy*vy+vz*vz); vx/=q; vy/=q; vz/=q; tv=T[s,i,0]*vx+T[s,i,1]*vy+T[s,i,2]*vz; sl=math.sqrt(max(0,1-tl*tl)); sv=math.sqrt(max(0,1-tv*tv)); lv=L[0]*vx+L[1]*vy+L[2]*vz
            c=sl*sv-tl*tv; sp=max(0.,c)**60; sp2=max(0.,c)**14; tr=max(0.,-lv)**2*1.6; at=math.exp(-tau*forza)
            out[s,i,0]=at*(.10*sl+.55*sp+.16*sp2+.50*tr); out[s,i,1]=at*(.055*sl+.50*sp+.09*sp2+.23*tr); out[s,i,2]=at*(.030*sl+.46*sp+.05*sp2+.09*tr)
@nb.njit(cache=True,fastmath=True)
def _fili(Q,C,W,H,Z,I,A,al):
    n,K,_=Q.shape
    for s in range(n):
        for i in range(K-1):
            ax,ay,az=Q[s,i]; bx,by,bz=Q[s,i+1]; m=int(max(abs(bx-ax),abs(by-ay)))+1
            for j in range(m):
                u=j/m; x=int(ax+(bx-ax)*u); y=int(ay+(by-ay)*u)
                if 0<=x<W and 0<=y<H:
                    z=az+(bz-az)*u
                    if z<Z[y,x]:
                        Z[y,x]=z
                        for k in range(3): I[y,x,k]=(C[s,i,k]*(1-u)+C[s,i+1,k]*u)*al+I[y,x,k]*(1-al)
def densita(P,o,h,nn):
    g=np.zeros(nn,'f4'); q=((P.reshape(-1,3)-o)/h).astype(int); ok=((q>=0)&(q<np.array(nn))).all(1); np.add.at(g,tuple(q[ok].T),1); return g
def foto(P,T,cam,guarda,alt,W,H,out,extra=(),ss=2,luci=(((.55,.45,.70),1.),((-.45,.35,-.82),1.3)),sfondo=(.12,.13,.15),forza=None):
    """P capelli (n,K,3); T = [(co,facce quad,colore)]; camera prospettica che guarda 'guarda', 'alt' mm visibili in altezza"""
    w,h=W*ss,H*ss; cam,gu=np.asarray(cam,float),np.asarray(guarda,float); f=gu-cam; d=np.linalg.norm(f); f/=d; r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); k=h/alt
    def pro(X): q=X-cam; z=q@f; return np.stack([(q@r)*d/z*k+w/2,-(q@u)*d/z*k+h/2,z],-1)
    Z=np.full((h,w),1e9,'f8'); I=np.zeros((h,w,3),'f8')+np.array(sfondo); L=[(np.array(l,float)/np.linalg.norm(l),p) for l,p in luci]
    for co,F,col in T:
        F3=np.r_[F[:,:3],F[:,[0,2,3]]] if F.shape[1]==4 else F; n=np.zeros_like(co); fn=np.cross(co[F3[:,1]]-co[F3[:,0]],co[F3[:,2]]-co[F3[:,0]]); [np.add.at(n,F3[:,i],fn) for i in range(3)]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; sh=.18+.75*np.clip(n@L[0][0],0,1)+.3*np.clip(n@L[1][0],0,1); col=np.broadcast_to(np.asarray(col,float),co.shape) if np.ndim(col)==1 else col; _tri(pro(co),n,F3.astype('i8'),np.ascontiguousarray(col).astype('f8'),sh,w,h,Z,I)
    P=P.astype('f8'); tg=np.gradient(P,axis=1); tg/=np.linalg.norm(tg,axis=2,keepdims=True)+1e-9; o=P.reshape(-1,3).min(0)-5; hh=6.; nn=tuple(((P.reshape(-1,3).max(0)+5-o)/hh).astype(int)+1); g=densita(P,o,hh,nn); g/=np.percentile(g[g>0],80); C=np.zeros_like(P); 
    for l,p in L: c=np.zeros_like(P); _luce(P,tg,g,o,hh,l,cam,forza or .9,1.,c); C+=c*p
    C+=np.array([.016,.010,.007]); _fili(pro(P),C,w,h,Z,I,None,.62); I=I.reshape(H,ss,W,ss,3).mean((1,3)); I=np.clip(I*1.25,0,None); I=I/(1+.25*I); Image.fromarray((np.clip(I,0,1)**(1/2.2)*255).astype('u1')).save(out)
