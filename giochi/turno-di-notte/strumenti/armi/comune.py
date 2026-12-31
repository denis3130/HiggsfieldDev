"""Attrezzi per le armi: carica un modello scaricato, lo raddrizza (canna verso +Y di Blender, alto +Z), lo porta in metri, lo divide in isole e lo fotografa."""
import math, os
import numpy as np, bpy
from mathutils import Matrix, Vector
D = '/opt/asset/objaverse/glb/armi/'

def carica(nome):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D + nome + '.glb'); r = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        me = o.data.copy(); me.transform(o.matrix_world); q = bpy.data.objects.new(o.name.split('_low')[0], me); r[q.name] = q
    for o in list(bpy.data.objects):
        if o.name not in {q.name for q in r.values()}: bpy.data.objects.remove(o)
    for q in r.values(): bpy.context.scene.collection.objects.link(q)
    return r
def verti(o): P = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', P); return P.reshape(-1, 3)
def trasforma(ogg, M):
    for o in ogg.values(): o.data.transform(Matrix(M) if not isinstance(M, Matrix) else M)
def telaio(avanti, su):  # matrice che porta avanti -> +Y e su -> +Z
    y = Vector(avanti).normalized(); z = Vector(su); z = (z - y * z.dot(y)).normalized(); x = y.cross(z); return Matrix((x, y, z)).to_4x4()
def isole(o):
    """indice di isola per ogni faccia (i vertici doppi sulle cuciture contano come uno)"""
    P = verti(o); k = np.unique(np.round(P / max(np.ptp(P, 0).max(), 1e-9) * 40000).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); pa = np.arange(k.max() + 1)
    def f(i):
        while pa[i] != i: pa[i] = pa[pa[i]]; i = pa[i]
        return i
    for p in o.data.polygons:
        v = [k[i] for i in p.vertices]
        for a in v[1:]: pa[f(a)] = f(v[0])
    r = np.array([f(k[p.vertices[0]]) for p in o.data.polygons]); return np.unique(r, return_inverse=True)[1].reshape(-1)
def stacca(o, facce, nome):
    """toglie da `o` le facce indicate (maschera) e ne fa un oggetto nuovo"""
    import bmesh
    me = o.data.copy(); q = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(q)
    for ob, tieni in ((q, facce), (o, ~facce)):
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.flatnonzero(~tieni)], context='FACES'); bm.to_mesh(ob.data); bm.free()
    return q
