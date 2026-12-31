"""Letto di degenza (rifatto) e letto disfatto: stesso telaio a movimento elettrico, biancheria simulata. Testata verso +Y (nel gioco -z)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, stoffa as s, superfici
from PIL import Image, ImageDraw, ImageFont

VERN, ABS, CROMO, FAGGIO = 'vernice:#c9ccc9|ruggine=.25', 'abs:#d3d4cc', 'cromo|ruggine=.35', 'legno:#c89b6b|tinta=.4'
ANG, Y0, RAG, ZP = math.radians(17), .16, .30, .47  # schienale: angolo, inizio della piega, raggio, quota del piano


def schienale(v, zp=ZP):
    """Piega verso l'alto quello che sta oltre Y0 (testa del letto alzata di 17 gradi)."""
    y, h = v[1] - Y0, v[2] - zp
    if y <= 0: return c.Vector(v)
    a = min(ANG, y / RAG); dr = max(0, y - RAG * ANG); return c.Vector((v[0], Y0 + math.sin(a) * (RAG - h) + dr * math.cos(ANG), zp + RAG - math.cos(a) * (RAG - h) + dr * math.sin(ANG)))


def cartella():
    """Foglio del diario clinico: righe, griglia, grafico della temperatura."""
    W, H = 460, 640; I = Image.new('RGB', (W, H), (236, 234, 224)); d = ImageDraw.Draw(I); f = lambda n, g=False: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{'Bold' if g else 'Regular'}.otf", n)
    d.rectangle((0, 0, W, 58), fill=(205, 214, 212)); d.text((18, 14), 'DIARIO CLINICO', font=f(26, 1), fill=(40, 52, 60)); d.text((318, 20), 'Letto 14', font=f(20), fill=(40, 52, 60)); rng = np.random.default_rng(4)
    for i in range(4): y = 78 + i * 26; d.text((18, y), ('Cognome', 'Nome', 'Reparto', 'Allergie')[i], font=f(14), fill=(90, 90, 90)); d.line((110, y + 18, W - 18, y + 18), fill=(150, 150, 150)); d.line([(118 + k * 7, y + 12 + float(rng.normal(0, 3))) for k in range(int(rng.integers(12, 30)))], fill=(28, 38, 96), width=2)
    for i in range(17): d.line((18, 200 + i * 12, W - 18, 200 + i * 12), fill=(196, 170, 170) if i % 4 else (170, 120, 120))
    for i in range(22): d.line((18 + i * 20.2, 200, 18 + i * 20.2, 392), fill=(196, 170, 170))
    d.line([(24 + i * 20.2, 300 + float(rng.normal(0, 22))) for i in range(18)], fill=(30, 40, 120), width=3)
    for i in range(8): y = 416 + i * 26; d.line((18, y + 18, W - 18, y + 18), fill=(170, 170, 165)); d.line([(24 + k * 7, y + 12 + float(rng.normal(0, 3.2))) for k in range(int(rng.integers(20, 56)))], fill=(28, 34, 80), width=2)
    return np.asarray(I, np.float32) / 255


def pulsantiera():
    I = Image.new('RGB', (140, 320), (206, 208, 202)); d = ImageDraw.Draw(I); ImageDraw.Draw(I).rounded_rectangle((10, 10, 130, 310), 14, fill=(88, 104, 116))
    for i in range(3):
        for j in range(2): x, y = 24 + j * 50, 34 + i * 88; d.rounded_rectangle((x, y, x + 42, y + 64), 9, fill=(214, 216, 208)); q = 1 if j == 0 else -1; d.polygon([(x + 21, y + 32 - 14 * q), (x + 9, y + 32 + 9 * q), (x + 33, y + 32 + 9 * q)], fill=(46, 58, 70))
    d.ellipse((62, 292, 74, 304), fill=(60, 190, 90)); return np.asarray(I, np.float32) / 255


