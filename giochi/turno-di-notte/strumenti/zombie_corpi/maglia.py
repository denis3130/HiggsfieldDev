"""La maglia di uno zombie fuori da Blender: espressione del viso, ritocchi alla forma, capelli, livelli di dettaglio, scrittura del modello."""
import json, os
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import base, esporta


def unita(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def saldati(co, passo=2e-5):
    """Indice del punto saldato per ogni vertice (stessa posizione = stesso punto)."""
    return np.unique(np.round(co / passo).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)


def pezzi_staccati(co, tri):
    s = saldati(co); F = s[tri]; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); n = s.max() + 1
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1][F[:, 0]]


def bordo(co, tri):
    """Lati aperti di una maglia come {punto saldato: vicini}, e i punti."""
    s = saldati(co); F = s[tri]; u, c = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0, return_counts=True); P = np.zeros((s.max() + 1, 3)); P[s] = co; vicini = {}
    for x, y in u[c == 1]: vicini.setdefault(x, []).append(y); vicini.setdefault(y, []).append(x)
    return vicini, P, s


def normali_lisce(co, tri):
    """Una normale per vertice, continua dove i vertici si toccano."""
    s = saldati(co); f = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]]); n = np.zeros((s.max() + 1, 3))
    for k in range(3): np.add.at(n, s[tri[:, k]], f)
    return unita(n)[s]


def semplifica(tri, co, att, pesi, fermi, voluti):
    """meshoptimizer: toglie triangoli tenendo i vertici che ci sono gia' (uv, pesi e cuciture restano esatti)."""
    import ctypes as C
    from meshoptimizer._loader import lib
    f = lib.meshopt_simplifyWithAttributes; f.restype = C.c_size_t; P = C.c_void_p; N = C.c_size_t; f.argtypes = [P, P, N, P, N, N, P, N, P, N, P, N, C.c_float, C.c_uint, P]
    I = np.ascontiguousarray(tri.reshape(-1), np.uint32); X = np.ascontiguousarray(co, np.float32); A = np.ascontiguousarray(att, np.float32); W = np.array(pesi, np.float32); L = np.ascontiguousarray(fermi, np.uint8); d = np.zeros_like(I); e = C.c_float()
    n = f(d.ctypes.data, I.ctypes.data, len(I), X.ctypes.data, len(X), 12, A.ctypes.data, 4 * A.shape[1], W.ctypes.data, len(W), L.ctypes.data, voluti * 3, 1., 0, C.addressof(e)); return d[:n].reshape(-1, 3).astype(np.int64)


