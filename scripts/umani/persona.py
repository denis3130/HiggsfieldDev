# persona.py: un personaggio umano fotorealistico in Blender (Cycles, CPU). Pelle vera (texture CC0 + pori + luce sotto pelle), occhi con cornea e iride,
# capelli, barba, sopracciglia e ciglia filo per filo, maglione di lana col pelo.   python persona.py <dati MakeHuman> <texture ara3d-data> <uscita> [viste] [campioni] [larghezza]
import os, sys, math, time
import numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import forma

DATI, TEX, OUT = sys.argv[1:4]; VISTE = (sys.argv[4] if len(sys.argv) > 4 else 'tre').split(','); CAMP = int(sys.argv[5]) if len(sys.argv) > 5 else 48; LARG = int(sys.argv[6]) if len(sys.argv) > 6 else 640
R = np.random.default_rng(11); T0 = time.time()
def dico(*a): print('[%.0fs]' % (time.time() - T0), *a, flush=True)
def liscio(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def norma(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
M = forma.carica(DATI); V = M['V']; EL, ER = M['occhi']['l'][0], M['occhi']['r'][0]; EZ = (EL[2] + ER[2]) / 2

# ---------------------------------------------------------------- nodi
class Nodi:
    def __init__(s, nome):
        s.m = bpy.data.materials.new(nome); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s, tipo, _p=None, **ing):
        x = s.t.nodes.new('ShaderNode' + tipo)
        for k, v in (_p or {}).items(): setattr(x, k, v)
        for k, v in ing.items(): s.metti(x, k.replace('_', ' '), v)
        return x
    def metti(s, x, k, v):
        i = x.inputs[int(k)] if k.isdigit() else next(q for q in x.inputs if q.name in (k, {'Fac': 'Factor'}.get(k)) and q.enabled)
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], i)
        else: i.default_value = v
    def mat(s, op, a, b=0.0, c=None):
        x = s.t.nodes.new('ShaderNodeMath'); x.operation = op; s.metti(x, '0', a); s.metti(x, '1', b)
        if c is not None: s.metti(x, '2', c)
        return x.outputs[0]
    def mix(s, f, a, b, modo='MIX'):
        x = s.t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = modo; s.metti(x, 'Factor', f); s.metti(x, 'A', a); s.metti(x, 'B', b); return next(o for o in x.outputs if o.enabled)
    def rampa(s, f, a, b, x=0.0, y=1.0): q = s.t.nodes.new('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP'; [s.metti(q, k, v) for k, v in (('Value', f), ('From Min', a), ('From Max', b), ('To Min', x), ('To Max', y))]; return q.outputs[0]
    def attr(s, nome): return s.n('Attribute', dict(attribute_name=nome)).outputs['Fac']
    def fine(s, sh, vol=None): s.t.links.new(sh.outputs[0], s.out.inputs['Surface']); return s.m
def col(h, a=1): h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (a,)
def immagine(nome, A, colore=True):
    h, w = A.shape[:2]; B = np.ones((h, w, 4), np.float32); B[..., :3] = A if A.ndim == 3 else A[..., None]
    im = bpy.data.images.new(nome, w, h, float_buffer=not colore); im.colorspace_settings.name = 'sRGB' if colore else 'Non-Color'; im.pixels.foreach_set(B[::-1].ravel()); im.pack(); return im
def maglia(nome, P, F, FT=None, UV=None, mat=None, liv=0):
    usati = np.unique(np.concatenate([np.asarray(f) for f in F])); mp = np.full(len(P), -1); mp[usati] = np.arange(len(usati))
    me = bpy.data.meshes.new(nome); me.from_pydata(P[usati].tolist(), [], [mp[np.asarray(f)].tolist() for f in F])
    if UV is not None: l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', UV[np.concatenate([np.asarray(f) for f in FT])].astype(np.float32).ravel())
    me.shade_smooth(); o = bpy.data.objects.new(nome, me); S.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if liv: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = liv
    return o, usati
def fvert(me, nome, a): at = me.attributes.new(nome, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(a, np.float32))

# ---------------------------------------------------------------- pelle
leggi = lambda n: np.asarray(Image.open(os.path.join(TEX, n)).convert('RGB'), np.float32) / 255
mezza, vecchia, nuda = leggi('skin_middleage_caucasian_male.jpg'), leggi('skin_old_caucasian_male.jpg'), leggi('skin_middleage_caucasian_male_bare.jpg')
lum = lambda a: a @ np.array([0.299, 0.587, 0.114], np.float32)
CAPELLI = np.clip(ndi.gaussian_filter(np.abs(mezza - nuda).sum(-1), 5) * 5 - 0.25, 0, 1)            # dove la pelle ha i capelli dipinti: la vera attaccatura
bassa = lambda a, s: np.stack([ndi.gaussian_filter(a[..., i], s) for i in range(3)], -1)
pelle = 0.62 * mezza + 0.38 * (vecchia - bassa(vecchia, 40) + bassa(mezza, 40))                      # colori dell'uomo di mezz'età, macchie e segni di quello più vecchio
rughe = lum(vecchia) - ndi.gaussian_filter(lum(vecchia), 9); rughe = np.clip(ndi.gaussian_filter(rughe, 0.7) * 3.2 + 0.5, 0, 1); rughe = 0.5 + (rughe - 0.5) * (1 - CAPELLI)
grande = lambda A: np.asarray(Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8)).resize((4096, 4096), Image.BICUBIC), np.float32) / 255
I_P, I_R = immagine('pelle', grande(pelle)), immagine('rughe', grande(rughe), False)

