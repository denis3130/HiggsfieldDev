# Il passo. Scheletro delle gambe (anca, ginocchio, caviglia), piedi appoggiati per terra e jeans fatti cadere davvero sulle gambe con la simulazione di Blender.
# Tutto nel riferimento "del corpo" (mm; x sua sinistra, y su, z avanti), prima di girare la figura. passo.py prova.png -> simula e scrive passo.npz
import vestito as VE
from vestito import *
TERRA0=-1572.; FIANCHI=6.                                                                                # suolo della posa da ferma e giro proprio dei jeans
SK=dict(x0=-4.,anca=(84.,-742.,-12.),gin=(94.,-1110.,-18.),cav=(95.,-1482.,-26.),palla=(97.,TERRA0+5,72.))
PASSO2=dict(bac=dict(dx=14.,yaw=-6.,tilt=3.2,piv=(-4.,-705.,-12.)),suolo=20.,L=dict(x=34.,z=226.,tacco=0.,fuori=-5.),R=dict(x=-46.,z=-222.,tacco=27.,fuori=3.))      # ginocchio dietro piegato di 22 gradi (con 37 la coscia finiva con uno scalino)
SX=dict(L=1,R=-1)
def bacino(P,u=1.,p=PASSO2,w=None):
    """il bacino scende dal lato della gamba dietro, gira con la gamba davanti e si sposta su quella d'appoggio"""
    b=p['bac']; c=np.array(b['piv']); w=np.ones(len(P)) if w is None else w; Q=attorno(P,c,(0,0,1),b['tilt']*u,w); Q=attorno(Q,c,(0,1,0),b['yaw']*u,w); Q=Q.copy(); Q[:,0]+=b['dx']*u*w; return Q
def osso(l,k): v=np.array(SK[k],float); v[0]=v[0]*SX[l]+SK['x0']; return v
def piede(P,l,u=1.,p=PASSO2,rigido=False):
    """la scarpa: pianta per terra, tallone alzato attorno alla 'palla' del piede; le dita restano piatte"""
    q=p[l]; b=osso(l,'palla'); arr=np.array([q['x'],TERRA0+5+p['suolo'],q['z']]); b1=b+(arr-b)*u; W=P.copy()
    w=np.ones(len(P)) if rigido else 1-ss(b[2]-6,b[2]+34,P[:,2]); W=attorno(W,b,(1,0,0),q['tacco']*u,w); W=attorno(W,b,(0,1,0),q['fuori']*SX[l]*u,np.ones(len(P))); return W-b+b1
def terna(a,avanti): a=norm(a); x=norm(np.cross(a,avanti)); return np.stack([x,a,np.cross(x,a)],1)
def ossa(l,u=1.,p=PASSO2):
    """-> anca, ginocchio, caviglia in posa e le due rotazioni (coscia, stinco)"""
    h0,k0,c0=[osso(l,k) for k in ('anca','gin','cav')]; h=bacino(h0[None],u,p)[0]; c=piede(c0[None],l,u,p,True)[0]; l1,l2=np.linalg.norm(k0-h0),np.linalg.norm(c0-k0); d=c-h; D=np.linalg.norm(d); a=d/D; D=min(D,.9995*(l1+l2)); m=(l1*l1-l2*l2+D*D)/(2*D); g=math.radians(.6*p[l]['fuori']*SX[l]*u); av=np.array([math.sin(g),0,math.cos(g)]); pe=norm(av-(av@a)*a); k=h+a*m+pe*math.sqrt(max(l1*l1-m*m,0)); Rt=terna(k-h,av)@terna(k0-h0,np.array([0,0,1.])).T; Rs=terna(c-k,av)@terna(c0-k0,np.array([0,0,1.])).T; return h,k,c,Rt,Rs,(h0,k0,c0),float(np.degrees(np.arccos(np.clip(norm(k-h)@norm(c-k),-1,1))))
