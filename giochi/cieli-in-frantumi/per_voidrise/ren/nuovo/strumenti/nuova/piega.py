# piega.py: the crease under the jaw made fine in the page's model. Where the jaw's flat underside turns down into the
# neck, the skin's triangles (about 5 mm) cut across the crease at random, so the crease came out zig-zagged, and with
# it every line drawn near it: seen from below, the jaw's black had a saw-toothed edge. The same goes for the other
# bends of the target: the jaw's rounded edge (the chin's corner came out cut off) and the throat's ridge (its middle
# lay behind the line traced for it). The triangles across them (with a ring around the crease's) are cut into N x N,
# the new points laid on the jaw's target surface (mento.py's: the cut
# under the V joined to the neck), the triangles beside them cut into a fan so that the skin stays closed. Every other
# point and triangle, and every value the old points carry, stays exactly as it was: a new point takes the values of
# its triangle's corners, mixed by where it lies (the face drawing's p0, uv, the views' visibility...), its normal
# their mean, and sv (mm under the V) from where it lies.
#   python3 piega.py mento_param.json in.json out.json [N=4]
# (mento_param.json is the local file of targets traced on his drawings; the jaw's target field is kept in
#  _piega_campo.npz beside this script, so a second run takes seconds)
import os, sys, json, base64, time, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..'))

# the model's per-point arrays: name, type, values per point (p and i are handled apart)
CAMPI = [('n', np.int16, 3), ('uv', np.float32, 2), ('p0', np.float32, 3), ('parte', np.float32, 1),
         ('tn', np.float32, 3), ('zona', np.float32, 1), ('sv', np.float32, 1), ('ouv', np.float32, 2),
         ('ofl', np.float32, 1), ('nz0', np.float32, 1), ('vis', np.uint8, 4)]
XMAX = 0.040          # out to here from the middle (further out, toward the ear, the jaw's end was smoothed after)

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def leggi(A):
    dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    V = {k: dec(k, t).reshape(len(P), w).astype(float) for k, t, w in CAMPI if k in A}
    if 'n' in V: V['n'] /= 32767.0
    return P, I, V

def scrivi(A, P, I, V):
    A['n_v'] = int(len(P)); A['n_i'] = int(I.size); A['p'] = b64(P.astype(np.float32))
    A['i32'] = bool(len(P) >= 65536); A['i'] = b64(I.astype(np.uint32 if A['i32'] else np.uint16))
    for k, t, w in CAMPI:
        if k not in V: continue
        v = V[k]
        if k == 'n': v = np.round(v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9) * 32767)
        elif t == np.uint8: v = np.clip(np.round(v), 0, 255)
        A[k] = b64(v.astype(t).reshape(-1))

def campo(par):
    """the jaw's target as mento.py builds it (signed distance on a 1 mm grid): the cut under the new V joined to the
    neck. mento's own steps up to its target, on its own input"""
    import mento, mascella as M
    mento.imposta(par)
    f = os.path.join(HERE, '_piega_campo.npz')
    if os.path.exists(f):
        d = np.load(f); return M, d['F'], (d['xs'], d['ys'], d['zs'])
    d = np.load(os.path.join(HERE, 'pelle_f4.npz')); P, T = d['P'], d['T']
    P1 = mento.stringi(P, T, par, verbose=False)
    F, phi, ax = mento.bersaglio(P1, T, par, verbose=False)
    np.savez(f, F=F, xs=ax[0], ys=ax[1], zs=ax[2])
    return M, F, ax

def scegli(P, I, sv, M):
    """the triangles across the crease: every corner under the jaw (behind its edge, out to XMAX), the flat underside
    (sv about 0) on one side and the neck going down (sv over 1.5 mm) on the other; with the ring around them"""
    T = P[I]; ax = np.abs(T[:, :, 0])
    sotto = np.all((T[:, :, 1] > 1.50) & (ax < XMAX) & (T[:, :, 2] < M.z_e(ax) - 0.0005) & (T[:, :, 2] > 0.02), axis=1)
    s = sv[I]
    piega = sotto & (s.min(1) < 1.0) & (s.max(1) > 1.5) & (s.min(1) > -1.5)
    v = np.zeros(len(P), bool); v[I[piega].ravel()] = True
    return sotto & v[I].any(1)                          # the ring: every triangle under the jaw touching them