FC = M['F'][M['corpo']]; FTC = M['FT'][M['corpo']]
tieni = V[FC].mean(1)[:, 2] > EZ - 0.62; FC, FTC = FC[tieni], FTC[tieni]
def uvdi(F, FT): u = np.zeros((len(V), 2)); u[F.ravel()] = M['UV'][FT.ravel()]; return u
UVV = uvdi(FC, FTC)
testaF = V[FC].mean(1)[:, 2] > EZ - 0.17
naso = V[(np.abs(V[:, 0]) < 0.004) & (np.abs(V[:, 2] - (EZ - 0.036)) < 0.014)]; naso = naso[naso[:, 1].argmin()]
labbra = lambda P: np.exp(-((P[:, 0] / 0.026) ** 2 + ((P[:, 2] - BOCCA) / 0.0095) ** 2) ** 2)
fronteY = V[:, 1].min()
_c = pelle[np.clip(((1 - UVV[:, 1]) * 2047).astype(int), 0, 2047), np.clip((UVV[:, 0] * 2047).astype(int), 0, 2047)]       # le labbra: la zona rossa sotto il naso
_l = np.isin(np.arange(len(V)), np.unique(FC)) & (_c[:, 0] - _c[:, 1] > 0.30) & (np.abs(V[:, 0]) < 0.02) & (V[:, 1] < naso[1] + 0.03) & (V[:, 2] < naso[2] - 0.012) & (V[:, 2] > naso[2] - 0.06); BOCCA = float(np.median(V[_l][:, 2])); print('labbra', _l.sum())
MENTO = BOCCA - 0.047
dico('occhi', EL, 'naso', naso, 'bocca', BOCCA)

def m_pelle():
    N = Nodi('pelle'); uv = N.n('UVMap'); g = N.n('TexCoord').outputs['Object']
    c = N.n('TexImage', dict(image=I_P, interpolation='Cubic'), Vector=uv.outputs[0]).outputs[0]
    r = N.n('TexImage', dict(image=I_R, interpolation='Cubic'), Vector=uv.outputs[0]).outputs[0]
    macro = N.n('TexNoise', Vector=g, Scale=55.0, Detail=5.0, Roughness=0.6).outputs[0]
    c = N.mix(N.rampa(macro, 0.35, 0.7, 0.0, 0.16), c, col('#B4654C'), 'MIX')                         # chiazze di sangue sotto la pelle
    c = N.mix(N.mat('MULTIPLY', N.attr('rosso'), 0.30), c, col('#B9523F'))
    macchie = N.n('TexVoronoi', Vector=g, Scale=210.0, Randomness=1.0)                               # lentiggini e nei piccoli, solo alcune celle
    scelta = N.n('SeparateColor'); N.metti(scelta, 'Color', macchie.outputs['Color'])
    lent = N.mat('MULTIPLY', N.rampa(macchie.outputs['Distance'], 0.1, 0.34, 1.0, 0.0), N.rampa(scelta.outputs[0], 0.8, 1.0, 0.0, 0.5))
    c = N.mix(lent, c, col('#8A5138'))
    c = N.mix(N.mat('MULTIPLY', N.attr('barba'), 0.30), c, col('#6A5A55'))                            # l'ombra dei peli rasati sotto pelle
    pal = N.n('HueSaturation', Color=c, Saturation=0.76, Value=0.97); c = N.mix(N.attr('palpebre'), c, pal.outputs[0])             # le palpebre dipinte erano arancioni
    c = N.mix(N.mat('MULTIPLY', N.attr('capo'), 0.55), c, col('#3A2C25'))                               # cuoio più scuro sotto i capelli: niente pelle lucida tra i fili
    c = N.mix(N.mat('MULTIPLY', N.attr('labbra'), 0.55), c, col('#A9685E'))
    c = N.mix(1.0, c, (0.80, 0.765, 0.775, 1), 'MULTIPLY')
    pori = N.n('TexVoronoi', Vector=g, Scale=1350.0).outputs['Distance']; pori2 = N.n('TexVoronoi', dict(feature='DISTANCE_TO_EDGE'), Vector=g, Scale=520.0).outputs['Distance']
    grana = N.n('TexNoise', Vector=g, Scale=900.0, Detail=4.0, Roughness=0.7).outputs[0]
    h = N.mat('ADD', N.mat('MULTIPLY', N.rampa(pori, 0.0, 0.42), 0.55), N.mat('ADD', N.mat('MULTIPLY', N.rampa(pori2, 0.0, 0.3), 0.14), N.mat('MULTIPLY', grana, 0.8)))
    b1 = N.n('Bump', Strength=0.7, Distance=0.00019, Height=h)
    onda = N.n('TexNoise', Vector=g, Scale=140.0, Detail=3.0).outputs[0]
    b2 = N.n('Bump', Strength=0.55, Distance=0.0011, Height=N.mat('ADD', r, N.mat('MULTIPLY', onda, 0.22)), Normal=b1)
    ruv = N.mat('ADD', N.rampa(macro, 0.3, 0.7, 0.40, 0.52), N.mat('MULTIPLY', N.attr('lucido'), -0.12))
    p = N.n('BsdfPrincipled', dict(subsurface_method='RANDOM_WALK_SKIN'), Base_Color=c, Roughness=ruv, Subsurface_Weight=1.0, Subsurface_Radius=(1.0, 0.36, 0.2), Subsurface_Scale=0.0036, Subsurface_Anisotropy=0.7, Normal=b2, Coat_Weight=N.mat('MULTIPLY', N.attr('lucido'), 0.22), Coat_Roughness=0.3)
    N.metti(p, 'Specular IOR Level', 0.45); return N.fine(p)

corpo, us = maglia('corpo', V, FC, FTC, M['UV'], m_pelle(), 3); P = V[us]
gauss = lambda c, s: np.exp(-(((P - np.asarray(c)) / np.asarray(s)) ** 2).sum(-1))
orec = liscio(0.068, 0.078, np.abs(P[:, 0])) * liscio(EZ - 0.05, EZ - 0.035, P[:, 2]) * (1 - liscio(EZ + 0.02, EZ + 0.035, P[:, 2]))
fvert(corpo.data, 'rosso', np.clip(0.9 * gauss(naso, (0.017, 0.022, 0.016)) + 0.55 * (gauss((0.043, naso[1] + 0.03, naso[2] + 0.004), (0.022, 0.04, 0.017)) + gauss((-0.043, naso[1] + 0.03, naso[2] + 0.004), (0.022, 0.04, 0.017))) + 0.8 * orec, 0, 1))
fvert(corpo.data, 'lucido', np.clip(gauss(naso + [0, 0.012, 0.012], (0.012, 0.03, 0.025)) + 0.8 * gauss((0, naso[1] + 0.03, EZ + 0.045), (0.035, 0.04, 0.022)) + 0.9 * gauss((0, naso[1] + 0.02, BOCCA), (0.022, 0.03, 0.007)), 0, 1))

