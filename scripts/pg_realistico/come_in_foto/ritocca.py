# ritocca.py figura.png uscita.png toppe.json [json]: risviluppa la figura gia' calcolata (figura_p0.exr) rifacendo i puntini rovinati, in luce lineare e prima della grana.
# toppe.json: [{"c":[x,y],"r":[rx,ry],"da":[dx,dy],"gira":gradi,"morbido":px,"largo":px}] in pixel dell'immagine finale. La trama viene dal pezzo spostato di "da", la luce larga resta quella del posto.
import sys,json,shutil,os; sys.path.insert(0,'.')
import numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates as MC
def sfuma(b,m,s):
    """la luce larga del posto, calcolata senza guardare dentro la toppa"""
    w=1-m; d=G(w,s); return np.stack([G(b[...,i]*w,s) for i in range(3)],-1)/np.maximum(d,1e-4)[...,None]
def toppa(b,c,r,da,gira=0.,morbido=2.,largo=7.,tieni_luce=True,forza=1.):
    h,w=b.shape[:2]; m_=int(max(r)*2+largo*4+6); x0,x1,y0,y1=max(0,int(c[0])-m_),min(w,int(c[0])+m_+1),max(0,int(c[1])-m_),min(h,int(c[1])+m_+1); q=b[y0:y1,x0:x1].astype(float); yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); u,v=xx-c[0],yy-c[1]
    d=np.hypot(u/r[0],v/r[1]); k=min(r); m=np.clip((1-d)*k/max(morbido,.3)+.5,0,1); m=m*m*(3-2*m)*forza; a=np.radians(gira); xs=c[0]+da[0]+u*np.cos(a)-v*np.sin(a); ys=c[1]+da[1]+u*np.sin(a)+v*np.cos(a)
    s=np.stack([MC(b[...,i],[ys,xs],order=3,mode='nearest') for i in range(3)],-1); dura=(d<1.15).astype(float)
    if tieni_luce: lu=sfuma(q,dura,largo); ls=np.stack([G(s[...,i],largo) for i in range(3)],-1); s=s/np.maximum(ls,1e-5)*lu
    b[y0:y1,x0:x1]=(q*(1-m[...,None])+np.maximum(s,0)*m[...,None]).astype(b.dtype); return b
def righe(b,c,r,angolo,passo,forza=.3,fase=0.,morbido=3.,curva=0.,seme=1):
    """punti a maglia visti di taglio dove la stoffa era rimasta liscia: solchi scuri sottili, inclinati come quelli accanto"""
    h,w=b.shape[:2]; m_=int(max(r)*1.5+6); x0,x1,y0,y1=max(0,int(c[0])-m_),min(w,int(c[0])+m_+1),max(0,int(c[1])-m_),min(h,int(c[1])+m_+1); yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); u,v=xx-c[0],yy-c[1]; d=np.hypot(u/r[0],v/r[1]); m=np.clip((1-d)*min(r)/morbido+.5,0,1); m=m*m*(3-2*m)
    rg=np.random.default_rng(seme); n=G(rg.standard_normal(u.shape),1.1); n/=n.std(); a=np.tan(np.radians(angolo)); q=(v-a*u-curva*u*u)/passo+fase+.05*n; o=np.cos(2*np.pi*q)*.5+.5; o=o**2.2; k=forza*(1+.35*n)*m*o
    b[y0:y1,x0:x1]=(b[y0:y1,x0:x1]*np.stack([1-k*.85,1-k,1-k*1.1],-1)).astype(b.dtype); return b
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def pelle(b,al,c,r,guadagno,rosso=(.76,.64),salva=(.30,.75),morbido=6.):
    """schiarisce solo la pelle dentro un'ellisse. La pelle si riconosce dal suo colore proprio (verde/rosso basso; lana, grano e jeans no), quindi il bordo resta pulito; dove batte gia' il sole non si tocca"""
    h,w=b.shape[:2]; m_=int(max(r)+morbido*2+2); x0,x1,y0,y1=max(0,int(c[0])-m_),min(w,int(c[0])+m_+1),max(0,int(c[1])-m_),min(h,int(c[1])+m_+1); yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); d=np.hypot((xx-c[0])/r[0],(yy-c[1])/r[1]); m=np.clip((1-d)*min(r)/morbido+.5,0,1); A=al[y0:y1,x0:x1]; q=b[y0:y1,x0:x1]
    m=m*ss(rosso[0],rosso[1],A[...,1]/np.maximum(A[...,0],1e-3)); m=m*(1-ss(salva[0],salva[1],G(q[...,0],1.))); b[y0:y1,x0:x1]=(q*(1+(np.array(guadagno)-1)*m[...,None])).astype(b.dtype); return b
