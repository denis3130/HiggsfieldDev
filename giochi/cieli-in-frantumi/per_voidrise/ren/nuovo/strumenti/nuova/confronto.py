# confronto.py: the new head (skin + hair) rendered in each drawing's view, at its scale, next to and over it
import os, sys, numpy as np
from PIL import Image
import scipy.ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import vista, viste, fast_simplification

PELLE_C = (0.98, 0.74, 0.53); CAP_C = (0.36, 0.28, 0.34)

def riduci(V, F, n):
    if len(F) <= n: return V, F
    a, b = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_count=n)
    return a.astype(float), b.astype(np.int64)

def pezzi(capelli, n_cap=24000):
    s = np.load(os.path.join(HERE, 'pelle_b.npz')); P, T = s['P'], s['T']
    T = T[P[T][:, :, 1].min(1) > 1.43]
    out = [(P, T, PELLE_C)]
    for c in capelli:
        if isinstance(c, str): d = np.load(c); V, F = d['V'], d['F']; col = CAP_C
        else: V, F, col = c
        V, F = riduci(V, F, n_cap); out.append((V, F, col))
    return out

def viste_confronto(parts, out, altezza=520, extra=()):
    righe = []
    for nome in ('fronte', 'profilo', 'retro') + tuple(extra):
        b, (W, H) = viste.box(nome)
        im, _ = vista.render(parts, yaw=viste.VISTE[nome]['yaw'], size=(W, H), box=b, smooth=True,
                             light=(-0.45, 0.75, 0.9), bg=(214, 212, 218))
        ref = Image.fromarray(viste.immagine(nome))
        mix = Image.blend(ref, im, 0.55)
        k = altezza / H; sz = (int(W * k), altezza)
        righe.append([ref.resize(sz), im.resize(sz), mix.resize(sz)])
    Wt = max(sum(i.size[0] for i in r) for r in righe); Ht = altezza * len(righe)
    c = Image.new('RGB', (Wt, Ht), 'white')
    for j, r in enumerate(righe):
        x = 0
        for i in r: c.paste(i, (x, j * altezza)); x += i.size[0]
    c.save(out); return c

if __name__ == '__main__':
    viste_confronto(pezzi(sys.argv[2:]), sys.argv[1])
