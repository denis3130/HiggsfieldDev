"""Fucile a pompa «Barella 12». Parte da «MR133 anim» di VITALIY MARUSEV (Objaverse, CC BY 4.0): via il marchio, texture raddoppiate, legno consumato, acciaio brunito con la brunitura andata via sugli spigoli."""
from comune import *
r = carica('mr133_anim'); car = [r.pop(k) for k in list(r) if k.startswith('Object001')][0]; print('cartuccia', verti(car).min(0), verti(car).max(0))
S = Matrix.Scale(.00324, 4) @ telaio((0, -1, 0), (0, 0, 1)); trasforma(r, S); A = np.concatenate([verti(o) for o in r.values()]); C0 = Vector((A.min(0) + A.max(0)) / 2); trasforma(r, Matrix.Translation(-C0)); ORIGINE = Vector((0, -.226, .010)); trasforma(r, Matrix.Translation(-ORIGINE))
MT = '07_-_Default'; mc = car.data.materials[0].name
T = Tela(2048, {MT: ('mr133_anim__07___Default', 0, 0, 2048, 1)}); print([o.data.materials[0].name for o in r.values()])
T.posti = {o.data.materials[0].name: T.posti[MT] for o in r.values()}; M0 = next(iter(T.posti))
T.via(.312, .452, .338, .505, M0, 4); T.via(.830, .068, .856, .125, M0, 4)
P = {}
for n in list(r):
    o = r[n]; g = 'corpo' if '123' in n else 'elevatore' if '122' in n else 'grilletto' if '133' in n else 'carrello'
    if g == 'corpo':  # il tubo di prolunga e le viti piccole restano; via l'anello della cinghia sotto il calcio (la mano ci passa)
        I = isole(o); V = verti(o); F = o.data.polygons; G = np.zeros(len(F), bool)
        for j in range(I.max() + 1):
            k = np.flatnonzero(I == j); vs = np.unique(np.concatenate([list(F[i].vertices) for i in k])); a, b = V[vs].min(0) + ORIGINE, V[vs].max(0) + ORIGINE
            if b[1] < -.37 and b[2] < -.035: G[k] = True
        q = stacca(o, G, 'via'); bpy.data.objects.remove(q)
    o.name = g; P.setdefault(g, []).append(o)
for l in P.values():
    for o in l: T.uv(o)
T.mappa([o for l in P.values() for o in l]); su, giu = T.spigoli(2.2); n1, n2, n3 = T.rumore(.05, 5, 1), T.rumore(.007, 4, 2), T.rumore(.0015, 3, 3); graffi = T.rumore(.02, 4, 4, (1, .07, 1)); venat = T.rumore(.012, 4, 6, (1, .10, 1)); me = T.O[..., 2] > .5; ao = np.clip(T.O[..., 0], 0, 1); mx = T.C.max(-1); mn = T.C.min(-1); sat = (mx - mn) / np.maximum(mx, .02)
legno = (sat > .42) & (T.C[..., 0] > T.C[..., 2] * 1.35) & (T.C[..., 0] > .12) & T.m; legno = cv2.morphologyEx(legno.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) > 0; gomma = T.m & ~legno & (mx < .13); acc = T.m & ~legno & ~gomma; print('legno', legno[T.pieno].mean().round(2), 'gomma', gomma[T.pieno].mean().round(2), 'acciaio', acc[T.pieno].mean().round(2), 'metallo', me[T.pieno].mean().round(2), 'col acc', T.C[acc].mean(0), 'legno', T.C[legno].mean(0))
lum = T.C.mean(-1); vivo = np.clip((lum - .30) / .25, 0, 1) * acc  # bianco dove la brunitura e' gia' consumata nell'originale
# acciaio brunito: nero-blu, che si scopre sugli spigoli e dove passano le mani
b = np.array([.215, .220, .232], np.float32) * (.86 + .28 * n1[..., None]); nudo = np.array([.50, .49, .47], np.float32) * (.78 + .40 * n2[..., None]); k = np.clip(vivo * (.55 + .9 * n2) - .18 + np.clip(su * 1.8 * n2 - .45, 0, 1), 0, 1) * acc; g = np.clip((graffi - .82) * 7, 0, 1) * np.clip((n1 - .40) * 3, 0, 1) * acc
C = b * (1 - k[..., None]) + nudo * k[..., None]; C = C * (1 - .45 * g[..., None]) + .42 * .45 * g[..., None]; rug = np.clip((n1 - .70) * 4, 0, 1) * giu * acc; C = C * (1 - .5 * rug[..., None]) + np.array([.26, .15, .09]) * .5 * rug[..., None]; T.C[acc] = C[acc]
L = T.C[legno]; gr = L.mean(-1, keepdims=True); L = gr + (L - gr) * .78; L = L * np.array([.80, .84, .88]) * (.74 + .42 * venat[legno])[:, None]; us = np.clip(su[legno] * 1.6 * n2[legno] - .3, 0, 1)[:, None]; L = L * (1 - us * .6) + np.array([.52, .36, .22]) * us * .6; sp = np.clip((n1[legno] - .62) * 2.2, 0, .5)[:, None]; T.C[legno] = L * (1 - sp) + np.array([.12, .08, .055]) * sp
T.C[gomma] = (.075 + .05 * n1[gomma])[:, None]; T.C[:] *= (.55 + .45 * ao)[..., None]
R = T.O[..., 1]; M = T.O[..., 2]; R[acc] = np.clip(.40 + .20 * n1 - .10 * k + .10 * rug + .05 * n3, .22, .8)[acc]; R[legno] = np.clip(.50 + .16 * n1 + .16 * venat - .10 * su, .32, .85)[legno]; R[gomma] = .82; M[acc] = np.clip(1 - rug * .8, 0, 1)[acc]; M[legno | gomma] = 0
w = T.grana(np.where(acc, .030, .05)); T.scava((1 - venat) * legno, .10)
T.scrivi('BARELLA 12', .105, .041, .0070, -1); T.scrivi('CAL. 12  -  OSP. S. ELVIRA  -  N. 0231', .105, .0325, .0030, -1); T.scrivi('CAL. 12', .27, .055, .0040, -1)
T.salva('pompa')
for l in P.values():
    for o in l: materiale(o, 'pompa')
