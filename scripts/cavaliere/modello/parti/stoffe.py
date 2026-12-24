# stoffe.py: mantello asimmetrico col ricamo scucito, gonnella a quattro teli, borchie. La stoffa cade davvero (stoffe_sim), poi si ritaglia (stoffe_panno) e si ricama (Tela).
import numpy as np, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import lamiera as L, misure as M, ferramenta as FE, tela, scheletro as SC, dipingi as D
import stoffe_forme as SF, stoffe_panno as SP
from lamiera import nz, liscio, campana, curva, rad
QUI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
rumore = lambda x, y, f, o=3, s=0: D.rumore(np.stack([np.ravel(x), np.ravel(y), np.zeros(np.size(x))], 1), f, o, s).reshape(np.shape(x))
def dosso(c, n, k, pavimento=.35):
    """colonne più fitte dove la stoffa piega: n colonne"""
    s = np.linspace(c.s[0], c.s[-1], 200); t = np.linspace(k[0], k[1], 40); S, T = np.meshgrid(s, t); P = c.punto(S.ravel(), T.ravel()).reshape(40, 200, 3); d2 = np.linalg.norm(np.diff(P, 2, axis=1), axis=2).mean(0) ** .5; d2 = np.r_[d2[0], d2, d2[-1]]; from scipy.ndimage import gaussian_filter1d; w = gaussian_filter1d(d2 / d2.mean() + pavimento, 5); a = np.r_[0, np.cumsum((w[1:] + w[:-1]) / 2)]; return np.interp(np.linspace(0, a[-1], n), a, s)
def orlo(base, lingue, strappi, s0, s1, n=60, seme=1):
    """orlo consumato: base(s) in metri di stoffa + lingue tonde [(centro, mezza larghezza, quanto scende)] + strappi [(s, profondità, apertura, pendenza)]. Ritorna punti (s,t) da s0 a s1"""
    s = np.linspace(s0, s1, n); r = rumore(s * 1., s * 0 + seme, 9 / (s1 - s0), 3, seme) - .5; r2 = rumore(s, s * 0 + seme + 3, 28 / (s1 - s0), 2, seme + 1) - .5; t = base(s) + .030 * r + .012 * r2
    for c, w, h in lingue: t = t + h * np.sqrt(np.clip(1 - ((s - c) / w) ** 2, 0, 1)) ** 1.3
    Q = np.stack([s, t], 1)
    for c, pr, ap, pe in sorted(strappi):
        k = (Q[:, 0] < c - ap / 2) | (Q[:, 0] > c + ap / 2) | (np.arange(len(Q)) == -1); a, b = Q[Q[:, 0] < c - ap / 2], Q[Q[:, 0] > c + ap / 2]; tb = float(np.interp(c, s, t)); u = np.linspace(0, 1, 6)[1:-1]; g = lambda v, l: [c + pe * v + l * ap / 2 * (1 - v) ** .7 * (1 + .25 * np.sin(9 * v + pr * 90)), tb - pr * v]; Q = np.concatenate([a, [g(0, -1)] + [g(v, -1) for v in u] + [[c + pe, tb - pr]] + [g(v, 1) for v in u[::-1]] + [g(0, 1)], b])
    return Q

# ------------------------------------------------------------ ossa a molla
OSSA = {}
def catena(nome, punti, fuori, padre='Hips'):
    """punti (n+1,3) Blender: l'ultimo è la fine. fuori: direzione z"""
    for i in range(len(punti) - 1): OSSA[f'{nome}_{i}'] = dict(padre=padre if i == 0 else f'{nome}_{i - 1}', p=[round(float(x), 5) for x in SC.b2g(punti[i])], y=[round(float(x), 5) for x in nz(SC.b2g(punti[i + 1] - punti[i]))], z=[round(float(x), 5) for x in SC.b2g(np.asarray(fuori, float))])
