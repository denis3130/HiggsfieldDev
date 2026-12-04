# linee_collo.py: the front edge of the neck's muscle (sternocleidomastoid) as a line on the skin, from his two drawings:
# the front view gives |x| by height, the profile gives z by height; where the two disagree (up to 4 mm near the top:
# the drawings are not one 3D shape) the line goes halfway and is put back on the skin. Output: the points for the
# page's shader (mirrored there for the other side), written into the model as linee.collo.
# Usage: python3 linee_collo.py ../anteprima/_calva_d.json, then per_pagina.py
import sys, json, numpy as np
from _raggi import carica, lungo
import json as _json, os as _os
# (lines traced on Denis's drawings stay out of the repository: they are read from a file kept next to the drawings)
_TRACCE = _json.load(open(_os.environ.get('TRACCE', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'anteprima', '_tracce.json'))))
FRONTE = [tuple(p) for p in _TRACCE['linee_collo.FRONTE']]
PROFILO = [tuple(p) for p in _TRACCE['linee_collo.PROFILO']]
def punti(model, livelli=(1.547, 1.540, 1.533, 1.526, 1.519, 1.511, 1.503, 1.495, 1.487, 1.479, 1.471)):
    P, I, _ = carica(model)
    fy = np.array([a for a, b in FRONTE][::-1]); fx = np.array([b for a, b in FRONTE][::-1]) / 1000
    py = np.array([a for a, b in PROFILO][::-1]); pz = np.array([b for a, b in PROFILO][::-1]) / 1000
    out = []
    for y in livelli:
        xf = np.interp(y, fy, fx)
        hf = lungo(P, I, xf, y, (0, 1), 1)                       # front: on the skin at his |x|
        if y >= py[0]:
            hp = lungo(P, I, np.interp(y, py, pz), y, (2, 1), 1) # side: on the skin at his z
            xc = 0.5 * (hf[0] + hp[0])
        else:
            hp = None; xc = hf[0]                                # (below his profile line: the front alone)
        h = lungo(P, I, xc, y, (0, 1), 1)
        out.append(h)
        print('y %.3f  front x %.1f -> z %.1f | side %s | line x %.1f z %.1f' % (y, xf * 1000, hf[2] * 1000,
              'x %.1f at z %.1f' % (hp[0] * 1000, hp[2] * 1000) if hp is not None else '-', h[0] * 1000, h[2] * 1000))
    return np.array(out)
if __name__ == '__main__':
    model = sys.argv[1] if len(sys.argv) > 1 else '../anteprima/_calva_d.json'
    L = punti(model)
    # into the model itself (both viewers read linee.collo from it; per_pagina.py carries it to the page's model)
    A = json.load(open(model)); A['linee'] = {'collo': [[round(float(v), 5) for v in p] for p in L]}
    json.dump(A, open(model, 'w'), separators=(',', ':')); print(model, ': linee.collo,', len(L), 'points')