# cartucce: bossolo rosso, fondello d'ottone (forme al tornio, misure vere: 18,5 mm x 70)
def cartuccia(nome, dove=None, chiusa=True):
    R_ = .01015; o1 = nuovo(nome, tubo([(0, 0), (0, .0111), (.0016, .0112), (.0018, R_), (.0135, R_), (.0140, R_ * .985)], 28), 'ottone'); o2 = nuovo(nome, tubo([(.0135, R_ * .985), (.0600, R_ * .975), (.0638, R_ * .93), (.0648, R_ * .80), (.0640, R_ * .70), (.0628, .0001)], 28), 'bossolo'); o3 = nuovo(nome, tubo([(-.0002, 0), (-.0002, .0031), (.0004, .0034)], 16), 'rame'); return [o1, o2, o3]
P['cartuccia'] = cartuccia('cartuccia')
V = lambda g: np.concatenate([verti(o) for o in P[g]]); c = V('corpo'); bocca = c[:, 1].max(); m = c[c[:, 1] > bocca - .004]; cx, cz = (m[:, 0].min() + m[:, 0].max()) / 2, (m[:, 2].min() + m[:, 2].max()) / 2; t = V('grilletto'); s = V('carrello'); el = V('elevatore')
pm = s[s[:, 1] > .32]; print('bocca', bocca, cx, cz, 'grilletto', t.min(0), t.max(0), 'pompa', pm.min(0), pm.max(0), 'otturatore', s[s[:, 1] < .23].min(0), s[s[:, 1] < .23].max(0), 'elevatore', el.min(0), el.max(0)); top = c[(np.abs(c[:, 0] - cx) < .003)]
for y0 in (.03, .06, .10, .14, .18, .30, .50, .60, .70, bocca - .012): q = top[np.abs(top[:, 1] - y0) < .02]; print('  profilo in alto a y', round(y0, 2), q[:, 2].max().round(4) if len(q) else None)
mir = top[top[:, 1] > bocca - .03]; zm = mir[:, 2].max(); ym = float(mir[mir[:, 2] > zm - .0008][:, 1].mean()); dietro = top[(top[:, 1] > .02) & (top[:, 1] < .17)]; print('mirino', ym, zm)
P['corpo'].append(nuovo('mirino', tubo([(-.0018, 0), (-.0018, .0011), (.0018, .0011), (.0018, 0)], 14), 'ottone', sposta=(cx, ym, zm + .0004)))
PUNTI = dict(bocca=gioco((cx, bocca, cz)), mirino_dietro=gioco((cx, .055, zm + .0012)), mirino_davanti=gioco((cx, ym, zm + .0012)), espulsione=gioco((.017, .165, cz - .002)), sportello=gioco((0, .165, float(el[:, 2].min()))), pompa=gioco(((pm[:, 0].min() + pm[:, 0].max()) / 2, (pm[:, 1].min() + pm[:, 1].max()) / 2, (pm[:, 2].min() + pm[:, 2].max()) / 2)),
             corse=dict(carrello=[0, 0, .092], elevatore_perno=gioco((0, float(el[:, 1].min()) + .006, float(el[:, 2].max()) - .004)), elevatore_gradi=11, grilletto_perno=gioco((0, float(t[:, 1].mean()), float(t[:, 2].max()) - .004)), grilletto_gradi=13))
scrivi_modello('pompa', P, {'pompa': pbr('pompa'), 'ottone': dict(tinta=[.72, .46, .16], ruvido=.30, metallo=1), 'rame': dict(tinta=[.66, .30, .17], ruvido=.32, metallo=1), 'bossolo': dict(tinta=[.42, .022, .018], ruvido=.38, metallo=0)}, PUNTI); print(PUNTI)
