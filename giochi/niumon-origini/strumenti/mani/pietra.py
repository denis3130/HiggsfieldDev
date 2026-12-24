# La mano di pietra della mossa suprema «Montagna»: la mano vera «generic-hand» (WebXR Input Profiles, licenza MIT) piegata a coppa,
# scolpita come roccia (facce scheggiate, solchi alle giunture, crepe) e alleggerita. Uso: PITONE mani/pietra.py mano_destra.js uscita.json [prova.png]
import sys, json, base64, numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src, out = sys.argv[1:3]; rng = np.random.default_rng(7)
D = json.loads(open(src).read().split('export default', 1)[1].strip().rstrip(';'))
P = np.array(D['pos'], float).reshape(-1, 3); I = np.array(D['idx']).reshape(-1, 3); JI = np.array(D['ji']).reshape(-1, 4); JW = np.array(D['jw'], float).reshape(-1, 4)
R = [np.array(m, float).reshape(4, 4).T for m in D['riposo']]; INV = [np.array(m, float).reshape(4, 4).T for m in D['inversa']]; nomi = D['ossa']; K = {n: i for i, n in enumerate(nomi)}
def rot(ax, g):
    ax = np.array(ax, float); ax /= np.linalg.norm(ax); a = np.radians(g); c, s = np.cos(a), np.sin(a); x, y, z = ax
    return np.array([[c + x*x*(1-c), x*y*(1-c) - z*s, x*z*(1-c) + y*s], [y*x*(1-c) + z*s, c + y*y*(1-c), y*z*(1-c) - x*s], [z*x*(1-c) - y*s, z*y*(1-c) + x*s, c + z*z*(1-c)]])
