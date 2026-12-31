"""Asta da flebo con una sacca di fisiologica, e la «flebo» grande con la pompa da usare nel gioco (la sacca e' un materiale a parte)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, superfici, disegni, esporta

CROMO, NERO = 'cromo|ruggine=.25', 'lucida:#2a2c2f|r=.34'
superfici.DISEGNI.update(fisio=(disegni.sacca('SODIO CLORURO 0,9%', 'soluzione fisiologica', 500), 1, 1), grande=(disegni.sacca('SOLUZIONE PER INFUSIONE', 'sacca da un litro', 1000, (0, 0, 0), (255, 255, 255)), 1, 1))


def asta(alta, giri, L=.285, zoccolo='abs:#5d6266|giallo=0'):
    """Base a cinque razze su ruote e palo telescopico; in cima quattro ganci."""
    P = [c.tornio([(.020, .072), (.044, .074), (.050, .082), (.050, .108), (.040, .122), (.020, .128)], lati=18, mat=zoccolo, nome='mozzo')]
    for i in range(5):
        a = math.radians(90 + 72 * i); u = c.Vector((math.cos(a), math.sin(a), 0)); P.append(c.tubo([u * .03 + c.Vector((0, 0, .098)), u * (L * .55) + c.Vector((0, 0, .094)), u * L + c.Vector((0, 0, .077)), u * (L + .012) + c.Vector((0, 0, .060))], .0115, 9, [0, .1, .012, 0], 3, CROMO, nome='razza', schiaccia=1.0)); P.append(c.sposta(p.ruota_doppia(.025, gambo=.016, lati=12, giro=giri[i], freno=i % 2 == 0), tuple(u * (L + .012))))
    P.append(c.tubo([(0, 0, .11), (0, 0, 1.06)], .0125, 14, mat=CROMO, nome='palo')); P.append(c.tubo([(0, 0, 1.0), (0, 0, alta - .03)], .0092, 12, mat='cromo|r=.09|ruggine=.1', nome='palo'))
    P.append(c.tornio([(.0125, 1.020), (.0185, 1.022), (.0200, 1.030), (.0200, 1.068), (.0165, 1.078), (.0095, 1.080)], lati=16, mat=NERO, nome='collare')); P.append(c.tubo([(0, 0, 1.048), (.034, -.014, 1.048)], .004, 6, mat='acciaio', nome='perno')); P.append(p.manopola((.030, -.0125, 1.048), (90, 0, 67.6), .0155, .020, NERO, 7))
    P.append(c.tornio([(.0095, alta - .05), (.0135, alta - .047), (.0135, alta - .012), (.009, alta - .006), (0, alta - .004)], lati=12, mat=CROMO, nome='testa'))
    for a in (0, 90, 180, 270):
        u = c.Vector((math.cos(math.radians(a + 20)), math.sin(math.radians(a + 20)), 0)); z = c.Vector((0, 0, 1)); P.append(c.tubo([u * .008 + z * (alta - .028), u * .055 + z * (alta - .022), u * .088 + z * (alta - .040), u * .110 + z * (alta - .040), u * .118 + z * (alta - .008)], .0033, 7, [0, .03, .012, .012, 0], 4, CROMO, nome='gancio')); P.append(c.sfera(.0052, tuple(u * .118 + z * (alta - .008)), CROMO, 8, 5))
    return P


def gancio(alta, a, r=.099): a = math.radians(a + 20); return (r * math.cos(a), r * math.sin(a), alta - .044)


def sacca(w, h, t, dis, seme=0, nx=14, ny=20, pieno=.80):
    """Sacca morbida: bordo saldato piatto, pancia piu' gonfia in basso, colletto col foro e due attacchi. Appesa in (0, 0, 0), davanti -Y."""
    rng = np.random.default_rng(seme); f = rng.random(8) * 6.28; V, F, U = [], [], []; nx2 = nx + 1
    def gonfio(u, v):
        x, y = abs(u * 2 - 1), v; b = max(0, 1 - (x / .93) ** 2.6) * max(0, min(1, (y - .035) / .16)) ** .55 * max(0, min(1, (.955 - y) / (.50 if y > pieno else .30))) ** .5; b *= 1.12 - .45 * y; b *= 1 + .06 * math.sin(u * 9 + f[0]) * math.sin(y * 7 + f[1]) + .05 * math.sin(u * 5 + y * 13 + f[2]); return .0009 + t / 2 * b
    largo = lambda v: w / 2 * (1 - .035 * math.sin(math.pi * min(1, max(0, v))) )
    for s in (-1, 1):
        for j in range(ny + 1):
            for i in range(nx2): u, v = i / nx, j / ny; V.append(((u - .5) * 2 * largo(v), s * gonfio(u, v), -h - .018 + h * v)); U.append((u * w, v * h))
    n = nx2 * (ny + 1); uv = []
    for s in (0, 1):
        for j in range(ny):
            for i in range(nx): a = s * n + j * nx2 + i; q = [a, a + 1, a + nx2 + 1, a + nx2]; q = q if s == 0 else q[::-1]; F.append(q); uv += [((U[k][0] if s == 0 else w - U[k][0]) + 50 * w * s, U[k][1]) for k in q]
    giro = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(nx - i, ny) for i in range(nx)] + [(0, ny - j) for j in range(ny)]; giro = [j * nx2 + i for i, j in giro]
    for a, b in zip(giro, giro[1:] + giro[:1]): F.append([b, a, a + n, b + n]); uv += [(.02 * w + 50 * w * 3, .5 * h)] * 4
    me = c.bpy.data.meshes.new('sacca'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(uv, np.float32).ravel()); me.update(); superfici.DISEGNI[dis] = (superfici.DISEGNI[dis][0], w, h); return c._oggetto('sacca', me, f'img:{dis}|r=.16|sporco=.25|polvere=.3|graffi=0|spigoli=0')