def _pezzo(b,c,r,morbido):
    h,w=b.shape[:2]; k=int(max(r)+morbido*2+8); x0,x1,y0,y1=max(0,int(c[0])-k),min(w,int(c[0])+k+1),max(0,int(c[1])-k),min(h,int(c[1])+k+1); yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); return slice(y0,y1),slice(x0,x1),np.clip((1-np.hypot((xx-c[0])/r[0],(yy-c[1])/r[1]))*min(r)/morbido+.5,0,1)
def ombre(b,c,r,minimo=.45,sigma=3.,morbido=4.,tinta=None):
    """una fessura nera e sottile diventa l'ombra di una cucitura: nessun punto resta sotto una certa parte della luce che ha attorno"""
    sy,sx,m=_pezzo(b,c,r,morbido); q=b[sy,sx]; l=G(q.mean(-1),.3); lo=G(l,sigma)*minimo; k=(l**4+lo**4)**.25/np.maximum(l,1e-5); z=q*k[...,None]; t=np.array(tinta or (1.,1.,1.)); z=z*(1+(t-1)*np.clip((k-1)/.6,0,1)[...,None]); b[sy,sx]=(q*(1-m[...,None])+z*m[...,None]).astype(b.dtype); return b
def chiudi(b,sin,des,da,scuro=.36,largo=11.,giu=.86,morbido=3.,bordo=1.):
    """una fessura nera fra le gambe, con le cuciture ai lati, sembrava una cerniera aperta: si riempie con la stoffa accanto (spostata di 'da'), piu' scura dove tocca la gamba davanti. sin, des: bordi della fessura (x,y) dall'alto in basso"""
    from scipy.interpolate import PchipInterpolator as PC; s_,d_=np.array(sin,float),np.array(des,float); y0,y1=int(max(s_[0,1],d_[0,1])),int(min(s_[-1,1],d_[-1,1]))+1; x0,x1=int(s_[:,0].min())-14,int(d_[:,0].max())+10; yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); xs,xd=PC(s_[:,1],s_[:,0])(yy),PC(d_[:,1],d_[:,0])(yy)
    m=ss(-morbido-1.,-1.2,xx-xs)*ss(-bordo*.5,bordo*.5,xd-xx)*ss(0,5,yy-y0)*ss(0,9,y1-yy); q=b[y0:y1,x0:x1].astype(float); z=np.stack([MC(b[...,i],[yy+da[1],xx+da[0]],order=3,mode='nearest') for i in range(3)],-1); c=np.array([.25,.60,.15]); l=(z*c).sum(-1); lg=G(l,6.); z=z/np.maximum(lg,1e-5)[...,None]
    k=(xx>xs-9)&(xx<xs-3); v=(q*c).sum(-1); lu=np.array([np.median(v[i][k[i]]) if k[i].any() else np.nan for i in range(len(v))]); g=np.arange(len(lu)); o=np.isfinite(lu); lu=G(np.interp(g,g[o],lu[o]),7.,mode='nearest')[:,None]; om=giu*(1-(1-scuro)*ss(largo,0.,xd-xx)**1.3); b[y0:y1,x0:x1]=(q*(1-m[...,None])+np.maximum(z*(lu*om)[...,None],0)*m[...,None]).astype(b.dtype); return b
