"""Dove sta la luce calcolata di ogni superficie. Le facce piane e grandi hanno una carta (secondo livello UV), pulita e senza tagli in mezzo ai muri,
impacchettata per stanza; le parti minute (tubi, smussi, stoffe) la tengono nei vertici, coi lati lunghi divisi perche' ce ne siano abbastanza.

Le coordinate delle carte sono in punti di texture (px), con l'origine in basso a sinistra come in Blender.
"""
import numpy as np
import cv2

MARGINE = 2  # punti liberi attorno a ogni carta (4 fra due carte)
BLOCCO = 4   # le carte sono allineate a blocchi di 4x4 punti (cottura.cpp ci tiene la luce dei rimbalzi)


def _assi(n):
    """Assi u, v del piano: per i muri u orizzontale e v in alto, per pavimenti e soffitti est e nord."""
    if abs(n[2]) > .9: u = np.array([1., 0, 0]); u -= n * (u @ n)
    else: u = np.cross([0., 0, 1], n)
    u /= np.linalg.norm(u); return u, np.cross(n, u)


def piani(P, densita, area_min=.02, passo=.025, lato_min=0.):
    """Raggruppa i triangoli complanari e vicini, tranne le facce piu' strette di `lato_min` o che riempiono poco il loro rettangolo. Ritorna le carte: dict(i=triangoli, n, d (piano), u, v (assi), o (angolo), e (metri), wh (px), k (px/m per asse)) e i triangoli rimasti."""
    c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); A = np.linalg.norm(c, axis=1); n = c / np.maximum(A, 1e-15)[:, None]; A = A / 2; d = np.einsum('ij,ij->i', n, P.mean(1)); carte = []; presi = np.zeros(len(P), bool)
    K = np.concatenate([np.round(n * 128), np.round(d * 1000 + .25)[:, None]], 1).astype(np.int64); _, g = np.unique(K, axis=0, return_inverse=True); g = g.reshape(-1)
    ordine = np.argsort(g, kind='stable'); quanti = np.bincount(g); fine = np.cumsum(quanti)
    for k in np.nonzero(np.bincount(g, A) >= area_min)[0]:
        t = ordine[fine[k] - quanti[k]:fine[k]]; m = n[t[A[t].argmax()]]; u, v = _assi(m); q = np.stack([P[t] @ u, P[t] @ v], -1); lo = q.min((0, 1)); w, h = (np.ceil((q.max((0, 1)) - lo) / passo).astype(int) + 3).tolist()
        # si disegnano su una griglia: quelli che si toccano (anche di oggetti diversi) formano una carta sola
        im = np.zeros((h, w), np.uint8); z = np.round(((q - lo) / passo + 1) * 16).astype(np.int32)
        for a in z: cv2.fillConvexPoly(im, a, 255, cv2.LINE_8, 4)
        cv2.polylines(im, list(z), True, 255, 1, cv2.LINE_8, 4); _, lab = cv2.connectedComponents(im, connectivity=8)
        r = ((q[:, 0] - lo) / passo + 1.5).astype(int); comp = lab[r[:, 1].clip(0, h - 1), r[:, 0].clip(0, w - 1)]
        for x in np.unique(comp):
            s = comp == x
            tot = A[t][s].sum(); a, b = q[s].min((0, 1)), q[s].max((0, 1)); e = np.maximum(b - a, 1e-4)
            if tot < area_min or (lato_min and (e.min() < lato_min or tot < min(.25 * e.prod(), 1.))): continue
            wh = np.maximum(np.ceil(e * densita - .02), 1).astype(int)
            carte.append(dict(i=t[s], n=m, d=float(m @ P[t[s][0], 0]), u=u, v=v, o=a, e=e, wh=wh, k=wh / e)); presi[t[s]] = True
    return carte, np.nonzero(~presi)[0]


def attacca(P, carte, resto, angolo=.35, vicino=.03):
    """Le faccette piccole (smussi) che toccano una carta piana si proiettano su quella: niente cuciture sugli spigoli."""
    if not len(resto) or not carte: return resto
    chi = np.full(len(P), -1); [chi.__setitem__(c['i'], k) for k, c in enumerate(carte)]
    V = np.round(P.reshape(-1, 3) * 2e4).astype(np.int64); _, v = np.unique(V, axis=0, return_inverse=True); v = v.reshape(-1, 3); nv = v.max() + 1
    c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n = c / np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-15); aperti = resto
    for _ in range(6):
        if not len(aperti): break
        # per ogni vertice, fino a 4 carte che lo toccano
        mappa = {}
        t = np.nonzero(chi >= 0)[0]; vv = v[t].reshape(-1); cc = np.repeat(chi[t], 3); usati = np.zeros(nv, bool); usati[v[aperti].reshape(-1)] = True; s = usati[vv]
        for a, b in zip(vv[s], cc[s]): mappa.setdefault(int(a), set()).add(int(b))
        nuovi = 0; rest = []
        for f in aperti:
            cand = set().union(*(mappa.get(int(x), set()) for x in v[f])); meglio = None
            for k in cand:
                q = carte[k]; cosA = float(n[f] @ q['n']); dist = float(np.abs(P[f] @ q['n'] - q['d']).max())
                if cosA > angolo and dist < vicino and (meglio is None or cosA > meglio[0]): meglio = (cosA, k)
            if meglio: chi[f] = meglio[1]; nuovi += 1
            else: rest.append(f)
        aperti = np.array(rest, int)
        if not nuovi: break
    for k, q in enumerate(carte):
        i = np.nonzero(chi == k)[0]
        if len(i) == len(q['i']): continue
        z = np.stack([P[i] @ q['u'], P[i] @ q['v']], -1); a, b = z.min((0, 1)), z.max((0, 1)); q['i'] = i; q['wh'] = q['wh'] + np.ceil((q['o'] - a) * q['k'] - .02).clip(0).astype(int) + np.ceil((b - q['o'] - q['e']) * q['k'] - .02).clip(0).astype(int)
        q['o'] = q['o'] - np.ceil((q['o'] - a) * q['k'] - .02).clip(0) / q['k']; q['e'] = q['wh'] / q['k']
    return aperti


