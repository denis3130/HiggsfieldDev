# La parte alta dei capelli della figura intera: a quella distanza (1 mm = 1 pixel) i capelli singoli si fondono e la testa diventava un casco liscio.
# Qui la chioma e' fatta di ciocche vere di 3-5 mm che partono dal vertice e scendono nella frangia e sui lati: ognuna ha il suo rilievo, la sua lucentezza e punte divise.
import numpy as np
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates as mc, distance_transform_edt as edt
from scipy.interpolate import PchipInterpolator as PC
from lunghe import ss,riflesso,rumore1,rumore2
SOTTO=('capelli','strato','strato_b','ciocche','corona','ripiena','ripiena_b','ponte')
class Vista:
    """assi di chi guarda: X a destra nell'immagine, Y in alto, Z verso la camera"""
    def __init__(s,ang=6.): a=np.radians(ang); s.r=np.array([np.cos(a),0,-np.sin(a)]); s.d=np.array([np.sin(a),0,np.cos(a)])
    def di(s,P): P=np.asarray(P,float); return np.stack([P@s.r,P[...,1],P@s.d],-1)
    def da(s,Q): return Q[...,0:1]*s.r+Q[...,1:2]*np.array([0,1.,0])+Q[...,2:3]*s.d
def _raggi(g): R=np.asarray(g[2],float); return R[:,None]*np.ones(g[1].shape[1]) if R.ndim==1 else R
class Forma:
    """il guscio dei capelli visto di fronte: quanto sporge (Z) e dove finisce il contorno"""
    def __init__(s,L,testa,vi,cel=2.,x0=-150.,y0=-380.,nx=180,ny=275):
        s.c,s.x0,s.y0,s.nx,s.ny=cel,x0,y0,nx,ny; H=np.full((nx,ny),-1e4); S=H.copy(); ij=lambda Q:(((Q[:,0]-x0)/cel).astype(int),((Q[:,1]-y0)/cel).astype(int)); de=lambda i,j:(i>=0)&(i<nx)&(j>=0)&(j<ny)
        for g in L:
            if g[0] not in SOTTO and not (g[0]=='lunghe' and g[1].shape[1]>50): continue
            k=_raggi(g).ravel()>1e-3; Q=vi.di(g[1].reshape(-1,3)[k]); i,j=ij(Q); k=de(i,j); np.maximum.at(H,(i[k],j[k]),Q[k,2])
        Q=vi.di(testa); i,j=ij(Q); k=de(i,j); np.maximum.at(S,(i[k],j[k]),Q[k,2]); e=H>-9e3; f=S>-9e3; sf=lambda A,m,q:(lambda w:np.where(w>1e-3,G(np.where(m,A,0.),q)/np.maximum(w,1e-3),np.nan))(G(m.astype(float),q))
        xc=x0+cel*(np.arange(nx)+.5); ym=y0+cel*(np.arange(ny)+.5); pi=G((e&(H>np.where(f,S+1.5,4.))).astype(float),.8)>.5; il=np.full(ny,np.nan); ir=il.copy()
        for j in np.flatnonzero((ym<34)&(ym>y0+6)): a,b=xc[pi[:,j]&(xc<-8)],xc[pi[:,j]&(xc>22)]; il[j],ir[j]=(a.max() if len(a) else np.nan),(b.min() if len(b) else np.nan)
        k=np.isfinite(il)&np.isfinite(ir); s.yi=ym[k]; s.il,s.ir=G1(il[k],2.5,mode='nearest'),G1(ir[k],2.5,mode='nearest'); print('bordo interno a y 30,0,-44,-100,-160: sin',np.interp([30,0,-44,-100,-160],s.yi,s.il).round(),'des',np.interp([30,0,-44,-100,-160],s.yi,s.ir).round())
        h=sf(H,e,2.2); p=sf(S,f,2.2); z=np.fmax(h,p+6.); m=np.isfinite(z); vic=edt(~m,return_distances=False,return_indices=True); s.z=np.where(m,z,np.where(ym[None]<-44,np.where(m,z,0.)[tuple(vic)],-60.)); s.z=G(s.z,1.0); s.pelle=np.where(f,G(np.where(f,S,0.),.6)/np.maximum(G(f.astype(float),.6),1e-3),-1e4); pi=G(e.astype(float),1.2)>.5; pi[:,ym<-70]=pi[:,[np.argmin(np.abs(ym+70))]]; s.xl=np.array([x0+cel*(np.flatnonzero(pi[:,j])[0]) if pi[:,j].any() else np.nan for j in range(ny)]); s.xr=np.array([x0+cel*(np.flatnonzero(pi[:,j])[-1]+1) if pi[:,j].any() else np.nan for j in range(ny)]); s.ys=y0+cel*(np.arange(ny)+.5); k=np.isfinite(s.xl); s.xl,s.xr=[G1(np.interp(s.ys,s.ys[k],q[k]),2.) for q in (s.xl,s.xr)]; s.yt=np.array([y0+cel*(np.flatnonzero(pi[i])[-1]+1) if pi[i].any() else np.nan for i in range(nx)]); s.xs=x0+cel*(np.arange(nx)+.5); k=np.isfinite(s.yt); s.yt=G1(np.interp(s.xs,s.xs[k],s.yt[k]),2.)
        c0=np.array([8.,40.]); th=np.radians(np.arange(-24,205,2.)); q=np.concatenate([np.stack([s.xl,s.ys],-1),np.stack([s.xr,s.ys],-1),np.stack([s.xs,s.yt],-1)[(s.xs>s.xl.max()-8)&(s.xs<s.xr.min()+8)|(s.yt>105)]]); v=q-c0; t=np.arctan2(v[:,1],v[:,0]); t=np.where(t<-np.pi/2,t+2*np.pi,t); r=np.hypot(v[:,0],v[:,1]); rr=np.array([np.percentile(r[np.abs(t-b)<np.radians(2.2)],80) if (np.abs(t-b)<np.radians(2.2)).sum()>1 else np.nan for b in th]); k=np.isfinite(rr); rr=np.interp(th,th[k],rr[k]); rs=G1(np.maximum(rr,G1(rr,5.)-.3),4.5,mode='nearest'); xd=float(np.interp(np.radians(-5),th,c0[0]+rs*np.cos(th))); giu_=(xd+.035*(c0[1]-31.)-c0[0])/(np.cos(th)-.035*np.sin(th)); rs=np.where(th<np.radians(4),rs+(np.maximum(rs,giu_)-rs)*ss(np.radians(4),np.radians(-9),th),rs); s.th,s.rr,s.c0=th,rs,c0; p=np.stack([c0[0]+rs*np.cos(th),c0[1]+rs*np.sin(th)],-1); print('contorno: buchi chiusi mm',np.percentile(rs-rr,[2,50,98]).round(1)); k=(th>np.radians(28))&(th<np.radians(152)); o=np.argsort(p[k,0]); s.xs,s.yt=p[k,0][o],p[k,1][o]; k=th>np.radians(95); o=np.argsort(p[k,1]); s.ysl,s.xl=p[k,1][o],p[k,0][o]; k=th<np.radians(85); o=np.argsort(p[k,1]); s.ysr,s.xr=p[k,1][o],p[k,0][o]
    def Z(s,x,y): return mc(s.z,[(np.asarray(x)-s.x0)/s.c-.5,(np.asarray(y)-s.y0)/s.c-.5],order=1,mode='nearest')
    def davanti_pelle(s,x,y,z,di=1.): i=((np.asarray(x)-s.x0)/s.c).astype(int).clip(0,s.nx-1); j=((np.asarray(y)-s.y0)/s.c).astype(int).clip(0,s.ny-1); q=s.pelle[i,j]; return (q>-9e3)&(z>q+di)
    def sin(s,y): return np.interp(y,s.ysl,s.xl)
    def des(s,y): return np.interp(y,s.ysr,s.xr)
    def cima(s,x): return np.interp(x,s.xs,s.yt)
    def mosso(s,v,k):
        """il contorno di una testa vera non e' una curva perfetta: gobbe di mezzo millimetro, diverse in cima (0), a sinistra (1) e a destra (2)"""
        if not hasattr(s,'_m'): n=np.random.default_rng(23).standard_normal((3,420)); a,b=G1(n,2.,axis=1),G1(n[:,::-1],7.,axis=1); s._m=.45*a/a.std()+.55*b/b.std()
        return np.interp(v,np.linspace(-210,210,420),s._m[k])
