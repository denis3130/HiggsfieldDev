# disegno dei triangoli nello spazio del foglio (uv): per ogni puntino dice quale triangolo e dove
import numpy as np, numba as nb
@nb.njit(cache=True)
def trova(uv,I,W,H):
    T=np.full((H,W),-1,np.int32); B=np.zeros((H,W,2),np.float32); D=np.full((H,W),1e9,np.float32)
    for t in range(len(I)):
        a=uv[I[t,0]]; b=uv[I[t,1]]; c=uv[I[t,2]]; ax,ay=a[0]*W-.5,a[1]*H-.5; bx,by=b[0]*W-.5,b[1]*H-.5; cx,cy=c[0]*W-.5,c[1]*H-.5
        d=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if abs(d)<1e-12: continue
        x0=max(int(np.floor(min(ax,bx,cx)))-1,0); x1=min(int(np.ceil(max(ax,bx,cx)))+1,W-1); y0=max(int(np.floor(min(ay,by,cy)))-1,0); y1=min(int(np.ceil(max(ay,by,cy)))+1,H-1)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((x-ax)*(cy-ay)-(cx-ax)*(y-ay))/d; v=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/d; w=1-u-v; m=min(u,v,w)
                if m>=-1e-6:
                    if D[y,x]>0: T[y,x]=t; B[y,x,0]=u; B[y,x,1]=v; D[y,x]=0
                elif D[y,x]>0:   # bordo: il triangolo piu' vicino, entro un puntino
                    uu=min(max(u,0),1); vv=min(max(v,0),1); s=uu+vv
                    if s>1: uu/=s; vv/=s
                    px=ax+(bx-ax)*uu+(cx-ax)*vv-x; py=ay+(by-ay)*uu+(cy-ay)*vv-y; q=px*px+py*py
                    if q<1.6 and q<D[y,x]: T[y,x]=t; B[y,x,0]=uu; B[y,x,1]=vv; D[y,x]=q+1e-6
    return T,B
@nb.njit(parallel=True,cache=True)
def prendi(T,B,I,A):   # valore A (per punto) interpolato in ogni puntino
    H,W=T.shape; C=A.shape[1]; o=np.zeros((H,W,C),np.float32)
    for y in nb.prange(H):
        for x in range(W):
            t=T[y,x]
            if t<0: continue
            u=B[y,x,0]; v=B[y,x,1]; w=1-u-v
            for c in range(C): o[y,x,c]=A[I[t,0],c]*w+A[I[t,1],c]*u+A[I[t,2],c]*v
    return o
@nb.njit(cache=True)
def allarga(T,O,giri):   # riempie il vuoto attorno alle isole copiando il vicino
    H,W=T.shape; ok=T>=0
    for g in range(giri):
        n=ok.copy(); P=O.copy() if g==0 else O
        for y in range(H):
            for x in range(W):
                if ok[y,x]: continue
                k=0; s=np.zeros(O.shape[2],np.float32)
                for dy in (-1,0,1):
                    for dx in (-1,0,1):
                        yy=y+dy; xx=x+dx
                        if 0<=yy<H and 0<=xx<W and ok[yy,xx]:
                            k+=1
                            for c in range(O.shape[2]): s[c]+=O[yy,xx,c]
                if k:
                    n[y,x]=True
                    for c in range(O.shape[2]): O[y,x,c]=s[c]/k
        ok=n
    return ok
