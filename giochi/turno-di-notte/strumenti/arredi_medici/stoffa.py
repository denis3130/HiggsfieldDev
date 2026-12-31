"""Stoffe vere: griglie di tessuto simulate in Blender, poi alleggerite. Le UV sono quelle del telo steso, in metri."""
import math, os, re, time
import bmesh, bpy
import numpy as np
from mathutils import Vector
import comune as c


def telo(w, h, passo=.02, pos=(0, 0, 0), mat='tela:#e9eae6', nome='telo', piega=None, k=1.0):
    """Griglia piana w × h (x, y) centrata in `pos`; `piega(x, y) -> (x, y, z)` la mette nella posizione di partenza."""
    nx, ny = max(2, round(w / passo)), max(2, round(h / passo)); X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-h / 2, h / 2, ny + 1)); V = np.stack([X.ravel(), Y.ravel()], 1)
    co = [Vector(piega(x, y) if piega else (x, y, 0)) + Vector(pos) for x, y in V]; F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    me = bpy.data.meshes.new(nome); me.from_pydata(co, [], F); uv = me.uv_layers.new(name='UVMap'); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); uv.data.foreach_set('uv', ((V[lv] + 1000) * k).astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update()
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); me.materials.append(c.materiale(mat)); return o


def gruppo(ob, nome, peso):
    """Gruppo di vertici dai pesi `peso(co) -> 0..1` (posizione di partenza)."""
    g = ob.vertex_groups.new(name=nome)
    for v in ob.data.vertices:
        w = peso(v.co)
        if w > 0: g.add([v.index], min(1, w), 'REPLACE')
    return g


def ostacolo(ob, spessore=.004, attrito=12, smorza=.4):
    ob.modifiers.new('ostacolo', 'COLLISION'); s = ob.collision; s.thickness_outer = spessore; s.thickness_inner = .02; s.cloth_friction = attrito; s.damping = smorza; s.use_culling = False; return ob


def simula(teli, fotogrammi=90, muovi=None, avviso=True):
    """Fa passare il tempo un fotogramma per volta. `muovi(f)`: per spostare ostacoli mentre la stoffa cade."""
    S = bpy.context.scene; S.frame_start, S.frame_end = 1, fotogrammi; t = time.time()
    for o in teli:
        for m in o.modifiers:
            if m.type == 'CLOTH': m.point_cache.frame_start, m.point_cache.frame_end = 1, fotogrammi
    for f in range(1, fotogrammi + 1):
        if muovi: muovi(f)
        S.frame_set(f)
    if avviso: print(f'stoffa: {fotogrammi} fotogrammi in {time.time() - t:.0f} s', flush=True)


def stoffa(ob, massa=.25, tensione=20, flessione=.4, taglio=8, qualita=7, aria=1.2, distanza=.005, se=True, distanza_se=.005, fermi=None, pressione=0, restringi=0.0, attrito=6, smorza=6):
    m = ob.modifiers.new('stoffa', 'CLOTH'); s = m.settings; s.quality = qualita; s.mass = massa; s.air_damping = aria; s.tension_stiffness = s.compression_stiffness = tensione; s.shear_stiffness = taglio; s.bending_stiffness = flessione; s.bending_model = 'ANGULAR'
    s.tension_damping = s.compression_damping = s.shear_damping = smorza; s.bending_damping = .5; s.shrink_min = restringi
    if fermi: s.vertex_group_mass = fermi
    if pressione: s.use_pressure = True; s.uniform_pressure_force = pressione
    k = m.collision_settings; k.use_collision = True; k.distance_min = distanza; k.collision_quality = 3; k.friction = attrito; k.use_self_collision = se; k.self_distance_min = distanza_se; k.self_friction = 4; return m


def ferma(ob, liscia=1):
    """La forma simulata diventa una mesh vera (con una suddivisione per ammorbidirla): questa e' la versione «alta»."""
    if liscia: q = ob.modifiers.new('liscia', 'SUBSURF'); q.levels = q.render_levels = liscia; q.uv_smooth = 'NONE'
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); o = bpy.data.objects.new(ob.name + '_alta', me); o.matrix_world = ob.matrix_world.copy(); bpy.context.scene.collection.objects.link(o)
    me.transform(o.matrix_world); o.matrix_world.identity(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); q = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3)
    if not np.isfinite(q).all() or np.ptp(q, axis=0).max() > 4: raise RuntimeError(f'stoffa scappata: {ob.name} {np.ptp(q, axis=0)}')
    return o


def alleggerisci(alta, tri, nome=None, liscia_uv=False):
    """Copia con circa `tri` triangoli."""
    o = bpy.data.objects.new(nome or alta.name.replace('_alta', ''), alta.data.copy()); bpy.context.scene.collection.objects.link(o); n = c.conta(o)
    if tri < n:
        m = o.modifiers.new('meno', 'DECIMATE'); m.ratio = tri / n; m.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
    o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); return o


