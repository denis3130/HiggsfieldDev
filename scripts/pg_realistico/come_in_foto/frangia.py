# Capelli neri lisci e lunghi con la frangia a ciocche. Usa guide, simulazione e ciocche di chioma/ciocche, con la riga in mezzo e una zona a parte per la frangia.
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
import chioma as CH, ciocche as CI; from ciocche import *; from ciocche import _urti,_verso; from capelli3 import _camp,_ss
import pickle,hashlib
RIGA_=PC([-60,-10,30,60,90],[3.,3.,3.,3.,3.]); CH.RIGA=CI.RIGA=RIGA=RIGA_
APICE=22.; CORONA=(4.,-4.)                                  # il vertice (rosa) dietro la cima: da qui i capelli scendono a raggiera, come nella foto, senza riga
def bordo_frangia(c,apice=APICE,largh=54.,z1=86.):
    """distanza (mm, + fuori) dal bordo del triangolo della frangia: dal vertice della testa alle due tempie"""
    ax=np.abs(c[...,0]-3.); z=c[...,2]; t=np.clip((z-apice)/(z1-apice),0,1); L=4+(largh-4)*t**.86; return np.maximum(ax-L,np.maximum(apice-z,0))+400*(c[...,1]<55)
def zona(c): return ss(5.,-5.,bordo_frangia(c))
@nb.njit(cache=True,parallel=True,fastmath=True)
def _liscia(f,o,h,ro,no,rx,rz,Hs,ds,avanti,ytop,X):
    """pettinata liscia a raggiera dal vertice (rx,rz = direzione orizzontale di ogni guida), poi giu' diritti; volume uguale anche in cima"""
    ng,K,_=X.shape; yor=22.
    for g in nb.prange(ng):
        px,py,pz=ro[g]; X[g,0]=ro[g]; nx,ny,nz=no[g]; u=(py-yor)/(ytop-yor); dx=nx*.55+rx[g]*.7*_ss(.2,.8,u); dy=ny*.55-(1-_ss(.5,1.,u))*.8; dz=nz*.55+rz[g]*.7*_ss(.2,.8,u); q=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; dx/=q; dy/=q; dz/=q
        for i in range(1,K):
            sl=i*ds[g]; val,nx,ny,nz=_camp(f,o,h,px,py,pz); u=(py-yor)/(ytop-yor); az=math.degrees(math.atan2(abs(px),pz-10.)); w=1-_ss(-.30,.35,u)
            A=1.05*_ss(.25,.95,u); D=1.-.60*_ss(.60,1.05,u); cx=rx[g]*A; cy=-D; cz=rz[g]*A+avanti[g]*(1-_ss(.1,.8,u)); e=cx*nx+cy*ny+cz*nz; cx-=e*nx; cy-=e*ny; cz-=e*nz; q=math.sqrt(cx*cx+cy*cy+cz*cz)+1e-6; cx/=q; cy/=q; cz/=q
            Hh=Hs[g]*(.84+.16*_ss(0.,70.,ytop-py))*_ss(0.,40.,sl); k=(Hh-val)/13.; k=-.7 if k<-.7 else (1.1 if k>1.1 else k)
            if k<0: k*=1-w
            if w>0: cx=cx*(1-w); cy=cy*(1-w)-w; cz=cz*(1-w)+avanti[g]*.15*w
            vx=cx+nx*k; vy=cy+ny*k; vz=cz+nz*k; al=.16+.16*_ss(0.,60.,sl); dx=dx*(1-al)+vx*al; dy=dy*(1-al)+vy*al; dz=dz*(1-al)+vz*al; q=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; dx/=q; dy/=q; dz/=q
            px+=dx*ds[g]; py+=dy*ds[g]; pz+=dz*ds[g]; X[g,i,0]=px; X[g,i,1]=py; X[g,i,2]=pz
def tendina(pl):
    """1 per le radici davanti e alle tempie, che scendono come una tenda ai lati del viso; 0 per quelle dietro (assi della testa)"""
    az=np.degrees(np.arctan2(np.abs(pl[:,0]),pl[:,2]-10)); b=bordo_frangia(pl); return np.maximum(ss(88,62,az)*ss(125,100,pl[:,1]),ss(46,16,b)*(pl[:,1]>55))
