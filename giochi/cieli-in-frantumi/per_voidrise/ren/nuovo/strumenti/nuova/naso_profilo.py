# naso_profilo.py: the nose of a finished skin redrawn on a new profile line, without remeshing (naso.py already
# left a dense, symmetric grid over the nose). Same target as naso.py: the face under the nose continued from the
# skin beside it, and the nose as a wedge whose ridge is the profile line, joined with a smooth maximum and faded
# into the skin at its ends; here each point of the front-most layer over the nose only moves in depth (z), so the
# drawn face (front texture, from P0) stays where it is.
# The profile (y, z pairs from the root to the lip, in model metres) comes from a local file traced on his drawing.
#   python3 naso_profilo.py profilo.json [in=pelle_h4.npz] [out=pelle_h4n.npz]
import os, sys, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import naso as N

def rifai(P, T, profilo, verbose=True):
    N.PROFILO = [tuple(p) for p in profilo]
    box = (-0.030, 0.030, 1.560, 1.625); ris = 0.0002
    Zc = N.zbuffer(P, T, box, ris)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    zf = N.campiona(Zc, box, ris, x, y)
    zona = (np.abs(x) < N.X_NASO) & (y > N.Y_NASO[0]) & (y < N.Y_NASO[1]) & (z > zf - 0.002) & (z > 0.10)
    zt, zc = N.bersaglio(Zc, box, ris, x[zona], y[zona])
    Q = P.copy(); Q[zona, 2] = z[zona] + (zt - zc)
    if verbose:
        d = (Q - P)[zona, 2] * 1000
        print('nose: %d points, moved %.1f to %+.1f mm' % (zona.sum(), d.min(), d.max()))
    return Q

if __name__ == '__main__':
    a = sys.argv[1:]
    prof = json.load(open(a[0]))
    src = a[1] if len(a) > 1 else 'pelle_h4.npz'; dst = a[2] if len(a) > 2 else 'pelle_h4n.npz'
    d = dict(np.load(os.path.join(HERE, src)))
    d['P'] = rifai(d['P'], d['T'], prof)
    np.savez(os.path.join(HERE, dst), **d)
    print('saved', dst)
