"""Pistola del gioco, come quella del reel: carrello bianco sporco, fusto nero, canna filettata, cane esterno.
Parte da «FN509 Pistol» di lokeig (CC BY 4.0, Objaverse fe77cf93173e42bf932d96d91ad1b3a6): via mirino ottico, laser, marchi e scritte;
colori rifatti; aggiunti canna intera, molla, caricatore con cartucce, cane e coda di castoro.
Uso: bl strumenti/mani/pistola.py <fn509.glb> <cartella delle texture grezze png a 1024 e colore ingrandito> """
import sys, os, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh, numpy as np, cv2, esporta
from mathutils import Vector, Matrix

GLB, TEX = sys.argv[1:3]; QUI = os.path.dirname(os.path.abspath(__file__)); USCITA = os.path.join(QUI, '..', '..', 'assets', 'armi'); L = 2048
S = .1190; YC = -1.7455; X0, Z0 = -.505, -.085  # scala in metri, piano di simmetria, origine nel palmo
rng = np.random.default_rng(5)

bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=GLB)
O = {o.name.split('_Material')[0]: o for o in bpy.context.scene.objects if o.type == 'MESH'}
PEZZO = dict(top_low='carrello', back_low='carrello', front_low='carrello', leftpart_low='carrello', backT_low='carrello', backB_low='corpo', grip_low='corpo', shadow='corpo', barrel_low='canna', midBox_low='canna',
             mag_low='caricatore', triggerB_low='grilletto', triggerT_low='grilletto', switch_low='comandi')
TINTA = dict(top_low='bianco', back_low='nero', front_low='nero', leftpart_low='acciaio', backT_low='nero', backB_low='fusto', grip_low='fusto', shadow='buio', barrel_low='canna', midBox_low='canna', mag_low='fusto', triggerB_low='nero', triggerT_low='nero', switch_low='grigio')
GIRA = Matrix(((0, -1, 0, YC), (1, 0, 0, -X0), (0, 0, 1, -Z0), (0, 0, 0, 1)))  # davanti (+x del modello) -> +Y di Blender = -z del gioco
MM = Matrix.Scale(S, 4) @ GIRA


def in_metri(o): me = o.data.copy(); me.transform(MM @ o.matrix_world); return me


# ---- etichette dei pezzi sulla texture ----
nomi = list(TINTA); E = np.zeros((L, L), np.uint8); P3 = {}
for i, n in enumerate(nomi):
    me = O[n].data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * [1, -1] + [0, 1]
    T = np.array([t.loops[:] for t in me.loop_triangles]); q = np.round(uv[T] * L * 16).astype(np.int32)
    for t in q: cv2.fillPoly(E, [t.reshape(-1, 1, 2)], i + 1, lineType=cv2.LINE_8, shift=4)
base = E.copy(); d, (iy, ix) = __import__('scipy.ndimage', fromlist=['x']).distance_transform_edt(E == 0, return_indices=True); E = np.where(d < 14, E[iy, ix], E)  # margine attorno alle isole


