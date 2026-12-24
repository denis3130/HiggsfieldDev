# raggi.py: raggi veloci con Embree (niente Blender). Raggi(V, F).distanza(origini, direzioni, massimo) -> distanza (inf se non colpisce)
import numpy as np
from embreex import rtcore_scene as RS
from embreex.mesh_construction import TriangleMesh
class Raggi:
    def __init__(s, V, F):
        F = np.asarray(F); F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F; s.V, s.F = np.asarray(V, np.float32), F.astype(np.int32); s.sc = RS.EmbreeScene(); s.m = TriangleMesh(s.sc, s.V, s.F)
    def distanza(s, o, d, massimo=1e9):
        o = np.ascontiguousarray(np.asarray(o, np.float32).reshape(-1, 3)); d = np.ascontiguousarray(np.asarray(d, np.float32).reshape(-1, 3)); r = s.sc.run(o, d, dists=np.full(len(o), massimo, np.float32), query='DISTANCE'); r = np.array(r, float); r[r >= massimo * .99999] = np.inf; return r
    def colpito(s, o, d, massimo): return np.isfinite(s.distanza(o, d, massimo))
    def dentro(s, P, n=5):
        """True se il punto è dentro un volume chiuso (maggioranza su n direzioni, parità dei colpi)"""
        P = np.asarray(P, float); v = np.zeros(len(P)); D = np.random.default_rng(1).normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
        for d in D:
            o = P.copy(); c = np.zeros(len(P), int); viva = np.ones(len(P), bool)
            for _ in range(12):
                t = s.distanza(o[viva], np.tile(d, (viva.sum(), 1)), 10.); k = np.isfinite(t); i = np.where(viva)[0]; c[i[k]] += 1; o[i[k]] += d * (t[k] + 1e-5)[:, None]; viva[i[~k]] = False
                if not viva.any(): break
            v += c % 2
        return v > n / 2
