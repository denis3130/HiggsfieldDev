"""Forme per gli arredi. Ogni funzione ritorna una lista di «pezze»: una pezza e' un'isola di texture con le sue facce.

Assi di Blender, in metri: X a destra, Y in fondo (il davanti guarda -Y), Z in alto. Le uv delle pezze sono in metri veri:
la pittura (pittura.py) ci appoggia le foto dei materiali alla scala giusta e poi ogni pezza trova posto nell'atlante.
"""
import math
from dataclasses import dataclass, replace
import numpy as np


@dataclass(eq=False)
class Pezza:
    P: np.ndarray            # vertici (n,3)
    N: np.ndarray            # normali (n,3)
    U: np.ndarray            # uv in metri (n,2)
    T: np.ndarray            # triangoli (m,3), antiorari visti da fuori
    mat: str = 'base'        # materiale per la pittura
    peso: float = 1.0        # densita' della texture rispetto alle altre pezze
    zona: str = ''           # nome con cui la pittura la ritrova
    copia: object = None     # pezze con la stessa chiave usano lo stesso posto nell'atlante
    parte: str = 'corpo'     # pezzo del gioco («sportello», «leva»...)
    caso: int = 0            # cambia sporco e disegno tra pezzi uguali


def _p(P, N, U, T, **k):
    return Pezza(np.asarray(P, float), np.asarray(N, float), np.asarray(U, float), np.asarray(T, int).reshape(-1, 3), **k)


# ---------------------------------------------------------------- spostare, girare, copiare
def trasforma(L, M):
    M = np.asarray(M, float); R = M[:3, :3]; K = np.linalg.inv(R).T; det = np.linalg.det(R); out = []
    for p in L:
        n = p.N @ K.T; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        out.append(replace(p, P=p.P @ R.T + M[:3, 3], N=n, T=p.T[:, ::-1] if det < 0 else p.T))
    return out


def muovi(L, x=0., y=0., z=0.):
    return [replace(p, P=p.P + np.array([x, y, z], float)) for p in L]


def matrice_giro(gradi, asse='z', perno=(0, 0, 0)):
    a = np.array(dict(x=(1, 0, 0), y=(0, 1, 0), z=(0, 0, 1)).get(asse, asse) if isinstance(asse, str) else asse, float); a /= np.linalg.norm(a)
    t = math.radians(gradi); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); R = np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
    M = np.eye(4); M[:3, :3] = R; c = np.array(perno, float); M[:3, 3] = c - R @ c; return M


def gira(L, gradi, asse='z', perno=(0, 0, 0)):
    return trasforma(L, matrice_giro(gradi, asse, perno))


def specchia(L, asse='x', a=0., stessa=False):
    """Riflette rispetto al piano asse=a. Con `stessa` le uv restano quelle (serve se le pezze sono copie), se no si raddrizzano."""
    i = 'xyz'.index(asse); M = np.eye(4); M[i, i] = -1; M[i, 3] = 2 * a
    return [p if stessa else replace(p, U=p.U * [-1, 1]) for p in trasforma(L, M)]


_chiavi = [0]


def con(L, **k):
    """Cambia qualche campo a tutte le pezze: con(L, mat='gomma', zona='piede')."""
    return [replace(p, **k) for p in L]


# ---------------------------------------------------------------- scatola con spigoli smussati
FACCE = {'f': ((1, 0, 0), (0, 0, 1)), 'r': ((-1, 0, 0), (0, 0, 1)), 's': ((0, -1, 0), (0, 0, 1)), 'd': ((0, 1, 0), (0, 0, 1)), 'a': ((1, 0, 0), (0, 1, 0)), 'b': ((1, 0, 0), (0, -1, 0))}