def gamba(P,l,u=1.,p=PASSO2,morb=46.):
    """pelle della gamba: coscia, ginocchio morbido, stinco"""
    h,k,c,Rt,Rs,(h0,k0,c0),_=ossa(l,u,p); w=ss(k0[1]+morb,k0[1]-morb,P[:,1])[:,None]; return ((P-h0)@Rt.T+h)*(1-w)+((P-k0)@Rs.T+k)*w
RAGGI=np.array([(-690,64,68,-14),(-742,74,77,-14),(-800,75,77,-15),(-880,72,73,-14),(-960,67,68,-13),(-1040,60,62,-11),(-1090,56,60,-7),(-1120,54,58,-6),(-1160,52,53,-14),(-1220,53,55,-24),(-1290,50,51,-28),(-1360,43,44,-25),(-1430,36,38,-22),(-1482,33,37,-20)],float)      # y, mezza larghezza x, mezza profondita' z, spostamento in z rispetto all'osso
def malla_gamba(l,n=40,passo=11.):
    y=np.arange(-690,-1482,-passo); rx_,rz_,dz=[np.interp(-y,-RAGGI[:,0],RAGGI[:,i]) for i in (1,2,3)]; h,k,c=[osso(l,q) for q in ('anca','gin','cav')]; cx=np.interp(-y,[-h[1],-k[1],-c[1]],[h[0],k[0],c[0]]); cz=np.interp(-y,[-h[1],-k[1],-c[1]],[h[2],k[2],c[2]])*0+osso(l,'anca')[2]*0; cz=dz-6.; a=np.linspace(0,2*np.pi,n,endpoint=False); X=cx[:,None]+rx_[:,None]*np.cos(a); Z=cz[:,None]+rz_[:,None]*np.sin(a); V=np.stack([X,np.repeat(y[:,None],n,1),Z],-1).reshape(-1,3); i=np.arange(len(y)*n).reshape(-1,n); j=np.roll(i,-1,1); F=np.concatenate([np.stack([i[:-1],j[:-1],j[1:]],-1).reshape(-1,3),np.stack([i[:-1],j[1:],i[1:]],-1).reshape(-1,3)])
    V=np.concatenate([V,[[cx[0],y[0]+45,cz[0]],[cx[-1],y[-1]-12,cz[-1]]]]); t,b=len(V)-2,len(V)-1; F=np.concatenate([F,np.stack([np.full(n,t),j[0],i[0]],1),np.stack([np.full(n,b),i[-1],j[-1]],1)]); return V,F
def glutei(l,n=18):
    a=np.linspace(0,np.pi,n); b=np.linspace(0,2*np.pi,2*n,endpoint=False); V=np.stack([np.sin(a)[:,None]*np.cos(b),np.cos(a)[:,None]*np.ones(2*n),np.sin(a)[:,None]*np.sin(b)],-1).reshape(-1,3)*[70,74,66]+[SX[l]*66+SK['x0'],-735,-48]; i=np.arange(n*2*n).reshape(n,2*n); j=np.roll(i,-1,1); F=np.concatenate([np.stack([i[:-1],j[:-1],j[1:]],-1).reshape(-1,3),np.stack([i[:-1],j[1:],i[1:]],-1).reshape(-1,3)]); return V,F
def loop(V,F,C=None):
    """suddivisione di Loop; C: valori per angolo di faccia (uv), interpolati dritti"""
    n=len(V); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); op=np.concatenate([F[:,2],F[:,0],F[:,1]]); s=np.sort(e,1); u,inv,c=np.unique(s,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); so=np.zeros((len(u),3)); np.add.at(so,inv,V[op]); b=c==1; E=np.where(b[:,None],(V[u[:,0]]+V[u[:,1]])/2,3/8*(V[u[:,0]]+V[u[:,1]])+so/8)
    g=np.bincount(u.ravel(),minlength=n); sm=np.zeros((n,3)); np.add.at(sm,u[:,0],V[u[:,1]]); np.add.at(sm,u[:,1],V[u[:,0]]); be=np.where(g>3,3/(8*np.maximum(g,1)),3/16)[:,None]; W=V*(1-g[:,None]*be)+sm*be; ub=u[b]; bs=np.zeros((n,3)); np.add.at(bs,ub[:,0],V[ub[:,1]]); np.add.at(bs,ub[:,1],V[ub[:,0]]); bo=np.zeros(n,bool); bo[ub.ravel()]=True; W[bo]=.75*V[bo]+bs[bo]/8; W[g==0]=V[g==0]
    m=len(F); ab,bc,ca=n+inv[:m],n+inv[m:2*m],n+inv[2*m:]; F2=np.concatenate([np.stack([F[:,0],ab,ca],1),np.stack([ab,F[:,1],bc],1),np.stack([ca,bc,F[:,2]],1),np.stack([ab,bc,ca],1)]); o=(np.concatenate([W,E]),F2)
    if C is None: return o
    A,B_,D=C[:,0],C[:,1],C[:,2]; x,y,z=(A+B_)/2,(B_+D)/2,(D+A)/2; return o+(np.concatenate([np.stack([A,x,z],1),np.stack([x,B_,y],1),np.stack([z,y,D],1),np.stack([x,y,z],1)]),)
