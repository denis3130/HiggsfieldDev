# Uso: uv venv -p 3.13 v && uv pip install -p v/bin/python bpy numpy scipy
#      v/bin/python occhio.py 2400 44 /percorso/finale.png 1.15 .45   (circa 10 min su 4 core; prova: 900 20 ... .5 .45)
# Occhio macro interamente procedurale (numpy + Cycles). Unita': millimetri.
import bpy, numpy as np, sys, math, time
from scipy.ndimage import gaussian_filter as G, map_coordinates
from scipy.interpolate import PchipInterpolator as P
from scipy.spatial import cKDTree
W=int(sys.argv[1]); SPP=int(sys.argv[2]); OUT=sys.argv[3]; Q=float(sys.argv[4]) if len(sys.argv)>4 else 1
rng=np.random.default_rng(7); T0=time.time()
def px(l): a=np.array(l,float); return (a[:,0]-605)/39,(360-a[:,1])/39
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def smax(a,b,k): return (a+b+np.sqrt((a-b)**2+k*k))/2
XL,XR=-12.75,11.2
fu=P(*px([(108,490),(132,436),(180,378),(260,308),(360,257),(500,222),(620,211),(760,226),(880,273),(970,350),(1015,405),(1042,452)]))
fl=P(*px([(108,490),(140,503),(220,507),(320,545),(430,583),(560,600),(700,592),(830,562),(940,512),(1042,452)]))
fc=P(*px([(-200,520),(60,400),(180,285),(300,200),(450,142),(600,122),(760,134),(900,190),(1040,300),(1200,430),(1500,600)]))
R=12.
def ball(x,y):
    b=np.sqrt(np.maximum(R*R-x*x-y*y,0.01)); return smax(b,5.9-.12*(x+11)*(x>-11)*(x<0)-1.3*(x>=0),1.0)
# --- griglia pelle
nx,ny=int(2300*Q),int(1500*Q)
xs=np.linspace(-20,20,nx); ys=np.linspace(-13,13,ny); X,Y=np.meshgrid(xs,ys); mm=nx/40
def N(s,seed,sy=None):
    r=np.random.default_rng(seed); a=G(r.standard_normal((ny,nx)).astype('f4'),((sy or s)*mm,s*mm),mode='wrap'); return a/a.std()
# distanza con segno dall'apertura
t=np.linspace(XL,XR,6000); cu=np.c_[t,fu(t)]; cl=np.c_[t,fl(t)]
pts=np.c_[X.ravel(),Y.ravel()]
du=cKDTree(cu).query(pts,workers=-1)[0].reshape(X.shape); dl=cKDTree(cl).query(pts,workers=-1)[0].reshape(X.shape)
xc=np.clip(X,XL,XR); ins=(Y<fu(xc))&(Y>fl(xc))&(X>XL)&(X<XR)
d=np.minimum(du,dl); d=np.where(ins,-d,d); up=ss(-.6,.6,dl-du)
print('dist',time.time()-T0)
rr=np.sqrt(X**2+(Y*1.0)**2)
lid=13.35-rr**2/25.5
face=6.3+.10*np.maximum(Y-3,0)*1.6-.10*np.maximum(-Y-5,0)*.3+.20*np.maximum(-X-10,0)-.028*np.maximum(X-7,0)**2*.6
zl=smax(lid,face,3.2)
dc=Y-fc(np.clip(X,-20.6,22.9))+.10*N(1.2,3)          # piega palpebrale
fold=1.0*ss(-.25,1.5,dc)*np.exp(-np.maximum(dc-1.5,0)/6)-.42*np.exp(-(dc/.17)**2)-.12*np.exp(-((dc+.75)/.12)**2)*ss(-1,1,N(2,4))
cf=ss(-14.5,-7,X)*(1-ss(10.5,16,X)); zl=zl+fold*cf
dlow=dl-3.6-.05*(X+3)-.25*N(2.5,5); zl-=(1-up)*(.22*np.exp(-(dlow/.35)**2)+.12*np.exp(-((dl-2.0-.12*N(2,8))/.16)**2))*ss(-13,-6,X)
# micro rilievo: celle della pelle + rughette
def cells(size,seed,ax=1.):
    r=np.random.default_rng(seed); n=int(40*26/size**2); p=r.uniform([-21,-14],[21,14],(int(n*1.13),2)); w=.25*size
    q=np.c_[(X+w*N(size,seed+1)).ravel(),(Y+w*N(size,seed+2)).ravel()]*[1,ax]
    D=cKDTree(p*[1,ax]).query(q,k=2,workers=-1)[0]; return ((D[:,1]-D[:,0])/size).reshape(X.shape)