superfici.DISEGNI.update(cartella=(cartella(), .21, .292), pulsantiera=(pulsantiera(), .062, .142))


def testata(y, z0, z1, verso):
    """Pannello di testa o di piedi: cornice in ABS con le prese, inserto in laminato faggio. `verso` = lato esterno (+1 o -1 su Y)."""
    w, h, P = .92, z1 - z0, []; presa = [c.rettangolo(.150, .036, .017, 3, (sx * .30, h / 2 - .052)) for sx in (-1, 1)]; est = c.rettangolo(w, h, [.03, .10, .10, .03], 5)
    P.append(c.lastra(est, .032, (0, y, z0 + h / 2), (90, 0, 0), .007, 1, ABS, 'cornice', fori=presa)); wi, hi = .74, h - .17
    for q in (1, -1): P.append(c.lastra(c.rettangolo(wi, hi, .035, 2), .006, (0, y + q * .0165, z0 + hi / 2 + .035), (90, 0, 0), 0, 1, FAGGIO, 'inserto'))
    for sx in (-1, 1): P.append(c.trave((sx * .33, y - verso * .026, z0 - .085), (sx * .33, y - verso * .026, z0 + .16), .045, .010, .002, 1, VERN, 'staffa', su=(0, 1, 0))); P += [p.vite((sx * .33, y - verso * .032, z0 + zz), (90 * verso, 0, 0), .006, .004) for zz in (.05, .12)]
    for sx in (-1, 1): P.append(c.tornio([(.040, 0), (.0455, .006), (.0455, .026), (.040, .032)], (sx * .455, y + verso * .004, z0 - .055), lati=9, mat='gomma:#8b8e8f|r=.6', nome='paracolpi')); P.append(c.trave((sx * .40, y - verso * .03, z0 - .040), (sx * .455, y + verso * .004, z0 - .040), .030, .012, .002, 1, VERN, 'mensola'))
    return P


def sponda(x, su):
    """Sponda a scomparsa: tre barre tonde e cinque montanti snodati, alzata o abbassata."""
    P = []; q = 1 if x > 0 else -1; ys = np.linspace(-.52, .62, 5); a = math.radians(9 if su else 74); L = .43
    P.append(c.trave((x - q * .012, -.62, ZP - .045), (x - q * .012, .72, ZP - .045), .012, .030, .002, 1, VERN, 'guida')); zb = ZP - .045
    for f in (.40, .70, 1.0):
        dy, z = -math.sin(a) * L * f, zb + math.cos(a) * L * f; P.append(c.tubo([(x + q * .006, ys[0] - .08 + dy, z), (x + q * .006, ys[-1] + .08 + dy, z)], .0105, 9, mat='acciaio|graffi=1.3', nome='barra'))
        for e in (0, -1): P.append(c.tornio([(.0122, 0), (.0122, .022), (0, .027)], (x + q * .006, ys[e] + (-.062 if e == 0 else .062) + dy, z), (90 if e == 0 else -90, 0, 0), 6, 'lucida:#6d7376', 'tappo'))
    for y in ys:
        dy, dz = -math.sin(a) * L * 1.03, math.cos(a) * L * 1.03; P.append(c.trave((x + q * .021, y, zb), (x + q * .021, y + dy, zb + dz), .022, .005, 0, 1, VERN, 'montante', su=(1, 0, 0)))
    if su: P.append(c.scatola((.020, .055, .026), (x + q * .012, ys[0] - .10, ZP - .045), .004, 1, 'lucida:#b5392d|r=.4', nome='sblocco'))
    return P


