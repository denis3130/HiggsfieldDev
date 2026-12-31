"""Costruisce una scena di prova con le stesse regole di quella vera (CONTRATTO §8): muri, pavimenti, soffitti, arredi semplici, luci di mappa.json, luna.

    bl strumenti/luce/scena_prova.py [uscita.blend] [stanza,stanza,…]      (senza elenco: tutto l'ospedale)
"""
import json, math, os, random, sys
import bpy
import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI))
sys.path.insert(0, os.path.dirname(QUI))
USCITA = sys.argv[1] if len(sys.argv) > 1 else '/opt/lab/luce/prova/ospedale.blend'
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
CART = os.path.join(os.path.dirname(os.path.abspath(USCITA)), 'texture'); os.makedirs(CART, exist_ok=True)
M = json.load(open(os.path.join(GIOCO, 'dati', 'mappa.json')))
STANZE = {s['id']: s for s in M['stanze']}
caso = random.Random(7); rng = np.random.default_rng(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scena = bpy.context.scene


# ---- texture di prova: piccole, ripetibili, coi tre file del contratto (_c, _n, _orm) ----
def rumore(n, ottave, seme=0):
    r = np.random.default_rng(seme); s = np.zeros((n, n))
    for o in ottave:
        k = max(2, n // o); a = r.random((o, o)); im = Image.fromarray((np.pad(a, 1, mode='wrap') * 255).astype(np.uint8)).resize((k * (o + 2), k * (o + 2)), Image.BICUBIC)
        b = np.asarray(im, float)[k:k + n, k:k + n] / 255; s += np.pad(b, ((0, n - b.shape[0]), (0, n - b.shape[1])), mode='edge') / len(ottave)
    return s


def normali(h, forza):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * forza; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * forza
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5


def salva(nome, colore, altezza, forza, ruvido, metallo=0.):
    n = colore.shape[0]; ro = np.broadcast_to(ruvido, (n, n))
    for s, a in (('c', colore), ('n', normali(altezza, forza)), ('orm', np.stack([np.ones((n, n)), ro, np.full((n, n), metallo)], -1))):
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(CART, f'{nome}_{s}.webp'), quality=90)


def prepara_texture(n=512):
    g = rumore(n, (4, 9, 23, 64), 1); f = rumore(n, (128, 256), 2)
    salva('linoleum', np.stack([.42 + .10 * g + .10 * (f - .5), .50 + .10 * g + .10 * (f - .5), .49 + .10 * g + .09 * (f - .5)], -1), f, .15, .22 + .22 * g + .08 * f)
    m = np.ones((n, n)); l = 5; k = n // 4
    for i in range(4): m[i * k:i * k + l] = 0; m[:, i * k:i * k + l] = 0
    h = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((n, n)), float) / 255
    salva('piastrella', np.stack([.70 * h + .33 * (1 - h) + .06 * (g - .5), .76 * h + .33 * (1 - h) + .06 * (g - .5), .73 * h + .30 * (1 - h) + .06 * (g - .5)], -1), h + .02 * f, 2.2, .12 + .55 * (1 - h) + .10 * g)
    salva('intonaco', np.stack([.66 + .10 * (g - .5), .67 + .10 * (g - .5), .62 + .10 * (g - .5)], -1), f + g, .5, .62 + .15 * f)
    q = np.ones((n, n)); q[:7] = 0; q[:, :7] = 0; q[n // 2:n // 2 + 7] = 0; q[:, n // 2:n // 2 + 7] = 0; buchi = (f > .74) * 1.
    salva('controsoffitto', np.stack([(.74 - .25 * buchi) * q + .45 * (1 - q)] * 3, -1), q - .4 * buchi, 1.2, .85)
    salva('metallo', np.stack([.56 + .05 * f] * 3, -1), f, .1, .30 + .15 * g, 1.)
    w = rumore(n, (3, 5), 5); v = .5 + .5 * np.sin((np.arange(n)[:, None] / n * 40 + w * 18)); salva('legno', np.stack([.42 + .16 * v, .27 + .12 * v, .16 + .07 * v], -1), v, .3, .45 + .1 * v)
    salva('stoffa', np.stack([.30 + .05 * f, .44 + .05 * f, .50 + .05 * f], -1), f, .8, np.full((n, n), .92))
    # decalcomania: macchia scura con trasparenza
    yy, xx = np.mgrid[0:256, 0:256] / 255. - .5; r = np.hypot(xx, yy); ang = np.arctan2(yy, xx); bordo = .30 + .06 * np.sin(ang * 5 + 1) + .04 * np.sin(ang * 11); a = np.clip((bordo - r) / .03, 0, 1)
    for i in range(26): x, y, s = rng.uniform(-.45, .45), rng.uniform(-.45, .45), rng.uniform(.004, .03); a = np.maximum(a, np.clip((s - np.hypot(xx - x, yy - y)) / .006, 0, 1))
    Image.fromarray((np.stack([np.full_like(a, .23), np.full_like(a, .015), np.full_like(a, .012), a * .93], -1) * 255).astype(np.uint8), 'RGBA').save(os.path.join(CART, 'sangue_c.webp'), quality=92)


prepara_texture()
MAT = {}


def materiale(nome, tex=None, tinta=(1, 1, 1), ruvido=1., metallo=0., passo=1., alfa=False, luce=None):
    if nome in MAT: return MAT[nome][0]
    m = bpy.data.materials.new('prova_' + nome); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    def img(f, dati): t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(CART, f), check_existing=True); t.image.colorspace_settings.name = 'Non-Color' if dati else 'sRGB'; return t
    b.inputs['Base Color'].default_value = (*tinta, 1); b.inputs['Roughness'].default_value = ruvido; b.inputs['Metallic'].default_value = metallo
    if tex:
        c = img(tex + '_c.webp', False)
        if tinta != (1, 1, 1):
            x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; e = [s for s in x.inputs if s.type == 'RGBA']; L.new(c.outputs['Color'], e[0]); e[1].default_value = (*tinta, 1); L.new([s for s in x.outputs if s.type == 'RGBA'][0], b.inputs['Base Color'])
        else: L.new(c.outputs['Color'], b.inputs['Base Color'])
        if alfa: L.new(c.outputs['Alpha'], b.inputs['Alpha'])
        else:
            s = N.new('ShaderNodeSeparateColor'); L.new(img(tex + '_orm.webp', True).outputs['Color'], s.inputs[0]); L.new(s.outputs['Green'], b.inputs['Roughness']); L.new(s.outputs['Blue'], b.inputs['Metallic'])
            n = N.new('ShaderNodeNormalMap'); L.new(img(tex + '_n.webp', True).outputs['Color'], n.inputs['Color']); L.new(n.outputs[0], b.inputs['Normal'])
    if luce: b.inputs['Emission Color'].default_value = (*luce[0], 1); b.inputs['Emission Strength'].default_value = luce[1]; b.inputs['Base Color'].default_value = (.02, .02, .02, 1)
    MAT[nome] = (m, passo); return m


