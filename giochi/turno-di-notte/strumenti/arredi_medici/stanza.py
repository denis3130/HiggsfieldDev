"""Arredi di stanza e di ambulatorio costruiti da zero: comodino, lavandino, cestino dei rifiuti sanitari, stampelle, lettino da visita."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, superfici, disegni

LAMIERA, ABS, FAGGIO, CROMO, INOX = 'vernice:#c5c8c3|ruggine=.2|spigoli=.5', 'abs:#cfd1c9', 'legno:#c89b6b|tinta=.4', 'cromo|ruggine=.3', 'acciaio:#c6c8c9|r=.27'


def giri(sezioni): return [[(x, y, z) for x, y in con] for z, con in sezioni]


# ---------------------------------------------------------------- comodino

def fazzoletti():
    I, d = disegni.aperta(460, 150, (178, 200, 208))
    for i in range(9): d.polygon([(i * 60 - 40, 150), (i * 60 + 10, 60), (i * 60 + 60, 150)], fill=(150, 180, 192) if i % 2 else (198, 216, 220))
    d.text((230, 40), 'FAZZOLETTI', font=disegni.car(38, 'Bold'), fill=(44, 78, 98), anchor='mm'); d.text((230, 78), '100 veli', font=disegni.car(18, 'SemiBold'), fill=(44, 78, 98), anchor='mm'); return disegni.pronta(I)


def compresse():
    I, d = disegni.aperta(330, 150, (228, 229, 224)); d.rectangle((0, 96, 330, 150), fill=(36, 92, 150)); d.text((16, 14), 'PARACETAMOLO', font=disegni.car(33, 'Bold'), fill=(30, 40, 52)); d.text((16, 56), '500 mg compresse', font=disegni.car(20, 'SemiBold'), fill=(70, 78, 88)); d.text((16, 108), '20 compresse', font=disegni.car(22), fill=(230, 236, 240)); return disegni.pronta(I)


def comodino():
    c.pulisci(); superfici.DISEGNI.update(fazzoletti=(fazzoletti(), 1, 1), compresse=(compresse(), 1, 1)); w, d, P = .46, .42, []
    for x in (-.185, .185):
        for y in (-.165, .165): P.append(c.sposta(p.ruota_doppia(.0315, gambo=.026, lati=12, giro=int(900 * x + 400 * y) % 360, freno=y < 0), (x, y, 0)))
    P.append(c.scatola((w, d, .020), (0, 0, .099), .003, 1, LAMIERA, nome='fondo')); P += [c.scatola((.018, d, .672), (s * (w / 2 - .009), 0, .445), .003, 1, LAMIERA, nome='fianco') for s in (-1, 1)]; P.append(c.scatola((w - .036, .008, .672), (0, d / 2 - .012, .445), .001, 1, LAMIERA, nome='schiena')); P += [c.scatola((w - .036, d - .014, .014), (0, 0, z), .002, 1, LAMIERA, nome='ripiano') for z in (.470, .636)]
    yf = -d / 2 - .0088; P.append(c.scatola((w - .006, .0175, .124), (0, yf, .7095), .0035, 2, FAGGIO, nome='cassetto')); P.append(c.scatola((w - .006, .0175, .352), (0, yf, .287), .0035, 2, FAGGIO, nome='anta'))
    M = lambda a, b: c.tubo([a, (a[0], a[1] - .027, a[2]), (b[0], b[1] - .027, b[2]), b], .0048, 8, .010, 3, CROMO, nome='maniglia'); yb = yf - .008; P += [M((-.065, yb, .7095), (.065, yb, .7095)), M((.175, yb, .315), (.175, yb, .425))]
    for z in (.15, .42): P.append(c.tubo([(-w / 2 + .002, yf - .004, z), (-w / 2 + .002, yf - .004, z + .05)], .0050, 7, mat=CROMO, nome='cerniera'))
    P.append(c.tornio([(.0085, 0), (.0085, .002), (.0065, .0035), (0, .0035)], (.178, yb, .7095), (90, 0, 0), 12, CROMO, 'serratura'))
    R = lambda e, r=.030: c.rettangolo(w + 2 * e, d + .018 + 2 * e, r + e, 4, (0, -.009)); P.append(c.loft(giri([(.779, R(-.004)), (.781, R(.010)), (.799, R(.014)), (.812, R(.012)), (.8145, R(.006)), (.812, R(.0005)), (.802, R(-.005)), (.7992, R(-.013))]), ABS, nome='piano'))
    P.append(c.tubo([(w / 2 - .002, -.13, .60), (w / 2 + .046, -.13, .60), (w / 2 + .046, .13, .60), (w / 2 - .002, .13, .60)], .0055, 8, .016, 3, CROMO, nome='portasalviette'))
    # quello che e' rimasto: asciugamani piegati nel vano, fazzoletti, bicchiere, compresse
    P += [c.scatola((.27 - i * .012, .23, .030), (-.03 + i * .006, -.045, .493 + i * .031), .011, 3, m, (0, 0, g), 'salvietta') for i, (m, g) in enumerate((('tela:#d9dad3|foto=Fabric045|passo=.09|trama=1', 2), ('tela:#9fb6c2|foto=Fabric045|passo=.09|trama=1', -4), ('tela:#d9dad3|foto=Fabric045|passo=.09|trama=1', 5)))]
    f = c.scatola((.230, .115, .074), s=.0015, seg=1, mat='carta:#b4c8d0|r=.5', nome='fazzoletti'); T = [c.targa('fazzoletti', .228, .0725, (0, -.0579, 0), (90, 0, 0), k=1.3, spesso=.0008, s=0), c.targa('fazzoletti', .228, .0725, (0, .0579, 0), (90, 0, 180), k=1.3, spesso=.0008, s=0)]; rng = np.random.default_rng(3)
    velo = [[((.034 + dx * 1.0) * math.cos(a) * float(rng.uniform(.75, 1.2)) * kx, .020 * math.sin(a) * ky * float(rng.uniform(.6, 1.35)), .036 + z + float(rng.uniform(-.004, .004)) * (z > .02)) for a in np.linspace(0, 2 * math.pi, 15)[:-1]] for z, dx, kx, ky in ((0, .014, 1, .25), (.016, .004, 1, .55), (.036, .012, 1.05, 1.0), (.056, .022, 1.0, 1.3), (.070, .010, .8, .9))]
    P += c.sposta([f, *T, c.loft(velo, 'carta:#e9eae6', (False, True), 'velo')], (.085, .075, .8375), (0, 0, 11)); P.append(c.tornio([(.0255, .001), (.0275, .003), (.0335, .086), (.0350, .0885), (.0330, .0890), (.0265, .008), (0, .007)], (-.135, .055, .799), lati=16, mat='lucida:#c9d4d6|r=.18', nome='bicchiere')); P.append(c.scatola((.110, .050, .020), (-.075, -.115, .8097), .0006, 1, 'carta:#e0e1db|r=.5', (0, 0, -24), 'astuccio')); P.append(c.targa('compresse', .109, .0495, (-.075, -.115, .8202), (0, 0, -24), k=1.8, spesso=.0006, s=0))
    ob = c.unisci(P, 'comodino'); m = c.atlante(ob, 'comodino', 1024, seme=31); c.scrivi('comodino', [ob], {'comodino': m}, [c.solido(-.24, -.24, 0, .24, .22, .82)], 'legno', 'cassetto e anta verso +z')


# ---------------------------------------------------------------- lavandino

def sapone():
    I, d = disegni.aperta(200, 260, (206, 209, 203)); d.rounded_rectangle((14, 14, 186, 246), 12, outline=(40, 92, 128), width=4); d.multiline_text((100, 74), 'SAPONE\nANTISETTICO', font=disegni.car(24, 'Bold'), fill=(40, 92, 128), anchor='mm', align='center'); d.multiline_text((100, 160), 'premere la leva\ncol gomito', font=disegni.car(17), fill=(60, 66, 70), anchor='mm', align='center'); return disegni.pronta(I)


def mani():
    I, d = disegni.aperta(420, 300, (224, 227, 224)); d.rectangle((0, 0, 420, 62), fill=(38, 98, 140)); d.text((210, 32), 'LAVARSI LE MANI', font=disegni.car(36, 'Bold'), fill=(238, 242, 244), anchor='mm')
    for i, t in enumerate(('1  Bagnare le mani e prendere il sapone', '2  Strofinare palmo e dorso', '3  Strofinare tra le dita e i polsi', '4  Risciacquare per 20 secondi', '5  Asciugare e chiudere col gomito')): d.ellipse((18, 80 + i * 42, 48, 110 + i * 42), fill=(38, 98, 140)); d.text((33, 95 + i * 42), t[0], font=disegni.car(18, 'Bold'), fill=(238, 242, 244), anchor='mm'); d.text((60, 95 + i * 42), t[3:], font=disegni.car(19), fill=(44, 50, 54), anchor='lm')
    return disegni.pronta(I)


def lavandino():
    c.pulisci(); superfici.DISEGNI.update(sapone=(sapone(), 1, 1), mani=(mani(), 1, 1)); P = []; CER = 'ceramica:#dcddd6|sporco=1|aloni=1.6'
    def V(w, d, dietro, rf, rd=.012): return c.rettangolo(w, d, [rf, rd, rd, rf], 6, (0, -dietro - d / 2))
    P.append(c.loft(giri([(.688, V(.24, .20, 0, .07)), (.700, V(.32, .28, 0, .09)), (.735, V(.44, .39, 0, .12)), (.780, V(.545, .465, 0, .15)), (.820, V(.592, .498, 0, .165)), (.842, V(.600, .505, 0, .168)), (.851, V(.597, .502, 0, .166)), (.8545, V(.586, .492, .003, .160)), (.8530, V(.505, .345, .132, .130, .06)), (.8470, V(.490, .330, .139, .124, .06)), (.810, V(.462, .306, .150, .118, .06)), (.765, V(.408, .264, .166, .104, .06)), (.735, V(.320, .205, .194, .085, .05)), (.722, V(.190, .130, .230, .055, .04)), (.7175, V(.060, .056, .268, .026, .024))]), CER, nome='vasca'))
    yc = -.296; P.append(c.tornio([(.0135, -.004), (.0195, .0005), (.0235, .0022), (.0265, .0005)], (0, yc, .7185), lati=18, mat=CROMO, nome='piletta', tappi=False)); P.append(c.tornio([(.0165, -.002), (0, -.0015)], (0, yc, .7185), lati=10, mat='gomma:#17191a|r=.8', nome='scarico')); P.append(c.tornio([(.012, .0), (.0115, .003), (.007, .0035), (.006, .001), (0, .001)], (0, -.1535, .800), (76, 0, 0), 12, CROMO, 'troppopieno'))
    # miscelatore a leva clinica
    R = c.Vector((0, -.066, .8535)); P.append(c.tornio([(.0255, 0), (.0265, .004), (.0215, .010), (.0205, .062), (.0225, .067), (.0225, .086), (.0180, .094), (0, .096)], R, lati=18, mat=CROMO, nome='corpo')); P.append(c.tubo([R + c.Vector((0, 0, .040)), R + c.Vector((0, -.055, .066)), R + c.Vector((0, -.135, .064)), R + c.Vector((0, -.152, .040))], .0112, 11, .03, 5, CROMO, nome='bocca')); P.append(c.tornio([(.0125, 0), (.0135, .002), (.0135, .014), (.011, .016)], R + c.Vector((0, -.1535, .024)), lati=12, mat=CROMO, nome='aeratore'))
    P.append(c.tubo([R + c.Vector((0, 0, .088)), R + c.Vector((.004, -.018, .112)), R + c.Vector((.035, -.175, .128)), R + c.Vector((.038, -.190, .127))], .0062, 8, .02, 4, CROMO, nome='leva')); P.append(c.scatola((.030, .052, .007), R + c.Vector((.041, -.207, .127)), .0032, 2, CROMO, (-2, 0, 10), 'paletta'))
    # sotto: sifone, rubinetti d'arresto, flessibili
    P.append(c.tubo([(0, yc, .700), (0, yc, .585)], .0165, 12, mat=CROMO, nome='canna')); P.append(c.tornio([(.020, 0), (.0225, .003), (.0225, .024), (.018, .028)], (0, yc, .668), lati=14, mat=CROMO, nome='dado')); P.append(c.tornio([(0, -.004), (.024, -.003), (.0315, .004), (.0330, .012), (.0330, .070), (.0300, .080), (.0190, .088), (.017, .090)], (0, yc, .505), lati=18, mat=CROMO, nome='bottiglia')); P.append(c.tubo([(0, yc + .03, .565), (0, -.004, .565)], .0160, 12, mat=CROMO, nome='canna')); P.append(c.tornio([(.036, 0), (.036, .002), (.024, .012), (.0165, .014)], (0, 0, .565), (90, 0, 0), 18, CROMO, 'rosone'))
    for s, m in ((-1, 'lucida:#a93a2e|r=.3'), (1, 'lucida:#2f5f97|r=.3')):
        x = s * .115; P.append(c.tornio([(.026, 0), (.026, .002), (.017, .009), (.0105, .011), (.0105, .045), (0, .046)], (x, 0, .555), (90, 0, 0), 14, CROMO, 'rosone')); P.append(p.manopola((x, -.044, .555), (90, 0, 0), .013, .016, CROMO, 6)); P.append(c.tornio([(.0050, 0), (.0050, .001), (0, .001)], (x, -.0605, .555), (90, 0, 0), 8, m, 'bollino')); P.append(c.tubo([(x, -.028, .560), (x, -.028, .625), (x * .75, -.05, .69), (x * .16, -.064, .76), (x * .10, -.066, .845)], .0056, 7, .04, 4, 'acciaio:#b9bcbd|r=.42|graffi=0', nome='flessibile'))
    # paraspruzzi, dosatore del sapone, salviette, cartello
    P.append(c.lastra(c.rettangolo(.92, .50, .006, 1), .008, (0, -.004, 1.112), (90, 0, 0), .0015, 1, INOX, 'paraspruzzi')); P += [c.tornio([(.007, 0), (.007, .001), (.004, .003), (0, .0032)], (x, -.008, z), (90, 0, 0), 10, CROMO, 'borchia') for x in (-.43, .43) for z in (.895, 1.33)]
    x0, z0 = -.300, 1.215; P.append(c.scatola((.112, .098, .205), (x0, -.058, z0), .014, 3, ABS, nome='dosatore', taper=lambda v: (v.x, v.y - .012 * max(0, v.z / .1), v.z))); P.append(c.targa('sapone', .080, .104, (x0, -.1132, z0 + .035), (97, 0, 0), k=1.8, spesso=.001)); P.append(c.tornio([(.006, 0), (.007, .004), (.005, .024), (0, .025)], (x0, -.075, z0 - .125), lati=10, mat='lucida:#9aa1a2', nome='beccuccio')); P.append(c.tubo([(x0 - .050, -.070, z0 - .078), (x0 - .050, -.130, z0 - .092), (x0 - .046, -.205, z0 - .120), (x0 + .046, -.205, z0 - .120), (x0 + .050, -.130, z0 - .092), (x0 + .050, -.070, z0 - .078)], .0045, 8, .022, 4, CROMO, nome='leva'))
    x1, z1 = .285, 1.215; P.append(c.scatola((.268, .104, .280), (x1, -.060, z1 + .03), .012, 3, ABS, nome='salviette')); P.append(c.scatola((.200, .020, .006), (x1, -.100, z1 - .110), .001, 1, 'gomma:#2a2d2f', nome='bocchetta')); P.append(c.scatola((.012, .003, .150), (x1, -.1128, z1 + .045), .001, 1, 'lucida:#4e6e80|r=.2', nome='spia'))
    q = [(-.100, .0), (-.101, -.020), (-.096, -.050), (-.108, -.078), (-.114, -.092)]; vv = [(x1 + x * .092, y + (.004 if x > 0 else 0) * i, z1 - .108 + z) for i, (y, z) in enumerate(q) for x in (-1, -.35, .3, 1)]; me = c.bpy.data.meshes.new('v'); me.from_pydata(vv, [], [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(4) for j in range(3)]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([(vv[k][0], vv[k][2]) for f in me.polygons for k in f.vertices], np.float32).ravel()); me.update(); me.flip_normals() if me.polygons[0].normal.y > 0 else None; o = c._oggetto('velina', me, 'carta:#e6e6de'); t = o.modifiers.new('s', 'SOLIDIFY'); t.thickness = .0012; P.append(applica(o))
    P.append(c.targa('mani', .30, .214, (-.02, -.0095, 1.235), (90, 0, 0), k=1.7, spesso=.002)); ob = c.unisci(P, 'lavandino'); m = c.atlante(ob, 'lavandino', 1024, seme=33)
    c.scrivi('lavandino', [ob], {'lavandino': m}, [c.solido(-.30, -.505, .69, .30, 0, .855)], 'vetro', 'DA PARETE: il muro e\' il piano z = 0 (dietro), origine a terra; bordo della vasca a 0,85 m, paraspruzzi fino a 1,39 m')


def applica(o):
    """Applica i modificatori."""
    me = c.bpy.data.meshes.new_from_object(o.evaluated_get(c.bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; return o


# ---------------------------------------------------------------- cestino dei rifiuti sanitari

def rischio():
    I = c_img = disegni.Image.new('RGBA', (420, 460), (0, 0, 0, 0)); d = disegni.ImageDraw.Draw(I); K = (22, 22, 22, 255); cx, cy = 210, 150
    m = disegni.Image.new('L', (420, 460), 0); e = disegni.ImageDraw.Draw(m)
    for k in range(3): a = math.radians(-90 + 120 * k); x, y = cx + 52 * math.cos(a), cy + 52 * math.sin(a); e.ellipse((x - 58, y - 58, x + 58, y + 58), fill=255)
    for k in range(3): a = math.radians(-90 + 120 * k); x, y = cx + 68 * math.cos(a), cy + 68 * math.sin(a); e.ellipse((x - 44, y - 44, x + 44, y + 44), fill=0)
    e.ellipse((cx - 13, cy - 13, cx + 13, cy + 13), fill=0); e.ellipse((cx - 62, cy - 62, cx + 62, cy + 62), outline=255, width=9); I.paste(K, (0, 0), m)
    for i, (t, g) in enumerate((('RIFIUTI SANITARI', 34), ('PERICOLOSI', 34), ('A RISCHIO INFETTIVO', 30))): d.text((210, 300 + i * 40), t, font=disegni.car(g, 'Bold'), fill=K, anchor='mm')
    d.text((210, 428), 'chiudere a tre quarti', font=disegni.car(20, 'SemiBold'), fill=K, anchor='mm'); return np.asarray(I, np.float32) / 255


def sacco(n, m, fine):
    """Sacco di plastica appeso all'anello: pieghe che scendono dalla bocca, pancia bozzuta in fondo. `fine`: aggiunge le grinze piccole."""
    rng = np.random.default_rng(12); f = rng.random(24) * 6.28; A = np.linspace(0, 2 * math.pi, n + 1)[:-1]; S = []; prof = [(.779, .187), (.72, .184), (.60, .186), (.45, .196), (.30, .204), (.20, .200), (.135, .178), (.106, .130), (.098, .070), (.097, .012)]; zz, rr = np.array(prof).T; t = np.r_[0, np.cumsum(np.hypot(np.diff(zz), np.diff(rr)))]; q = np.linspace(0, t[-1], m)
    for s in q:
        z, r = np.interp(s, t, zz), np.interp(s, t, rr); alto = np.clip((z - .30) / .48, 0, 1); d = alto * (.0075 * np.sin(11 * A + f[0]) + .006 * np.sin(17 * A + f[1] + z * 3)) + (1 - alto) * (.013 * np.sin(3 * A + f[2] + z * 9) + .010 * np.sin(5 * A + f[3] - z * 14) + .007 * np.sin(8 * A + f[4] + z * 22))
        if fine:
            a2 = A[:, None]; d = d + (alto * .8 + .2) * (.0028 * np.sin(31 * A + f[5] + 5 * np.sin(z * 9)) + .0018 * np.sin(53 * A + f[6] + z * 14)) + .0030 * np.abs(np.sin(13 * A + f[7] + 42 * z + 2 * np.sin(5 * A))) + .0022 * np.abs(np.sin(23 * A - f[8] - 61 * z + 3 * np.sin(4 * A + z * 11)))
        k = min(1, r / .12); S.append([(math.cos(a) * (r + x * k), math.sin(a) * (r + x * k), z + x * .25 * (1 - alto)) for a, x in zip(A, d)])
    return S


