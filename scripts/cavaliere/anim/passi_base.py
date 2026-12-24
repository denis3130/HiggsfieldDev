# passi_base.py: attrezzi per i cicli di cammino e corsa (gruppo «passi»). Un ciclo = un passo doppio vero, ripulito, chiuso, con gli appoggi alla velocità voluta e le braccia rifatte.
from chiavi import *
from chiavi import _frazione, _yxz
TAU = 2 * np.pi
def lisciap(u): u = np.clip(u, 0, 1); return u * u * (3 - 2 * u)
def arm(y, K):
    """tiene le prime K armoniche di un ciclo (T-1 campioni + chiusura): morbido e senza scatto"""
    n = len(y) - 1; F = np.fft.rfft(y[:n], axis=0); F[K + 1:] = 0; o = np.fft.irfft(F, n, axis=0); return np.concatenate([o, o[:1]])
def armR(R, K, scala=1.):
    q = glb.continui(glb.quat(R)); m = nz(q.mean(0)); D = glb.mat(m).T @ R; a = glb.quat(D); a = a * np.sign(a[:, 3:]); n = np.linalg.norm(a[:, :3], axis=1); an = 2 * np.arctan2(n, a[:, 3]); v = a[:, :3] / np.maximum(n, 1e-12)[:, None] * an[:, None]; v = arm(v, K) * scala; an = np.linalg.norm(v, axis=1); return glb.mat(m) @ attorno(v + 1e-15, an), glb.mat(m)
def gira_mondo(M, g):
    """gira tutto attorno alla verticale di g(t) radianti"""
    G = Ry(g); M.L['Hips'] = G @ M.L['Hips']; return M
def grezzo(voce, a, b, dur, fps=60):
    """il passo doppio tra a e b (secondi della ripresa), raddrizzato, sul posto, lungo dur, chiuso"""
    M = Mossa.da(voce, a, b); h = M.L['Hips'][:, :, 2]; hd = np.unwrap(np.arctan2(h[:, 0], h[:, 2])); dr = np.linspace(0, hd[-1] - hd[0], M.T); v = np.gradient(M.p, axis=0); c = hd.mean(); G = Ry(-(dr - dr.mean()) - c * 0); M.L['Hips'] = G @ M.L['Hips']; v = ap(G, v); y = M.p[:, 1].copy(); M.p = np.cumsum(v, 0); M.p[:, 1] = y; M.p[:, [0, 2]] -= M.p[0, [0, 2]]; M.tempi([(0, 0), (M.dur, dur)]); M.sul_posto(); M.cicla(min(.35 * dur, .3)); return M
def ruota_ciclo(M, k):
    """fa partire il ciclo dal fotogramma k"""
    f = lambda y: np.concatenate([y[:-1][k:], y[:-1][:k], y[:-1][k:k + 1]]); M.L = {n: f(v) for n, v in M.L.items()}; M.p = f(M.p); return M
def suole(M, l):
    """tallone e punta del piede: posizioni a terra (mondo)"""
    L_ = LATO[l]; R, P = M.mondo(); ta = RB[L_ + 'Foot'].T @ (np.array([PB[L_ + 'Foot'][0], 0, PB[L_ + 'Foot'][2] - .055]) - PB[L_ + 'Foot']); pu = RB[L_ + 'ToeBase'].T @ (np.array([PB[L_ + 'ToeBase'][0], 0, PB[L_ + 'ToeBase'][2] + .01]) - PB[L_ + 'ToeBase']); return P[L_ + 'Foot'] + ap(R[L_ + 'Foot'], ta), P[L_ + 'ToeBase'] + ap(R[L_ + 'ToeBase'], pu)
def gamba2(M, l, g, rf=None, rt=None, splay=0.):
    """gamba verso la caviglia g; il ginocchio guarda sempre dove guarda la punta del piede (mai scatti a gamba tesa)"""
    L_ = LATO[l]; R, P = M.mondo(); rf = R[L_ + 'Foot'] if rf is None else rf; rt = R[L_ + 'ToeBase'] if rt is None else rt; X_ = ap(rf, RB[L_ + 'Foot'].T @ np.array([1., 0, 0])); fo = nz(np.cross(X_, [0, 1., 0])); an_ = PB[L_ + 'ToeBase'] - PB[L_ + 'Foot']; fo = ap(Ry(math.atan2(an_[0], an_[2])), fo); av = nz(R['Hips'][..., 2] * [1, 0, 1]); po = nz(fo * .55 + av * .45) + np.array([0, .15, 0]); M._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', g, po, rf, np.ones(M.T)); M.da_mondo({L_ + 'ToeBase': rt}, [L_ + 'ToeBase']); return M
