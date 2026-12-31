"""Attrezzi comuni degli arredi medici: forme in metri, texture calcolate sulla forma, uscita nel formato del gioco.

Uno script per oggetto (si lancia con `bl <oggetto>.py`):
    import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import comune as c
    c.pulisci(); pezzi = [c.scatola(...), c.tubo(...)]; ob = c.unisci(pezzi, 'sgabello')
    mat = c.atlante(ob, 'sgabello', 1024); c.scrivi('sgabello', [ob], {'sgabello': mat}, solidi=[...], suono='metallo')
Il nome del materiale di ogni forma e' una superficie di superfici.py («vernice:#e6e6df|ruggine=.4»). Le UV nascono in metri.
"""
import hashlib, json, math, os, sys, time
import bpy
import bmesh  # solo dopo bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from scipy import ndimage, sparse
from scipy.sparse import csgraph
from scipy.spatial import cKDTree

QUI = os.path.dirname(os.path.abspath(__file__))
GIOCO = os.path.dirname(os.path.dirname(QUI))
sys.path[:0] = [os.path.dirname(QUI), QUI]
import esporta, superfici  # noqa: E402

LAB = '/opt/lab/arredi_medici'
ARREDI = os.path.join(GIOCO, 'assets', 'arredi')
FILI = 2


# ---------------------------------------------------------------- scena

def pulisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = FILI
    S.cycles.use_denoising = False; S.cycles.max_bounces = 4
    return S


# ---------------------------------------------------------------- forme (UV in metri)

def _oggetto(nome, me, mat):
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    if mat is not None: me.materials.append(materiale(mat) if isinstance(mat, str) else mat)
    return ob


def materiale(nome):
    m = bpy.data.materials.get(nome)
    if not m: m = bpy.data.materials.new(nome); m.use_nodes = True
    return m


def uv_scatola(bm, k=1.0, verticale=None):
    """UV a proiezione sulla faccia dominante, in metri."""
    L = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal; a = [abs(n.x) + 1e-4, abs(n.y) + 5e-5, abs(n.z)]; i = a.index(max(a))
        for l in f.loops:
            c = l.vert.co
            u, v = ((c.y if n.x > 0 else -c.y), c.z) if i == 0 else ((-c.x if n.y > 0 else c.x), c.z) if i == 1 else (c.x, (c.y if n.z > 0 else -c.y))
            # ogni verso di faccia sta in un foglio suo: niente isole sovrapposte per caso
            o = (i * 2 + ((n[i] > 0))) * 50.0
            l[L].uv = (u * k + o, v * k)


