# Stoffa che cade: XPBD a passi piccoli (metri, kg, secondi), scritto per numba. Lunghezze a riposo dal cartamodello (uv), piega isometrica,
# gambe a profilo ellittico su due ossa, stivali come campo di distanza, suolo, attrito e contatto della stoffa con se stessa.
import numpy as np, numba as nb, math, time
def struttura(F,C,scala):
    """F facce, C uv per angolo -> lati (i,j), lunghezze dal cartamodello, pieghe (4 vertici), pesi K, area delle due facce"""
    P=np.concatenate([C*scala,np.zeros(C.shape[:2]+(1,))],2)[...,:2]; m=len(F); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); l=np.concatenate([np.linalg.norm(P[:,1]-P[:,0],axis=1),np.linalg.norm(P[:,2]-P[:,1],axis=1),np.linalg.norm(P[:,0]-P[:,2],axis=1)]); o=np.concatenate([F[:,2],F[:,0],F[:,1]]); fa=np.tile(np.arange(m),3); s=np.sort(e,1); u,inv=np.unique(s,axis=0,return_inverse=True); inv=inv.ravel(); L=np.bincount(inv,l)/np.bincount(inv)
    r=np.argsort(inv,kind='stable'); iv=inv[r]; k=np.flatnonzero(iv[1:]==iv[:-1]); a,b=r[k],r[k+1]; lati=np.concatenate([np.linalg.norm(P[:,[1,2,0]]-P[:,[0,1,2]],axis=2)]); A=np.abs((P[:,1,0]-P[:,0,0])*(P[:,2,1]-P[:,0,1])-(P[:,2,0]-P[:,0,0])*(P[:,1,1]-P[:,0,1]))/2
    x0,x1=u[iv[k]].T; e0=L[iv[k]]
    def lung(p,q): z=np.sort(np.stack([p,q],1),1); return L[_cerca(u,z)]
    def _cerca(u,z): n=int(u.max())+1; return np.searchsorted(u[:,0].astype('i8')*n+u[:,1],z[:,0].astype('i8')*n+z[:,1])
    x2,x3=o[a],o[b]; e1,e2,e3,e4=lung(x0,x2),lung(x0,x3),lung(x1,x2),lung(x1,x3)
    def cot(a_,b_,c_): co=(a_*a_+b_*b_-c_*c_)/(2*a_*b_); co=np.clip(co,-.99,.99); return co/np.sqrt(1-co*co)                      # angolo tra i lati a_ e b_, opposto a c_
    c1,c2,c3,c4=cot(e0,e1,e3),cot(e0,e2,e4),cot(e0,e3,e1),cot(e0,e4,e2); K=np.stack([c3+c4,c1+c2,-c1-c3,-c2-c4],1); return u.astype('i4'),L,np.stack([x0,x1,x2,x3],1).astype('i4'),K,A[fa[a]]+A[fa[b]],A
@nb.njit(cache=True,fastmath=True)
def lati(X,W,E,L,al,ord_):
    for q in range(len(ord_)):
        i=ord_[q]; a,b=E[i,0],E[i,1]; w=W[a]+W[b]
        if w==0: continue
        dx,dy,dz=X[a,0]-X[b,0],X[a,1]-X[b,1],X[a,2]-X[b,2]; d=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; c=d-L[i]; s=-c/(w+al)/d; dx*=s; dy*=s; dz*=s
        X[a,0]+=W[a]*dx; X[a,1]+=W[a]*dy; X[a,2]+=W[a]*dz; X[b,0]-=W[b]*dx; X[b,1]-=W[b]*dy; X[b,2]-=W[b]*dz
@nb.njit(cache=True,fastmath=True)
def pieghe(X,W,Q,K,al,ord_):
    for q in range(len(ord_)):
        i=ord_[q]; vx=vy=vz=0.; s=0.
        for j in range(4): v=Q[i,j]; k=K[i,j]; vx+=k*X[v,0]; vy+=k*X[v,1]; vz+=k*X[v,2]; s+=W[v]*k*k
        if s==0: continue
        t=-1./(s+al[i])
        for j in range(4): v=Q[i,j]; f=W[v]*K[i,j]*t; X[v,0]+=f*vx; X[v,1]+=f*vy; X[v,2]+=f*vz
