"""fodero con la molla vera di gioco/js/molle.js rifatta qui passo per passo: quanto la punta va sotto il pavimento, quanto oscilla, quanto si sposta la bocca, quanto si tirano i pendagli, quanto entra nella gamba. Varianti: peso della molla, perno lungo il fodero, punta virtuale (com'e' adesso: 70 cm dritti in giu'; corretta: lungo l'asse)"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, armi as AR, parti_io as IO, vedi as VE
DUR = {'Idle': 2., 'Guardia': 2., 'Walk': 1.2, 'Run': .733, 'Sprint': .7, 'StrafeL': 1., 'L1': .917, 'L2': .883, 'L3': 1.117, 'H': 1.6, 'Roll': .7, 'HitForte': 1., 'Knockdown': 1.2, 'RestIn': 1.45, 'Dead': 3.6}
F = [p for p in IO.leggi('armi') if p.nome == 'arm_fodero'][0]; V = F.V[::2]; AR.appoggia_fodero(); FB, FD, FN = AR.FB.copy(), AR.FD, AR.FN; h = 1 / 60
G = [p for p in IO.leggi('gambe')]; gv = []
for p in G:
    w = sum((np.asarray(v) for n, v in p.W.items() if n.startswith('Left')), np.zeros(len(p.V))); i = np.where(w > .3)[0][::3]
    if len(i): gv.append((p.V[i], {n: np.asarray(v)[i] for n, v in p.W.items()}))
def rot(a, b):      # la rotazione piu' corta da a a b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / max(1 + c, 1e-6)
CASI = {}
def mats(m):
    if m not in CASI:
        n = int(DUR[m] * 60) + 1; giri = 2 if m in ('Walk', 'Run', 'Sprint', 'StrafeL') else 1; I = AM.matrici('Idle', 0.); L = []
        for k in range(6): L.append((I, None))
        A = [AM.matrici(m, i / 60) for i in range(n)]
        for j in range(giri): L += [(x, i / 60) for i, x in enumerate(A)]
        CASI[m] = L
    return CASI[m]
def molla(m, s0, asse, rigido=32., aria=4.):
    P = FB + FD * s0; d0 = (FD * (.92 - s0) if asse else np.array([0, 0, -.7])); l = np.linalg.norm(d0); p = pr = None; out = []; tp = None
    for M, t in mats(m):
        H = M['Hips']; te = H[:3, :3] @ P + H[:3, 3]; fe = te + H[:3, :3] @ d0
        if p is None: p, pr, tp = fe.copy(), fe.copy(), te.copy()
        v = (p - pr) * np.exp(-aria * h); q = np.linalg.norm(v); v = v * min(1, 9 * h / max(q, 1e-9)); pr = p.copy(); p = p + v; p[2] -= 9.8 * h * h; p = p + (fe - p) * (1 - np.exp(-rigido * h)); p = te + (p - te) * l / np.linalg.norm(p - te)
        for g in range(3):
            if p[2] < .02: p[2] = .02; pr = pr + (p - pr) * .4
            p = te + (p - te) * l / np.linalg.norm(p - te)
        R = rot(fe - te, p - te); MF = np.eye(4); MF[:3, :3] = R @ H[:3, :3]; MF[:3, 3] = te - R @ te + R @ H[:3, 3]; out.append((t, M, H, MF))
    return out
def giudica(w, s0, asse, rigido=32., stampa=True):
    r = []
    for m in DUR:
        so = 0; ts = 0; osc = 0; bo = 0; ti = [9, 0]; ga = 0
        for t, M, H, MF in molla(m, s0, asse, rigido):
            if t is None: continue
            f = lambda x: (x @ MF[:3, :3].T + MF[:3, 3]) * w + (x @ H[:3, :3].T + H[:3, 3]) * (1 - w); X = f(V); s = -X[:, 2].min() * 100; so = max(so, s); ts += s > 1.5; R = MF[:3, :3] @ H[:3, :3].T; osc = max(osc, np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)))); bo = max(bo, np.linalg.norm(f(FB[None])[0] - (H[:3, :3] @ FB + H[:3, 3])) * 100)
            for a, su in ((.07, FB - FD * .0 + np.array([-.03, .02, .05])), (.27, FB + np.array([-.06, .13, .02]))):
                l0 = np.linalg.norm(FB + FD * a - su); l1 = np.linalg.norm(f((FB + FD * a)[None])[0] - (H[:3, :3] @ su + H[:3, 3])); ti = [min(ti[0], l1 / l0), max(ti[1], l1 / l0)]
            if stampa and w > .6:
                A = f(np.array([FB, FB + FD * .92])); ax = A[1] - A[0]; ll = np.linalg.norm(ax); ax = ax / ll; Rk = MF[:3, :3]; n1, n2 = Rk @ AR.FW, Rk @ FN
                for v, ww in gv:
                    d = VE.deforma(v, ww, M) - A[0]; q = d @ ax; k = (q > 0) & (q < .92)
                    if k.any(): ro = np.sqrt((d[k] @ n1 / AR.fr(q[k])) ** 2 + (d[k] @ n2 / AR.fs(q[k])) ** 2).min(); ga = max(ga, (1 - ro) * 12)
        r.append((m, so, ts, osc, bo, ti, ga))
    print(f'peso {w:.2f} perno a {s0 * 100:.0f} cm  {"PUNTA VERA" if asse else "com`e` adesso"} rigido {rigido:.0f}'); print('   sotto terra cm(fotogrammi): ' + ' '.join(f'{m} {a:.0f}({b})' for m, a, b, *_ in r if a > .5)); print('   oscilla gradi: ' + ' '.join(f'{x[0]} {x[3]:.0f}' for x in r)); print('   bocca spostata cm: ' + ' '.join(f'{x[0]} {x[4]:.1f}' for x in r if x[4] > .8)); print('   pendagli corti/lunghi: ' + ' '.join(f'{x[0]} {x[5][0]:.2f}/{x[5][1]:.2f}' for x in r if x[5][1] > 1.15 or x[5][0] < .8)); print('   nella gamba mm: ' + ' '.join(f'{x[0]} {x[6]:.0f}' for x in r if x[6] > .5)); return r
if __name__ == '__main__':
    for v in ((.55, .05, 0), (1., .05, 0), (1., .17, 0), (1., .05, 1), (1., .17, 1), (.55, .05, 1)): giudica(*v)