def appoggio(M, l, alt=.035, quota=.3):
    """tratto ciclico (i0, lunghezza) in cui il piede porta peso: basso E che scorre all'indietro rispetto alla direzione di marcia"""
    t, p = suole(M, l); n = M.T - 1; h = np.minimum(t[:n, 1], p[:n, 1]); h = h - np.percentile(h, 6); c = np.where((t[:n, 1] < p[:n, 1])[:, None], t[:n], p[:n]); q = P_ = .5 * (t[:n] + p[:n]); v = gaussian_filter1d((np.roll(q, -1, 0) - np.roll(q, 1, 0)) * M.fps / 2, 1., axis=0, mode='wrap')[:, [0, 2]]; b = h < np.percentile(h, 6) + .012; vm = np.median(v[b], 0); k = (v @ vm) / max(vm @ vm, 1e-9); on = (h < alt) & (k > quota); best = (0, 0)
    if on.all(): return 0, n
    s = int(np.where(~on)[0][0]); k = 0; o = np.roll(on, -s)
    while k < n:
        if o[k]:
            j = k
            while j < n and o[j]: j += 1
            if j - k > best[1]: best = (int((k + s) % n), j - k)
            k = j
        else: k += 1
    return best
def inchioda(M, vel, alt=.03, terra=0., stretta=None, appo=None, larghezza=None):
    """vel (avanti, destra) in m/s: in appoggio il punto di contatto (tallone o punta, quello più basso) scorre esattamente a -vel; il resto del passo si adatta con continuità. Ritorna gli appoggi"""
    n = M.T - 1; dt = 1 / M.fps; V = np.array([-vel[1], 0, vel[0]]); fuori = {}
    for l in ('S', 'D'):
        t, p = suole(M, l); i0, m = appo[l] if appo and l in appo else appoggio(M, l, alt); fuori[l] = (i0, m); d = (t[:, 1] - p[:, 1]); w = 1 / (1 + np.exp(-d / .006))                          # peso della punta: se il tallone è più alto
        dT = np.diff(t, axis=0); dP = np.diff(p, axis=0); wm = .5 * (w[1:] + w[:-1]); vc = dT * (1 - wm)[:, None] + dP * wm[:, None]; ii = (i0 + np.arange(m)) % n; D = np.zeros((n, 3)); e = np.zeros((m, 3))
        for k in range(1, m): e[k] = e[k - 1] + (-V * dt - vc[ii[k - 1]])
        e[:, 1] = 0; e -= e.mean(0) if stretta is None else e[int(stretta * (m - 1))]; h = np.minimum(t[:n, 1], p[:n, 1]); D[ii] = e; s = n - m; jj = (i0 + m + np.arange(s)) % n; u = (np.arange(s) + 1) / (s + 1); va = (e[-1] - e[-2]) if m > 1 else 0 * e[0]; vb = (e[1] - e[0]) if m > 1 else 0 * e[0]; uu = u[:, None]; L = s + 1
        D[jj] = e[-1] * (2 * uu ** 3 - 3 * uu ** 2 + 1) + va * L * .5 * (uu ** 3 - 2 * uu ** 2 + uu) + e[0] * (-2 * uu ** 3 + 3 * uu ** 2) + vb * L * .5 * (uu ** 3 - uu ** 2)
        Y = np.zeros(n); Y[ii] = terra - h[ii]; Y[jj] = Y[ii[-1]] * (1 - lisciap(u / .5)) + Y[ii[0]] * lisciap((u - .5) / .5); Y = np.maximum(Y, terra - h + .0 * h); D[:, 1] = Y
        if larghezza: D[:, 0] += larghezza[l]
        for c in range(3): D[:, c] = gaussian_filter1d(D[:, c], .8, mode='wrap')
        D = np.concatenate([D, D[:1]]); R, P = M.mondo(); V_ = getattr(M, '_voluto', {}); V_[l] = P[LATO[l] + 'Foot'] + D; M._voluto = V_; gamba2(M, l, V_[l])
    return fuori
def triplo(M, volte=3):
    f = lambda y: np.concatenate([y[:-1]] * volte + [y[:1]]); o = Mossa({n: f(v) for n, v in M.L.items()}, f(M.p), M.fps); return o
