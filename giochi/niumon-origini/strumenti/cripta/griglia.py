# Dove si puo' stare: griglia di 10 cm con altezza del pavimento, distanza dai muri (per i piedi) e per la camera; e la luce nell'aria, una sonda al metro.
#   python griglia.py  -> gioco/modelli/cripta_griglia.json
import pickle, time; from diretta import *; from scipy.ndimage import distance_transform_edt, label, binary_closing, binary_dilation, gaussian_filter
C = .1; X0, X1, Z0, Z1 = -16.6, 16.6, -7., 111.; NX, NZ = int(round((X1 - X0) / C)), int(round((Z1 - Z0) / C))
def piano(z): return -3.0 * np.clip((np.asarray(z) - 43.0) / 7.7, 0, 1)
@njit(cache=True)
def timbra(V, y0, y1, occ, X0, Z0, C):   # segna le caselle toccate dalla parte del triangolo che sta fra due altezze sopra il piano
    for t in range(len(V)):
        a, b, c = V[t, 0], V[t, 1], V[t, 2]; m = (a + b + c) / 3; L = max(np.sqrt(((a - b) ** 2).sum()), np.sqrt(((b - c) ** 2).sum()), np.sqrt(((c - a) ** 2).sum())); n = max(1, int(L / (C * .6)) + 1)
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n; x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v; y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v; z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v; q = -3. * min(1., max(0., (z - 43.) / 7.7)); h = y - q
                if h < y0 or h > y1: continue
                k, l = int((x - X0) / C), int((z - Z0) / C)
                if 0 <= k < occ.shape[1] and 0 <= l < occ.shape[0]: occ[l, k] = 1
def tutte():
    V, W, st = [], [], {}
    for n in STANZE:
        g = np.load(S + f'/g_{n}.npz'); st[n] = pickle.load(open(S + f'/g_{n}.pkl', 'rb')); V.append(g['aP'][g['aT']])
        if len(g['bT']): t = g['bP'][g['bT']]; r = g['bmat'][g['bT'][:, 0]] == 6; sp = np.linalg.norm(t[:, 0] - t[:, 1], axis=1) + np.linalg.norm(t[:, 1] - t[:, 2], axis=1); V.append(t[~r]); W.append(t[r])
    return np.concatenate(V), np.concatenate(W), st