def orlo(ob, spessore=.005, dentro=None):
    """Da' spessore al bordo del telo: una striscia rivolta all'indietro lungo tutto il contorno."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update(); bordo = [e for e in bm.edges if e.is_boundary]; L = bm.loops.layers.uv.active; r = bmesh.ops.extrude_edge_only(bm, edges=bordo); nuovi = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; vecchi = {v: next(e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in nuovi) for v in nuovi}
    for v in nuovi: v.co = v.co - vecchi[v].normal * spessore
    for e in bordo: e.smooth = False  # se no le normali del telo si piegano verso la striscia
    for f in (g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)): f.smooth = True
    for f in (g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)):
        uv = {}
        for l in f.loops:
            if l.vert not in nuovi: uv[l.vert] = next(x[L].uv.copy() for x in l.vert.link_loops if x.face is not f and x.face not in r['geom'])
        for l in f.loops:
            if l.vert in uv: l[L].uv = uv[l.vert]
        m = sum(uv.values(), Vector((0, 0))) / len(uv); a, b = list(uv.values())[:2] if len(uv) > 1 else (m, m + Vector((1, 0))); d = (b - a).normalized(); n = Vector((-d.y, d.x))
        for l in f.loops:
            if l.vert in nuovi: l[L].uv = uv[vecchi[l.vert]] + n * spessore
    bm.to_mesh(ob.data); bm.free(); ob.data.update(); return ob


def federa(w, h, passo=.02, alto=.012, mat='tela:#e9eae6', nome='cuscino'):
    """Cuscino: due rettangoli cuciti sul bordo, da gonfiare con la pressione. UV: davanti e dietro in due isole."""
    nx, ny = round(w / passo), round(h / passo); V, F, U = [], [], []; I = {}
    for lato in (1, -1):
        for j in range(ny + 1):
            for i in range(nx + 1):
                b = i in (0, nx) or j in (0, ny)
                if b and lato < 0: I[lato, i, j] = I[1, i, j]; continue
                x, y = (i / nx - .5) * w, (j / ny - .5) * h; t = min(1, min(i, nx - i, j, ny - j) / 4); I[lato, i, j] = len(V); V.append((x, y, lato * alto * t))
        for j in range(ny):
            for i in range(nx):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; q = q if lato > 0 else q[::-1]; F.append([I[lato, a, b] for a, b in q]); U += [((a / nx * w) * lato + (0 if lato > 0 else 9), b / ny * h) for a, b in q]
    me = bpy.data.meshes.new(nome); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(U, np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(); o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); me.materials.append(c.materiale(mat)); return o


def conserva(nome, fai):
    """Tiene su disco il risultato di una simulazione (gruppi di oggetti), per non rifarla ogni volta. Per rifarla: cancellare il file."""
    f = f'/opt/lab/arredi_medici/stoffe/{nome}.blend'; os.makedirs(os.path.dirname(f), exist_ok=True)
    if not os.path.exists(f):
        G = fai()
        for i, g in enumerate(G):
            for j, o in enumerate(g): o['posto'] = [i, j]
        bpy.data.libraries.write(f, {o for g in G for o in g}); return G
    with bpy.data.libraries.load(f) as (da, a): a.objects = da.objects; veri = list(da.materials)
    G = {}; senza = lambda n: re.sub(r'\.\d+$', '', n)  # se il nome c'e' gia', Blender ne cambia il numero in fondo («sporco=.8» diventa «sporco=.001»)
    for o in a.objects:
        bpy.context.scene.collection.objects.link(o); nomi = [m.name if m.name in veri else next(x for x in veri if senza(m.name) in (x, senza(x))) for m in o.data.materials]
        for i, n in enumerate(nomi): o.data.materials[i] = c.materiale(n)
        i, j = o['posto']; G.setdefault(i, {})[j] = o
    return [[g[j] for j in sorted(g)] for _, g in sorted(G.items())]


def ritaglia(ob, tieni, nome):
    """Copia con le sole facce per cui `tieni(u, v)` e' vero (UV del centro, metri)."""
    bm = bmesh.new(); bm.from_mesh(ob.data); L = bm.loops.layers.uv.active; via = [f for f in bm.faces if not tieni(*(sum((l[L].uv for l in f.loops), Vector((0, 0))) / len(f.loops)))]; bmesh.ops.delete(bm, geom=via, context='FACES'); me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for m in ob.data.materials: me.materials.append(m)
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o


def scosta(ob, d):
    """Sposta tutti i vertici di `d` metri lungo la normale."""
    n = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertex_normals.foreach_get('vector', n); a = np.empty_like(n); ob.data.vertices.foreach_get('co', a); ob.data.vertices.foreach_set('co', a + n * d); ob.data.update(); return ob