def _massa(fo,x,y):
    """macchie larghe e morbide di luce (2 cm di traverso, 5 in lungo), uguali per tutte le ciocche che ci passano: danno volume al posto delle righe"""
    if not hasattr(fo,'_n'): n=G(np.random.default_rng(41).standard_normal((170,300)),(4.5,11.)); fo._n=n/n.std()
    return mc(fo._n,[(np.asarray(x)+170.)/2.,(np.asarray(y)+400.)/2.],order=1,mode='nearest')
# Bordo interno dei lati, verso il viso: le ciocche lunghe cadono dritte; quelle corte incorniciano il viso e finiscono a punta sulla mascella, come nella foto
DRITTO={-1:{96:-46.,60:-48.,38:-47.5,8:-46.,-22:-44.,-44:-42.5,-100:-41.,-165:-42.5,-250:-45.5,-345:-48.5},1:{96:58.,60:61.,38:60.5,8:58.5,-22:55.5,-44:53.,-100:48.,-165:49.,-250:65.,-345:95.}}
FUORI={-1:{-100:-108.,-165:-105.,-250:-104.,-345:-103.},1:{-100:114.,-165:122.,-250:142.,-345:176.}}
CORNICE={-1:{96:-44.,60:-45.,38:-43.5,8:-41.,-14:-38.5,-34:-36.,-60:-34.,-95:-33.},1:{96:55.,60:58.,38:57.,8:54.,-14:51.,-34:48.,-60:44.5,-95:42.}}
def _curva(d): y=np.array(sorted(d),float); x=np.array([d[int(q)] for q in y]); f=PC(y,x); return lambda v:f(np.clip(v,y[0],y[-1]))
def fasce(*b,base=-.30):
    """a che altezza i capelli prendono luce: (centro, ampiezza, forza) in mm; i fili la spezzano, non e' mai un anello netto"""
    return lambda y: base+sum(f*np.exp(-.5*((y-c)/a)**2) for c,a,f in b)