c1=G(np.clip(cells(.36,11,1.5)*1.6,0,1),.03*mm); c2=G(np.clip(cells(.19,21,1.3)*1.6,0,1),.02*mm)
pore=np.zeros(X.shape,'f4'); k=5200; pore[rng.integers(0,ny,k),rng.integers(0,nx,k)]=rng.uniform(.4,1,k); pore=G(pore,.055*mm)*2*np.pi*(.055*mm)**2
wr=N(1.3,31,.07)*.6+N(.9,32,.04)*.4
onlid=np.exp(-np.maximum(d,0)/3.2); rough=.35+.65*ss(3,9,d)
am_=.75+.25*N(1.8,35); mic=(.032*c1+.022*c2)*rough*am_-.050*pore*ss(2.2,5,d)+.010*wr*onlid*ss(.7,1.6,d)+.014*N(.45,33)*rough+.0035*N(.05,36)
zl+=mic*ss(.5,1.6,d)
zb=ball(X,Y)
w=np.where(up>.5,.62,1.05); w=.55*up+.85*(1-up); w=w*(.45+.55*ss(-12.5,-9.5,X))
f=np.sqrt(np.clip(1-(1-np.clip(d/w,0,1))**2,0,1))
z=np.where(d>0,zb-.05+(zl-zb+.05)*f,zb-.05+d*3.5)
z=np.maximum(z,-2)
# colore pelle (lineare)
base=np.array([.58,.365,.285]); C=np.ones(X.shape+(3,))*base
def tint(m,c): 
    global C; m=np.clip(m,0,1)[...,None]; C=C*(1-m)+np.array(c)*m
tint(.30*ss(-.5,2,N(1.6,41)),[.56,.27,.22]); tint(.20*ss(0,2,N(.5,42)),[.45,.21,.13])
tint(.45*np.exp(-np.maximum(d,0)/2.2),[.52,.25,.20]); tint(.55*np.exp(-(dc/.45)**2)*cf,[.36,.17,.13])
tint(.65*(1-ss(.2,1.2,d)),[.60,.29,.25]); tint(.35*ss(-9,-15,X)*0+.4*np.exp(-((X+13)**2+(Y+2)**2)/9),[.58,.20,.16])
tint(.22*(1-c1)*rough,[.38,.16,.10]); tint(.18*pore*rough,[.3,.11,.07])
fk=np.zeros(X.shape,'f4'); fk[rng.integers(0,ny,60),rng.integers(0,nx,60)]=1; fk=G(fk,.16*mm); fk/=fk.max(); tint(.35*fk*ss(3,5,d),[.28,.12,.06])
wet=(1-ss(.5,1.15,d))
def grid(name,X,Y,Z,attrs,wrap=False):
    h,wd=X.shape; me=bpy.data.meshes.new(name); co=np.stack([X,Y,Z],-1).reshape(-1,3).astype('f4')
    i=np.arange(h*wd).reshape(h,wd)
    if wrap: i=np.c_[i,i[:,:1]]
    F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4).astype('i4'); n=len(F)
    me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(n*4); me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*4,4,dtype='i4'))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    for k,v in attrs.items():
        if v.ndim==3: a=me.attributes.new(k,'FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([np.clip(v,0,1),np.ones(v.shape[:2]+(1,))],-1).astype('f4').ravel())
        else: a=me.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',v.astype('f4').ravel())
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mat(name,**kw):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],o.inputs[0])
    for k,v in kw.items():
        k=k.replace('_',' ')
        if isinstance(v,str): a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name=v; nt.links.new(a.outputs['Color' if v.startswith('c') else 'Fac'],b.inputs[k])
        else: b.inputs[k].default_value=v
    return m
