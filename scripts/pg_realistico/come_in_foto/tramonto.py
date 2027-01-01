# Luce da tramonto in un campo dorato, nella scena in millimetri. ang = giro della camera attorno al personaggio (gradi, + = verso la sua sinistra): tutta la luce gira con la camera.
from base import *
DL=os.environ.get('LUCI','luci/'); FU=os.environ.get('LUCI_FUSE','luci/fuse/')
PRESET={
 'campo_dorato':dict(hdr=DL+'polyhaven-hdris-fields-and-countryside/plains_sunset/plains_sunset_2k.hdr',foto=FU+'plains_sunset_8k_fuso.exr',az=-37.0,A=105,forza=0.62,pannello=dict(W=9,T=4300),sole=dict(az=120,el=12,E=5.5,ang=2.0,T=4500),wb=6200,esp=0.10),
 'colline':dict(hdr=DL+'polyhaven-hdris-mountains-and-hills/rolling_hills/rolling_hills_2k.hdr',foto=FU+'rolling_hills_8k_fuso.exr',az=-36.0,A=75,forza=0.90,pannello=dict(W=20,T=4000),sole=None,wb=6600,esp=0.10),
 'parco':dict(hdr=DL+'polyhaven-hdris-fields-and-countryside/golf_course_sunrise/golf_course_sunrise_2k.hdr',foto=FU+'golf_course_sunrise_8k_fuso.exr',az=-31.2,A=120,forza=0.70,pannello=dict(W=10,T=4200),sole=dict(az=125,el=12,E=5,ang=2.0,T=3400),wb=6000,esp=0.10),
}
def corpo_nero(T):
    x=(-0.2661239e9/T**3-0.2343589e6/T**2+0.8776956e3/T+0.179910) if T<4000 else (-3.0258469e9/T**3+2.1070379e6/T**2+0.2226347e3/T+0.240390)
    y=(-0.9549476*x**3-1.37418593*x**2+2.09137015*x-0.16748867) if T<4000 else (3.0817580*x**3-5.87338670*x**2+3.75112997*x-0.37001483)
    X,Z=x/y,(1-x-y)/y; c=[max(0,3.2404542*X-1.5371385-.4985314*Z),max(0,-.9692660*X+1.8760108+.0415560*Z),max(0,.0556434*X-.2040259+1.0572252*Z)]; m=max(c); return [k/m for k in c]
def giraz(v,a): a=math.radians(a); c,s=math.cos(a),math.sin(a); v=np.asarray(v,float); return np.array([c*v[0]-s*v[1],s*v[0]+c*v[1],v[2]])
def cielo(p,ang=0.,foto=True):
    S=bpy.context.scene; R=math.radians(p['az']-p['A']-ang); w=bpy.data.worlds.new('tramonto'); S.world=w; w.use_nodes=True; nt=w.node_tree; nt.nodes.clear(); n=nt.nodes.new; k=nt.links.new
    tc=n('ShaderNodeTexCoord'); mp=n('ShaderNodeMapping'); mp.vector_type='POINT'; mp.inputs['Rotation'].default_value=(0,0,R); k(tc.outputs['Generated'],mp.inputs['Vector']); ou=n('ShaderNodeOutputWorld')
    def fondo(f,interp): e=n('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(f,check_existing=True); e.interpolation=interp; b=n('ShaderNodeBackground'); b.inputs['Strength'].default_value=p['forza']; k(mp.outputs['Vector'],e.inputs['Vector']); k(e.outputs['Color'],b.inputs['Color']); return b
    luce=fondo(p['hdr'],'Linear')
    if foto: vista=fondo(p['foto'],'Cubic'); lp=n('ShaderNodeLightPath'); mx=n('ShaderNodeMixShader'); k(lp.outputs['Is Camera Ray'],mx.inputs['Fac']); k(luce.outputs[0],mx.inputs[1]); k(vista.outputs[0],mx.inputs[2]); k(mx.outputs[0],ou.inputs['Surface'])
    else: k(luce.outputs[0],ou.inputs['Surface'])
    w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=2048
def tramonto(preset='campo_dorato',ang=0.,occhi=(0,36,95),scala=1.,foto=True,chiave=1.,contro=1.,lato=-1.,dove=(1.0,-1.41,.43)):
    """occhi in mm (assi del personaggio). scala 1 ritratto, 1.6 figura intera. lato -1: pannello da sinistra di chi guarda"""
    p=PRESET[preset]; cielo(p,ang,foto); c=B(np.array(occhi,float)); L=bpy.data.lights
    a=L.new('pannello','AREA'); a.shape='DISK'; a.size=1500*scala; a.energy=p['pannello']['W']*1e6*scala**2*chiave; a.color=corpo_nero(p['pannello']['T']); o=link(bpy.data.objects.new('pannello',a)); o.location=Vector(c+giraz(np.array([dove[0]*lato,dove[1],dove[2]])*1000*scala,ang)); o.rotation_euler=(Vector(c)-o.location).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
    if p['sole']:
        q=p['sole']; a=L.new('controluce','SUN'); a.energy=q['E']*contro; a.angle=math.radians(q['ang']); a.color=corpo_nero(q['T']); o=link(bpy.data.objects.new('controluce',a)); e,r=math.radians(q['el']),math.radians(q['az']+ang); o.rotation_euler=Vector((math.cos(e)*math.cos(r),math.cos(e)*math.sin(r),math.sin(e))).to_track_quat('Z','Y').to_euler()
    return p