def guide_lisce(T,campo,mg='',seme=11,n=1700,lung=460.,Hmax=17.,av=(.05,.30),dav=90.,n_sim=240,strette=.55):
    """guide della chioma liscia (senza la frangia): pettinate, poi simulate con peso, urti e volume"""
    h=hashlib.md5(repr((mg,seme,n,lung,Hmax,av,dav,n_sim,strette,float(np.abs(T.P[:9409]).sum().round(1)),VERS)).encode()).hexdigest()[:10]; fi=f'{QUI}/guidel_{h}.pkl'
    if os.path.exists(fi): D=pickle.load(open(fi,'rb'))
    else:
        rg=np.random.default_rng(seme); w=1-zona(T.can); p,no,ca=radici(T,n*3,rg,w); keep=[]; tr=cKDTree(ca); tab=np.zeros(len(ca),bool); r0=math.sqrt(62000/n/3.14)*.80
        for i in range(len(ca)):
            if not tab[i]: keep.append(i); tab[tr.query_ball_point(ca[i],r0)]=True
        k=np.array(keep)[:n]; p,no,ca=p[k],no[k],ca[k]; ng=len(k); alto=(N0[:11248,1]>-20)&(np.abs(N0[:11248,0])<300); R_,t_=rigido(N0[:11248][alto],T.P[:11248][alto]); pl,nl=(p-t_)@R_,no@R_
        lato=np.where(pl[:,0]-RIGA(np.clip(pl[:,2],-60,90))+rg.normal(0,1.,ng)>0,1.,-1.); ytop=pl[:,1].max(); u=np.clip((pl[:,1]-22)/(ytop-22),-1,1); az=np.degrees(np.arctan2(np.abs(pl[:,0]),pl[:,2]-10)); H=(6.5+(Hmax-6.5)*ss(-.35,1.,u))*rg.uniform(.80,1.12,ng); L=lung*(1-.05*rg.random(ng))-(ytop-pl[:,1])*.55; ds=L/(KS-1)
        lo=np.array([-150,-420,-190.]); hh=5.; nn=(np.array([300,620,360])/hh).astype(int)+1; f=G(distanza(lo,nn,hh,(T.co[::5]-t_)@R_,T.nn[::5]@R_,orlo=orlo(T)[::5]),.6).astype('f4'); X=np.zeros((ng,KS,3)); ra_=np.stack([pl[:,0]-CORONA[0],pl[:,2]-CORONA[1]],1)+rg.normal(0,3.,(ng,2)); ra_/=np.linalg.norm(ra_,axis=1,keepdims=True)+1e-9; ra_[:,1]=np.where(ra_[:,1]>0,ra_[:,1]*.70,ra_[:,1]); _liscia(f,lo,hh,pl,nl,ra_[:,0].copy(),ra_[:,1].copy(),H,ds,rg.uniform(*av,ng),ytop,X)
        te=tendina(pl); j=np.flatnonzero(te>0); b=np.clip(bordo_frangia(pl[j]),0,60); sg=np.where(pl[j,0]>3,1.,-1.); v=np.stack([sg*np.maximum(58+.55*b-np.abs(pl[j,0]-3),2.),np.maximum(84-.75*b-pl[j,2],8.)],1); v/=np.linalg.norm(v,axis=1,keepdims=True)+1e-9; Kf=260; Y=np.zeros((len(j),Kf,3)); Ht=8.+5.5*rg.random(len(j)); _scende(f,lo,hh,pl[j],nl[j],v,Ht,Ht*.55,1.6,Y,None)
        for a,i in enumerate(j): s_=np.minimum(np.arange(KS)*ds[i]/1.6,Kf-1.001); b=s_.astype(int); q=Y[a,b]*(1-(s_-b))[:,None]+Y[a,b+1]*(s_-b)[:,None]; X[i]=X[i]*(1-te[i])+q*te[i]
        X0=X@R_.T+t_; s=ds[:,None]*np.arange(KS); wst=.30*(1-ss(70,200,s))+.004; wst=np.maximum(wst,te[:,None]*.10*(1-ss(150,260,s))); wst[:,:3]=.9; hm=.8+(H[:,None]*.70-.8)*ss(0,55,s)*(1-.50*ss(190,330,s)); cl=np.where(az+rg.normal(0,6,ng)<dav,1.,-1.)
        X1=simula(X0,ds,campo,hm.astype('f8'),wst,n=n_sim,cl=cl,kd=.6); X1=ripulisci(X1,ds,campo,hm.astype('f8')); X1=sostituisci(X1,pl,lato,cl); D=dict(X0=X0,X=X1,cl=cl,ds=ds,L=L,lato=lato,ca=ca,pl=pl,u=u,az=az,H=H,R=R_,t=t_); pickle.dump(D,open(fi,'wb'))
    R_,t_=D['R'],D['t']; D['inv']=lambda q:(q-t_)@R_; return D
VERS=12
def svasa(P,D,campo,quanto=.40,stringe=.0,seme=4,fianchi=.085):
    """davanti: la chioma si stringe attorno al collo, poi verso il petto si apre e si appoggia davanti alle spalle"""
    q=(P-D['t'])@D['R']; y=q[...,1]; av=ss(-10,20,q[:,int(P.shape[1]*.5),2])[:,None]; k=-stringe*ss(-30,-88,y)+(stringe+quanto*(1+.25*N3(q[:,int(P.shape[1]*.6)],45,9)[:,None]))*ss(-118,-250,y); q[...,0]*=1+k*av; q[...,0]*=1+fianchi*ss(80,15,y)*ss(-190,-110,y); A=(q@D['R'].T+D['t']).astype('f4'); _urti(A,campo.f,campo.o.astype('f8'),campo.h,np.full(len(A),1.6,'f4'),2); return A
def piegati(P,D,limite=150.):
    """capelli che si ripiegano su se stessi appoggiandosi alla spalla: si tolgono (angolo tra tratti di ~4 cm, sotto la mandibola)"""
    y=((P-D['t'])@D['R'])[...,1]; Q=P[:,::5]; d=norm(np.diff(Q,axis=1)); g=np.degrees(np.arccos(np.clip((d[:,1:]*d[:,:-1]).sum(2),-1,1))); return ((g*(y[:,::5][:,1:-1]<-40)).sum(1)>limite)|(d[:,-1,1]>.35)
