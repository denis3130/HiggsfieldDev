# Lo strato davanti della chioma, ciocca per ciocca come nella foto di riferimento: direzione, densita' (dove si vede la fronte) e luccichii letti da flusso.py, poi appoggiati sul volume 3D della chioma.
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
import sys,json; from ciocche_mano import *; import flusso as FL, giu as GIU, frangia_mano as FM; from numba import njit
from skimage.draw import polygon as poli
# apertura del viso e del collo (px): qui niente capelli, tranne quelli disegnati a mano
VISO=TL.ciocche_foto__VISO
BORDO=TL.ciocche_foto__BORDO
FR_=dict(punte=.32,quanto=.97)                                        # frangia: quanto resta coperto in fondo alle punte, quanto in tutto
def bordi(y):
    """contorno sinistro e destro dei capelli (px) alle righe y"""
    ys=np.array(sorted(BORDO)); return np.interp(y,ys,[BORDO[k][0] for k in ys]),np.interp(y,ys,[BORDO[k][1] for k in ys])
_MA={}
def mappe():
    """dalla foto: a = quanto coprono i capelli (0..1), c2,s2 = direzione, fondo = luce senza le linee sottili, resto = quello che manca, cr = colore. Sotto y=960 direzione e copertura sono tracciate a mano (giu.py)"""
    if _MA: return _MA
    Z=np.load(f'{QUI}/flusso.npz'); I=np.asarray(Image.open(FL.FOTO_).convert('RGB')).astype(float)/255; H,W=I.shape[:2]; y,x=np.mgrid[0:H,0:W]; L=Z['L'].astype(float)
    gr=G(I[...,1],1.3)/np.maximum(G(I[...,0],1.3),.02); ac=np.clip((gr-.765)/(.955-.765),0,1); li=np.where(L<=.04045,L/12.92,((L+.055)/1.055)**2.4); pe=np.interp(y[:,0],[150,250,330,400,470,700,900],[.29,.32,.35,.38,.26,.19,.19])[:,None]; al=.80*np.clip(1-G(li,1.)/pe,0,1); a=np.clip(np.maximum(ac,al)+3.4*(G(L,3.5)-G(L,.8))*ss(1.05,.75,ac),0,1)          # colore neutro o piu' scuro della pelle = capelli
    la_=1-ss(385,430,x)*ss(815,775,x)*ss(440,400,y); a=a*(1-la_)+np.maximum(a,ss(.30,.62,G(a,7.)))*la_; from scipy.ndimage import distance_transform_edt as edt; m=np.zeros((H,W)); r,c=poli(*np.array(VISO,float)[:,::-1].T,shape=(H,W)); m[r,c]=1; di=edt(m<.5); fz=ss(385,430,x)*ss(815,775,x)*ss(470,440,y); sc_=np.clip((G(L,5.)-G(L,1.))/.05,-1,1); pi=ss(.45,.85,G(ac,5.)); rampa=(FR_['punte']+(1-FR_['punte'])*ss(0,58,di))*FR_['quanto']*(1-pi)+pi*(.45+.55*ss(0,20,di))
    a=a*(1-fz)+fz*np.clip(a*rampa+.34*sc_*ss(90,10,di)*(1-.5*pi),0,1)
    for q,k in zip(FM.ORLO,((372,392,550,564),(684,694,818,836))): q=np.array(q,float); yo=np.interp(x[0],q[:,0],q[:,1])[None]; w=ss(k[0],k[1],x)*ss(k[3],k[2],x)*ss(120,190,y)*ss(478,452,y); a=a*(1-w)+.985*ss(yo+7,yo-17,y)*w          # ai lati la frangia e' piena fino al bordo tracciato
    a=a*(1-G(m,1.2)); sx,dx=(k[:,None] for k in bordi(y[:,0])); a=a*ss(-5,3,x-sx)*ss(-5,3,dx-x); rc=ss(235,140,y); a=np.maximum(a,rc*ss(-3,3,x-sx)*ss(-3,3,dx-x)); c3,s3,a3=GIU.tutto(H,W); k=ss(955,1005,y); a=a*(1-k)+a3*k; a=a*(1-.72*GIU.maschera(GIU.FINESTRA,H,W,sf=4.)); th=Z['th'].astype(float); th[:14]=th[14]; c2,s2=np.cos(2*th)*(1-k)+c3*k,np.sin(2*th)*(1-k)+s3*k; n=np.hypot(c2,s2)+1e-9
    E=np.load(f'{QUI}/emissione.npz')['E'].astype('f4'); _MA.update(a=a.astype('f4'),c2=(c2/n).astype('f4'),s2=(s2/n).astype('f4'),L=L.astype('f4'),**luci(E,a,(x>sx+5)&(x<dx-5)&(y<1118))); return _MA