def pesi_catene(pz, s, z, nomi, cs, zz, radice='Hips', sfuma=.10, falda=False):
    """pesi: tra le due colonne vicine (cs in s) e lungo la catena (zz: quote dei perni, l'ultima è la fine)"""
    w = {radice: np.zeros(len(z))}; n = len(zz) - 1; za, zb = (zz[0] + .015, zz[0] - .095) if falda else (zz[0] + .012, zz[0] - sfuma); q = [1 - liscio(-z, -za, -zb)]
    for i in range(n): a = liscio(-z, -za, -zb) if i == 0 else liscio(-z, -(zz[i] + .45 * (zz[i - 1] - zz[i])), -(zz[i] - .45 * (zz[i] - zz[i + 1]))); q.append(a)
    liv = [q[0]] + [q[i + 1] * (1 - q[i + 2] if i + 1 < n else 1) for i in range(n)]; to = sum(liv); liv = [x / to for x in liv]; w[radice] = liv[0]
    if falda: a = liscio(z, 1.118, 1.098) * liscio(z, .985, 1.035); w['Falda'] = liv[0] * a; w[radice] = liv[0] * (1 - a)
    f = np.interp(s, cs, np.arange(len(cs))) if len(cs) > 1 else np.zeros(len(s))
    for k, nome in enumerate(nomi):
        h = np.clip(1 - np.abs(f - k), 0, 1); h = h * h * (3 - 2 * h)
        for i in range(n): w[f'{nome}_{i}'] = liv[i + 1] * h
    return pz.pesi(**w)

