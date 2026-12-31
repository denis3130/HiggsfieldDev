"""Modelli scaricati (CC BY / CC0): si caricano, si scelgono i pezzi, si mettono in metri, si alleggeriscono e si ricuociono nell'atlante di casa."""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
import comune as c, superfici

BASE = '/opt/asset/arredi_medici'


def carica(file, solo=None, via=None):
    """Importa un .glb e ritorna {nome: oggetto} con le trasformazioni gia' applicate e senza gerarchia. `solo`/`via`: funzione sul nome."""
    prima = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{BASE}/{file}'); nuovi = [o for o in bpy.data.objects if o not in prima]; bpy.context.view_layer.update(); R = {}
    M = {o: o.matrix_world.copy() for o in nuovi}
    for o in nuovi:
        if o.type != 'MESH' or (solo and not solo(o.name)) or (via and via(o.name)): continue
        o.data = o.data.copy(); m = M[o]; o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(m); o.data.update(); R[o.name] = o
        for mod in list(o.modifiers): o.modifiers.remove(mod)
        if m.determinant() < 0: o.data.flip_normals()
    for o in nuovi:
        if o.name not in R or R[o.name] is not o: bpy.data.objects.remove(o)
    return R


def limiti(obs):
    P = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in obs]); return P.min(0), P.max(0)


def metti(obs, scala=1.0, giro=0.0, centro=True, prima=None):
    """Scala, gira attorno a Z e appoggia a terra col centro della base nell'origine."""
    obs = list(obs); A = Matrix.Rotation(math.radians(giro), 4, 'Z') @ (prima or Matrix.Identity(4)) @ Matrix.Diagonal((scala,) * 3 + (1,)); [o.data.transform(A) for o in obs]; lo, hi = limiti(obs); d = Vector((-(lo[0] + hi[0]) / 2 if centro else 0, -(lo[1] + hi[1]) / 2 if centro else 0, -lo[2])); [(o.data.transform(Matrix.Translation(d)), o.data.update()) for o in obs]; return obs


def _immagine(nodo, ingresso):
    """Segue i collegamenti dal Principled fino all'immagine."""
    s = nodo.inputs.get(ingresso); visti = set(); coda = [l.from_node for l in s.links] if s else []
    while coda:
        n = coda.pop(0)
        if n in visti: continue
        visti.add(n)
        if n.type == 'TEX_IMAGE' and n.image: return n.image
        coda += [l.from_node for i in n.inputs for l in i.links]
    return None


def mappe(m):
    """Texture (o colori fissi) di un materiale importato: dict(c, orm, n, e) in matrici 0..1."""
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None); R = {}
    if not b: return R
    for k, i in (('c', 'Base Color'), ('orm', 'Roughness'), ('n', 'Normal'), ('e', 'Emission Color')):
        im = _immagine(b, i)
        if im and im.size[0]: a = np.empty(im.size[0] * im.size[1] * im.channels, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], im.channels)[::-1]; R[k] = a[..., :3] if a.shape[2] >= 3 else np.repeat(a[..., :1], 3, 2)
    s = lambda x: tuple(12.92 * v if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055 for v in x[:3]); R['colore'] = s(b.inputs['Base Color'].default_value); R['ruvido'] = b.inputs['Roughness'].default_value; R['metallo'] = b.inputs['Metallic'].default_value; return R


def originali(ob, voci='', nomi=None):
    """Tiene le UV e le texture del modello: ogni materiale diventa la superficie «tex:<nome>». Il livello «metri» legge le foto, «UVMap» serve a disporre le isole (tutte in scala vera)."""
    me = ob.data; L = me.uv_layers.active or me.uv_layers[0]; L.name = 'UVMap'
    for u in [x.name for x in me.uv_layers if x.name != 'UVMap']: me.uv_layers.remove(me.uv_layers[u])
    me.uv_layers.active = me.uv_layers['UVMap']; me.uv_layers.new(name='metri', do_init=True)
    for i, m in enumerate(list(me.materials)):
        k = m.name
        if k.startswith('tex:'): continue
        if k not in superfici.FOTO_MODELLO: superfici.FOTO_MODELLO[k] = mappe(m)
        me.materials[i] = c.materiale(f"tex:{k}|{(nomi or {}).get(k, voci)}".rstrip('|'))
    isole_vere(ob); return ob


def isole_vere(ob):
    """Porta tutte le isole di «UVMap» alla scala vera (1 = un metro)."""
    me = ob.data; me.uv_layers.active = me.uv_layers['UVMap']; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.reveal(); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); t = np.array([list(x.loops) for x in me.loop_triangles]); v = np.array([list(x.vertices) for x in me.loop_triangles]); co = np.array([x.co for x in me.vertices]); P, Q = co[v], uv[t]
    a3 = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1).sum(); q1, q2 = Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]; a2 = np.abs(q1[:, 0] * q2[:, 1] - q1[:, 1] * q2[:, 0]).sum(); me.uv_layers['UVMap'].data.foreach_set('uv', (uv * math.sqrt(a3 / max(a2, 1e-12))).ravel())


