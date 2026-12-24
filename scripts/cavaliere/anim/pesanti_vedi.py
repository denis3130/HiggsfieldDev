# pesanti_vedi.py <mossa> <uscita> [t1,t2..] [viste] [w] [h] : foglio + numeri
from mosse_pesanti import *
n, out = sys.argv[1:3]; t = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] != '-' else None; vs = eval(sys.argv[4]) if len(sys.argv) > 4 else (180, -90, 35); w, h = (int(x) for x in sys.argv[5:7]) if len(sys.argv) > 6 else (190, 240)
M = TUTTE[n](); d = difetti(M); print(d); p = profilo(M); print(p['picchi']); print([v for _, v in p['curva']]); print(passi(M)); foglio(M, f'prove/ani_pesanti_{out}.png', 10, t=t, viste=vs, w=w, h=h)
