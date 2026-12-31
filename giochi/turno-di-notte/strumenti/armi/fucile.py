"""Fucile d'assalto «Primario». Parte da «AR15 finsher» (Objaverse, CC BY 4.0): via i marchi, texture riunite in un atlante solo, spigoli consumati, incisioni dell'ospedale, ottica col punto rosso."""
from comune import *
r = carica('ar15_finsher'); trasforma(r, telaio((0, -1, 0), (0, 0, 1))); A = np.concatenate([verti(o) for o in r.values()]); trasforma(r, Matrix.Translation(-Vector((A.min(0) + A.max(0)) / 2))); ORIGINE = Vector((-.0024, -.104, -.043)); trasforma(r, Matrix.Translation(-ORIGINE))
T = Tela(2048, {'UpperReciever': ('ar15_finsher__UpperReciever', 0, 0, 1024, 0), 'None.002': ('ar15_finsher__None_002', 1024, 0, 1024, 0), 'None.003': ('ar15_finsher__None_003', 0, 1024, 1024, 0), 'TT_checker_1024x1024_UV_GRID.001': ('ar15_finsher__TT_checker_1024x1024_UV_GRID_001', 1024, 1024, 1024, 0)})
for q in ((.900, .295, .928, .50), (.888, .508, .938, .530), (.808, .668, .856, .694), (.605, .50, .645, .522), (.24, .605, .275, .632)): T.via(*q, 'UpperReciever')
for m, l in {'UpperReciever': ((.050, .046, .142, .071), (.796, .156, .840, .171), (.193, .220, .243, .238), (.556, .963, .642, .991), (.186, .370, .232, .392)), 'None.002': ((.510, .545, .616, .580),), 'None.003': ((.606, .590, .636, .695), (.391, .720, .420, .828), (.797, .416, .928, .4535), (.738, .953, .870, .994)), 'TT_checker_1024x1024_UV_GRID.001': ((.786, .746, .904, .814), (.80, .890, .889, .916))}.items():
    for q in l: T.via(*q, m, piatta='n' if m == 'None.003' else True)
P = {}; nomi = list(r)
for n in nomi:
    o = r[n]; mat = o.data.materials[0].name; I = isole(o); V = verti(o); F = o.data.polygons; G = np.full(len(F), 'corpo', object)
    for j in range(I.max() + 1):
        k = np.flatnonzero(I == j); vs = np.unique(np.concatenate([list(F[i].vertices) for i in k])); a, b = V[vs].min(0) + ORIGINE, V[vs].max(0) + ORIGINE; c = (a + b) / 2
        if mat == 'None.003': g = 'caricatore'
        elif mat == 'None.002': g = 'grilletto' if abs(c[1] + .051) < .004 and abs(c[2] + .0085) < .006 and b[2] - a[2] > .025 else 'corpo'
        elif mat == 'UpperReciever':
            g = 'via' if a[2] > .066 and (c[1] < -.06 and b[2] > .095 or c[1] > .27) else 'leva' if a[2] > .066 and b[1] < -.09 else 'carrello' if abs(a[1] + .101) < .004 and abs(b[1] - .047) < .004 else 'corpo'
        else: g = 'corpo'
        G[k] = g
    if mat.startswith('TT'):  # vetri dell'ottica: dove la texture e' celeste o rossa
        u = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2) % 1
        for i, p in enumerate(F): c = u[p.loop_start:p.loop_start + p.loop_total].mean(0); c = (c[0], 1 - c[1]); G[i] = 'lente' if .265 < c[0] < .445 and .28 < c[1] < .49 else 'lente2' if .235 < c[0] < .445 and .575 < c[1] < .75 else G[i]
        V = verti(o); q = np.array([V[list(p.vertices)].mean(0) for p in F]) + np.array(ORIGINE); G[(np.hypot(q[:, 0] + .0008, q[:, 2] - .1165) > .0165) & np.isin(G, ['lente', 'lente2'])] = 'corpo'
    for g in sorted(set(G)):
        if g == 'via': continue
        q = stacca(o, G == g, f'{g}_{mat[:6]}') if (G != g).any() else o
        if q is not o: G = G[G != g]
        q.name = f'{g}_{mat[:6]}'; P.setdefault(g, []).append(q)
print({k: [(o.name, len(o.data.polygons), (verti(o).min(0) + ORIGINE).round(3).tolist(), (verti(o).max(0) + ORIGINE).round(3).tolist()) for o in v] for k, v in P.items()})
for l in P.values():
    for o in l: T.uv(o)
