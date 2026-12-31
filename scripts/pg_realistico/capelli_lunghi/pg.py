# Personaggio realistico: base anatomica MakeHuman (CC0) + pelle, occhi, ciglia, capelli procedurali. Misure in mm (assi MakeHuman: x, y su, z avanti).
import bpy, numpy as np, sys, math, time
from scipy.ndimage import gaussian_filter as G, map_coordinates
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as P, CubicSpline
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0,'.')
from forma import carica, RIC, RIC0, D
import mhlib as M
T0=time.time(); rng=np.random.default_rng(5)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def B(p): p=np.asarray(p,float); return np.stack([p[...,0],-p[...,2],p[...,1]],-1)   # -> assi Blender
_g=np.random.default_rng(3).standard_normal((64,64,64)).astype('f4'); _g=G(_g,.8,mode='wrap'); _g/=_g.std()
def N3(p,s,off=0): return map_coordinates(_g,((p/s+off*7.3)%64).T,order=1,mode='grid-wrap')
def F3(p,s,off=0): return (N3(p,s,off)+.5*N3(p,s/2,off+1)+.25*N3(p,s/4,off+2))/1.15
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mat(name,**kw):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],o.inputs[0])
    for k,v in kw.items():
        k=k.replace('_',' ')
        if isinstance(v,str): a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name=v; nt.links.new(a.outputs['Color' if v.startswith('c') else 'Fac'],b.inputs[k])
        else: b.inputs[k].default_value=v
    return m
def mesh(name,co,F,attrs={},m=None):
    co=B(co).astype('f4'); F=np.asarray(F,'i4'); n,k=F.shape; me=bpy.data.meshes.new(name)
    me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(n*k); me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*k,k,dtype='i4')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    for a,v in attrs.items():
        if v.ndim==2: x=me.attributes.new(a,'FLOAT_COLOR','POINT'); x.data.foreach_set('color',np.c_[np.clip(v,0,1),np.ones(len(v))].astype('f4').ravel())
        else: x=me.attributes.new(a,'FLOAT','POINT'); x.data.foreach_set('value',v.astype('f4'))
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def suddividi(co,F,liv,extra=None):
    o=mesh('tmp',co,F); s=o.modifiers.new('s','SUBSURF'); s.levels=liv; s.boundary_smooth='PRESERVE_CORNERS'
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n=len(ev.vertices); c=np.empty(n*3,'f4'); ev.vertices.foreach_get('co',c); c=c.reshape(-1,3)
    f=np.empty(len(ev.loops),'i4'); ev.loops.foreach_get('vertex_index',f); nn=np.empty(n*3,'f4'); ev.vertex_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3)
    bpy.data.objects.remove(o); return np.stack([c[:,0],c[:,2],-c[:,1]],-1).astype(float), f.reshape(-1,4), np.stack([nn[:,0],nn[:,2],-nn[:,1]],-1)
def hair(name,Ls,mt):
    hc=bpy.data.hair_curves.new(name); hc.add_curves([len(p) for p,_ in Ls]); hc.attributes['position'].data.foreach_set('vector',B(np.concatenate([p for p,_ in Ls])).astype('f4').ravel())
    a=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',np.concatenate([r for _,r in Ls]).astype('f4')); hc.materials.append(mt)
    o=bpy.data.objects.new(name,hc); S.collection.objects.link(o); return o
def hairN(name,Pn,R,mt):   # Pn (n,k,3), R (n,k)
    n,k=R.shape; hc=bpy.data.hair_curves.new(name); hc.add_curves([k]*n); hc.attributes['position'].data.foreach_set('vector',B(Pn.reshape(-1,3)).astype('f4').ravel())
    a=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',R.astype('f4').ravel()); hc.materials.append(mt); o=bpy.data.objects.new(name,hc); S.collection.objects.link(o)
