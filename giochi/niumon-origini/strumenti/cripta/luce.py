# La luce della cripta in Blender (Cycles): mette in scena tutte le stanze, accende candele e luna, fotografa o cuoce.
#   python luce.py foto <vista> [campioni]          -> S/f_<vista>.jpg
#   python luce.py cuoci <stanza> <lato> <campioni>  -> S/c_<stanza>.npz (carta della luce) + luce dei vertici, delle maschere e delle sonde
import sys, os, time, pickle, ctypes, math; import bpy, numpy as np
S = os.environ.get('CRIPTA_LAVORO', '/tmp/claude-0/s/894799763055/scratchpad/cripta'); STANZE = ['arrivo', 'maschere', 'scala', 'colonne', 'arena']; FILI = int(os.environ.get('FILI', 2))
def pulisci(rgb, w, h, albedo=None):   # Open Image Denoise, la libreria che sta gia' dentro bpy
    d = os.path.join(os.path.dirname(bpy.__file__), 'lib'); L = ctypes.CDLL(os.path.join(d, 'libOpenImageDenoise.so.2')); V, Z, I = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_int
    for f, r, a in (('oidnNewDevice', V, [I]), ('oidnSetDeviceInt', None, [V, ctypes.c_char_p, I]), ('oidnCommitDevice', None, [V]), ('oidnNewFilter', V, [V, ctypes.c_char_p]), ('oidnSetSharedFilterImage', None, [V, ctypes.c_char_p, V, I, Z, Z, Z, Z, Z]), ('oidnSetFilterBool', None, [V, ctypes.c_char_p, ctypes.c_bool]), ('oidnCommitFilter', None, [V]), ('oidnExecuteFilter', None, [V]), ('oidnGetDeviceError', I, [V, ctypes.POINTER(ctypes.c_char_p)])): g = getattr(L, f); g.restype = r; g.argtypes = a
    D = L.oidnNewDevice(1); L.oidnSetDeviceInt(D, b'numThreads', FILI); L.oidnCommitDevice(D); a = np.ascontiguousarray(rgb, np.float32); o = np.zeros_like(a); F = L.oidnNewFilter(D, b'RT'); L.oidnSetSharedFilterImage(F, b'color', a.ctypes.data, 3, w, h, 0, 0, 0); L.oidnSetSharedFilterImage(F, b'output', o.ctypes.data, 3, w, h, 0, 0, 0); L.oidnSetFilterBool(F, b'hdr', True); L.oidnCommitFilter(F); L.oidnExecuteFilter(F); m = ctypes.c_char_p(); e = L.oidnGetDeviceError(D, ctypes.byref(m)); e and print('OIDN', m.value); return o
Y2Z = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)   # il gioco ha y in su, Blender z: (x, y, z) -> (x, -z, y)
V3 = lambda p: np.asarray(p, float) @ Y2Z.T
def maglia(nome, P, T, uv=None, N=None, mat=None):
    m = bpy.data.meshes.new(nome); P = V3(P).astype(np.float32); T = np.asarray(T, np.int32); m.vertices.add(len(P)); m.vertices.foreach_set('co', P.ravel()); m.loops.add(T.size); m.loops.foreach_set('vertex_index', T.ravel()); m.polygons.add(len(T)); m.polygons.foreach_set('loop_start', np.arange(0, T.size, 3, dtype=np.int32)); 
    if uv is not None: l = m.uv_layers.new(name='luce'); l.data.foreach_set('uv', uv[T.ravel()].astype(np.float32).ravel())
    m.update(calc_edges=True); m.polygons.foreach_set('use_smooth', np.ones(len(T), bool))
    if N is not None: m.normals_split_custom_set_from_vertices(V3(N).tolist())
    o = bpy.data.objects.new(nome, m); bpy.context.scene.collection.objects.link(o); mat and m.materials.append(mat); return o
def materia(nome, col, ruvido=1., met=0., emette=None, forza=1.):
    m = bpy.data.materials.new(nome); m.use_nodes = True; n = m.node_tree.nodes; b = n.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = ruvido; b.inputs['Metallic'].default_value = met; b.inputs['Specular IOR Level'].default_value = .0 if ruvido >= 1 else .5
    if emette: b.inputs['Emission Color'].default_value = (*emette, 1); b.inputs['Emission Strength'].default_value = forza
    return m