fvert(corpo.data, 'palpebre', np.clip(gauss(EL + [0.002, -0.012, 0.004], (0.021, 0.03, 0.013)) + gauss(ER + [-0.002, -0.012, 0.004], (0.021, 0.03, 0.013)), 0, 1))
fvert(corpo.data, 'labbra', np.exp(-((np.abs(P[:, 0]) / 0.027) ** 4 + (np.abs(P[:, 2] - BOCCA) / 0.0085) ** 4)) * (P[:, 1] < naso[1] + 0.045))
_u = UVV[us]; fvert(corpo.data, 'capo', liscio(0.25, 0.9, CAPELLI[np.clip(((1 - _u[:, 1]) * 2047).astype(int), 0, 2047), np.clip((_u[:, 0] * 2047).astype(int), 0, 2047)]) * (P[:, 2] > EZ - 0.09))
def densbarba(Q):
    ax, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]
    guancia = BOCCA + 0.004 + 0.052 * liscio(0.028, 0.072, ax) - 0.004 * np.sin(np.clip(ax / 0.07, 0, 1) * np.pi)  # la linea sulla guancia: dalla bocca sale alla basetta
    d = 1 - liscio(guancia - 0.016, guancia + 0.014, z)
    baffi = np.exp(-(((ax - 0.012) / 0.021) ** 4)) * liscio(BOCCA + 0.004, BOCCA + 0.008, z) * (1 - liscio(naso[2] - 0.013, naso[2] - 0.008, z)); d = np.maximum(d, 1.0 * np.clip(1.5 * baffi, 0, 1))
    d *= 1 - np.clip(1.6 * np.exp(-((ax / 0.026) ** 4 + ((z - BOCCA) / 0.0085) ** 4)), 0, 1)                # le labbra restano libere
    d *= 1 - 0.55 * np.exp(-(((ax - 0.02) / 0.007) ** 2 + ((z - BOCCA + 0.014) / 0.006) ** 2))
    gola = MENTO - 0.012 - 0.0 * ax; d *= liscio(gola - 0.034, gola - 0.004, z + 0.35 * np.clip(y - naso[1] - 0.03, 0, 0.1))
    return d * (1 - liscio(0.0, 0.015, y - (EL[1] + 0.086)))
fvert(corpo.data, 'barba', np.clip(densbarba(P), 0, 1) * (P[:, 2] > MENTO - 0.09))

# ---------------------------------------------------------------- superficie di appoggio per i peli (testa suddivisa)
dg = bpy.context.evaluated_depsgraph_get(); ev = corpo.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', tr); tr = tr.reshape(-1, 3)
tl = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
uu = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uu); uu = uu.reshape(-1, 2)
sopra = co[tr].mean(1)[:, 2] > EZ - 0.16; tr, tl = tr[sopra], tl[sopra]
# solo la pelle esterna: via l'interno della bocca, delle narici e delle palpebre (triangoli che guardano dentro la testa)
A, B, C = co[tr[:, 0]], co[tr[:, 1]], co[tr[:, 2]]; nt = np.cross(B - A, C - A); area = np.linalg.norm(nt, axis=1) / 2; nt = norma(nt)
bvh = BVHTree.FromPolygons(co.tolist(), tr.tolist()); ev.to_mesh_clear()
def semina(n, dens, filtro):
    c = (A + B + C) / 3; ok = filtro(c); w = area * ok; w = w * np.maximum(dens(c, uu[tl].mean(1)), 0); i = R.choice(len(w), n, p=w / w.sum()); a, b = R.random(n), R.random(n); f = a + b > 1; a[f], b[f] = 1 - a[f], 1 - b[f]
    return A[i] + (B[i] - A[i]) * a[:, None] + (C[i] - A[i]) * b[:, None], nt[i]
def vicino(P): 
    q = np.empty_like(P); n = np.empty_like(P); d = np.empty(len(P))
    for i, p in enumerate(P): x, nn, _, dd = bvh.find_nearest(p); q[i] = x; n[i] = nn; d[i] = dd
    return q, n, ((P - q) * n).sum(1)
tang = lambda d, n: norma(d - n * (d * n).sum(1, keepdims=True))

def m_pelo(nome, mel, rosso=0.35, ruv=0.32, casuale=0.25, chiaro=None):
    N = Nodi(nome); b = N.n('BsdfHairPrincipled', dict(model='CHIANG', parametrization='MELANIN'), Melanin=mel, Roughness=ruv); N.metti(b, 'Melanin Redness', rosso); N.metti(b, 'Radial Roughness', 0.4); N.metti(b, 'Random Color', casuale); N.metti(b, 'Random Roughness', 0.25)
    N.metti(b, 'Random', N.n('HairInfo').outputs['Random']); return N.fine(b)
def fili(nome, C, raggio, mat, punta=0.25):
    """C (n, k, 3); raggio (n,) alla radice"""
    n, k = C.shape[:2]; h = bpy.data.hair_curves.new(nome); h.add_curves([k] * n); h.attributes['position'].data.foreach_set('vector', C.astype(np.float32).ravel())
    s = np.linspace(0, 1, k); a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', (raggio[:, None] * (1 - (1 - punta) * s ** 2.2)).astype(np.float32).ravel())
    h.materials.append(mat); o = bpy.data.objects.new(nome, h); S.collection.objects.link(o); return o
def grigi(nome, C, raggio, scuro, bianco, quota, punta=0.25):
    g = R.random(len(C)) < quota; fili(nome, C[~g], raggio[~g], scuro, punta); fili(nome + '_grigi', C[g], raggio[g] * 1.08, bianco, punta)
SCURO = m_pelo('capelli', 0.955, 0.12, 0.36); BIANCO = m_pelo('bianchi', 0.10, 0.1, 0.36); BARBA = m_pelo('barba', 0.90, 0.22, 0.38)

def pettina(P, n, lung, verso, k, alza, molla, quota):
    """fa crescere i peli: partono lungo la pelle un po' alzati, poi si piegano nel verso del pettine restando a «quota» dalla testa"""
    L = lung / (k - 1); X = [P - n * 0.0006]; d = norma(n * alza[:, None] + tang(verso(P), n))
    for j in range(1, k):
        p = X[-1] + d * L[:, None]; q, nn, h = vicino(p); s = j / (k - 1); vt = tang(verso(q), nn)
        alt = quota * np.sin(np.clip(s * 1.25, 0, 1) * np.pi / 2); spinta = np.clip((alt - h) / np.maximum(L, 1e-4), -0.9, 1.2)
        d = norma(d * (1 - molla) + molla * norma(vt + nn * spinta[:, None])); p = p + nn * np.maximum(0.0008 - h, 0)[:, None]; X.append(p)
    return np.stack(X, 1)

