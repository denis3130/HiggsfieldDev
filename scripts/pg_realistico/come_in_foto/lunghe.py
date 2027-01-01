# Le lunghezze della figura intera: sotto la mascella i capelli davanti scendono lisci fino al petto, posati sul maglione, a ciocche con le punte sfalsate.
import numpy as np, numba as nb
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates as mc, grey_dilation as gd
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def davanti_del_maglione(V,F,cel=4.,x0=-240.,y0=-420.,nx=120,ny=100):
    """quanto sporge in avanti il maglione, per x e y (mm): sopra la spalla continua con il valore della cresta"""
    q=np.concatenate([V[F].mean(1),V[np.unique(F)]]); q=q[(np.abs(q[:,0])<238)&(q[:,1]>y0)&(q[:,1]<-60)]; i=((q[:,0]-x0)/cel).astype(int); j=((q[:,1]-y0)/cel).astype(int); k=(i>=0)&(i<nx)&(j>=0)&(j<ny); H=np.full((nx,ny),-1e4); np.maximum.at(H,(i[k],j[k]),q[k,2]); H=np.where(H<-9e3,gd(H,size=(3,3)),H)
    for a in range(nx):
        b=np.flatnonzero(H[a]>-9e3)
        if len(b): H[a,b[-1]:]=H[a,b[-1]]; H[a,:b[0]]=H[a,b[0]]; v=np.flatnonzero(H[a]<-9e3); H[a,v]=np.interp(v,b,H[a,b]) if len(v) else H[a,v]
    b=np.flatnonzero((H>-9e3).all(1)); [H.__setitem__(a,H[b[np.argmin(np.abs(b-a))]]) for a in range(nx) if a not in set(b.tolist())]; H=G(H,1.1)
    return lambda x,y: mc(H,[(np.asarray(x)-x0)/cel-.5,(np.asarray(y)-y0)/cel-.5],order=1,mode='nearest')
@nb.njit(cache=True,fastmath=True)
def teso(y,z):
    """filo teso: la curva piu' bassa che sta sopra z(y) senza conche (inviluppo concavo), un capello per riga"""
    n,K=y.shape; o=z.copy(); s=np.zeros(K,np.int64)
    for i in range(n):
        m=0
        for k in range(K):
            while m>1:
                a,b=s[m-2],s[m-1]
                if (z[i,b]-z[i,a])*(y[i,a]-y[i,k])<=(z[i,k]-z[i,a])*(y[i,a]-y[i,b]): m-=1
                else: break
            s[m]=k; m+=1
        for q in range(m-1):
            a,b=s[q],s[q+1]
            for k in range(a,b): t=(y[i,a]-y[i,k])/max(y[i,a]-y[i,b],1e-6); o[i,k]=z[i,a]*(1-t)+z[i,b]*t
    return o
LATI={-1:dict(alto=(-38.,-112.),petto=(-45.,-104.),punte=(-47.,-106.),fine=-336.,dietro=.40,vento=5.),1:dict(alto=(44.,112.),petto=(50.,122.),punte=(80.,166.),fine=-310.,dietro=.20,vento=13.)}            # le punte restano larghe quasi quanto il petto: se si stringono la ciocca finisce a pennello
def riflesso(g):
    """g: scarti (0 = media) -> indice di rifrazione: quanto e' lucido quel punto del capello"""
    f=np.sqrt(np.clip(.046*np.exp(g),.004,.30)); return ((1+f)/(1-f)).astype('f4')
def rumore1(x,passo,rg):
    """rumore morbido in una dimensione (scarto 1): vicini simili, a distanza 'passo' indipendenti"""
    q=np.asarray(x,float)/passo; b=np.floor(q).astype(int); t=q-b; t=t*t*(3-2*t); v=rg.standard_normal(4096); return (v[b%4096]*(1-t)+v[(b+1)%4096]*t)*1.25