materiale('linoleum', 'linoleum', passo=1.5); materiale('piastrella', 'piastrella', passo=.8); materiale('intonaco', 'intonaco', passo=2.); materiale('controsoffitto', 'controsoffitto', passo=1.2)
materiale('metallo', 'metallo', passo=.6); materiale('legno', 'legno', passo=.7); materiale('stoffa', 'stoffa', passo=.4); materiale('sangue', 'sangue', passo=1, alfa=True, ruvido=.25)
materiale('telaio', tinta=(.55, .57, .58), ruvido=.35); materiale('asfalto', tinta=(.05, .05, .055), ruvido=.8); materiale('vernice_rossa', tinta=(.42, .03, .025), ruvido=.3)
materiale('neon', luce=((.86, .97, 1.), 13.)); materiale('uscita', luce=((.06, 1., .35), 5.)); materiale('schermo', luce=((.25, .8, .5), 2.2))


def B(x, y, z): return (x, -z, y)  # dal gioco a Blender


def oggetto(nome, stanza, verti, facce, mat, uv=None, **extra):
    """verti in coordinate del gioco. uv per vertice di ogni faccia, altrimenti proiezione dal lato giusto in metri/passo."""
    me = bpy.data.meshes.new(nome); me.from_pydata([B(*v) for v in verti], [], [list(f) for f in facce]); me.materials.append(MAT[mat][0]); passo = MAT[mat][1]
    u = me.uv_layers.new(name='UVMap'); me.update()
    for p in me.polygons:
        n = p.normal
        for k, li in enumerate(p.loop_indices):
            if uv: u.data[li].uv = uv[p.index][k]; continue
            c = me.vertices[me.loops[li].vertex_index].co; a = max(range(3), key=lambda i: abs(n[i]))
            q = (c.y, c.z) if a == 0 else ((c.x, c.z) if a == 1 else (c.x, c.y)); u.data[li].uv = (q[0] / passo, q[1] / passo)
    ob = bpy.data.objects.new(nome, me); scena.collection.objects.link(ob)
    if stanza: ob['stanza'] = stanza
    for k, v in extra.items(): ob[k] = v
    return ob


