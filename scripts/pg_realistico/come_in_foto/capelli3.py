# Capelli lunghi e mossi: guide pettinate sulla testa, simulate con gravita'/urti/volume, poi ~100k capelli veri con ciocche, onde, capelli che sfuggono e peluzzi d'attaccatura.
from base import *
import numba as nb
from scipy.interpolate import PchipInterpolator as PC
KS=56                                                                  # punti per guida
# ---------- campo di distanza (testa + spalle/vestiti)
def distanza(q_da,forma,h,pts,nrm,banda=26.,orlo=None):
    """distanza con segno su griglia regolare: grossolana ovunque, esatta vicino alla superficie"""
    from scipy.ndimage import zoom
    orlo=np.zeros(len(pts),bool) if orlo is None else orlo; tr=cKDTree(pts); lo=np.array(q_da,float); n=np.array(forma); hc=h*3; nc=((n-1)*h/hc).astype(int)+2; g=np.stack(np.meshgrid(*[lo[i]+hc*np.arange(nc[i]) for i in range(3)],indexing='ij'),-1).reshape(-1,3)
    d,i=tr.query(g,workers=-1); fc=np.where((((g-pts[i])*nrm[i]).sum(1)>=0)|orlo[i],d,-d).reshape(nc); ax=[np.arange(k)*h/hc for k in n]; f=map_coordinates(fc,np.stack(np.meshgrid(*ax,indexing='ij')),order=1,mode='nearest').astype('f4')
    v=np.abs(f)<banda; q=np.argwhere(v)*h+lo; d,i=tr.query(q,workers=-1); f[v]=np.where((((q-pts[i])*nrm[i]).sum(1)>=0)|orlo[i],d,-d); return f
class Campo:
    def __init__(s,pts,nrm,lo=(-270,-520,-230),hi=(270,205,230),h=5.,capsule=(),orlo=None):
        lo=np.array(lo,float); n=((np.array(hi)-lo)/h).astype(int)+1; s.o=lo; s.h=h; f=distanza(lo,n,h,pts,nrm,orlo=orlo)
        if len(capsule):
            g=np.stack(np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)],indexing='ij'),-1).astype('f4')
            for a,b,ra,rb in capsule: a=np.array(a,'f4'); b=np.array(b,'f4'); ab=b-a; t=np.clip(((g-a)@ab)/(ab@ab),0,1); f=np.minimum(f,np.linalg.norm(g-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t))
        s.f=G(f.astype('f4'),.6)
@nb.njit(cache=True,fastmath=True,inline='always')
def _camp(f,o,h,x,y,z):
    i=(x-o[0])/h; j=(y-o[1])/h; k=(z-o[2])/h; n0,n1,n2=f.shape
    i=min(max(i,0.),n0-1.001); j=min(max(j,0.),n1-1.001); k=min(max(k,0.),n2-1.001); a=int(i); b=int(j); c=int(k); u=i-a; v=j-b; w=k-c
    f000=f[a,b,c]; f001=f[a,b,c+1]; f010=f[a,b+1,c]; f011=f[a,b+1,c+1]; f100=f[a+1,b,c]; f101=f[a+1,b,c+1]; f110=f[a+1,b+1,c]; f111=f[a+1,b+1,c+1]
    c00=f000*(1-w)+f001*w; c01=f010*(1-w)+f011*w; c10=f100*(1-w)+f101*w; c11=f110*(1-w)+f111*w; c0=c00*(1-v)+c01*v; c1=c10*(1-v)+c11*v; val=c0*(1-u)+c1*u
    gx=(c1-c0); gy=((c01-c00)*(1-u)+(c11-c10)*u); gz=((f001-f000)*(1-v)+(f011-f010)*v)*(1-u)+((f101-f100)*(1-v)+(f111-f110)*v)*u; g=math.sqrt(gx*gx+gy*gy+gz*gz)+1e-9
    return val,gx/g,gy/g,gz/g
@nb.njit(cache=True,fastmath=True,inline='always')
def _ss(a,b,x):
    t=(x-a)/(b-a); t=0. if t<0 else (1. if t>1 else t); return t*t*(3-2*t)