def matrice(pos=(0, 0, 0), rot=(0, 0, 0)):
    return Matrix.Translation(Vector(pos)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()


def scatola(d, pos=(0, 0, 0), s=.004, seg=2, mat='plastica', rot=(0, 0, 0), nome='scatola', k=1.0, spigoli=None, taper=None):
    """Scatola smussata, centro in `pos`. `spigoli(edge)` sceglie quali spigoli smussare; `taper(co)` deforma i vertici prima dello smusso."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * d[0], v.co.y * d[1], v.co.z * d[2]))
    if taper:
        for v in bm.verts: v.co = Vector(taper(v.co))
    if s: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if not spigoli or spigoli(e)], offset=min(s, min(d) * .49), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update(); uv_scatola(bm, k); bm.transform(matrice(pos, rot))
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); return _oggetto(nome, me, mat)


def trave(a, b, larga, alta, s=.004, seg=2, mat='vernice:#d9dad6', nome='trave', k=1.0, su=(0, 0, 1)):
    """Profilato rettangolare dal punto `a` al punto `b`: `larga` di traverso, `alta` verso `su`."""
    a, b = Vector(a), Vector(b); y = (b - a).normalized(); x = y.cross(Vector(su)).normalized(); z = x.cross(y); o = scatola((larga, (b - a).length, alta), (0, 0, 0), s, seg, mat, nome=nome, k=k)
    o.data.transform(Matrix.Translation((a + b) / 2) @ Matrix((x, y, z)).transposed().to_4x4()); return o


def lastra(contorno, spessore, pos=(0, 0, 0), rot=(0, 0, 0), s=.002, seg=2, mat='plastica', nome='lastra', fori=(), k=1.0):
    """Sagoma piana (lista di punti XY, antioraria) estrusa lungo Z e smussata, con fori. Centro dello spessore in z = 0."""
    cu = bpy.data.curves.new(nome, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.bevel_depth = s; cu.bevel_resolution = max(0, seg - 1); cu.extrude = max(0.0, spessore / 2 - s); cu.offset = -s
    for giro in [contorno, *fori]:
        sp = cu.splines.new('POLY'); sp.points.add(len(giro) - 1); sp.use_cyclic_u = True
        for p, c in zip(sp.points, giro): p.co = (c[0], c[1], 0, 1)
    o = bpy.data.objects.new(nome, cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); uv_scatola(bm, k); bm.transform(matrice(pos, rot))
    me.materials.clear(); bm.to_mesh(me); bm.free(); return _oggetto(nome, me, mat)


def rettangolo(w, h, r=0, n=5, c=(0, 0)):
    """Contorno di un rettangolo coi quattro angoli tondi (raggio `r` o lista di 4: basso-destra, alto-destra, alto-sinistra, basso-sinistra)."""
    R = r if isinstance(r, (list, tuple)) else [r] * 4; P = []
    for (sx, sy, a0), q in zip(((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)), R):
        x, y = c[0] + sx * (w / 2 - q), c[1] + sy * (h / 2 - q)
        if q <= 1e-6: P.append((x, y)); continue
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); P.append((x + q * math.cos(a), y + q * math.sin(a)))
    return P


def cerchio(r, n=16, c=(0, 0)): return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def raccorda(punti, r, n=4, chiuso=False):
    """Spezzata con gli angoli arrotondati (raggio `r`, o una lista con un raggio per punto)."""
    P = [Vector(p) for p in punti]; R = []
    for i, p in enumerate(P):
        q = r[i] if isinstance(r, (list, tuple)) else r
        if (not chiuso and i in (0, len(P) - 1)) or q <= 0: R.append(p); continue
        a, b = P[i - 1] - p, P[(i + 1) % len(P)] - p; la, lb = a.length, b.length; a.normalize(); b.normalize(); an = a.angle(b)
        if an > math.pi - .01: R.append(p); continue
        t = min(q / math.tan(an / 2), la * .49, lb * .49); A, B = p + a * t, p + b * t; rr = t * math.tan(an / 2); bis = (a + b).normalized(); C = p + bis * (rr / math.sin(an / 2)); u, w = A - C, B - C; ang = u.angle(w)
        for k in range(n + 1): f = k / n; R.append(C + (u * math.sin((1 - f) * ang) + w * math.sin(f * ang)) / math.sin(ang))
    return R


def tubo(punti, r, lati=10, curva=0, n=4, mat='cromo', chiuso=False, tappi=True, nome='tubo', k=1.0, pezzo=.7, giro=0.0, schiaccia=1.0):
    """Tubo lungo una spezzata (angoli raccordati con `curva`). `r` numero o funzione della frazione 0..1. UV: una striscia per ogni tratto di `pezzo` metri."""
    P = raccorda(punti, curva, n, chiuso) if curva else [Vector(p) for p in punti]
    Q = [P[0]]
    for p in P[1:]:
        if (p - Q[-1]).length > 1e-5: Q.append(p)
    if chiuso and (Q[0] - Q[-1]).length < 1e-5: Q.pop()
    P, m = Q, len(Q); T = []
    for i in range(m):
        a = P[i] - P[i - 1] if (i or chiuso) else P[1] - P[0]; b = P[(i + 1) % m] - P[i] if (i < m - 1 or chiuso) else a; T.append((a.normalized() + b.normalized()).normalized())
    # cornice senza torsioni
    v = T[0].orthogonal().normalized() if abs(T[0].z) > .9 else T[0].cross(Vector((0, 0, 1))).normalized(); U = [v]
    for i in range(1, m): U.append((T[i - 1].rotation_difference(T[i]) @ U[-1]).normalized())
    if chiuso:
        d = (T[-1].rotation_difference(T[0]) @ U[-1]); ang = math.atan2(d.cross(U[0]).dot(T[0]), d.dot(U[0]))
        U = [Matrix.Rotation(ang * i / m, 3, T[i]) @ u for i, u in enumerate(U)]
    L = [0.0]
    for i in range(1, m): L.append(L[-1] + (P[i] - P[i - 1]).length)
    tot = L[-1] + ((P[0] - P[-1]).length if chiuso else 0); rag = r if callable(r) else (lambda f: r)
    bm = bmesh.new(); uv = bm.loops.layers.uv.verify(); G = []
    for i in range(m):
        q = rag(L[i] / tot); W = T[i].cross(U[i]); mitra = 1.0
        if 0 < i < m - 1 or chiuso:
            a = (P[i] - P[i - 1]).normalized(); mitra = 1 / max(.35, a.dot(T[i]))
        asse = None
        if mitra > 1.001:
            b = (P[(i + 1) % m] - P[i]).normalized(); asse = (b - a); asse = asse.normalized() if asse.length > 1e-6 else None
        g = []
        for j in range(lati):
            t = 2 * math.pi * j / lati + giro; o = U[i] * math.cos(t) * q + W * math.sin(t) * q * schiaccia
            if asse: o += asse * o.dot(asse) * (mitra - 1)
            g.append(bm.verts.new(P[i] + o))
        G.append(g)
    circ = 2 * math.pi * max(rag(0), rag(.5), rag(1)); tr = max(1, round(tot / pezzo)); lung = tot / tr
    for i in range(m if chiuso else m - 1):
        a, b = G[i], G[(i + 1) % m]; la, lb = L[i], (L[i + 1] if i < m - 1 else tot); s = min(tr - 1, int((la + lb) / 2 / lung))
        for j in range(lati):
            j2 = (j + 1) % lati; f = bm.faces.new((a[j], a[j2], b[j2], b[j])); f.smooth = True
            for l, (x, y) in zip(f.loops, ((la, j), (la, j + 1), (lb, j + 1), (lb, j))): l[uv].uv = ((x + s * 3.0) * k + 400, y / lati * circ * k + s * 2.0)
    if tappi and not chiuso:
        for g, segno in ((G[0][::-1], 0), (G[-1], 1)):
            f = bm.faces.new(g); f.smooth = False
            for j, l in enumerate(f.loops): t = 2 * math.pi * j / lati; q = rag(segno); l[uv].uv = (q * math.cos(t) * k + 500 + segno, q * math.sin(t) * k)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); return _oggetto(nome, me, mat)


def tornio(profilo, pos=(0, 0, 0), rot=(0, 0, 0), lati=20, mat='cromo', nome='tornio', k=1.0, arco=360, tappi=True):
    """Solido di rotazione attorno a Z. profilo: [(raggio, z), ...] dal basso in alto; raggio 0 = punta chiusa."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.verify(); G = []; pieno = arco >= 360; m = lati if pieno else lati + 1; L = [0.0]
    for a, b in zip(profilo, profilo[1:]): L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    rm = max(p[0] for p in profilo); spicchi = max(1, math.ceil(2 * math.pi * rm * arco / 360 / .5 - .15))
    for r, z in profilo:
        G.append([bm.verts.new((0, 0, z))] if r < 1e-6 else [bm.verts.new((r * math.cos(math.radians(arco) * j / lati), r * math.sin(math.radians(arco) * j / lati), z)) for j in range(m)])
    # una striscia UV per ogni tratto con la stessa inclinazione; i tratti quasi piatti (coperchi) si stendono a disco
    tratto = 0; prima = None
    for i in range(len(G) - 1):
        a, b, (r0, z0), (r1, z1) = G[i], G[i + 1], profilo[i], profilo[i + 1]; piatto = abs(z1 - z0) < .35 * abs(r1 - r0); su = (r1 < r0)
        if piatto != prima: tratto += 1; prima = piatto
        for j in range(lati):
            j2 = (j + 1) % m; vs = [a[0]] if len(a) == 1 else [a[j], a[j2]]; ws = [b[0]] if len(b) == 1 else [b[j2], b[j]]; f = bm.faces.new(vs + ws); f.smooth = True
            for l in f.loops:
                basso = l.vert in a; r, s = (r0, L[i]) if basso else (r1, L[i + 1]); jj = j if l.vert in (a[j % len(a)], b[j % len(b)]) else j + 1
                if len(a if basso else b) == 1: jj = j + .5
                if piatto: t = math.radians(arco) * jj / lati; l[uv].uv = (r * math.cos(t) * (1 if su else -1) * k + 600 + tratto * 3, r * math.sin(t) * k)
                else: l[uv].uv = (math.radians(arco) * rm * jj / lati * k + 700 + tratto * 40 + 7 * (j * spicchi // lati), s * k)
    if tappi:
        for g, giu in ((G[0], True), (G[-1], False)):
            if len(g) > 2 and pieno:
                f = bm.faces.new(g[::-1] if giu else g)
                for l in f.loops: l[uv].uv = (l.vert.co.x * k + 800 + 2 * giu, l.vert.co.y * k)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.transform(matrice(pos, rot)); me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); return _oggetto(nome, me, mat)


def loft(sezioni, mat='abs:#d6d7d0', tappi=(True, True), nome='loft', k=1.0, uv='scatola'):
    """Pelle tesa tra contorni chiusi con lo stesso numero di punti (liste di punti 3D). `uv='giro'`: striscia attorno alle sezioni, per tubi e vasche."""
    bm = bmesh.new(); L = bm.loops.layers.uv.verify(); G = [[bm.verts.new(p) for p in s] for s in sezioni]; n = len(sezioni[0]); S = [[Vector(p) for p in s] for s in sezioni]; q = [0.0]
    for a, b in zip(S, S[1:]): q.append(q[-1] + max(1e-5, sum((x - y).length for x, y in zip(a, b)) / n))
    m = max(S, key=lambda s: sum((s[i] - s[i - 1]).length for i in range(n))); g = [0.0]
    for i in range(n): g.append(g[-1] + (m[(i + 1) % n] - m[i]).length)
    spicchi = max(1, math.ceil(g[-1] / .6 - .15))
    for i in range(len(G) - 1):
        for j in range(n):
            j2 = (j + 1) % n; f = bm.faces.new((G[i][j], G[i][j2], G[i + 1][j2], G[i + 1][j])); f.smooth = True
            for l, (a, b) in zip(f.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): l[L].uv = (g[a] * k + 900 + 7 * (j * spicchi // n), q[b] * k)
    chiuse = [bm.faces.new(v) for v, si in ((G[0][::-1], tappi[0]), (G[-1], tappi[1])) if si]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    if uv == 'scatola': uv_scatola(bm, k)
    else:
        for t, f in enumerate(chiuse):
            x = f.calc_tangent_edge(); y = f.normal.cross(x)
            for l in f.loops: l[L].uv = (l.vert.co.dot(x) * k + 950 + 5 * t, l.vert.co.dot(y) * k)
    if chiuse: bmesh.ops.triangulate(bm, faces=chiuse)
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); return _oggetto(nome, me, mat)


def targa(img, w, h, pos=(0, 0, 0), rot=(0, 0, 0), spesso=.0016, r=0.0, k=2.0, voci='r=.42', nome='targa', s=.0004):
    """Targhetta con un disegno di superfici.DISEGNI sulla faccia davanti (che guarda +Z prima di `rot`); bordo del colore dell'immagine."""
    import superfici
    I = superfici.DISEGNI[img][0]; superfici.DISEGNI[img] = (I, w * k, h * k); o = lastra(rettangolo(w, h, r, 4), spesso, s=s, seg=1, mat=f'img:{img}|{voci}', nome=nome) if r else scatola((w, h, spesso), s=s, seg=1, mat=f'img:{img}|{voci}', nome=nome); me = o.data; L = me.uv_layers.active or me.uv_layers[0]
    for f in me.polygons:
        for i in f.loop_indices: v = me.vertices[me.loops[i].vertex_index].co; L.data[i].uv = ((v.x + w / 2) * k, (v.y + h / 2) * k) if f.normal.z > .3 else ((.03 * w + abs(v.z) * .2) * k + 50 * w * k * (1 + f.index % 9), (.5 * h + v.y * .5) * k)
    me.transform(matrice(pos, rot)); return o


def disco_smussato(r, h, s=.002, n=2, r2=None):
    """Profilo per `tornio`: cilindro alto `h` coi bordi smussati."""
    r2 = r if r2 is None else r2; P = [(r - s, 0)]
    for i in range(1, n + 1): a = math.pi / 2 * i / n; P.append((r - s + s * math.sin(a), s - s * math.cos(a)))
    for i in range(n + 1): a = math.pi / 2 * i / n; P.append((r2 - s + s * math.cos(a), h - s + s * math.sin(a)))
    return P


def sfera(r, pos=(0, 0, 0), mat='plastica', lati=16, anelli=8, scala=(1, 1, 1), nome='sfera', k=1.0):
    o = tornio([(r * math.sin(math.pi * i / anelli), -r * math.cos(math.pi * i / anelli)) for i in range(anelli + 1)], lati=lati, mat=mat, nome=nome, k=k)
    o.data.transform(Matrix.Translation(Vector(pos)) @ Matrix.Diagonal((*scala, 1))); return o


def specchia(ob, asse=0, nome=None):
    """Copia specchiata rispetto a un piano per l'origine (0 = x, 1 = y)."""
    me = ob.data.copy(); S = [1, 1, 1, 1]; S[asse] = -1; me.transform(Matrix.Diagonal(S)); me.flip_normals(); o = bpy.data.objects.new(nome or ob.name + '_s', me); bpy.context.scene.collection.objects.link(o); return o


def copia(ob, pos=(0, 0, 0), rot=(0, 0, 0), nome=None):
    me = ob.data.copy(); me.transform(matrice(pos, rot)); o = bpy.data.objects.new(nome or ob.name, me); bpy.context.scene.collection.objects.link(o); return o


def sposta(obs, pos=(0, 0, 0), rot=(0, 0, 0)):
    for o in obs if isinstance(obs, (list, tuple)) else [obs]: o.data.transform(matrice(pos, rot))
    return obs


def conto(pezzi, n=14):
    """Quanti triangoli costa ogni tipo di pezzo (per capire dove risparmiare)."""
    T = {}
    for p in pezzi: k = p.name.split('.')[0]; T[k] = T.get(k, 0) + conta(p)
    print('  '.join(f'{k} {v}' for k, v in sorted(T.items(), key=lambda x: -x[1])[:n]), flush=True); return pezzi


def unisci(pezzi, nome='pezzo'):
    """Fonde piu' oggetti in uno solo (le UV e i materiali restano)."""
    pezzi = [p for p in pezzi if p]; len(pezzi) > 12 and conto(pezzi)
    if any('metri' in p.data.uv_layers for p in pezzi):  # chi legge le foto con UV proprie convive con chi usa le UV in metri
        for p in pezzi:
            if 'metri' not in p.data.uv_layers: L = p.data.uv_layers; L.active = L.get('UVMap') or L[0]; L.new(name='metri', do_init=True)
    bpy.ops.object.select_all(action='DESELECT')
    for p in pezzi:
        p.select_set(True); L = p.data.uv_layers
        if L and 'UVMap' not in L: L[0].name = 'UVMap'
        for n in [u.name for u in L if u.name not in ('UVMap', 'metri')]: L.remove(L[n])
        L.active = L['UVMap']
    bpy.context.view_layer.objects.active = pezzi[0]
    if len(pezzi) > 1: bpy.ops.object.join()
    o = pezzi[0]; o.name = o.data.name = nome; return o


def marca(ob, parte):
    """Segna le facce con un numero, per ritrovarle dopo averle unite ad altre."""
    a = ob.data.attributes.get('parte') or ob.data.attributes.new('parte', 'INT', 'FACE'); a.data.foreach_set('value', np.full(len(ob.data.polygons), parte, np.int32)); return ob


def separa(ob, parti):
    """Un oggetto per ogni numero di `parti` ({numero: nome}); UV e normali restano quelle."""
    n = np.empty(len(ob.data.polygons), np.int32); ob.data.attributes['parte'].data.foreach_get('value', n); R = {}
    for v, nome in parti.items():
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.flatnonzero(n != v)], context='FACES'); me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
        for m in ob.data.materials: me.materials.append(m)
        o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); o['normali'] = 1; R[nome] = o
    return R