class Maglia:
    """co: vertici (m, assi di Blender)  tri, mat: triangoli  uv, no: per angolo  W: pesi sulle 43 ossa  punti: riferimenti del viso."""

    def __init__(s, sigla):
        d = np.load(f'{base.LAVORO}/geo/{sigla}.npz'); s.sigla = sigla; s.co = d['co'].astype(np.float64); s.tri = d['tri'].copy(); s.mat = d['mat'].copy(); s.uv = d['uv'].astype(np.float64); s.no = d['no'].astype(np.float64)
        s.materiali = [str(m) for m in d['materiali']]; s.sorgenti = list(s.materiali); s.src = s.mat.copy(); s.uv0 = s.uv.copy(); s.texture = dict(str(t).split('=', 1) for t in d['texture']); s.nomi = [str(n) for n in d['ossa']]; s.riposo = d['riposo']; s.code = d['code']; s.pesi80 = d['pesi'].astype(np.float64)
        s.forme = {str(n): d['forme'][i].astype(np.float64) for i, n in enumerate(d['nomi_forme'])} if 'forme' in d else {}
        R = np.zeros((len(s.co), len(base.OSSA)))
        for i, n in enumerate(s.nomi): R[:, base.OSSA.index(s.tenuta(n))] += s.pesi80[:, i]
        s.W = R; s.punti = {n[6:]: s.riposo[i][:3, 3] for i, n in enumerate(s.nomi)}
        c = pezzi_staccati(s.co, s.tri); s.occhio = np.zeros(len(s.tri), np.int8)   # 1 = destro del personaggio, 2 = sinistro
        for u in np.unique(c[s.quali('head')]):
            q = c == u
            if q.sum() == 126: s.occhio[q] = 1 if s.co[s.tri[q]][..., 0].mean() < 0 else 2
        for k, n in ((1, 'occhioR'), (2, 'occhioL')): s.punti[n] = s.co[np.unique(s.tri[s.occhio == k])].mean(0)

    def tenuta(s, n):
        """Osso del gioco a cui passano i pesi di `n`: quello tenuto piu' vicino salendo."""
        if n in base.OSSA: return n
        k = n[6:]
        if k[2:8] == 'Finger': return n[:n.index('Finger') + 7] + '1'  # la punta del dito segue la seconda parte, non la prima
        return 'Bip01 MJaw' if k in ('MBottomLip', 'MTongue', 'LMouthBottom', 'RMouthBottom') else 'Bip01 Head'

    def quali(s, *m): return np.isin(s.mat, [s.materiali.index(x) for x in m if x in s.materiali])

    def minuti(s, limite):
        """Triangoli degli accessori che stanno in pezzi piu' piccoli di `limite` (m2): fibbie, lacci, bottoni."""
        r = np.zeros(len(s.tri), bool); k = np.flatnonzero(s.quali('accessori'))
        if len(k): g = pezzi_staccati(s.co, s.tri[k]); T = s.co[s.tri[k]]; r[k] = np.bincount(g, np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2)[g] < limite
        return r

    def deforma(s, nuovi):
        """Sposta i vertici e gira le normali originali di quanto e' girata la superficie."""
        a, b = normali_lisce(s.co, s.tri), normali_lisce(nuovi, s.tri); c = (a * b).sum(1); v = np.cross(a, b); k = c < .6; v[k], c[k] = 0, 1; A, V, c = s.no, v[s.tri], c[s.tri][..., None]      # dove due facce opposte si toccano (mascherina, lacci) la media non dice niente: normale com'era
        s.no = unita(A * c + np.cross(V, A) + V * ((V * A).sum(-1, keepdims=True) / np.maximum(1 + c, 1e-3))); s.co = nuovi

    def espressione(s, ricetta): s.deforma(s.co + sum(s.forme[n] * k for n, k in ricetta.items()))

    def ritocca(s, gobbe):
        """gobbe: [(punto, raggio (m, anche per asse), spostamento (m, vettore o numero lungo la normale), ossa ammesse)]"""
        n = normali_lisce(s.co, s.tri); d = np.zeros_like(s.co); viso = s.W[:, [base.OSSA.index('Bip01 ' + x) for x in ('Head', 'MJaw', 'Neck')]].sum(1)
        for p, r, q in gobbe:
            k = np.exp(-(((s.co - np.asarray(p)) / np.asarray(r)) ** 2).sum(1)) * viso; d += (k[:, None] * np.asarray(q)) if np.ndim(q) else n * (k * q)[:, None]
        fermi = np.unique(s.tri[s.occhio > 0]); d[fermi] = 0; s.deforma(s.co + d)

    def tieni(s, k):
        for n in ('tri', 'mat', 'uv', 'no', 'occhio', 'uv0', 'src'): setattr(s, n, getattr(s, n)[k])

    def capelli(s, nome='opacity', morbido=.88):
        """Le ciocche dell'originale sono doppie (due facce uguali e opposte): ne resta una, girata in fuori, con normali morbide."""
        q = s.quali(nome)
        if not q.any(): return
        co = s.co; F = saldati(co)[s.tri]; ch = np.sort(F, 1); c = s.punti['Head'] + [0, .012, .085]; m = co[s.tri].mean(1); g = np.cross(co[s.tri[:, 1]] - co[s.tri[:, 0]], co[s.tri[:, 2]] - co[s.tri[:, 0]]); verso = ((m - c) * g).sum(1) > 0
        ordine = np.lexsort((~verso, ch[:, 2], ch[:, 1], ch[:, 0])); primo = np.ones(len(ordine), bool); primo[1:] = (ch[ordine][1:] != ch[ordine][:-1]).any(1); resta = np.zeros(len(q), bool); resta[ordine[primo]] = True; s.tieni(resta | ~q)
        q = s.quali(nome); m = co[s.tri].mean(1); g = np.cross(co[s.tri[:, 1]] - co[s.tri[:, 0]], co[s.tri[:, 2]] - co[s.tri[:, 0]]); gira = q & (((m - c) * g).sum(1) < 0)
        for n in ('tri', 'uv', 'no', 'uv0'): getattr(s, n)[gira] = getattr(s, n)[gira][:, ::-1]
        from scipy.spatial import cKDTree
        g[gira] *= -1; v = np.unique(s.tri[s.quali('head')]); v = v[co[v][:, 2] > s.punti['Head'][2] - .02]; d, j = cKDTree(co[v]).query(co[s.tri[q]].reshape(-1, 3), k=8); w = 1 / (d + .004) ** 2; n = unita((normali_lisce(co, s.tri[s.quali('head')])[v][j] * w[..., None]).sum(1)).reshape(-1, 3, 3)   # luce del cranio sotto: le ciocche non si staccano dal resto
        s.no[q] = unita(n * morbido + normali_lisce(co, s.tri[q])[s.tri[q]] * (1 - morbido))

    def arrotonda(s, k, soglia=.0009):
        """Cranio, nuca e cappelli meno spigolosi: i lati dove la superficie vera si scosta dalla corda piu' di `soglia` (m) si spezzano a meta' e il punto nuovo va sulla curva. k: triangoli da guardare."""
        P = saldati(s.co); N = normali_lisce(s.co, s.tri[k]); E = s.tri[:, [[0, 1], [1, 2], [2, 0]]]; a, b = E[..., 0], E[..., 1]; d = s.co[b] - s.co[a]; na, nb = N[a], N[b]; gonfio = ((d * nb).sum(-1, keepdims=True) * nb - (d * na).sum(-1, keepdims=True) * na) / 8; g = np.linalg.norm(gonfio, axis=-1)
        chiave = np.sort(P[E], -1); chiave = chiave[..., 0] * (P.max() + 1) + chiave[..., 1]; spezza = k[:, None] & (g > soglia) & (g < .008) & ((na * nb).sum(-1) > .25); spezza = np.isin(chiave, chiave[spezza]) & (s.occhio == 0)[:, None]
        q = np.flatnonzero(spezza.any(1)); lati = np.sort(E[spezza], -1); u, primo, inv = np.unique(lati, axis=0, return_index=True, return_inverse=True); M = np.full((len(s.tri), 3), -1); M[spezza] = len(s.co) + inv.reshape(-1); curva = {c: v for c, v in zip(chiave[k[:, None] & spezza], gonfio[k[:, None] & spezza])}; alza = np.array([curva[c] for c in chiave[spezza][primo]])
        meta = lambda v: (v[u[:, 0]] + v[u[:, 1]]) / 2
        nuove = {n: np.concatenate([getattr(s, n), meta(getattr(s, n))]) for n in ('W', 'pesi80')}; s.co = np.concatenate([s.co, meta(s.co) + alza]); s.W, s.pesi80 = nuove['W'], nuove['pesi80']; s.forme = {}
        T, I, A = [], [], []   # triangoli nuovi: indici, triangolo di partenza, pesi degli angoli
        e = np.eye(3); m = np.array([[.5, .5, 0], [0, .5, .5], [.5, 0, .5]])
        for t in q:
            c = [(s.tri[t, i], e[i]) for i in range(3)]; z = [(M[t, i], m[i]) if spezza[t, i] else None for i in range(3)]; n = int(spezza[t].sum())
            if n == 3: f = [(c[0], z[0], z[2]), (z[0], c[1], z[1]), (z[2], z[1], c[2]), (z[0], z[1], z[2])]
            elif n == 2: i = int(np.flatnonzero(~spezza[t])[0]); a, b, o = c[i], c[(i + 1) % 3], c[(i + 2) % 3]; x, y = z[(i + 1) % 3], z[(i + 2) % 3]; f = [(y, x, o), (a, b, x), (a, x, y)]
            else: i = int(np.flatnonzero(spezza[t])[0]); a, b, o = c[i], c[(i + 1) % 3], c[(i + 2) % 3]; f = [(a, z[i], o), (z[i], b, o)]
            T += [[v[0] for v in x] for x in f]; A += [[v[1] for v in x] for x in f]; I += [t] * len(f)
        I, A = np.array(I), np.array(A); resta = np.ones(len(s.tri), bool); resta[q] = False; s.tri = np.concatenate([s.tri[resta], np.array(T)])
        for n in ('uv', 'uv0', 'no'): v = getattr(s, n); setattr(s, n, np.concatenate([v[resta], np.einsum('fck,fkd->fcd', A, v[I])]))
        s.no = unita(s.no)
        for n in ('mat', 'occhio', 'src'): v = getattr(s, n); setattr(s, n, np.concatenate([v[resta], v[I]]))
        return len(I) - len(q)

    # ---- livelli di dettaglio e scrittura ----
    def tavola(s, k=slice(None)):
        """Vertici spezzati per uv, normale e materiale: (tri, vertice, uv, no, mat del vertice)."""
        t = s.tri[k].reshape(-1); u, n, m = s.uv[k].reshape(-1, 2), s.no[k].reshape(-1, 3), np.repeat(s.mat[k], 3); p = saldati(s.co)[t]
        K = np.concatenate([p[:, None], np.round(u * 65536).astype(np.int64), np.round(n * 60).astype(np.int64), m[:, None]], 1); _, primo, inv = np.unique(K, axis=0, return_index=True, return_inverse=True)
        return inv.reshape(-1, 3), t[primo], u[primo], n[primo], m[primo]

    def riduci(s, gruppi):
        """Meno triangoli, gruppo per gruppo (materiali, triangoli voluti), senza aprire cuciture: i vertici comuni a gruppi diversi (capelli a parte) restano fermi."""
        import copy
        r = copy.copy(s); P = saldati(s.co); chi = np.full(P.max() + 1, -1); comuni = np.zeros(P.max() + 1, bool); K = [s.quali(*g[0]) for g in gruppi]; F = P[s.tri]
        for i, k in enumerate(K):
            if 'capelli' not in gruppi[i][0]: v = np.unique(F[k]); comuni[v[(chi[v] >= 0)]] = True; chi[v] = i
        aperti = bordo(s.co, s.tri[~s.quali('capelli', 'camice') & ~s.minuti(.05)])[0]; comuni[np.array(list(aperti), int)] = True      # e anche i bordi aperti, dove si incontrano i pezzi di persone diverse
        fuori = []
        for (g, voluti, *opz), k in zip(gruppi, K):
            if voluti <= 0 or not k.any(): continue
            tri, v, u, n, m = s.tavola(k); o = opz[0] if opz else {}
            if len(tri) > voluti:
                w = s.W[v]; w = w[:, np.argsort(-w.std(0))[:20]]; tri = semplifica(tri, s.co[v], np.concatenate([n, u, w], 1), [o.get('normali', .35)] * 3 + [o.get('uv', .6)] * 2 + [.15] * 20, comuni[P[v]], int(voluti))
            fuori.append((v[tri], u[tri], n[tri], m[tri[:, 0]]))
        r.tri, r.uv, r.no, r.mat = (np.concatenate(x) for x in zip(*fuori)); return r

    def pezzi(s, nome, ordine):
        """Pezzi pronti per il file, uno per materiale."""
        W = np.where(s.W < np.maximum(np.sort(s.W, 1)[:, -4][:, None], 1e-3), 0, s.W); W /= W.sum(1, keepdims=True); I = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, I, 1); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); I = np.where(q > 0, I, 0); pe = (I.astype(np.uint8), q.astype(np.uint8)); R = []
        for i, m in enumerate(ordine):
            k = s.quali(m)
            if not k.any(): continue
            t = s.tri[k].reshape(-1); R.append(esporta.pezzo(nome, i, s.co[t], s.no[k].reshape(-1, 3), [s.uv[k].reshape(-1, 2)], np.arange(len(t)).reshape(-1, 3), (pe[0][t], pe[1][t])))
        return R


