from mosse_pesanti import *
from parti_io import altri
import time
# pesanti_arm.py uscita "H:.3,.5;Block:0" viste w h
pz = altri('_nessuno'); out = sys.argv[1]; vs = eval(sys.argv[3]) if len(sys.argv) > 3 else ((180, 12),); w, h = (int(x) for x in sys.argv[4:6]) if len(sys.argv) > 5 else (260, 320)
for q in sys.argv[2].split(';'):
    n, t = q.split(':'); M = TUTTE[n](); M.armatura(); foglio(M, f'prove/ani_pesanti_arm_{out}_{n}.png', t=[float(x) for x in t.split(',')], viste=vs, w=w, h=h, pezzi=pz, spada=False, scia=False)
