"""Forma del braccio destro in prima persona: mano col guanto a mezze dita, polsino di pelle con cinturino, avambraccio nudo.
Mano e guanto: «First Person arms» di DJMaesen (CC BY 4.0, Objaverse e3c42c05b22944e5839deb8e003f0987), senza la manica e lisciata una volta.
Avambraccio: sezioni del corpo umano MakeHuman (CC0, dati MPFB2), portate sulle ossa di questa mano.
Tutto in metri, sistema di Blender. `costruisci(glb, mpfb2)` ritorna gli oggetti e le ossa (vedi braccia.py)."""
import sys, os, math; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(QUI, '..'), os.path.join(QUI, '..', '..', '..', '..', 'scripts', 'bivio', '3d', 'cast', 'sets', 'corpi')]
import json
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import mh

NOMI = {'arm': 'spalla', 'elbow': 'gomito', 'wrist': 'polso', 'palm': 'palmo', 'thumb': 'pollice', 'point': 'indice', 'middle': 'medio', 'ring': 'anulare', 'pink': 'mignolo'}
nor = lambda v: v / np.linalg.norm(v)
def perp(v, a): v = v - a * np.dot(v, a); return nor(v)
def ruota(v, a, t): return v * math.cos(t) + np.cross(a, v) * math.sin(t) + a * np.dot(a, v) * (1 - math.cos(t))
def angolo(a, b, asse): return math.atan2(np.dot(np.cross(a, b), asse), np.dot(a, b))  # da a verso b, attorno ad asse
def liscio(x, a=0., b=1.): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)


class Asse:
    """linea di mezzo del braccio: 0 = polso, 1 = gomito, oltre = verso la spalla; `ref` = direzione di riferimento per gli angoli"""
    def __init__(s, W, E, S, dorso):
        s.W, s.E, s.S = W, E, S; s.L = np.linalg.norm(E - W); s.a, s.b = nor(E - W), nor(S - E); s.dorso = perp(dorso, s.a)
        o = perp(-(nor(S - E) + nor(W - E)), s.a); t = angolo(s.dorso, o, s.a); s.giro = t if t < math.pi / 2 else t - 2 * math.pi; s.olecrano = perp(-(nor(S - E) + nor(W - E)), nor(s.a + s.b)); s.o = o
    def c(s, t, h=.13):
        if t <= 1 - h: return s.W + s.a * t * s.L, s.a
        if t >= 1 + h: return s.E + s.b * (t - 1) * s.L, s.b
        p, q, r = s.E - s.a * h * s.L, s.E, s.E + s.b * h * s.L; u = (t - 1 + h) / (2 * h); return (1 - u) ** 2 * p + 2 * u * (1 - u) * q + u * u * r, nor((1 - u) * (q - p) + u * (r - q))
    def ref(s, t): P, a = s.c(t); return perp(ruota(s.dorso, s.a, s.giro * float(liscio(t, .0, 1.))) if t <= 1 else ruota(s.dorso, s.a, s.giro), a)
    def dir(s, t, f): P, a = s.c(t); r = s.ref(t); return P, r * math.cos(f) + np.cross(a, r) * math.sin(f)


def bordo(me):
    from collections import Counter
    c = Counter(e for f in me.polygons for e in f.edge_keys); return sorted({v for e, n in c.items() if n == 1 for v in e})