# ---------- forma
V,F,FT,UV,Gr,nom,_=carica(); V1=carica(RIC0)[0]*100; nom=nom if isinstance(list(nom)[0],str) else {v:k for k,v in nom.items()}
V=V*100; fb=F[Gr==nom['body']]
ear=np.zeros(len(V)); 
for s in 'lr': ear=np.maximum(ear,np.linalg.norm(M.target(f'{D}/targets/ears/{s}-ear-scale-incr.target.gz',len(V)),axis=1))
ear=((ear>.45*ear.max())&(V1[:,1]<706)&(np.abs(V1[:,0])>64)).astype(float)
def testa(LIV,ytaglio=540):
    global co,fc,nn,C,can
    f=fb[V1[fb][:,:,1].min(1)>ytaglio]; u,i=np.unique(f,return_inverse=True); i=i.reshape(f.shape)
    co,fc,nn=suddividi(V[u],i,LIV); can=suddividi(V1[u],i,LIV)[0]; earM=suddividi(np.c_[ear[u]*50,V1[u][:,1:]],i,LIV)[0][:,0]/50; earM=ss(.1,.9,earM)
    x,y,z=can.T; ax=np.abs(x); front=ss(80,100,z)
    # piccole asimmetrie e volumi morbidi
    co[:]=co+nn*(.45*F3(co,38,1)*ss(560,640,y)*(1-earM))[:,None]
    # labbra
    U=P([0,3,6.5,10,15,20,22.6],[647.4,648.0,648.9,647.6,644.6,641,638.9]); Lw=P([0,6,12,17,21,22.6],[629.4,629.9,631.8,634.8,637.6,638.9])
    ql=np.clip(ax,0,22.6); e=.35*N3(can,2.2,4); lip=ss(-.9,.9,np.minimum(U(ql)-y,y-Lw(ql))+e)*(1-ss(21.5,23.4,ax))*ss(118,124,z)
    bord=np.exp(-((np.minimum(U(ql)-y,y-Lw(ql))+.9)/.9)**2)*(ax<21)*ss(118,124,z)
    # pelle: colore
    C=np.ones((len(co),3))*np.array([.555,.325,.222])
    def tint(m,c):
        global C; m=np.clip(m,0,1)[:,None]; C=C*(1-m)+np.array(c)*m
    def blob(cx,cy,cz,r): return np.exp(-(((ax-cx)**2+(y-cy)**2+(z-cz)**2)/r**2))
    red=[.55,.235,.175]
    tint(.16*ss(-.6,1.8,F3(can,14,2)),[.50,.26,.19]); tint(.13*ss(0,2,F3(can,5,3)),[.62,.42,.32]); tint(.10*ss(.2,2,N3(can,2.,5)),[.44,.22,.15])
    tint(.30*blob(44,676,110,24)*(.75+.35*F3(can,9,6)),red); zn=z[(ax<2)&(y>655)&(y<690)].max(); tint(.38*blob(0,668,zn,13),red); tint(.35*blob(13,662,zn-18,7),[.50,.20,.15])
    tint(.25*blob(0,612,125,14),red); tint(.25*earM,[.56,.23,.17]); tint(.18*front*blob(0,760,115,45),[.60,.40,.29])
    eye=np.sqrt(((ax-28)/19)**2+((y-701)/13)**2); tint(.12*(1-ss(.65,1.35,eye))*front,[.47,.215,.18]); tint(.25*np.exp(-(((ax-27)/15)**2+((y-688)/5)**2))*front,[.42,.24,.23])
    mg=np.sqrt(((ax-28)/14.0)**2+((y-700.2)/5.6)**2); tint(.55*(1-ss(.85,1.12,mg))*front,[.62,.29,.25])
    lin=(1-ss(1.0,1.45,mg))*ss(.80,1.0,mg)*ss(700,703,y)*front; tint(.80*lin,[.06,.035,.028]); tint(.14*np.exp(-(((ax-31)/15)**2+((y-711)/6)**2))*front,[.33,.16,.115])
    fr=cKDTree(can[rng.integers(0,len(co),260)]).query(can)[0]; tint(.16*np.exp(-(fr/.6)**2)*ss(640,660,y)*front,[.30,.14,.075])
    ne=cKDTree(np.array([[31,655,118],[-46,676,104],[-12,625,128],[38,590,70]],float)); ds,ii=ne.query(can); 
    tint(.10*bord,[.66,.44,.36]); tint(.93*lip,[.47,.115,.115]); tint(.35*lip*ss(-.5,1.5,N3(can,2.5,8)),[.56,.24,.21])
    # linea tra le labbra piu' scura
    tint(.55*lip*np.exp(-((y-640.3+.03*ax)/1.0)**2),[.20,.05,.045])
    # cuoio capelluto
    ph=np.degrees(np.arctan2(ax,z-35)); HL=P([0,14,28,42,56,68,78,88,100,118,135,155,180],[764,765,763,754,737,719,700,694,706,704,682,656,650])
    sc=y-HL(np.clip(ph,0,180))+3.2*F3(can,9,9); capel=ss(-3,7,sc)*(1-earM); tint(.62*capel,[.12,.07,.052])
    rgh=.47+.05*F3(can,6,10)-.10*blob(0,672,zn,20)-.07*np.exp(-((ax/28)**2+((y-752)/28)**2))*front-.05*blob(42,680,112,16); rgh=rgh*(1-lip)+.27*lip+.1*capel
    sl=sum(np.exp(-((y-yy-.03*ax**1.1+1.3*F3(can,30,20+k))/1.0)**2) for k,yy in enumerate((743,757)))*front*(ax<42)
    co[:]=co-nn*(.10*sl)[:,None]
    return dict(col=C,rgh=np.clip(rgh,.2,.8),lip=lip,capel=capel,ear=earM,nohair=np.clip(lip+(eye<1.05)*front,0,1))
