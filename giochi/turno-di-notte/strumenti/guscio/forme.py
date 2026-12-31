"""Forme di base del guscio. Misure in metri e coordinate del gioco (x est, y alto, z sud): si passa a quelle di Blender (x, -z, y) solo alla fine.

Una Forma ha vertici P, facce F (elenchi di indici, davanti in senso antiorario) e uv U per angolo, in metri: `Maglia.metti` le divide per il passo del
materiale. Con `atlante=True` le uv sono gia' quelle della texture (cartelli, porte, legno, macchie).
"""
import math
import numpy as np

V = lambda *p: np.array(p, float)


class Forma:
    def __init__(s, P, F, U, atlante=False): s.P, s.F, s.U, s.atlante = np.asarray(P, float).reshape(-1, 3), F, U, atlante

    def mossa(s, M): return Forma(s.P @ M[:3, :3].T + M[:3, 3], s.F if np.linalg.det(M[:3, :3]) > 0 else [f[::-1] for f in s.F], s.U if np.linalg.det(M[:3, :3]) > 0 else [u[::-1] for u in s.U], s.atlante)

    def spostata(s, x=0, y=0, z=0): return Forma(s.P + V(x, y, z), s.F, s.U, s.atlante)

    def __add__(s, o): n = len(s.P); return Forma(np.concatenate([s.P, o.P]), s.F + [[i + n for i in f] for f in o.F], s.U + o.U, s.atlante)

    def ritaglio(s, x0, y0, x1, y1, asse=(0, 1), specchio=False):
        """Uv di un atlante prese dalla posizione: il rettangolo che contiene la forma va da (x0, y0) a (x1, y1) della texture."""
        a, b = s.P[:, asse[0]], s.P[:, asse[1]]; u = (a - a.min()) / max(np.ptp(a), 1e-9); v = (b - b.min()) / max(np.ptp(b), 1e-9); u = 1 - u if specchio else u
        return Forma(s.P, s.F, [np.stack([x0 + (x1 - x0) * u[f], y0 + (y1 - y0) * v[f]], 1) for f in s.F], True)


def posa(x=0, y=0, z=0, giro=0, alza=0, piega=0, scala=1):
    """Matrice: prima `piega` (attorno a z), poi `alza` (attorno a x), poi `giro` (attorno a y, come rotation.y), poi il posto. Gradi."""
    g, a, p = (math.radians(v) for v in (giro, alza, piega)); cg, sg, ca, sa, cp, sp = math.cos(g), math.sin(g), math.cos(a), math.sin(a), math.cos(p), math.sin(p); M = np.eye(4)
    M[:3, :3] = np.array([[cg, 0, sg], [0, 1, 0], [-sg, 0, cg]]) @ np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]) @ np.array([[cp, -sp, 0], [sp, cp, 0], [0, 0, 1]]) @ np.diag(np.broadcast_to(scala, 3)); M[:3, 3] = x, y, z; return M


def unisci(*f):
    r = f[0]
    for q in f[1:]: r = r + q
    return r


def proietta(P, F, du=0, dv=0):
    """Uv a scatola: ogni faccia guarda l'asse piu' vicino alla sua normale."""
    U = []
    for f in F:
        q = P[f]; n = sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(f) - 1)); k = int(np.argmax(np.abs(n) + V(0, 2e-9, 1e-9))); a, b = ((2, 1), (0, 2), (0, 1))[k]; U.append(np.stack([q[:, a] + du, q[:, b] + dv], 1))
    return U


