"""Sala operatoria: tavolo, lampada scialitica a due corpi, carrello con gli strumenti."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
import comune as c, pezzi as p, presi as q, stoffa as s, superfici, disegni, esporta

INOX, INOX_L, NERO, GOMMA = 'acciaio:#c5c7c8|r=.27', 'acciaio:#cdcfd0|r=.20|sporco=.6', 'lucida:#26282b|r=.36', 'gomma:#26272a|r=.6'
CUSC = 'vinile:#212326|foto=Leather026|passo=.22|r=.42|grana=.7'
TELO = 'tela:#3f7a63|foto=Fabric032|passo=.10|trama=.7|sporco=.5'


def cuscino(w, l, h, z, y, ang=0.0, perno=0.0, mat=CUSC):
    """Imbottitura con la pancia appena gonfia e la cucitura a meta' altezza; `ang` la inclina attorno a (perno, z)."""
    o = c.scatola((w, l, h), (0, 0, h / 2), .020, 3, mat, nome='imbottitura'); bm = c.bmesh.new(); bm.from_mesh(o.data)
    for x in (-w * .28, w * .28): c.bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    for v in bm.verts:
        a, b = v.co.x / (w / 2), v.co.y / (l / 2); g = max(0, 1 - a ** 4) * max(0, 1 - b ** 6)
        if v.co.z > h * .8: v.co.z += .006 * g
    bm.to_mesh(o.data); bm.free(); o.data.transform(c.Matrix.Translation((0, perno, z)) @ c.Matrix.Rotation(math.radians(ang), 4, 'X') @ c.Matrix.Translation((0, y - perno, 0))); return o


