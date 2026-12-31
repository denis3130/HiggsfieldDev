"""Modelli liberi scaricati (Objaverse, CC BY): se ne prende solo la forma. Li legge, li raddrizza, li alleggerisce e li taglia
in pezze con le uv in metri; colori, scritte e usura li rifa' la pittura come per gli altri arredi."""
import math
import numpy as np, trimesh, xatlas, fast_simplification
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from forme import _p
CARTELLA = '/opt/asset/arredi_vari/cand/'


def leggi(nome):
    """[(nome della parte, vertici, triangoli, colore 0..255 e punto della foto (u, v dall'alto) di ogni faccia)] negli assi di Blender (z in alto)."""
    S = trimesh.load(f'{CARTELLA}{nome}.glb', process=False); out = []
    for nodo in S.graph.nodes_geometry:
        M, g = S.graph[nodo]; m = S.geometry[g]; V = trimesh.transform_points(m.vertices, M); F = np.asarray(m.faces); C = np.full((len(F), 3), 128.); u = np.zeros((len(F), 2)); t = getattr(m.visual.material, 'baseColorTexture', None)
        if t is not None: im = np.asarray(t.convert('RGB'), float); h, w = im.shape[:2]; u = m.visual.uv[F].mean(1) * [1, -1] % 1; C = im[np.clip((u[:, 1] * h).astype(int), 0, h - 1), np.clip((u[:, 0] * w).astype(int), 0, w - 1)]
        out.append((nodo, V[:, [0, 2, 1]] * [1, -1, 1], F, C, u))
    return out


def salda(V, F, tol=1e-4):
    """Unisce i vertici che stanno nello stesso punto e toglie le facce vuote o doppie. Il terzo valore dice quali facce restano."""
    _, i, inv = np.unique(np.round(V / tol).astype(np.int64), axis=0, return_index=True, return_inverse=True); F = inv.reshape(-1)[F]; q = np.flatnonzero((F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])); k = np.sort(np.unique(np.sort(F[q], 1), axis=0, return_index=True)[1]); return V[i], F[q[k]], q[k]


def parti(V, F, tol=1e-4):
    """Divide un modello nei suoi pezzi staccati, dal piu' fitto al piu' leggero: [(vertici, triangoli)]."""
    V, F, _ = salda(V, F, tol); A = coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(V), len(V))); g = connected_components(A, False)[1][F[:, 0]]; L = []
    for k in np.unique(g): f = F[g == k]; i, inv = np.unique(f, return_inverse=True); L.append((V[i], inv.reshape(-1, 3)))
    return sorted(L, key=lambda q: -len(q[1]))


def alleggerisci(V, F, n, tol=1e-4):
    V, F = salda(V, F, tol)[:2]
    if len(F) <= n: return V, F
    V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_count=int(n), agg=4)[:2]; return salda(np.asarray(V, float), np.asarray(F, int), tol)[:2]


def pezze(V, F, gradi=42, su='auto', costo=2.5, **k):
    """Taglia una superficie in isole piatte: spigolo vivo dove le facce piegano piu' di `gradi`, uv in metri e dritte (v verso l'alto)."""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); a = np.linalg.norm(n, axis=1); F, n, a = F[a > 1e-12], n[a > 1e-12], a[a > 1e-12]; u = n / a[:, None]; m = len(F); ang = F.reshape(-1); f = np.repeat(np.arange(m), 3); o = np.argsort(ang, kind='stable'); inizio = np.searchsorted(ang[o], np.arange(len(V) + 1)); N = np.empty((m * 3, 3)); soglia = math.cos(math.radians(gradi))
    for v in range(len(V)):   # normale di ogni angolo: media delle facce vicine che non fanno spigolo
        c = o[inizio[v]:inizio[v + 1]]
        if len(c): g = f[c]; w = (u[g] @ u[g].T > soglia) * a[g][None]; q = w @ u[g]; N[c] = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    _, i, inv = np.unique(np.c_[ang, np.round(N * 200).astype(int)], axis=0, return_index=True, return_inverse=True); P2, N2, F2 = V[ang[i]], N[i], inv.reshape(-1, 3)
    A = xatlas.Atlas(); A.add_mesh(P2.astype(np.float32), F2.astype(np.uint32), N2.astype(np.float32)); c = xatlas.ChartOptions(); c.max_cost = costo; c.max_iterations = 2; c.normal_seam_weight = 4; p = xatlas.PackOptions(); p.texels_per_unit = 100; p.rotate_charts = False; p.create_image = False; A.generate(c, p); vm, T, U = A[0]; ch = A.get_mesh_vertex_assignment(0)[1]; U = U * [A.width, A.height]; P, N = P2[vm], N2[vm]; T = T.astype(int); L = []
    for q in np.unique(ch[T[:, 0]]):
        t = T[ch[T[:, 0]] == q]; i, inv = np.unique(t, return_inverse=True); t = inv.reshape(-1, 3); x, y, z = P[i], U[i].astype(float), N[i]; e1, e2, d1, d2 = x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]], y[t[:, 1]] - y[t[:, 0]], y[t[:, 2]] - y[t[:, 0]]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; nn = np.cross(e1, e2); area = np.linalg.norm(nn, axis=1)
        if abs(det).sum() < 1e-9: continue
        if det.sum() < 0: y[:, 0] *= -1; d1[:, 0] *= -1; d2[:, 0] *= -1; det = -det
        s = math.sqrt(area.sum() / abs(det).sum()); ok = np.abs(det) > 1e-9; w = area[ok] / det[ok]; Tu = ((e1[ok] * d2[ok, 1:2] - e2[ok] * d1[ok, 1:2]) * w[:, None]).sum(0); Tv = ((e2[ok] * d1[ok, :1] - e1[ok] * d2[ok, :1]) * w[:, None]).sum(0); m = nn.sum(0) / max(area.sum(), 1e-12); alto = np.array([0, 1., 0]) if abs(m[2]) > .75 else np.array([0, 0, 1.]); alto = alto if su == 'auto' else np.asarray(su, float)
        b = np.array([alto @ Tu, alto @ Tv]); b = b / np.linalg.norm(b) if np.linalg.norm(b) > 1e-9 else np.array([0, 1.]); y = np.stack([y[:, 0] * b[1] - y[:, 1] * b[0], y[:, 0] * b[0] + y[:, 1] * b[1]], 1) * s; y -= (y.min(0) + y.max(0)) / 2; L.append(_p(x, z, y, t, **k))
    return L
