# viste veloci: python parti/spalle_vista.py giro|destra|pose|nera|zoom [solo]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO, functools; from vedi import vedi, incastri
if 'ss1' in sys.argv: vedi = functools.partial(vedi, ss=1)
pz = IO.leggi('spalle'); al = [] if 'solo' in sys.argv else IO.altri('spalle')
for p in al: p.tele = None                                       # senza i dettagli degli altri: molto più veloce
if not {'nera', 'figura', 'pose'} & set(sys.argv): al = [p for p in al if p.V[:, 2].max() > 1.25]
if 'pose' in sys.argv: al = [p for p in al if p.V[:, 2].max() > 1.1]
t = pz + al; c = (.24, .02, 1.52)
if 'giro' in sys.argv: vedi(t, 'prove/spa_giro.png', [dict(az=a, el=e, centro=c, alto=.44, nome=n) for a, e, n in ((180, 8, 'dietro'), (140, 12, 'dietro fuori'), (90, 8, 'fuori'), (40, 10, 'davanti fuori'), (0, 5, 'davanti'), (230, 10, 'dietro destra'), (110, 50, 'alto'), (290, 25, 'dal collo'))], w=480, h=480, colonne=4)
if 'zoom' in sys.argv: vedi(t, 'prove/spa_zoom.png', [dict(az=a, el=e, centro=c2, alto=.24, nome=n) for a, e, c2, n in ((55, 15, (.33, -.03, 1.55), 'fronte'), (165, 12, (.26, .1, 1.55), 'becco'), (105, 10, (.33, .04, 1.54), 'mano'), (200, 15, (.2, .1, 1.62), 'ventola e ceri'), (150, 55, (.25, .03, 1.6), 'alto'), (285, 12, (.15, .03, 1.62), 'ventola'))], w=560, h=560, colonne=3)
if 'destra' in sys.argv: c = (-.24, 0, 1.44); vedi(t, 'prove/spa_destra.png', [dict(az=a, el=e, centro=c, alto=.44, nome=n) for a, e, n in ((180, 8, 'dietro'), (225, 10, 'dietro fuori'), (270, 8, 'fuori'), (320, 8, 'davanti fuori'), (0, 5, 'davanti'), (300, 50, 'alto'))], w=480, h=480, colonne=3)
if 'nera' in sys.argv: vedi(t, 'prove/spa_nera.png', [dict(az=180 + a, el=8, centro=(0, 0, 1.0), alto=2.05, nome=str(a)) for a in (-50, -25, 0, 25, 50)] + [dict(az=90, el=5, centro=(0, 0, 1.0), alto=2.05, nome='lato'), dict(az=0, el=5, centro=(0, 0, 1.0), alto=2.05, nome='davanti')], w=180, h=210, colonne=7, nero=True)
if 'figura' in sys.argv: vedi(t, 'prove/spa_figura.png', [dict(az=a, el=8, centro=(0, 0, 1.15), alto=1.7) for a in (180, 150, 210, 90, 20, 320)], w=420, h=560, colonne=3, posa='in_piedi')
if 'pose' in sys.argv:
    import cv2, numpy as np, os; r = []
    for po in ('guardia', 'corsa', 'carica', 'affondo', 'pesante_alto', 'capriola', 'testa_sx', 'testa_giu'):
        from vedi import matrici_posa; m = matrici_posa(po); cs, cd = (m['LeftSpallaccio'] @ [.24, 0, 1.52, 1])[:3], (m['RightSpallaccio'] @ [-.24, 0, 1.46, 1])[:3]; fw = m['Spine'][:3, :3] @ [0, -1, 0]; g = np.degrees(np.arctan2(fw[0], -fw[1])); q = vedi(t, None, [dict(az=180 + g, el=10, centro=cs, alto=.55, nome=po), dict(az=100 + g, el=12, centro=cs, alto=.55), dict(az=20 + g, el=10, centro=cs, alto=.55), dict(az=200 + g, el=10, centro=cd, alto=.55), dict(az=290 + g, el=12, centro=cd, alto=.55)], w=440, h=440, ss=1, posa=po, ritorna=True); r.append(np.hstack(q))
    cv2.imwrite(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../prove/spa_pose1.png'), np.vstack(r[:4])); cv2.imwrite(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../prove/spa_pose2.png'), np.vstack(r[4:]))
if 'incastri' in sys.argv:
    v = [p for p in t if p.nome.startswith('spa_') or any(k in ' '.join(p.W) for k in ('Spine', 'Head', 'neck', 'Arm', 'Gomito'))]
    for o in incastri(v, (None, 'in_piedi', 'guardia', 'corsa', 'carica', 'affondo', 'pesante_alto', 'capriola', 'testa_sx', 'testa_giu', 'accovacciato'), .004):
        if ('spa_' in o[1] or 'spa_' in o[2]) and not (o[1].startswith('spa_cinghia') and o[2].startswith('spa_cinghia')): print(*o)
