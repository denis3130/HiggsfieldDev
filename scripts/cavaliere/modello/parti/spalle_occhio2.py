# colpo d'occhio sul pkl vero (coi dettagli): python parti/spalle_occhio2.py [collo|dietro|lame] [uscita]
import sys; sys.path.insert(0, 'parti'); sys.path.insert(0, '.')
import parti_io as IO, spalle_occhio as SO
pz = [p for p in IO.leggi('spalle') if '_dx' not in p.nome and p.nome not in ('spa_coppa', 'spa_rotella', 'spa_rotella_laccio')]; m = sys.argv[1] if len(sys.argv) > 1 else 'giro'; via = 'prove/' + (sys.argv[2] if len(sys.argv) > 2 else 'spl_occhio') + '.png'
if m == 'angoli': SO.giro(pz + SO.intorno(), via, viste=((10, 25, 'davanti'), (60, 35, 'davanti fuori'), (180, 40, 'dietro alto'), (215, 20, 'dietro destra')), w=640, alto=.20, c=(.155, -.02, 1.585), colonne=2); sys.exit()
if m == 'bordi':
    import numpy as np, cv2; from vedi import vedi; al = SO.intorno(); r = [vedi(pz + al, None, [dict(az=a, el=e, centro=c, alto=h, nome=n)], w=620, h=620, ritorna=True)[0] for a, e, c, h, n in ((20, 25, (.155, -.085, 1.590), .11, 'angolo davanti alto'), (175, 25, (.125, .08, 1.575), .11, 'angolo dietro alto'), (15, 5, (.118, -.165, 1.465), .11, 'angolo davanti basso'), (190, 0, (.135, .10, 1.455), .11, 'angolo dietro basso'), (0, 60, (.16, -.03, 1.60), .22, 'dall alto davanti'), (250, 30, (.15, -.01, 1.60), .22, 'dal collo'))]; cv2.imwrite('../' + via, np.vstack([np.hstack(r[:3]), np.hstack(r[3:])])); sys.exit()
if m == 'pose':
    import numpy as np, cv2; from vedi import vedi; al = SO.intorno(); V = [dict(az=a, el=9, centro=(.02, 0, 1.45), alto=.95, nome=f'{a}') for a in (150, 165, 180, 195, 210)]; r = [np.hstack(vedi(pz + al, None, V, w=330, h=330, posa=q, ritorna=True)) for q in (['in_piedi', 'guardia'] if len(sys.argv) < 4 else sys.argv[3].split(','))]; cv2.imwrite('../' + via, np.vstack(r)); sys.exit()
if m == 'tre': SO.tre(pz, via, SO.intorno())
else: SO.giro(pz + SO.intorno(), via, **(dict(viste=SO.SOPRA, alto=.26, c=(.18, .0, 1.60)) if m == 'collo' else dict(viste=((180, 8, 'dietro'), (155, 12, 'dietro fuori')), w=900, alto=.36, c=(.23, .0, 1.53), colonne=2) if m == 'dietro' else {}))
