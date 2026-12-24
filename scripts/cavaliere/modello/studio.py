# studio.py: anteprime in Blender (Cycles, processore). Spazio Blender: metri, z in su, il personaggio guarda -y, la sua sinistra è +x.
# import studio as ST; ST.nuova(); ob = ST.oggetto('nome', V, F, mat='acciaio'); ST.scatti('prove/x.png', [dict(az=30, el=5, centro=(0,0,1.3), alto=.9)])
import os, sys, math, time, fcntl, contextlib
import numpy as np
import bpy
from mathutils import Vector, Matrix
CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

@contextlib.contextmanager
def turno(posti=3):
    """al massimo `posti` lavori pesanti insieme su tutta la macchina (4 processori)"""
    ap = [open(f'/tmp/.cav_turno_{i}', 'w') for i in range(posti)]; preso = None
    while preso is None:
        for f in ap:
            try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); preso = f; break
            except OSError: pass
        else: time.sleep(.25)
    try: yield
    finally:
        fcntl.flock(preso, fcntl.LOCK_UN); [f.close() for f in ap]

MATERIALI = {  # nome: colore lineare, metallo, rugosità
    'acciaio': ((.33, .335, .34), 1, .34), 'acciaio_scuro': ((.105, .11, .12), 1, .42), 'ottone': ((.50, .33, .13), 1, .38), 'cuoio': ((.055, .032, .020), 0, .55), 'cuoio_chiaro': ((.14, .078, .043), 0, .6),
    'lana': ((.085, .012, .014), 0, .92), 'lana_scura': ((.022, .021, .024), 0, .93), 'lino': ((.20, .175, .135), 0, .9), 'cera': ((.62, .52, .36), 0, .42), 'maglia': ((.20, .20, .21), 1, .48), 'pelle': ((.42, .235, .165), 0, .48), 'creta': ((.42, .40, .38), 0, .7), 'nero': ((.012, .012, .013), 0, .8), 'corpo': ((.30, .22, .18), 0, .7), 'fuoco': ((1, .45, .1), 0, 1),
}
def nuova():
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ.get('FILI', 2))
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; return S

def materiale(nome):
    m = bpy.data.materials.get(nome)
    if m: return m
    m = bpy.data.materials.new(nome); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, me, r = MATERIALI.get(nome, MATERIALI['creta'])
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = r; m.diffuse_color = (*c, 1)
    if nome == 'cera': b.inputs['Subsurface Weight'].default_value = .5; b.inputs['Subsurface Radius'].default_value = (.012, .006, .003)
    if nome in ('lana', 'lana_scura', 'lino'): b.inputs['Sheen Weight'].default_value = .4
    if nome == 'fuoco': b.inputs['Emission Color'].default_value = (1, .42, .08, 1); b.inputs['Emission Strength'].default_value = 8
    return m

def oggetto(nome, V, F, mat='creta', uv=None, liscio=True, angolo=40, mats=None, slot=None):
    """V (n,3); F lista di facce (tri/quad misti o array); uv per angolo (somma dei lati, 2); mats+slot: più materiali, indice per faccia"""
    me = bpy.data.meshes.new(nome); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.validate(clean_customdata=False)
    for m in (mats or [mat]): me.materials.append(materiale(m) if isinstance(m, str) else m)
    if slot is not None: me.polygons.foreach_set('material_index', np.asarray(slot, np.int32))
    if uv is not None: l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    if liscio: me.shade_smooth(); 
    if liscio and angolo: me.set_sharp_from_angle(angle=math.radians(angolo))
    return ob