def piano(o, u, v, xs, ys, du=0, dv=0):
    """Griglia piana: punti o + u*x + v*y. Il davanti guarda u x v. Uv = (x + du, y + dv)."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float); n = len(xs); Y, X = np.meshgrid(ys, xs, indexing='ij'); P = V(*o) + X.reshape(-1, 1) * V(*u) + Y.reshape(-1, 1) * V(*v); W = np.stack([X.reshape(-1) + du, Y.reshape(-1) + dv], 1)
    F = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(len(ys) - 1) for i in range(n - 1)]; return Forma(P, F, [W[f] for f in F])


def poligono(P, du=0, dv=0): P = np.asarray(P, float); F = [list(range(len(P)))]; return Forma(P, F, proietta(P, F, du, dv))


def scatola(l, h, p, r=.002, via=''):
    """Scatola con gli spigoli smussati, centrata. `via`: facce da non fare (d destra +x, s sinistra, a alto, b basso, f fronte +z, r retro); li' lo spigolo resta vivo."""
    senza = {(0, 1): 'd', (0, -1): 's', (1, 1): 'a', (1, -1): 'b', (2, 1): 'f', (2, -1): 'r'}; m = V(l, h, p) / 2; P, F, ix = [], [], {}
    def v(asse, sx, sy, sz):
        s = (sx, sy, sz)
        if (asse, s) not in ix: ix[asse, s] = len(P); P.append([s[k] * (m[k] - (0 if k == asse or senza[k, s[k]] in via else r)) for k in range(3)])
        return ix[asse, s]
    for k in range(3):
        a, b = (k + 1) % 3, (k + 2) % 3
        for g in (1, -1):
            if senza[k, g] in via: continue
            q = []
            for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)): t = [0, 0, 0]; t[k], t[a], t[b] = g, sa, sb; q.append(v(k, *t))
            F.append(q if g > 0 else q[::-1])
    if r > 0:
        for k in range(3):                                         # spigoli lungo l'asse k
            a, b = (k + 1) % 3, (k + 2) % 3
            for sa in (1, -1):
                for sb in (1, -1):
                    if senza[a, sa] in via or senza[b, sb] in via: continue
                    c = lambda asse, g: v(asse, *[{k: g, a: sa, b: sb}[j] for j in range(3)]); q = [c(a, -1), c(b, -1), c(b, 1), c(a, 1)]; F.append(q if sa * sb > 0 else q[::-1])
        for s in np.ndindex(2, 2, 2):
            t = [1 - 2 * x for x in s]
            if any(senza[k, t[k]] in via for k in range(3)): continue
            q = [v(k, *t) for k in range(3)]; F.append(q if t[0] * t[1] * t[2] > 0 else q[::-1])
    P = np.array(P); return Forma(P, F, proietta(P, F))


def estrudi(prof, via, N, chiuso=False, tappi=False, giro=False, du=0):
    """Fa scorrere un profilo 2D (a, b) lungo una spezzata: b segue N, a segue N x direzione (a sinistra di chi cammina con N in testa). Angoli tagliati a 45 gradi.
    `chiuso`: la spezzata si chiude; `giro`: si chiude il profilo. Uv: u lungo la via, v lungo il profilo."""
    prof, via, N = np.asarray(prof, float), np.asarray(via, float), V(*N); m = len(via); D = [(via[(i + 1) % m] - via[i]) for i in range(m if chiuso else m - 1)]; L = [np.linalg.norm(d) for d in D]; S = [np.cross(N, d / l) for d, l in zip(D, L)]; P, giri = [], []
    for i in range(m + (1 if chiuso else 0)):
        k = i % m; prima, dopo = (S[k - 1] if (chiuso or i > 0) else S[0]), (S[k] if k < len(S) else S[-1]); t = prima + dopo; t = t / (t @ t) * 2; P.append(via[k] + prof[:, :1] * t + prof[:, 1:] * N); giri.append(sum(L[:i]))
    n = len(prof); q = np.concatenate([prof, prof[:1]]) if giro else prof; w = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); F, U = [], []
    for i in range(len(P) - 1):
        for j in range(len(q) - 1): k = (j + 1) % n; F.append([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j]); U.append(np.array([[giri[i] + du, w[j]], [giri[i] + du, w[j + 1]], [giri[i + 1] + du, w[j + 1]], [giri[i + 1] + du, w[j]]]))
    if chiuso: P = P[:-1]; F = [[v % (m * n) for v in f] for f in F]
    if tappi: F += [list(range(n))[::-1], [(len(P) - 1) * n + j for j in range(n)]]; U += [prof[::-1].copy(), prof.copy()]
    return Forma(np.concatenate(P), F, U)


def tornio(prof, n=16, asse='y', da=0, a=360):
    """Solido di rotazione: profilo (raggio, quota) dal basso in alto, col davanti in fuori. Raggio 0 = punta."""
    tutto = abs(a - da) >= 359.9; t = np.radians(np.linspace(da, a, n + 1)[:-1] if tutto else np.linspace(da, a, n + 1)); k = len(t); P, ix, F, U = [], [], [], []; w = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.asarray(prof, float), axis=0), axis=1))]); R = max(r for r, _ in prof)
    for r, y in prof:
        if r < 1e-6: ix.append([len(P)] * k); P.append([0, y, 0])
        else: ix.append(list(range(len(P), len(P) + k))); P += [[r * math.sin(v), y, r * math.cos(v)] for v in t]
    for j in range(len(prof) - 1):
        for i in range(k if tutto else k - 1):
            q = (i + 1) % k; f = [ix[j][i], ix[j][q], ix[j + 1][q], ix[j + 1][i]]; b = R * math.radians(abs(a - da)) / n; u = [[i * b, w[j]], [(i + 1) * b, w[j]], [(i + 1) * b, w[j + 1]], [i * b, w[j + 1]]]; s = [c for c in range(4) if f[c] != f[c - 1]]
            if len(s) > 2: F.append([f[c] for c in s]); U.append(np.array([u[c] for c in s]))
    P = np.array(P); P = P if asse == 'y' else (P[:, [0, 2, 1]] * [1, -1, 1] if asse == 'z' else P[:, [1, 0, 2]] * [1, -1, 1]); return Forma(P, F, U)