def rumore2(x,y,px,py,rg):
    qx,qy=np.asarray(x,float)/px,np.asarray(y,float)/py; a,b=np.floor(qx).astype(int),np.floor(qy).astype(int); t,u=qx-a,qy-b; t,u=t*t*(3-2*t),u*u*(3-2*u); v=rg.standard_normal((256,256)); f=lambda i,k: v[i%256,k%256]; return ((f(a,b)*(1-t)+f(a+1,b)*t)*(1-u)+(f(a,b+1)*(1-t)+f(a+1,b+1)*t)*u)*1.5
def lucidi(P,seme=5,forza=1.,c=(0.,-18.)):
    """i capelli corti (cima, frangia, lati): la lucentezza cambia a ciocche, non capello per capello, senno' da lontano la chioma e' un nero piatto"""
    P=np.asarray(P,float); rg=np.random.default_rng(seme); m=P[:,int(P.shape[1]*.55)]; a=np.arctan2(m[:,0]-c[0],m[:,2]-c[1])*92; g=.52*rumore1(a,16.,rg)+.50*rumore1(a,6.5,rg)+.34*rumore1(a,2.6,rg); return riflesso(forza*(g[:,None]+.50*rumore2(a[:,None]*np.ones(P.shape[1]),P[...,1],9.,34.,rg)+.30*rg.standard_normal(len(P))[:,None]))
def lucidi_lunghe(P,seme=9,forza=.62,base=-.35,tratto=.35,passo=(8.,22.)):
    """lunghezze: la luce si spezza in tratti corti e in ciocche sottili (2-5 mm); a fasce larghe e continue sembravano nastri di plastica"""
    P=np.asarray(P,float); rg=np.random.default_rng(seme); k=np.abs(P[...,1]+190).argmin(1); i=np.arange(len(P)); a=P[i,k,0]+.35*P[i,k,2]; g=.22*rumore1(a,11.,rg)+.50*rumore1(a,4.2,rg)+.42*rumore1(a,1.9,rg)+.30*rg.standard_normal(len(P)); A=np.repeat(a[:,None],P.shape[1],1); return riflesso(base+forza*(tratto*g[:,None]+.62*rumore2(A,P[...,1],3.4,passo[0],rg)+.35*rumore2(A,P[...,1],9.,passo[1],rg)))
def cresta(V,F,x,mezzo=6.):
    """la cima della spalla del maglione per ogni x: quota e profondita'"""
    q=V[np.unique(F)]; q=q[(q[:,1]>-230)&(np.abs(q[:,0])<215)]; g=np.arange(-210,211,6.); y=np.full(len(g),np.nan); z=y.copy()
    for k,b in enumerate(g):
        m=np.abs(q[:,0]-b)<mezzo
        if m.sum()>4: h=np.percentile(q[m,1],99.5); y[k]=h; z[k]=np.median(q[m&(q[:,1]>h-5),2])
    o=np.isfinite(y); y,z=G1(np.interp(g,g[o],y[o]),1.5),G1(np.interp(g,g[o],z[o]),1.5); return np.interp(x,g,y),np.interp(x,g,z)