def attorno(M, p, r): T = np.eye(4); T[:3, :3] = r; T[:3, 3] = p - r @ p; return T @ M
dito = lambda n: [K[f'{n}-finger-{s}'] for s in ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']]
pos = lambda i: R[i][:3, 3].copy(); giunti = []
# le quattro dita: piega verso il palmo (-x) attorno a z, un poco aperte a ventaglio
for n, (m, p, d, ap) in {'index': (20, 27, 16, -5), 'middle': (24, 30, 18, -1), 'ring': (28, 33, 20, 4), 'pinky': (32, 36, 22, 10)}.items():
    c = dito(n); assi = [None, m, p, d]
    for k in (3, 2, 1):
        q = pos(c[k]); r = rot([0, 0, 1], -assi[k])
        if k == 1: r = r @ rot([1, 0, 0], ap)
        for j in c[k:]: R[j] = attorno(R[j], q, r)
    giunti += [(pos(c[1]), pos(c[2]) - pos(c[1])), (pos(c[2]), pos(c[3]) - pos(c[2])), (pos(c[3]), pos(c[4]) - pos(c[3]))]
c = [K['thumb-' + s] for s in ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']]
for k, r in ((2, rot([0.4, 0.8, -0.5], 18)), (1, rot([0.4, 0.8, -0.5], 10)), (0, rot([0, 1, 0], 14) @ rot([1, 0, 0], -10))):
    q = pos(c[k]); [R.__setitem__(j, attorno(R[j], q, r)) for j in c[k:]]
giunti += [(pos(c[1]), pos(c[2]) - pos(c[1])), (pos(c[2]), pos(c[3]) - pos(c[2]))]
S = np.stack([R[i] @ INV[i] for i in range(len(R))]); H = np.c_[P, np.ones(len(P))]; V = np.zeros_like(P)
for k in range(4): V += JW[:, k:k+1] * np.einsum('nij,nj->ni', S[JI[:, k]], H)[:, :3]
# nello spazio del gioco: dita in su (+y), palmo verso +z, pollice verso +x; una mano alta 6,4 metri col polso sotto terra
SC = 6.4 / 0.178; gioco = lambda q: np.c_[-(q[:, 2] - 0.0092), -(q[:, 1] - 0.0558), -(q[:, 0] - 0.030)] * SC
V = gioco(V); GI = [(gioco(np.array([p]))[0], gioco(np.array([p + d]))[0] - gioco(np.array([p]))[0]) for p, d in giunti]
bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('mano'); me.from_pydata(V.tolist(), [], I.tolist()); ob = bpy.data.objects.new('mano', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.004); bmesh.ops.holes_fill(bm, edges=bm.edges, sides=200); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
def applica(tipo, **o):
    m = ob.modifiers.new('m', tipo); [setattr(m, k, v) for k, v in o.items()]; bpy.ops.object.modifier_apply(modifier='m')
applica('SUBSURF', levels=2, render_levels=2); applica('REMESH', mode='VOXEL', voxel_size=0.062, adaptivity=0); applica('SMOOTH', factor=0.5, iterations=4)
def leggi():
    n = len(me.vertices); a = np.empty(n * 3); me.vertices.foreach_get('co', a); b = np.empty(n * 3); me.vertices.foreach_get('normal', b); return a.reshape(-1, 3), b.reshape(-1, 3)
def scrivi(a): me.vertices.foreach_set('co', a.ravel()); me.update()
v, n = leggi(); v = v + n * 0.085      # dita piu' grosse: e' una statua, non una mano di carne
# semi sparsi sulla superficie: ognuno diventa una faccia piana scheggiata
ordine = rng.permutation(len(v)); semi = []; libero = np.ones(len(v), bool)
for i in ordine:
    if not libero[i]: continue
    semi.append(i); r = 0.34 if v[i, 1] > 2.9 else 0.52; libero &= ~((((v - v[i]) ** 2).sum(1) < r * r) & (n @ n[i] > 0.2))
s, sn = v[semi], n[semi]; q = rng.uniform(-0.035, 0.045, len(semi)); sn = sn + rng.normal(0, 0.10, sn.shape); sn /= np.linalg.norm(sn, axis=1, keepdims=True); best = np.zeros(len(v), int); bd = np.zeros(len(v))
for a in range(0, len(v), 4000):
    b = slice(a, a + 4000); d = ((v[b, None] - s[None]) ** 2).sum(2) + 0.55 * (1 - n[b] @ n[semi].T); o = np.argpartition(d, 1, axis=1)[:, :2]; dd = np.take_along_axis(d, o, 1); w = np.argsort(dd, axis=1); o = np.take_along_axis(o, w, 1); dd = np.maximum(np.take_along_axis(dd, w, 1), 0); best[b] = o[:, 0]; bd[b] = np.sqrt(dd[:, 1]) - np.sqrt(dd[:, 0])
d = np.einsum('ij,ij->i', v - s[best], sn[best]); v = v - sn[best] * np.clip(d, -0.16, 0.16)[:, None] * 0.86 + n * q[best][:, None]; v -= n * (0.050 * np.exp(-(bd / 0.035) ** 2))[:, None]
# i solchi alle giunture, come nelle statue fatte a blocchi
for p, t in GI:
    t = t / np.linalg.norm(t); a = (v - p) @ t; r = np.linalg.norm((v - p) - a[:, None] * t, axis=1); v -= n * (0.085 * np.exp(-(a / 0.055) ** 2) * (r < 0.62))[:, None]
# crepe lunghe: dove un rumore passa per lo zero
def rumore(x, f, seme):
    g = np.random.default_rng(seme).normal(size=(9, 3)) * f; fa = np.random.default_rng(seme + 1).uniform(0, 6.28, 9); return np.sin(x @ g.T + fa).mean(1) * 2.2
cr = rumore(v, 0.75, 3) + 0.35 * rumore(v, 2.4, 5); v -= n * (0.085 * np.exp(-(cr / 0.035) ** 2))[:, None]; v += n * (0.030 * rumore(v, 5.5, 9))[:, None]; scrivi(v); applica('SMOOTH', factor=0.35, iterations=1)
applica('DECIMATE', ratio=min(1.0, 13000 / len(me.polygons))); applica('TRIANGULATE'); v, n = leggi(); f = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', f); f = f.reshape(-1, 3)
# si butta quello che resta sotto terra
giu = v[:, 1] < -0.55; tieni = ~giu[f].all(1); f = f[tieni]; usati = np.unique(f); mappa = -np.ones(len(v), int); mappa[usati] = np.arange(len(usati)); f = mappa[f]; v, n = v[usati], n[usati]
b = BVHTree.FromPolygons([Vector(x) for x in v], f.tolist()); raggi = rng.normal(size=(40, 3)); raggi /= np.linalg.norm(raggi, axis=1, keepdims=True); ao = np.zeros(len(v))
for i in range(len(v)):
    u = 0.0; t = 0.0; o = Vector(v[i] + n[i] * 0.03)
    for r in raggi:
        c = r @ n[i]
        if c < 0: r, c = -r, -c
        h = b.ray_cast(o, Vector(r), 1.7); u += c * (1.0 if h[0] is None else min(1.0, (h[3] / 1.7) ** 0.7)); t += c
    ao[i] = u / t
m = np.abs(v).max(); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); json.dump({'m': float(round(m, 4)), 'v': b64(np.round(v / m * 32767).astype('<i2')), 'n': b64(np.round(n * 127).astype('i1')), 'a': b64(np.round(ao * 255).astype('u1')), 'i': b64(f.astype('<u2').ravel())}, open(out, 'w'))
print('vertici', len(v), 'triangoli', len(f), 'semi', len(semi), 'alta', v[:, 1].max().round(2), 'larga', np.ptp(v[:, 0]).round(2))