FUORI = 0.0003        # a side whose middle is further than this from the target cuts across a bend
VICINO = 0.00025      # (only where the corners themselves lie on the target, closer than this)
SOPRA = 0.008         # from the neck up to this much over the V's level (the chin's front just above its edge)

def tagliano(P, I, M, F, ax):
    """the other triangles too big for a bend of the target: across the jaw's rounded edge (the chin's corner, seen
    side on, came out cut off by its chords) and across the throat's ridge (the middle of the throat lay up to 2 mm
    behind it, between corners a few mm to either side). Their corners are on the target, the middle of a side or
    of the triangle is off it by more than FUORI"""
    T = P[I]; ax_ = np.abs(T[:, :, 0])
    zona = np.all((T[:, :, 1] > 1.50) & (ax_ < XMAX) & (T[:, :, 2] > 0.02) & (T[:, :, 1] < M.y_v(ax_) + SOPRA), axis=1)
    t = np.nonzero(zona)[0]; Tt = T[t]
    sul = np.abs(M.campo(F, ax, Tt.reshape(-1, 3))).reshape(-1, 3).max(1) < VICINO
    mezzi = np.stack([(Tt[:, 0] + Tt[:, 1]) / 2, (Tt[:, 1] + Tt[:, 2]) / 2, (Tt[:, 2] + Tt[:, 0]) / 2, Tt.mean(1)], 1)
    fuori = np.abs(M.campo(F, ax, mezzi.reshape(-1, 3))).reshape(-1, 4).max(1) > FUORI
    out = np.zeros(len(I), bool); out[t[sul & fuori]] = True
    return out

def chiudi(I, rossi):
    """red-green closure: a triangle with two or three of its sides cut is cut whole too"""
    rossi = rossi.copy()
    while True:
        lati = set()
        for t in np.nonzero(rossi)[0]:
            a, b, c = I[t]; lati |= {(min(a, b), max(a, b)), (min(b, c), max(b, c)), (min(c, a), max(c, a))}
        n = np.array([sum((min(I[t, i], I[t, (i + 1) % 3]), max(I[t, i], I[t, (i + 1) % 3])) in lati for i in range(3))
                      for t in range(len(I))])
        nuovi = (n >= 2) & ~rossi
        if not nuovi.any(): return rossi, lati, n
        rossi |= nuovi

def raffina(P, I, V, rossi, N, proietta):
    lati_rossi = None
    rossi, lati, ntagli = chiudi(I, rossi)
    nP = [P]; nV = {k: [v] for k, v in V.items()}; cnt = [len(P)]
    def aggiungi(pts, pesi, angoli):
        """new points at pts, their values mixed from the corners 'angoli' (k x 3 indices) with 'pesi' (k x 3)"""
        i0 = cnt[0]; nP.append(pts)
        for k, v in V.items(): nV[k].append((v[angoli] * pesi[:, :, None]).sum(1))
        cnt[0] += len(pts); return np.arange(i0, cnt[0])
    # the points on the cut sides, shared by the two triangles on either side
    ts = np.arange(1, N) / N
    sul_lato = {}
    lista = sorted(lati)
    A_ = np.array([a for a, b in lista]); B_ = np.array([b for a, b in lista])
    pts = (P[A_][:, None, :] * (1 - ts)[None, :, None] + P[B_][:, None, :] * ts[None, :, None]).reshape(-1, 3)
    ang = np.stack([np.repeat(A_, N - 1), np.repeat(B_, N - 1), np.repeat(B_, N - 1)], 1)
    pes = np.stack([np.tile(1 - ts, len(lista)), np.tile(ts, len(lista)), np.zeros((N - 1) * len(lista))], 1)
    idx = aggiungi(pts, pes, ang).reshape(len(lista), N - 1)
    for (a, b), r in zip(lista, idx): sul_lato[(a, b)] = r
    def punti_lato(a, b):
        """the cut side's points from a to b"""
        return sul_lato[(a, b)] if a < b else sul_lato[(b, a)][::-1]
    nuoveT = []
    tieni = np.ones(len(I), bool)
    for t in np.nonzero(rossi)[0]:
        v0, v1, v2 = I[t]; tieni[t] = False
        g = {}
        g[(0, 0)], g[(N, 0)], g[(0, N)] = v0, v1, v2
        e01, e02, e12 = punti_lato(v0, v1), punti_lato(v0, v2), punti_lato(v1, v2)
        for k in range(1, N):
            g[(k, 0)] = e01[k - 1]; g[(0, k)] = e02[k - 1]; g[(N - k, k)] = e12[k - 1]
        dentro = [(i, j) for i in range(1, N) for j in range(1, N) if i + j < N]
        if dentro:
            pe = np.array([[1 - (i + j) / N, i / N, j / N] for i, j in dentro])
            pts = pe @ P[[v0, v1, v2]]
            ids = aggiungi(pts, pe, np.tile([v0, v1, v2], (len(dentro), 1)))
            for (i, j), q in zip(dentro, ids): g[(i, j)] = q
        for i in range(N):
            for j in range(N - i):
                nuoveT.append((g[(i, j)], g[(i + 1, j)], g[(i, j + 1)]))
                if i + j <= N - 2: nuoveT.append((g[(i + 1, j)], g[(i + 1, j + 1)], g[(i, j + 1)]))
    verdi = (~rossi) & (ntagli == 1)
    for t in np.nonzero(verdi)[0]:
        c = list(I[t]); tieni[t] = False
        for r in range(3):                                  # the cut side first: (c0, c1) cut, c2 the far corner
            a, b = c[r], c[(r + 1) % 3]
            if (min(a, b), max(a, b)) in lati: c = c[r:] + c[:r]; break
        a, b, o = c; e = list(punti_lato(a, b)); seq = [a] + e + [b]
        for k in range(len(seq) - 1): nuoveT.append((seq[k], seq[k + 1], o))
    P2 = np.concatenate(nP); V2 = {k: np.concatenate(v) for k, v in nV.items()}
    nuovi = np.arange(len(P), len(P2))
    Q = proietta(P2[nuovi]); spost = np.linalg.norm(Q - P2[nuovi], axis=1); P2[nuovi] = Q
    I2 = np.concatenate([I[tieni], np.array(nuoveT, np.int64)])
    return P2, I2, V2, nuovi, rossi.sum(), verdi.sum(), spost

