"""Rilegge un modello del gioco (.json «tdn1») dentro Blender, coi suoi materiali: serve per arredare l'ospedale e calcolare la luce.

    import importa; oggetti = importa.modello('assets/arredi/letto.json')      # un oggetto Blender per pezzo, origine a terra, davanti verso -Y
"""
import base64, json, os
import numpy as np


def _arr(s, t): return np.frombuffer(base64.b64decode(s), dtype=t)


def materiale(d, cartella, prefisso=''):
    import bpy
    nome = prefisso + d['nome']; m = bpy.data.materials.get(nome)
    if m: return m
    m = bpy.data.materials.new(nome); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    def img(f, dati):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(os.path.join(cartella, f)), check_existing=True); t.image.colorspace_settings.name = 'Non-Color' if dati else 'sRGB'; return t
    tinta = d.get('tinta') or [1, 1, 1]
    if d.get('colore'):
        t = img(d['colore'], False); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1
        a, c, u = [s for s in x.inputs if s.type == 'RGBA'][0], [s for s in x.inputs if s.type == 'RGBA'][1], [s for s in x.outputs if s.type == 'RGBA'][0]
        L.new(t.outputs['Color'], a); c.default_value = (*tinta, 1); L.new(u, b.inputs['Base Color'])
        if d.get('alfa', 'no') != 'no': L.new(t.outputs['Alpha'], b.inputs['Alpha'])
    else: b.inputs['Base Color'].default_value = (*tinta, 1)
    b.inputs['Roughness'].default_value = d.get('ruvido', 1); b.inputs['Metallic'].default_value = d.get('metallo', 0)
    if d.get('orm'):
        s = N.new('ShaderNodeSeparateColor'); L.new(img(d['orm'], True).outputs['Color'], s.inputs[0])
        for k, ch, v in (('Roughness', 'Green', d.get('ruvido', 1)), ('Metallic', 'Blue', d.get('metallo', 0))):
            x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = v; L.new(s.outputs[ch], x.inputs[0]); L.new(x.outputs[0], b.inputs[k])
    if d.get('normale'): n = N.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value = d.get('normaleForza', 1); L.new(img(d['normale'], True).outputs['Color'], n.inputs['Color']); L.new(n.outputs[0], b.inputs['Normal'])
    e = d.get('emissivo') or [0, 0, 0]
    if max(e) > 0 or d.get('emissiva'):
        k = max(max(e), 1e-6); b.inputs['Emission Strength'].default_value = k; b.inputs['Emission Color'].default_value = (*[x / k for x in e], 1)
        if d.get('emissiva'): L.new(img(d['emissiva'], False).outputs['Color'], b.inputs['Emission Color'])
    return m


def modello(percorso, prefisso='', collezione=None):
    import bpy
    j = json.load(open(percorso)); D = os.path.dirname(os.path.abspath(percorso)); M = [materiale(d, D, prefisso) for d in j['materiali']]; R = []
    for p in j['pezzi']:
        q = _arr(p['pos']['b'], np.uint16).reshape(-1, 4)[:, :3].astype(np.float64); P = np.array(p['pos']['o']) + q * np.array(p['pos']['s']); P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
        n = _arr(p['nor'], np.int8).reshape(-1, 4)[:, :3].astype(np.float64); n = np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        T = _arr(p['idx'], np.uint32 if p.get('i32') else np.uint16).astype(np.int64).reshape(-1, 3)
        # i vertici spezzati solo per normali o uv tornano uno: la maglia resta chiusa
        K, primo, inv = np.unique(np.round(P * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); F = inv[T]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); T, F = T[ok], F[ok]
        me = bpy.data.meshes.new(p['n']); me.from_pydata(P[primo].tolist(), [], F.tolist()); an = T.reshape(-1)
        for k, nome in (('uv', 'UVMap'), ('uv1', 'luce')):
            if k in p: a = _arr(p[k]['b'], np.uint16).reshape(-1, 2).astype(np.float64); a = np.array(p[k]['o']) + a * np.array(p[k]['s']); a[:, 1] = 1 - a[:, 1]; u = me.uv_layers.new(name=nome); u.data.foreach_set('uv', a[an].astype(np.float32).reshape(-1))
        me.materials.append(M[p['m']]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set(n[an].tolist()); me.update()
        o = bpy.data.objects.new(p['n'], me); (collezione or bpy.context.scene.collection).objects.link(o); R.append(o)
    return R