# ---------- 1. pettinata: linee di flusso attorno alla testa (assi della testa: x sinistra, y su, z avanti)
@nb.njit(cache=True,parallel=True,fastmath=True)
def _pettina(f,o,h,ro,no,lato,Hs,ds,avanti,indi,riga,par,X):
    ng,K,_=X.shape; ytop,yor,alza=par
    for g in nb.prange(ng):
        px,py,pz=ro[g]; X[g,0,0]=px; X[g,0,1]=py; X[g,0,2]=pz; s=lato[g]; nx,ny,nz=no[g]; u=(py-yor)/(ytop-yor); az=math.degrees(math.atan2(abs(px),pz-10.))
        fr=1.-_ss(35.,95.,az); vr=_ss(4.,34.,abs(px-riga[g])); lift=alza*(.30+.55*_ss(.45,1.,u))*(1.+.30*fr)*(.45+.55*vr)
        dx=nx*lift+s*.8*_ss(.2,.8,u); dy=ny*lift-(1-_ss(.5,1.,u))*.8; dz=nz*lift-.55*fr*indi[g]; q=math.sqrt(dx*dx+dy*dy+dz*dz); dx/=q; dy/=q; dz/=q
        for i in range(1,K):
            sl=i*ds[g]; val,nx,ny,nz=_camp(f,o,h,px,py,pz); u=(py-yor)/(ytop-yor); az=math.degrees(math.atan2(abs(px),pz-10.)); fr=1.-_ss(40.,100.,az)
            A=1.10*_ss(.30,.95,u); D=1.-.62*_ss(.55,1.05,u); Bk=indi[g]*fr*_ss(-.1,.45,u)*1.05-avanti[g]*(1-_ss(-.75,-.1,u))
            cx=s*A; cy=-D; cz=-Bk; e=cx*nx+cy*ny+cz*nz; cx-=e*nx; cy-=e*ny; cz-=e*nz; q=math.sqrt(cx*cx+cy*cy+cz*cz)+1e-6; cx/=q; cy/=q; cz/=q
            Hh=Hs[g]*(.22+.78*_ss(0.,125.,ytop-py))*_ss(0.,46.,sl); k=(Hh-val)/13.; k=-.7 if k<-.7 else (1.1 if k>1.1 else k)
            w=1-_ss(-.30,.22,u)
            if k<0: k*=1-w
            if w>0: cx=cx*(1-w)+s*.06*w; cy=cy*(1-w)-w; cz=cz*(1-w)+avanti[g]*.22*w
            vx=cx+nx*k; vy=cy+ny*k; vz=cz+nz*k; al=.16+.20*_ss(0.,60.,sl); dx=dx*(1-al)+vx*al; dy=dy*(1-al)+vy*al; dz=dz*(1-al)+vz*al; q=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; dx/=q; dy/=q; dz/=q
            px+=dx*ds[g]; py+=dy*ds[g]; pz+=dz*ds[g]; X[g,i,0]=px; X[g,i,1]=py; X[g,i,2]=pz
# ---------- 2. simulazione: gravita', piega, urti con attrito, volume (densita' su griglia)
@nb.njit(cache=True,fastmath=True)
def _densita(X,o,hd,n,R,V):
    R[:]=0; ng,K,_=X.shape
    for g in range(ng):
        for i in range(2,K):
            a=int((X[g,i,0]-o[0])/hd-.5); b=int((X[g,i,1]-o[1])/hd-.5); c=int((X[g,i,2]-o[2])/hd-.5)
            if a<0 or b<0 or c<0 or a>=n[0]-1 or b>=n[1]-1 or c>=n[2]-1: continue
            u=(X[g,i,0]-o[0])/hd-.5-a; v=(X[g,i,1]-o[1])/hd-.5-b; w=(X[g,i,2]-o[2])/hd-.5-c
            for p in range(2):
                for q in range(2):
                    for r in range(2): R[a+p,b+q,c+r]+=(u if p else 1-u)*(v if q else 1-v)*(w if r else 1-w)
