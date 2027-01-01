# Dalla testa (Testa T) alle guide simulate. Tutto in mm. La pettinatura si fa negli assi della testa, la gravita' in quelli del mondo.
from capelli3 import *
from capelli3 import _pettina,_camp
from testa import *
def rigido(A,B_):
    """trasformazione rigida che porta A su B_"""
    a,b=A.mean(0),B_.mean(0); U,_,Vt=np.linalg.svd((A-a).T@(B_-b)); D=np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))]); R=Vt.T@D@U.T; return R,b-R@a
RIGA=PC([-60,-10,30,60,90],[2.,6.,11.,14.,16.])                          # riga di lato (x in funzione di z), verso la sua sinistra
SPALLE=[((0,-128,-22),(158,-170,-30),46,47),((0,-128,-22),(-158,-170,-30),46,47),((158,-170,-30),(192,-430,-25),47,40),((-158,-170,-30),(-192,-430,-25),47,40),((0,-190,-8),(0,-430,0),100,112),((60,-215,10),(60,-430,20),78,84),((-60,-215,10),(-60,-430,20),78,84)]
def orlo(T,r=14.):
    """vertici vicini al bordo aperto in fondo al collo"""
    e=np.sort(np.r_[T.fc[:,[0,1]],T.fc[:,[1,2]],T.fc[:,[2,3]],T.fc[:,[3,0]]],1); u,c=np.unique(e,axis=0,return_counts=True); b=np.unique(u[c==1]); b=b[T.can[b,1]<-90]; return cKDTree(T.can[b]).query(T.can,workers=-1)[0]<r
def prepara(T,capsule=SPALLE,corpo=None):
    """campo di distanza nel mondo e nella testa"""
    k=np.random.default_rng(1).permutation(len(T.co))[:90000]; pts,nr=T.co[k],T.nn[k]; o=orlo(T)[k]                        # il taglio del collo non ha un "dentro"
    if corpo is not None: pts=np.r_[pts,corpo[0]]; nr=np.r_[nr,corpo[1]]; o=np.r_[o,np.zeros(len(corpo[0]),bool)]
    return Campo(pts,nr,capsule=capsule,orlo=o)
def radici(T,n,rg,rada=None):
    """radici sul cuoio capelluto (T.cap = maschera attaccatura) -> posizione, normale, canonica"""
    w=ss(.35,.75,T.cap)
    if rada is not None: w=w*rada
    p,no,ca,_=T.semina(w,n,rg); return p,no,ca
def sostituisci(X,pl,lato,cl):
    """le guide arricciate male (finite in cima alla spalla) prendono la forma delle vicine buone"""
    d=norm(np.diff(X,axis=1)); g=np.degrees(np.arccos(np.clip((d[:,1:]*d[:,:-1]).sum(2),-1,1)))[:,18:].sum(1); y=X[:,:,1]; male=(g>150)|(y[:,-1]>y.min(1)+12)|(np.abs(X[:,-1,0])>185); F=np.c_[pl,lato*200,cl*60]; b=np.where(~male)[0]; j=np.where(male)[0]
    if len(j): dd,ii=cKDTree(F[b]).query(F[j],3); w=1/(dd+2); w/=w.sum(1,keepdims=True); X[j]=X[j][:,:1]+np.einsum('jm,jmkc->jkc',w,(X[b[ii]]-X[b[ii]][:,:,:1]))
    print('guide sostituite',len(j),'su',len(X)); return X
