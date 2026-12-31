"""Tomografo (TAC): anello con la carenatura e il foro, lettino scorrevole, comandi e display acceso."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, superfici, disegni, stoffa as s, esporta
from PIL import ImageFilter

BIANCO, GRIGIO, SCURO, INOX = 'abs:#cdd0ca|polvere=.8', 'abs:#a9b4b8|giallo=0|polvere=.8', 'abs:#33383c|giallo=0|r=.45', 'acciaio:#c6c8c9|r=.27'
ZC, INDIETRO = 1.02, 1.18  # altezza dell'asse del foro; l'anello sta a y = INDIETRO, il lettino davanti


def comandi():
    I, d = disegni.aperta(300, 560, (52, 58, 63)); f = disegni.car; B = (224, 228, 230); d.rounded_rectangle((14, 14, 286, 128), 12, fill=(8, 12, 14)); d.text((150, 46), 'TAVOLO', font=f(22, 'SemiBold'), fill=(96, 200, 130), anchor='mm'); d.text((150, 90), '742.0', font=f(46, 'Bold'), fill=(110, 230, 150), anchor='mm')
    for i, (t, col) in enumerate((('SU', (178, 184, 186)), ('GIÙ', (178, 184, 186)), ('DENTRO', (150, 176, 190)), ('FUORI', (150, 176, 190)), ('LASER', (196, 158, 60)), ('ZERO', (178, 184, 186)))): x, y = 24 + (i % 2) * 132, 154 + (i // 2) * 92; d.rounded_rectangle((x, y, x + 120, y + 78), 12, fill=col); d.text((x + 60, y + 39), t, font=f(24, 'Bold'), fill=(30, 34, 38), anchor='mm')
    d.rounded_rectangle((24, 436, 276, 540), 14, fill=(196, 154, 32)); d.text((150, 488), 'STOP TAVOLO', font=f(30, 'Bold'), fill=(28, 26, 20), anchor='mm'); return disegni.pronta(I)


def display():
    """Display sopra il foro (acceso)."""
    I, d = disegni.aperta(1024, 256, (3, 6, 9)); f = disegni.car; V, A, B = (96, 226, 140), (240, 186, 72), (206, 218, 226)
    for i, (t, v, u) in enumerate((('POSIZIONE', '742.0', 'mm'), ('INCLINAZIONE', '0.0', '°'), ('TENSIONE', '120', 'kV'), ('CORRENTE', '240', 'mA'))): x = (34, 330, 566, 790)[i]; d.text((x, 26), t, font=f(25, 'SemiBold'), fill=(120, 150, 166)); d.text((x, 58), v, font=f(70, 'SemiBold'), fill=V); d.text((x + d.textlength(v, font=f(70, 'SemiBold')) + 8, 100), u, font=f(28), fill=V)
    d.line((24, 158, 1000, 158), fill=(44, 62, 74), width=3); d.text((34, 180), 'ESAME IN CORSO: NON ENTRARE', font=f(42, 'Bold'), fill=A); d.text((990, 186), '03:12', font=f(38, 'SemiBold'), fill=B, anchor='ra'); A_ = disegni.pronta(I); return np.clip(A_ + .35 * disegni.pronta(I.filter(ImageFilter.GaussianBlur(7))), 0, 1)


def pericolo():
    I, d = disegni.aperta(420, 180, (206, 166, 30)); cx, cy = 88, 90; K = (28, 26, 20); d.rectangle((6, 6, 413, 173), outline=K, width=5); d.ellipse((cx - 12, cy - 12, cx + 12, cy + 12), fill=K); [d.pieslice((cx - 58, cy - 58, cx + 58, cy + 58), a - 30, a + 30, fill=K) for a in (-90, 30, 150)]; d.ellipse((cx - 20, cy - 20, cx + 20, cy + 20), outline=(206, 166, 30), width=8); d.multiline_text((168, 90), 'ATTENZIONE\nRAGGI X', font=disegni.car(38, 'Bold'), fill=K, anchor='lm'); return disegni.pronta(I)


def scritta():
    I, d = disegni.aperta(900, 110, (205, 208, 202)); d.text((450, 55), 'TOMOGRAFO  16 STRATI', font=disegni.car(58, 'SemiBold'), fill=(112, 124, 132), anchor='mm'); return disegni.pronta(I)


def anello():
    """Carenatura dell'anello: contorni chiusi attorno all'asse del foro, dal foro alla faccia davanti, ai fianchi e dietro."""
    q = c.rettangolo(2.04, 1.80, [.16, .46, .46, .16], 7, (0, .99)); fuori = []
    for a, b in zip(q, q[1:] + q[:1]): n = max(1, round(math.dist(a, b) / .15)); fuori += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n - ZC) for i in range(n)]
    O = np.array(fuori); R = np.hypot(*O.T); U = O / R[:, None]; cer = lambda r: U * r; den = lambda e: U * (R - e)[:, None]
    meta = [(.352, .0), (.352, -.165), (.360, -.205), (.382, -.270), (.420, -.335), (.470, -.384), (.525, -.410)]; S = [(cer(r), y) for r, y in meta]; S += [(cer(.535) * (1 - t) + den(.075) * t, y) for t, y in ((.12, -.418), (.45, -.428), (.80, -.424))]; S += [(den(.075), -.414), (den(.030), -.392), (den(.007), -.355), (den(0), -.305)]
    S = S + [(P, -y) for P, y in reversed(S)]; return c.loft([[(x, y, z + ZC) for x, z in P] for P, y in S], BIANCO, (False, False), 'anello')


def guscio(w, freccia, sp, sez, z, mat, nome, n=8):
    """Lastra curva concava verso l'alto, larga `w`; `sez` = [(y, scala)]."""
    a = [(-w / 2 + w * i / n, freccia * (2 * i / n - 1) ** 2) for i in range(n + 1)]; con = a + [(x, h - sp) for x, h in reversed(a)]; return c.loft([[(x * k, y, z + (h - freccia / 2) * k + freccia / 2) for x, h in con] for y, k in sez], mat, nome=nome)


