"""Arredi che partono da modelli scaricati (CC BY): rimessi in metri, ripuliti dalle scritte, alleggeriti, ricotti. uso: bl presi_arredi.py [nome ...]"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image, ImageDraw
import comune as c, pezzi as p, presi as q, superfici, disegni, esporta

GIU = lambda S, k=.8: S.N[:, 1] < -k  # punti che guardano davanti (-Y)


def rgba(I): return np.asarray(I.convert('RGBA'), np.float32) / 255


def riduci(R, piano):
    """Per ogni pezzo {nome: triangoli}: copia fitta (per le normali) e copia leggera. Chi legge ancora le sue foto tiene ferme le cuciture delle UV."""
    alte, basse = [], []
    for n, tri in piano.items(): o = q.pulito(R[n]); alte.append(c.copia(o, nome=n + '_alta')); basse.append((q.snellisci_uv if 'metri' in o.data.uv_layers else q.snellisci)(o, tri))
    return basse, alte


def attacca(o, centro, normale, su=(0, 0, 1)):
    """Appoggia una targa (davanti = +Z) su una faccia qualsiasi."""
    z = c.Vector(normale).normalized(); x = c.Vector(su).cross(z).normalized(); y = z.cross(x); M = c.Matrix((x, y, z)).transposed().to_4x4(); M.translation = c.Vector(centro); o.data.transform(M); return o


def faccia(ob, dentro, verso):
    """Punto medio e normale media delle facce che guardano `verso` tra quelle per cui `dentro(centro)` e' vero."""
    F = [(f.center.copy(), f.normal.copy(), f.area) for f in ob.data.polygons if f.normal.dot(c.Vector(verso)) > .85 and dentro(f.center)]; A = sum(a for *_, a in F); return sum((p * a for p, _, a in F), c.Vector()) / A, (sum((n * a for _, n, a in F), c.Vector()) / A).normalized()


def fuori(obs, centro, verso):
    """Punto e normale della superficie piu' esterna che si incontra venendo da `verso` in direzione di `centro`."""
    n = c.Vector(verso).normalized(); T = [r for r in (o.ray_cast(c.Vector(centro) + n, -n) for o in obs) if r[0]]; r = max(T, key=lambda r: r[1].dot(n)); return r[1], (r[2] if r[2].dot(n) > 0 else -r[2])


def tieni_isole(ob, buona):
    """Lascia solo i pezzi staccati per cui `buona(minimo, massimo)` e' vero."""
    bm = c.bmesh.new(); bm.from_mesh(ob.data); c.bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); visti, via = set(), []
    for v in bm.verts:
        if v in visti: continue
        gruppo, coda = [], [v]; visti.add(v)
        while coda:
            a = coda.pop(); gruppo.append(a); nuovi = [b for b in (e.other_vert(a) for e in a.link_edges) if b not in visti]; visti.update(nuovi); coda += nuovi
        P = np.array([a.co for a in gruppo])
        if not buona(P.min(0), P.max(0)): via += gruppo
    c.bmesh.ops.delete(bm, geom=via, context='VERTS'); bm.to_mesh(ob.data); bm.free(); return ob


VERN, CROMO, NERA = 'vernice:#c9ccc8|ruggine=.5', 'cromo|r=.19|ruggine=.7', 'gomma:#26282b|r=.55'
FONDO = ((-.795, .609), (.20, .609), (.28, .612), (.35, .620), (.42, .634), (.47, .654), (.52, .682), (.62, .743), (.72, .805), (.82, .867), (.92, .930), (.985, .970))  # sotto del materasso della barella: quota per ogni y


def sponda_barella(q_, su):
    """Sponda a parallelogramma: quattro montanti snodati e il corrimano; abbassata si sdraia verso i piedi."""
    x = q_ * .364; a = math.radians(3 if su else 101); L = .295; zb = .562; ys = (-.42, -.14, .14, .42); dy, dz = -math.sin(a) * L, math.cos(a) * L; z = zb + dz; xs = x + q_ * .008
    P = [c.trave((x - q_ * .008, -.58, zb), (x - q_ * .008, .50, zb), .010, .034, .002, 1, VERN, 'guida')]
    P.append(c.tubo([(xs, ys[0] - .11 + dy, z - .075), (xs, ys[0] - .11 + dy, z), (xs, ys[-1] + .11 + dy, z), (xs, ys[-1] + .11 + dy, z - .075)], .0135, 9, .045, 4, CROMO, nome='corrimano'))
    for y in ys:
        P.append(c.tubo([(xs, y, zb), (xs, y + dy, z)], .0078, 7, mat=CROMO, nome='montante')); P.append(c.tornio([(.0145, 0), (.0145, .007), (.009, .010)], (xs + q_ * .006, y, zb), (0, 90 * q_, 0), 8, 'lucida:#5d6266|r=.4', 'perno'))
        P.append(c.tornio([(.0166, -.017), (.0166, .017)], (xs, y + dy, z), (90, 0, 0), 8, 'lucida:#5d6266|r=.4', 'manicotto'))
    P.append(c.scatola((.020, .060, .028), (x + q_ * .006, -.545, zb), .004, 1, 'lucida:#b5392d|r=.4', nome='sblocco')); return P