# ---------------------------------------------------------------- capelli: corti ai lati, più lunghi sopra, portati di lato e indietro
CIMA = V[us][:, 2].max(); du = lambda uv: CAPELLI[np.clip(((1 - uv[:, 1]) * 2047).astype(int), 0, 2047), np.clip((uv[:, 0] * 2047).astype(int), 0, 2047)]
RIGA = 0.034
def verso_capo(Q):
    x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; su = liscio(EZ + 0.034, EZ + 0.108, z); s = np.where(x > RIGA, 1.0, -1.0)
    dx = -0.80 + 1.35 * liscio(RIGA - 0.004, RIGA + 0.022, x); alto = np.stack([dx, 0.80 + 0 * x, 0.12 + 0 * x], 1); lati = np.stack([0 * x, 0.55 + 0 * x, -1.0 + 0 * x], 1)
    dietro = np.stack([-0.25 * x / 0.08, 0.2 + 0 * x, -1.0 + 0 * x], 1); q = liscio(0.0, 0.05, y); lati = lati * (1 - q)[:, None] + dietro * q[:, None]
    return norma(alto * su[:, None] + lati * (1 - su)[:, None])
def orecchio(c): return (np.abs(c[:, 0]) > 0.0705) & (c[:, 2] < EZ + 0.012) & (c[:, 2] > EZ - 0.055) & (c[:, 1] > -0.07) & (c[:, 1] < 0.0)
filtro = lambda c: (c[:, 2] > EZ - 0.075) & ~orecchio(c)
K = 13
def crescita(n):
    P, N = semina(n, lambda c, uv: np.clip(du(uv) * 1.5, 0, 1), filtro); su = liscio(EZ + 0.022, EZ + 0.108, P[:, 2]); av = 1 - liscio(-0.12, -0.02, P[:, 1])
    basso = liscio(EZ - 0.075, EZ + 0.02, P[:, 2]); L = (0.004 + 0.009 * basso) * (1 - su) + (0.040 + 0.014 * av) * su; L *= R.uniform(0.78, 1.12, n) * (0.45 + 0.55 * liscio(0.05, 0.6, du(np.zeros((n, 2)))) if False else R.uniform(0.85, 1.05, n))
    vv = verso_capo(P); riga = 1 - 0.62 * np.exp(-((P[:, 0] - RIGA - 0.008) / 0.014) ** 2) - 0.45 * liscio(RIGA, RIGA + 0.03, P[:, 0]); q = (0.0018 + 0.0125 * su * riga + 0.007 * su * av * riga) * R.uniform(0.35, 1.15, n)
    return P, N, L, q, su, av
def capello(n): P, N, L, q, su, av = crescita(n); return P, su, pettina(P, N, L, verso_capo, K, 0.35 + 0.75 * su + 0.7 * su * av, 0.42, q)
GP, _, GC = capello(1500); HP, HS, HC = capello(68000); dico('capelli cresciuti')
_, gi = cKDTree(GP).query(HP); s = np.linspace(0, 1, K); w = (np.minimum(1, s * 1.15) ** 1.5)[None, :, None] * (0.62 * HS * R.uniform(0.5, 1.1, len(HP)))[:, None, None]
scarto = HP - GP[gi]; HC = HC * (1 - w) + (GC[gi] + scarto[:, None] * (1 - 0.55 * s[None, :, None])) * w
def crespo(C, amp, seme=0): n, k = C.shape[:2]; f = R.uniform(0, 6.28, (n, 1, 3)); fr = R.uniform(2, 7, (n, 1, 3)); s = np.linspace(0, 1, k)[None, :, None]; return C + np.sin(s * fr + f) * s * amp
HC = crespo(HC, np.where(R.random(len(HC)) < 0.06, 0.0045, 0.0011)[:, None, None] * (0.25 + 0.75 * HS)[:, None, None])
tempie = 1 - liscio(EZ + 0.01, EZ + 0.07, HP[:, 2]); g = R.random(len(HC)) < 0.07 + 0.30 * tempie; rg = R.uniform(0.000034, 0.000050, len(HC))
fili('capelli', HC[~g], rg[~g], SCURO); fili('capelli_grigi', HC[g], rg[g], BIANCO)

# ---------------------------------------------------------------- barba di qualche giorno, sopracciglia, ciglia, peluria
esterno = lambda c: (c[:, 2] < EZ + 0.02) & ~orecchio(c) & ((nt * norma(c - np.array([0, EL[1] + 0.085, 0]) * [1, 1, 0] - np.array([0, 0, 1]) * c * [0, 0, 1])).sum(1) > -0.2) & (nt[:, 1] < 0.6)
def verso_barba(Q): x = Q[:, 0]; return norma(np.stack([0.25 * np.sign(x) * liscio(0.0, 0.02, np.abs(x)), 0.12 + 0 * x, -1 + 0 * x], 1))
n = 21000; P_, N_ = semina(n, lambda c, uv: densbarba(c) ** 1.15 * (c[:, 2] > MENTO - 0.06), esterno); mz = np.exp(-(P_[:, 0] / 0.03) ** 2)
BC = pettina(P_, N_, (0.0036 + 0.0030 * mz) * R.uniform(0.45, 1.25, n), verso_barba, 6, R.uniform(0.35, 1.0, n), 0.18, 0.003 * R.uniform(0.5, 1.5, n)); BC = crespo(BC, 0.0005)
g = R.random(n) < 0.14 + 0.34 * np.exp(-((P_[:, 2] - MENTO) / 0.018) ** 2) * mz; rb = R.uniform(0.00004, 0.000062, n); fili('barba', BC[~g], rb[~g], BARBA, 0.45); fili('barba_grigia', BC[g], rb[g], BIANCO, 0.45)
CC = []; rc = []
for segno, E in ((1, EL), (-1, ER)):
    n = 760; u = R.beta(1.0, 1.2, n); v = np.clip(R.normal(0, 1, n), -1.7, 1.7) * (0.0030 * (1 - 0.66 * u) * (0.55 + 0.45 * liscio(0, 0.12, u))); x = 0.0135 + 0.041 * u; z = EZ + 0.0134 + 0.0022 * liscio(0, 0.5, u) + (0.0010 if segno > 0 else 0) + 0.0042 * np.sin(np.clip(u * 1.45, 0, 1.0) * np.pi / 2) - 0.0050 * liscio(0.55, 1.0, u) + v
    RP, RN, ok = [], [], []
    for a, b in zip(x, z): h = bvh.ray_cast(Vector((segno * a, -0.3, b)), Vector((0, 1, 0))); ok.append(h[0] is not None); RP.append(h[0] or (0, 0, 0)); RN.append(h[1] or (0, 0, 1))
    RP, RN = np.array(RP), np.array(RN); su = np.clip(1.25 * (1 - u * 2.4) - 90 * v, -0.9, 1.6)
    D = np.stack([segno * (0.35 + u), 0 * u, su], 1); vf = lambda Q, D=D: D
    CC.append(pettina(RP, RN, R.uniform(0.0055, 0.0098, n) * (1 - 0.35 * u), vf, 7, R.uniform(0.25, 0.6, n), 0.3, 0.0012 * R.uniform(0.4, 1.4, n))); rc.append(R.uniform(0.000034, 0.000052, n))
