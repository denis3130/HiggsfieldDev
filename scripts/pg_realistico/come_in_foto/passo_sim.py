# Fa cadere i jeans sul passo e scrive passo.pkl: passo_sim.py uscita.pkl [json]
import sys; A_=sys.argv[:]; sys.argv=['x']
from figura_intera import *; import passo as PA, pickle, cade as CD; from vestito import TERRA0
from scipy.ndimage import distance_transform_edt as edt, binary_fill_holes as riempi, binary_closing
def stivale_griglia(W,F,passo=3.,bordo=8,alto=0.):
    """campo di distanza (m) dello stivale fermo, chiuso in alto"""
    from uvcap import normali; q=[W[F].mean(1)]; 
    for _ in range(2): pass
    T=W[F]; r=np.random.default_rng(0); n=max(1,int(np.ceil(6))); b=r.random((len(F),n,2)); b=np.where(b.sum(2,keepdims=True)>1,1-b,b); p=(T[:,None,0]*(1-b.sum(2))[...,None]+T[:,None,1]*b[...,:1]+T[:,None,2]*b[...,1:]).reshape(-1,3); p=np.concatenate([p,W[np.unique(F)]]); o=p.min(0)-bordo*passo; n=np.ceil((p.max(0)-o)/passo).astype(int)+bordo+3; n[1]+=(int(70/passo) if alto else 0); G=np.zeros(n,bool); i=((p-o)/passo+.5).astype(int); G[i[:,0],i[:,1],i[:,2]]=True; G=binary_closing(np.pad(G,6),iterations=2)[6:-6,6:-6,6:-6]
    for y in range(G.shape[1]): G[:,y]=riempi(G[:,y])
    if alto: y1=int((TERRA0+alto-o[1])/passo); G[:,y1:]=G[:,y1-1:y1]                                       # il gambale continua verso l'alto come una colonna: la stoffa non si impiglia sull'orlo
    d=(edt(~G)-edt(G)+np.where(G,.5,-.5))*passo; return (d/1000).astype('f8'),o/1000
def tappa(V,F,C):
    """chiude i varchi piccoli (le tasche): ventaglio dal centro del bordo"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); ce=np.concatenate([C[:,[0,1]],C[:,[1,2]],C[:,[2,0]]]); s=np.sort(e,1); u,inv,c=np.unique(s,axis=0,return_inverse=True,return_counts=True); b=np.flatnonzero(c[inv.ravel()]==1); suc={int(e[i,0]):(int(e[i,1]),i) for i in b}; visti=set(); V=list(V); F2=[]; C2=[]
    for a in list(suc):
        if a in visti: continue
        giro_=[]; x=a
        while x in suc and x not in visti: visti.add(x); giro_.append(suc[x][1]); x=suc[x][0]
        P=np.array([V[int(e[i,0])] for i in giro_])
        if x==a and P[:,1].min()>-1000 and len(giro_)>40:                                                  # bordo in vita: le tacche che scendono sotto la fascia (le tasche) si riempiono
            liv=np.median(P[:,1])-14; giu=P[:,1]<liv; r=len(P); st=[i for i in range(r) if giu[i] and not giu[i-1]]
            for i0 in st:
                q=[(i0-1)%r]; j=i0
                while giu[j%r]: q.append(j%r); j+=1
                q.append(j%r); idx=[int(e[giro_[z],0]) for z in q]; uvq=[ce[giro_[z],0] for z in q]; k=len(V); V.append(np.mean([V[z] for z in idx],0)); m=np.mean(uvq,0)
                for z in range(len(idx)-1): F2.append([idx[z+1],idx[z],k]); C2.append([ce[giro_[q[z]],1],ce[giro_[q[z]],0],m if np.linalg.norm(m-uvq[z])<.15 else ce[giro_[q[z]]].mean(0)])
                F2.append([idx[0],idx[-1],k]); C2.append([uvq[0],uvq[-1],m]); print('tacca riempita',len(idx),np.round(V[k]))
            continue
        lu=np.linalg.norm(np.roll(P,-1,0)-P,axis=1).sum()
        if x!=a or lu>420 or P[:,1].min()<-1000: print('bordo lasciato',len(giro_),round(float(lu)),P[:,1].mean().round()); continue
        k=len(V); V.append(P.mean(0)); m=np.mean([ce[i,0] for i in giro_],0); print('varco chiuso',len(giro_),round(float(lu)),P.mean(0).round())
        for i in giro_: F2.append([e[i,1],e[i,0],k]); C2.append([ce[i,1],ce[i,0],m if np.linalg.norm(m-ce[i,0])<.15 else ce[i].mean(0)])
    return np.array(V),np.concatenate([F,np.array(F2,F.dtype).reshape(-1,3)]),np.concatenate([C,np.array(C2).reshape(-1,3,C.shape[2])])
def accorcia(V,F,C,isole,corto,scala=2745.,y0=-1120.):
    """cartamodello piu' corto sotto il ginocchio: restituisce le uv da usare solo per le lunghezze"""
    D=C.copy()
    for k in np.unique(isole):
        f=np.flatnonzero(isole==k); y=V[F[f],1].ravel(); uv=C[f].reshape(-1,2); m=(y<-760)&(y>-1330); A=np.c_[uv,np.ones(len(uv))]; g=np.linalg.lstsq(A[m],y[m],rcond=None)[0]; n=g[:2]/np.linalg.norm(g[:2]); t=uv@n*scala; tk=np.median(t[np.abs(y-y0)<25]); ta=np.median(t[np.abs(y+742)<20]); print('pannello',k,'direzione',n.round(3),'mm di tessuto per mm',round(float(np.linalg.norm(g[:2])/scala),3),'anca->orlo',round(float(ta-t.min())),'ginocchio->orlo',round(float(tk-t.min()))); lato_='L' if V[F[f],0].mean()>0 else 'R'; co_=corto[lato_] if isinstance(corto,dict) else corto; print('   gamba',lato_,'accorcia',co_); d=np.minimum(t-tk,0)*(-co_); D[f]=(uv+n*(d/scala)[:,None]).reshape(-1,3,2)
    return D