GUSCIO=('Sub_59_','Sub_61_','Sub_66_','Sub_68_')
def al_corpo(P,giro): return (P-COLLO)@ry(giro)+COLLO
def al_mondo(P,giro): return (P-COLLO)@ry(giro).T+COLLO
def guscio(orl=None,giro=16.):
    """lo strato di fuori dei jeans come superficie sola: V (nel corpo), F, uv per angolo, e la maglia originale intera per rimettere orli e tasche"""
    from vestito import jeans; V0,F0,U0,M,O,n=capo('completo'); J,FJ,UJ,MJ,OJ=VE.jeans(giro=giro+FIANCHI,orl=orl,pezzi=True); J=al_corpo(J,giro); k=np.array([n[o].startswith(GUSCIO) for o in range(len(n))]); s=k[OJ]; f=FJ[s]; i,inv=unisci_solo(J,f,.9); g=inv[f]; ok=(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2]); V=J[i]; return V,g[ok],UJ[f[ok]],(J,FJ,UJ,OJ,s,n)
def unisci_solo(V,F,tol):
    u=np.unique(F); i,inv=unisci(V[u],tol); m=np.zeros(len(V),'i8'); m[u]=inv; return u[i],m
def aggancia(P,V,F,k=10):
    """ogni punto P -> faccia piu' vicina di (V,F), coordinate nel piano della faccia e distanza (un vestito cucito su un altro)"""
    C=V[F].mean(1); _,j=cKDTree(C).query(P,k=k,workers=-1); best=np.full(len(P),1e9); bf=np.zeros(len(P),'i8'); bb=np.zeros((len(P),3))
    for q in range(k):
        f=j[:,q]; a,b,c=V[F[f,0]],V[F[f,1]],V[F[f,2]]; v0,v1,v2=b-a,c-a,P-a; d00,d01,d11,d20,d21=[(x*y).sum(1) for x,y in ((v0,v0),(v0,v1),(v1,v1),(v2,v0),(v2,v1))]; de=np.maximum(d00*d11-d01*d01,1e-9); v=(d11*d20-d01*d21)/de; w=(d00*d21-d01*d20)/de; B=np.stack([1-v-w,v,w],1); B=np.clip(B,-.35,1.35); B/=B.sum(1,keepdims=True); X=(V[F[f]]*B[:,:,None]).sum(1); d=np.linalg.norm(P-X,axis=1); m=d<best; best[m]=d[m]; bf[m]=f[m]; bb[m]=B[m]
    A=_terne(V,F[bf]); r=P-(V[F[bf]]*bb[:,:,None]).sum(1); return bf,bb,np.einsum('nij,ni->nj',A,r),best
def _terne(V,f): a,b,c=V[f[:,0]],V[f[:,1]],V[f[:,2]]; x=norm(b-a); n=norm(np.cross(b-a,c-a)); return np.stack([x,np.cross(n,x),n],-1)
def riporta(ag,V,F): bf,bb,r,_=ag; return (V[F[bf]]*bb[:,:,None]).sum(1)+np.einsum('nij,nj->ni',_terne(V,F[bf]),r)
def fuori_dalla_gamba(V,l_mesh,aria=3.):
    """quanto manca al tessuto per stare fuori dalle gambe a riposo: serve a stringere la gamba dove i jeans sono piu' stretti"""
    pass
