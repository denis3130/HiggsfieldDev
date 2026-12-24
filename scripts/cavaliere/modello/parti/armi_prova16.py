"""cerca finestra dei pesi e svasatura delle lame davanti 3 e 4 perche' coscia e brache non le buchino (visto da fuori, con tutte le lame e le scarselle)"""
import sys, os, copy, itertools; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE, busto as BU
from raggi import Raggi
from lamiera import liscio, campana
tutti = IO.leggi('busto'); gam = IO.leggi('gambe'); bus = [p for p in tutti if p.nome.startswith(('bus_falda', 'bus_scarsella', 'bus_panz'))]
POSE = [('Idle', 1., 3), ('Guardia', 1., 4), ('Guardia', 4.5, 4), ('Block', 1., 1.5), ('Block', .4, 1), ('Walk', 0., 2), ('Walk', .3, 2), ('Walk', .6, 2), ('Walk', .9, 2), ('Run', 0., 2), ('Run', .37, 2), ('Run', .5, 2), ('Run', .12, 2), ('Sprint', .1, 1), ('Sprint', .45, 1), ('StrafeL', .5, 2), ('StrafeR', .5, 2), ('WalkBack', .5, 2), ('L1', .35, .5), ('L2', .35, .5)]
th = np.radians(np.arange(-100, 101, 4.)); zz = np.arange(.925, 1.105, .010); A, Z = np.meshgrid(th, zz, indexing='ij'); D = np.stack([-np.sin(A), np.cos(A), 0 * A], -1).reshape(-1, 3); O = np.stack([0 * A, 0 * A + M.Y0, Z], -1).reshape(-1, 3) - D * .45
casi = []
for m, t, pe in POSE:
    MM = AM.matrici(m, t); H = MM['Hips']; loc = lambda V, H=H: (V - H[:3, 3]) @ H[:3, :3]; Vg, Tg, cg = AM.maglia(gam, MM); hg = Raggi(loc(Vg), Tg).distanza(O, D, .42); casi.append((m, t, pe, MM, loc, hg))
VEC = (.0125, 73, 14, 1.022, .985)
def fl(a, z, p): return p[0] * campana(np.abs(a), p[1], p[2]) * liscio(z, p[3], p[4])
def prova(v3, v4, f):
    q = []
    for p in bus:
        if p.nome in ('bus_falda_dav3', 'bus_falda_dav4'):
            p = copy.copy(p); a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0))); d = fl(a, p.V[:, 2], f) - fl(a, p.V[:, 2], VEC); p.V = p.V + np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a)), 0 * a], -1) * d[:, None]; p.W = {}; BU.pesi_vita(p, v3 if p.nome.endswith('3') else v4)
        q.append(p)
    tot, det = 0, []
    for m, t, pe, MM, loc, hg in casi:
        Vb, Tb, _ = AM.maglia(q, MM); db = Raggi(loc(Vb), Tb).distanza(O, D, .45); b = np.isfinite(hg) & (hg < db - .0005) & np.isfinite(db); n = int(b.sum()); tot += n * pe; det.append(f'{m}{t}:{n}' if n else '')
    return tot, ' '.join(x for x in det if x)

def dove(v3, v4, f, poseq):
    q = []
    for p in bus:
        if p.nome in ('bus_falda_dav3', 'bus_falda_dav4'):
            p = copy.copy(p); a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0))); d = fl(a, p.V[:, 2], f) - fl(a, p.V[:, 2], VEC); p.V = p.V + np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a)), 0 * a], -1) * d[:, None]; p.W = {}; BU.pesi_vita(p, v3 if p.nome.endswith('3') else v4)
        q.append(p)
    for m, t, pe, MM, loc, hg in casi:
        if m not in poseq: continue
        Vb, Tb, cb = AM.maglia(q, MM); R = Raggi(loc(Vb), Tb); db = R.distanza(O, D, .45); b = np.isfinite(hg) & (hg < db - .0005) & np.isfinite(db); h = R.sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); Vg, Tg, cg = AM.maglia(gam, MM); hh = Raggi(loc(Vg), Tg).sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1)
        print(m, t); vis = {}
        for i in np.where(b)[0]: vis.setdefault((gam[cg[hh['primID'][i]]].nome, q[cb[h['primID'][i]]].nome), []).append((int(round(np.degrees(A.ravel()[i]))), round(float(Z.ravel()[i]), 2), int((db[i] - hg[i]) * 1000)))
        for k, v in vis.items(): print('   ', k, v[:14])

import lamiera
VEN = ((.70, 100, 82), (1., 100, 84), (.021, 73, 22, 1.040, .985))
def lat(p, k, su, giu):
    """scarsella di lato: k = quanto segue la coscia, su/giu = quanto si scosta in alto e in basso"""
    p = copy.copy(p); a = np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0)); t = np.clip((.972 - p.V[:, 2]) / .13, 0, 1); p.V = p.V + np.stack([np.sin(a), -np.cos(a), 0 * a], -1) * (su + (giu - su) * t)[:, None]; p.W = {}; return p.pesi(Hips=0 * a + 1 - k, RightScarsella=0 * a + k)
base = []
for p in bus:
    if p.nome in ('bus_falda_dav3', 'bus_falda_dav4'):
        v3, v4, f_ = VEN; p = copy.copy(p); a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0))); d = fl(a, p.V[:, 2], f_) - fl(a, p.V[:, 2], VEC); p.V = p.V + np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a)), 0 * a], -1) * d[:, None]; p.W = {}; BU.pesi_vita(p, v3 if p.nome.endswith('3') else v4)
    base.append(p)
def prova2(k, su, giu, ps=None):
    q = [lat(p, k, su, giu) if p.nome == 'bus_scarsella_lat' else p for p in base]; tot, det = 0, []
    for m, t, pe, MM, loc, hg in casi:
        Vb, Tb, cb = AM.maglia(q, MM); R = Raggi(loc(Vb), Tb); db = R.distanza(O, D, .45); h = R.sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); chi = np.array([q[cb[i]].nome == 'bus_scarsella_lat' if i >= 0 else False for i in h['primID']]); b = np.isfinite(hg) & (hg < db - .0005) & np.isfinite(db) & chi; n = int(b.sum()); tot += n * pe; det.append(f'{m}{t}:{n}' if n else '')
        if ps and m in ps: Vg, Tg, cg = AM.maglia(gam, MM); hh = Raggi(loc(Vg), Tg).sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); print(m, t, [(gam[cg[hh['primID'][i]]].nome, int(round(np.degrees(A.ravel()[i]))), round(float(Z.ravel()[i]), 2), int((db[i] - hg[i]) * 1000)) for i in np.where(b)[0]])
    return tot, ' '.join(x for x in det if x)
r = []
for k, su, giu in itertools.product((0., .3, .5, .7), (0., .003), (0., .008, .016, .024)): t, d = prova2(k, su, giu); r.append((t, (k, su, giu), d))
r.sort(key=lambda x: x[0]); [print(x) for x in r[:10]]; print([x for x in r if x[1] == (0., 0., 0.)])
prova2(*r[0][1], ('Guardia', 'StrafeR', 'Block'))
