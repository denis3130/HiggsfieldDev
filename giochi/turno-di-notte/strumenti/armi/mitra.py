"""Mitraglietta «Sirena 30». Parte da un modello 3D di carabina calibro 9 (Objaverse «saiga9», CC BY 4.0): raddrizzata, via il silenziatore e i marchi, freno di bocca nuovo, texture raddoppiate, ottica col punto rosso."""
from comune import *
r = carica('saiga9'); M = Matrix(np.load('/opt/lab/armi/saiga_M.npy').tolist()); trasforma(r, M); ORIGINE = Vector((0, -.150, -.036)); trasforma(r, Matrix.Translation(-ORIGINE))
A, B = 'Object026_low__0', 'Material_25'; mats = {o.data.materials[0].name for o in r.values()}; print(mats); a = next(m for m in mats if '026' in m); b = next(m for m in mats if '25' in m)
VIA = {'Object009', 'Object022', 'Donut003', 'Cylinder005', 'Cylinder006', 'Cylinder007', 'Object010', 'Object011'}
T = Tela(3072, {a: ('saiga9__Object026_low__0', 0, 0, 2048, 1), b: ('saiga9__Material_25', 2048, 0, 1024, 0)}, 2048)
for q in ((.355, .002, .376, .046), (.353, .072, .377, .142), (.422, .099, .443, .129), (.440, .101, .461, .154), (.407, .234, .419, .294)): T.via(*q, a, 4)
for q in ((.428, .507, .527, .540), (.872, .254, .902, .318), (.062, .864, .085, .930)): T.via(*q, b, 2)
P = {}
for n, o in list(r.items()):
    if n in VIA: bpy.data.objects.remove(o); continue
    g = {'Box026': 'caricatore', 'Object001': 'carrello', 'trigger': 'grilletto', 'Box034': 'lente'}.get(n, 'corpo'); o.name = g + '_' + n; P.setdefault(g, []).append(o)
for l in P.values():
    for o in l: T.uv(o)
T.mappa([o for l in P.values() for o in l]); T.via3d(-.024, .006, .034, .0445); su, giu = T.spigoli(2.0); n1, n2, n3 = T.rumore(.045, 5, 1), T.rumore(.007, 4, 2), T.rumore(.0015, 3, 3); graffi = T.rumore(.02, 4, 4, (1, .07, 1)); me = T.O[..., 2] > .5; ao = np.clip(T.O[..., 0], 0, 1); lum = T.C.mean(-1); lisc = cv2.GaussianBlur(lum, (0, 0), 14); grigio = T.m & (np.ptp(T.C, axis=-1) < .10) & (lum < .62)
print('metallo', me[T.pieno].mean().round(2), 'luce metallo', lum[me & T.pieno].mean().round(3), 'plastica', lum[~me & T.pieno].mean().round(3), 'ruvido', T.O[..., 1][T.pieno].mean().round(2), 'ao', ao[T.pieno].mean().round(2))
base = np.where(me, .275, .150) * (.88 + .24 * n1); det = np.clip((lum - lisc) * 1.15, -.09, .26); C = (base + np.where(me, det, det * .55))[..., None] * np.array([1., .995, .985]); k = np.clip(su * 1.9 * (.2 + 1.2 * n2) - .55, 0, 1); C = C * (1 - (k * me)[..., None] * .8) + np.array([.47, .46, .445]) * (k * me)[..., None] * .8
g = np.clip((graffi - .80) * 7, 0, 1) * np.clip((n1 - .42) * 3, 0, 1); C = C * (1 - .4 * g[..., None]) + .34 * .4 * g[..., None]; pol = np.clip(giu * 1.3 + (n1 - .62) * 1.6, 0, 1) * .10; C = C * (1 - pol[..., None]) + np.array([.21, .195, .175]) * pol[..., None]; T.C[grigio] = C[grigio]
T.C[:] *= (.58 + .42 * ao)[..., None]; R = T.O[..., 1]; R[grigio] = np.clip(R * .90 + (n1 - .5) * .18 - k * .14 + pol * .5, .24, 1)[grigio]; T.grana(np.where(me, .022, .07))
T.scrivi('SIRENA 30', .118, .0905, .0072, -1); T.scrivi('CAL. 9   S.E. 0118', .118, .0830, .0032, -1); T.scrivi('OSPEDALE CIVILE SANTA ELVIRA', .118, .0775, .0026, -1)
T.salva('mitra')
for g_, l in P.items():
    for o in l: materiale(o, 'mitra' if g_ != 'lente' else 'lente')
