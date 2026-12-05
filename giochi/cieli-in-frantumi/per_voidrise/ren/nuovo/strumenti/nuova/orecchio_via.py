# orecchio_via.py: takes the old ears off the skin and closes each hole with new skin that continues the side of
# the head (the new ears, orecchio_nuovo.py, are modelled apart and joined on afterwards).
# The old ear is what stands out of a smooth surface fitted to the side of the head around it (thin-plate spline on
# the skin outside an ellipse around the ear) or faces back into the head (the back of the rim, under the lobe); that
# part, grown by a couple of rings, is cut away as one disc. The hole is closed with a fresh disc of triangles: its
# edge laid on a circle by arc length and triangulated there (Triangle, quality mesh, no new points on the edge), the
# inside placed in 3D by bi-Laplacian fairing with the skin around held still, so the new skin continues the side of
# the head smoothly and nothing is projected (seen from the side the edge of the hole crossed itself under the lobe,
# where the skin faces down). The closed skin stays closed. The jaw's edge in front of the ear is never cut.
#   python3 orecchio_via.py [in=pelle_e.npz] [out=pelle_e2.npz]
import os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from scipy.interpolate import RBFInterpolator
import scipy.sparse as sp
import scipy.sparse.linalg as spla
import triangle as tr
DEBUG = os.environ.get('DEBUG')

def ellisse(z, y, zc=0.027, yc=1.604, az=0.024, ay=0.040):
    return ((z - zc) / az) ** 2 + ((y - yc) / ay) ** 2

def adiacenza(T, n):
    I = np.r_[T[:, 0], T[:, 1], T[:, 2]]; J = np.r_[T[:, 1], T[:, 2], T[:, 0]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(n, n)); A = ((A + A.T) > 0).astype(float)
    return A

def spigoli_bordo(T):
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]
    k = np.sort(E, 1); u, inv, cnt = np.unique(k, axis=0, return_inverse=True, return_counts=True)
    return E[cnt[inv] == 1]

def bordo(T):
    """the boundary loop(s) of a triangle set, as ordered vertex lists (each edge once, in the triangles' winding);
    None if a vertex has two ways out (a pinch): the caller grows the set until there is none"""
    Eb = spigoli_bordo(T)
    a_, n_ = np.unique(Eb[:, 0], return_counts=True)
    if (n_ > 1).any(): return None
    nxt = {a: b for a, b in Eb}
    anelli, visti = [], set()
    for a in nxt:
        if a in visti: continue
        L = [a]; visti.add(a); c = nxt[a]
        for _ in range(len(nxt) + 1):
            if c == a: break
            if c in visti: return None
            L.append(c); visti.add(c); c = nxt[c]
        else:
            return None
        anelli.append(L)
    return anelli