def tavolo_pezzi():
    P = []; Z = .845  # piano sotto le imbottiture
    # base con paraurti, copertura d'acciaio e pedali
    P.append(c.lastra(c.rettangolo(.56, 1.02, .10, 5), .030, (0, .02, .052), s=.008, seg=2, mat='gomma:#2b2d30|r=.55', nome='paraurti'))
    sez = [[(x * k, .02 + y * kk, z) for x, y in c.rettangolo(.52, .98, .10, 5)] for z, k, kk in ((.066, 1, 1), (.100, 1, 1), (.128, .975, .985), (.146, .90, .95), (.150, .80, .90))]; P.append(c.loft(sez, INOX, (False, True), 'base'))
    for x in (-.20, .20):
        for y in (-.40, .44): P.append(c.sposta(p.ruota_doppia(.024, gambo=.020, lati=10, giro=int(100 * x + 90 * y) % 360), (x, y, 0)))
    for i, m in enumerate(('lucida:#a83a2d|r=.4', 'lucida:#3c7a4a|r=.4')): P.append(c.scatola((.075, .062, .012), (-.05 + i * .10, -.525, .070), .004, 2, m, (-12, 0, 0), 'pedale')); P.append(c.trave((-.05 + i * .10, -.50, .070), (-.05 + i * .10, -.42, .075), .022, .008, .001, 1, INOX, 'leva'))
    # colonna telescopica in tre canne, soffietto, testa di comando
    for w, d, z0, z1 in ((.300, .340, .145, .400), (.268, .308, .395, .560), (.236, .276, .555, .700)): P.append(c.scatola((w, d, z1 - z0), (0, .06, (z0 + z1) / 2), .012, 2, INOX_L, nome='canna')); P.append(c.scatola((w + .006, d + .006, .010), (0, .06, z1 - .004), .003, 1, INOX, nome='collarino'))
    P.append(c.scatola((.34, .60, .085), (0, .02, .742), .016, 3, 'abs:#c3c6c1', nome='testa')); P.append(c.scatola((.40, .16, .055), (0, -.20, .780), .010, 2, INOX, nome='traversa')); P.append(c.scatola((.40, .16, .055), (0, .24, .780), .010, 2, INOX, nome='traversa'))
    P.append(c.targa('pannello_tavolo', .150, .056, (.1712, .02, .744), (90, 0, 90), k=2.0, spesso=.003))
    # sezioni: (y0, y1, inclinazione, perno, larghezza); le gambe sono due
    SEZ = [(.735, 1.02, 7, .725, .40), (.075, .715, 0, 0, .52), (-.385, .055, 0, 0, .52)]
    for y0, y1, a, pe, w in SEZ:
        P.append(cuscino(w, y1 - y0, .066, Z, (y0 + y1) / 2, a, pe)); t = c.lastra(c.rettangolo(w - .03, y1 - y0 - .008, .02, 3), .014, (0, 0, 0), s=.003, seg=1, mat=INOX, nome='piastra'); t.data.transform(c.Matrix.Translation((0, pe, Z - .007)) @ c.Matrix.Rotation(math.radians(a), 4, 'X') @ c.Matrix.Translation((0, (y0 + y1) / 2 - pe, 0))); P.append(t)
    for sx in (-1, 1):
        cu = cuscino(.250, .600, .066, Z, -.700, 9, -.395); cu.data.transform(c.Matrix.Translation((sx * .134, 0, 0))); P.append(cu); t = c.lastra(c.rettangolo(.225, .59, .02, 3), .014, s=.003, seg=1, mat=INOX, nome='piastra'); t.data.transform(c.Matrix.Translation((sx * .134, -.395, Z - .007)) @ c.Matrix.Rotation(math.radians(9), 4, 'X') @ c.Matrix.Translation((0, -.305, 0))); P.append(t)
        # guide laterali con distanziali e snodi
        for y0, y1 in ((.105, .690), (-.360, .030)): P.append(c.trave((sx * .292, y0, Z - .008), (sx * .292, y1, Z - .008), .010, .026, .0015, 1, INOX_L, 'guida')); P += [c.tubo([(sx * .245, y, Z - .008), (sx * .288, y, Z - .008)], .008, 7, mat=INOX, nome='distanziale') for y in (y0 + .06, (y0 + y1) / 2, y1 - .06)]
        for y in (.725, .065, -.390): P.append(c.tornio([(.026, 0), (.030, .004), (.030, .022), (.024, .027), (0, .028)], (sx * (.245 if y < .7 else .205), y, Z - .016), (0, 90 * sx, 0), 12, INOX, 'snodo'))
        P.append(p.manopola((sx * .236, .725, Z - .016), (0, 90 * sx, 0), .020, .022, NERO, 8))
    # reggibraccio con cinghia, archetto da anestesia, pulsantiera, cinghia per il corpo
    B = c.Vector((-.300, .560, Z - .004)); M = c.Matrix.Translation(B) @ c.Matrix.Rotation(math.radians(68), 4, 'Z')
    br = [c.lastra(c.rettangolo(.150, .600, .04, 4), .012, (0, .335, 0), s=.003, seg=1, mat=INOX, nome='piastra'), c.scatola((.142, .585, .042), (0, .335, .029), .016, 3, CUSC, nome='imbottitura'), c.scatola((.158, .046, .050), (0, .40, .028), .017, 2, 'tela:#39434d|foto=Fabric060|passo=.05|r=.9', nome='cinghia'), c.scatola((.050, .080, .045), (0, .0, -.012), .006, 2, INOX, nome='morsetto')]; [b.data.transform(M) for b in br]; P += br; P.append(p.manopola((-.300, .560, Z - .040), (180, 0, 0), .021, .030, NERO, 8))
    P.append(c.tubo([(.300, .700, Z - .05), (.300, .700, Z + .40), (-.300, .700, Z + .40), (-.300, .700, Z - .05)], .0065, 8, .06, 5, 'cromo|ruggine=.2', nome='archetto')); P += [c.scatola((.030, .036, .050), (x, .700, Z - .008), .005, 1, INOX, nome='morsetto') for x in (-.302, .302)]; P += [p.manopola((x + math.copysign(.014, x), .700, Z - .010), (0, 90 * np.sign(x), 0), .014, .020, NERO, 7) for x in (-.302, .302)]
    P.append(c.scatola((.030, .075, .170), (.322, -.16, Z - .075), .010, 3, 'abs:#4a5258|giallo=0', nome='telecomando')); P.append(c.targa('tasti_tavolo', .058, .135, (.3378, -.16, Z - .070), (90, 0, 90), k=2.2, spesso=.002)); P.append(p.cavo([(.322, -.16, Z - .158), (.322, -.15, Z - .26), (.30, -.05, Z - .36), (.24, .02, Z - .27), (.17, .02, Z - .12)], .0045, GOMMA, 6, 4))
    ci = [(x, z) for x, z in ((-.300, Z - .020), (-.290, Z + .030), (-.262, Z + .064), (-.235, Z + .0735), (0, Z + .0765), (.235, Z + .0735), (.262, Z + .064), (.290, Z + .030), (.300, Z - .020))]; V = [(x, y, z) for y in (-.215, -.165) for x, z in ci]; n = len(ci); me = c.bpy.data.meshes.new('ci'); me.from_pydata(V, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]); L = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(ci, ci[1:])])]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([(L[k % n], .05 * (k // n)) for f in me.polygons for k in f.vertices], np.float32).ravel()); me.update(); o = c._oggetto('cinghia', me, 'tela:#30465e|foto=Fabric060|passo=.05|r=.88|sporco=1'); o.data.flip_normals() if o.data.polygons[3].normal.z < 0 else None; P.append(o); P.append(c.scatola((.062, .058, .012), (.12, -.19, Z + .082), .003, 1, INOX_L, nome='fibbia')); return P


def telo_gambe():
    """Telo verde piegato di traverso sulle gambe, che ricade dai due lati."""
    Z = .845; O = []
    for sx in (-1, 1): b = cuscino(.262, .62, .075, Z, -.700, 9, -.395); b.data.transform(c.Matrix.Translation((sx * .134, 0, 0))); O.append(s.ostacolo(b, .004, 14))
    O.append(s.ostacolo(c.scatola((.52, .50, .12), (0, -.16, Z + .012), .02, 2, 'x', nome='urto'), .004, 14)); O += [s.ostacolo(c.scatola((.014, .42, .03), (x, -.16, Z - .008), .003, 1, 'x', nome='urto'), .003, 8) for x in (-.292, .292)]
    rng = np.random.default_rng(6); f = rng.random(6) * 6.28
    def piega(x, y): a = math.radians(-9); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); return (X * .93, -.66 + Y * .95, Z + .125 + .030 * math.sin(X * 9 + f[0]) * math.sin(Y * 11 + f[1]) + .016 * math.sin(X * 24 + Y * 8 + f[2]))
    t = s.telo(1.30, .74, .022, mat=TELO, nome='telo', piega=piega); s.stoffa(t, .24, 16, .30, 5, restringi=-.012, distanza=.003, distanza_se=.004, aria=1.2, attrito=10); s.simula([t], 85); a = s.ferma(t); [c.bpy.data.objects.remove(o) for o in (t, *O)]; return [[a]]


def tavolo_operatorio():
    c.pulisci(); T = c.unisci(tavolo_pezzi(), 'tavolo_operatorio'); print('tavolo', c.conta(T), flush=True); (a,), = s.conserva('telo_tavolo', telo_gambe); b = s.orlo(s.alleggerisci(a, 1500, 'telo'), .002); ob = c.unisci([T, b], 'tavolo_operatorio')
    m = c.atlante(ob, 'tavolo_operatorio', 1024, seme=71, alte=[], campioni=24); m['doppio'] = True
    c.scrivi('tavolo_operatorio', [ob], {'tavolo_operatorio': m}, [c.solido(-.28, -.50, 0, .28, .54, .16), c.solido(-.17, -.12, .16, .17, .24, .76), c.solido(-.30, -.98, .76, .30, 1.02, .92)], 'metallo', 'testa verso -z; piano a 0,91 m: l\'arma da potenziare si appoggia a (0, 0.92, 0.1)', punti=dict(piano=[0, .92, .12]))


def pannello_tavolo():
    I, d = disegni.aperta(300, 112, (58, 66, 72))
    for i in range(6): x = 12 + i * 47; d.rounded_rectangle((x, 40, x + 40, 98), 8, fill=(182, 188, 186) if i != 5 else (170, 60, 48)); d.polygon([(x + 20, 52), (x + 9, 78), (x + 31, 78)] if i % 2 == 0 else [(x + 20, 86), (x + 9, 60), (x + 31, 60)], fill=(48, 56, 62) if i != 5 else (240, 230, 224))
    d.text((12, 10), 'TAVOLO', font=disegni.car(19, 'SemiBold'), fill=(210, 214, 212)); d.ellipse((262, 12, 280, 30), fill=(80, 200, 110)); return disegni.pronta(I)


def tasti_tavolo():
    I, d = disegni.aperta(150, 350, (70, 78, 84))
    for i in range(5):
        for j in range(2): x, y = 14 + j * 64, 20 + i * 64; d.rounded_rectangle((x, y, x + 56, y + 54), 10, fill=(196, 200, 196)); k = 1 if j == 0 else -1; d.polygon([(x + 28, y + 27 - 13 * k), (x + 14, y + 27 + 10 * k), (x + 42, y + 27 + 10 * k)], fill=(46, 54, 60))
    return disegni.pronta(I)


# ---------------------------------------------------------------- scialitica

BIANCO = 'vernice:#d3d5cf|r=.34|spigoli=.6'


def lente(lato=256):
    """Faccia accesa di una lampada: bulbo, parabola a spicchi, bordo piu' fioco."""
    y, x = np.mgrid[0:lato, 0:lato]; x, y = (x + .5) / lato * 2 - 1, (y + .5) / lato * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x); n = np.floor(r * 7); sp = .82 + .18 * np.cos(a * 24 + n * math.pi) * np.cos(r * 7 * 2 * math.pi); g = .34 * np.clip(1.15 - r, 0, 1) ** .8 * sp + 1.0 * np.exp(-(r / .20) ** 2) + .28 * np.exp(-(r / .5) ** 2); g *= superfici.sale(r, 1.0, .95); return np.clip(g[..., None] * np.array([1.0, .955, .87]), 0, 1).astype(np.float32)


def calotta(R, n, r0):
    """Corpo della lampada, con la faccia verso -Z: cupola, bordo di gomma, piatto scuro, n lampade in cerchio piu' una al centro. Ritorna (pezzi, dischi accesi)."""
    P = [c.tornio([(R * .985, .004), (R, .012), (R, .034), (R * .975, .048), (R * .90, .078), (R * .74, .108), (R * .50, .130), (R * .26, .140), (0, .142)], lati=36, mat=BIANCO, nome='cupola', tappi=False), c.tornio([(R * .965, .010), (R * .985, -.004), (R * 1.006, -.002), (R * 1.012, .010), (R * 1.0, .020)], lati=36, mat='gomma:#5b6064|r=.5', nome='bordo', tappi=False)]; D = []
    C = [(0, 0)] + [(R * .63 * math.cos(2 * math.pi * i / n + .3), R * .63 * math.sin(2 * math.pi * i / n + .3)) for i in range(n)]; f = c.lastra([(R * .97 * math.cos(2 * math.pi * i / 36), R * .97 * math.sin(2 * math.pi * i / 36)) for i in range(36)], .006, (0, 0, .012), s=0, seg=1, mat='lucida:#8e9496|r=.3', nome='piatto', fori=[c.cerchio(r0, 14, k) for k in C]); P.append(f)
    for x, y in C:
        P.append(c.tornio([(r0 * .93, .034), (r0 * .97, .008), (r0 * 1.03, .002), (r0 * 1.10, .006), (r0 * 1.11, .010)], (x, y, 0), lati=14, mat='cromo|r=.12|ruggine=0', nome='ghiera', tappi=False)); D.append((x, y, .022, r0 * 1.06))
    P.append(c.tubo([(0, 0, .010), (0, 0, -.050)], .0095, 8, mat='cromo', nome='stelo')) ; P.append(c.tornio([(0, -.150), (.013, -.148), (.0165, -.140), (.0150, -.100), (.0175, -.062), (.0215, -.050), (.0215, -.044), (.010, -.040)], lati=12, mat='lucida:#7f9aa3|r=.34', nome='impugnatura'))
    for a in (40, 220): u = c.Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0)); w = c.Vector((-u.y, u.x, 0)); P.append(c.tubo([u * (R * .97) + w * .085 + c.Vector((0, 0, .026)), u * (R + .045) + w * .085 + c.Vector((0, 0, .026)), u * (R + .045) - w * .085 + c.Vector((0, 0, .026)), u * (R * .97) - w * .085 + c.Vector((0, 0, .026))], .0085, 7, .018, 3, 'lucida:#4c5357|r=.4', nome='maniglia'))
    return P, D