def conta(ob):
    ob.data.calc_loop_triangles(); return len(ob.data.loop_triangles)


def normali(ob, angolo=40, stoffa=()):
    """Normali pesate sull'area delle facce, spezzate oltre `angolo`: facce piatte e smussi morbidi (come «weighted normal»)."""
    me = ob.data; nf, nl = len(me.polygons), len(me.loops); fn = np.empty(nf * 3, np.float32); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3).astype(np.float64)
    ar = np.empty(nf, np.float32); me.polygons.foreach_get('area', ar); lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv); ls = np.empty(nf, np.int32); me.polygons.foreach_get('loop_start', ls); lt = np.empty(nf, np.int32); me.polygons.foreach_get('loop_total', lt)
    mi = np.empty(nf, np.int32); me.polygons.foreach_get('material_index', mi); molli = {i for i, m in enumerate(me.materials) if m and m.name in stoffa}
    lf = np.repeat(np.arange(nf), lt); assert (np.repeat(ls, lt) <= np.arange(nl)).all()
    ordine = np.argsort(lv, kind='stable'); vs = lv[ordine]; inizi = np.flatnonzero(np.r_[True, vs[1:] != vs[:-1]]); fini = np.r_[inizi[1:], nl]; N = np.empty((nl, 3)); ca = math.cos(math.radians(angolo)); cm = math.cos(math.radians(100))
    for a, b in zip(inizi, fini):
        L = ordine[a:b]; F = lf[L]; n = fn[F]; w = ar[F]; soglia = np.where(np.isin(mi[F], list(molli)) if molli else np.zeros(len(F), bool), cm, ca)[:, None]
        vicini = (n @ n.T >= soglia) * w[None, :]; N[L] = vicini @ n
    q = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(q > 1e-12, N / np.maximum(q, 1e-12), fn[lf])
    me.polygons.foreach_set('use_smooth', np.ones(nf, bool)); me.normals_split_custom_set(N.tolist()); me.update(); return ob