@nb.njit(cache=True,parallel=True,fastmath=True)
def _scende(f,o,h,ro,no,dl,Ht,Hf,ds,X,Nm):
    """frangia: dalla radice in avanti sopra la testa, poi giu' davanti alla fronte; sotto le sopracciglia cade libera"""
    ng,K,_=X.shape
    for g in nb.prange(ng):
        px,py,pz=ro[g]; X[g,0]=ro[g]; dx=no[g,0]*.7+dl[g,0]*.8; dy=no[g,1]*.7; dz=no[g,2]*.7+dl[g,1]*.8; q=math.sqrt(dx*dx+dy*dy+dz*dz); dx/=q; dy/=q; dz/=q
        for i in range(1,K):
            s=i*ds; val,nx,ny,nz=_camp(f,o,h,px,py,pz); su=_ss(.22,.80,ny); lib=1-_ss(58.,74.,py)
            cx=dl[g,0]*(.25+.75*su); cy=-1.; cz=dl[g,1]*(.25+.75*su); e=(cx*nx+cy*ny+cz*nz)*(1-lib); cx-=e*nx; cy-=e*ny; cz-=e*nz; q=math.sqrt(cx*cx+cy*cy+cz*cz)+1e-9; cx/=q; cy/=q; cz/=q
            H=(Hf[g]*(1-su)+Ht[g]*su)*_ss(0.,34.,s); k=(H-val)/13.; k=min(max(k,-.5*(1-lib)),1.1)
            vx=cx+nx*k; vy=cy+ny*k; vz=cz+nz*k; al=.17+.10*_ss(0.,40.,s); dx=dx*(1-al)+vx*al; dy=dy*(1-al)+vy*al; dz=dz*(1-al)+vz*al; q=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; dx/=q; dy/=q; dz/=q
            px+=dx*ds; py+=dy*ds; pz+=dz*ds; X[g,i,0]=px; X[g,i,1]=py; X[g,i,2]=pz
def fine_frangia(x,cen=48.,lati=10.):
    """altezza (y della testa) a cui finisce la frangia: sulle sopracciglia in mezzo, piu' lunga verso le tempie"""
    a=np.abs(x-1.); return cen-lati*ss(26,50,a)-52*ss(44,64,a)**1.3
PUNTE_=TL.frangia__PUNTE_      # (x al livello delle sopracciglia, quanto e' folta, quanto scende in piu') lette dalla foto
def rada(x):
    """quanti capelli restano: fitta ai lati, rada in mezzo dove si vede la fronte"""
    return .30+.70*np.maximum(ss(-11,-24,x),ss(27,38,x))