def _faccia(centro, eu, ev, w, h, r, lati):
    """Rettangolo con (a richiesta) gli smussi a sinistra, destra, sotto, sopra: lati = stringa tra 'sdba'."""
    eu, ev = np.array(eu, float), np.array(ev, float); en = np.cross(eu, ev); a, b, s = w / 2 - r, h / 2 - r, r * math.sqrt(2)
    P = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)]; N = [en] * 4; U = [(-a, -b), (a, -b), (a, b), (-a, b)]; T = [(0, 1, 2), (0, 2, 3)]; fuori = {}
    def v(q, n, u): P.append(q); N.append(n); U.append(u); return len(P) - 1
    if r > 0:
        for l, (i, j), d, uv in (('b', (0, 1), (0, -1), -ev), ('d', (1, 2), (1, 0), eu), ('a', (2, 3), (0, 1), ev), ('s', (3, 0), (-1, 0), -eu)):
            if l not in lati: continue
            k = [v((P[x][0] + d[0] * r, P[x][1] + d[1] * r, -r), uv, (U[x][0] + d[0] * s, U[x][1] + d[1] * s)) for x in (i, j)]; fuori[l] = k
            T += [(i, k[0], k[1]), (i, k[1], j)]
        for l1, l2, c in (('b', 'd', 1), ('d', 'a', 2), ('a', 's', 3), ('s', 'b', 0)):
            if l1 in fuori and l2 in fuori: T.append((c, fuori[l1][1], fuori[l2][0]))
    P = np.array(P, float); return np.array(centro, float) + P[:, :1] * eu + P[:, 1:2] * ev + P[:, 2:] * en, np.array(N, float), np.array(U, float), np.array(T)


def scatola(sx, sy, sz, p=(0, 0, 0), r=.002, mat='base', peso=1., senza='', pesi=None, mats=None, zona='', zone=None, centrata=False, caso=0, parte='corpo'):
    """Scatola appoggiata in p (centro della base). Facce: f fronte, r retro, s sinistra, d destra, a alto, b basso."""
    r = min(r, sx * .45, sy * .45, sz * .45); c = np.array(p, float) + (0 if centrata else np.array([0, 0, sz / 2])); out = []
    mis = dict(f=(sx, sz, sy), r=(sx, sz, sy), s=(sy, sz, sx), d=(sy, sz, sx), a=(sx, sy, sz), b=(sx, sy, sz)); lati = dict(f='sdba', r='sdba', s='ba', d='ba', a='', b='')
    if 'f' in senza and 'r' in senza: lati.update(s='sdba', d='sdba')   # senza fronte e retro gli smussi li portano i fianchi
    for k, (eu, ev) in FACCE.items():
        if k in senza: continue
        w, h, d = mis[k]; en = np.cross(eu, ev)
        out.append(_p(*_faccia(c + en * d / 2, eu, ev, w, h, r, lati[k]), mat=(mats or {}).get(k, mat), peso=(pesi or {}).get(k, peso), zona=(zone or {}).get(k, zona), caso=caso, parte=parte))
    return out


def lastra(w, h, p=(0, 0, 0), mat='base', peso=1., zona='', verso='f', caso=0, parte='corpo'):
    """Un rettangolo solo (adesivo, foglio, vetro) col centro in p, rivolto verso la faccia indicata."""
    eu, ev = FACCE[verso]; return [_p(*_faccia(p, eu, ev, w, h, 0, ''), mat=mat, peso=peso, zona=zona, caso=caso, parte=parte)]