def telaio_barella():
    """Lettiera, longheroni, schienale con la molla a gas, tubo paracolpi, maniglie, colonne, ruote e pedali. Testa verso +Y."""
    V = [c.Vector((0, y, z - .003)) for y, z in FONDO]; T = [(V[min(i + 1, len(V) - 1)] - V[max(i - 1, 0)]).normalized() for i in range(len(V))]; N = [c.Vector((0, -t.z, t.y)) for t in T]
    P = [c.loft([[v + n * (h - .009) + c.Vector((x, 0, 0)) for x, h in c.rettangolo(.548, .018, .007, 1)] for v, n in zip(V, N)], 'vernice:#4a4f54|r=.5', nome='lettiera', uv='giro')]
    for s in (-1, 1): P.append(c.trave((s * .235, -.775, .572), (s * .235, .665, .572), .026, .044, .003, 1, VERN, 'longherone'))
    for y in (-.755, -.3295, .1145, .645): P.append(c.trave((-.235, y, .570), (.235, y, .570), .034, .032, .003, 1, VERN, 'traversa'))
    su = [v - n * .030 for v, n in zip(V, N)][2:-1]; fine = c.Vector((0, 1.045, 1.000)); giro = [q_ + c.Vector((-.205, 0, 0)) for q_ in su] + [fine + c.Vector((-.205, 0, 0)), fine + c.Vector((.205, 0, 0))] + [q_ + c.Vector((.205, 0, 0)) for q_ in su[::-1]]
    P.append(c.tubo(giro, .0105, 8, [0] * len(su) + [.05, .05] + [0] * len(su), 4, CROMO, nome='schienale')); P.append(c.tornio([(.0122, 0), (.0138, .004), (.0138, .246), (.0122, .250)], (-.125, 1.045, 1.000), (0, 90, 0), 9, NERA, 'impugnatura'))
    a, b = c.Vector((.06, .135, .566)), c.Vector((.06, .640, .722)); m = a.lerp(b, .56); P += [c.tubo([a, m], .0115, 9, mat='lucida:#26282b|r=.3', nome='molla'), c.tubo([m, b], .0052, 7, mat=CROMO, nome='stelo'), c.scatola((.030, .034, .030), b + c.Vector((0, .006, .008)), .003, 1, VERN, nome='staffa')]
    X, Z = .338, .545; P.append(c.tubo([(-X, -.93, Z), (X, -.93, Z), (X, .72, Z), (-X, .72, Z)], .0127, 9, .11, 5, CROMO, chiuso=True, nome='paracolpi'))
    for s in (-1, 1):
        for y in (-.70, -.05, .58): P.append(c.trave((s * .240, y, .560), (s * (X + .004), y, Z), .034, .007, 0, 1, VERN, 'mensola'))
        for y, v in ((-.93, -1), (.72, 1)): k = .11 - (.11 + .010) * math.cos(math.radians(45)); P.append(c.tornio([(.010, -.019), (.037, -.018), (.042, -.012), (.042, .012), (.037, .018), (.010, .019)], (s * (X - k), y - v * k, Z), lati=12, mat='gomma:#8b8e8f|r=.6', nome='rullo'))
        P.append(c.tubo([(s * .285, .72, Z), (s * .285, .72, .900), (s * .285, .835, .935)], .0105, 8, .055, 4, CROMO, nome='maniglia')); P.append(c.tubo([(s * .285, .757, .911), (s * .285, .850, .9395)], .0148, 9, mat=NERA, nome='presa')); P.append(c.tornio([(.021, 0), (.021, .024), (.013, .030)], (s * .285, .72, Z - .006), lati=9, mat='lucida:#5d6266|r=.4', nome='snodo'))
        P += sponda_barella(s, s < 0)
    for y in (-.3295, .1145):
        soffietto = [(.054, .280)] + [(r, .280 + .0155 * (i + 1)) for i, r in enumerate([.064, .053] * 4)] + [(.045, .412)]
        P += [c.tornio(soffietto, (0, y, 0), lati=12, mat='gomma:#2b2d30|r=.6', nome='soffietto'), c.tubo([(0, y, .400), (0, y, .550)], .036, 14, mat=CROMO, nome='colonna'), c.scatola((.170, .150, .012), (0, y, .549), .003, 1, VERN, nome='piastra')]
    for x, y, g in ((-.185, -.41, 24), (.185, -.41, -38), (-.185, .22, 158), (.185, .22, 66)): r = p.ruota_forcella(.075, .036, .032, 'gomma:#5b5e60|r=.6', lati=14, giro=g); c.sposta(r, (x, y, 0)); P.append(r)
    for s, col in ((-1, '#a8372d'), (1, '#2f7b4c')): P.append(c.trave((s * .10, -.50, .212), (s * .10, -.632, .152), .022, .007, .001, 1, VERN, 'leva')); P.append(c.scatola((.095, .052, .013), (s * .135, -.652, .154), .004, 1, f'gomma:{col}|r=.5', (-10, 0, 0), 'pedale'))
    P.append(c.tubo([(-.165, -.632, .150), (.165, -.632, .150)], .0070, 7, mat=CROMO, nome='barra'))
    for y in (-.17, .0): P.append(c.trave((.165, y, .212), (.292, y, .150), .020, .007, .001, 1, VERN, 'leva')); P.append(c.scatola((.050, .088, .013), (.310, y, .148), .004, 1, NERA, (0, 8, 0), 'pompa'))
    P.append(c.targa('portata', .170, .025, (0, -.7728, .570), (90, 0, 0), k=2)); return P


def portata():
    """Targhetta della portata sulla traversa ai piedi della barella."""
    I = Image.new('RGBA', (680, 100), (226, 226, 218, 255)); d = ImageDraw.Draw(I); d.rounded_rectangle((3, 3, 676, 96), 10, outline=(40, 44, 50, 255), width=4); d.text((340, 34), 'PORTATA MASSIMA 200 kg', font=disegni.car(40, 'Bold'), fill=(28, 32, 38, 255), anchor='mm'); d.text((340, 74), 'bloccare le ruote prima di trasferire il paziente', font=disegni.car(23), fill=(40, 44, 50, 255), anchor='mm'); return rgba(I)


superfici.DISEGNI['portata'] = (portata(), 1, 1)


def barella():
    """Materasso, cinghie e guscio della base vengono dal modello; tutto il resto e' rifatto in tubi e lamiera."""
    c.pulisci(); T = {'Object_7': 2300, 'Object_6': 520, 'Object_5': 1400}; R = q.carica('cand2/gourney_meeww.glb', solo=lambda n: n in (*T, 'Object_4', 'Object_8')); q.metti(R.values(), 2.04 / 7.34)
    for n in ('Object_4', 'Object_8'): c.bpy.data.objects.remove(R.pop(n))
    tieni_isole(R['Object_5'], lambda lo, hi: hi[1] - lo[1] > .5); tieni_isole(R['Object_6'], lambda lo, hi: lo[2] > .4); y, z = np.array(FONDO).T
    for n, o in R.items():
        co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); co[:, 0] += .0515
        if n != 'Object_5': zb = np.interp(co[:, 1], y, z); co[:, 2] = np.where(co[:, 2] > zb, zb + (co[:, 2] - zb) * 1.9, co[:, 2])  # materasso alto quasi sei centimetri: nel modello era un tappetino
        o.data.vertices.foreach_set('co', co.ravel()); o.data.update()
    B, A = riduci(R, T); SUP = {'Object_7': 'vinile:#46617a|foto=Leather018|passo=.22|r=.36|alta=1', 'Object_6': 'gomma:#232427|r=.56|alta=1', 'Object_5': 'abs:#c6c9c3|strisci=1.3|alta=1'}; [q.vesti(b, SUP[n]) for b, n in zip(B, T)]
    ob = c.unisci(B + telaio_barella(), 'barella'); c.sposta([ob, *A], (0, -.055, 0)); m = c.atlante(ob, 'barella', 2048, seme=41, alte=A, solo_alte='alta=1', qualita=(84, 88, 93))
    c.scrivi('barella', [ob], {'barella': m}, [c.solido(-.36, -.99, 0, .36, .99, .72)], 'metallo', 'testa verso -z, piedi verso +z; sponda sinistra alzata, destra abbassata; si puo\' girare e rovesciare')