def telaio():
    P = []
    # carrello di base
    for x in (-.33, .33): P.append(c.trave((x, -.86, .180), (x, .86, .180), .030, .050, 0, 1, VERN, 'longherone'))
    for y in (-.84, -.30, .30, .84): P.append(c.trave((-.33, y, .180), (.33, y, .180), .030, .040, 0, 1, VERN, 'traversa'))
    for x in (-.33, .33):
        for y in (-.86, .86):
            g = {(-1, -1): 12, (1, -1): -38, (-1, 1): 160, (1, 1): 205}[(int(math.copysign(1, x)), int(math.copysign(1, y)))]; P.append(c.sposta(p.ruota_forcella(.0625, .032, .016, giro=g, freno=y < 0, lati=10), (x, y, 0)))
            P.append(c.scatola((.062, .078, .066), (x, y, .184), .010, 1, 'abs:#b9bcb8', nome='angolare'))
    P.append(c.tubo([(-.30, -.905, .118), (.30, -.905, .118)], .009, 8, mat=CROMO, nome='barra_freno')); P += [c.scatola((.085, .050, .010), (x, -.925, .124), .003, 1, m, (-10, 0, 0), 'pedale') for x, m in ((-.10, 'lucida:#b5392d|r=.42'), (.10, 'lucida:#3d7d4c|r=.42'))]
    # bracci di sollevamento e attuatori
    for x in (-.285, .285):
        for y in (.62, -.26):
            A, B = (x, y, .185), (x, y - .30, .418); P.append(c.trave(A, B, .022, .040, 0, 1, VERN, 'braccio', su=(0, .6, .8)))
            for q in (A, B): P.append(c.tornio([(.020, -.017), (.020, .017), (0, .022)], q, (0, 90 if x > 0 else -90, 0), 6, 'acciaio', 'perno'))
    P.append(c.tubo([(-.285, .62, .185), (.285, .62, .185)], .014, 8, mat=VERN, nome='albero')); P.append(c.tubo([(-.285, -.56, .418), (.285, -.56, .418)], .014, 8, mat=VERN, nome='albero'))
    for (a, b, xm) in (((.05, .74, .195), (.05, .36, .372), 1), ((-.08, -.12, .200), (-.08, -.52, .392), -1)):
        A, B = c.Vector(a), c.Vector(b); M = A.lerp(B, .62); P.append(c.tubo([A, M], .024, 12, mat='abs:#8e9294|giallo=0', nome='attuatore')); P.append(c.tubo([M, B], .0125, 10, mat='cromo|r=.08', nome='stelo')); P.append(c.trave(A.lerp(B, .02), A.lerp(B, .30), .062, .070, .010, 1, 'abs:#7d8183|giallo=0', 'motore')); P.append(c.tornio([(.030, 0), (.034, .006), (.034, .070), (.028, .078)], A.lerp(B, .16) + c.Vector((xm * .03, 0, 0)), (0, 90 * xm, 0), 14, 'abs:#7d8183|giallo=0', 'motore'))
    P.append(c.scatola((.20, .26, .058), (.17, .10, .232), .010, 2, 'abs:#c9cbc4', nome='centralina')); P.append(p.cavo([(.17, -.03, .235), (.16, -.12, .16), (.02, -.10, .15), (-.06, -.16, .19)], passi=2)); P.append(p.cavo([(.20, .23, .235), (.21, .34, .17), (.12, .52, .16), (.07, .68, .20)], passi=2)); P.append(p.cavo([(.10, .23, .24), (.02, .40, .20), (-.20, .80, .24), (-.30, .98, .36), (-.31, 1.00, .30), (-.28, .94, .24)], .0045, passi=2))
    # telaio alto e piano
    for x in (-.405, .405): P.append(c.trave((x, -1.0, .430), (x, 1.0, .430), .026, .045, .004, 1, VERN, 'longherone'))
    for y in (-.985, -.56, -.10, .16, .985): P.append(c.trave((-.40, y, .430), (.40, y, .430), .026, .036, 0, 1, VERN, 'traversa'))
    for y0, y1 in ((-.975, -.60), (-.585, -.13), (-.115, .15), (.175, .96)):
        o = c.lastra(c.rettangolo(.855, y1 - y0, .035, 1), .018, (0, (y0 + y1) / 2, ZP - .010), s=.004, seg=1, mat='abs:#c4c7c3|r=.5', nome='pannello')
        if y0 > .16: o.data.transform(c.Matrix.Translation((0, Y0, ZP)) @ c.Matrix.Rotation(ANG, 4, 'X') @ c.Matrix.Translation((0, -Y0, -ZP)))
        P.append(o)
    for x in (-.36, .36): P.append(c.trave((x, .52, .435), (x, .60, .435 + .60 * .24), .020, .012, .002, 1, VERN, 'puntone'))
    P += testata(1.045, .475, .985, 1) + testata(-1.045, .475, .885, -1) + sponda(-.462, True) + sponda(.462, False)
    # cartella clinica appesa ai piedi del letto, pulsantiera sulla sponda
    P.append(c.lastra(c.rettangolo(.232, .318, .010, 3), .004, (.13, -1.077, .735), (87, 0, 0), .0012, 1, 'acciaio|graffi=1.2', 'tavoletta')); f = c.scatola((.21, .292, .0016), (0, 0, 0), 0, 1, 'img:cartella|r=.75|aloni=0|graffi=0', nome='foglio', k=1.0); angola(f, .21, .292, .0008); f.data.transform(c.matrice((.13, -1.0800, .728), (87, 0, 0))); P.append(f)
    P.append(c.scatola((.11, .020, .030), (.13, -1.083, .876), .004, 2, CROMO, (-3, 0, 0), 'molla')); P += [c.tubo([(.13 + q * .075, -1.079, .880), (.13 + q * .075, -1.079, .899), (.13 + q * .075, -1.045, .902), (.13 + q * .075, -1.018, .899), (.13 + q * .075, -1.018, .87)], .003, 5, .008, 1, CROMO, nome='gancio') for q in (-1, 1)]
    P.append(c.scatola((.028, .068, .150), (-.500, -.10, .74), .009, 3, 'abs:#c9cbc4', (0, 6, 0), 'telecomando')); f = c.scatola((.062, .142, .002), (0, 0, 0), 0, 1, 'img:pulsantiera|r=.5', nome='tasti', k=2.0); angola(f, .062, .142, .001); f.data.transform(c.matrice((-.5145, -.10, .7415), (0, 6, 0)) @ c.matrice((0, 0, 0), (90, 0, -90))); P.append(f)
    P.append(c.tubo([(-.500, -.10, .80), (-.492, -.10, .845), (-.468, -.10, .852), (-.452, -.10, .835)], .0035, 6, .01, 2, 'lucida:#777b7d', nome='gancio')); P.append(p.cavo([(-.500, -.10, .668), (-.503, -.09, .60), (-.497, -.02, .47), (-.485, .10, .40), (-.38, .20, .30), (.07, .16, .25)], .0040, 'gomma:#8b8f90|r=.5', passi=2))
    return P