def uv_carta(P, q):
    """Punti di texture (locali alla carta, senza margine) dei triangoli di una carta piana."""
    return np.stack([P[q['i']] @ q['u'] - q['o'][0], P[q['i']] @ q['v'] - q['o'][1]], -1) * q['k']


def suddividi(P, senza, lato=.4):
    """Divide in parti uguali i lati piu' lunghi di `lato` dei triangoli che tengono la luce nei vertici (`senza` carta); i vicini si dividono insieme, cosi' non restano fessure.
    Ritorna, per ogni triangolo nuovo, quello da cui viene e i suoi angoli in coordinate baricentriche (T, 3, 3)."""
    E = np.stack([P, np.roll(P, -1, 1)], 2); K = np.round(E.reshape(-1, 2, 3) * 1e4).astype(np.int64); q = K @ np.array([1 << 42, 1 << 21, 1]); K[q[:, 0] > q[:, 1]] = K[q[:, 0] > q[:, 1]][:, ::-1]
    _, k = np.unique(K.reshape(-1, 6), axis=0, return_inverse=True); k = k.reshape(-1); parti = np.where(np.bincount(k, np.repeat(senza, 3))[k] > 0, np.ceil(np.linalg.norm(E[:, :, 0] - E[:, :, 1], axis=-1).reshape(-1) / lato - .01), 1).clip(1).astype(int).reshape(-1, 3)
    interi = np.nonzero(parti.max(1) == 1)[0]; da, B, I = [interi], [np.tile(np.eye(3), (len(interi), 1, 1))], np.eye(3)
    for t in np.nonzero(parti.max(1) > 1)[0]:  # una striscia fra il lato piu' lungo e gli altri due
        i = np.linalg.norm(E[t, :, 0] - E[t, :, 1], axis=-1).argmax(); fila = lambda a, b, n: I[a] + (I[b] - I[a]) * (np.arange(n + 1) / n)[:, None]; a, b, c = i, (i + 1) % 3, (i + 2) % 3
        sotto = fila(a, b, parti[t, a]); sopra = np.concatenate([fila(c, a, parti[t, c])[::-1], fila(b, c, parti[t, b])[::-1][1:]]); d = P[t] @ (P[t, b] - P[t, a]); x, y, u, v, nuovi = sotto @ d, sopra @ d, 0, 0, []
        while u < len(sotto) - 1 or v < len(sopra) - 1:
            if v == len(sopra) - 1 or (u < len(sotto) - 1 and x[u + 1] <= y[v + 1]): r = (sotto[u], sotto[u + 1], sopra[v]); u += 1
            else: r = (sotto[u], sopra[v + 1], sopra[v]); v += 1
            nuovi.append(r)
        nuovi = [r for r in nuovi if np.abs(r[0] - r[1]).max() > 1e-9 and np.abs(r[1] - r[2]).max() > 1e-9 and np.abs(r[2] - r[0]).max() > 1e-9]; da.append(np.full(len(nuovi), t)); B.append(np.array(nuovi))
    return np.concatenate(da), np.concatenate(B)


def vertici(P, N):
    """Vertici diversi (posto e normale) di un gruppo di triangoli, in un ordine che tiene insieme quelli vicini. Ritorna (posti (n, 3, 3): tre punti appena dentro ai triangoli che lo toccano, normali (n, 3), indici (T, 3))."""
    if not len(P): return np.zeros((0, 3, 3), np.float32), np.zeros((0, 3), np.float32), np.zeros((0, 3), np.int64)
    V, M = P.reshape(-1, 3), N.reshape(-1, 3); g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); A = np.linalg.norm(g, axis=1); g = np.repeat(g / np.maximum(A, 1e-15)[:, None], 3, 0); c = np.repeat(P.mean(1), 3, 0) - V
    X = V + c * np.minimum(.25, .02 / np.maximum(np.linalg.norm(c, axis=1), 1e-6))[:, None] + g * .002; q = np.clip((V - V.min(0)) / .02, 0, 1023).astype(np.int64); mz = np.zeros(len(V), np.int64)
    for b in range(10):
        for k in range(3): mz |= (q[:, k] >> b & 1) << (3 * b + k)
    K = np.concatenate([(np.abs(M).argmax(1) * 2 + (M[np.arange(len(M)), np.abs(M).argmax(1)] > 0))[:, None], mz[:, None], np.round(V * 500).astype(np.int64), np.round(M * 14).astype(np.int64)], 1); _, primo, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    o = np.lexsort((-np.repeat(A, 3), inv)); quanti = np.bincount(inv); inizio = np.cumsum(quanti) - quanti; return np.stack([X[o[inizio + np.minimum(k, quanti - 1)]] for k in range(3)], 1).astype(np.float32), M[primo].astype(np.float32), inv.reshape(-1, 3)