grigi('sopracciglia', crespo(np.concatenate(CC), 0.0003), np.concatenate(rc), SCURO, BIANCO, 0.07, 0.15)
LC, lr = [], []
for s_, E in (('l', EL), ('r', ER)):
    alt = {t: V[np.unique(M['ciglia']['helper-%s-eyelashes-%s' % (s_, t)])][:, 2].mean() for t in '12'}
    for t in '12':
        idx = np.unique(M['ciglia']['helper-%s-eyelashes-%s' % (s_, t)]); Q = V[idx]; d = np.linalg.norm(Q - E, axis=1) + 0.35 * np.abs(Q[:, 2] - Q[:, 2].mean()) * 0
        up = alt[t] == max(alt.values()); su = 1 if up else -1; n, lung = (190, 0.0080) if up else (85, 0.0046)
        o = np.argsort(Q[:, 0]); xs = np.linspace(Q[:, 0].min(), Q[:, 0].max(), 15); rad, pun = [], []
        for a, b in zip(xs[:-1], xs[1:]):
            m = (Q[:, 0] >= a - 1e-6) & (Q[:, 0] <= b + 1e-6)
            if m.sum() > 1: rad.append(Q[m][d[m].argmin()])
        rad = np.array(rad); t_ = np.linspace(0, 1, len(rad)); u = np.sort(R.uniform(0.04, 0.97, n)); rp = np.stack([np.interp(u, t_, rad[:, i]) for i in range(3)], 1)
        lat = (rp[:, 0] - E[0]) / 0.016; fuori = norma(np.stack([0.55 * lat + R.normal(0, 0.09, n), -1 + 0 * lat, 0.18 * su + 0 * lat], 1)); L = lung * R.uniform(0.65, 1.1, n) * (0.75 + 0.25 * np.abs(lat)); k = np.linspace(0, 1, 7)
        LC.append(rp[:, None] + fuori[:, None] * (L[:, None] * k)[..., None] + np.array([0, 0, su]) * (L[:, None] * 0.62 * k ** 2.1)[..., None] - np.array([0, 0, su]) * (L[:, None] * 0.16 * k)[..., None]); lr.append(np.full(n, 0.00004 if up else 0.00003))
fili('ciglia', np.concatenate(LC), np.concatenate(lr), m_pelo('ciglia', 0.97, 0.2), 0.08)
n = 26000; P_, N_ = semina(n, lambda c, uv: 1 - 0.8 * du(uv), lambda c: (c[:, 2] > MENTO - 0.05) & (c[:, 1] < 0.0) & (nt[:, 1] < 0.7)); dl = np.linalg.norm(P_ - np.array([0, naso[1] + 0.02, BOCCA]), axis=1) > 0.02
dp = np.minimum(np.linalg.norm((P_ - EL) * [0.8, 0.3, 1.4], axis=1), np.linalg.norm((P_ - ER) * [0.8, 0.3, 1.4], axis=1)) > 0.0125; P_, N_ = P_[dl & dp], N_[dl & dp]; n = len(P_)
fili('peluria', pettina(P_, N_, R.uniform(0.0012, 0.0028, n), verso_barba, 5, R.uniform(0.3, 0.8, n), 0.3, np.full(n, 0.0005)), np.full(n, 0.000010), m_pelo('peluria', 0.13, 0.4, 0.4), 0.2)
dico('barba, sopracciglia, ciglia')

# ---------------------------------------------------------------- occhi: palla bianca con venuzze, cornea che sporge, iride dipinta a fibre dietro la cornea
def iride(n=1024):
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x); q = np.random.default_rng(3); f = np.zeros((n, n))
    ang = (a + np.pi) / (2 * np.pi); rr = np.clip(r, 0, 1)
    for oct, w in ((90, 0.5), (190, 0.35), (380, 0.25)): 
        t = ndi.gaussian_filter(q.normal(size=(24, oct)), (2.2, 0.7), mode='wrap'); t /= t.std(); f += w * ndi.map_coordinates(t, [rr * 20 + 1, ang * oct], order=1, mode='grid-wrap')
    f = np.clip(0.5 + 0.24 * f, 0, 1)[..., None]; b, c, o = (np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255 for h in ('363F40', '7D8885', '7A5E38'))
    C = b * (1 - f) + c * f; coll = np.exp(-((r - 0.45) / 0.09) ** 2)[..., None]; C = C * (1 - 0.6 * coll) + (o * (0.6 + 0.6 * f)) * 0.6 * coll
    C *= 1 - 0.78 * liscio(0.82, 1.0, r)[..., None]; C *= liscio(0.335, 0.375, r)[..., None]; return np.clip(C, 0, 1).astype(np.float32)