def angola(o, w, h, z):
    """UV di una targa: la faccia davanti legge l'immagine intera, il resto il bordo."""
    L = o.data.uv_layers.active or o.data.uv_layers[0]; me = o.data
    for f in me.polygons:
        for i in f.loop_indices: v = me.vertices[me.loops[i].vertex_index].co; L.data[i].uv = ((v.x + w / 2), (v.y + h / 2)) if f.normal.z > .5 else (w * .02 + v.x * .001 + 60 * (f.index + 1), h * .02 + (v.y + v.z) * .001)


def trapezio():
    """Asta sollevamalati con la maniglia triangolare."""
    P = [c.tubo([(.30, 1.085, .36), (.30, 1.085, 1.62), (.27, .62, 1.93), (.26, .42, 1.93)], .016, 9, [0, .22, .12, 0], 3, 'cromo|ruggine=.3', nome='asta')]; P.append(c.scatola((.05, .055, .09), (.30, 1.082, .42), .006, 1, VERN, nome='bicchiere')); P.append(c.tornio([(.0165, 0), (.019, .003), (.019, .03), (.012, .036), (0, .037)], (.26, .42, 1.93), (90, 0, 0), 12, 'lucida:#3a3d40', 'tappo'))
    zc = 1.45; P.append(c.scatola((.026, .003, 1.918 - zc), (.262, .47, (1.918 + zc) / 2), .001, 1, 'tela:#4b5358|foto=Fabric060|passo=.05', nome='cinghia')); P.append(c.tubo([(.245, .47, 1.92), (.245, .47, 1.952), (.279, .47, 1.952), (.279, .47, 1.92)], .003, 5, .012, 1, CROMO, nome='passante')); P.append(c.scatola((.034, .012, .026), (.262, .47, 1.60), .003, 1, 'lucida:#2b2d30', nome='fibbia'))
    P.append(c.tubo([(.262, .47, zc + .004), (.162, .47, zc - .150), (.362, .47, zc - .150)], .0125, 8, .028, 3, 'lucida:#5f666a|r=.38', True, nome='maniglia')); return P