# ---------------------------------------------------------------- solidi di rotazione
def tornio(prof, n=24, p=(0, 0, 0), mat='base', peso=1., zona='', liscio=50, asse='z', mats=None, caso=0, parte='corpo', giro=(0, 360)):
    """prof = [(raggio, quota), ...]: l'esterno sta a destra del verso di marcia (dal basso in alto lungo il fianco).
    mats: materiali per tratto (lista lunga quanto i tratti)."""
    Q = np.array(prof, float); d = np.diff(Q, axis=0); L = np.linalg.norm(d, axis=1); ok = L > 1e-9; Q = Q[np.r_[True, ok]]; M = [m for m, o in zip(mats or [mat] * len(d), ok) if o]; d = np.diff(Q, axis=0); L = np.linalg.norm(d, axis=1)
    ns = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]; k = len(L); NI = np.zeros((k, 2, 2))
    for i in range(k):
        for e, j in ((0, i - 1), (1, i + 1)):
            v = ns[i]
            if 0 <= j < k and ns[i] @ ns[j] > math.cos(math.radians(liscio)): v = ns[i] * L[i] + ns[j] * L[j]; v = v / np.linalg.norm(v)
            NI[i, e] = v
    tipo = ['d' if abs(d[i, 0]) > abs(d[i, 1]) * 1.2 else 'l' for i in range(k)]
    for i in range(k):  # gli smussi piccoli seguono il fianco vicino
        v = [j for j in (i - 1, i + 1) if 0 <= j < k and tipo[j] == 'l' and L[j] > L[i]]
        if tipo[i] == 'd' and v and L[i] < .25 * max(L[j] for j in v) and L[i] < .02: tipo[i] = 'l'
    gruppi = []
    for i in range(k):
        if gruppi and tipo[i] == tipo[gruppi[-1][-1]] and M[i] == M[gruppi[-1][-1]] and (tipo[i] == 'l' or np.sign(d[i, 0]) == np.sign(d[gruppi[-1][-1], 0])): gruppi[-1].append(i)
        else: gruppi.append([i])
    a0, a1 = map(math.radians, giro); pieno = abs(a1 - a0 - 2 * math.pi) < 1e-6; th = np.linspace(a0, a1, n + 1); C, S = np.cos(th), np.sin(th); out = []
    for g in gruppi:
        P, N, U, T = [], [], [], []
        if tipo[g[0]] == 'l':
            rm = max(Q[i:i + 2, 0].max() for i in g); s = 0
            for i in g:
                b = len(P)
                for e in (0, 1):
                    (r, z), nn = Q[i + e], NI[i, e]
                    for j in range(n + 1): P.append((r * C[j], r * S[j], z)); N.append((nn[0] * C[j], nn[0] * S[j], nn[1])); U.append((th[j] * rm, s + e * L[i]))
                s += L[i]
                for j in range(n):
                    a, c = b + j, b + n + 1 + j
                    if Q[i, 0] > 1e-9: T.append((a, a + 1, c + 1))
                    if Q[i + 1, 0] > 1e-9: T.append((a, c + 1, c))
        else:
            su = 1 if ns[g[0]][1] > 0 else -1; r0 = Q[g[0], 0]; q = [r0]
            for i in g: q.append(q[-1] + (L[i] if d[g[0], 0] > 0 else -L[i]))
            sc = min(q); q = [x - min(0, sc) for x in q]
            for t, i in enumerate(g):
                b = len(P); vuoto = [Q[i + e, 0] < 1e-9 for e in (0, 1)]
                for e in (0, 1):
                    (r, z), nn, rr = Q[i + e], NI[i, e], q[t + e]
                    for j in range(n + 1): P.append((r * C[j], r * S[j], z)); N.append((nn[0] * C[j], nn[0] * S[j], nn[1])); U.append((rr * C[j], rr * S[j] * su))
                if any(vuoto) and pieno and len(g) == 1:   # tappo piatto: ventaglio senza vertice al centro
                    o = b + (n + 1 if vuoto[0] else 0); T += [(o, o + j, o + j + 1) if su > 0 else (o, o + j + 1, o + j) for j in range(1, n - 1)]; continue
                for j in range(n):
                    a, c = b + j, b + n + 1 + j
                    if not vuoto[0]: T.append((a, a + 1, c + 1))
                    if not vuoto[1]: T.append((a, c + 1, c))
        out.append(_p(P, N, U, T, mat=M[g[0]], peso=peso, zona=zona, caso=caso, parte=parte))
    if asse == 'x': out = gira(out, 90, 'y')
    elif asse == 'y': out = gira(out, -90, 'x')
    return muovi(out, *p)


