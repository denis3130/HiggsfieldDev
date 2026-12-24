import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia_foto as Fo, parti_io as IO, integra, numpy as np
q = sys.argv[1:]; tutto = 'tutto' in q; pz = IO.leggi('braccia'); arma = [p for p in IO.leggi('armi') if 'Spada' in p.W]
for p in pz + arma: p.ombra = True
pos = {'presa': dict(Fo.dita()), 'guardia': Fo.posa('guardia'), 'riposo': {}}
if not tutto: pos.update({f'g{a}': {('LeftForeArm'): (a - 44, 0, 0), 'RightForeArm': (a - 44, 0, 0)} for a in (0, 60, 120)}); pos['molle'] = Fo.dita(.4)
if tutto: arma = IO.altri('braccia'); pos.update({n: Fo.posa(n) for n in ('carica', 'affondo', 'pesante_alto', 'pesante_basso', 'corsa')})
if 'foto' not in q: integra.integra(pz + arma, 'prove/bra_t' if tutto else 'prove/bra_v', lato=2048 if tutto else 1536, clip=[Fo.clip(n, p) for n, p in pos.items()])
V = lambda lato, c, alto, sp=0.: [dict(v, clip=c) for v in Fo.viste(lato, pos[c], alto, sp)]
if not tutto:
    v = V('Right', 'presa', .22); Fo.tre('bra_v.glb', 'bra_v_presa.png', v)
    Fo.tre('bra_v.glb', 'bra_v_aperta.png', V('Left', 'riposo', .25, .01)); c = (.42, -.10, 1.27)
    import math, braccia as B
    def dirv(d): return dict(az=math.degrees(math.atan2(d[0], -d[1])), el=math.degrees(math.asin(np.clip(d[2] / np.linalg.norm(d), -1, 1))))
    Fo.tre('bra_v.glb', 'bra_v_gomito.png', [dict(dirv(d), centro=[float(x) for x in B.g_j], alto=.42, clip=f'g{a}') for d in (B.g_x, B.g_e + .35 * B.g_x, -B.g_e + .25 * B.g_x) for a in (0, 60, 120)], 520, 520, 3)
    Fo.tre('bra_v.glb', 'bra_v_molle.png', V('Left', 'molle', .25, .01), 480, 480, 4)
    Fo.tre('bra_v.glb', 'bra_v_braccio.png', [dict(az=a, el=e, centro=c, alto=.62, clip='riposo') for a, e, n in ((0, 5, 'davanti'), (45, 10, 'fuori davanti'), (90, 30, 'fuori'), (135, 15, 'fuori dietro'), (180, 5, 'dietro'), (300, -10, 'dentro'))], 620, 620, 3)
else:
    cam = {'guardia': (25, 205), 'carica': (40, 200), 'affondo': (60, 240), 'pesante_alto': (20, 200), 'pesante_basso': (30, 330), 'corsa': (60, 250)}
    for nt in (0,): Fo.tre('bra_t.glb', 'bra_t_pose.png', [dict(az=a, el=6, centro=(0, -.05, 1.12), alto=1.75, clip=n) for n in cam for a in cam[n]], 480, 520, 4, nt)
    import vedi as VV
    def J(n, p): A = VV.matrici_posa(p)[n]; import scheletro as SC; x = SC.g2b(Fo.S['P'][n]); return A[:3, :3] @ x + A[:3, 3]
    v = []
    for n in cam:
        for l in ('Left', 'Right'): c = (J(l + 'ForeArm', pos[n]) * .6 + J(l + 'Hand', pos[n]) * .4); d = c - np.array([0, .0, 1.1]); az = float(np.degrees(np.arctan2(d[0], -d[1]))); v.append(dict(az=az, el=12, centro=[float(x) for x in c], alto=.62, clip=n))
    Fo.tre('bra_t.glb', 'bra_t_gomiti.png', v, 480, 480, 4)