def scatola(nome, stanza, x0, y0, z0, x1, y1, z1, mat, smusso=0., **extra):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]  # indice = 4x+2y+z
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]  # -x +x -y +y -z +z, girate in fuori
    ob = oggetto(nome, stanza, v, f, mat, **extra)
    me = ob.data; c = np.mean([p.center[:] for p in me.polygons], 0)
    if any(np.dot(np.array(p.center[:]) - c, p.normal) < 0 for p in me.polygons): me.flip_normals()
    if smusso:
        b = ob.modifiers.new('smusso', 'BEVEL'); b.width = smusso; b.segments = 2; b.harden_normals = True
    return ob


def cilindro(nome, stanza, x, z, y0, y1, r, mat, lati=20, **extra):
    v, f = [], []
    for k in range(lati): a = 2 * math.pi * k / lati; v += [(x + r * math.cos(a), y0, z + r * math.sin(a)), (x + r * math.cos(a), y1, z + r * math.sin(a))]
    for k in range(lati): a, b = 2 * k, 2 * ((k + 1) % lati); f.append((a, a + 1, b + 1, b))
    f += [tuple(2 * k for k in range(lati)), tuple(2 * k + 1 for k in reversed(range(lati)))]
    ob = oggetto(nome, stanza, v, f, mat, **extra); me = ob.data
    c = np.mean([p.center[:] for p in me.polygons], 0)
    if np.dot(np.array(me.polygons[0].center[:]) - c, me.polygons[0].normal) < 0: me.flip_normals()
    for p in me.polygons[:lati]: p.use_smooth = True
    return ob


def dentro(id): return id and (SOLO is None or id in SOLO)


# ---- guscio ----
PAV = dict(corridoio='linoleum', trasversale='linoleum'); PARETE = dict(operatoria='piastrella', caldaia='intonaco', farmacia='intonaco')
for id, s in STANZE.items():
    if not dentro(id): continue
    x0, x1, z0, z1, h = s['x0'], s['x1'], s['z0'], s['z1'], s['h']
    oggetto(f'pavimento_{id}', id, [(x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)], [(0, 1, 2, 3)], PAV.get(id, 'linoleum'))
    oggetto(f'soffitto_{id}', id, [(x0, h, z0), (x1, h, z0), (x1, h, z1), (x0, h, z1)], [(0, 1, 2, 3)], 'controsoffitto')