def bordi(I):
    """the sides with only one triangle (the skin's open edges)"""
    e = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), axis=1)
    u, c = np.unique(e, axis=0, return_counts=True)
    return len(u[c == 1]), int((c > 2).sum())

if __name__ == '__main__':
    a = sys.argv[1:]
    par = json.load(open(a[0])); src, dst = a[1], a[2]; N = int(a[3]) if len(a) > 3 else 4
    t0 = time.time()
    M, F, ax = campo(par)
    print('target field %s, %.0f s' % (F.shape, time.time() - t0))
    proietta = lambda Q: M.proietta(F, ax, Q, giri=10)
    Mo = json.load(open(src)); A = Mo['pelle']
    P, I, V = leggi(A)
    print('model: %d points, %d triangles; open sides %d, sides with 3+ triangles %d' % ((len(P), len(I)) + bordi(I)))
    rossi = scegli(P, I, V['sv'][:, 0], M)
    # how far the old points under the jaw are from the target (they were laid on it): the new ones go the same way
    sv_v = np.zeros(len(P), bool); sv_v[I[rossi].ravel()] = True
    d0 = np.abs(M.campo(F, ax, P[sv_v]))
    print('crease: %d triangles (with the ring); their corners are %.3f mm from the target at most (mean %.3f)'
          % (rossi.sum(), 1000 * d0.max(), 1000 * d0.mean()))
    altri = tagliano(P, I, M, F, ax) & ~rossi
    print('jaw edge and throat: %d more triangles cutting across the target' % altri.sum())
    rossi |= altri
    P2, I2, V2, nuovi, nr, nv, spost = raffina(P, I, V, rossi, N, proietta)
    V2['sv'][nuovi, 0] = np.clip((M.y_v(np.abs(P2[nuovi, 0])) - P2[nuovi, 1]) * 1000.0, -20, 40)
    print('cut %d triangles into %d each and %d beside them into fans: %d new points (moved onto the target by %.3f mm at '
          'most), %d triangles' % (nr, N * N, nv, len(nuovi), 1000 * spost.max(), len(I2)))
    print('open sides %d, sides with 3+ triangles %d (as before)' % bordi(I2))
    scrivi(A, P2, I2, V2)
    json.dump(Mo, open(dst, 'w'), separators=(',', ':'))
    print('%s in %.0f s' % (dst, time.time() - t0))
