# scena.py: «La copia» (24/12). Il personaggio di ../persona.py messo in un bagno e animato: palpebre, bocca, testa, occhi, mani, porta.
#   python scena.py <dati MakeHuman> <texture ara3d-data> <uscita> <fotogrammi: 0,10,20-40:2> [campioni] [larghezza]
# I tempi e le pose stanno in regia.py: ogni fotogramma è una funzione del tempo, quindi si rende in pezzi e in qualsiasi ordine.
import os, sys, math
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
DATI, TEX, OUT, FOTO = sys.argv[1:5]; CAMP = int(sys.argv[5]) if len(sys.argv) > 5 else 16; LARG = int(sys.argv[6]) if len(sys.argv) > 6 else 540
_sorg = open(os.path.join(QUI, '..', 'persona.py')).read().split('# ---------------------------------------------------------------- luci, fondo, camera')[0]
_sorg = _sorg.replace("corpo, us = maglia('corpo', V, FC, FTC, M['UV'], m_pelle(), 3); P = V[us]", "corpo, us = maglia('corpo', V, FC, FTC, M['UV'], m_pelle(), 3); P = V[us]; _a = corpo.data.attributes.new('vi', 'INT', 'POINT'); _a.data.foreach_set('value', us.astype(np.int32))")
_argv = sys.argv; sys.argv = ['persona.py', DATI, TEX, OUT, '', str(CAMP), str(LARG)]
__file__ = os.path.join(QUI, '..', 'persona.py'); exec(compile(_sorg, 'persona.py', 'exec')); sys.argv = _argv
import regia, mh; os.makedirs(OUT, exist_ok=True)
def stringi(P): ax = np.abs(P[..., 0]); e = np.maximum(0, ax - 0.10); Q_ = P.copy(); Q_[..., 0] = np.sign(P[..., 0]) * (ax - 0.17 * e * liscio(0, 0.05, e)); return Q_
_c = np.empty(len(mu.data.vertices) * 3, np.float32); mu.data.vertices.foreach_get('co', _c); mu.data.vertices.foreach_set('co', stringi(_c.reshape(-1, 3)).astype(np.float32).ravel())
_c = stringi(_c.reshape(-1, 3)); _t = (np.abs(_c[:, 0]) < 0.185) & (_c[:, 2] < EZ - 0.2) & (_c[:, 1] < 0.02)                       # il petto disteso: la lana cade dritta dal punto più sporgente, non segna i pettorali
_yf = np.percentile(_c[_t & (_c[:, 2] > EZ - 0.40)][:, 1], 4) - 0.006; _m = -0.0 + 0.02 - (0.02 - _yf) * np.clip(1 - (np.abs(_c[:, 0]) / 0.192) ** 2.6, 0, 1) ** (1 / 2.2); _g = _t * liscio(EZ - 0.20, EZ - 0.33, _c[:, 2])
_pieghe = 0.004 * np.sin(_c[:, 0] * 55 + 2.2 * np.sin(_c[:, 2] * 14)) * liscio(EZ - 0.30, EZ - 0.52, _c[:, 2]); _pi = 1 - liscio(0.135, 0.18, np.abs(_c[:, 0])); _c[:, 1] += _g * (_pi * _m + (1 - _pi) * np.minimum(_c[:, 1], _m) + _pieghe - _c[:, 1])
_t2 = (np.abs(_c[:, 0]) < 0.23) & (_c[:, 2] < EZ - 0.24) & (_c[:, 1] < 0.03)
for _ in range(28): _c += (W @ _c - _c) * 0.5 * (_t2 * lib)[:, None]
mu.data.vertices.foreach_set('co', _c.astype(np.float32).ravel())
_h = bpy.data.objects['p1'].data.attributes['position'].data; _c = np.empty(len(_h) * 3, np.float32); _h.foreach_get('vector', _c); _h.foreach_set('vector', stringi(_c.reshape(-1, 3)).astype(np.float32).ravel())
from mathutils import Matrix, Euler
nv = len(M['V'])
for o in S.objects:
    if o.type == 'MESH':
        for m in o.modifiers:
            if m.type == 'SUBSURF' and m.levels == 3: m.levels = m.render_levels = 2

# ---------------------------------------------------------------- espressioni: spostamenti per vertice, trascinano anche i peli
def delta(n): d = mh.target(os.path.join(DATI, 'targets', 'expression/units/caucasian', n + '.target'), nv); return np.stack([d[:, 0], -d[:, 2], d[:, 1]], -1) * 0.1
U = {'chiuso': delta('eye-left-closure') + delta('eye-right-closure'), 'aperto': delta('eye-left-opened-up') + delta('eye-right-opened-up'), 'sorriso': delta('mouth-corner-puller'), 'ritratta': delta('mouth-retraction'),
     'socchiusa': delta('mouth-open'), 'su': delta('eyebrows-left-inner-up') + delta('eyebrows-right-inner-up') + 0.5 * (delta('eyebrows-left-up') + delta('eyebrows-right-up')), 'giu': delta('eyebrows-left-down') + delta('eyebrows-right-down'), 'ombra': delta('eye-left-slit') + delta('eye-right-slit')}
W_ = mh.pesi(os.path.join(DATI, 'rigs', 'default_weights.mhw'), nv); GIRA = np.zeros(nv)
for osso, w in W_.items():
    b = osso.split('.')[0]
    if b.startswith(('spine', 'clavicle', 'shoulder', 'upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger', 'breast', 'pelvis', 'root', 'upperleg', 'lowerleg', 'foot', 'toe')): continue
    GIRA += w * {'neck01': 0.12, 'neck02': 0.40, 'neck03': 0.72}.get(b, 1.0)