# ------------------------------------------------------------ pezzi
def mantello(m):
    P, R, s, t, ic, iv = (m[k] for k in ('P', 'R', 's', 't', 'ic', 'iv')); fu = (0, -.3, 1.2); o = []; TV = float(t[iv])
    # pannello alto. FO: la stoffa continua 10 cm sotto la cintura, così quando il busto si piega scorre fuori invece di stirarsi
    FO = TV + .098; ig = int(np.searchsorted(t, FO)) + 3; c = SP.Caduta(P[:ig], R[:ig], s, t[:ig], fu, (1.5, 1.6)); ed = lambda a, b, n, f: [(f(v), v) for v in np.linspace(a, b, n)]; sx = lambda v: 1 - .010 * (rumore(np.array([v]), np.array([.3]), 22, 3, 5)[0] - .5) * 2.; dx = lambda v: .004 + .010 * (rumore(np.array([v]), np.array([.7]), 20, 3, 6)[0] - .5); con = [(v, .002) for v in np.linspace(.004, .996, 12)] + [(sx(v), v) for v in np.linspace(.03, FO, 18)] + [(v, FO) for v in np.linspace(.97, .03, 10)] + [(dx(v), v) for v in np.linspace(FO, .03, 18)]; ri = np.linspace(.012, TV - .008, 16); ri = np.unique(np.r_[ri, np.linspace(TV - .10, TV - .02, 6), TV + .012, TV + .034, TV + .054, TV + .075])
    fasci = [(.10, .115, .034, .006, .10), (.205, .075, .030, .005, .05), (.315, .150, .032, .0062, .08), (.43, .065, .028, .0045, -.02), (.53, .105, .034, .0055, .03), (.645, .080, .028, .0048, -.03), (.745, .160, .032, .0062, -.10), (.86, .095, .030, .0055, -.08)]; ventagli = [(.115, .20, .040, .0060, -.14), (.115, .30, .045, .0085, .10), (.115, .11, .030, .0040, .55), (.955, .20, .036, .0055, .02), (.955, .15, .034, .0050, -.42), (.955, .10, .030, .0035, -.95)]
    def mossa(S, T):
        h = np.zeros(len(S)); colle = lambda q: np.where(np.abs(q) < 1, .5 + .5 * np.cos(np.pi * q), 0)
        for x, l, w, a, pe in fasci: l = min(l, .070) if .28 < x < .80 else l; v = (TV - T) / l; h += a * colle((S - x - pe * (TV - T)) / w / (1 + .9 * v.clip(0, 1))) * liscio(v, 1.35, .25) * 1.5 * liscio(TV - T, .012, .034)
        for x, l, w, a, pe in ventagli: v = T / l; h += a * colle((S - x - pe * T * 2.6) / w / (.55 + 1.3 * v.clip(0, 1))) * liscio(v, 1.25, .3) * 1.7 * liscio(T, .004, .03)
        d = c.normale(S, T) * h[:, None]; g = T > TV + .001
        if g.any(): q = c.punto(S[g], np.full(g.sum(), TV)); e = nz((q - [0, M.Y0, 0]) * [1, 1, 0]); v = (T[g] - TV)[:, None]; d[g] = q - e * (.002 + .30 * v + .25 * np.maximum(0, v - .05)) - [0, 0, 1] * v - c.punto(S[g], T[g])
        return d
    p = SP.panno(c, [con], dosso(c, 26, (0, TV)), ri, sp=.0042, nome='sto_manto_alto', sposta=mossa, passo=lambda w: .024, dentro_t=lambda a, b: (a < .10) | (a > .90) | (b < .05), righe_dentro=1); z = p.V[:, 2]; h = liscio(p.st[:, 1], TV + .046, TV + .092); p.pesi(Spine=1 - h, Hips=h); p.tv = TV; p.densita = 1.9; p.caduta = c; o.append(p)
    # code
    z0 = lambda q: float(np.interp(q, t, P[:, 5, 2])); T_ = lambda quota, sc: float(np.interp(-quota, -P[iv:, int(sc * (len(s) - 1)), 2], t[iv:]))
    def coda(cols, nome, base, lingue, strappi, buchi, n, righe, cs, nomi, zz, seme):
        ss = s[cols]; cc = SP.Caduta(P[iv - 3:, cols], R[iv - 3:, cols], ss, t[iv - 3:], (0, -.4, .8), (2.3, 1.8)); a, b = ss[0], ss[-1]; H = orlo(base, lingue, strappi, a + .002, b - .002, 34, seme); tL, tR = H[0, 1], H[-1, 1]; fr = lambda q, k: .006 * (rumore(np.array([q]), np.array([k + .5]), 16, 3, seme + k)[0] - .5)
        con = [(v, TV) for v in np.linspace(b, a, 9)] + [(a + .002 + max(0, fr(q, 1)), q) for q in np.linspace(TV, tL, 16)[1:-1]] + [tuple(x) for x in H] + [(b - .002 - max(0, fr(q, 2)), q) for q in np.linspace(tR, TV, 16)[1:-1]]
        anelli = [np.array(con)] + [np.array([(c0 + r_ * np.cos(h) * (1 + .3 * np.sin(3 * h + c0 * 30)) / .75, t0 + r_ * np.sin(h) * (1 + .22 * np.cos(2 * h + 1))) for h in np.linspace(0, 2 * np.pi, 9, endpoint=False)]) for c0, t0, r_ in buchi]; tb = max(H[:, 1])
        def mossa(S, T):
            """la stoffa consumata si arriccia: ogni lingua dell'orlo va un po' per conto suo"""
            k = liscio(T, tb - .20, tb); q = (rumore(S, T * .4, 7 / (b - a), 2, seme + 9) - .5) * 2; N = cc.normale(S, T); return N * (k * .020 * q)[:, None]
        p = SP.panno(cc, anelli, dosso(cc, n, (TV + .1, tb - .1)), np.linspace(TV + .012, tb, righe), sp=.0042, nome=nome, sposta=mossa, passo=lambda w: .015 if w[1] > tb - .22 else .030, righe_dentro=1, retro=1, dentro_t=lambda q, w: w > T_(.90, .5) if nome == 'sto_coda_lunga' else w > T_(.93, .8)); st = p.st
        ps = cc.punto(np.repeat(cs, len(zz)), np.array([T_(q, k) for k in cs for q in zz])).reshape(len(cs), len(zz), 3); med = lambda k, q: cc.punto(np.clip(k + np.linspace(-.09, .09, 9), a, b), np.full(9, T_(q, k))).mean(0)
        for k, no in zip(cs, nomi): catena(no, np.array([med(k, q) for q in zz]), (0, 1, 0))
        pesi_catene(p, st[:, 0], p.V[:, 2], nomi[::-1] if cs[0] > cs[-1] else nomi, np.array(cs), zz, falda=True); p.caduta = cc; p.hem = H; p.buchi = buchi; return p
    s0 = float(s[ic]); cd = np.arange(0, ic + 1); cs_ = np.arange(ic + 1, len(s)); tD, tS = T_(.40, .3), T_(.655, .8)
    # coda lunga (destra): più lunga verso l'esterno, cinque lingue, tre strappi. s cresce verso la sua sinistra
    o.append(coda(cd, 'sto_coda_lunga', lambda q: tD - .035 + .055 * liscio(q, .45, .08) - .10 * liscio(q, .50, s0), [(.10, .10, .040), (.31, .09, .040), (.55, .07, .026)], [(.215, .165, .034, .014), (.47, .080, .024, -.010)], [(.47, tD - .26, .0085)], 24, 19, [.10, .33, .56], ['Manto4', 'Manto3', 'Manto2'], [.985, .845, .69, .53, .37], 3))
    o.append(coda(cs_, 'sto_coda_corta', lambda q: tS - .015 - .045 * liscio(q, .80, 1.0), [(.725, .07, .026), (.90, .07, .034)], [(.815, .110, .034, .012)], [(.71, tS - .13, .011), (.89, tS - .20, .007)], 14, 14, [.72, .92], ['Manto1', 'Manto0'], [.985, .865, .745, .63], 8)); return o