@nb.njit(cache=True,fastmath=True)
def _tab(y,T,c):
    n=len(T)
    if y>=T[0,0]: return T[0,c]
    if y<=T[n-1,0]: return T[n-1,c]
    i=0
    while T[i+1,0]>y: i+=1
    t=(T[i,0]-y)/(T[i,0]-T[i+1,0]); return T[i,c]*(1-t)+T[i+1,c]*t
@nb.njit(cache=True,fastmath=True,parallel=True)
def corpo(X,X0,W,T,h0,k0,h,k,R,Rs,cx,BC,BM,Bc,GL,suolo,mu,BG,Bo,Bs,BR,Bt,vb,aria):
    """T: tabella y,rx,rz (riposo, metri); per ogni gamba l: h0,k0 a riposo, h,k in posa, R coscia e Rs stinco. X0: posizione a inizio passo (attrito). BG griglia di distanza dello stivale"""
    n=len(X)
    for i in nb.prange(n):
        if W[i]==0: continue
        px,py,pz=X[i,0]-Bc[1,0],X[i,1]-Bc[1,1],X[i,2]-Bc[1,2]; qx=BM[0,0]*px+BM[1,0]*py+BM[2,0]*pz; qy=BM[0,1]*px+BM[1,1]*py+BM[2,1]*pz+Bc[0,1]; qz=BM[0,2]*px+BM[1,2]*py+BM[2,2]*pz; ny_,na_=BC.shape      # bacino: raggio dalla stoffa ferma, per quota (5 mm da -.60 in giu') e angolo
        gy=(-.60-qy)/.005
        if 0<=gy<ny_-1.001:
            r=math.sqrt(qx*qx+qz*qz)+1e-9; ga=(math.atan2(qx,qz)+math.pi)/(2*math.pi)*na_; a0=int(ga)%na_; a1=(a0+1)%na_; fa=ga-math.floor(ga); y0=int(gy); fy=gy-y0; m=(BC[y0,a0]*(1-fa)+BC[y0,a1]*fa)*(1-fy)+(BC[y0+1,a0]*(1-fa)+BC[y0+1,a1]*fa)*fy
            if r<m: f=(m-r)/r; dx,dz=qx*f,qz*f; ox,oy,oz=BM[0,0]*dx+BM[0,2]*dz,BM[1,0]*dx+BM[1,2]*dz,BM[2,0]*dx+BM[2,2]*dz; X[i,0]+=ox; X[i,1]+=oy; X[i,2]+=oz; _attrito(X,X0,i,m-r,mu,vb[0,0]*.5+vb[1,0]*.5,ox,oy,oz)
        for l in range(2):
            for o in range(2):                                                                             # coscia, stinco
                c0=h0[l] if o==0 else k0[l]; c1=h[l] if o==0 else k[l]; M=R[l] if o==0 else Rs[l]; px,py,pz=X[i,0]-c1[0],X[i,1]-c1[1],X[i,2]-c1[2]; qx=M[0,0]*px+M[1,0]*py+M[2,0]*pz+c0[0]; qy=M[0,1]*px+M[1,1]*py+M[2,1]*pz+c0[1]; qz=M[0,2]*px+M[1,2]*py+M[2,2]*pz+c0[2]
                if o==0 and (qy<k0[l,1]-.018 or qy>-.690): continue
                if o==1 and (qy>k0[l,1]+.018 or qy<-1.478): continue
                rx=_tab(qy,T,1)+aria; rz=_tab(qy,T,2)+aria; ex=qx-_tab(qy,cx[l],1); ez=qz-_tab(qy,T,3); r=math.sqrt((ex/rx)**2+(ez/rz)**2)
                if r<1.:
                    if r<1e-3: r=1e-3; ex=0.; ez=rz*1e-3
                    f=1./r-1.; dx,dz=ex*f,ez*f; X[i,0]+=M[0,0]*dx+M[0,2]*dz; X[i,1]+=M[1,0]*dx+M[1,2]*dz; X[i,2]+=M[2,0]*dx+M[2,2]*dz; _attrito(X,X0,i,math.sqrt(dx*dx+dz*dz),mu,vb[l,o],M[0,0]*dx+M[0,2]*dz,M[1,0]*dx+M[1,2]*dz,M[2,0]*dx+M[2,2]*dz)
            # ginocchio e gluteo: sfere
            for s in range(2):
                sx,sy,sz,sr=GL[l,s,0],GL[l,s,1],GL[l,s,2],GL[l,s,3]+aria; dx,dy,dz=X[i,0]-sx,X[i,1]-sy,X[i,2]-sz; d=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9
                if d<sr: f=(sr-d)/d; dx*=f; dy*=f; dz*=f; X[i,0]+=dx; X[i,1]+=dy; X[i,2]+=dz; _attrito(X,X0,i,sr-d,mu,vb[l,1-s] if s==0 else vb[l,0],dx,dy,dz)
            # stivale: distanza su griglia nel riferimento dello stivale fermo
            M=BR[l]; px,py,pz=X[i,0]-Bt[l,0],X[i,1]-Bt[l,1],X[i,2]-Bt[l,2]; g0=(M[0,0]*px+M[1,0]*py+M[2,0]*pz-Bo[l,0])/Bs; g1=(M[0,1]*px+M[1,1]*py+M[2,1]*pz-Bo[l,1])/Bs; g2=(M[0,2]*px+M[1,2]*py+M[2,2]*pz-Bo[l,2])/Bs; na,nb_,nc=BG.shape[1:]
            if 1<=g0<na-3 and 1<=g1<nb_-3 and 1<=g2<nc-3:
                a,b,c=int(g0),int(g1),int(g2); u,v,w=g0-a,g1-b,g2-c; G=BG[l]
                d=((G[a,b,c]*(1-u)+G[a+1,b,c]*u)*(1-v)+(G[a,b+1,c]*(1-u)+G[a+1,b+1,c]*u)*v)*(1-w)+((G[a,b,c+1]*(1-u)+G[a+1,b,c+1]*u)*(1-v)+(G[a,b+1,c+1]*(1-u)+G[a+1,b+1,c+1]*u)*v)*w
                if d<aria:
                    nx=G[a+1,b,c]-G[a-1,b,c]+G[a+2,b+1,c+1]-G[a,b+1,c+1]; ny=G[a,b+1,c]-G[a,b-1,c]+G[a+1,b+2,c+1]-G[a+1,b,c+1]; nz=G[a,b,c+1]-G[a,b,c-1]+G[a+1,b+1,c+2]-G[a+1,b+1,c]; m=math.sqrt(nx*nx+ny*ny+nz*nz)+1e-9; f=min(aria-d,.006)/m; nx*=f; ny*=f; nz*=f; dx,dy,dz=M[0,0]*nx+M[0,1]*ny+M[0,2]*nz,M[1,0]*nx+M[1,1]*ny+M[1,2]*nz,M[2,0]*nx+M[2,1]*ny+M[2,2]*nz; X[i,0]+=dx; X[i,1]+=dy; X[i,2]+=dz; _attrito(X,X0,i,aria-d,mu,vb[l,2],dx,dy,dz)
        if X[i,1]<suolo+aria: d=suolo+aria-X[i,1]; X[i,1]=suolo+aria; _attrito(X,X0,i,d,mu,vb[0,3],0.,d,0.)