GIRA = np.clip(GIRA, 0, 1) * liscio(EZ - 0.165, EZ - 0.135, V[:, 2]); PERNO = np.array([0, EL[1] + 0.105, EZ - 0.075])
vi = np.empty(len(corpo.data.vertices), np.int32); corpo.data.attributes['vi'].data.foreach_get('value', vi)
# legame dei peli: il quadrato di pelle più vicino alla radice (media pesata dei suoi 4 vertici); per le ciglia i vertici delle ciglia di MakeHuman, punto per punto
usaf = np.unique(FC); alb = cKDTree(V[usaf]); cigv = np.unique(np.concatenate([np.unique(x) for x in M['ciglia'].values()])); albc = cKDTree(V[cigv])
PELI = []
for o in list(S.objects):
    if o.type != 'CURVES' or o.name.startswith(('p1', 'p2')): continue
    h = o.data; n = len(h.attributes['position'].data); C = np.empty(n * 3, np.float32); h.attributes['position'].data.foreach_get('vector', C); C = C.reshape(-1, 3).astype(float); k = n // len(h.curves)
    if o.name == 'ciglia': d, i = albc.query(C, k=4); i = cigv[i]
    else: d, i = alb.query(C[::k], k=5); i = usaf[i]
    w = 1 / (d + 5e-4) ** 2; w /= w.sum(1, keepdims=True); PELI.append((o, C, k if o.name != 'ciglia' else 1, i, w))
UOMO = bpy.data.collections.new('UOMO'); S.collection.children.link(UOMO); CORPO = bpy.data.objects.new('CORPO', None); UOMO.objects.link(CORPO)
def adotta(o): S.collection.objects.unlink(o); UOMO.objects.link(o); o.parent = CORPO
for o in [o for o in S.objects if o != CORPO]: adotta(o)
OCCHI = {}; APRI = float(os.environ.get('APRI', 6)); ABBASSA = float(os.environ.get('ABBASSA', 3))
for k, (E, r) in occ.items():
    prima = set(S.objects); occhio(E, r, Vector(E) + Vector((0, -2, 0))); nuovi = [o for o in S.objects if o not in prima]; OCCHI[k] = nuovi
    for o in nuovi: adotta(o)
def rot(v): v = np.asarray(v, float); a = np.linalg.norm(v); return (v / a if a > 1e-9 else np.array([0, 0, 1.0])), a
def gira(P, g, v): 
    u, a = rot(v)
    return P if a < 1e-9 else forma.ruota(P, PERNO, u, a * g)
_ultimo = [None]
def posa(p):
    """p: dizionario di regia.uomo(t): espressioni 0..1, testa (giro z, su/giù x, piega y) in gradi, sguardo (punto), dondolio"""
    ch = tuple(round(float(x), 5) for x in [p[k] for k in U] + list(p['testa']))
    v = np.radians([p['testa'][1], p['testa'][2], p['testa'][0]])
    if ch != _ultimo[0]:
        _ultimo[0] = ch; D = sum((p[k] * U[k] for k in U if abs(p[k]) > 1e-5), np.zeros((nv, 3)))
        Q_ = gira(V + D, GIRA, v); corpo.data.vertices.foreach_set('co', Q_[vi].astype(np.float32).ravel()); corpo.data.update()
        for o, C, k, i, w in PELI:
            sp = (D[i] * w[..., None]).sum(1); g = (GIRA[i] * w).sum(1)
            if k > 1: sp = np.repeat(sp, k, 0); g = np.repeat(g, k)
            o.data.attributes['position'].data.foreach_set('vector', gira(C + sp, g, v).astype(np.float32).ravel()); o.data.update_tag()
    CORPO.location = p['corpo']; CORPO.rotation_euler = [math.radians(a) for a in p['dondola']]; mi = CORPO.matrix_basis.inverted()
    for k, (E, r) in occ.items():
        Et = Vector(gira(np.asarray(E)[None], np.ones(1), v)[0]); mira = mi @ Vector(p['sguardo'])
        d = mira - Vector((0, Et.y, Et.z)); v_ = Euler((math.radians(ABBASSA), 0, math.radians(APRI) * (1 if E[0] > 0 else -1))).to_matrix() @ Vector((0, -1, 0))     # i due occhi guardano paralleli (mai incrociati) e ogni iride sta al centro della sua apertura: dritti sul bersaglio sembrano strabici
        for o in OCCHI[k]: o.location = Et; o.rotation_euler = (d.to_track_quat('-Y', 'Z').to_matrix() @ v_).to_track_quat('-Y', 'Z').to_euler()
dico('uomo pronto')