def _ciocche(fo,vi,C,w,rg,peli=110,alto=3.,rilievo=1.2,lucido=0.,contrasto=.8,punta=.30,divise=3,sfila=.22,onda=1.1,raggio=.046,K=None,fine=.62,filo=1.15,accavalla=0.,luce=None,nervo=.30,stringe=.22,vivo=0.,tratto=1.,lungo=(19.,52.),masse=0.,scala=.10):
    """C (n,K,2): asse di ogni ciocca visto di fronte; w (n,K): mezza larghezza. Ogni ciocca e' un mazzo di fili sottili (1-3 mm): la luce cambia da filo a filo e si spezza lungo il capello. Se cambia solo da ciocca a ciocca sembrano cordoncini di plastica; se resta uguale per piu' di 5 mm lungo il capello (misurato sul ritratto) e' una parrucca lucida. tratto: quanto un filo e' tutto chiaro o tutto scuro; lungo: ogni quanti mm il riflesso si spezza; stringe: quanto le punte si chiudono a ciuffo (poco = punte sfilate, non denti di pettine); vivo: contorno irregolare"""
    n,K,_=C.shape; S=np.linspace(0,1,K)[None]; P=[]; RR=[]; LU=[]; TI=[]; npe=(np.asarray(peli)*np.ones(n)*rg.uniform(.8,1.2,n)).astype(int); gl=rg.normal(0,1,n); su=rg.uniform(0,1,n)*accavalla
    for a in range(n):
        m=max(npe[a],3); q=np.clip(rg.normal(0,.5,m),-1.15,1.15); ce=np.sort(rg.uniform(-.85,.85,divise)); k=np.abs(q[:,None]-ce[None]).argmin(1); st=ss(fine,1.,S); q_=q[:,None]*(1-st)+(ce[k][:,None]+(q-ce[k])[:,None]*stringe)*st; la=w[a][None]*(1-(1-punta)*ss(fine-.15,1.,S)); fa=rg.uniform(0,6.28,(divise,2)); t=C[a]; L_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(t,axis=0),axis=1))][None]
        x=t[None,:,0]+q_*la+onda*np.sin(L_/21.+fa[0,0])*ss(0,.3,S)*.6+onda*.55*np.sin(L_/9.5+fa[k,1][:,None])*ss(.2,.9,S)*.5+rg.normal(0,.22,m)[:,None]; y=np.repeat(t[None,:,1],m,0)
        lim=fo.cima(x)-.3-.5*rg.random((m,1))+vivo*(.62*fo.mosso(x,0)-1.5*rg.random((m,1))**2); y=np.where((y>100)&(y>lim),lim,y); y=np.where(y>96,y+(lim-y)*(1-ss(0.,.05,S)),y); lib=10.*ss(-95.,-150.,y); x=np.where(y>-150,np.clip(x,bordo(fo,-1,y)+.3-lib+vivo*(.6*fo.mosso(y,1)+1.6*rg.random((m,1))**2),bordo(fo,1,y)-.3+lib-vivo*(.6*fo.mosso(y,2)+1.6*rg.random((m,1))**2)),x)
        f=1-sfila*rg.beta(.9,1.9,m)-scala*rg.random(divise)[k]; z=fo.Z(x,y); g_=ss(55,5,y); z=G1(z,2.2,axis=1,mode='nearest')*(1-g_)+np.maximum(G1(z,9.,axis=1,mode='nearest'),G1(z,2.2,axis=1,mode='nearest')-3.5)*g_; z=G1(z,2.,axis=1,mode='nearest')+alto+su[a]*ss(0,.25,S)+rilievo*(1-q_**2)+rg.normal(0,.35,m)[:,None]+.9*np.sin(L_/26.+fa[1%divise,0])*ss(.1,.5,S); t_=np.linspace(1,0,7)[:-1][None]; x,y,z=[np.concatenate([u,v],1) for u,v in ((x[:,:1]+(13.-x[:,:1])*.22*t_,x),(y[:,:1]-6.*t_**2,y),(z[:,:1]-30.*t_,z))]; P.append(np.stack([x,y,z],-1)); RR.append(np.concatenate([np.full((m,6),raggio),raggio*np.clip((f[:,None]-S)*12,0,1)],1)*rg.uniform(.85,1.15,(m,1)))
        tr=q*max(float(w[a].mean()),.8)+rg.uniform(0,3000); f1=rumore1(tr,filo,rg); f2=rumore1(tr*1.37+911.,filo*2.5,rg); A_=np.repeat(tr[:,None],K,1); Yy=y[:,6:]
        lu=nervo*gl[a]+tratto*(.26*rg.normal(0,1,divise)[k]+.56*f1+.38*f2+.22*rg.standard_normal(m))[:,None]+.62*rumore2(A_,L_+17.*f2[:,None],filo*1.15,lungo[0],rg)+.30*rumore2(A_,np.repeat(L_,m,0),filo*3.,lungo[1],rg)-.20*q_**2
        lu=lucido+contrasto*lu+masse*_massa(fo,x[:,6:],Yy)+(luce(Yy+8.*f1[:,None]+9.*f2[:,None]+10.*gl[a]) if luce is not None else 0.); lu=np.where(lu>.55,.55+(lu-.55)*.45,lu); LU.append(np.concatenate([np.repeat(lu[:,:1],6,1),lu],1)); TI.append(np.clip(.5+.10*gl[a]+.14*f1+.16*rg.normal(0,1,m),0,1))
    R=np.concatenate(RR); R=np.where(R<2e-3,0,R); return vi.da(np.concatenate(P)).astype('f4'),R.astype('f4'),np.concatenate(TI).astype('f4'),riflesso(np.concatenate(LU))