for i, m in enumerate(M['muri']):
    X = m['asse'] == 'x'; s = m['s'] / 2; P = (lambda t, y, n: (t, y, n)) if X else (lambda t, y, n: (n, y, t))
    for lato, id in ((-1, m['prima']), (1, m['dopo'])):
        if not dentro(id): continue
        n = m['q'] + lato * s; y1 = min(m['y1'], STANZE[id]['h'] + .05); fascia = 1.4 if id in ('degenza', 'ambulatorio', 'atrio') else 9
        # fascia di piastrelle in basso: stesso piano, un altro materiale
        for y0, yb, mat in ((m['y0'], min(y1, fascia), 'piastrella' if fascia < 9 else PARETE.get(id, 'intonaco')), (max(m['y0'], fascia), y1, 'intonaco')):
            if yb - y0 < 1e-6: continue
            q = [P(m['a'], y0, n), P(m['b'], y0, n), P(m['b'], yb, n), P(m['a'], yb, n)]
            ob = oggetto(f'muro_{i}_{id}_{y0:.1f}', id, q, [(0, 1, 2, 3)], mat); v = (0, -lato, 0) if X else (lato, 0, 0)
            if sum(a * b for a, b in zip(ob.data.polygons[0].normal, v)) < 0: ob.data.flip_normals()
# imbotti (spessore dei muri attorno alle aperture): meta' per stanza
for o in M['aperture']:
    X = o['asse'] == 'x'; q = o['z'] if X else o['x']; c = o['x'] if X else o['z']; a, b = c - o['l'] / 2, c + o['l'] / 2; y0, y1 = o['d'], o['d'] + o['h']
    esterno = o['tipo'] in ('entrata', 'finestra'); s = .15 if esterno else .1; P = (lambda t, y, n: (t, y, n)) if X else (lambda t, y, n: (n, y, t))
    for lato, id in ((-1, o['tra'][0]), (1, o['tra'][1])):
        if esterno and not id: continue
        if not dentro(id): continue
        n0, n1 = (q, q + lato * s) if not esterno else (q - lato * s, q + lato * s)
        for nome, p, n in (('sx', [P(a, y0, n0), P(a, y0, n1), P(a, y1, n1), P(a, y1, n0)], P(1, 0, 0)), ('dx', [P(b, y0, n0), P(b, y0, n1), P(b, y1, n1), P(b, y1, n0)], P(-1, 0, 0)),
                           ('su', [P(a, y1, n0), P(b, y1, n0), P(b, y1, n1), P(a, y1, n1)], (0, -1, 0)), *([('giu', [P(a, y0, n0), P(b, y0, n0), P(b, y0, n1), P(a, y0, n1)], (0, 1, 0))] if y0 > 0 else [])):
            ob = oggetto(f'imbotte_{o["id"]}_{id}_{nome}', id, p, [(0, 1, 2, 3)], 'intonaco'); v = B(*n)
            if sum(i * j for i, j in zip(ob.data.polygons[0].normal, v)) < 0: ob.data.flip_normals()
        # telaio della finestra e assi inchiodate (mobili)
        if esterno:
            t = .05; e = q - lato * .06
            def pezzo(nome, ta, ya, tb, yb, sp, mat, m=e, **k):
                p, r = P(ta, ya, m - sp), P(tb, yb, m + sp); scatola(nome, id, min(p[0], r[0]), p[1], min(p[2], r[2]), max(p[0], r[0]), r[1], max(p[2], r[2]), mat, **k)
            for k, (ta, ya, tb, yb) in enumerate(((a, y0, a + t, y1), (b - t, y0, b, y1), (a, y0, b, y0 + t), (a, y1 - t, b, y1), (c - t / 2, y0, c + t / 2, y1))): pezzo(f'telaio_{o["id"]}_{k}', ta, ya, tb, yb, .03, 'telaio')
            for k in range(o.get('assi', 0)):
                y = y0 + (k + .5) * (y1 - y0) / o['assi']; pezzo(f'asse_{o["id"]}_{k}', a - .08, y - .065, b + .08, y + .065, .012, 'legno', q + lato * (s + .02), mobile=1, apertura=o['id'], indice=k)
    if o['tipo'] == 'porta' and any(dentro(i) for i in o['tra']):
        due = o['l'] > 1.6; larg = o['l'] / (2 if due else 1)
        for k in range(2 if due else 1):
            p, r = P(a + k * larg + .01, .01, q - .022), P(a + (k + 1) * larg - .01, o['h'] - .01, q + .022)
            scatola(f'anta_{o["id"]}_{k}', next(i for i in o['tra'] if dentro(i)), min(p[0], r[0]), p[1], min(p[2], r[2]), max(p[0], r[0]), r[1], max(p[2], r[2]), 'telaio', mobile=1, apertura=o['id'], indice=k)

