# Sentiero di terra in un campo di grano maturo, girato con la camera (ang). Unita' dei mucchi: metri, poi scalati in mm; pavimento a TERRA.
from base import *; import erba; from vestito import TERRA
def _posa(o,ang): o.scale=(1000,)*3; o.location=(0,0,TERRA); o.rotation_euler=(0,0,math.radians(ang)); return o
SUOLE=dict(albero=None)
def suole(punti): SUOLE['albero']=cKDTree(np.concatenate(punti)) if len(punti) else None
def quota(x,y,piedi=()):
    """altezza del terreno (m) nel punto x,y (m, assi della camera: x a destra di chi guarda, y via dalla camera)"""
    fo=np.shape(x); x,y=np.ravel(x),np.ravel(y); p=np.stack([x,y,0*x],-1)*1000; h=9*F3(p,420,3)+4.5*F3(p,130,5)+2.4*F3(p,42,7)+1.1*N3(p,15,9)-10*np.exp(-((np.abs(x-centro(y))-.17)/.10)**2)+7*ss(.30,.60,np.abs(x-centro(y)))
    for c in piedi: d=np.hypot(x-c[0],y-c[1]); w=np.exp(-(d/.13)**2); h=h*(1-w)
    if SUOLE['albero'] is not None:                                                                      # sotto tutta la suola il terreno e' piano e appena schiacciato, con un bordino attorno
        d=SUOLE['albero'].query(np.stack([x,y],-1),distance_upper_bound=.14)[0]; d=np.where(np.isfinite(d),d,.14); h=h*ss(.006,.11,d)-3.2*ss(.011,.0,d)+2.6*np.exp(-((d-.017)/.008)**2)
    return (h/1000.).reshape(fo)