def simula(giro=16.,orl=None,p=PASSO2,fot=34,posa=46,q=8,rig=(20.,20.,8.,.12),massa=.45,cresce=.012,aria_=.012,auto=True,log=True):
    import bpy; V,F,C,_=guscio(orl,giro); V1,F1=loop(V,F); print('guscio',len(V),'->',len(V1),len(F1),flush=True); S=scena(); S.gravity=(0,0,-9.81); S.render.fps=24; NF=fot+posa; S.frame_start,S.frame_end=1,NF; K=13; US=[ss(0,1,x) for x in np.linspace(0,1,K)]
    def ogg(n,P,f):
        me=bpy.data.meshes.new(n); me.from_pydata((B(P)/1000).tolist(),[],f.tolist()); o=bpy.data.objects.new(n,me); S.collection.objects.link(o); return o
    def anima(o,Q):
        """Q: lista di posizioni (una per chiave) -> chiavi assolute lungo i primi fotogrammi"""
        for i,P in enumerate(Q): k=o.shape_key_add(name=f'k{i}',from_mix=False); k.data.foreach_set('co',(B(P)/1000).astype('f4').ravel()); k.interpolation='KEY_LINEAR'
        s=o.data.shape_keys; s.use_relative=False; fr=[k.frame for k in s.key_blocks]; s.eval_time=fr[0]; s.keyframe_insert('eval_time',frame=1); s.eval_time=fr[-1]; s.keyframe_insert('eval_time',frame=fot); 
        from bpy_extras.anim_utils import action_get_channelbag_for_slot as cb
        for fc in cb(s.animation_data.action,s.animation_data.action_slot).fcurves:
            for kp in fc.keyframe_points: kp.interpolation='LINEAR'
    tre=cKDTree(V1)
    for l in 'LR':
        G,FG=malla_gamba(l); d,j=tre.query(G); N1=normali(V1,F1); h=((G-V1[j])*N1[j]).sum(1); segno=np.sign(np.median(h)); dentro=-h*segno if segno>0 else h*-1; as_=np.array([np.interp(-G[:,1],[742,1110,1482],[osso(l,'anca')[0],osso(l,'gin')[0],osso(l,'cav')[0]]),G[:,1],np.full(len(G),-22.)]).T
        def stretto(G):                                                                                  # la gamba rientra finche' resta a 4 mm dalla stoffa ferma
            for _ in range(12):
                d,j=tre.query(G,k=3); n=N1[j].mean(1); fu=((G-V1[j].mean(1))*n).sum(1)*(1 if segno_f>0 else -1); m=fu>-4.5; m&=(G[:,1]<-700); r=np.linalg.norm((G-as_)[:,[0,2]],axis=1); s=np.where(m,np.clip(1-(fu+5)/np.maximum(r,20),.8,1.),1.); G=as_+(G-as_)*s[:,None]
            return G
        c_=V1[F1].mean(1); nf=np.cross(V1[F1[:,1]]-V1[F1[:,0]],V1[F1[:,2]]-V1[F1[:,0]]); mm=(c_[:,1]<-900)&(c_[:,0]*SX[l]>10); segno_f=np.sign((nf[mm][:,0]*(c_[mm][:,0]-osso(l,'gin')[0])+nf[mm][:,2]*(c_[mm][:,2]+22)).sum()); G=stretto(G)
        o=ogg('gamba'+l,G,FG); anima(o,[gamba(G,l,u,p) for u in US]); GL,FL=glutei(l); g=ogg('gluteo'+l,GL,FL); anima(g,[bacino(GL,u,p)*.6+gamba(GL,l,u,p)*.4 for u in US]); O=[o,g]
        (WL,FWL,_),(WR,FWR,_)=VE.stivali(giro=0.); W,FW=(WL,FWL) if l=='L' else (WR,FWR); t=ogg('stiv0'+l,W+[SK['x0'],0,0],FW); dm=t.modifiers.new('d','DECIMATE'); dm.ratio=.035; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(t.evaluated_get(dg)); co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3).astype(float)*1000; BT=np.stack([co[:,0],co[:,2],-co[:,1]],1); FB=np.array([list(x.vertices) for x in me.polygons]); bpy.data.objects.remove(t); b=ogg('stiv'+l,BT,FB); anima(b,[piede(BT,l,u,p) for u in US]); O.append(b); print(l,'ginocchio piegato',round(ossa(l,1.,p)[6],1),'anca',ossa(l,1.,p)[0].round(),'caviglia',ossa(l,1.,p)[2].round(),'stivale facce',len(FB))
        for x in O: x.modifiers.new('c','COLLISION'); x.collision.thickness_outer=.003; x.collision.thickness_inner=.02; x.collision.cloth_friction=8; x.collision.damping=.2
    sq=np.array([[-900,TERRA0,-900],[900,TERRA0,-900],[900,TERRA0,900],[-900,TERRA0,900]],float); su=ogg('suolo',sq,np.array([[0,2,1],[0,3,2]])); anima(su,[sq+[0,p['suolo']*u,0] for u in US]); su.modifiers.new('c','COLLISION'); su.collision.thickness_outer=.003
    o=ogg('jeans',V1,F1); vg=o.vertex_groups.new(name='pin'); w=ss(-706,-662,V1[:,1]); [vg.add([int(i)],float(x),'REPLACE') for i,x in enumerate(w) if x>1e-3]; anima(o,[bacino(V1,u,p) for u in US]); m=o.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=q; s.mass=massa/ (len(V1)/ (np.linalg.norm(np.cross(V1[F1[:,1]]-V1[F1[:,0]],V1[F1[:,2]]-V1[F1[:,0]]),axis=1).sum()/2e6)) ; s.tension_stiffness=rig[0]; s.compression_stiffness=rig[1]; s.shear_stiffness=rig[2]; s.bending_model='ANGULAR'; s.bending_stiffness=rig[3]; s.tension_damping=s.compression_damping=8; s.shear_damping=6; s.bending_damping=.05; s.air_damping=aria_; s.vertex_group_mass='pin'; s.pin_stiffness=1.; s.shrink_min=-cresce
    cs=m.collision_settings; cs.collision_quality=3; cs.distance_min=.003; cs.use_self_collision=auto; cs.self_distance_min=.0025; cs.self_friction=6; m.point_cache.frame_start=1; m.point_cache.frame_end=NF; print('massa vertice',s.mass); t0=time.time(); prima=None; TR=[]
    for f in range(1,NF+1):
        S.frame_set(f)
        if f%6==0 or f==NF:
            dg=bpy.context.evaluated_depsgraph_get(); me=o.evaluated_get(dg).data; co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3).astype(float)*1000; X=np.stack([co[:,0],co[:,2],-co[:,1]],1); mv=0 if prima is None else np.linalg.norm(X-prima,axis=1).mean(); prima=X; print('f',f,'t',round(time.time()-t0,1),'moto',round(float(mv),2),'min y',X[:,1].min().round(1),flush=True); TR.append(X.astype('f4'))
    GA={}
    for x in S.objects:
        if x.name[:4] in ('gamb','stiv','glut'): me=x.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3).astype(float)*1000; GA[x.name]=(np.stack([co[:,0],co[:,2],-co[:,1]],1),np.array([list(y.vertices) for y in x.data.polygons]))
    return dict(V0=V,F0=F,V1=V1,F1=F1,X=X,TR=np.array(TR),GA=GA)
