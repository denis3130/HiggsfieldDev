# Frangia fine e rada come nella foto: dal vertice della testa fin sulle sopracciglia, tante ciocche sottili, si intravede la fronte in mezzo. Piu' i fili che scappano.
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
import frangia as FR; from frangia import *; from frangia import _urti,_scende,_verso
FG=dict(n=26000,seme=31,vol=1.24,base=6400,densa=1.55,giu=9.,vena=.42,vena_f=.22,filo=.80,cresc=.14)
# ciocche della frangia lette dalla foto: x all'altezza delle sopracciglia (mm, assi della testa), y dove arriva la punta, mezza larghezza, capelli per mm, quanto si chiude a punta
PUNTE=TL.frangetta__PUNTE
def _taglia(Q,yf,KF):
    """ogni capello fino all'altezza yf (assi della testa), KF punti"""
    n=len(Q); P=np.zeros((n,KF,3)); Y=Q[...,1]; sotto=Y<yf[:,None]; J=np.where(sotto.any(1),sotto.argmax(1),Q.shape[1]-1); J=np.maximum(J,3)
    for i in range(n): q=Q[i]; j=J[i]; e_=np.clip((q[j-1,1]-yf[i])/(q[j-1,1]-q[j,1]+1e-9),0,1); m=np.linspace(0,j-1+e_,KF); z=np.minimum(m.astype(int),len(q)-2); e=(m-z)[:,None]; P[i]=q[z]*(1-e)+q[z+1]*e
    return P
