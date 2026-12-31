"""Monitor dei parametri vitali su carrello: cassa in ABS, manopola, tasti, cavi del paziente, bracciale nel cestello. Schermo acceso (materiale «schermo»)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
import comune as c, pezzi as p, superfici, disegni, esporta

CHIARO, SCURO, CROMO = 'abs:#cdcfc8', 'abs:#40474c|giallo=0|r=.40', 'cromo|ruggine=.25'


def tasti():
    I, d = disegni.aperta(150, 600, (64, 71, 76)); nomi = ('ALLARMI\\nSILENZIO', 'FERMA\\nTRACCIA', 'PNI\\nAVVIO', 'STAMPA', 'MENU')
    for i, t in enumerate(nomi): y = 14 + i * 100; d.rounded_rectangle((12, y, 138, y + 84), 14, fill=(168, 60, 50) if i == 0 else (176, 182, 180)); d.multiline_text((75, y + 42), t.replace('\\n', '\n'), font=disegni.car(20, 'SemiBold'), fill=(250, 240, 236) if i == 0 else (44, 50, 56), anchor='mm', align='center')
    return disegni.pronta(I)


def prese():
    I, d = disegni.aperta(180, 560, (150, 154, 150))
    for i, (t, col) in enumerate((('ECG', (52, 110, 66)), ('SpO2', (44, 96, 150)), ('PNI', (60, 60, 62)), ('TEMP', (150, 116, 40)))): y = 24 + i * 134; d.rounded_rectangle((14, y, 166, y + 118), 16, outline=(90, 94, 92), width=3); d.text((90, y + 18), t, font=disegni.car(22, 'Bold'), fill=(50, 54, 56), anchor='mm'); d.ellipse((52, y + 34, 128, y + 110), fill=col)
    return disegni.pronta(I)


superfici.DISEGNI.update(tasti_mon=(tasti(), 1, 1), prese_mon=(prese(), 1, 1), marca_mon=(disegni.pronta((lambda q: (q[1].text((160, 24), 'MONITOR PARAMETRI', font=disegni.car(25, 'SemiBold'), fill=(150, 160, 166), anchor='mm'), q[0])[1])(disegni.aperta(320, 48, (58, 65, 70)))), 1, 1))


def cassa():
    """Il monitor vero e proprio, centrato in x, base della cassa a z = 0, davanti verso -Y."""
    P, w, h, d = [], .335, .285, .150
    sez = [[(x * sx, y, z0 + z * sz) for x, z in c.rettangolo(w, h, r, 4)] for y, sx, sz, z0, r in ((-.062, .955, .955, h / 2, .020), (-.066, .975, .975, h / 2, .022), (-.058, 1.0, 1.0, h / 2, .024), (-.020, 1.0, 1.0, h / 2, .024), (-.016, .992, .990, h / 2, .024), (-.012, 1.0, 1.0, h / 2, .024), (.030, .985, .975, h / 2, .026), (.075, .86, .80, h / 2 - .005, .030), (.085, .82, .75, h / 2 - .005, .034), (.088, .78, .70, h / 2 - .005, .036))]
    P.append(c.loft(sez, CHIARO, nome='cassa')); q = c.lastra(c.rettangolo(.312, .262, .016, 4), .008, (0, -.0655, h / 2), (90, 0, 0), .003, 2, SCURO, 'mascherina', fori=[c.rettangolo(.214, .162, .004, 2, (-.036, .028))]); P.append(q)
    P.append(c.targa('tasti_mon', .034, .162, (.108, -.0700, h / 2 + .028), (90, 0, 0), k=2.2)); P.append(c.targa('marca_mon', .110, .0165, (-.088, -.0698, h / 2 - .068), (90, 0, 0), k=2.0))
    P.append(c.tornio([(.0225, 0), (.0225, .004), (.0195, .005), (.0190, .019), (.0165, .022), (0, .0225)], (.108, -.0690, h / 2 - .082), (90, 0, 0), 20, 'abs:#2e3438|giallo=0|r=.36', 'manopola')); P += [c.scatola((.024, .004, .009), (-.018 + i * .030, -.0705, h / 2 - .096), .0015, 1, m, nome='spia') for i, m in enumerate(('lucida:#c8b23c|r=.25', 'lucida:#4aa35a|r=.25', 'lucida:#8f9698|r=.3'))]
    # luce d'allarme in cima, maniglia
    P.append(c.lastra(c.rettangolo(.090, .016, .006, 3), .034, (-.105, -.036, h + .002), (0, 0, 0), .003, 2, 'lucida:#a93a2c|r=.16', 'allarme')); P.append(c.tubo([(-.055, .010, h - .012), (-.055, .010, h + .036), (.125, .010, h + .036), (.125, .010, h - .012)], .0085, 9, .018, 4, SCURO, nome='maniglia', schiaccia=.75))
    P.append(c.targa('prese_mon', .052, .162, (.1665, .000, h / 2 + .010), (90, 0, 90), k=1.6, spesso=.004)); zz = [h / 2 + .010 + .162 / 2 - .162 * (24 + i * 134 + 72) / 560 for i in range(4)]
    for z, m in zip(zz, ('lucida:#3b7a4c|r=.3', 'lucida:#33699f|r=.3', 'lucida:#3a3d40|r=.3', 'lucida:#a37d2e|r=.3')): P.append(c.tornio([(.0085, 0), (.0095, .002), (.0095, .012), (.0070, .018), (.0050, .030), (0, .031)], (.1685, .000, z), (0, 90, 0), 10, m, 'spina'))
    for i in range(7): P.append(c.scatola((.150, .003, .0035), (0, .0872, .085 + i * .013), .001, 1, 'abs:#2b2f32|giallo=0|polvere=2', nome='griglia'))
    return P, zz


def principale():
    c.pulisci(); P = []; L = .290
    P.append(c.tornio([(.026, .064), (.058, .066), (.064, .076), (.062, .096), (.040, .118), (.022, .126)], lati=20, mat='abs:#c2c5bf', nome='mozzo'))
    for i in range(5):
        a = 90 + 72 * i; q = c.scatola((L - .03, .040, .026), ((L + .03) / 2, 0, 0), .007, 2, 'abs:#c2c5bf', nome='razza', taper=lambda v: (v.x, v.y * (1 - .30 * (v.x / (L - .03) + .5)), v.z * (1 - .25 * (v.x / (L - .03) + .5)))); c.sposta(q, (0, 0, .086), (0, 3.5, 0)); c.sposta(q, rot=(0, 0, a)); P.append(q); u = (L * .97 * math.cos(math.radians(a)), L * .97 * math.sin(math.radians(a)), 0); P.append(c.sposta(p.ruota_doppia(.028, gambo=.016, lati=13, giro=[35, 120, 200, 260, 330][i], freno=i in (1, 4)), u))
    P.append(c.tubo([(0, 0, .11), (0, 0, 1.02)], .0190, 16, mat='vernice:#c9ccc8|r=.32', nome='colonna')); P.append(c.tornio([(.019, .118), (.026, .119), (.026, .140), (.019, .150)], lati=16, mat=CHIARO, nome='collare'))
    # cestello in filo
    z0, z1, bx, by = .62, .76, .135, .085; filo = 'cromo|ruggine=.5'
    for z, k in ((z0, .90), (z0 + .07, .95), (z1, 1.0)): P.append(c.tubo([(x * k, y * k - .10, z) for x, y in ((-bx, -by), (bx, -by), (bx, by), (-bx, by))], .0028 if z < z1 else .0040, 6, .022, 3, filo, True, nome='cerchio', pezzo=1.2))
    for i in range(7): x = (-1 + i / 3) * bx * .82; P.append(c.tubo([(x, -by - .10, z1), (x * .92, -by * .90 - .10, z0), (x * .92, by * .90 - .10, z0), (x, by - .10, z1)], .0020, 5, .010, 2, filo, nome='filo', pezzo=1.2))
    for i in (-1, 0, 1): y = i * by * .62 - .10; P.append(c.tubo([(-bx, y, z1), (-bx * .92, y, z0), (bx * .92, y, z0), (bx, y, z1)], .0020, 5, .010, 2, filo, nome='filo', pezzo=1.2))
    P.append(c.scatola((.050, .036, .050), (0, -.012, z1 - .01), .006, 2, SCURO, nome='morsetto'))
    # bracciale della pressione arrotolato e tubo
    spir = [((.030 + .0052 * a / 3.14) * math.cos(a), (.026 + .0045 * a / 3.14) * math.sin(a)) for a in np.linspace(0, 6.28 * 2.35, 34)]; V = [(x - .035, y - .10, z) for z in (z0 + .006, z0 + .132) for x, y in spir]; n = len(spir); F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]; me = c.bpy.data.meshes.new('b'); me.from_pydata(V, [], F); u = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(spir), axis=0).T))]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([(u[k % n], .126 * (k // n)) for f in F for k in f], np.float32).ravel()); me.update(); o = c._oggetto('bracciale', me, 'tela:#2c3f5c|foto=Fabric060|passo=.06|r=.85'); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .0045; m.offset = 0; me = c.bpy.data.meshes.new_from_object(o.evaluated_get(c.bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; P.append(o)
    ZM = 1.045; Q, zz = cassa(); pen = c.matrice((0, -.045, ZM), (-9, 0, 0)); [q.data.transform(pen) for q in Q]; P += Q; P.append(c.scatola((.150, .130, .016), (0, -.035, ZM - .012), .005, 2, SCURO, (-9, 0, 0), 'piatto')); P.append(c.tornio([(.020, 0), (.032, .002), (.036, .016), (.030, .030)], (0, 0, .995), lati=16, mat=SCURO, nome='snodo'))
    for x in (-.02, .02): P.append(p.manopola((x * 2.6, -.01, 1.005), (0, 90 * np.sign(x), 0), .012, .014, 'lucida:#26282b|r=.34', 7))
    W = lambda x, y, z: tuple(pen @ c.Vector((x, y, z))); xs = .200
    P.append(p.cavo([W(xs, 0, zz[2]), (.235, -.045, 1.10), (.245, -.06, .95), (.20, -.09, .80), (.12, -.12, .765), (.03, -.10, .75), (-.005, -.092, .70)], .0050, 'gomma:#3b3e41|r=.5', 7, 4)); P.append(p.cavo([W(xs, 0, zz[1]), (.225, -.05, 1.13), (.222, -.08, .92), (.18, -.15, .62), (.12, -.20, .50), (.075, -.17, .60), (.06, -.13, .76), (.055, -.11, .70)], .0023, 'gomma:#8d999c|r=.45', 6, 4)); P.append(c.scatola((.018, .052, .020), (.052, -.112, .668), .007, 2, 'lucida:#33699f|r=.35', (70, 0, 12), 'dito')); P.append(p.cavo([W(xs, 0, zz[0]), (.232, -.03, 1.18), (.236, -.05, .99), (.21, -.06, .86), (.17, -.05, .84), (.150, -.05, .93), (.10, -.03, .985), (.035, .005, .93), (-.03, .03, .86), (.0, .035, .80), (.035, .03, .90)], .0030, 'gomma:#6d7a70|r=.45', 6, 4))
    P.append(p.cavo([(.0, .040, ZM + .07), (.02, .075, ZM - .02), (.012, .055, .90), (.015, .030, .55), (.012, .028, .22), (.05, .06, .10), (.14, .16, .012), (.22, .20, .006)], .0036, 'gomma:#26282a|r=.5', 6, 4))
    ob = c.unisci(P, 'monitor_parametri'); m = c.atlante(ob, 'monitor_parametri', 1024, seme=23)
    s = c.unisci([c.scatola((.216, .002, .164), (-.036, -.0645, .285 / 2 + .028), 0, 1, 'x', nome='schermo')], 'schermo'); me = s.data; bm = c.bmesh.new(); bm.from_mesh(me); c.bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > -.5], context='FACES'); bm.to_mesh(me); bm.free()
    for f in me.polygons:
        for i in f.loop_indices: q = me.vertices[me.loops[i].vertex_index].co; me.uv_layers['UVMap'].data[i].uv = ((q.x + .036 + .108) / .216, (q.z - .285 / 2 - .028 + .082) / .164)
    me.transform(pen); s['mat'] = 'schermo'; [esporta.texture(cv2.resize(disegni.monitor(piatto), (512, 512), interpolation=cv2.INTER_AREA), f'{c.ARREDI}/{n}.webp', 512, 90) for piatto, n in ((False, 'monitor_schermo_e'), (True, 'monitor_schermo_piatto_e'))]
    c.scrivi('monitor_parametri', [ob, s], {'monitor_parametri': m, 'schermo': dict(tinta=[.012, .013, .015], ruvido=.16, emissiva='monitor_schermo_e.webp', emissivo=[1.6, 1.6, 1.6])}, [c.solido(-.20, -.15, 0, .20, .10, 1.36)], 'plastica', 'schermo: materiale «schermo», UV 0..1; per la linea piatta c\'e\' monitor_schermo_piatto_e.webp', punti=dict(schermo=[round(x, 3) for x in ((lambda v: (v.x, v.z, -v.y))(pen @ c.Vector((-.036, -.066, .17))))]))


if __name__ == '__main__': principale()