def leggi(f, dati=True): a = cv2.cvtColor(cv2.imread(os.path.join(TEX, f)), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; return cv2.resize(a, (L, L), interpolation=cv2.INTER_CUBIC) if a.shape[0] != L else a


col, orm, nor = leggi('p509_col2k.png'), leggi('p509_orm.png'), leggi('p509_nor.png'); fino = leggi('p509_col.png')

# ---- via marchi e scritte (rettangoli in frazioni di texture: x0,y0,x1,y1) ----
VIA = [(.092, .312, .142, .402), (.124, .398, .186, .472), (.100, .672, .128, .728), (.516, .578, .546, .722), (.138, .120, .206, .194), (.736, .120, .806, .194)]
m = np.zeros((L, L), np.uint8)
for a, b, c, e in VIA[:4]: m[int(b * L):int(e * L), int(a * L):int(c * L)] = 255
def cura(im, m, r=9): return cv2.inpaint((np.clip(im, 0, 1) * 255).astype(np.uint8), m, r, cv2.INPAINT_TELEA).astype(np.float32) / 255
def liscia(im, m):
    """riempie la maschera con un campo liscio preso dal bordo (push-pull)"""
    w = (m == 0).astype(np.float32); piu = [(im * w[..., None], w)]
    while min(piu[-1][1].shape) > 4: c, q = piu[-1]; piu.append((cv2.pyrDown(c), cv2.pyrDown(q)))
    c, q = piu[-1]; r = c / np.maximum(q, 1e-4)[..., None]
    for c, q in reversed(piu[:-1]): r = cv2.pyrUp(r, dstsize=(q.shape[1], q.shape[0])); k = np.clip(q, 0, 1)[..., None]; r = c / np.maximum(q, 1e-4)[..., None] * k + r * (1 - k)
    return r
m = cv2.dilate(m, np.ones((9, 9), np.uint8))
for im in (nor, orm, col, fino): q = liscia(im, m); im[m > 0] = q[m > 0]
def toppa(ims, guida, x0, y0, x1, y1, raggio=90, bordo=10):
    """copia sull'ovale un pezzo vicino della stessa zigrinatura, scelto perche' il bordo combaci"""
    cx, cy = (x0 + x1) / 2 * L, (y0 + y1) / 2 * L; rx, ry = (x1 - x0) / 2 * L * .84, (y1 - y0) / 2 * L * 1.0; o = np.zeros((L, L), np.uint8); cv2.ellipse(o, (int(cx), int(cy)), (int(rx), int(ry)), 0, 0, 360, 255, -1)
    an = cv2.dilate(o, np.ones((2 * bordo + 1,) * 2, np.uint8)) & ~o; ay, ax = np.nonzero(an); oy, ox = np.nonzero(o); sel = rng.permutation(len(ay))[:1500]; ay, ax = ay[sel], ax[sel]; meglio = (1e9, 0, 0); g = guida[..., :2]
    pieno = cv2.dilate(o, np.ones((5, 5), np.uint8)) > 0
    for dy in range(-raggio * 2, raggio * 2 + 1):
        for dx in range(-raggio * 2, raggio * 2 + 1):
            if (dx / rx) ** 2 + (dy / ry) ** 2 < 3.2 or pieno[ay[0] + dy, ax[0] + dx]: continue
            e = float(np.mean((g[ay[::5] + dy, ax[::5] + dx] - g[ay[::5], ax[::5]]) ** 2))
            if e < meglio[0]: 
                e = float(np.mean((g[ay + dy, ax + dx] - g[ay, ax]) ** 2)) + (.02 if pieno[oy + dy, ox + dx].any() else 0)
                if e < meglio[0]: meglio = (e, dx, dy)
    e, dx, dy = meglio; k = cv2.GaussianBlur((o > 0).astype(np.float32), (0, 0), 2.0)[..., None]
    for im in ims: im[:] = im * (1 - k) + np.roll(im, (-dy, -dx), (0, 1)) * k
    return meglio
for q in VIA[4:]: print('toppa', toppa((nor, orm, col, fino), nor, *q))

# ---- colori ----
def rumore(scala, oct=4, seme=0):
    r = np.random.default_rng(seme); a = np.zeros((L, L), np.float32); k = 1.
    for i in range(oct): n = max(2, int(L / scala * 2 ** i)); a += k * cv2.resize(r.random((min(n, L), min(n, L)), np.float32), (L, L), interpolation=cv2.INTER_CUBIC); k *= .5
    a -= a.min(); return a / a.max()

lum = fino.mean(-1); sat = fino.max(-1) - fino.min(-1); lum2 = col.mean(-1)
def di(n): return E == nomi.index(n) + 1
C, R, M = np.zeros((L, L, 3), np.float32), np.ones((L, L), np.float32), np.zeros((L, L), np.float32); n1, n2, n3 = rumore(300, 5, 1), rumore(40, 4, 2), rumore(6, 2, 3)
ao = np.clip(orm[..., 0], 0, 1); curva = np.clip((cv2.GaussianBlur(ao, (0, 0), 2) - cv2.GaussianBlur(ao, (0, 0), 14)) * 4, 0, 1)
def srgb(*c): return np.array(c, np.float32) / 255
for n, t in TINTA.items():
    k = di(n)
    if t == 'bianco':
        # smalto bianco sporco: dove l'originale era consumato (grigio, poco saturo) affiora il metallo scuro
        gr = np.clip((.115 - sat) / .06, 0, 1) * np.clip((lum - .40) / .12, 0, 1); us = np.clip(gr * (1.15 * n2 + .35) - .42, 0, 1); us = np.clip(us * 2.4, 0, 1)
        sp = np.clip((.545 - lum2) * 3.0, 0, .75) * (.45 + .7 * n1); graffi = np.clip((lum2 - cv2.GaussianBlur(lum2, (0, 0), 3)) * 9, -.6, .6)
        b = srgb(233, 235, 238) * (.965 + .06 * n1[..., None]) * (1 + .03 * graffi[..., None]); b = b * (1 - sp[..., None]) + srgb(122, 121, 119) * sp[..., None]; met = srgb(92, 92, 94) * (.8 + .5 * n2[..., None])
        c = b * (1 - us[..., None]) + met * us[..., None]; r = .47 + .12 * n1 + .10 * sp - .05 * n3; r = r * (1 - us) + (.34 + .2 * n2) * us; g = us * .95
    elif t in ('nero', 'canna'):
        ed = np.clip((lum2 - .36) * 4, 0, 1) * (.4 + .8 * n2); ed = np.clip(ed, 0, 1); c = srgb(27, 27, 29) * (.85 + .35 * n1[..., None]); c = c * (1 - ed[..., None] * .75) + srgb(118, 116, 113) * ed[..., None] * .75
        r = (.36 if t == 'canna' else .46) + .14 * n1 + .08 * n3 - .10 * ed; g = np.full((L, L), .92, np.float32)
    elif t == 'grigio': ed = np.clip((lum2 - .34) * 3, 0, 1); c = srgb(150, 149, 146) * (.80 + .26 * n1[..., None] + .16 * ed[..., None]); r = .42 + .16 * n1; g = np.full((L, L), .85, np.float32)
    elif t == 'acciaio': c = srgb(122, 121, 119) * (.75 + .4 * n1[..., None]); r = .36 + .2 * n2; g = np.full((L, L), .95, np.float32)
    elif t == 'buio': c = np.full((L, L, 3), .035, np.float32); r = np.full((L, L), .9, np.float32); g = np.zeros((L, L), np.float32)
    else:
        ed = np.clip((lum - cv2.GaussianBlur(lum, (0, 0), 12)) * 5, 0, 1); po = np.clip((n1 - .52) * 2.2, 0, 1); c = srgb(33, 33, 35) * (.86 + .3 * n1[..., None]) + srgb(40, 38, 35) * (ed * .55 + po * .20)[..., None]
        r = .60 + .14 * n1 + .06 * n3 - .16 * np.clip(curva, 0, 1); g = np.zeros((L, L), np.float32)
    C[k], R[k], M[k] = np.broadcast_to(c, C.shape)[k], np.broadcast_to(r, R.shape)[k], np.broadcast_to(g, M.shape)[k]
C *= (.55 + .45 * np.clip(ao, 0, 1) ** 1.1)[..., None]; C[E == 0] = .1
# grana fine nella normale: smalto e plastica non sono specchi
gx = cv2.Sobel(n3, cv2.CV_32F, 1, 0) * .035; gy = cv2.Sobel(n3, cv2.CV_32F, 0, 1) * .035; f = np.where(np.isin(E, [nomi.index(x) + 1 for x in ('grip_low', 'mag_low')]), 1.6, .55)
nor[..., 0] = np.clip(nor[..., 0] + gx * f, 0, 1); nor[..., 1] = np.clip(nor[..., 1] - gy * f, 0, 1)
# un angolo libero dell'atlante per i pezzi nuovi: tinta unita con grana (ottone, rame, acciaio nero, plastica nera)
os.makedirs(USCITA, exist_ok=True)
esporta.texture(C, f'{USCITA}/pistola_c.webp', L, 90); esporta.texture(nor, f'{USCITA}/pistola_n.webp', L, 88); esporta.texture(np.stack([ao, np.clip(R, .12, 1), M], -1), f'{USCITA}/pistola_orm.webp', L, 86)
cv2.imwrite('/opt/lab/braccia/pistola_c.png', cv2.cvtColor((np.clip(C, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR))

# ---- maglie ----
def oggetto(nome, me, mat): o = bpy.data.objects.new(nome, me); me.materials.clear(); me.materials.append(mat); bpy.context.scene.collection.objects.link(o); return o
def mat(n): m = bpy.data.materials.get(n) or bpy.data.materials.new(n); return m
V = lambda x, y, z: MM @ Vector((x, y, z))
pezzi = {}
for n, g in PEZZO.items():
    me = in_metri(O[n]); bm = bmesh.new(); bm.from_mesh(me)
    if n == 'switch_low':  # leve: carrello (due lati), sgancio del caricatore (due lati), leva di smontaggio
        bm.faces.ensure_lookup_table(); vis = set(); isole = []
        for f0 in bm.faces:
            if f0 in vis: continue
            st = [f0]; vis.add(f0); c = []
            while st:
                a = st.pop(); c.append(a)
                for e in a.edges:
                    for b in e.link_faces:
                        if b not in vis: vis.add(b); st.append(b)
            isole.append(c)
        # isole spezzate dalle cuciture uv: si raggruppano per posizione
        for c in isole:
            p = sum((f.calc_center_median() for f in c), Vector()) / len(c); y, z = p.y / S + X0, p.z / S + Z0; k = 'sgancio' if z < .12 else ('smontaggio' if y > -.05 else 'fermo')
            pezzi.setdefault(k, []).append((n, [f.index for f in c]))
        bm.free(); continue
    bm.free(); pezzi.setdefault(g, []).append((n, None))
fine = {}
for g, l in pezzi.items():
    bm = bmesh.new()
    for n, idx in l:
        me = in_metri(O[n]); b2 = bmesh.new(); b2.from_mesh(me)
        if idx is not None: s = set(idx); bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.index not in s], context='FACES')
        t = bpy.data.meshes.new('t'); b2.to_mesh(t); b2.free(); t2 = t
        for u in t2.uv_layers[1:]: t2.uv_layers.remove(u)
        t2.uv_layers[0].name = 'UVMap'
        # normali: quelle dell'originale, sfumate con angolo
        fine.setdefault(g, []).append(oggetto(g, t2, mat('pistola')))
    bm.free()

# pezzi nuovi, con smussi veri
def nuovo(nome, bm, materiale, liscio=40):
    me = bpy.data.meshes.new(nome); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(liscio))
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    o = oggetto(nome, me, mat(materiale)); fine.setdefault(nome, []).append(o); return o
def tubo(r0, r1, a, b, n=28, ri=None, giri=()):
    """solido di rotazione lungo Y (metri) tra a e b; `giri`: [(y, raggio)] profilo libero"""
    bm = bmesh.new(); prof = list(giri) or [(a, r0), (b, r1)]; an = [[bm.verts.new((r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n))) for k in range(n)] for y, r in prof]
    for p, q in zip(an, an[1:]): [bm.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k])) for k in range(n)]
    return bm, an
