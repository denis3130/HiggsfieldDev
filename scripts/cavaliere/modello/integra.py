# integra.py: dai pezzi al personaggio finito. Impacchetta le isole UV, dipinge i materiali, scrive il GLB con scheletro e pesi.
# integra(pezzi, 'ws/cavaliere', lato=2048, ss=1)  -> <via>.glb (texture dentro), <via>_<foglio>_{colore,orm,normale[,luce]}.png, rapporto a schermo
# Attributi letti da ogni Pezzo: foglio ('A','B','C'...), densita (1 = normale, 2 = doppio dettaglio), tele, mat, W, angolo (gradi, default 40), ombra (False = non fa ombra agli altri: stoffe mobili), luce (n angoli,3: maschera emissiva RGB)
import os, sys, time, json, math, zlib
import numpy as np, numba as nb, cv2, xatlas
from concurrent.futures import ThreadPoolExecutor
import dipingi as D, glb
from tela import leggi
from vedi import normali_angolo, triangoli, _raster
from raggi import Raggi
CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def _angoli_specchio(pz):
    """per un pezzo specchiato: indice dell'angolo corrispondente nell'originale (ogni faccia è rovesciata)"""
    c = 0; o = []
    for f in pz.F: n = len(f); o += [c + n - 1 - k for k in range(n)]; c += n
    return np.array(o)