# ---------------------------------------------------------------- mani: dalla posa a T di MakeHuman; dita piegate con le ossa; polsino di lana
T = forma.carica(DATI, giu=0); VT = T['V']; SK = json_ = __import__('json').load(open(os.path.join(DATI, 'rigs', 'default.mhskel'))); OS, GI = SK['bones'], SK['joints']
gi = lambda n: VT[GI[n]].mean(0)
def mano(piega):
    """piega: {osso: gradi}; torna i vertici della mano destra con il palmo verso +y (verso chi guarda dallo specchio poi si gira) e le dita in su"""
    X = VT.copy(); polso, nocca = gi('wrist.R____head'), gi('finger3-1.R____head'); lungo = norma(nocca - polso); trav = norma(gi('finger2-1.R____head') - gi('finger5-1.R____head')); palmo = norma(np.cross(lungo, trav)); trav = np.cross(palmo, lungo)
    if (gi('finger1-3.R____tail') - polso) @ trav < 0: pass
    figli = lambda b: [b] + [y for c in OS if OS[c]['parent'] == b for y in figli(c)]
    A = {b: np.eye(4) for b in OS}
    for d in '12345':
        acc = np.eye(4)
        for f in '123':
            b = 'finger%s-%s.R' % (d, f); g = piega.get(d + f, 0)
            if g or True:
                c = gi(OS[b]['head']); ax = norma(np.cross(palmo, norma(gi('finger%s-3.R____tail' % d) - gi('finger%s-1.R____head' % d))) * np.array([1.0])) if d != '1' else norma(np.cross(palmo, norma(gi('finger1-3.R____tail') - gi('finger1-2.R____head'))) * 0.35 + lungo * 0.0 + palmo * 0.9)
                if isinstance(g, tuple): g, ax = g[0], norma(trav * g[1][0] + lungo * g[1][1] + palmo * g[1][2])
                m = np.array(Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.radians(g), 4, Vector(ax)) @ Matrix.Translation(-Vector(c))); acc = acc @ m
            A[b] = acc
    Y = np.zeros_like(X); tot = np.zeros(nv); H = np.c_[X, np.ones(nv)]
    for b, w in W_.items():
        if b.startswith('finger') and b.endswith('.R'): Y += w[:, None] * (H @ A[b].T)[:, :3]; tot += w
    X = X * (1 - tot[:, None]) + Y; av = sum(w for b, w in W_.items() if b.startswith('lowerarm') and b.endswith('.R'))
    X = forma.ruota(X, polso, trav, np.radians(-piega.get('polso', 0)) * av)                              # il polso piegato: l'avambraccio va indietro
    B = np.stack([trav, palmo, lungo]); return (X - nocca) @ B.T                                     # x = verso l'indice, y = palmo o dorso, z = lungo le dita; origine alla nocca del medio
braccio = sum(w for b, w in W_.items() if b.endswith('.R') and b.startswith(('wrist', 'metacarpal', 'finger', 'lowerarm'))); FB = T['F'][T['corpo']]; FBT = T['FT'][T['corpo']]; sel = (braccio[FB] > 0.5).all(1); FB, FBT = FB[sel], FBT[sel]
def fai_mano(nome, piega, specchia=False):
    X = mano(piega); X = X * np.array([1, -1, 1]) if specchia else X; f, ft = (FB[:, ::-1], FBT[:, ::-1]) if specchia else (FB, FBT)
    zp = X[GI['wrist.R____head']].mean(0)[2]; cen = X[f].mean(1)[:, 2]; po = cen > zp - 0.028; ma = cen < zp - 0.004
    a, _ = maglia(nome, X, f[po], ft[po], M['UV'], bpy.data.materials['pelle'], 3)
    Z = X.copy(); fm = f[ma]; vm_, iv = np.unique(fm, return_inverse=True); iv = iv.reshape(fm.shape); Q_ = X[vm_]; n_ = normali(Q_, iv); n_ = n_ * (1 if (n_ * (Q_ - Q_.mean(0)) * [1, 1, 0]).sum() > 0 else -1)
    gon = 0.0055 + 0.010 * liscio(zp - 0.02, zp - 0.12, Q_[:, 2]) + 0.0016 * np.sin(Q_[:, 2] * 260 + 9 * Q_[:, 0]) * liscio(zp - 0.03, zp - 0.06, Q_[:, 2]); s_, _ = maglia(nome + '_manica', Q_ + n_ * gon[:, None], iv, ft[ma], M['UV'] * np.array([470, 470]), mu.data.materials[0], 3); so = s_.modifiers.new('sp', 'SOLIDIFY'); so.thickness = 0.003; so.offset = -1
    e = bpy.data.objects.new(nome + '_E', None); S.collection.objects.link(e); a.parent = e; s_.parent = e; e['pezzi'] = [a.name, s_.name]; pal = X[np.unique(f[cen > -0.02])]; e['tocco'] = float(np.percentile(pal[:, 1], 98 if specchia else 2)); return e
APERTA = regia.PIEGA_APERTA; PUNTA = regia.PIEGA_PUNTA
MANI = {'sua': fai_mano('sua', APERTA), 'tua': fai_mano('tua', APERTA, True), 'dito': fai_mano('dito', PUNTA)}
PUNTA_DITO = mano(PUNTA)[GI['finger2-3.R____tail']].mean(0)
def mostra(e, si):
    for n in e['pezzi']: bpy.data.objects[n].hide_render = not si
dico('mani')