# ---- arredi semplici ----
def letto(id, x, z):
    scatola(f'letto_{x}_{z}', id, x - .45, .42, z - 1., x + .45, .60, z + 1., 'stoffa', .04); scatola(f'letto_t_{x}_{z}', id, x - .47, .30, z - 1.04, x + .47, .42, z + 1.04, 'telaio', .01); scatola(f'letto_s_{x}_{z}', id, x - .46, .42, z - 1.08, x + .46, 1.02, z - 1.04, 'legno', .01)
    for i, (dx, dz) in enumerate(((-.4, -.95), (.4, -.95), (-.4, .95), (.4, .95))): cilindro(f'letto_g{i}_{x}_{z}', id, x + dx, z + dz, 0, .3, .025, 'metallo', 12)
if dentro('atrio'):
    scatola('banco', 'atrio', -3.2, 0, 1.4, -1.6, 1.08, 2.2, 'legno', .012); scatola('banco_p', 'atrio', -3.3, 1.08, 1.3, -1.5, 1.12, 2.3, 'telaio', .008)
    for i in range(5): scatola(f'sedia_{i}', 'atrio', 3.2 + i * .62, .38, 5.6, 3.7 + i * .62, .44, 6.1, 'vernice_rossa', .015); scatola(f'sedia_s_{i}', 'atrio', 3.2 + i * .62, .44, 6.06, 3.7 + i * .62, .88, 6.11, 'vernice_rossa', .015)
    scatola('sedie_barra', 'atrio', 3.2, .30, 5.8, 6.3, .36, 5.86, 'metallo'); [cilindro(f'sedie_g{i}', 'atrio', x, 5.83, 0, .3, .03, 'metallo') for i, x in enumerate((3.5, 6.0))]
    scatola('schermo_c', 'atrio', -2.7, 1.3, 1.9, -2.2, 1.62, 1.94, 'telaio', .006); scatola('schermo_v', 'atrio', -2.68, 1.32, 1.895, -2.22, 1.60, 1.90, 'schermo')
    for i, x in enumerate((-5, 5)): cilindro(f'colonna_{i}', 'atrio', x, 5.5, 0, 3.65, .22, 'intonaco', 40)
if dentro('corridoio'):
    scatola('carrello', 'corridoio', .9, .12, -6.6, 1.5, .95, -5.7, 'metallo', .01); scatola('panca', 'corridoio', -1.65, .40, -4.4, -1.2, .46, -2.8, 'legno', .01)
    for i, z in enumerate((-4.2, -3.0)): scatola(f'panca_g{i}', 'corridoio', -1.6, 0, z - .03, -1.25, .4, z + .03, 'metallo')
    [scatola(f'corrimano_{i}', 'corridoio', x - .03, .88, -15.8, x + .03, 1.0, -.4, 'legno', .012) for i, x in enumerate((-1.62, 1.62))]; cilindro('tubo', 'corridoio', 1.45, -10.5, 0, 2.8, .06, 'vernice_rossa', 20)
