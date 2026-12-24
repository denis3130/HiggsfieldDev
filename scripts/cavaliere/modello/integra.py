# integra.py: dai pezzi al personaggio finito. Impacchetta le isole UV, dipinge i materiali, scrive il GLB con scheletro e pesi.
# integra(pezzi, 'ws/cavaliere', lato=2048, ss=1)  -> <via>.glb (texture dentro), <via>_<foglio>_{colore,orm,normale[,luce]}.png, rapporto a schermo
# Attributi letti da ogni Pezzo: foglio ('A','B','C'...), densita (1 = normale, 2 = doppio dettaglio), tele, mat, W, angolo (gradi, default 40), ombra (False = non fa ombra agli altri: stoffe mobili), luce (n angoli,3: maschera emissiva RGB)
import os, sys, time, json, math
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

def _ao(P, N, R, raggi=40, dmax=.28, seme=0):
    g = np.random.default_rng(seme); u, v = g.random((raggi, 1)), g.random((raggi, 1)); r = np.sqrt((np.arange(raggi) + .5) / raggi); fi = np.arange(raggi) * 2.399963; o = np.zeros(len(P)); a = np.cross(N, np.where(np.abs(N[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]])); a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-12; b = np.cross(N, a); giro = g.random(len(P)) * 6.283
    for k in range(raggi): f = fi[k] + giro; d = (r[k] * np.cos(f))[:, None] * a + (r[k] * np.sin(f))[:, None] * b + math.sqrt(1 - r[k] ** 2) * N; t = R.distanza(P + N * .0006, d, dmax); o += np.where(np.isfinite(t), 1 - (np.where(np.isfinite(t), t, 0) / dmax) ** .6, 0)
    return 1 - o / raggi

_MONDO = None
def _ao_lavoro(a): return _ao(a[0], a[1], _MONDO, seme=a[2])
def _ao_insieme(P, N, R, processi=3):
    """AO in processi separati (Embree da Python usa un filo solo)"""
    global _MONDO; import multiprocessing as mp; _MONDO = R; pz = np.array_split(np.random.default_rng(3).permutation(len(P)), processi * 3); o = np.zeros(len(P))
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
    o = np.ones(len(P))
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