# il suo braccio destro vero: quando la mano è sul vetro l'avambraccio del maglione si alza e arriva alla manica della mano (se no ne ha tre)
MU0 = np.empty(len(mu.data.vertices) * 3, np.float32); mu.data.vertices.foreach_get('co', MU0); MU0 = MU0.reshape(-1, 3).astype(float)
AV = sum(w for b, w in W_.items() if b.endswith('.R') and b.startswith(('lowerarm', 'wrist', 'metacarpal', 'finger')))[vm]; AV = liscio(0.15, 0.85, AV); GOM = MU0[(AV > 0.3) & (AV < 0.7)].mean(0); FINEB = MU0[(AV > 0.95) & (MU0[:, 2] < np.percentile(MU0[AV > 0.95][:, 2], 15))].mean(0); LAV = np.linalg.norm(FINEB - GOM)
def fondo_manica(e): o = bpy.data.objects[e['pezzi'][1]]; q = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', q); q = q.reshape(-1, 3); return q[q[:, 2] < np.percentile(q[:, 2], 14)].mean(0)
for e in MANI.values(): e['fondo'] = [float(x) for x in fondo_manica(e)]
# per la mano che scrive: si muove tutto il braccio dalla spalla e il gomito arriva dove comincia la manica della mano (col solo avambraccio le ossa sembravano tre)
SU = sum(w for b, w in W_.items() if b.endswith('.R') and b.startswith('upperarm'))[vm]; AS = liscio(0.1, 0.9, np.clip(SU + AV, 0, 1)); SPA = gi('upperarm01.R____head'); SPA = MU0[(SU > 0.3) & (SU < 0.7) & (AV < 0.05)].mean(0)
def braccio_dito(m, e, k):
    fo = np.array(m @ (Vector(e['fondo']) + Vector((0, 0, 0.03)))); su = norma(np.array(m @ Vector((0, 0, 0))) - fo); d0 = norma(GOM - SPA); v = fo - SPA; d1 = norma(v); L0 = np.linalg.norm(GOM - SPA)
    # l'avambraccio, accorciato e assottigliato, entra nella manica della mano; poi il braccio intero gira sulla spalla
    q = MU0 - GOM; f0 = norma(FINEB - GOM); al = q @ f0; lat = q - al[:, None] * f0; w = AV[:, None]; q = q * (1 - w) + w * (f0 * (np.maximum(al, 0) * 0.45)[:, None] + lat * 0.7); P = q + GOM
    r = P - SPA; al = np.clip(r @ d0, 0, L0); P = P + d0 * (al * (np.linalg.norm(v) / L0 - 1) * k)[:, None] * AS[:, None]
    asse = np.cross(d0, d1); ang = math.atan2(np.linalg.norm(asse), d0 @ d1); P = forma.ruota(P, SPA, norma(asse), ang * k * AS)
    G = SPA + norma(np.array(Matrix.Rotation(ang * k, 3, Vector(norma(asse))) @ Vector(d0))) * (L0 + (np.linalg.norm(v) - L0) * k); f1 = np.array(Matrix.Rotation(ang * k, 3, Vector(norma(asse))) @ Vector(f0))
    a2 = np.cross(f1, su); return forma.ruota(P, G, norma(a2), math.atan2(np.linalg.norm(a2), f1 @ su) * k * AV)
_br = [None]
def braccio_su(e, k):
    ch = None if e is None or k <= 0 else (e.name, round(k, 4), tuple(round(x, 5) for x in e.location), tuple(round(x, 5) for x in CORPO.location))
    if ch == _br[0]: return
    _br[0] = ch; Q_ = MU0
    if ch:
        m = CORPO.matrix_basis.inverted() @ (Matrix.Translation(e.location) @ e.rotation_euler.to_matrix().to_4x4()); dito = e.name.startswith('dito'); Q_ = braccio_dito(m, e, k) if dito else None; verso = np.array(m @ (Vector(e['fondo']) + Vector((0, 0, 0.05)))) - GOM; d0 = norma(FINEB - GOM); d1 = norma(verso); asse = np.cross(d0, d1); ang = math.atan2(np.linalg.norm(asse), d0 @ d1)
        q = MU0 - GOM; al = q @ d0; q = q + d0 * (np.maximum(al, 0) * AV * k * (np.linalg.norm(verso) / LAV - 1))[:, None]; Q_ = Q_ if dito else forma.ruota(q + GOM, GOM, norma(asse), ang * k * AV)
    mu.data.vertices.foreach_set('co', Q_.astype(np.float32).ravel()); mu.data.update()
# ---------------------------------------------------------------- il bagno: piastrelle, porta, cornice, lavandino, lampade
PAV = EZ - 1.66; YV = regia.VETRO; YF = 1.42; XM = 1.02; SOF = PAV + 2.65
def m_piastrelle(chiaro='#8C9A94', scuro='#6E7D78', lx=0.15, lz=0.15, asse='XZ'):
    N = Nodi('piastrelle' + asse + chiaro); g = N.n('NewGeometry').outputs['Position']; se = N.n('SeparateXYZ', Vector=g); co_ = N.n('CombineXYZ'); N.metti(co_, 'X', se.outputs[asse[0]]); N.metti(co_, 'Y', se.outputs[asse[1]])
    b = N.n('TexBrick', dict(offset=0.0 if lx == lz else 0.5), Vector=co_, Scale=1.0); N.metti(b, 'Color1', col(chiaro)); N.metti(b, 'Color2', col(scuro)); N.metti(b, 'Mortar', col('#2E312F')); N.metti(b, 'Mortar Size', 0.0022); N.metti(b, 'Mortar Smooth', 0.25); N.metti(b, 'Brick Width', lx); N.metti(b, 'Row Height', lz)
    sp = N.n('TexNoise', Vector=g, Scale=3.0, Detail=6.0).outputs[0]; c = N.mix(N.rampa(sp, 0.45, 0.8, 0.0, 0.5), b.outputs['Color'], col('#4A4F48')); on = N.n('TexNoise', Vector=g, Scale=9.0).outputs[0]
    bu = N.n('Bump', Strength=0.6, Distance=0.002, Height=N.mat('ADD', N.mat('MULTIPLY', b.outputs['Fac'], -1.0), N.mat('MULTIPLY', on, 0.35)))
    return N.fine(N.n('BsdfPrincipled', Base_Color=c, Roughness=N.mat('ADD', 0.16, N.mat('MULTIPLY', b.outputs['Fac'], 0.6)), Normal=bu))
def m_sem(nome, c, ruv=0.5, met=0.0, rilievo=0.0, sc=60.0):
    N = Nodi(nome); g = N.n('TexCoord').outputs['Object']; no = N.n('TexNoise', Vector=g, Scale=sc, Detail=5.0).outputs[0]; k = dict(Base_Color=N.mix(N.rampa(no, 0.4, 0.75, 0.0, 0.25), col(c), col('#3B3630')), Roughness=N.mat('ADD', ruv, N.mat('MULTIPLY', no, 0.12)), Metallic=met)
    if rilievo: k['Normal'] = N.n('Bump', Strength=0.4, Distance=rilievo, Height=no)
    return N.fine(N.n('BsdfPrincipled', **k))