def corredo(w, h, tubo, q, r=.0021):
    """Quello che sta attorno alla sacca: colletto, attacchi, camera di gocciolamento, tubicino con la rotella. `tubo`: punti da sotto la camera in poi (locali)."""
    PL = 'lucida:#c9d2d2|r=.2|sporco=.3'; P = [c.lastra(c.rettangolo(w * .62, .030, .010, 3), .0022, (0, 0, -.006), (90, 0, 0), .0006, 1, PL, 'colletto', fori=[c.rettangolo(.026, .009, .004, 3, (0, .003))])]; z = -h - .018
    for x in (-.018, .018): P.append(c.tornio([(.0048, 0), (.0056, .001), (.0056, .010), (.0042, .011), (.0042, .026)], (x, 0, z - .024), lati=9, mat=PL if x > 0 else 'lucida:#3f6f9d|r=.3', nome='attacco'))
    P.append(c.tornio([(.0022, 0), (.0070, .004), (.0082, .008), (.0082, .046), (.0066, .050), (.0066, .054), (.0040, .058), (.0036, .076)], (-.018, 0, z - .098), lati=12, mat=PL, nome='camera')); P.append(p.cavo([(-.018, 0, z - .096)] + tubo, r, 'lucida:#cfd8d8|r=.18|sporco=.2|polvere=.2', 6, q)); return P


def fisiologica():
    c.pulisci(); alta = 1.95; P = asta(alta, [20, 130, 75, 250, 310]); g = gancio(alta, 270); S = [sacca(.112, .205, .040, 'fisio')] + corredo(.112, .205, [(-.020, .004, -.42), (-.030, .012, -.62), (-.010, .030, -.86), (.055, .050, -.98), (.095, .085, -.90), (.070, .140, -.72), (.0, .125, -.66), (-.055, .100, -.74), (-.040, .070, -.86), (.010, .076, -.80)], 5); S.append(c.lastra([(-.007, -.022), (.007, -.022), (.005, .022), (-.005, .022)], .012, (-.022, .004, -.52), (90, 0, 20), .0015, 1, 'lucida:#e4e6e2|r=.3', 'rotella')); S.append(c.tornio([(.0055, -.003), (.0055, .003)], (-.022, -.003, -.515), (0, 90, 20), 10, 'lucida:#3569a8|r=.3', 'rotella')); c.sposta(S, g, (0, 0, -8)); ob = c.unisci(P + S, 'asta_flebo')
    m = c.atlante(ob, 'asta_flebo', 1024, seme=11, z0=0); c.scrivi('asta_flebo', [ob], {'asta_flebo': m}, [c.solido(-.05, -.05, 0, .05, .05, 1.9)], 'metallo', 'asta con sacca da 500 ml; il solido e\' solo il palo, tra le razze si passa')


