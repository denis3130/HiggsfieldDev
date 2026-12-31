"""I degenti si rivestono: la testa resta quella del personaggio, sotto c'e' un corpo a pelle nuda (Sports_Male_01 / Sports_Female_01), sopra il camice ricavato dalla tunica di Male_Adult_21 oppure i calzoni che aveva.
Gli scheletri Rocketbox dello stesso sesso sono identici: i pezzi combaciano senza spostarli."""
import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay, cKDTree
import base
from maglia import Maglia, bordo, normali_lisce, pezzi_staccati, saldati, unita
from rumore import rampa


def aggiungi(m, a, k, nomi):
    """Aggiunge alla maglia m i triangoli k della maglia a. nomi: {materiale di a: nome nuovo della sorgente}."""
    v = np.unique(a.tri[k]); ix = np.full(len(a.co), -1); ix[v] = np.arange(len(v)) + len(m.co)
    for n in ('co', 'W', 'pesi80'): setattr(m, n, np.concatenate([getattr(m, n), getattr(a, n)[v]]))
    m.forme = {n: np.concatenate([d, np.zeros((len(v), 3))]) for n, d in m.forme.items()}
    for x, n in nomi.items():
        m.sorgenti.append(n); m.materiali.append(n)
        for tipo in ('color', 'normal', 'specular'): m.texture[f'{n}_{tipo}'] = a.texture[f'{x}_{tipo}']
    q = np.array([m.sorgenti.index(nomi[x]) if x in nomi else -1 for x in a.sorgenti])[a.src[k]]; m.tri = np.concatenate([m.tri, ix[a.tri[k]]]); m.src, m.mat = np.concatenate([m.src, q]), np.concatenate([m.mat, q]); m.occhio = np.concatenate([m.occhio, np.zeros(len(q), np.int8)])
    for n in ('uv', 'uv0', 'no'): setattr(m, n, np.concatenate([getattr(m, n), getattr(a, n)[k]]))


def campioni(co, tri, n=9):
    """Nuvola fitta sulla superficie (per trovare il punto piu' vicino): punti e normali."""
    g = np.array([(i, j) for i in range(n + 1) for j in range(n + 1 - i)], float) / n; b = np.concatenate([g, 1 - g.sum(1, keepdims=True)], 1); N = normali_lisce(co, tri)
    return np.einsum('kb,tbc->tkc', b, co[tri]).reshape(-1, 3), unita(np.einsum('kb,tbc->tkc', b, N[tri]).reshape(-1, 3))


def orlo(co, tri, basso):
    """Vertici dell'apertura piu' bassa di un pezzo (il fondo del collo)."""
    s = saldati(co); F = s[tri]; e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); u = u[c == 1]; z = np.zeros(s.max() + 1); z[s] = co[:, 2]; vivi = {int(u[z[u].min(1).argmin(), 0])}; prima = 0
    while len(vivi) != prima: prima = len(vivi); k = np.isin(u, list(vivi)).any(1); vivi |= set(u[k].reshape(-1).tolist())
    return np.flatnonzero(np.isin(s, list(vivi)) & (co[:, 2] < basso))


def collo(m, a):
    """Prolunga il collo del personaggio col collo del corpo nudo: il bordo della testa si posa sull'altra superficie, che sotto rientra di un millimetro."""
    h = m.quali('head'); vh = np.unique(m.tri[h]); b = orlo(m.co, m.tri[h], m.punti['Head'][2] + .03); ka = a.quali('head'); Pa, _ = campioni(a.co, a.tri[ka]); d, _ = cKDTree(m.co[b]).query(m.co[vh]); w = rampa(d, .045, .0); d, j = cKDTree(Pa).query(m.co[vh]); w *= d < .02; nuovi = m.co.copy(); nuovi[vh] += (Pa[j] - m.co[vh]) * w[:, None]; m.deforma(nuovi)
    d, _ = cKDTree(campioni(m.co, m.tri[h])[0]).query(a.co); s = saldati(a.co); F = s[a.tri]; libero = np.zeros(s.max() + 1, bool); libero[s[d > .003]] = True; preso = np.zeros(s.max() + 1, bool); preso[s[orlo(a.co, a.tri[ka], a.punti['Head'][2] + .03)]] = True; quanti = 0
    while preso.sum() != quanti: quanti = preso.sum(); k = ka & (preso & libero)[F].any(1); preso[F[k].reshape(-1)] = True   # dal fondo del collo in su, finche' non lo copre la testa
    anello = np.zeros(s.max() + 1, bool); anello[F[k]] = True; k |= ka & anello[F].any(1)      # e un giro in piu', nascosto sotto la testa: niente fessure
    q = np.flatnonzero(ka); g = pezzi_staccati(a.co, a.tri[q]); alto = np.full(g.max() + 1, -9.); np.maximum.at(alto, g, a.co[a.tri[q]][..., 2].max(1)); k[q[alto[g] < a.punti['Neck'][2] + .05]] = True      # nel corpo di donna la nuca bassa e' un pezzo a parte, dietro i lacci del costume
    a.co = a.co - normali_lisce(a.co, a.tri) * (.0014 * ~libero[s])[:, None]; aggiungi(m, a, k, {'head': 'collo'})


