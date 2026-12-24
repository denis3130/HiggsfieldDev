import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia_foto as Fo, parti_io as IO, vedi as VV, numpy as np
v = Fo.viste('Right', Fo.dita(), .11); w = Fo.viste('Left', Fo.dita(.4), .11, .02)
z = [dict(v[5], clip='presa'), dict(v[2], clip='presa'), dict(v[6], clip='presa', alto=.13), dict(v[4], clip='presa', alto=.13), dict(w[5], clip='molle'), dict(w[2], clip='molle'), dict(Fo.viste('Right', {}, .16, .02)[1], clip='riposo'), dict(Fo.viste('Left', {}, .16, .02)[6], clip='riposo')]
Fo.tre('bra_v.glb', 'bra_v_zoom.png', z, 480, 480, 4)
pz = IO.leggi('braccia'); r = []
A = [dict(az=a, el=5, centro=(0, -.08, 1.2), alto=1.25, nome=str(a)) for a in (0, 45, 90, 180)]
for n in ('guardia', 'pesante_basso'): r += VV.vedi(pz, None, A, posa=Fo.posa(n), w=420, h=420, ritorna=True, nero=True)
VV.foglio(r, 'prove/bra_sagoma.png', 4)
