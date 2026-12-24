# com'era: vista del vecchio portacero dalle 6 parti (dalla copia di sicurezza)
import sys, os, pickle; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO; from vedi import vedi
pz = pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')); al = IO.altri('spalle')
for p in al: p.tele = None
al = [p for p in al if p.V[:, 2].max() > 1.1]; c = (.2, .02, 1.52)
vedi(pz + al, 'prove/spl_prima.png', [dict(az=a, el=e, centro=c, alto=.52, nome=n) for a, e, n in ((180, 8, 'dietro'), (145, 12, 'dietro fuori'), (90, 8, 'fuori'), (35, 10, 'davanti fuori'), (0, 5, 'davanti'), (215, 25, 'dietro destra'))], w=520, h=520, colonne=3, posa='in_piedi')