LIV=int(sys.argv[4]) if len(sys.argv)>4 else 3
A=testa(LIV); print('testa',len(co),time.time()-T0)
# ---------- pelle: pori e trama nello shader
def matpelle(name='pelle',sss=1.15):
    m=mat(name,Base_Color='col',Roughness='rgh',Subsurface_Weight=1.,Subsurface_Radius=(1.,.40,.22),Subsurface_Scale=sss,Specular_IOR_Level=.45,Coat_Weight=.06,Coat_Roughness=.25)
    nt=m.node_tree; L=nt.links.new; nd=nt.nodes.new; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]; tc=nd('ShaderNodeTexCoord')
    def at(n): a=nd('ShaderNodeAttribute'); a.attribute_name=n; return a.outputs['Fac']
    def ma(op,a,c): n=nd('ShaderNodeMath'); n.operation=op; [L(v,n.inputs[i]) if hasattr(v,'links') or not isinstance(v,(int,float)) else setattr(n.inputs[i],'default_value',v) for i,v in enumerate((a,c))]; return n.outputs[0]
    nz=nd('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.9; L(tc.outputs['Object'],nz.inputs['Vector']); mx=nd('ShaderNodeVectorMath'); mx.operation='MULTIPLY_ADD'; L(nz.outputs['Color'],mx.inputs[0]); mx.inputs[1].default_value=(.28,.28,.28); L(tc.outputs['Object'],mx.inputs[2])
    def vor(s,f): v=nd('ShaderNodeTexVoronoi'); v.feature=f; v.inputs['Scale'].default_value=s; L(mx.outputs[0],v.inputs['Vector']); return v.outputs['Distance']
    cell=ma('MINIMUM',ma('MULTIPLY',vor(.95,'DISTANCE_TO_EDGE'),3.2),1.); cell2=ma('MINIMUM',ma('MULTIPLY',vor(2.1,'DISTANCE_TO_EDGE'),3.),1.)
    por=ma('MAXIMUM',ma('SUBTRACT',1.,ma('MULTIPLY',vor(.85,'F1'),4.6)),0.)
    n2=nd('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=.35; n2.inputs['Detail'].default_value=5; L(tc.outputs['Object'],n2.inputs['Vector'])
    h=ma('ADD',ma('MULTIPLY',cell,.060),ma('MULTIPLY',cell2,.028)); h=ma('SUBTRACT',h,ma('MULTIPLY',por,.16)); h=ma('ADD',h,ma('MULTIPLY',n2.outputs['Fac'],.10))
    # labbra: solchi verticali
    mp=nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.15,.12,.10); L(mx.outputs[0],mp.inputs['Vector']); n3=nd('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value=1.; n3.inputs['Detail'].default_value=3; L(mp.outputs[0],n3.inputs['Vector'])
    lip=at('lip'); h=ma('ADD',ma('MULTIPLY',h,ma('SUBTRACT',1.,ma('MULTIPLY',lip,.8))),ma('MULTIPLY',ma('MULTIPLY',n3.outputs['Fac'],lip),.75))
    bu=nd('ShaderNodeBump'); bu.inputs['Strength'].default_value=1.; bu.inputs['Distance'].default_value=1.; L(h,bu.inputs['Height']); L(bu.outputs[0],b.inputs['Normal']); return m
MP=matpelle(); mesh('pelle',co,fc,{k:A[k] for k in('col','rgh','lip')},MP)
k=(np.abs(can[:,0])<60)&(can[:,2]>60)&(can[:,1]>690)&(can[:,1]<740); ff=fc[k[fc].all(1)]; u_,i=np.unique(ff,return_inverse=True); bvh=BVHTree.FromPolygons(can[u_].tolist(),i.reshape(-1,4).tolist()); kt_=cKDTree(can[u_])
def sup(x,y):
    h=bvh.ray_cast(Vector((x,y,400)),Vector((0,0,-1))); 
    if not h[0]: return (None,None)
    d,j=kt_.query(h[0],k=4); w=1/(d+.05); w/=w.sum(); return np.array(h[0])+w@(co[u_[j]]-can[u_[j]]),np.array(h[1])
# ---------- occhi
def occhi(CX,CY,CZ,R,target,Q=.35,PU=2.35):
    RI=6.25; nt_,nr=int(4000*Q),int(900*Q); th=np.linspace(0,2*np.pi,nt_,endpoint=False); TH,U=np.meshgrid(th,np.linspace(0,1,nr))
    def I(st,sr,sd): a=G(np.random.default_rng(sd).standard_normal((nr,nt_)),(sr*nr,st*nt_/(2*np.pi)),mode=('nearest','wrap')); return a/a.std()
    f1=1-np.clip(np.abs(I(.018,.16,62))*1.15,0,1); f2=1-np.clip(np.abs(I(.010,.12,63))*1.15,0,1); h=.55*f1+.45*f2+.18*I(.028,.25,64)
    col=.33+.030*I(.05,.5,65); inn=1-ss(-.06,.09,U-col); g=np.clip(h/1.15,0,1)[...,None]
    oc=np.array([.050,.020,.009])*(1-g)+np.array([.33,.155,.062])*g; ic=np.array([.075,.028,.010])*(1-g)+np.array([.46,.22,.075])*g; am=np.clip(inn+.55*np.exp(-np.maximum(U-col,0)/.12)*f1,0,1)[...,None]
    IC=(oc*(1-am)+ic*am)*.62; IC*=(1-.88*ss(.84,1.,U))[...,None]*(.12+.88*ss(0,.055,U))[...,None]
    zl=math.sqrt(R*R-6.17**2); RHO=PU+(RI-PU)*U; Zi=zl-.75+.3*np.exp(-((U-.33)/.25)**2)-.3*(1-ss(0,.06,U))+.16*h*ss(0,.08,U)
    iris=(np.stack([RHO*np.cos(TH),RHO*np.sin(TH),Zi],-1),IC)
    n=int(260*Q/.35); a=np.linspace(0,math.radians(100),n); b=np.linspace(0,2*np.pi,2*n,endpoint=False); BB,AA=np.meshgrid(b,a); r=R*np.sin(AA); X,Y,Z=r*np.cos(BB),r*np.sin(BB),R*np.cos(AA)
    q=np.stack([X,Y,Z],-1).reshape(-1,3); SC=np.ones((q.shape[0],3))*np.array([.70,.62,.56]); lat=np.abs(q[:,0])/R
    ve=np.exp(-(np.abs(N3(q*[.45,1,1],1.6,30))/.10)**2)*ss(.45,.85,lat)*ss(-.3,1,N3(q,5,31)); SC=SC*(1-.42*ve[:,None])+np.array([.62,.13,.09])*.42*ve[:,None]
    pk=.45*ss(.55,.95,lat)[:,None]; SC=SC*(1-pk)+np.array([.66,.33,.28])*pk; lb=(1-ss(5.95,6.8,r.ravel()))[:,None]*.8; SC=SC*(1-lb)+np.array([.16,.15,.13])*lb
    Zs=np.where((r<6.17)&(Z>0),Z-(6.17-r)*5,Z); scl=(np.stack([X,Y,Zs],-1),SC)
    cc=zl-math.sqrt(7.8**2-6.17**2); Zc=np.sqrt(np.maximum(7.8**2-r**2,.01))+cc; s=np.where(Z>0,1-ss(5.0,7.2,r),0); bz=Z; k=.3; sm=(bz+Zc+np.sqrt((bz-Zc)**2+k*k))/2; nrm=np.stack([X,Y,Z],-1)/R; cor=np.stack([X,Y,bz*(1-s)+sm*s],-1)+nrm*.05
    def wrapF(h,w): i=np.arange(h*w).reshape(h,w); i=np.c_[i,i[:,:1]]; return np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)[:, ::-1]
    m1=mat('iride',Base_Color='col',Roughness=.5,Specular_IOR_Level=.25); m2=mat('sclera',Base_Color='col',Roughness=.3,Subsurface_Weight=1.,Subsurface_Radius=(1.,.5,.35),Subsurface_Scale=.8,Specular_IOR_Level=.2); m0=mat('pupilla',Base_Color=(0,0,0,1),Roughness=1.,Specular_IOR_Level=0.)
    m3=bpy.data.materials.new('cornea'); m3.use_nodes=True; n_=m3.node_tree; n_.nodes.clear(); L=n_.links.new; o=n_.nodes.new('ShaderNodeOutputMaterial'); gl=n_.nodes.new('ShaderNodeBsdfGlass'); gl.inputs['IOR'].default_value=1.36; gl.inputs['Roughness'].default_value=0
    tr=n_.nodes.new('ShaderNodeBsdfTransparent'); lp=n_.nodes.new('ShaderNodeLightPath'); mx=n_.nodes.new('ShaderNodeMixShader'); mt=n_.nodes.new('ShaderNodeMath'); mt.operation='MAXIMUM'; L(lp.outputs['Is Shadow Ray'],mt.inputs[0]); L(lp.outputs['Is Diffuse Ray'],mt.inputs[1]); L(mt.outputs[0],mx.inputs[0]); L(gl.outputs[0],mx.inputs[1]); L(tr.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0])
    for sx in (1,-1):
        c=np.array([sx*CX,CY,CZ]); fz=np.array(target,float)-c; fz/=np.linalg.norm(fz); rx=np.cross([0,1,0],fz); rx/=np.linalg.norm(rx); uy=np.cross(fz,rx); Rm=np.stack([rx,uy,fz],1)
        for (p,cl),mm_,nm in ((iris,m1,'iride'),(scl,m2,'sclera'),((cor,None),m3,'cornea')): mesh(nm,p.reshape(-1,3)@Rm.T+c,wrapF(*p.shape[:2]),{} if cl is None else {'col':np.asarray(cl).reshape(-1,3)},mm_)
        t=np.linspace(0,2*np.pi,49)[:-1]; d=np.r_[[[0,0,zl-1.6]],np.c_[5.85*np.cos(t),5.85*np.sin(t),0*t+zl-1.6]]; mesh('pupilla',d@Rm.T+c,[[0,1+i,1+(i+1)%48] for i in range(48)],{},m0)