def tinta(b,al,c,r,verso,quanto=.6,da=(2.6,3.8),lana=(.78,.81),morbido=12.):
    """toglie un colore troppo acceso senza toccare la luce: nell'ombra del braccio il sole che passa attraverso la lana la faceva arancione. verso: rosso/verde e blu/verde voluti; da: da che rosso/blu comincia"""
    sy,sx,m=_pezzo(b,c,r,morbido); q=b[sy,sx].astype(float); l=(q*np.array([.25,.60,.15])).sum(-1,keepdims=True); g=np.stack([G(q[...,i],1.2) for i in range(3)],-1); A=al[sy,sx]; m=m*ss(*da,g[...,0]/np.maximum(g[...,2],1e-4))*ss(*lana,G(A[...,1],.6)/np.maximum(G(A[...,0],.6),1e-3)); t=np.array([verso[0],1.,verso[1]]); t=t/(t*np.array([.25,.60,.15])).sum(); m=G(m,.8)[...,None]*quanto; b[sy,sx]=(q*(1-m)+l*t*m).astype(b.dtype); return b
def trama(b,c,r,guadagno=1.6,da=.7,a=3.2,morbido=8.,gira=0.):
    """piu' (o meno) disegno di maglia in un punto: la banda fra 'da' e 'a' pixel moltiplicata per 'guadagno'"""
    sy,sx,_=_pezzo(b,c,(max(r)*1.3,)*2,morbido); yy,xx=np.mgrid[sy,sx].astype(float); t=np.radians(gira); u,v=(xx-c[0])*np.cos(t)+(yy-c[1])*np.sin(t),-(xx-c[0])*np.sin(t)+(yy-c[1])*np.cos(t); m=np.clip((1-np.hypot(u/r[0],v/r[1]))*min(r)/morbido+.5,0,1); m=m*m*(3-2*m); q=b[sy,sx].astype(float); l=np.log(np.maximum((q*np.array([.25,.60,.15])).sum(-1),1e-4)); d=G(l,da*.5)-G(l,a); b[sy,sx]=(q*np.exp(np.clip((guadagno-1)*d,-.5,.5)*m)[...,None]).astype(b.dtype); return b
def unghie(b,dita,chiaro=1.10,orlo=.20,punta=1.10,luce=.10):
    """le unghie ci sono nel colore della mano ma a un millimetro per pixel spariscono: qui tornano il bordo, la punta piu' chiara e un filo di riflesso. dita: [x,y,angolo,mezza larghezza,mezza lunghezza]; angolo 0 = punta in giu', positivo verso destra"""
    for x,y,an,a,l in dita:
        sy,sx,_=_pezzo(b,(x,y),(l*2.2,)*2,1.); yy,xx=np.mgrid[sy,sx].astype(float); t=np.radians(an); v=(xx-x)*np.sin(t)+(yy-y)*np.cos(t); u=(xx-x)*np.cos(t)-(yy-y)*np.sin(t); d=(np.abs(u/a)**2.5+np.abs(v/l)**2.5)**.4; p=ss(1.12,.82,d); k=orlo*np.exp(-((d-1.06)/.17)**2)*(1-.85*ss(-.1,.7,v/l)); q=b[sy,sx].astype(float); lu=(q*np.array([.25,.60,.15])).sum(-1,keepdims=True); f=1+(chiaro-1)*p+(punta-1)*p*ss(.45,.85,v/l); q=q*f[...,None]*np.array([1.,1.,1.])*(1-k)[...,None]*(1+p[...,None]*np.array([-.02,.02,.03])); b[sy,sx]=(q+luce*lu*(np.exp(-.5*(((u+.25*a)/(.26*a))**2+((v+.05*l)/(.42*l))**2))*p)[...,None]*np.array([1.,.97,.94])*3.).astype(b.dtype)
    return b
def filo(b,a,z,largo=1.5,salto=4.):
    """toglie una riga sottile (un filo d'erba che sembrava un graffio) da a=[x,y] a z=[x,y]: la stoffa viene da 'salto' pixel di lato"""
    a,z=np.array(a,float),np.array(z,float); d=z-a; L=np.hypot(*d); d/=L; n=np.array([-d[1],d[0]]); k=int(largo*2+salto+4); x0,x1=int(min(a[0],z[0]))-k,int(max(a[0],z[0]))+k+1; y0,y1=int(min(a[1],z[1]))-k,int(max(a[1],z[1]))+k+1; yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); u=(xx-a[0])*d[0]+(yy-a[1])*d[1]; v=(xx-a[0])*n[0]+(yy-a[1])*n[1]; m=ss(largo+1.,largo,np.abs(v))*ss(-1.,.5,u)*ss(L+1.5,L,u); q=b[y0:y1,x0:x1].astype(float)
    f=lambda t: np.stack([MC(b[...,i],[yy+n[1]*t,xx+n[0]*t],order=1,mode='nearest') for i in range(3)],-1); w=(v/(2*largo)+.5).clip(0,1)[...,None]; b[y0:y1,x0:x1]=(q*(1-m[...,None])+(f(-salto)*(1-w)+f(salto)*w)*m[...,None]).astype(b.dtype); return b