def matrici(M): return np.stack([np.stack([m['d'], m['su'], m['n']], 1) * m['s'] for m in M]), np.stack([m['p'] for m in M])
def maschere(st, nome, mat, tutte=True):
    z = np.load(S + '/maglie_maschere.npz'); T_ = ['serena', 'vuota', 'riso', 'pianto', 'urlo', 'regina']; P, T, n = [], [], 0; A, B = matrici(st['maschere'])
    for m, a, b in zip(st['maschere'], A, B): k = T_[m['t']] + ('_alta_' if m['alta'] == 2 else '_bassa_'); p = z[k + 'P'] @ a.T + b; P.append(p); T.append(z[k + 'T'] + n); n += len(p)
    return maglia('maschere_' + nome, np.concatenate(P), np.concatenate(T), mat=mat)
def fuochi(st, acceso=1.):   # una luce ogni mucchietto di candele
    C = np.array(st['candele']); r = []
    if len(C):
        k = np.floor(C[:, [0, 1, 2]] / np.array([.55, .8, .55])).astype(int); _, i = np.unique(k, axis=0, return_inverse=True); i = i.ravel(); 
        for q in range(i.max() + 1): c = C[i == q]; r.append((c[:, 0].mean(), (c[:, 1] + c[:, 3]).max() + .07, c[:, 2].mean(), len(c)))
    return r, [(b[0], b[1] + .35, b[2], 26. * b[3]) for b in st['bracieri']]