def guide(T,campo,n=1500,seme=11,lung=440.,Hmax=30.,indS=.85,indD=1.35,avS=(.45,.80),avD=(.10,.45),n_sim=260,davS=100.,davD=74.):
    rg=np.random.default_rng(seme); p,no,ca=radici(T,n*3,rg); keep=[]; tr=cKDTree(ca); tab=np.zeros(len(ca),bool); r0=math.sqrt(62000/n/3.14)*.80
    for i in range(len(ca)):
        if not tab[i]: keep.append(i); tab[tr.query_ball_point(ca[i],r0)]=True
    k=np.array(keep)[:n]; p,no,ca=p[k],no[k],ca[k]; ng=len(k)
    alto=(N0[:11248,1]>-20)&(np.abs(N0[:11248,0])<300); R_,t_=rigido(N0[:11248][alto],T.P[:11248][alto]); inv=lambda q:(q-t_)@R_      # mondo -> testa
    pl,nl=inv(p),no@R_; par=rg.normal(0,1.2,ng); lato=np.where(pl[:,0]-RIGA(np.clip(pl[:,2],-60,90))+par>0,1.,-1.)
    yor,ytop=22.,pl[:,1].max(); u=np.clip((pl[:,1]-yor)/(ytop-yor),-1,1); az=np.degrees(np.arctan2(np.abs(pl[:,0]),pl[:,2]-10)); H=(5+(Hmax-5)*ss(-.35,1.,u))*rg.uniform(.82,1.12,ng)
    L=lung*(1-.05*rg.random(ng))*(1-.30*(1-ss(25,75,az))*ss(.5,.95,u))-(ytop-pl[:,1])*.55; L=np.clip(L,180,None); ds=L/(KS-1)
    # campo della testa negli assi della testa
    lo=np.array([-150,-420,-190.]); h=5.; nn=(np.array([300,620,360])/h).astype(int)+1; f=G(distanza(lo,nn,h,inv(T.co[::5]),T.nn[::5]@R_,orlo=orlo(T)[::5]),.6).astype('f4')
    sin=lato>0; avanti=np.where(az<112,np.where(sin,rg.uniform(*avS,ng),rg.uniform(*avD,ng)),-.05); indi=np.where(sin,indS,indD); X=np.zeros((ng,KS,3)); _pettina(f,lo,h,pl,nl,lato,H,ds,avanti,indi,RIGA(np.clip(pl[:,2],-60,90)),(ytop,yor,1.0),X); X0=X@R_.T+t_
    s=ds[:,None]*np.arange(KS); wst=.30*(1-ss(70,200,s))+.004; wst[:,:3]=.9; hm=.8+(H[:,None]*.70-.8)*ss(0,55,s)*(1-.50*ss(190,330,s)); q=(X0-t_)@R_-np.array([0,45.,0]); cima=q[...,1]/np.linalg.norm(q,axis=2); hm*=1-.62*ss(.50,.97,cima); azn=az+rg.normal(0,6,ng); cl=np.where(azn<np.where(sin,davS,davD),1.,-1.); X1=simula(X0,ds,campo,hm.astype('f8'),wst,n=n_sim,cl=cl); X1=ripulisci(X1,ds,campo,hm.astype('f8')); X1=sostituisci(X1,pl,lato,cl)
    return dict(X0=X0,X=X1,cl=cl,ds=ds,L=L,lato=lato,ca=ca,pl=pl,u=u,az=az,H=H,R=R_,t=t_,inv=inv)
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.collections import LineCollection
    P=np.load(QUI+'/personaggio.npz')['P'].astype(float); scena(); T=Testa(P,2); print('testa',time.time()-T0); C=prepara(T); print('campo',time.time()-T0); D=guide(T,C); print('guide',len(D['X']),time.time()-T0)
    fig,ax=plt.subplots(2,4,figsize=(20,14)); k=np.random.default_rng(0).permutation(len(T.co))[:9000]
    for r,X in enumerate((D['X0'],D['X'])):
        for a,(i,j,sg,t) in zip(ax[r],((0,1,1,'davanti'),(2,1,-1,'lato'),(0,1,-1,'dietro'),(0,2,1,'alto'))):
            a.scatter(sg*T.co[k,i],T.co[k,j],s=.3,c='#999'); m=np.ones(len(X),bool)
            if t=='davanti': m=D['X'][:,18,2]>-30
            if t=='dietro': m=D['X'][:,18,2]<0
            if t=='lato': m=D['lato']>0
            seg=np.stack([sg*X[m][...,i],X[m][...,j]],-1); a.add_collection(LineCollection(seg,lw=.45,colors=plt.cm.viridis(np.clip(D['u'][m]*.5+.5,0,1)),alpha=.7)); a.set_aspect('equal'); a.set_xlim(-230,230); a.set_ylim((-420,190) if j==1 else (-200,200)); a.set_title(t+(' pettinata' if r==0 else ' simulata'))
    plt.tight_layout(); plt.savefig('guide.png',dpi=70); np.savez('guide.npz',**{k:v for k,v in D.items() if isinstance(v,np.ndarray)})