def _lungo(y0,y1,K,p=1.35): s=np.linspace(0,1,K)[None]; return y0[:,None]+(y1-y0)[:,None]*s**p
def frangia(fo,vi,occhi,rg,n=36,strato=0,K=60,top=(-22.,42.),giu=(-58.,70.),sopra=3.,finestra=(-4.,26.,.62),mosso=.42,vario=.42,corta=.22,**k):
    """ciocche dal vertice alle sopracciglia: il primo strato arriva alle punte, il secondo (piu' corto e scuro) chiude sotto"""
    lw=rg.lognormal(0,vario,n); u=(np.cumsum(lw)-.5*lw)/lw.sum()*2-1; u=np.clip(u+rg.normal(0,mosso*.5/n*2,n),-1.02,1.02); m=lambda a,b,t:(a+b)/2+(b-a)/2*t; xt=m(*top,u); xb=m(*giu,u)+rg.normal(0,1.5,n); (ax,ay),(bx,by)=occhi; occ=ay+(by-ay)*(xb-ax)/(bx-ax); corte=rg.random(n)<corta; yb=occ+sopra+5.*np.abs(u)**2+rg.normal(0,2.4,n)+2.6*rumore1(xb,17.,rg)+np.where(corte,rg.uniform(6,16,n),0)+(13.+rg.normal(0,4,n) if strato else 0); yt=fo.cima(xt)-rg.uniform(0,.8,n)-1.5*strato
    y=_lungo(yt,yb,K); s=(yt[:,None]-y)/(yt-yb)[:,None]; x=xt[:,None]+(xb-xt)[:,None]*(1-(1-s)**1.9)+rg.normal(0,1.5,n)[:,None]*np.sin(np.pi*s)+rg.normal(0,2.2,n)[:,None]*s**3; pas=np.abs(np.gradient(np.sort(xt)))[:,None]*(1-s)**2+(giu[1]-giu[0])/n*(1-(1-s)**2); w=pas*.62*(lw/lw.mean())[:,None]; den=1-(1-finestra[2])*np.exp(-((xb-(finestra[0]+finestra[1])/2)/((finestra[1]-finestra[0])/2))**4)
    return _ciocche(fo,vi,np.stack([x,y],-1),w,rg,peli=np.asarray(k.pop('peli',100))*den*np.clip(lw/lw.mean(),.35,2.2),**k)