def bacino_raggi(V,na=72,ny=42,centro=(-4.,-12.),dentro=4.):
    """quanto e' largo il bacino sotto la stoffa ferma: raggio (m) per quota (passo 5 mm da -600) e angolo; in basso si stringe e lascia il posto alle cosce"""
    from scipy.ndimage import gaussian_filter as G; q=V[(V[:,1]<-590)&(V[:,1]>-820)]; a=np.arctan2(q[:,0]-centro[0],q[:,2]-centro[1]); r=np.hypot(q[:,0]-centro[0],q[:,2]-centro[1]); R=np.full((ny,na),np.nan)
    for i in range(ny):
        y=-600-5*i; m=np.abs(q[:,1]-y)<9
        for j in range(na): d=np.abs((a-(-np.pi+(j)*2*np.pi/na)+np.pi)%(2*np.pi)-np.pi)<.14; k=m&d; R[i,j]=np.percentile(r[k],20) if k.sum()>1 else np.nan
    for i in range(ny): R[i]=np.where(np.isnan(R[i]),np.nanmedian(R[i]),R[i])
    R=G(R,(1.5,1.2),mode=('nearest','wrap'))-dentro; y=-600-5*np.arange(ny); return (R*(1-.55*ss(-722,-800,y))[:,None])/1000
def prepara(giro,orl,corto=.09):
    V,F,C,resto=PA.guscio(orl,giro); J,FJ,UJ,OJ,s,n=resto; e=C.reshape(-1,2); 
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc; q=np.round(e/2e-5).astype('i8'); _,iv=np.unique(q,axis=0,return_inverse=True); iv=iv.ravel().reshape(-1,3); m=iv.max()+1; g=sp.coo_matrix((np.ones(2*len(iv)),(np.r_[iv[:,0],iv[:,1]],np.r_[iv[:,1],iv[:,2]])),shape=(m,m)); _,l=cc(g,directed=False); isole=l[iv[:,0]]; k,c=np.unique(isole,return_counts=True); print('isole uv',dict(zip(k[c>200].tolist(),c[c>200].tolist())),'piccole',int((c<=200).sum())); D=accorcia(V,F,C,isole,corto) if corto else C.copy()
    n0=len(F); V,F,C2=tappa(V,F,np.concatenate([C,D],2)); return V,F,C2[...,:2],C2[...,2:],resto