def regione_pulita(T, dentro, consentiti, piano=None, forzabili=None):
    """the cut as one simple disc: the triangles with all three corners in `dentro`, grown (only over triangles whose
    corners are all `consentiti`) until it is one piece with one boundary loop and no pinched corner; with `piano`
    (each vertex seen from the side) also until that loop does not cross itself there, growing over `forzabili`"""
    sel = dentro[T].all(1)
    ok_forza = (forzabili if forzabili is not None else consentiti)[T].all(1)
    # triangle adjacency through edges
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = np.sort(E, 1)
    key = k[:, 0].astype(np.int64) * 10_000_000 + k[:, 1]; f = np.tile(np.arange(len(T)), 3)
    o = np.argsort(key); ks = key[o]; fo = f[o]; same = ks[1:] == ks[:-1]
    a, b = fo[:-1][same], fo[1:][same]
    M = sp.csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), shape=(len(T), len(T)))
    ok_t = consentiti[T].all(1)
    for _ in range(60):
        # largest piece
        from scipy.sparse.csgraph import connected_components
        idx = np.where(sel)[0]
        n, lab = connected_components(M[idx][:, idx], directed=False)
        if n > 1:
            big = np.argmax(np.bincount(lab)); sel = np.zeros(len(T), bool); sel[idx[lab == big]] = True
        # holes inside: pieces of the complement (within the allowed area) that do not reach its edge
        rest = np.where(~sel & ok_t)[0]
        if len(rest):
            n2, lab2 = connected_components(M[rest][:, rest], directed=False)
            fuori_ok = ~ok_t
            # a complement piece touching a not-allowed triangle (or the outside) is outside
            tocca = np.asarray(M[rest][:, np.where(fuori_ok)[0]].sum(1)).ravel() > 0
            esterni = set(lab2[tocca])
            for c in range(n2):
                if c not in esterni: sel[rest[lab2 == c]] = True
        anelli = bordo(T[sel])
        if DEBUG: print('    iter: sel', sel.sum(), 'loops', None if anelli is None else len(anelli))
        if anelli is not None and len(anelli) == 1:
            if piano is None: return sel, anelli[0]
            # seen from the side the loop must not cross itself (the patch is laid out there): where it does (a
            # narrow inlet around a vertex left in), the triangles around the crossing take the inlet in
            lo = np.array(anelli[0]); cr = incroci(piano[lo])
            if not len(cr): return sel, anelli[0]
            add = np.isin(T, lo[cr]).any(1) & ok_forza
            if not (add & ~sel).any(): raise RuntimeError('the cut crosses itself seen from the side and cannot grow')
            sel = sel | add; ok_t = ok_t | ok_forza
            if DEBUG: print('    crossing at', len(cr), 'loop verts: grown to', sel.sum())
            continue
        # grow by the triangles around every boundary vertex used more than once (pinch), or simply one ring
        Eb = spigoli_bordo(T[sel]); vv, cc = np.unique(Eb.ravel(), return_counts=True)
        pinch = vv[cc > 2]
        add = np.isin(T, pinch).any(1) if len(pinch) else (M @ sel.astype(float) >= 2)
        sel = sel | (add & ok_t)
    raise RuntimeError('could not make the cut a simple disc')

def incroci(B):
    """indices (into B) of the endpoints of segments of the closed polygon B that cross a non-adjacent one"""
    n = len(B); A0 = B; A1 = np.roll(B, -1, 0); out = set()
    def orient(p, q, r): return np.sign((q[..., 0] - p[..., 0]) * (r[..., 1] - p[..., 1]) - (q[..., 1] - p[..., 1]) * (r[..., 0] - p[..., 0]))
    for i in range(n):
        j = np.arange(i + 2, n) if i > 0 else np.arange(2, n - 1)
        if not len(j): continue
        p, q = A0[i], A1[i]; r, s = A0[j], A1[j]
        o1 = orient(p, q, r); o2 = orient(p, q, s); o3 = orient(r, s, p[None]); o4 = orient(r, s, q[None])
        hit = j[(o1 * o2 < 0) & (o3 * o4 < 0)]
        if len(hit):
            out |= {i, (i + 1) % n}; out |= set(hit.tolist()); out |= set(((hit + 1) % n).tolist())
    return np.array(sorted(out), int)

def semplice(B):
    """number of crossing endpoints of the closed polygon B (0: a simple polygon)"""
    return len(incroci(B))

def laplaciano_cot(Q, T):
    """cotangent Laplacian C (negative semidefinite) and lumped areas M (a third of the faces around each vertex)"""
    n = len(Q); C = sp.csr_matrix((n, n)); M = np.zeros(n)
    for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        a, b, c = Q[T[:, i]], Q[T[:, j]], Q[T[:, k]]
        u, v = a - c, b - c                                   # the angle at c faces the edge a-b
        cot = (u * v).sum(1) / np.maximum(np.linalg.norm(np.cross(u, v), axis=1), 1e-18)
        w = np.clip(cot, -5, 50) * 0.5
        C = C + sp.csr_matrix((np.r_[w, w], (np.r_[T[:, i], T[:, j]], np.r_[T[:, j], T[:, i]])), shape=(n, n))
    area = 0.5 * np.linalg.norm(np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]), axis=1)
    for k in range(3): np.add.at(M, T[:, k], area / 3)
    C = C - sp.diags(np.asarray(C.sum(1)).ravel())
    return C.tocsr(), np.maximum(M, 1e-12)