def costume(uv):
    """Dove sta il costume nella texture del corpo di donna."""
    return (uv[:, 0] > .27) & (uv[:, 0] < .73) & (uv[:, 1] < .245)


def spalline(a):
    """I lacci del costume, che girano dietro il collo, si adagiano a filo della pelle attorno (il colore lo aggiusta la pittura)."""
    k = a.quali('body') & costume(a.uv0.mean(1)); s = saldati(a.co); F = s[a.tri]; P = np.zeros((s.max() + 1, 3)); P[s] = a.co; libero = np.zeros(len(P), bool); libero[F[k]] = True; libero[F[~k]] = False; libero &= P[:, 2] > 1.37; e = np.unique(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]], F[:, [1, 0]], F[:, [2, 1]], F[:, [0, 2]]]), axis=0); e = e[libero[e[:, 0]]]
    for _ in range(80): M = np.zeros_like(P); np.add.at(M, e[:, 0], P[e[:, 1]]); P[libero] = (M / np.maximum(np.bincount(e[:, 0], minlength=len(P)), 1)[:, None])[libero]
    laccio = np.zeros(len(P), bool); laccio[F[k]] = True; mossi = (laccio & (P[:, 2] > 1.36))[F].any(1); a.co = P[s]; a.no[mossi] = normali_lisce(a.co, a.tri)[a.tri[mossi]]


def nudo(sigla, scoperto, resta=None):
    """Personaggio senza i vestiti di partenza (tranne i triangoli `resta(maglia)`), col corpo nudo dove `scoperto(punti, maglia)` e' vero."""
    m = Maglia(sigla); f = sigla == 'paziente4'; a = Maglia('corpo_f' if f else 'corpo_m')
    if f: spalline(a)
    if sigla == 'paziente1': m.tieni(~m.quali('opacity')); m.materiali.pop(); m.sorgenti.pop()      # le poche carte sulle tempie si vedevano come toppe: i capelli corti sono gia' dipinti sul cranio
    m.tieni(~m.quali('body') | (resta(m) if resta else False)); m.rovesce = set() if f else {'collo'}; collo(m, a); aggiungi(m, a, a.quali('body') & scoperto(a.co, a)[a.tri].any(1), {'body': 'pelle'}); m.costume = costume if f else None; return m


def sotto(m, chi, n, zona, aria=.0028, massimo=.011, profondo=.016):
    """I punti delle sorgenti `chi` coperti dalla sorgente n (mascherina, camice; dove `zona(punti, normali)` e' vero) stanno almeno `aria` sotto di lei: la pelle non la buca."""
    v = np.unique(m.tri[np.isin(m.src, [m.sorgenti.index(x) for x in chi]) & (m.occhio == 0)]); P, N = campioni(m.co, m.tri[m.src == m.sorgenti.index(n)], 8); k = zona(P, N); P, N = P[k], N[k]; A = cKDTree(P); nuovi = m.co.copy()
    for _ in range(3): d, j = A.query(nuovi[v]); h = ((nuovi[v] - P[j]) * N[j]).sum(1); lato = np.sqrt(np.maximum(d * d - h * h, 0)); nuovi[v] -= N[j] * (np.clip(h + aria, 0, massimo) * rampa(lato, .007, .002) * (np.abs(h) < profondo))[:, None]
    m.deforma(nuovi)