def corpo_mh(MP, muscolo=.75):
    V0, F, FT, UV, G, NG = mh.carica_base(os.path.join(MP, '3dobjs', 'base.obj')); gr = mh.carica_gruppi(os.path.join(MP, 'mesh_metadata', 'basemesh_vertex_groups.json')); rig = json.load(open(os.path.join(MP, 'rigs', 'standard', 'rig.default.json')))
    V = mh.forma(V0, MP, {'macrodetails/caucasian-male-young': .5, 'macrodetails/african-male-young': .5, 'macrodetails/universal-male-young-maxmuscle-averageweight': muscolo, 'arms/r-lowerarm-muscle-incr': .5}) * .1
    corpo = [k for k, n in NG.items() if n == 'body'][0]; F = F[G == corpo]
    g = lambda b, e='head': V0 is not None and mh.capo(V, gr, rig[b][e])
    J = {n: g(b) for n, b in dict(S='upperarm01.R', E='lowerarm01.R', W='wrist.R', I='finger2-1.R', M='finger3-1.R', P='finger5-1.R').items()}
    # due lisciature di Catmull-Clark, solo il braccio
    me = bpy.data.meshes.new('mh'); vicino = np.linalg.norm(np.cross(V[F].mean(1) - J['W'], nor(J['E'] - J['W'])), axis=1) < .16; k = (V[F].mean(1)[:, 0] < -.1) & (np.linalg.norm(V[F].mean(1) - J['E'], axis=1) < .45); F = F[k]
    usati, inv = np.unique(F, return_inverse=True); me.from_pydata([tuple(p) for p in V[usati]], [], [tuple(dict.fromkeys(f)) for f in inv.reshape(-1, 4).tolist()]); me.update()
    o = bpy.data.objects.new('mh', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); T = BVHTree.FromObject(o.evaluated_get(dg), dg)
    radiale = J['I'] - J['P']; f = nor(J['M'] - J['W']); dorso = np.cross(f, perp(radiale, f)); A = Asse(J['W'], J['E'], J['S'], dorso); bpy.data.objects.remove(o); return T, A


