# Dalle guide simulate ai capelli: ciocche grandi/medie/fini, onde per ciocca, capelli che sfuggono, attaccatura e peluzzi.
from chioma import *
from capelli3 import _camp,_pettina
@nb.njit(cache=True,parallel=True,fastmath=True)
def _interp(X,ro,rg_,idx,W,Lf,out):
    """ogni capello = radice + media pesata delle guide, accorciato a Lf (frazione della lunghezza)"""
    n,K,_=out.shape; m=idx.shape[1]
    for s in nb.prange(n):
        for i in range(K):
            u=i*Lf[s]; a=int(u); a=min(a,K-2); w=u-a; x=0.; y=0.; z=0.
            for j in range(m):
                g=idx[s,j]; k=W[s,j]; x+=k*((X[g,a,0]*(1-w)+X[g,a+1,0]*w)-X[g,0,0]); y+=k*((X[g,a,1]*(1-w)+X[g,a+1,1]*w)-X[g,0,1]); z+=k*((X[g,a,2]*(1-w)+X[g,a+1,2]*w)-X[g,0,2])
            out[s,i,0]=ro[s,0]+x; out[s,i,1]=ro[s,1]+y; out[s,i,2]=ro[s,2]+z
@nb.njit(cache=True,parallel=True,fastmath=True)
def _verso(P,cen,k,ds):
    """avvicina ogni capello al capello-centro del suo gruppo, alla stessa distanza dalla radice (cosi' le punte restano sfilate)"""
    n,K,_=P.shape; Q=P.copy()
    for s in nb.prange(n):
        c=cen[s]; r=ds[s]/ds[c]
        if c==s: continue
        for i in range(K):
            u=i*r; a=min(int(u),K-2); w=u-a
            for d in range(3): P[s,i,d]+=(Q[c,a,d]*(1-w)+Q[c,a+1,d]*w-Q[s,i,d])*k[s,i]
@nb.njit(cache=True,parallel=True,fastmath=True)
def _campiona(A,b,r,out):
    """A (nc,K,3) valori lungo la ciocca -> per ogni capello, alla sua distanza dalla radice"""
    n,K,_=out.shape
    for s in nb.prange(n):
        for i in range(K):
            u=i*r[s]; a=min(int(u),K-2); w=min(u-a,1.)
            for d in range(3): out[s,i,d]=A[b[s],a,d]*(1-w)+A[b[s],a+1,d]*w
@nb.njit(cache=True,parallel=True,fastmath=True)
def _urti(P,f,o,h,m0,da):
    """fuori dal corpo, con spinte limitate e distribuite lungo il capello (niente segmenti stirati)"""
    n,K,_=P.shape
    for s in nb.prange(n):
        D=np.zeros((K,3))
        for it in range(3):
            for i in range(da,K):
                val,nx,ny,nz=_camp(f,o,h,P[s,i,0],P[s,i,1],P[s,i,2]); m=min(m0[s]*min(1.,i/4.)-val,9.)
                if m>0: D[i,0]=nx*m; D[i,1]=ny*m; D[i,2]=nz*m
                else: D[i,0]=0.; D[i,1]=0.; D[i,2]=0.
            for i in range(da,K):
                a=max(i-1,da); b=min(i+1,K-1)
                for c in range(3):
                    v=.25*D[a,c]+.5*D[i,c]+.25*D[b,c]; w=D[i,c]; P[s,i,c]+=w if abs(w)>abs(v) else v
def telaio(C,i0=12):
    """assi laterale/in fuori lungo ogni ciocca, trasportati in parallelo: niente ribaltamenti quando la ciocca si appoggia sulle spalle"""
    tg=norm(np.gradient(C,axis=1)); n,K,_=C.shape; O=np.zeros_like(C); o=C[:,i0]-np.array([0,0,-22.]); o[:,1]=0; o-=(o*tg[:,i0]).sum(1,keepdims=True)*tg[:,i0]; O[:,i0]=norm(o)
    for r in (range(i0+1,K),range(i0-1,-1,-1)):
        q=O[:,i0]
        for i in r: q=q-(q*tg[:,i]).sum(1,keepdims=True)*tg[:,i]; q=norm(q); O[:,i]=q
    return np.cross(tg,O),O