def cilindro(r, h, p=(0, 0, 0), n=16, s=.001, senza='', **k):
    """Cilindro in piedi appoggiato in p (con asse='x' o 'y' si stende: parte da p e va verso + dell'asse)."""
    s = min(s, r * .4, h * .4); pr = ([] if 'b' in senza else [(0, 0)]) + [(r - s, 0), (r, s), (r, h - s), (r - s, h)] + ([] if 'a' in senza else [(0, h)]); return tornio(pr, n, p, **k)


# ---------------------------------------------------------------- tubi e fili
def raccorda(punti, r, passi=5):
    """Arrotonda gli angoli di una spezzata (r: raggio di curvatura, uno solo o uno per angolo)."""
    Q = [np.array(q, float) for q in punti]; out = [Q[0]]
    for i in range(1, len(Q) - 1):
        a, b, c = Q[i - 1], Q[i], Q[i + 1]; u, v = (a - b), (c - b); lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u / lu, v / lv; g = math.acos(np.clip(u @ v, -1, 1)); ri = r[i - 1] if hasattr(r, '__len__') else r
        if math.pi - g < 1e-3 or ri <= 0: out.append(b); continue
        t = min(ri / math.tan(g / 2), lu * .499, lv * .499); ri = t * math.tan(g / 2); m = (u + v) / np.linalg.norm(u + v); o = b + m * ri / math.sin(g / 2); p0, p1 = b + u * t - o, b + v * t - o; w = math.pi - g
        for k in range(passi + 1): f = k / passi; out.append(o + (math.sin((1 - f) * w) * p0 + math.sin(f * w) * p1) / math.sin(w))
    out.append(Q[-1]); return np.array([q for i, q in enumerate(out) if i == 0 or np.linalg.norm(q - out[i - 1]) > 1e-6])


