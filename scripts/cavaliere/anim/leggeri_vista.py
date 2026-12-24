# leggeri_vista.py NOME tempi viste nome_uscita [arm] [w,h]   (rilegge le mosse salvate: veloce)
import sys, time; from mosse import *
n, t, v, o = sys.argv[1], [float(x) for x in sys.argv[2].split(',')], eval(sys.argv[3]), sys.argv[4]; a = 'arm' in sys.argv; M = leggi('leggeri', n); k = {}
if a: from parti_io import altri; k = dict(pezzi=altri('_nessuno'), spada=False)
wh = [x for x in sys.argv[5:] if ',' in x]; w, h = eval(wh[0]) if wh else (250, 310)
foglio(M, f'prove/ani_leggeri_{o}.png', t=t, viste=v, w=w, h=h, alto=2.6, cy=1.05, **k)