rgh=.43+.05*N(.4,51)*.5; rgh=rgh*(1-wet)+(.22+.05*N(.3,52))*wet
sk=grid('ENV_pelle',X,Y,z,{'col':C,'rgh':rgh}); sk.data.materials.append(mat('pelle',Base_Color='col',Roughness='rgh',Subsurface_Weight=1.,Subsurface_Radius=(1.,.42,.26),Subsurface_Scale=.55,Specular_IOR_Level=.42))
print('pelle',time.time()-T0)
# --- sclera e caruncola
nsx,nsy=int(1500*Q),int(800*Q); x2=np.linspace(-14,12.5,nsx); y2=np.linspace(-8,5,nsy); A,B=np.meshgrid(x2,y2); r2=np.hypot(A,B); m2=nsx/26.5
def N2(s,sd): a=G(np.random.default_rng(sd).standard_normal(A.shape),s*m2); return a/a.std()
zs=ball(A,B); car=np.exp(-(((A+10.95)/1.25)**2+((B+2.95)/1.05)**2)**1.4); pl=np.exp(-((A+9.25-.10*(B+3)**2)/.28)**2)*np.exp(-((B+3)/2.0)**2)
zs+=1.75*car*(1+.07*N2(.16,1))+.22*pl
SC=np.ones(A.shape+(3,))*np.array([.72,.63,.55]); SC*=(1+.025*N2(.5,2))[...,None]
def tv(m,c):
    global SC; m=np.clip(m,0,1)[...,None]; SC=SC*(1-m)+np.array(c)*m
V=np.zeros(A.shape); 
def vena(x,y,a,L,s,g):
    for i in range(int(L/.02)):
        a+=rng.normal(0,.13); x+=.02*math.cos(a); y+=.02*math.sin(a)
        if math.hypot(x,y)<6.3+g*.6: return
        ix,iy=int((x+14)*m2),int((y+8)*m2)
        if 0<=ix<nsx and 0<=iy<nsy: V[iy,ix]=max(V[iy,ix],s)
        if g<3 and rng.random()<.010: vena(x,y,a+rng.choice([-1,1])*rng.uniform(.3,.8),L*.5,s*.65,g+1)
for i in range(26):
    vena(-10.3+rng.normal(0,.5),rng.uniform(-5,.5),rng.normal(0,.35),rng.uniform(1.5,4.5),rng.uniform(.3,1),0)
    vena(11.2,rng.uniform(-4.5,2),math.pi+rng.normal(0,.35),rng.uniform(1.5,5),rng.uniform(.3,1),0)
