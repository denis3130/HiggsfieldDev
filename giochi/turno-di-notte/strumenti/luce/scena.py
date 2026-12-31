"""Legge la scena di Blender dell'ospedale (CONTRATTO §8) e la mette in array: superfici ferme, decalcomanie, oggetti mobili, luci.

Le coordinate restano quelle di Blender (x, -z, y). Un «pezzo» e' un oggetto cosi' come si vede (modificatori e copie comprese):
    dict(nome, stanza, tipo 'fermo'|'decalco'|'mobile', chiave, M (4x4), P (T,3,3), N (T,3,3), U (T,3,2), C (T,3,3) o None, m (T,), mat [nomi], strato, gruppo, luce, extra)
C e' l'attributo colore «sporco» dei vertici: moltiplica il colore del materiale.
P e N sono locali per i modelli ripetuti (stessa `chiave`): nel mondo si portano con M.
"""
import hashlib, json, math, os, sys
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI)); sys.path[:0] = [os.path.dirname(QUI), QUI]
FUORI = 'fuori'


def mappa(): return json.load(open(os.path.join(GIOCO, 'dati', 'mappa.json')))


def apri(percorso):
    import bpy
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(percorso)); return bpy.context.scene


def _antenati(ob, padre):
    for o in (ob, padre):
        while o is not None: yield o; o = o.parent


def _proprieta(ob, padre, n, base=None): return next((o[n] for o in _antenati(ob, padre) if o.get(n) is not None), base)


def _maglia(me):
    me.calc_loop_triangles(); nl, nt, nv = len(me.loops), len(me.loop_triangles), len(me.vertices)
    if not nt: return None
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    uv = np.zeros((nl, 2), np.float32); strati = [x.name for x in me.uv_layers]
    if strati:
        k = 'UVMap' if 'UVMap' in strati else strati[0]; a = np.empty(nl * 2, np.float32); me.uv_layers[k].data.foreach_get('uv', a); uv = a.reshape(-1, 2)
    C = None; k = me.color_attributes.get('sporco')
    if k is not None: a = np.empty(len(k.data) * 4, np.float32); k.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]; C = a[lv[tl]] if k.domain == 'POINT' else a[tl]
    P = co[lv[tl]]; a = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); vivi = np.linalg.norm(a, axis=1) > 1e-10  # via i triangoli vuoti
    return P[vivi].copy(), no[tl][vivi].copy(), uv[tl][vivi].copy(), None if C is None else C[vivi].copy(), tm[vivi].copy()