def braccia(M, mano, lama, sin, polo=None, polo_s=None, filo=None, mano_s=.4, spalle=1., palmo=None, costo=1., fissa=0.):
    """mano, lama, sin: funzioni della fase f (0..1, array) -> (x,y,z) assi del petto. fissa: 0 la lama segue tutto il petto, 1 la direzione è quella del mondo (il busto gira e la spada no). Costruite su tre giri, si tiene quello di mezzo"""
    B = triplo(M); K = Chiavi(B.dur); f = (np.arange(B.T) / (M.T - 1)) % 1.; st = lambda q: np.stack([np.broadcast_to(np.asarray(x, float), f.shape) for x in q], 1); K.M = st(mano(f)); K.L = nz(st(lama(f))); K.S = st(sin(f)); R_, _ = B.mondo(); RP_ = R_['Spine'] @ RB['Spine'].T; K.L = K.L if not fissa else nz(ap(np.swapaxes(_frazione(RP_, fissa), -1, -2), K.L * FL) * FL); K.manoS = [(0, mano_s)]; K.spalle = spalle; K.costo_filo = costo
    if polo is not None: K.polo['D'] = polo
    if polo_s is not None: K.polo['S'] = polo_s
    if palmo is not None: K.palmoS = palmo
    if filo is not None: K.filo = [(0, filo)]
    N = K.costruisci(B); n = M.T - 1; o = Mossa({k: v[n:2 * n + 1].copy() for k, v in N.L.items()}, M.p.copy(), M.fps); o.comodo = N.comodo; o.ev = dict(M.ev);  p0 = o.p.copy(); o.cicla(.08); o.p = p0; o.loop = True; return o
def tronco(M, bacino=None, petto=None, k_b=(1, 1, 1), k_p=(1, 1, 1), testa=(0, 0, 0), k_t=.25, K=5, giu=0., k_y=1., armon_y=4, avanti=0., spost=(0, 0)):
    """rimette la posa media di bacino e petto (imb, incl, piega in gradi) e scala l'oscillazione vera attorno alla media, asse per asse; la testa resta puntata avanti. I piedi non si muovono"""
    R, P = M.mondo(); piedi = {l: (P[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'ToeBase'].copy(), P[LATO[l] + 'Leg'].copy()) for l in LATO}
    def rifai(n, m, k): e = _yxz(R[n] @ RB[n].T); e = np.degrees(np.unwrap(np.radians(e), axis=0)); me = e[:-1].mean(0); o = arm(e - me, K) * np.array(k); return Rang(o + (me if m is None else np.array(m, float)))
    B_, S_ = rifai('Hips', bacino, k_b), rifai('Spine', petto, k_p); e = _yxz(R['Head'] @ RB['Head'].T); e = np.degrees(np.unwrap(np.radians(e), axis=0)); H_ = Rang(arm(e - e[:-1].mean(0), K) * k_t + np.array(testa, float)); D = np.swapaxes(B_, -1, -2) @ S_
    y = M.p[:, 1]; my = y[:-1].mean(); q = arm(M.p - M.p[:-1].mean(0), K); M.p = q * [1, 0, 1] + [-spost[0], 0, spost[1]]; M.p[:, 1] = my + arm(y - my, armon_y) * k_y - giu / 100; M.p[:, 2] += avanti
    W = {'Hips': B_, 'Spine02': B_ @ _frazione(D, .42), 'Spine01': B_ @ _frazione(D, .74), 'Spine': S_}; hh = np.swapaxes(S_, -1, -2) @ H_; W['neck'] = S_ @ _frazione(hh, .45); W['Head'] = H_; M.da_mondo({k: v @ RB[k] for k, v in W.items()}, list(W))
    for l, (c, rp, rt, g) in piedi.items(): gamba2(M, l, c, rp, rt)
    return M
def passo_largo(M, k, z=0., lato=1., alza=1.):
    """allunga (k) il passo avanti/indietro e (lato) di fianco attorno al bacino"""
    for l in LATO:
        R, P = M.mondo(); f = P[LATO[l] + 'Foot'].copy(); m = np.array([(P['LeftFoot'][:-1, 0].mean() + P['RightFoot'][:-1, 0].mean()) / 2, 0, (P['LeftFoot'][:-1, 2].mean() + P['RightFoot'][:-1, 2].mean()) / 2]); g = f.copy(); g[:, 2] = m[2] + (f[:, 2] - m[2]) * k + z; me = f[:-1, 0].mean(); g[:, 0] = me + (f[:, 0] - me) * lato; mi = f[:, 1].min(); g[:, 1] = mi + (f[:, 1] - mi) * alza; M._pr = getattr(M, '_pr', {}); M._pr[l] = g
    [M.gamba(l, g) for l, g in M._pr.items()]; del M._pr; return M