# ---- normali: gli orli arrotolati girano di 90-150 gradi in due o tre strisce, più della soglia del pezzo: senza questo ogni striscia resta piatta e fa un filo di luce
@nb.njit(cache=True)
def _norm_orli(V, T, ti, cosa, cosg):
    n = len(T); N = np.zeros((n, 3)); A = np.zeros((n, 3)); R = np.zeros(n)
    for t in range(n):
        a, b, c = V[T[t, 0]], V[T[t, 1]], V[T[t, 2]]; u = b - a; v = c - a; x = np.array([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); l = math.sqrt((x * x).sum()) + 1e-20; N[t] = x / l; R[t] = l
        for k in range(3):
            p, q, r = V[T[t, k]], V[T[t, (k + 1) % 3]], V[T[t, (k + 2) % 3]]; e, f = q - p, r - p; d = (e * f).sum() / (math.sqrt((e * e).sum() * (f * f).sum()) + 1e-20); A[t, k] = math.acos(min(1., max(-1., d)))
    cn = np.zeros(len(V) + 1, np.int64)
    for t in range(n):
        for k in range(3): cn[T[t, k] + 1] += 1
    cn = np.cumsum(cn); pos = cn[:-1].copy(); inc = np.zeros(3 * n, np.int64)
    for t in range(n):
        for k in range(3): inc[pos[T[t, k]]] = t * 3 + k; pos[T[t, k]] += 1
    O = np.zeros((n, 3, 3))
    for t in range(n):
        for k in range(3):
            s = np.zeros(3); v = T[t, k]; orlo = False
            for i in range(cn[v], cn[v + 1]):
                if ti[inc[i] // 3] == 1: orlo = True
            for i in range(cn[v], cn[v + 1]):
                u = inc[i] // 3; d = (N[u] * N[t]).sum(); lim = cosa if ti[u] != 1 and ti[t] != 1 else -.94 if ti[u] == 1 and ti[t] == 1 else cosg
                if d >= lim: s += N[u] * A[u, inc[i] % 3] * (R[u] if orlo else R[u] ** .5)         # accanto all'orlo comanda la piastra (pesa la sua area): resta piana e lo smusso prende tutta la sfumatura
            l = math.sqrt((s * s).sum()); O[t, k] = s / l if l > 1e-12 else N[t]
    return O
def normali_pezzo(pz, T, f):
    """normali per angolo (n,3,3) di un pezzo: soglia sua sulle facce, sempre lisce lungo l'orlo arrotolato (tipo 1)"""
    so = getattr(pz, 'angolo', 40); ti = np.asarray(pz.tipo)[f].astype(np.int64)
    if not (ti == 1).any() or so < 10: return normali_angolo(pz.V, T, so)
    return _norm_orli(np.asarray(pz.V, np.float64), np.asarray(T, np.int64), ti, math.cos(math.radians(so)), math.cos(math.radians(max(so, 72))))

# ---- carattere dei pezzi: (tono, ruvidità, martellatura) -1..1 circa; quello che non c'è prende solo il suo numero a caso (dal nome). Differenze da leggere a quattro metri
CARATTERE = dict(elm_coppo=(.30, -.20, .55), elm_visiera=(.12, 0, .6), spa_coppa=(.18, -.15, .9), spa_lama1_dx=(-.20, 0, 1), spa_lama2_dx=(.12, -.1, 1), spa_lama3_dx=(-.28, .1, 1), spa_coppa_sx=(-.04, .10, 1.2), spa_guardacollo=(.10, 0, .9), spa_rotella=(.10, -.10, 1), spa_lama1=(-.28, .2, 1), spa_lama2=(-.05, .1, 1), spa_lama3=(-.32, .2, 1),
                 bus_petto=(.10, -.05, 1), bus_dorso1=(-.05, .1, 1), bus_dorso2=(-.30, .15, 1), bus_dorso3=(.05, 0, 1), bus_falda=(-.08, .1, 1), bus_scarsella=(.08, -.05, 1), bra_coppa_dx=(.25, -.25, .8), bra_coppa=(.12, -.1, .9), bra_cannone_alto=(-.18, .1, 1), bra_cannone_basso=(-.02, 0, 1), bra_polsino=(.12, -.1, 1), bra_dorso=(.05, 0, .7),
                 gam_ginocchiello_dx=(.50, -.55, .8), gam_ginocchiello=(.05, 0, 1.1), gam_polpaccio=(.15, -.1, 1.1), gam_schiniere=(.12, -.05, 1.1), gam_cosciale=(.05, 0, 1), gam_tallone=(-.22, .15, .8), gam_lama=(-.15, .1, .7), gam_puntale=(-.30, .15, .7), gam_scarpa=(-1.05, .1, 1), gam_suola=(-1.25, .15, 1))
def _carattere(nome):
    """tinta: mai verso il grigio-blu (la scheda vuole acciaio neutro-caldo). Le gambe prendono i numeri del nome senza _dx e quasi nessuna tinta: da dietro si guardano affiancate, e col caso una era azzurra e l'altra color pelle"""
    ga = nome.startswith('gam_'); base = nome[:-3] if ga and nome.endswith('_dx') else nome; k = [(zlib.crc32((base + c).encode()) % 10007) / 10007 * 2 - 1 for c in 'abc']; q = max((x for x in CARATTERE if nome.startswith(x)), key=len, default=None); t, r, z = CARATTERE.get(q, (0, 0, 1)); ti = .1 + .1 * k[2] if ga else .8 * k[2] if k[2] > 0 else .2 * k[2]; return (.18 if ga else .55) * k[0] + t, .55 * k[1] + r, ti, z
# ---- densità: quanto dettaglio in più o in meno (moltiplica pz.densita) secondo quanto si vede in gioco, quasi sempre da dietro
DENSITA = dict(gam_polpaccio=1.35, gam_schiniere=1.12, gam_tallone=1.35, gam_sportello=1.35, gam_puntale=1.3, arm_fodero=1.12, arm_vita=1.3, arm_cordino=1.1, bra_cannone_basso_dx=1.15, bra_cannone_basso=1.08, bra_cannone_alto=1.12, bra_polsino=1.08, bra_coppa_dx=1.1, bra_coppa=1.05, spa_coppa=1.12, spa_coppa_sx=1.12, spa_lama1_dx=1.1, spa_lama2_dx=1.1, spa_lama3_dx=1.1, spa_lama1=1.08, spa_lama2=1.08, spa_lama3=1.08, bus_petto=1.05,
               elm_visiera=.85, bra_guanto=.86, bra_guanto_dx=.86, gam_scarpa=.7, gam_suola=.7, arm_lama=.94, **{f'bus_falda_die{i}': .82 for i in range(5)}, **{f'bus_falda_dav{i}': .82 for i in range(5)},
               sto_coda_lunga=1.4, sto_coda_corta=1.4, sto_manto_alto=.80, sto_gonna0=1.05, sto_gonna1=1.1, gam_brache=.62, bus_farsetto=.72, bus_farsetto_vita=.45, elm_cuffia=.5, bra_manica=.72)
DENSITA_INTERNO = dict(elm_coppo=.35, elm_visiera=.75)
SCIOLTI = ('gam_polpaccio_dx', 'gam_schiniere_dx', 'bra_polsino_dx', 'bra_cannone_alto_dx', 'gam_cosciale_dx')                                                                                       # pezzi destri che NON riusano la texture del sinistro
def _densita(p, f): n = p.nome; o = getattr(p, 'specchio_di', None) or n; return np.where(p.isola[f] == 1, getattr(p, 'densita_interno', .3) * DENSITA_INTERNO.get(n, DENSITA_INTERNO.get(o, 1.)), 1.) * getattr(p, 'densita', 1.) * DENSITA.get(n, DENSITA.get(o, 1.))

def _area2(U): q = U.reshape(-1, 3, 2); a, b = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; return float(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2)
def impacchetta(gruppo, lato, margine=4):
    """gruppo: lista di (pezzo, T, A, f). Ritorna UV nell'atlante per angolo (0..1, v in su) e pixel per metro"""
    def prova(s):
        at = xatlas.Atlas(); vivi = []                                                                                                    # gli array restano vivi: xatlas riconosce le «copie» dall'indirizzo di memoria, e se numpy lo riusa un pezzo prende le UV di un altro
        for pz, T, A, f, U in gruppo: vivi.append(((U * s).astype(np.float32), np.arange(len(U)).reshape(-1, 3).astype(np.uint32))); at.add_uv_mesh(*vivi[-1])
        po = xatlas.PackOptions(); po.padding = margine; po.texels_per_unit = 1.0; po.resolution = 0; po.rotate_charts = True; po.rotate_charts_to_axis = True; po.bilinear = True; po.blockAlign = False; po.create_image = False; po.bruteForce = False; at.generate(pack_options=po); return at
    area = sum(_area2(U) for *_, U in gruppo); hi = math.sqrt(lato * lato / area); lo = hi * .4; best = None
    for _ in range(7):
        s = (lo + hi) / 2; at = prova(s)
        if max(at.width, at.height) <= lato: lo = s; best = (s, at)
        else: hi = s
    if best is None: best = (lo, prova(lo)); assert max(best[1].width, best[1].height) <= lato, 'non ci sta'
    s, at = best; o = []
    for i, (pz, T, A, f, U) in enumerate(gruppo): vm, idx, uv = at[i]; q = np.asarray(uv, float)[np.asarray(idx).reshape(-1)] * [at.width, at.height] / lato; o.append(q)
    return o, s, area * s * s / lato / lato

@nb.njit(parallel=True, fastmath=True, cache=True)
def _vic(ch, P, N, scala):
    """curvatura: quanto si apre la normale da un texel all'altro (positiva = sporge)"""
    H, W = ch.shape; o = np.zeros((H, W), np.float32)
    for j in nb.prange(1, H - 1):
        for i in range(1, W - 1):
            if ch[j, i] < 0: continue
            s = 0.; k = 0
            for dj, di in ((0, 1), (1, 0)):
                a, b = (j - dj, i - di), (j + dj, i + di)
                if ch[a] != ch[j, i] or ch[b] != ch[j, i]: continue
                d2 = 0.; dn = 0.
                for c in range(3): d = P[b][c] - P[a][c]; d2 += d * d; dn += d * (N[b][c] - N[a][c])
                if d2 > 1e-14: s += dn / d2; k += 1
            if k: o[j, i] = s / k * scala
    return o

def _ao(P, N, R, raggi=40, dmax=.28, seme=0, vicino=.030):
    """(n,2): luce larga (0..1) e luce di contatto, cioè quanto è libero nei primi tre centimetri: è quella che stacca una piastra dall'altra"""
    g = np.random.default_rng(seme); u, v = g.random((raggi, 1)), g.random((raggi, 1)); r = np.sqrt((np.arange(raggi) + .5) / raggi); fi = np.arange(raggi) * 2.399963; o, q = np.zeros(len(P)), np.zeros(len(P)); a = np.cross(N, np.where(np.abs(N[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]])); a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-12; b = np.cross(N, a); giro = g.random(len(P)) * 6.283
    for k in range(raggi): f = fi[k] + giro; d = (r[k] * np.cos(f))[:, None] * a + (r[k] * np.sin(f))[:, None] * b + math.sqrt(1 - r[k] ** 2) * N; t = R.distanza(P + N * .0006, d, dmax); t = np.where(np.isfinite(t), t, 9.); o += np.maximum(1 - (np.minimum(t, dmax) / dmax) ** .6, 0); q += np.maximum(1 - t / vicino, 0)
    return np.stack([1 - o / raggi, 1 - np.minimum(q / raggi * 1.7, 1)], 1)

_MONDO = None
def _ao_lavoro(a): return _ao(a[0], a[1], _MONDO, seme=a[2])
def _ao_insieme(P, N, R, processi=3):
    """AO in processi separati (Embree da Python usa un filo solo)"""
    global _MONDO; import multiprocessing as mp; _MONDO = R; pz = np.array_split(np.random.default_rng(3).permutation(len(P)), processi * 3); o = np.zeros((len(P), 2))
    with mp.get_context('fork').Pool(processi) as po:
        for i, r in zip(pz, po.map(_ao_lavoro, [(P[i], N[i], k) for k, i in enumerate(pz)])): o[i] = r
    return o

# Le stoffe, gli oggetti appesi e la spada si muovono: la loro ombra cotta resterebbe stampata sull'armatura (cosce nere e piene di ruggine).
MOSSI = ('Manto', 'Gonna', 'Fodero', 'Borsa', 'Chiave', 'Spegnitoio', 'Cordino')
def tipo_moto(p):
    m = {o: float(np.sum(w)) for o, w in p.W.items()}; o = max(m, key=m.get); return 'spada' if o.startswith(('Spada', 'Presa')) else 'mobile' if o.startswith(MOSSI) else 'fisso'
def _ao_mondi(P, N, tipi, mondi):
    """mondi: {'fisso','tutto','spada'} -> Raggi. L'armatura vede solo ciò che è fisso; le stoffe metà e metà; la spada solo se stessa"""
    if not isinstance(mondi, dict): return _ao_insieme(P, N, mondi)
    o = np.ones((len(P), 2))
    for t in ('fisso', 'spada', 'mobile'):
        i = np.where(tipi == t)[0]
        if not len(i): continue
        o[i] = _ao_insieme(P[i], N[i], mondi['spada' if t == 'spada' else 'fisso'])
        if t == 'mobile': o[i] = .5 * o[i] + .5 * _ao_insieme(P[i], N[i], mondi['tutto'])
    return o

def _riempi(img, pieno):
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~pieno, return_distances=False, return_indices=True); return img[i[0], i[1]]

def rasterizza(tutti, UVs, lato):
    """per ogni texel: triangolo e baricentriche (con un texel di bordo in più, così le cuciture non si vedono)"""
    S = np.concatenate([u.reshape(-1, 3, 2) for u in UVs]) * lato; S[..., 1] = lato - S[..., 1]; n = len(S); zb = np.zeros((lato, lato)); ti = np.full((lato, lato), -1, np.int32); b0, b1 = np.zeros((lato, lato)), np.zeros((lato, lato)); _raster(S, np.ones((n, 3)), lato, lato, zb, ti, b0, b1); return ti, b0, b1

def _direzione(imP, pieno, ppm):
    """per ogni texel: verso in cui si sale (texel, 2 canali) e quanto è ripido 0..1"""
    z = _riempi(imP[..., 2], pieno).astype(np.float32); gx, gy = cv2.Scharr(z, cv2.CV_32F, 1, 0) / 32, cv2.Scharr(z, cv2.CV_32F, 0, 1) / 32; gx, gy = cv2.GaussianBlur(gx, (0, 0), 1.5), cv2.GaussianBlur(gy, (0, 0), 1.5); l = np.sqrt(gx * gx + gy * gy) + 1e-9; return gx / l, gy / l, np.clip(l * ppm, 0, 1)
def _cola(S, carta, ux, uy, ppm, lungo=.045, passi=6):
    """spalma S verso il basso: ogni texel somma quello che ha sopra, sempre meno. Non esce dalla sua carta"""
    h, w = S.shape; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); L = S.astype(np.float32); c = carta.astype(np.float32); d = math.exp(-1 / (lungo * ppm))
    for k in range(passi): q = 2 ** k; mx, my = X + ux * q, Y + uy * q; L = L + d ** q * cv2.remap(L, mx, my, cv2.INTER_LINEAR, borderValue=0) * (cv2.remap(c, mx, my, cv2.INTER_NEAREST, borderValue=0) == c)
    return L