def centro(y): return .10*np.sin(y*.55+.4)+.030*y-.0
def terra(ang,piedi=(),lar=1.5,y0=-3.3,y1=9.5,passo=.009):
    x=np.arange(-lar,lar,passo); y=np.concatenate([np.arange(y0,1.6,passo),np.arange(1.6,y1,passo*3)]); X,Y=np.meshgrid(x,y); Z=quota(X,Y,piedi); n,m=X.shape; i=np.arange(n*m).reshape(n,m); Q=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4); V=np.stack([X,Y,Z],-1).reshape(-1,3)
    me=bpy.data.meshes.new('terra'); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f4').ravel()); me.loops.add(len(Q)*4); me.loops.foreach_set('vertex_index',Q.astype('i4').ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start',np.arange(0,len(Q)*4,4,dtype='i4')); me.polygons.foreach_set('use_smooth',np.ones(len(Q),bool)); p=V*1000; c=np.clip(.5+.30*F3(p,260,11)+.22*F3(p,60,13)+.16*N3(p,14,15),0,1); a=me.attributes.new('tono','FLOAT','POINT'); a.data.foreach_set('value',c.astype('f4')); me.update(calc_edges=True)
    mt=bpy.data.materials.new('terra'); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new; at=N('ShaderNodeAttribute'); at.attribute_name='tono'; r=N('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].color=(.115,.074,.044,1); e[1].color=(.36,.255,.155,1); e[0].position=.12; e[1].position=.92; L(at.outputs['Fac'],r.inputs[0]); tc=N('ShaderNodeTexCoord'); no=N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=260.; no.inputs['Detail'].default_value=6.; L(tc.outputs['Object'],no.inputs['Vector']); h=N('ShaderNodeHueSaturation'); mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.72; mr.inputs[4].default_value=1.28; L(no.outputs[0],mr.inputs[0]); L(mr.outputs[0],h.inputs['Value']); L(r.outputs[0],h.inputs['Color']); L(h.outputs[0],b.inputs['Base Color']); bu=N('ShaderNodeBump'); bu.inputs['Strength'].default_value=.8; bu.inputs['Distance'].default_value=2.2; L(no.outputs[0],bu.inputs['Height']); L(bu.outputs[0],b.inputs['Normal']); b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.18; me.materials.append(mt)
    return _posa(link(bpy.data.objects.new('terra',me)),ang)
def paglia(ang,piedi,n=8800,pula=12000,seme=4,lar=.75,y0=-3.0,y1=5.):
    """paglia caduta sul sentiero: fili schiacciati di larghezza diversa, qualcuno spezzato a gomito, quasi tutti spenti e pochi chiari, piu' la pula (briciole). Tutti dritti, chiari e larghi uguali sembravano vermicelli"""
    rg=np.random.default_rng(seme); N=n+pula; gr=np.arange(N)<n; x=rg.normal(0,lar*.6,N); y=y0+(y1-y0)*rg.random(N)**1.15; L=np.where(gr,np.clip(rg.lognormal(np.log(.034),.62,N),.010,.15),rg.uniform(.0025,.010,N)); a=rg.uniform(0,6.283,N); w=np.where(gr,np.clip(rg.lognormal(np.log(.0013),.42,N),.0006,.0042),rg.uniform(.0005,.0016,N)); K=9; t=np.linspace(-.5,.5,K); cu=rg.normal(0,.22,N)
    go=rg.uniform(-.32,.32,N); pi=np.where(rg.random(N)<.30,rg.normal(0,.75,N),0.)*gr; of=cu[:,None]*t**2+np.tan(np.clip(pi,-1.1,1.1))[:,None]*np.maximum(t[None]-go[:,None],0)+.012*rg.normal(0,1,(N,K)); X=x[:,None]+np.cos(a)[:,None]*L[:,None]*t-np.sin(a)[:,None]*L[:,None]*of; Y=y[:,None]+np.sin(a)[:,None]*L[:,None]*t+np.cos(a)[:,None]*L[:,None]*of
    al=np.abs(rg.normal(0,.0026,N))*np.where(gr,1.,.3); Z=quota(X,Y,piedi)+.0009+al[:,None]*(.3+np.abs(t+.5*np.sign(rg.normal(0,1,N))[:,None])); C=np.stack([X,Y,Z],-1); la=w[:,None]*(1-.55*np.abs(2*t)**7)*(1+.14*rg.normal(0,1,(N,K))); gi=rg.normal(0,.45,N)[:,None]+rg.normal(0,.5,N)[:,None]*t*2; dx=np.gradient(X,axis=1); dy=np.gradient(Y,axis=1); q=np.maximum(np.hypot(dx,dy),1e-6); s=np.stack([-dy/q,dx/q,gi],-1)*la[...,None]/2; V=np.stack([C-s,C+s],2).reshape(-1,3); k=np.arange(N)[:,None]*(2*K)+np.arange(K-1)[None]*2; Q=np.stack([k,k+1,k+3,k+2],2).reshape(-1,4)
    to=np.where(rg.random(N)<.26,rg.uniform(.62,1.,N),rg.beta(1.5,2.6,N)*.62); to=np.clip(np.repeat(to[:,None],K,1)+.10*rg.normal(0,1,(N,K)),0,1)
    me=bpy.data.meshes.new('paglia'); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f4').ravel()); me.loops.add(len(Q)*4); me.loops.foreach_set('vertex_index',Q.astype('i4').ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start',np.arange(0,len(Q)*4,4,dtype='i4')); a_=me.attributes.new('tono','FLOAT','POINT'); a_.data.foreach_set('value',np.repeat(to.ravel(),2).astype('f4')); me.update(calc_edges=True); me.materials.append(erba.materiale('paglia',(.40,.285,.145),trasl=.2,var=.85)); return _posa(link(bpy.data.objects.new('paglia',me)),ang)
