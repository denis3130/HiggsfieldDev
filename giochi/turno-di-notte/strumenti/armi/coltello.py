"""Coltello. Parte da un modello di Tristan Gybels (Objaverse «coltello_tristan», CC BY 4.0): via marchio e laccio, lama lucidata sul filo, manico in micarta scura."""
from comune import *
r = carica('coltello_tristan'); [bpy.data.objects.remove(r.pop(k)) for k in list(r) if k.startswith('Bracelet')]; A = np.concatenate([verti(o) for o in r.values()]); print({k: (verti(o).min(0).round(1).tolist(), verti(o).max(0).round(1).tolist()) for k, o in r.items()}, 'misure', np.ptp(A, 0))
B = next(o for k, o in r.items() if k.startswith('Blade')); H = np.concatenate([verti(o) for k, o in r.items() if not k.startswith('Blade')]); V = verti(B); c = A.mean(0); u, s, vt = np.linalg.svd(V - V.mean(0), full_matrices=False); lungo, largo, piatto = vt; hc = H.mean(0); lungo = lungo * np.sign((V.mean(0) - hc) @ lungo); print('assi', lungo, largo, piatto, s)
trasforma(r, telaio(lungo, -largo)); A = np.concatenate([verti(o) for o in r.values()]); k = .292 / np.ptp(A[:, 1]); trasforma(r, Matrix.Scale(k, 4)); H = np.concatenate([verti(o) for q, o in r.items() if not q.startswith('Blade')]); hm = (H.min(0) + H.max(0)) / 2; trasforma(r, Matrix.Translation(-Vector(hm)))
m = B.data.materials[0].name; T = Tela(1024, {m: ('coltello_tristan__Material_26', 0, 0, 1024, 0)}); T.posti = {o.data.materials[0].name: T.posti[m] for o in r.values()}
for q in ((.484, .084, .531, .127), (.396, .018, .482, .040), (.278, .002, .315, .024)): T.via(*q, m, 2)
P = {'lama': []}
for n, o in r.items(): o.name = ('lama' if n.startswith('Blade') else 'manico') + n[-3:]; P['lama'].append(o)
for o in P['lama']: T.uv(o)
T.mappa(P['lama'], 6); su, giu = T.spigoli(1.2); n1, n2 = T.rumore(.03, 5, 1), T.rumore(.005, 4, 2); man = T.solo('manico'); ao = np.clip(T.O[..., 0], 0, 1); print('luce lama', T.C[T.pieno & ~man].mean(0), 'manico', T.C[T.pieno & man].mean(0), 'metallo', T.O[..., 2][T.pieno & ~man].mean(), T.O[..., 2][T.pieno & man].mean())
lam = T.m & ~man; lum = T.C.mean(-1, keepdims=True); L = (lum - .20) * 1.7 + .36; L = np.clip(L * (.86 + .28 * n1[..., None]), .10, .75) * np.array([1., .995, .98]); sp = np.clip((n1 - .60) * 2.6, 0, .7)[..., None] * np.clip(1.2 - lum * 2.2, 0, 1); L = L * (1 - sp) + np.array([.20, .13, .09]) * sp; T.C[lam] = L[lam]; T.O[..., 2][lam] = np.clip(1 - sp[..., 0] * .8, 0, 1)[lam]; T.O[..., 1][lam] = np.clip(.30 + .22 * n2 + .25 * sp[..., 0], .2, .8)[lam]; T.C[man] *= .78; T.C *= (.6 + .4 * ao)[..., None]; T.grana(np.where(man, .05, .02))
T.salva('coltello'); [materiale(o, 'coltello') for o in P['lama']]; V = verti(P['lama'][0]); A = np.concatenate([verti(o) for o in P['lama']]); print('misure', A.min(0), A.max(0))
scrivi_modello('coltello', P, {'coltello': pbr('coltello')}, dict(punta=gioco((0, float(A[:, 1].max()), 0)), manico=gioco((0, 0, 0))))