if dentro('ambulatorio'): letto('ambulatorio', 8.6, -5.4); scatola('scrivania', 'ambulatorio', 2.2, .7, -5.8, 3.0, .74, -4.2, 'legno', .006); scatola('scrivania_g', 'ambulatorio', 2.25, 0, -5.7, 2.9, .7, -5.2, 'telaio', .006); scatola('armadio', 'ambulatorio', 2.0, 0, -1.4, 2.5, 1.9, -.3, 'metallo', .008)
if dentro('degenza'): [letto('degenza', x, z) for x in (-11.4, -8.4, -5.4) for z in (-28.6,)] and [letto('degenza', x, -21.0) for x in (-9.5, -2.0)]
if dentro('operatoria'): scatola('tavolo_op', 'operatoria', 5.2, .75, -26.6, 5.8, .88, -24.6, 'stoffa', .03); cilindro('tavolo_g', 'operatoria', 5.5, -25.6, 0, .75, .16, 'metallo', 28); scatola('mobile_op', 'operatoria', 1.3, 0, -29.6, 3.6, 1.0, -29.1, 'metallo', .008)
if dentro('caldaia'): cilindro('caldaia', 'caldaia', -8.6, -1.4, 0, 2.2, .55, 'vernice_rossa', 40); scatola('quadro', 'caldaia', -3.2, .6, -6.88, -2.2, 1.9, -6.6, 'telaio', .008)
if dentro('farmacia'): [scatola(f'scaffale_{i}_{j}', 'farmacia', -9.4 + i * 1.9, .1 + j * .45, -14.6, -8.0 + i * 1.9, .13 + j * .45, -14.1, 'metallo') for i in range(4) for j in range(5)]
if dentro('radiologia'): scatola('lettino_r', 'radiologia', 6.2, .7, -13.0, 7.0, .8, -10.8, 'stoffa', .03); scatola('macchina_r', 'radiologia', 6.3, 0, -13.6, 6.9, 2.2, -13.1, 'telaio', .03)

# arredi veri del gioco, se ci sono gia': copie girate, per provare i modelli ripetuti
def arredo(nome, id, posti):
    f = os.path.join(GIOCO, 'assets', 'arredi', nome + '.json')
    if not dentro(id) or not os.path.exists(f): return
    import importa
    for o in importa.modello(f, 'arredo_'):
        for k, (x, z, giro) in enumerate(posti):
            c = o if k == 0 else o.copy(); k == 0 or scena.collection.objects.link(c); c.name = f'{nome}_{o.name}_{id}_{k}'; c.location = B(x, 0, z); c.rotation_euler = (0, 0, math.radians(giro)); c['stanza'] = id
arredo('sedia', 'atrio', [(-6.6, 3.2, 20), (-7.6, 3.0, -35), (-7.2, 4.6, 170), (6.2, 2.2, 75)]); arredo('schedario', 'atrio', [(-9.2, 1.2, 90), (-9.2, 1.9, 90)]); arredo('distributore', 'atrio', [(9.3, 3.2, -90)]); arredo('asta_flebo', 'degenza', [(-10.3, -28.2, 0), (-7.3, -28.2, 140), (-1.0, -21.6, 60)]); arredo('sedia', 'degenza', [(-9.9, -26.6, 200), (-3.6, -21.2, 30)])
arredo('cestino', 'corridoio', [(-1.45, -9.2, 0)]); arredo('distributore_acqua', 'corridoio', [(1.4, -12.6, -90)]); arredo('armadietto_spogliatoio', 'ambulatorio', [(9.6, -1.2, -90), (9.6, -1.7, -90), (9.6, -2.2, -90)]); arredo('computer', 'ambulatorio', [(2.6, -4.6, 90)])

# decalcomanie: 2 mm sopra la superficie, sul pavimento e su un muro
def macchia(nome, id, x, z, r, giro):
    c, s = math.cos(giro) * r, math.sin(giro) * r; oggetto(nome, id, [(x - c - s, .002, z - s + c), (x + c - s, .002, z + s + c), (x + c + s, .002, z + s - c), (x - c + s, .002, z - s - c)], [(0, 1, 2, 3)], 'sangue', uv=[[(0, 0), (1, 0), (1, 1), (0, 1)]], decalco=1)
if dentro('atrio'): macchia('sangue_1', 'atrio', 1.2, 3.4, .5, .4); macchia('sangue_2', 'atrio', -.6, .9, .35, 1.9)
if dentro('corridoio'):
    macchia('sangue_3', 'corridoio', .2, -3.4, .45, .9)
    ob = oggetto('sangue_4', 'corridoio', [(-1.698, 1.0, -7.2), (-1.698, 1.0, -8.0), (-1.698, 1.8, -8.0), (-1.698, 1.8, -7.2)], [(0, 1, 2, 3)], 'sangue', uv=[[(0, 0), (1, 0), (1, 1), (0, 1)]], decalco=1)
    if ob.data.polygons[0].normal.x < 0: ob.data.flip_normals()

