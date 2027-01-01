# Attrezzi comuni. Tutto in millimetri, assi: x (sinistra del personaggio = +), y su, z avanti. B() porta negli assi di Blender (1 unita' = 1 mm).
import bpy, numpy as np, os, sys, math, time
from scipy.ndimage import gaussian_filter as G, map_coordinates
from scipy.spatial import cKDTree
from mathutils import Vector
QUI=os.path.dirname(os.path.abspath(__file__)); T0=time.time()
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def B(p): p=np.asarray(p,float); return np.stack([p[...,0],-p[...,2],p[...,1]],-1)
_g=np.random.default_rng(3).standard_normal((64,64,64)).astype('f4'); _g=G(_g,.8,mode='wrap'); _g/=_g.std()
def N3(p,s,off=0): return map_coordinates(_g,((np.asarray(p,'f4')/s+off*7.3)%64).T,order=1,mode='grid-wrap')
def F3(p,s,off=0): return (N3(p,s,off)+.5*N3(p,s/2,off+1)+.25*N3(p,s/4,off+2))/1.15
def norm(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def scena():
    global S
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.render.threads_mode='FIXED'; S.render.threads=int(os.environ.get('TH','4')); return S
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name,co,F,attrs={},m=None,uv=None,liscio=True):
    """co (n,3) mm; F (m,k) indici (k=3 o 4, -1 = assente); attrs per vertice; uv per angolo (m,k,2)"""
    F=np.asarray(F,'i4'); me=bpy.data.meshes.new(name); co=B(co).astype('f4'); ok=F>=0; n=len(F); tot=ok.sum(1); st=np.r_[0,np.cumsum(tot)[:-1]].astype('i4')
    me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(int(tot.sum())); me.loops.foreach_set('vertex_index',F[ok]); me.polygons.add(n); me.polygons.foreach_set('loop_start',st)
    if uv is not None: l=me.uv_layers.new(name='uv'); l.data.foreach_set('uv',np.asarray(uv,'f4')[ok].ravel())
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.full(n,liscio))
    for a,v in attrs.items():
        v=np.asarray(v)
        if v.ndim==2: x=me.attributes.new(a,'FLOAT_COLOR','POINT'); x.data.foreach_set('color',np.c_[np.clip(v,0,None),np.ones(len(v))].astype('f4').ravel())
        else: x=me.attributes.new(a,'FLOAT','POINT'); x.data.foreach_set('value',v.astype('f4'))
    o=link(bpy.data.objects.new(name,me))
    if m: me.materials.append(m)
    return o
def suddividi(co,F,liv,uv=None):
    """Catmull-Clark: ritorna vertici, quad, normali, uv per angolo"""
    o=mesh('tmp',co,F,uv=uv); s=o.modifiers.new('s','SUBSURF'); s.levels=liv; s.boundary_smooth='PRESERVE_CORNERS'; s.uv_smooth='PRESERVE_BOUNDARIES' if uv is not None else s.uv_smooth
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n=len(ev.vertices); c=np.empty(n*3,'f4'); ev.vertices.foreach_get('co',c); c=c.reshape(-1,3)
    f=np.empty(len(ev.loops),'i4'); ev.loops.foreach_get('vertex_index',f); nn=np.empty(n*3,'f4'); ev.vertex_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); u=None
    if uv is not None: u=np.empty(len(ev.loops)*2,'f4'); ev.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,4,2)
    bpy.data.objects.remove(o); t=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],-1).astype(float); return t(c),f.reshape(-1,4),t(nn),u