def tubo(perc, r, n=8, mat='base', peso=1., zona='', tappi=True, chiuso=False, taglio=1.2, piatto=1., caso=0, parte='corpo', su=None, stesse=False):
    """Tubo lungo un percorso (k,3). r: raggio (o uno per punto); piatto<1 schiaccia la sezione lungo la seconda direzione.
    I tubi lunghi si dividono in isole di `taglio` metri; con `stesse` le isole uguali si dividono lo stesso posto."""
    Q = np.array(perc, float); k = len(Q); R = np.broadcast_to(np.asarray(r, float), (k,)).copy()
    if chiuso: Q = np.vstack([Q, Q[:1]]); R = np.r_[R, R[:1]]; k += 1
    d = np.diff(Q, axis=0); l = np.linalg.norm(d, axis=1); d = d / l[:, None]; t = np.vstack([d[:1], d[:-1] + d[1:], d[-1:]]);
    if chiuso: t[0] = t[-1] = d[0] + d[-1]
    t /= np.linalg.norm(t, axis=1, keepdims=True); f = np.array(su, float) if su is not None else (np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([0, 1., 0])); A = []
    f = f - t[0] * (f @ t[0]); f /= np.linalg.norm(f)
    for i in range(k):
        if i: v = np.cross(t[i - 1], t[i]); s = np.linalg.norm(v)
        if i and s > 1e-9: f = trasforma([_p(np.zeros((1, 3)), [f], [[0, 0]], np.zeros((0, 3)))], matrice_giro(math.degrees(math.atan2(s, t[i - 1] @ t[i])), v / s))[0].N[0]
        f = f - t[i] * (f @ t[i]); f /= np.linalg.norm(f); A.append((f, np.cross(t[i], f)))
    if chiuso:  # distribuisce la torsione che resta alla chiusura
        g = math.atan2(A[-1][0] @ A[0][1], A[-1][0] @ A[0][0]); S = np.r_[0, np.cumsum(l)] / l.sum(); A = [(math.cos(g * -s_) * a + math.sin(g * -s_) * b, math.cos(g * -s_) * b - math.sin(g * -s_) * a) for (a, b), s_ in zip(A, S)]
    th = np.linspace(0, 2 * math.pi, n + 1); c, s = np.cos(th), np.sin(th); S = np.r_[0, np.cumsum(l)]; out = []
    # giunti: il raggio cresce un poco sulle curve per non strozzare il tubo
    m = np.ones(k); m[1:-1] = 1 / np.maximum(.75, np.sqrt((1 + np.sum(d[:-1] * d[1:], 1)) / 2)); R = R * m
    P = Q[:, None] + R[:, None, None] * (c[None, :, None] * np.array([a for a, _ in A])[:, None] + piatto * s[None, :, None] * np.array([b for _, b in A])[:, None]); N = c[None, :, None] * np.array([a for a, _ in A])[:, None] * piatto + s[None, :, None] * np.array([b for _, b in A])[:, None]; N /= np.linalg.norm(N, axis=2, keepdims=True)
    i0 = 0; rm = R.max() * (1 + piatto) / 2
    while i0 < k - 1:
        i1 = i0 + 1
        while i1 < k - 1 and S[i1 + 1] - S[i0] <= taglio: i1 += 1
        nn = i1 - i0 + 1; idx = np.arange(nn * (n + 1)).reshape(nn, n + 1); a, b, e, g = idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()
        U = np.stack(np.broadcast_arrays(th[None] * rm, (S[i0:i1 + 1] - S[i0])[:, None]), -1).reshape(-1, 2)
        out.append(_p(P[i0:i1 + 1].reshape(-1, 3), N[i0:i1 + 1].reshape(-1, 3), U, np.concatenate([np.stack([a, b, e], 1), np.stack([a, e, g], 1)]), mat=mat, peso=peso, zona=zona, caso=caso + (0 if stesse else i0), parte=parte)); i0 = i1
    if tappi and not chiuso:
        for i, v in ((0, -1), (k - 1, 1)):
            U = np.stack([c * R[i], s * R[i] * piatto * v], 1)[:-1]; T = [(0, j, j + 1) if v > 0 else (0, j + 1, j) for j in range(1, n - 1)]; out.append(_p(P[i, :-1], np.tile(t[i] * v, (n, 1)), U, T, mat=mat, peso=peso, zona=zona, caso=caso, parte=parte))
    return out


def tondo(a, b, r, n=10, **k):
    """Barra dritta da a a b."""
    return tubo([a, b], r, n, **k)


# ---------------------------------------------------------------- sagome estruse
def _area(p): x, y = p[:, 0], p[:, 1]; return .5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def _rientra(p, r):
    """Contorno (antiorario) spostato verso l'interno di r."""
    a = p - np.roll(p, 1, 0); b = np.roll(p, -1, 0) - p; a /= np.linalg.norm(a, axis=1, keepdims=True); b /= np.linalg.norm(b, axis=1, keepdims=True); na, nb = np.stack([-a[:, 1], a[:, 0]], 1), np.stack([-b[:, 1], b[:, 0]], 1); m = na + nb; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    return p + m * (r / np.maximum(.35, np.sum(m * na, 1)))[:, None]


def rettangolo(w, h, r=0., n=4, c=(0, 0)):
    """Contorno antiorario di un rettangolo con gli angoli tondi (r uno solo o quattro: basso-sinistra, basso-destra, alto-destra, alto-sinistra)."""
    R = r if hasattr(r, '__len__') else [r] * 4; out = []
    for (x, y, a), q in zip(((-1, -1, 180), (1, -1, 270), (1, 1, 0), (-1, 1, 90)), R):
        o = np.array([x * (w / 2 - q), y * (h / 2 - q)]); out += [o] if q <= 0 else [o + q * np.array([math.cos(math.radians(a + 90 * k / n)), math.sin(math.radians(a + 90 * k / n))]) for k in range(n + 1)]
    return np.array(out) + np.array(c, float)


def cerchio(r, n=24, c=(0, 0), fase=0.): t = np.arange(n) / n * 2 * math.pi + fase; return np.stack([np.cos(t), np.sin(t)], 1) * r + np.array(c, float)