def controllo(n, M):
    d = difetti(triplo(M)); print(n, 'dur %.2f' % M.dur, 'comodo %.2f' % getattr(M, 'comodo', -1), 'vel', velocita_ciclo(M), 'passi', passi(M)); print('   ', {k: v for k, v in d.items()}); a = M.L; c = max((np.degrees(np.arccos(np.clip((np.trace(a[k][0].T @ a[k][-1]) - 1) / 2, -1, 1))), k) for k in NOMI); print('   ', *controllo2(M)); print('    acc (max, mediana, t)', scossoni(M)); print('    chiusura gradi', round(float(c[0]), 2), c[1], 'bacino cm', np.round(100 * np.abs(M.p[0] - M.p[-1]).max(), 2), 'su-giù cm', round(100 * float(np.ptp(M.p[:, 1])), 1))
def disponi(M, S=(0, 0, 0), D=(0, 0, 0), largo=1., lungo=1., alza=1., sotto=None):
    """sistema i piedi: (x destra, z avanti, angolo in gradi verso destra) in più per ciascuno; largo/lungo scalano l'escursione attorno alla media di ogni piede; alza scala l'altezza del volo; sotto (x, z): porta la media dei due piedi lì rispetto al bacino"""
    R, P = M.mondo(); pi = {}
    for l, (dx, dz, an) in dict(S=S, D=D).items():
        L_ = LATO[l]; f = P[L_ + 'Foot'].copy(); me = f[:-1].mean(0); g = me + (f - me) * np.array([largo, 1, lungo]) + np.array([-dx, 0, dz]); mi = f[:, 1].min(); g[:, 1] = mi + (f[:, 1] - mi) * alza; pi[l] = [g, Ry(np.radians(-an)) @ R[L_ + 'Foot'], Ry(np.radians(-an)) @ R[L_ + 'ToeBase'], P[L_ + 'Leg'] - P[L_ + 'UpLeg'], np.radians(-an)]
    if sotto is not None:
        c = .5 * (pi['S'][0][:-1] + pi['D'][0][:-1]).mean(0); d = np.array([-sotto[0], 0, sotto[1]]) + M.p[:-1].mean(0) * [1, 0, 1] - c * [1, 0, 1]
        for l in pi: pi[l][0] = pi[l][0] + d
    for l, (g, rf, rt, gi, a) in pi.items(): gamba2(M, l, g, rf, rt)
    return M
def stringi(a, n, fr, dove=.5):
    """accorcia un appoggio (i0, m) alla frazione fr del ciclo"""
    i0, m = a; k = int(round(fr * n)); return ((i0 + int(round((m - k) * dove))) % n, k) if m > k else a
def in_fase(M, alt=.02):
    """ruota il ciclo: t=0 è l'istante in cui il piede sinistro tocca"""
    q = passi(M); s = [t for t, l in q if l == 'S']; return ruota_ciclo(M, int(round(s[0] * M.fps)) % (M.T - 1)) if s else M

def molleggia(M, lim=.975, sig=3.):
    """abbassa il bacino quel tanto che serve perché nessuna gamba si tenda del tutto (niente ginocchia che scattano); i piedi restano dove sono"""
    R, P = M.mondo(); f = {l: (P[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'ToeBase'].copy()) for l in LATO}; giu = np.zeros(M.T); S0 = M._voluto if hasattr(M, '_voluto') else {}
    for l, (c, _, _) in f.items():
        c = S0.get(l, c); L_ = LATO[l]; H = P[L_ + 'UpLeg']; Lm = lim * (np.linalg.norm(OFF[L_ + 'Leg']) + np.linalg.norm(OFF[L_ + 'Foot'])); d = H - c; o = (d[:, [0, 2]] ** 2).sum(1); y = np.sqrt(np.maximum(Lm ** 2 - o, .01)); giu = np.maximum(giu, d[:, 1] - y)
    n = M.T - 1; g = giu[:n]; from_ = lambda q: np.array([q[np.arange(i - int(2 * sig), i + int(2 * sig) + 1) % n].max() for i in range(n)]); g = gaussian_filter1d(from_(g), sig, mode='wrap'); M.p[:, 1] -= np.r_[g, g[0]]
    for l, (c, rf, rt) in f.items(): gamba2(M, l, S0.get(l, c), rf, rt)
    M.giu = float(g.max()); return M