def risvolto(n, m, fine):
    """Bordo del sacco rovesciato sopra l'anello."""
    rng = np.random.default_rng(13); f = rng.random(8) * 6.28; A = np.linspace(0, 2 * math.pi, n + 1)[:-1]; S = []; prof = [(.690, .224), (.74, .221), (.785, .217), (.803, .211), (.8085, .200), (.803, .190), (.785, .186)]; zz, rr = np.array(prof).T; t = np.linspace(0, 1, len(prof))
    for s in np.linspace(0, 1, m):
        z, r = np.interp(s, t, zz), np.interp(s, t, rr); g = np.clip(1 - s * 1.7, 0, 1); d = g * (.007 * np.sin(9 * A + f[0]) + .005 * np.sin(14 * A + f[1])) + (.0022 * np.sin(29 * A + f[2] + z * 30) + .0016 * np.abs(np.sin(41 * A + f[3] - z * 50)) if fine else 0); dz = g * g * (.011 * np.sin(2 * A + f[4]) + .008 * np.sin(5 * A + f[5]) + .0035 * np.sin(9 * A + f[6])); S.append([(math.cos(a) * (r + x), math.sin(a) * (r + x), z + y) for a, x, y in zip(A, np.broadcast_to(d, A.shape), dz)])
    return S