STANZA = bpy.data.collections.new('STANZA'); S.collection.children.link(STANZA)
def scat(nome, a, b, mat, smusso=0.0, col_=None, padre=None):
    x0, y0, z0 = a; x1, y1, z1 = b; P_ = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; me = bpy.data.meshes.new(nome); me.from_pydata(P_, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.materials.append(mat); o = bpy.data.objects.new(nome, me); (col_ or STANZA).objects.link(o)
    if smusso: m = o.modifiers.new('b', 'BEVEL'); m.width = smusso; m.segments = 3; me.shade_smooth(); o.modifiers.new('n', 'WEIGHTED_NORMAL')
    if padre: o.parent = padre
    return o
def tubo(nome, punti, r, mat, padre=None):
    c = bpy.data.curves.new(nome, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; s = c.splines.new('BEZIER'); s.bezier_points.add(len(punti) - 1)
    for b, p in zip(s.bezier_points, punti): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    c.materials.append(mat); o = bpy.data.objects.new(nome, c); STANZA.objects.link(o); o.parent = padre; return o
PX = m_piastrelle('#5F6F69', '#4A5953'); PY = m_piastrelle('#5F6F69', '#4A5953', asse='YZ'); PV = m_piastrelle('#4A4E4C', '#3C403E', 0.3, 0.3, 'XY'); CROMO = m_sem('cromo', '#B9BCBE', 0.12, 1.0); LEGNO = m_sem('legno', '#A9A79C', 0.38, 0, 0.0002, 6.0); BIANCO_ = m_sem('ceramica', '#C9C8C2', 0.12); INTON = m_sem('intonaco', '#7D7F78', 0.9, 0, 0.001, 30.0)
XP, LP, HP_ = regia.PORTA_X, 0.80, 2.02                                                                # la porta nella parete di fondo
for a, b in (((-XM, YF, PAV), (XP - LP / 2, YF + 0.12, SOF)), ((XP + LP / 2, YF, PAV), (XM, YF + 0.12, SOF)), ((XP - LP / 2, YF, PAV + HP_), (XP + LP / 2, YF + 0.12, SOF))): scat('fondo', a, b, PX)
for s in (-1, 1): scat('fianco', (s * XM, -2.6, PAV), (s * (XM + 0.1), YF + 0.1, SOF), PY)
scat('pavimento', (-XM, -2.6, PAV - 0.1), (XM, YF, PAV), PV); scat('soffitto', (-XM, -2.6, SOF), (XM, YF, SOF + 0.1), INTON)
for a, b in (((-0.055 - LP / 2, -0.02, 0), (-LP / 2, 0.13, HP_ + 0.06)), ((LP / 2, -0.02, 0), (LP / 2 + 0.055, 0.13, HP_ + 0.06)), ((-LP / 2, -0.02, HP_), (LP / 2, 0.13, HP_ + 0.06))): scat('stipite', (a[0] + XP, a[1] + YF, a[2] + PAV), (b[0] + XP, b[1] + YF, b[2] + PAV), LEGNO, 0.004)
CARD = bpy.data.objects.new('cardine', None); STANZA.objects.link(CARD); CARD.location = (XP - LP / 2, YF + 0.03, PAV)       # la porta: si apre verso fuori, ruota sul cardine
scat('anta', (0.003, 0, 0.024), (LP - 0.003, 0.04, HP_ - 0.003), LEGNO, 0.002, padre=CARD)
for z0, z1 in ((0.16, 0.86), (1.04, 1.86)):
    for a, b in (((0.12, -0.010, z0), (LP - 0.12, 0, z0 + 0.03)), ((0.12, -0.010, z1 - 0.03), (LP - 0.12, 0, z1)), ((0.12, -0.0088, z0 + 0.004), (0.149, 0, z1 - 0.004)), ((LP - 0.149, -0.0088, z0 + 0.004), (LP - 0.12, 0, z1 - 0.004))): scat('cornice', a, b, LEGNO, 0.004, padre=CARD)
scat('placca', (LP - 0.085, -0.007, 0.90), (LP - 0.043, 0, 1.10), CROMO, 0.003, padre=CARD); MAN = bpy.data.objects.new('maniglia', None); STANZA.objects.link(MAN); MAN.parent = CARD; MAN.location = (LP - 0.064, 0, 1.03)
tubo('leva', [(0, 0, 0), (0, -0.035, 0), (-0.018, -0.052, 0), (-0.07, -0.054, 0), (-0.118, -0.050, -0.002)], 0.0088, CROMO, MAN); tubo('chiave', [(LP - 0.064, 0, 0.94), (LP - 0.064, -0.022, 0.94)], 0.004, CROMO, CARD)
# fuori dalla porta: corridoio buio con una luce fredda in fondo (la riga sotto la porta, la sagoma quando si apre)
scat('corr_pav', (-1.6, YF, PAV - 0.1), (1.6, YF + 2.4, PAV), INTON); scat('corr_fondo', (-1.6, YF + 2.4, PAV), (1.6, YF + 2.5, SOF), INTON)
def luce(p, forza, sx, sy, colore, verso, nome='l'):
    l = bpy.data.lights.new(nome, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = forza; l.color = colore; o = bpy.data.objects.new(nome, l); o.location = Vector(p); o.rotation_euler = (Vector(verso) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; S.collection.objects.link(o); return o
L_CORR = luce((XP + 0.1, YF + 2.2, PAV + 0.9), 60, 1.1, 1.6, (0.62, 0.80, 1.0), (XP, YF, PAV + 0.6), 'corridoio')
PIEDI = [scat('piede', (XP + d - 0.045, YF + 0.075, PAV), (XP + d + 0.045, YF + 0.34, PAV + 0.09), m_sem('scarpa', '#101010', 0.6), 0.02) for d in (-0.10, 0.12)]
# la parete dello specchio: piastrelle con un'apertura, cornice sottile, lampada sopra, lavandino e bicchiere davanti
XA, ZA0, ZA1 = 0.36, EZ - 0.47, EZ + 0.31; PARETE = []
for a, b in (((-XM, YV - 0.06, PAV), (-XA, YV, SOF)), ((XA, YV - 0.06, PAV), (XM, YV, SOF)), ((-XA, YV - 0.06, PAV), (XA, YV, ZA0)), ((-XA, YV - 0.06, ZA1), (XA, YV, SOF))): PARETE.append(scat('parete', a, b, PX))
for a, b in (((-XA - 0.018, ZA0 - 0.018), (-XA, ZA1 + 0.018)), ((XA, ZA0 - 0.018), (XA + 0.018, ZA1 + 0.018)), ((-XA, ZA0 - 0.018), (XA, ZA0)), ((-XA, ZA1), (XA, ZA1 + 0.018))): PARETE.append(scat('cornice_s', (a[0], YV - 0.075, a[1]), (b[0], YV + 0.004, b[1]), CROMO, 0.003))
yl, zl = YV - 0.06, EZ - 0.66
def lavabo():
    n, na = 26, 72; P_, F_ = [], []
    for i in range(n):
        t = i / (n - 1); r = [(0.02, -0.13), (0.10, -0.125), (0.19, -0.09), (0.225, -0.02), (0.232, 0.004), (0.245, 0.010), (0.258, 0.004), (0.262, -0.03), (0.22, -0.13), (0.12, -0.19)]; u = t * (len(r) - 1); j = min(int(u), len(r) - 2); q = u - j; a, b = r[j], r[j + 1]; ra, z = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
        for k in range(na): w_ = 2 * np.pi * k / na; P_.append((ra * 1.18 * math.copysign(abs(math.cos(w_)) ** 0.8, math.cos(w_)), yl - 0.25 + ra * 0.92 * math.copysign(abs(math.sin(w_)) ** 0.8, math.sin(w_)), zl + z))
    F_ = [(i * na + j, (i + 1) * na + j, (i + 1) * na + (j + 1) % na, i * na + (j + 1) % na) for i in range(n - 1) for j in range(na)]; me = bpy.data.meshes.new('lavabo'); me.from_pydata(P_, [], F_); me.shade_smooth(); me.materials.append(BIANCO_); o = bpy.data.objects.new('lavabo', me); STANZA.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; return o
PARETE.append(lavabo()); PARETE.append(tubo('rubinetto', [(0, yl - 0.05, zl), (0, yl - 0.05, zl + 0.11), (0, yl - 0.09, zl + 0.155), (0, yl - 0.15, zl + 0.13), (0, yl - 0.155, zl + 0.10)], 0.012, CROMO)); PARETE.append(tubo('leva_r', [(0, yl - 0.045, zl + 0.13), (0.0, yl - 0.02, zl + 0.19)], 0.006, CROMO))
PARETE.append(scat('mensola', (-XA, yl - 0.10, ZA0 - 0.055), (XA, yl, ZA0 - 0.040), BIANCO_, 0.003))
N = Nodi('plastica'); VERDE = N.fine(N.n('BsdfPrincipled', Base_Color=col('#7C2A24'), Roughness=0.3, Subsurface_Weight=0.2)); BIC = m_sem('bicchiere', '#7F8C8E', 0.2)
def giro(nome, prof, c, mat, na=48):
    P_ = [(c[0] + r * math.cos(2 * np.pi * k / na), c[1] + r * math.sin(2 * np.pi * k / na), c[2] + z) for r, z in prof for k in range(na)]; F_ = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(len(prof) - 1) for j in range(na)]; me = bpy.data.meshes.new(nome); me.from_pydata(P_, [], F_); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new(nome, me); STANZA.objects.link(o); return o
cb = (0.25, yl - 0.05, ZA0 - 0.040); PARETE += [giro('bicchiere', [(0.0, 0.0), (0.030, 0.0), (0.034, 0.09), (0.031, 0.09), (0.028, 0.006), (0, 0.006)], cb, BIC), tubo('spazzolino', [(cb[0] - 0.01, cb[1], cb[2] + 0.01), (cb[0] + 0.018, cb[1], cb[2] + 0.10), (cb[0] + 0.045, cb[1], cb[2] + 0.18)], 0.0042, VERDE)]
# luci: tubo al neon sopra lo specchio, dalla sua parte (illumina lui) e dalla tua (illumina la parete)
N = Nodi('neon'); NEON = N.n('Emission', Color=(0.86, 1.0, 0.93, 1), Strength=9.0); MN = N.fine(NEON)
PARETE.append(tubo('tubo_neon', [(-0.27, yl - 0.05, ZA1 + 0.09), (0, yl - 0.05, ZA1 + 0.09), (0.27, yl - 0.05, ZA1 + 0.09)], 0.013, MN)); PARETE.append(scat('base_neon', (-0.30, yl - 0.035, ZA1 + 0.065), (0.30, yl, ZA1 + 0.115), BIANCO_, 0.004))
VISO = (0, naso[1], EZ - 0.02)
L_SUA = luce((-0.34, YV + 0.05, EZ + 0.52), 5.2, 0.50, 0.10, (0.88, 1.0, 0.95), VISO, 'sua'); L_LATO = luce((0.92, -0.30, EZ - 0.05), 0.9, 0.35, 0.8, (1.0, 0.86, 0.70), VISO, 'lato'); L_DIETRO = luce((0.75, 0.85, EZ + 0.65), 10, 0.3, 0.6, (0.72, 0.88, 1.0), VISO, 'dietro')
L_TUA = luce((0, YV - 0.30, EZ + 0.55), 5, 0.6, 0.12, (0.88, 1.0, 0.95), (0, YV - 0.05, EZ - 0.7), 'tua'); L_TUA.visible_glossy = False; L_SOF = luce((0.0, 0.75, SOF - 0.03), 4.5, 0.4, 0.4, (0.85, 1.0, 0.94), (0.05, 0.9, PAV), 'soffitto_l')
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.006, 0.008, 0.008, 1)
LUCI = {l.name: (l, l.data.energy) for l in (L_SUA, L_LATO, L_DIETRO, L_TUA, L_SOF, L_CORR)}

# ---------------------------------------------------------------- il vetro appannato: alone di fiato, scritta fatta col dito
from PIL import ImageDraw, ImageFont
RIS = 900; LV = (0.62, 0.62 * 1.0)                                                                       # il quadrato di vetro dipinto: 62 cm, centrato su regia.FIATO
rng = np.random.default_rng(4); _r = ndi.gaussian_filter(rng.normal(size=(RIS, RIS)), 26); _r /= _r.std(); _f = ndi.gaussian_filter(rng.normal(size=(RIS, RIS)), 1.1); _f /= _f.std()
yy, xx = np.mgrid[0:RIS, 0:RIS] / (RIS - 1) - 0.5; IM_V = bpy.data.images.new('vetro', RIS, RIS, float_buffer=True); IM_V.colorspace_settings.name = 'Non-Color'
def appanna(t):
    q = regia.vetro(t); A_ = np.zeros((RIS, RIS))
    for (cx, cz, rx, rz, f) in q['aloni']: A_ = np.maximum(A_, f * liscio(1.0, 0.55, np.hypot((xx * LV[0] - cx) / rx, (-yy * LV[1] - cz) / rz) + 0.07 * _r))
    if q['tratti']:
        im = Image.new('L', (RIS, RIS), 0); d = ImageDraw.Draw(im); px = lambda p: ((p[0] / LV[0] + 0.5) * RIS, (0.5 - p[1] / LV[1]) * RIS); lar = 0.0115 / LV[0] * RIS
        for tr_ in q['tratti']:
            pp = [px(p) for p in tr_]
            if len(pp) > 1: d.line(pp, fill=255, width=int(lar), joint='curve')
            for p in pp: d.ellipse((p[0] - lar / 2, p[1] - lar / 2, p[0] + lar / 2, p[1] + lar / 2), fill=255)
        for (x, z0, z1) in q['colature']: a, b = px((x, z0)), px((x, z1)); d.line([a, b], fill=235, width=5); d.ellipse((b[0] - 4, b[1] - 5, b[0] + 4, b[1] + 4), fill=255)
        s_ = ndi.gaussian_filter(np.asarray(im, float) / 255, 1.6); A_ = A_ * (1 - 0.93 * np.clip(s_ * 1.3 + 0.10 * _f * s_, 0, 1))
    global IM_V
    v_ = IM_V; IM_V = bpy.data.images.new('vetro', RIS, RIS, float_buffer=True); IM_V.colorspace_settings.name = 'Non-Color'; TEX_V.image = IM_V; bpy.data.images.remove(v_)   # un'immagine nuova ogni volta: con i dati persistenti Cycles tiene quella vecchia
    B_ = np.ones((RIS, RIS, 4), np.float32); B_[..., :3] = np.clip(A_ * (1 + 0.05 * _f), 0, 1)[..., None]; IM_V.pixels.foreach_set(B_[::-1].ravel()); IM_V.update(); return A_.max() > 0.003
N = Nodi('fiato'); TEX_V = N.n('TexImage', dict(image=IM_V, extension='CLIP'), Vector=N.n('UVMap').outputs[0]); a_ = TEX_V.outputs[0]; dif = N.n('BsdfDiffuse', Color=col('#C4CFCC')); tr_ = N.n('BsdfTranslucent', Color=col('#C4CFCC')); m1 = N.n('MixShader', Fac=0.65); N.metti(m1, '1', dif); N.metti(m1, '2', tr_); m2 = N.n('MixShader', Fac=N.mat('MULTIPLY', a_, 0.86)); N.metti(m2, '1', N.n('BsdfTransparent')); N.metti(m2, '2', m1)
fx, fz = regia.FIATO; me = bpy.data.meshes.new('fiato'); me.from_pydata([(fx - LV[0] / 2, YV - 0.012, EZ + fz - LV[1] / 2), (fx + LV[0] / 2, YV - 0.012, EZ + fz - LV[1] / 2), (fx + LV[0] / 2, YV - 0.012, EZ + fz + LV[1] / 2), (fx - LV[0] / 2, YV - 0.012, EZ + fz + LV[1] / 2)], [], [(0, 1, 2, 3)]); u_ = me.uv_layers.new(name='uv'); u_.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); me.materials.append(N.fine(m2)); FIATO = bpy.data.objects.new('fiato', me); S.collection.objects.link(FIATO)
# il terzo: la stessa persona, copiata, ferma nel corridoio
TERZO = bpy.data.objects.new('terzo', None); TERZO.instance_type = 'COLLECTION'; TERZO.instance_collection = UOMO; S.collection.objects.link(TERZO); TERZO.location = (XP + 0.02, YF + 0.55, 0)
GAMBE = [tubo('gamba', [(XP + d, YF + 0.62, PAV), (XP + d, YF + 0.60, PAV + 0.5), (XP + d * 0.9, YF + 0.62, EZ - 0.55)], 0.075, m_sem('calzoni', '#0C0D10', 0.9)) for d in (-0.09, 0.11)]; dico('bagno')

# ---------------------------------------------------------------- camera e render
cam = bpy.data.cameras.new('c'); cam.sensor_width = 24; cam.sensor_fit = 'HORIZONTAL'; CAM = bpy.data.objects.new('c', cam); S.collection.objects.link(CAM); S.camera = CAM
S.render.engine = 'CYCLES'; y = S.cycles; y.device = 'CPU'; y.samples = CAMP; y.use_adaptive_sampling = True; y.adaptive_threshold = 0.03; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; y.max_bounces = 4; y.diffuse_bounces = 1; y.glossy_bounces = 2; y.transmission_bounces = 4; y.use_light_tree = False; y.transparent_max_bounces = 8; y.caustics_reflective = y.caustics_refractive = False; y.sample_clamp_indirect = 2; y.sample_clamp_direct = 12; y.seed = 0; y.use_animated_seed = True
S.cycles_curves.shape = 'RIBBONS'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.resolution_x = LARG; S.render.resolution_y = LARG * 16 // 9; S.render.use_persistent_data = True
for n in ('peluria', 'p1', 'p2'): bpy.data.objects[n].hide_render = True                                 # invisibili a questa grandezza, e la luce sotto pelle di Burley costa un terzo in meno
next(x for x in bpy.data.materials['pelle'].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').subsurface_method = 'BURLEY'
if os.environ.get('FILI'): S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ['FILI'])
MONDO = dict(EZ=EZ, naso=naso, YV=YV, YF=YF, PAV=PAV)
def ferma(o, p):
    if p is None: mostra(o, False); return
    mostra(o, True); o.rotation_euler = [math.radians(a) for a in p[1]]; x, d, z = p[0]                   # d = distanza dal vetro
    if o == MANI['dito']: o.location = Vector((x, YV + d + 0.006, z)) - o.rotation_euler.to_matrix() @ Vector(PUNTA_DITO)
    else: o.location = (x, YV + (-d if o == MANI['tua'] else d) - o['tocco'], z)
def fotogramma(i, percorso):
    t = i / regia.FPS; q = regia.quadro(t, MONDO); c = q['camera']; CAM.location = c['da']; mira = Vector(c['a']); CAM.rotation_euler = (mira - CAM.location).to_track_quat('-Z', 'Y').to_euler(); CAM.rotation_euler.rotate_axis('Z', math.radians(c.get('storta', 0))); cam.lens = c['lente']; cam.dof.use_dof = True; cam.dof.aperture_fstop = c.get('f', 5.6); cam.dof.focus_distance = max(0.05, (Vector(c['fuoco']) - CAM.location).dot((mira - CAM.location).normalized()))
    vede = q['uomo'] is not None; UOMO.hide_render = not vede
    if vede: posa(q['uomo'])
    TERZO.hide_render = not q.get('terzo', False)
    for g in GAMBE: g.hide_render = not q.get('terzo', False); g.location.y = q.get('terzo_y', 0.6) - 0.6
    if q.get('terzo'): TERZO.location = (XP + q.get('terzo_x', 0.0), YF + q.get('terzo_y', 0.55), 0.0)
    for k in MANI: ferma(MANI[k], q['mani'].get(k))
    lui = next((k for k in ('sua', 'dito') if q['mani'].get(k)), None); braccio_su(MANI[lui] if lui else None, q.get('alza', 1.0))
    FIATO.hide_render = not appanna(t) or bool(os.environ.get('SENZA_FIATO')); CARD.rotation_euler = (0, 0, math.radians(q['porta'])); MAN.rotation_euler = (0, math.radians(-q['maniglia']), 0); CARD.location.y = YF + 0.03 + q.get('scossa', 0)
    for o in PARETE: o.hide_render = not q['parete']
    L_SUA.location.y = YV + (0.20 if q['parete'] else 0.05)                                         # nel campo largo la lampada non deve spuntare dal muro
    for j, o in enumerate(PIEDI): o.hide_render = not q['piedi']; o.location.x = q.get('passo', 0) * (1 if j else 0.6)
    for k, (l, e) in LUCI.items(): l.data.energy = e * q['luci'].get(k, 1.0) * q['luci'].get('tutte', 1.0)
    NEON.inputs['Strength'].default_value = 9.0 * q['luci'].get('tutte', 1.0); S.view_settings.exposure = q.get('espo', 0.35); S.frame_set(i); S.render.filepath = percorso
    if os.environ.get('RITAGLIO'): S.render.use_border = S.render.use_crop_to_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = map(float, os.environ['RITAGLIO'].split(','))
    bpy.ops.render.render(write_still=True)
if os.environ.get('PROVA_TEMPI'):                                                                     # quanto costa ogni cosa (un fotogramma a vuoto, poi uno per variante)
    i = int(FOTO); fotogramma(i, '/tmp/_v.png')
    def misura(n): q = time.time(); fotogramma(i + 1, os.path.join(OUT, n + '.png')); dico(n, round(time.time() - q, 1))
    misura('base'); sk = next(x for x in bpy.data.materials['pelle'].node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); y.samples = 1; misura('un_campione'); y.samples = CAMP
    for n in ('peluria', 'p1', 'p2'): bpy.data.objects[n].hide_render = True
    misura('senza_peluria'); sk.subsurface_method = 'BURLEY'; misura('burley'); y.max_bounces = 3; y.diffuse_bounces = 1; y.glossy_bounces = 2; misura('rimbalzi'); y.use_light_tree = False; misura('senza_albero'); FOTO = ''
if FOTO:
    lista = []
    for p in FOTO.split(','):
        a, _, s = p.partition(':'); a = a.split('-'); lista += list(range(int(a[0]), int(a[-1]) + 1, int(s or 1)))
    for i in lista:
        f = os.path.join(OUT, '%05d.png' % i)
        if os.path.exists(f): continue
        try: os.close(os.open(f + '.preso', os.O_CREAT | os.O_EXCL))                                       # più processi insieme sulla stessa lista: ognuno si prenota il fotogramma
        except FileExistsError: continue
        fotogramma(i, f); dico('fatto', i)