def lato(fo,vi,s,rg,n=23,K=124,strato=0,giu=None,scalate=.22,corte=None,**k):
    """s=-1 sinistra dell'immagine, +1 destra. v=0 accanto al viso, v=1 sul contorno. Dalla cima alle punte in un pezzo solo: se cambiano sotto la mascella si vede la giuntura. corte=(da,a): le ciocche che incorniciano il viso"""
    giu=giu or {-1:(-252.,-336.),1:(-234.,-322.)}[s]; de=_curva(CORNICE[s] if corte else DRITTO[s]); alt=_curva({**{170:float((fo.sin if s<0 else fo.des)(112.)),-62:float((fo.sin if s<0 else fo.des)(-62.))},**FUORI[s]}); b=lambda y:np.where(np.asarray(y)>-62,(fo.sin(y)+1.6) if s<0 else (fo.des(y)-1.6),alt(y))
    v=np.clip((np.arange(n)+.5)/n+rg.normal(0,.30/n,n),0,1)*(.34 if corte else 1.); lw=rg.lognormal(0,.34,n); x0=-20. if s<0 else 40.; yb=112.; xs=x0+(float(b(yb))-x0)*v; ys=np.minimum(fo.cima(xs),fo.cima(x0))-rg.uniform(0,.8,n)-1.5*strato; ys=np.where(v>.97,np.minimum(ys,fo.cima(xs)),ys)
    yf=giu[0]+(giu[1]-giu[0])*np.clip(.25+.5*rg.random(n)+rg.normal(0,.16,n),0,1); yf=np.where(rg.random(n)<scalate,rg.uniform(-200,-70,n),yf) if not corte else corte[0]+(corte[1]-corte[0])*np.clip(.1+.8*v/.34+rg.normal(0,.16,n),0,1); C=[]; W=[]
    for a in range(n):
        y=_lungo(ys[a:a+1],yf[a:a+1],K,1.25)[0]; va=np.clip(v[a]+((.030+.040*ss(-60,-230,y))*rumore1(y+a*977.,95.,rg) if not corte else 0),0,1); xk=de(y)+(b(y)-de(y))*va; h=ss(96,ys[a],y) if ys[a]>97 else 0.; x=G1(xk*(1-h)+h*(xs[a]+(float(de(96.)+(b(96.)-de(96.))*v[a])-xs[a])*np.clip((ys[a]-y)/max(ys[a]-96.,1),0,1)),2.5,mode='nearest'); C.append(np.stack([x,y],-1)); la=np.abs(b(y)-de(y))/(23. if corte else n); W.append(np.minimum(la,4.2)*.80*lw[a]*(.5+.5*ss(0,.25,np.linspace(0,1,K))))
    return _ciocche(fo,vi,np.stack(C),np.stack(W),rg,**k)
def fili(fo,vi,occhi,rg,n=34,K=26):
    """pochi capelli singoli che prendono luce: seguono la caduta degli altri, senno' sembrano capelli bianchi o graffi"""
    x=rg.uniform(-66,84,n); y=rg.uniform(64,138,n); y=np.minimum(y,fo.cima(x)-4); l=rg.uniform(24,62,n); s=np.linspace(0,1,K)[None]; de=np.clip((x-10)/70,-1,1)*.50+rg.normal(0,.07,n); cu=rg.normal(0,.06,n); Y=y[:,None]-l[:,None]*s; X=x[:,None]+l[:,None]*(de[:,None]*s*(1-.35*s)+cu[:,None]*(s**2-s)); Z=G1(fo.Z(X,Y),2.,axis=1,mode='nearest')+5.6+rg.uniform(.3,1.6,n)[:,None]*np.sin(np.pi*np.clip(s*1.1,0,1)); return vi.da(np.stack([X,Y,Z],-1)).astype('f4'),(rg.uniform(.045,.075,n)[:,None]*np.minimum(1,np.minimum(s*7,(1-s)*5)+.05)).astype('f4'),rg.random(n).astype('f4'),riflesso(.75+.35*rg.standard_normal((n,1))*np.ones(K))