def allunga(L,V,F,seme=23,taglio=-40.,sfuma=17.,K=72,mazzi=11,mazzetti=120,lati=LATI,spess=17.,dietro=6.,stretti=.34,fili=.66,onda=4.6,sfila=135.,stringi=.10,contrasto=.78):
    """L: gruppi (nome,P,R,tinta). Le ciocche davanti si fermano a 'taglio' e proseguono nuove fino al petto; una parte (lati[..]['dietro'], le piu' esterne) passa dietro la spalla. I gruppi 'lunghe' hanno in piu' l'indice di rifrazione punto per punto"""
    rg=np.random.default_rng(seme); D=davanti_del_maglione(V,F); out=[]; N=[]
    for g in L:
        P=np.asarray(g[1],float); R=np.asarray(g[2],float); R=(R[:,None]*np.ones(P.shape[1]) if R.ndim==1 else R).copy(); T=np.asarray(g[3],float) if len(g)>3 else np.zeros(len(P))
        if g[0] in ('capelli','strato','ciocche','volanti'):
            n,m=R.shape; yc=taglio+rg.normal(0,sfuma,n); viva=R>1e-4; y=P[...,1]; c=(y[:,:-1]>yc[:,None])&(y[:,1:]<=yc[:,None])&viva[:,1:]&viva[:,:-1]; ha=c.any(1); j=c.argmax(1); i=np.flatnonzero(ha); j=j[i]; p=P[i,j]; f=p[:,2]>dietro; i,j=i[f],j[f]
            ini=np.maximum(j-max(3,m//9),0); N.append((P[i,ini],P[i,(ini+j)//2],P[i,j],R[i,j],T[i],np.full(len(i),dict(capelli=0,strato=1,ciocche=1,volanti=1)[g[0]])))
            k=np.arange(m)[None]>j[:,None]; R[i]=np.where(k,0.,R[i])                                                  # il pezzo vecchio finisce dove comincia la lunghezza nuova
            giro_=(P[...,1]<-55)&(P[...,2]>dietro+6)&(np.arange(m)[None]>0); no=np.ones(n,bool); no[i]=False; w=no&giro_.any(1); R[w]=np.where(np.arange(m)[None]>=giro_[w].argmax(1)[:,None],0.,R[w])   # chi sta dietro il collo non torna davanti sul colletto
            basso=~ha&(P[:,0,1]<taglio+4)&(P[:,0,2]>dietro); R[basso]=0                                              # le ciocche nate piu' in basso non servono piu'
        out.append((g[0],P.astype('f4'),R.astype('f4'),*g[3:]))
    a,b,c,r,t,sopra=[np.concatenate(x) for x in zip(*N)]; lato=np.where(c[:,0]<0,-1,1); tutti=[]
    for s in (-1,1):
        q=lati[s]; i=np.flatnonzero(lato==s); i=i[rg.permutation(len(i))[:19000]]; C=c[i]; est=np.abs(C[:,0]); u=.62*np.argsort(np.argsort(est))/len(i)+.38*np.argsort(np.argsort(-C[:,2]))/len(i); u=np.argsort(np.argsort(u+rg.normal(0,.035,len(i))))/len(i)            # 0 verso il viso, 1 verso fuori
        die=(u+.05*rumore1(C[:,1]+u*300,14.,rg)+rg.normal(0,.03,len(i)))>1-q['dietro']; tutti.append(dietro_spalla(a[i][die],b[i][die],C[die],r[i][die],t[i][die],u[die],V,F,rg,s)); i=i[~die]; u=np.argsort(np.argsort(u[~die]))/len(i); A,B_,C=a[i],b[i],c[i]; n=len(i)
        ce=np.sort(np.clip((np.arange(mazzi)+.5)/mazzi+rg.normal(0,.030,mazzi),0,1)); mz=np.abs(u[:,None]-ce[None]).argmin(1); cf=np.sort(rg.random(mazzetti)); mf=np.abs(u[:,None]+rg.normal(0,.01,(n,1))-cf[None]).argmin(1)
        v=rg.random(n); v=np.where(sopra[i]>0,.72+.28*v,v); alto_=rg.normal(0,1.9,mazzi)[mz]+rg.normal(0,1.1,mazzetti)[mf]                                                         # spessore: gli strati del ritratto restano in superficie; ogni ciocca sta un po' piu' su o piu' giu'
        yf=q['fine']+rg.normal(0,17,mazzi)[mz]+rg.normal(0,11,mazzetti)[mf]+sfila*rg.beta(.85,1.8,n)+12*np.clip(u-.55,0,1)*2+8*(u<.12); S=np.linspace(0,1,K)[None]; y=C[:,1:2]+(yf[:,None]-C[:,1:2])*S
        la=lambda k,w: q[k][0]+(q[k][1]-q[k][0])*w; e1,e2=ss(-44,-165,y),ss(-165,-330,y); st=ss(-190,-335,y)*stretti; stf=ss(-180,-330,y)*fili; uu=u[:,None]+(ce[mz]-u)[:,None]*st; uu=uu+(cf[mf][:,None]-uu)*stf*(1-.55*st); uu=uu+(.5-uu)*stringi*ss(-170,-335,y); xl=la('petto',uu)*(1-e2)+la('punte',uu)*e2
        fa=(1.2*uu+rg.normal(0,.55,mazzi)[mz][:,None]+rg.normal(0,.35,mazzetti)[mf][:,None]+s); am=(1+.35*rg.normal(0,1,mazzi)[mz])[:,None]; on=am*(onda*np.sin((y+44)/50.+fa)+.50*onda*np.sin((y+44)/24.+fa*2.3+rg.normal(0,.22,n)[:,None]))*ss(-60,-190,y)+(q['vento']*(1+.45*rg.normal(0,1,mazzi)[mz]))[:,None]*ss(-120,-335,y)**1.2; ir=np.cumsum(rg.normal(0,.055,(n,K)),1); ir-=ir[:,:1]; x=C[:,:1]*(1-e1)+xl*e1+on+ir*ss(-60,-140,y)+rg.normal(0,1.1,n)[:,None]*e2; sc=rg.random(n)<.035; x+=(sc*(rg.normal(0,12,n)+s*4))[:,None]*ss(-120,-320,y)**1.3
        off=(1.4+spess*(v[:,None]*.85+.15*(1-np.abs(2*uu-1)))*(1-.50*ss(-210,-325,y))*(1-.35*np.abs(2*uu-1)**3))+alto_[:,None]*ss(-70,-130,y); su_=D(x,y)+np.maximum(off,1.); w0=ss(-44,-78,y)[...]; z=np.where(y>-92,np.minimum(su_,C[:,2:3]),su_); z[:,0]=C[:,2]; z=teso(y,z); z=G1(z,2.6,axis=1,mode='nearest'); z+=(C[:,2:3]-z[:,:1])*ss(-110,-44,y)+am*(.45*onda)*np.sin((y+44)/36.+fa*1.7)*ss(-80,-180,y)
        z=np.maximum(z,D(x,y)+1.0); P=np.stack([x,y,z],-1); su=np.stack([A,B_],1); P=np.concatenate([su,P],1)                                                                                                     # il pezzo sopra serve solo a continuare la curva
        rr=np.maximum(r[i],.043)[:,None]*np.concatenate([np.ones((n,2)),np.repeat((1-.55*S**3)*np.minimum(1,(1-S)*9+.12),n,0)],1); g=.42*rg.standard_normal(mazzi)[mz]+.55*rg.standard_normal(mazzetti)[mf]+.30*rg.standard_normal(n); lu=riflesso(contrasto*(g[:,None]+.55*rumore2(mf[:,None]*7.+mz[:,None]*31.,P[...,1],1.,46.,rg)+.35*rumore2(mz[:,None]*13.,P[...,1],1.,80.,rg)))
        tutti.append(('lunghe',P.astype('f4'),rr.astype('f4'),t[i].astype('f4'),lu))
    print('lunghezze',[len(q[1]) for q in tutti],'davanti a x=-80: y -130,-200,-300 ->',D(np.full(3,-80.),np.array([-130.,-200,-300])).round()); return out+tutti
def dietro_spalla(A,B_,C,r,t,u,V,F,rg,s,K=40):
    """le ciocche piu' esterne scendono accanto al collo, scavalcano la spalla e spariscono dietro"""
    n=len(C); S=np.linspace(0,1,K)[None]; x1=C[:,0]+s*rg.uniform(2,16,n); yc,zc=cresta(V,F,x1); gr=rg.normal(0,2.2,64)[(u*977).astype(int)%64]; yb=yc+4+7*rg.random(n)+gr*.6; y=C[:,1:2]+((yb-55)[:,None]-C[:,1:2])*S; w=ss(0,1,(C[:,1:2]-y)/np.maximum(C[:,1:2]-yb[:,None],8)); z=C[:,2:3]*(1-w)+(zc-10-10*rg.random(n))[:,None]*w-78*ss(yb[:,None]+6,(yb-50)[:,None],y); x=C[:,:1]+(x1-C[:,0])[:,None]*ss(0,1,S*1.6)+1.2*np.sin(y/17.+gr[:,None]); P=np.stack([x,y,z],-1); P=np.concatenate([np.stack([A,B_],1),P],1); return ('lunghe',P.astype('f4'),(np.maximum(r,.043)[:,None]*np.ones(K+2)).astype('f4'),t.astype('f4'),riflesso(.6*rumore1(u*400,9.,rg)[:,None]+.35*rg.standard_normal(n)[:,None]+.4*rumore2(u[:,None]*60,P[...,1],1.,30.,rg)))

def mappa_capelli(L,gruppi,cel=2.,x0=-150.,y0=-60.,nx=150,ny=115):
    """quanto sporgono in avanti i capelli (mm) visti di fronte"""
    H=np.full((nx,ny),-1e4)
    for g in L:
        if g[0] not in gruppi: continue
        P=np.asarray(g[1],float).reshape(-1,3); R=np.asarray(g[2],float); R=(R[:,None]*np.ones(g[1].shape[1]) if R.ndim==1 else R).ravel(); i=((P[:,0]-x0)/cel).astype(int); j=((P[:,1]-y0)/cel).astype(int); k=(i>=0)&(i<nx)&(j>=0)&(j<ny)&(R>1e-3); np.maximum.at(H,(i[k],j[k]),P[k,2])
    e=H>-9e3; w=G(e.astype(float),1.3); M=np.where(w>.03,G(np.where(e,H,0.),1.3)/np.maximum(w,.03),np.nan); return M,e,(x0,y0,cel)
PROF={}
def profilo(L,seme=31,n=2600,c=(0.,52.),forma=None,vista=None):
    """visto di fronte il contorno della testa deve essere una curva sola: una falda sottile di capelli segue il profilo, dalla cima ai lati"""
    rg=np.random.default_rng(seme); Q=[]; Z=[]
    for g in L:
        if g[0] in ('volanti','fili_luce','lunghe'): continue
        P=np.asarray(g[1],float).reshape(-1,3); R=np.asarray(g[2],float); R=(R[:,None]*np.ones(g[1].shape[1]) if R.ndim==1 else R).ravel(); k=(R>1e-3)&(P[:,1]>10); Q.append(P[k])
    Q=np.concatenate(Q); a=np.arctan2(Q[:,1]-c[1],Q[:,0]-c[0]); a=np.where(a<-np.pi/2,a+2*np.pi,a); r=np.hypot(Q[:,0]-c[0],Q[:,1]-c[1]); g=np.radians(np.arange(-28,209,2.)); R=np.zeros(len(g)); z=np.zeros(len(g))
    for i,b in enumerate(g): k=np.abs(a-b)<np.radians(1.3); R[i],z[i]=(np.percentile(r[k],99.6),np.median(Q[k&(r>np.percentile(r[k],99.6)-2.5),2])) if k.sum()>5 else (np.nan,np.nan)
    k=np.isfinite(R); R,z=np.interp(g,g[k],R[k]),np.interp(g,g[k],z[k]); Rl=G1(np.maximum(R,G1(R,3.)),3.2,mode='nearest')+.4; z=G1(z,4.,mode='nearest');
    if forma is not None: z=np.interp(forma.th,g,z); g,Rl,c=forma.th,forma.rr-.5,tuple(forma.c0); R=Rl
    PROF.update(g=g,R=Rl,c=c,vista=vista); print('profilo: gradini chiusi mm',np.percentile(Rl-R,[5,50,95]).round(1)); out=[]; K=46
    for s in (-1,1):
        t0=np.radians(90)-s*np.radians(rg.uniform(-26,46,n)); t1=np.radians(90)-s*np.radians(rg.uniform(84,116,n)); S=np.linspace(0,1,K)[None]; t=t0[:,None]+(t1-t0)[:,None]*S; d=5.5*rg.beta(1.,1.5,n); ro=np.interp(t,g,Rl)-d[:,None]-1.6*(S-.5)**2*rg.normal(0,1,n)[:,None]; fi=np.clip((S-.66)/.34,0,1)**2; ro=ro-8.*fi; zz=np.interp(t,g,z)+rg.normal(0,9,n)[:,None]-6*(1-S)*rg.random(n)[:,None]-12.*fi; P=np.stack([c[0]+ro*np.cos(t),c[1]+ro*np.sin(t),zz],-1); P=vista.da(P) if vista is not None else P; out.append((P,np.full((n,K),.047)*np.minimum(1,np.minimum(S*10,(1-S)*6)+.05),rg.random(n)))
    return ('profilo',*[np.concatenate(v).astype('f4') for v in zip(*out)])
def ponte(L,seme=37,n=2400,fasce=((-24.,-46.,-30.,-60.),(38.,66.,46.,84.))):
    """tra la frangia e i lati restava una giuntura: capelli che scendono dalla cima la coprono, posati sopra gli altri"""
    rg=np.random.default_rng(seme); M,e,(x0,y0,ce)=mappa_capelli(L,('capelli','strato','ciocche','corona','ripiena','ripiena_b')); K=54; out=[]; f=lambda x,y: mc(np.nan_to_num(M,nan=-60.),[(x-x0)/ce-.5,(y-y0)/ce-.5],order=1,mode='nearest')
    for a,b,a1,b1 in fasce:
        u=rg.random(n); S=np.linspace(0,1,K)[None]; yt=147-.0035*(a+(b-a)*u)**2-rg.uniform(0,16,n); yb=rg.uniform(24,74,n); y=yt[:,None]+(yb-yt)[:,None]*S; x=(a+(b-a)*u)[:,None]*(1-S)+(a1+(b1-a1)*u)[:,None]*S+np.sign(a)*5*np.sin(np.pi*S)+rg.normal(0,.8,n)[:,None]*np.sin(3*S+rg.uniform(0,6,n)[:,None]); z=G1(f(x,y),2.5,axis=1,mode='nearest')+.5+1.5*rg.random(n)[:,None]; out.append((np.stack([x,y,z],-1),np.full((n,K),.046)*np.minimum(1,np.minimum(S*9,(1-S)*5)+.05),rg.random(n)))
    return ('ponte',*[np.concatenate(v).astype('f4') for v in zip(*out)])
def velo_frangia(L,seme=43,n=3000,mazzi=15,x=(-30.,44.),xg=(-24.,36.),y0=147.,giu=(55.,71.),sfila=34.):
    """in mezzo la frangia si apriva su un triangolo di fronte e la cima finiva ad arco, come un cappuccio: ciocche continue dal vertice fino alle punte, a mazzetti, posate sopra le altre"""
    rg=np.random.default_rng(seme); M,e,(x0,y_,ce)=mappa_capelli(L,('capelli','strato','ciocche','corona','ripiena','ripiena_b','ponte')); K=64; f=lambda a,b: mc(np.nan_to_num(M,nan=-60.),[(a-x0)/ce-.5,(b-y_)/ce-.5],order=1,mode='nearest')
    u=rg.random(n); S=np.linspace(0,1,K)[None]; c=np.sort(np.clip((np.arange(mazzi)+.5)/mazzi+rg.normal(0,.018,mazzi),0,1)); m=np.abs(u[:,None]-c[None]).argmin(1); yt=y0-.0035*(x[0]+(x[1]-x[0])*u)**2-rg.uniform(0,18,n); yb=rg.uniform(*giu,mazzi)[m]+sfila*rg.beta(.8,2.2,n); y=yt[:,None]+(yb-yt)[:,None]*S
    uu=u[:,None]+(c[m]-u)[:,None]*.62*ss(.55,1.,S); px=(x[0]+(x[1]-x[0])*uu)*(1-S)+(xg[0]+(xg[1]-xg[0])*uu)*S+(rg.normal(0,1.3,mazzi)[m][:,None]+rg.normal(0,.7,n)[:,None])*np.sin(2.4*S+rg.uniform(0,6,n)[:,None])+rg.normal(0,2.2,mazzi)[m][:,None]*S**2; z=G1(f(px,y),2.5,axis=1,mode='nearest')+.4+1.6*rg.random(n)[:,None]
    return ('ponte',np.stack([px,y,z],-1).astype('f4'),(np.full((n,K),.043)*np.minimum(1,np.minimum(S*9,(1-S)*6)+.06)).astype('f4'),rg.random(n).astype('f4'))
def pelucchi(L,seme=41,n=70,c=(0.,52.)):
    """qualche capello sottile che scappa dal profilo"""
    rg=np.random.default_rng(seme); P_=[g for g in L if g[0]=='profilo'][0][1].astype(float); i=rg.integers(0,len(P_),n); K=P_.shape[1]; S=np.linspace(0,1,K)[None,:,None]; P=P_[i].copy(); r=P-np.array([c[0],c[1],0]); r[...,2]=0; r/=np.linalg.norm(r,axis=-1,keepdims=True); P+=r*(rg.uniform(1.5,9,n)[:,None,None]*np.sin(np.pi*np.clip(S*rg.uniform(.6,1.1,n)[:,None,None],0,1))); return ('pelucchi',P.astype('f4'),np.full((n,K),.030).astype('f4')*np.minimum(1,(1-S[...,0])*6+.1).astype('f4'),rg.random(n).astype('f4'))

def calotta_piena(V,margine=2.6,y0=100.):
    """la calotta scura sotto i capelli arriva a 'margine' mm dal profilo visto di fronte: in cima non si vede il cielo attraverso"""
    g,R,c=PROF['g'],PROF['R'],PROF['c']; vi=PROF.get('vista'); V=vi.di(V) if vi is not None else V.copy(); a=np.arctan2(V[:,1]-c[1],V[:,0]-c[0]); a=np.where(a<-np.pi/2,a+2*np.pi,a); r=np.hypot(V[:,0]-c[0],V[:,1]-c[1]); k=(V[:,1]>y0-15)&(V[:,2]<82); m=np.array([(r[k&(np.abs(a-b)<np.radians(2.5))].max() if (k&(np.abs(a-b)<np.radians(2.5))).sum() else np.nan) for b in g]); ok=np.isfinite(m); f=np.where(ok,(R-margine)/np.where(ok,m,1),1.); f=G1(np.interp(g,g[ok],f[ok]),2.); w=ss(y0-12,y0+12,V[:,1]); q=1+(np.clip(np.interp(a,g,f),.94,1.25)-1)*w; V[:,0]=c[0]+(V[:,0]-c[0])*q; V[:,1]=c[1]+(V[:,1]-c[1])*q; print('calotta: scala',np.percentile(q[k],[1,50,99]).round(3)); return vi.da(V) if vi is not None else V

def lustro_punti(P,l,vista,y=(92.,140.),t=(.22,.74),minimo=1.04,tutto=False):
    """in cima i capelli vanno verso chi guarda: di taglio rifletterebbero tutto il cielo (una fascia chiara). Li' il riflesso si spegne, punto per punto"""
    P=np.asarray(P,float); T=np.gradient(P,axis=1); T/=np.maximum(np.linalg.norm(T,axis=-1,keepdims=True),1e-6); w=ss(*t,np.abs(T@np.asarray(vista,float)))*(1. if tutto else ss(*y,P[...,1])); l=np.asarray(l,float); l=l if l.ndim==2 else l[:,None]; return (l*(1-w)+minimo*w).astype('f4').ravel()