def sassi(ang,piedi,n=3000,seme=8,lar=.8,y0=-3.0,y1=4.):
    """zolle e pietrisco: pezzi spigolosi (tagliati da piani), schiacciati e mezzi interrati. Le palline tonde appoggiate sulla terra si riconoscevano subito"""
    import bmesh; rg=np.random.default_rng(seme); x=rg.uniform(-lar,lar,n); y=rg.uniform(y0,y1,n); r=np.clip(.0016*np.exp(rg.gamma(1.5,.44,n)),.0012,.0125); VV=[]; FF=[]; TT=[]; base=0
    for gros,sud in ((False,2),(True,3)):
        k=np.flatnonzero((r>.0042)==gros); m=len(k); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sud,radius=1.); v=np.array([q.co[:] for q in bm.verts]); f=np.array([[q.index for q in p.verts] for p in bm.faces]); bm.free(); W=np.repeat(v[None],m,0)
        for c_ in range(9): d=rg.normal(0,1,(m,1,3)); d/=np.linalg.norm(d,axis=-1,keepdims=True); h=rg.uniform(.50,.92,(m,1)); e=np.maximum((W*d).sum(-1)-h,0)*.93; W=W-e[...,None]*d
        for fr,am in ((2.2,.10),(5.1,.06),(10.5,.035)): W=W*(1+am*np.sin(np.einsum('vk,mkj->mvj',v,rg.normal(0,fr,(m,3,3)))).sum(-1,keepdims=True)*.6)
        s=rg.uniform(.65,1.35,(m,3))*np.array([1,1,.62]); W=W*s[:,None]*r[k][:,None,None]; a=rg.uniform(0,6.283,m); W=np.stack([W[...,0]*np.cos(a)[:,None]-W[...,1]*np.sin(a)[:,None],W[...,0]*np.sin(a)[:,None]+W[...,1]*np.cos(a)[:,None],W[...,2]],-1); W+=np.stack([x[k],y[k],quota(x[k],y[k],piedi)+r[k]*rg.uniform(-.42,.05,m)],-1)[:,None]
        FF.append((f[None]+np.arange(m)[:,None,None]*len(v)).reshape(-1,3)+base); base+=m*len(v); VV.append(W.reshape(-1,3)); TT.append(np.repeat(rg.random(m),len(v)))
    V=np.concatenate(VV); o=mesh('sassi',V,np.concatenate(FF),{},None); me=o.data; me.vertices.foreach_set('co',V.astype('f4').ravel()); a_=me.attributes.new('tono','FLOAT','POINT'); a_.data.foreach_set('value',np.concatenate(TT).astype('f4')); me.materials.clear(); me.materials.append(erba.materiale('zolle',(.205,.142,.088),trasl=0.,ruv=.95,var=.5)); return _posa(o,ang)
def grano(ang,piedi,libero,seme=2,densita=1.,vento=20.,davanti=False,corpo=None,mani=None,mano=None,y_vicino=1.6,libera=None):
    """libero(x,y) -> bool: dove il grano non cresce (sentiero e personaggio)"""
    g=erba.materiale('grano',(.60,.41,.175)); v=erba.materiale('erba',(.44,.36,.15)); fo=erba.materiale('foglie',(.36,.33,.13)); O=[]; S=bpy.context.scene; n=lambda k:int(k*densita); ok=lambda x,y:~libero(x,y)
    vk=cKDTree(corpo) if corpo is not None else None; vt=None if vk is None else (lambda C:(vk.query(_mondo(C,ang).reshape(-1,3),distance_upper_bound=60.)[0].reshape(C.shape[:2]).min(1)<30)); vicine(ang,libero,corpo,mani,mano=mano,libera=libera,seme=seme+20,densita=int(320*densita))
    O+=[erba.campo(S,(-2.8,2.8),(y_vicino,9.5),n(12000),h=(.58,.90),spiga=.068,larg=(.0018,.0034),mat=g,seme=seme,vento=vento,maschera=ok),erba.campo(S,(-2.8,2.8),(y_vicino,9.5),n(9000),h=(.28,.70),larg=(.003,.0075),piega=(.2,.8),mat=v,seme=seme+3,vento=vento,maschera=ok),erba.campo(S,(-1.6,1.6),(-2.1,y_vicino),n(2600),h=(.16,.50),larg=(.0018,.0042),piega=(.2,.9),mat=v,seme=seme+13,vento=vento,maschera=ok,vieta=vt)]
    b=lambda x,y:(np.abs(x-centro(y))>.16+.20*np.random.default_rng(seme+7).random(len(x))**.7)&(np.abs(x-centro(y))<.95)&(~sum([np.hypot(x-c[0],y-c[1])<.10 for c in piedi]).astype(bool) if len(piedi) else True)
    O+=[erba.campo(S,(-1.,1.2),(-3.2,6.),n(9000),h=(.03,.15),larg=(.0016,.0036),piega=(.2,.9),mat=v,seme=seme+5,vento=None,maschera=b,vieta=vt),erba.campo(S,(-1.,1.2),(-3.2,6.),n(4200),h=(.04,.20),larg=(.002,.0045),piega=(.2,.9),mat=fo,seme=seme+6,vento=None,maschera=b,vieta=vt)]
    if davanti: O.append(erba.campo(S,(-.62,.62),(-3.7,-2.9),n(46),h=(.55,.86),spiga=.075,mat=g,seme=seme+9,vento=vento,maschera=lambda x,y:np.abs(x)>.40))
    return [_posa(o,ang) for o in O]