def frangetta(T,campo,D,c=None):
    """-> P (n,K,3) mondo, raggi, tinta"""
    c={**FG,**(c or {})}; rg=np.random.default_rng(c['seme']); R_,t_=D['R'],D['t']; w=zona(T.can)*ss(.35,.75,T.cap); lo=np.array([-150,-420,-190.]); h=4.; nn=(np.array([300,620,360])/h).astype(int)+1; f=G(distanza(lo,nn,h,(T.co[::3]-t_)@R_,T.nn[::3]@R_,orlo=orlo(T)[::3]),.6).astype('f4')
    def radici_(m): p,no,ca,_=T.semina(w,m,rg); return (p-t_)@R_,no@R_
    ng=1000; pl,nl=radici_(ng); v=np.stack([(pl[:,0]-3.)*.92,pl[:,2]-FR.APICE+15.],1); v/=np.linalg.norm(v,axis=1,keepdims=True)+1e-9; u=np.clip((90-pl[:,2])/130,0,1); vol=c['vol']; Ht=(5.5+7.5*ss(0,.55,u))*vol+rg.normal(0,.5,ng); Hf=(3.6+3.6*u)*vol+rg.normal(0,.5,ng); K=190; X=np.zeros((ng,K,3)); _scende(f,lo,h,pl,nl,v,Ht,Hf,1.5,X,None)
    # capelli singoli: spostamento medio delle guide vicine, radice loro
    n=int(c['n']); p2,_=radici_(n); d,ii=cKDTree(pl).query(p2,4,workers=-1); W=1/(d+1.2)**2; W/=W.sum(1,keepdims=True); Q=(p2[:,None]+np.einsum('nm,nmkc->nkc',W,X[ii]-X[ii][:,:,:1])).astype('f4'); xf=np.array([np.interp(-55.,-q[40:,1],q[40:,0]) for q in Q])
    q_=np.where(Q[...,1]>98,np.abs(Q[...,0]-2),0).max(1); k=(np.abs(xf-1)<61)&(q_<54); p2,Q,xf=p2[k],Q[k],xf[k]; n=len(xf)       # quelli che scappano di lato fuori dal triangolo li fa la chioma
    # la frangia vera: tanti capelli quanti ne vuole ogni ciocca
    pu=np.array(PUNTE); ha,_=np.histogram(xf,np.arange(-64,67,4.)); ce=np.arange(-62,65,4.); den=np.interp(xf,ce,G(ha.astype(float),.8)/4.); b=np.argmin(np.abs(xf[:,None]-pu[None,:,0])/pu[None,:,2],1); lat=np.abs(xf-pu[b,0])/pu[b,2]; vol_=pu[b,3]*c['densa']*ss(1.9,1.1,lat); r_=rg.random(n); pr=vol_/np.maximum(den,1.); F_=r_<pr; altri=np.flatnonzero(~F_)
    m=min(int(c['base']),len(altri)); pe=1.+1.6*np.exp(-((xf[altri]-2)/24.)**2); ba=rg.choice(altri,m,replace=False,p=pe/pe.sum())                          # capelli che finiscono prima, sopra l'attaccatura: coprono la testa ma non la fronte
    ix=np.r_[np.flatnonzero(F_),ba]; e_ba=np.r_[np.zeros(int(F_.sum()),bool),np.ones(m,bool)]; Q,xf,p2,b,lat=Q[ix],xf[ix],p2[ix],b[ix],lat[ix]; n=len(ix); nf=int((~e_ba).sum())
    yf=pu[b,1]-c['giu']+rg.normal(0,1.,len(pu))[b]+np.minimum(lat,1.7)**1.5*(3.+6.*pu[b,4])+rg.normal(0,1.1,n)+13*rg.random(n)**2.6+np.where(rg.random(n)<c['cresc'],rg.uniform(4,38,n),0)-np.where(rg.random(n)<.05,rg.uniform(2,8,n),0); yf=np.where(e_ba,np.where(rg.random(n)<.42,94-36*rg.random(n)**1.15,92+34*rg.random(n)**1.25),yf)
    KF=D['X0'].shape[1]; P=_taglia(Q.astype('f8'),yf,KF); L=np.linalg.norm(np.diff(P,axis=1),axis=2).sum(1); s=L[:,None]*np.linspace(0,1,KF)[None]; y=P[...,1]; d1=L/(KF-1); ds=float(d1.mean()); nc=len(pu); sc=rg.random(n)<.13
    # fili di 5-6 capelli, stretti gia' poco dopo la radice: da lontano e' quello che si vede, con la fronte in mezzo
    pro=np.c_[xf,p2[:,2]*.16,e_ba*40.+b*6.]; fin=gruppi(pro,max(2,n//6),rg,d1); _p=P.astype('f4'); _verso(_p,fin,(c['filo']*ss(5,30,s)*np.where(sc,.35,1.)[:,None]).astype('f4'),d1); P=_p.astype('f8')
    # ogni ciocca si chiude a punta negli ultimi quattro centimetri; in mezzo le punte pendono un filo verso la sua destra
    xk=pu[b,0]+rg.normal(0,.35,nc)[b]; giu=ss(pu[b,1][:,None]+46,pu[b,1][:,None]-3,y); k_=(pu[b,4][:,None]*giu**1.25*np.where(sc,.35,rg.uniform(.75,1.,n))[:,None])*(~e_ba)[:,None]; P[...,0]+=(xk[:,None]-P[...,0])*k_; P[...,0]-=((2.8*ss(-3,8,pu[b,0])*ss(36,20,pu[b,0]))[:,None]*ss(76,46,y)+rg.normal(0,.9,nc)[b][:,None]*giu)*(~e_ba)[:,None]; P[...,2]+=(rg.normal(0,1.2,nc)[b]*(~e_ba))[:,None]*ss(120,80,y)
    cur=liscio1(nc,KF,rg,120,ds); P+=cur[b]*(.80*ss(15,90,s))[...,None]*np.array([1.,.15,.55]); P+=liscio1(n,KF,rg,75,ds)[fin]*(.62*ss(10,80,s))[...,None]*np.array([1.,.2,.7]); P+=liscio1(n,KF,rg,70,ds)*(.22*ss(10,70,s)*rg.gamma(2.,.5,n)[:,None])[...,None]*np.array([1,.2,.7])
    P+=liscio1(nc*3,KF,rg,48,ds)[b*3+rg.integers(0,3,n)[fin]]*(c['vena']*ss(6,45,s))[...,None]*np.array([.7,.5,1.])+liscio1(n,KF,rg,30,ds)[fin]*(c['vena_f']*ss(4,30,s))[...,None]*np.array([.6,.5,1.])
    e=(rg.random(n)<.055)&~e_ba; m=int(e.sum()); P[e]+=liscio1(m,KF,rg,75,ds)*np.array([1.,.3,.7])*(rg.uniform(1.5,8.,m)[:,None]*ss(15,110,s[e]))[...,None]
    P=(P@R_.T+t_).astype('f4'); _urti(P,campo.f,campo.o.astype('f8'),campo.h,(1.2+1.8*rg.random(n)).astype('f4'),2); P=FR.sagoma_foto(P,D,campo,dx=FR.SAGOMA['dx'][:4]+(0,)*6,sx=FR.SAGOMA['sx'][:4]+(0,)*6); t=np.linspace(0,1,KF)[None]; Rr=(rg.uniform(.036,.050,n)[:,None]*(1-.82*ss(.72,1.,t))*(.80+.20*ss(0,.03,t))).astype('f4'); print('frangetta',nf,'capelli piu',n-nf,'corti',flush=True)
    return P,Rr,np.clip(.5+.2*rg.standard_normal(n)+.2*rg.standard_normal(nc)[b],0,1).astype('f4')
def volanti(A,D,n=60,seme=5):
    """fili isolati sopra la chioma e sulla frangia, staccati di qualche millimetro: nella foto sono quelli che prendono il sole"""
    rg=np.random.default_rng(seme); q=(A-D['t'])@D['R']; K=A.shape[1]; m=q[:,int(K*.35)]; ok=np.flatnonzero((q[:,0,1]>70)&(m[:,2]>-10)&(m[:,1]>20)); P=q[rg.choice(ok,n,replace=False)].astype('f8'); t=np.linspace(0,1,K); u=P-np.array([0,40.,5.]); u/=np.linalg.norm(u,axis=2,keepdims=True)+1e-9; L=np.linalg.norm(np.diff(P,axis=1),axis=2).sum(1); w=ss(.02,.22,t)[None]*(.55+.45*np.sin(np.pi*np.clip(t,0,1)))[None]
    P+=u*(rg.uniform(.8,3.2,n)[:,None]*w)[...,None]; tr=rg.normal(0,1,(n,1,3))*np.array([1,.15,.35]); tr/=np.linalg.norm(tr,axis=2,keepdims=True); P+=tr*(rg.normal(0,9,n)[:,None]*ss(.05,1.,t)[None])[...,None]; ds=float((L/(K-1)).mean()); P+=liscio1(n,K,rg,60,ds)*(rg.uniform(.6,2.6,n)[:,None]*w)[...,None]
    P=accorcia((P@D['R'].T+D['t']).astype('f4'),rg.uniform(.45,.95,n)); R=(rg.uniform(.040,.056,n)[:,None]*(1-.7*ss(.8,1.,t))[None]).astype('f4'); return P,R,np.full(n,.5,'f4')
def ciuffo_occhio(D,x=-37.,n=16,seme=9):
    """poche ciocche sottili piu' lunghe che passano davanti all'occhio, come nella foto (assi della testa)"""
    rg=np.random.default_rng(seme); K=D['X0'].shape[1]; t=np.linspace(0,1,K)[None]; xo=x+rg.normal(0,2.6,n)[:,None]; y=118+(30+rg.uniform(-5,7,n)[:,None]-118)*t; z0=np.interp(-y,-np.array([118,105,92,75,60,48,36,24.]),np.array([72,88,98,107,111.5,112.5,111,108.])); P=np.stack([xo*(.62+.38*ss(0,.5,t))+rg.normal(0,1.4,n)[:,None]*t**2-2.2*np.sin(np.pi*t),y,z0+rg.uniform(.5,3.5,n)[:,None]],-1); P+=liscio1(n,K,rg,50,2.)*(.5*ss(0,.4,t))[...,None]
    R=(rg.uniform(.034,.046,n)[:,None]*(1-.85*ss(.6,1.,t))).astype('f4'); return (P@D['R'].T+D['t']).astype('f4'),R,np.full(n,.5,'f4')
def tutta(T,campo,D,P,c=None):
    """P = chioma. -> [(nome,P,R,tinta)] di frangia, ciuffo davanti all'occhio e fili volanti"""
    F=frangetta(T,campo,D,c); C_=ciuffo_occhio(D); F=tuple(np.concatenate([a,b]) for a,b in zip(F,C_)); Vo=volanti(np.concatenate([P[::4],F[0][::2]]),D); q=(Vo[0]-D['t'])@D['R']; m=(np.where((q[...,1]<44)&(q[...,2]>35),FR.WL[-1]-np.abs(q[...,0]),-99).max(1)<-4)&~FR.senza_archi(Vo[0],D,massa=np.concatenate([P,F[0]]),soglia=14*len(P)/54000); return [('frangia',)+F,('volanti',)+tuple(a[m] for a in Vo)]
if __name__=='__main__':
    import veloce as VV; from assieme import corpo_campo,MAG,maglione,normali; from PIL import Image
    P=np.load('viso_e1.npz')['P'].astype(float); T=Testa(P,2); MAG['giro']=16.; MAG['alto']=-86.; V,Fm,Fi,U=maglione(); Nv=normali(V,Fm); C=corpo_campo(T,V,Fm,U,Nv); print('campo',round(time.time()-T0,1),flush=True); D=guide_lisce(T,C,repr(sorted((k,str(v)) for k,v in MAG.items()))); print('guide',round(time.time()-T0,1),flush=True)
    H=testa_nera(T,C,D,n=26000,V=V); print('capelli',round(time.time()-T0,1),flush=True); H+=tutta(T,C,D,H[0][1],{}); print('frangia',round(time.time()-T0,1),flush=True); A=np.concatenate([h[1] for h in H]); I=[]
    for a in (-4,38,-60):
        t=math.radians(a); g=np.array([0,-20,20.]); VV.foto(A,[(T.co,T.fc,np.array([.50,.36,.29])),(V,Fm,np.array([.42,.40,.36]))],g+np.array([math.sin(t),.14,math.cos(t)])*1300,g,400,560,730,'_v.png',ss=3); I.append(np.array(Image.open('_v.png').convert('RGB')))
    Image.fromarray(np.hstack(I)).save(sys.argv[1]); print('tot',round(time.time()-T0,1))