def sedia_rotelle():
    c.pulisci(); T = {'Estrutura_Plastica_0': 1700, 'Estrutura_Metalico_0': 1800, 'Estrutura_Tecido_0': 1000, 'Roda Traseira R_Roda_0': 1900, 'Roda Traseira L_Roda_0': 1900, 'Eixo da Roda R_Metalico_0': 220, 'Eixo da Roda L_Metalico_0': 220, 'Roda Dianteira R_Metalico_0': 420, 'Roda Dianteira L_Metalico_0': 420, 'Roda Dianteira R_Roda_0': 420, 'Roda Dianteira L_Roda_0': 420}
    R = q.carica('cand2/sedia_rotelle_dutra.glb', solo=lambda n: n in T); q.metti(R.values(), 1.04, 180); V = dict(Tecido='luce=2.1|r=-.12|rm=.34|polvere=1.6|sporco=1', Plastica='luce=2.4|r=-.05|polvere=1.4|sporco=1', Metalico='luce=1.15|r=.02|ruggine=.4', Roda='luce=1.25|polvere=1.8|sporco=1.2')
    [q.originali(o, nomi=V) for o in R.values()]; B, A = riduci(R, T); ob = c.unisci(B, 'sedia_rotelle')
    def ritocca(S, v):
        # il metallo del modello e' nuvoloso come cemento: cromo quasi uniforme, poi la ruggine nei giunti e in basso
        cr = v['M'] > .5; P = superfici.Punti(P=S.P[cr], seme=3); v['C'][cr] = superfici.mischia(v['C'][cr], np.array([.66, .675, .69], np.float32) * (.94 + .12 * P.r(18, 3, 4))[:, None], .78); v['R'][cr] = .30 * v['R'][cr] + .70 * (.17 + .22 * P.r(30, 4, 5))
        v['C'][cr], v['R'][cr], v['M'][cr], v['H'][cr] = superfici.ruggine(P, v['C'][cr], v['R'][cr], v['M'][cr], v['H'][cr], .5, np.clip((1 - S.ao[cr]) * .9 + .4 * superfici.sale(S.P[cr][:, 2], .3, .03), 0, 1))
    m = c.atlante(ob, 'sedia_rotelle', 1024, seme=43, alte=A, ritocca=ritocca); c.scrivi('sedia_rotelle', [ob], {'sedia_rotelle': m}, [c.solido(-.30, -.30, 0, .30, .42, .52), c.solido(-.24, .22, .52, .24, .34, .90)], 'metallo', 'chi siede guarda +z', mobile=False)


def etichette():
    """Cartellini dei cassetti."""
    R = []
    for t in ('VIE AEREE', 'VIE AEREE 2', 'ACCESSO VENOSO', 'FARMACI', 'INFUSIONI', 'CIRCOLO', 'MEDICAZIONE', 'SONDE'):
        I = Image.new('RGBA', (300, 60), (0, 0, 0, 0)); d = ImageDraw.Draw(I); d.rounded_rectangle((1, 1, 298, 58), 5, fill=(222, 222, 214, 255), outline=(150, 150, 146, 255), width=2); q_ = next(k for k in range(44, 20, -1) if d.textlength(t, font=disegni.car(k, 'Bold')) < 276); d.text((150, 30), t, font=disegni.car(q_, 'Bold'), fill=(24, 27, 32, 255), anchor='mm'); R.append(rgba(I))
    return R


def taglienti():
    """Etichetta del contenitore per aghi: rischio biologico."""
    I = Image.new('RGBA', (240, 300), (232, 226, 204, 255)); d = ImageDraw.Draw(I); d.rectangle((3, 3, 236, 296), outline=(30, 30, 30, 255), width=4); cx, cy = 120, 104
    for k in range(3): a = math.radians(-90 + 120 * k); x, y = cx + 34 * math.cos(a), cy + 34 * math.sin(a); d.ellipse((x - 34, y - 34, x + 34, y + 34), outline=(24, 24, 24, 255), width=11); d.ellipse((x + 16 * math.cos(a) - 20, y + 16 * math.sin(a) - 20, x + 16 * math.cos(a) + 20, y + 16 * math.sin(a) + 20), fill=(232, 226, 204, 255))
    d.ellipse((cx - 11, cy - 11, cx + 11, cy + 11), fill=(24, 24, 24, 255)); d.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=(232, 226, 204, 255)); d.text((120, 206), 'RISCHIO BIOLOGICO', font=disegni.car(22, 'Bold'), fill=(24, 24, 24, 255), anchor='mm'); d.text((120, 236), 'AGHI E TAGLIENTI', font=disegni.car(22, 'Bold'), fill=(24, 24, 24, 255), anchor='mm'); d.text((120, 268), 'non riempire oltre la linea', font=disegni.car(16), fill=(40, 40, 40, 255), anchor='mm'); return rgba(I)