def corpo_materasso(mat='tela:#e4e5df|foto=Fabric060|passo=.1|sporco=.5', nome='materasso', gonfio=0.0):
    """Materasso avvolto dal lenzuolo di sotto, piegato con lo schienale."""
    o = c.scatola((.86, 1.95, .13), (0, 0, ZP + .066), .034, 4, mat, nome=nome); bm = c.bmesh.new(); bm.from_mesh(o.data)
    for y in np.linspace(-.8, .85, 16): c.bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0))
    for x in (-.25, 0, .25): c.bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    for v in bm.verts: v.co = schienale(v.co)
    bm.to_mesh(o.data); bm.free(); return o


# ---------------------------------------------------------------- biancheria

PRESS = 17  # quanto e' gonfio il cuscino
LENZ, COPERTA = 'tela:#e6e7e2|foto=Fabric060|passo=.10|sporco=.6', 'tela:#8fa6b1|foto=Fabric048|passo=.16|trama=.9|grana=1'


def ostacoli(rifatto):
    """Corpi semplici contro cui cade la stoffa: materasso, telaio, testate, sponde, pavimento."""
    M = s.ostacolo(corpo_materasso('tela:#ffffff', 'urto_materasso'), .003, 60); O = [M]
    for d, q in (((.86, 1.98, .10), (0, 0, .415)), ((.92, .036, .42), (0, -1.045, .67)), ((.92, .036, .50), (0, 1.045, .73)), ((.76, 1.8, .06), (0, 0, .18))): O.append(s.ostacolo(c.scatola(d, q, .008, 1, 'x', nome='urto'), .004, 8))
    O.append(s.ostacolo(c.scatola((.020, 1.34, .50), (-.466, .05, .66), .006, 1, 'x', nome='urto'), .003, 4)); O.append(s.ostacolo(c.scatola((.036, 1.70, .20), (.468, -.12, .37), .008, 1, 'x', nome='urto'), .003, 6))
    if not rifatto: O.append(s.ostacolo(c.scatola((4, 4, .1), (0, 0, -.052), 0, 1, 'x', nome='pavimento'), .004, 14))
    return O