def lucido(b,c,r,forza=.05,colore=(1.,.93,.88),giro=0.):
    """un velo di lucido: luce aggiunta, morbida, allungata"""
    sy,sx,_=_pezzo(b,c,(max(r)*2.5,)*2,2.); yy,xx=np.mgrid[sy,sx].astype(float); a=np.radians(giro); u,v=xx-c[0],yy-c[1]; u,v=u*np.cos(a)+v*np.sin(a),-u*np.sin(a)+v*np.cos(a); b[sy,sx]=(b[sy,sx]+forza*np.exp(-.5*((u/r[0])**2+(v/r[1])**2))[...,None]*np.array(colore)).astype(b.dtype); return b
def jeans(b,al,pieghe=.45,sigma=5.,trama=.25,da=.48):
    """le pieghe del denim hanno spigoli: piu' contrasto solo alle misure delle pieghe (5-15 mm) e un po' alla trama. Riconosce i jeans dal blu"""
    h,w=b.shape[:2]; y0=int(da*h); A=al[y0:]; m=G(ss(1.02,1.16,A[...,2]/np.maximum(A[...,0],1e-3))*ss(.45,.30,A.mean(-1)),.7); q=b[y0:]; l=np.log(np.maximum((q*np.array([.25,.60,.15],'f4')).sum(-1),1e-4)); f=lambda s: G(l*m,s)/np.maximum(G(m,s),1e-3); a,c_=f(1.2),f(sigma); d=f(sigma*3.2); e=trama*(l-a)+pieghe*(a-c_)+.6*pieghe*(c_-d); b[y0:]=(q*np.exp(np.clip(e,-.7,.7)*m)[...,None]).astype(b.dtype); return b
def capelli(b,al,righe=.55,lungo=7.,contrasto=.85,luce=1.3,velo=.0035,tinta=(1.05,1.,.92),tieni=.35,fine=.345,ombra=.26,sole=(.10,.30),maglia=(.232,.37,.60)):
    """la chioma nera vista da lontano. Misurato sul ritratto: il riflesso si spezza dopo circa 5 mm e cambia poco da ciocca a ciocca. Qui toglie le righe lunghe (parrucca lucida), alza i neri fino al velo d'aria della scena (erano piu' scuri di tutto il resto) e scalda i riflessi. fine: sotto questa altezza ci sono jeans e stivaletti"""
    h,w=b.shape[:2]; A=np.stack([G(al[...,i],.5) for i in range(3)],-1); mx,mn=A.max(-1),A.min(-1); m=ss(.135,.095,A.mean(-1))*ss(.20,.10,(mx-mn)/np.maximum(mx,1e-3))*(np.arange(h)[:,None]<fine*h); m=G(m,.5); y1=min(h,int(fine*h)+30); q=b[:y1]; m=m[:y1]; c=np.array([.25,.60,.15],'f4')
    L=(q*c).sum(-1); l=np.log(np.maximum(L,1e-4)); f=lambda v,s: G(v*m,s)/np.maximum(G(m,s),1e-3); la=f(l,4.); d=l-la; d=contrasto*(d-righe*f(d,(lungo,.45))); chi=ss(*sole,G(L,.4)); m0=m; m=m*(1-chi); N=np.exp(la+d)*luce+velo; t=np.array(tinta)/float((np.array(tinta)*c).sum()); z=N[...,None]*(1+(q/np.maximum(L,1e-4)[...,None]-1)*tieni)*t; q=q*(1-m[...,None])+z*m[...,None]
    if ombra:                                                                   # sotto le ciocche: un'ombra stretta e morbida sulla lana e sulla pelle, se no sembrano appoggiate sopra l'immagine
        o=np.maximum(G(np.roll(m0,(3,2),(0,1)),3.2),.9*G(np.roll(m0,(1,1),(0,1)),1.5))*(1-m0); g_=A[:y1,:,1]/np.maximum(A[:y1,:,0],1e-3); yy,xx=np.mgrid[:y1,:w]; lana=ss(maglia[0]*h-6,maglia[0]*h+6,yy)*ss(maglia[1]*w,maglia[1]*w+12,xx)*ss(maglia[2]*w+34,maglia[2]*w+22,xx); pel=ss(.72,.64,g_)*(1-lana)*.6; q=q*(1-ombra*np.clip(o*1.5,0,1)*np.maximum(lana,pel))[...,None]
    b[:y1]=q.astype(b.dtype); return b