def colletto():
    """il bordo alto rovesciato: festone di lana raccolto nelle due borchie, con pieghe a U"""
    g = SF.festone(); c = SP.Caduta(g['P'], g['R'], g['s'], g['t'], (0, -.3, 1.4), (.8, .9)); t = np.linspace(0, 1, 60); d = np.linalg.norm(np.diff(c.punto(np.full(60, .5), t), 2, axis=0), axis=1) ** .5; d = np.r_[d[0], d, d[-1]]; w = d / d.mean() + .4; a = np.r_[0, np.cumsum((w[1:] + w[:-1]) / 2)]; ri = np.interp(np.linspace(0, a[-1], 13), a, t); u = np.linspace(0, 1, 21); u = .5 - .5 * np.cos(np.pi * (.12 + .76 * u)); u = (u - u[0]) / (u[-1] - u[0]); T, S = np.meshgrid(ri, u, indexing='ij'); P = c.punto(S.ravel(), T.ravel()).reshape(13, 21, 3)
    for j0, v in ((0, 1), (20, -1)):                                          # raccolto a mazzo dietro la borchia
        m = P[:, j0].mean(0)
        for i in range(5): P[:, j0 + v * i] += (m + (P[:, j0 + v * i].mean(0) - P[:, j0].mean(0)) - P[:, j0 + v * i]) * [1, .3, 1] * (.62 * (1 - i / 5) ** 1.5)
    q = L.piastra(P[::-1], sp=.0038, orlo=0, interno=0, fuori=(0, -.3, 1.4), mat='lana', nome='sto_colletto'); q.foglio = 'B'; q.angolo = 75; q.osso('Spine'); q.densita = 1.2; return q
def borchia(c, n, r, nome):
    """fermaglio d'ottone: disco battuto col bordo a cordone e la punta del perno al centro"""
    q = L.tornio([(r * .98, -.0050), (r * 1.0, -.0008), (r * .97, .0012), (r * .89, .0018), (r * .82, .0008), (r * .62, .0014), (r * .40, .0030), (r * .30, .0052), (r * .17, .0066), (.0, .0070)], 18, (np.asarray(c, float), nz(n)), 'ottone', nome); q.osso('Spine'); q.angolo = 50; return q
