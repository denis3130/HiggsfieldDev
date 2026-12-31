"""Pezzi che tornano in molti arredi: ruote, viti, manopole, cavi. Origine a terra sotto il perno, salvo dove detto."""
import math
import comune as c


def ruota_doppia(r=.0375, mat='lucida:#26272a|r=.34', battistrada='gomma:#303133', gambo=.03, perno='cromo', lati=14, giro=0.0, freno=False):
    """Ruota piroettante a due dischi con la cuffia, da mobili e attrezzature. Alta 2r + gambo."""
    P = []; w = r * .36; av = r * .42  # av: il perno sta davanti all'asse della ruota
    for s in (1, -1):
        prof = [(0, .10 * w), (r * .50, .06 * w), (r * .56, .24 * w), (r * .80, .20 * w), (r * .90, .0), (r * .975, .10 * w), (r, .32 * w), (r, .80 * w), (r * .93, w)]
        P.append(c.tornio(prof, pos=(s * (w + .16 * r), av, r), rot=(0, -90 * s, 0), lati=lati, mat=mat, nome='disco', k=.8, tappi=False)); P[-1].data.materials.append(c.materiale(battistrada))
        for f in P[-1].data.polygons:
            q = sum((P[-1].data.vertices[i].co - c.Vector((0, av, r))).yz.length for i in f.vertices) / len(f.vertices); f.material_index = int(q > r * .985)
    # cuffia: arco pieno sopra la ruota, dal perno a dietro
    arco = [(math.cos(math.radians(a)) * r * 1.09, math.sin(math.radians(a)) * r * 1.09) for a in range(-12, 193, 24)]
    P.append(c.lastra([(y + av, z + r) for y, z in arco] + [(av - r * .4, r * .72), (av + r * .4, r * .72)], .30 * r, rot=(90, 0, 90), s=.0015, seg=1, mat=mat, nome='cuffia', k=.8))
    P.append(c.tornio([(r * .42, 0), (r * .42, .010), (r * .34, .013)], pos=(0, 0, 2 * r + .001), lati=12, mat=mat, nome='collare', k=.8)); P.append(c.tubo([(0, 0, 2 * r + .012), (0, 0, 2 * r + gambo)], .0055, 8, mat=perno, nome='perno', k=.6))
    if freno: P.append(c.scatola((r * .8, r * .62, .005), (0, av + r * 1.22, r * 1.28), .002, 1, 'lucida:#b23a2e|r=.4', (-24, 0, 0), 'freno', .8))
    o = c.unisci(P, 'ruota_doppia'); c.sposta(o, rot=(0, 0, giro)); return o


def ruota_forcella(r=.0625, larga=.030, piastra=.018, mat='gomma:#77787a|r=.6', cerchio='abs:#a9abab|graffi=1.4', forca='cromo|ruggine=.6', lati=18, giro=0.0, freno=True, pedale='lucida:#b8372c|r=.4'):
    """Ruota da letto o barella: forcella di lamiera piegata, cuscinetto, gomma piena, pedale del freno. Alta 2r + 0.012 + piastra."""
    P = []; av = r * .55; w = larga
    prof = [(r * .18, -.52 * w), (r * .28, -.34 * w), (r * .66, -.30 * w), (r * .80, -.46 * w)]; prof += [(a, -b) for a, b in reversed(prof)]
    P.append(c.tornio(prof, pos=(0, av, r), rot=(0, 90, 0), lati=lati, mat=cerchio, nome='cerchio', k=.8, tappi=False))
    gom = [(r * .79, -.46 * w), (r * .93, -.49 * w), (r, -.26 * w), (r, .26 * w), (r * .93, .49 * w), (r * .79, .46 * w)]; P.append(c.tornio(gom, pos=(0, av, r), rot=(0, 90, 0), lati=lati, mat=mat, nome='gomma', k=.8, tappi=False))
    h = 2 * r + .012; fianco = [(av - .016, r - .010), (av - .006, r - .019), (av + .006, r - .019), (av + .016, r - .010), (av + .022, r + .02), (.040, h - .006), (.034, h), (-.026, h), (-.030, h - .008), (av - .030, r + .02)]
    for s in (1, -1): P.append(c.lastra(fianco, .003, (s * (w * .5 + .0055), 0, 0), (90, 0, 90), 0, 1, forca, 'fianco', k=.8))
    P.append(c.scatola((w + .014, .062, .0032), (0, .004, h), .001, 1, forca, nome='ponte', k=.8)); P.append(c.tubo([(-w * .5 - .012, av, r), (w * .5 + .012, av, r)], .0055, 6, mat='acciaio', nome='asse', k=.6))
    for s in (1, -1): P.append(c.tornio([(.0095, 0), (.0095, .004), (.007, .0055)], (s * (w * .5 + .007), av, r), (0, 90 * s, 0), 6, 'acciaio', 'dado', .8))
    P.append(c.tornio([(.028, 0), (.029, .008), (.022, .011)], (0, 0, h + .001), lati=min(12, lati), mat=forca, nome='ralla', k=.8)); P.append(c.tubo([(0, 0, h + .010), (0, 0, h + .012 + piastra)], .009, min(10, lati // 2), mat='acciaio', nome='gambo', k=.6))
    if freno: P.append(c.scatola((w * .95, .040, .004), (0, av + r * .92, 2 * r * .93), .0015, 1, pedale, (-28, 0, 0), 'pedale', .8)); P.append(c.scatola((w * .5, .034, .006), (0, av + r * .52, 2 * r + .006), .0015, 1, forca, (-14, 0, 0), 'leva', .8))
    o = c.unisci(P, 'ruota_forcella'); c.sposta(o, rot=(0, 0, giro)); return o


def vite(pos, rot=(0, 0, 0), r=.005, h=.0028, mat='acciaio', lati=6): return c.tornio([(r, 0), (r * .8, h), (0, h * 1.1)], pos, rot, lati, mat, 'vite', 1.5)


def dado(pos, rot=(0, 0, 0), r=.008, h=.006, mat='acciaio'): return c.tornio([(r, 0), (r, h), (r * .55, h * 1.02), (r * .55, h * 1.5), (0, h * 1.6)], pos, rot, 6, mat, 'dado', 1.2)


def manopola(pos, rot=(0, 0, 0), r=.018, h=.018, mat='lucida:#232427|r=.35', denti=10):
    """Pomello zigrinato di plastica."""
    P = [];
    for i in range(denti * 2): a = math.pi * i / denti; q = r * (1 if i % 2 else .90); P.append((q * math.cos(a), q * math.sin(a)))
    return c.lastra(P, h, pos, rot, .0018, 2, mat, 'manopola', k=1.3)


def tappo_gomma(pos, r=.0125, h=.022, mat='gomma:#1f2021'): return c.tornio([(r * .92, 0), (r * 1.12, .003), (r * 1.10, h * .45), (r * .98, h)], pos, lati=10, mat=mat, nome='tappo')


def cavo(punti, r=.0035, mat='gomma:#1c1d1f|r=.5', lati=5, passi=3):
    """Cavo morbido che passa per i punti (Catmull-Rom)."""
    Q = [c.Vector(p) for p in punti]; Q = [Q[0] * 2 - Q[1]] + Q + [Q[-1] * 2 - Q[-2]]; R = []
    for i in range(1, len(Q) - 2):
        for k in range(passi): t = k / passi; a, b, d, e = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]; R.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3))
    return c.tubo(R + [Q[-2]], r, lati, mat=mat, nome='cavo')