def leviga(X,F,giri=2,soglia=.55):
    """toglie i puntini: dove un vertice esce dal piano dei vicini piu' del normale si avvicina alla loro media"""
    n=len(X); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; g=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None]; X=X.copy()
    for _ in range(giri): L=A@X/g-X; r=np.linalg.norm(L,axis=1); X=X+L*(.25+.55*ss(soglia,soglia*3,r))[:,None]
    return X
def piu_pieghe(X,F,k=.9,fine=60,larga=420,massimo=9.,da=(-700.,-760.),salta=None):
    """le pieghe che la stoffa ha gia' fatto cadendo diventano piu' alte: si prende solo lo scarto dalla superficie distesa (non il giro della gamba) e si aumenta lungo la normale"""
    from scipy.sparse import coo_matrix; n=len(X); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1; g=1/np.maximum(np.asarray(A.sum(1)).ravel(),1)
    def sm(Y,giri):
        for _ in range(giri): Y=Y+.6*((A@Y)*(g[:,None] if Y.ndim>1 else g)-Y)
        return Y
    S=sm(X.astype(float),fine*3); fn=np.cross(S[F[:,1]]-S[F[:,0]],S[F[:,2]]-S[F[:,0]]); N=np.zeros_like(S); [np.add.at(N,F[:,i],fn) for i in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); h=((X-S)*N).sum(1); h=h-sm(h,larga); h=sm(h,4); w=ss(da[0],da[1],X[:,1]); w=w*ss(salta[1]*.55,salta[1]*1.25,np.linalg.norm(X-salta[0],axis=1)) if salta is not None else w; d=massimo*np.tanh(k*h/massimo)*w; print('pieghe: altezza mm',np.percentile(h,[2,50,98]).round(1),'aggiunta',np.percentile(d,[2,98]).round(1)); return X+N*d[:,None]