def simula(V,F,C,D,giro=16.,p=PA.PASSO2,muovi=1.1,ferma=1.4,sotto=700,B=1.6e-4,massa=.40,rigido=2.5e3,scala=2745.,mu=.35,spess=.0050,smorza=.6,livelli=1,da=None,aria=.0022,g=9.81,itl=4,itp=1,tir=1.,log=True,extra=None):
    """livelli: quante volte si suddivide il guscio; da: posizioni di partenza (gia' in posa) per il giro fine"""
    X=V.copy(); 
    CD2=np.concatenate([C,D],2)
    for _ in range(livelli): X,F,CD2=PA.loop(X,F,CD2)
    C,D=CD2[...,:2],CD2[...,2:]
    rip=X.copy(); E,L,Q,K,A2,A=CD.struttura(F,D,scala/1000.); n=len(X); ar=np.zeros(n); np.add.at(ar,F.ravel(),np.repeat(A/3,3)); m=ar*massa; W=1/np.maximum(m,1e-9); pin=ss(-694,-650,rip[:,1]); fermo=pin>.98; W[fermo]=0; vie,vin=CD.anelli(n,E); TE,TL=CD.lunghi(F,D,scala/1000.); TL=TL*tir; print('tiranti',len(TE)); rg=np.random.default_rng(1); oe,oq=rg.permutation(len(E)),rg.permutation(len(Q)); ot=np.argsort(-TL,kind='stable'); dt=1./sotto; al=1/(rigido*.5)/dt**2*0+1/(rigido*20)/dt**2*1e-2; ab=A2/(3*B)/dt**2
    print('punti',n,'lati',len(E),'lato medio mm',round(float(L.mean()*1000),2),'massa',round(float(m.sum()),2),'stiramento iniziale %',np.percentile(np.linalg.norm(rip[E[:,0]]-rip[E[:,1]],axis=1)/1000/L*100-100,[5,50,95]).round(1),flush=True)
    T=PA.RAGGI.copy()/1000; T=np.stack([T[:,0],T[:,1],T[:,2],T[:,3]-.006],1); h0=np.array([PA.osso(l,'anca') for l in 'LR'])/1000; k0=np.array([PA.osso(l,'gin') for l in 'LR'])/1000; c0=np.array([PA.osso(l,'cav') for l in 'LR'])/1000; cx=np.array([[[-.69,h0[l,0]],[h0[l,1]-1e-4,h0[l,0]],[k0[l,1],k0[l,0]],[c0[l,1],c0[l,0]]] for l in range(2)])
    ST=[(W_+[PA.SK['x0'],0,0],F_) for W_,F_,U_ in PA.VE.stivali(giro=0.)]; GR=[stivale_griglia(w_,f_,alto=205.) for w_,f_ in ST]; sh=np.max([q[0].shape for q in GR],0); BG=np.full((2,)+tuple(sh),.05); [BG.__setitem__((l,)+tuple(slice(0,z) for z in GR[l][0].shape),GR[l][0]) for l in range(2)]; Bo=np.array([q[1] for q in GR])
    def stato(u):
        o=[PA.ossa(l,u,p) for l in 'LR']; h=np.array([x[0] for x in o])/1000; k=np.array([x[1] for x in o])/1000; R=np.array([x[3] for x in o]); Rs=np.array([x[4] for x in o]); BR=[];Bt=[]
        for l in 'LR': e=np.array([[0,0,0],[1,0,0],[0,1,0],[0,0,1.]])*100; q=PA.piede(e,l,u,p,True); M=((q[1:]-q[0])/100).T; BR.append(M); Bt.append(q[0]/1000)
        GL=[]
        for i,l in enumerate('LR'): gl=np.array([[PA.SX[l]*66+PA.SK['x0'],-735.,-48.]]); gl=(PA.bacino(gl,u,p)*.6+PA.gamba(gl,l,u,p)*.4)[0]/1000; kn=k[i]+Rs[i]@np.array([0,0.004,.006]); GL.append([[*kn,.0525],[*gl,.064]])
        e=np.array([[0,0,0],[1,0,0],[0,1,0],[0,0,1.]])*100+[-4.,-700.,-12.]; q=PA.bacino(e,u,p); return h,k,R,Rs,np.array(BR),np.array(Bt),np.array(GL),(PA.TERRA0+p['suolo']*u)/1000,((q[1:]-q[0])/100).T,np.array([[-4.,-700.,-12.],q[0]])/1000
    X=(X if da is None else da)/1000.; X=X.astype('f8'); Ve=np.zeros_like(X); BC=bacino_raggi(rip); tm=0. if da is not None else muovi; N=int((tm+ferma)*sotto); s0=stato(0. if da is None else 1.); PIN=lambda u: PA.bacino(rip,u,p)/1000; pinw=(pin**2*.2)[:,None]; t0=time.time(); PA_=np.empty((0,2),'i4'); u1=0. if da is None else 1.; tgt=PIN(u1); ug=u1
    for it in range(N):
        t=(it+1)*dt; u=float(ss(0,1,min(t/tm,1))) if tm>0 else 1.; s=stato(u) if (u!=u1) else s0; h,k,R,Rs,BR,Bt,GL,su,BM,Bc=s; vb=np.zeros((2,4,3)); 
        if u!=u1: vb[:,0]=((h+k)-(s0[0]+s0[1]))/2; vb[:,1]=((k+Bt)-(s0[1]+s0[5]))/2; vb[:,1]=(k-s0[1])*.5+(Bt-s0[5])*.5; vb[:,2]=Bt-s0[5]; vb[:,3,1]=su-s0[7]
        if abs(u-ug)>.002 or (u==1. and ug!=1.): tgt=PIN(u); ug=u
        X0=X.copy(); Ve*=math.exp(-smorza*dt*(1. if t<tm else 3.)); Ve[:,1]-=g*dt; X=X+Ve*dt; X[fermo]=tgt[fermo]; X+=(tgt-X)*pinw
        if it%6==0: PA_=CD.vicini(X,spess*1.5,vie,vin,2000000)
        
        CD.tiranti(X,W,TE,TL,ot)
        for j in range(itl): CD.lati(X,W,E,L,al,oe if (it+j)%2 else oe[::-1])
        for j in range(itp): CD.pieghe(X,W,Q,K,ab,oq if (it+j)%2 else oq[::-1])
        X=extra(X,it/max(N-1,1)) if extra is not None else X; CD.tiranti(X,W,TE,TL,ot[::-1]); CD.lati(X,W,E,L,al,oe); CD.respingi(X,X0,W,PA_,spess,.3); CD.corpo(X,X0,W,T,h0,k0,h,k,R,Rs,cx,BC,BM,Bc,GL,su,mu,BG,Bo,.003,BR,Bt,vb,aria); Ve=(X-X0)/dt; v=np.linalg.norm(Ve,axis=1); Ve*=np.minimum(1,2.5/np.maximum(v,1e-9))[:,None]; s0=s; u1=u
        if log and (it+1)%(sotto//4)==0: st=np.linalg.norm(X[E[:,0]]-X[E[:,1]],axis=1)/L; print('t',round(t,2),'u',round(u,2),'velocita mm/s',round(float(np.median(v)*1000),1),round(float(np.percentile(v,99)*1000)),'stiramento %',np.percentile(st*100-100,[5,50,95]).round(2),'coppie',len(PA_),'min y',round(float(X[:,1].min()*1000)),'s',round(time.time()-t0,1),flush=True)
    return X*1000,F,C,rip,ST
if __name__=='__main__':
    c=dict(FIG); k=json.loads(A_[2]) if len(A_)>2 and A_[2] else {}; MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=(-7.,0.),R=(-11.,4.)); MAG['giro']=c['giro']; MAG['alto']=-86.; Vm,Fm,Fi,Um=maglione(); Vm=stringi_polsi(Vm,Fm,Um); corto=k.pop('corto',.09); fine=k.pop('fine',0); V,F,C,D,resto=prepara(c['giro'],None,corto)
    X,F1,C1,rip,ST=simula(V,F,C,D,**k)
    if fine: Y,_=PA.loop(X,F1); X,F1,C1,rip,ST=simula(V,F,C,D,**{**k,'livelli':2,'da':Y,'ferma':fine,'spess':.0030})
    GA={}
    for l in 'LR': i='LR'.index(l); G,FG=PA.malla_gamba(l); GA['gamba'+l]=(PA.gamba(G,l),FG); GA['stiv'+l]=(PA.piede(ST[i][0],l),ST[i][1])
    pickle.dump(dict(V0=V,F0=F,C0=C,X=X,F1=F1,C1=C1,rip=rip,GA=GA),open(A_[1],'wb')); print('fatto')