def frangia(T,campo,D,n=7200,seme=31,grana=1.,nc=46,ng=640,cen=51.,lati=10.,stretta=1.):
    """-> P (n,K,3) mondo, raggi, tinta"""
    rg=np.random.default_rng(seme); R_,t_=D['R'],D['t']; w=zona(T.can)*ss(.35,.75,T.cap); lo=np.array([-150,-420,-190.]); h=4.; nn=(np.array([300,620,360])/h).astype(int)+1; f=G(distanza(lo,nn,h,(T.co[::3]-t_)@R_,T.nn[::3]@R_,orlo=orlo(T)[::3]),.6).astype('f4')
    def cammino(m,rg):
        p,no,ca,_=T.semina(w,m,rg); pl=(p-t_)@R_; nl=no@R_; return pl,nl,ca
    pl,nl,ca=cammino(ng,rg); ap=np.array([3.,-22.]); v=np.stack([pl[:,0]-ap[0],pl[:,2]-ap[1]],1); v[:,0]*=.72; v/=np.linalg.norm(v,axis=1,keepdims=True)+1e-9; u=np.clip((90-pl[:,2])/100,0,1); Ht=4.5+7.*u+rg.normal(0,.6,ng); Hf=4.5+5.*u+rg.normal(0,.7,ng); K=150; X=np.zeros((ng,K,3)); _scende(f,lo,h,pl,nl,v,Ht,Hf,1.6,X,None)
    # capelli singoli: dalle guide vicine, tagliati alla linea della frangia
    chiesti=n; n=int(n*1.9); p2,n2,c2=cammino(n,rg); d,ii=cKDTree(np.c_[pl[:,0],pl[:,1],pl[:,2]]).query(p2,4,workers=-1); W=1/(d+1.2)**2; W/=W.sum(1,keepdims=True); Q=p2[:,None]+np.einsum('nm,nmkc->nkc',W,X[ii]-X[ii][:,:,:1])
    from scipy.ndimage import gaussian_filter1d as g1
    xf=np.array([np.interp(-55.,-q[40:,1],q[40:,0]) for q in Q])                                          # dove arriva all'altezza delle sopracciglia
    k=rg.random(n)<rada(xf); p2,Q,xf=p2[k],Q[k],xf[k]; n=len(xf); print('frangia',n,'di',chiesti)
    c=np.sort(rg.uniform(-66,66,nc)); c=c+rg.normal(0,.5,nc); pro=np.c_[xf*1.0,p2[:,2]*.12]; ce=np.c_[c,rg.uniform(-10,92,nc)*.12]; b=cKDTree(ce).query(pro)[1]       # ciocche
    pu=np.array(PUNTE_); xg=xf+rg.normal(0,1.6,nc)[b]; g=np.argmin(np.abs(xg[:,None]-pu[None,:,0])-3.*pu[None,:,1],1); fuori=np.abs(xg-pu[g,0])        # punte grandi: ogni ciocca fine va nella punta piu' vicina
    yf=fine_frangia(pu[g,0],cen,lati)+pu[g,2]+rg.normal(0,1.5,nc)[b]+rg.normal(0,1.4,n)+1.5*fuori**1.25+30*rg.random(n)**1.9-(rg.random(n)<.02)*rg.uniform(3,9,n)
    KF=D['X'].shape[1]; P=np.zeros((n,KF,3))
    for i in range(n):
        q=Q[i]; j=np.argmax(q[:,1]<yf[i]); j=len(q)-1 if j==0 else j; a=(q[j-1,1]-yf[i])/(q[j-1,1]-q[j,1]+1e-9) if j else 0; m=np.linspace(0,j-1+np.clip(a,0,1),KF); k=np.minimum(m.astype(int),len(q)-2); e=(m-k)[:,None]; P[i]=q[k]*(1-e)+q[k+1]*e
    L=np.linalg.norm(np.diff(P,axis=1),axis=2).sum(1); s=L[:,None]*np.linspace(0,1,KF)[None]; y=P[...,1]; giu=ss(96,52,y)                                    # 0 sopra l'attaccatura, 1 alle punte
    # ciocche: grosse e strette, con vuoti in cui si vede la fronte; un terzo dei capelli resta piu' sciolto
    cn=np.bincount(b,minlength=nc); cx=np.zeros(nc); np.add.at(cx,b,xf); cx=np.where(cn>0,cx/np.maximum(cn,1),c); larg=rg.uniform(.70,1.02,nc); sc=rg.normal(0,2.4,nc); fo=rg.normal(0,1.8,nc); sciolti=rg.random(n)<.24
    sb=rg.integers(0,5,n)+b*5; sx=rg.normal(0,1.25,nc*5); tiro=np.clip((.20*ss(130,100,y)+.72*ss(104,66,y))*stretta*larg[b][:,None],0,.95)*np.where(sciolti,.45,1.)[:,None]; P[...,0]+=(cx[b][:,None]+sx[sb][:,None]*(1-.30*giu)-xf[:,None])*tiro+.5*sc[b][:,None]*giu**1.6; P[...,2]+=fo[b][:,None]*giu; tg=(.84*ss(102,58,y)*pu[g,1][:,None]*np.where(rg.random(n)<.20,.35,1.)[:,None]); P[...,0]+=(pu[g,0][:,None]-P[...,0])*tg*np.clip(1-.25*rg.random(n),0,1)[:,None]
    P+=liscio1(n,KF,rg,60,3.)*(.75*ss(10,60,s)*rg.gamma(2.,.5,n)[:,None])[...,None]*np.array([1,.3,.7])+liscio1(n,KF,rg,22,3.)*(.05*ss(5,40,s))[...,None]
    e=rg.random(n)<.045; P[e]+=(liscio1(int(e.sum()),KF,rg,60,3.)*np.array([1.,.4,.8])*(rg.uniform(1.5,6.5,int(e.sum()))[:,None]*ss(15,90,s[e]))[...,None])
    P=(P@R_.T+t_).astype('f4'); _urti(P,campo.f,campo.o.astype('f8'),campo.h,(1.2+1.6*rg.random(n)).astype('f4'),2); t=np.linspace(0,1,KF)[None]; Rr=(grana*rg.uniform(.036,.050,n)[:,None]*(1-.80*ss(.70,1.,t))*(.80+.20*ss(0,.03,t))).astype('f4')
    return P,Rr,np.clip(.5+.2*rg.standard_normal(n)+.15*rg.standard_normal(nc)[b],0,1).astype('f4')
XL=(-170,-120,-95,-78,-60,-40,-14,15,40,60); WL=(26,22,22,25,31,39,47,52,55,50)
def libera(P,D,xl=XL,wl=WL,m=3.5):
    """le ciocche ai lati restano fuori dal viso, seguendo guancia e mandibola"""
    q=(P-D['t'])@D['R']; lato=np.sign(q[:,:1,0]-RIGA(np.clip(q[:,:1,2],-60,90))); lato[lato==0]=1; x=q[...,0]*lato; L=np.interp(q[...,1],xl,wl); w=ss(30,48,q[...,2])*ss(74,56,q[...,1])*ss(0,.12,np.linspace(0,1,P.shape[1]))[None]; z=(x-L)/m; xn=L+m*np.logaddexp(0,np.clip(z,-60,60)); d=(xn-x)*w
    from scipy.ndimage import gaussian_filter1d as g1
    d=np.maximum(d,g1(np.maximum.accumulate(d,1)*.9,2,axis=1)); q=q.copy(); q[...,0]=(x+d)*lato; return (q@D['R'].T+D['t']).astype('f4')