def chiudi_buco(P, T_resto, lo, el, giri_cot=3):
    """new skin over the hole whose edge is the loop `lo` (vertex ids in the winding of the triangles taken away):
    returns the positions with the new inside points appended, the new triangles and how many points were added.
    The triangles are sized like the skin around (the circle is larger than the hole: one trial lay-out measures by
    how much); the fairing starts with umbrella weights and is redone with cotangent weights on its own result, so
    that small triangles inside and larger ones outside meet without a ridge"""
    B3 = P[lo]; nb = len(lo)
    lati = np.linalg.norm(np.roll(B3, -1, 0) - B3, axis=1); L = lati.sum()
    th = 2 * np.pi * np.r_[0, np.cumsum(lati)[:-1]] / L
    D = np.c_[np.cos(th), np.sin(th)]                     # counter-clockwise: Triangle keeps lo[k] -> lo[k+1]
    seg = np.c_[np.arange(nb), (np.arange(nb) + 1) % nb]
    r = L / (2 * np.pi)
    def disponi(scala):
        tri = tr.triangulate({'vertices': D, 'segments': seg}, 'pq30Ya%.10f' % ((el / r) ** 2 * 0.43 * scala))
        Vd, Td = tri['vertices'], tri['triangles']
        assert np.allclose(Vd[:nb], D), 'Triangle moved the edge of the hole'
        ni = len(Vd) - nb
        Tn = np.r_[lo, np.arange(len(P), len(P) + ni)][Td]
        Q = np.r_[P, np.repeat(B3.mean(0, keepdims=True), ni, 0)]
        n = len(Q); Tt = np.r_[T_resto, Tn]
        I = np.arange(len(P), n); fisso = np.ones(n, bool); fisso[I] = False; F = np.where(fisso)[0]
        # bi-Laplacian fairing of the inside points, everything else held: smooth and tangent to the skin around
        A = adiacenza(Tt, n); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
        Lm = (sp.diags(1.0 / deg) @ A - sp.identity(n)).tocsr(); K = (Lm @ Lm).tocsr()
        Q[I] = spla.spsolve(K[I][:, I].tocsc(), -(K[I][:, F] @ Q[F]))
        for _ in range(giri_cot):
            C, M = laplaciano_cot(Q, Tt); K = (C @ sp.diags(1.0 / M) @ C).tocsr()
            Q[I] = spla.spsolve(K[I][:, I].tocsc(), -(K[I][:, F] @ Q[F]))
        return Q, Tn, ni
    Q, Tn, ni = disponi(1.0)
    # how much smaller the triangles came out than the skin around: lay it out again with the area scaled up
    a_n = 0.5 * np.linalg.norm(np.cross(Q[Tn[:, 1]] - Q[Tn[:, 0]], Q[Tn[:, 2]] - Q[Tn[:, 0]]), axis=1)
    vicini = np.isin(T_resto, lo).any(1)
    a_r = 0.5 * np.linalg.norm(np.cross(P[T_resto[vicini, 1]] - P[T_resto[vicini, 0]], P[T_resto[vicini, 2]] - P[T_resto[vicini, 0]]), axis=1)
    scala = float(np.clip(np.median(a_r) / max(np.median(a_n), 1e-12), 1.0, 6.0))
    if scala > 1.2: Q, Tn, ni = disponi(scala)
    return Q, Tn, ni

def piega(P, T):
    """per vertex, the largest angle (degrees) between the normals of two of its faces that share an edge"""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-15)
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; k = np.sort(E, 1); key = k[:, 0].astype(np.int64) * 10_000_000 + k[:, 1]
    f = np.tile(np.arange(len(T)), 3); o = np.argsort(key); ks = key[o]; fo = f[o]; same = np.where(ks[1:] == ks[:-1])[0]
    ang = np.degrees(np.arccos(np.clip((fn[fo[same]] * fn[fo[same + 1]]).sum(1), -1, 1))); ev = k[o][same]
    out = np.zeros(len(P)); np.maximum.at(out, ev[:, 0], ang); np.maximum.at(out, ev[:, 1], ang)
    return out