def jeans_passo(f,giro=16.,pieghe=0.):
    """i jeans gia' caduti sul passo -> V (mondo), F, uv per angolo"""
    import pickle; R=pickle.load(open(f,'rb')); X=leviga(R['X'],R['F1']); X=piu_pieghe(X,R['F1'],pieghe,salta=(al_corpo(np.asarray(R['cavallo'])[None],giro)[0],85.) if 'cavallo' in R else None) if pieghe else X; return al_mondo(X,giro),R['F1'],R['C1'],R
def raggi_fianchi(rip,centro=(-4.,-12.),y=(-655.,-735.),na=72):
    q=rip[(rip[:,1]<y[0])&(rip[:,1]>y[1])]; a=np.arctan2(q[:,0]-centro[0],q[:,2]-centro[1]); r=np.hypot(q[:,0]-centro[0],q[:,2]-centro[1]); g=np.linspace(-np.pi,np.pi,na,endpoint=False); R=np.array([np.percentile(r[np.abs((a-b+np.pi)%(2*np.pi)-np.pi)<.16],88) for b in g]); from scipy.ndimage import gaussian_filter1d as G; return g,G(R,1.4,mode='wrap')
def fascia(V,U,giro,rip,aria=8.,centro=(-4.,-12.)):
    """la fascia a coste stringe sui fianchi come un elastico; sopra la lana sbuffa"""
    P=al_corpo(V,giro); g,Rj=raggi_fianchi(rip); man=(U[:,0]>.48)&~((U[:,0]>.80)&(U[:,1]>.6)); q=P-[centro[0],0,centro[1]]; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); an=~man&(P[:,1]<-640); na=len(g); Rm=np.array([np.median(r[an][np.abs((a[an]-b+np.pi)%(2*np.pi)-np.pi)<.16]) for b in g]); from scipy.ndimage import gaussian_filter1d as G; Rm=G(Rm,1.4,mode='wrap'); I=lambda R: np.interp((a-g[0])%(2*np.pi),np.r_[g-g[0],2*np.pi],np.r_[R,R[0]]); f=np.minimum((I(Rj)+aria)/I(Rm),1.12); w=ss(-545,-640,P[:,1])*(~man); k=1+(f-1)*w; P=P.copy(); P[:,0]=centro[0]+q[:,0]*k; P[:,2]=centro[1]+q[:,2]*k; print('fascia: raggio prima',np.percentile(Rm,[5,50,95]).round(),'fianchi',np.percentile(Rj,[5,50,95]).round()); return al_mondo(P,giro)
def busto(V,U,giro,p=PASSO2):
    """il maglione in basso segue il bacino, le maniche no"""
    P=al_corpo(V,giro); man=(U[:,0]>.48)&~((U[:,0]>.80)&(U[:,1]>.6)); return al_mondo(bacino(P,1.,p,ss(-330,-640,P[:,1])*(~man)),giro)