def leggi(S, avviso=print):
    """Ritorna (pezzi, luci). Le stanze sconosciute o mancanti finiscono in «fuori»."""
    import bpy
    note = {s['id'] for s in mappa()['stanze']}; dg = bpy.context.evaluated_depsgraph_get(); pezzi, viste = [], {}
    for inst in dg.object_instances:
        ob = inst.object
        if ob.type not in ('MESH', 'CURVE', 'FONT', 'SURFACE'): continue
        padre = inst.parent.original if inst.is_instance and inst.parent else None; vero = ob.original
        if vero.hide_render or (padre is not None and padre.hide_render): continue
        if inst.is_instance and not inst.show_self: continue
        M = np.array(inst.matrix_world, np.float64); k = (vero.name, len(ob.modifiers) and vero.name, ob.data.name_full if hasattr(ob.data, 'name_full') else ob.data.name)
        if k not in viste:
            me = ob.data if ob.type == 'MESH' else ob.to_mesh(); d = _maglia(me); mat = [s.material.name if s.material else 'senza' for s in ob.material_slots] or ['senza']
            if d is not None: h = hashlib.sha1(); [h.update(np.round(x * 2e4).astype(np.int32).tobytes()) for x in (d[0], d[2])]; h.update('|'.join(mat).encode()); viste[k] = (*d, mat, h.hexdigest()[:16])
            else: viste[k] = None
            if ob.type != 'MESH': ob.to_mesh_clear()
        d = viste[k]
        if d is None: continue
        P, N, U, C, tm, mat, chiave = d; stanza = _proprieta(vero, padre, 'stanza', FUORI)
        if stanza not in note and stanza != FUORI: avviso(f'  {vero.name}: stanza sconosciuta «{stanza}», la metto fuori'); stanza = FUORI
        tipo = 'mobile' if _proprieta(vero, padre, 'mobile') else ('decalco' if _proprieta(vero, padre, 'decalco') else 'fermo')
        e = {x: _proprieta(vero, padre, x) for x in ('strato', 'gruppo', 'luce', 'apertura', 'indice')}
        extra = {x: v for x, v in vero.items() if isinstance(v, (int, float, str)) and x not in ('stanza', 'mobile', 'decalco')}
        radice = next((o for o in _antenati(vero, padre) if o.get('mobile')), None) if tipo == 'mobile' else None
        pezzi.append(dict(nome=vero.name if padre is None else f'{padre.name}/{vero.name}', stanza=stanza, tipo=tipo, chiave=chiave, M=M, P=P, N=N, U=U, C=C, m=tm, mat=mat, oggetto=vero.name, extra=extra, radice=radice and (radice.name, np.array(radice.matrix_world, np.float64), {x: v for x, v in radice.items() if isinstance(v, (int, float, str)) and x not in ('stanza', 'mobile')}), **e))
    luci = []
    for inst in dg.object_instances:
        if inst.object.type != 'LIGHT' or inst.object.original.hide_render: continue
        o = inst.object.original; padre = inst.parent.original if inst.is_instance and inst.parent else None; M = np.array(inst.matrix_world, np.float64); d = o.data
        c = np.array(d.color, float) * (np.array(d.temperature_color, float) if d.use_temperature else 1) * 2. ** d.exposure; e = next((n for n in d.node_tree.nodes if n.type == 'EMISSION'), None) if d.node_tree else None
        if e is not None and not e.inputs['Strength'].links: c = c * e.inputs['Strength'].default_value * (np.array(e.inputs['Color'].default_value[:3]) if not e.inputs['Color'].links else 1)
        dati = dict(forma=d.shape, lati=[d.size, d.size_y if d.shape in ('RECTANGLE', 'ELLIPSE') else d.size], apertura=d.spread) if d.type == 'AREA' else (dict(raggio=d.angle / 2) if d.type == 'SUN' else dict(raggio=d.shadow_soft_size, **(dict(cono=d.spot_size, sfumo=d.spot_blend) if d.type == 'SPOT' else {})))
        luci.append(dict(nome=o.name, strato=_proprieta(o, padre, 'strato', 'L0'), gruppo=int(_proprieta(o, padre, 'gruppo', 0) or 0), stanza=_proprieta(o, padre, 'stanza'), tipo=d.type, p=[float(M[0, 3]), float(M[2, 3]), float(-M[1, 3])], M=M.tolist(), energia=[float(x) for x in c * d.energy], fissa=bool(d.normalize), **dati))
    return pezzi, luci


def per_cottura(l):
    """Una luce di Blender come la vuole cottura.cpp (radianza delle superfici, intensita' dei punti, irradianza del sole; unita' verificate su Cycles 5.3)."""
    M = np.array(l['M']); p, asse = M[:3, 3], [M[:3, k] / max(np.linalg.norm(M[:3, k]), 1e-12) for k in range(3)]; e = np.array(l['energia']); r = dict(tipo=0, p=p, u=[0, 0, 0], v=[0, 0, 0], d=-asse[2], L=e, r=0., tanS=0., cosE=0., cosI=0.)
    if l['tipo'] == 'AREA':
        u, v = M[:3, 0] * l['lati'][0] / 2, M[:3, 1] * l['lati'][1] / 2; tondo = l['forma'] in ('DISK', 'ELLIPSE'); area = np.linalg.norm(np.cross(u, v)) * (math.pi if tondo else 4)
        r.update(tipo=int(tondo), u=u, v=v, L=e / math.pi / (area if l['fissa'] else 1), tanS=math.tan(l['apertura'] / 2) if l['apertura'] < 3.1 else 0.)
    elif l['tipo'] == 'SUN': r.update(tipo=4, r=math.tan(l['raggio']))
    else:
        r.update(tipo=2, L=e / (4 * math.pi), r=l['raggio'])
        if l['tipo'] == 'SPOT': c = math.cos(l['cono'] / 2); r.update(tipo=3, cosE=c, cosI=c + (1 - c) * l['sfumo'])
    return {k: ([float(x) for x in v] if hasattr(v, '__len__') else v) for k, v in r.items()}