FC, FF = (1., .58, .22), (.30, .52, 1.)
def lampada(nome, p, e, col, r=.035, tipo='POINT'): l = bpy.data.lights.new(nome, tipo); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(nome, l); o.location = V3(p); bpy.context.scene.collection.objects.link(o); return o
def area(nome, p, giu, dim, e, col, forma='DISK', dim2=None):
    l = bpy.data.lights.new(nome, 'AREA'); l.energy = e; l.color = col; l.shape = forma; l.size = dim; 
    if dim2: l.size_y = dim2
    o = bpy.data.objects.new(nome, l); o.location = V3(p); from mathutils import Vector; o.rotation_euler = Vector(V3(giu)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
LUNA = np.array([-.20, .88, .43]); LUNA /= np.linalg.norm(LUNA)   # da dove viene (uguale nel gioco)
def scena(quali=STANZE, caldo=True, freddo=True, anteprima=False, cand=2.1, solo=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = FILI; s.cycles.use_light_tree = True; s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 4; s.cycles.glossy_bounces = 3; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.cycles.use_adaptive_sampling = False; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0
    pietra, radici, ferro, porc = materia('pietra', (.60, .57, .53)), materia('radici', (.17, .13, .10)), materia('ferro', (.12, .10, .09)), materia('porcellana', (.80, .79, .77), .22 if anteprima else 1.); O = {}
    for n in quali:
        g = np.load(S + f'/g_{n}.npz'); st = pickle.load(open(S + f'/g_{n}.pkl', 'rb')); O[n] = dict(st=st, luce=maglia('l_' + n, g['aP'], g['aT'], g['aL'], g['aN'], pietra))
        if len(g['bT']): m = maglia('v_' + n, g['bP'], g['bT'], None, g['bN'], pietra); m.data.materials.append(radici); m.data.materials.append(ferro); f = g['bmat'][g['bT'][:, 0]]; m.data.polygons.foreach_set('material_index', np.where(f == 6, 1, np.where(f == 7, 2, 0)).astype(np.int32)); O[n]['vert'] = m
        if st['maschere']: O[n]['masc'] = maschere(st, n, porc)
        a, b = fuochi(st)
        if caldo: [lampada(f'c_{n}_{i}', q[:3], cand * q[3] ** .8, FC) for i, q in enumerate(a)]; [lampada(f'b_{n}_{i}', q[:3], cand * q[3], FC, .22) for i, q in enumerate(b)]
        if freddo:
            for i, f in enumerate(st['freddi']):
                p, r = f['p'], f['r']
                if f['tipo'] == 'buco': area(f'f_{n}_{i}', p, (0, -1, 0), 2 * r, 95 * f['f'] * max(r * r, .5), FF, 'RECTANGLE' if 'l' in f else 'DISK', 2 * f['l'] if 'l' in f else None)
                if f['tipo'] == 'tondo': area(f'f_{n}_{i}', p, (0, -1, 0), 2 * r, 230 * f['f'], FF)
                if f['tipo'] == 'luna':
                    area(f'f_{n}_{i}', (p[0], p[1] + .9, p[2]), (0, -1, 0), 2 * r * 1.05, 620, FF); t = (p[1] - .2 + 3) / LUNA[1]; q = np.array(p) - LUNA * t; area('pozza', (q[0], -2.75, q[2]), (0, 1, 0), 2 * r * .9, 330, (.42, .62, 1.))   # il rimbalzo della pozza di luna
                    if anteprima: l = lampada('luna', (0, 50, 0), 5.5, (.55, .72, 1.), 0, 'SUN'); from mathutils import Vector; l.data.angle = .012; l.rotation_euler = Vector(V3(-LUNA)).to_track_quat('-Z', 'Y').to_euler()
    if anteprima:
        fi = materia('fiamma', (0, 0, 0), 1, 0, (1., .55, .18), 60); cer = materia('cera', (.75, .62, .45), .5); P, T, Q, U = [], [], [], []; a = np.linspace(0, 2 * np.pi, 7)[:-1]
        for n in quali:
            for (x, y, z, h, r, sm) in O[n]['st']['candele']: b = len(P) * 12; P.append(np.r_[np.c_[x + np.cos(a) * r, np.full(6, y), z + np.sin(a) * r], np.c_[x + np.cos(a) * r, np.full(6, y + h), z + np.sin(a) * r]]); T += [q for i in range(6) for q in ([b + i, b + 6 + i, b + (i + 1) % 6], [b + (i + 1) % 6, b + 6 + i, b + 6 + (i + 1) % 6])] + [[b + 6, b + 6 + i, b + 7 + i] for i in range(1, 5)]; c = len(Q) * 6; Q.append(np.array([[x - .011, y + h + .045, z], [x + .011, y + h + .045, z], [x, y + h + .045, z - .011], [x, y + h + .045, z + .011], [x, y + h + .02, z], [x, y + h + .10, z]])); U += [[c + i, c + j, c + k] for i, j, k in ((0, 2, 5), (2, 1, 5), (1, 3, 5), (3, 0, 5), (0, 4, 2), (2, 4, 1), (1, 4, 3), (3, 4, 0))]
        if P: maglia('cera', np.concatenate(P), T, mat=cer); f = maglia('fiamme', np.concatenate(Q), U, mat=fi); f.visible_diffuse = False
        aq = materia('acqua', (.004, .008, .012), .03); 
        for nome, y, z0, z1 in (('a1', -.004, -7, 43), ('a2', -3.03, 51, 112)): m = maglia(nome, np.array([[-17, y, z0], [17, y, z0], [17, y, z1], [-17, y, z1]]), [[0, 2, 1], [0, 3, 2]], mat=aq); m.visible_shadow = False
    return s, O
VISTE = dict(arrivo=((.5, 1.75, -4.9), (.0, 1.5, 6), 54), corridoio=((.35, 1.6, 7.2), (0, 1.45, 20), 52), maschere=((-1.2, 1.7, 24.6), (.5, 2.9, 36), 58), maschere2=((5.5, 1.7, 30.5), (-6, 2.6, 34), 58), scala=((0.4, 1.8, 41.0), (0, -1.6, 54), 52), colonne=((-1.1, -1.35, 54.6), (.1, .2, 76), 54), navata=((-6.2, -1.4, 58), (3, -.6, 70), 54), porta=((-.6, -1.3, 66.5), (0, .7, 76), 54), arena=((-1.5, -1.25, 81.8), (.5, 2.2, 104), 60), trono=((1.6, -1.4, 93), (0, 1.3, 107), 52), arena2=((8, -1.3, 100), (-6, 2, 88), 60))
def foto(v, camp=24, w=768, h=432):
    from mathutils import Vector; pos, g, fov = VISTE[v]; zz = pos[2]; q = [n for n, a, b in (('arrivo', -9, 26), ('maschere', 14, 46), ('scala', 30, 62), ('colonne', 36, 84), ('arena', 66, 120)) if a <= zz <= b]; s, O = scena(q, anteprima=True); c = bpy.data.cameras.new('c'); c.angle = math.radians(fov) * 1.35; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = V3(pos); o.rotation_euler = Vector(V3(np.array(g, float) - np.array(pos))).to_track_quat('-Z', 'Y').to_euler(); s.camera = o; s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = camp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = 1.0; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = S + f'/f_{v}.jpg'; t = time.time(); bpy.ops.render.render(write_still=True); print(v, round(time.time() - t, 1), 's')
VICINE = dict(arrivo=['arrivo', 'maschere'], maschere=['arrivo', 'maschere', 'scala'], scala=['maschere', 'scala', 'colonne'], colonne=['scala', 'colonne', 'arena'], arena=['colonne', 'arena'])
DIR5 = np.array([[0, 0, 1.], [.8, 0, .6], [-.8, 0, .6], [0, .8, .6], [0, -.8, .6]])   # le cinque direzioni in cui ogni maschera guarda la luce
def sonde(st):   # davanti a ogni maschera cinque triangolini, uno per direzione
    M = st['maschere']; A = np.stack([np.stack([m['d'], m['su'], m['n']], 1) for m in M]); B = np.stack([m['p'] + m['n'] * (.10 + .34 * m['s']) for m in M]); P = []; 
    for d in DIR5: w = A @ d; u = np.cross(w, [.3, .8, .52]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(w, u); P.append(np.stack([B + (u * np.cos(q) + v * np.sin(q)) * .004 for q in (0, 2.094, 4.189)], 1))
    P = np.stack(P, 1).reshape(-1, 3); return P, np.arange(len(P)).reshape(-1, 3)
def cuoci(n, lato, camp, quale):
    t0 = time.time(); s, O = scena(VICINE[n], quale == 'caldo', quale == 'freddo'); s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 5; s.cycles.sample_clamp_indirect = 3; st = O[n]['st']; img = bpy.data.images.new('carta', lato, lato, float_buffer=True, is_data=True); s.render.bake.margin = 0; s.render.bake.use_pass_color = False; s.render.bake.use_pass_direct = True; s.render.bake.use_pass_indirect = True; R = {}
    def fai(o, bersaglio, campioni):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; s.cycles.samples = campioni; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT', 'DIRECT'} if o.name == 'sonde' else {'INDIRECT'}, target=bersaglio, margin=0, use_clear=True)   # la luce diretta la fa diretta.py, precisa e senza grana
    o = O[n]['luce']; mt = o.data.materials[0].copy(); o.data.materials[0] = mt; q = mt.node_tree.nodes.new('ShaderNodeTexImage'); q.image = img; mt.node_tree.nodes.active = q; fai(o, 'IMAGE_TEXTURES', camp); a = np.empty(lato * lato * 4, np.float32); img.pixels.foreach_get(a); R['carta'] = a.reshape(lato, lato, 4)[..., :3]; print(n, quale, 'carta', round(time.time() - t0), 's', flush=True)
    def vertici(o, campioni):
        m = o.data; c = m.color_attributes.new('luce', 'FLOAT_COLOR', 'CORNER'); m.color_attributes.active_color = c; fai(o, 'VERTEX_COLORS', campioni); v = np.empty(len(m.loops) * 4, np.float32); m.color_attributes['luce'].data.foreach_get('color', v); return v.reshape(-1, 4)[:, :3]
    if 'vert' in O[n]: R['vertici'] = vertici(O[n]['vert'], camp)
    if st['maschere']: P, T = sonde(st); m = maglia('sonde', P, T, mat=materia('bianco', (.8, .8, .8))); m.data.polygons.foreach_set('use_smooth', np.zeros(len(T), bool)); [setattr(m, 'visible_' + k, False) for k in ('diffuse', 'shadow', 'glossy', 'transmission')]; R['sonde'] = vertici(m, camp * 8).reshape(-1, 5, 3, 3).mean(2)
    np.savez_compressed(S + f'/c_{n}_{quale}.npz', **R); print(n, quale, 'tutto', round(time.time() - t0), 's', flush=True)
if __name__ == '__main__':
    if sys.argv[1] == 'foto': [foto(v, int(sys.argv[3]) if len(sys.argv) > 3 else 24) for v in sys.argv[2].split(',')]
    if sys.argv[1] == 'cuoci':
        for n in sys.argv[2].split(','): [cuoci(n, int(sys.argv[3]) if n != 'scala' else int(sys.argv[3]) // 2, int(sys.argv[4]), q) for q in (sys.argv[5].split(',') if len(sys.argv) > 5 else ['caldo', 'freddo'])]
