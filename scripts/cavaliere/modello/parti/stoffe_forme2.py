# stoffe_forme2.py: cartamodelli e caduta. Mantello in tre teli (panno alto dalle borchie alla cintura, coda corta a sinistra, coda lunga a destra) e gonnella a quattro teli, tutti simulati da stoffe_fisica.
# s = 0 il bordo dalla parte della sua destra, s = 1 quello dalla parte della sua sinistra; t = metri di stoffa dall'alto. Due larghezze: quella vera del panno (carta, usata per la trama) e quella «simulata»,
# più stretta vicino alla cintura e alle borchie, dove il resto della stoffa sta nelle pieghine fitte (FITTE) che si cuociono nella mappa delle normali.
import numpy as np, os, sys, hashlib, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import misure as M, lamiera as L, stoffe_fisica as F
from lamiera import curva, liscio, nz, rad, campana
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); MEMO = os.environ.get('MEMO_STOFFE') or os.path.join(CAV, 'copie/sarto/memo'); os.makedirs(MEMO, exist_ok=True)      # simulazioni già fatte: se la cartella sparisce si rifanno da sole
def memo(nome, arg, f):
    k = hashlib.md5(b''.join(np.ascontiguousarray(np.asarray(a, float)).tobytes() for a in arg) + open(F.__file__, 'rb').read()).hexdigest(); p = os.path.join(MEMO, nome + '.npz')
    if os.path.exists(p):
        z = np.load(p)
        if str(z['k']) == k: return z['P']
    t = time.time(); P = f(); np.savez(p, P=P, k=k); print(f'  {nome}: simulata in {time.time() - t:.1f} s', flush=True); return P
TH = np.arange(F.NT) * 360 / F.NT; ZZ = F.ZA + np.arange(F.NZ) * F.DZ; ZV = 1.122                                       # ZV: mezzeria del cinturone
def giro(g, sg): return gaussian_filter(np.concatenate([g[:, -20:], g, g[:, :20]], 1), sg)[:, 20:-20]
_CAMPI = {}
def campi():
    """raggi da toccare: corpo (corazza e falde), gambe"""
    if _CAMPI: return _CAMPI
    f = os.path.join(MEMO, 'campi.npz')
    fonti = [os.path.join(CAV, 'ws/parti', n + '.pkl') for n in ('busto', 'gambe')]
    if os.path.exists(f) and not os.environ.get('CAMPI') and all(os.path.getmtime(f) >= os.path.getmtime(q) for q in fonti if os.path.exists(q)): z = np.load(f); _CAMPI.update({k: z[k] for k in z.files}); return _CAMPI
    import parti_io as IO
    bu = [p for p in IO.leggi('busto') if not any(k in p.nome for k in ('scarsella', 'cing_falda', 'bretella', 'scaglia', 'farsetto'))] + [p for p in IO.leggi('busto') if p.nome == 'bus_farsetto_vita']; r = F.raggi_da(bu); Th, Z = np.meshgrid(np.radians(TH), ZZ); base = np.where(Z > 1.135, M.busto(Th, np.clip(Z, 1.10, 1.51)), M.falda(Th, np.clip(Z, .955, 1.15))); r = np.where(np.isfinite(r), np.clip(r, base - .004, base + .012), base); r = np.where((Z > .955) & (Z < 1.53), r, 0.); q = r.copy(); q[ZZ < .96] = q[np.argmin(abs(ZZ - .965))]; g = giro(q, (.8, .8)); r = np.where(Z > .955, np.maximum(g, q - .0012), 0)
    ga = F.raggi_da([p for p in IO.leggi('gambe') if not p.nome.startswith('gam_brache')]); ga = np.nan_to_num(ga); ga = np.where(Z < .97, ga, 0); ga = np.maximum(giro(ga, (1.5, .8)), ga - .002); _CAMPI.update(corpo=r, gambe=ga); np.savez(f, **_CAMPI); return _CAMPI

