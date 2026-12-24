import sys; from mosse_leggeri import *
# leggeri_zoom.py L1 .25,.37,.46 "(180,90)" [arm]
M = fatta(sys.argv[1]); t = [float(x) for x in sys.argv[2].split(',')]; v = eval(sys.argv[3]); a = len(sys.argv) > 4
if a: from parti_io import altri; P = altri('_nessuno'); print([p.nome for p in P][:3], len(P))
foglio(M, f'prove/ani_leggeri_z_{sys.argv[1]}{"_arm" if a else ""}.png', t=t, viste=v, w=300, h=360, alto=2.55, cy=1.05, **(dict(pezzi=P, spada=False) if a else {}))