from PIL import Image
def luci(E,a,dentro):
    """E = luce lineare che, sviluppata, da' la foto (inverti.py). fondo = morbida, senza linee sottili, e continuata oltre il bordo dei capelli; resto = le linee; ombra = i capelli piu' scuri nei punti radi; cr = colore"""
    from scipy.ndimage import grey_opening as ap, minimum_filter as mf; p=np.array([.2126,.7152,.0722]); l=E@p; q=G(np.minimum(ap(l,size=(5,5)),G(l,3.)),1.); from scipy.ndimage import distance_transform_edt as edt, percentile_filter as pf; yy=np.arange(l.shape[0])[:,None]; u=G(ss(46,16,edt((a>.62)&dentro)),4.)*ss(600,700,yy)*(1-ss(1060,1090,yy)); q0=q; q=q*(1-u)+np.minimum(np.minimum(q,1.2*G(pf(l,22,size=(13,13)),3.)),.042)*u; m=((a>.62)&dentro&(G(l,4.)<.34)).astype(float); m=mf(m,5); r=np.full(l.shape,.05)
    for s in (60,20,7,2.5): w=G(m,s); k=ss(.03,.4,w); r=r*(1-k)+G(q*m,s)/np.maximum(w,1e-6)*k
    ms=G(m,1.5)*m; f=r*(1-ms)+q*ms; sc=np.exp(-(l/.10)**2)*ss(.80,.99,a)*dentro+1e-5*np.clip(a,0,1)**6*dentro+1e-9; c=np.stack([G(E[...,k]*sc,5.)/G(sc,5.) for k in range(3)],-1)+.002; c/=(c@p)[...,None]; return dict(fondo=f.astype('f4'),resto=((np.maximum(l-q0,0)*(1-u)+1.5*np.maximum(l-np.maximum(G(l,2.2),q),0)*u)*m).astype('f4'),ombra=G(mf(l,7),3.).astype('f4'),cr=np.clip(c,(.70,.93,.90),(1.13,1.06,1.75)).astype('f4'),rel=contrasto(l,a,dentro),le=l.astype('f4'),E=E)
def contrasto(l,a,dentro):
    """quanto la luce cambia da un capello all'altro nella foto (scarto fine / media): alto nei riflessi, quasi zero nelle zone nere e lisce"""
    m=((a>.55)&dentro).astype(float); fi=l-G(l,2.5); q=np.maximum(G(m,9.),.02); return np.clip(np.sqrt(G(fi*fi*m,9.)/q)/np.maximum(G(l*m,9.)/q,.004),.06,.95).astype('f4')
NERO=(.018,(1.04,.975,1.10))                                          # un capello nero da solo davanti alla pelle: luce e colore
def continua(X,Y,yr=1070.,giu=.80):
    """sotto le scritte della foto la luce continua lungo lo stesso capello: si rilegge a ritroso il pezzo appena sopra. -> righe, colonne dove leggere e quanto"""
    n,K=X.shape; s=Y>yr; j=np.where(s.any(1),s.argmax(1),K-1); i=np.arange(n); x0=X[i,np.maximum(j-1,0)][:,None]; X=np.where(s,x0+(X-x0)*.25,X); return [np.clip(np.where(s,np.maximum(yr-.25*(Y-yr),900.),Y),4,1993),np.clip(X,0,1289)],1-(1-giu)*ss(yr,yr+260,Y)
def leggi(m,q):
    from scipy.ndimage import map_coordinates as mc
    return mc(m,q,order=1,mode='nearest')
def luce(M,X,Y,rg,gruppo=None):
    """luce (lineare) e colore di ogni punto del capello: quelli della foto li' dove passa. Dove tra i capelli si vede la pelle il capello e' nero e basta; la luce cambia da una ciocca all'altra quanto cambia nella foto li' vicino"""
    from scipy.ndimage import gaussian_filter1d as g1
    n,K=X.shape; q,kg=continua(X,Y); v=leggi(M['fondo'],q); w=ss(.70,.97,leggi(M['a'],q)); lg=24./max(float(np.median(np.hypot(np.diff(X,axis=1),np.diff(Y,axis=1)))),.3); kl=ss(780,880,Y); v=v*(1-kl)+g1(v,lg,axis=1,mode='nearest')*kl; fr=ss(420,460,X)*ss(840,790,X)*ss(440,400,Y); nr=NERO[0]*(1-fr)+np.clip(.62*leggi(M['ombra'],q),NERO[0],.036)*fr; v=v*w+np.minimum(v,nr)*(1-w); pa=max(float(np.median(np.hypot(np.diff(X,axis=1),np.diff(Y,axis=1)))),.3); r=g1(leggi(M['resto'],q),LU_['lungo']/pa,axis=1,mode='nearest')*w
    gr=np.arange(n)//5 if gruppo is None else gruppo; k,gr=np.unique(gr,return_inverse=True); s_=LU_['mosso']/pa; on=lambda m,s: g1(rg.standard_normal((m,K)),s,axis=1,mode='nearest')*math.sqrt(2*math.sqrt(math.pi)*max(s,.3)); rel=leggi(M['rel'],q); s1,s2=LU_['ciocca']*rel,LU_['capello']*rel; f=np.exp(np.clip(s1*on(len(k),s_)[gr]+s2*(.8*rg.standard_normal(n)[:,None]+.6*on(n,s_)),-2.5,2.5)-.5*(s1**2+s2**2))
    c=np.stack([leggi(M['cr'][...,k_],q) for k_ in range(3)],-1); c=c*(1-kl[...,None])+g1(c,lg,axis=1,mode='nearest')*kl[...,None]; c=c*w[...,None]+(np.array(NERO[1])*(1-fr[...,None])+np.array([1.17,.955,.945])*fr[...,None])*(1-w[...,None]); return ((v+LU_['resto']*r)*kg*f).astype('f4'),c.astype('f4')