def superficie_liscia(P, sgn, parte, e_out=1.25):
    """the side of the head without the ear: x = f(z, y), thin-plate spline on the skin outside the ellipse"""
    x = P[:, 0] * sgn; z = P[:, 2]; y = P[:, 1]
    lato = (x > 0.035) & (z > -0.035) & (z < 0.075) & (y > 1.53) & (y < 1.69) & (parte == 1)
    fuori = lato & (ellisse(z, y) > e_out)
    f = RBFInterpolator(np.c_[z[fuori], y[fuori]], x[fuori], kernel='thin_plate_spline', smoothing=1e-7, neighbors=200)
    return f, lato

def via(P, T, parte, P0, verbose=True):
    import mascella
    for sgn in (1, -1):
        f, lato = superficie_liscia(P, sgn, parte)
        x = P[:, 0] * sgn; z = P[:, 2]; y = P[:, 1]
        h = np.full(len(P), -1.0); h[lato] = (x[lato] - f(np.c_[z[lato], y[lato]])) * 1000
        e = ellisse(z, y)
        # the ear: what stands out of the smooth side, and what faces back into the head (the underside of the lobe
        # and the back of the rim hang over the skin: seen from the side the skin would be two sheets there)
        nv = np.zeros_like(P)
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        for k in range(3): np.add.at(nv, T[:, k], fn)
        nv /= np.maximum(np.linalg.norm(nv, axis=1, keepdims=True), 1e-15)
        dentro = lato & (e < 1.25) & (x > 0.045) & (nv[:, 0] * sgn < 0.15)
        alto = lato & (e < 1.25) & ((h > 1.0) | dentro)
        A = adiacenza(T, len(P))
        # never the jaw: anything at or under the V's edge (and its first millimetres above it) in front stays
        sv = (mascella.y_v(np.abs(P[:, 0])) - P[:, 1]) * 1000
        mascella_no = (sv > -3.0) & (z > 0.036) & (np.abs(P[:, 0]) < 0.057)
        # the cut: the ear (grown two rings), the whole inside of a wider ellipse (the skin right around the ear had
        # the ear's folds: left in, they stayed as creases around the new skin) and the sharp creases near it
        tolto = alto.copy()
        for _ in range(2): tolto = tolto | ((A @ tolto.astype(float)) > 0)
        tolto |= lato & (e < 1.45)
        tolto |= lato & (e < 1.8) & (piega(P, T) > 35)
        tolto = tolto | ((A @ tolto.astype(float)) > 0)
        tolto &= lato & (e < 1.8) & ~mascella_no
        consentiti = lato & (e < 2.0) & ~mascella_no
        sel_t, lo = regione_pulita(T, tolto, consentiti)
        lo = np.array(lo); n_t = int(sel_t.sum())
        el = np.median(np.linalg.norm(P[np.roll(lo, -1)] - P[lo], axis=1))
        T_resto = T[~sel_t]
        n0 = len(P)
        P, Tn, ni = chiudi_buco(P, T_resto, lo, el)
        Pn = P[n0:]
        P0 = np.r_[P0, Pn]; parte = np.r_[parte, np.ones(ni, parte.dtype)]
        T = np.r_[T_resto, Tn]
        if verbose:
            print('  side %+d: cut %d triangles, loop %d verts, patch %d triangles, %d new verts, edge %.2f mm' %
                  (sgn, n_t, len(lo), len(Tn), ni, el * 1000))
    # drop the vertices nothing uses any more
    usati = np.unique(T); nuovo = np.full(len(P), -1); nuovo[usati] = np.arange(len(usati))
    return P[usati], nuovo[T], parte[usati], P0[usati]

if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else 'pelle_e.npz'; dst = sys.argv[2] if len(sys.argv) > 2 else 'pelle_e2.npz'
    d = np.load(os.path.join(HERE, src))
    P, T, parte, P0 = via(d['P'], d['T'], d['parte'], d['P0'])
    # closed?
    E = np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1)
    _, cnt = np.unique(E, axis=0, return_counts=True)
    print('verts', len(P), 'tris', len(T), 'open edges', (cnt == 1).sum(), 'non-manifold edges', (cnt > 2).sum())
    np.savez(os.path.join(HERE, dst), P=P, T=T, parte=parte, P0=P0)
    print('saved', dst)