def curve(name,P,R,mt=None,n=None,attrs={}):
    """P (n,k,3) e R (n,k), oppure liste concatenate con n=conteggi"""
    P=np.asarray(P); R=np.asarray(R); cnt=[P.shape[1]]*P.shape[0] if n is None else list(map(int,n)); hc=bpy.data.hair_curves.new(name); hc.add_curves(cnt); hc.attributes['position'].data.foreach_set('vector',B(P.reshape(-1,3)).astype('f4').ravel())
    a=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',R.astype('f4').ravel())
    for k,v in list(attrs.items()):
        if np.ndim(v)==3: x=hc.attributes.new(k,'FLOAT_VECTOR','POINT'); x.data.foreach_set('vector',np.asarray(v,'f4').ravel()); attrs={q:z for q,z in attrs.items() if q!=k}
    for k,v in attrs.items(): v=np.asarray(v,'f4').ravel(); x=hc.attributes.new(k,'FLOAT','CURVE' if len(v)==len(cnt) else 'POINT'); x.data.foreach_set('value',v)
    if mt: hc.materials.append(mt)
    return link(bpy.data.objects.new(name,hc))
def mat(name,**kw):
    """Principled: valore, 'attributo' (stringa) o socket"""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],o.inputs[0])
    for k,v in kw.items():
        k=k.replace('_',' ')
        if isinstance(v,str): a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name=v; nt.links.new(a.outputs['Color' if v.startswith('c') else 'Fac'],b.inputs[k])
        else: b.inputs[k].default_value=v if not (isinstance(v,tuple) and len(v)==3 and 'Color' in k) else (*v,1)
    return m
def nodi(m):
    nt=m.node_tree; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED']; return nt,(b[0] if b else None),nt.nodes.new,nt.links.new
def ma(nt,op,*a):
    n=nt.nodes.new('ShaderNodeMath'); n.operation=op
    for i,v in enumerate(a):
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: nt.links.new(v,n.inputs[i])
    return n.outputs[0]
def area(name,loc,to,sx,sy,W_,c=(1,1,1)):
    loc,to=Vector(B(loc)),Vector(B(to)); l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=W_; l.color=c; o=link(bpy.data.objects.new(name,l)); o.location=loc; o.rotation_euler=(to-loc).to_track_quat('-Z','Y').to_euler(); return o
def camera(pos,guarda,alt_mm,res,sensore=36.,fstop=None,fuoco=None,rollio=0.):
    """inquadra un'altezza di alt_mm alla distanza del punto guardato"""
    S=bpy.context.scene; c=bpy.data.cameras.new('cam'); o=link(bpy.data.objects.new('CAM',c)); S.camera=o; pos=np.array(pos,float); d=np.linalg.norm(np.array(guarda)-pos); c.sensor_fit='VERTICAL'; c.sensor_height=sensore; c.lens=sensore*d/alt_mm; c.clip_start=10; c.clip_end=1e6
    q=(Vector(B(guarda))-Vector(B(pos))).to_track_quat('-Z','Y'); o.location=Vector(B(pos)); o.rotation_euler=q.to_euler()
    if rollio: from mathutils import Quaternion; o.rotation_euler=(q@Quaternion((0,0,1),math.radians(rollio))).to_euler()
    if fstop: c.dof.use_dof=True; c.dof.focus_distance=float(np.linalg.norm(np.array(fuoco if fuoco is not None else guarda)-pos)); c.dof.aperture_fstop=fstop/1000.
    S.render.resolution_x,S.render.resolution_y=res; return o
def mondo(col=(.05,.055,.065),forza=1.):
    S=bpy.context.scene; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=forza; return w
def rende(out,spp,exp=0.,look='AgX - Medium High Contrast',denoise=True,bordo=None,soglia=.015):
    S=bpy.context.scene; c=S.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=soglia; c.use_denoising=denoise; c.max_bounces=10; c.diffuse_bounces=4; c.transmission_bounces=8; c.transparent_max_bounces=24; c.sample_clamp_indirect=6; c.caustics_refractive=False; c.caustics_reflective=False
    S.view_settings.view_transform='AgX'; S.view_settings.look=look; S.view_settings.exposure=exp; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_depth='16' if out.endswith('.png') else '32'
    if bordo: S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bordo
    S.render.filepath=out; t=time.time(); bpy.ops.render.render(write_still=True); print('fatto',out,'render',round(time.time()-t,1),'tot',round(time.time()-T0,1),flush=True)