def carrello_medico():
    c.pulisci(); T = {'defaultMaterial': 2500, 'defaultMaterial.001': 6200}; R = q.carica('cand2/code_cart.glb', solo=lambda n: n in T); q.metti(R.values()); [o.data.transform(c.Matrix.Translation((-.036, 0, 0))) for o in R.values()]; [q.originali(o, 'polvere=1|sporco=1|aloni=1') for o in R.values()]; B, A = riduci(R, T); righe = (.998, .955, .911, .823, .736, .648, .562, .474, .388); ROSSO, GRIGIO = superfici.esa('#9a2f26'), superfici.esa('#c8c9c3')
    f, n = faccia(R['defaultMaterial'], lambda q_: q_.z > .60 and q_.z < .80 and q_.x > -.28 and q_.y < -.10, (0, -1, 0)); print('fronte dei cassetti', f, n); E = []
    for i, (z1, z0) in enumerate(zip(righe, righe[1:])): superfici.DISEGNI[f'cassetto{i}'] = (etichette()[i], 1, 1); E.append(attacca(c.targa(f'cassetto{i}', .150, .030, spesso=.0012, k=3.6, s=0), (.194, f.y - .0004, (z0 + z1) / 2), (0, -1, 0)))
    superfici.DISEGNI['taglienti'] = (taglienti(), 1, 1)
    for verso, w in (((-1, 0, 0), .115), ((0, -1, 0), .100)): p_, n_ = fuori(R.values(), faccia(R['defaultMaterial'], lambda q_: q_.x < -.30 and .50 < q_.z < .80, verso)[0], verso); E.append(attacca(c.targa('taglienti', w, w * 1.25, spesso=.0010, k=2.2, s=0), p_ + n_ * .0016, n_)); print('contenitore', p_, n_)
    ob = c.unisci(B + E, 'carrello_medico')
    def ritocca(S, v):
        C, P = v['C'], S.P; di = lambda t: np.array([t in x for x in S.nomi])[S.m]; due, tutto = di('lambert2'), di('tex:'); x = P[:, 0] + .036; lum = C.mean(1); sat = C.max(1) - C.min(1); vita = (.93 + .14 * S.r(7, 4, 91))[:, None]
        uno = tutto & ~due & (v['M'] < .5) & (sat < .18) & (lum > .25); C[uno] = GRIGIO * (lum[uno] / np.median(lum[uno]))[:, None] ** .8 * vita[uno]
        sc = due & (x < -.295); corpo = sc & ~(P[:, 2] > .815); C[sc] = superfici.esa('#c99c1d') * vita[sc]; C[sc & ~corpo] = superfici.esa('#8c2a20') * vita[sc & ~corpo]; v['R'][sc] = .30 + .12 * S.r(20, 3, 92)[sc]
        altri = due & ~sc; C[altri] = GRIGIO * vita[altri]; colo = altri & (P[:, 2] < .998) & (P[:, 2] > .388) & (P[:, 1] < -.10); C[colo] = ROSSO * vita[colo]
        w = superfici.spigolo(S, .0018, .52) * colo; C[:] = superfici.mischia(C, np.array([.62, .58, .54], np.float32), w * .7); som = np.clip((1 - S.ao) * 1.3, 0, .7) * due; C[:] = superfici.mischia(C, superfici.SPORCO, som * .55); v['C'] = C
    m = c.atlante(ob, 'carrello_medico', 1024, seme=47, alte=A, ritocca=ritocca); c.scrivi('carrello_medico', [ob], {'carrello_medico': m}, [c.solido(-.34, -.28, 0, .34, .28, 1.13)], 'metallo', 'carrello delle emergenze: cassetti verso +z, contenitore per aghi a sinistra; piano a 1,13 m')


def separe():
    c.pulisci(); T = {f'Object_{n}': t for n, t in ((4, 1150), (6, 700), (8, 480), (10, 1150), (12, 480), (14, 1150), (16, 620))}; R = q.carica('cand/lab_autopsia.glb', solo=lambda n: n in T); q.metti(R.values(), 1.04, -90); [q.originali(o, 'luce=1.12|sat=.8|n=1.2|' + ('sporco=.12|polvere=.3|r=.10' if n in ('Object_4', 'Object_10', 'Object_14') else 'sporco=.9|polvere=.8')) for n, o in R.items()]
    B, A = riduci(R, T); ob = c.unisci(B, 'separe'); m = c.atlante(ob, 'separe', 1024, seme=53, alte=A); m['doppio'] = True; lo, hi = q.limiti([ob]); c.scrivi('separe', [ob], {'separe': m}, [c.solido(-.76, -.10, 0, -.26, .14, 1.7), c.solido(-.26, -.10, 0, .28, .12, 1.7), c.solido(.28, -.26, 0, .76, .10, 1.7)], 'stoffa', 'paravento a tre ante su ruote')


FARMACI = (('MORFINA', 'cloridrato 10 mg/ml', (150, 40, 44)), ('ADRENALINA', '1 mg/ml  5 fiale', (196, 92, 30)), ('AMOXICILLINA', '1 g  12 compresse', (36, 92, 150)), ('PARACETAMOLO', '1000 mg', (60, 130, 74)), ('KETOPROFENE', '100 mg  6 fiale', (110, 58, 140)), ('CEFTRIAXONE', '1 g polvere', (24, 118, 132)), ('DIAZEPAM', '10 mg/2 ml', (170, 130, 26)), ('EPARINA', '5000 UI', (180, 52, 96)), ('FISIOLOGICA', '0,9%  10 ml', (70, 84, 98)), ('GARZE STERILI', '10 x 10 cm', (90, 140, 170)))