def scarpe(giro,p=PASSO2):
    o=[]
    for l,(W,F,U) in zip('LR',VE.stivali(giro=0.)): W=W+[SK['x0'],0,0]; o.append((al_mondo(piede(W,l,1.,p),giro),F,U,W[:,1]-TERRA0,W[:,2].max()-W[:,2]))
    return o
def frangia_orlo(X,F,seme=3,densi=6.,lung=(3.5,11.)):
    """fili bianchi e azzurri che escono dal taglio dei jeans"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); op=np.concatenate([F[:,2],F[:,0],F[:,1]]); s=np.sort(e,1); u,inv,c=np.unique(s,axis=0,return_inverse=True,return_counts=True); b=np.flatnonzero(c[inv.ravel()]==1); b=b[X[e[b,0],1]<-1200]; a,q,o=X[e[b,0]],X[e[b,1]],X[op[b]]; L=np.linalg.norm(q-a,axis=1); rg=np.random.default_rng(seme); n=int(L.sum()*densi/10*2); k=rg.choice(len(b),n,p=L/L.sum()); t=rg.random(n)[:,None]; P=a[k]*(1-t)+q[k]*t; ta=norm(q[k]-a[k]); gi=P-o[k]; gi=norm(gi-(gi*ta).sum(1,keepdims=True)*ta); ciuffo=np.sin(P@np.array([.21,.13,.17]))*.5+.5; l=(lung[0]+(lung[1]-lung[0])*rg.random(n)**1.7)*(.55+.7*ciuffo); K=7; s_=np.linspace(0,1,K)[None,:,None]; d=norm(gi+rg.normal(0,.30,(n,3))+ta*rg.normal(0,.35,n)[:,None]); cu=rg.normal(0,.42,(n,3)); C=P[:,None]-gi[:,None]*2.5+d[:,None]*(l[:,None,None]+2.5)*s_+cu[:,None]*l[:,None,None]*s_**2; C[...,1]-=(l[:,None]*.25*(s_[...,0]**2)); return C,np.full((n,K),.15)*np.linspace(1,.55,K)[None],rg.random(n)

def spiana(V,F,tratti,giri=70,passo=.5):
    """dove la stoffa si pizzica (giro manica, ascella) le pieghette troppo fitte diventano una fessura nera: la superficie si distende, sfumando. tratti: [(a,b,raggio)] in mm"""
    from scipy.sparse import coo_matrix; i,inv=VE.MAG['_uniti']; f=inv[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; v=V[i].astype(float); sc=V-v[inv]; e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); n=len(v); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1; g=np.maximum(np.asarray(A.sum(1)).ravel(),1); w=np.zeros(n)
    for a,b,r in tratti: a,b=np.array(a,float),np.array(b,float); t=np.clip(((v-a)@(b-a))/((b-a)@(b-a)),0,1); d=np.linalg.norm(v-(a+t[:,None]*(b-a)),axis=1); w=np.maximum(w,ss(r,r*.45,d))*(np.asarray(A.sum(1)).ravel()>0)
    v0=v.copy()
    for _ in range(giri): v=v+(w*passo)[:,None]*((A@v)/g[:,None]-v)
    print('distesa: vertici',int((w>.05).sum()),'spostamento mm',np.percentile(np.linalg.norm(v-v0,axis=1)[w>.05],[50,95,100]).round(1)); return v[inv]+sc
def sgonfia(V,U,mm=17.):
    """sul fianco sinistro la lana sbuffava troppo sopra la fascia: rientra verso il corpo, sfumando"""
    man=(U[:,0]>.48)&~((U[:,0]>.80)&(U[:,1]>.6)); w=ss(95,175,V[:,0])*ss(-470,-560,V[:,1])*ss(-640,-606,V[:,1])*(~man); V=V.copy(); V[:,0]-=mm*w; return V
def _anello(V,U,F):
    """la fascia del maglione vista dall'alto: centro, angoli, quota dell'orlo e raggio interno"""
    k=np.unique(F); k=k[(U[k,0]<.45)&(((U[k,1]>.935)&(U[k,1]<.99))|((U[k,1]>.87)&(U[k,1]<.93)))]; B=V[k]; c=np.array([(B[:,0].max()+B[:,0].min())/2,0,(B[:,2].max()+B[:,2].min())/2]); q=B-c; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); g=np.linspace(-np.pi,np.pi,72,endpoint=False); y=[];R=[]
    for b in g: j=np.abs((a-b+np.pi)%(2*np.pi)-np.pi)<.075; y.append(np.percentile(q[j,1],4) if j.sum()>3 else np.nan); R.append(np.percentile(r[j],14) if j.sum()>3 else np.nan)
    return c,g,*[np.interp(g,g[np.isfinite(x)],np.array(x)[np.isfinite(x)],period=2*np.pi) for x in (np.array(y),np.array(R))]
def allarga_fascia(V,U,F,J,aria=6.,massimo=17.,alto=190.):
    """la lana sta sopra i jeans: dove il fianco e' piu' largo della fascia si allarga la fascia, e sfumando il maglione sopra"""
    from scipy.ndimage import gaussian_filter1d as G; c,g,y,R=_anello(V,U,F); I=lambda T,a: np.interp(a,np.r_[g,np.pi],np.r_[T,T[0]]); q=J-c; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); d=q[:,1]-I(y,a); k=(d>-30)&(d<32); Rj=np.array([np.percentile(r[k][np.abs((a[k]-b+np.pi)%(2*np.pi)-np.pi)<.075],92) for b in g]); piu=G(np.clip(Rj+aria-R,0,massimo),2.2,mode='wrap')
    man=(U[:,0]>.48)&~((U[:,0]>.80)&(U[:,1]>.6)); q=V-c; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); w=ss(alto,28.,q[:,1]-I(y,a))*(~man); f=1+I(piu,a)*w/np.maximum(r,1.); print('fascia allargata mm',np.percentile(piu,[5,50,95]).round(1)); return c+q*np.stack([f,np.ones_like(f),f],1)
def sotto_orlo(J,FJ,CJ,V,U,F,taglia=34.,aria=7.):
    """i jeans restano dentro la fascia del maglione e finiscono poco sopra l'orlo: niente bottone o tasche che bucano la lana"""
    k=np.unique(F); k=k[(U[k,0]<.45)&(((U[k,1]>.935)&(U[k,1]<.99))|((U[k,1]>.87)&(U[k,1]<.93)))]; B=V[k]; c=np.array([(B[:,0].max()+B[:,0].min())/2,0,(B[:,2].max()+B[:,2].min())/2]); q=B-c; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); g=np.linspace(-np.pi,np.pi,72,endpoint=False); y=[];R=[]
    for b in g: j=np.abs((a-b+np.pi)%(2*np.pi)-np.pi)<.075; y.append(np.percentile(q[j,1],4) if j.sum()>3 else np.nan); R.append(np.percentile(r[j],14) if j.sum()>3 else np.nan)
    y,R=[np.interp(g,g[np.isfinite(x)],np.array(x)[np.isfinite(x)],period=2*np.pi) for x in (np.array(y),np.array(R))]; from scipy.ndimage import gaussian_filter1d as G; y,R=G(y,1.2,mode='wrap'),G(R,1.0,mode='wrap')
    I=lambda T,a: np.interp(a,np.r_[g,np.pi],np.r_[T,T[0]]); q=J-c; a=np.arctan2(q[:,0],q[:,2]); r=np.hypot(q[:,0],q[:,2]); d=q[:,1]-I(y,a); m=I(R,a)-aria; f=np.where(r>m,m/np.maximum(r,1e-6),1.); f=1+(f-1)*ss(-125,2,d); q=q*np.stack([f,np.ones_like(f),f],1); tieni=(d[FJ]<taglia).any(1); print('orlo sui jeans: punti stretti',int((f<.995).sum()),'massimo mm',round(float((r*(1-f)).max()),1),'facce tolte',int((~tieni).sum())); return q+c,FJ[tieni],CJ[tieni]