def una_faccia(m, n):
    """Cuffia e mascherina hanno due facce uguali e opposte: resta quella in fuori (il materiale si vede da tutte e due le parti)."""
    q = np.flatnonzero(m.src == m.sorgenti.index(n)); T = m.co[m.tri[q]]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); dentro = ((T.mean(1) - m.punti['Head'] - [0, .012, .085]) * f).sum(1) < 0
    _, i, c = np.unique(np.sort(saldati(m.co)[m.tri[q]], 1), axis=0, return_inverse=True, return_counts=True); k = np.ones(len(m.tri), bool); k[q[dentro & (c[i.reshape(-1)] > 1)]] = False; m.tieni(k); return int((~k).sum())


def scopri(m, coperti, copre, tranne=(), margine=.010, profondo=.03):
    """Toglie i triangoli `coperti` che stanno del tutto sotto i triangoli `copre` (cuffia, cappello), lontano dai loro bordi: da lontano, con meno triangoli, li bucherebbero. tranne: ellissoidi (centro, raggi) da lasciare."""
    P, N = campioni(m.co, m.tri[copre], 20); vicini, B, _ = bordo(m.co, m.tri[copre]); B = B[sorted(vicini)]; q = np.flatnonzero(coperti & (m.occhio == 0)); g = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3] * 3]); X = np.einsum('gk,tkc->tgc', g, m.co[m.tri[q]]).reshape(-1, 3)
    d, j = cKDTree(P).query(X); h = ((X - P[j]) * N[j]).sum(1); via = (h < .001) & (h > -profondo) & (d * d - h * h < .005 ** 2)
    if len(B): via &= cKDTree(B).query(X)[0] > margine
    for c, r in tranne: via &= np.linalg.norm((X - c) / r, axis=1) > 1
    k = np.ones(len(m.tri), bool); k[q[via.reshape(len(q), -1).all(1)]] = False; m.tieni(k); return int((~k).sum())


def braccio(co, p):
    """Posizione lungo il braccio (0 spalla, 1 gomito, 2 polso) e distanza dall'asse, sul lato di ogni punto."""
    t, r = np.full(len(co), -1.), np.zeros(len(co))
    for l, k in (('L', co[:, 0] > 0), ('R', co[:, 0] <= 0)):
        A, B, C = p[f'{l} UpperArm'], p[f'{l} Forearm'], p[f'{l} Hand']; u, w = B - A, C - B; x, y = (co - A) @ u / (u @ u), (co - B) @ w / (w @ w); q = np.where(y > 0, 1 + y, np.minimum(x, 1)); asse = np.where((y > 0)[:, None], B + y[:, None] * w, A + x[:, None] * u); t[k], r[k] = q[k], np.linalg.norm(co - asse, axis=1)[k]
    return t, r


def cintura(m, n='body', alto=.8, spesso=.022):
    """Il bordo alto dei calzoni (prima stava sotto la maglia): messo in linea, con la pelle sotto e uno spessore verso la pelle, cosi' dall'alto non si guarda dentro."""
    i = m.sorgenti.index(n); q = np.flatnonzero(m.src == i); vicini, P, s = bordo(m.co, m.tri[q]); b = np.array([x for x in vicini if P[x, 2] > alto]); A = np.c_[np.ones(len(b)), P[b, :2]]; su = np.zeros(len(P)); su[b] = A @ np.linalg.lstsq(A, P[b, 2], rcond=None)[0] - P[b, 2]; nuovi = m.co.copy(); nuovi[:, 2] += su[s]; m.deforma(nuovi)
    sotto(m, ('pelle',), n, lambda P, N: P[:, 2] > alto, .012, .04, .06); in_b = np.isin(s, b); T = m.tri[q]; e = np.concatenate([T[:, [k, (k + 1) % 3]] for k in range(3)]); t, k = np.tile(q, 3), np.repeat(range(3), len(q)); chiave = np.sort(s[e], 1); _, inv, c = np.unique(chiave, axis=0, return_inverse=True, return_counts=True)
    w = (c[inv.reshape(-1)] == 1) & in_b[e].all(1); e, t, k = e[w], t[w], k[w]; v = e.reshape(-1); D = m.co[v] * [1, 1, 0]; D -= [0, D[:, 1].mean(), 0]; C = m.co[v] - unita(D) * spesso - [0, 0, .014]; ix = np.arange(len(v)).reshape(-1, 2) + len(m.co); nt = np.concatenate([np.c_[e[:, 1], e[:, 0], ix[:, 0]], np.c_[e[:, 1], ix[:, 0], ix[:, 1]]]); d = np.arange(len(t))
    for x in ('W', 'pesi80'): z = getattr(m, x); setattr(m, x, np.concatenate([z, z[v]]))
    m.co = np.concatenate([m.co, C]); m.forme = {x: np.concatenate([f, np.zeros((len(v), 3))]) for x, f in m.forme.items()}; m.tri = np.concatenate([m.tri, nt]); f = np.cross(m.co[nt[:, 1]] - m.co[nt[:, 0]], m.co[nt[:, 2]] - m.co[nt[:, 0]])
    for x in ('uv', 'uv0'): z = getattr(m, x); ua, ub, uc = z[t, k], z[t, (k + 1) % 3], z[t, (k + 2) % 3]; ga, gb = ua + (uc - ua) * .2, ub + (uc - ub) * .2; setattr(m, x, np.concatenate([z, np.stack([ub, ua, ga], 1), np.stack([ub, ga, gb], 1)]))
    m.no = np.concatenate([m.no, np.repeat(unita(f)[:, None], 3, 1)]); m.src, m.mat, m.occhio = (np.concatenate([z, np.full(2 * len(d), o)]).astype(z.dtype) for z, o in ((m.src, i), (m.mat, m.mat[q[0]]), (m.occhio, 0)))