@nb.njit(cache=True,parallel=True,fastmath=True)
def _passo(X,X0,wst,ds,f,o,h,hm,R,hd,rho0,kd,grav,kb,attr,Y,cl,ysp):
    ng,K,_=X.shape; n0,n1,n2=R.shape
    for g in nb.prange(ng):
        L=ds[g]
        for i in range(1,K):
            for c in range(3): Y[g,i,c]=X[g,i,c]
            X[g,i,1]-=grav*(.35+.65*i/K); w=wst[g,i]
            if w>0:
                for c in range(3): X[g,i,c]+=(X0[g,i,c]-X[g,i,c])*w
            if cl[g]!=0:                                                # sopra la spalla: scivola davanti o dietro
                q=(1-_ss(ysp+10,ysp+75,X[g,i,1]))*_ss(ysp-150,ysp-60,X[g,i,1]); X[g,i,2]+=cl[g]*q*(1-_ss(30.,95.,cl[g]*(X[g,i,2]+25.))); e=abs(X[g,i,0])-(118. if cl[g]>0 else 128.)
                if e>0 and X[g,i,1]<ysp+30: X[g,i,0]-=(1. if X[g,i,0]>0 else -1.)*min(e*.06,.9)
        for i in range(2,K-1):                                          # piega: media dei vicini
            for c in range(3): X[g,i,c]+=(.5*(X[g,i-1,c]+X[g,i+1,c])-X[g,i,c])*kb
        for i in range(3,K):                                            # volume: via dalla densita' in eccesso
            a=int((X[g,i,0]-o[0])/hd-.5); b=int((X[g,i,1]-o[1])/hd-.5); c=int((X[g,i,2]-o[2])/hd-.5)
            if a<1 or b<1 or c<1 or a>=n0-2 or b>=n1-2 or c>=n2-2: continue
            r=R[a,b,c]
            if r>rho0:
                gx=R[a+1,b,c]-R[a-1,b,c]; gz=R[a,b,c+1]-R[a,b,c-1]; gy=.3*(R[a,b+1,c]-R[a,b-1,c]); q=math.sqrt(gx*gx+gy*gy+gz*gz)+1e-6; m=kd*min((r-rho0)/rho0,1.)/q; X[g,i,0]-=gx*m; X[g,i,1]-=gy*m; X[g,i,2]-=gz*m
        for it in range(3):
            for i in range(1,K):
                val,nx,ny,nz=_camp(f,o,h,X[g,i,0],X[g,i,1],X[g,i,2]); m=hm[g,i]-val
                if m>0:
                    m=min(m,4.); X[g,i,0]+=nx*m; X[g,i,1]+=ny*m; X[g,i,2]+=nz*m
                    if it==0:                                           # attrito: resta un po' dov'era
                        tx=Y[g,i,0]-X[g,i,0]; ty=Y[g,i,1]-X[g,i,1]; tz=Y[g,i,2]-X[g,i,2]; e=tx*nx+ty*ny+tz*nz; X[g,i,0]+=(tx-e*nx)*attr; X[g,i,1]+=(ty-e*ny)*attr; X[g,i,2]+=(tz-e*nz)*attr
            for i in range(1,K):
                dx=X[g,i,0]-X[g,i-1,0]; dy=X[g,i,1]-X[g,i-1,1]; dz=X[g,i,2]-X[g,i-1,2]; q=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; e=(L-q)/q
                if i==1 or it==2: X[g,i,0]+=dx*e; X[g,i,1]+=dy*e; X[g,i,2]+=dz*e
                else: X[g,i,0]+=dx*e*.6; X[g,i,1]+=dy*e*.6; X[g,i,2]+=dz*e*.6; X[g,i-1,0]-=dx*e*.4; X[g,i-1,1]-=dy*e*.4; X[g,i-1,2]-=dz*e*.4
def simula(X,ds,campo,hm,wst,n=260,rho0=12.,kd=1.,grav=1.6,kb=.25,attr=.35,hd=9.,cl=None,ysp=-105.):
    cl=np.zeros(len(X)) if cl is None else cl.astype('f8')
    X=X.copy(); X0=X.copy(); Y=X.copy(); o=campo.o.astype('f8'); nn=(np.array(campo.f.shape)*campo.h/hd).astype(int)+1; Rr=np.zeros(nn,'f4'); rho0=rho0*len(X)/1500.
    for k in range(n):
        if k%3==0: _densita(X,o,hd,nn,Rr,None); Rs=G(Rr,.8).astype('f4')
        _passo(X,X0,wst,ds,campo.f,o,campo.h,hm,Rs,hd,rho0,kd*(1-.7*k/n),grav,kb,attr,Y,cl,ysp)
    return X

def ripulisci(X,ds,campo,hm,da=12,sig=2.2,giri=2):
    """toglie le pieghette in fondo: media lungo la guida (sempre piu' forte verso la punta), fuori dal corpo, lunghezza giusta"""
    from scipy.ndimage import gaussian_filter1d as g1
    X=X.copy(); K=X.shape[1]; w=ss(da,da+16,np.arange(K))[None,:,None]
    for _ in range(giri):
        X=X*(1-w)+g1(X,sig,axis=1,mode='nearest')*w; d=np.diff(X,axis=1); d/=np.linalg.norm(d,axis=2,keepdims=True)+1e-9; X=np.concatenate([X[:,:1],X[:,:1]+np.cumsum(d*ds[:,None,None],1)],1); _fuori(X,campo.f,campo.o.astype('f8'),campo.h,hm)
    return X
@nb.njit(cache=True,parallel=True,fastmath=True)
def _fuori(X,f,o,h,hm):
    n,K,_=X.shape
    for g in nb.prange(n):
        for i in range(2,K):
            for it in range(3):
                val,nx,ny,nz=_camp(f,o,h,X[g,i,0],X[g,i,1],X[g,i,2]); m=hm[g,i]*.8-val
                if m>0: X[g,i,0]+=nx*m; X[g,i,1]+=ny*m; X[g,i,2]+=nz*m