@nb.njit(cache=True,fastmath=True)
def _attrito(X,X0,i,d,mu,vb,nx,ny,nz):
    m=math.sqrt(nx*nx+ny*ny+nz*nz)+1e-12; nx/=m; ny/=m; nz/=m; tx,ty,tz=X[i,0]-X0[i,0]-vb[0],X[i,1]-X0[i,1]-vb[1],X[i,2]-X0[i,2]-vb[2]; s=tx*nx+ty*ny+tz*nz; tx-=s*nx; ty-=s*ny; tz-=s*nz; t=math.sqrt(tx*tx+ty*ty+tz*tz)+1e-12; k=min(1.,mu*(d+2e-5)/t); X[i,0]-=k*tx; X[i,1]-=k*ty; X[i,2]-=k*tz
@nb.njit(cache=True)
def vicini(X,r,vie,vin,maxc):
    """coppie di vertici piu' vicine di r che non sono vicine sulla stoffa (vie/vin: vicinato a due anelli)"""
    n=len(X); mn=np.array([X[:,0].min(),X[:,1].min(),X[:,2].min()]); G=np.floor((X-mn)/r).astype(np.int64); d0=G[:,0].max()+3; d1=G[:,1].max()+3; H=(G[:,0]+1)+d0*((G[:,1]+1)+d1*(G[:,2]+1)); o=np.argsort(H); hs=H[o]; out=np.empty((maxc,2),np.int32); c=0
    for q in range(n):
        i=o[q]; h=hs[q]
        for dz in (-1,0,1):
            for dy in (-1,0,1):
                b=h+d0*(dy+d1*dz)-1; s=np.searchsorted(hs,b)
                while s<n and hs[s]<=b+2:
                    j=o[s]; s+=1
                    if j<=i: continue
                    dx=(X[i,0]-X[j,0])**2+(X[i,1]-X[j,1])**2+(X[i,2]-X[j,2])**2
                    if dx<r*r:
                        ok=True
                        for z in range(vie[i],vie[i+1]):
                            if vin[z]==j: ok=False; break
                        if ok and c<maxc: out[c,0]=i; out[c,1]=j; c+=1
    return out[:c]
