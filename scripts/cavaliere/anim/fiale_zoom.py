# fiale_zoom.py (gesti): python anim/fiale_zoom.py Cura presa|bocca|lama "(viste)" t,t,t [alto=.5] [s=nome]: primi piani centrati sulla fondina, sulla bocca o sul pugno destro/lama
import sys; from mosse_fiale import *; import mosse_fiale as F; from fiale_attrezzi import *
arg = lambda k, d: next((type(d)(a[len(k) + 1:]) for a in sys.argv if a.startswith(k + '=')), d)
n, dove, vi, q = sys.argv[1], sys.argv[2], eval(sys.argv[3]), [float(x) for x in sys.argv[4].split(',')]; M = F.FAI[n](); R, P = M.mondo(); b = bocca_w(M); y = fiala_w(M)[0]; o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']); L = arg('lungo', .3)
c = dict(presa=lambda i: P['Fiala2'][i], bocca=lambda i: b[i], mano=lambda i: y[i], lama=lambda i: o[i] + R['Spada'][i][:, 1] * L)[dove]
foglio2(M, f"prove/gesti_{n}_{dove}{arg('s', '')}.jpg", q, vi, w=arg('w', 380), h=arg('h', 380), alto=arg('alto', .5), centro=c, scia=False, ss=arg('ss', 2))