I_I = immagine('iride', iride())
def m_guscio(raggio_iride):
    N = Nodi('occhio'); a = N.attr('ang'); g = N.n('TexCoord').outputs['Object']; lim = N.rampa(a, raggio_iride * 0.93, raggio_iride * 1.10)
    v = N.n('TexNoise', dict(noise_dimensions='3D'), Vector=g, Scale=260.0, Detail=6.0, Distortion=2.2).outputs[0]; ven = N.mat('MULTIPLY', N.rampa(N.mat('ABSOLUTE', N.mat('SUBTRACT', v, 0.5)), 0.0, 0.022, 1.0, 0.0), N.rampa(a, raggio_iride * 1.2, raggio_iride * 2.4, 0.0, 0.5))
    c = N.mix(ven, col('#B5A79C'), col('#96382F')); c = N.mix(N.rampa(a, raggio_iride * 1.5, raggio_iride * 2.8, 0.0, 0.6), c, col('#C98E7E')); c = N.mix(N.rampa(a, raggio_iride * 0.95, raggio_iride * 1.2, 0.75, 0.0), c, col('#5A5F66'))
    sc = N.n('BsdfPrincipled', Base_Color=c, Roughness=0.28, Subsurface_Weight=0.6, Subsurface_Radius=(1.0, 0.5, 0.35), Subsurface_Scale=0.0015, Coat_Weight=1.0, Coat_Roughness=0.03)
    gl = N.n('BsdfGlass', Roughness=0.0, IOR=1.376); tr = N.n('BsdfTransparent'); lp = N.n('LightPath'); cor = N.n('MixShader', Fac=N.mat('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray'])); N.metti(cor, '1', gl); N.metti(cor, '2', tr)
    m = N.n('MixShader', Fac=lim); N.metti(m, '1', cor); N.metti(m, '2', sc); return N.fine(m)
def m_iride(): N = Nodi('iride'); c = N.n('TexImage', dict(image=I_I), Vector=N.n('UVMap').outputs[0]).outputs[0]; return N.fine(N.n('BsdfPrincipled', Base_Color=N.mix(1.0, c, (0.9, 0.9, 0.9, 1), 'MULTIPLY'), Roughness=0.5))
def occhio(E, r, sguardo):
    Ri = 0.0062; ai = math.asin(Ri / r); na, nr = 96, 90; th = np.concatenate([np.linspace(0, ai * 1.4, 40), np.linspace(ai * 1.4, np.pi * 0.72, nr - 40)[1:]]); P, F, At = [], [], []
    for t in th:
        rr = r + 0.0011 * (np.clip(1 - (t / (ai * 1.12)) ** 2, 0, 1)) ** 1.0
        for j in range(na): p = 2 * np.pi * j / na; P.append((rr * math.sin(t) * math.cos(p), -rr * math.cos(t), rr * math.sin(t) * math.sin(p))); At.append(t)
    F = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(1, len(th) - 1) for j in range(na)] + [tuple(range(na, 2 * na))[::-1]]
    F = [f[::-1] for f in F]; o, uso = maglia('occhio', np.array(P), F, mat=m_guscio(ai)); fvert(o.data, 'ang', np.array(At)[uso])
    q = np.linspace(0, 1.04, 30); prof = r * math.cos(ai) - 0.0004; IP = [(Ri * a * math.cos(2 * np.pi * j / na), -(prof - 0.0007 * (1 - a)), Ri * a * math.sin(2 * np.pi * j / na)) for a in q for j in range(na)]; IF = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(len(q) - 1) for j in range(na)]
    IP = np.array(IP); UVi = np.stack([IP[:, 0] / Ri / 2 + 0.5, IP[:, 2] / Ri / 2 + 0.5], 1); i_, _ = maglia('iride', IP, IF, IF, UVi, m_iride())
    e = (Vector(sguardo) - Vector(E)).to_track_quat('-Y', 'Z').to_euler()
    for x in (o, i_): x.location = Vector(E); x.rotation_euler = e
occ = {k: v for k, v in M['occhi'].items()}

# ---------------------------------------------------------------- maglione a girocollo: il corpo allargato e lisciato, maglia rasata, collo a coste, pelo di lana
colloC = np.array([0, -0.030]); ZC, PEND = EZ - 0.147, 0.55                                          # il piano del girocollo: basso sulla gola, alto sulla nuca
piano = lambda Q: Q[:, 2] - (ZC + PEND * (Q[:, 1] - colloC[1])); ango = lambda Q: np.arctan2(Q[:, 0], -(Q[:, 1] - colloC[1])); radi = lambda Q: np.hypot(Q[:, 0], Q[:, 1] - colloC[1])
bc = BVHTree.FromPolygons(V.tolist(), FC.tolist()); aa = np.linspace(-np.pi, np.pi, 120, endpoint=False); rr = []
for a in aa:                                                                                          # quanto è largo il collo lungo quel piano, angolo per angolo
    d = Vector((math.sin(a), -math.cos(a), -PEND * math.cos(a))); l = d.length; h = bc.ray_cast(Vector((0, colloC[1], ZC)), d / l); rr.append(h[3] / l if h[0] else np.nan)