def lenzuolo_sotto(grinze, seme, passo=.022):
    """Lenzuolo tirato sul materasso e rimboccato: i lembi sui fianchi sono fermi (con le loro pieghe), il piano si increspa."""
    G, hx, hy = .17, .43, .975  # G: quanto scende sui fianchi
    f = np.random.default_rng(seme).random(6) * 6.28
    def piega(x, y):
        ax, ay = min(abs(x), hx), min(abs(y), hy); gx, gy = max(0, abs(x) - hx), max(0, abs(y) - hy); g = min(max(gx, gy), G); z = ZP + .135 - g
        if g > 0:
            a = math.atan2(gy, gx); t = x * 1.0 + y; q = .005 + g / G * (.004 * math.sin(t * 31 + f[0]) + .003 * math.sin(t * 57 + g * 20 + f[1]) + .002 * math.sin(t * 97 + f[2])); ax, ay = ax + q * math.cos(a), ay + q * math.sin(a)
        return tuple(schienale((math.copysign(ax, x), math.copysign(ay, y), z)))
    o = s.telo(.86 + 2 * G, 1.95 + 2 * G, passo, mat=LENZ, nome='sotto', piega=piega); o.vertex_groups.new(name='fermi'); g = o.vertex_groups['fermi']; U = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2) - 1000
    for l in o.data.loops:
        d = max(abs(U[l.index][0]) - hx, abs(U[l.index][1]) - hy)
        if d > -.03: g.add([l.vertex_index], min(1, (d + .03) / .025), 'REPLACE')
    s.stoffa(o, .22, 16, .12, 5, fermi='fermi', restringi=-grinze, distanza=.003, se=False); return o


def cuscino(pos, rot, seme, preme=None):
    o = s.federa(.76, .48, .021, .030, mat='tela:#ecede8|foto=Fabric060|passo=.10|sporco=.8'); c.sposta(o, pos, rot); s.stoffa(o, .26, 24, .35, 9, pressione=PRESS, restringi=-.02, distanza=.003, distanza_se=.004, aria=2, attrito=50); return o


def rifatta():
    """Letto rifatto: coperta tirata, lenzuolo rovesciato in cima, cuscino."""
    O = ostacoli(True); sotto = lenzuolo_sotto(.012, 1); cus = cuscino(schienale((.01, .70, ZP + .24)), (17, 0, 2), 1); s.simula([sotto, cus], 55); As, Ac = s.ferma(sotto, 0), s.ferma(cus); [c.bpy.data.objects.remove(o) for o in (sotto, cus)]
    Y1, L = .40, 1.42; rng = np.random.default_rng(5); f = rng.random((3, 4)) * 6.28
    def piega(x, y):
        y0 = Y1 - L / 2 + y; onda = .006 * math.sin(x * 9 + f[0, 0]) * math.sin(y * 7 + f[0, 1]) + .004 * math.sin(x * 21 + y * 13 + f[0, 2]); v = schienale((min(max(x, -.449), .449), max(y0, -.995), ZP + .150 + onda)); g = max(0, abs(x) - .449); return (v.x + math.copysign(g * .15, x), v.y, v.z - g)
    Bs = s.alleggerisci(As, 1300, 'sotto'); O.append(s.ostacolo(c.copia(Bs), .004, 45)); cop = s.telo(1.36, L, .021, mat=COPERTA, nome='coperta', piega=piega); s.gruppo(cop, 'fermi', lambda v: 1 if v.y < -.955 else 0); s.stoffa(cop, .42, 20, .9, 6, fermi='fermi', restringi=-.022, distanza=.004, distanza_se=.005, aria=1.5); s.simula([cop], 70); A = s.ferma(cop); c.bpy.data.objects.remove(cop)
    vm = 1000 + L / 2; copA = s.ritaglia(A, lambda u, v: v < vm - .20, 'coperta_alta'); ris = s.scosta(s.ritaglia(A, lambda u, v: v > vm - .245, 'risvolto_alta'), .007); ris.data.materials.clear(); ris.data.materials.append(c.materiale(LENZ))
    Bs = s.alleggerisci(s.ritaglia(As, lambda u, v: v > 1000 + Y1 - .36, 'sotto'), 620, 'sotto')  # sotto la coperta non si vede
    B = [Bs, s.orlo(s.alleggerisci(copA, 2300, 'coperta'), .006), s.orlo(s.alleggerisci(ris, 600, 'risvolto'), .011), s.alleggerisci(Ac, 860, 'cuscino')]
    [c.bpy.data.objects.remove(o) for o in (A, *O)]; return B, [As, copA, ris, Ac]