def vesti(ob, superficie, modo='smart', angolo=60):
    """UV nuove in metri e superfici nostre. `superficie`: nome solo, oppure {materiale: superficie} (con '*' per gli altri)."""
    me = ob.data
    for i, m in enumerate(list(me.materials)): me.materials[i] = c.materiale(superficie if isinstance(superficie, str) else superficie.get(m.name if m else '*', superficie.get('*')))
    if not len(me.materials): me.materials.append(c.materiale(superficie if isinstance(superficie, str) else superficie['*']))
    for u in list(me.uv_layers): me.uv_layers.remove(u)
    me.uv_layers.new(name='UVMap')
    if modo == 'scatola': bm = bmesh.new(); bm.from_mesh(me); c.uv_scatola(bm, 1.0); bm.to_mesh(me); bm.free()
    else:
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.reveal(); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angolo), island_margin=0, area_weight=.2, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); isole_vere(ob)
    return ob


def snellisci(ob, tri, piani=0.0, salda=1e-5):
    """Porta la mesh a circa `tri` triangoli. `piani`: prima fonde le facce complanari entro tanti gradi (modelli da CAD)."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=salda); bm.to_mesh(ob.data); bm.free(); dg = lambda: bpy.context.evaluated_depsgraph_get()
    if piani:
        m = ob.modifiers.new('piani', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(piani); m.delimit = {'MATERIAL', 'UV'}; me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg())); ob.modifiers.clear(); ob.data = me
    n = c.conta(ob)
    if n > tri: m = ob.modifiers.new('meno', 'DECIMATE'); m.ratio = tri / n; m.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg())); ob.modifiers.clear(); ob.data = me
    return ob


def pulito(ob):
    """Toglie normali forzate e spigoli segnati dal file di partenza."""
    me = ob.data; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for a in ('sharp_edge', 'sharp_face'):
        if a in me.attributes: me.attributes.remove(me.attributes[a])
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); return ob


def snellisci_uv(ob, tri, peso_uv=1.0, peso_n=.15):
    """Come `snellisci`, ma tenendo ferme le cuciture delle UV (meshoptimizer): serve quando la mesh legge ancora le texture del modello di partenza."""
    import ctypes as ct, meshoptimizer as mo
    g, z = mo.simplifier.lib.meshopt_simplifyWithAttributes, ct.c_size_t; pi, pf = ct.POINTER(ct.c_uint), ct.POINTER(ct.c_float); g.argtypes = [pi, pi, z, pf, z, z, pf, z, pf, z, ct.POINTER(ct.c_ubyte), z, ct.c_float, ct.c_uint, pf]; g.restype = z
    me = ob.data; me.calc_loop_triangles(); T = np.array([list(t.loops) for t in me.loop_triangles], np.int32); mat = np.array([t.material_index for t in me.loop_triangles]); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); P = np.array([v.co for v in me.vertices], np.float32)[lv]; vn = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', vn); N = vn.reshape(-1, 3)[lv]; strati = [u.name for u in me.uv_layers]; U = []
    for u in strati: a = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[u].data.foreach_get('uv', a); U.append(a.reshape(-1, 2))
    ml = np.zeros(len(me.loops), np.float32); ml[T.ravel()] = np.repeat(mat, 3); K = np.concatenate([np.round(P, 5), *[np.round(u, 5) for u in U], ml[:, None]], 1); _, primo, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); ix = inv[T].astype(np.uint32); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])].ravel(); Pu = np.ascontiguousarray(P[primo]); est = float(np.ptp(Pu, axis=0).max()); Uv = U[strati.index('UVMap')][primo]; A = np.ascontiguousarray(np.concatenate([Uv, N[primo]], 1).astype(np.float32)); w = np.array([peso_uv / est] * 2 + [peso_n] * 3, np.float32); fuori = np.empty_like(ix)
    n = mo.simplify_with_attributes(fuori, ix, Pu, A, w, target_index_count=tri * 3, target_error=1.0); F = fuori[:n].reshape(-1, 3); usati = np.unique(F); q, iv = np.unique(np.round(Pu[usati], 5), axis=0, return_inverse=True); iv = iv.ravel(); a = np.zeros(len(Pu), np.int64); a[usati] = iv; FF = a[F]; ok = (FF[:, 0] != FF[:, 1]) & (FF[:, 1] != FF[:, 2]) & (FF[:, 0] != FF[:, 2]); _, un = np.unique(np.sort(FF, 1), axis=0, return_index=True); k = np.zeros(len(FF), bool); k[un] = True; ok &= k; F, FF = F[ok], FF[ok]
    nu = bpy.data.meshes.new(ob.name); nu.from_pydata(q.tolist(), [], FF.tolist()); cor = primo[F.ravel()]; [nu.materials.append(m) for m in me.materials]
    for s, u in zip(strati, U): nu.uv_layers.new(name=s).data.foreach_set('uv', u[cor].ravel())
    nu.polygons.foreach_set('material_index', ml[primo[F[:, 0]]].astype(np.int32)); nu.polygons.foreach_set('use_smooth', np.ones(len(FF), bool)); nu.uv_layers.active = nu.uv_layers['UVMap']; nu.update(); ob.data = nu; return ob