def scatole():
    """Un foglio solo con i fronti di dieci scatole di medicinali (nomi di principi attivi, nessuna marca)."""
    I = Image.new('RGB', (1000, 500), (226, 227, 222)); d = ImageDraw.Draw(I)
    for i, (n, t, col) in enumerate(FARMACI):
        x, y = (i % 5) * 200, (i // 5) * 250; d.rectangle((x, y, x + 199, y + 249), fill=(228, 229, 224)); d.rectangle((x, y + 150, x + 199, y + 249), fill=col); d.rectangle((x, y + 138, x + 199, y + 146), fill=tuple(min(255, k + 60) for k in col)); g = 30
        while d.textlength(n, font=disegni.car(g, 'Bold')) > 178: g -= 1
        d.text((x + 12, y + 26), n, font=disegni.car(g, 'Bold'), fill=(34, 38, 44)); d.text((x + 12, y + 68), t, font=disegni.car(17, 'SemiBold'), fill=(70, 74, 80)); d.text((x + 12, y + 96), 'uso ospedaliero', font=disegni.car(13), fill=(110, 112, 116)); disegni.barre(d, x + 104, y + 196, 78, 36, i + 3)
    return disegni.pronta(I)


def scatoletta(i):
    """Scatola di cartone da 7 x 10 x 4 cm: davanti e dietro l'etichetta `i`, sopra e fianchi del suo colore. Si appoggia a terra, centrata."""
    w, h, p_ = .070, .100, .040; o = c.scatola((w, p_, h), (0, 0, h / 2), 0, 1, 'img:farmaci|r=.55|graffi=.4', nome='scatoletta'); L = o.data.uv_layers.active or o.data.uv_layers[0]; u0, v0 = (i % 5) / 5, 1 - (i // 5 + 1) / 2; me = o.data; LA, AL = superfici.DISEGNI['farmaci'][1:]
    for f in me.polygons:
        for li in f.loop_indices:
            q_ = me.vertices[me.loops[li].vertex_index].co; s_ = -1 if f.normal.y > .5 else 1; a, b = (q_.x * s_ / w + .5, q_.z / h) if abs(f.normal.y) > .5 else ((q_.y / p_ + .5) * .45 + .03, q_.z / h * .9 + .05) if abs(f.normal.x) > .5 else (q_.x / w + .5, (q_.y / p_ + .5) * .28 + .62)
            L.data[li].uv = ((u0 + (.01 + a * .98) / 5) * LA, (v0 + (.01 + b * .98) / 2) * AL)
    return o


def flacone(r, h, mat, tappo):
    return [c.tornio([(r * .92, 0), (r, .003), (r, h * .66), (r * .82, h * .76), (r * .42, h * .82), (r * .42, h * .86)], lati=12, mat=mat, nome='flacone', k=1.6), c.tornio([(r * .52, h * .84), (r * .54, h * .86), (r * .54, h * .985), (r * .46, h), (0, h * 1.002)], lati=10, mat=tappo, nome='tappo', k=1.6)]


def contenuto(M, ripiani):
    """Medicinali sui ripiani [(z, x0, x1, y0, y1)], copie dei modelli `M` {nome: oggetto}: file di scatole con dei buchi, qualcuna caduta, flaconi."""
    P = []; rng = np.random.default_rng(17); D = lambda a, b: float(rng.uniform(a, b)); sca = [k for k in M if k.startswith('s')]; fla = [k for k in M if k.startswith('f')]
    def posa(k, pos, giro, sc=(1, 1, 1)): o = c.copia(M[k]); o.data.transform(c.matrice(pos, giro) @ c.Matrix.Diagonal((*sc, 1))); o['normali'] = 1; P.append(o)
    for z, x0, x1, y0, y1 in ripiani:
        x = x0 + .02
        while x < x1 - .05:
            t = rng.random(); k = sca[int(rng.integers(0, len(sca)))]; sx, sz, sy = D(.78, 1.25), D(.78, 1.22), D(.8, 1.3); w, h, p_ = .07 * sx, .10 * sz, .04 * sy; y = y0 + .04 + D(0, .06)
            if t < .10: x += D(.05, .13)
            elif t < .32: r = .027; posa(fla[int(rng.integers(0, len(fla)))], (x + r, y + D(0, .06), z), (0, 0, D(0, 360)), (1, 1, D(.85, 1.15))); x += .062
            elif t < .46: posa(k, (x + h, y + .02, z + p_ / 2), (0, -90, D(-14, 14)), (sx, sy, sz)) if x + h < x1 else None; x += h + .02
            else:
                for _ in range(int(rng.integers(1, 4))):
                    if x + w > x1 - .02: break
                    g = D(-7, 7); posa(k, (x + w / 2, y, z), (0, 0, g), (sx, sy, sz)); rng.random() < .55 and posa(k, (x + w / 2 + .004, y + p_ + .008, z), (0, 0, g * .5), (sx, sy, sz)); x += w + .006
    return P


def armadietto():
    c.pulisci(); superfici.DISEGNI['farmaci'] = (scatole(), 1.68, .96); VETRI = ('Object_42', 'Object_50'); R = q.carica('cand/studio_medico.glb', solo=lambda n: n.startswith('Object_') and 24 <= int(n.split('_')[1].split('.')[0]) <= 60)
    M = c.Matrix.Rotation(math.radians(-90), 4, 'Z') @ c.Matrix.Translation((.27, -.04, -.03)); [o.data.transform(M) for o in R.values()]
    for n, o in R.items(): lo, hi = q.limiti([o]); print(n, c.conta(o), lo.round(3), hi.round(3))
    T = {n: {'Object_26': 420, 'Object_32': 240, 'Object_38': 240, 'Object_40': 380, 'Object_44': 130, 'Object_46': 330, 'Object_48': 380, 'Object_52': 100, 'Object_54': 180, 'Object_56': 1500}.get(n, c.conta(o)) for n, o in R.items() if n not in VETRI}; [q.originali(R[n], 'luce=1.0|polvere=.8|sporco=.8') for n in T]; B, A = riduci(R, T); alt = {}
    for o in B:
        for f in o.data.polygons:
            if f.normal.z > .95 and abs(f.center.x) < .40 and abs(f.center.y) < .16: k = round(f.center.z, 1); alt.setdefault(k, []).append((f.area, f.center.z))
    ripiani = sorted((float(np.average([z for _, z in L], weights=[a for a, _ in L])) for L in alt.values() if sum(a for a, _ in L) > .1), reverse=True)[1:]; print('ripiani', np.round(ripiani, 4))  # il primo e' il tetto
    # modelli delle confezioni, lontani tra loro: si cuociono una volta e poi si copiano
    G = [[scatoletta(i)] for i in range(10)] + [flacone(.026, .115, 'lucida:#6b3d1c|r=.16', 'lucida:#d9dad4'), flacone(.024, .095, 'lucida:#c9d3d2|r=.2', 'lucida:#2f5f8f'), flacone(.028, .125, 'lucida:#e0e1db|r=.3', 'lucida:#a33a2e')]; nomi = [f's{i}' for i in range(10)] + ['f0', 'f1', 'f2']; corpo = c.unisci(B, 'corpo'); c.marca(corpo, 0); pr = []
    for i, g in enumerate(G): o = c.unisci(g, nomi[i]); c.marca(o, i + 1); c.sposta(o, (3 + i, 0, 0)); pr.append(o)
    ob = c.unisci([corpo] + pr, 'armadietto_medicinali'); ve = c.unisci([q.vesti(R[n], 'lucida:#ffffff', 'scatola') for n in VETRI], 'vetro'); ve['mat'] = 'vetro'; m = c.atlante(ob, 'armadietto_medicinali', 1024, seme=59, alte=A); S = c.separa(ob, {0: 'corpo', **{i + 1: n for i, n in enumerate(nomi)}}); Q = {n: c.sposta(S[n], (-3 - i, 0, 0)) for i, n in enumerate(nomi)}; K = contenuto(Q, [(z + .001, -.40, .40, -.15, .15) for z in ripiani]); print('confezioni', len(K), sum(c.conta(o) for o in K)); ob = c.unisci([S['corpo']] + K, 'armadietto_medicinali'); ob['normali'] = 1; ob['mat'] = 'armadietto_medicinali'
    g = np.stack(np.meshgrid(np.linspace(0, 1, 256), np.linspace(0, 1, 256)), -1).reshape(-1, 2); P3 = np.c_[g, np.zeros(len(g))].astype(np.float32); sp = superfici.rumore(P3, 4, 5, 3) * .7 + superfici.rumore(P3 * np.array([9, 1, 1], np.float32), 3, 4, 5) * .3; al = np.clip(.05 + .42 * superfici.sale(sp, .46, .86), .05, .5); esporta.texture(np.concatenate([np.repeat(np.array([[.60, .64, .62]], np.float32), len(g), 0), al[:, None]], 1).reshape(256, 256, 4), f'{c.ARREDI}/vetro_sporco_c.webp', 256, 86)
    c.scrivi('armadietto_medicinali', [ob, ve], {'armadietto_medicinali': m, 'vetro': dict(colore='vetro_sporco_c.webp', ruvido=.07, metallo=0., alfa='sfuma', doppio=True)}, [c.solido(-.50, -.21, 0, .50, .21, 1.74), c.solido(-.50, -.38, 0, -.02, -.21, .90), c.solido(-.50, -.65, .90, -.23, -.21, 1.74), c.solido(.42, -.70, 0, .54, -.21, 1.74)], 'metallo', 'vetrina dei medicinali rovistata: ante aperte verso +z, fino a 0,70 m dal centro (hanno i loro solidi)')


def etichetta_bombola():
    I = Image.new('RGBA', (360, 420), (0, 0, 0, 0)); d = ImageDraw.Draw(I); d.rounded_rectangle((2, 2, 357, 417), 10, fill=(226, 226, 218, 255)); d.rectangle((2, 60, 357, 128), fill=(40, 96, 62, 255)); d.text((180, 34), 'GAS MEDICINALE', font=disegni.car(28, 'SemiBold'), fill=(36, 42, 44, 255), anchor='mm'); d.text((180, 94), 'OSSIGENO', font=disegni.car(54, 'Bold'), fill=(238, 238, 230, 255), anchor='mm')
    d.polygon([(70, 150), (122, 202), (70, 254), (18, 202)], fill=(70, 130, 80, 255), outline=(30, 30, 30, 255)); d.polygon([(290, 150), (342, 202), (290, 254), (238, 202)], fill=(214, 176, 40, 255), outline=(30, 30, 30, 255)); d.text((70, 226), '2', font=disegni.car(24, 'Bold'), fill=(20, 20, 20, 255), anchor='mm'); d.text((290, 226), '5.1', font=disegni.car(22, 'Bold'), fill=(20, 20, 20, 255), anchor='mm')
    for x in (70, 290): d.ellipse((x - 13, 184, x + 13, 210), outline=(20, 20, 20, 255), width=4)
    for i, t in enumerate(('Compresso a 200 bar  14 l', 'Non fumare. Non ungere la valvola.', 'Aprire lentamente.', 'Tenere lontano dal calore.')): d.text((180, 282 + i * 26), t, font=disegni.car(20 if i else 24, 'SemiBold' if i == 0 else 'Regular'), fill=(36, 42, 44, 255), anchor='mm')
    d.text((180, 394), 'LOTTO 22B-0417   SCAD. 04/29', font=disegni.car(17), fill=(60, 64, 66, 255), anchor='mm'); return rgba(I)


def bombola():
    c.pulisci(); R = q.carica('cand2/ossigeno_troian.glb'); n = [k for k in R if 'Glass' not in k][0]; c.bpy.data.objects.remove(R.pop([k for k in R if 'Glass' in k][0])); q.metti(R.values(), .96); [q.originali(o, 'polvere=1|sporco=1|graffi=.8|luce=1.1|n=1') for o in R.values()]; B, A = riduci(R, {n: 5200}); ob = c.unisci(B, 'bombola_ossigeno'); lo, hi = q.limiti([ob]); print('misure', lo, hi); lab = etichetta_bombola()
    # asse della bombola: centro dei punti piu' alti del corpo
    P = np.array([v.co for v in ob.data.vertices]); s = (P[:, 2] > .55) & (P[:, 2] < 1.1); cx, cy = [(np.percentile(P[s, i], 2) + np.percentile(P[s, i], 98)) / 2 for i in (0, 1)]; r = np.hypot(P[s, 0] - cx, P[s, 1] - cy); R0 = float(np.median(r)); print('asse', cx, cy, 'raggio', R0)
    def ritocca(S, v):
        C, P = v['C'], S.P; d = np.hypot(P[:, 0] - cx, P[:, 1] - cy); blu = (C[:, 2] > C[:, 0] * 1.35) & (C[:, 2] > .08); chiaro = (v['M'] < .5) & (np.abs(d - R0) < .012) & (P[:, 2] > .22) & (np.abs(S.N[:, 2]) < .5); liscio = (np.abs(d - R0) < .005) & (np.abs(S.N[:, 2]) < .3) & (P[:, 2] > .2); corpo = (blu | chiaro | liscio) & (d < R0 + .014); lum = np.clip(C.mean(1) / max(1e-3, np.median(C[blu].mean(1))), .55, 1.35)[:, None]; lum = np.where(blu[:, None], lum, 1)
        k = (.9 + .2 * S.r(5, 4, 71))[:, None]; zs = np.percentile(P[corpo, 2], 99.5) - .30; sopra = corpo & (P[:, 2] > zs); C[corpo] = (superfici.esa('#2c6a49') * lum * k)[corpo]; C[sopra] = (superfici.esa('#d4d5cd') * np.clip(lum, .8, 1.1) * k)[sopra]; w = superfici.sale(S.r(38, 5, 72), .70, .80) * corpo * (.3 + .7 * superfici.sale(S.r(3, 2, 73), .45, .7)); C[:] = superfici.mischia(C, np.array([.42, .40, .38], np.float32), w); v['R'][corpo] = np.clip(.36 + .16 * S.r(12, 3, 74) + .25 * w, 0, 1)[corpo]; v['M'][corpo] = (.5 * w)[corpo]
        superfici.proietta(S, v, corpo & (S.N[:, 1] < -.25), lab, (cx - .075, 0, .72), (1, 0, 0), (0, 0, 1), .150, .175, .42); print('ogiva da', zs)
    m = c.atlante(ob, 'bombola_ossigeno', 1024, seme=61, alte=A, ritocca=ritocca); c.scrivi('bombola_ossigeno', [ob], {'bombola_ossigeno': m}, [c.solido(-.20, -.18, 0, .20, .20, 1.60)], 'metallo', 'bombola su carrello, etichetta verso +z')


def quadrante(k):
    """Manometro: quadrante bianco con la tacca verde e la lancetta su `k` (0..1)."""
    I, d = disegni.aperta(220, 220, (226, 227, 222)); d.ellipse((4, 4, 216, 216), outline=(60, 62, 64), width=7); d.arc((22, 22, 198, 198), 205, 290, fill=(58, 128, 74), width=13); d.arc((22, 22, 198, 198), 290, 405, fill=(176, 52, 40), width=13); g = lambda t: math.radians(135 + 270 * t); q_ = lambda r, t: (110 + r * math.cos(g(t)), 110 + r * math.sin(g(t)))
    for i in range(19): d.line((*q_(88 if i % 3 else 80, i / 18), *q_(100, i / 18)), fill=(26, 28, 30), width=3 if i % 3 else 5)
    d.line((*q_(-22, k), *q_(76, k)), fill=(20, 20, 22), width=7); d.ellipse((98, 98, 122, 122), fill=(20, 20, 22)); return disegni.pronta(I)


def ventilatore():
    """Pannello del ventilatore automatico, acceso."""
    I, d = disegni.aperta(520, 520, (5, 12, 16)); f = disegni.car; V, A, B = (110, 214, 190), (232, 180, 76), (200, 214, 220); d.rectangle((0, 0, 519, 56), fill=(20, 52, 62)); d.text((18, 28), 'VENTILATORE', font=f(32, 'Bold'), fill=B, anchor='lm'); d.text((502, 28), 'VOLUME', font=f(26, 'SemiBold'), fill=A, anchor='rm')
    onda = lambda t: 0 if t > .46 else (1 - math.exp(-t * 16)) if t < .34 else math.exp(-(t - .34) * 40); d.line([(18 + x, 226 - 130 * onda((x / 160) % 1)) for x in range(484)], fill=V, width=5, joint='curve'); d.line((18, 240, 502, 240), fill=(40, 70, 78), width=2)
    for i, (t, v, u) in enumerate((('VT', '480', 'ml'), ('FR', '12', '/min'), ('PEEP', '5', 'cmH2O'), ('O2', '60', '%'))): x, y = 18 + (i % 2) * 250, 262 + (i // 2) * 126; d.text((x, y), t, font=f(27, 'SemiBold'), fill=(118, 146, 156)); d.text((x, y + 32), v, font=f(76, 'SemiBold'), fill=V if i != 2 else A); d.text((x + d.textlength(v, font=f(76, 'SemiBold')) + 10, y + 80), u, font=f(25), fill=(118, 146, 156))
    return disegni.pronta(I)


def anestesia():
    c.pulisci(); R = q.carica('cand2/anestesia_sf.glb', via=lambda n: n in ('Object_57', 'Icosphere')); q.metti(R.values(), .01, 0, centro=False); TIPO = lambda o: o.data.materials[0].name.split('.')[0].replace('anesthesia_machine_', ''); tipi = {n: TIPO(o) for n, o in R.items()}
    CORPO, GRANI = '#cfd1ca', '#aeb7b4'; BASE = {'body': f'vernice:{CORPO}|ruggine=.05|spigoli=.3|sporco=.6', 'buttons_knobs': 'lucida:#2a2c30|r=.34', 'metal': 'acciaio', 'screens_and_dials': 'lucida:#1a1d20|r=.2', 'bag_and_tube_pump': 'gomma:#2c4a43|r=.42', 'tanks': 'vernice:#d6d7d0|ruggine=.4', 'air_tubes': 'lucida:#9db2ba|r=.24', 'tubes': 'gomma:#3a3d40|r=.5', 'capsules': f'lucida:{GRANI}|r=.14'}
    COL = {'Knob_Air_Yellow': 'lucida:#b9992b|r=.34', 'Knob_Nitrous': 'lucida:#2f5a8c|r=.34', 'Knob_Oxygen': 'lucida:#d9dad3|r=.34', 'Isoflurane_Vaporizer_anesthesia_machine_body': 'vernice:#7a4c93', 'Sevoflorane_Vaporizer_anesthesia_machine_body': 'vernice:#c9a62f', 'Monitor_': 'lucida:#0c0f12|r=.18'}
    for o in R.values():  # i tubi dietro la macchina finiscono poco dopo la base
        if q.limiti([o])[1][1] > .8: bm = c.bmesh.new(); bm.from_mesh(o.data); c.bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, .70, 0), plane_no=(0, 1, 0), clear_outer=True); bm.to_mesh(o.data); bm.free()
    prima = q.limiti(R.values())[0]; q.metti(R.values()); D = np.array(q.limiti(R.values())[0] - prima, np.float32); PESO = {'body': .040, 'tubes': .10, 'tanks': .12, 'bag_and_tube_pump': .10, 'air_tubes': .14, 'capsules': .10}; T = {}
    for n, o in R.items(): k = c.conta(o); T[n] = max(16, int(k * (.10 if n.endswith('0.001') and tipi[n] == 'body' else PESO.get(tipi[n], .05)))) if k > 200 else k
    print('da', sum(c.conta(o) for o in R.values()), 'a', sum(T.values())); mo = next(n for n in R if n.startswith('Monitor_')); lo, hi = q.limiti([R[mo]]); print('schermo', lo, hi, 'spostato', D); B, A, E = [], [], []
    # pannello del ventilatore e sei manometri: targhe sottili davanti a quelli lisci del modello
    superfici.DISEGNI['ventilatore'] = (ventilatore(), 1, 1); E.append(c.targa('ventilatore', .160, .160, tuple(D + np.array([.2375, -.0845, 1.815])), (90, 0, 0), k=3, spesso=.002, s=0)); di = next(o for n, o in R.items() if n.startswith('Anesthesia_Machine') and tipi[n] == 'screens_and_dials'); V = np.array([v.co for v in di.data.vertices]); xs = np.sort(V[:, 0]); y = float(np.median(V[:, 1])) - .0014
    for i, x in enumerate(np.split(xs, np.flatnonzero(np.diff(xs) > .008) + 1)): superfici.DISEGNI[f'manometro{i}'] = (quadrante((.42, .38, .50, .10, .46, .62)[i % 6]), 1, 1); E.append(c.targa(f'manometro{i}', .042, .042, ((x[0] + x[-1]) / 2, y, float(V[:, 2].min() + V[:, 2].max()) / 2), (90, 0, 0), k=4, spesso=.0012, r=.0208, s=0))
    for n, o in R.items(): q.pulito(o); A.append(c.copia(o, nome=n + '_alta')); q.snellisci(o, int(T[n]), piani=1.5, salda=2e-4); q.vesti(o, next((v for k, v in COL.items() if n.startswith(k)), BASE[tipi[n]]), angolo=55); B.append(o)
    ob = c.unisci(B + E, 'apparecchio_anestesia'); w = min(hi[0] - lo[0], (hi[2] - lo[2]) * 4 / 3) * .93; h = w * 3 / 4; x, z, y = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, lo[1] - .0015
    me = c.bpy.data.meshes.new('s'); me.from_pydata([(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); me.update(); sc = c._oggetto('schermo', me, 'x'); sc['mat'] = 'schermo_anestesia'

    def ritocca(S, v):
        C, P, N = v['C'], S.P - D, S.N; di = lambda t: np.array([t in n for n in S.nomi])[S.m]; esa = superfici.esa; X, Y, Z = P.T; corpo = di(CORPO)
        def tinge(m, col, r=None):
            C[m] = np.clip(C[m] / esa(CORPO) * esa(col), 0, 1)
            if r: v['R'][m] = v['R'][m] - .40 + r
        tinge(corpo & (Z > .214) & (Z < .335), '#7f8c94'); tinge(corpo & (Z > .335) & (Z < 1.03) & (X > -.172) & (X < .415) & (Y < -.204), '#93abb8'); tinge(corpo & (N[:, 2] > .7) & (Z > 1.035) & (Z < 1.075), '#868e92', .30); tinge(corpo & (Z > 1.075) & (Z < 1.705) & (N[:, 1] < -.5) & (Y > -.05) & (X > -.178), '#a3adb1'); tinge(corpo & (X < -.20) & (Z > 1.5), '#4b5358'); tinge(corpo & (X > -.286) & (X < -.124) & (Y < -.455) & (Z > .295) & (Z < .36), '#33383c')
        for i in range(4):  # ruote: battistrada di gomma nera, coprimozzo grigio
            m = corpo & (Z <= .214) & ((X > 0) == (i % 2 == 1)) & ((Y > -.03) == (i > 1))
            if not m.any(): continue
            Q, W = P[m], N[m][:, :2]; a = np.linalg.eigh(W.T @ W)[1][:, 1]; t = Q[:, 0] * -a[1] + Q[:, 1] * a[0]; t0 = (t.min() + t.max()) / 2; r = np.hypot(t - t0, Q[:, 2] - Q[:, 2].max() / 2); g = np.flatnonzero(m); g1, g2 = g[r > .066], g[r <= .066]; C[g1] = np.clip(C[g1] / esa(CORPO) * esa('#26282a'), 0, 1); v['R'][g1] = .72; C[g2] = np.clip(C[g2] / esa(CORPO) * esa('#8b9397'), 0, 1)
        m = corpo & (X > -.405) & (X < -.175) & (Y > -.095) & (Y < .135) & (Z > 1.045) & (Z < 1.30) & (np.hypot(X + .29, Y - .02) > .088); f = np.abs(((Z - 1.05) / .021) % 1 - .5) * 2  # mantice nero a soffietto, dietro la campana trasparente
        C[m] = superfici.mischia(np.repeat(esa('#0f1112')[None], m.sum(), 0), esa('#4a5054'), f[m] ** 1.5 * (.6 + .6 * S.r(9, 3, 81)[m])); v['R'][m] = .16 + .1 * S.r(14, 3, 82)[m]; v['H'][m] = .0016 * f[m]
        m = di(GRANI); k = superfici.sale(Z, .80, .74); C[m] = superfici.mischia(np.repeat(esa('#d6d1c8')[None], m.sum(), 0), esa('#8a7aa2'), k[m] * .8) * (.55 + .75 * S.r(210, 2, 83)[m])[:, None]  # calce sodata: granuli bianchi, viola dove e' esausta
        t = di('#d6d7d0'); L = S.P[:, 0]; az = t & (L > (L[t].min() + L[t].max()) / 2); C[az] = C[az] / esa('#d6d7d0') * esa('#2f5a8c')
        v['E'] = np.zeros_like(C); m = di('img:ventilatore'); v['E'][m] = C[m]; C[m] *= .12; v['R'][m] = .14
    m = c.atlante(ob, 'apparecchio_anestesia', 1024, seme=67, alte=A, ritocca=ritocca); m['emissivo'] = [1.1, 1.1, 1.1]; c.scrivi('apparecchio_anestesia', [ob, sc], {'apparecchio_anestesia': m, 'schermo_anestesia': dict(tinta=[.02, .02, .025], ruvido=.16, emissiva='monitor_schermo_e.webp', emissivo=[1.6, 1.6, 1.6])}, [c.solido(-.38, -.55, 0, .62, .50, 1.55)], 'metallo', 'monitor acceso in alto a sinistra (stessa immagine di monitor_parametri), pannello del ventilatore acceso')


FAI = dict(barella=barella, sedia_rotelle=sedia_rotelle, carrello_medico=carrello_medico, separe=separe, armadietto=armadietto, bombola=bombola, anestesia=anestesia)
if __name__ == '__main__':
    import traceback
    for n in sys.argv[1:] or FAI:
        try: FAI[n](); print('fatto', n, flush=True)
        except Exception: traceback.print_exc()