def disfatta():
    """Letto lasciato in fretta: coperta scivolata a terra da un lato, lenzuolo attorcigliato, cuscino storto."""
    O = ostacoli(False); sotto = lenzuolo_sotto(.045, 2); s.simula([sotto], 60); As = s.ferma(sotto, 0); c.bpy.data.objects.remove(sotto); Bs = s.alleggerisci(As, 1500, 'sotto'); O.append(s.ostacolo(c.copia(Bs), .004, 45)); rng = np.random.default_rng(8); f = rng.random(12) * 6.28
    def coperta(x, y):
        a = math.radians(24); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); h = .05 * math.sin(X * 11 + f[0]) * math.sin(Y * 8 + f[1]) + .035 * math.sin(X * 23 + Y * 9 + f[2]) + .02 * math.sin(Y * 31 + f[3]); return (.30 + X * .72, -.42 + Y * .70, .80 + h + .10 * max(0, .4 - X))
    cop = s.telo(1.50, 1.75, .024, mat=COPERTA, nome='coperta', piega=coperta); s.stoffa(cop, .40, 18, .7, 5, restringi=0, distanza=.004, distanza_se=.006, aria=1.0, attrito=30); s.simula([cop], 95); Ac = s.ferma(cop); c.bpy.data.objects.remove(cop); Bc = s.alleggerisci(Ac, 2200, 'coperta'); O.append(s.ostacolo(c.copia(Bc), .005, 40))
    def lenzuolo(x, y):
        a = math.radians(-32); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); h = .06 * math.sin(X * 14 + f[4]) + .04 * math.sin(Y * 12 + X * 17 + f[5]) + .025 * math.sin(X * 35 + f[6]) * math.sin(Y * 27 + f[7]); return (-.10 + X * .42, -.02 + Y * .62, .92 + h)
    le = s.telo(1.30, 1.45, .023, mat='tela:#e2e3dc|foto=Fabric060|passo=.10|sporco=.9', nome='sopra', piega=lenzuolo); s.stoffa(le, .20, 12, .10, 4, restringi=0, distanza=.003, distanza_se=.005, aria=1.0, attrito=25); cus = cuscino((.13, .60, ZP + .42), (14, -6, 38), 2); s.simula([le, cus], 95); Al, Ak = s.ferma(le), s.ferma(cus); [c.bpy.data.objects.remove(o) for o in (le, cus)]
    B = [Bs, s.orlo(Bc, .006), s.orlo(s.alleggerisci(Al, 1700, 'sopra'), .002), s.alleggerisci(Ak, 860, 'cuscino')]
    [c.bpy.data.objects.remove(o) for o in O]; return B, [As, Ac, Al, Ak]


def macchia(S, v, dove, centro, raggio, colore, forza, seme=0, bordo=.5):
    """Macchia assorbita dalla stoffa: contorno irregolare, piu' scura sull'orlo."""
    P = S.P[dove]; q = superfici.rumore(P, 9, 4, 50 + seme) - .5; d = np.linalg.norm((P - np.array(centro, np.float32)) / np.array(raggio, np.float32), axis=1) + q * 1.1; m = superfici.sale(d, 1.02, .90) * (.62 + bordo * superfici.sale(d, .55, .98)); m = np.clip(m * forza * (.75 + .5 * superfici.rumore(P, 40, 3, 60 + seme)), 0, 1)
    C = v['C'][dove]; v['C'][dove] = C + (C * np.array(colore, np.float32) - C) * m[:, None]; v['R'][dove] = v['R'][dove] - .10 * m


