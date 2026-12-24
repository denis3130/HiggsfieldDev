# stoffe_nuove.py: mantello corto (panno alto, coda corta, coda lunga), gonnella a quattro teli, borchie. Stoffa simulata (stoffe_forme2), ritagliata e cotta (stoffe_maglia), dipinta e ricamata (stoffe_pittura).
import numpy as np, os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import lamiera as L, misure as M, tela, scheletro as SC
import stoffe_forme2 as SF, stoffe_maglia as SM, stoffe_fisica as F
from lamiera import nz, liscio, campana, curva, rad
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); PRIV = os.path.join(CAV, 'copie/sarto')

# ------------------------------------------------------------ ossa a molla
OSSA = {}
ZL, ZC = [.985, .83, .64, .44], [.985, .86, .74, .62]
COL = dict(Manto4=(-.182, [.985, .86, .72, .56]), Manto3=(-.105, [.985, .83, .63, .43]), Manto2=(-.022, [.985, .82, .60, .37]), Manto1=(.050, ZC), Manto0=(.150, ZC))      # x della colonna, quote dei perni (l'ultima è la punta). Tre ossa lunghe e la punta di ogni colonna sull'orlo, che sale verso destra: nel gioco l'urto con le gambe si fa solo alle punte, e così il polpaccio non passa più attraverso il fondo della coda (gamba che si vede davanti al panno, camminata -45%, corsa -75%: prova_ossa12.py)
DENTRO, RSTINCO = .034, .082                                                       # quanto stanno dentro la stoffa i perni; raggio dello stinco da cui restano fuori a riposo (nel gioco la capsula è .085)
ANG = {}                                                                                                                      # angolo di ogni colonna alle sue quote
def catena(nome, punti, fuori, padre='Hips'):
    """punti (n+1,3) Blender: l'ultimo è la fine. fuori: direzione z"""
    for i in range(len(punti) - 1): OSSA[f'{nome}_{i}'] = dict(padre=padre if i == 0 else f'{nome}_{i - 1}', p=[round(float(x), 5) for x in SC.b2g(punti[i])], y=[round(float(x), 5) for x in nz(SC.b2g(punti[i + 1] - punti[i]))], z=[round(float(x), 5) for x in SC.b2g(np.asarray(fuori, float))])
def livelli(z, zz):
    """quota della radice e di ogni osso della catena alla quota z"""
    n = len(zz) - 1; q = [np.ones_like(z)]
    for i in range(n): q.append(liscio(-z, -(zz[0] + .015), -(zz[0] - .085)) if i == 0 else liscio(-z, -(zz[i] + .45 * (zz[i - 1] - zz[i])), -(zz[i] - .45 * (zz[i] - zz[i + 1]))))
    liv = [q[i] * (1 - q[i + 1]) for i in range(n)] + [q[n]]; to = sum(liv); return [x / to for x in liv]
def pesi_coda(p):
    """in alto col cinturone (Spine), poi con le falde, poi le catene: tra due colonne per angolo, così le due code non si aprono dove si coprono"""
    th, r = F.polare(p.V); z = p.V[:, 2]; no = sorted(COL, key=lambda k: ANG[k][0]); an = np.stack([np.interp(-z, -np.array(COL[k][1]), ANG[k]) for k in no], 1); f = np.zeros(len(z)); w = {}; rad_ = np.zeros(len(z))
    for k in range(len(no) - 1): f = np.where(th >= an[:, k], k + np.clip((th - an[:, k]) / (an[:, k + 1] - an[:, k]), 0, 1), f)
    for k, n in enumerate(no):
        h = np.clip(1 - np.abs(f - k), 0, 1); h = h * h * (3 - 2 * h); lv = livelli(z, COL[n][1]); rad_ += h * lv[0]
        for i in range(len(lv) - 1): w[f'{n}_{i}'] = h * lv[i + 1]
    sp = liscio(z, 1.070, 1.100); fa = (1 - sp) * liscio(z, .990, 1.045); w['Spine'] = rad_ * sp; w['Falda'] = rad_ * fa; w['Hips'] = rad_ * (1 - sp - fa); return p.pesi(**{k: v for k, v in w.items() if v.max() > 1e-4})