def dentro_gamba(pts, e, fino=.026, r=.118):
    """di quanto rientrano i perni rispetto alla stoffa: le capsule del gioco sono grandi quanto la coscia nuda, il cosciale sporge 2 cm di più"""
    S = __import__('vedi').scheletro()['P']; o = []
    for p in pts:
        best = fino
        for l in ('Left', 'Right'):
            a, b = SC.g2b(S[l + 'UpLeg']), SC.g2b(S[l + 'Leg'])
            for f in np.linspace(0, fino, 14)[::-1]:
                q = p - e * f; u = b - a; k = np.clip((q - a) @ u / (u @ u), 0, 1)
                if np.linalg.norm(q - a - u * k) >= r: break
            best = min(best, f)
        o.append(best)
    return np.array(o)
def gonnella(G):
    o = []; zz = [.985, .775, .565]; ns = []
    for k, g in enumerate(G):
        c = SP.Caduta(g['P'], g['R'], g['s'], g['t'], (0, M.Y0, .8), (1.0, 1.5)); tb = SF.GL - .012; H = orlo(lambda q: tb - .010 + 0 * q, [(.2 + .11 * k % .5, .13, .012), (.72, .16, .016)], [[(.33, .055, .05, .02)], [(.62, .08, .05, -.02)], [(.25, .05, .05, .01), (.80, .07, .05, .02)], [(.55, .045, .045, .0)]][k], .0, 1., 26, 20 + k); con = [(v, .0) for v in np.linspace(1, 0, 8)] + [(.0, q) for q in np.linspace(.0, H[0, 1], 12)[1:-1]] + [tuple(x) for x in H] + [(1., q) for q in np.linspace(H[-1, 1], .0, 12)[1:-1]]
        def mossa(S, T, c=c, k=k): f = liscio(T, tb - .10, tb); return c.normale(S, T) * (f * .010 * (rumore(S, T * 0 + k, 6, 2, 30 + k) - .5) * 2)[:, None]
        p = SP.panno(c, [np.array(con)], dosso(c, 15, (.05, .44)), np.linspace(.03, tb, 9), sp=.0032, mat='lana_scura', nome=f'sto_gonna{k}', sposta=mossa, passo=lambda w: .020 if w[1] > tb - .06 else .045, dentro_t=lambda a, b: b > .20, righe_dentro=2); p.densita = .75; cs = [.2, .8]; T_ = lambda q: SF.GZ0 - q; nomi = [f'Gonna{2 * k}', f'Gonna{2 * k + 1}']
        for q, no in zip(cs, nomi): pts = np.array([c.punto(np.linspace(q - .18, q + .18, 9), np.full(9, min(T_(z), SF.GL))).mean(0) for z in zz]); e = nz((pts[0] - [0, M.Y0, 0]) * [1, 1, 0]); pts = pts - e * dentro_gamba(pts, e)[:, None]; catena(no, pts, e)
        pesi_catene(p, p.st[:, 0], p.V[:, 2], nomi, np.array(cs), zz, sfuma=.09); p.caduta = c; p.hem = H; o.append(p)
    return o

def costruisci(dettagli=True):
    OSSA.clear(); G = [SF.gonnella(k) for k in range(4)]; m = SF.mantello(); o = mantello(m); a = o[0]; o.append(colletto()); c = a.caduta
    for s, r, n in ((.115, .0210, 'sto_borchia_grande'), (.955, .0150, 'sto_borchia_piccola')): q = c.punto(np.array([s]), np.array([.010]))[0]; nn = nz(c.normale(np.array([s]), np.array([.03]))[0] * [1, 1, .4]); o.append(borchia(q + nn * .0135, nn, r, n))
    o += gonnella(G); json.dump(OSSA, open(os.path.join(QUI, 'ws', 'ossa_extra_stoffe.json'), 'w'), indent=1)
    if dettagli: import stoffe_ricamo as SR; SR.dipingi(o)
    return o
if __name__ == '__main__':
    import time, parti_io as IO; t0 = time.time(); pz = costruisci('grezzo' not in sys.argv); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('stoffe', pz); print('salvato', round(time.time() - t0, 1))