def guance(fo,vi,rg,n=11,mazzetti=3,K=40):
    """qualche capello solo e due o tre ciocchette sottili che cadono sulle guance: senza, il viso e' infilato tra due tende dritte (parrucca)"""
    P=[]; Q=[]; L=[]; S=np.linspace(0,1,K)
    for s in (-1,1):
        de=_curva(CORNICE[s]); voci=[(1,rg.uniform(.055,.10)) for _ in range(n)]+[(int(rg.integers(5,10)),rg.uniform(.05,.07)) for _ in range(mazzetti)]
        for j,(k,r) in enumerate(voci):
            y0=rg.uniform(44,84); y1=rg.uniform(-88,-22) if k>1 or rg.random()<.6 else rg.uniform(-10,20); y=y0+(y1-y0)*S; dentro=rg.uniform(2.,6.5) if k>1 else rg.gamma(2.,2.2)+.8; pa=rg.uniform(.45,.85); cu=np.where(S<pa,ss(0,pa,S),1-.55*((S-pa)/(1-pa))**1.5*rg.uniform(.2,1.2)); base=de(y)+s*rg.uniform(1.,3.5)*(1-S); onda=rg.uniform(.2,.8)*np.sin(y/rg.uniform(9,17)+rg.uniform(0,6.28))*S
            for i in range(k):
                x=base-s*dentro*cu+onda+(rg.normal(0,.75) if k>1 else 0)*(1-.72*S); fin=1-(.28*rg.random() if k>1 else 0); z=G1(fo.Z(x,y),3.,mode='nearest')+rg.uniform(.2,1.6); P.append(np.stack([x,y,z],-1)); Q.append(r*np.minimum(1,np.clip((fin-S)*5,0,1)+.0)*np.minimum(1,S*12+.2)); L.append(np.full(K,-.1+.4*rg.standard_normal())+.35*rumore1(y+j*77.,7.,rg))
    return vi.da(np.stack(P)).astype('f4'),np.where(np.stack(Q)<2e-3,0,np.stack(Q)).astype('f4'),rg.random(len(P)).astype('f4'),riflesso(np.stack(L))
def scappati(fo,vi,rg,n=150,K=26,grosso=(.05,.095),via_libera=.16):
    """capelli fuori posto sul contorno: quasi tutti fanno un arco basso che si stacca di uno o due millimetri e ci ritorna, pochi scappano davvero. Dritti e a raggiera sembravano aghi"""
    xl=np.linspace(-10,150,400); con=np.concatenate([np.stack([fo.sin(xl),xl],-1)[xl<118],np.stack([fo.xs,fo.yt],-1)[(fo.xs>fo.sin(118))&(fo.xs<fo.des(118))],np.stack([fo.des(xl),xl],-1)[xl<118][::-1]]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(con,axis=0),axis=1))]; lt=l[-1]; su=lambda v:np.stack([np.interp(v,l,con[:,i]) for i in (0,1)],-1)
    S=np.linspace(0,1,K)[None]; lu=np.minimum(rg.gamma(2.6,9.,n)+9,75); l0=rg.random(n)*lt; via=np.where(su(l0)[:,0]<9,-1.,1.); v=l0[:,None]+via[:,None]*lu[:,None]*S; fuori=np.maximum(np.maximum(-v,v-lt),0); v=np.clip(v,0,lt); p=su(v); ta=su(np.clip(v+2.5,0,lt))-su(np.clip(v-2.5,0,lt)); ta/=np.maximum(np.linalg.norm(ta,axis=-1,keepdims=True),1e-6); no=np.stack([-ta[...,1],ta[...,0]],-1); no*=np.sign(((p-np.array([8.,50.]))*no).sum(-1,keepdims=True))
    liberi=rg.random(n)<via_libera; alz=np.where(liberi,lu*np.tan(np.radians(rg.uniform(4,19,n))),0.); ar=rg.gamma(1.7,.85,n)+.25; d=-rg.uniform(.6,2.6,n)[:,None]*(1-S)**2+np.where(liberi[:,None],alz[:,None]*S**rg.uniform(1.1,1.9,n)[:,None]*(1-.35*S**2),ar[:,None]*np.sin(np.pi*S**rg.uniform(.7,1.25,n)[:,None])-.4*S)+.05*lu[:,None]**.7*np.sin(6.28*S*rg.uniform(.5,1.5,n)[:,None]+rg.uniform(0,6.28,n)[:,None])*S
    X=p+no*d[...,None]; X[...,1]-=fuori; Z=fo.Z(su(l0)[:,0],su(l0)[:,1])[:,None]+rg.normal(2,5,n)[:,None]+rg.normal(0,.12,n)[:,None]*lu[:,None]*S; r=np.where(rg.random(n)<.28,rg.uniform(1.25,1.9,n),1.)*rg.uniform(*grosso,n); return vi.da(np.concatenate([X,Z[...,None]],-1)).astype('f4'),(r[:,None]*np.minimum(1,(1-S)*2.2+.08)).astype('f4'),rg.random(n).astype('f4'),riflesso(.1+.45*rg.standard_normal((n,1))+.5*rumore2(np.arange(n)[:,None]*np.ones(K)*7.,lu[:,None]*S,1.,7.,rg))