def estruso(cont, h, p=(0, 0, 0), r=.001, fori=(), mat='base', mat_lato=None, peso=1., peso_lato=None, zona='', liscio=40, senza='', verso='a', taglio=1.5, caso=0, parte='corpo'):
    """Sagoma piana (contorno antiorario nel piano XY) alta h, spigolo di sopra (e di sotto) smussato. verso: 'a' in su, 'f' rivolta in avanti, 's'/'d' ai lati.
    Con verso 'f' il contorno si legge come x,z e lo spessore va verso -Y partendo da p."""
    import mapbox_earcut as ec
    cont = np.array(cont, float); cont = cont if _area(cont) > 0 else cont[::-1]; F = [np.array(f, float) for f in fori]; F = [f if _area(f) < 0 else f[::-1] for f in F]; r = min(r, h * .45); out = []
    A = [cont] + F; dentro = [_rientra(a, r) if r > 0 else a for a in A]; V = np.concatenate(dentro); T = ec.triangulate_float64(V, np.cumsum([len(a) for a in dentro]).astype(np.uint32)).reshape(-1, 3).astype(int)
    for su, z in ((1, h), (-1, 0)):
        if ('a' if su > 0 else 'b') in senza: continue
        t = np.array([x if _area(V[x]) > 0 else x[::-1] for x in T]); out.append(_p(np.c_[V, np.full(len(V), z)], np.tile([0, 0, su], (len(V), 1)), V * [1, su], t if su > 0 else t[:, ::-1], mat=mat, peso=peso, zona=zona, caso=caso, parte=parte))
    if 'l' not in senza:
        rb = 0 if 'b' in senza else r; ra = 0 if 'a' in senza else r
        for a, i in zip(A, dentro):
            m = len(a); e = np.roll(a, -1, 0) - a; l = np.linalg.norm(e, axis=1); ne = np.stack([e[:, 1], -e[:, 0]], 1) / l[:, None]; vivo = [ne[j - 1] @ ne[j] < math.cos(math.radians(liscio)) for j in range(m)]
            inizio = next((j for j in range(m) if vivo[j]), 0); ordine = [(inizio + j) % m for j in range(m)]; tratti = [[]]; s = 0
            for j in ordine:
                if tratti[-1] and (s + l[j] > taglio): tratti.append([]); s = 0
                tratti[-1].append(j); s += l[j]
            for tr in tratti:
                P, N, U, T2 = [], [], [], []; s = 0; q = r * math.sqrt(2)
                for j in tr:
                    g = (j + 1) % m; n0 = ne[j] if vivo[j] else (ne[j - 1] * l[j - 1] + ne[j] * l[j]); n1 = ne[j] if vivo[g] else (ne[g] * l[g] + ne[j] * l[j]); n0, n1 = n0 / np.linalg.norm(n0), n1 / np.linalg.norm(n1); b = len(P)
                    righe = ([(i, 0, (0, 0, -1), 0)] if rb else []) + [(a, rb, None, rb and q), (a, h - ra, None, (rb and q) + h - ra - rb)] + ([(i, h, (0, 0, 1), (rb and q) + h - ra - rb + q)] if ra else [])
                    for (c, z, nn, v) in righe:
                        for x, nx, u in ((j, n0, s), (g, n1, s + l[j])): P.append((*c[x], z)); N.append(nn or (*nx, 0)); U.append((u, v))
                    for y in range(len(righe) - 1): o = b + 2 * y; T2 += [(o, o + 1, o + 3), (o, o + 3, o + 2)]
                    s += l[j]
                out.append(_p(P, N, U, T2, mat=mat_lato or mat, peso=peso_lato or peso, zona=zona + '_lato' if zona else '', caso=caso, parte=parte))
    if verso == 'f': out = gira(out, 90, 'x')
    elif verso == 'd': out = gira(gira(out, 90, 'x'), 90, 'z')
    elif verso == 's': out = gira(gira(out, 90, 'x'), -90, 'z')
    return muovi(out, *p)