dY=float((V-V1)[np.unique(F[Gr==nom['helper-l-eye']]),1].mean())
CAMD=np.array([math.sin(math.radians(float(sys.argv[5]) if len(sys.argv)>5 else 24)),.03,math.cos(math.radians(float(sys.argv[5]) if len(sys.argv)>5 else 24))]); FUOCO=np.array([0,690+dY,60.])
CAM=FUOCO+CAMD*1150
ve_=np.unique(F[Gr==nom['helper-l-eye']]); eb=V[ve_]; EC=(eb.min(0)+eb.max(0))/2; ER=(eb[:,0].max()-eb[:,0].min())/2
occhi(EC[0],EC[1],eb[:,2].min()+ER,ER-.1,CAM*np.array([.8,1,1])+[0,5,0],Q=.35)
# caruncola
for sx in (1,-1):
    c=V[[14769,14776]].mean(0)+[1.7,.1,-6.2]; c[0]*=sx; a_,b_=np.meshgrid(np.linspace(0,np.pi,24),np.linspace(0,2*np.pi,32,endpoint=False),indexing='ij'); q=np.stack([np.sin(a_)*np.cos(b_)*2.0,np.sin(a_)*np.sin(b_)*1.6,np.cos(a_)*3.0],-1).reshape(-1,3)+c; i=np.arange(24*32).reshape(24,32); i=np.c_[i,i[:,:1]]
    mesh('caruncola',q,np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4),{},mat('caruncola',Base_Color=(.62,.27,.23,1),Roughness=.2,Subsurface_Weight=1.,Subsurface_Radius=(1.,.4,.3),Subsurface_Scale=.8))