@nb.njit(cache=True,fastmath=True)
def respingi(X,X0,W,PA,sp,mu):
    for q in range(len(PA)):
        a,b=PA[q,0],PA[q,1]; w=W[a]+W[b]
        if w==0: continue
        dx,dy,dz=X[a,0]-X[b,0],X[a,1]-X[b,1],X[a,2]-X[b,2]; d=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9
        if d<sp:
            s=(sp-d)/w/d*.6; X[a,0]+=W[a]*s*dx; X[a,1]+=W[a]*s*dy; X[a,2]+=W[a]*s*dz; X[b,0]-=W[b]*s*dx; X[b,1]-=W[b]*s*dy; X[b,2]-=W[b]*s*dz
            for k in range(3): t=((X[a,k]-X0[a,k])-(X[b,k]-X0[b,k]))*mu*.5; X[a,k]-=t; X[b,k]+=t
def anelli(n,E):
    import scipy.sparse as sp; A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); B=((A+A@A)>0).tocsr(); return B.indptr.astype('i8'),B.indices.astype('i4')

@nb.njit(cache=True,fastmath=True)
def tiranti(X,W,E,L,ord_):
    """come lati, ma solo se la stoffa e' piu' lunga del cartamodello"""
    for q in range(len(ord_)):
        i=ord_[q]; a,b=E[i,0],E[i,1]; w=W[a]+W[b]
        if w==0: continue
        dx,dy,dz=X[a,0]-X[b,0],X[a,1]-X[b,1],X[a,2]-X[b,2]; d2=dx*dx+dy*dy+dz*dz
        if d2<=L[i]*L[i]: continue
        d=math.sqrt(d2); s=-(d-L[i])/w/d; dx*=s; dy*=s; dz*=s
        X[a,0]+=W[a]*dx; X[a,1]+=W[a]*dy; X[a,2]+=W[a]*dz; X[b,0]-=W[b]*dx; X[b,1]-=W[b]*dy; X[b,2]-=W[b]*dz
def lunghi(F,D,scala,raggio=.0065,passi_v=(.03,.075,.18,.42),passi_u=(.03,.075)):
    """tiranti lungo i due versi del cartamodello, dentro ogni pannello (isola uv): coppie e lunghezza massima (m)"""
    from scipy.spatial import cKDTree; import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc
    uv=D.reshape(-1,2); q=np.round(uv/2e-5).astype('i8'); _,iv=np.unique(q,axis=0,return_inverse=True); iv=iv.ravel().reshape(-1,3); m=iv.max()+1; g=sp.coo_matrix((np.ones(2*len(iv)),(np.r_[iv[:,0],iv[:,1]],np.r_[iv[:,1],iv[:,2]])),shape=(m,m)); _,l=cc(g,directed=False); u1,ix=np.unique(iv.ravel(),return_index=True); P=uv[ix]*scala; ve=F.ravel()[ix]; is_=l[u1]; o=[];r=[]
    for k in np.unique(is_):
        j=np.flatnonzero(is_==k)
        if len(j)<200: continue
        t=cKDTree(P[j])
        for ps,di in ((passi_v,(0,1.)),(passi_u,(1.,0))):
            for h in ps:
                d,z=t.query(P[j]+np.array(di)*h,distance_upper_bound=.006); ok=np.isfinite(d); a,b=j[ok],j[z[ok]]; de=np.ones(len(a),bool)
                for f in np.linspace(.08,.92,max(5,int(h/.012))): de&=t.query(P[a]*(1-f)+P[b]*f,distance_upper_bound=raggio)[0]<raggio          # il tirante deve restare dentro il pannello (niente curve della tasca o del cavallo)
                a,b=a[de],b[de]; o.append(np.stack([ve[a],ve[b]],1)); r.append(np.linalg.norm(P[a]-P[b],axis=1))
    o=np.concatenate(o); r=np.concatenate(r); k=o[:,0]!=o[:,1]; return o[k].astype('i4'),r[k]