def accosta(P,D,xl=XL,wl=WL,gioco=1.5):
    """porta il bordo interno delle ciocche davanti proprio al contorno del viso, a destra e a sinistra, a tutte le altezze"""
    from scipy.ndimage import gaussian_filter1d as g1
    q=(P-D['t'])@D['R']; yy=np.arange(-150,61,7.); K=P.shape[1]; x0=q[:,int(K*.12),0]; lato=np.where(x0-3>0,1.,-1.); X=q[...,0]*lato[:,None]; Y=q[...,1]; Z=q[...,2]
    for sg in (1,-1):
        j=lato==sg; e=[]
        for y in yy: m=(np.abs(Y[j]-y)<6)&(Z[j]>40); v=X[j][m]; e.append(np.percentile(v,1.5) if len(v)>60 else np.nan)
        e=np.array(e); ok=np.isfinite(e); e=np.interp(yy,yy[ok],e[ok]); d=np.interp(yy,xl,wl)+gioco-e; d=g1(np.clip(d,-44,8),1.3,mode='nearest'); print('bordo',int(sg),'spostamenti',np.round(d[::4]).astype(int)); E_=np.interp(Y[j],yy,e); s_=np.interp(Y[j],yy,d)*ss(74,56,Y[j])*ss(-165,-140,Y[j]); X[j]+=s_*ss(38,2,X[j]-E_)*ss(14,36,Z[j])*ss(0,.12,np.linspace(0,1,K))[None]
    X=X; q=q.copy(); q[...,0]=X*lato[:,None]; return (q@D['R'].T+D['t']).astype('f4')
def distendi(P,campo,sig=2.6,giri=2):
    """toglie le increspature: media lungo il capello, radici e lunghezza tenute"""
    from scipy.ndimage import gaussian_filter1d as g1
    A=P.astype('f8'); K=A.shape[1]; w=ss(1,7,np.arange(K))[None,:,None]
    for _ in range(giri): A=A*(1-w)+g1(A,sig,axis=1,mode='nearest')*w
    A=A.astype('f4'); _urti(A,campo.f,campo.o.astype('f8'),campo.h,np.full(len(A),1.0,'f4'),3); A=A*(1-.5*w)+g1(A,1.2,axis=1,mode='nearest')*.5*w; return A.astype('f4')
def sul_collo(P,D,x0=16.,y0=-200.,y1=-84.):
    """fili isolati che scendono davanti al collo"""
    q=(P-D['t'])@D['R']; ok=(q[...,1]<y1)&(q[...,1]>y0)&(q[...,2]>25); return np.where(ok,np.abs(q[...,0]),99).min(1)<x0
def dentro_viso(P,D,xl=XL,wl=WL):
    q=(P-D['t'])@D['R']; x=np.abs(q[...,0]); L=np.interp(q[...,1],xl,wl); ok=(q[...,2]>38)&(q[...,1]<60)&(q[...,1]>-120); return np.where(ok,L-x,-99).max(1)
def scalati(P,D,campo,seme=17,quota=.62,dentro=11.):
    """ciocche davanti piu' corte che incorniciano il viso: finiscono tra la bocca e le clavicole e girano un po' verso l'interno"""
    rg=np.random.default_rng(seme); q=(P-D['t'])@D['R']; K=P.shape[1]; r=q[:,0]; az=np.degrees(np.arctan2(np.abs(r[:,0]),r[:,2]-10)); fr=(az<82)&(r[:,1]>30); m=q[:,int(K*.45)]; k=np.c_[m[:,0],m[:,2],r[:,1]*.4]; c=k[rg.choice(np.flatnonzero(fr),130)]; b=cKDTree(c).query(k)[1]; davanti=ss(82,50,az); cor=(rg.random(130)<quota)[b]&fr&(m[:,2]>rg.normal(26,5,len(P)))
    yt=(-118+92*rg.random(130)**1.15)[b]-60*(1-davanti)+rg.normal(0,5,len(P))+26*rg.random(len(P))**2.4; y=q[...,1]; j=np.where((y<yt[:,None]).any(1),(y<yt[:,None]).argmax(1),K-1); f=np.where(cor,np.clip(j/(K-1),.18,1),1.); A=accorcia(P,f); q=(A-D['t'])@D['R']; t=np.linspace(0,1,K)[None]; am=(dentro*rg.uniform(.5,1.3,130))[b]*cor; sg=np.sign(q[:,int(K*.4),0]); q[...,0]-=(sg*am)[:,None]*ss(.62,1.05,t)**1.4; q[...,2]+=(.25*am)[:,None]*ss(.6,1.,t)
    A=(q@D['R'].T+D['t']).astype('f4'); _urti(A,campo.f,campo.o.astype('f8'),campo.h,np.full(len(A),1.4,'f4'),2); return A,cor