# ---------- ciglia
UP=V[[14769,14773,14774,14775,14794,14795,14791,14790,14789,14788,14787,14786]]; LO=V[[14776,14777,14778,14779,14780,14781,14782,14783,14784]]
def ciglia():
    out=[]
    for Pn,su in ((UP,1),(LO,0)):
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Pn,axis=0),axis=1))]; s/=s[-1]; cv=CubicSpline(s,Pn)
        for sx in (1,-1):
            u=.02
            while u<1:
                u+=rng.uniform(.012,.026) if su else rng.uniform(.018,.040); lm=rng.uniform(.75,1.1); lean=rng.normal(0,.10)
                for j in range(rng.integers(3,6) if su else rng.integers(1,3)):
                    q=min(max(u+rng.normal(0,.007),0),1); p=cv(q)+[0,.15 if su else -.25,-.3]; Ln=(10.6*(.55+.45*ss(0,.6,q)) if su else 4.6*(.6+.4*ss(0,.5,q)))*lm*rng.uniform(.8,1.1)
                    fan=(q-.40)*(1.35 if su else 1.0)+lean+rng.normal(0,.05); t=np.linspace(0,1,9); el=(-.05+1.30*t**.8 if su else -(.45+.75*t))+rng.normal(0,.06)
                    st=Ln/8; dh=np.r_[0,np.cumsum(np.cos(el[:-1])*st)]; dv=np.r_[0,np.cumsum(np.sin(el[:-1])*st)]; pt=p+np.c_[dh*math.sin(fan),dv,dh*math.cos(fan)]; pt[:,0]*=sx
                    out.append((pt,(.062 if su else .032)*rng.uniform(.8,1.15)*(1-.92*t**1.6)))
    return out