def raccorda(punti, R=.06, passi=4):
    """Arrotonda gli angoli di una spezzata con archi di raggio R."""
    p = [V(*q) for q in punti]; r = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b); ang = math.acos(np.clip(u @ v, -1, 1))
        if ang > 3.10: r.append(b); continue
        t = min(R / math.tan(ang / 2), np.linalg.norm(a - b) * .49, np.linalg.norm(c - b) * .49); rr = t * math.tan(ang / 2); m = (u + v) / np.linalg.norm(u + v); o = b + m * rr / math.sin(ang / 2); e1, e2 = b + u * t - o, b + v * t - o; tot = math.pi - ang
        r += [o + (e1 * math.sin(tot * (1 - k / passi)) + e2 * math.sin(tot * k / passi)) / math.sin(tot) for k in range(passi + 1)]
    return r + [p[-1]]


def tubo(punti, r, n=10, R=.06, passi=4, tappi=False, raggi=None):
    """Tubo lungo una spezzata raccordata. `raggi`: un raggio per punto (solo senza raccordi)."""
    p = [V(*q) for q in punti] if R <= 0 or len(punti) < 3 else raccorda(punti, R, passi); D = [(b - a) / np.linalg.norm(b - a) for a, b in zip(p, p[1:])]; T = [D[0]] + [(a + b) / np.linalg.norm(a + b) for a, b in zip(D, D[1:])] + [D[-1]]; x = np.cross(T[0], V(0, 1, 0) if abs(T[0][1]) < .9 else V(1, 0, 0)); x /= np.linalg.norm(x); P, L, l = [], [], 0
    for i, (q, t) in enumerate(zip(p, T)):
        x = x - t * (x @ t); x /= np.linalg.norm(x); y = np.cross(t, x); l += np.linalg.norm(q - p[i - 1]) if i else 0; L.append(l); rr = raggi[i] if raggi else r; P += [q + (x * math.cos(a) + y * math.sin(a)) * rr for a in np.arange(n) * 2 * math.pi / n]
    F, U, g = [], [], 2 * math.pi * r / n
    for i in range(len(p) - 1):
        for j in range(n): k = (j + 1) % n; F.append([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j]); U.append(np.array([[j * g, L[i]], [(j + 1) * g, L[i]], [(j + 1) * g, L[i + 1]], [j * g, L[i + 1]]]))
    if tappi: c = np.stack([np.cos(np.arange(n) * 2 * math.pi / n), np.sin(np.arange(n) * 2 * math.pi / n)], 1) * r; F += [list(range(n))[::-1], [(len(p) - 1) * n + j for j in range(n)]]; U += [c[::-1], c]
    return Forma(np.array(P), F, U)


def forata(w, h, cx, cy, r, n=28, z=0.):
    """Rettangolo (0..w, 0..h) nel piano z con un buco tondo; davanti verso +z."""
    t = np.arange(n) * 2 * math.pi / n; cerchio = np.stack([cx + r * np.cos(t), cy + r * np.sin(t)], 1); ang = [math.atan2(y - cy, x - cx) % (2 * math.pi) for x, y in ((w, h), (0, h), (0, 0), (w, 0))]; ang_c = list(zip(ang, ((w, h), (0, h), (0, 0), (w, 0))))
    def orlo(a): c, s = math.cos(a), math.sin(a); k = min(((w - cx) / c if c > 1e-9 else (-cx / c if c < -1e-9 else 9e9)), ((h - cy) / s if s > 1e-9 else (-cy / s if s < -1e-9 else 9e9))); return [cx + c * k, cy + s * k]
    P = [[*p, z] for p in cerchio] + [[*orlo(a), z] for a in t]; F = []
    for i in range(n):
        k = (i + 1) % n; a, b = t[i], t[i] + 2 * math.pi / n; f = [i, n + i]
        for g, q in ang_c:
            if a < g - 1e-9 < b - 2e-9: f.append(len(P)); P.append([*q, z])
        F.append(f + [n + k, k])
    P = np.array(P); return Forma(P, F, [P[f][:, :2] for f in F])