def cestino():
    c.pulisci(); P = []; TUBO = 'vernice:#c9ccc8|ruggine=.5|r=.32'; GIALLO = 'lucida:#cf9d16|r=.34|graffi=0|aloni=.6'; low = [c.loft(sacco(46, 14, False), GIALLO, (False, True), 'sacco', uv='giro'), c.loft(risvolto(46, 7, False), GIALLO, (False, False), 'risvolto', uv='giro')]; alti = [c.loft(sacco(260, 90, True), GIALLO, (False, True), 'sacco_alto', uv='giro'), c.loft(risvolto(260, 24, True), GIALLO, (False, False), 'risvolto_alto', uv='giro')]
    for o in low + alti: o.data.flip_normals() if sum(f.normal.x * f.center.x + f.normal.y * f.center.y for f in o.data.polygons) < 0 else None
    anello = [(math.cos(a) * .200, math.sin(a) * .200, .796) for a in np.linspace(0, 2 * math.pi, 25)[:-1]]; P.append(c.tubo(anello, .0095, 8, mat=TUBO, chiuso=True, nome='anello'))
    for s in (-1, 1): P.append(c.tubo([(s * .200, .02, .792), (s * .236, .02, .770), (s * .236, .02, .135), (s * .205, .02, .088)], .0110, 9, .05, 4, TUBO, nome='montante'))
    base = [(-.205, -.205, .088), (.205, -.205, .088), (.205, .205, .088), (-.205, .205, .088)]; P.append(c.tubo(base, .0110, 9, .05, 4, TUBO, True, nome='base')); P += [c.sposta(p.ruota_doppia(.0250, gambo=.030, lati=11, giro=g), (x * .19, y * .19, 0)) for x, y, g in ((-1, -1, 30), (1, -1, -50), (1, 1, 200), (-1, 1, 115))]; P.append(c.lastra(c.cerchio(.185, 20), .003, (0, 0, .0935), s=0, seg=1, mat=TUBO, nome='fondo'))
    # pedale, tirante, coperchio incernierato appena alzato
    P.append(c.tubo([(-.205, .02, .100), (-.10, -.19, .082), (0, -.262, .064)], .0065, 7, .05, 3, CROMO, nome='leva')); P.append(c.scatola((.115, .062, .012), (0, -.268, .062), .005, 2, 'gomma:#2b2d2f|r=.6', (-8, 0, 0), 'pedale')); P.append(c.tubo([(-.236, .036, .11), (-.236, .036, .60), (-.215, .16, .80), (-.10, .222, .842)], .0045, 6, .08, 4, CROMO, nome='tirante'))
    cop = [c.tornio([(.212, -.004), (.226, -.006), (.2295, .004), (.227, .012), (.205, .028), (.150, .044), (.080, .053), (0, .056)], lati=34, mat='abs:#c8921c|r=.42|giallo=0', nome='coperchio'), c.tubo([(-.050, -.185, .030), (-.050, -.196, .056), (.050, -.196, .056), (.050, -.185, .030)], .0060, 7, .012, 3, 'lucida:#3a3d40', nome='presa')]; c.sposta(cop, (0, -.225, 0)); c.sposta(cop, (0, .225, .823), (-7, 0, 0)); P += cop
    P += [c.tornio([(.012, -.026), (.012, .026), (0, .027)], (x, .226, .826), (0, 90, 0), 10, 'abs:#4a4e50', 'cerniera') for x in (-.05, .05)]; ob = c.unisci(P + low, 'cestino_rifiuti'); R = rischio()
    def ritocca(S, v):
        t = np.array(['#cf9d16' in n for n in S.nomi])[S.m]; superfici.proietta(S, v, t & (S.N[:, 1] < -.15) & (S.P[:, 2] < .69) & (np.hypot(S.P[:, 0], S.P[:, 1]) < .22), R, (-.120, 0, .305), (1, 0, 0), (0, 0, 1), .240, .263, .36, .92); g = t * superfici.sale(S.r(3, 4, 8), .42, .75); v['C'][:] = superfici.mischia(v['C'], v['C'] * np.array([.78, .70, .55], np.float32), g * .5); v['R'][t] = np.clip(v['R'][t] + .10 * (S.r(14, 3, 9)[t] - .5), .2, .6)
    m = c.atlante(ob, 'cestino_rifiuti', 1024, seme=35, alte=alti, ritocca=ritocca, spigolo=60); c.scrivi('cestino_rifiuti', [ob], {'cestino_rifiuti': m}, [c.solido(-.22, -.24, 0, .22, .24, .86)], 'plastica', 'sacco giallo dei rifiuti infetti, pedale verso +z', mobile=False)