def sposta(bm, v): bmesh.ops.translate(bm, verts=bm.verts, vec=v); return bm
asse = Vector((0, 0, (.4495 - Z0) * S)); rb = .0595 * S
bm, an = tubo(0, 0, 0, 0, 28, giri=[((x - X0) * S, r) for x, r in ((-.05, rb * 1.02), (.60, rb * 1.02), (.705, rb))]); nuovo('canna', sposta(bm, asse), 'brunito')
bm, an = tubo(0, 0, 0, 0, 18, giri=[((x - X0) * S, .0028) for x, r in ((-.05, 0), (.64, 0))]); nuovo('canna', sposta(bm, Vector((0, 0, (.30 - Z0) * S))), 'brunito')

def scatola(cx, cy, cz, dx, dy, dz, smusso, segm=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, verts=bm.verts, vec=(dx, dy, dz)); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=smusso, segments=segm, profile=.5, affect='EDGES', clamp_overlap=True); bmesh.ops.translate(bm, verts=bm.verts, vec=(cx, cy, cz)); return bm
# caricatore: corpo in lamiera, inclinato come l'impugnatura, con labbra e due cartucce in vista
inc = math.radians(17.2); altezza = .108; IM = Matrix.Translation(V(-.5378, YC, -.53)) @ Matrix.Rotation(-inc, 4, 'X')
bm = scatola(0, 0, altezza / 2, .0215, .0335, altezza, .0035, 3); bmesh.ops.transform(bm, matrix=IM, verts=bm.verts); nuovo('caricatore', bm, 'brunito')
def cartuccia(m, r=.00485, lung=.0291):
    pr = [(0, 0), (0, r * .96), (.0009, r), (.0011, r * .86), (.0019, r * .86), (.0022, r), (.0185, r * .97), (.0190, r * .93)]; bm, an = tubo(0, 0, 0, 0, 20, giri=[(y, max(x, 1e-5)) for y, x in pr]); bmesh.ops.transform(bm, matrix=m, verts=bm.verts); nuovo('caricatore', bm, 'ottone')
    pr = [(.0188, r * .92), (.0215, r * .90), (.0245, r * .76), (.0270, r * .50), (.0287, r * .20), (.0291, 1e-5)]; bm, an = tubo(0, 0, 0, 0, 20, giri=pr); bmesh.ops.transform(bm, matrix=m, verts=bm.verts); nuovo('caricatore', bm, 'rame')