def rattoppa(a, b, aria=.012, passo=.032):
    """Chiude il buco che la tunica ha tra le spalle e attorno al collo (nell'originale lo copriva il copricapo): una pezza che segue la schiena di `b` (corpo nudo) a `aria` dalla pelle e arriva ai lati dell'apertura."""
    tk = a.tri[a.quali('body')]; vicini, P, s = bordo(a.co, tk); g = [max(vicini, key=lambda x: P[x, 2])]
    while True:      # l'apertura, in fila
        y = [x for x in vicini[g[-1]] if x not in g[-2:]]
        if not y or y[0] == g[0]: break
        g.append(y[0])
    piano = lambda p: np.stack([p[:, 0], p[:, 2] - p[:, 1]], 1); dentro = lambda p: cv2.pointPolygonTest(G, (float(p[0]), float(p[1])), True); uno = np.zeros(len(P), int); uno[s] = np.arange(len(s))
    lati = [(x, y, i / n) for x, y in zip(g, g[1:] + g[:1]) for n in [int(np.ceil(np.linalg.norm(P[x] - P[y]) / (passo * .7)))] for i in range(n)]; A, B = (np.array([l[i] for l in lati]) for i in (0, 1)); q = np.array([l[2] for l in lati])[:, None]; tra = lambda v: v[A] * (1 - q) + v[B] * q      # i lati lunghi si spezzano: la pezza combacia
    R = tra(P); G = piano(R).astype(np.float32); u0 = a.uv0[a.quali('body')]; busto = np.abs(u0.mean(1)[:, 0] - .5) < .15; uv = np.full((len(P), 2), np.nan); uv[s[tk[busto].reshape(-1)]] = u0[busto].reshape(-1, 2); uv = tra(uv); noti = np.isfinite(uv[:, 0])
    X, N = campioni(b.co, b.tri[b.quali('body', 'head')], 8); k = (N @ [0, .7, .7] > .15) & (X[:, 2] > R[:, 2].min() - .1) & (X[:, 2] < b.punti['Neck'][2] + .08); X = X[k] + N[k] * aria; (x0, y0), (x1, y1) = G.min(0), G.max(0); x, y = np.meshgrid(np.arange(x0, x1, passo), np.arange(y0, y1, passo)); x[1::2] += passo / 2; Q = np.stack([x, y], -1).reshape(-1, 2); Q = Q[[dentro(p) > passo * .45 for p in Q]]
    j = cKDTree(piano(X)).query(np.concatenate([G, Q]))[1]; D = R - X[j[:len(G)]]; D *= np.minimum(1, .015 / np.maximum(np.linalg.norm(D, axis=1), 1e-9))[:, None]; C = X[j[len(G):]] + RBFInterpolator(G, D, kernel='linear', smoothing=1e-3)(Q); V, V3 = np.concatenate([G, Q]), np.concatenate([R, C]); T = Delaunay(V).simplices; T = T[[dentro(V[t].mean(0)) > 0 for t in T]]
    gira = np.cross(V3[T[:, 1]] - V3[T[:, 0]], V3[T[:, 2]] - V3[T[:, 0]]) @ [0, .7, .7] < 0; T[gira] = T[gira][:, ::-1]; U = RBFInterpolator(G[noti], uv[noti], smoothing=1e-4)(V); U[:len(G)][noti] = uv[noti]; d, j = cKDTree(b.co).query(C, k=4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); T3 = T + len(a.co)
    for n in ('W', 'pesi80'): v = getattr(a, n); setattr(a, n, np.concatenate([v, tra(v[uno]), (getattr(b, n)[j] * w[..., None]).sum(1)]))
    a.co = np.concatenate([a.co, V3]); a.forme = {}; a.tri = np.concatenate([a.tri, T3]); i = a.materiali.index('body'); a.mat, a.src = (np.concatenate([v, np.full(len(T), i)]) for v in (a.mat, a.src)); a.occhio = np.concatenate([a.occhio, np.zeros(len(T), np.int8)])
    for n, v in (('uv', U[T]), ('uv0', U[T]), ('no', np.zeros((len(T), 3, 3)))): setattr(a, n, np.concatenate([getattr(a, n), v]))