# ---------------------------------------------------------------- stampelle

def stampella():
    """Una stampella canadese in piedi, impugnatura verso -Y."""
    P = []; ALU = 'acciaio:#c4c7c9|r=.33|ruggine=0'; GR = 'abs:#8b9296|r=.5|giallo=0'
    P.append(c.tornio([(0, 0), (.0190, .000), (.0205, .004), (.0195, .010), (.0165, .016), (.0145, .048), (.0135, .052)], lati=14, mat='gomma:#5d6163|r=.7', nome='puntale')); P.append(c.tubo([(0, 0, .040), (0, 0, .560)], .0095, 10, mat=ALU, nome='canna')); P.append(c.tubo([(0, 0, .500), (0, 0, .905), (0, .034, 1.02), (0, .066, 1.150)], .0112, 10, .10, 5, ALU, nome='canna')); P.append(c.tornio([(.0112, -.012), (.0150, -.010), (.0150, .012), (.0112, .014)], (0, 0, .505), lati=12, mat=GR, nome='ghiera'))
    P += [c.tornio([(.0030, 0), (.0030, .0006), (0, .0006)], (0, -.0093, z), (90, 0, 0), 7, 'gomma:#1c1e20|r=.8', 'foro') for z in np.arange(.30, .50, .0254)]; P.append(c.tornio([(.0042, 0), (.0042, .002), (0, .0035)], (0, -.0110, .545), (90, 0, 0), 9, CROMO, 'pulsante'))
    P.append(c.loft([[(x * k, y, .905 + z * k + dz) for x, z in c.rettangolo(.030, .036, .013, 3)] for y, k, dz in ((.020, .85, 0), (.012, 1.05, 0), (-.018, 1.0, 0), (-.045, .90, .001), (-.075, .96, .002), (-.105, 1.02, .004), (-.122, 1.0, .006), (-.128, .80, .006))], 'gomma:#3c4042|r=.55', nome='impugnatura'))
    # bracciale aperto davanti
    B = c.Matrix.Translation((0, .068, 1.150)) @ c.Matrix.Rotation(math.radians(-14), 4, 'X'); an = np.linspace(math.radians(-62), math.radians(242), 17); V, F = [], []
    for z, k in ((-.030, .94), (-.024, 1.0), (.024, 1.0), (.030, .94)):
        for r in (.048, .0525): V += [((r * k + .001) * math.cos(a), -.047 + (r * k + .001) * math.sin(a), z) for a in an]
    n = len(an); I = lambda i, r, j: (i * 2 + r) * n + j
    for i in range(3):
        for j in range(n - 1): F += [(I(i, 1, j), I(i, 1, j + 1), I(i + 1, 1, j + 1), I(i + 1, 1, j)), (I(i, 0, j + 1), I(i, 0, j), I(i + 1, 0, j), I(i + 1, 0, j + 1))]
        F += [(I(i, 0, 0), I(i, 1, 0), I(i + 1, 1, 0), I(i + 1, 0, 0)), (I(i, 1, n - 1), I(i, 0, n - 1), I(i + 1, 0, n - 1), I(i + 1, 1, n - 1))]
    for j in range(n - 1): F += [(I(0, 0, j), I(0, 0, j + 1), I(0, 1, j + 1), I(0, 1, j)), (I(3, 1, j), I(3, 1, j + 1), I(3, 0, j + 1), I(3, 0, j))]
    me = c.bpy.data.meshes.new('b'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap'); bm = c.bmesh.new(); bm.from_mesh(me); c.bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c.uv_scatola(bm, 1.0); bm.to_mesh(me); bm.free(); me.transform(B); me.update(); P.append(c._oggetto('bracciale', me, GR)); P.append(p.vite((0, .060, 1.150), (-90, 0, 0), .006, .004)); return P


def stampelle():
    """Coppia appoggiata al muro: il piano del muro e' y = 0, i puntali a 33 cm."""
    c.pulisci(); P = []
    for x, rz, piega, storta in ((-.105, 10, 14.6, 2.2), (.095, -13, 14.2, -1.2)): S = stampella(); M = c.Matrix.Translation((x, -.330, 0)) @ c.Matrix.Rotation(math.radians(storta), 4, 'Y') @ c.Matrix.Rotation(math.radians(-piega), 4, 'X') @ c.Matrix.Rotation(math.radians(rz), 4, 'Z'); [o.data.transform(M) for o in S]; P += S
    ob = c.unisci(P, 'stampelle'); lo = min(v.co.z for v in ob.data.vertices); hi = max(v.co.y for v in ob.data.vertices); print('sotto', lo, 'muro', hi); ob.data.transform(c.Matrix.Translation((0, -hi - .002, -lo))); m = c.atlante(ob, 'stampelle', 512, seme=37); c.scrivi('stampelle', [ob], {'stampelle': m}, [], 'metallo', 'DA PARETE: coppia appoggiata al muro (piano z = 0, dietro); punti di appoggio a 0,33 m dal muro')


# ---------------------------------------------------------------- lettino da visita

PELLE = 'vinile:#36544d|foto=Leather026|passo=.22|r=.40|grana=.8'


def lettino():
    from sala import cuscino
    c.pulisci(); P = []; Z, W = .690, .60; T = 'cromo|ruggine=.7|r=.16'
    P += [c.tubo([(x, -.90, Z), (x, .90, Z)], .0140, 10, mat=T, nome='longherone') for x in (-.255, .255)]; P += [c.tubo([(-.255, y, Z), (.255, y, Z)], .0120, 9, mat=T, nome='traversa') for y in (-.86, -.20, .32, .86)]
    for y, q in ((-.80, -1), (.80, 1)):
        P.append(c.tubo([(-.255, y, Z), (-.272, y + q * .045, .06), (-.272, y + q * .047, .028)], .0140, 10, .03, 3, T, nome='gamba')); P.append(c.tubo([(.255, y, Z), (.272, y + q * .045, .06), (.272, y + q * .047, .028)], .0140, 10, .03, 3, T, nome='gamba')); P.append(c.tubo([(-.268, y + q * .034, .21), (.268, y + q * .034, .21)], .0105, 9, mat=T, nome='traversino')); P += [c.sposta(c.tornio([(.0200, 0), (.0215, .003), (.0205, .030), (.0165, .036)], lati=12, mat='gomma:#2c2e30|r=.7', nome='puntale'), (x, y + q * .0475, 0)) for x in (-.272, .272)]
    for x in (-.262, .262): P += [c.tubo([(x * 1.028, q * .829, .24), (x, q * .10, Z - .012)], .0085, 8, mat=T, nome='puntone') for q in (-1, 1)]
    # piani di lamiera e imbottiture: corpo piano, testa alzata di 28 gradi
    A, Y0 = 28, .345; corpo = cuscino(W, 1.265, .055, Z + .020, -.292, mat=PELLE); testa = cuscino(W, .545, .055, Z + .020, Y0 + .285, A, Y0, PELLE); P += [corpo, testa]; P.append(c.scatola((W - .04, 1.24, .012), (0, -.292, Z + .0145), .002, 1, 'vernice:#5b6266', nome='piano')); t = c.scatola((W - .04, .525, .012), (0, .285, -.0055), .002, 1, 'vernice:#5b6266', nome='piano'); t.data.transform(c.Matrix.Translation((0, Y0, Z + .020)) @ c.Matrix.Rotation(math.radians(A), 4, 'X')); P.append(t)
    for x in (-.215, .215): a = math.radians(A); P.append(c.trave((x, .62, Z), (x, Y0 + .36 * math.cos(a), Z + .010 + .36 * math.sin(a)), .020, .008, .0015, 1, T, 'cremagliera', su=(1, 0, 0))); P.append(c.tubo([(x * 1.08, .62, Z), (x * .92, .62, Z)], .0085, 8, mat=T, nome='perno'))
    # rotolo di carta dietro la testa, foglio steso fino ai piedi
    c.bpy.context.view_layer.update(); a = math.radians(A); u, n_ = c.Vector((0, math.cos(a), math.sin(a))), c.Vector((0, -math.sin(a), math.cos(a))); O = c.Vector((0, Y0, Z + .020)); cr = O + u * .600 + n_ * .010; P.append(c.tornio([(.0480, -.250), (.0505, -.248), (.0505, .248), (.0480, .250), (.019, .250), (.019, .244), (0, .244)], cr, (0, 90, 0), 20, 'carta:#e3e3db|polvere=.4', 'rotolo')); P.append(c.tubo([cr + c.Vector((-.285, 0, 0)), cr + c.Vector((.285, 0, 0))], .0060, 8, mat=T, nome='asse')); P += [c.trave(O + u * .52 - n_ * .012 + c.Vector((x, 0, 0)), cr + c.Vector((x, 0, 0)), .016, .004, .001, 1, T, 'staffa', su=(1, 0, 0)) for x in (-.272, .272)]
    h = .0635; per = [cr + n_ * .0515, cr + n_ * .0530 - u * .035] + [O + n_ * h + u * k for k in np.linspace(.52, .06, 7)] + [c.Vector((0, y, Z + .0835)) for y in np.linspace(.315, -.900, 15)] + [c.Vector((0, -.930, Z + .075)), c.Vector((0, -.9345, Z + .02)), c.Vector((0, -.937, Z - .10)), c.Vector((0, -.934, Z - .19))]; rng = np.random.default_rng(6); nx = 9; V, UV = [], []; s_ = 0
    for i, q in enumerate(per):
        s_ += (q - per[i - 1]).length if i else 0; largo = .245 + .004 * math.sin(i * .9); sp = .010 * math.sin(i * .35 + .5)
        for j in range(nx): x = -1 + 2 * j / (nx - 1); on = .0012 + .0026 * max(0, math.sin(x * 7 + i * 1.3) * math.sin(i * .8 + x * 2)) * (2 < i); V.append((x * largo + sp, q.y, q.z + on) if i < len(per) - 3 else (x * largo + sp, q.y - .006 * math.sin(x * 5 + i), q.z + (.012 * math.sin(x * 9) + .008 * math.sin(x * 23) if i == len(per) - 1 else 0))); UV.append((x * largo, s_))
    for i in range(2, len(per) - 4):  # ogni punto scende fino alla pelle sotto
        su = n_ if i < 9 else c.Vector((0, 0, 1))
        for j in range(nx):
            q = c.Vector(V[i * nx + j]); on = q - per[i]; colpi = [h_[1] for h_ in (o.ray_cast(q + su * .06, -su, distance=.16) for o in (corpo, testa)) if h_[0]]
            if colpi: V[i * nx + j] = tuple(max(colpi, key=lambda h_: h_.dot(su)) + su * (.0012 + max(0, on.z - .0012)))
    F = [(i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j) for i in range(len(per) - 1) for j in range(nx - 1)]; me = c.bpy.data.meshes.new('f'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([UV[k] for f in F for k in f], np.float32).ravel()); me.update(); me.flip_normals() if me.polygons[80].normal.z < 0 else None; me.polygons.foreach_set('use_smooth', [True] * len(F)); P.append(c._oggetto('foglio', me, 'carta:#e6e6df|r=.8|aloni=.8'))
    ob = c.unisci(P, 'lettino_visita'); m = c.atlante(ob, 'lettino_visita', 1024, seme=39); m['doppio'] = True; c.scrivi('lettino_visita', [ob], {'lettino_visita': m}, [c.solido(-.30, -.93, .55, .30, .90, .78), c.solido(-.28, .40, .78, .28, .90, 1.02), c.solido(-.27, -.88, 0, .27, -.76, .55), c.solido(-.27, .76, 0, .27, .88, .55)], 'metallo', 'testa verso -z, foglio di carta fino ai piedi (+z)')


FAI = dict(comodino=comodino, lavandino=lavandino, cestino_rifiuti=cestino, stampelle=stampelle, lettino_visita=lettino)
if __name__ == '__main__':
    import traceback
    for n in sys.argv[1:] or FAI:
        try: FAI[n](); print('fatto', n, flush=True)
        except Exception: traceback.print_exc()