# ---------------------------------------------------------------- texture

def isole(me):
    """Per ogni faccia, il numero della sua isola UV."""
    uv = np.round(_giri(me, 'UVMap') * 2e4).astype(np.int64); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); da = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', da); qt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', qt)
    _, nodo = np.unique(np.column_stack([lv, uv]), axis=0, return_inverse=True); nodo = nodo.ravel(); primo = np.repeat(nodo[da], qt); n = nodo.max() + 1
    return csgraph.connected_components(sparse.coo_matrix((np.ones(len(nodo)), (primo, nodo)), (n, n)), directed=False)[1][nodo[da]]


def in_vista(ob, isola, z0=0.0, minimo=.45):
    """Peso di ogni isola: 1 se chi gioca la puo' vedere (girandoci attorno in piedi o chinato), `minimo` se resta sempre nascosta."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); albero = BVHTree.FromBMesh(bm); bm.free(); C = np.array([f.center for f in me.polygons]); N = np.array([f.normal for f in me.polygons]); A = np.array([f.area for f in me.polygons]); lo, hi = C.min(0), C.max(0); m = (lo + hi) / 2; r = np.hypot(*(hi - lo)[:2]) / 2 + .8
    occhi = [Vector((m[0] + r * math.cos(a), m[1] + r * math.sin(a), z - z0)) for z in (.9, 1.72) for a in np.arange(12) * math.pi / 6]; peso = np.full(isola.max() + 1, 1.0)
    for i in range(len(peso)):
        F = np.flatnonzero(isola == i); F = F[np.argsort(-A[F])][:8]; visto = 0.0
        for f in F:
            n = Vector(N[f]); o = Vector(C[f]) + n * .0015
            for e in occhi:
                d = e - o; l = d.length; d /= l
                if d.dot(n) > .12 and albero.ray_cast(o, d, l)[0] is None: visto += A[f]; break
        peso[i] = minimo + (1 - minimo) * min(1, 1.6 * visto / max(A[F].sum(), 1e-12))
    return peso


def spezza(uv, I, qt):
    """Taglia a pezzi le isole molto piu' lunghe del quadrato che le deve contenere (tubi, longheroni), e accorcia quelle fatte di facce lunghe: se no rimpiccioliscono tutte le altre."""
    J = np.repeat(I, qt); n = I.max() + 1; lo, hi = np.full((n, 2), 1e9), np.full((n, 2), -1e9); np.minimum.at(lo, J, uv); np.maximum.at(hi, J, uv); g = hi - lo; limite = .60 * math.sqrt(g.prod(1).sum() / .72); da = np.cumsum(qt) - qt; C = np.add.reduceat(uv, da, axis=0) / qt[:, None]; asse = g.argmax(1); lungo = g.max(1); k = np.where(lungo > 4 * g.min(1), np.ceil(lungo / limite), 1).astype(int); f = np.arange(len(I))
    pezzo = np.clip(((C[f, asse[I]] - lo[I, asse[I]]) / np.maximum(lungo[I], 1e-9) * k[I]).astype(int), 0, k[I] - 1); uv = uv.copy(); i = np.arange(len(uv)); uv[i, 1 - asse[J]] += np.repeat(pezzo, qt) * (g.min(1)[J] + .05); I = np.unique(I * 64 + pezzo, return_inverse=True)[1].ravel()
    J = np.repeat(I, qt); n = I.max() + 1; lo, hi = np.full((n, 2), 1e9), np.full((n, 2), -1e9); np.minimum.at(lo, J, uv); np.maximum.at(hi, J, uv); g = hi - lo; asse = g.argmax(1); uv[i, asse[J]] = lo[J, asse[J]] + (uv[i, asse[J]] - lo[J, asse[J]]) * np.where(g.max(1) > 4 * g.min(1), np.minimum(1, limite / np.maximum(g.max(1), 1e-9)), 1)[J]; return uv, I