def visore():
    I, d = disegni.aperta(256, 104, (6, 7, 7)); d.text((128, 38), '125.0', font=disegni.car(58, 'SemiBold'), fill=(240, 244, 242), anchor='mm'); d.text((128, 84), 'ml/h   IN CORSO', font=disegni.car(20, 'SemiBold'), fill=(240, 244, 242), anchor='mm'); return disegni.pronta(I)


def liquido(w, h, livello=.80):
    """Pittura della sacca piena: plastica trasparente saldata ai bordi, liquido fino al livello con il menisco, scritte stampate; e la luce propria (il liquido, il tubo e le cifre del visore)."""
    def ritocca(S, v):
        qui = lambda t: np.array([t in n for n in S.nomi])[S.m]; C, R, H = v['C'], v['R'], v['H']; E = np.zeros_like(C); b = qui('img:grande'); u, y = (S.U[b, 0] % (50 * w)) / w, S.U[b, 1] / h; x = np.abs(2 * u - 1); inch = 1 - C[b].mean(1); inch = superfici.sale(inch, .25, .75); P = S.P[b]
        bordo = np.maximum.reduce([superfici.sale(x, .925, .945), superfici.sale(y, .040, .028), superfici.sale(y, .950, .962)]); gonfia = np.clip(1 - (x / .93) ** 2.6, 0, 1) * superfici.sale(y, .03, .18) ** .7; liv = livello + .006 * np.sin(u * 5 + 1); pieno = superfici.sale(liv - y, -.0025, .0025) * (1 - bordo); men = np.exp(-((y - liv) / .0045) ** 2) * (1 - bordo)
        grinze = superfici.rumore(P * np.array([1, 1, .35], np.float32), 42, 4, 7); fili = superfici.rumore(P * np.array([1, 1, .10], np.float32), 95, 3, 8); velo = superfici.rumore(P, 9, 4, 9); cresta = np.abs(grinze - .5) * 2
        q = np.where(pieno > .5, .40 + .20 * gonfia + .10 * (velo - .5), .62 + .16 * (velo - .5) + .12 * superfici.sale(cresta, .10, .0)); q = q * (1 - bordo) + bordo * (.60 + .06 * np.sin(np.where(x > .925, y * h, u * w) * 2 * np.pi / .0032)); q = np.clip(q + .22 * men, 0, .86); C[b] = superfici.mischia(q[:, None] * np.array([.985, 1.0, .99], np.float32), np.array([.10, .105, .11], np.float32), inch * .92)
        R[b] = np.clip(.10 + .10 * (1 - pieno) * grinze + .05 * velo + .22 * inch, .06, .6); v['M'][b] = 0; H[b] = .0011 * (grinze - .5) * (.35 + .9 * (1 - pieno)) + .0005 * (fili - .5) + .0004 * men + .00025 * bordo * np.sin(np.where(x > .925, y * h, u * w) * 2 * np.pi / .0032)
        luce = pieno * (.30 + .62 * gonfia ** .8) * (.80 + .20 * superfici.sale(y, .75, .05)) * (.90 + .20 * (velo - .5)) + (1 - pieno) * (1 - bordo) * .16 + .35 * men + bordo * .07; E[b] = (luce * (1 - .90 * inch))[:, None]
        t = qui('tubicino=1'); C[t] = .60; R[t] = .14; v['M'][t] = 0; E[t] = .30; z = qui('img:visore'); E[z] = C[z]; R[z] = .16; C[z] = .02; v['E'] = np.clip(E, 0, 1)
    return ritocca