# ---- luci ----
POT = dict(pannello=(1.2, .6, 34.), plafoniera=(1.2, .3, 26.), tubo=(1.2, .12, 20.), scialitica=(.8, .8, 45.)); conta = {}
for l in M['luci']:
    if not dentro(l['stanza']): continue
    lx, lz, w = POT[l['tipo']]; h = STANZE[l['stanza']]['h'] - (.9 if l['tipo'] == 'scialitica' else 0)
    if l['sf'] > 0: g = 1 + conta.get(l['stanza'], 0) % 2; conta[l['stanza']] = conta.get(l['stanza'], 0) + 1
    else: g = 0
    d = bpy.data.lights.new('neon_' + l['id'], 'AREA'); d.shape = 'RECTANGLE'; d.size = lx; d.size_y = lz; d.energy = w; d.color = (.86, .97, 1.) if l['tipo'] != 'scialitica' else (1., .96, .88)
    o = bpy.data.objects.new('neon_' + l['id'], d); scena.collection.objects.link(o); o.location = B(l['x'], h - .055, l['z']); o['strato'] = 'L1'; o['gruppo'] = g; o['stanza'] = l['stanza']; o['luce'] = l['id']
    scatola('lampada_' + l['id'], l['stanza'], l['x'] - lx / 2 - .03, h - .04, l['z'] - lz / 2 - .03, l['x'] + lx / 2 + .03, h + .02, l['z'] + lz / 2 + .03, 'telaio')
    y = h - .045; ob = oggetto('vetro_' + l['id'], l['stanza'], [(l['x'] - lx / 2, y, l['z'] - lz / 2), (l['x'] + lx / 2, y, l['z'] - lz / 2), (l['x'] + lx / 2, y, l['z'] + lz / 2), (l['x'] - lx / 2, y, l['z'] + lz / 2)], [(0, 1, 2, 3)], 'neon')
    ob['strato'] = 'L1'; ob['gruppo'] = g; ob['luce'] = l['id']; ob.visible_diffuse = ob.visible_shadow = False  # la luce la fa l'area qui sopra: il vetro si vede e basta
# cartelli di uscita (sempre accesi)
for k, (id, x, y, z, asse, v) in enumerate((('atrio', 0, 2.75, 10.80, 'x', -1), ('corridoio', 0, 2.45, -.16, 'x', -1), ('corridoio', 0, 2.62, -15.80, 'x', 1), ('degenza', .82, 2.5, -25, 'z', -1), ('trasversale', -5, 2.45, -16.14, 'x', -1))):
    if not dentro(id): continue
    a, b = (.17, .02) if asse == 'x' else (.02, .17); scatola(f'cartello_{k}', id, x - a, y - .085, z - b, x + a, y + .085, z + b, 'uscita', strato='L0', gruppo=0)
# luna, cielo, terreno
s = bpy.data.lights.new('luna', 'SUN'); s.energy = .55; s.color = (.55, .70, 1.); s.angle = math.radians(.9); o = bpy.data.objects.new('luna', s); scena.collection.objects.link(o); o['strato'] = 'L0'; o['gruppo'] = 0
from mathutils import Vector
o.rotation_euler = Vector((.62, -.50, -.60)).normalized().to_track_quat('-Z', 'Y').to_euler()  # scende verso sud-est
w = bpy.data.worlds.new('notte'); scena.world = w; w.use_nodes = True; n = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); n.inputs[0].default_value = (.010, .016, .032, 1); n.inputs[1].default_value = 1.
oggetto('terreno', None, [(-40, -.12, -60), (-40, -.12, 40), (40, -.12, 40), (40, -.12, -60)], [(0, 1, 2, 3)], 'asfalto')

os.makedirs(os.path.dirname(os.path.abspath(USCITA)), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(USCITA), compress=True)
print(f'{USCITA}: {len(scena.objects)} oggetti, {sum(1 for o in scena.objects if o.type == "LIGHT")} luci')