BORDI={-1:((20.,-95.4),(0.,-98.2),(-20.,-101.3),(-40.,-104.6),(-62.,-108.4),(-90.,-112.),(-118.,-114.8),(-134.,-116.2)),1:((20.,116.8),(0.,117.2),(-20.,118.2),(-40.,119.5),(-62.,121.2),(-90.,124.),(-118.,127.),(-134.,128.))}
def bordo(fo,s,y):
    """il contorno della chioma: sopra quello misurato, sotto una caduta dritta che si allarga piano fino alla spalla (prima faceva un gomito)"""
    f=fo.sin if s<0 else fo.des; q=np.array(BORDI[s])[::-1]; k=ss(28.,8.,y); return f(np.maximum(y,0.))*(1-k)+PC(q[:,0],q[:,1],extrapolate=True)(np.clip(y,-134,20))*k
def orlo(fo,vi,s,rg,n=420,K=40,fuori=1.1,dentro=0.,alto=(-60,122),lucido=.35,prof=(2,26),vario=.5,fine=(-118.,26.),spesso=(.045,.075)):
    """dalla parte del sole: capelli sottili che seguono il contorno, un po' dentro e un po' fuori. Il sole da dietro li accende e fanno il bordo caldo, rotto, che in una foto c'e' sempre. fine: dove finiscono (quota piu' bassa, quanto sono sparpagliate le punte): tutte alla stessa quota facevano una striscia tagliata netta"""
    y0=rg.uniform(*alto,n); yf=fine[0]+fine[1]*rg.random(n)**1.3; l=np.minimum(rg.uniform(28,120,n),np.maximum(y0-yf,6.)); S=np.linspace(0,1,K)[None]; y=y0[:,None]-l[:,None]*S; m=rg.normal(0,1,24)[(rg.random(n)*24).astype(int)]; d=-1.2+fuori*rg.gamma(1.3,.9,n)+.5*m-dentro*rg.random(n)
    b=bordo(fo,s,y); x=b+s*(d[:,None]*(.35+.65*np.sin(np.pi*np.clip(S*rg.uniform(.7,1.1,n)[:,None],0,1)))-.6)+.5*np.sin(y/rg.uniform(7,15,n)[:,None]+rg.uniform(0,6,n)[:,None]); z=G1(fo.Z(b-s*6.,y),4.,axis=1,mode='nearest')-rg.uniform(*prof,n)[:,None]
    return vi.da(np.stack([x,y,z],-1)).astype('f4'),(rg.uniform(*spesso,n)[:,None]*np.minimum(1,np.minimum(S*9,(1-S)*5)+.06)).astype('f4'),rg.random(n).astype('f4'),riflesso(lucido+vario*rg.standard_normal((n,1))*np.ones(K))
def spegni(L,vi,fo,taglio=86.,sfuma=8.,x=(-52.,64.),seme=3,fondo=5.,stretto=2.,centro=(8.,40.),collo=-88.):
    """i capelli di prima restano sotto come fondo scuro. La vecchia frangia finisce piu' in alto, cosi' tra le punte nuove si intravede la fronte; e davanti alla pelle non passano mai il bordo interno delle ciocche nuove (capello per capello: con un taglio a quota fissa restava uno scalino nero accanto all'occhio)"""
    rg=np.random.default_rng(seme); out=[]; cs,cd=_curva(CORNICE[-1]),_curva(CORNICE[1]); ds,dd=_curva(DRITTO[-1]),_curva(DRITTO[1])
    for g in L:
        if g[0] not in SOTTO+('lunghe','volanti'): out.append(g); continue
        R=_raggi(g).copy(); Q=vi.di(g[1]); y=Q[...,1]; n=len(R); j=rg.normal(0,1.3,n)[:,None]; gi=ss(-40,-75,y); xl,xr=cs(y)*(1-gi)+ds(y)*gi-1.+j,cd(y)*(1-gi)+dd(y)*gi+1.+j; yc=taglio+rg.normal(0,sfuma,n)[:,None]; yb=collo+rg.normal(0,6,n)[:,None]
        dentro=(Q[...,0]>xl)&(Q[...,0]<xr)&(y<yc); R=np.where(dentro&((y<yb)|fo.davanti_pelle(Q[...,0],y,Q[...,2])),0,R)
        q=g[4] if len(g)>4 and np.ndim(g[4])==2 else None
        if g[0] in SOTTO: giu_=ss(55,95,y)[...,None]; v=Q[...,:2]-np.array(centro); r=np.linalg.norm(v,axis=-1,keepdims=True); Q=np.concatenate([np.array(centro)+v*(1-stretto*giu_/np.maximum(r,1)),Q[...,2:3]-fondo*giu_],-1)
        out.append((g[0],vi.da(Q).astype('f4'),R.astype('f4'),g[3],*([q] if q is not None else [])))
    return out