for k, (x, z) in enumerate(((.0022, altezza + .0030), (-.0026, altezza - .0055))): cartuccia(IM @ Matrix.Translation((x, -.0148, z)) @ Matrix.Rotation(math.radians(6), 4, 'X'))
for sx in (-1, 1): bm = scatola(sx * .0088, .001, altezza + .0012, .0026, .030, .0058, .0011, 2); bmesh.ops.transform(bm, matrix=IM, verts=bm.verts); nuovo('caricatore', bm, 'brunito')
# coda di castoro e cane ad anello
def profilo(punti, spess, smusso, nome, materiale, buco=None, segm=2):
    """lastra: contorno nel piano (y,z) in metri, spessore lungo x"""
    bm = bmesh.new(); v = [bm.verts.new((-spess / 2, y, z)) for y, z in punti]; f = bm.faces.new(v)
    if buco: pass
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[x for x in r['geom'] if isinstance(x, bmesh.types.BMVert)], vec=(spess, 0, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .6], offset=smusso, segments=segm, profile=.6, affect='EDGES', clamp_overlap=True); return bm
retro = (-.713 - X0) * S; zc = (.372 - Z0) * S  # faccia posteriore del carrello
cy_, cz_ = retro - .0030, zc + .0066; N = 44; cn = []  # centro dell'anello
for k in range(N):  # cane ad anello col becco zigrinato
    a = 2 * math.pi * k / N; r = .0052 + .0021 * max(0, math.cos(a - math.radians(128))) ** 5; cn.append((cy_ + r * math.cos(a), cz_ + r * math.sin(a)))