def costruisci(GLB, MP, sub=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=GLB); sc = bpy.context.scene
    o = [x for x in sc.objects if x.type == 'MESH' and not x.name.startswith('Ico')][0]; arm = [x for x in sc.objects if x.type == 'ARMATURE'][0]; CM = .01
    J = {}; gruppi = {}
    for b in arm.data.bones:
        if not b.name.startswith('R_'): continue
        n = b.name[2:].rsplit('_', 1)[0]; base = n.rstrip('0123456789'); k = n[len(base):]
        if base in NOMI and k != '4' and '4' not in n: J[NOMI[base] + k] = np.array(b.head_local) * CM; gruppi[b.name] = NOMI[base] + k
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 0], context='VERTS'); uv = bm.loops.layers.uv.active
    bmesh.ops.scale(bm, verts=bm.verts, vec=(CM,) * 3)
    W, E, S = J['polso'], J['gomito'], J['spalla']; a = nor(E - W)
    # via la manica: l'isola di texture grande in basso a sinistra (e il tappo in fondo)
    def manica(f): c = sum((l[uv].uv for l in f.loops), Vector((0, 0))) / len(f.loops); d = (np.array(f.calc_center_median()) - W) @ a; return d > -.009 and c.x < .625 and c.y < .645
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if manica(f)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.join_triangles(bm, faces=bm.faces, cmp_seam=False, cmp_sharp=False, cmp_uvs=True, cmp_vcols=False, cmp_materials=False, angle_face_threshold=math.radians(45), angle_shape_threshold=math.radians(60))
    print('mano:', len(bm.verts), 'vertici', sum(len(f.verts) == 4 for f in bm.faces), 'quadrilateri', sum(len(f.verts) == 3 for f in bm.faces), 'triangoli')
    me = bpy.data.meshes.new('mano'); bm.to_mesh(me); bm.free(); m = bpy.data.objects.new('mano', me); sc.collection.objects.link(m)
    for g in o.vertex_groups: m.vertex_groups.new(name=g.name)
    if sub:
        s = m.modifiers.new('s', 'SUBSURF'); s.levels = sub; s.uv_smooth = 'PRESERVE_BOUNDARIES'; s.boundary_smooth = 'PRESERVE_CORNERS'; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(m.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); m.modifiers.clear(); m.data = me2
    for g in list(m.vertex_groups):
        if g.name in gruppi: g.name = gruppi[g.name]
    me = m.data; me.shade_smooth(); me.uv_layers[0].name = 'UVMap'
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
    # ---- ossa: Y lungo l'osso, X asse di piegatura (angolo positivo = si chiude verso il palmo), Z verso il dorso
    radiale = J['indice1'] - J['mignolo1']; fm = nor(J['medio1'] - W); dorso = np.cross(fm, perp(radiale, fm)); dorso = nor(dorso); punta = {}
    fine_g = co[bordo(me)]; r0 = np.cross(a, perp(dorso, a)); d0 = perp(dorso, a); h = [(fine_g - W) @ v for v in (d0, r0)]; C0 = W + sum(v * (x.min() + x.max()) / 2 for v, x in zip((d0, r0), h)); A = Asse(C0, E, S, dorso)
    idx = {g.index: g.name for g in m.vertex_groups}; PV = [{idx[x.group]: x.weight for x in v.groups} for v in me.vertices]
    for d in ('pollice', 'indice', 'medio', 'anulare', 'mignolo'):
        q = nor(J[d + '3'] - J[d + '2']); k = [i for i, w in enumerate(PV) if w.get(d + '3', 0) > .5]; h = (co[k] - J[d + '3']) @ q; c = co[k][h > h.max() - .006].mean(0); punta[d] = J[d + '3'] + nor(c - J[d + '3']) * h.max()
    catena = {'spalla': None, 'gomito': 'spalla', 'giro1': 'gomito', 'giro2': 'giro1', 'polso': 'giro2', 'palmo': 'polso', 'pollice1': 'polso', 'indice1': 'polso', 'medio1': 'polso', 'anulare1': 'palmo', 'mignolo1': 'palmo'}
    for d in ('pollice', 'indice', 'medio', 'anulare', 'mignolo'): catena[d + '2'] = d + '1'; catena[d + '3'] = d + '2'
    J['giro1'] = W + (E - W) * .62; J['giro2'] = W + (E - W) * .26; fine = {'spalla': E, 'gomito': W, 'giro1': W, 'giro2': W, 'polso': J['medio1'], 'palmo': (J['anulare1'] + J['mignolo1']) / 2}
    for d in ('pollice', 'indice', 'medio', 'anulare', 'mignolo'): fine[d + '1'] = J[d + '2']; fine[d + '2'] = J[d + '3']; fine[d + '3'] = punta[d]
    ordine = ['spalla', 'gomito', 'giro1', 'giro2', 'polso', 'palmo'] + [d + k for d in ('pollice', 'indice', 'medio', 'anulare', 'mignolo') for k in '123']; ossa = []
    cerniera = nor(np.cross(S - E, W - E))  # asse del gomito
    for n in ordine:
        y = nor(fine[n] - J[n])
        if n in ('spalla', 'gomito', 'giro1', 'giro2'): x = perp(cerniera, y); 
        elif n in ('polso', 'palmo'): x = perp(np.cross(y, dorso), y)
        elif n.startswith('pollice'):  # il pollice si piega di lato: asse dalla sua curvatura naturale, corretto verso il palmo
            c = np.cross(J['pollice3'] - J['pollice2'], punta['pollice'] - J['pollice3']); x = perp(c if np.linalg.norm(c) > 1e-6 else np.cross(y, dorso), y)
        else: d = n[:-1]; piano = np.cross(J[d + '2'] - J[d + '1'], punta[d] - J[d + '2']); g = np.cross(y, dorso); x = perp(g, y) if np.linalg.norm(piano) < 1e-6 else perp(.5 * nor(g) + .5 * nor(piano) * (1 if np.dot(piano, g) > 0 else -1), y)
        z = np.cross(x, y)
        if n not in ('spalla', 'gomito', 'giro1', 'giro2') and not n.startswith('pollice') and np.dot(z, dorso) < 0: x, z = -x, -z
        M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, J[n]; ossa.append((n, ordine.index(catena[n]) if catena[n] else -1, M))
    # ---- avambraccio: raggio dalle sezioni di MakeHuman
    T, B = corpo_mh(MP); bmm = bmesh.new(); bmm.from_mesh(me); TG = BVHTree.FromBMesh(bmm)
    def rmh(t, f):
        P, d = B.dir(t, f); h = T.ray_cast(Vector(P), Vector(d), .2); return h[3] if h[0] else np.nan
    def rguanto(d, f):  # raggio del guanto a distanza d (m) dal polso verso il gomito
        P, q = A.dir(0, f); h = TG.ray_cast(Vector(P + a * d), Vector(q), .08); return h[3] if h[0] else np.nan
    N = 44; F = [2 * math.pi * k / N for k in range(N)]
    mis = lambda g, d: np.array([g(d, f) for f in F])
    pr = {d: mis(rguanto, d) for d in (-.012, -.009, -.006, -.003)}; print('raggio guanto', {d: (round(float(np.nanmin(v)) * 100, 2), round(float(np.nanmean(v)) * 100, 2), round(float(np.nanmax(v)) * 100, 2), int(np.isnan(v).sum())) for d, v in pr.items()})
    TT = np.linspace(-.06, 1.55, 47); Rm = np.array([mis(rmh, t) for t in TT]); print('buchi MH', int(np.isnan(Rm).sum()), 'giro MH/mio (gradi)', round(math.degrees(B.giro)), round(math.degrees(A.giro)), 'L', round(B.L, 3), round(A.L, 3))
    print('MH raggio medio', [(round(float(t), 2), round(float(np.nanmean(r)) * 100, 2)) for t, r in zip(TT[::5], Rm[::5])])
    return dict(mano=m, J=J, ossa=ossa, A=A, B=B, TT=TT, Rm=Rm, rguanto=rguanto, F=F, punta=punta, dorso=dorso, a=a)