def camice(m, orlo_z=.52, manica=.62, svaso=.016, femmina=False):
    """Camice da degente: la tunica accorciata, maniche larghe a meta' braccio, appoggiata alle spalle; il taglio preciso lo fa la trasparenza."""
    a = Maglia('tunica'); p = a.punti; P = a.co; t, r = braccio(P, p); su = a.W[:, [i for i, n in enumerate(base.OSSA) if 'UpperArm' in n or 'Forearm' in n]].sum(1); mano = a.W[:, [i for i, n in enumerate(base.OSSA) if 'Hand' in n or 'Finger' in n]].sum(1); larga = np.zeros_like(P)
    for l, k in (('L', P[:, 0] > 0), ('R', P[:, 0] <= 0)): A, B = p[f'{l} UpperArm'], p[f'{l} Forearm']; u = unita(B - A); q = P - A; q = q - (q @ u)[:, None] * u; larga += unita(q) * (k * su * rampa(t, .05, manica) * svaso)[:, None]
    c = P[:, :2] - [0, .02]; larga[:, :2] += c * (.07 * rampa(P[:, 2], .95, .5) * (su < .2))[:, None]; a.deforma(P + larga); fuori = (P[:, 2] < orlo_z - .035) | ((su > .4) & (t > manica + .10)) | (mano > .3); k = a.quali('body') & (~fuori)[a.tri].any(1)
    q = np.unique(a.tri[a.quali('body')]); b = Maglia('corpo_f' if femmina else 'corpo_m'); s = saldati(a.co)
    if femmina: J = [n for n in p if n in b.punti and n.split(' ')[-1] in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot')]; A, B = (np.concatenate([[z[n] + [0, y, 0] for n in J] for y in (-.12, .12)]) for z in (p, b.punti)); a.co[q] += RBFInterpolator(A, B - A, kernel='linear', degree=1)(a.co[q])      # dalle giunture di lui a quelle di lei, con una deformazione morbida
    B, N = campioni(b.co, b.tri[b.quali('body', 'head')], 6); k1 = B[:, 2] < b.punti['Neck'][2] + .03; B, N = B[k1], N[k1]; A = cKDTree(B); X = a.co[q]; alto = rampa(X[:, 2], b.punti['Neck'][2] - .17, b.punti['Neck'][2] - .10)
    for _ in range(6):      # la stoffa sta un centimetro sopra la pelle; su spalle e schiena ci si appoggia; si sposta a zone, senza aprire le pieghe
        d, j = A.query(X); h = ((X - B[j]) * N[j]).sum(1); v = N[j] * ((np.maximum(.011 - h, 0) - alto * np.maximum(h - .014, 0) * .7) * (d < .07))[:, None]; d, j = cKDTree(X).query(X, k=20); w = np.exp(-(d / .022) ** 2); X = X + (v[j] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    a.co[q] = X
    M = np.zeros((s.max() + 1, 3)); C = np.zeros(s.max() + 1); np.add.at(M, s, a.co); np.add.at(C, s, 1); a.co = (M / np.maximum(C, 1)[:, None])[s]; prima = len(a.tri); rattoppa(a, b); a.no = normali_lisce(a.co, a.tri[a.quali('body')])[a.tri]
    aggiungi(m, a, np.concatenate([k, np.ones(len(a.tri) - prima, bool)]), {'body': 'camice'})