def leggere(Aa, Ba):
    """Le stoffe da portare nel gioco, dai teli simulati fitti: poche facce dove il telo e' liscio (le pieghe fini stanno nella mappa delle normali)."""
    sotto, coperta, risvolto, cusc = Aa; A = [s.scosta(s.alleggerisci(s.ritaglia(sotto, lambda u, v: v > 1000.04, 'sotto'), 460, 'sotto'), -.002), s.orlo(s.alleggerisci(coperta, 1850, 'coperta'), .006), s.orlo(s.alleggerisci(risvolto, 440, 'risvolto'), .011), s.alleggerisci(cusc, 620, 'cuscino')]
    sotto, coperta, sopra, cusc = Ba; return A, [s.scosta(s.alleggerisci(sotto, 950, 'sotto'), -.002), s.orlo(s.alleggerisci(coperta, 1500, 'coperta'), .006), s.orlo(s.alleggerisci(sopra, 1250, 'sopra'), .002), s.alleggerisci(cusc, 620, 'cuscino')]


def principale():
    c.pulisci(); T = c.unisci(telaio(), 'letto_telaio'); c.marca(T, 0); tr = c.unisci(trapezio(), 'trapezio'); c.marca(tr, 1); print('telaio', c.conta(T), 'trapezio', c.conta(tr), flush=True)
    A, Aa = s.conserva('rifatta', rifatta); B, Ba = s.conserva('disfatta', disfatta); [c.bpy.data.objects.remove(o) for o in A + B]; A, B = leggere(Aa, Ba); print('biancheria', [(o.name, c.conta(o)) for o in A + B], flush=True)
    for o in A: c.marca(o, 0)
    for o in B + Ba: c.sposta(o, (4, 0, 0))
    for o in B: c.marca(o, 1)
    vicino = c.copia(T, (4, 0, 0), nome='telaio_accanto'); tutto = c.unisci([T, tr], 'letto_telaio'); velo = [c.copia(o) for o in A]; mt = c.atlante(tutto, 'letto_telaio', 2048, seme=5, altri=velo, campioni=24); [c.bpy.data.objects.remove(o) for o in velo]
    te = c.unisci(A + B, 'letto_tessuti')
    def ritocca(S, v):
        d = np.flatnonzero(S.P[:, 0] > 2)
        for i, (p_, r, col, f) in enumerate((((4.10, .02, .63), (.20, .26, .30), (.42, .17, .13), .88), ((3.86, -.36, .62), (.13, .10, .30), (.46, .20, .15), .80), ((4.18, .60, .78), (.14, .10, .20), (.50, .24, .18), .72), ((3.80, .44, .72), (.17, .13, .3), (.86, .74, .46), .8), ((4.45, -.55, .30), (.16, .22, .25), (.45, .22, .18), .7))): macchia(S, v, d, p_, r, col, f, i)
    mb = c.atlante(te, 'letto_tessuti', 2048, seme=9, altri=[tutto, vicino], alte=Aa + Ba, ritocca=ritocca, campioni=24, spigolo=179)
    q = c.separa(tutto, {0: 'telaio', 1: 'trapezio'}); w = c.separa(te, {0: 'biancheria', 1: 'biancheria_disfatta'}); c.sposta(w['biancheria_disfatta'], (-4, 0, 0)); mb['doppio'] = True; M = {'letto_telaio': mt, 'letto_tessuti': mb}
    for o in q.values(): o['mat'] = 'letto_telaio'
    for o in w.values(): o['mat'] = 'letto_tessuti'
    base = [c.solido(-.49, -1.07, 0, .49, 1.07, .66), c.solido(-.47, 1.02, .66, .47, 1.07, .99), c.solido(-.47, -1.08, .66, .47, -1.02, .90)]
    c.scrivi('letto_degenza', [q['telaio'], q['trapezio'], w['biancheria']], M, base + [c.solido(-.48, -.62, .66, -.45, .72, .90)], 'metallo', 'testata verso -z (contro il muro), piedi verso +z; asta sollevamalati fino a 1,96 m')
    t2 = c.copia(q['telaio'], nome='telaio2'); t2['mat'] = 'letto_telaio'; t2['normali'] = 1; c.scrivi('letto_disfatto', [t2, w['biancheria_disfatta']], M, base, 'metallo', 'testata verso -z; la coperta tocca terra dal lato +x')


if __name__ == '__main__': principale()