def prepara_foglio(gruppo, UVs, lato, mondo, ppm, log=print):
    """tutto quello che serve ai pennelli, per texel: posizione, normale, ombre, orli, tele, sporco che cola. [(pezzo, T, A, f, U)] -> dict"""
    t0 = time.time(); ti, b0, b1 = rasterizza(gruppo, UVs, lato); jj, ii = np.where(ti >= 0); t = ti[jj, ii]; B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1); no = np.cumsum([0] + [len(g[1]) for g in gruppo]); ip = np.searchsorted(no, t, side='right') - 1; del b0, b1
    PP = np.concatenate([g[0].V[g[1]] for g in gruppo]); NN = np.concatenate([normali_pezzo(g[0], g[1], g[3]) for g in gruppo]); XX = np.concatenate([g[0].UV[g[2]] for g in gruppo]); TI = np.concatenate([g[0].tipo[g[3]] for g in gruppo]); IS = np.concatenate([g[0].isola[g[3]] for g in gruppo]); MA = np.concatenate([g[0].mat[g[3]].astype(str) for g in gruppo])
    P = np.einsum('ij,ijk->ik', B, PP[t]); N = np.einsum('ij,ijk->ik', B, NN[t]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; XY = np.einsum('ij,ijk->ik', B, XX[t]); m = len(t); pieno = ti >= 0; im1 = lambda v, d=0: (lambda a: (a.__setitem__((jj, ii), v), a)[1])(np.full((lato, lato), d, np.float32))
    imP, imN = np.zeros((lato, lato, 3), np.float32), np.zeros((lato, lato, 3), np.float32); imP[jj, ii] = P; imN[jj, ii] = N; ch = np.full((lato, lato), -1, np.int32); ch[jj, ii] = ip * 100 + IS[t]; CU = np.clip(_vic(ch, imP, imN, .0045)[jj, ii], -1, 1); CU = np.clip(cv2.GaussianBlur(im1(CU), (0, 0), max(.8, ppm * .0008))[jj, ii] * 1.4, -1, 1); carta = cv2.connectedComponents(pieno.astype(np.uint8), connectivity=8, ltype=cv2.CV_32S)[1]
    # orli veri (facce di tipo 1): maschera e distanza, contata solo dentro la stessa carta
    orlo = TI[t] == 1; RO = cv2.GaussianBlur(im1(orlo), (0, 0), .55)[jj, ii]; DO = np.full(m, 1., np.float32)
    if orlo.any(): z = np.full((lato, lato), 255, np.uint8); z[jj, ii] = np.where(orlo, 0, 255); di, la = cv2.distanceTransformWithLabels(z, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); zz = np.where(z == 0); casa = np.zeros(la.max() + 1, np.int32); casa[la[zz]] = carta[zz]; DO = np.where(casa[la[jj, ii]] == carta[jj, ii], di[jj, ii] / ppm, 1.)
    BO = np.exp(-DO / .0032)
    # ombre a risoluzione ridotta, poi lisciate dentro ogni pezzo. Le stoffe hanno due fogli vicinissimi: i raggi partono 7 mm fuori, o il foglio di dentro le macchia di nero (il nemico lo fa già da sé)
    k = max(1, round(lato / 460)); sj, si = jj // k, ii // k; ce = sj.astype(np.int64) * (lato // k + 1) + si; _, pr = np.unique(ce * 100000 + ch[jj, ii].clip(0), return_index=True); fuori = np.array([0. if globals().get('_spento') or getattr(g[0], 'foglio', 'A') != 'B' else .007 for g in gruppo])[ip[pr]]; ao = np.asarray(_ao_mondi(P[pr] + N[pr] * fuori[:, None], N[pr], np.array([tipo_moto(g[0]) for g in gruppo])[ip[pr]], mondo)); ao = ao if ao.ndim == 2 else np.stack([ao, np.ones(len(ao))], 1); qp, qn = P[pr], N[pr]
    from scipy.spatial import cKDTree
    passo = k / ppm; q6 = np.c_[qp, qn * .02, ip[pr] * .1]; kt = cKDTree(q6); dd, qi = kt.query(q6, k=10, workers=3); w = np.exp(-(dd / (1.3 * passo)) ** 2); ao = np.einsum('ij,ijk->ik', w / w.sum(1, keepdims=True), ao[qi])      # prima si toglie la grana dei raggi, poi si sfuma tra un campione e l'altro: senza, si vede la griglia
    dd, qi = kt.query(np.c_[P, N * .02, ip * .1], k=8, workers=3); w = np.exp(-(dd / (.85 * passo)) ** 2) + 1e-9; w = (w / w.sum(1, keepdims=True)).astype(np.float32); AO, AC = ((ao[:, c][qi] * w).sum(1).astype(np.float32) for c in (0, 1)); log(f'  raster e ombre {time.time() - t0:.0f} s')
    # tele: altezza e maschere per texel
    Ht = np.zeros(m, np.float32); masch = {}; tinta = None
    for k, g in enumerate(gruppo):
        for iso, te in (getattr(g[0], 'tele', None) or {}).items():
            s = np.where((ip == k) & (IS[t] == iso))[0]
            if not len(s): continue
            x, y = (XY[s, 0] - te.x0) / te.passo - .5, (XY[s, 1] - te.y0) / te.passo - .5; sg = .35 / ppm / te.passo; bl = lambda a: cv2.GaussianBlur(a.astype(np.float32), (0, 0), sg) if sg > .45 else a; Ht[s] = leggi(bl(te.H), x, y)
            for mm, a in te.M.items(): masch.setdefault(mm, np.zeros(m, np.float32))[s] = leggi(bl(a), x, y)
            if te.C is not None:
                if tinta is None: tinta = np.zeros((m, 4), np.float32)
                tinta[s] = leggi(te.C, x, y)
    # sporco che scende: nasce attorno ai ribattini, sotto le piastre che coprono e nei solchi, e cola verso terra
    ux, uy, rip = _direzione(imP, pieno, ppm); src = im1(np.clip((Ht - .0009) / .0007, 0, 1) * .55 + np.clip((1 - AC) - .22, 0, 1) * .22 + np.clip(-Ht / .0006, 0, 1) * .12); COLA = np.clip(_cola(src, carta, ux, uy, ppm)[jj, ii] / (.007 * ppm) * .16, 0, 1) * rip[jj, ii] * (1 - np.clip((Ht - .0006) / .0006, 0, 1))
    ca = np.array([_carattere(g[0].nome) for g in gruppo], np.float32)[ip]; acceso = any(getattr(g[0], 'luce', None) is not None for g in gruppo); elmo = np.array([g[0].nome.startswith('elm_') for g in gruppo])[ip]; luce = None
    if acceso: LL = np.concatenate([(g[0].luce[g[2]] if getattr(g[0], 'luce', None) is not None else np.zeros((len(g[1]), 3, 3))) for g in gruppo]); luce = np.einsum('ij,ijk->ik', B, LL[t]).astype(np.float32)
    f4 = lambda a: np.asarray(a, np.float32); log(f'  preparato in {time.time() - t0:.0f} s')
    return dict(lato=lato, ppm=ppm, jj=jj.astype(np.int32), ii=ii.astype(np.int32), ma=MA[t], masch=masch, tinta=tinta, luce=luce, ip=ip.astype(np.int32), nomi=[g[0].nome for g in gruppo], campi=dict(P=P.astype(np.float64), N=f4(N), XY=XY.astype(np.float64), AO=AO, AC=AC, CU=f4(np.clip(CU, 0, 1)), CN=f4(np.clip(-CU, 0, 1)), BO=f4(BO), DO=f4(DO), RO=f4(RO), H=Ht, V1=ca[:, 0], V2=ca[:, 1], V3=ca[:, 2], BZ=ca[:, 3], COLA=f4(COLA), CAL=np.zeros(m, np.float32)))
def pittura_foglio(q, log=print):
    """dai campi di prepara_foglio alle texture: colore sRGB, ORM, normale, luce (uint8)"""
    t0 = time.time(); lato, ppm, jj, ii, ma, masch, tinta = (q[k] for k in ('lato', 'ppm', 'jj', 'ii', 'ma', 'masch', 'tinta')); pu = D.Punti(**q['campi']); m = len(jj); C, Ro, Me, H = np.zeros((m, 3), np.float32), np.zeros(m, np.float32), np.zeros(m, np.float32), pu.H.copy(); AO, P = pu.AO, pu.P
    for nome in np.unique(ma):
        s = np.where(ma == nome)[0]
        if nome not in D.MATERIALI: log('  materiale sconosciuto:', nome); nome = 'nero'
        for k in np.array_split(s, max(1, len(s) // 700000)): c, r, me, h = D.MATERIALI[nome](pu[k]); C[k], Ro[k], Me[k] = c, r, me; H[k] += h
    ordine = ['ruggine', 'sangue', 'fuliggine', 'cera']
    for nome in sorted(masch, key=lambda x: ordine.index(x) if x in ordine else -1):
        a = masch[nome]; s = np.where(a > .004)[0]
        if not len(s) or nome not in D.MATERIALI: continue
        c, r, me, h = D.MATERIALI[nome](pu[s]); w = a[s]; C[s] = C[s] * (1 - w[:, None]) + c * w[:, None]; Ro[s] = Ro[s] * (1 - w) + r * w; Me[s] = Me[s] * (1 - w) + me * w; H[s] += h * w
    # tinte libere delle tele; sugli orli arrotolati di metallo contano la metà, perché il materiale li brunisce già
    if tinta is not None: w = (tinta[:, 3] * (1 - .55 * pu.RO * (Me > .3)))[:, None]; v = (.75 + .5 * D.rumore(P, 90, 3, 5))[:, None]; C = C * (1 - w) + np.clip(tinta[:, :3] * v, 0, 1) * w
    # normale dall'altezza, dentro ogni isola
    pieno = np.zeros((lato, lato), bool); pieno[jj, ii] = True; from scipy.ndimage import distance_transform_edt
    vi = distance_transform_edt(~pieno, return_distances=False, return_indices=True); ri = lambda a: a[vi[0], vi[1]]; Hi = np.zeros((lato, lato), np.float32); Hi[jj, ii] = H; Hr = ri(Hi); gx = cv2.Scharr(Hr, cv2.CV_32F, 1, 0) / 32 * ppm; gy = cv2.Scharr(Hr, cv2.CV_32F, 0, 1) / 32 * ppm; nn = np.dstack([-gx, gy, np.ones_like(gx)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    # dove la normale cambia più in fretta di un texel il riflesso si allarga (niente puntini che sfarfallano da lontano)
    va = np.clip(1 - (cv2.GaussianBlur(nn, (0, 0), 1.1) ** 2).sum(2), 0, .5)[jj, ii]; Ro = np.sqrt(np.clip(Ro ** 2 + .9 * va, 0, 1))
    cav = np.clip((cv2.GaussianBlur(Hr, (0, 0), max(1., .0012 * ppm)) - Hr) / .0008, 0, 1)[jj, ii] * .45; AOf = AO * (1 - cav) * (.45 + .55 * pu.AC) * (1 - .42 * pu.RO); u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    def im(v): a = np.zeros((lato, lato, 3), np.float32); a[jj, ii] = v; return u8(ri(a))
    o = dict(colore=im(C * (1 - .35 * cav)[:, None]), orm=im(np.stack([AOf, Ro, Me], 1)), normale=u8(ri(nn) * .5 + .5))
    if q['luce'] is not None: o['luce'] = im(q['luce'])
    log(f'  dipinto in {time.time() - t0:.0f} s'); return o
def dipingi_foglio(gruppo, UVs, lato, mondo, ppm, log=print):
    """gruppo: [(pezzo, T, A, f, U)]. Ritorna colore sRGB, ORM, normale, luce (uint8) alti lato x lato"""
    return pittura_foglio(prepara_foglio(gruppo, UVs, lato, mondo, ppm, log), log)

def maglia(gruppo, UVs, S, nomi):
    """vertici unici (posizione, normale, uv) + pesi a 4 ossa, in spazio glTF"""
    import scheletro as SC; idx = {n: i for i, n in enumerate(nomi)}; Vv, Nn, Uu, Jj, Ww, Ff = [], [], [], [], [], []; o = 0
    for (pz, T, A, f, U), uv in zip(gruppo, UVs):
        N = normali_pezzo(pz, T, f).reshape(-1, 3); vi = T.reshape(-1); k = np.c_[vi, np.round(N * 400), np.round(uv * 16384)].astype(np.int64); _, pr, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); v = vi[pr]; W = np.stack([pz.W.get(n, np.zeros(len(pz.V)))[v] for n in nomi], 1)
        sc = set(pz.W) - set(nomi); assert not sc, f'{pz.nome}: ossa sconosciute {sc}'; assert (W.sum(1) > .01).all(), f'{pz.nome}: {(W.sum(1) <= .01).sum()} vertici senza pesi'; q = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, q, 1); w /= w.sum(1, keepdims=True); Vv.append(SC.b2g(pz.V[v])); Nn.append(SC.b2g(N[pr])); Uu.append(np.c_[uv[pr][:, 0], 1 - uv[pr][:, 1]]); Jj.append(q); Ww.append(w); Ff.append(inv.reshape(-1, 3) + o); o += len(v)
    V, N, U, J, W, F = (np.concatenate(x) for x in (Vv, Nn, Uu, Jj, Ww, Ff)); a = V[F]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-12; return V, N, U, J, W, F[ok]

def integra(pezzi, via, lato=2048, ss=1, clip=None, qualita_jpg=92, solo_maglia=False, S=None):
    import scheletro as SC; t0 = time.time(); S = S or SC.costruisci(); per = {}; nome2 = {p.nome: p for p in pezzi}; dati = {}
    for p in pezzi:
        T, A, f = triangoli(p); k = _densita(p, f); U = (p.UV[A] * k[:, None, None]).reshape(-1, 2); dati[id(p)] = (p, T, A, f, U); per.setdefault(getattr(p, 'foglio', 'A'), []).append(p)
    import lamiera as L; dc = L.corpo(); q = dc['Fc']; moto = {id(p): tipo_moto(p) for p in pezzi}
    def mondo(quali, corpo=True):
        o = 0; VV, FF = [], []
        for p in pezzi:
            if getattr(p, 'ombra', True) and moto[id(p)] in quali: VV.append(p.V); FF.append(dati[id(p)][1] + o); o += len(p.V)
        if corpo or not VV: VV.append(dc['V']); FF.append(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]) + o)
        return Raggi(np.concatenate(VV), np.concatenate(FF))
    R = {} if solo_maglia else dict(fisso=mondo(('fisso',)), tutto=mondo(('fisso', 'mobile')), spada=mondo(('spada',), corpo='spada' not in moto.values())); G = glb.GLB('Cavaliere'); G.scheletro(S['nomi'], S['genitore'], S['R'], S['P'], radice='Cavaliere'); tot = 0; rap = {}; via = via if os.path.isabs(via) else os.path.join(CAV, via)
    for fo in sorted(per):
        pr = next((p.pronto for p in per[fo] if getattr(p, 'pronto', None)), None); orig = per[fo] if pr else [p for p in per[fo] if p.nome in SCIOLTI or not (getattr(p, 'specchio_di', None) in nome2 and nome2[p.specchio_di] is not p and nome2[p.specchio_di] in per[fo])]; gr = [dati[id(p)] for p in orig]; UV, s, pieno = ([p.UV[dati[id(p)][2]].reshape(-1, 2) for p in orig], 0, 1) if pr else impacchetta(gr, lato); uv = {p.nome: u for p, u in zip(orig, UV)}; UVt = []
        for p in per[fo]:
            if p in orig: UVt.append(uv[p.nome]); continue
            a = nome2[p.specchio_di]; ac = np.zeros((len(a.UV), 2)); ac[dati[id(a)][2].reshape(-1)] = uv[a.nome]; UVt.append(ac[_angoli_specchio(p)][dati[id(p)][2].reshape(-1)])
        if pr: UVt = UV
        tutti = [dati[id(p)] for p in per[fo]]; V, N, U, J, W, F = maglia(tutti, UVt, S, S['nomi']); tot += len(F); print(f'foglio {fo}: {len(per[fo])} pezzi, {len(F)} triangoli, {len(V)} vertici, {s / 100:.1f} px/cm, pieno {pieno:.0%}', flush=True); mat = dict(name=f'Foglio{fo}', pbrMetallicRoughness=dict(metallicFactor=1.0, roughnessFactor=1.0))
        if not solo_maglia:
            im = {k: cv2.imread(v)[..., ::-1].copy() for k, v in pr.items()} if pr else dipingi_foglio(gr, UV, lato * ss, R, s * ss)      # pronto: texture già fatte (viso), UV 0..1
            if ss > 1 and not pr: im = {k: cv2.resize(v, (lato, lato), interpolation=cv2.INTER_AREA) for k, v in im.items()}
            for k, v in im.items(): cv2.imwrite(f'{via}_{fo}_{k}.png', v[..., ::-1])
            if 'luce' not in im and os.path.exists(f'{via}_{fo}_luce.png'): os.remove(f'{via}_{fo}_luce.png')      # nessun pezzo fa più luce: la mappa di un montaggio vecchio non deve restare
            tx = lambda k, q=qualita_jpg: G_texture(G, cv2.imencode('.jpg', im[k][..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, q])[1].tobytes(), f'{fo}_{k}'); a = tx('orm'); mat['pbrMetallicRoughness'].update(baseColorTexture=dict(index=tx('colore')), metallicRoughnessTexture=dict(index=a)); mat.update(normalTexture=dict(index=tx('normale', 95)), occlusionTexture=dict(index=a)); 
            if 'luce' in im: im['luce'] = _caldo(im['luce']); mat.update(emissiveTexture=dict(index=tx('luce')), emissiveFactor=[1, 1, 1])
        G.maglia(f'Cavaliere_{fo}', [G.primitiva(V, N, F, U, J=J, W=W, mat=G.materiale(**mat))]); rap[fo] = dict(tri=len(F), vert=len(V), px_cm=s / 100, pezzi={p.nome: len(dati[id(p)][1]) for p in per[fo]})
    for c in (clip or []): G.clip(**c)
    G.salva(via + '.glb'); json.dump(rap, open(via + '_rapporto.json', 'w'), indent=1); print(f'TOTALE {tot} triangoli, {os.path.getsize(via + ".glb") / 1e6:.1f} MB, {time.time() - t0:.0f} s'); return rap
def _caldo(m):
    """maschera dei tre ceri (R, G, B = cero 1, 2, 3) -> colore della cera accesa, per chi apre il GLB fuori dal gioco"""
    v = np.clip(m.astype(np.float32).max(2) / 255, 0, 1)[..., None]; c = np.array([255, 120, 38], np.float32) * (1 - v) + np.array([255, 190, 104], np.float32) * v; return (c * np.minimum(1, v * 1.15) ** .85 + .5).clip(0, 255).astype(np.uint8)
def G_texture(G, b, nome):
    G.j.setdefault('images', []); G.j.setdefault('textures', []); G.j.setdefault('samplers', [dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)]); G.j['images'].append(dict(bufferView=G.vista(b), mimeType='image/jpeg', name=nome)); G.j['textures'].append(dict(sampler=0, source=len(G.j['images']) - 1)); return len(G.j['textures']) - 1