def smista(P,D,V,seme=6,nb=260,scende=95.,fronte=.80):
    """nessun capello si ferma sopra la spalla: ciocca per ciocca scende davanti o dietro (assi del mondo; V = vertici del vestito)"""
    rg=np.random.default_rng(seme); xb=np.arange(40,231,8.); K=P.shape[1]; ax=np.abs(P[...,0]); A=P.astype('f8').copy()
    for sg in (1,-1):
        v=V[(V[:,0]*sg>30)&(V[:,1]>-330)]; vx=v[:,0]*sg; yt=[]; zf=[]; zb=[]
        for x in xb:
            m=np.abs(vx-x)<7; y=np.percentile(v[m,1],99.5) if m.sum()>20 else np.nan; yt.append(y); k=m&(v[:,1]>y-26); zf.append(np.percentile(v[k,2],98) if k.sum()>8 else np.nan); zb.append(np.percentile(v[k,2],2) if k.sum()>8 else np.nan)
        yt,zf,zb=[np.interp(xb,xb[np.isfinite(a)],np.array(a)[np.isfinite(a)]) for a in (yt,zf,zb)]
        j=np.flatnonzero((np.sign(P[:,int(K*.45),0])==sg)); X=ax[j]; Y=P[j][...,1]; Z=P[j][...,2]; sopra=Y-np.interp(X,xb,yt); arr=(sopra<12); i=np.where(arr.any(1),arr.argmax(1),K-1); a=np.arange(len(j)); xi=X[a,i]; zi=Z[a,i]; f=np.interp(xi,xb,zf)+9.; b=np.interp(xi,xb,zb)-9.; tocca=arr.any(1)&(xi>46)&(zi<f)&(zi>b)
        m0=P[j][:,int(K*.35)]; c=m0[rg.choice(len(j),nb,replace=False)]; g=cKDTree(c).query(m0)[1]; med=np.array([zi[(g==q)&tocca].mean() if ((g==q)&tocca).any() else 0 for q in range(nb)]); mf=np.interp(np.abs(c[:,0]),xb,zf); mb=np.interp(np.abs(c[:,0]),xb,zb); av=(med>mf*(1-fronte)+mb*fronte)[g]; t=np.clip((zi-b)/(f-b),0,1); zt=np.where(av,f+2+16*t,b-2-16*(1-t)); dz=np.where(tocca,zt-zi,0.); yi=Y[a,i]; w=ss(scende,0.,Y-yi[:,None]); w=np.where(np.arange(K)[None]>i[:,None],1.,w); A[j,:,2]+=dz[:,None]*w; print('spalla',sg,'toccavano',int(tocca.sum()),'davanti',int((tocca&av).sum()),'dietro',int((tocca&~av).sum()))
    return A.astype('f4')
def punte(P,seme=8,ciocca=.15,filo=.07,nb=420):
    """lunghezze diverse da ciocca a ciocca e da filo a filo: niente taglio netto in fondo"""
    rg=np.random.default_rng(seme); K=P.shape[1]; m=P[:,int(K*.6)]; c=m[rg.choice(len(P),nb,replace=False)]; b=cKDTree(c).query(m)[1]; f=1-ciocca*rg.random(nb)[b]**1.5-filo*rg.random(len(P))**2; return accorcia(P,np.clip(f,.45,1.))
def volanti(A,D,n=120,seme=5,campo=None):
    """fili isolati sopra la chioma e sulla frangia, staccati di qualche millimetro: nella foto sono quelli che prendono il sole"""
    rg=np.random.default_rng(seme); q=(A-D['t'])@D['R']; K=A.shape[1]; m=q[:,int(K*.35)]; ok=np.flatnonzero((q[:,0,1]>70)&(m[:,2]>-10)&(m[:,1]>20)); j=rg.choice(ok,n,replace=False); P=q[j].astype('f8'); t=np.linspace(0,1,K); c=np.array([0,40.,5.]); u=P-c; u/=np.linalg.norm(u,axis=2,keepdims=True)+1e-9; L=np.linalg.norm(np.diff(P,axis=1),axis=2).sum(1); w=ss(.02,.22,t)[None]*(.55+.45*np.sin(np.pi*np.clip(t,0,1)))[None]
    P+=u*(rg.uniform(1.5,6.5,n)[:,None]*w)[...,None]; tr=rg.normal(0,1,(n,1,3))*np.array([1,.15,.35]); tr/=np.linalg.norm(tr,axis=2,keepdims=True); P+=tr*(rg.normal(0,9,n)[:,None]*ss(.05,1.,t)[None])[...,None]; ds=float((L/(K-1)).mean()); P+=liscio1(n,K,rg,55,ds)*(rg.uniform(.6,2.4,n)[:,None]*w)[...,None]
    f=rg.uniform(.45,.95,n); P=(P@D['R'].T+D['t']).astype('f4'); P=accorcia(P,f); R=(rg.uniform(.040,.056,n)[:,None]*(1-.7*ss(.8,1.,t))[None]).astype('f4'); return P,R,np.full(n,.5,'f4')
def ciuffo_occhio(D,x=-37.,n=16,seme=9):
    """poche ciocche sottili piu' lunghe che passano davanti all'occhio, come nella foto (assi della testa)"""
    rg=np.random.default_rng(seme); K=D['X'].shape[1]; t=np.linspace(0,1,K)[None]; xo=x+rg.normal(0,2.6,n)[:,None]; y=118+(30+rg.uniform(-5,7,n)[:,None]-118)*t; z0=np.interp(-y,-np.array([118,105,92,75,60,48,36,24.]),np.array([72,88,98,107,111.5,112.5,111,108.])); P=np.stack([xo*(.62+.38*ss(0,.5,t))+rg.normal(0,1.4,n)[:,None]*t**2-2.2*np.sin(np.pi*t),y,z0+rg.uniform(.5,3.5,n)[:,None]],-1); P+=liscio1(n,K,rg,50,2.)*(.5*ss(0,.4,t))[...,None]
    R=(rg.uniform(.034,.046,n)[:,None]*(1-.85*ss(.6,1.,t))).astype('f4'); return (P@D['R'].T+D['t']).astype('f4'),R,np.full(n,.5,'f4')