def foto(uscita, viste, W=900, H=600, campioni=24, colori=None):
    """viste: [(da, guarda, larghezza in metri), …]; con `colori` ogni isola ha una tinta e l'elenco si stampa"""
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = campioni; S.cycles.use_denoising = True; S.render.threads_mode = 'FIXED'; S.render.threads = 2; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'AgX' if colori is None else 'Standard'
    if not S.world:
        S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; b = S.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.5, .55, .62, 1); b.inputs[1].default_value = .8
        for p, e, l in (((-1.2, 1, 1.6), 40, .8), ((1.5, -.6, 1.2), 22, .5), ((0, 2, -.8), 8, 1)): L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.size = l; o = bpy.data.objects.new('l', L); o.location = p; o.rotation_euler = (-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.name in S.collection.objects or S.collection.objects.link(c); S.camera = c; r = []
    for i, (da, a, largo) in enumerate(viste):
        d = Vector(a) - Vector(da); c.location = da; c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.data.type = 'ORTHO'; c.data.ortho_scale = largo; c.data.clip_start = .001; S.render.filepath = f'{uscita}_{i}.png'; bpy.ops.render.render(write_still=True); r.append(S.render.filepath)
    return r
def tavola(ogg, uscita, asse, W=1500, dentro=None, scritte=True):
    """Disegno veloce (senza render): ogni isola con la sua tinta e il suo numero. asse: 's' fianco sinistro, 'd' destro, 'a' dall'alto. Ritorna l'elenco delle isole."""
    import cv2, colorsys
    T, C, E = [], [], []; k = 0
    for n, o in ogg.items():
        o.data.calc_loop_triangles(); V = verti(o); I = isole(o); tri = np.array([t.vertices[:] for t in o.data.loop_triangles]); f = np.array([t.polygon_index for t in o.data.loop_triangles])
        for j in range(I.max() + 1):
            q = tri[I[f] == j]; vs = np.unique(q); E.append((k, n, j, len(q), V[vs].min(0), V[vs].max(0), V[vs].mean(0))); T.append(V[q]); C.append(np.full(len(q), k)); k += 1
    T, C = np.concatenate(T), np.concatenate(C); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; u, v, w, seg = {'s': (1, 2, 0, -1), 'd': (1, 2, 0, 1), 'a': (1, 0, 2, 1)}[asse]; lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0)
    if dentro: lo[u], hi[u], lo[v], hi[v] = dentro
    s = (W - 20) / (hi[u] - lo[u]); H = int((hi[v] - lo[v]) * s) + 20; im = np.full((H, W, 3), 200, np.uint8); su = lambda a: (10 + (a - lo[u]) * s if seg < 0 or asse == 'a' else W - 10 - (a - lo[u]) * s)
    for i in np.argsort(T[:, :, w].mean(1) * seg):
        h = (C[i] * .61803) % 1; c = np.array(colorsys.hsv_to_rgb(h, .35 + .5 * ((C[i] * 7) % 5) / 4, .95)) * (.35 + .65 * abs(N[i] @ np.array([.55, .35, .76]))); p = np.stack([su(T[i][:, u]), H - 10 - (T[i][:, v] - lo[v]) * s], 1); cv2.fillConvexPoly(im, np.round(p * 8).astype(np.int32), [int(255 * x) for x in c[::-1]], cv2.LINE_AA, 3)
    if scritte:
        for e in E:
            if e[3] > 30: p = (int(su(e[6][u])) - 8, int(H - 10 - (e[6][v] - lo[v]) * s)); cv2.putText(im, str(e[0]), p, 0, .42, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(im, str(e[0]), p, 0, .42, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(uscita, im); return E

# ---------------- texture: atlante, mappa dei punti veri, pulizia, usura, scritte ----------------
import sys, cv2
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import esporta
TEX = '/opt/lab/armi/tex/'; USCITA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'armi'); CARATTERI = '/opt/asset/caratteri'

def leggi(f, lato=None, ingrandisci=False):
    """immagine RGB 0..1; `ingrandisci`: con la rete (una volta sola, poi resta su disco)"""
    p = TEX + f + '.png'
    if ingrandisci:
        q = f'{TEX}{f}_{lato}.png'
        if not os.path.exists(q): sys.path.insert(0, '/opt/asset/esrgan'); import ingrandisci as I; from PIL import Image; I.ingrandisci(Image.open(p), lato).save(q)
        p = q
    a = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; return cv2.resize(a, (lato, lato), interpolation=cv2.INTER_AREA if a.shape[0] > lato else cv2.INTER_CUBIC).clip(0, 1) if lato and a.shape[0] != lato else a
def liscia(im, m):
    """riempie la maschera con un campo liscio preso dal bordo"""
    w = (~m).astype(np.float32); P = [(im * w[..., None], w)]
    while min(P[-1][1].shape) > 4: c, q = P[-1]; P.append((cv2.pyrDown(c), cv2.pyrDown(q)))
    c, q = P[-1]; r = c / np.maximum(q, 1e-4)[..., None]
    for c, q in reversed(P[:-1]): r = cv2.pyrUp(r, dstsize=(q.shape[1], q.shape[0])); k = np.clip(q, 0, 1)[..., None]; r = c / np.maximum(q, 1e-4)[..., None] * k + r * (1 - k)
    return r

class Tela:
    """Atlante di una arma: colore C, normale N, ombra/ruvido/metallo O, e per ogni punto la posizione vera P (metri) e la normale vera G."""
    def __init__(s, L, posti, H=None):  # posti: {materiale: (file, x, y, lato, ingrandisci)}
        s.L, s.H, s.posti = L, H or L, posti; s.C, s.N, s.O = (np.zeros((s.H, L, 3), np.float32) for _ in range(3)); s.N[:] = (.5, .5, 1)
        for f, x, y, l, ing in posti.values():
            if not f: continue
            for a, k in ((s.C, 'c'), (s.N, 'n'), (s.O, 'orm')): a[y:y + l, x:x + l] = leggi(f'{f}_{k}', l, ing and k == 'c')
    def uv(s, o):
        """porta le UV dell'oggetto (che ha ancora i materiali di partenza) nell'atlante"""
        me = o.data; n = len(me.loops); u = np.empty(n * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2).astype(np.float64); nomi = [m.name for m in me.materials]
        for x in list(me.uv_layers)[1:]: me.uv_layers.remove(x)
        for p in me.polygons:
            i = range(p.loop_start, p.loop_start + p.loop_total); _, x, y, l, _ = s.posti[nomi[p.material_index]]; q = u[i]; q = q - np.floor(q.mean(0)); u[i] = np.stack([(q[:, 0] * l + x) / s.L, 1 - ((1 - q[:, 1]) * l + y) / s.H], 1)
        me.uv_layers[0].data.foreach_set('uv', u.astype(np.float32).ravel()); me.uv_layers[0].name = 'UVMap'
    def mappa(s, oggetti, margine=10):
        """per ogni punto della texture: triangolo, posizione, normale, etichetta dell'oggetto"""
        T, U, E, k = [], [], [], 0; s.nomi = []
        for o in oggetti:
            me = o.data; me.calc_loop_triangles(); V = verti(o); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); a = np.array([t.vertices[:] for t in me.loop_triangles]); b = np.array([t.loops[:] for t in me.loop_triangles]); T.append(V[a]); U.append(u[b]); E.append(np.full(len(a), len(s.nomi))); s.nomi.append(o.name)
        T, U, E = np.concatenate(T), np.concatenate(U).astype(np.float64), np.concatenate(E); U = np.stack([U[..., 0] * s.L, (1 - U[..., 1]) * s.H], -1); I = np.full((s.H, s.L), -1, np.int32); q = np.round((U - .5) * 16).astype(np.int32)
        for i in range(len(q)): cv2.fillConvexPoly(I, q[i], i, cv2.LINE_8, 4)
        from scipy.ndimage import distance_transform_edt as dt; s.pieno = I >= 0; d, (iy, ix) = dt(~s.pieno, return_indices=True); J = np.where(d < margine, I[iy, ix], -1); s.m = J >= 0; y, x = np.nonzero(s.m); t = J[y, x]; p = np.stack([x + .5, y + .5], 1); a, b, c = U[t, 0], U[t, 1], U[t, 2]
        D = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1]); D = np.where(np.abs(D) < 1e-9, 1e-9, D); w0 = ((b[:, 1] - c[:, 1]) * (p[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (p[:, 1] - c[:, 1])) / D; w1 = ((c[:, 1] - a[:, 1]) * (p[:, 0] - c[:, 0]) + (a[:, 0] - c[:, 0]) * (p[:, 1] - c[:, 1])) / D; w = np.clip(np.stack([w0, w1, 1 - w0 - w1], 1), -.3, 1.3)
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; s.P, s.G, s.E = np.zeros((s.H, s.L, 3), np.float32), np.zeros((s.H, s.L, 3), np.float32), np.full((s.H, s.L), -1, np.int16); s.P[y, x] = (T[t] * w[..., None]).sum(1); s.G[y, x] = n[t]; s.E[y, x] = E[t]; s.J = J
        e = np.linalg.norm(U[:, 1] - U[:, 0], axis=1); f = np.linalg.norm(T[:, 1] - T[:, 0], axis=1); k = f > 1e-4; s.densita = float(np.median(e[k] / f[k])) / 1000; print('punti per mm', round(s.densita, 2)); return s
    def solo(s, *nomi): return np.isin(s.E, [i for i, n in enumerate(s.nomi) if any(n.startswith(k) for k in nomi)])
    def via(s, x0, y0, x1, y1, mat, margine=3, piatta=False):
        """toglie una scritta: rettangolo in frazioni della texture di partenza. `piatta`: solo il rilievo, su un fianco piano"""
        _, x, y, l, _ = s.posti[mat]
        if piatta: q = (slice(int(y + y0 * l), int(y + y1 * l)), slice(int(x + x0 * l), int(x + x1 * l))); s.N[q] = np.median(s.N[q].reshape(-1, 3), 0); b = 40
        if piatta == 'n': return
        if piatta:
             Q = (slice(max(0, q[0].start - b), q[0].stop + b), slice(max(0, q[1].start - b), q[1].stop + b)); m = np.zeros(s.O[Q].shape[:2], bool); m[q[0].start - Q[0].start:q[0].stop - Q[0].start, q[1].start - Q[1].start:q[1].stop - Q[1].start] = True; r = liscia(s.O[Q], m); s.O[Q][m] = r[m]; return
        m = np.zeros((s.H, s.L), bool); a, b, c, d = int(x + x0 * l) - margine, int(y + y0 * l) - margine, int(x + x1 * l) + margine, int(y + y1 * l) + margine; m[max(0, b):d, max(0, a):c] = True; q = (slice(max(0, b - 90), d + 90), slice(max(0, a - 90), c + 90))
        for im in (s.C, s.N, s.O): r = liscia(im[q], m[q]); im[q][m[q]] = r[m[q]]
    def via3d(s, y0, y1, z0, z1, margine=3, piano=.75):
        """toglie una scritta su un fianco piano dandone il posto sull'arma (metri): vale per i due lati"""
        m = s.m & (np.abs(s.G[..., 0]) > piano) & (s.P[..., 1] > y0) & (s.P[..., 1] < y1) & (s.P[..., 2] > z0) & (s.P[..., 2] < z1); m = cv2.dilate(m.astype(np.uint8), np.ones((margine * 2 + 1,) * 2, np.uint8)) > 0; n, et, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
        for k in range(1, n):
            x, y, w, h, ar = st[k]
            if ar < 60: continue
            b = 40; q = (slice(max(0, y - b), y + h + b), slice(max(0, x - b), x + w + b)); k_ = et[q] == k; s.N[q][k_] = np.median(s.N[q][k_], 0)
            for im in (s.C, s.O): r = liscia(im[q], k_); im[q][k_] = r[k_]
        print('  via3d', n - 1, 'zone', int(m.sum()), 'punti')
    def rumore(s, passo, ottave=4, seme=0, stira=(1, 1, 1)):
        """rumore 0..1 calcolato nello spazio vero (continuo attraverso le cuciture); `passo` in metri"""
        from scipy.ndimage import map_coordinates; r = np.random.default_rng(seme); q = s.P[s.m] / passo * np.array(stira); a = np.zeros(len(q), np.float32); k = 1.; t = 0
        for i in range(ottave): g = r.random((48, 48, 48)).astype(np.float32); a += k * map_coordinates(g, (q * 2 ** i + r.random(3) * 48).T, order=1, mode='grid-wrap'); t += k * k; k *= .55
        a = (a - a.mean()) / a.std(); f = np.zeros((s.H, s.L), np.float32); f[s.m] = 1 / (1 + np.exp(-1.6 * a)); return f
    def spigoli(s, r=1.6):
        """dove la forma sporge (spigoli vivi) e dove rientra: 0..1, 0..1. Letti dalla normale disegnata."""
        n = s.N * 2 - 1; a = cv2.GaussianBlur(n, (0, 0), r); d = cv2.Sobel(a[..., 0], cv2.CV_32F, 1, 0, ksize=3) - cv2.Sobel(a[..., 1], cv2.CV_32F, 0, 1, ksize=3); q = np.percentile(np.abs(d[s.pieno]), 98.5) + 1e-6; d = d / q; return np.clip(d, 0, 1), np.clip(-d, 0, 1)
    def scrivi(s, testo, y, z, alto, lato=-1, font='BarlowCondensed-600', tinta=None, scava=1., larga=None):
        """scritta incisa sul fianco (lato -1 sinistro, +1 destro): centro (y, z) e altezza delle lettere in metri"""
        from PIL import Image, ImageDraw, ImageFont; import glob; f = (glob.glob(f'{CARATTERI}/**/{font}*.ttf', recursive=True) + glob.glob(f'{CARATTERI}/**/*.ttf', recursive=True))[0]; F = ImageFont.truetype(f, 160); b = F.getbbox(testo); im = Image.new('L', (b[2] - b[0] + 40, b[3] - b[1] + 40)); ImageDraw.Draw(im).text((20 - b[0], 20 - b[1]), testo, font=F, fill=255); a = np.asarray(im, np.float32) / 255; k = (b[3] - b[1]) / alto; a = cv2.GaussianBlur(a, (0, 0), max(.8, k / (s.densita * 1000) * .45))
        m = s.m & (s.G[..., 0] * lato > .75) & (np.abs(s.P[..., 1] - y) < a.shape[1] / k / 2) & (np.abs(s.P[..., 2] - z) < a.shape[0] / k / 2)
        if not m.any(): print('scritta fuori:', testo); return
        u = a.shape[1] / 2 + (s.P[..., 1][m] - y) * k * lato; v = a.shape[0] / 2 - (s.P[..., 2][m] - z) * k; w = cv2.remap(a, u.astype(np.float32).reshape(-1, 1), v.astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR).ravel(); W = np.zeros((s.H, s.L), np.float32); W[m] = w; s.scava(W, .55 * scava)
        if tinta is not None: s.C[m] = s.C[m] * (1 - w[:, None]) + np.array(tinta, np.float32) * w[:, None]
        else: s.C[m] *= 1 - .45 * w[:, None]
        s.O[..., 1][m] = np.clip(s.O[..., 1][m] + .18 * w, 0, 1); print('scritta', testo, 'punti', int((w > .5).sum()))
    def scava(s, W, forza):
        """incide nella normale un'altezza W (1 = in fondo)"""
        gx = cv2.Sobel(W, cv2.CV_32F, 1, 0, ksize=3) * forza; gy = cv2.Sobel(W, cv2.CV_32F, 0, 1, ksize=3) * forza; n = s.N * 2 - 1; n[..., 0] += gx; n[..., 1] -= gy; n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6; s.N[:] = n * .5 + .5
    def grana(s, forza=.05, sigma=.7, seme=9):
        """grana finissima (un punto di texture): plastica stampata, acciaio sabbiato"""
        w = cv2.GaussianBlur(np.random.default_rng(seme).standard_normal((s.H, s.L)).astype(np.float32), (0, 0), sigma); w /= w.std(); s.scava(w * s.m, forza * .125); return w
    def salva(s, nome, q=(88, 86, 84), lato=None):
        f = ~s.m
        for a in (s.C, s.O): a[f] = a[s.m].mean(0)  # fuori dai pezzi tinta unita: pesa meno e non sbava
        s.N[f] = (.5, .5, 1); os.makedirs(USCITA, exist_ok=True); esporta.texture(np.clip(s.C, 0, 1), f'{USCITA}/{nome}_c.webp', lato, q[0]); esporta.texture(np.clip(s.N, 0, 1), f'{USCITA}/{nome}_n.webp', lato, q[1]); esporta.texture(np.clip(s.O, 0, 1), f'{USCITA}/{nome}_orm.webp', lato, q[2]); print({k: round(os.path.getsize(f'{USCITA}/{nome}_{k}.webp') / 1e3) for k in ('c', 'n', 'orm')}, 'KB')

def materiale(o, nome): o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get(nome) or bpy.data.materials.new(nome)); [setattr(p, 'material_index', 0) for p in o.data.polygons]; return o
def unisci(os_):
    if len(os_) > 1:
        with bpy.context.temp_override(active_object=os_[0], object=os_[0], selected_objects=os_, selected_editable_objects=os_): bpy.ops.object.join()
    return os_[0]
def tubo(giri, n=32):
    """solido di rotazione attorno a Y: giri = [(y, raggio)] in metri"""
    import bmesh; bm = bmesh.new(); an = [[bm.verts.new((max(r, 1e-5) * math.cos(2 * math.pi * k / n), y, max(r, 1e-5) * math.sin(2 * math.pi * k / n))) for k in range(n)] for y, r in giri]
    for p, q in zip(an, an[1:]): [bm.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k])) for k in range(n)]
    return bm
def nuovo(nome, bm, mat, liscio=35, sposta=(0, 0, 0)):
    import bmesh; bmesh.ops.translate(bm, verts=bm.verts, vec=sposta); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(liscio)); me.uv_layers.new(name='UVMap'); o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return materiale(o, mat)
def gioco(p): return [round(float(p[0]), 5), round(float(p[2]), 5), round(-float(p[1]), 5)]
def scrivi_modello(nome, pezzi, materiali, punti):
    """pezzi: {nome del pezzo: [oggetti]}"""
    tutti = []
    for g, l in pezzi.items():
        per = {}
        for o in l: per.setdefault(o.data.materials[0].name, []).append(o)
        for os_ in per.values(): o = unisci(os_); o['pezzo'] = g; tutti.append(o)
    return esporta.modello(f'{USCITA}/{nome}.json', tutti, materiali=materiali, punti=punti, nome=nome)
def pbr(nome, **k): return dict(colore=f'{nome}_c.webp', normale=f'{nome}_n.webp', orm=f'{nome}_orm.webp', ruvido=1, metallo=1, normaleForza=1, **k)