v1=G(V,.022*m2)*(.022*m2)*2.2; v2=G(V,.07*m2)*(.07*m2)*1.5
tv(.55*v1,[.55,.10,.07]); tv(.30*v2,[.70,.33,.27])
tv(.5*ss(-8,-10.6,A)+.30*ss(8.5,11.5,A),[.72,.38,.32]); tv(.9*np.clip(car*1.4+.6*pl,0,1),[.70,.36,.31])
tv(.75*(1-ss(5.75,6.35,r2)),[.20,.19,.17])
zs=np.where(r2<5.95,zs-(5.95-r2)*6,zs)
sc=grid('sclera',A,B,zs,{'col':SC}); sc.data.materials.append(mat('sclera',Base_Color='col',Roughness=.3,Subsurface_Weight=1.,Subsurface_Radius=(1.,.5,.35),Subsurface_Scale=.6,Specular_IOR_Level=.2))
# --- iride: fibre vere in rilievo
nt_,nr=int(4000*Q),int(900*Q); PU=2.3; RI=5.98
th=np.linspace(0,2*np.pi,nt_,endpoint=False); q=np.linspace(0,1,nr); TH,U=np.meshgrid(th,q)
def I(st,sr,sd): a=G(np.random.default_rng(sd).standard_normal((nr,nt_)),(sr*nr,st*nt_/(2*np.pi)),mode=('nearest','wrap')); return a/a.std()
wob=I(.035,.10,60)*.010+I(.10,.2,61)*.020
def warp(a,k): 
    jj=np.arange(nr)[:,None]*np.ones((1,nt_)); ii=np.arange(nt_)[None]+k*wob*nt_/(2*np.pi); return map_coordinates(a,[jj,ii],order=1,mode='grid-wrap')
def ridge(a): return 1-np.clip(np.abs(a)*1.15,0,1)
f1=ridge(warp(I(.016,.16,62),1.5)); f2=ridge(warp(I(.0075,.12,63),2.2)); f3=warp(I(.028,.25,64),1.)
col=.33+.030*I(.05,.5,65)+.018*I(.015,.5,66)             # collaretto frastagliato
inn=1-ss(-.06,.09,U-col+.02*f3); ring=np.exp(-((U-col)/.035)**2)
cry=np.zeros_like(U)
for i in range(17):
    a0=rng.uniform(0,2*np.pi); u0=rng.uniform(.42,.72); sa=rng.uniform(.018,.05); su=rng.uniform(.03,.075); da=(TH-a0+np.pi)%(2*np.pi)-np.pi
    cry=np.maximum(cry,np.exp(-((np.abs(da)/sa)**1.6+(np.abs(U-u0)/su)**1.6)**1.5)*rng.uniform(.5,1))
