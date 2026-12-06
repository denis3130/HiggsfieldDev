# riporta_coppie.py: carries the morph pairs, picked on pictures of one head model with one version of the drawings,
# onto another model and the drawings as they are now, so that morfo.py can be run again after either has changed
# (when only the head changed, or a drawing was retouched, the old pairs no longer point at the same marks: the drawings
# then slide to the wrong place and jump when they swap).
# Each picked point is a mark of one drawing: the skin point under it on the old model, that point's texel, the texel
# moved as modifiche.py found that drawing's marks moved, the skin point that texel lies on in the new model, seen in
# the same frame. Where neither the skin nor the drawing changed (the old and new pictures of orto.py are the same
# within 20 pixels around the point) the point keeps its exact place: carried, it would only pick up a pixel of rounding
# and the dense picks of the eyes would ripple the splines. Pairs whose point falls off the skin or behind something are
# dropped, and so are pairs that land on another pair or on an anchor (the splines would not solve).
# Config (JSON, kept on the machine: it names his drawings and their versions):
#   {"vecchio": "<old model.json>", "nuovo": "<new model.json>",
#    "disegni_vecchi": {"f": "<png>", "t": "<png>", "p": "<png>"}, "disegni": {"f": ..., "t": ..., "p": ...},
#    "modifiche": {"t": "<modifiche.py output>", "p": ...},
#    "quadri": [{"th": 17, "coppie": "<pairs in>", "esce": "<pairs out>", "disegni": ["f", "t"]},
#               {"th": 60, "coppie": "<pairs in>", "esce": "<pairs out>", "disegni": ["t", "p"]}]}
# ("f": front, "t": 3/4, "p": side; a drawing without "modifiche" did not change)
#   python3 riporta_coppie.py <config.json>
import sys, json, numpy as np
from scipy.spatial import cKDTree
import morfo, orto
class Testa:
    def __init__(self, f):
        self.P, self.I, self.P0 = morfo.carica(f)
        att = np.hstack([self.P, self.P0])
        prima = morfo.RIS; morfo.RIS = orto.RIS
        try:
            self.g = {'f': morfo.GBuffer(self.P0[:, 0], self.P0[:, 1], self.P0[:, 2], self.I, att)}
            for th, k in ((35, 't'), (90, 'p')):
                X, Y, D = morfo.proietta(self.P, th); self.g[k] = morfo.GBuffer(X, Y, D, self.I, att)
        finally: morfo.RIS = prima
        self.quadro = {}
    def nel_quadro(self, th):
        if th not in self.quadro: self.quadro[th] = orto.gbuffer(self.P, self.I, self.P0, th)
        return self.quadro[th]
    def al_texel(self, u, quale):
        """the skin point drawing `quale` lays texture coordinates u on"""
        if quale == 'f': return self.g['f'](u[:, 0] * 0.132 - 0.066, u[:, 1] * 0.12 + 1.535)
        if quale == 't': return self.g['t'](u[:, 0] * 0.14 - 0.135, u[:, 1] * 0.14 + 1.535)
        return self.g['p'](-(0.165 - u[:, 0] * 0.14), u[:, 1] * 0.14 + 1.535)
def modifica(u, segni, dim):
    """texture coordinates moved as the drawing's marks moved (the blob whose box, grown by 12 texels, holds the point;
    of two, the one whose centre is nearer)"""
    if not segni: return u
    w, h = dim
    c = u[:, 0] * w; r = (1 - u[:, 1]) * h; out = u.copy()
    for i in range(len(u)):
        if not (np.isfinite(c[i]) and np.isfinite(r[i])): continue
        scelto, dmin = None, np.inf
        for s in segni:
            x0, x1, y0, y1 = s['riquadro']
            if x0 - 12 <= c[i] <= x1 + 12 and y0 - 12 <= r[i] <= y1 + 12:
                d = np.hypot(c[i] - (x0 + x1) / 2, r[i] - (y0 + y1) / 2)
                if d < dmin: scelto, dmin = s, d
        if scelto is None: continue
        M = np.array(scelto['affine'])
        cn, rn = M @ np.array([c[i], r[i], 1.0])
        out[i] = (cn / w, 1 - rn / h)
    return out