def dilata(M, da, a):
    """allunga gli appoggi: la frazione `da` del ciclo dopo ogni contatto (S a 0, D a metà) diventa `a`; il volo si accorcia. Corsa pesante = piedi a terra più a lungo"""
    n = M.T - 1; B = triplo(M); kn = []
    for h in range(-1, 8): kn += [(h * .5, h * .5), (h * .5 + a, h * .5 + da)]
    kn = np.array(sorted(kn)); u = 1 + np.arange(n + 1) / n; v = PchipInterpolator(kn[:, 0], kn[:, 1])(u); L, p = B._campiona(v * n / M.fps); p = p.copy(); o = Mossa(L, p, M.fps); o.loop = True; [o.L.__setitem__(k, np.concatenate([q[:n], q[:1]])) for k, q in o.L.items()]; o.p = np.concatenate([o.p[:n], o.p[:1]]); return o
def simmetrico(M):
    """media tra il ciclo e il suo specchio spostato di mezzo passo: niente zoppia (corsa e scatto)"""
    n = M.T - 1
    if n % 2: M = triplo(M, 1); d = M.dur; k = n + 1; M.L, M.p = M._campiona(np.linspace(0, d, k + 1)); n = k
    q = M.copia(); q.specchia(); q = ruota_ciclo(q, n // 2); M.L = {k: slerpR(M.L[k], q.L[k], .5) for k in NOMI}; M.p = .5 * (M.p + q.p); M.loop = True; UM = ('Hips', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'); [M.L.__setitem__(k, np.tile(LOC[k], (M.T, 1, 1))) for k in NOMI if not k.startswith(UM)]; return M          # specchia() rovina l'osso Spada (che ha un solo lato): si rimette a riposo
def fodero(M):
    """distanza minima (cm) tra la mano e l'avambraccio sinistri e l'asse del fodero, e istante; sotto 7 si toccano"""
    R, P = M.mondo(); a = P['Fodero']; y = R['Fodero'][..., 1]; q = [P['LeftHand'], P['LeftHandMiddle1'], P['LeftHandMiddle2'], P['LeftHandPinky2'], .5 * (P['LeftHand'] + P['LeftForeArm'])]; o = []
    for c in q: t = np.clip(((c - a) * y).sum(1), -.05, .95); o.append(np.linalg.norm(c - a - y * t[:, None], axis=1))
    o = np.array(o); k = np.unravel_index(o.argmin(), o.shape); return round(100 * float(o.min()), 1), int(k[0]), round(k[1] / M.fps, 2)
def controllo2(M):
    """spalla sinistra: quanto oscillano imbardata, inclinazione e piega dello spallaccio; altezza degli stoppini"""
    R, P = M.mondo(); e = _yxz(R['LeftShoulder'] @ RB['LeftShoulder'].T); return 'spallaccio oscilla (gradi)', np.round(np.ptp(np.degrees(np.unwrap(np.radians(e), axis=0)), 0)), 'fodero', fodero(M)
def asuolo(M):
    """ultima passata: nessuna suola sotto il pavimento"""
    n = M.T - 1
    for _ in range(2):
        for l in ('S', 'D'): t, p = suole(M, l); g = np.maximum(0, -np.minimum(t[:n, 1], p[:n, 1])); R, P = M.mondo(); d = np.zeros((M.T, 3)); d[:n, 1] = g; d[n] = d[0]; gamba2(M, l, P[LATO[l] + 'Foot'] + d)
    return M
def scossoni(M):
    """accelerazioni (m/s2) di giunti e punta sul ciclo ripetuto: il massimo e dove; serve a trovare gli scatti da un fotogramma"""
    B = triplo(M) if M.loop else M; R, P = B.mondo(); _, a, _ = B.lama(); Q = {**{k: P[k] for k in ('Hips', 'Head', 'LeftArm', 'LeftHand', 'RightForeArm', 'RightHand', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot')}, 'punta': a}; o = {}
    for k, q in Q.items(): v = np.linalg.norm(np.diff(q, 2, axis=0), axis=1) * M.fps ** 2; v = v[M.T - 1:2 * M.T - 2] if M.loop else v; i = int(v.argmax()); o[k] = (round(float(v[i])), round(float(np.median(v))), round((i + 1) / M.fps, 2))
    return o
def ammorbida(M, app, giu=6, su=4):
    """arrivo e stacco del piede raccordati con continuità di velocità: niente botta in un fotogramma"""
    n = M.T - 1
    for l, (i0, m) in app.items():
        R, P = M.mondo(); q = P[LATO[l] + 'Foot'][:n].copy(); o = q.copy()
        def ponte(a, k):
            p0, p1 = q[a % n], q[(a + k) % n]; v0, v1 = p0 - q[(a - 1) % n], q[(a + k + 1) % n] - p1
            for j in range(1, k): u = j / k; o[(a + j) % n] = p0 * (2 * u ** 3 - 3 * u ** 2 + 1) + v0 * k * (u ** 3 - 2 * u ** 2 + u) + p1 * (-2 * u ** 3 + 3 * u ** 2) + v1 * k * (u ** 3 - u ** 2)
        if giu: ponte(i0 - giu, giu)
        if su: ponte(i0 + m - 1, su)
        gamba2(M, l, np.concatenate([o, o[:1]]))
    return M
def stacca(M, vel, app, pend=.34, alto=.02):
    """in volo la suola si alza subito: piu' il piede e' lontano da dove poggiava (o poggera'), piu' deve stare su; cosi' la punta non striscia allo stacco e all'arrivo"""
    n = M.T - 1; V = np.array([-vel[1], 0, vel[0]]); tt = np.arange(3 * n)[:, None] / M.fps
    for l, (i0, m) in app.items():
        t, p = suole(M, l); w = 1 / (1 + np.exp(-(t[:n, 1] - p[:n, 1]) / .006)); h = np.minimum(t[:n, 1], p[:n, 1]); T3 = np.concatenate([t[:n]] * 3) + V * tt; P3 = np.concatenate([p[:n]] * 3) + V * tt; a, b = n + i0, n + i0 + m - 1     # nel mondo, tre giri
        g = np.zeros(n)
        for j in range(1, n - m + 1):
            k = b + j; via = min(np.linalg.norm((P3[k] - P3[b])[[0, 2]]), np.linalg.norm((T3[k] - T3[b])[[0, 2]])); k2 = n + i0 + n; ar = min(np.linalg.norm((P3[min(k, 3 * n - 1)] - P3[min(k2, 3 * n - 1)])[[0, 2]]), np.linalg.norm((T3[min(k, 3 * n - 1)] - T3[min(k2, 3 * n - 1)])[[0, 2]])); g[k % n] = max(0, min(alto, pend * min(via, ar)) - h[k % n])
        s = gaussian_filter1d(np.maximum.reduce([g, np.roll(g, 1), np.roll(g, -1)]), 1.3, mode='wrap'); R, P = M.mondo(); d = np.zeros((M.T, 3)); d[:n, 1] = s; d[n] = d[0]; gamba2(M, l, P[LATO[l] + 'Foot'] + d)
    return M
def corsa(M, vel, st, quota, onda, basso, volo, giro, zc=.30, largo=.105, giro_x=.02, punta=7., tocco=.55, stacco=55., tacco=(-6., .10, .52)):
    """gambe e altezza del bacino della corsa rifatte da capo (revisore), uguali per i due lati e sfasate di mezzo ciclo; M parte dal contatto sinistro.
    st = frazione d'appoggio; bacino = quota - onda*cos(2 giri) col minimo alla fase `basso` (meta' appoggio); in appoggio l'avampiede (o il tallone, all'arrivo) scorre ESATTAMENTE a -vel;
    volo = [(u 0..1 del volo, z dell'anca, y della caviglia)], giro = [(u, gradi: + punta in giu')]; zc = caviglia davanti all'anca al contatto; tocco = velocita' verticale d'arrivo (m/s);
    tacco = (gradi all'arrivo, frazione d'appoggio in cui il piede e' piatto, frazione in cui il tallone comincia a staccarsi); stacco = gradi allo stacco"""
    from scipy.interpolate import make_interp_spline
    n = M.T - 1; f = np.arange(n + 1) / n; D = n / M.fps; M.p[:, 1] = quota - onda * np.cos(2 * TAU * (f - basso)); z0 = M.p[:-1, 2].mean()
    for l, f0, sg in (('S', 0., 1), ('D', .5, -1)):
        L_ = LATO[l]; fc, ft = PB[L_ + 'Foot'], PB[L_ + 'ToeBase']; a = ft - fc; an0 = math.atan2(a[0], a[2]); G = Ry(sg * math.radians(punta) - an0); tal = np.array([0, -fc[1], -.055]); ph = (f - f0) % 1.; ph[np.abs(ph - 1) < 1e-9] = 0.
        def stai(p):
            """caviglia e giro del piede in appoggio alla fase p (array)"""
            u = p / st; th = tacco[0] * (1 - lisciap(u / tacco[1])) + stacco * np.clip((u - tacco[2]) / (1 - tacco[2]), 0, None) ** 1.6; c0 = np.array([sg * largo, fc[1], z0 + zc]); s_ = np.stack([0 * p, 0 * p, -vel * D * p], -1); R_ = G @ Rx(np.radians(th)); q = np.where((th < 0)[:, None], c0 + ap(np.tile(G, (len(p), 1, 1)), tal) - ap(R_, tal), c0 + ap(np.tile(G, (len(p), 1, 1)), a) - ap(R_, a)); return q + s_, th
        e = 1e-3; q1, t1 = stai(np.array([st - e, st])); q0, t0 = stai(np.array([0., e])); v1, v0 = (q1[1] - q1[0]) / e, (q0[1] - q0[0]) / e; v0[1] = -tocco * D; W = 1 - st
        ks = [0.] + [k[0] for k in volo] + [1.]; Z = [q1[1, 2]] + [z0 + k[1] for k in volo] + [q0[0, 2]]; Y = [q1[1, 1]] + [k[2] for k in volo] + [q0[0, 1]]; sp = lambda y, a_, b_: make_interp_spline(ks, y, k=3, bc_type=([(1, a_ * W)], [(1, b_ * W)])); sz, sy = sp(Z, v1[2], v0[2]), sp(Y, v1[1], v0[1])
        kt = [0.] + [k[0] for k in giro] + [1.]; st_ = make_interp_spline(kt, [t1[1]] + [k[1] for k in giro] + [t0[0]], k=3, bc_type=([(1, (t1[1] - t1[0]) / e * W)], [(1, 0.)])); su = ph < st; u = np.clip((ph - st) / W, 0, 1); qa, ta = stai(np.where(su, ph, 0.)); q = np.where(su[:, None], qa, np.stack([sg * (largo + giro_x * np.sin(np.pi * u) ** 2), sy(u), sz(u)], -1)); th = np.where(su, ta, st_(u))
        q[-1] = q[0]; th[-1] = th[0]; Rf = G @ Rx(np.radians(th)) @ RB[L_ + 'Foot']; tt = np.where(su, np.minimum(th, 0), th * lisciap(u / .22) - 14 * np.sin(np.pi * np.clip(u / .30, 0, 1)) * 0); Rt = G @ Rx(np.radians(tt)) @ RB[L_ + 'ToeBase']; gamba2(M, l, q, Rf, Rt)
    M.app = {'S': (0, int(round(st * n))), 'D': (n // 2, int(round(st * n)))}; M.ev = dict(passi=[[0., 'S'], [round(D / 2, 3), 'D']]); M.loop = True; return M
def busto(M, bacino, petto, testa):
    """gira bacino, petto e testa secondo tre funzioni della fase f -> (imb, incl, piega) in gradi nel mondo: oscillazioni piccole e scelte, cosi' la spalla coi ceri resta ferma. Le gambe si rifanno dopo (corsa)"""
    f = (np.arange(M.T) / (M.T - 1)) % 1.; g = lambda q: Rang(np.stack([np.broadcast_to(np.asarray(v, float), f.shape) for v in q(f)], 1)); B_, S_, H_ = g(bacino), g(petto), g(testa); D = np.swapaxes(B_, -1, -2) @ S_; hh = np.swapaxes(S_, -1, -2) @ H_
    W = {'Hips': B_, 'Spine02': B_ @ _frazione(D, .42), 'Spine01': B_ @ _frazione(D, .74), 'Spine': S_, 'neck': S_ @ _frazione(hh, .45), 'Head': H_}; M.da_mondo({k: v @ RB[k] for k, v in W.items()}, list(W)); return M