def impacchetta(ob, lato, margine=3, z0=0.0):
    """Copia le UV in metri nel livello «metri» e dispone le isole nel quadrato, alla stessa scala (piu' piccole quelle che non si vedono mai). Tiene la disposizione piu' fitta."""
    me = ob.data
    if 'metri' not in me.uv_layers: me.uv_layers.active = me.uv_layers['UVMap']; me.uv_layers.new(name='metri', do_init=True)
    I = isole(me); qt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', qt); uv, I = spezza(_giri(me, 'UVMap'), I, qt); uv = uv * in_vista(ob, I, z0)[np.repeat(I, qt)][:, None]; me.uv_layers.active = me.uv_layers['UVMap']; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; meglio = (0, None)
    for forma in ('CONCAVE', 'AABB'):
        me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.reveal(); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, merge_overlap=False, margin_method='FRACTION', margin=margine / lato, shape_method=forma); bpy.ops.object.mode_set(mode='OBJECT'); q = _giri(me, 'UVMap')
        q = (q - q.min(0)) * (1 - 2 * margine / lato) / np.ptp(q, axis=0).max() + margine / lato
        d = np.linalg.norm(np.diff(q[:200000], axis=0), axis=1).sum()
        if d > meglio[0]: meglio = (d, q.copy())
    me.uv_layers['UVMap'].data.foreach_set('uv', meglio[1].astype(np.float32).ravel())