def fermi(pt, a, b):
    """points around which the old and new pictures are the same"""
    La = a @ np.array([0.299, 0.587, 0.114]); Lb = b @ np.array([0.299, 0.587, 0.114])
    out = np.zeros(len(pt), bool)
    for i, (x, y) in enumerate(pt):
        x0, y0 = int(x) - 20, int(y) - 20
        if x0 < 0 or y0 < 0 or x0 + 41 > La.shape[1] or y0 + 41 > La.shape[0]: continue
        out[i] = np.abs(La[y0:y0 + 41, x0:x0 + 41] - Lb[y0:y0 + 41, x0:x0 + 41]).max() < 40
    return out
def riporta(pt, th, quale, V, N, segni, dim, figure):
    q = morfo.QUADRI[th]
    Xs, Ys = morfo.da_schermo(pt + 0.5, q)
    a = V.nel_quadro(th)(Xs, Ys)                          # the skin point under the picked pixel, on the old model
    u = modifica(orto.uv(a, quale), segni, dim)
    b = N.al_texel(u, quale)                              # the skin point that texel lies on, on the new model
    X, Y, D = morfo.proietta(b[:, :3], th)
    v = N.nel_quadro(th)(X, Y)                            # hidden behind something in this view?
    s, c = np.sin(np.radians(th)), np.cos(np.radians(th))
    Dv = v[:, 0] * s + v[:, 2] * c
    ok = np.isfinite(D) & np.isfinite(Dv) & (Dv - D < 0.001)
    nuovo = morfo.a_schermo(X, Y, q) - 0.5
    f = fermi(pt, *figure)
    nuovo[f] = pt[f]; ok |= f
    return nuovo, ok, f
if __name__ == '__main__':
    cfg = json.load(open(sys.argv[1]))
    V, N = Testa(cfg['vecchio']), Testa(cfg['nuovo'])
    from PIL import Image
    dim = {k: Image.open(f).size for k, f in cfg['disegni'].items()}
    segni = {k: json.load(open(f))['segni'] for k, f in cfg.get('modifiche', {}).items()}
    for qd in cfg['quadri']:
        th = qd['th']; c = json.load(open(qd['coppie']))
        pa = np.array([p[0] for p in c['coppie']], float); pb = np.array([p[1] for p in c['coppie']], float)
        ris = []
        for pt, k in ((pa, qd['disegni'][0]), (pb, qd['disegni'][1])):
            figure = (orto.figura(V.P, V.I, V.P0, th, k, cfg['disegni_vecchi'].get(k, cfg['disegni'][k])),
                      orto.figura(N.P, N.I, N.P0, th, k, cfg['disegni'][k]))
            ris.append(riporta(pt, th, k, V, N, segni.get(k), dim[k], figure))
        (na, oka, fa), (nb, okb, fb) = ris
        tieni = oka & okb
        # pairs that land on one another, or on an anchor, are dropped (the first one stays)
        anc = np.array(c['ancore'], float)
        for P in (na, nb, (na + nb) / 2):
            for i, j in sorted(cKDTree(np.where(np.isfinite(P), P, -1e6)).query_pairs(0.75)):
                if tieni[i] and tieni[j]: tieni[j] = False
            tieni &= cKDTree(anc).query(np.where(np.isfinite(P), P, -1e6))[0] > 0.75
        c['coppie'] = [[[round(float(na[i, 0]), 2), round(float(na[i, 1]), 2)], [round(float(nb[i, 0]), 2), round(float(nb[i, 1]), 2)]]
                       for i in range(len(pa)) if tieni[i]]
        json.dump(c, open(qd['esce'], 'w'))
        sa = np.linalg.norm(na - pa, axis=1)[tieni]; sb = np.linalg.norm(nb - pb, axis=1)[tieni]
        print('%d degrees: %d pairs, %d kept (lost off the skin or hidden: %d first, %d second; on another pair: %d); '
              'unchanged in place: %d first, %d second; moved: first up to %.1f px, second up to %.1f px'
              % (th, len(pa), tieni.sum(), (~oka).sum(), (~okb).sum(), (oka & okb & ~tieni).sum(), fa.sum(), fb.sum(),
                 sa.max(), sb.max()))
