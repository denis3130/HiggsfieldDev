import sys; from mosse_leggeri import *; from mosse_leggeri import _fatte
m = {n: leggi('leggeri', n) for n in ('L1', 'L2', 'L3', 'RollAtk')}
for v in m.values(): a = np.array(v.ev['avanza']); v.strada = np.stack([0 * v.t, 0 * v.t, np.interp(v.t, np.arange(len(a)) / 30, a)], 1)
q = sys.argv[1]; C = catena((m['L1'], .50), (m['L2'], .46), (m['L3'], .72), (m['L1'], None), sfuma=.12) if q == 'A' else catena((m['RollAtk'], .46), (m['L2'], .46), (m['L3'], None), sfuma=.12)
C.strada = np.zeros((C.T, 3)); C.ev = {}; misure(C, 'catena' + q)
if len(sys.argv) > 2:
    n = 26; t = np.linspace(.1, C.dur, n)
    for k in range(2): foglio(C, f'prove/ani_leggeri_catena{q}{k}.png', t=t[k * 13:k * 13 + 13], viste=((180, 12), 90), w=180, h=235, alto=2.8, cy=1.1)