fur=sum(np.exp(-((U-u0-.012*I(.25,.5,70+i))/.012)**2) for i,u0 in enumerate((.70,.81)))*.25*np.clip(.5+I(.2,.05,75),0,1)
h=.55*f1+.45*f2+.18*f3; h=h*(1-.75*cry)
IC_GAIN=1.4; RHO=PU+(RI-PU)*U
zi=9.75+.35*np.exp(-((U-.33)/.25)**2)-.30*(1-ss(0,.06,U))+(.20*h*(1-.45*inn)+.10*ring-.22*cry-.07*fur)*ss(0,.08,U)*(1-ss(.93,1,U)*.6)
g=np.clip(h/1.15,0,1)[...,None]
outc=np.array([.045,.085,.062])*(1-g)+np.array([.38,.50,.36])*g; mi=ss(.5,1.6,I(.05,.18,81))[...,None]*.35; outc=outc*(1-mi)+outc*np.array([1.5,1.05,.55])*mi
inc=np.array([.13,.045,.014])*(1-g)+np.array([.58,.30,.12])*g
am=np.clip(inn+.55*np.exp(-np.maximum(U-col,0)/.10)*(.6+.4*np.clip(f1,0,1)),0,1)[...,None]
IC=outc*(1-am)+inc*am; IC*=(1-.75*cry*(1-inn))[...,None]; IC*=(1-.25*fur)[...,None]
IC*=(1-.88*ss(.86,1.0,U+.012*I(.03,.3,82)))[...,None]; IC*=(.12+.88*ss(.0,.055,U+.010*I(.012,.3,83)))[...,None]
IC=IC*IC_GAIN; ir=grid('iride',RHO*np.cos(TH),RHO*np.sin(TH),zi,{'col':IC},True); ir.data.materials.append(mat('iride',Base_Color='col',Roughness=.5,Specular_IOR_Level=.25))
bpy.ops.mesh.primitive_circle_add(vertices=96,radius=5.9,fill_type='NGON',location=(0,0,8.6)); bpy.context.object.data.materials.append(mat('pupilla',Base_Color=(0,0,0,1),Roughness=1,Specular_IOR_Level=0))
# --- cornea + film lacrimale
x3=np.linspace(-13.4,12.2,900); y3=np.linspace(-7.5,4.6,440); A3,B3=np.meshgrid(x3,y3); r3=np.hypot(A3,B3)
bz=ball(A3,B3)+1.75*np.exp(-(((A3+10.95)/1.25)**2+((B3+2.95)/1.05)**2)**1.4); co=np.sqrt(np.maximum(7.8**2-r3**2,.01))+5.32
s=1-ss(5.2,7.0,r3); zz=bz*(1-s)+smax(bz,co,.25)*s+.045
de=np.minimum(np.abs(B3-fl(np.clip(A3,XL,XR))),9); men=.30*np.exp(-de/.16); zz=zz+men   # menisco lacrimale
cn=grid('cornea',A3,B3,zz,{})
m=bpy.data.materials.new('cornea'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); L=n.links.new
o=n.nodes.new('ShaderNodeOutputMaterial'); gl=n.nodes.new('ShaderNodeBsdfGlass'); gl.inputs['IOR'].default_value=1.336; gl.inputs['Roughness'].default_value=.0
tr=n.nodes.new('ShaderNodeBsdfTransparent'); lp=n.nodes.new('ShaderNodeLightPath'); mx=n.nodes.new('ShaderNodeMixShader'); mt=n.nodes.new('ShaderNodeMath'); mt.operation='MAXIMUM'
L(lp.outputs['Is Shadow Ray'],mt.inputs[0]); L(lp.outputs['Is Diffuse Ray'],mt.inputs[1]); L(mt.outputs[0],mx.inputs[0]); L(gl.outputs[0],mx.inputs[1]); L(tr.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); cn.data.materials.append(m)
print('occhio',time.time()-T0)
# --- ciglia
from scipy.interpolate import RegularGridInterpolator as RG
Zf=RG((ys,xs),z,bounds_error=False,fill_value=6)
def ciglia(n,fn,upper):
    out=[]; k=0; x=XL+(2.9 if upper else 3.6); cl=[]
    while x<XR-.12: cl.append(x); x+=rng.uniform(.30,.62) if upper else rng.uniform(.38,.8)
    for xc_ in cl:
        m=rng.integers(3,6) if upper else rng.integers(2,5); lean=rng.normal(0,.05); lm=rng.uniform(.8,1.1)
        for j in range(m):
            x0=min(xc_+rng.normal(0,.17),XR-.05); u=(x0-XL)/(XR-XL); e=.01; sl=(fn(min(x0+e,XR))-fn(x0-e))/(2*e); nn=np.array([-sl,1.])*(1 if upper else -1); nn/=np.hypot(*nn)
            off=rng.uniform(.42,.85) if upper else rng.uniform(1.0,1.4); p0=np.array([x0,fn(x0)])+nn*off
            fan=(u-.42)*(1.5 if upper else 1.35)+lean+rng.normal(0,.035)
            env=(.45+.55*ss(0,.45,u))*(1-.25*ss(.92,1,u)); Ln=(6.6 if upper else 3.9)*env*lm*rng.uniform(.75,1.1)
            dirh=np.array([math.sin(fan),math.cos(fan)*(1 if upper else -1)]); dirh=dirh*.75+nn*.25; dirh/=np.hypot(*dirh)
            tt=np.linspace(0,1,14); a=(-.22+1.5*tt**.8) if upper else (.05+1.25*tt)    # parte in avanti e si arriccia
            a=a+rng.normal(0,.09); st=Ln/13; hh=np.r_[0,np.cumsum(np.sin(a[:-1])*st)]; fz=np.r_[0,np.cumsum(np.cos(a[:-1])*st)]
            bend=((u-.40)*(-.62 if upper else .55)-(.07 if upper else -.07)+rng.normal(0,.05))*tt**2*Ln; per=np.array([-dirh[1],dirh[0]]); conv=(xc_-x0)*(.8 if upper else .35)*tt**1.2
            P2=p0+hh[:,None]*dirh+bend[:,None]*per; P2[:,0]+=conv
            z0=float(Zf((p0[1],p0[0])))-.12; rad=(.042 if upper else .028)*rng.uniform(.8,1.15)*(1-tt**1.7*.93)
            out.append((np.c_[P2,z0+fz*(.8 if upper else .75)],rad))
    return out