@njit(cache=True)
def _bil(M,x,y):
    h,w=M.shape; x=min(max(x,0.),w-1.001); y=min(max(y,0.),h-1.001); i=int(y); j=int(x); a=x-j; b=y-i; return (1-b)*((1-a)*M[i,j]+a*M[i,j+1])+b*((1-a)*M[i+1,j]+a*M[i+1,j+1])
@njit(cache=True)
def _passo(c2,s2,x,y,dx,dy,cx,cy,sg,iner):
    """prossima direzione: segue la foto, con un po' di inerzia; sopra il bordo dell'immagine punta al vertice"""
    if y<4.:
        ux=x-cx; uy=y-cy; n=math.sqrt(ux*ux+uy*uy)+1e-6; ux/=n; uy/=n
    else:
        a=.5*math.atan2(_bil(s2,x,y),_bil(c2,x,y)); ux=math.cos(a); uy=math.sin(a)
        if uy<0: ux=-ux; uy=-uy
        if abs(uy)<.25:                                                     # ciocche quasi orizzontali vicino alla cima: verso lontano dal vertice
            if (x-cx)*ux+(y-cy)*uy<0: ux=-ux; uy=-uy
    ux*=sg; uy*=sg
    if ux*dx+uy*dy<0 and (dx!=0 or dy!=0): ux=-ux; uy=-uy
    ux=ux*(1-iner)+dx*iner; uy=uy*(1-iner)+dy*iner; n=math.sqrt(ux*ux+uy*uy)+1e-9; return ux/n,uy/n