def cielo(lato=64):
    """Radianza del mondo di Blender in ogni direzione (lato/2 righe x lato colonne): colonna 0 = -x, poi verso crescente di atan2(y, x); riga 0 = in alto."""
    import bpy, tempfile
    S = bpy.data.scenes.new('cielo'); S.world = bpy.context.scene.world; c = bpy.data.cameras.new('c'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; o = bpy.data.objects.new('c', c); o.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(o); S.camera = o
    S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = False; S.render.resolution_x, S.render.resolution_y = lato, lato // 2; S.render.threads_mode = 'FIXED'; S.render.threads = 2; f = os.path.join(tempfile.mkdtemp(), 'c.exr'); S.render.image_settings.media_type = 'IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.filepath = f
    if S.world is None: return np.zeros((lato // 2, lato, 3), np.float32)
    bpy.ops.render.render(write_still=True, scene=S.name); i = bpy.data.images.load(f); i.colorspace_settings.name = 'Non-Color'; a = np.empty(lato * lato // 2 * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(lato // 2, lato, 4)[::-1, :, :3]
    # la vista di Blender ha al centro +y e gira verso +x: si rimette in ordine di atan2(y, x)
    t = ((np.arange(lato) + .5) / lato - .5) * 2 * np.pi; f = np.arctan2(np.cos(t), np.sin(t)); return a[:, ((f / (2 * np.pi) + .5) * lato).astype(int).clip(0, lato - 1)].astype(np.float32)


def nel_mondo(p):
    """Triangoli di un pezzo in coordinate del mondo (Blender). I pezzi specchiati si girano, cosi' il davanti resta davanti."""
    M = p['M']; P = p['P'].astype(np.float64) @ M[:3, :3].T + M[:3, 3]; N = p['N'].astype(np.float64) @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12); U = p['U']
    if np.linalg.det(M[:3, :3]) < 0: P, N, U = P[:, ::-1], N[:, ::-1], U[:, ::-1]
    return P, N, U


def stanza_in(M, x, z, marg=0.):
    """Id della stanza che contiene il punto (coordinate del gioco)."""
    return next((s['id'] for s in M['stanze'] if s['x0'] - marg <= x <= s['x1'] + marg and s['z0'] - marg <= z <= s['z1'] + marg), None)


def sistema_luci(luci, pezzi, M):
    """Da' a ogni luce stanza, strato e gruppo certi. `autonoma`: stanza coi neon accesi anche senza generatore (emergenza in mappa.luci)."""
    auto = {l['stanza'] for l in M['luci'] if l.get('emergenza')}; conta = {}
    for l in luci:
        v = [m for m in M['luci'] if math.hypot(m['x'] - l['p'][0], m['z'] - l['p'][2]) < .75] if l['tipo'] != 'SUN' else []; m = min(v, key=lambda m: math.hypot(m['x'] - l['p'][0], m['z'] - l['p'][2]), default=None)
        l['stanza'] = l['stanza'] or stanza_in(M, l['p'][0], l['p'][2]) or FUORI; l['neon'] = m['id'] if m and l['p'][1] > 1.2 else None
        if l['neon']: l['strato'] = 'L1'; l['stanza'] = m['stanza']; l['sf'] = m['sf']
        else: l['sf'] = 0. if l['strato'] == 'L0' else (.5 if l['gruppo'] else 0.)
    return luci, sorted(auto)


# ---- materiali: dalla definizione del progetto o, se manca, letti dai nodi ----
def _dietro(presa, tipo):
    """Cerca all'indietro, dai collegamenti di una presa, il primo nodo di un certo tipo."""
    coda, visti = [presa], set()
    while coda:
        s = coda.pop(0)
        for l in s.links:
            n = l.from_node
            if n.as_pointer() in visti: continue
            visti.add(n.as_pointer())
            if n.type == tipo: return n
            coda += list(n.inputs)
    return None


def definizioni(nomi, dir_mondo, copia=None):
    """nome del materiale -> definizione per src/render/modello.js; i percorsi delle texture sono relativi a `dir_mondo`."""
    import bpy
    f = os.path.join(GIOCO, 'dati', 'materiali.json'); note = json.load(open(f)) if os.path.exists(f) else {}; D = {}
    rel = lambda p: os.path.relpath(p, dir_mondo).replace(os.sep, '/')
    def texture(n):
        if n is None or n.image is None: return None
        p = os.path.realpath(bpy.path.abspath(n.image.filepath)); a = os.path.realpath(os.path.join(GIOCO, 'assets'))
        if p.startswith(a + os.sep) and p.endswith('.webp'): return rel(p)
        return copia(p) if copia else None
    for nome in sorted(nomi):
        d = dict(nome=nome); m = bpy.data.materials.get(nome); b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.node_tree else None
        if nome in note:
            x = note[nome]; d.update({k: v for k, v in x.items() if k not in ('passo', 'suono')})
            for k in ('colore', 'normale', 'orm', 'emissiva'):
                if d.get(k): p = d[k]; p = p if '/' in p else 'materiali/' + p; p = os.path.join(GIOCO, p) if p.startswith('assets/') else os.path.join(GIOCO, 'assets', p); d[k] = rel(p)
            d['suono'] = x.get('suono')
        elif b:
            t = _dietro(b.inputs['Base Color'], 'TEX_IMAGE'); d['colore'] = texture(t); c = b.inputs['Base Color']; d['tinta'] = [round(x, 4) for x in c.default_value[:3]] if not c.links else [1, 1, 1]
            x = _dietro(c, 'MIX') if c.links else None
            if x: s = [s for s in x.inputs if s.type == 'RGBA' and not s.links]; d['tinta'] = [round(v, 4) for v in s[0].default_value[:3]] if s else [1, 1, 1]
            n = _dietro(b.inputs['Normal'], 'NORMAL_MAP')
            if n: d['normale'] = texture(_dietro(n.inputs['Color'], 'TEX_IMAGE')); d['normaleForza'] = round(n.inputs['Strength'].default_value, 3)
            o = _dietro(b.inputs['Roughness'], 'TEX_IMAGE'); d['orm'] = texture(o); mol = lambda k: (_dietro(b.inputs[k], 'MATH').inputs[1].default_value if b.inputs[k].links and _dietro(b.inputs[k], 'MATH') else (1. if b.inputs[k].links else b.inputs[k].default_value))
            d['ruvido'] = round(float(mol('Roughness')), 3); d['metallo'] = round(float(mol('Metallic')), 3); e = b.inputs['Emission Strength'].default_value; ec = b.inputs['Emission Color']
            if e > 0 and (max(ec.default_value[:3]) > 0 or ec.links): d['emissivo'] = [round(float(v * e), 4) for v in ((1, 1, 1) if ec.links else ec.default_value[:3])]; d['emissiva'] = texture(_dietro(ec, 'TEX_IMAGE'))
            al = b.inputs['Alpha']; d['alfa'] = 'sfuma' if al.links or al.default_value < .99 else 'no'; d['doppio'] = not m.use_backface_culling and d['alfa'] != 'no'
        D[nome] = {k: v for k, v in d.items() if v is not None}
    return D


def emissivi(D): return {n for n, d in D.items() if max(d.get('emissivo') or [0]) > 0}
