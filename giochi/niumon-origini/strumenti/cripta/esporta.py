# Dalla cottura al gioco: gioco/modelli/cripta_<stanza>.json (pietra, maschere, candele) e cripta_<stanza>_luce.webp / _verso.webp
import pickle, sys, time; from utili import *; from cuci import cuci; from scipy.ndimage import distance_transform_edt, zoom, gaussian_filter; from PIL import Image
STANZE = ['arrivo', 'maschere', 'scala', 'colonne', 'arena']; RIF = np.array([.17, .93, .31]); RIF /= np.linalg.norm(RIF)
def telaio(N): t = np.cross(RIF, N); t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-6); return t, np.cross(N, t)   # uguale nello shader
def allarga(a, pieno): i = distance_transform_edt(~pieno, return_distances=False, return_indices=True); return a[i[0], i[1]]
SC = dict(caldo=5., freddo=6.)
def cod(v, k): v = np.maximum(v, 0) * k; return np.sqrt(v / (1 + v))          # scuri fitti, chiari compressi; nel gioco: t = e*e, v = t / (1 - t) / k
def ott(N):   # normale -> due numeri (ottaedro)
    N = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-9); o = N[:, :2].copy(); m = N[:, 2] < 0; s = np.where(o >= 0, 1., -1.); o[m] = ((1 - np.abs(o[:, ::-1])) * s)[m]; return np.round(o * 127).astype(np.int8)
def ordina(T, n):   # vertici in ordine d'uso: cosi' le differenze sono piccole e il file pesa meno
    f = T.ravel(); u, i = np.unique(f, return_index=True); o = u[np.argsort(i)]; m = np.full(n, -1); m[o] = np.arange(len(o)); return m[T], o
def centra(D, mat):   # le pietre si ripetono: togliendo multipli di 48 metri i numeri stanno in 16 bit e il disegno non cambia
    D = D.astype(np.float64).copy()
    for m in np.unique(mat):
        if m != 8: i = mat == m; D[i] -= np.round((D[i].min(0) + D[i].max(0)) / 2 / 48) * 48
    print('   coordinate fino a', np.abs(D).max(0).round(1), 'm'); return D
def maglia(P, N, T, D, mat, tinta, extra, box):
    gr = []; TT = []; k = np.sort(np.unique(mat[T[:, 0]])); a = 0
    for m in k: t = T[mat[T[:, 0]] == m]; c = P[t].mean(1); o = np.lexsort((np.round(c[:, 0]), np.round(c[:, 2] / 2.))); TT.append(t[np.sort(o)] if m != 0 else t); gr.append([int(m), a, len(t) * 3]); a += len(t) * 3
    T, o = ordina(np.concatenate(TT), len(P)); q = np.round((P[o] - box[0]) / (box[1] - box[0]) * 65535).clip(0, 65535).astype(np.uint16); j = dict(n=len(o), t=len(T), gruppi=gr, p=pacco(q), nn=pacco(ott(N[o]).view(np.uint8)), d=pacco(np.round(np.clip(centra(D[o], mat[o]), -63, 63) * 512).astype(np.int16).view(np.uint16)), i=pacco(T.ravel().astype(np.uint16 if len(o) < 65536 else np.uint32)[:, None]), larghi=len(o) >= 65536)
    for k, v in extra.items(): j[k] = pacco(v[o])
    return j
def quat(M):   # matrici (n,3,3) -> quaternioni
    from scipy.spatial.transform import Rotation as R; q = R.from_matrix(M).as_quat(); return q * np.where(q[:, 3:] < 0, -1, 1)