def griglia(nome, P, UV, pesi, chiuso, mat, gira=False):
    """P (righe, colonne, 3), UV (righe, colonne+1 se chiuso, 2), pesi: elenco di righe {osso: peso} (o per vertice)"""
    R, K = P.shape[:2]; K2 = K if chiuso else K - 1; me = bpy.data.meshes.new(nome); q = lambda r, k: r * K + k % K
    F = [(q(r, k), q(r, k + 1), q(r + 1, k + 1), q(r + 1, k)) for r in range(R - 1) for k in range(K2)]; U = [(UV[r, k], UV[r, k + 1], UV[r + 1, k + 1], UV[r + 1, k]) for r in range(R - 1) for k in range(K2)]
    if gira: F = [f[::-1] for f in F]; U = [u[::-1] for u in U]
    me.from_pydata([tuple(p) for p in P.reshape(-1, 3)], [], F); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array(U, np.float32).reshape(-1)); me.shade_smooth()
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); g = {}
    for r in range(R):
        for k in range(K):
            w = pesi[r][k] if isinstance(pesi[r], list) else pesi[r]
            for b, x in w.items():
                if x > 1e-4: g.setdefault(b, o.vertex_groups.new(name=b) if b not in g else None) if b not in g else None; g[b].add([r * K + k], float(x), 'REPLACE')
    return o


def mescola(x, tappe):
    """pesi lungo il braccio: tappe = [(posizione, osso)], in mezzo si sfuma"""
    if x <= tappe[0][0]: return {tappe[0][1]: 1.}
    for (a, n), (b, m) in zip(tappe, tappe[1:]):
        if x <= b: u = float(liscio(x, a, b)) if n in ('spalla', 'gomito') and m in ('spalla', 'gomito') else (x - a) / (b - a); return {n: 1 - u, m: u}
    return {tappe[-1][1]: 1.}


def piega(r, oggetti, da=-.018, fino=.048):
    """guanto, polsino, cinturino e pelle si piegano con la stessa legge (distanza dal polso lungo l'avambraccio): cosi' non si aprono fessure e niente buca niente"""
    L = r['A'].L; W, a = r['A'].W, r['a']; resto = [(fino, 'giro2'), (.42 * L, 'giro1'), (.80 * L, 'gomito'), (.86 * L, 'gomito'), (1.14 * L, 'spalla')]; braccio = {n for _, n in resto}
    for o in oggetti:
        me = o.data; nomi = {g.index: g.name for g in o.vertex_groups}; nuovi = {}; toccati = set()
        for v in me.vertices:
            d = float((np.array(v.co) - W) @ a)
            if d <= da: continue
            toccati.add(v.index); mano = {}
            for g in v.groups:
                n = nomi[g.group]; n = 'polso' if n in braccio or n not in {k for k, _, _ in r['ossa']} else n; mano[n] = mano.get(n, 0) + g.weight
            tot = sum(mano.values()) or 1.; mano = {n: x / tot for n, x in mano.items()} or {'polso': 1.}; k = float(liscio(d, da, fino)); w = {n: x * (1 - k) for n, x in mano.items()} if k < 1 else {}
            for n, x in (mescola(d, resto) if d > fino else {'giro2': 1.}).items(): w[n] = w.get(n, 0) + x * (1 if d > fino else k)
            for n, x in w.items():
                if x > 1e-3: nuovi.setdefault(n, []).append((v.index, x))
        for g in o.vertex_groups: g.remove(list(toccati))
        for n, l in nuovi.items():
            g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
            for i, x in l: g.add([i], x, 'REPLACE')