def _mondo(P,ang):
    """metri, assi della camera -> mm, assi del personaggio (x sua sinistra, y su, z avanti)"""
    a=math.radians(ang); x=P[...,0]*math.cos(a)-P[...,1]*math.sin(a); y=P[...,0]*math.sin(a)+P[...,1]*math.cos(a); return np.stack([x*1000,P[...,2]*1000+TERRA,-y*1000],-1)
VIA=[(900,980,880,930),(1012,1060,796,870)]                                                                # riquadri (pixel della figura 1400x2100: x0,x1,y0,y1) in cui una spiga isolata sembrava sospesa o toccava la manica
def _pixel(W,cam,mira=(0,-690.,0),alt=2050.,w=1400,h=2100):
    f=np.array(mira,float); fw=f-cam; D=np.linalg.norm(fw); fw=fw/D; ri=np.cross(fw,[0,1.,0]); ri/=np.linalg.norm(ri); up=np.cross(ri,fw); v=W-cam; e=v@fw; k=h/alt*D; return np.stack([w/2+(v@ri)/e*k,h/2-(v@up)/e*k],-1)
def vicine(ang,libero,corpo=None,mani=None,densita=320,seme=5,x=1.55,y0=-2.1,y1=1.7,varianti=14,mano=None,quante=34,libera=None):
    """piante vere copiate attorno al personaggio. corpo, mani: punti (mm) da non attraversare; mano: punto (mm) della mano che sfiora le spighe"""
    import spighe as SP; rg=np.random.default_rng(seme); mt=SP.materiale_grano(); M=[]; k1=cKDTree(corpo) if corpo is not None else None; k2=cKDTree(mani) if mani is not None else None
    for i in range(varianti): me,C,V=SP.malla(100+i,mt,h=.60+.022*i); q=V[rg.permutation(len(V))[:420]]; M.append((me,C,np.concatenate([C,q])))
    n=int(densita*2*x*(y1-y0)); X=rg.uniform(-x,x,n); Y=rg.uniform(y0,y1,n); k=~libero(X,Y); X,Y=X[k],Y[k]; tipo=rg.integers(0,varianti,len(X)); sc=rg.uniform(.90,1.10,len(X)); gi=rg.normal(math.radians(20),1.1,len(X)); extra=np.zeros(len(X),bool)
    if mano is not None:                                                                                   # spighe attorno alla mano: molte prove, restano quelle che la sfiorano senza entrarci
        a=math.radians(-ang); mx,my=mano[0]/1000,-mano[2]/1000; mx,my=mx*math.cos(a)-my*math.sin(a),mx*math.sin(a)+my*math.cos(a); m=2600; X=np.r_[X,mx+rg.normal(0,.13,m)]; Y=np.r_[Y,my+rg.normal(.02,.13,m)]; tipo=np.r_[tipo,rg.integers(0,varianti,m)]; sc=np.r_[sc,rg.uniform(.84,1.16,m)]; gi=np.r_[gi,rg.uniform(0,6.28,m)]; extra=np.r_[extra,np.ones(m,bool)]; k=~extra|(X<mx+.02); X,Y,tipo,sc,gi,extra=X[k],Y[k],tipo[k],sc[k],gi[k],extra[k]            # mai davanti alla gamba: solo dalla parte del campo
    ok=np.ones(len(X),bool); vic=np.zeros(len(X)); z=quota(X,Y)
    coperte=np.zeros(len(X),bool)                                                                         # spighe che dalla camera passerebbero davanti alle mani: via, la mano si deve vedere intera
    if libera is not None: cam,dd,rr,MA=libera; D0=np.linalg.norm(cam*[1,0,1]); pro=lambda W:((lambda e:np.stack([((W-cam)@rr)/e*D0,(W[...,1]-cam[1])/e*D0,e],-1))(-(W-cam)@dd)); RQ=[(lambda q:(q[:,:2].min(0)-9,q[:,:2].max(0)+9,q[:,2].max()))(pro(m_)) for m_ in MA]
    for t in range(varianti):
        j=np.flatnonzero(tipo==t); P=M[t][2]; c,s_=np.cos(gi[j]),np.sin(gi[j]); W=np.stack([X[j,None]+sc[j,None]*(P[None,:,0]*c[:,None]-P[None,:,1]*s_[:,None]),Y[j,None]+sc[j,None]*(P[None,:,0]*s_[:,None]+P[None,:,1]*c[:,None]),z[j,None]+sc[j,None]*P[None,:,2]],-1); W=_mondo(W,ang)
        if libera is not None:
            Q=pro(W)
            I_=_pixel(W[:,P[:,2]>np.percentile(P[:,2],55)],cam)
            for x0_,x1_,y0_,y1_ in VIA: coperte[j]|=((I_[...,0]>x0_)&(I_[...,0]<x1_)&(I_[...,1]>y0_)&(I_[...,1]<y1_)).any(1)
            for lo,hi,fo in RQ: coperte[j]|=((Q[...,0]>lo[0])&(Q[...,0]<hi[0])&(Q[...,1]>lo[1])&(Q[...,1]<hi[1])&(Q[...,2]<fo)).any(1)
        if k1 is not None: d=k1.query(W.reshape(-1,3),distance_upper_bound=40.,workers=-1)[0].reshape(W.shape[:2]).min(1); ok[j]&=d>16
        if k2 is not None: d=k2.query(W.reshape(-1,3),distance_upper_bound=90.,workers=-1)[0].reshape(W.shape[:2]).min(1); ok[j]&=d>4.; vic[j]=d
    if libera is not None: ok&=~coperte
    if mano is not None: e=np.flatnonzero(extra&ok&(vic<26)); e=e[rg.permutation(len(e))[:quante]]; ok&=~extra; ok[e]=True; print('spighe che sfiorano la mano',len(e))
    j=np.flatnonzero(ok); a=math.radians(ang); O=[]; co=bpy.data.collections.new('grano_vero'); bpy.context.scene.collection.children.link(co)
    for i in j: w=_mondo(np.array([X[i],Y[i],z[i]]),ang); o=bpy.data.objects.new('g',M[tipo[i]][0]); o.scale=(1000*sc[i],)*3; o.location=(w[0],-w[2],w[1]); o.rotation_euler=(0,0,gi[i]+a); co.objects.link(o)
    print('piante vere',len(j)); return co
def sfondo(ang,seme=2,alti=(.98,1.24),n=9000,davanti=0):
    """per il ritratto: spighe mature dietro di lei, molto fuori fuoco"""
    S=bpy.context.scene; g=erba.materiale('grano',(.66,.45,.19)); v=erba.materiale('erba',(.46,.37,.16)); ok=lambda x,y:(np.abs(x)>.10*(y<1.6))
    O=[erba.campo(S,(-3.2,3.2),(1.0,9.5),n,h=alti,spiga=.075,larg=(.0022,.0042),mat=g,seme=seme,vento=20,maschera=ok),erba.campo(S,(-3.2,3.2),(1.0,9.5),n,h=(.6,1.05),larg=(.004,.009),piega=(.2,.7),mat=v,seme=seme+3,vento=20,maschera=ok)]
    if davanti: O.append(erba.campo(S,(-.42,.42),(-.95,-.62),davanti,h=(1.24,1.40),spiga=.075,mat=g,seme=seme+9,vento=20,maschera=lambda x,y:np.abs(x+.02)>.17))
    return [_posa(o,ang) for o in O]