rr = np.array(rr); buoni = np.isfinite(rr) & (rr < 0.1); base_f = lambda a: np.stack([np.ones_like(a)] + [np.cos(k * a) for k in (1, 2, 3)], -1); fit = np.linalg.lstsq(base_f(aa[buoni]), rr[buoni], rcond=None)[0]; dico('collo largo', rr[::15].round(3))
rf = lambda a: base_f(a) @ fit + 0.0085; anello = lambda a, dr=0, dz=0: np.stack([(rf(a) + dr) * np.sin(a), colloC[1] - (rf(a) + dr) * np.cos(a), ZC - PEND * (rf(a) + dr) * np.cos(a) + dz], -1)
fc = V[FC].mean(1); TM = (piano(fc) < 0.004) | ((radi(fc) > rf(ango(fc)) + 0.001) & (np.abs(fc[:, 0]) > np.where(fc[:, 1] > -0.04, 0.03, 0.066)) & (fc[:, 2] < EZ - 0.112) & (fc[:, 1] > -0.085)); Fm = FC[TM]
vm, inv = np.unique(Fm, return_inverse=True); Fm = inv.reshape(Fm.shape); Q = V[vm].copy()
lati = np.concatenate([Fm[:, [i, (i + 1) % 4]] for i in range(4)]); ch = np.sort(lati, 1); un, cnt = np.unique(ch, axis=0, return_counts=True); bordo = un[cnt == 1]
from scipy.sparse import coo_matrix, diags
W = coo_matrix((np.ones(len(un) * 2), (np.r_[un[:, 0], un[:, 1]], np.r_[un[:, 1], un[:, 0]])), shape=(len(Q),) * 2).tocsr(); W = diags(1 / np.asarray(W.sum(1)).ravel()) @ W
def normali(Q, F): n = np.zeros_like(Q); f = np.cross(Q[F[:, 2]] - Q[F[:, 0]], Q[F[:, 3]] - Q[F[:, 1]]); [np.add.at(n, F[:, i], f) for i in range(4)]; return norma(n)
bs = np.unique(bordo); bcollo = bs[(radi(Q[bs]) < 0.125) & (Q[bs][:, 2] > ZC - 0.07)]; lib = np.ones(len(Q)); lib[bs] = 0
base = Q + normali(Q, Fm) * 0.009; Q = base.copy()
for _ in range(45): Q = Q + (W @ Q - Q) * 0.5 * lib[:, None]
nq = normali(Q, Fm); Q += nq * np.maximum(0, ((base - Q) * nq).sum(1) - 0.001)[:, None]                              # mai sotto la pelle
# il bordo del collo: un'ellisse pulita attorno al collo, non i denti dei quadrati
Q[bcollo] = anello(ango(Q[bcollo]), 0.001, 0)
for _ in range(10): lib2 = np.zeros(len(Q)); near = np.linalg.norm(Q - anello(ango(Q)), axis=1) < 0.05; lib2[near] = 1; lib2[bs] = 0; Q = Q + (W @ Q - Q) * 0.4 * lib2[:, None]
def punto(n=256):                                                                                     # un punto di maglia rasata: due gambe a V
    y, x = np.mgrid[0:n, 0:n] / n; H = np.zeros((n, n))
    for s, cx in ((1, 0.25), (-1, 0.75)):
        for dy in (-1, 0, 1): u = (x - cx) * s; v = ((y - 0.9 * u * 1.0 + 0.5) % 1) - 0.5; e = 1 - (u / 0.27) ** 2 - (v / 0.56) ** 2; H = np.maximum(H, np.sqrt(np.clip(e, 0, 1)) * (1 + 0.10 * np.sin((v * 3 + u * 9) * 6.28)))
    return H.astype(np.float32) / H.max()
I_M = immagine('punto', punto(), False)
def m_lana(coste=False):
    N = Nodi('lana' + 'c' * coste); uv = N.n('UVMap').outputs[0]; g = N.n('TexCoord').outputs['Object']; no = N.n('TexNoise', Vector=g, Scale=70.0, Detail=5.0).outputs[0]
    dis = N.n('VectorMath', dict(operation='ADD')); N.metti(dis, '0', uv); sc = N.n('VectorMath', dict(operation='SCALE')); N.metti(sc, '0', N.n('TexNoise', Vector=g, Scale=120.0, Detail=2.0).outputs[1]); N.metti(sc, 'Scale', 0.45); N.metti(dis, '1', sc)
    h = N.n('TexImage', dict(image=I_M), Vector=dis).outputs[0]; pel = N.n('TexNoise', Vector=g, Scale=2600.0, Detail=3.0).outputs[0]
    c = N.mix(N.rampa(h, 0.05, 0.75), col('#0E1216'), col('#39434C')); c = N.mix(N.rampa(no, 0.35, 0.7, 0.0, 0.35), c, col('#4B535A'))
    b = N.n('Bump', Strength=0.9, Distance=0.0011, Height=N.mat('ADD', h, N.mat('MULTIPLY', pel, 0.25))); p = N.n('BsdfPrincipled', Base_Color=c, Roughness=0.95, Normal=b, Sheen_Weight=0.35, Sheen_Roughness=0.4); N.metti(p, 'Specular IOR Level', 0.15); return N.fine(p)
dico('maglione: bordo collo', len(bcollo))
from mathutils import noise
nq = normali(Q, Fm); pi = np.array([0.55 * noise.noise(Vector((q[0] * 9 + 3 + q[2] * 7 * np.sign(q[0]), q[1] * 5, q[2] * 15 - abs(q[0]) * 11))) + 0.45 * noise.noise(Vector((q[0] * 17, q[1] * 9 + 7, q[2] * 30 - abs(q[0]) * 20))) for q in Q])
Q += nq * (np.maximum(0, ((base - Q) * nq).sum(1)) * lib + 0.010 * pi * (1 - np.exp(-(np.linalg.norm(Q - anello(ango(Q)), axis=1) / 0.045) ** 2)) * (radi(Q) > 0.05))[:, None]
import bmesh
bm = bmesh.new(); bm.from_mesh(corpo.data); bm.faces.ensure_lookup_table(); via = (piano(fc) < -0.03) | ((radi(fc) > rf(ango(fc)) - 0.002) & (fc[:, 2] < EZ - 0.112) & (np.abs(fc[:, 0]) > np.where(fc[:, 1] > -0.04, 0.03, 0.066)) & (fc[:, 1] > -0.085)); cop = [f for f, x in zip(bm.faces, via) if x]; bmesh.ops.delete(bm, geom=cop, context='FACES'); bm.to_mesh(corpo.data); bm.free()
mu, _ = maglia('maglione', Q, Fm, FTC[TM], M['UV'] * np.array([470, 470]), m_lana(), 3)
# coste del collo: un anello alto 2,2 cm che gira attorno al collo, 92 coste
na, CP, CU, CF = 92 * 8, [], [], []; prof = [(0.0035, -0.006), (0.0062, 0.001), (0.0066, 0.008), (0.0055, 0.015), (0.0026, 0.0195), (-0.0012, 0.0205), (-0.0038, 0.018), (-0.0045, 0.010), (-0.0045, 0.0), (-0.0045, -0.01)]
for i, (dr, dz) in enumerate(prof):
    a = np.arange(na) / na * 2 * np.pi; cst = 0.0011 * np.abs(np.sin(a * 46)) * (1 if i < 8 else 0); CP.append(anello(a, dr - 0.32 * max(dz, 0) + cst * np.sign(dr + 1e-6), dz)); 