DIR5 = np.array([[0, 0, 1.], [.8, 0, .6], [-.8, 0, .6], [0, .8, .6], [0, -.8, .6]])
def stanza(n):
    g = np.load(S + f'/g_{n}.npz'); st = pickle.load(open(S + f'/g_{n}.pkl', 'rb')); d = np.load(S + f'/d_{n}.npz'); cc = [np.load(S + f'/c_{n}_{q}.npz') if os.path.exists(S + f'/c_{n}_{q}.npz') else None for q in ('caldo', 'freddo')]; box = np.array([np.minimum(g['aP'].min(0), g['bP'].min(0) if len(g['bP']) else 1e9), np.maximum(g['aP'].max(0), g['bP'].max(0) if len(g['bP']) else -1e9)]); J = dict(id=n, box=box.round(4).tolist())
    # --- la carta della luce ---
    L = int(d['L']); y, x = d['y'], d['x']; W = np.zeros((L, L), np.float32); I = []
    np.add.at(W, (y, x), 1); pieno = W > 0
    def carta(v): a = np.zeros((L, L), np.float32); a[y, x] = v; return a
    for c, k in zip(cc, ('C', 'F')):
        dd = carta(d[k])
        if k == 'F': dd = allarga(dd, pieno); dd = gaussian_filter(dd, 1.1 * L / 1024) 
        if c is not None: a = c['carta'].mean(2) if c['carta'].ndim == 3 else c['carta']; pp = a > 1e-7; a = allarga(a, pp); a = np.minimum(a, np.percentile(a[pp], 99.7)) if pp.any() else a; a = gaussian_filter(a, .8); dd = dd + np.clip(zoom(a, L / a.shape[0], order=1), 0, None)
        I.append(allarga(dd, pieno))
    ao = allarga(carta(d['A']), pieno); ao = gaussian_filter(ao, 1.3 * L / 1024); salva(f'cripta_{n}_luce.webp', np.dstack([cod(I[0], SC['caldo']), cod(I[1], SC['freddo']), ao]) * 255, 88)
    V = np.zeros((L, L, 3), np.float32); V[y, x] = d['V']; di = carta(d['C']); no = np.zeros((L, L, 3), np.float32); T = g['aT']
    from statue import raster; yy, xx, k, w = raster(g['aL'] * L, T.astype(np.int64), L); nn = np.einsum('nk,nkj->nj', w, g['aN'][T[k]]); no[yy, xx] = nn / np.linalg.norm(nn, axis=1, keepdims=True); V, di, no = allarga(V, pieno), allarga(di, pieno), allarga(no, pieno); l = np.linalg.norm(V, axis=2, keepdims=True); D = V / np.maximum(l, 1e-6); t, b = telaio(no); forza = (l[..., 0] / np.maximum(I[0], 1e-6)).clip(0, 1); X, Y = (D * t).sum(2) * forza, (D * b).sum(2) * forza; r = L // 1024; m = lambda a: a[:L // r * r, :L // r * r].reshape(L // r, r, L // r, r).mean((1, 3)) if r > 1 else a; salva(f'cripta_{n}_verso.webp', np.dstack([m(X) * 127 + 128, m(Y) * 127 + 128, m(forza) * 255]), 84)
    pz = [dict(P=g['aP'], N=g['aN'], T=g['aT'], D=g['aD'], mat=g['amat'], tinta=g['atinta'], l=g['aL'].astype(np.float64))]
    if len(g['bT']):
        c = [d['bC'].copy(), d['bF'].copy()]
        for i in range(2):
            if cc[i] is not None and 'vertici' in cc[i].files: v = cc[i]['vertici']; v = v.mean(1) if v.ndim == 2 else v; s = np.zeros(len(g['bP'])); k = np.zeros(len(g['bP'])); t = g['bT'].ravel(); np.add.at(s, t, v[:len(t)]); np.add.at(k, t, 1); c[i] = c[i] + s / np.maximum(k, 1)
        l = np.linalg.norm(d['bV'], axis=1, keepdims=True); D = d['bV'] / np.maximum(l, 1e-6) * (l / np.maximum(c[0][:, None], 1e-6)).clip(0, 1)
        pz.append(dict(P=g['bP'], N=g['bN'], T=g['bT'], D=g['bD'], mat=g['bmat'], tinta=g['btinta'], c=np.c_[cod(c[0], SC['caldo']), cod(c[1], SC['freddo']), d['bA'], np.zeros(len(c[0]))].clip(0, 1) * 255., v=(D * 127 + 128).clip(0, 255)))
    pz = cuci(pz, nome=n)   # niente fessure: i bordi vicini passano dagli stessi vertici
    for q_, z in zip(('luce', 'punti'), pz): J[q_] = maglia(z['P'], z['N'], z['T'], z['D'], z['mat'], z['tinta'], dict(l=np.round(z['l'] * 65535).astype(np.uint16)) if q_ == 'luce' else dict(c=np.round(z['c']).astype(np.uint8), v=np.round(z['v']).astype(np.uint8)), box)
    # --- maschere: posto, giro, grandezza, tipo, coccio, luce che riceve (costante + verso) ---
    M = st['maschere']; o = sorted(range(len(M)), key=lambda i: (-M[i]['alta'], M[i]['p'][2])); lod = [M[i]['alta'] for i in o]; R_ = np.stack([np.stack([M[i]['d'], M[i]['su'], M[i]['n']], 1) for i in o]); P = np.stack([M[i]['p'] for i in o]); A = np.linalg.pinv(np.c_[np.ones(5), DIR5]); sh = []
    for i in range(2): v = cc[i]['sonde'].mean(2)[o] if cc[i] is not None and cc[i]['sonde'].ndim == 3 else (cc[i]['sonde'][o] if cc[i] is not None else np.full((len(M), 5), .15)); q = v @ A.T; sh.append(np.c_[q[:, :1], np.einsum('nij,nj->ni', R_, q[:, 1:])])
    J['maschere'] = dict(n=[int(sum(a == k for a in lod)) for k in (2, 1, 0)], p=pacco(np.round((P - box[0] + 2) / (box[1] - box[0] + 4) * 65535).clip(0, 65535).astype(np.uint16)), q=pacco(np.round(quat(R_) * 32767).astype(np.int16).view(np.uint16)), s=pacco(np.round(np.array([M[i]['s'] for i in o]) / 4 * 65535).astype(np.uint16)[:, None]), k=pacco(np.array([[M[i]['t'], round(M[i]['rotto'] * 255), round(M[i]['seme'] * 255)] for i in o], np.uint8)), h=pacco(np.concatenate(sh, 1).astype(np.float16).view(np.uint16)))
    C = np.array(st['candele'], float).reshape(-1, 6); J['candele'] = pacco(np.round(np.c_[(C[:, :3] - box[0] + 2) / (box[1] - box[0] + 4) * 65535, C[:, 3] * 40000, C[:, 4] * 400000, (C[:, 5] % 4) * 16000].clip(0, 65535)).astype(np.uint16)); J['nc'] = len(C); J['bracieri'] = [[round(float(v), 3) for v in b] for b in st['bracieri']]; J['freddi'] = [dict(f, p=[round(float(v), 3) for v in f['p']]) for f in st['freddi']]
    if st['trono']: J['trono'] = [round(float(v), 3) for v in st['trono']]
    f = os.path.join(MOD, f'cripta_{n}.json'); json.dump(J, open(f, 'w'), separators=(',', ':')); print(n, 'json', round(os.path.getsize(f) / 1024), 'KB, triangoli', J['luce']['t'] + J.get('punti', {'t': 0})['t'], 'maschere', J['maschere']['n'], flush=True)