def catene_mantello(teli):
    """i perni stanno tre centimetri dentro la stoffa, dove passa davvero, ma fuori dalle capsule del gioco"""
    S = __import__('vedi').scheletro()['P']; V = np.concatenate([t.P[2:-2].reshape(-1, 3) for t in teli])
    for n, (x, zz) in COL.items():
        pts = []
        xx = np.broadcast_to(np.asarray(x, float), (len(zz),)); x = float(xx[0])
        for z, x_ in zip(zz, xx): k = (np.abs(V[:, 0] - x_) < .03) & (np.abs(V[:, 2] - z) < .02); pts.append((x_, np.percentile(V[k, 1], 15) if k.any() else pts[-1][1], z))
        P = np.array(pts); q = P - [0, M.Y0, 0]; ANG[n] = np.degrees(np.arctan2(q[:, 0], -q[:, 1])) % 360; e = np.array([0, 1., 0]) if abs(x) < .13 else nz(np.array([P[0, 0], P[0, 1] - M.Y0, 0])); P = P - e * dentro_gamba(P, e, DENTRO, S)[:, None]; catena(n, P, e)
def con_la_coscia(p, lato, forte=.95, su=.96, giu=.86, dietro=(100, 140)):
    """davanti e di fianco la gonnella segue la coscia (è appoggiata lì): se restasse appesa al bacino, a ogni passo il cosciale la bucherebbe"""
    sg = 1 if lato == 'Left' else -1; th = F.polare(p.V)[0]; a = th if sg > 0 else 360 - th; m = forte * liscio(p.V[:, 0] * sg, .020, .075) * liscio(-a, -dietro[1], -dietro[0]) * liscio(-p.V[:, 2], -su, -giu); w = {n: q * (1 - m) for n, q in p.W.items()}; w[lato + 'UpLeg'] = m; return p.pesi(**{n: q for n, q in w.items() if q.max() > 1e-4})
def dentro_gamba(pts, e, fino, S, r=.112):
    o = []
    for p in pts:
        best = fino
        for l in ('Left', 'Right'):
            for a_, b_, rr in ((l + 'UpLeg', l + 'Leg', r), (l + 'Leg', l + 'Foot', RSTINCO)):
                a, b = SC.g2b(S[a_]), SC.g2b(S[b_])
                for f in np.linspace(-.03, fino, 26)[::-1]:
                    q = p - e * f; u = b - a; k = np.clip((q - a) @ u / (u @ u), 0, 1)
                    if np.linalg.norm(q - a - u * k) >= rr: break
                best = min(best, f)
        o.append(best)
    return np.array(o)

# ------------------------------------------------------------ pezzi
_c = lambda x, y: curva(np.asarray(x, float), np.asarray(y, float))
def pieghine(W, F_, n, seme, t0, verso, corto=.045, lungo=.125, perni=()):
    """le tante pieghe piccole che fa la stoffa stretta dal cinturone (a t0; verso +1 = scendono, -1 = salgono), ognuna lunga a modo suo; perni: (s, t, forza) dove una borchia raccoglie la stoffa a ventaglio. Solo nella mappa delle normali"""
    g = np.random.default_rng(seme); x = np.r_[0, np.cumsum(g.uniform(.62, 1.45, n))]; x = x / x[-1]; am = g.uniform(.55, 1.15, n + 1); lu = g.uniform(corto, lungo, n + 1); fa = np.linspace(0, 1, 9); on = g.normal(0, .35, 9)
    def f(s, t):
        s, t = np.asarray(s, float), np.asarray(t, float); d = (t - t0) * verso; k = np.interp(s, x, np.arange(n + 1)); fr = k + np.interp(d / .15, fa, on) * np.clip(d / .05, 0, 1) * .8; A = 2 * W(t) / n / np.pi * np.sqrt(np.clip(F_(np.full_like(t, t0)) - 1, 0, 2)); e = np.clip(1 - np.clip(d, 0, None) / np.interp(s, x, lu), 0, 1) ** 1.3 * np.interp(s, x, am); h = A * e * (np.sqrt(np.cos(np.pi * fr) ** 2 + .03) - .66)
        for sp, tp, fo in perni: u, v = W(t) * (s - sp), t - tp; r = np.hypot(u, v); a = np.arctan2(u, v); h = h + fo * .0030 * (r / .018) * np.exp(1 - r / .018 - 0 * r) * (np.sqrt(np.cos(6.5 * a + 1.2 * np.sin(2 * a + sp * 9)) ** 2 + .04) - .66) * (r > .002)
        return h
    return f