def liscio1(n,K,rg,lam,ds):
    """rumore morbido lungo il capello: (n,K,3) con lunghezza d'onda ~lam mm"""
    from scipy.ndimage import gaussian_filter1d as g1
    a=g1(rg.standard_normal((n,K,3)).astype('f4'),max(lam/ds/5,.6),axis=1,mode='nearest'); return a/(a.std()+1e-9)
def gruppi(Q,n,rg,ds=None):
    """n centri scelti a caso tra i capelli, ognuno va al piu' vicino"""
    c=rg.choice(len(Q),n,replace=False); g=cKDTree(Q[c]).query(Q,workers=-1)[1]
    if ds is None: return c[g]
    o=np.lexsort((ds,g)); fine=np.r_[np.where(np.diff(g[o]))[0],len(o)-1]; m=np.zeros(n,int); m[g[o[fine]]]=o[fine]; return m[g]                      # centro = il piu' lungo del gruppo
def capelli(T,D,campo,n=60000,seme=21,onda=12.,lam=118.,frizz=.24,fly=.030,grana=1.,nbig=170,nmed=1300,sfase=.35,grad=.018,stretta=1.,mossa=.0,sfila=.34,ondine=1.9,lam_o=70.,vena=0.,vena_f=0.,filo=(.45,.35,.12)):
    rg=np.random.default_rng(seme); p,no,ca=radici(T,n,rg); X=D['X'].astype('f4'); K=X.shape[1]
    # guide vicine dalla stessa parte della riga e che vanno nello stesso posto
    pl=D['inv'](p); lato=np.where(pl[:,0]-RIGA(np.clip(pl[:,2],-60,90))+rg.normal(0,.7,n)>0,1.,-1.); idx=np.zeros((n,5),'i8'); d=np.zeros((n,5))
    for s in (1,-1): g=np.where(D['lato']==s)[0]; k=lato==s; dd,ii=cKDTree(D['ca'][g]).query(ca[k],5,workers=-1); idx[k]=g[ii]; d[k]=dd
    W=1/(d+1.5)**2; fine=X[:,int(K*.8)]; W*=np.linalg.norm(fine[idx]-fine[idx[:,:1]],axis=2)<38; W*=D['cl'][idx]==D['cl'][idx[:,:1]]; W/=W.sum(1,keepdims=True)
    Lf=1-sfila*rg.random(n)**1.35-.30*(rg.random(n)<.12)*rg.random(n); P=np.zeros((n,K,3),'f4'); _interp(X,p.astype('f4'),None,idx,W.astype('f4'),Lf.astype('f4'),P); ds=(D['ds'][idx[:,0]]*Lf); s=(ds[:,None]*np.arange(K)).astype('f4'); t=np.linspace(0,1,K,dtype='f4')[None]
    # ciocche: grandi -> medie -> fini
    m=P[:,int(K*.62)]; q=P[:,int(K*.30)]; Q=np.c_[m,.55*q]; d1=ds.astype('f8'); big=gruppi(Q,nbig,rg,d1); med=gruppi(np.c_[m,.8*q,(big%997)[:,None]*30.],nmed,rg,d1); fin=gruppi(np.c_[m,1.0*q,(med%997)[:,None]*30.],n//7,rg,d1)
    var=rg.uniform(.75,1.15,n)[big][:,None]; kb=stretta*(.62*var*ss(60,300,s)*(.55+.45*t)+.30*ss(.62,1.,t)); km=(.34*ss(12,60,s)+.36*ss(60,240,s)+.20*ss(.70,1.,t))*rg.uniform(.75,1.1,n)[med][:,None]; kf=filo[0]*ss(5,40 if filo[0]<.6 else 24,s)+filo[1]*ss(60,240,s)+filo[2]*ss(.8,1.,t)
    _verso(P,fin,kf.astype('f4'),d1); _verso(P,med,np.clip(km,0,.93).astype('f4'),d1); _verso(P,big,np.clip(kb,0,.93).astype('f4'),d1)
    # onde: per ciocca, laterali lungo il "velo" di capelli e un po' in fuori
    cb=np.unique(big); mm=P[:,int(K*.62)]; fase=2.6*N3(mm[cb],70,40)+rg.normal(0,sfase,len(cb)); lm=lam*rg.uniform(.90,1.12,len(cb)); am=onda*rg.uniform(.70,1.25,len(cb)); inv=np.zeros(n,int); inv[cb]=np.arange(len(cb)); b=inv[big]
    lat,out=telaio(P[cb].astype('f8')); r_=(d1/d1[cb][b]); la,ou,C=[np.zeros_like(P) for _ in range(3)]; _campiona(lat.astype('f4'),b,r_,la); _campiona(out.astype('f4'),b,r_,ou); _campiona(P[cb],b,r_,C); lat,out=la,ou
    A=(am[b][:,None]*ss(60,210,s)*(.80+.45*t)); lmv=lm[b][:,None]*(1.12-.30*t); fr=np.cumsum(ds[:,None]/lmv,1)*2*np.pi; gr=np.clip(((P-C)*lat).sum(2)*grad,-1.2,1.2); ph=fr+fase[b][:,None]+gr+rg.normal(0,.10,n)[:,None]+(mossa*rg.normal(0,1,n)[med])[:,None]*ss(60,260,s)
    P+=((A*np.sin(ph))[...,None]*lat+(A*.62*np.cos(ph))[...,None]*out).astype('f4')
    # irregolarita': per ciocca media, per capello, e quelli che sfuggono
    dsm=float(ds.mean()); u=np.unique(med); iv=np.zeros(n,int); iv[u]=np.arange(len(u)); nm=liscio1(len(u),K,rg,lam_o,dsm); P+=nm[iv[med]]*(ondine*ss(30,220,s))[...,None]
    if vena: n2=liscio1(len(u),K,rg,62,dsm); P+=n2[iv[med]]*(vena*ss(6,45,s))[...,None]                                  # piccole pendenze diverse da ciocca a ciocca gia' vicino alla radice: il riflesso si spezza in fili
    if vena_f: u2=np.unique(fin); i2=np.zeros(n,int); i2[u2]=np.arange(len(u2)); n3=liscio1(len(u2),K,rg,28,dsm); P+=n3[i2[fin]]*(vena_f*ss(4,30,s))[...,None]
    P+=liscio1(n,K,rg,26,dsm)*(frizz*ss(5,90,s)*rg.gamma(2.,.5,n)[:,None])[...,None]
    e=rg.random(n)<fly; ne=int(e.sum()); giu=1-.80*ss(150,330,s[e]); w=liscio1(ne,K,rg,95,dsm)*rg.uniform(3,11,ne)[:,None,None]+liscio1(ne,K,rg,34,dsm)*rg.uniform(.8,2.6,ne)[:,None,None]; P[e]+=w*(ss(8,190,s[e])*giu)[...,None]+out[e]*(rg.gamma(1.6,3.4,ne)[:,None]*ss(5,120,s[e])*giu)[...,None]
    _urti(P,campo.f,campo.o.astype('f8'),campo.h,(.5+1.5*rg.random(n)).astype('f4'),1); R_=(grana*rg.uniform(.036,.050,n)[:,None]*(1-.82*ss(.86,1.,t))*(.80+.20*ss(0,.03,t))).astype('f4')
    tinta=np.clip(.5+.18*rg.standard_normal(n)+.16*rg.standard_normal(n)[big],0,1); return P,R_,tinta,s
def corti(T,D,campo,n=2600,seme=5,grana=1.):
    """capelli corti: spezzati in cima e lungo la riga, peluzzi d'attaccatura sulla fronte e alle tempie"""
    rg=np.random.default_rng(seme); out=[]; K=14; c=T.can
    bordo=np.exp(-((T.cap-.45)/.22)**2)*ss(.08,.22,T.cap)*(c[:,2]>-35); w=(T.cap>.6)*1.
    for kind,m,a,b,r in (('attaccatura',int(n*.70),9,34,.021),('spezzati',int(n*.30),18,70,.028)):
        p,no,ca,_=T.semina(np.clip(bordo if kind=='attaccatura' else w,0,1),m,rg); pl=D['inv'](p); lato=np.where(pl[:,0]-RIGA(np.clip(pl[:,2],-60,90))>0,1.,-1.); X=D['X'].astype('f4'); g=cKDTree(D['ca']).query(ca)[1]; fl=norm(X[g,4]-X[g,0]); ex=D['R']@np.array([1.,0,0])
        L=rg.uniform(a,b,m)*(.6+.4*rg.random(m)); up=.55 if kind=='attaccatura' else .75; d0=norm(fl*1.1+no*up*rg.uniform(.2,1.0,m)[:,None]+rg.normal(0,.22,(m,3))); g_=np.array([0,-1.,0]); P=np.zeros((m,K,3)); P[:,0]=p; d=d0; ax=norm(rg.standard_normal((m,3))); cu=rg.normal(0,.10,m)
        for i in range(1,K): d=norm(d+.11*fl*(L/40)[:,None]**.5+g_*.05*(L/40)[:,None]+np.cross(ax,d)*cu[:,None]+rg.normal(0,.03,(m,3))); P[:,i]=P[:,i-1]+d*(L/(K-1))[:,None]
        P=P.astype('f4'); _urti(P,campo.f,campo.o.astype('f8'),campo.h,np.full(m,.35,'f4'),1); t=np.linspace(0,1,K)[None]; out.append((P,(grana*r*rg.uniform(.75,1.2,m)[:,None]*(1-.85*t**1.5)).astype('f4')))
    return out
def ciuffi(T,D,campo,seme=8,grana=1.,dis=None):
    """poche ciocche sottili che scappano dalla pettinatura e incorniciano il viso. dis = [(lato, azimut radice, altezza y radice, lunghezza mm, quanti capelli, in avanti, curva)]"""
    rg=np.random.default_rng(seme); R_,t_=D['R'],D['t']; K=40; out=[]; pl=D['inv'](T.co); no=T.nn@R_; su=T.cap>.30; C=T.can; az=np.degrees(np.arctan2(C[:,0],C[:,2]-15))
    dis=dis or [(-1,40,82,245,34,.42,1.),(-1,54,68,205,16,.30,-1.),(1,46,76,235,30,.34,1.),(1,58,62,180,12,.22,-1.)]
    for sg,a,y,L,m,av,cu in dis:
        cand=np.where(su&(np.abs(az-sg*a)<14)&(np.abs(C[:,1]-y)<16))[0]
        if not len(cand): continue
        i0=cand[np.argmin(((C[cand]-C[cand].mean(0))**2).sum(1))]; near=cand[cKDTree(C[cand]).query(C[i0],k=min(len(cand),260))[1]]; r=near[rg.integers(0,len(near),m)]; ds=L/(K-1); p=pl[i0].copy(); n0=no[i0]; d=norm((n0*.75+np.array([sg*.55,-.05,av*.35]))[None])[0]; Q=[p.copy()]; g=R_.T@np.array([0,-1.,0])
        for i in range(1,K):                                             # curva centrale: esce, si arcua, scende accanto alla guancia
            s_=i*ds; w=t_+R_@p; val,nx,ny,nz=_camp(campo.f,campo.o.astype('f8'),campo.h,*w); nn=np.array([nx,ny,nz])@R_; dist=5.+7.*ss(20,90,s_)-3.*ss(130,230,s_); v=g*(.18+1.1*ss(8,80,s_))+np.array([sg*.16*(1-ss(40,110,s_)),0,av*.30*(1-ss(30,120,s_))])+nn*np.clip((dist-val)/9.,-.55,1.2); d=norm((d*.80+v*.24)[None])[0]; p=p+d*ds; Q.append(p.copy())
        Q=np.array(Q); s_=np.linspace(0,L,K); la,ou=telaio(Q[None],i0=8); amp=7.5*ss(45,150,s_); fr=2*np.pi*s_/96+(0 if cu>0 else np.pi); Q=Q+la[0]*(amp*np.sin(fr))[:,None]+ou[0]*(amp*.45*np.cos(fr))[:,None]
        off=pl[r]-pl[i0]; ap=rg.normal(0,1,(m,2)); ven=(1-ss(0,60,s_))[None,:,None]; larg=(1.4+1.9*np.sin(np.pi*np.clip(s_/L,0,1)))*(1-.55*ss(.7*L,L,s_)); P=Q[None]+off[:,None]*ven+(ap[:,:1]*larg)[...,None]*la+(ap[:,1:]*larg*.6)[...,None]*ou+liscio1(m,K,rg,60,ds)*(1.3*ss(20,140,s_))[None,:,None]+liscio1(m,K,rg,24,ds)*.22
        P=(P@R_.T+t_).astype('f4'); P=accorcia(P,1-.38*rg.random(m)**1.4); _urti(P,campo.f,campo.o.astype('f8'),campo.h,np.full(m,.8,'f4'),1); tt=np.linspace(0,1,K)[None]; out.append((P,(grana*rg.uniform(.034,.046,m)[:,None]*(1-.80*ss(.80,1.,tt))).astype('f4')))
    return out
def accorcia(P,f):
    """taglia ogni capello alla frazione f della sua lunghezza"""
    n,K,_=P.shape; u=np.arange(K)[None]*f[:,None]; a=np.minimum(u.astype(int),K-2); w=(u-a)[...,None]; i=np.arange(n)[:,None]; return (P[i,a]*(1-w)+P[i,a+1]*w).astype('f4')
def materiale(nome='capelli',mel=.80,ross=.42,ruv=.24,rad=.34,punte=.13,var=.10):
    """Principled Hair (Chiang): castano scuro caldo, punte un po' piu' chiare"""
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); nd=nt.nodes.new; L=nt.links.new; o=nd('ShaderNodeOutputMaterial'); h=nd('ShaderNodeBsdfHairPrincipled'); h.model='CHIANG'; h.parametrization='MELANIN'; L(h.outputs[0],o.inputs[0])
    h.inputs['Roughness'].default_value=ruv; h.inputs['Radial Roughness'].default_value=rad; h.inputs['Melanin Redness'].default_value=ross; h.inputs['Coat'].default_value=.0; h.inputs['Random Roughness'].default_value=.20; h.inputs['IOR'].default_value=1.55; h.inputs['Offset'].default_value=math.radians(2.5)
    ci=nd('ShaderNodeHairInfo'); at=nd('ShaderNodeAttribute'); at.attribute_name='tinta'; at.attribute_type='GEOMETRY'; k=ma(nt,'ADD',ma(nt,'SUBTRACT',mel+var*.5,ma(nt,'MULTIPLY',at.outputs['Fac'],var)),ma(nt,'MULTIPLY',ma(nt,'POWER',ci.outputs['Intercept'],1.6),-punte)); L(k,h.inputs['Melanin']); return m
def metti(T,D,campo,n=60000,grana=1.,mt=None,**k):
    mt=mt or materiale(); P,R_,ti,s=capelli(T,D,campo,n,grana=grana,**k); o=curve('capelli',P,R_,mt,attrs={'tinta':ti}); S=bpy.context.scene; S.cycles_curves.shape='RIBBONS'; S.cycles_curves.subdivisions=3
    for i,(q,r) in enumerate(corti(T,D,campo,grana=grana)+ciuffi(T,D,campo,grana=grana)): curve('corti%d'%i,q,r,mt,attrs={'tinta':np.full(len(q),.75)})
    return P
