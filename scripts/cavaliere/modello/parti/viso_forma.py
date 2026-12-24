# viso_forma.py: la forma del viso de «L'Ultimo Cero». Parte dalla testa di corpo.carica() (MakeHuman, CC0): target in più + campi morbidi, taglio di quel che l'elmo nasconde, palpebre che girano sul bulbo.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, corpo
from lamiera import rad
SCALA = .8910254; EC = np.array([.02955, -.12808, 1.72902]); RO = .0155                      # target MakeHuman -> metri di corpo.carica(); centro (sinistro) e raggio del bulbo
STANCO = dict(S=4.4, D=5.4)                                                               # gradi: la palpebra di sopra a riposo è già calata un po' (occhio stanco)
ALZA = dict(S=5.6, D=6.0)                                                                  # gradi: l'apertura delle palpebre sale (in MakeHuman sta sotto il centro del bulbo e la pupilla finisce coperta)
def liscio(x, a, b): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
lato = lambda n, k, r=None: {n % 'l': k, n % 'r': k if r is None else r}
PIU = {                                                                                        # si somma alla ricetta del corpo (che resta com'è per tutti gli altri pezzi)
    'expression/units/caucasian/mouth-compression': -.22, 'mouth/mouth-upperlip-volume-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .30, 'mouth/mouth-cupidsbow-incr': .45, 'mouth/mouth-philtrum-volume-incr': .35, 'mouth/mouth-angles-down': .40, 'mouth/mouth-scale-horiz-decr': .12, 'mouth/mouth-laugh-lines-in': .25,
    'nose/nose-hump-incr': -.05, 'forehead/forehead-nubian-decr': .1, 'eyebrows/eyebrows-trans-forward': .20, 'eyebrows/eyebrows-trans-down': .12,
    **lato('eyes/%s-eye-bag-incr', .30, .20), **lato('eyes/%s-eye-bag-out', .25), **lato('eyes/%s-eye-corner2-down', .35, .25), **lato('eyes/%s-eye-push1-in', .3), **lato('cheek/%s-cheek-inner-decr', .25), **lato('cheek/%s-cheek-bones-incr', .15),
    **lato('eyes/%s-eye-height2-incr', .28, .40), 'expression/units/caucasian/eyebrows-left-down': .62, 'expression/units/caucasian/eyebrows-right-down': .50, 'chin/chin-height-decr': .0,
}
def costruisci():
    """dict: V (finale), V0 (prima dei campi: serve alla pittura per ritrovare i punti), F quads, UV 0..1 (nq,4,2) MakeHuman, W pesi, orlo delle palpebre, angolo di chiusura"""
    d = corpo.carica(); n = len(d['V']); T = lambda k: corpo.mh.target(os.path.join(corpo.DATI, 'targets', k + '.target'), n); D = sum(w * T(k) for k, w in PIU.items() if w); D = np.stack([D[:, 0], -D[:, 2], D[:, 1]], -1) * .1 * SCALA; V = d['V'] + D; V0 = V.copy()
    F, G, nid = d['F'], d['G'], d['nid']; b = G == nid['body']; Fb = F[b]; UV = d['UV'][d['FT'][b]]; c = V[Fb].mean(1); uc = UV.mean(1); s = (c[:, 2] > 1.553) & (c[:, 1] < -.02)
    faccia = s & (uc[:, 0] > .68) & (uc[:, 1] > .3) & (uc[:, 1] < .68); orb = s & (uc[:, 0] < .16) & (uc[:, 1] > .5) & (uc[:, 1] < .66); collo = (c[:, 2] > 1.553) & (c[:, 1] < .022) & (np.abs(c[:, 0]) < .1) & (uc[:, 0] > .20) & (uc[:, 0] < .56) & (uc[:, 1] > .8)
    # ------------------------------------------------ campi morbidi
    x, y, z = V.T; g = lambda cx, cz, sx, sz: np.exp(-((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2) * (y < -.095); O = np.zeros_like(V)
    na = np.exp(-(x / .021) ** 4) * liscio(z, 1.664, 1.677) * liscio(z, 1.726, 1.694) * liscio(y, -.128, -.140); O[:, 2] += .0052 * na; O[:, 1] += .0022 * na                                   # naso più corto, un po' meno sporgente
    pn = np.exp(-(x / .014) ** 2) * (y < -.13); O[:, 0] += pn * (-.0034 * np.exp(-((z - 1.7085) / .0085) ** 2) + .0024 * np.exp(-((z - 1.682) / .009) ** 2)); O[:, 1] += -pn * .0010 * np.exp(-((z - 1.7125) / .005) ** 2)      # rotto una volta: il dorso va a destra, la punta torna a sinistra, gobbetta
    for q in (1, -1):
        O[:, 1] += -.0014 * g(q * .020, 1.7475, .017, .0075) - .0008 * g(q * .036, 1.7460, .012, .007); O[:, 1] += .0022 * g(q * .0165, 1.7350, .008, .006)                                         # arcata delle sopracciglia avanti, angolo interno dell'occhio dentro
        O[:, 1] += .0030 * g(q * .043, 1.672, .016, .017); O[:, 0] -= q * .0030 * g(q * .056, 1.668, .016, .018)                                                                          # guancia scavata
        O[:, 1] += -.0020 * g(q * .046, 1.702, .012, .007); O[:, 0] += q * .0016 * g(q * .062, 1.703, .012, .009)                                                                         # zigomo
        O[:, 1] += -.0016 * g(q * .021, 1.7125, .010, .0035) + .0016 * g(q * .024, 1.7055, .012, .0035)                                                                                    # borsa sotto l'occhio e il solco sotto
        a, b_ = np.array([.0165, 1.6835]), np.array([.0325, 1.6530]); P = np.stack([np.abs(x), z], -1); t = np.clip(((P - a) @ (b_ - a)) / ((b_ - a) @ (b_ - a)), 0, 1); Q = P - a - t[:, None] * (b_ - a); nn = np.array([b_[1] - a[1], a[0] - b_[0]]); nn = nn / np.linalg.norm(nn) * -1; dd = Q @ nn; m = (np.sign(x) == q) * (y < -.10) * np.exp(-(np.linalg.norm(Q - dd[:, None] * nn, axis=1) / .006) ** 2)
        O[:, 1] += m * (.0022 * np.exp(-(dd / .0030) ** 2) - .0014 * np.exp(-((dd - .0065) / .0045) ** 2)) * (1.15 if q > 0 else .9)                                                         # solco dal naso alla bocca
    ma_ = liscio(np.abs(x), .030, .066) * np.exp(-((z - 1.640) / .024) ** 2) * liscio(y, -.02, -.045); O[:, 0] -= np.sign(x) * .0058 * ma_; O[:, 2] += .0015 * ma_                      # mascella meno quadrata
    O[:, 1] += .0018 * g(0, 1.6425, .016, .0045) - .0012 * g(0, 1.7445, .006, .010)
    V = V + O; b_ = liscio(V[:, 2], 1.618, 1.604); lim = .055; ax_ = np.abs(V[:, 0]); V[:, 0] -= np.sign(V[:, 0]) * b_ * np.where(ax_ > lim, (ax_ - lim) * .84, 0); V[:, 1] += .0045 * liscio(V[:, 2], 1.606, 1.580) * liscio(V[:, 1], -.055, -.080)      # il collo finisce a tubo (niente ali verso le spalle) e sta dietro al colletto del farsetto
    # ------------------------------------------------ taglio: solo la mezza faccia che si può vedere
    x, y, z = c.T; tieni = faccia & (np.abs(x) < .0800) & (y < np.interp(z, [1.60, 1.655, 1.668, 1.70], [-.036, -.040, -.060, -.062])) & (z < 1.777); tieni |= collo & (y < .022) & (np.abs(x) < .100) & (z < 1.662) & (z > 1.564) & (np.abs(x) < .105) & ((y < -.03) | (z < 1.652)); occ = np.unique(Fb[orb & (np.linalg.norm(c - EC * [np.nan, 1, 1] * 1, axis=1) < 9)]) if 0 else None
    bocca = faccia & (c[:, 1] > -.1475) & (np.abs(c[:, 0]) < .024) & (c[:, 2] > 1.640) & (c[:, 2] < 1.664); naso = faccia & (np.abs(c[:, 0]) < .014) & (c[:, 1] > -.142) & (c[:, 2] > 1.674) & (c[:, 2] < 1.71); tieni &= ~naso
    Vo = {}                                                                                       # palpebre: l'orlo è il giro di vertici comune tra faccia e cavità
    of = np.intersect1d(np.unique(Fb[faccia]), np.unique(Fb[orb]))
    W = {k: d['W'][k].copy() for k in ('Head', 'neck', 'Spine') if k in d['W']}; r = sum(W.values()); W = {k: w / np.maximum(r, 1e-6) for k, w in W.items()}; info = {}
    def orli(V, S, i): E = i['E']; q = i['q']; R = V - E; X = R[:, 0] * q; el = np.arctan2(R[:, 2], -R[:, 1]); f = lambda I: (np.r_[X[i['i0']], X[I][np.argsort(X[I])], X[i['i1']]], np.r_[el[i['i0']], el[I][np.argsort(X[I])], el[i['i1']]]); xs, es = f(i['su']); xg, eg = f(i['giu']); return R, X, el, np.interp(X, xs, es), np.interp(X, xg, eg)
    chiuso = {S: T('expression/units/caucasian/eye-%s-closure' % l) for S, l in (('S', 'left'), ('D', 'right'))}
    vicini = {}
    for f in Fb[faccia]:
        for k in range(4): vicini.setdefault(f[k], set()).update((f[(k + 1) % 4], f[k - 1]))
    for S, q in (('S', 1), ('D', -1)):
        E = EC * [q, 1, 1]; R = V - E; X = R[:, 0] * q; o = of[V[of, 0] * q > 0]; i0, i1 = o[X[o].argmin()], o[X[o].argmax()]; h = R[o, 2] - np.interp(X[o], [X[i0], X[i1]], [R[i0, 2], R[i1, 2]]); i = info[S] = dict(q=q, E=E, o=o, i0=i0, i1=i1, su=o[h > 1e-9], giu=o[h < -1e-9]); R, X, el, es, eg = orli(V, S, i); i['prima'] = np.degrees([np.interp(.0005, np.sort(X[o]), es[o][np.argsort(X[o])]), np.interp(.0005, np.sort(X[o]), eg[o][np.argsort(X[o])])])
        rr = np.linalg.norm(R, axis=1); m = (V[:, 0] * q > 0) & (rr < .036) & (R[:, 1] < .004); el0 = rad(-10); e = np.hypot(np.where(el > el0, (el - el0) / rad(46), (el - el0) / rad(50)), (X - .0015) / .0215); a = m * liscio(e, 1.0, .42) * liscio(rr, .033, .022) * rad(ALZA[S]); ca, sa = np.cos(a), np.sin(a); Y, Z = R[:, 1], R[:, 2]; V[:, 1] = np.where(m, E[1] + Y * ca + Z * sa, V[:, 1]); V[:, 2] = np.where(m, E[2] - Y * sa + Z * ca, V[:, 2])
        R, X, el, es, eg = orli(V, S, i); D = chiuso[S]; D = np.stack([D[:, 0], -D[:, 2], D[:, 1]], -1) * .1 * SCALA; Q = R + D; w = np.where(m, np.clip(el - np.arctan2(Q[:, 2], -Q[:, 1]), 0, None), 0); A = [o]; vis = set(o.tolist())
        for k in range(3):                                                                         # giri di vertici attorno all'occhio: 0 nascosto, 1 interno, 2 e 3 = orlo vero della palpebra
            nu = sorted({b for a in A[-1] for b in vicini[a] if b not in vis}); vis.update(nu); A.append(np.array(nu))
        wt = w.copy(); a2 = A[2]; su2 = a2[wt[a2] > rad(9)]; su2 = su2[np.argsort(X[su2])]; g2 = a2[(wt[a2] < rad(1)) & (el[a2] < rad(-11))]; g2 = g2[np.argsort(X[g2])]; need = el[su2] - np.interp(X[su2], X[g2], el[g2]) + rad(1.5); gg = need / wt[su2]; ok = np.abs(X[su2]) < .0085; gain = np.interp(X, X[su2][ok], np.convolve(np.pad(gg[ok], 1, mode='edge'), [.25, .5, .25], 'valid')); w = wt * gain
        for k in (1, 0): w[A[k]] = [max([w[b] for b in vicini[a] if b in set(A[k + 1].tolist())] or [0]) for a in A[k]]
        i['orlo'] = (su2, g2); a3 = A[3]; c3 = a3[wt[a3] > rad(4)]; d3 = a3[(wt[a3] < rad(1)) & (el[a3] < rad(-11))]; i['cig'] = (c3[np.argsort(X[c3])], d3[np.argsort(X[d3])]); i['apertura'] = np.degrees(need.max()) - 1.5; th = w[A[2]].max(); i['chiude'] = np.degrees(th); w = np.clip(w / th, 0, 1); mo = np.argsort(X[i['su']]); i['w'] = w; W['Palpebra' + S] = w; W['Head'] = W['Head'] * (1 - w); i['dopo'] = np.degrees([np.interp(.0005, X[su2], el[su2]), np.interp(.0005, X[g2], el[g2])])
    for S, i in info.items():
        a = np.radians(STANCO[S]); w_ = W['Palpebra' + S][:, None]; R = V - i['E']; c_, s_ = np.cos(a), np.sin(a); R2 = np.stack([R[:, 0], c_ * R[:, 1] - s_ * R[:, 2], s_ * R[:, 1] + c_ * R[:, 2]], 1); V = V + (R2 - R) * w_; i['chiude'] = i['chiude'] - STANCO[S] + .8
    return dict(V=V, V0=V0, F=Fb, UV=UV, tieni=tieni, W=W, info=info, faccia=faccia, orb=orb, collo=collo, bocca=bocca)
if __name__ == '__main__':
    import lamiera as L, vedi; m = costruisci(); np.set_printoptions(precision=4, suppress=True)
    for k, i in m['info'].items(): print(k, 'apertura', i['apertura'], 'orli', i['prima'], i['dopo'], 'chiude', i['chiude'], i['w'].max(), m['V'][i['i0']] - i['E'], m['V'][i['i1']] - i['E'])
    Q = m['F'][m['tieni']]; print('quad', len(Q)); u, inv = np.unique(Q, return_inverse=True); p = L.Pezzo(m['V'][u], inv.reshape(Q.shape), np.zeros((Q.size, 2)), np.zeros(len(Q)), 'pelle', 'x'); p.angolo = 180; v = lambda az, el, ce, al: dict(az=az, el=el, centro=ce, alto=al)
    from viso_occhiata import creta, GIRO; import viso_occhi as OC; oc = OC.costruisci(m); M_ = {k: oc[0].W[k] * 0 for k in ()}
    creta([p] + oc, 'prove/viso_1.png', GIRO, tinte=OC.TINTE)
    import copy; q = copy.deepcopy(p); q.V = m['V'][u].copy()
    for S in 'SD':
        i = m['info'][S]; a = rad(i['chiude']) * i['w'][u]; E = i['E']; R = q.V - E; q.V[:, 1] = E[1] + R[:, 1] * np.cos(a) - R[:, 2] * np.sin(a); q.V[:, 2] = E[2] + R[:, 1] * np.sin(a) + R[:, 2] * np.cos(a)
    v = lambda az, el, ce, al: dict(az=az, el=el, centro=ce, alto=al); creta([q] + oc, 'prove/viso_2.png', [v(0, 0, (0, -.13, 1.725), .1), v(35, 0, (.03, -.13, 1.725), .06), v(-60, 0, (-.03, -.13, 1.725), .06), v(0, -20, (.03, -.13, 1.725), .06)], tinte=OC.TINTE)
