# Maglione di lana fatto di filo vero: righe di punti a maglia rasata nello spazio uv del capo -> filo ritorto a 3 capi in 3D -> peluria. mm, assi del personaggio.
from uvcap import *
from scipy.ndimage import label,distance_transform_edt
from ciocche import liscio1
MUV=1354.                                                                                          # mm per unita' uv (scala vera del cartamodello)
def strato(V,F,U,n=2048):
    """solo lo strato esterno del tessuto: il capo ha due strati con le stesse uv e giro opposto"""
    a,b,c=U[F[:,0]],U[F[:,1]],U[F[:,2]]; s=np.sign((b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1])); r=[]
    for k in (1,-1): f=F[s==k]; P,N,m,_=mappa(V,f,U,n); r.append((P,N,m>0,f))
    q=[N[(P[...,2]>200)&m][:,2].mean() for P,N,m,f in r]; print('strati, normale z davanti',np.round(q,2)); return r[int(np.argmax(q))]
@nb.njit(cache=True)
def _bil(M,x,y):
    n,m,k=M.shape; o=np.zeros((len(x),k))
    for i in range(len(x)):
        a=min(max(x[i],0.),m-1.001); b=min(max(y[i],0.),n-1.001); j=int(a); l=int(b); f=a-j; g=b-l
        for c in range(k): o[i,c]=(M[l,j,c]*(1-f)+M[l,j+1,c]*f)*(1-g)+(M[l+1,j,c]*(1-f)+M[l+1,j+1,c]*f)*g
    return o
def riempi(M,m): i=distance_transform_edt(~m,return_distances=False,return_indices=True); return M[tuple(i)]
FILO_=dict(strappo=None,tiro=None,soglia=1.3)                                                  # oltre questo allungamento della stoffa (ascella) i punti a maglia non si disegnano: verrebbero fili tesi come una scala
def filo(P,N,m,rasata=dict(W=4.3,C=3.15),costa=dict(W=4.0,C=3.1),H=1.74,a=.195,d=.80,np_=20,seme=3,tieni=None,bordo=1.2,tipo=None):
    """una curva per riga di punti e per pezzo -> lista di (x: posizioni K,3 | n: normali K,3)"""
    rg=np.random.default_rng(seme); n=P.shape[0]; lab,nl=label(m); Pf,Nf=riempi(P,m),riempi(N,m); dm=distance_transform_edt(m)*MUV/n; out=[]
    for i in range(1,nl+1):
        s=lab==i
        if s.sum()<400: continue
        ii,jj=np.nonzero(s); v0,v1,u0,u1=[q*MUV/n for q in (ii.min(),ii.max(),jj.min(),jj.max())]; h=v1-v0; e=(h<115) if tipo is None else tipo=='costa'; q=costa if e else rasata; W,C=q['W'],q['C']; y=Pf[s][:,1]; su=-1. if np.polyfit(ii,y,1)[0]<0 else 1.
        nr=int(h/C)+3; ns=int((u1-u0)/W)+2; t=np.linspace(0,ns,ns*np_+1); a0=u0-W*.5*rg.random(); k=np.floor(t); fr=t-k
        for r in range(nr):
            yc=v0+(r+.5)*C; ir=liscio1(1,len(t),rg,9*np_,1.)[0]; x=a0+W*t+a*W*np.sin(4*np.pi*fr)+.16*ir[:,0]; yy=yc-su*C*H/2*np.cos(2*np.pi*fr)+.16*ir[:,1]; z=-d*np.cos(4*np.pi*fr)+.10*ir[:,2]
            if e: g=np.where((k.astype(int)%2)==0,1.,-1.); gs=np.cos(np.pi*(t-.5)); z=z*g*.9+.95*np.sign(gs)*np.abs(gs)**.6-.4
            c0,c1=x/MUV*n-.5,yy/MUV*n-.5; dentro=_bil(dm[...,None],c0,c1)[:,0]>bordo; lb=lab[np.clip((c1+.5).astype(int),0,n-1),np.clip((c0+.5).astype(int),0,n-1)]==i; ok=dentro&lb
            if ok.sum()<np_: continue
            p=_bil(Pf,c0,c1); nn=norm(_bil(Nf,c0,c1))
            if FILO_['tiro'] is not None and tipo is None: ok&=_bil(FILO_['tiro'][...,None],c0,c1)[:,0]<FILO_['soglia']                              # li' lavora la toppa
            if FILO_['strappo'] and tipo is None: from scipy.ndimage import uniform_filter1d as uf; l3=uf(np.linalg.norm(np.gradient(p,axis=0),axis=1),np_); l2=uf(np.hypot(np.gradient(x),np.gradient(yy)),np_); ok&=l3<FILO_['strappo']*l2
            p=p+nn*z[:,None]; g=np.r_[False,np.abs(np.diff(p,axis=0)).max(1)>9]; run=np.cumsum((~ok)|g); 
            for w in np.unique(run[ok]):
                j=np.flatnonzero((run==w)&ok)
                if len(j)<np_*(3. if FILO_['strappo'] else .8): continue
                if tieni is not None and not tieni(p[j]): continue
                out.append((p[j].astype('f4'),nn[j].astype('f4')))
    return out
