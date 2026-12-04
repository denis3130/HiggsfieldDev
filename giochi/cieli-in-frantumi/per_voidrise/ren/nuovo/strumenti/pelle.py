# pelle.py: Ren's skin as one surface: the MakeHuman body below the neck + the anime head above, joined at y = TAGLIO
import numpy as np, time, fast_simplification
import adatta, vista, testa, unisci
TAGLIO = 1.495

def pelle(testa_vertici=7000, verbose=False):
    t0 = time.time()
    P, F, fb, Wt, names, T, J, gp = adatta.adatta(); T3 = vista.tris(F[fb])
    V, Fm, info = testa.anime(P, T3, verbose=verbose)
    Vd, Fd = fast_simplification.simplify(V.astype(np.float32), Fm.astype(np.int32), target_count=testa_vertici * 2)
    Vd = Vd.astype(float); Fd = Fd.astype(np.int64)
    if verbose: print('head decimated', len(Vd), len(Fd), round(time.time() - t0, 1))
    used = np.unique(T3); remap = -np.ones(len(P), np.int64); remap[used] = np.arange(len(used))
    PB, TB = P[used], remap[T3]; WB = Wt[used]
    PA, TA, la, WA = unisci.taglia(PB, TB, TAGLIO, 'sotto', extra=WB)
    PH, TH, lh, _ = unisci.taglia(Vd, Fd, TAGLIO, 'sopra')
    # the head's lowest band (2.5 mm) goes: the bridge then is a real strip of neck, not a flat ledge of zero height
    TH = TH[~(PH[:, 1] < TAGLIO + 0.0025)[TH].any(1)]
    lh = min(unisci.bordi(TH), key=lambda l: PH[l, 1].mean())
    br = unisci.ponte(PA, la, PH, lh)
    Pall = np.vstack([PA, PH]); Tall = np.vstack([TA, TH + len(PA), br])
    Tall[len(TA) + len(TH):] = unisci.orienta(Pall, Tall[len(TA) + len(TH):])
    seam = np.abs(Pall[:, 1] - TAGLIO - 0.001) < 0.007
    Pall = unisci.liscia_zona(Pall, Tall, seam, iter=10)
    parte = np.r_[np.zeros(len(PA), int), np.ones(len(PH), int)]   # 0 body, 1 head
    if verbose: print('skin', len(Pall), 'verts', len(Tall), 'tris; loops', len(la), len(lh), round(time.time() - t0, 1))
    return dict(P=Pall, T=Tall, parte=parte, WA=WA, names=names, mh=(P, F, fb, Wt, J, gp, T))

if __name__ == '__main__':
    from PIL import Image
    d = pelle(verbose=True)
    np.savez('pelle.npz', P=d['P'], T=d['T'], parte=d['parte'])
    P, Tt = d['P'], d['T']
    # closed? edges used once
    E = np.sort(np.vstack([Tt[:, [0, 1]], Tt[:, [1, 2]], Tt[:, [2, 0]]]), 1); u, c = np.unique(E, axis=0, return_counts=True)
    print('boundary edges', (c == 1).sum(), 'nonmanifold', (c > 2).sum())
    col = np.array([0.98, 0.74, 0.53]); ims = []
    for yaw in (0, 40, 90, 180):
        ims.append(vista.render([(P, Tt, col)], yaw=yaw, size=(300, 400), box=(-0.14, 0.14, 1.38, 1.76), smooth=True)[0])
    c = Image.new('RGB', (1200, 400)); [c.paste(im, (i * 300, 0)) for i, im in enumerate(ims)]; c.save('pelle_collo.png')
    im = vista.render([(P, Tt, col)], yaw=20, size=(500, 900))[0]; im.save('pelle_tutta.png')