def forcella(R):
    """Archetto a C che regge la calotta: dal perno in alto (0, 0, .30) ai due fianchi."""
    pts = [(math.cos(a) * (R + .035), 0, .026 + math.sin(a) * .235) for a in np.linspace(math.pi, math.pi / 2, 7)]; P = [c.tubo(pts, .013, 9, mat=BIANCO, nome='arco'), c.tornio([(.018, 0), (.024, .004), (.024, .050), (.018, .056)], (0, 0, .240), lati=12, mat='abs:#6a7276|giallo=0', nome='snodo')]; P.append(c.tornio([(.022, 0), (.026, .004), (.026, .030), (.018, .036), (0, .037)], (-(R + .040), 0, .026), (0, 90, 0), 12, 'abs:#6a7276|giallo=0', 'snodo')); return P


def scialitica():
    c.pulisci(); P, D = [], []
    P.append(c.tornio([(.150, -.001), (.150, -.012), (.135, -.030), (.075, -.052), (.050, -.075)], lati=26, mat=BIANCO, nome='rosone')); P += [p.vite((.128 * math.cos(a), .128 * math.sin(a), -.030), (180, 0, 0), .006, .005) for a in np.linspace(.4, .4 + 2 * math.pi, 5)[:-1]]
    P.append(c.tubo([(0, 0, -.06), (0, 0, -.60)], .034, 14, mat=BIANCO, nome='colonna'))
    # corpo grande: braccio fuori e ritorno, cosi' la lampada resta sull'asse del rosone
    def braccio(z, a1, l1, a2, l2, dz, R, n, r0, incl, giro):
        G = lambda a: c.Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0)); A = c.Vector((0, 0, z)); B = A + G(a1) * l1; Cc = B + G(a2) * l2; Bb = B + c.Vector((0, 0, -.075)); E = Cc + c.Vector((0, 0, -.075 - dz))
        P.append(c.tornio([(.036, -.050), (.050, -.046), (.050, .046), (.036, .050)], A, lati=16, mat='abs:#6a7276|giallo=0', nome='mozzo')); P.append(c.trave(A + G(a1) * .03, B, .046, .058, .010, 2, BIANCO, 'braccio')); P.append(c.tornio([(.030, -.118), (.040, -.112), (.040, .030), (.032, .036), (0, .037)], B, lati=14, mat='abs:#6a7276|giallo=0', nome='snodo'))
        P.append(c.trave(Bb + (E - Bb).normalized() * .02, E, .058, .070, .014, 2, BIANCO, 'braccio_molla')); P.append(c.tornio([(.040, -.038), (.045, -.034), (.045, .034), (.040, .038), (0, .039)], E, (90, 0, a2), 14, 'abs:#6a7276|giallo=0', 'snodo')); P.append(c.tubo([E, E + c.Vector((0, 0, -.115))], .015, 9, mat=BIANCO, nome='perno'))
        q0 = E + c.Vector((0, 0, -.115 - .285)); M = c.Matrix.Translation(q0) @ c.Matrix.Rotation(math.radians(giro), 4, 'Z'); K, d = calotta(R, n, r0); T = c.Matrix.Translation((0, 0, .026)) @ c.Matrix.Rotation(math.radians(incl), 4, 'X') @ c.Matrix.Translation((0, 0, -.026)); [k.data.transform(M @ T) for k in K]; Fo = forcella(R); [k.data.transform(M) for k in Fo]; P.extend(K + Fo); D.extend((M @ T, x) for x in d)
    braccio(-.500, 60, .62, 240, .62, .115, .330, 6, .078, 12, 20); braccio(-.385, 200, .66, 150, .46, -.10, .225, 5, .055, 24, -35)
    P.append(p.cavo([(0, .036, -.12), (.03, .05, -.25), (.036, .03, -.40)], .004, 'gomma:#8b8f8f|r=.5', 5, 4)); ob = c.unisci(P, 'scialitica')
    V, F, U = [], [], []
    for M, (x, y, z, r) in D:
        k = len(V); V += [tuple(M @ c.Vector((x + r * math.cos(2 * math.pi * i / 14), y + r * math.sin(2 * math.pi * i / 14), z))) for i in range(14)]; F.append(list(range(k, k + 14))[::-1]); U += [(.5 + .5 * math.cos(2 * math.pi * i / 14), .5 + .5 * math.sin(2 * math.pi * i / 14)) for i in range(14)][::-1]
    me = c.bpy.data.meshes.new('luce'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(U, np.float32).ravel()); me.update(); lu = c._oggetto('luce', me, 'x'); lu['mat'] = 'luce'; esporta.texture(lente(), f'{c.ARREDI}/scialitica_luce_e.webp', 256, 88)
    lo, hi = q.limiti([ob]); print('scialitica', c.conta(ob), lo, hi); m = c.atlante(ob, 'scialitica', 1024, seme=79, z0=3); cg = D[0][0] @ c.Vector((0, 0, 0)); dr = (D[0][0].to_3x3() @ c.Vector((0, 0, -1)))
    c.scrivi('scialitica', [ob, lu], {'scialitica': m, 'luce': dict(tinta=[.10, .10, .10], ruvido=.15, emissiva='scialitica_luce_e.webp', emissivo=[7., 6.7, 6.1])}, [], 'metallo', 'ORIGINE SUL SOFFITTO (y = 0 e\' il punto d\'attacco, tutto il resto sta sotto): y = altezza della stanza; la lampada grande resta sotto l\'origine; materiale «luce»: spegnerla con emissiveIntensity 0', punti=dict(luce=[round(cg.x, 3), round(cg.z - .02, 3), round(-cg.y, 3)], verso=[round(dr.x, 3), round(dr.z, 3), round(-dr.y, 3)]))


superfici.DISEGNI.update(pannello_tavolo=(pannello_tavolo(), 1, 1), tasti_tavolo=(tasti_tavolo(), 1, 1))
FAI = dict(tavolo_operatorio=tavolo_operatorio, scialitica=scialitica)
if __name__ == '__main__':
    for n in sys.argv[1:] or FAI: FAI[n]()