def _area(nome, pos, verso, w, h, W, col):
    l = bpy.data.lights.new(nome, 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = W; l.color = col; o = bpy.data.objects.new(nome, l); o.location = pos; o.rotation_euler = (Vector(verso) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def luci(centro=(0, 0, 1.2), scala=1.0, scuro=False):
    """studio: chiave calda davanti-sinistra, riempimento freddo, due controluce. scuro=True: notte, solo per vedere la sagoma e le fiamme"""
    c = Vector(centro); k = scala; e = .35 if scuro else 1
    _area('chiave', c + Vector((1.5, -2.0, 1.5)) * k, c, 1.3 * k, 1.3 * k, 120 * k * k * e, (1, .93, .84)); _area('riemp', c + Vector((-2.2, -1.5, .3)) * k, c, 1.6 * k, 1.8 * k, 45 * k * k * e, (.72, .82, 1))
    _area('contro_sx', c + Vector((1.7, 1.9, 1.3)) * k, c, .7 * k, 1.8 * k, 95 * k * k * e, (.65, .78, 1)); _area('contro_dx', c + Vector((-1.8, 1.7, 1.0)) * k, c, .6 * k, 1.6 * k, 75 * k * k * e, (1, .78, .55))
    w = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    # cielo a sfumatura: serve ai riflessi del metallo; la camera vede un fondo unito
    t = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(t.outputs['Generated'], s.inputs[0]); m = nt.nodes.new('ShaderNodeMapRange'); m.inputs['From Min'].default_value = -1; nt.links.new(s.outputs['Z'], m.inputs['Value']); nt.links.new(m.outputs[0], r.inputs[0])
    cr = r.color_ramp; cr.elements[0].color = (.02, .02, .022, 1); cr.elements[1].color = (.36, .42, .52, 1); x = cr.elements.new(.48); x.color = (.05, .05, .055, 1); x = cr.elements.new(.56); x.color = (.22, .25, .30, 1)
    fondo = nt.nodes.new('ShaderNodeBackground'); fondo.inputs[0].default_value = (.035, .038, .044, 1) if not scuro else (.004, .005, .007, 1); lp = nt.nodes.new('ShaderNodeLightPath'); mix = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .55 * e
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); nt.links.new(bg.outputs[0], mix.inputs[1]); nt.links.new(fondo.outputs[0], mix.inputs[2]); out = nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(mix.outputs[0], out.inputs[0])

def scatti(via, viste, w=520, h=680, campioni=16, colonne=None, luce=True, scuro=False, filtro=True):
    """viste: lista di dict(az gradi: 0 = davanti, 90 = la sua sinistra, 180 = dietro; el gradi; centro; alto = altezza inquadrata in metri; nome). Un foglio solo."""
    from PIL import Image, ImageDraw
    S = bpy.context.scene
    if luce and not any(o.type == 'LIGHT' for o in S.objects): luci(viste[0].get('centro', (0, 0, 1.2)), max(.35, min(1.6, viste[0].get('alto', 1.9) / 1.9 * 1.15)), scuro)
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100; S.cycles.samples = campioni; S.cycles.use_denoising = filtro; S.cycles.max_bounces = 5; S.cycles.use_adaptive_sampling = True; S.render.use_persistent_data = True
    cam = bpy.data.objects.get('cam')
    if not cam: cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam)
    S.camera = cam; cam.data.lens = 85; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.clip_start = .01; imm = []; os.makedirs(os.path.dirname(os.path.abspath(via)), exist_ok=True)
    with turno():
        for i, v in enumerate(viste):
            c = Vector(v.get('centro', (0, 0, .95))); a = math.radians(v.get('az', 30)); e = math.radians(v.get('el', 5)); d = v.get('alto', 2.0) / 24 * 85
            cam.location = c + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            p = f'{via}.{i}.png'; S.render.filepath = p; S.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True); im = Image.open(p).convert('RGB'); im.load(); os.remove(p)
            if v.get('nome'): ImageDraw.Draw(im).text((8, 6), v['nome'], fill=(230, 230, 230))
            imm.append(im)
    n = colonne or min(4, len(imm)); r = math.ceil(len(imm) / n); f = Image.new('RGB', (w * n, h * r), (12, 12, 14))
    for i, im in enumerate(imm): f.paste(im, (w * (i % n), h * (i // n)))
    f.save(via); return via

GIRO = [dict(az=0, nome='fronte'), dict(az=35, nome='tre quarti'), dict(az=90, nome='sua sinistra'), dict(az=180, nome='retro')]