@njit(cache=True)
def _semina(a,c2,s2,T,N,Z0,tot,cel,nmax,seme,passo,cx,cy,iner,out,lun,nh,gh,ymax):
    """aggiunge ciocche dove la densita' N e' piu' lontana da quella voluta T, finche' basta (solo dove Z0 e' vero). out[i,:lun[i]] = linea (px) dall'alto in basso"""
    np.random.seed(seme); h,w=T.shape; H,W=a.shape; tmp=np.empty((2000,2)); A=cel*cel; vuoti=0
    while tot<nmax:
        bd=-1.; bi=0; bj=0
        for _ in range(40):
            i=np.random.randint(0,h); j=np.random.randint(0,w); d=T[i,j]-N[i,j]
            if Z0[i,j] and T[i,j]>.3 and d/(T[i,j]+.6)>bd: bd=d/(T[i,j]+.6); bi=i; bj=j
        if bd<.12:
            vuoti+=1
            if vuoti>300: break
            continue
        vuoti=0; x0=(bj+np.random.random())*cel; y0=(bi+np.random.random())*cel; thr=.04+.80*np.random.random()**1.3; gi=360+500*np.random.random(); su=140+620*np.random.random()
        # verso l'alto
        x=x0; y=y0; k=1000; dx=0.; dy=0.; l=0.; tmp[k,0]=x; tmp[k,1]=y
        while l<su and k>2 and y>-26:
            dx,dy=_passo(c2,s2,x,y,dx,dy,cx,cy,-1.,iner if l>0 else 0.); x+=dx*passo; y+=dy*passo; l+=passo; k-=1; tmp[k,0]=x; tmp[k,1]=y
            if y>0 and _bil(a,x,y)<.03: break
            i=int(y//cel); j=int(x//cel)
            if i>=0 and j>=0 and i<h and j<w and l>60 and N[i,j]>T[i,j]*1.25+.5 and np.random.random()<.16: break
        k0=k; x=x0; y=y0; k=1000; dx=0.; dy=0.; l=0.
        while l<gi and k<1997:
            dx,dy=_passo(c2,s2,x,y,dx,dy,cx,cy,1.,iner if l>0 else 0.); x+=dx*passo; y+=dy*passo; l+=passo; k+=1; tmp[k,0]=x; tmp[k,1]=y
            if y>ymax or x<-60 or x>1340: break
            if y>0 and _bil(a,x,y)<thr*.62: break
            i=int(y//cel); j=int(x//cel)
            if i>=0 and j>=0 and i<h and j<w and l>24 and N[i,j]>T[i,j]*1.10+.25 and np.random.random()<.22: break
        m=k-k0+1
        if m*passo<34 or m>out.shape[1]:
            if m>out.shape[1]: k0=k-out.shape[1]+1; m=out.shape[1]
            else: N[bi,bj]+=.25; continue
        for q in range(m): out[tot,q,0]=tmp[k0+q,0]; out[tot,q,1]=tmp[k0+q,1]
        n=gh[tot]; lun[tot]=m; nh[tot]=n
        for q in range(m):
            i=int(out[tot,q,1]//cel); j=int(out[tot,q,0]//cel)
            if i>=0 and j>=0 and i<h and j<w:
                f=min(1.,min(q+1,(m-q))/8.); N[i,j]+=n*passo/A*f*.6
                for di,dj in ((0,1),(0,-1)):
                    if 0<=j+dj<w: N[i,j+dj]+=n*passo/A*f*.2
        tot+=1
    return tot
CF=dict(seme=77,cel=3,w=.33,amax=.975,passo=2.5,iner=.62,vertice=(638.,-62.),fronte=1.,lati=.55,K=128,ymax=1425.,nmax=13000,sotto=.95,rada=.60,sp=(.10,.80),alza=(-1.,2.4))
def strato(F,M,**k):
    """-> P (n,K,3) mondo, raggi, tinta, luce per punto"""
    from scipy.ndimage import gaussian_filter1d as g1
    c={**CF,**k}; rg=np.random.default_rng(c['seme']); a=M['a']; H,W=a.shape; cel=c['cel']; h,w=int(1440//cel),int(W//cel); y,x=np.mgrid[0:h,0:w]*cel+cel/2.
    A_=a[:h*cel,:w*cel].reshape(h,cel,w,cel).mean((1,3)); fr=ss(400,440,x)*ss(850,790,x)*ss(470,430,y); den=c['lati']+(c['fronte']-c['lati'])*fr+(c['sotto']-c['lati'])*ss(940,1010,y); T=(-np.log(1-np.minimum(A_,c['amax']))/c['w']*den*(1-c['rada']*fr*ss(.97,.85,A_))*ss(1425,1390,y)).astype('f4'); N=np.zeros_like(T)
    nm=c['nmax']; gh=np.where(rg.random(nm)<.35,rg.integers(2,5,nm),rg.integers(4,11,nm)).astype('i8'); out=np.zeros((nm,700,2)); lun=np.zeros(nm,'i8'); nh=np.zeros(nm,'i8'); m=0
    for i,Z0 in enumerate(((fr>.4)&(y>330),(fr>.4)&(y>240),(fr>.4)&(y>150),y>430,y>-1)): m=_semina(a,M['c2'],M['s2'],T,N,Z0,m,cel,nm,c['seme']+i,c['passo'],*c['vertice'],c['iner'],out,lun,nh,gh,c['ymax'])          # prima la frangia (dal basso verso la radice), poi il resto riempie quello che manca
    print('ciocche dalla foto',m,'capelli',int(nh[:m].sum()),'densita voluta/avuta nella frangia',round(float(T[fr>.5].mean()),2),round(float(N[fr>.5].mean()),2),flush=True)
    K=c['K']; L=np.stack([lungo(out[i,:lun[i]][::3] if lun[i]>12 else out[i,:lun[i]],K) for i in range(m)]); nh=nh[:m]; b=np.repeat(np.arange(m),nh); n=len(b); t=np.linspace(0,1,K)[None]
    lis=2.6*K/64.; L[...,0]=g1(L[...,0],lis,axis=1,mode='nearest'); L[...,1]=g1(L[...,1],lis,axis=1,mode='nearest'); Zs=G(F.Z,(7,7)); Zs=np.minimum(Zs,F.Z+3.); from scipy.ndimage import map_coordinates as mc
    z=mc(Zs,[(L[...,1]+150)/F.c-.5,(L[...,0]+105)/F.c-.5],order=1,mode='nearest'); z=g1(z,2.2*K/64.,axis=1,mode='nearest'); of=rg.uniform(*c['alza'],m)[:,None]; ds=np.linalg.norm(np.diff(L,axis=1),axis=2).mean(1)/F.A['k']
    q=liscio1(m,K,rg,62,float(np.median(ds)))[...,0]*.55+liscio1(m,K,rg,30,float(np.median(ds)))[...,0]*.16; z=z-of-q-(-3.5*ss(.12,0,t)); C=in_3d(L[...,0],L[...,1],z,F.A)
    tg=norm(np.gradient(C,axis=1)); vi=norm(F.A['cam']-C); la=norm(np.cross(tg,vi)); sp=(c['sp'][0]+c['sp'][1]*rg.random(m)**1.5)[b]*np.sqrt(nh[b]/6.); ap=.55+.45*np.sin(np.pi*np.clip(t*1.05,0,1)); u1,u2=rg.normal(0,1,n)[:,None]*sp[:,None]*ap,rg.normal(0,.8,n)[:,None]*sp[:,None]*ap
    P=C[b]+u1[...,None]*la[b]+u2[...,None]*vi[b]; dm=float(np.median(ds)); P+=liscio1(n,K,rg,70,dm)*(.09*ss(0,.15,t))[...,None]*np.array([1,.3,.8]); e=rg.random(n)<.07; P[e]+=liscio1(int(e.sum()),K,rg,70,dm)*(rg.uniform(.6,3.2,int(e.sum()))[:,None]*ss(.1,1.,t))[...,None]*np.array([1,.3,.8])
    f=1-(.08*rg.random(m)[b]+.30*rg.random(n)**2.2); P=accorcia(P.astype('f4'),f); f2=1-.22*rg.random(n); P=accorcia(P[:,::-1],f2)[:,::-1].copy(); R=(rg.uniform(.028,.043,n)[:,None]*(1-.80*ss(.80,1.,t))*(1-.6*ss(.05,0,t))).astype('f4')
    X,Y,_=in_px(P.reshape(-1,3).astype('f8'),F.A); X=X.reshape(n,K); Y=Y.reshape(n,K); return (P,R,np.clip(.5+.2*rg.standard_normal(n),0,1).astype('f4'),*luce(M,X,Y,rg,b))
LU_=dict(ciocca=.90,capello=.60,mosso=9.,resto=1.1,lungo=5.)          # quanto la luce cambia tra ciocche e tra capelli (per il contrasto della foto), su quanti px; quanto contano le linee sottili e su quanti px si mediano
@njit(cache=True)
def _disegna(X,Y,Z,V,CC,I,B,sup):
    n,K=X.shape; h,w=B.shape
    for i in range(n):
        for k in range(K-1):
            x0,y0,x1,y1=X[i,k]*sup,Y[i,k]*sup,X[i,k+1]*sup,Y[i,k+1]*sup; m=int(max(abs(x1-x0),abs(y1-y0))*1.2)+1
            for q in range(m):
                f=q/m; a=int(x0+(x1-x0)*f); b=int(y0+(y1-y0)*f); z=Z[i,k]+(Z[i,k+1]-Z[i,k])*f
                if a>=0 and b>=0 and a<w and b<h and z<B[b,a]: B[b,a]=z; vv=max(V[i,k]+(V[i,k+1]-V[i,k])*f,0.); I[b,a,0]=vv*CC[i,k,0]; I[b,a,1]=vv*CC[i,k,1]; I[b,a,2]=vv*CC[i,k,2]
def anteprima(F,L,out,box=(150,0,1050,700),sup=3,testa=None):
    """disegno veloce (pochi secondi) dei capelli sull'inquadratura, senza render: serve a controllare forma e vuoti accanto alla foto"""
    W,H=box[2]-box[0],box[3]-box[1]; I=np.full((H*sup,W*sup,3),-1.,'f8'); B_=np.full((H*sup,W*sup),1e9)
    if testa is not None: yy,xx=np.mgrid[0:H*sup,0:W*sup]/sup; B_=np.where(testa.z(xx+box[0],yy+box[1])<testa.lim,testa.z(xx+box[0],yy+box[1]),1e9); s_testa=B_<1e8
    for P,V,CC in L: n,K=P.shape[:2]; x,y,z=in_px(P.reshape(-1,3).astype('f8'),F.A); _disegna((x-box[0]).reshape(n,K),(y-box[1]).reshape(n,K),z.reshape(n,K),V.astype('f8'),CC.astype('f8'),I,B_,sup)
    m=I[...,0]>=0; c=np.where(m[...,None],np.maximum(I,0)+.004,0.); yy,xx=np.mgrid[0:H*sup,0:W*sup]/sup; v=np.zeros((1995,1290)); r,q=poli(*np.array([(330,180),(830,180),(850,500),(820,700),(700,900),(560,900),(380,640),(350,400)],float)[:,::-1].T,shape=v.shape); v[r,q]=1; v=np.repeat(np.repeat(v[box[1]:box[3],box[0]:box[2]],sup,0),sup,1)[...,None]; fo=v*np.array([.36,.21,.17])+(1-v)*np.array([.62,.61,.57]); fo=np.where((s_testa&(v[...,0]<.5))[...,None],.012,fo) if testa is not None else fo; c=np.where(m[...,None],c,fo); c=c.reshape(H,sup,W,sup,3).mean((1,3)); s=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055); f=np.asarray(Image.open(FL.FOTO_).convert('RGB').crop(box)); Image.fromarray(np.hstack([(np.clip(s,0,1)*255).astype('u1'),f])).save(out)
def nella_sagoma(P,F,mar=9.,ymax=1000.):
    """stringe la chioma sotto lo strato davanti dentro il contorno della foto"""
    n,K=P.shape[:2]; x,y,z=in_px(P.reshape(-1,3).astype('f8'),F.A); ys=np.array(sorted(BORDO)); a,b=(np.interp(y,ys,[BORDO[k][i] for k in ys]) for i in (0,1)); w=ss(ymax,ymax-160,y)*ss(-160,-20,y); d=a+mar-x; e=x-(b-mar); X=np.where(d>0,a+mar*np.exp(-np.maximum(d,0)/mar),np.where(e>0,b-mar*np.exp(-np.maximum(e,0)/mar),x)); X=x+(X-x)*w; m=np.abs(X-x)>.01; Q=P.reshape(-1,3).astype('f8').copy(); Q[m]=in_3d(X[m],y[m],z[m],F.A); return Q.reshape(n,K,3).astype('f4')
def sotto(P,F,agio=.6):
    """la chioma che c'era gia' diventa lo strato di sotto: dentro il contorno della foto e dietro le ciocche nuove"""
    P=nella_sagoma(P,F); n,K=P.shape[:2]; x,y,z=in_px(P.reshape(-1,3).astype('f8'),F.A); Zs=np.minimum(G(F.Z,(7,7)),F.Z+3.); from scipy.ndimage import map_coordinates as mc; lim=mc(Zs,[(y+150)/F.c-.5,(x+105)/F.c-.5],order=1,mode='nearest')+agio; w=ss(1000,840,y)*ss(-170,-40,y); d=np.maximum(lim-z,0)*w; m=d>.01; Q=P.reshape(-1,3).astype('f8').copy(); Q[m]=in_3d(x[m],y[m],(z+d)[m],F.A); return Q.reshape(n,K,3).astype('f4')
def luce_di(P,F,M,seme=0):
    """luce letta dalla foto anche per gli altri capelli (sfuma dove nella foto cominciano le scritte)"""
    n,K=P.shape[:2]; x,y,_=in_px(P.reshape(-1,3).astype('f8'),F.A); return luce(M,x.reshape(n,K),y.reshape(n,K),np.random.default_rng(900+seme))
def aggancia(p,l,passo=2.5,lar=4.):
    """linea tracciata a mano -> punti ogni 2.5 px spostati sulla cresta chiara piu' vicina"""
    from scipy.ndimage import gaussian_filter1d as g1
    p=np.array(p,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=max(5,int(s[-1]/passo)); t=np.linspace(0,s[-1],n); q=np.stack([(PC(s,p[:,k])(t) if len(p)>2 else np.interp(t,s,p[:,k])) for k in (0,1)],1); g=norm(np.gradient(q,axis=0)); no=np.stack([-g[:,1],g[:,0]],1); o=np.arange(-lar,lar+.1,.5); v=np.stack([leggi(l,[q[:,1]+no[:,1]*a,q[:,0]+no[:,0]*a]) for a in o]); v=g1(v,3.,axis=1,mode='nearest')-.012*np.abs(o)[:,None]; d=g1(o[v.argmax(0)],4.,mode='nearest'); return q+no*d[:,None]
def quanta(q,ec):
    """luce in piu' della linea, sommata di traverso (px lineari)"""
    g=norm(np.gradient(q,axis=0)); no=np.stack([-g[:,1],g[:,0]],1); return np.maximum(np.stack([leggi(ec,[q[:,1]+no[:,1]*a,q[:,0]+no[:,0]*a]) for a in np.arange(-2.5,2.6,.5)]),0).sum(0)*.5
LINEE=dict(soglia=.014,minimo=14,max=900)
def linee(F,M,K=64,raggio=.092,alza=2.4):
    """i capelli che luccicano: quelli tracciati a mano sulla foto (cima e frangia) piu' quelli trovati da riflessi.py ai lati. Una linea = un capello solo, continuo, che si spegne alle estremita'. -> P,R,luce (n,K),colore"""
    import riflessi as RF; from scipy.ndimage import gaussian_filter1d as g1; rg=np.random.default_rng(15); H,W=M['a'].shape; y,x=np.mgrid[0:H,0:W]; sx,dx=(k[:,None] for k in bordi(y[:,0])); ec=np.maximum(M['le']-M['fondo'],0); T=[(q,quanta(q,ec)) for q in (aggancia(p,M['le']) for p in FM.LUCIDI)]; ma_=np.concatenate([q for q,_ in T]); al=cKDTree(ma_); z=(M['a']>.5)&(y<1000)&(x>sx+9)&(x<dx-9)&(G(M['L'],4.)<.60); B_=[]
    for q,w in RF.leggi(LINEE['soglia'],LINEE['minimo'],zona=z,l=M['le'],flusso=(M['c2'],M['s2']),storto=.86):
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=s/s[-1]*2-1; g=2 if s[-1]<45 else 3; q2=np.stack([np.polynomial.polynomial.polyval(t,np.polynomial.polynomial.polyfit(t,q[:,k],g)) for k in (0,1)],1)          # niente tremolio: una curva semplice
        if np.hypot(*(q2-q).T).max()>2.5 or np.median(al.query(q2)[0])<3.2: continue
        B_.append((q2,g1(quanta(q2,ec),.9,mode='nearest')))
    B_.sort(key=lambda b:-b[1].mean()*len(b[1])**.5); print('linee a mano',len(T),'trovate',len(B_),flush=True); T=T+B_[:LINEE['max']]; P=[];R=[];l=[];C=[]; t=np.linspace(0,1,K); k_=F.A['k']
    for q,w in T:
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; lu=s[-1]; ag=min(8.,.2*lu); d0=norm(q[0]-q[min(3,len(q)-1)]); d1=norm(q[-1]-q[max(-4,-len(q))]); co=np.clip(np.median(leggi_rgb(M['E'],q)/np.maximum(leggi(M['le'],[q[:,1],q[:,0]]),1e-3)[:,None],axis=0),.75,1.35); q=np.vstack([q[0]+d0*ag,q,q[-1]+d1*ag]); w=np.r_[0,g1(w,.9,mode='nearest'),0]; s=np.r_[0,s+ag,lu+2*ag]; u=np.linspace(0,s[-1],K); L=np.stack([PC(s,q[:,i])(u) for i in (0,1)],1); wi=np.interp(u,s,w)*ss(0,.16,t)*ss(1,.84,t); zz=g1(F.z(L[:,0],L[:,1]),3.,mode='nearest')-alza-.5*rg.random(); n_=1
        for j in range(n_):
            o=(j-.5*(n_-1))*.24+rg.normal(0,.02); g=norm(np.gradient(L,axis=0)); X=L+np.stack([-g[:,1],g[:,0]],1)*o*k_; P.append(in_3d(X[:,0],X[:,1],zz,F.A)); r=raggio*rg.uniform(.9,1.1); R.append(r*(.35+.65*ss(0,.12,t)*ss(1,.88,t))); l.append(wi*.80*(.10+.90*ss(.35,.80,leggi(M['a'],[L[:,1],L[:,0]])))/n_/(2*r*k_)); C.append(np.repeat(co[None],K,0))
    return np.array(P,'f4'),np.array(R,'f4'),np.array(l,'f4'),np.array(C,'f4')
def lungo_linee(P3,F):
    """dove passano i capelli lucidi disegnati uno per uno (0..1): li' la loro luce non si conta due volte"""
    n,K=P3[0].shape[:2]; x,y,_=in_px(P3[0].reshape(-1,3).astype('f8'),F.A); x=np.clip(np.repeat(x.reshape(n,K),6,1)[:,:-5],0,1289); y=np.clip(np.repeat(y.reshape(n,K),6,1)[:,:-5],0,1994); from scipy.ndimage import gaussian_filter1d as g1; x,y=g1(x,3.,axis=1),g1(y,3.,axis=1); v=np.repeat(P3[2],6,1)[:,:-5]; k=v>.02; m=np.zeros((1995,1290)); m[y[k].astype(int),x[k].astype(int)]=1; return np.clip(G(m,1.6)*4.5,0,1).astype('f4')
def leggi_rgb(E,q): return np.stack([leggi(E[...,k].astype('f4'),[q[:,1],q[:,0]]) for k in range(3)],-1)
def taglia(P,A,rg):
    """la chioma di sotto non esce dalle masse tracciate a mano sulle spalle"""
    n,K=P.shape[:2]; x,y,_=in_px(P.reshape(-1,3).astype('f8'),A); a=mappe()['a']; v=leggi(a,[np.clip(y,0,1994),np.clip(x,0,1289)]); fu=((v<.30)&(y>985)&(y<1600)|(y>1420)).reshape(n,K); j=np.where(fu.any(1),fu.argmax(1),K); return accorcia(P.astype('f4'),np.clip(j/K*rg.uniform(.90,1.,n),.05,1.))
def ciocche_foto(F,seme=900):
    """ciocche tracciate a mano: punte della frangia, guancia, fili sottili delle lunghezze, piu' i riempimenti dietro la guancia destra"""
    L=[ciocca(F,p,n,tuple(.86*v for v in w),alza=(-1.5,1.2,2.2,3.),fini=.38,seme=seme+i,ondul=.35,fascio=5,raggio=(.030,.044)) for i,(p,n,w) in enumerate(FM.PUNTE)]+[ciocca(F,p,n,w,alza=(-4.,2.,3.2,3.6),fini=.30,seme=seme+100+i,ondul=.55,fascio=6,raggio=(.030,.044)) for i,(p,n,w) in enumerate(FM.GUANCIA)]+[ciocca(F,p,n,w,alza=(-3.,2.4,3.6,4.2),fini=.45,seme=seme+200+i,ondul=1.2,raggio=(.028,.040)) for i,(p,n,w) in enumerate(GIU.FILI_GIU)]
    L+=[ciocca(F,p,n,w,alza=(-1.5,2.,3.2,4.),fini=.45,seme=seme+400+i,ondul=.8,fascio=6,raggio=(.028,.040)) for i,(p,n,w) in enumerate(GIU.punte())]
    P2=ciocche_viso(F,quali=('destra','destra2','chiudi')); L.append((nella_sagoma(P2[0],F,mar=6.,ymax=1010.),P2[1],P2[2])); return tuple(np.concatenate([o[i] for o in L]) for i in range(3))
@njit(cache=True)
def _scivola(Z,T,s,giri):
    h,w=Z.shape
    for g in range(giri):
        for i in range(1,h):
            for j in range(w):
                u=j-T[i,j]; k=int(math.floor(u)); f=u-k
                if k<0 or k+1>=w: continue
                v=(1-f)*Z[i-1,k]+f*Z[i-1,k+1]+s*math.sqrt(1+T[i,j]**2)
                if v<Z[i,j]: Z[i,j]=v
        for i in range(h-2,-1,-1):
            for j in range(w):
                u=j+T[i,j]; k=int(math.floor(u)); f=u-k
                if k<0 or k+1>=w: continue
                v=(1-f)*Z[i+1,k]+f*Z[i+1,k+1]+s*math.sqrt(1+T[i,j]**2)
                if v<Z[i,j]: Z[i,j]=v
    return Z
def scivola(F,M,pend=.75,giri=2):
    """la superficie su cui poggiano i capelli non fa scalini lungo la loro caduta: al massimo 'pend' mm in profondita' per mm (se no il capello si vede di punta e prende un'altra luce)"""
    h,w=F.Z.shape; y,x=np.mgrid[0:h,0:w]; y=np.clip((y+.5)*F.c-150,4,1990); x=np.clip((x+.5)*F.c-105,0,1289); t=.5*np.arctan2(leggi(M['s2'],[y,x]),leggi(M['c2'],[y,x])); si=np.sin(t); si=np.where(np.abs(si)<.3,np.where(si<0,-.3,.3),si); T=np.clip(np.cos(t)/si,-3,3); T=np.where((y>560)&(y<1440),T,0.); Z=F.Z.astype('f8').copy(); return _scivola(Z,G(T,1.),pend*F.c/F.A['k'],giri)
def tutti(F,LC,A,**cfg):
    """tutti i capelli del ritratto. LC = chioma e frangia di sotto (gia' tagliate). -> [(nome,P,R,tinta,luce,colore)]"""
    from scipy.ndimage import minimum_filter as mf; yy=(np.arange(F.Z.shape[0])+.5)*F.c-150; w=ss(990,1090,yy)[:,None]; F.Z=F.Z*(1-w)+np.minimum(F.Z,G(mf(F.Z,(9,29)),(4,8)))*w          # sulle spalle i capelli passano sopra le pieghe tra busto e braccio, non ci cadono dentro
    M=dict(mappe()); F.Z=scivola(F,M); q0=[q for q in LC if q[0]=='capelli'][0]; P3=linee(F,M); M['resto']=M['resto']*(1-lungo_linee(P3,F)); b=sotto(q0[1],F); P1=strato(F,M,**cfg); P2=ciocche_foto(F); vo=[(q[0],q[1],q[2],q[3],*luce_di(q[1],F,M,3)) for q in LC if q[0]=='volanti']; return [('capelli',b,q0[2],q0[3],*luce_di(b,F,M,1)),('strato',*P1),('ciocche',*P2,*luce_di(P2[0],F,M,2)),('fili_luce',P3[0],P3[1],np.full(len(P3[0]),.5,'f4'),P3[2],P3[3])]+vo
def fondo_ritratto(c,LC):
    """superfici sotto i capelli per l'inquadratura del ritratto"""
    from assieme import MAG,maglione; from testa import Testa; P=np.load(c['viso'])['P'].astype(float); T=Testa(P,2); MAG['giro']=c['giro']; MAG['alto']=-86.; MAG['spalla']=c.get('spalla'); MAG['spalla_d']=c.get('spalla_d'); V,Fm,_,_=maglione(); F=Fondo(assi(c),[fitto(T.co,T.fc),fitto(V,Fm)],[q[1] for q in LC if q[0] in ('capelli','frangia')]); te=Fondo(assi(c),[fitto(T.co,T.fc)],[]); q=in_px(T.co,assi(c)); n=np.zeros_like(te.Z); np.add.at(n,(np.clip(((q[1]+150)//4).astype(int),0,n.shape[0]-1),np.clip(((q[0]+105)//4).astype(int),0,n.shape[1]-1)),1); te.Z=np.where(G(n,2.)>.02,te.Z,1e9); te.lim=1e8; return F,te
if __name__=='__main__':
    import pickle,time; t0=time.time(); from foto import FOTO; LC=pickle.load(open(sys.argv[2],'rb'))+pickle.load(open(sys.argv[3],'rb')); A=assi(FOTO); LC=[(q[0],taglia(q[1],A,np.random.default_rng(5)),*q[2:]) if q[0]=='capelli' else q for q in LC]; F,te=fondo_ritratto(FOTO,LC); print('fondo',round(time.time()-t0,1)); T=tutti(F,LC,A,**(json.loads(sys.argv[4]) if len(sys.argv)>4 and sys.argv[4]!='-' else {})); print({t[0]:len(t[1]) for t in T},round(time.time()-t0,1)); bx=tuple(map(int,sys.argv[5].split(','))) if len(sys.argv)>5 else (150,0,1050,1040); anteprima(F,[(t[1],t[4]*(.35 if t[0]=='fili_luce' else 1.),t[5]) for t in T if t[0]!='volanti'],sys.argv[1],testa=te,box=bx); print('tot',round(time.time()-t0,1))