def grappoli(P, lato=.12):
    """Triangoli vicini e rivolti dalla stessa parte: per i rimbalzi basta una luce sola per gruppo. Ritorna il gruppo di ognuno."""
    if not len(P): return np.zeros(0, np.int64)
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); k = np.abs(n).argmax(1); return np.unique(np.concatenate([np.floor(P.mean(1) / lato), (k * 2 + (n[np.arange(len(n)), k] > 0))[:, None]], 1).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)


class Scatola:
    """Impacchettatore di rettangoli in una striscia larga W (MaxRects, posto piu' in basso), con giro di 90 gradi."""
    def __init__(s, W, H): s.liberi = np.array([[0, 0, W, H]], np.int64)

    def metti(s, w, h):
        L = s.liberi; meglio = None
        for g, (a, b) in enumerate(((w, h), (h, w)) if w != h else ((w, h),)):
            ok = (L[:, 2] >= a) & (L[:, 3] >= b)
            if not ok.any(): continue
            pun = (L[ok, 1] + b) * 100000 + np.minimum(L[ok, 2] - a, 9999); j = pun.argmin()
            if meglio is None or pun[j] < meglio[0]: r = L[ok][j]; meglio = (pun[j], int(r[0]), int(r[1]), a, b, bool(g))
        if meglio is None: return None
        _, x, y, a, b, g = meglio; tocca = (L[:, 0] < x + a) & (L[:, 0] + L[:, 2] > x) & (L[:, 1] < y + b) & (L[:, 1] + L[:, 3] > y); T = L[tocca]; pezzi = [L[~tocca]]
        for q in (np.stack([T[:, 0], T[:, 1], x - T[:, 0], T[:, 3]], 1), np.stack([np.full(len(T), x + a), T[:, 1], T[:, 0] + T[:, 2] - x - a, T[:, 3]], 1), np.stack([T[:, 0], T[:, 1], T[:, 2], y - T[:, 1]], 1), np.stack([T[:, 0], np.full(len(T), y + b), T[:, 2], T[:, 1] + T[:, 3] - y - b], 1)): pezzi.append(q[(q[:, 2] > 0) & (q[:, 3] > 0)])
        L = np.unique(np.concatenate(pezzi), axis=0); x1, y1 = L[:, 0] + L[:, 2], L[:, 1] + L[:, 3]; d = (L[:, None, 0] >= L[None, :, 0]) & (L[:, None, 1] >= L[None, :, 1]) & (x1[:, None] <= x1[None]) & (y1[:, None] <= y1[None]); np.fill_diagonal(d, False); s.liberi = L[~d.any(1)]
        return x, y, g


def impacchetta(rett, larghezze=(32, 64, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048)):
    """rett: [(w, h)] in punti, coi margini. Le carte stanno su blocchi di BLOCCO punti: un blocco non tocca mai due carte.
    Sceglie la larghezza che spreca meno. Ritorna (W, H, [(x, y, girato)])."""
    b = np.array([[-(-w // BLOCCO), -(-h // BLOCCO)] for w, h in rett]); ordine = sorted(range(len(b)), key=lambda i: (-b[i].max(), -b[i].min())); area = int(b.prod(1).sum()) * BLOCCO ** 2; meglio = None
    for W in larghezze:
        if W < b.min(1).max() * BLOCCO or area / W > 4096 * .97 or (area / W > W * 2.2 and W < larghezze[-1]) or (area / W < W * .22 and meglio): continue
        S = Scatola(W // BLOCCO, 4096 // BLOCCO); posti = [None] * len(b)
        for i in ordine:
            posti[i] = S.metti(int(b[i][0]), int(b[i][1]))
            if posti[i] is None: break
        else:
            H = max(y + (b[i][0] if g else b[i][1]) for i, (_, y, g) in enumerate(posti)) * BLOCCO; H = int(-(-H // 8) * 8)
            if meglio is None or W * H + 4096 * max(W, H) // 64 < meglio[0]: meglio = (W * H + 4096 * max(W, H) // 64, W, H, [(x * BLOCCO, y * BLOCCO, g) for x, y, g in posti])
    if meglio is None: raise RuntimeError(f'carte troppo grandi: {area} punti')
    return meglio[1:]