def prisma(r, h, lati=6, p=(0, 0, 0), s=.0008, fase=0., asse='z', **k):
    """Dado, testa di bullone."""
    L = estruso(cerchio(r, lati, fase=fase), h, r=s, senza='b', liscio=20, **k); L = gira(L, 90, 'x') if asse == '-y' else gira(L, -90, 'x') if asse == 'y' else gira(L, 90, 'y') if asse == 'x' else gira(L, -90, 'y') if asse == '-x' else L; return muovi(L, *p)


# ---------------------------------------------------------------- superfici morbide
def normali_griglia(P):
    a = np.gradient(P, axis=1); b = np.gradient(P, axis=0); n = np.cross(a, b); return n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-12)


def superficie(P, U=None, N=None, mat='base', peso=1., zona='', chiusa=False, caso=0, parte='corpo', retro=False):
    """Griglia di punti (righe, colonne, 3): la faccia buona e' colonne x righe. `chiusa`: prima e ultima colonna coincidono (normali saldate)."""
    P = np.array(P, float); r, c = P.shape[:2]
    if N is None:
        if chiusa: Q = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1); N = normali_griglia(Q)[:, 1:-1]; m = N[:, 0] + N[:, -1]; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9); N[:, 0] = N[:, -1] = m
        else: N = normali_griglia(P)
    if U is None:
        u = np.concatenate([np.zeros((r, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1); v = np.concatenate([np.zeros((1, c)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)], 0); U = np.stack(np.broadcast_arrays(u.mean(0)[None], v.mean(1)[:, None]), -1)
    i = np.arange(r * c).reshape(r, c); a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); T = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, e], 1)])
    P2 = P.reshape(-1, 3); ar = np.linalg.norm(np.cross(P2[T[:, 1]] - P2[T[:, 0]], P2[T[:, 2]] - P2[T[:, 0]]), axis=1); T = T[ar > 1e-10]; out = [_p(P2, N.reshape(-1, 3), np.array(U).reshape(-1, 2), T, mat=mat, peso=peso, zona=zona, caso=caso, parte=parte)]
    if retro: out.append(_p(P2 - N.reshape(-1, 3) * .0003, -N.reshape(-1, 3), np.array(U).reshape(-1, 2) * [-1, 1], T[:, ::-1], mat=mat, peso=peso * (retro if retro is not True else 1), zona=zona + '_retro', caso=caso, parte=parte))
    return out