bm = bmesh.new(); est = [bm.verts.new((-.0036, y, z)) for y, z in cn]; inn = [bm.verts.new((-.0036, cy_ + .0021 * math.cos(2 * math.pi * k / N), cz_ + .0021 * math.sin(2 * math.pi * k / N))) for k in range(N)]
fc = [bm.faces.new((est[k], est[(k + 1) % N], inn[(k + 1) % N], inn[k])) for k in range(N)]; r = bmesh.ops.extrude_face_region(bm, geom=fc); bmesh.ops.translate(bm, verts=[x for x in r['geom'] if isinstance(x, bmesh.types.BMVert)], vec=(.0072, 0, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .9], offset=.0006, segments=2, profile=.6, affect='EDGES', clamp_overlap=True); nuovo('cane', bm, 'brunito')
bm = scatola(0, cy_ + .0018, zc - .0012, .0068, .0072, .0110, .0012, 3); nuovo('cane', bm, 'brunito')
for k in range(4): a = math.radians(108 + 14 * k); bm = scatola(0, 0, 0, .0074, .0005, .0011, .0002, 1); bmesh.ops.transform(bm, matrix=Matrix.Translation((0, cy_ + .0071 * math.cos(a) * (1 - .05 * abs(k - 1.5)), cz_ + .0071 * math.sin(a) * (1 - .05 * abs(k - 1.5)))) @ Matrix.Rotation(a - math.pi / 2, 4, 'X'), verts=bm.verts); nuovo('cane', bm, 'brunito')

# ---- fuori ----
MATERIALI = {'pistola': dict(colore='pistola_c.webp', normale='pistola_n.webp', orm='pistola_orm.webp', ruvido=1, metallo=1, normaleForza=1),
             'brunito': dict(tinta=[.022, .022, .024], ruvido=.38, metallo=.95), 'ottone': dict(tinta=[.72, .46, .16], ruvido=.27, metallo=1), 'rame': dict(tinta=[.66, .30, .17], ruvido=.30, metallo=1)}
tutti = []
for g, l in fine.items():
    per = {}
    for o in l: per.setdefault(o.data.materials[0].name, []).append(o)
    for k, (mn, os_) in enumerate(per.items()):
        if len(os_) > 1:
            with bpy.context.temp_override(active_object=os_[0], object=os_[0], selected_objects=os_, selected_editable_objects=os_): bpy.ops.object.join()
        o = os_[0]; o['g'] = g; tutti.append(o)
for o in tutti: o.name = '_' + o.name
def g(x, y, z): p = V(x, y, z); return [round(p.x, 5), round(p.z, 5), round(-p.y, 5)]  # nel sistema del gioco
PUNTI = dict(bocca=g(.898, YC, .4495), mirino_dietro=g(-.585, YC, .588), mirino_davanti=g(.665, YC, .606), espulsione=g(.05, YC - .07, .50), guardia=g(-.005, YC, .075), grilletto=g(-.045, YC, .09), caricatore=g(-.528, YC, -.53),
             corse=dict(carrello=[0, 0, .040], grilletto_perno=g(-.075, YC, .205), grilletto_gradi=16, cane_perno=[0, round(zc - .0045, 5), round(-(retro - .002), 5)], cane_gradi=48, caricatore_asse=[0, round(-math.cos(inc), 5), round(math.sin(inc), 5)]))
for o in tutti: o['pezzo'] = o['g']
esporta.modello(f'{USCITA}/pistola.json', tutti, materiali=MATERIALI, punti=PUNTI, nome='pistola'); print(PUNTI)