LU=np.array([.25,.60,.15])
def spegni(b,al,c,r,soglia,resta=.4,morbido=3.,colore=None,scuro=None):
    """abbassa solo la luce che in quel punto supera una soglia (riflessi grigi in cima alla testa, puntini negli occhi). colore: tinta data a cio' che resta sopra. scuro: solo dove la materia e' piu' scura di cosi' (i capelli e non il cielo)"""
    sy,sx,m=_pezzo(b,c,r,morbido); q=b[sy,sx].astype(float); m=m if scuro is None else m*ss(scuro*1.35,scuro,G(al[sy,sx].mean(-1),.5)); l=(q*LU).sum(-1); e=np.maximum(l-soglia,0); z=q*((l-e)/np.maximum(l,1e-5))[...,None]; t=q/np.maximum(l,1e-5)[...,None] if colore is None else np.array(colore)/(np.array(colore)*LU).sum(); z=z+(e*resta)[...,None]*t; b[sy,sx]=(q*(1-m[...,None])+z*m[...,None]).astype(b.dtype); return b
def alza(b,c,r,minimo,morbido=2.):
    """i buchi neri (narici) non scendono sotto un bruno"""
    sy,sx,m=_pezzo(b,c,r,morbido); q=b[sy,sx].astype(float); z=(q**3+np.array(minimo)**3)**(1/3); b[sy,sx]=(q*(1-m[...,None])+z*m[...,None]).astype(b.dtype); return b
def scalda(b,al,c,r,guadagno,sotto=(.34,.55),lana=(.78,.81),morbido=14.):
    """cambia tinta alla lana solo dove e' in ombra"""
    sy,sx,m=_pezzo(b,c,r,morbido); q=b[sy,sx]; A=al[sy,sx]; m=m*ss(*lana,G(A[...,1],.6)/np.maximum(G(A[...,0],.6),1e-3))*ss(sotto[1],sotto[0],G(q[...,0],1.5)); b[sy,sx]=(q*(1+(np.array(guadagno)-1)*m[...,None])).astype(b.dtype); return b
def spingi(b,al,c,r,v):
    """sposta di pochi pixel un pezzo di contorno, sfumando a zero sul bordo dell'ellisse"""
    k=int(max(r)+6); x0,y0=int(c[0])-k,int(c[1])-k; yy,xx=np.mgrid[y0:y0+2*k+1,x0:x0+2*k+1].astype(float); w=np.clip(1-((xx-c[0])/r[0])**2-((yy-c[1])/r[1])**2,0,1)**2
    for B in(b,al): z=np.stack([MC(B[...,i],[yy-v[1]*w,xx-v[0]*w],order=1,mode='nearest') for i in range(3)],-1); B[y0:y0+2*k+1,x0:x0+2*k+1]=z.astype(B.dtype)
    return b