FX=(50,60,85,95,108,126,140,152); FW=(47,48,48,44,36,28,16,0)
def sulla_fronte(P,D,xl=FX,wl=FW):
    """quanto un capello della chioma entra nel posto della frangia (davanti alla fronte)"""
    q=(P-D['t'])@D['R']; x=np.abs(q[...,0]-1); L=np.interp(q[...,1],xl,wl); ok=(q[...,2]>42)&(q[...,1]>50)&(q[...,1]<150); return np.where(ok,L-x,-99).max(1)
def senza_archi(P,D,massa=None,vox=5.,soglia=14,lungo=26.,alto=-70.):
    """vero per i capelli che viaggiano a lungo staccati dalla chioma (archi larghi attorno alla testa): nella foto non ci sono"""
    from scipy.ndimage import gaussian_filter as gf
    M=P if massa is None else massa; lo=np.array([-260,-520,-260.]); nn=(np.array([520,760,520])/vox).astype(int); i=((M.reshape(-1,3)-lo)/vox).astype(int); k=((i>=0)&(i<nn)).all(1); V=np.zeros(nn,'f4'); np.add.at(V,tuple(i[k].T),1.); V=gf(V,.8); i=np.clip(((P-lo)/vox).astype(int),0,nn-1); c=V[i[...,0],i[...,1],i[...,2]]; passo=np.linalg.norm(np.diff(P,axis=1),axis=2); y=((P-D['t'])@D['R'])[...,1]; return ((c[:,1:]<soglia)*(y[:,1:]>alto)*passo).sum(1)>lungo
SAGOMA=dict(fi=(0,14,27,36,45,62,78,93,120,180),sx=(3.,5.5,6.,1.,-2.4,-3.2,-2.4,-3.6,-3.,-2.),dx=(3.,5.,5.5,.5,-1.8,-5.,-4.2,-2.6,-2.,-1.5))
def sagoma_foto(P,D,campo,**k):
    """ritocco del volume in alto, misurato sulla foto: piu' cupola in cima, meno larghezza alle tempie. fi = angolo dalla verticale visto di fronte, sx/dx = millimetri in fuori"""
    c={**SAGOMA,**k}; q=(P-D['t'])@D['R']; x,y=q[...,0]-2.,q[...,1]-50.; f=np.degrees(np.arctan2(np.abs(x),y)); d=np.where(x<0,np.interp(f,c['fi'],c['sx']),np.interp(f,c['fi'],c['dx'])); r=np.hypot(x,y)+1e-6; w=ss(20,60,r)*ss(-95,-20,q[...,1])*ss(-70,-20,q[...,2]); s=np.linspace(0,1,P.shape[1])[None]; w=w*ss(0,.05,s); q=q.copy(); q[...,0]+=x/r*d*w; q[...,1]+=y/r*d*w*(y>0); A=(q@D['R'].T+D['t']).astype('f4'); _urti(A,campo.f,campo.o.astype('f8'),campo.h,np.full(len(A),2.2,'f4'),2); return A
TAGLIO=dict(y=-146.,sparsi=15.,n=520,seme=41,arriccia=9.)
def taglio(P,D,campo,**k):
    """lunghezza scalata: la chioma finisce poco sotto le spalle, ciocca per ciocca, con le punte che girano un po' in fuori o in dentro"""
    c={**TAGLIO,**k}; rg=np.random.default_rng(c['seme']); q=(P-D['t'])@D['R']; K=P.shape[1]; m=q[:,int(K*.55)]; b=cKDTree(m[rg.choice(len(P),c['n'],replace=False)]).query(m)[1]; dav=ss(5,45,m[:,2]); yt=c['y']+rg.normal(0,c['sparsi'],c['n'])[b]+12*dav-22*(1-dav)+rg.normal(0,4,len(P))+46*rg.random(len(P))**3.2; sotto=q[...,1]<yt[:,None]; j=np.where(sotto.any(1),sotto.argmax(1),K-1); A=accorcia(P,np.clip(j/(K-1),.15,1.)); q=(A-D['t'])@D['R']; L=np.linalg.norm(np.diff(q,axis=1),axis=2).sum(1); t=np.linspace(0,1,K)[None]; co=(1-t)*L[:,None]; w=ss(70,0,co)**1.6*(L>170)[:,None]
    g=np.where(rg.random(c['n'])<.72,1.,-.7)*rg.uniform(.4,1.5,c['n']); r=m[:,[0,2]]-np.array([0,-5.]); r/=np.linalg.norm(r,axis=1,keepdims=True)+1e-9; tg=np.stack([-r[:,1],r[:,0]],1)*np.sign(m[:,:1]); a=(c['arriccia']*g)[b][:,None]*w; e=(rg.normal(0,5.,c['n']))[b][:,None]*w; q[...,0]+=r[:,:1]*a+tg[:,:1]*e; q[...,2]+=r[:,1:]*a+tg[:,1:]*e; q[...,1]+=np.abs(a)*.35; X=(q@D['R'].T+D['t']).astype('f4'); _urti(X,campo.f,campo.o.astype('f8'),campo.h,np.full(len(X),1.6,'f4'),2); return X
