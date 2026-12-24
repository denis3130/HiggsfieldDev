import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia_foto as Fo, vedi as VV, parti_io as IO, numpy as np
pz = IO.leggi('braccia'); sx = [p for p in pz if any(k.startswith('Left') for k in p.W)]; dx = [p for p in pz if p not in sx]
q = sys.argv[1:] or ['intorno', 'presa', 'aperta', 'gomito']
def due(a, via, n): VV.foglio(a, via, n); print(via)
if 'intorno' in q: c = (.42, -.10, 1.27); VV.vedi(sx, 'prove/bra_intorno.png', [dict(az=a, el=e, centro=c, alto=.62, nome=n) for a, e, n in ((0, 5, 'davanti'), (45, 10, 'fuori davanti'), (90, 30, 'fuori'), (135, 15, 'fuori dietro'), (180, 5, 'dietro'), (270, -20, 'dentro'))], w=560, h=560, colonne=3)
if 'presa' in q: p = dict(Fo.dita()); VV.vedi(dx + [Fo.manico()], 'prove/bra_presa.png', Fo.viste('Right', p, .23), posa=p, corpo=False, w=480, h=480, colonne=4)
if 'aperta' in q: VV.vedi(sx, 'prove/bra_aperta.png', Fo.viste('Left', {}, .25, .01), posa={}, corpo=False, w=480, h=480, colonne=4)
if 'gomito' in q:
    r = []; c = (.38, -.03, 1.28)
    for g in (-40, 0, 60): p = {'LeftForeArm': (g, 0, 0)}; r += VV.vedi(sx, None, [dict(az=a, el=e, centro=c, alto=.36, nome=f'{n} {44 + g}') for a, e, n in ((100, 30, 'fuori'), (180, 5, 'dietro'), (315, -10, 'incavo'))], posa=p, w=400, h=400, ritorna=True)
    due([r[i] for k in range(3) for i in range(k, 9, 3)], 'prove/bra_gomito.png', 3)
if 'vero' in q:
    import integra; integra.integra([p for p in pz if 1] + [Fo.manico()], 'prove/bra_v', lato=1024 if 'fino' not in q else 2048)