def vesti(r, mat_guanto, mat_pelle):
    """avambraccio nudo, polsino e cinturino attorno al polso; `r` da costruisci()"""
    A, a, F, L = r['A'], r['a'], np.array(r['F']), r['A'].L; N = len(F); rng = np.random.default_rng(3); ff = lambda f: (f + math.pi) % (2 * math.pi) - math.pi
    TAPPE = [(-.010 / L, 'polso'), (.040 / L, 'giro2'),  # come il polsino: si muovono insieme
              (.42, 'giro1'), (.80, 'gomito'), (.86, 'gomito'), (1.14, 'spalla')]
    # ---- pelle: sezioni di MakeHuman, piu' robuste al polso
    def scala(t): return np.interp(t, [-.1, 0, .12, .35, .75, 1, 1.5], [1.25, 1.25, 1.27, 1.19, 1.11, 1.09, 1.07])
    TT, Rm = r['TT'], r['Rm']; Rl = np.array([np.interp(TT, TT, Rm[:, k]) for k in range(N)]).T
    for _ in range(2): Rl[1:-1] = .25 * Rl[:-2] + .5 * Rl[1:-1] + .25 * Rl[2:]
    def rpelle(t, f): u = (f % (2 * math.pi)) / (2 * math.pi) * N; k = int(u) % N; w = u - int(u); return float(scala(t) * ((1 - w) * np.interp(t, TT, Rl[:, k]) + w * np.interp(t, TT, Rl[:, (k + 1) % N])))
    tt = np.concatenate([np.linspace(.03, .30, 9), np.linspace(.36, .84, 11), np.linspace(.88, 1.12, 8), np.linspace(1.18, 1.5, 5)]); FS = math.radians(215); fi = FS + np.arange(N) / N * 2 * math.pi
    P = np.array([[(lambda c, d: c + d * rpelle(t, f))(*A.dir(t, f)) for f in fi] for t in tt]); UV = np.array([[(k / N, .995 - .99 * (t - tt[0]) / (tt[-1] - tt[0])) for k in range(N + 1)] for t in tt])
    pelle = griglia('pelle', P, UV, [mescola(t, TAPPE) for t in tt], True, mat_pelle)
    # ---- polsino: parte sopra il guanto, si stringe al polso e si apre verso il gomito
    LIB = (.012, .012, .540, .560)  # zona libera dell'atlante (x0,y0,x1,y1, y in su)
    def rbase(d, f):  # superficie sotto: guanto finche' c'e', poi pelle
        g = r['rguanto'](min(d, -.0075), f); s = rpelle(max(d, 0) / L, f) if d > 0 else rpelle(0, f); g = s if np.isnan(g) else max(g, s); k = float(liscio(d, -.007, .014)); return g * (1 - k) + s * k
    RB = {}
    def rb(d, f):
        k = (round(d, 5), round(f, 5))
        if k not in RB: RB[k] = np.mean([rbase(d, f + x) for x in (-.10, 0, .10)])
        return RB[k]
    onda = [(rng.uniform(0, 6.28), n, .0007 / n ** .5) for n in (2, 3, 5, 7)]
    def gioco(d, f):  # aria tra polsino e pelle: cresce verso l'orlo, di piu' sul lato del mignolo e del palmo
        k = float(liscio(d, .004, .031)); lato = .5 + .5 * math.cos(f - math.radians(-120)); w = sum(q * math.sin(n * f + p) for p, n, q in onda); return .0009 + k * (.0022 + .0052 * lato ** 1.5 + w) + .0010 * float(liscio(-d, -.003, .010))
    SP = .0016; dd = [-.0125, -.0123, -.0112, -.008, -.004, 0, .004, .008, .012, .016, .020, .024, .0275, .0300, .0308]
    K = 56; fk = FS + np.arange(K) / K * 2 * math.pi
    def orlo(f): return .0025 * math.sin(f * 2 + .6) + .0035 * max(0, math.cos(f - math.radians(-120))) ** 2  # l'orlo non e' un cerchio perfetto
    def dfin(d, f): return d + orlo(f) * float(liscio(d, .006, .030))
    def punto(d, f, rr): c = A.W + a * d; ref = A.dorso; return c + (ref * math.cos(f) + np.cross(a, ref) * math.sin(f)) * rr
    est = lambda d, f: rb(d, f) + gioco(d, f) + SP
    righe, w, vv = [], [], []
    def peso(d): return mescola(d, [(-.010, 'polso'), (.040, 'giro2')])
    righe.append([punto(dd[0], f, rb(dd[0], f) - .0008) for f in fk]); w.append(peso(dd[0])); vv.append(0)
    for i, d in enumerate(dd): t = {0: .35, 1: .75, len(dd) - 1: .55}.get(i, 1.); righe.append([punto(dfin(d, f), f, rb(d, f) + gioco(d, f) + SP * t) for f in fk]); w.append(peso(d)); vv.append(.02 + (d - dd[0]) / (dd[-1] - dd[0]) * .80)
    for d, q in ((.0304, -.25), (.028, -.32), (.022, -.36), (.013, -.42)): righe.append([punto(dfin(d, f), f, rb(d, f) + gioco(d, f) + SP * q if d > .02 else rb(d, f) + gioco(d, f) * .45) for f in fk]); w.append(peso(d)); vv.append(.86 + (.0304 - d) / .0174 * .14)
    x0, y0, x1, y1 = LIB; H = y1 - y0; UV = np.array([[(x0 + (x1 - x0) * k / K, y0 + H * .40 * v) for k in range(K + 1)] for v in vv]); pol = griglia('polsino', np.array(righe), UV, w, True, mat_guanto)
    # ---- cinturino col velcro: fascia sopra il polsino, punta tonda sul dorso, sollevata
    f0, f1 = math.radians(-165), math.radians(62); nl, nd = 46, 9; hw = .0098; dc = .0085; prof = [(-1.0, 0), (-1.0, .62), (-.95, .93), (-.62, 1), (0, 1.03), (.62, 1), (.95, .93), (1.0, .62), (1.0, 0)]; righe, UVs, ww = [], [], []
    lung = (f1 - f0) * .036
    for i in range(nl):
        s = i / (nl - 1); f = f0 + (f1 - f0) * s; m = lung * (1 - s); k = math.sqrt(max(0., 1 - max(0., 1 - m / hw) ** 2)) if m < hw else 1.; k = max(k, .02); alza = .0034 * float(liscio(s, .84, 1.)) ** 1.5; q = []
        for x, z in prof: d = dc + hw * k * x; q.append(punto(d, f, est(d, f) + .0002 + alza + (.0019 * z if z else (-.0016 if s < .84 else alza * .0 - .0001))))
        righe.append(q); UVs.append([(x0 + (x1 - x0) * s, y0 + H * (.44 + .30 * (.5 + .5 * x * (.35 + .65 * k)))) for x, z in prof]); ww.append(peso(dc))
    # punta: si chiude anche sotto
    cin = griglia('cinturino', np.array(righe), np.array(UVs), ww, False, mat_guanto, gira=True); r.update(rpelle=rpelle, tt=tt)
    sotto = [[p - (np.array(p) - (A.W + a * ((np.array(p) - A.W) @ a))) / np.linalg.norm(np.array(p) - (A.W + a * ((np.array(p) - A.W) @ a))) * .0017 for p in q[2:7]] for q in righe[int(nl * .80):]]
    UV2 = np.array([[(x0 + (x1 - x0) * (.80 + .2 * i / (len(sotto) - 1)), y0 + H * (.78 + .20 * j / 4)) for j in range(5)] for i in range(len(sotto))]); lin = griglia('cinturino_sotto', np.array(sotto), UV2, ww[int(nl * .80):], False, mat_guanto)
    piega(r, [r['mano'], pelle, pol, cin, lin]); return [pelle, pol, cin, lin]


if __name__ == '__main__':
    import esporta
    r = costruisci(*sys.argv[1:3]); g, p = bpy.data.materials.new('guanto'), bpy.data.materials.new('pelle'); m = r['mano']; m.data.materials.clear(); m.data.materials.append(g); pz = vesti(r, g, p)
    for o in pz[1:]: o['pezzo'] = o.name
    esporta.modello(sys.argv[3], [m] + pz, ossa=r['ossa'], materiali={'guanto': dict(tinta=[.35, .35, .36], ruvido=.6), 'pelle': dict(tinta=[.42, .24, .16], ruvido=.55)}, nome='braccio')