def scrivi(uscita, sigla, livelli, materiali):
    """livelli: [Maglia] (lod0, lod1, lod2); materiali: {nome: definizione}, nell'ordine di disegno."""
    m = livelli[0]; R = m.riposo.copy(); R[:, :3, :3] /= np.linalg.norm(R[:, :3, :3], axis=1, keepdims=True); ossa = [(n, base.OSSA.index(padre(n)) if padre(n) else -1, R[m.nomi.index(n)]) for n in base.OSSA]; PZ = [p for i, l in enumerate(livelli) for p in l.pezzi(f'lod{i}', list(materiali))]
    j = dict(formato='tdn1', nome=sigla, materiali=[{**esporta.MATERIALE, 'nome': n, **d} for n, d in materiali.items()], pezzi=PZ, ossa=esporta.scheletro(ossa)); os.makedirs(os.path.dirname(uscita), exist_ok=True)
    with open(uscita, 'w') as f: json.dump(j, f, separators=(',', ':'), ensure_ascii=False)
    print(sigla, [sum(p['t'] for p in PZ if p['n'] == f'lod{i}') for i in range(len(livelli))], 'triangoli', os.path.getsize(uscita) // 1000, 'KB'); return j


def padre(n):
    """Padre nello scheletro del gioco."""
    k = n[6:]; t = base.TRONCO
    if k in t: return 'Bip01 ' + t[t.index(k) - 1] if k != 'Pelvis' else None
    l, o = k.split(' '); q = {'Clavicle': 'Neck', 'UpperArm': 'Clavicle', 'Forearm': 'UpperArm', 'Hand': 'Forearm', 'Thigh': 'Spine', 'Calf': 'Thigh', 'Foot': 'Calf', 'Toe0': 'Foot'}
    if o in q: p = q[o]; return f'Bip01 {p}' if p in t else f'Bip01 {l} {p}'
    return f'Bip01 {l} ' + (o[:-1] if len(o) == 8 else 'Hand')