V = lambda g: np.concatenate([verti(o) for o in P[g]]); c = V('corpo'); bocca = c[:, 1].max(); m = c[c[:, 1] > bocca - .004]; cx, cz = (m[:, 0].min() + m[:, 0].max()) / 2, (m[:, 2].min() + m[:, 2].max()) / 2; print('bocca', bocca, cx, cz, 'raggio', (m[:, 0].max() - m[:, 0].min()) / 2, 'misure', c.min(0), c.max(0))
# freno di bocca al tornio, con le feritoie: anelli e gabbia di quattro barre
rb = .0088; giri = [(-.008, 0), (-.008, rb * .96), (-.006, rb * 1.05), (.010, rb * 1.05), (.0112, rb * .90), (.0140, rb * .90), (.0152, rb * 1.08), (.0215, rb * 1.08), (.0225, rb * .72), (.0275, rb * .72), (.0285, rb * 1.08), (.0335, rb * 1.08), (.0345, rb * .72), (.0395, rb * .72), (.0405, rb * 1.08), (.0470, rb * 1.08), (.0490, rb * .96), (.0490, .0052), (.0300, .0050), (.0300, 0)]
P['corpo'].append(nuovo('freno', tubo(giri, 36), 'brunito', sposta=(cx, bocca, cz)))
import bmesh
for k in range(4):
    a_ = math.pi / 4 + k * math.pi / 2; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, verts=bm.verts, vec=(.0046, .027, .0036)); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.0006, segments=2, affect='EDGES'); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, .0315, rb * .92)); bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(a_, 3, 'Y')); P['corpo'].append(nuovo('barra', bm, 'brunito', sposta=(cx, bocca, cz)))
le = V('lente'); t = V('grilletto'); s = V('carrello'); q = V('caricatore'); print('lente', le.min(0), le.max(0), 'grilletto', t.min(0), t.max(0), 'carrello', s.min(0), s.max(0), 'caricatore', q.min(0), q.max(0)); ox, oz = (le[:, 0].min() + le[:, 0].max()) / 2, (le[:, 2].min() + le[:, 2].max()) / 2; hi = q[q[:, 2] > q[:, 2].max() - .02].mean(0); lo = q[q[:, 2] < q[:, 2].max() - .08]; lo = lo[lo[:, 2] > lo[:, 2].max() - .02].mean(0); ax = lo - hi; ax[0] = 0; ax /= np.linalg.norm(ax); print('asse caricatore', ax)
PUNTI = dict(bocca=gioco((cx, bocca + .049, cz)), mirino_dietro=gioco((ox, float(le[:, 1].min()), oz)), mirino_davanti=gioco((ox, float(le[:, 1].max()), oz)), ottica=dict(centro=gioco((ox, float(le[:, 1].max()), oz)), raggio=round(float((le[:, 0].max() - le[:, 0].min()) / 2), 5)), espulsione=gioco((float(s[:, 0].max()) * .5, float((s[:, 1].min() + s[:, 1].max()) / 2), float(s[:, 2].max()))),
             leva=gioco((float(s[:, 0].max()), float(s[s[:, 0] > s[:, 0].max() - .012][:, 1].mean()), float(s[s[:, 0] > s[:, 0].max() - .012][:, 2].mean()))), corse=dict(carrello=[0, 0, .062], grilletto_perno=gioco((0, float(t[:, 1].mean()), float(t[:, 2].max()) - .003)), grilletto_gradi=14, caricatore_asse=[0, round(float(ax[2]), 4), round(float(-ax[1]), 4)]))
scrivi_modello('mitra', P, {'mitra': pbr('mitra'), 'lente': dict(tinta=[.10, .14, .16], ruvido=.05, metallo=0, alfa='sfuma'), 'brunito': dict(tinta=[.045, .046, .050], ruvido=.40, metallo=.95)}, PUNTI); print(PUNTI)