def morbida(sx, sy, sz, r, p=(0, 0, 0), k=3, q=1, gonfia=None, mat='base', peso=1., pesi=None, senza='', zona='', zone=None, mats=None, centrata=False, forma=None, caso=0, parte='corpo'):
    """Scatola con spigoli tondi veri (k passi per mezzo spigolo) e facce divise in q parti: cuscini, gusci di plastica.
    gonfia: {faccia: rigonfiamento in metri}; forma: funzione che sposta i punti (n,3) -> (n,3), le normali si ricalcolano."""
    r = min(r, sx / 2, sy / 2, sz / 2); c = np.array(p, float) + (0 if centrata else np.array([0, 0, sz / 2])); mis = dict(f=(sx, sz, sy), r=(sx, sz, sy), s=(sy, sz, sx), d=(sy, sz, sx), a=(sx, sy, sz), b=(sx, sy, sz)); out = []; gonfia = gonfia or {}
    al = np.tan(np.radians(np.linspace(-45, 0, k + 1)))
    def linea(l):
        h = l / 2 - r; m = q if h > 1e-6 else 0; return [(-h, t) for t in al] + [(-h + 2 * h * i / m, 0) for i in range(1, m)] + ([(h, -t) for t in al[::-1]] if m else [(h, -t) for t in al[::-1][1:]])
    for f, (eu, ev) in FACCE.items():
        if f in senza: continue
        w, h, d = mis[f]; eu, ev = np.array(eu, float), np.array(ev, float); en = np.cross(eu, ev); A, B = np.array(linea(w)), np.array(linea(h))
        D = np.stack(np.broadcast_arrays(A[None, :, 1], B[:, None, 1], 1.), -1); D = D / np.linalg.norm(D, axis=2, keepdims=True); L = np.stack(np.broadcast_arrays(A[None, :, 0], B[:, None, 0], d / 2 - r), -1) + r * D
        if f in gonfia: L[..., 2] += gonfia[f] * np.clip(1 - (2 * L[..., 0] / w) ** 2, 0, 1) ** .8 * np.clip(1 - (2 * L[..., 1] / h) ** 2, 0, 1) ** .8
        P = c + L[..., :1] * eu + L[..., 1:2] * ev + L[..., 2:] * en; N = D[..., :1] * eu + D[..., 1:2] * ev + D[..., 2:] * en
        if forma or f in gonfia:
            if forma: P = forma(P.reshape(-1, 3)).reshape(P.shape)
            G = normali_griglia(P); G *= np.sign(np.sum(G * N, 2, keepdims=True)); 
            if not forma: G[0], G[-1], G[:, 0], G[:, -1] = N[0], N[-1], N[:, 0], N[:, -1]
            N = G
        o = superficie(P, N=N, mat=(mats or {}).get(f, mat), peso=(pesi or {}).get(f, peso), zona=(zone or {}).get(f, zona), caso=caso, parte=parte)[0]
        o.U = o.U - [np.ptp(o.U[:, 0]) / 2, np.ptp(o.U[:, 1]) / 2]; out.append(o)
    return salda_normali(out) if forma else out


def salda_normali(L, tol=1e-5):
    """Fa combaciare le normali sui bordi delle pezze vicine (dopo una deformazione)."""
    P = np.concatenate([p.P for p in L]); N = np.concatenate([p.N for p in L]); _, inv = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True); inv = inv.reshape(-1); S = np.zeros((inv.max() + 1, 3)); np.add.at(S, inv, N); S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9); out = []; i = 0
    for p in L: out.append(replace(p, N=S[inv[i:i + len(p.P)]])); i += len(p.P)
    return out


# ---------------------------------------------------------------- minuterie
def vite(p, r=.004, asse='-y', mat='acciaio', n=8, peso=1., **k):
    """Testa di vite bombata, copiata sempre dallo stesso posto dell'atlante."""
    L = tornio([(r, 0), (r * .86, r * .34), (r * .45, r * .55), (0, r * .6)], n, mat=mat, zona='vite', liscio=60, peso=peso, **k); L = [replace(q, copia=('vite', mat, r, i)) for i, q in enumerate(L)]
    L = gira(L, dict(zip(('-y', 'y', 'x', '-x', 'z', '-z'), (90, -90, 90, -90, 0, 180)))[asse], 'y' if 'x' in asse else 'x'); return muovi(L, *p)


def bulloni(punti, r=.006, h=.005, asse='-y', mat='acciaio', **k):
    out = []
    for q in punti: out += [replace(x, copia=('bullone', mat, r, h, i)) for i, x in enumerate(prisma(r, h, 6, q, asse=asse, mat=mat, zona='bullone', **k))]
    return out


def vano(sx, sy, sz, p=(0, 0, 0), senza='f', mat='base', peso=1., zona='', pesi=None, mats=None, caso=0, parte='corpo'):
    """Scatola vista da dentro (scomparto, nicchia): facce rivolte all'interno. Le lettere sono quelle della parete."""
    out = []
    for q, k in zip(scatola(sx, sy, sz, p, 0, zona=zona, caso=caso, parte=parte), 'frsdab'):
        if k not in senza: out.append(replace(q, N=-q.N, T=q.T[:, ::-1], U=q.U * [-1, 1], mat=(mats or {}).get(k, mat), peso=(pesi or {}).get(k, peso)))
    return out