def _giri(me, nome, k=2):
    a = np.empty(len(me.loops) * k, np.float32); me.uv_layers[nome].data.foreach_get('uv', a); return a.reshape(-1, k)


def rasterizza(uv, lato):
    """Per ogni punto della texture: triangolo che lo copre (-1 = vuoto) e coordinate baricentriche. I bordi prendono anche il mezzo punto intorno."""
    T = np.full((lato, lato), -1, np.int32); W = np.zeros((lato, lato, 3), np.float32); certo = np.zeros((lato, lato), bool); q = uv * lato - .5
    lo = np.clip(np.floor(q.min(1) - .8).astype(int), 0, lato - 1); hi = np.clip(np.ceil(q.max(1) + .8).astype(int), 0, lato - 1)
    for t in range(len(q)):
        (ax, ay), (bx, by), (cx, cy) = q[t]; d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(d) < 1e-9: continue
        x0, y0 = lo[t]; x1, y1 = hi[t]; X = np.arange(x0, x1 + 1, dtype=np.float32)[None]; Y = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]
        w1 = ((X - ax) * (cy - ay) - (Y - ay) * (cx - ax)) / d; w2 = ((bx - ax) * (Y - ay) - (by - ay) * (X - ax)) / d; w0 = 1 - w1 - w2; ad = abs(d)
        s = np.minimum(np.minimum(w0 * (ad / (math.hypot(cx - bx, cy - by) + 1e-9)), w1 * (ad / (math.hypot(cx - ax, cy - ay) + 1e-9))), w2 * (ad / (math.hypot(bx - ax, by - ay) + 1e-9)))
        z = np.s_[y0:y1 + 1, x0:x1 + 1]; dentro = s >= 0; m = dentro & ~certo[z] | (s > -.75) & (T[z] < 0)
        if not m.any(): continue
        w = np.stack([np.broadcast_to(w0, s.shape), np.broadcast_to(w1, s.shape), np.broadcast_to(w2, s.shape)], -1)[m]; w = np.clip(w, 0, 1); w /= w.sum(1, keepdims=True)
        T[z][m] = t; W[z][m] = w; certo[z] |= dentro
    return T, W


def ombra_contatto(ob, lato, distanza=.22, campioni=20, altri=(), nascosti=()):
    """Occlusione ambientale cotta in Cycles sulle UV dell'atlante (con una memoria su disco: la stessa forma non si ricuoce)."""
    me = ob.data; h = hashlib.sha1()
    for o in [ob, *altri]: c = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', c); h.update(np.round(c * 1e4).astype(np.int32).tobytes())
    h.update(np.round(_giri(me, 'UVMap') * 8192).astype(np.int32).tobytes()); h.update(f'{lato} {distanza} {campioni}'.encode()); f = f'{LAB}/ombre/{ob.name}_{h.hexdigest()[:14]}.npy'
    if os.path.exists(f): return np.load(f)
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = FILI; S.cycles.samples = campioni; S.cycles.use_denoising = False
    if not S.world: S.world = bpy.data.worlds.new('mondo')
    S.world.light_settings.distance = distanza; im = bpy.data.images.new('ao', lato, lato, float_buffer=True, is_data=True); nodi = []; vis = {o: o.hide_render for o in S.objects}
    for o in S.objects: o.hide_render = o not in (ob, *altri)
    for m in me.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n; nodi.append((m, n))
    me.uv_layers.active = me.uv_layers['UVMap']; me.uv_layers['UVMap'].active_render = True; bpy.ops.object.select_all(action='DESELECT'); ob.hide_render = False; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='AO', margin=2, use_clear=True); a = np.empty(lato * lato * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(lato, lato, 4)[..., 0]
    for m, n in nodi: m.node_tree.nodes.remove(n)
    for o, v in vis.items(): o.hide_render = v
    bpy.data.images.remove(im); os.makedirs(os.path.dirname(f), exist_ok=True); np.save(f, a); return a


def _spigoli(me, minimo=24):
    """Punti fitti (ogni 3 mm) lungo gli spigoli sporgenti: li' la vernice si consuma."""
    bm = bmesh.new(); bm.from_mesh(me); P = []; c = math.radians(minimo)
    for e in bm.edges:
        if len(e.link_faces) != 2 or not e.is_convex: continue
        a, b = e.link_faces; g = a.normal.angle(b.normal, 0)
        if g < c or g > 3: continue
        n = max(1, int(e.calc_length() / .003)); A, B = np.array(e.verts[0].co), np.array(e.verts[1].co); P.append(A + (B - A) * ((np.arange(n) + .5) / n)[:, None])
    bm.free(); return np.concatenate(P) if P else np.zeros((1, 3)) + 99


def _campioni(alta, passo=.003, massimo=1500000):
    """Punti fitti sulla mesh alta con la loro normale."""
    me = alta.data; me.calc_loop_triangles(); nt = len(me.loop_triangles); tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3); P, N = co[lv[tl]], no[tl]
    ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2; q = np.maximum(1, np.minimum(ar, .01) / passo ** 2); q *= min(1, massimo / q.sum()); rng = np.random.default_rng(1); n = np.floor(q + rng.random(nt)).astype(int); t = np.repeat(np.arange(nt), n)
    a, b = np.sqrt(rng.random(len(t))), rng.random(len(t)); w = np.stack([1 - a, a * (1 - b), a * b], 1)[..., None]; return (P[t] * w).sum(1), (N[t] * w).sum(1)