def dipingi_foglio(gruppo, UVs, lato, mondo, ppm, log=print):
    """gruppo: [(pezzo, T, A, f, U)]. Ritorna colore sRGB, ORM, normale, luce (uint8) alti lato x lato"""
    t0 = time.time(); ti, b0, b1 = rasterizza(gruppo, UVs, lato); jj, ii = np.where(ti >= 0); t = ti[jj, ii]; B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1); no = np.cumsum([0] + [len(g[1]) for g in gruppo]); ip = np.searchsorted(no, t, side='right') - 1
    PP = np.concatenate([g[0].V[g[1]] for g in gruppo]); NN = np.concatenate([normali_angolo(g[0].V, g[1], getattr(g[0], 'angolo', 40)) for g in gruppo]); XX = np.concatenate([g[0].UV[g[2]] for g in gruppo]); TI = np.concatenate([g[0].tipo[g[3]] for g in gruppo]); IS = np.concatenate([g[0].isola[g[3]] for g in gruppo]); MA = np.concatenate([g[0].mat[g[3]].astype(str) for g in gruppo])
    P = np.einsum('ij,ijk->ik', B, PP[t]); N = np.einsum('ij,ijk->ik', B, NN[t]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; XY = np.einsum('ij,ijk->ik', B, XX[t]); m = len(t)
    imP, imN = np.zeros((lato, lato, 3), np.float32), np.zeros((lato, lato, 3), np.float32); imP[jj, ii] = P; imN[jj, ii] = N; ch = np.full((lato, lato), -1, np.int32); ch[jj, ii] = ip * 100 + IS[t]; CU = np.clip(_vic(ch, imP, imN, .0045)[jj, ii], -1, 1); CUi = np.zeros((lato, lato), np.float32); CUi[jj, ii] = CU; CU = np.clip(cv2.GaussianBlur(CUi, (0, 0), max(.8, ppm * .0008))[jj, ii] * 1.4, -1, 1)
    # vicinanza agli orli veri (facce di tipo 1)
    orl = np.full((lato, lato), 255, np.uint8); orl[jj, ii] = np.where(TI[t] == 1, 0, 255); dist = cv2.distanceTransform(orl, cv2.DIST_L2, 5)[jj, ii] / ppm; vic = np.zeros((lato, lato), np.uint8); BO = np.exp(-dist / .0032) if (TI == 1).any() else np.zeros(m)
    # AO a risoluzione ridotta, poi lisciata dentro ogni pezzo
    k = max(1, round(lato / 460)); sj, si = jj // k, ii // k; ce = sj.astype(np.int64) * (lato // k + 1) + si; _, pr = np.unique(ce * 100000 + ch[jj, ii].clip(0), return_index=True); ao = _ao_mondi(P[pr], N[pr], np.array([tipo_moto(g[0]) for g in gruppo])[ip[pr]], mondo); qp, qn = P[pr], N[pr]
    from scipy.spatial import cKDTree
    kt = cKDTree(np.c_[qp, qn * .02]); dd, qi = kt.query(np.c_[P, N * .02], k=6, workers=3); w = 1 / (dd + 6e-4) ** 2; AO = (ao[qi] * w).sum(1) / w.sum(1); log(f'  raster e ombre {time.time() - t0:.0f} s')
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
    pu = D.Punti(P=P, N=N, XY=XY, AO=AO, CU=np.clip(CU, 0, 1), BO=BO, H=Ht); C, Ro, Me, H = np.zeros((m, 3), np.float32), np.zeros(m, np.float32), np.zeros(m, np.float32), Ht.copy(); ma = MA[t]
    for nome in np.unique(ma):
        s = np.where(ma == nome)[0]
        if nome not in D.MATERIALI: log('  materiale sconosciuto:', nome); nome = 'nero'
        for q in np.array_split(s, max(1, len(s) // 700000)): c, r, me, h = D.MATERIALI[nome](pu[q]); C[q], Ro[q], Me[q] = c, r, me; H[q] += h
    ordine = ['ruggine', 'sangue', 'fuliggine', 'cera']; 
    for nome in sorted(masch, key=lambda x: ordine.index(x) if x in ordine else -1):
        a = masch[nome]; s = np.where(a > .004)[0]
        if not len(s) or nome not in D.MATERIALI: continue
        c, r, me, h = D.MATERIALI[nome](pu[s]); w = a[s]; C[s] = C[s] * (1 - w[:, None]) + c * w[:, None]; Ro[s] = Ro[s] * (1 - w) + r * w; Me[s] = Me[s] * (1 - w) + me * w; H[s] += h * w
    if tinta is not None: w = tinta[:, 3:] ; v = (.75 + .5 * D.rumore(P, 90, 3, 5))[:, None]; C = C * (1 - w) + np.clip(tinta[:, :3] * v, 0, 1) * w
    # normale dall'altezza, dentro ogni isola: per texel, poi si toglie la media lenta
    Hi = np.zeros((lato, lato), np.float32); pieno = np.zeros((lato, lato), bool); pieno[jj, ii] = True; Hi[jj, ii] = H; Hr = _riempi(Hi, pieno); gx = cv2.Scharr(Hr, cv2.CV_32F, 1, 0) / 32 * ppm; gy = cv2.Scharr(Hr, cv2.CV_32F, 0, 1) / 32 * ppm; nn = np.dstack([-gx, gy, np.ones_like(gx)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    cav = np.clip((cv2.GaussianBlur(Hr, (0, 0), max(1., .0012 * ppm)) - Hr) / .0008, 0, 1)[jj, ii] * .45; AOf = AO * (1 - cav); luce = None
    if any(getattr(g[0], 'luce', None) is not None for g in gruppo): LL = np.concatenate([(g[0].luce[g[2]] if getattr(g[0], 'luce', None) is not None else np.zeros((len(g[1]), 3, 3))) for g in gruppo]); luce = np.zeros((lato, lato, 3), np.float32); luce[jj, ii] = np.einsum('ij,ijk->ik', B, LL[t])
    im = lambda a: _riempi(np.where(pieno[..., None], a, 0), pieno); col, orm = np.zeros((lato, lato, 3), np.float32), np.zeros((lato, lato, 3), np.float32); col[jj, ii] = C * (1 - .35 * cav)[:, None]; orm[jj, ii] = np.stack([AOf, Ro, Me], 1); log(f'  dipinto in {time.time() - t0:.0f} s'); u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    return dict(colore=u8(im(col)), orm=u8(im(orm)), normale=u8(_riempi(nn, pieno) * .5 + .5), **({'luce': u8(im(luce))} if luce is not None else {}))

def maglia(gruppo, UVs, S, nomi):
    """vertici unici (posizione, normale, uv) + pesi a 4 ossa, in spazio glTF"""
    import scheletro as SC; idx = {n: i for i, n in enumerate(nomi)}; Vv, Nn, Uu, Jj, Ww, Ff = [], [], [], [], [], []; o = 0
    for (pz, T, A, f, U), uv in zip(gruppo, UVs):
        N = normali_angolo(pz.V, T, getattr(pz, 'angolo', 40)).reshape(-1, 3); vi = T.reshape(-1); k = np.c_[vi, np.round(N * 400), np.round(uv * 16384)].astype(np.int64); _, pr, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); v = vi[pr]; W = np.stack([pz.W.get(n, np.zeros(len(pz.V)))[v] for n in nomi], 1)
        sc = set(pz.W) - set(nomi); assert not sc, f'{pz.nome}: ossa sconosciute {sc}'; assert (W.sum(1) > .01).all(), f'{pz.nome}: {(W.sum(1) <= .01).sum()} vertici senza pesi'; q = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, q, 1); w /= w.sum(1, keepdims=True); Vv.append(SC.b2g(pz.V[v])); Nn.append(SC.b2g(N[pr])); Uu.append(np.c_[uv[pr][:, 0], 1 - uv[pr][:, 1]]); Jj.append(q); Ww.append(w); Ff.append(inv.reshape(-1, 3) + o); o += len(v)
    V, N, U, J, W, F = (np.concatenate(x) for x in (Vv, Nn, Uu, Jj, Ww, Ff)); a = V[F]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-12; return V, N, U, J, W, F[ok]

def integra(pezzi, via, lato=2048, ss=1, clip=None, qualita_jpg=92, solo_maglia=False, S=None):
    import scheletro as SC; t0 = time.time(); S = S or SC.costruisci(); per = {}; nome2 = {p.nome: p for p in pezzi}; dati = {}
    for p in pezzi:
        T, A, f = triangoli(p); k = np.where(p.isola[f] == 1, getattr(p, 'densita_interno', .3), 1.) * getattr(p, 'densita', 1.); U = (p.UV[A] * k[:, None, None]).reshape(-1, 2); dati[id(p)] = (p, T, A, f, U); per.setdefault(getattr(p, 'foglio', 'A'), []).append(p)
    import lamiera as L; dc = L.corpo(); q = dc['Fc']; moto = {id(p): tipo_moto(p) for p in pezzi}
    def mondo(quali, corpo=True):
        o = 0; VV, FF = [], []
        for p in pezzi:
            if getattr(p, 'ombra', True) and moto[id(p)] in quali: VV.append(p.V); FF.append(dati[id(p)][1] + o); o += len(p.V)
        if corpo or not VV: VV.append(dc['V']); FF.append(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]) + o)
        return Raggi(np.concatenate(VV), np.concatenate(FF))
    R = {} if solo_maglia else dict(fisso=mondo(('fisso',)), tutto=mondo(('fisso', 'mobile')), spada=mondo(('spada',), corpo='spada' not in moto.values())); G = glb.GLB('Cavaliere'); G.scheletro(S['nomi'], S['genitore'], S['R'], S['P'], radice='Cavaliere'); tot = 0; rap = {}; via = via if os.path.isabs(via) else os.path.join(CAV, via)
    for fo in sorted(per):
        pr = next((p.pronto for p in per[fo] if getattr(p, 'pronto', None)), None); orig = per[fo] if pr else [p for p in per[fo] if not (getattr(p, 'specchio_di', None) in nome2 and nome2[p.specchio_di] is not p and nome2[p.specchio_di] in per[fo])]; gr = [dati[id(p)] for p in orig]; UV, s, pieno = ([p.UV[dati[id(p)][2]].reshape(-1, 2) for p in orig], 0, 1) if pr else impacchetta(gr, lato); uv = {p.nome: u for p, u in zip(orig, UV)}; UVt = []
        for p in per[fo]:
            if p in orig: UVt.append(uv[p.nome]); continue
            a = nome2[p.specchio_di]; ac = np.zeros((len(a.UV), 2)); ac[dati[id(a)][2].reshape(-1)] = uv[a.nome]; UVt.append(ac[_angoli_specchio(p)][dati[id(p)][2].reshape(-1)])
        if pr: UVt = UV
        tutti = [dati[id(p)] for p in per[fo]]; V, N, U, J, W, F = maglia(tutti, UVt, S, S['nomi']); tot += len(F); print(f'foglio {fo}: {len(per[fo])} pezzi, {len(F)} triangoli, {len(V)} vertici, {s / 100:.1f} px/cm, pieno {pieno:.0%}', flush=True); mat = dict(name=f'Foglio{fo}', pbrMetallicRoughness=dict(metallicFactor=1.0, roughnessFactor=1.0))
        if not solo_maglia:
            im = {k: cv2.imread(v)[..., ::-1].copy() for k, v in pr.items()} if pr else dipingi_foglio(gr, UV, lato * ss, R, s * ss)      # pronto: texture già fatte (viso), UV 0..1
            if ss > 1 and not pr: im = {k: cv2.resize(v, (lato, lato), interpolation=cv2.INTER_AREA) for k, v in im.items()}
            for k, v in im.items(): cv2.imwrite(f'{via}_{fo}_{k}.png', v[..., ::-1])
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