BANDE=dict(y=(-330,-210,-120,-55,-4,57,118,180),giri=(-5,-4,-3,-2,-1,0,1,2),A=1.25,seme=23,n=150,sparsi=1.1)
def bande(P,D,campo,**k):
    """onde larghe e morbide ai lati (4-6 cm), diverse da ciocca a ciocca: dove il capello si inclina verso la luce nasce una fascia di riflessi, dove rientra resta nero"""
    c={**BANDE,**k}; rg=np.random.default_rng(c['seme']); q=(P-D['t'])@D['R']; K=P.shape[1]; m=q[:,int(K*.42)]; y=q[...,1]; ce=m[rg.choice(len(P),c['n'],replace=False)]; b=cKDTree(ce*[1,.25,1]).query(m*[1,.25,1])[1]; fa=rg.normal(0,c['sparsi'],c['n'])+.9*N3(ce,40,3); am=rg.uniform(.45,1.25,c['n']); f=2*np.pi*np.interp(y,c['y'],c['giri'])+fa[b][:,None]+rg.normal(0,.16,len(P))[:,None]; r=q[...,[0,2]]-np.array([0,-10.]); r/=np.linalg.norm(r,axis=2,keepdims=True)+1e-9
    lato=ss(24,48,np.abs(q[...,0]-2)); A=c['A']*am[b][:,None]*ss(104,62,y)*(1-.45*ss(-20,-120,y))*lato; d=-A*np.sin(f); q=q.copy(); q[...,0]+=r[...,0]*d; q[...,2]+=r[...,1]*d; X=(q@D['R'].T+D['t']).astype('f4'); _urti(X,campo.f,campo.o.astype('f8'),campo.h,np.full(len(X),1.2,'f4'),2); return X
def testa_nera(T,campo,D,n=42000,seme=21,V=None,pettinate=True,**k):
    """tutti i capelli: [(nome,P,R,tinta)]. pettinate = guide diritte appena uscite dal pettine (senza le pieghe che la simulazione fa sulla spalla)"""
    if pettinate: D=dict(D,X=D['X0'].copy(),cl=np.ones(len(D['X0'])))
    ra=CI.radici; z=zona(T.can); q=D['inv'](T.co); dr=np.abs(q[:,0]-RIGA(np.clip(q[:,2],-60,90)))*(q[:,1]>40)+99*(q[:,1]<=40); w=(1-.97*z)*(1+1.2*np.exp(-(bordo_frangia(T.can)/9.)**2)); CI.radici=lambda T,n,rg,rada=None: ra(T,n,rg,w); gr=(82000/n)**.5
    P,R_,ti,s=capelli(T,D,campo,n,seme=seme,grana=gr,**{**dict(onda=1.6,lam=230.,nbig=230,nmed=1700,stretta=.60,mossa=.25,sfase=.6,fly=.012,frizz=.035,sfila=.20,ondine=2.3,lam_o=115.,vena=.75,vena_f=.24,filo=(.74,.12,.06)),**k}); CI.radici=ra; rg=np.random.default_rng(seme+1); m=sulla_fronte(P,D)<2; print('tolti dalla fronte',int((~m).sum())); P,R_,ti=P[m],np.asarray(R_)[m],ti[m]
    P=punte(P); P=smista(P,D,V) if V is not None else P; P=svasa(P,D,campo); P=accosta(P,D); P=libera(P,D); P,cor=scalati(P,D,campo); P=distendi(P,campo); P=taglio(P,D,campo); P=sagoma_foto(P,D,campo); P=bande(P,D,campo) if BANDE['A'] else P; pi=piegati(P,D); print('ripiegati',int(pi.sum())); m=(dentro_viso(P,D)<np.where(rg.random(len(P))<.06,5.,2.5))&~sul_collo(P,D)&~pi; print('capelli',len(P),'corti davanti',int(cor.sum()),'tolti dal viso',int((~m).sum()),flush=True); P,R_,ti=P[m],R_[m],ti[m]
    ar=senza_archi(P,D,soglia=14*len(P)/54000); print('archi tolti',int(ar.sum())); P,R_,ti=P[~ar],R_[~ar],ti[~ar]
    return [('capelli',P,np.asarray(R_,'f4'),ti.astype('f4'))]
if __name__=='__main__':
    import veloce as VV; from assieme import corpo_campo,MAG,maglione,normali; from PIL import Image
    P=np.load('viso_e1.npz')['P'].astype(float); T=Testa(P,2); MAG['giro']=16.; MAG['alto']=-86.; V,F,Fi,U=maglione(); Nv=normali(V,F); C=corpo_campo(T,V,F,U,Nv); print('campo',round(time.time()-T0,1),flush=True); D=guide_lisce(T,C,repr(sorted((k,str(v)) for k,v in MAG.items()))); print('guide',round(time.time()-T0,1),flush=True)
    H=testa_nera(T,C,D,n=26000,nf=6000,V=V); print('capelli',round(time.time()-T0,1),flush=True); A=np.concatenate([h[1] for h in H]); f3=F[:,:3] if F.shape[1]==4 else F
    I=[]
    for a in (-4,38,-60):
        t=math.radians(a); g=np.array([0,-55,20.]); VV.foto(A,[(T.co,T.fc,np.array([.50,.36,.29])),(V,F,np.array([.42,.40,.36]))],g+np.array([math.sin(t),.05,math.cos(t)])*1300,g,470,560,860,'_v.png',ss=3); I.append(np.array(Image.open('_v.png').convert('RGB')))
    Image.fromarray(np.hstack(I)).save(sys.argv[1]); print('tot',round(time.time()-T0,1))