def ritorto(fili,capi=3,passo=6.5,rc=.45,r0=.47,seme=4):
    """ogni filo -> capi ritorti attorno all'asse. -> lista di curve (K,3)"""
    rg=np.random.default_rng(seme); o=[]
    for p,nn in fili:
        t=norm(np.gradient(p,axis=0)); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; b=norm(np.cross(t,nn)); c=np.cross(b,t); f=2*np.pi*s/passo+rg.uniform(0,6.28)
        for k in range(capi): g=f+2*np.pi*k/capi; o.append((p+r0*(np.cos(g)[:,None]*b+np.sin(g)[:,None]*c)).astype('f4'))
    return o
def curve_var(nome,L,R,mt):
    """curve di lunghezza diversa in un solo oggetto (oggetto Curves). R = raggio o lista di raggi per punto"""
    sz=np.array([len(q) for q in L]); c=bpy.data.hair_curves.new(nome); c.add_curves(sz.tolist()); X=np.concatenate(L); c.points.foreach_set('position',B(X).astype('f4').ravel()); r=np.concatenate(R) if isinstance(R,list) else np.full(len(X),R,'f4'); c.points.foreach_set('radius',r.astype('f4')); o=bpy.data.objects.new(nome,c); bpy.context.scene.collection.objects.link(o); c.materials.append(mt); return o
def lana(nome,col,trasl=.22,sheen=.25,var=.10):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new; ou=N('ShaderNodeOutputMaterial'); d=N('ShaderNodeBsdfDiffuse'); t=N('ShaderNodeBsdfTranslucent'); s=N('ShaderNodeBsdfSheen'); mx=N('ShaderNodeMixShader'); ad=N('ShaderNodeAddShader'); mx.inputs[0].default_value=trasl
    ci=N('ShaderNodeHairInfo'); hs=N('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value=(*col,1); mr=N('ShaderNodeMapRange'); mr.inputs[3].default_value=1-var; mr.inputs[4].default_value=1+var; L(ci.outputs['Random'],mr.inputs[0]); L(mr.outputs[0],hs.inputs['Value'])
    for q in (d,t): L(hs.outputs[0],q.inputs['Color'])
    s.inputs['Color'].default_value=(*[min(1,c*1.05)*sheen for c in col],1); s.inputs['Roughness'].default_value=.45; L(d.outputs[0],mx.inputs[1]); L(t.outputs[0],mx.inputs[2]); L(mx.outputs[0],ad.inputs[0]); L(s.outputs[0],ad.inputs[1]); L(ad.outputs[0],ou.inputs['Surface']); return m
def peluria(fili,n,lung=(2.5,8.),raggio=.014,seme=9,fuori=.75,rfilo=1.2):
    """fibre che sfuggono dal filo"""
    rg=np.random.default_rng(seme); P=np.concatenate([q[0] for q in fili]); N=np.concatenate([q[1] for q in fili]); T=np.concatenate([norm(np.gradient(q[0],axis=0)) for q in fili]); i=rg.integers(0,len(P),n); K=6; L=rg.uniform(*lung,n)*np.exp(rg.normal(0,.3,n)); d=norm(N[i]*fuori+T[i]*rg.normal(0,.7,n)[:,None]+rg.normal(0,.55,(n,3))); a=norm(rg.standard_normal((n,3))); X=np.zeros((n,K,3),'f4'); X[:,0]=P[i]+norm(N[i]+rg.normal(0,.5,(n,3)))*rfilo*.8; cu=rg.normal(0,.38,n)
    for k in range(1,K): d=norm(d+np.cross(a,d)*cu[:,None]+rg.normal(0,.10,(n,3))); X[:,k]=X[:,k-1]+d*(L/(K-1))[:,None]
    R=(raggio*np.exp(rg.normal(0,.25,n)))[:,None]*np.array([1,1,.95,.85,.7,.4]); return X,R.astype('f4')
if __name__=='__main__':
    # campioncino piatto per regolare il punto: maglia.py uscita
    out=sys.argv[1]; S=scena(); n=512; g=(np.arange(n)+.5)/n*MUV; X,Y=np.meshgrid(g,g); k=(np.abs(X-600)<70)&(np.abs(Y-600)<70); P=np.stack([X-600,-(Y-600)*1.,3*np.sin(X/25.)],-1); N=np.zeros_like(P); N[...,2]=1.
    f=filo(P,N,k,bordo=0.); print('fili',len(f),sum(len(q[0]) for q in f)); m=lana('lana',(.72,.62,.49)); r=ritorto(f); curve_var('filo',r,.45,m); mp=lana('pelo',(.80,.71,.58),trasl=.45,sheen=.1); x,R=peluria(f,30000,(1.4,4.),.017,rfilo=.9,fuori=.5); curve('peluria',x,R,mp); x,R=peluria(f,5000,(4,10.),.015,seme=2,rfilo=.9); curve('peluria2',x,R,mp)
    mesh('sotto',np.array([[-90,-90,-2.6],[90,-90,-2.6],[90,90,-2.6],[-90,90,-2.6]],float),np.array([[0,1,2,3]]),{},lana('sotto',(.42,.34,.25)))
    area('a',(-500,400,350),(0,0,0),300,300,9e6,(1,.92,.82)); mondo((.45,.5,.55),.5); camera((0,-250,1500),(0,0,0),105,(520,520)); rende(out,24,0)