def conchiglia(w, h, buchi, z=0.):
    """Rettangolo (0..w, 0..h) con buchi rettangolari (x0, y0, x1, y1): griglia sulle linee dei buchi."""
    xs = sorted({0., w, *[b[0] for b in buchi], *[b[2] for b in buchi]}); ys = sorted({0., h, *[b[1] for b in buchi], *[b[3] for b in buchi]}); f = piano((0, 0, z), (1, 0, 0), (0, 1, 0), xs, ys); F, U = [], []
    for q, u in zip(f.F, f.U):
        c = f.P[q].mean(0)
        if not any(b[0] < c[0] < b[2] and b[1] < c[1] < b[3] for b in buchi): F.append(q); U.append(u)
    return Forma(f.P, F, U)


# ---------------------------------------------------------------- dal guscio a Blender
def matrice(M):
    """Da gioco a Blender: stesso oggetto, assi (x, -z, y)."""
    from mathutils import Matrix
    C = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]); return Matrix((C @ M @ C.T).tolist())


def normali(P, F, soglia=50):
    """Normali per angolo: media delle facce attorno al vertice (entro la soglia) pesata con l'area. Le facce grandi restano piatte, gli smussi si ammorbidiscono."""
    quanti = np.array([len(f) for f in F]); lv = np.concatenate([np.asarray(f) for f in F]); lf = np.repeat(np.arange(len(F)), quanti); inizio = np.concatenate([[0], np.cumsum(quanti)[:-1]]); o = P[lv[inizio]]; dopo = np.arange(len(lv)) + 1; dopo[inizio + quanti - 1] = inizio
    c = np.cross(P[lv] - o[lf], P[lv[dopo]] - o[lf]); A = np.zeros((len(F), 3)); np.add.at(A, lf, c); a = np.linalg.norm(A, axis=1); n = A / np.maximum(a, 1e-15)[:, None]
    ordine = np.argsort(lv, kind='stable'); conta = np.bincount(lv, minlength=len(P)); testa = np.concatenate([[0], np.cumsum(conta)[:-1]]); k = conta[lv]; i = np.repeat(np.arange(len(lv)), k); dentro = np.arange(len(i)) - np.repeat(np.concatenate([[0], np.cumsum(k)[:-1]]), k); j = ordine[testa[lv[i]] + dentro]
    ok = np.einsum('ij,ij->i', n[lf[i]], n[lf[j]]) > math.cos(math.radians(soglia)); R = np.zeros((len(lv), 3)); np.add.at(R, i[ok], A[lf[j[ok]]]); return R / np.maximum(np.linalg.norm(R, axis=1), 1e-15)[:, None]


class Maglia:
    """Raccoglie forme con uno o piu' materiali; `oggetto` la porta in Blender."""
    def __init__(s, passi): s.passi = passi; s.P, s.F, s.U, s.M, s.n = [], [], [], [], 0

    def metti(s, forma, mat, M=None):
        """Aggiunge una forma. Le uv in metri si dividono per il passo del materiale."""
        f = forma if M is None else forma.mossa(M); s.P.append(f.P); s.F += [[i + s.n for i in q] for q in f.F]; s.M += [mat] * len(f.F); s.n += len(f.P); k = 1 if f.atlante else 1 / s.passi[mat]; s.U += [u * k for u in f.U] if k != 1 else f.U

    def unisci(s, altra, M):
        """Aggiunge un'altra maglia gia' fatta, spostata."""
        f = Forma(np.concatenate(altra.P), altra.F, altra.U, True).mossa(M); s.P.append(f.P); s.F += [[i + s.n for i in q] for q in f.F]; s.M += altra.M; s.U += f.U; s.n += len(f.P)

    def triangoli(s): return sum(len(f) - 2 for f in s.F)

    def mesh(s, nome, materiali, tinta=None):
        """`tinta(P) -> (n, 3)`: attributo colore «sporco» (moltiplica il colore del materiale)."""
        import bpy
        P = np.concatenate(s.P); mat = list(dict.fromkeys(s.M)); me = bpy.data.meshes.new(nome); me.from_pydata((P[:, [0, 2, 1]] * [1, -1, 1]).tolist(), [], s.F)
        for m in mat: me.materials.append(materiali[m])
        me.polygons.foreach_set('material_index', [mat.index(m) for m in s.M]); me.polygons.foreach_set('use_smooth', [True] * len(s.F)); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.concatenate(s.U).astype(np.float32).reshape(-1)); n = normali(P, s.F)
        if tinta is not None: c = np.ones((len(P), 4), np.float32); c[:, :3] = tinta(P); a = me.color_attributes.new('sporco', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', c.reshape(-1))
        me.normals_split_custom_set((n[:, [0, 2, 1]] * [1, -1, 1]).tolist()); me.update(); return me