CP = np.concatenate(CP); CF = np.array([(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(len(prof) - 1) for j in range(na)]); CU = np.stack([np.tile(np.arange(na) / 8, len(prof)), np.repeat(np.arange(len(prof)) * 2.0, na)], 1)
cl, _ = maglia('collo', CP, CF, CF, CU, m_lana(True), 1)
def pelo_lana(P, F, n, lung):
    a = P[F]; nn = norma(np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1])); ar = np.linalg.norm(np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]), axis=1); ar = ar * (a.mean(1)[:, 2] > EZ - 0.42); i = R.choice(len(F), n, p=ar / ar.sum()); u, v = R.random((2, n, 1))
    r = (a[i, 0] * (1 - u) + a[i, 1] * u) * (1 - v) + (a[i, 3] * (1 - u) + a[i, 2] * u) * v; d = norma(nn[i] * 0.8 + R.normal(0, 0.75, (n, 3))); s = np.linspace(0, 1, 6)[None, :, None]; L = lung * R.uniform(0.3, 1.3, (n, 1, 1))
    c = r[:, None] + d[:, None] * s * L + norma(R.normal(0, 1, (n, 3)))[:, None] * (s ** 2) * L * 0.7; return c
dg = bpy.context.evaluated_depsgraph_get(); em = mu.evaluated_get(dg).to_mesh(); MP = np.empty(len(em.vertices) * 3, np.float32); em.vertices.foreach_get('co', MP); MP = MP.reshape(-1, 3).astype(float); MF = np.empty(len(em.polygons) * 4, np.int32); em.polygons.foreach_get('vertices', MF); MF = MF.reshape(-1, 4)
N = Nodi('pelo'); LANA = N.fine(N.n('BsdfPrincipled', Base_Color=col('#4A545D'), Roughness=0.9))
C1, C2 = pelo_lana(MP, MF, 60000, 0.0034), pelo_lana(CP, CF[: na * 7], 9000, 0.0028)
for C, a in ((C1, 'p1'), (C2, 'p2')): fili(a, C, np.full(len(C), 0.000011), LANA, 0.5)
dico('maglione')

# ---------------------------------------------------------------- luci, fondo, camera
CENTRO = Vector((0, naso[1] + 0.06, EZ - 0.03))
def luce(p, forza, sx, sy, colore, verso=CENTRO):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = forza; l.color = colore; o = bpy.data.objects.new('l', l); o.location = Vector(p) + CENTRO; o.rotation_euler = (verso - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; S.collection.objects.link(o); return o
luce((-0.75, -1.15, 0.55), 24, 0.8, 1.1, (1.0, 0.965, 0.92)); luce((1.3, -1.0, 0.0), 5.5, 1.3, 1.3, (0.80, 0.89, 1.0))
luce((0.85, 1.05, 0.65), 15, 0.35, 0.9, (1.0, 0.90, 0.78)); luce((-1.1, 0.95, 0.35), 3, 0.3, 0.9, (0.62, 0.78, 1.0))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.014, 0.018, 1)
N = Nodi('fondo'); g = N.n('TexCoord').outputs['Object']; r = N.n('VectorMath', dict(operation='LENGTH')); N.metti(r, '0', g); f = N.rampa(r.outputs['Value'], 0.0, 1.5, 1.0, 0.0); no = N.n('TexNoise', Vector=g, Scale=1.6, Detail=3.0).outputs[0]
mf = N.fine(N.n('Emission', Color=N.mix(N.mat('MULTIPLY', f, N.rampa(no, 0.2, 0.8, 0.6, 1.0)), col('#0B0D10'), col('#4A4B4A')), Strength=0.55))
me = bpy.data.meshes.new('fondo'); me.from_pydata([(-4, 0, -4), (4, 0, -4), (4, 0, 4), (-4, 0, 4)], [], [(0, 1, 2, 3)]); me.materials.append(mf); fo = bpy.data.objects.new('fondo', me); S.collection.objects.link(fo)
cam = bpy.data.cameras.new('c'); cam.sensor_width = 24; cam.sensor_fit = 'HORIZONTAL'; CAM = bpy.data.objects.new('c', cam); S.collection.objects.link(CAM); S.camera = CAM
S.render.engine = 'CYCLES'; y = S.cycles; y.device = 'CPU'; y.samples = CAMP; y.use_adaptive_sampling = True; y.adaptive_threshold = 0.012; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 10; y.transparent_max_bounces = 12; y.caustics_reflective = y.caustics_refractive = False; y.sample_clamp_indirect = 4
S.cycles_curves.shape = 'RIBBONS'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.35; S.render.resolution_x = LARG
# vista: giro (gradi), alza, distanza, lente, dove guarda, sguardo, formato
VI = {'tre': (19, 0.01, 1.35, 97, (0, 0.03, -0.024), 'camera', 1.25), 'fronte': (0, 0.0, 1.35, 92, (0, 0.03, -0.035), 'camera', 1.25), 'lato': (88, 0.0, 1.35, 92, (0, 0.06, -0.035), None, 1.25), 'retro': (155, 0.03, 1.35, 92, (0, 0.06, -0.035), None, 1.25),
      'occhi': (18, 0.01, 0.75, 150, (0.008, -0.02, 0.028), 'camera', 0.75), 'bocca': (18, -0.02, 0.75, 120, (0.012, -0.02, -0.05), 'camera', 0.75)}
for v in VISTE:
    giro, alza, dist, lente, c, sg, fmt = VI[v]; a = math.radians(giro); mira = CENTRO + Vector(c); CAM.location = mira + Vector((dist * math.sin(a), -dist * math.cos(a), alza)); CAM.rotation_euler = (mira - CAM.location).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = lente; cam.dof.use_dof = True; cam.dof.aperture_fstop = 11.0 if dist > 1 else 16.0
    for o in [o for o in S.objects if o.name.startswith(('occhio', 'iride'))]: bpy.data.objects.remove(o)
    for k, (E, r) in occ.items(): occhio(E, r, CAM.location if sg else Vector(E) + Vector((0, -2, 0)))
    vic = min((Vector(E) for E in (EL, ER)), key=lambda e: (e - CAM.location).length); cam.dof.focus_distance = (vic + Vector((0, -0.014, 0)) - CAM.location).dot((mira - CAM.location).normalized())
    fo.location = mira + (mira - CAM.location).normalized() * 2.2; fo.rotation_euler = (0, 0, a); S.render.resolution_y = int(LARG * fmt); S.render.filepath = os.path.join(OUT, v + '.png'); bpy.ops.render.render(write_still=True); dico('fatto', v)