def _lungo(P,n=600):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; from scipy.interpolate import PchipInterpolator as PI; u=np.linspace(0,d[-1],n); Q=np.stack([PI(d,P[:,i])(u) for i in(0,1)],-1); T=np.gradient(Q,axis=0); T/=np.hypot(*T.T)[:,None]; return u,Q,np.stack([-T[:,1],T[:,0]],-1)*-1
def fili(b,al,n,da=None,a=None,via=None,scosta=(-3.,3.),tratto=(40.,120.),largo=(.2,.45),forza=(.4,1.),arco=3.,disordine=2.,punta=.5,radice=.12,tono=(.7,1.3),colore=(.024,.0215,.019),modo='copre',ombra=0.,seme=1,sp=6):
    """capelli disegnati a uno a uno sopra il render, in luce lineare (a 1 mm per pixel un capello e' largo 0,1-0,5 pixel: si disegna 6 volte piu' grande e si rimpicciolisce).
    da, a: due spezzate; ogni capello va da un punto della prima al punto corrispondente della seconda. Oppure via: una spezzata che i capelli seguono di lato (scosta, in pixel, positivo a destra di chi scende) per un tratto. modo 'tono': dentro la massa, schiarisce o scurisce soltanto"""
    from PIL import Image,ImageDraw; g=np.random.default_rng(seme); L=[]; t=np.linspace(0,1,30)[:,None]
    for i in range(n):
        if via is None:
            _,A,_a=_lungo(da); _,Z,_z=_lungo(a); u=g.random(); i0=int(u*599); i1=int(np.clip(u+g.normal(0,disordine/60),0,1)*599); p=A[i0]+g.normal(0,.35*disordine,2); q=Z[i1]+g.normal(0,disordine,2)*(.5,1.); d=q-p; nn=np.array([-d[1],d[0]])/np.hypot(*d); k1,k2=g.normal(0,arco,2); P=(1-t)**3*p+3*(1-t)**2*t*(p+d/3+nn*k1)+3*(1-t)*t*t*(p+2*d/3+nn*(k1*.6+k2*.5))+t**3*q
        else:
            u,Q,N=_lungo(via); l=g.uniform(*tratto); s=g.uniform(-.15*l,max(u[-1]-.7*l,1.)); x=(s+l*t[:,0]); j=np.clip(np.interp(x,u,np.arange(len(u))),0,len(u)-1).astype(int); o0=g.uniform(*scosta); o=o0+g.normal(0,disordine)*(t[:,0]-.3)+arco*g.normal(0,.5)*np.sin(np.pi*t[:,0]*g.uniform(.7,1.6)+g.uniform(0,3)); P=Q[j]+N[j]*o[:,None]; P=P[(x>=0)&(x<=u[-1])]
            if len(P)<6: continue
        L.append((P,g.uniform(*largo),g.uniform(*forza),g.uniform(*tono)))
    T=np.concatenate([p for p,*_ in L]); k=8; x0,y0=np.floor(T.min(0)).astype(int)-k; x1,y1=np.ceil(T.max(0)).astype(int)+k; x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,b.shape[1]),min(y1,b.shape[0]); w,h=x1-x0,y1-y0; I=[Image.new('L',(w*sp,h*sp)) for _ in(0,1)]; D=[ImageDraw.Draw(x) for x in I]
    for P,la,fo,to in L:
        m=len(P); v=np.linspace(0,1,m); z=la*(1-.8*ss(1-punta,1,v))*(.35+.65*ss(0,max(radice,1e-3),v)); P=(P-(x0,y0))*sp
        for i in range(m-1):
            e=z[i]*sp; c=fo*min(1.,e); D[0].line([*P[i],*P[i+1]],fill=int(255*c),width=max(1,int(round(e)))); D[1].line([*P[i],*P[i+1]],fill=int(127*c*to),width=max(1,int(round(e))))
    co,ct=[np.asarray(x,float).reshape(h,sp,w,sp).mean((1,3))/f for x,f in zip(I,(255.,127.))]; q=b[y0:y1,x0:x1].astype(float); to=(ct/np.maximum(co,1e-4))[...,None]; co=co[...,None]
    if modo=='tono': A=al[y0:y1,x0:x1]; co=co*(ss(.17,.11,G(A.mean(-1),.6))*ss(.25,.12,(A.max(-1)-A.min(-1))/np.maximum(A.max(-1),1e-3)))[...,None]
    if ombra: o=G(np.roll(co[...,0],(3,2),(0,1)),1.6)[...,None]; q=q*(1-ombra*np.clip(o*2,0,1))
    q=q*(1+co*(to-1)) if modo=='tono' else q*(1-co)+np.array(colore)*to*co; b[y0:y1,x0:x1]=q.astype(b.dtype); return b