def anello(z, su_t, giu, linee_giu, seme, sx=.004, dx=.996):
    """contorno: alto (da destra a sinistra), fianco sinistro (s=1) in giù, orlo da sinistra a destra, fianco destro in su. giu: punti (u,v) dell'orlo da s=0 a s=1"""
    tR, tL = -giu[0, 1], -giu[-1, 1]; s = np.linspace(sx, dx, 26); T = np.full(26, su_t) if np.ndim(su_t) == 0 else su_t(s); al = z.carta(s, T); fl = SM.fianco(z, dx, T[-1], tL, seme)[1:-1]; fr = SM.fianco(z, sx, tR, T[0], seme + 1)[1:-1]; A = np.concatenate([al, fl, giu[::-1], fr]); duri = np.r_[[True] + [False] * 24 + [True], np.zeros(len(fl), bool), np.ones(len(giu), bool), np.zeros(len(fr), bool)]; return A, duri
def posto_ricamo(a, x=-.027, zc=1.299, alto=.222):
    """dove mettere la finestra sul cartamodello: centrata sulla schiena a quota zc"""
    s, t = np.meshgrid(np.linspace(.05, .95, 181), np.linspace(.02, SF.TV, 120)); P = a.punto(s.ravel(), t.ravel()); i = np.argmin((P[:, 0] - x) ** 2 + (P[:, 2] - zc) ** 2); u = a.carta(s.ravel()[i], t.ravel()[i]); return np.array([u[0], u[1] - alto / 2])