T.mappa([o for l in P.values() for o in l])
# ---- colori e usura ----
T.via3d(.1975, .2115, .1005, .1135, 3, .45); su, giu = T.spigoli(1.4); n1, n2, n3 = T.rumore(.045, 5, 1), T.rumore(.008, 4, 2), T.rumore(.0016, 3, 3); graffi = T.rumore(.02, 4, 4, (1, .08, 1)); me = T.O[..., 2] > .5; ao = T.O[..., 0]
car, ott = T.solo('caricatore'), np.zeros_like(me); ott[1024:, 1024:] = True; lum = T.C.mean(-1); scuro = (lum < .5) & (np.ptp(T.C, axis=-1) < .08) & T.m
T.C[scuro] = (.285 + (T.C[scuro] - .33) * .45) * (.90 + .20 * n1[scuro])[:, None]; T.C[scuro & ~me] *= .66
T.C[..., 2][scuro] *= 1.03
k = np.clip(su * 2.2 * (.25 + 1.2 * n2) - .55, 0, 1) * scuro; nudo = np.array([.40, .395, .385], np.float32) * (.75 + .5 * n2[..., None]); km = (k * me)[..., None]; T.C[:] = T.C * (1 - km) + nudo * km; kp = (k * ~me)[..., None] * .55; T.C[:] = T.C * (1 - kp) + np.array([.23, .225, .22]) * kp  # alluminio nudo sugli spigoli di metallo, plastica lucidata su quelli di plastica
g = np.clip((graffi - .80) * 6, 0, 1) * np.clip((n1 - .45) * 3, 0, 1) * scuro * .5; T.C[:] = T.C * (1 - g[..., None] * .6) + .30 * g[..., None] * .6
polv = np.clip(giu * 1.4 + (n1 - .62) * 1.6, 0, 1) * .16; T.C[:] = T.C * (1 - polv[..., None]) + np.array([.205, .19, .17]) * polv[..., None]
T.C[car] *= (.80 + .25 * n1[car])[:, None]; T.C[:] *= (.62 + .38 * np.clip(ao, 0, 1))[..., None]
ru = T.O[..., 1]; ru[:] = np.clip(ru * .95 + (n1 - .5) * .16 + polv * .5 - k * .16 - g * .08, .16, 1); ru[scuro & me] = np.clip(ru[scuro & me], .30, .8)
w = T.grana(np.where(me, .022, .075)[..., None][..., 0]); ru[:] = np.clip(ru + w * .03, .16, 1); T.C[(T.C[..., 0] > .35) & (np.ptp(T.C, axis=-1) > .25)] = .12
T.scrivi('PRIMARIO', -.055 - ORIGINE.y + .085, .020 - ORIGINE.z - .032, .0052, -1); T.scrivi('CAL. 5,56   S.E. 0417', -.055 - ORIGINE.y + .085, .020 - ORIGINE.z - .0385, .0026, -1)
T.salva('fucile')
for g, l in P.items():
    for o in l: materiale(o, 'fucile' if not g.startswith('lente') else 'lente')
V = lambda g: np.concatenate([verti(o) for o in P[g]]); ot = np.concatenate([verti(o) for g in P if g.startswith('lente') for o in P[g]]); dl = V('lente'); asse = [float((dl[:, i].min() + dl[:, i].max()) / 2) for i in (0, 2)]; C = V('corpo'); bocca = C[:, 1].max(); t = V('grilletto'); print('ottica', asse, 'bocca', bocca, 'lenti', {g: (V(g).min(0).round(4).tolist(), V(g).max(0).round(4).tolist()) for g in P if g.startswith('lente')})
m = C[C[:, 1] > bocca - .02]; cx, cz = (m[:, 0].min() + m[:, 0].max()) / 2, (m[:, 2].min() + m[:, 2].max()) / 2; yr = min(V(g)[:, 1].min() for g in P if g.startswith('lente')); ya = max(V(g)[:, 1].max() for g in P if g.startswith('lente')); c = V('carrello')
PUNTI = dict(bocca=gioco((cx, bocca, cz)), mirino_dietro=gioco((asse[0], yr, asse[1])), mirino_davanti=gioco((asse[0], ya, asse[1])), ottica=dict(centro=gioco((asse[0], ya, asse[1])), raggio=round(float((ot[:, 0].max() - ot[:, 0].min()) / 2), 5)), espulsione=gioco((c[:, 0].max(), (c[:, 1].min() + c[:, 1].max()) / 2 + .02, (c[:, 2].min() + c[:, 2].max()) / 2)),
             corse=dict(carrello=[0, 0, .070], leva=[0, 0, .075], grilletto_perno=gioco((0, float(t[:, 1].mean()), float(t[:, 2].max()) - .002)), grilletto_gradi=14, caricatore_asse=[0, -1, 0]))
scrivi_modello('fucile', P, {'fucile': pbr('fucile'), 'lente': dict(tinta=[.10, .14, .16], ruvido=.05, metallo=0, alfa='sfuma')}, PUNTI); print(PUNTI)