def parte_alta(L,testa,occhi,ang=6.,seme=71,**o):
    """L: gruppi di capelli; testa: vertici della pelle; occhi: ((x,y),(x,y)) delle pupille visti di fronte. Torna (gruppi di prima, spenti sotto; gruppi nuovi con lucentezza)"""
    vi=Vista(ang); fo=Forma(L,testa,vi); rg=np.random.default_rng(seme); q=lambda n,z:(n,*z); al_=fasce((97.,16.,.66),(66.,10.,.20),base=-.28); la_=fasce((100.,22.,.46),(34.,20.,.60),(-20.,16.,.25),(-92.,26.,.38),(-205.,34.,.30),base=-.42)
    com=dict(vivo=1.,tratto=.25,lungo=(6.,18.),nervo=.14,masse=.25); f={**com,**dict(peli=64,alto=3.4,lucido=-.02,contrasto=.42,sfila=.30,punta=.80,divise=5,stringe=.55,scala=.20,sopra=-8.5,finestra=(-6.,28.,.64),luce=al_),**o.get('frangia',{})}; l={**com,**dict(peli=150,alto=3.0,lucido=-.10,contrasto=.40,sfila=.40,punta=.74,stringe=.38,fine=.60,divise=5,accavalla=2.4,luce=la_,onda=.8),**o.get('lato',{})}
    N=[q('cima',frangia(fo,vi,occhi,rg,strato=1,n=30,**{**f,'alto':f['alto']-1.9,'lucido':f['lucido']-.7})),q('cima',frangia(fo,vi,occhi,rg,**f))]
    fi={**{k:v for k,v in f.items() if k!='sopra'},**dict(peli=6,alto=f['alto']+.9,rilievo=.4,sfila=.26,punta=1.,divise=2,stringe=.8,scala=.30,lucido=f['lucido']+.15),**o.get('fini',{})}; N+=[q('cima',frangia(fo,vi,occhi,rg,n=fi.pop('n',96),mosso=1.1,vario=.3,corta=.45,sopra=fi.pop('sopra_',-5.),**fi))]
    for s in (-1,1):
        co={**l,**dict(peli=70,alto=l['alto']+1.6,sfila=.42,punta=.16,fine=.45,divise=3,accavalla=1.2),**o.get('cornice',{})}; n_=('lato_sx','lato_dx')[s>0]
        N+=[q(n_,lato(fo,vi,s,rg,n=17,strato=1,**{**l,'alto':l['alto']-1.9,'lucido':l['lucido']-.55})),q(n_,lato(fo,vi,s,rg,**l)),q(n_,lato(fo,vi,s,rg,n=co.pop('n',9),corte=co.pop('corte',(-22.,-78.)),**co))]
    N+=[q('fili',fili(fo,vi,occhi,rg,n=o.get('fili',34))),q('scappati',scappati(fo,vi,rg,n=o.get('scappati',380))),q('fili',guance(fo,vi,np.random.default_rng(o.get('seme_guance',12)),**o.get('guance',{}))),q('orlo',orlo(fo,vi,-1,rg,**{**dict(n=190,fuori=.9,dentro=5.5,lucido=-.45,vario=1.35,fine=(-118.,120.)),**o.get('orlo',{})})),q('lato_dx',orlo(fo,vi,1,rg,**{**dict(n=1700,fuori=.45,dentro=11.,alto=(-30,118),lucido=-.5,prof=(-3,14)),**o.get('orlo_dx',{})})),q('lato_sx',orlo(fo,vi,-1,rg,**{**dict(n=2100,fuori=.3,dentro=13.,alto=(-45,90),lucido=-.5,prof=(-3,14),fine=(-131.,20.)),**o.get('orlo_sx',{})}))]; print('parte alta: ciocche nuove, capelli',sum(len(z[1]) for z in N)); return spegni(L,vi,fo,**o.get('sotto',{})),N,fo,vi
