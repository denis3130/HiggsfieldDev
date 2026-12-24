# cera.py: la spalla sinistra dello Spento, un cumulo di cera morta con sei mozziconi storti, colate lungo il braccio fino al gomito.
from base import *
import pickle, parti_io as IO, misure as M, testa as TE
from scipy.ndimage import gaussian_filter
A = M.G('LeftArm'); a_ = nz(M.G('LeftForeArm') - A)
# base (x,y,z), inclinazione (dx,dy), altezza, raggio, rotto
CERI = [((.170, .052, 1.560), (.10, .10), .105, .0215), ((.222, .078, 1.556), (.34, .30), .062, .0230), ((.224, .018, 1.572), (-.22, -.16), .078, .0195), ((.277, .040, 1.548), (.46, .05), .060, .0215), ((.268, -.022, 1.545), (.22, -.46), .040, .0190), ((.318, .010, 1.512), (.95, -.15), .044, .0175)]
def costruisci(tri=3500, passo=.0024):
    G = Griglia(np.array([.095, -.150, 1.225]), np.array([.455, .165, 1.680]), passo); lame = [p for p in IO.leggi('spalle') if p.nome in ('spa_lama1', 'spa_lama2', 'spa_lama3')] + [p for p in IO.leggi('braccia') if p.nome in ('bra_cannone_alto', 'bra_manica')]; VV, FF, o = [], [], 0
    from vedi import triangoli
    for p in lame: T, _, f = triangoli(p); T = T[p.tipo[f] == 0]; VV.append(p.V); FF.append(T + o); o += len(p.V)
    dl = G.campo(L.distanza_maglia(np.concatenate(VV), np.concatenate(FF)), .006); G.d = dl.astype(np.float32); P = G.P(); r2 = P[::2, ::2, ::2]; rn = lambda f, s: gaussian_filter(D.rumore(r2.reshape(-1, 3) - np.outer((r2.reshape(-1, 3) - A) @ a_, a_) * .82, f, 2, s).reshape(r2.shape[:3]).repeat(2, 0).repeat(2, 1).repeat(2, 2)[:G.n[0], :G.n[1], :G.n[2]].astype(np.float32), 1.2)
    n1, n2 = rn(95, 5), rn(34, 6); corpo = G.d.copy(); G.d[:] = .05
    # il cumulo: gobbe fuse, più alte verso il collo, coperte da rivoli
    for q, r in (((.150, .020, 1.512), .050), ((.185, .050, 1.522), .054), ((.205, -.010, 1.522), .054), ((.245, .035, 1.508), .058), ((.262, -.020, 1.492), .054), ((.300, .010, 1.468), .052), ((.225, .080, 1.488), .046), ((.180, -.055, 1.492), .042), ((.150, .085, 1.488), .038), ((.325, .000, 1.440), .043)): G.capsula(np.array(q), np.array(q) + [.004, 0, -.02], r, r, .022)
    s = (P - A) @ a_; G.d = np.where(True, G.d - .007 * (n1 - .5) - .018 * (n2 - .5), G.d)
    manto = np.maximum(np.abs(corpo) - (.0080 + .005 * (n1 - .5) + .012 * (n2 - .5)), s - (.105 + .30 * (n2 - .5) + .05 * (n1 - .5))); manto = np.maximum(manto, -(s + .06)); th = P[..., 1]; G.d = L.unione(G.d, manto, .016).astype(np.float32)
    # mozziconi: storti, orlo sciolto, cavità con lo stoppino morto
    st = []
    for i, (b, (dx, dy), h, r) in enumerate(CERI):
        b = np.array(b); d = nz([dx, dy, 1.]); t = b + d * h; G.capsula(b - d * .03, t - d * r * .55, r * 1.10, r * .96, .012); q = G.riquadro(t, t, r * 2.6); Pq = G.P(q); hh = (Pq - t) @ d; rr = np.linalg.norm(Pq - t - hh[..., None] * d, axis=-1); bordo = .0035 * np.sin(np.arctan2(Pq[..., 1] - t[1], Pq[..., 0] - t[0]) * 2 + i) + .0025 * np.sin(np.arctan2(Pq[..., 1] - t[1], Pq[..., 0] - t[0]) * 5 + 2 * i); cil = np.maximum(rr - r * (1 + .05 * np.sin(8 * hh / r)), np.abs(hh + r) - r - bordo) ; G.d[q] = L.unione(G.d[q], np.where(hh > -r * 2.2, cil, 9), .003); con = np.sqrt((rr / (r * .72)) ** 2 + ((hh - bordo) / (r * .62)) ** 2) - 1; G.d[q] = np.maximum(G.d[q], -con * r * .6)
        for k in range(3): fi = i * 1.9 + k * 2.2; e = nz(np.cross(d, [np.cos(fi), np.sin(fi), .1])); z0 = t + e * r * .98 - d * .004; G.colata(np.array([z0, z0 - d * h * .35 + e * .002, z0 - d * (h * (.7 + .2 * np.sin(fi))) + e * .003]), np.array([.0036, .0030, .0046]), .004)
        c = np.array([t - d * r * .50, t - d * r * .1 + [.001, 0, 0], t + d * .005 + [.004 * np.sin(i * 2.1), .004 * np.cos(i * 1.7), 0], t + d * .009 + [.009 * np.sin(i * 2.1), .009 * np.cos(i * 1.7), 0]]); w = L.tubo(c, [.0026, .0025, .0022, .0013], 5, mat='nero', nome=f'spc_stoppino{i}'); w.osso('LeftSpallaccio'); st.append(w)
    # colate lungo il braccio (si sono fermate quando il braccio pendeva) e a piombo su petto e schiena
    base = G.d.copy(); g = np.random.default_rng(4); fuori = nz(np.array([.74, 0, .67]) - a_ * (np.array([.74, 0, .67]) @ a_)); lato = np.cross(a_, fuori)
    from scipy.ndimage import map_coordinates
    tot = np.minimum(G.d, corpo); val = lambda F, p: float(map_coordinates(F, ((p - G.lo) / G.passo)[:, None], order=1, mode='nearest')[0])
    for i, (fi, s1, r0, r1) in enumerate([(-80, .150, .0110, .0050), (-46, .205, .0130, .0060), (-37, .180, .0080, .0040), (-8, .132, .0070, .0040), (6, .268, .0140, .0062), (15, .225, .0100, .0046), (44, .150, .0080, .0046), (70, .232, .0130, .0056), (82, .170, .0090, .0042), (108, .140, .0080, .0044)]):
        e = np.cos(rad(fi)) * fuori + np.sin(rad(fi)) * lato; q = []
        for k, ss in enumerate(np.arange(.02, s1, .006)):
            R = np.linspace(.13, .02, 90); X = A + a_ * ss + e * R[:, None] + lato * .004 * np.sin(k * .5 + i); v = map_coordinates(tot, ((X - G.lo) / G.passo).T, order=1, mode='nearest'); j = np.where(v < .001)[0]; q.append(X[j[0]] if len(j) else X[60])
        q = gaussian_filter(np.array(q), (1.0, 0)); t = np.linspace(0, 1, len(q)); r = (r0 + (r1 - r0) * t) * (1 + .15 * np.sin(np.arange(len(q)) * .5 + i)) * (1 - .25 * liscio(t, .6, .9)); r[-2:] = r1 * np.array([.95, 1.05]); G.colata(q, r, .007)
    for x, y, z1, r0, r1 in ((.150, -.098, 1.335, .0075, .0044), (.182, -.100, 1.395, .0062, .0040), (.128, -.080, 1.420, .0055, .0036), (.165, .118, 1.360, .0075, .0046), (.205, .118, 1.300, .0082, .0046), (.135, .112, 1.420, .0060, .0040), (.240, .100, 1.390, .0060, .0040)):
        q = [np.array([x, y * .75, 1.50])]
        while q[-1][2] > z1:
            p = q[-1] + [g.normal() * .0005, g.normal() * .0005, -.006]; e = np.array([0, np.sign(y), 0.])
            for _ in range(8):
                if val(tot, p) >= .001: break
                p = p + e * .0035
            q.append(p)
        q = gaussian_filter(np.array(q), (1.2, 0)); t = np.linspace(0, 1, len(q)); r = (r0 + (r1 - r0) * t) * (1 + .14 * np.sin(np.arange(len(q)) * .5 + x * 90)); r[-2:] = r1 * np.array([.95, 1.1]); G.colata(q, r, .007)
    for k in range(3): i = [slice(None)] * 3; i[k] = [0, -1]; G.d[tuple(i)] = .02
    V, F = G.maglia(); c = fili(V, F); k = np.bincount(c); F = F[c[F[:, 0]] == k.argmax()]; V, F = pulisci(V, F); vi = visibili(V, F, [(np.concatenate(VV), np.concatenate(FF))], raggi=32, dist=.25)
    for _ in range(2): vv = np.zeros(len(V), bool); vv[F[vi].reshape(-1)] = True; vi = vi | vv[F].any(1)
    V, F = pulisci(V, F[vi]); V = liscia(V, F, 2); V, F = riduci(V, F, tri); p = L.da_maglia(V, F, 'cera_morta', 'spc_spalla'); s = (p.V - A) @ a_; q = [1 - liscio(s, .045, .095), 0, 0, 0]; q[3] = liscio(s, .135, .185); q[2] = liscio(s, .090, .140) - q[3]; q[1] = 1 - q[0] - q[2] - q[3]; p.pesi(LeftSpallaccio=q[0], LeftLama1=q[1].clip(0), LeftLama2=q[2].clip(0), LeftLama3=q[3]); p.angolo = 75; p.densita = 1.25; p.foglio = 'A'; w = L.unisci(st, 'spc_stoppini'); w.foglio = 'A'; w.densita = .8; return [p, w]
if __name__ == '__main__':
    import time; t = time.time(); pz = costruisci(); pickle.dump(pz, open(os.path.join(WS, 'cera.pkl'), 'wb')); print([(p.nome, p.tri()) for p in pz], time.time() - t)
    from vedi import vedi; al = [p for n in ('busto', 'braccia', 'spalle') for p in IO.leggi(n) if not any(k in p.nome for k in ('vassoio', 'corona', 'ventola', 'cer', 'monch', 'stopp', 'perno', 'bretella'))]; f = os.path.join(WS, 'sudario.pkl'); al += pickle.load(open(f, 'rb')) + pickle.load(open(os.path.join(WS, 'testa.pkl'), 'rb')); c = (.22, 0, 1.45); vedi(pz + al, 'prove/spento_cera.png', [dict(az=a, el=e, centro=c, alto=.62, nome=str(a)) for a, e in ((0, 5), (45, 10), (90, 5), (150, 15), (200, 10))], corpo=False, w=400, h=520)