# ------------------------------------------------------------ attrezzi comuni
def telo(nome, th_ds, z0, W_sim, t, nu, r0, pieghe, Rmin, Rmax=None, fissi=None, guida=.012, pien=None, ancore=None, colonna=False, seme=1, extra=(), **par):
    """simula un telo. th_ds(t) -> (th a s=0, th a s=1); z0(s,t) quota di partenza; W_sim(t) larghezza simulata; pieghe(s,t) sporgenza iniziale; fissi(S,T) -> (maschera, posizioni) delle parti cucite;
    ancore: [(punto, s, t)] punti cuciti da cui la stoffa non si allontana piu della sua lunghezza; colonna: ogni colonna appesa alla sua testa"""
    s = np.linspace(0, 1, nu); S, T = np.meshgrid(s, t); a, b = th_ds(T); pi = np.ones_like(S) if pien is None else pien(S, T); c = np.concatenate([np.zeros((len(t), 1)), np.cumsum((1 / pi[:, 1:] + 1 / pi[:, :-1]) / 2, 1)], 1); c /= c[:, -1:]; Th = a + (b - a) * c; Z = z0(S, T)
    base = F.leggi_tutti(Rmin, F.cartesiano(Th, .2, Z).reshape(-1, 3)).reshape(S.shape); R = np.maximum(base, r0(S, T)) + pieghe(S, T); P = F.cartesiano(Th, R, Z); W = np.ones_like(S)
    if fissi is not None: m, Pf = fissi(S, T, Th, base); W[m] = 0; P[m] = Pf[m]
    g = np.random.default_rng(seme); P[W > 0] += g.normal(0, .0003, P[W > 0].shape); w = W_sim(t); Lu = np.repeat((w / (nu - 1))[:, None], nu - 1, 1); Lv = np.repeat(np.diff(t)[:, None], nu, 1); gu = guida(S, T) if callable(guida) else np.full(S.shape, guida); Rmax = np.full_like(Rmin, 9.) if Rmax is None else Rmax
    U = w[:, None] * (S - .5); an = ancore or []; An = np.array([x[0] for x in an], float).reshape(-1, 3); Da = np.array([np.hypot(U - np.interp(x[2], t, w) * (x[1] - .5), T - x[2]) * 1.004 + .002 for x in an]).reshape(-1, *S.shape); jf = int((W[:, nu // 2] == 0).sum()) if colonna else 0; Dc = np.maximum(T - t[0], 0) * 1.002 if colonna else np.zeros_like(S)
    P = memo(nome, [P, W, Lu, Lv, Rmin, Rmax, gu, An, Da, Dc, *[np.atleast_1d(np.asarray(v, float)) for k, v in sorted(par.items())], *extra], lambda: F.a_livelli(P, W, Lu, Lv, Rmin, Rmax, gu, An, Da, Dc, **par))
    return dict(P=P, s=s, t=t, W=W, Lu=Lu, Th=Th)
def fasi(larg, seme=0):
    """larghezze delle pieghe (relative) -> funzione s -> fase in giri; ogni piega ha la sua"""
    l = np.r_[0, np.cumsum(larg)]; l = l / l[-1]; return curva(l, np.arange(len(l)))
def raccogli(P, sp, th, Rmin):
    """campo dei raggi con sopra la stoffa P (per lo strato dopo)"""
    nv, nu = P.shape[:2]; r = F.raggi_punti(P.reshape(-1, 3), F.griglia_tri(nv, nu)); r = np.nan_to_num(r) + sp; r[np.nan_to_num(r) <= sp] = 0; return np.maximum(Rmin, r)

# ------------------------------------------------------------ gonnella: quattro teli corti sotto le falde
GZ0, GL = 1.020, .470; TELI = [(2, 31), (72, 131), (241, 288), (329, 358)]                                    # due lingue davanti tra le gambe e un telo per fianco: le cosce escono dagli spacchi coi cosciali in vista; dietro niente, sotto le code spuntava attraverso il mantello
def WG(k):
    a0, a1 = TELI[k]; r_ = lambda z: M.falda(np.radians(np.linspace(a0, a1, 40)), z).mean(); return lambda t_: rad(a1 - a0) * (r_(GZ0) - .020) * np.interp(t_, [0, .06, .20, GL], [1.03, 1.06, 1.12, 1.17] if k in (0, 3) else [1.05, 1.12, 1.24, 1.34])
def gonnella(k):
    C = campi(); a0, a1 = TELI[k]; t = np.linspace(0, GL, 81); Th, Z = np.meshgrid(np.radians(TH), ZZ); fal = M.falda(Th, np.clip(Z, .955, 1.15)); Rmax = np.where(Z > .957, fal - .0085 - .003 * liscio(Z, .985, 1.02), 9.); Rmin = np.where(Z < .95, C['gambe'] + .009, fal - .040); Rmin = np.where(Z > .95, fal - .040, Rmin); arco = rad(a1 - a0); r_ = lambda z: M.falda(np.radians(np.linspace(a0, a1, 40)), z).mean()
    W = WG(k); larg = [[1.15, .8], [1.25, .8, 1.05], [1.0, 1.35], [.85, 1.1]][k]; f1 = fasi(larg); f2 = fasi([1, .7, 1.2, .8, 1.1, .9, 1.3, .7, 1., .85, 1.1]); dietro = k in (1, 2); fl = .018 if dietro else .030
    pie = lambda S, T: .004 + (.0035 * (1 + np.cos(2 * np.pi * f2(S)))) * liscio(T, .0, .05) * (1 - .8 * liscio(T, .08, .22)) + (.0045 + .0055 * liscio(T, .1, GL)) * (.62 if k in (0, 3) else 1.) * (1 + np.cos(2 * np.pi * (f1(S) + .10 * np.sin(6 * T + k)))) * liscio(T, .03, .16)
    # th cala con s, come nel mantello: s = 0 è l'angolo maggiore
    return telo(f'gonna{k}', lambda T: (a1 + 1.5 * T / GL, a0 - 1.5 * T / GL), lambda S, T: GZ0 - T, W, t, 73, lambda S, T: 0 * S + r_(GZ0) - .020 + fl * liscio(T, .05, GL) * 0 + .0 * T, pie, Rmin, Rmax, lambda S, T, Th, b: (T < .012, F.cartesiano(Th, M.falda(np.radians(Th), GZ0) - .018 + .002 * np.cos(2 * np.pi * f2(S)), GZ0 - T)), guida=.010, piatto=.55, ro_u=.013, colonna=True, seme=k + 3)

# ------------------------------------------------------------ mantello
B1, B2 = dict(th=218.5, z=1.476), dict(th=160.5, z=1.476)                                                       # borchia grande (sua destra), borchia piccola (scapola sinistra)
TV = .394                                                                                                       # metri di stoffa dalle borchie alla mezzeria della cintura
LV = .014                                                                                                       # quanto continua oltre la mezzeria (nascosto dal cinturone)
_zt = lambda T: 1.476 - (1.476 - ZV) * np.clip(T / TV, 0, 1) - np.maximum(T - TV, 0)
AR = curva([1.10, ZV, 1.20, 1.30, 1.36, 1.41, 1.45, 1.480], [250.5, 250.5, 250.0, 247.5, 243.5, 237.0, 229.5, 224.0]); AL = curva([1.10, ZV, 1.20, 1.30, 1.38, 1.44, 1.480], [129., 129.5, 132.5, 141.0, 149.5, 155.0, 157.5])
FA = lambda t: 1 + .55 * np.exp(-((np.asarray(t) - TV) / .050) ** 2) + .25 * np.exp(-(np.asarray(t) / .045) ** 2)      # quanta stoffa sta nelle pieghine fitte
WA = curva([0, .06, .12, .20, .28, TV - .04, TV + LV], [.250, .274, .308, .360, .404, .478, .530])
def alto():
    """panno alto: raccolto nelle due borchie, da lì le pieghe si aprono a ventaglio in diagonale; in fondo la stoffa in più sbuffa sopra il cinturone e ci entra in tante pieghine"""
    C = campi(); t = np.linspace(0, TV + LV, 97); R = C['corpo'] + np.where(np.abs(ZZ - ZV) < .022, .0034, .0048)[:, None]; Rmax = np.where(ZZ < 1.146, 1., 9.)[:, None] * np.where((ZZ < 1.146)[:, None], C['corpo'] + .0062, 1.)
    f2 = fasi([1., .7, 1.2, .8, 1.1, .75, 1.3, .8, 1., 1.2, .7, 1.1, .9, 1.2, .8, 1.1]); g = np.random.default_rng(4); xs = np.linspace(0, 1, 13); sb = g.uniform(.72, 1.28, 13)
    def onde(S, T, k=0):
        o = 0 * S; u = np.clip(T / TV, 0, 1)
        for (sp, s1, w, h, no) in VENT: c = sp + (s1 - sp) * u ** .85 + .010 * np.sin(7 * u + no * 2.1); m = campana(S, c, w * (.42 + .58 * u ** .7)); o = o + (h if k == 0 else 1.) * m * liscio(T, .010, .07) * (1 - .55 * liscio(T, TV - .075, TV - .025))
        return o
    pien = lambda S, T: 1 + .85 * np.clip(onde(S, T, 1), 0, 1.2)
    pie = lambda S, T: .003 + onde(S, T) + .0024 * (1 + np.cos(2 * np.pi * f2(S))) * liscio(T, TV - .11, TV - .05) * (1 - liscio(T, TV - .028, TV - .016)) + .015 * np.interp(S, xs, sb) * campana(T, TV - .046, .034)
    sag = lambda S: .040 * (4 * np.clip((S - .15) / .76, 0, 1) * (1 - np.clip((S - .15) / .76, 0, 1)))
    def fissi(S, T, Th, base):
        m = (T > TV - .016); P = F.cartesiano(Th, base + .0010 + .0010 * np.cos(2 * np.pi * f2(S)), ZV - (T - TV)); w = WA(0) / FA(0)
        for b, c, e in ((B1, .115, .080), (B2, .940, .060)):
            k = (np.abs(S - c) < e) & (T < .013); r = F.leggi_tutti(R, F.cartesiano(np.full(S.size, b['th']), .2, np.full(S.size, b['z'])).reshape(-1, 3)).reshape(S.shape); th = b['th'] - np.degrees((S - c) * w * .60 / .15); P = np.where(k[..., None], F.cartesiano(th, r + .0035 + .0022 * np.cos(2 * np.pi * (S - c) / e * 1.5), b['z'] + .003 - T), P); m = m | k
        return m, P
    return telo('alto', lambda T: (AR(_zt(T)), AL(_zt(T))), lambda S, T: _zt(T) - sag(S) * (1 - liscio(T, 0, .22)), lambda t_: WA(t_) / FA(t_), t, 113, lambda S, T: 0 * S, pie, R, Rmax, fissi, guida=lambda S, T: .008 + .05 * (liscio(S, .10, 0) + liscio(S, .92, 1.)), piatto=.50, ro_u=np.interp(t, [0, .05, .14, .30, TV + LV], [.007, .009, .013, .013, .008]), ro_v=.013, pien=pien, seme=11, ancore=[(F.cartesiano(b['th'], float(F.leggi_tutti(R, F.cartesiano(b['th'], .2, b['z'])[None])[0]) + .004, b['z']), c, 0.) for b, c in ((B1, .115), (B2, .940))])
# ventaglio di pieghe dalle borchie: (s alla borchia, s in fondo, mezza larghezza, sporgenza, numero)
VENT = [(.100, .035, .050, .010, 1), (.110, .145, .056, .013, 2), (.125, .262, .054, .012, 3), (.150, .390, .050, .006, 4), (.950, .972, .044, .009, 5), (.940, .868, .056, .012, 6), (.925, .752, .050, .008, 7)]
def _coda(nome, th, W, FF, lung, nu, nv, grandi, f2, f3, Rb, seme, storto=0., guida=.006, sporge=0.):
    """una coda: cucita dietro la cintura, poi scende sulle falde e pende. grandi: [(centro in alto, centro in basso, mezza larghezza, sporgenza, quota dove nasce)] pieghe larghe che si aprono scendendo;
    f2: le arricciature che escono dalla cintura e muoiono in una spanna; f3: pieghine"""
    t = np.linspace(0, lung, nv); T0 = .014; zz = lambda T: ZV + T0 - T; g_ = np.random.default_rng(seme); fa = g_.uniform(0, 6.28, (len(grandi), 2))
    def larghe(S, T, k=0):
        o = 0 * S; u = np.clip(T / lung, 0, 1)
        for (a, b, w, h, zn), (p1, p2) in zip(grandi, fa): c = a + (b - a) * u ** .8 + .016 * np.sin(5.2 * T / lung + p1) + .008 * np.sin(11 * T / lung + p2); m = campana(S, c, w * (.62 + .38 * u)); o = o + (h if k == 0 else 1.) * m ** 1.0 * liscio(-zz(T), -zn, -(zn - .22))
        return o
    def pie(S, T):
        z = zz(T); return .003 + (1 - liscio(-z, -1.065, -.965)) * .0042 * (1 + np.cos(2 * np.pi * (f2(S) + .05 * np.sin(9 * T + seme)))) * liscio(z, 1.103, 1.072) * (1 - .6 * np.clip(larghe(S, T, 1), 0, 1)) + larghe(S, T)
    pien = lambda S, T: 1 + .75 * np.clip(larghe(S, T, 1), 0, 1.2)
    fissi = lambda S, T, Th, base: (T < T0 + .017, F.cartesiano(Th, base + sporge + .0010 + .0010 * np.cos(2 * np.pi * f3(S)), zz(T)))
    return telo(nome, lambda T: th(zz(T)), lambda S, T: zz(T), lambda t_: W(t_) / FF(t_), t, nu, lambda S, T: 0 * S, pie, Rb, None, fissi, guida=lambda S, T: guida + .02 * (liscio(S, .06, 0) + liscio(S, .94, 1.)) * liscio(T, .25, .05), pien=pien, piatto=.58, ro_u=np.interp(t, [0, .06, .16, .34, lung], [.008, .010, .020, .030, .036]), ro_v=.070, colonna=True, seme=seme)
FC = lambda t: 1 + .50 * np.exp(-(np.maximum(np.asarray(t) - .014, 0) / .052) ** 2)
TC, TL = .640, .860                                                                                             # lunghezza dei due teli (la forma dell'orlo si taglia dopo)
def base_code():
    C = campi(); Z = np.repeat(ZZ[:, None], F.NT, 1); G = [gonnella(k) for k in (1, 2)]; R = C['corpo'] + np.where(np.abs(Z - ZV) < .022, .0034, .0052 + .0030 * campana(Z, .985, .035)); orlo = C['corpo'][np.argmin(abs(ZZ - .975))][None] + .004; molle = orlo - .030 * liscio(Z, .965, .84); sotto = np.where((Z < .97), np.maximum(molle * liscio(Z, .70, .80), np.where(C['gambe'] > .05, C['gambe'] + .008, 0)), 0); R = np.where(Z > .965, R, sotto)
    for g in G: R = np.maximum(R, np.where(Z < .985, raccogli(g['P'], .0065, TH, np.zeros_like(R)), 0))
    q = giro(R, (1.6, .8)); return np.where(Z < 1.09, np.maximum(q, R - .0015), R), G
AC = lambda z: (curva([.45, .62, .80, .95, 1.04, 1.14], [187., 186.5, 185., 183., 182., 181.])(z), curva([.45, .62, .80, .95, 1.04, 1.14], [115.5, 117.0, 121.5, 127.5, 130.5, 131.5])(z))
ALU = lambda z: (curva([.25, .40, .60, .80, .95, 1.04, 1.14], [236., 240., 247., 251.5, 252.5, 250.5, 247.5])(z), curva([.25, .40, .60, .80, .95, 1.04, 1.14], [171.5, 169.5, 167.5, 167.5, 169.5, 171., 172.])(z))
WC = curva([0, .05, .14, .30, TC], [.196, .204, .238, .272, .300]); WL = curva([0, .05, .14, .30, .60, TL], [.316, .326, .358, .386, .396, .398])                 # larghezza vera della stoffa delle due code
def corta():
    R, _ = base_code(); return _coda('corta', AC, WC, FC, TC, 73, 109, [(.22, .15, .120, .026, 1.060), (.50, .47, .070, .012, .950), (.80, .80, .150, .030, 1.070)], fasi([1., .7, 1.5, .8, 1.3, .7]), fasi(np.ones(11)), R, 5)
def lunga():
    R, _ = base_code(); c = corta()['P']; R2 = np.maximum(R, np.where(np.repeat(ZZ[:, None], F.NT, 1) < 1.15, raccogli(c, .0050, TH, np.zeros_like(R)), 0)); R2 = np.where((np.abs(ZZ - ZV) < .022)[:, None], np.minimum(R2, R + .0036), R2)
    return _coda('lunga', ALU, WL, FC, TL, 113, 145, [(.09, .06, .070, .016, 1.020), (.27, .33, .135, .038, 1.075), (.53, .59, .060, .014, .900), (.80, .855, .130, .036, 1.060)], fasi([.8, 1.4, .6, 1.2, 1.5, .7, 1.3, .6, 1.4, .9]), fasi(np.ones(17)), R2, 9)
def guarda(quali, via, tinta='creta', viste=None, spessi=True):
    """anteprima veloce delle superfici simulate"""
    from vedi import vedi; import parti_io as IO; pz = []
    for n, g in quali.items():
        P = g['P']; nv, nu = P.shape[:2]; T = F.griglia_tri(nv, nu); q = L.Pezzo(P.reshape(-1, 3), T, np.zeros((T.size, 2)), np.zeros(len(T)), 'lana_scura' if n.startswith('g') else 'lana', n); q.angolo = 180; c = F.polare(P[nv // 2, nu // 2]); N = np.cross(P[nv // 2, nu // 2 + 1] - P[nv // 2, nu // 2], P[nv // 2 + 1, nu // 2] - P[nv // 2, nu // 2]); q.osso('Hips'); pz.append(q)
    al = [p for p in IO.altri('stoffe') if not p.nome.startswith(('arm_cordino', 'arm_spegni', 'arm_fodero', 'arm_tirante', 'arm_sosp', 'arm_arme'))]; V = viste or [dict(az=180, el=4, centro=(0, 0, .95), alto=1.40, nome='dietro'), dict(az=215, el=4, centro=(0, 0, .95), alto=1.40, nome='3/4 destra'), dict(az=145, el=4, centro=(0, 0, .95), alto=1.40, nome='3/4 sinistra'), dict(az=270, el=4, centro=(0, 0, .95), alto=1.40, nome='destra')]
    vedi(pz + al, via, V, w=520, h=820, tinta=tinta, corpo=False)
if __name__ == '__main__':
    t0 = time.time(); q = sys.argv[1].split(',') if len(sys.argv) > 1 else ['alto', 'corta', 'lunga', 'g']; o = {}
    for n in q:
        if n == 'g': o.update({f'g{k}': gonnella(k) for k in range(4)})
        else: o[n] = globals()[n]()
    print(round(time.time() - t0, 1), 's'); guarda(o, 'prove/sarto_sim.png')