def rilievo_da(alte, P, N, tanP, tanUV, raggio=.03):
    """Pendenze (x, y) nella texture della superficie vera (`alte`) vista da quella leggera: punto piu' vicino, normali medie."""
    Q = [_campioni(a) for a in alte]; A, M = np.concatenate([q[0] for q in Q]), np.concatenate([q[1] for q in Q]); M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9); d, i = cKDTree(A).query(P, k=4, distance_upper_bound=raggio, workers=FILI); buono = np.isfinite(d); i = np.where(buono, i, 0)
    w = np.where(buono, 1 / (d ** 2 + 1e-6), 0) * np.clip((M[i] * N[:, None]).sum(-1) - .15, 0, 1); n = (M[i] * w[..., None]).sum(1); q = np.linalg.norm(n, axis=1, keepdims=True); n = np.where(q > 1e-9, n / np.maximum(q, 1e-9), N)
    e1, e2, u1, u2 = tanP[:, 0], tanP[:, 1], tanUV[:, 0], tanUV[:, 1]; det = u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; T = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / det; B = (e2 * u1[:, :1] - e1 * u2[:, :1]) / det
    T = T - N * (T * N).sum(1, keepdims=True); B = B - N * (B * N).sum(1, keepdims=True); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-9); z = np.maximum((n * N).sum(1), .25)
    return np.stack([(n * T).sum(1) / z, (n * B).sum(1) / z], 1).astype(np.float32)


def atlante(ob, nome, lato=1024, ao=None, qualita=(84, 88, 82), seme=1, ritocca=None, z0=0.0, margine=3, distanza=.22, altri=(), forza=1.0, pronto=False, campioni=20, spigolo=24, alte=(), solo_alte=''):
    """Dispone le UV e calcola le tre texture <nome>_c/_n/_orm.webp. Ritorna la definizione del materiale per `scrivi`.
    `alte`: oggetti molto fitti da cui prendere le normali (stoffe simulate, modelli alleggeriti); con `solo_alte` solo per le superfici col nome che lo contiene.
    `ritocca(S, v)`: per modificare i valori {C, R, M, H} di tutti i punti alla fine (macchie, scritte); `S` ha P, N, U, ao, r()."""
    t0 = time.time(); normali(ob) if not ob.get('normali') else None
    if not pronto: impacchetta(ob, lato, margine, z0)
    me = ob.data; me.calc_loop_triangles(); nt = len(me.loop_triangles); tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3); tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
    uv, um = _giri(me, 'UVMap'), _giri(me, 'metri'); T, W = rasterizza(uv[tl], lato); pieno = T >= 0; t = T[pieno]; w = W[pieno][..., None]; L = tl[t]
    P = (co[lv[L]] * w).sum(1); N = (no[L] * w).sum(1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); U = (um[L] * w).sum(1)
    a, m = uv[tl[:, 1]] - uv[tl[:, 0]], um[tl[:, 1]] - um[tl[:, 0]]; a2, m2 = uv[tl[:, 2]] - uv[tl[:, 0]], um[tl[:, 2]] - um[tl[:, 0]]
    k = np.linalg.norm(m, axis=1) >= np.linalg.norm(m2, axis=1); a, m = np.where(k[:, None], a, a2), np.where(k[:, None], m, m2); th = np.arctan2(m[:, 0] * a[:, 1] - m[:, 1] * a[:, 0], (m * a).sum(1)).astype(np.float32); du = (np.linalg.norm(m, axis=1) / np.maximum(np.linalg.norm(a, axis=1) * lato, 1e-9)).astype(np.float32)
    vp = co[lv[tl]]; ar3 = np.linalg.norm(np.cross(vp[:, 1] - vp[:, 0], vp[:, 2] - vp[:, 0]), axis=1); ua = uv[tl]; ar2 = np.abs((ua[:, 1, 0] - ua[:, 0, 0]) * (ua[:, 2, 1] - ua[:, 0, 1]) - (ua[:, 2, 0] - ua[:, 0, 0]) * (ua[:, 1, 1] - ua[:, 0, 1])) * lato ** 2
    dens = np.sqrt(ar2 / np.maximum(ar3, 1e-12)); tipico = float(np.sqrt(ar2.sum() / ar3.sum())); dens = np.clip(np.where(ar3 > 1e-9, dens, tipico), tipico * .2, tipico * 8).astype(np.float32)
    la = min(lato, 1024); A = ombra_contatto(ob, la, distanza, campioni, altri) if ao is None else ao
    A = np.asarray(__import__('cv2').resize(A.astype(np.float32), (lato, lato), interpolation=1)) if A.shape[0] != lato else A; peso = ndimage.gaussian_filter(pieno.astype(np.float32), 1.3 * lato / la); A = np.where(pieno, ndimage.gaussian_filter(np.where(pieno, A, 0), 1.3 * lato / la) / np.maximum(peso, 1e-4), 1); ombra = np.clip(A[pieno] ** 1.05, 0, 1).astype(np.float32)
    d = cKDTree(_spigoli(me, spigolo)).query(P, distance_upper_bound=.012, workers=FILI)[0]; sp = np.where(np.isfinite(d), d, 1.).astype(np.float32); n = len(P); mi = tm[t]
    C, R, M, H, X = np.zeros((n, 3), np.float32), np.zeros(n, np.float32), np.zeros(n, np.float32), np.zeros(n, np.float32), np.zeros((n, 2), np.float32)
    S = superfici.Punti(P=P.astype(np.float32), N=N.astype(np.float32), U=U, ao=ombra, sp=sp, th=th[t], t=1 / tipico, seme=seme, z0=z0, m=mi, nomi=[x.name for x in me.materials])
    for i, mat in enumerate(me.materials):
        s = np.flatnonzero(mi == i)
        if not len(s): continue
        q = superfici.Punti(P=S.P[s], N=S.N[s], U=U[s], ao=ombra[s], sp=sp[s], th=S.th[s], t=1 / float(np.median(dens[t[s]])), du=float(np.median(du[t[s]])), seme=seme + i * 7, z0=z0); r = superfici.valuta(mat.name, q); C[s], R[s], M[s], H[s] = r[:4]
        if r[4] is not None: X[s] = r[4]
    if alte: s = np.flatnonzero(np.array([solo_alte in x.name for x in me.materials])[mi]); X[s] += rilievo_da(alte, P[s], N[s], np.stack([vp[:, 1] - vp[:, 0], vp[:, 2] - vp[:, 0]], 1)[t[s]], np.stack([ua[:, 1] - ua[:, 0], ua[:, 2] - ua[:, 0]], 1)[t[s]])
    E = None  # luce propria: la scrive `ritocca` in v['E'], se serve
    if ritocca: v = dict(C=C, R=R, M=M, H=H); ritocca(S, v); C, R, M, H, E = v['C'], v['R'], v['M'], v['H'], v.get('E')
    vicino = ndimage.distance_transform_edt(~pieno, return_distances=False, return_indices=True); stendi = lambda x: _piano(x, pieno, vicino)
    h = stendi(H); D = stendi(dens[t]); gx = ndimage.sobel(h, 1) / 8 * D; gy = ndimage.sobel(h, 0) / 8 * D; x = stendi(X); nx, ny = x[..., 0] - gx, x[..., 1] - gy; q = np.sqrt(nx ** 2 + ny ** 2 + 1); normale = np.stack([nx / q, ny / q, 1 / q], -1) * .5 + .5
    su = lambda z: z[::-1]; os.makedirs(ARREDI, exist_ok=True)
    esporta.texture(su(np.clip(stendi(C), 0, 1)), f'{ARREDI}/{nome}_c.webp', lato, qualita[0]); esporta.texture(su(normale), f'{ARREDI}/{nome}_n.webp', lato, qualita[1]); esporta.orm(su(stendi(ombra)), su(stendi(R)), su(stendi(M)), f'{ARREDI}/{nome}_orm.webp', lato, qualita[2])
    print(f'{nome}: {conta(ob)} tri, {lato}px, {1000 / tipico:.2f} mm a punto, {pieno.mean():.0%} pieno, {time.time() - t0:.0f} s', flush=True)
    fuori = dict(colore=f'{nome}_c.webp', normale=f'{nome}_n.webp', orm=f'{nome}_orm.webp', ruvido=1.0, metallo=1.0, normaleForza=forza)
    if E is not None: esporta.texture(su(np.clip(stendi(E), 0, 1)), f'{ARREDI}/{nome}_e.webp', lato, 88); fuori['emissiva'] = f'{nome}_e.webp'
    return fuori


