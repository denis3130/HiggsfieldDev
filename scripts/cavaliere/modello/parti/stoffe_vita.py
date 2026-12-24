# ingrandimenti in posa: python parti/stoffe_vita.py -> prove/sto_vita.png (vita, davanti, gambe)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import parti_io as IO, stoffe_posa as PO, stoffe_guarda as SG, vedi as VD
pz = IO.leggi('stoffe'); al = SG.altri('nuovi' in sys.argv); im = []
for n in ('guardia', 'corsa', 'accovacciato', 'affondo'):
    ps = PO.posa(n); b = VD.matrici_posa(ps)['Hips']; c = (b @ [0, 0, 1.08, 1])[:3]; d = (b @ [0, 0, .85, 1])[:3]; im += VD.vedi(pz + al, None, [dict(az=195, el=8, centro=tuple(c), alto=.6, nome=n), dict(az=20, el=3, centro=tuple(d), alto=.8, nome=n), dict(az=75, el=3, centro=tuple(d), alto=.9, nome=n)], posa=ps, w=480, h=480, ritorna=True, corpo=False)
VD.foglio([im[k + 3 * i] for k in range(3) for i in range(4)], 'prove/sto_vita.png', 4)