cg=ciglia(0,fu,True)+ciglia(0,fl,False); ncg=len(cg)
# peluria chiara
for i in range(1500):
    x0,y0=rng.uniform(-17,17),rng.uniform(-11,11); 
    ix,iy=int((x0+20)*mm),int((y0+13)*ny/26)
    if d[iy,ix]<2.2: continue
    a=math.atan2(y0+2,x0+9)+rng.normal(0,.35); tt=np.linspace(0,1,6); Ln=rng.uniform(.5,1.3)
    cg.append((np.c_[x0+Ln*tt*math.cos(a),y0+Ln*tt*math.sin(a),float(z[iy,ix])-.03+Ln*.38*np.sin(tt*2.2)],.0065*(1-.85*tt)))
def hair(name,L_,mt):
    hc=bpy.data.hair_curves.new(name); hc.add_curves([len(p) for p,_ in L_]); hc.attributes['position'].data.foreach_set('vector',np.concatenate([p for p,_ in L_]).astype('f4').ravel())
    a=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',np.concatenate([r for _,r in L_]).astype('f4')); hc.materials.append(mt)
    o=bpy.data.objects.new(name,hc); S.collection.objects.link(o)
hair('ciglia',cg[:ncg],mat('ciglia',Base_Color=(.012,.006,.004,1),Roughness=.38,Specular_IOR_Level=.5))
hair('peluria',cg[ncg:],mat('peluria',Base_Color=(.62,.42,.28,1),Roughness=.4,Alpha=.55))
# --- luci: finestra a riquadri in alto a sinistra, sole caldo radente da destra
from mathutils import Vector
def area(name,loc,to,sx,sy,W_,c):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=W_; l.color=c; o=bpy.data.objects.new(name,l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
c0=Vector((-105,92,125)); dirv=(-c0).normalized(); rt=dirv.cross(Vector((0,1,0))).normalized(); uv=rt.cross(dirv)
for i in (-1,1):
    for j in (-1,1): lo=c0+rt*(i*23)+uv*(j*31); area('LGT_finestra',lo,lo+dirv,42,58,52000,(1,.94,.86))
area('LGT_caldo',(150,45,38),(6,0,6),50,60,95000,(1,.68,.42)); area('LGT_alto',(-35,170,75),(0,2,8),70,40,120000,(1,.88,.76)); area('LGT_riemp',(20,-160,120),(0,0,6),160,100,11000,(.75,.82,1))
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.016,.016,.019,1)
cam=bpy.data.cameras.new('c'); co_=bpy.data.objects.new('CAM',cam); S.collection.objects.link(co_); co_.location=(-.3,-.1,170); S.camera=co_
cam.sensor_width=36; cam.lens=36*(170-10)/30.4; cam.clip_end=1000; cam.dof.use_dof=True; cam.dof.focus_distance=170-10.2; cam.dof.aperture_fstop=float(cam.lens)/1000/ .0045/1000 if False else 28
S.render.engine='CYCLES'; cy=S.cycles; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True; cy.max_bounces=10; cy.transmission_bounces=8; cy.transparent_max_bounces=16; cy.sample_clamp_indirect=6; cy.caustics_refractive=False; cy.caustics_reflective=False
S.render.resolution_x=W; S.render.resolution_y=int(W*.625); S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=float(sys.argv[5]) if len(sys.argv)>5 else 0
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_depth='16'; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('fatto',time.time()-T0)