def comune():   # le sei maschere in tre finezze (cambia solo la profondita')
    z = np.load(S + '/maglie_maschere.npz'); T_ = ['serena', 'vuota', 'riso', 'pianto', 'urlo', 'regina']; J = {}
    from scipy.interpolate import LinearNDInterpolator
    for k in ('alta', 'bassa', 'viso'): J[k] = dict(p=z[f'serena_{k}_P'][:, :2].round(4).ravel().tolist(), u=z[f'serena_{k}_U'].round(5).ravel().tolist(), z=np.stack([z[f'{t}_{k}_P'][:, 2] for t in T_], 1).round(4).ravel().tolist(), i=z[f'serena_{k}_T'].ravel().tolist())
    P, U = z['serena_alta_P'], z['serena_alta_U']; fr = np.arange(len(P)) < 197; c = P[0, :2]; an = np.linspace(0, 2 * np.pi, 11)[:-1]; bordo = P[169:197, :2] - c; ab = np.arctan2(bordo[:, 0], bordo[:, 1]) % (2 * np.pi); rb = np.hypot(*bordo.T); o = np.argsort(ab); r = np.interp(an, np.r_[ab[o] - 2 * np.pi, ab[o], ab[o] + 2 * np.pi], np.tile(rb[o], 3)); xy = np.concatenate([[c]] + [np.c_[c[0] + np.sin(an) * r * k, c[1] + np.cos(an) * r * k] for k in (.52, .985)]); q = np.stack([LinearNDInterpolator(z[f'{t}_alta_P'][:197, :2], z[f'{t}_alta_P'][:197, 2])(xy) for t in T_], 1); u = np.stack([LinearNDInterpolator(P[:197, :2], U[:197, k])(xy) for k in (0, 1)], 1); q = np.where(np.isfinite(q), q, -.1); u = np.where(np.isfinite(u), u, .1); t = [[0, 1 + i, 1 + (i + 1) % 10] for i in range(10)] + [x for i in range(10) for x in ([1 + i, 11 + i, 1 + (i + 1) % 10], [1 + (i + 1) % 10, 11 + i, 11 + (i + 1) % 10])]; T = np.array(t); a, b, d = (np.c_[xy, q[:, 0]][T[:, k]] for k in range(3)); T = T if np.cross(b - a, d - a)[:, 2].mean() > 0 else T[:, ::-1]; J['minima'] = dict(p=xy.round(4).ravel().tolist(), u=u.round(5).ravel().tolist(), z=q.round(4).ravel().tolist(), i=T.ravel().tolist())
    json.dump(J, open(os.path.join(MOD, 'cripta_comune.json'), 'w'), separators=(',', ':')); print('comune', {k: len(v['i']) // 3 for k, v in J.items()})
if __name__ == '__main__':
    comune()
    for n in (sys.argv[1].split(',') if len(sys.argv) > 1 else STANZE): stanza(n)