MC=mat('peli',Base_Color=(.018,.010,.007,1),Roughness=.42,Specular_IOR_Level=.5); hair('ciglia',ciglia(),MC)
# ---------- sopracciglia
def sopracciglia():
    c=CubicSpline([0,.25,.55,.8,1],[[11.5,712.8],[21,715.8],[34,718.9],[44,717.8],[53,712.6]]); w=P([0,.1,.35,.7,1],[2.3,3.7,3.6,2.6,.7]); out=[]
    for sx in (1,-1):
        for i in range(900):
            u=rng.beta(1.05,1.25); v=np.clip(rng.normal(0,.5),-1,1); tg=c(u,1); tg/=np.hypot(*tg); no=np.array([-tg[1],tg[0]]); q=c(u)+no*v*w(u)*1.0
            an=math.atan2(tg[1],tg[0])+(.85*(1-ss(0,.35,u))+.22)*(1 if v<.35 else -.35)+rng.normal(0,.13); Ln=rng.uniform(5.5,9)*(1-.35*u); k=7; t=np.linspace(0,1,k); pt=[]
            for tt in t:
                a=an-.45*tt*(1 if v<.35 else -.3); s_=sup(sx*(q[0]+math.cos(a)*Ln*tt),q[1]+math.sin(a)*Ln*tt)
                if s_[0] is None: break
                pt.append(s_[0]+s_[1]*(-.1+1.0*math.sin(tt*2.6)*.85))
            if len(pt)==k: out.append((np.array(pt),rng.uniform(.026,.042)*(1-.9*t**1.7)*(.55+.45*ss(0,.25,u))))
    return out
MB=mat('sopr',Base_Color=(.050,.028,.017,1),Roughness=.5,Specular_IOR_Level=.4); hair('sopracciglia',sopracciglia(),MB)
# ---------- capelli rasati e peluria
def semina(w,n):
    a,b,c,d=[co[fc[:,i]] for i in range(4)]; ar=np.linalg.norm(np.cross(c-a,d-b),axis=1)*w[fc].mean(1); i=rng.choice(len(fc),n,p=ar/ar.sum()); u,v=rng.random((2,n,1)); p=(1-u)*(1-v)*a[i]+u*(1-v)*b[i]+u*v*c[i]+(1-u)*v*d[i]; return p,nn[fc[i,0]],i