def da_usare():
    """La flebo che da' i potenziamenti: sacca da un litro, tubo e cifre della pompa in un materiale a parte («sacca», neutro, da tingere); tutto il resto nell'atlante."""
    c.pulisci(); alta = 1.88; P = asta(alta, [60, 170, 15, 290, 330], .30, 'abs:#6d7579|giallo=0'); g = gancio(alta, 270, .100); w, h, TUBO = .150, .270, 'lucida:#cfd8d9|r=.14|tubicino=1'
    S = [sacca(w, h, .068, 'grande', 3, 16, 22, .84)]; K = corredo(w, h, [(-.018, .004, -.43), (-.012, .015, -.50), (-.006, .018, -.545)], 5, .0034); K.pop(); S.append(p.cavo([(-.018, 0, -h - .114), (-.018, .004, -.43), (-.012, .015, -.50), (-.006, .018, -.545)], .0034, TUBO, 6, 5))
    S.append(p.cavo([(-.006, .018, -.715), (-.004, .015, -.76), (.03, -.01, -.86), (.11, -.02, -.92), (.13, .06, -.80), (.06, .16, -.70), (-.06, .14, -.80), (-.09, .06, -1.0), (-.03, .0, -1.12), (.02, .03, -1.05)], .0034, TUBO, 6, 5)); [c.sposta(q, g, (0, 0, -6)) for q in (S, K)]
    # pompa: corpo, visore, tasti, morsetto sul palo
    z = 1.20; Q = [c.scatola((.150, .115, .165), (0, -.078, z), .014, 3, 'abs:#c3c9ca|giallo=.4', nome='pompa'), c.scatola((.128, .012, .138), (0, -.136, z), .006, 2, 'abs:#59636b|giallo=0', nome='mascherina')]; Q.append(c.targa('tasti_pompa', .104, .052, (0, -.1428, z - .034), (90, 0, 0), k=2.0)); Q.append(c.trave((0, -.03, z), (0, .022, z), .060, .055, .006, 2, 'abs:#59636b|giallo=0', 'morsetto')); Q.append(p.manopola((.040, .0, z), (0, 90, 0), .017, .022, NERO, 8)); Q.append(c.tubo([(-.055, -.07, z + .08), (-.055, -.07, z + .108), (.055, -.07, z + .108), (.055, -.07, z + .08)], .006, 8, .014, 3, NERO, nome='maniglia'))
    superfici.DISEGNI['visore'] = (visore(), 1, 1); S.append(c.targa('visore', .100, .0406, (0, -.1428, z + .036), (90, 0, 0), k=2.2, spesso=.0016, s=0)); ob = c.unisci(P + K + Q, 'flebo'); sac = c.unisci(S, 'sacca'); m = c.atlante(ob, 'flebo', 1024, seme=17, altri=[sac]); ms = c.atlante(sac, 'flebo_sacca', 512, seme=19, altri=[ob], ritocca=liquido(w, h))
    ms['emissivo'] = [.34, .40, .38]; sac['mat'] = 'sacca'
    c.scrivi('flebo', [ob, sac], {'flebo': m, 'sacca': ms}, [c.solido(-.09, -.15, 0, .09, .06, 1.85)], 'metallo', 'materiale «sacca» (liquido, tubo e cifre della pompa), neutro: per colorarla `color` = tinta chiara ed `emissive` = tinta x 0,3-0,5; punto «luce» dentro la sacca', punti=dict(luce=[round(g[0], 3), round(g[2] - .16, 3), round(-g[1], 3)]))


def tasti():
    I, d = disegni.aperta(416, 208, (78, 88, 96))
    for i in range(2):
        for j in range(5): x, y = 12 + j * 80, 14 + i * 98; col = {(0, 4): (178, 60, 48), (1, 4): (70, 146, 86)}.get((i, j), (190, 198, 200)); d.rounded_rectangle((x, y, x + 70, y + 82), 12, fill=col); t = [['7', '8', '9', '0', 'STOP'], ['4', '5', '6', 'C', 'VIA']][i][j]; d.text((x + 35, y + 41), t, font=disegni.car(24 if len(t) > 1 else 38, 'Bold'), fill=(245, 245, 240) if j == 4 else (40, 48, 56), anchor='mm')
    return disegni.pronta(I)


superfici.DISEGNI['tasti_pompa'] = (tasti(), .104, .052)
FAI = dict(asta_flebo=fisiologica, flebo=da_usare)
if __name__ == '__main__': [FAI[n]() for n in sys.argv[1:] or FAI]
