import json, glob; from mosse_leggeri import *
D = {}
for f in glob.glob(CAV + '/ws/mosse/*.json'):
    g = os.path.basename(f)[:-5]
    for n in json.load(open(f)): D[n] = g
for b, l in (('RunAtk', ('Run', 'Sprint')), ('RollAtk', ('Roll',))):
    B = leggi('leggeri', b)
    for n in l:
        if n not in D: print('manca', n); continue
        A = leggi(D[n], n); t = [0] if n != 'Roll' else [A.ev.get('cancel', .5), A.ev.get('cancel', .5) - .08, A.dur]
        for x in t:
            print(n, round(x, 2), '->', b, *salto(A, x, B)); q = A.istante(x); R, P = q.mondo(); print('   piedi', {k: np.round(P[k + 'Foot'][0] - P['Hips'][0], 2).tolist() for k in ('Left', 'Right')}, 'bacino y', round(q.p[0, 1], 2)); r = B.istante(0); R, P = r.mondo(); print('   miei ', {k: np.round(P[k + 'Foot'][0] - P['Hips'][0], 2).tolist() for k in ('Left', 'Right')}, round(r.p[0, 1], 2))
        foglio(A, f'prove/ani_leggeri_in_{n}.png', t=[x for x in t] + ([.1] if n != 'Roll' else []), viste=(90, 180), w=240, h=300); foglio(B, f'prove/ani_leggeri_in_{b}.png', t=[0, .06], viste=(90, 180), w=240, h=300)