def lettino():
    """Lettino scorrevole, con l'anello centrato in y = 0 (davanti = -Y)."""
    P = []; F = lambda w, l, y, r=.05: c.rettangolo(w, l, r, 4, (0, y)); giri = lambda q: [[(x, y, z) for x, y in con] for z, con in q]; Y = -1.62
    P.append(c.loft(giri([(0, F(.60, 2.02, Y)), (.045, F(.60, 2.02, Y)), (.052, F(.585, 2.005, Y))]), SCURO, nome='zoccolo')); P.append(c.loft(giri([(.052, F(.54, 1.86, Y)), (.20, F(.54, 1.86, Y)), (.245, F(.53, 1.84, Y)), (.285, F(.49, 1.74, Y)), (.300, F(.44, 1.62, Y))]), BIANCO, nome='base'))
    for i, (z0, z1, w, l) in enumerate(((.30, .455, .420, 1.54), (.455, .605, .395, 1.50), (.605, .775, .370, 1.46))): P.append(c.loft(giri([(z0 - .01, F(w, l, Y, .035)), (z1 - .006, F(w, l, Y, .035)), (z1, F(w - .012, l - .012, Y, .030))]), GRIGIO, (False, True), 'colonna'))
    sez = [(-.175, .770), (.175, .770), (.215, .790), (.238, .838), (.238, .884), (.226, .898), (-.226, .898), (-.238, .884), (-.238, .838), (-.215, .790)]; P.append(c.loft([[(x * k, y, .834 + (z - .834) * k) for x, z in sez] for y, k in ((-2.86, .93), (-2.85, .97), (-2.82, 1), (-.60, 1), (-.57, .97), (-.56, .93))], BIANCO, nome='piano'))
    for sx in (-1, 1): P.append(c.trave((sx * .2475, -2.74, .862), (sx * .2475, -.68, .862), .009, .024, .002, 1, INOX, 'guida')); P += [c.scatola((.012, .030, .016), (sx * .2415, y, .862), .002, 1, SCURO, nome='attacco') for y in (-2.68, -2.0, -1.36, -.74)]
    P.append(guscio(.425, .040, .020, [(-2.78, .96), (-2.77, 1), (.14, 1), (.16, .97), (.165, .90)], .9185, 'lucida:#3f4549|r=.32', 'culla')); pad = guscio(.405, .037, .030, [(-2.52, .94), (-2.51, .985), (-2.49, 1), (-.52, 1), (-.50, .985), (-.49, .94)], .9500, 'vinile:#5d6f77|foto=Leather026|passo=.22|r=.42|grana=.8', 'materassino', 10); P.append(pad)
    # poggiatesta a U dentro il foro
    u = [(-.120, .118), (-.092, .122), (-.080, .070), (-.050, .034), (0, .022), (.050, .034), (.080, .070), (.092, .122), (.120, .118), (.118, .050), (.080, .008), (0, -.004), (-.080, .008), (-.118, .050)]; P.append(c.loft([[(x * k, y, .926 + z * k) for x, z in u] for y, k in ((-.235, .95), (-.228, 1), (-.010, 1), (-.003, .95))], 'gomma:#4a5257|r=.65', nome='poggiatesta'))
    # cinghie di traverso, una slacciata
    for y, slaccia in ((-1.92, 0), (-1.22, 1)):
        prof = [(-.262, .800), (-.256, .905), (-.226, .934), (-.205, .970), (-.12, .9545), (0, .9500), (.10, .9530), (.160, .975 if slaccia else .9610)]; prof += [(.175, .992), (.150, 1.004), (.10, .985), (.075, .968)] if slaccia else [(.205, .970), (.226, .934), (.256, .905), (.262, .800)]
        V = [(x + (.004 * i if slaccia and i > 6 else 0), y + dy, z + .0022) for i, (x, z) in enumerate(prof) for dy in (-.028, .028)]; n = len(prof); me = c.bpy.data.meshes.new('cinghia'); me.from_pydata(V, [], [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 1)]); g = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([(g[v // 2], .056 * (v % 2)) for f in me.polygons for v in f.vertices], np.float32).ravel()); me.update(); o = c._oggetto('cinghia', me, 'tela:#2f3b46|foto=Fabric045|passo=.08|trama=1.2'); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = .0026; sol.offset = 0; me = c.bpy.data.meshes.new_from_object(o.evaluated_get(c.bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; P.append(o)
        P.append(c.scatola((.006, .062, .030), (-.263, y, .862), .002, 1, 'lucida:#26282b|r=.3', nome='fibbia'))
    # pedali, maniglia in fondo, pulsantiera appesa
    P += [c.scatola((.095, .070, .014), (.285 * sx, -1.62 + dy, .070), .004, 2, 'gomma:#2a2c2f|r=.6', (0, 12 * sx, 0), 'pedale') for sx in (-1, 1) for dy in (-.08, .08)]; P.append(c.tubo([(-.16, -2.845, .84), (-.16, -2.915, .84), (.16, -2.915, .84), (.16, -2.845, .84)], .0105, 9, .03, 4, SCURO, nome='maniglia')); return P, pad


def lenzuolo_tac():
    """Lenzuolino azzurro rimasto sul lettino, mezzo caduto da un lato."""
    O = [s.ostacolo(c.scatola((.43, 2.35, .20), (0, -1.65, .862), .03, 2, 'x', nome='urto'), .003, 40), s.ostacolo(c.scatola((.50, 2.2, .10), (0, -1.70, .834), .02, 2, 'x', nome='urto'), .003, 30), s.ostacolo(c.scatola((.58, 1.98, .30), (0, -1.62, .15), .03, 2, 'x', nome='urto'), .003, 30)]; O.append(s.ostacolo(c.scatola((6, 6, .1), (0, -1.6, -.05), 0, 1, 'x', nome='urto'), .003, 40)); rng = np.random.default_rng(14); f = rng.random(9) * 6.28
    def piega(x, y): a = math.radians(17); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); return (.23 + X * .80, -1.62 + Y * .78, 1.03 + .050 * math.sin(X * 9 + f[0]) * math.sin(Y * 7 + f[1]) + .028 * math.sin(X * 19 + Y * 9 + f[2]) + .015 * math.sin(Y * 27 - X * 12 + f[3]))
    t = s.telo(1.20, 1.50, .027, mat='tela:#a9c3cd|foto=Fabric060|passo=.10|trama=1|sporco=1.2', nome='lenzuolo', piega=piega); s.stoffa(t, .20, 16, .22, 5, restringi=-.015, distanza=.004, distanza_se=.005, aria=1.1, attrito=22); s.simula([t], 95); a = s.ferma(t); [c.bpy.data.objects.remove(o) for o in (t, *O)]; return [[a]]


def tac():
    c.pulisci(); superfici.DISEGNI.update(comandi_tac=(comandi(), 1, 1), pericolo=(pericolo(), 1, 1), scritta_tac=(scritta(), 1, 1)); P = [anello()]
    P.append(c.loft([[(x, y, z) for x, y in c.rettangolo(w, l, .05, 3)] for z, w, l in ((0, 1.62, .66), (.110, 1.62, .66))], SCURO, (False, False), 'zoccolo')); P += [c.scatola((.16, .20, .035), (x, y, .018), .010, 2, 'vernice:#5a6064', nome='piede') for x in (-.80, .80) for y in (-.24, .24)]
    # finestra di scansione: anello scuro a meta' del foro, col bordo d'acciaio
    P.append(c.tornio([(.3535, -.034), (.3485, -.030), (.3475, -.012), (.3475, .012), (.3485, .030), (.3535, .034)], (0, 0, ZC), (90, 0, 0), 48, 'lucida:#15181b|r=.12', 'finestra', tappi=False)); P[-1].data.flip_normals()
    P += [c.tornio([(.3530, y - .004), (.3495, y - .002), (.3495, y + .002), (.3530, y + .004)], (0, 0, ZC), (90, 0, 0), 48, INOX, 'bordo', tappi=False) for y in (-.044, .044)]; [o.data.flip_normals() for o in P[-2:]]
    # davanti: comandi ai due lati, cornice del display, fungo rosso, feritoie dei laser, avvisi
    for sx in (-1, 1):
        P.append(c.scatola((.158, .022, .285), (sx * .74, -.428, 1.245), .010, 2, SCURO, nome='pulsantiera')); P.append(c.targa('comandi_tac', .140, .262, (sx * .74, -.4395, 1.245), (90, 0, 0), k=1.5, spesso=.002))
        P.append(c.tornio([(.046, 0), (.046, .003), (.040, .004)], (sx * .74, -.428, .985), (90, 0, 0), 20, 'lucida:#c79a1c|r=.35', 'ghiera')); P.append(c.tornio([(.017, 0), (.017, .014), (.030, .017), (.031, .025), (.026, .031), (0, .034)], (sx * .74, -.431, .985), (90, 0, 0), 20, 'lucida:#a52a20|r=.28', 'fungo'))
    P.append(c.scatola((.52, .020, .152), (0, -.4275, 1.665), .012, 3, SCURO, nome='cornice')); P.append(c.targa('scritta_tac', .42, .0513, (0, -.4205, 1.545), (90, 0, 0), k=1.8, spesso=.002)); P.append(c.targa('pericolo', .19, .0814, (-.74, -.4275, .800), (90, 0, 0), k=1.8, spesso=.002)); P.append(c.scatola((.050, .010, .012), (0, -.392, ZC + .478), .003, 1, 'lucida:#5a1512|r=.1', nome='laser')); P += [c.scatola((.012, .010, .050), (sx * .478, -.392, ZC), .003, 1, 'lucida:#5a1512|r=.1', nome='laser') for sx in (-1, 1)]
    P += [c.scatola((.006, .30, .012), (sx * 1.0195, 0, .34 + i * .028), .002, 1, 'gomma:#24272a|r=.8', nome='sfiato') for sx in (-1, 1) for i in range(5)]
    L, _ = lettino(); P += L; (a,), = s.conserva('lenzuolo_tac', lenzuolo_tac); P.append(s.orlo(s.alleggerisci(a, 2300, 'lenzuolo'), .002)); [o.data.transform(c.Matrix.Translation((0, INDIETRO, 0))) for o in (*P, a)]; ob = c.unisci(P, 'tac')
    AZZ = superfici.esa('#93a9b4')
    def ritocca(S, v):
        t = np.array([n.startswith('abs:#cdd0ca') for n in S.nomi])[S.m] & (S.P[:, 1] > INDIETRO - .47); X, Y, Z = S.P[:, 0], S.P[:, 1] - INDIETRO, S.P[:, 2] - ZC; r = np.hypot(X, Z); fr = np.abs(S.N[:, 1]) > .55
        tinte = t & (r < .535); v['C'][tinte] = v['C'][tinte] / superfici.esa('#cdd0ca') * AZZ; lati = t & ~tinte & ((np.abs(X) > .92) | (~fr)) & (np.abs(Y) < .300); v['C'][lati] = v['C'][lati] / superfici.esa('#cdd0ca') * superfici.esa('#aab4b7')
        riga = lambda d, w=.0032: np.clip(1.6 - np.abs(d) / w, 0, 1); f = np.maximum.reduce([riga(r - .535) * fr, riga(np.abs(X) - .595) * fr * (r > .54), riga(np.abs(Y) - .300) * ~fr * (r > .54), riga(Z + ZC - .285) * (r > .54)]) * t; v['C'][:] = superfici.mischia(v['C'], np.array([.10, .11, .12], np.float32), f * .85); v['R'][:] = v['R'] + .25 * f; v['H'][:] = v['H'] - .0016 * f
    m = c.atlante(ob, 'tac', 2048, seme=81, ritocca=ritocca, campioni=16, distanza=.35, alte=[a], solo_alte='foto=Fabric060'); m['doppio'] = True
    w, h = .490, .1225; y = -.4290 + INDIETRO - .0090; me = c.bpy.data.meshes.new('d'); me.from_pydata([(-w / 2, y, 1.665 - h / 2), (w / 2, y, 1.665 - h / 2), (w / 2, y, 1.665 + h / 2), (-w / 2, y, 1.665 + h / 2)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); me.update(); d = c._oggetto('display', me, 'x'); d['mat'] = 'display'; esporta.texture(display(), f'{c.ARREDI}/tac_display_e.webp', 1024, 88)
    A = INDIETRO; c.scrivi('tac', [ob, d], {'tac': m, 'display': dict(tinta=[.012, .013, .015], ruvido=.16, emissiva='tac_display_e.webp', emissivo=[1.7, 1.7, 1.7])}, [c.solido(-1.02, A - .43, 0, -.42, A + .43, 1.89), c.solido(.42, A - .43, 0, 1.02, A + .43, 1.89), c.solido(-.42, A - .43, 0, .42, A + .43, .62), c.solido(-.42, A - .43, 1.44, .42, A + .43, 1.89), c.solido(-.30, A - 2.92, 0, .30, A - .43, .97)], 'plastica', 'anello in fondo (-z), lettino davanti (+z); origine al centro dell\'ingombro (l\'asse dell\'anello e\' a z = -1,18); serve una stanza larga almeno 3 m e lunga 4,5', punti=dict(display=[0, 1.665, round(-(y - .01), 3)]))


FAI = dict(tac=tac)
if __name__ == '__main__':
    for n in sys.argv[1:] or FAI: FAI[n]()