STANZE = ['arrivo', 'maschere', 'scala', 'colonne', 'arena']
if __name__ == '__main__':
    t0 = time.time(); V, W, st = tutte(); zz, xx = np.meshgrid(Z0 + (np.arange(NZ) + .5) * C, X0 + (np.arange(NX) + .5) * C, indexing='ij')
    # il pavimento: dal piu' alto dei punti sotto il ginocchio, con le stesse onde della pietra
    s = rt.EmbreeScene(); TriangleMesh(s, V.astype(np.float32)); o = np.stack([xx.ravel(), piano(zz.ravel()) + 1.35, zz.ravel()], 1).astype(np.float32); q = s.run(o, np.tile(np.float32([0, -1, 0]), (len(o), 1)), output=True); h = np.where(q['primID'] >= 0, o[:, 1] - q['tfar'], np.nan).reshape(NZ, NX); H = h - piano(zz)
    occ = np.zeros((NZ, NX), np.uint8); timbra(V, .26, 1.95, occ, X0, Z0, C); occ = occ.astype(bool) | ~np.isfinite(h) | (H > 1.2)
    pal = (np.hypot(xx, zz - 105.7) < 5.5); occ[pal & (H <= 1.14) & (zz < 105.0)] = False; occ[pal & (zz >= 105.0)] = True; occ[((H > .20) | (H < -.42)) & ~pal & ~((zz > 42.8) & (zz < 50.9))] = True   # i bordi con le candele non sono gradini: ci si ferma contro
    alto = np.zeros((NZ, NX), np.uint8); timbra(V, 1.35, 2.6, alto, X0, Z0, C); alto = alto.astype(bool) | ~np.isfinite(h)
    for n in STANZE:   # candele e bracieri: ci si gira attorno
        for (x, y, z, hh, r, sm) in st[n]['candele']:
            if sm < 2 and y - piano(z) < .3: occ |= np.hypot(xx - x, zz - z) < .10
        for (x, y, z, k) in st[n]['bracieri']: occ |= np.hypot(xx - x, zz - z) < .30 * k
        for (x, z, r) in st[n]['ostacoli']: occ |= np.hypot(xx - x, zz - z) < r * .9
    occ = binary_closing(np.pad(occ, 8, constant_values=True), iterations=1)[8:-8, 8:-8]
    Image.fromarray(np.rot90(np.dstack([occ * 255, alto * 255, np.clip((H + .5) * 200, 0, 255)]).astype(np.uint8))).save(S + '/occ.png')
    # niente sacche: si allarga di mezzo metro, si tiene solo quello che si raggiunge dall'ingresso, si torna indietro
    R = .40; lib = distance_transform_edt(~occ) * C > R; la, k = label(lib); casa = la[int((-1 - Z0) / C), int((0 - X0) / C)]; buono = la == casa; print('raggiungibile', round(buono.sum() * C * C, 1), 'mq su', round((~occ).sum() * C * C, 1), 'pezzi', k); aperto = distance_transform_edt(~buono) * C <= R; D = (distance_transform_edt(aperto) - distance_transform_edt(~aperto)) * C; A = (distance_transform_edt(~alto) - distance_transform_edt(alto)) * C   # negativa dentro i muri
    # l'altezza dove non si puo' stare si allunga da li' vicino, cosi' ai bordi non si salta
    ok = np.isfinite(h) & (np.abs(H) < 1.25) & ~occ; i = distance_transform_edt(~ok, return_distances=False, return_indices=True); h2 = h[i[0], i[1]]; sc = (zz > 42.9) & (zz < 50.9); h2 = np.where(sc, piano(zz), h2); k = gaussian_filter(h2, .8); h2 = np.where(pal, gaussian_filter(h2, 1.2), k)
    # sonde: sei versi per ogni punto dell'aria, alla vita; diventano costante + verso
    s, st2 = ferri(STANZE); P = []; PASSO = 10; gz, gx = np.mgrid[PASSO // 2:NZ:PASSO, PASSO // 2:NX:PASSO]; buo = distance_transform_edt(~aperto)[gz, gx] * C < .9; near = distance_transform_edt(~aperto, return_distances=False, return_indices=True)[:, gz, gx]; pz, px = near[0][buo], near[1][buo]; b = np.stack([X0 + (px + .5) * C, h2[pz, px] + 1.05, Z0 + (pz + .5) * C], 1); ax = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); c, f, v, a = illumina(s, st2, STANZE, np.repeat(b, 6, 0), np.tile(ax, (len(b), 1)), 10, 2, .0006); c, f = c.reshape(-1, 6), f.reshape(-1, 6); sh = lambda e: np.c_[e.mean(1), (e[:, 0] - e[:, 1]) / 2, (e[:, 2] - e[:, 3]) / 2, (e[:, 4] - e[:, 5]) / 2]; SF, SG = np.zeros((*gz.shape, 4)), np.zeros((*gz.shape, 4)); SF[buo], SG[buo] = sh(c), sh(f); i = distance_transform_edt(~buo, return_distances=False, return_indices=True); SF, SG = SF[i[0], i[1]], SG[i[0], i[1]]; SF, SG = (np.stack([gaussian_filter(q[..., k], .6) for k in range(4)], -1) for q in (SF, SG)); print('sonde', buo.sum(), 'fuoco', np.percentile(c, [10, 50, 95]).round(3), 'freddo', np.percentile(f, [10, 50, 95]).round(3))
    np.savez(S + '/griglia.npz', D=D, A=A, h=h2)
    J = dict(x0=X0, z0=Z0, c=C, nx=NX, nz=NZ, d=pacco(np.round((np.clip(D, -1.2, 5.1) + 1.2) * 40).astype(np.uint8).ravel()[:, None]), a=pacco(np.round((np.clip(A, -1.2, 5.1) + 1.2) * 40).astype(np.uint8).ravel()[:, None]), h=pacco(np.round((h2 + 5) * 4000).clip(0, 65535).astype(np.uint16).ravel()[:, None]), passo=PASSO, sx=gz.shape[1], sz=gz.shape[0], s=pacco(np.concatenate([SF, SG], -1).reshape(-1, 8).astype(np.float16).view(np.uint16)))
    f = os.path.join(MOD, 'cripta_griglia.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print('griglia', NX, NZ, round(os.path.getsize(f) / 1024), 'KB', round(time.time() - t0, 1), 's'); im = np.dstack([np.clip(D / 3, 0, 1), np.clip(A / 3, 0, 1), np.clip((h2 + 3.2) / 4, 0, 1)]) * 255; Image.fromarray(np.rot90(im.astype(np.uint8))).save(S + '/griglia.png')