def risvolto(a, nu=31, nf=13):
    """l'orlo di sopra rimboccato: un rotolo molle di lana che pende tra le due borchie e ci entra stretto"""
    from scipy.ndimage import gaussian_filter1d as gf
    u = np.linspace(0, 1, 241); C = a.punto(.115 + (.940 - .115) * u, np.full(241, .012)); q = np.sin(np.pi * u); C = np.stack([gf(C[:, k], 9, mode='nearest') for k in range(3)], 1); C[:, 2] -= .010 * q + .004 * np.sin(2 * np.pi * u); n = nz(C - [0, M.Y0, 0]); n[:, 2] = .16; n = nz(n); t = nz(np.gradient(C, axis=0)); up = nz(np.cross(n, t)); up = np.where(up[:, 2:] < 0, -up, up)
    A = .0080 + .0125 * q ** .75 * (1 + .14 * np.sin(5.3 * u + .6)); B = .0068 + .0050 * q ** .8 * (1 + .16 * np.sin(7.1 * u + 2.)); fi = np.arange(nf + 1) / nf; an = 2 * np.pi * fi; iu = np.round(np.linspace(0, 240, nu)).astype(int); P = np.zeros((nu, nf + 1, 3)); per = np.zeros(nu)
    for j, i in enumerate(iu): r = 1 + .09 * np.sin(2 * an + 5 * u[i] + .7) + .06 * np.sin(3 * an - 8 * u[i] + 2.); y, x = np.cos(an + np.pi) * r, np.sin(an + np.pi) * r; P[j] = C[i] + up[i] * (A[i] * y)[:, None] + n[i] * (B[i] * np.where(x > 0, x, .35 * x) + .55 * B[i] + .001)[:, None]; per[j] = np.linalg.norm(np.diff(P[j], axis=0), axis=1).sum()
    V = P[:, :nf].reshape(-1, 3); X = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C[iu] + n[iu] * .012, axis=0), axis=1))]; F_, UV = [], []
    for j in range(nu - 1):
        for k in range(nf): k2 = (k + 1) % nf; F_.append((j * nf + k, (j + 1) * nf + k, (j + 1) * nf + k2, j * nf + k2)); UV += [(X[j], fi[k] * per[j]), (X[j + 1], fi[k] * per[j + 1]), (X[j + 1], fi[k + 1] * per[j + 1]), (X[j], fi[k + 1] * per[j])]
    p = L.Pezzo(V, F_, UV, np.zeros(len(F_)), 'lana', 'sto_risvolto'); f0 = F_[nf * (nu // 2) + nf // 2]; nn = np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]])
    if nn @ (V[list(f0)].mean(0) - C[iu[nu // 2]]) < 0: UV = np.asarray(UV).reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2); p = L.Pezzo(V, [f[::-1] for f in F_], UV, np.zeros(len(F_)), 'lana', 'sto_risvolto')
    p.isola = np.zeros(len(F_), int); p.foglio = 'B'; p.vera = 1.45; p.densita = p.vera / SM.DENS(p.nome); p.densita_interno = .34; p.angolo = 180; p.giro_ = dict(x=X, u=u[iu], per=per); p.osso('Spine'); return p
def pesi_vicini(p, code, da, a, lato):
    """la gonnella sotto l'orlo di una coda prende gli stessi pesi della coda: se seguisse la coscia le uscirebbe davanti a ogni passo (chiazze scure sul mantello)"""
    from scipy.spatial import cKDTree
    nomi = sorted({n for q in code for n in q.W}); V = np.concatenate([q.V for q in code]); W = np.concatenate([np.stack([q.W.get(n, np.zeros(len(q.V))) for n in nomi], 1) for q in code]); d, i = cKDTree(V).query(p.V, k=6); k = 1 / (d + .003); k /= k.sum(1, keepdims=True); Wn = (W[i] * k[..., None]).sum(1); th = F.polare(p.V)[0]; m = liscio(th if lato > 0 else 360 - th, da, a); w = {n: q * (1 - m) for n, q in p.W.items()}
    for j, n in enumerate(nomi): w[n] = w.get(n, 0) + m * Wn[:, j]
    return p.pesi(**{n: q for n, q in w.items() if q.max() > 1e-4})
def calma(g, W, zone, largo=.024, da=.055, a=.150):
    """la stoffa non si piega dappertutto uguale: nelle zone date (centro s, mezza larghezza, quanto resta) le pieghe fini si spianano e restano quelle larghe. Senza, da lontano le pieghe fanno una riga accanto all'altra. Vicino alla cintura non cambia niente"""
    from scipy.ndimage import gaussian_filter1d as gf
    P, s, t = g['P'], np.asarray(g['s'], float), np.asarray(g['t'], float); ds = s[1] - s[0]; Q = np.stack([np.stack([gf(P[i, :, k], largo / float(W(t[i])) / ds, mode='nearest') for i in range(len(t))]) for k in range(3)], -1); m = np.ones((len(t), len(s)))
    for c, w, r in zone: m = np.minimum(m, 1 - (1 - r) * np.exp(-np.abs((s - c - .05 * np.sin(5 * t + 9 * c)[:, None]) / w) ** 2.6))
    m = 1 - (1 - m) * liscio(t, da, a)[:, None]; bo = liscio(np.minimum(s, 1 - s), .0, .05); m = 1 - (1 - m) * bo; return dict(g, P=Q + (P - Q) * m[..., None])
def costruisci(dettagli=True):
    OSSA.clear(); o = []; t0 = time.time(); Z = {}
    # panno alto
    a = SM.Telo(SF.alto(), SF.WA, (1.0, 1.0)); tb = SF.TV + .013; giu = a.carta(np.linspace(.004, .996, 26), np.full(26, tb)); A, d = anello(a, .0015, giu, [], 3); d[:] = False; a.pieghine = pieghine(SF.WA, SF.FA, 27, 5, SF.TV - .016, -1, .05, .135, ((.115, .006, 1.), (.940, .006, .7))); p = SM.pezzo(a, A, d, 'sto_manto_alto', fronte=1900, retro=420, densita=1.55, dove_retro=lambda s, t: (s < .11) | (s > .90) | (t < .05)); p.osso('Spine'); SM.libera(p, SF.campi()['corpo'], .0036); Z['sto_manto_alto'] = (a, [], None, A); Z['ricamo'] = posto_ricamo(a); o.append(p); ri = risvolto(a)
    # coda corta (sua sinistra), sotto; coda lunga (sua destra), sopra. Lo strappo lungo ha i lembi accavallati (scosta negativo): se resta aperto, camminando ci passa la luce dello schiniere e da lontano è una riga chiara
    c = SM.Telo(calma(SF.corta(), SF.WC, ((.36, .15, .30),)), SF.WC, (1.1, 1.1)); hb = _c([0, .15, .35, .60, .80, 1.], [.520, .528, .512, .500, .506, .478]); H, li = SM.orlo(c, hb, [dict(s=.63, lungo=.120, largo=.007, pende=.008, apre=.006, scosta=.0025, scarto=(.010, -.004))], 21, onda=.010); c.mossa = SM.mossa_strappi(c, li); c.pieghine = pieghine(SF.WC, SF.FC, 17, 6, .014, 1, .04, .11); A, d = anello(c, .0, H, li, 23); p = SM.pezzo(c, A, d, 'sto_coda_corta', fronte=1050, retro=430, densita=1.0); SM.fili(p, c, H, 34, 24); Z[p.nome] = (c, li, H, A); o.append(p)
    l = SM.Telo(calma(SF.lunga(), SF.WL, ((.20, .13, .25), (.665, .11, .30))), SF.WL, (1.1, 1.1)); hb = _c([0, .10, .22, .38, .55, .78, 1.], [.590, .612, .664, .742, .772, .738, .684]); H, li = SM.orlo(l, hb, [dict(s=.685, lungo=.250, largo=.002, pende=-.006, apre=.0032, scosta=-.0070, scarto=(.006, -.012))], 31, onda=.012); l.mossa = SM.mossa_strappi(l, li); l.pieghine = pieghine(SF.WL, SF.FC, 26, 7, .014, 1, .04, .12); A, d = anello(l, .0, H, li, 33); p = SM.pezzo(l, A, d, 'sto_coda_lunga', fronte=2000, retro=780, densita=1.0); SM.fili(p, l, H, 58, 34); Z[p.nome] = (l, li, H, A); o.append(p)
    catene_mantello([c, l]); [pesi_coda(p) for p in o[1:]]; cp = np.where((SF.ZZ > .955)[:, None], SF.campi()['corpo'], 0); print('entravano nel corpo di (mm)', [round(SM.libera(p, cp, a_) * 1000, 1) for p, a_ in ((o[1], .0042), (o[2], .0052))])
    print('schiacciate sotto la cintura di (mm)', [round(SM.stringi(p, cp, f_, t_) * 1000, 1) for p, f_, t_ in ((o[0], .0036, .0050), (o[1], .0046, .0064), (o[2], .0052, .0072))])
    o.append(ri)
    # borchie
    for b, r, n in ((SF.B1, .0210, 'sto_borchia_grande'), (SF.B2, .0150, 'sto_borchia_piccola')):
        s0 = .115 if n.endswith('grande') else .940; q = a.punto(np.array([s0]), np.array([.006]))[0]; an = np.radians(b['th']); nn = nz(np.array([np.sin(an), -np.cos(an), .18])); o.append(borchia(q + nn * .0085, nn, r, n))
    go = gonnella(Z); pesi_vicini(go[1], [o[1]], 104, 122, 1); pesi_vicini(go[2], [o[2]], 98, 114, -1); o += go; os.makedirs(PRIV, exist_ok=True); print('maglie', round(time.time() - t0, 1), 's', flush=True)
    if dettagli: import stoffe_pittura as SP; SP.dipingi(o, Z)
    return o, Z
def borchia(c, n, r, nome):
    """fermaglio d'ottone: disco battuto col bordo a cordone e la punta del perno al centro"""
    q = L.tornio([(r * .98, -.0050), (r * 1.0, -.0008), (r * .97, .0012), (r * .89, .0018), (r * .82, .0008), (r * .62, .0014), (r * .40, .0030), (r * .30, .0052), (r * .17, .0066), (.0, .0070)], 18, (np.asarray(c, float), nz(n)), 'ottone', nome); q.osso('Spine'); q.angolo = 50; return q
FORTE = float(os.environ.get('FORTE', .95))                                                                                   # quanto i teli dei fianchi seguono la coscia
def gonnella(Z):
    o = []; zz = [.985, .775, .565]; S = __import__('vedi').scheletro()['P']; strappi = [[dict(s=.40, lungo=.050, largo=.011, pende=.004, apre=.004, scosta=.002, scarto=(.006, 0))], [dict(s=.62, lungo=.085, largo=.012, pende=-.005, apre=.005, scosta=.003, scarto=(0, .008))], [dict(s=.34, lungo=.060, largo=.012, pende=.004, apre=.004, scosta=.002)], [dict(s=.58, lungo=.040, largo=.010, pende=-.004, apre=.004, scosta=.002)]]
    for k in range(4):
        g = SF.gonnella(k); W = SF.WG(k); c = SM.Telo(g, W, (1.2, 1.2)); hb = _c([0, .3, .7, 1.], [[.330, .400, .412, .352], [.408, .416, .402, .336], [.330, .396, .412, .404], [.344, .404, .396, .322]][k]); H, li = SM.orlo(c, hb, strappi[k], 60 + k, denti=(.006, .020, .0022), onda=.005); c.mossa = SM.mossa_strappi(c, li); A, d = anello(c, .0, H, li, 70 + 2 * k); p = SM.pezzo(c, A, d, f'sto_gonna{k}', mat='lana_scura', fronte=340 if k in (0, 3) else 560, retro=150 if k in (0, 3) else 230, densita=.72, dove_retro=lambda s, t: t > .05, sp=.0030, passo=.0085); SM.fili(p, c, H, 16, 80 + k); cs = [.8, .2]; nomi = [f'Gonna{2 * k}', f'Gonna{2 * k + 1}']; w = {}; f = np.clip((p.st[:, 0] - cs[0]) / (cs[1] - cs[0]), 0, 1); z = p.V[:, 2]; ra = np.zeros(len(z)); f = .5 + .35 * (f - .5) if k in (0, 3) else f
        for i, (q, no) in enumerate(zip(cs, nomi)):
            pts = np.array([c.punto(np.linspace(q - .18, q + .18, 9), np.full(9, min(SF.GZ0 - v, SF.GL - .01))).mean(0) for v in zz]); e = nz((pts[0] - [0, M.Y0, 0]) * [1, 1, 0]); pts = pts - e * dentro_gamba(pts, e, .022, S)[:, None]; catena(no, pts, e); h = 1 - f if i == 0 else f; h = h * h * (3 - 2 * h); lv = livelli(z, zz); ra += h * lv[0]
            for j in range(2): w[f'{no}_{j}'] = h * lv[j + 1]
        if k in (1, 2):                                                          # il bordo che sta sotto le code si muove con loro
            th = F.polare(p.V)[0]; m = liscio(th, 124, 140) if k == 1 else liscio(-th, -248, -234); no = 'Manto0' if k == 1 else 'Manto4'; lv = livelli(z, COL[no][1]); w = {n: q * (1 - m) for n, q in w.items()}; ra = ra * (1 - m) + m * lv[0]
            for j in range(len(lv) - 1): w[f'{no}_{j}'] = m * lv[j + 1]
        w['Hips'] = ra; p.pesi(**{n: q for n, q in w.items() if q.max() > 1e-4}); (con_la_coscia(p, 'Left' if k < 2 else 'Right', FORTE) if k in (1, 2) else None); p.ombra = False; Z[p.nome] = (c, li, H, A); o.append(p)      # segue la coscia: senza ombra=False il montaggio la crede ferma e stampa il suo buio sui cosciali
    return o
def salva(o, via=None):
    """bozza privata: nella cartella del sarto, non in ws/parti"""
    import pickle; via = via or PRIV; f = os.path.join(via, 'stoffe_bozza.pkl'); pickle.dump(o, open(f, 'wb'), protocol=5); json.dump(OSSA, open(os.path.join(via, 'ossa_bozza.json'), 'w'), indent=1); print('bozza', round(os.path.getsize(f) / 1e6), 'MB')
if __name__ == '__main__':
    t0 = time.time(); o, Z = costruisci('grezzo' not in sys.argv); print({p.nome: p.tri() for p in o}, sum(p.tri() for p in o if getattr(p, 'foglio', 'A') == 'B'), 'triangoli B', round(time.time() - t0, 1), 's'); salva(o)