def rasati(n,Lmin,Lmax):
    p,no,_=semina(A['capel']**1.6,n); vo=[0,dY,0]+np.array([12,795,-25.]); r=p-vo; sw=np.cross([.0,1,-.35],r); d=r/np.linalg.norm(r,axis=1,keepdims=True)*.9+sw/np.linalg.norm(sw,axis=1,keepdims=True)*.45*np.exp(-np.linalg.norm(r,axis=1)/45)[:,None]
    d-= (d*no).sum(1,keepdims=True)*no; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; d+=rng.normal(0,.22,d.shape); L_=rng.uniform(Lmin,Lmax,n)*(.55+.45*ss(690,760,p[:,1]-dY)); t=np.linspace(0,1,4); q=p[:,None]-no[:,None]*.15+(no[:,None]*(t*(1-.22*t))[None,:,None]*.80+d[:,None]*(t**1.25)[None,:,None]*.62)*L_[:,None,None]
    hairN('rasati',q,rng.uniform(.030,.045,n)[:,None]*(1-.55*t**2)[None],mat('capelli',Base_Color=(.026,.015,.010,1),Roughness=.45,Specular_IOR_Level=.5))
pass
def peluria(n):
    w=np.clip(1-A['capel']-A['nohair']-.6*A['ear'],0,1)*(co[:,2]>10); p,no,_=semina(w,n); d=np.c_[np.sign(p[:,0])*.5,-np.ones(n)*.8,-np.ones(n)*.5]+rng.normal(0,.3,(n,3)); d-=(d*no).sum(1,keepdims=True)*no; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-6
    t=np.linspace(0,1,4); L_=rng.uniform(.8,2.2,n); q=p[:,None]+(no[:,None]*(.45*np.sin(t*1.9))[None,:,None]+d[:,None]*t[None,:,None]*.85)*L_[:,None,None]; hairN('peluria',q,np.ones((n,1))*(.011*(1-.8*t))[None],mat('peluria',Base_Color=(.60,.42,.29,1),Roughness=.4,Alpha=.6))
peluria(42000)
print('peli',time.time()-T0)
# ---------- luci e camera
def area(name,loc,to,sx,sy,W_,c):
    loc,to=Vector(B(loc)),Vector(B(to)); l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=W_; l.color=c; o=bpy.data.objects.new(name,l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(to-loc).to_track_quat('-Z','Y').to_euler(); return o
def luci_ritratto():
    h=(0,695+dY,40); area('chiave',(640,1080,860),h,520,520,1.05e7,(1,.92,.84)); area('contorno',(-700,980,-620),h,300,700,1.1e7,(1,.76,.56)); area('contorno2',(700,980,-650),h,300,700,8e6,(1,.80,.62)); area('riemp',(-750,600,900),h,900,900,1.5e6,(1,.84,.74)); area('basso',(0,250,800),h,700,400,9e5,(1,.88,.80))
def camera(res,lens,alt):
    cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('CAM',cam); S.collection.objects.link(o); S.camera=o; o.location=Vector(B(CAM)); o.rotation_euler=(Vector(B(FUOCO))-o.location).to_track_quat('-Z','Y').to_euler(); cam.lens=lens; cam.sensor_width=36; cam.sensor_fit='VERTICAL'; cam.sensor_height=36; cam.clip_end=60000; S.render.resolution_x,S.render.resolution_y=res; return cam
def rende(out,spp,exp=0.):
    w=bpy.data.worlds.get('w') or bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.006,.006,.008,1)
    S.render.engine='CYCLES'; c=S.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.012; c.use_denoising=True; c.max_bounces=8; c.transparent_max_bounces=16; c.sample_clamp_indirect=6; c.caustics_refractive=False; c.caustics_reflective=False
    S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=exp; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_depth='16'; S.render.filepath=out; bpy.ops.render.render(write_still=True); print('fatto',time.time()-T0)
if __name__=='__main__':
    luci_ritratto(); W=int(sys.argv[1]); cam=camera((W,int(W*1.25)),36*1150/330,0); cam.dof.use_dof=True; cam.dof.focus_distance=float(np.linalg.norm(CAM-np.array([25,700+dY,122]))); cam.dof.aperture_fstop=.012
    cam.dof.aperture_fstop=11
    if len(sys.argv)>7:
        a=[float(q) for q in sys.argv[7].split(",")]; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=a
    rende(sys.argv[3],int(sys.argv[2]),float(sys.argv[6]) if len(sys.argv)>6 else 0)