def _piano(x, pieno, vicino):
    """Dai valori dei soli punti pieni all'immagine intera, col vuoto riempito dal punto pieno piu' vicino (cosi' i bordi non sbavano)."""
    I = np.zeros((*pieno.shape, *x.shape[1:]), np.float32); I[pieno] = x; return I[vicino[0], vicino[1]]


# ---------------------------------------------------------------- uscita

def scrivi(id_, oggetti, materiali, solidi=(), suono='metallo', note='', mobile=False, punti=None, unico=True):
    """Scrive assets/arredi/<id>.json e la voce dell'indice. `materiali`: {nome: definizione}; gli oggetti hanno un materiale solo ciascuno, col nome `ob['mat']` (o il loro)."""
    for ob in oggetti:
        n = ob.get('mat') or ob.name; m = materiale(n); me = ob.data; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
        for u in [x.name for x in me.uv_layers if x.name != 'UVMap']: me.uv_layers.remove(me.uv_layers[u])
        if not ob.get('normali') and not me.has_custom_normals: normali(ob)
    j = esporta.modello(f'{ARREDI}/{id_}.json', oggetti, materiali=materiali, punti=punti, nome=id_); P = []
    for ob in oggetti: a = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', a); P.append(esporta.in_gioco(a.reshape(-1, 3)))
    P = np.concatenate(P); lo, hi = P.min(0), P.max(0); r3 = lambda v: [round(float(x), 3) for x in v]
    voce = dict(id=id_, file=f'{id_}.json', misura=r3(hi - lo), solidi=[r3(s) for s in solidi], suono=suono, tri=int(sum(p['t'] for p in j['pezzi'])), mobile=mobile, note=note, min=r3(lo), max=r3(hi))
    os.makedirs(f'{LAB}/indice', exist_ok=True); json.dump(voce, open(f'{LAB}/indice/{id_}.json', 'w'), ensure_ascii=False, indent=1); print(voce, flush=True); return j


def solido(x0, y0, z0, x1, y1, z1):
    """Scatola in coordinate di Blender -> scatola del gioco [x0,y0,z0,x1,y1,z1]."""
    return [x0, z0, -y1, x1, z1, -y0]