def contorno(b,via,largo=4.,fuori=10.,resta=(.05,.9),passo=7.,tinta=(2.,.47),seme=1):
    """il filo di sole sul bordo dei capelli: da riga continua color crema (sembrava il bordo di un ritaglio) a capelli accesi uno si' e uno no, dorati come la spalla"""
    from scipy.spatial import cKDTree; u,Q,N=_lungo(via,1200); x0,y0=np.floor(Q.min(0)).astype(int)-14; x1,y1=np.ceil(Q.max(0)).astype(int)+14; yy,xx=np.mgrid[y0:y1,x0:x1].astype(float); q=b[y0:y1,x0:x1].astype(float); dd,j=cKDTree(Q).query(np.stack([xx,yy],-1)); F=Q-N*fuori; f=np.stack([G(MC(b[...,i],[F[:,1],F[:,0]],order=1,mode='nearest'),25) for i in range(3)],-1)[j]
    g=np.random.default_rng(seme); r=G(g.standard_normal(len(u)),passo*len(u)/u[-1]/2); r=r/r.std()+.5*(lambda z:z/z.std())(G(g.standard_normal(len(u)),passo*len(u)/u[-1]/7)); k=resta[0]+(resta[1]-resta[0])*ss(.1,1.7,r)[j]; e=np.maximum(q-f*1.02,0); le=(e*LU).sum(-1); t=np.array([tinta[0],1.,tinta[1]]); t/=(t*LU).sum(); m=ss(largo+1.5,largo-.5,dd)*ss(0,12,u[j])*ss(u[-1],u[-1]-12,u[j]); z=q-e+(le*k)[...,None]*t; b[y0:y1,x0:x1]=(q*(1-m[...,None])+z*m[...,None]).astype(b.dtype); return b
def fai(lista):
    def f(b,al=None):
        b=b.copy(); al=None if al is None else al.copy()
        for t in lista:
            t=dict(t); t.pop('nota',None); k=t.pop('tipo','toppa')
            if k in('pelle','capelli','jeans','tinta','scalda','spingi','spegni','fili'): dict(pelle=pelle,capelli=capelli,jeans=jeans,tinta=tinta,scalda=scalda,spingi=spingi,spegni=spegni,fili=fili)[k](b,al,**t)
            elif k=='innesto': continue
            else: dict(righe=righe,toppa=toppa,ombre=ombre,lucido=lucido,chiudi=chiudi,trama=trama,unghie=unghie,filo=filo,alza=alza,contorno=contorno)[k](b,**t)
        return b
    return f
def innesta(vero,base,lista,bordo=24):
    """un pezzo rifatto da solo (figura_intera.py … x0,x1,y0,y1) si incolla sopra il render intero, passate comprese: cosi' i capelli si correggono in tre minuti invece che in quattordici"""
    def leggi(_):
        Q=[np.array(q) for q in vero(base)]; h,w=Q[0].shape[:2]
        for t in lista:
            if t.get('tipo')!='innesto': continue
            Z=vero(t['file']); x0=int(round(t['bordo'][0]*w)); y0=int(round((1-t['bordo'][3])*h)); a,l=Z[0].shape[:2]; yy,xx=np.mgrid[:a,:l]; m=np.minimum.reduce([ss(0,bordo,xx+.5),ss(0,bordo,l-xx-.5),ss(0,bordo,yy+.5),ss(0,bordo,a-yy-.5)])[...,None].astype('f4'); print('innesto',t['file'],x0,y0,l,a)
            for q,z in zip(Q,Z): q[y0:y0+a,x0:x0+l]=q[y0:y0+a,x0:x0+l]*(1-m)+z*m
        return tuple(Q)
    return leggi
if __name__=='__main__':
    import figura_intera as FI, assieme as AS_; from assieme import sviluppa_passate; i,o,t=sys.argv[1:4]; c=dict(FI.FIG); c.update(json.loads(sys.argv[4]) if len(sys.argv)>4 else {}); from tramonto import PRESET; lt=json.load(open(t)); AS_.leggi_passate=innesta(AS_.leggi_passate,i,lt)
    sviluppa_passate(o,dict(wb=c.get('wb',PRESET['campo_dorato']['wb'])),c['esp'],c.get('rimetti',.15),riduci=int(c.get('sup',2)),capelli_=c.get('capelli_',.15),nitido=c.get('nitido',.30),quota=c.get('quota',.014),puntino=FI.puntini(None,c.get('puntino',2.8)),capelli_neutri=c.get('neutri',(.5,(1.03,1.,.96),25,.345)),ritocchi=fai(lt))
    print('ritoccata',o)
