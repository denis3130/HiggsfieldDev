"""Calcola la luce dell'ospedale (CONTRATTO §8). Si lancia a pezzi, ognuno ripartibile; `tutto.sh` li mette in fila.

    bl cuoci.py prepara <scena.blend> <lavoro> [--densita 40]                      legge la scena, fa le carte UV della luce
    python cuoci.py luce <lavoro> [--stanze a,b] [--raggi 256] [--fili 2]          luce diretta e rimbalzata di ogni punto
    python cuoci.py sonde <lavoro> [--fili 2]                                      luce nell'aria per le cose che si muovono, viste per i riflessi
    python cuoci.py rifinisci <lavoro> <assets/mondo> [--stanze a,b]               toglie il rumore, riempie i margini, scrive le texture
    python cuoci.py esporta <lavoro> <assets/mondo>                                geometria, oggetti mobili, sonde e indice mondo.json

Il calcolo lo fa cottura.cpp (Embree): con Cycles la stessa cottura vuole ore; Cycles si usa in vista.py come riscontro.
Strati di ogni stanza: L0 = sempre accese; La, Lb, Lc = i suoi neon fermi, del gruppo 1, del gruppo 2. Le luci delle altre stanze contano fra le
ferme; quelle delle stanze «autonome» (accese anche senza generatore: `emergenza` in mappa.luci) per le altre stanze contano in L0.
"""
import argparse, base64, json, math, os, pickle, sys, time, zlib
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import carte, scena  # noqa: E402

FUORI = scena.FUORI; LATO_MIN = .08; MOBILI = .7  # le facce piu' strette (metri) tengono la luce nei vertici; densita' delle carte dei mobili rispetto ai muri
LUM = np.array([.2126, .7152, .0722], np.float32); QUOTE = np.array([.25, .95, 1.65, 2.35])  # altezze delle sonde
RUVIDI = ((128, .07, 64), (64, .2, 256), (32, .4, 512), (16, .65, 1024), (16, 1., 1024))  # viste per i riflessi: lato della carta ottaedrica, ruvidezza e raggi per punto di ogni livello


def salva(f, x):
    with open(f + '.tmp', 'wb') as h: pickle.dump(x, h, protocol=4)
    os.replace(f + '.tmp', f)


def leggi(f):
    with open(f, 'rb') as h: return pickle.load(h)


def area(P): return np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2


# ------------------------------------------------------------------ 1. prepara
def colori(pezzi, D, base):
    """Colore (lineare), opacita' e luce emessa di ogni triangolo, letti dalle sue texture: per i rimbalzi basta la media. Li mette in p['tinta'] (T, 7)."""
    from PIL import Image
    lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); viste = {}; w = np.array([[a, b, 1 - a - b] for a, b in ((1 / 3, 1 / 3), (.6, .2), (.2, .6), (.2, .2), (.45, .1), (.1, .45), (.45, .45))])
    def foto(f):
        if f in viste: return viste[f]
        try: im = Image.open(os.path.normpath(os.path.join(base, f))).convert('RGBA'); im.thumbnail((256, 256)); x = np.asarray(im, float) / 255
        except OSError: print(f'  manca la texture {f}: per i rimbalzi la prendo grigia'); x = np.full((1, 1, 4), [.5, .5, .5, 1.])
        viste[f] = np.concatenate([lin(x[..., :3]), x[..., 3:]], -1); return viste[f]
    def media(f, U):  # triangoli piccoli sulla texture: sette assaggi pesati con l'opacita'; quelli che la ripetono: la media di tutta
        x = foto(f); h, l = x.shape[:2]; q = np.einsum('ka,tac->tkc', w, U); v = x[np.floor((1 - q[..., 1] % 1) * h).astype(int) % h, np.floor(q[..., 0] % 1 * l).astype(int) % l]; e = np.abs((U.max(1) - U.min(1))).max(1) > .5
        tot = np.broadcast_to(x.reshape(1, -1, 4), (1, h * l, 4)); r = lambda v: np.concatenate([(v[..., :3] * v[..., 3:]).sum(1) / np.maximum(v[..., 3:].sum(1), 1e-6), v[..., 3:].mean(1)], -1); return np.where(e[:, None], r(tot), r(v))
    for p in pezzi:
        p['tinta'] = t = np.zeros((len(p['P']), 7))
        for k in np.unique(p['m']):
            d = D[p['mat'][k]]; s = p['m'] == k; c = np.array([d.get('tinta') or [1, 1, 1]], float); alfa = d.get('alfa', 'no') != 'no'; o = .1 if alfa else 1.; e = np.array([d.get('emissivo') or [0, 0, 0]], float)
            if d.get('colore'): x = media(d['colore'], p['U'][s]); c = c * x[:, :3]; o = x[:, 3] if alfa else 1.
            if d.get('emissiva') and e.max() > 0: e = e * media(d['emissiva'], p['U'][s])[:, :3]
            t[s, :3] = np.clip(c * (1 if p['C'] is None else p['C'][s].mean(1)), 0, .95); t[s, 3] = o; t[s, 4:] = e


def lampade(pezzi, luci):
    """Segna i triangoli che fanno luce: p['acceso'] = -1 no, -2 sempre (cartelli, schermi, emergenze), altrimenti l'indice della luce che sta li' (vetro della lampada).
    p['vero'] = quante volte la luce che la lampada fa davvero e' piu' forte del suo vetro: nello specchio del pavimento si vede quella."""
    R = [(k, l, np.array(scena.per_cottura(l)['L']) @ LUM) for k, l in enumerate(luci) if l['tipo'] == 'AREA']; neon = [x for x in R if x[1]['strato'] == 'L1']; altre = [x for x in R if x[1]['strato'] != 'L1']
    for p in pezzi:
        em = p['tinta'][:, 4:] @ LUM; e = em > .05; p['acceso'] = g = np.full(len(e), -1); p['vero'] = v = np.ones(len(e), np.float32)
        if not e.any(): continue
        c = scena.nel_mondo(p)[0].mean(1); vicina = lambda q, L: min(((math.dist(q, l['p']), k, r) for k, l, r in L if abs(l['p'][1] - q[1]) < .5), default=(9, 0, 0))
        for i in np.nonzero(e)[0]:
            q = (c[i, 0], c[i, 2], -c[i, 1]); d, k, r = vicina(q, neon); g[i] = k if d < 1. or (p['strato'] == 'L1' and d < 3) else -2
            if g[i] == -2: d, _, r = vicina(q, altre); r = r + em[i] if d < .4 else em[i]
            v[i] = max(r / em[i], 1.)


def ripetuti(F, W, conta):
    """Quali pezzi si calcolano sul posto (False: muri, pavimenti, cose semplici che ci sono una volta sola o che continuano una nell'altra) e quali sono copie di un modello (True: mobili),
    con la stessa disposizione di carte e vertici."""
    quale = np.concatenate([np.full(len(w[0]), k) for k, w in enumerate(W)]); P = np.concatenate([w[0] for w in W]); A = area(P); tot = np.maximum(np.bincount(quale, A, len(F)), 1e-9); unito = np.zeros(len(F))
    for q in carte.piani(P, 10., .02, .05)[0]: per = np.bincount(quale[q['i']], A[q['i']], len(F)); unito += np.where(per < per.sum() * .7, per, 0)
    def regolare(M): s = np.linalg.norm(M[:3, :3], axis=0); return s.max() / s.min() < 1.02 and np.linalg.det(M[:3, :3]) > 0
    return np.array([regolare(p['M']) and ((len(p['P']) > 1000 and np.abs(p['M'][:3, 3]).max() > .01) or (conta[p['chiave']] > 1 and len(p['P']) >= 30 and unito[k] < tot[k] * .35)) for k, p in enumerate(F)])


def disponi(P, N, buoni, dens, area_min, passo):
    """Carte delle facce grandi e vertici delle parti minute di un gruppo di triangoli. Ritorna (carte, uv in punti locali a ogni carta, e per i triangoli divisi: provenienza, angoli baricentrici, senza carta)."""
    i = np.nonzero(buoni)[0]; C, resto = carte.piani(P[i], dens, area_min, passo, LATO_MIN); resto = carte.attacca(P[i], C, resto); senza = np.zeros(len(P), bool); senza[i[resto]] = True
    for q in C: q['i'] = i[q['i']]
    da, B = carte.suddividi(P, senza); return C, [carte.uv_carta(P, q) + carte.MARGINE for q in C], da, B, senza[da]


def carte_stanza(F, conta, dens, fatti):
    """Posto della luce di tutti i pezzi di una stanza. Mette in ogni pezzo `uv1` (punti dell'atlante, nan se la luce sta nei vertici) e `iv` (vertice della stanza, -1 se sta nella carta), coi lati lunghi divisi;
    ritorna l'atlante e i vertici da calcolare."""
    W = [scena.nel_mondo(p) for p in F]; copia = ripetuti(F, W, conta); m = carte.MARGINE; gruppi, zone, posti_v, normali_v, nv, dove = [], [], [], [], 0, []
    # tutto quello che e' unico, insieme: un muro fatto di piu' pezzi ha una carta sola
    U = np.nonzero(~copia)[0]; C, da_u = [], None
    if len(U):
        P, N, _ = (np.concatenate([W[k][q] for k in U]) for q in range(3)); buoni = np.concatenate([F[k]['acceso'] < 0 for k in U]); C, uv, da, B, senza = disponi(P, N, buoni, dens, .02, .025); da_u = (P, N, da, B, senza)
        gruppi = [(uv[j], int(q['wh'][0]) + 2 * m, int(q['wh'][1]) + 2 * m) for j, q in enumerate(C)]
    for k in np.nonzero(copia)[0]:
        p = F[k]; s = float(np.linalg.norm(p['M'][:3, :3], axis=0).mean()); ch = (p['chiave'], round(s, 2), int((p['acceso'] < 0).sum()), dens)
        if ch not in fatti:
            P, N, b = p['P'] * s, p['N'], p['acceso'] < 0; c, uv, da, B, senza = disponi(P, N, b, dens * MOBILI, .03, .05); u = np.full((len(P), 3, 2), np.nan, np.float32); w = h = 0
            if c:
                w, h, dv = carte.impacchetta([(int(q['wh'][0]) + 2 * m, int(q['wh'][1]) + 2 * m) for q in c])
                for q, t, (x, y, g) in zip(c, uv, dv): u[q['i']] = (t[..., ::-1] if g else t) + [x, y]
            Q, M = np.einsum('tij,tjk->tik', B, P[da]), np.einsum('tij,tjk->tik', B, N[da]); X, V, iv = carte.vertici(Q[senza], M[senza]); I = np.full((len(da), 3), -1); I[senza] = iv; g = np.full(len(da), -1); g[senza] = carte.grappoli(Q[senza]); fatti[ch] = dict(uv=np.einsum('tij,tjk->tik', B, u[da]), w=w, h=h, da=da, B=B, iv=I, X=X, N=V, g=g)
        f = fatti[ch]; p['posto'] = [ch, 0, 0, False, nv]; R = p['M'][:3, :3] / s; posti_v.append((f['X'] @ R.T + p['M'][:3, 3]).astype(np.float32)); normali_v.append((f['N'] @ R.T).astype(np.float32)); dividi(p, f['da'], f['B']); p['iv'] = np.where(f['iv'] < 0, -1, f['iv'] + nv); p['grap'] = f['g']; nv += len(f['X'])
        if f['w']: dove.append((p, len(gruppi))); gruppi.append((None, f['w'], f['h']))
        else: p['uv1'] = np.full((len(f['da']), 3, 2), np.nan, np.float32)
    LW, LH, posti = carte.impacchetta([g[1:] for g in gruppi]) if gruppi else (8, 8, [])
    for (_, w, h), (x, y, g) in zip(gruppi, posti): zone.append((x, y, int(h if g else w), int(w if g else h), len(zone) >= len(C)))
    for p, j in dove: x, y, g = posti[j]; f = fatti[p['posto'][0]]; p['posto'][1:4] = x, y, g; p['uv1'] = ((f['uv'][..., ::-1] if g else f['uv']) + [x, y]).astype(np.float32)
    if len(U):
        P, N, da, B, senza = da_u; u = np.full((len(P), 3, 2), np.nan, np.float32)
        for q, (t, _, _), (x, y, g) in zip(C, gruppi, posti): u[q['i']] = (t[..., ::-1] if g else t) + [x, y]
        Q, M, u = (np.einsum('tij,tjk->tik', B, x[da]) for x in (P, N, u)); X, V, iv = carte.vertici(Q[senza], M[senza]); I = np.full((len(da), 3), -1); I[senza] = iv + nv; grap = np.full(len(da), -1); grap[senza] = carte.grappoli(Q[senza]); posti_v.append(X); normali_v.append(V); fine = np.cumsum([0] + [len(W[k][0]) for k in U])
        for a, k in enumerate(U): s = (da >= fine[a]) & (da < fine[a + 1]); p = F[k]; p['posto'] = None; dividi(p, da[s] - fine[a], B[s]); p['uv1'], p['iv'], p['grap'] = u[s].astype(np.float32), I[s], grap[s]
    return dict(lato=(LW, LH), zone=zone, piani=[dict(n=q['n'], d=q['d'], u=q['u'], v=q['v'], o=q['o'], k=q['k'], wh=q['wh'], xy=posti[j]) for j, q in enumerate(C)], pieno=sum(w * h for _, w, h in gruppi) / LW / LH, vX=np.concatenate(posti_v), vN=np.concatenate(normali_v))


def dividi(p, da, B):
    """Triangoli di un pezzo dopo la divisione dei lati lunghi."""
    if len(da) == len(p['P']): return
    if np.linalg.det(p['M'][:3, :3]) < 0: B = B[:, ::-1, ::-1]  # nel_mondo() gira i triangoli dei pezzi specchiati
    for k in ('P', 'N', 'U', 'C'):
        if p[k] is not None: p[k] = np.einsum('tij,tjk->tik', B, p[k][da]).astype(np.float32)
    p['N'] /= np.maximum(np.linalg.norm(p['N'], axis=-1, keepdims=True), 1e-12); p['m'], p['tinta'], p['acceso'], p['vero'] = p['m'][da], p['tinta'][da], p['acceso'][da], p['vero'][da]


def decalcomanie(pezzi, stanze):
    """Le macchie prendono la luce della superficie sotto: stesso piano, stesse coordinate. Su una superficie curva, quella del triangolo piu' vicino."""
    for p in pezzi:
        if p['tipo'] != 'decalco' or p['stanza'] not in stanze: continue
        P, N, _ = scena.nel_mondo(p); s = stanze[p['stanza']]; c = P.reshape(-1, 3).mean(0); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]).sum(0); n /= max(np.linalg.norm(n), 1e-12); m = carte.MARGINE; meglio = None
        for q in s['piani']:
            if q['n'] @ n < .9: continue
            dist = abs(c @ q['n'] - q['d']); t = (np.array([c @ q['u'], c @ q['v']]) - q['o']) * q['k']; via = np.maximum(np.maximum(-t, t - q['wh']), 0).max()
            if dist < .03 and via < 4 and (meglio is None or (via, dist) < meglio[0]): meglio = ((via, dist), q)
        if meglio: q = meglio[1]; t = np.clip((np.stack([P @ q['u'], P @ q['v']], -1) - q['o']) * q['k'], .5, q['wh'] - .5) + m; x, y, g = q['xy']; p['uv1'] = ((t[..., ::-1] if g else t) + [x, y]).astype(np.float32); continue
        F = [f for f in pezzi if f['tipo'] == 'fermo' and f['stanza'] == p['stanza']]; Q = np.concatenate([scena.nel_mondo(f)[0] for f in F]); u = np.concatenate([f['uv1'] for f in F]); g = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); d = np.linalg.norm(Q.mean(1) - c, axis=1) + 10 * ((g @ n < 0) | np.isnan(u[:, 0, 0])); p['uv1'] = np.broadcast_to(u[d.argmin()].mean(0), P.shape[:2] + (2,)).astype(np.float32).copy()


def tabelle(luci, auto, stanze):
    """In quale strato della stanza R finisce ogni luce, e in quale strato di R finisce ogni strato di S quando un rimbalzo passa da S a R (-1 = non conta)."""
    S = len(stanze); canale = np.full((S, len(luci)), -1, np.int8); passa = np.full((S, S, 4), -1, np.int8)
    for i, R in enumerate(stanze):
        for k, l in enumerate(luci): canale[i, k] = 0 if l['strato'] == 'L0' else (1 + l['gruppo'] if l['stanza'] == R else (0 if l['stanza'] in auto else (-1 if R in auto else 1)))
        for j, Q in enumerate(stanze): passa[i, j] = [0, 1, 2, 3] if Q == R else ([0] * 4 if Q in auto else ([0, -1, -1, -1] if R in auto else [0, 1, 1, 1]))
    return canale, passa


def prepara(a):
    from collections import Counter
    t0 = time.time(); S = scena.apri(a.scena); os.makedirs(a.lavoro, exist_ok=True); M = scena.mappa(); pezzi, luci = scena.leggi(S); luci, auto = scena.sistema_luci(luci, pezzi, M); base = os.path.join(scena.GIOCO, 'assets', 'mondo')
    D = scena.definizioni({m for p in pezzi for m in p['mat']}, base, lambda p: p); colori(pezzi, D, base); lampade(pezzi, luci); print(f'letti {len(pezzi)} pezzi, {sum(len(p["P"]) for p in pezzi)} triangoli, {len(luci)} luci in {time.time() - t0:.1f} s', flush=True)
    nomi = [s['id'] for s in M['stanze']] + [FUORI]; ix = {r: i for i, r in enumerate(nomi)}; fermi = [p for p in pezzi if p['tipo'] == 'fermo']; conta = Counter(p['chiave'] for p in fermi); stanze, fatti = {}, {}
    for R in nomi:
        t1 = time.time(); F = [p for p in fermi if p['stanza'] == R]
        if not F: stanze[R] = dict(lato=(8, 8), zone=[], piani=[], pieno=0, vX=np.zeros((0, 3, 3), np.float32), vN=np.zeros((0, 3), np.float32)); continue
        s = stanze[R] = carte_stanza(F, conta, a.densita * (1 if R != FUORI else .15), fatti); print(f'{R}: {len(F)} pezzi, {sum(len(p["P"]) for p in F)} triangoli, {len(s["zone"])} carte, atlante {s["lato"][0]}x{s["lato"][1]} pieno {s["pieno"]:.2f}, {len(s["vX"])} vertici, {time.time() - t1:.1f} s', flush=True)
    decalcomanie(pezzi, stanze); L = [dict(scena.per_cottura(l), stanza=ix[l['stanza']], gruppo=l['gruppo'], strato=l['strato'], nome=l['nome']) for l in luci]
    # triangoli per il calcolo: superfici ferme e assi (che si vedono attraverso per un quarto: si rompono); le ante sono lasciate aperte
    T = {k: [] for k in ('P', 'N', 'uv', 'stanza', 'alb', 'em', 'op', 'doppio', 'classe', 'grap')}; ng = 0
    for p in pezzi:
        asse = p['tipo'] == 'mobile' and p['oggetto'].startswith('asse')
        if p['tipo'] != 'fermo' and not asse: continue
        P, N, _ = scena.nel_mondo(p); n = len(P); tinta, doppio = p['tinta'], np.array([bool(D[x].get('doppio')) for x in p['mat']])[p['m']]; em, classe = tinta[:, 4:].copy(), np.full(n, 255); st = np.full(n, ix[p['stanza']]); acc = p['acceso']; g = p.get('grap', np.full(n, -1))
        if (acc == -2).any():  # cartelli e schermi: le facce piane diventano lampade rettangolari, il resto fa luce quando un raggio lo tocca
            i = np.nonzero(acc == -2)[0]; C, _ = carte.piani(P[i], 40., 1e-3); forte = lambda q: (area(P[i[q['i']]])[:, None] * em[i[q['i']]]).sum(0) @ LUM
            for q in sorted((q for q in C if forte(q) > .003), key=forte)[-8:]:
                j = i[q['i']]; r = area(P[j]).sum() / q['e'].prod()
                if r < .5: continue
                classe[j] = 0; u, v = q['u'] * q['e'][0] / 2, q['v'] * q['e'][1] / 2; c = q['n'] * (q['d'] + .003) + q['u'] * (q['o'][0] + q['e'][0] / 2) + q['v'] * (q['o'][1] + q['e'][1] / 2); f = area(P[j]); L.append(dict(tipo=0, p=c.tolist(), u=u.tolist(), v=v.tolist(), d=q['n'].tolist(), L=((em[j] * f[:, None]).sum(0) / f.sum() * r).tolist(), r=0., tanS=0., cosE=0., cosI=0., stanza=ix[p['stanza']], gruppo=0, strato='L0', nome=p['nome']))
        for k in np.unique(acc[acc >= 0]): j = acc == k; classe[j] = 1 + L[k]['gruppo']; st[j] = L[k]['stanza']; em[j] = L[k]['L'] if L[k]['tipo'] < 2 else em[j]  # nei riflessi il vetro ha la radianza vera della lampada
        for k, v in dict(P=P, N=N, uv=p['uv1'] if p.get('uv1') is not None else np.full((n, 3, 2), np.nan), stanza=st if not asse else np.full(n, -1), alb=tinta[:, :3], em=em, op=tinta[:, 3] * (.75 if asse else 1), doppio=doppio | asse, classe=classe, grap=np.where(g < 0, -1, g + ng)).items(): T[k].append(v)
        ng += int(g.max(initial=-1)) + 1
    T = {k: np.concatenate(v) for k, v in T.items()}; q = T['grap'] >= 0; T['grap'][q] = np.unique(T['grap'][q], return_inverse=True)[1]; cielo = scena.cielo()
    for o in M['aperture']:  # finestre sul cielo
        if o['tipo'] in ('entrata', 'finestra') and cielo.max() > 0: n = np.array([o['dentro'][0], -o['dentro'][1], 0.]); c = np.array([o['x'], -o['z'], o['d'] + o['h'] / 2]) - n * .3; L.append(dict(tipo=5, p=c.tolist(), u=(np.cross([0, 0, 1.], n) * (o['l'] / 2 + .1)).tolist(), v=[0, 0, o['h'] / 2 + .1], d=n.tolist(), L=[float(cielo.max())] * 3, r=0., tanS=0., cosE=0., cosI=0., stanza=ix[FUORI], gruppo=0, strato='L0', nome='cielo_' + o['id']))
    canale, passa = tabelle([dict(l, stanza=nomi[l['stanza']]) for l in L], auto, nomi); salva(os.path.join(a.lavoro, 'pezzi.pkl'), pezzi); salva(os.path.join(a.lavoro, 'stanze.pkl'), stanze); salva(os.path.join(a.lavoro, 'triangoli.pkl'), dict(tri=T, luci=L, canale=canale, passa=passa, cielo=cielo))
    with open(os.path.join(a.lavoro, 'indice.json'), 'w') as f: json.dump(dict(scena=os.path.abspath(a.scena), densita=a.densita, luci=luci, autonome=auto, materiali=D, stanze=nomi), f, indent=1, ensure_ascii=False)
    print(f'pronto in {time.time() - t0:.1f} s: {len(T["P"])} triangoli, {len(L)} luci, {sum(s["lato"][0] * s["lato"][1] for s in stanze.values()) / 1e6:.1f} milioni di punti, {sum(len(s["vX"]) for s in stanze.values()) / 1e3:.0f} mila vertici, {(T["grap"].max() + 1) / 1e3:.0f} mila grappoli')


# ------------------------------------------------------------------ 2. luce
def griglia(s, passo):
    """Sonde di una stanza: dal centro di un muro al centro dell'altro, cosi' la luce non passa nei muri e continua nelle porte."""
    nx, nz = (max(2, round((s[b] - s[a]) / passo) + 1) for a, b in (('x0', 'x1'), ('z0', 'z1'))); y, z, x = np.meshgrid(QUOTE, np.linspace(s['z0'], s['z1'], nz), np.linspace(s['x0'], s['x1'], nx), indexing='ij'); return np.stack([x, -z, y], -1).reshape(-1, 3), (nx, nz, len(QUOTE))


def centro(m, s):
    """Punto da cui guardare la stanza per i riflessi: libero attorno e vicino al centro."""
    x, z = np.meshgrid(np.linspace(s['x0'] + .5, s['x1'] - .5, 25), np.linspace(s['z0'] + .5, s['z1'] - .5, 25)); X = np.stack([x, -z, np.full_like(x, 1.5)], -1).reshape(-1, 3); rov, vic = m.dentro(X, 64); d = np.hypot(X[:, 0] - (s['x0'] + s['x1']) / 2, X[:, 1] + (s['z0'] + s['z1']) / 2); return X[(d + 4 * np.maximum(.7 - vic, 0) + 50 * (rov > .1)).argmin()]


def apri_calcolo(a):
    from cottura import Mondo
    I = json.load(open(os.path.join(a.lavoro, 'indice.json'))); stanze = leggi(os.path.join(a.lavoro, 'stanze.pkl')); d = leggi(os.path.join(a.lavoro, 'triangoli.pkl')); os.makedirs(os.path.join(a.lavoro, 'grezzo'), exist_ok=True); t0 = t = time.time()
    def passo(cosa): nonlocal t; print(f'{cosa}: {time.time() - t:.1f} s', flush=True); t = time.time(); return t - t0
    m = Mondo(d['tri'], [stanze[r]['lato'] for r in I['stanze']], d['luci'], d['canale'], d['passa'], d['cielo'], a.fili); v = os.path.join(a.lavoro, 'grezzo', 'verifica.npz'); os.path.exists(v) and os.path.getmtime(v) < os.path.getmtime(os.path.join(a.lavoro, 'triangoli.pkl')) and os.remove(v); m.verifica(file=v); passo('scena letta e punti verificati'); return I['stanze'], stanze, m, passo


def luce(a):
    nomi, stanze, m, passo = apri_calcolo(a); f = lambda r, q: os.path.join(a.lavoro, 'grezzo', f'{r}_{q}.npy'); volute = a.stanze.split(',') if a.stanze else nomi; valide = 0
    for i, r in enumerate(nomi):
        x = m.diretta(i, a.diretta)
        if r in volute: v, p, n = m.punti(i); valide += int((v == 1).sum()); np.save(f(r, 'val'), v); np.save(f(r, 'dove'), p); np.save(f(r, 'normali'), n.astype(np.float16)); np.save(f(r, 'diretta'), x.astype(np.float16))
    passo('luce diretta'); q = m.rimbalzi(a.giri, a.raggi_blocchi); np.save(os.path.join(a.lavoro, 'grezzo', 'blocchi.npy'), m.blocchi()); passo('rimbalzi, luce aggiunta da ogni giro ' + ' '.join(f'{x:.3f}' for x in q))
    for i, r in enumerate(nomi):
        if r in volute: np.save(f(r, 'rimbalzata'), m.rimbalzata(i, a.raggi, a.raggi_fini, maschera_fini(stanze[r], *m.forma(i))).astype(np.float16)); np.save(f(r, 'vertici'), nei_vertici(m, i, stanze[r], a.raggi_vertici, a.diretta).astype(np.float16)); t = passo(f'luce rimbalzata, {r}')
    m.chiudi(); print(f'luce finita in {t / 60:.1f} minuti, {valide / 1e6:.2f} milioni di punti buoni')


def nei_vertici(m, i, s, raggi, campioni):
    """Luce delle parti minute; i vertici chiusi dentro altre cose prendono quella del piu' vicino libero."""
    from scipy.spatial import cKDTree
    if not len(s['vX']): return np.zeros((0, 4, 3), np.float32)
    x, v = m.vertici(i, s['vX'], s['vN'], raggi, campioni); si, no = np.nonzero(v == 1)[0], np.nonzero(v != 1)[0]
    if len(si) and len(no): x[no] = x[si[cKDTree(s['vX'][si, 0]).query(s['vX'][no, 0])[1]]]
    return x


def sonde(a):
    """Dalla luce gia' calcolata (blocchi.npy): sonde e viste per i riflessi."""
    nomi, _, m, passo = apri_calcolo(a); m.metti_blocchi(np.load(os.path.join(a.lavoro, 'grezzo', 'blocchi.npy'))); M = scena.mappa(); lati = lambda k: [s[k] for s in M['stanze']]; P = {}
    for i, r in enumerate(nomi):
        s = next((s for s in M['stanze'] if s['id'] == r), None) or dict(x0=min(lati('x0')) - 7, x1=max(lati('x1')) + 7, z0=min(lati('z0')) - 7, z1=max(lati('z1')) + 7)
        X, n = griglia(s, a.sonda if r != FUORI else 2.); rov, vic = m.dentro(X); ok = (rov < .2) & (vic > .03)
        if r == FUORI: ok &= np.array([scena.stanza_in(M, x, -y, .2) is None for x, y in X[:, :2]])
        c = centro(m, s) if r != FUORI else np.array([s['x0'] + 3, -s['z0'] - 3, 1.5])
        P[r] = dict(n=n, scatola=[s['x0'], s['z0'], s['x1'], s['z1']], h=s.get('h', 4.), buone=ok, sh=m.sonde(i, X, a.raggi_sonde), centro=c, shc=m.sonde(i, c[None], a.raggi_sonde * 4)[0], viste=[m.vista(i, c, l, k, g) for l, k, g in RUVIDI])
    salva(os.path.join(a.lavoro, 'sonde.pkl'), P); passo(f'{sum(len(x["buone"]) for x in P.values())} sonde e viste per i riflessi'); m.chiudi()


# ------------------------------------------------------------------ 3. rifinisci
def stringi(x, S):
    """Luce 0..S -> 0..1 con piu' passi per il buio: lApri() in luci.js la riapre. Senza, nelle stanze scure con una lampada forte si vedono le fasce degli 8 bit."""
    return x / (.2 * S + .8 * np.minimum(x, S))


def srgb8(x, seme):
    """Colore lineare 0..1 -> sRGB a 8 bit; il resto dell'arrotondamento si sparge a caso, cosi' i passaggi morbidi non fanno fasce."""
    x = np.clip(x, 0, 1); y = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055) * 255; return (y + np.random.default_rng(seme).random(y.shape[:2] + (1,), np.float32)).clip(0, 255).astype(np.uint8)


def fogli_vertici(z, S):
    """Luce (n, 3) dei vertici -> tre fogli grigi a 8 bit: quanta ce n'e' (come stringi) e quote di rosso e di blu. Il webp tiene il colore a meta' risoluzione:
    con i colori veri un vertice accanto a uno rosso diventava rosa. Dove e' buio pesto il colore e' quello medio della stanza."""
    s = z.sum(1) / 3; tot = z.sum(0) / max(z.sum(), 1e-9); q = np.where(s[:, None] > 2e-4 * S, z / np.maximum(3 * s[:, None], 1e-12), tot); return [quadretti(srgb8(stringi(s, S)[None, :, None], 7)[0, :, 0] if S else np.zeros(len(z), np.uint8)), *(quadretti((q[:, k] * 255 + .5).astype(np.uint8)) for k in (0, 2))]


def quadretti(x):
    """(n,) -> immagine larga 512: ogni 64 vertici di fila un quadretto di 8x8, a serpentina. I vertici vicini restano vicini e la compressione regge."""
    n = -(-len(x) // 4096); y = np.concatenate([x, np.repeat(x[-1:], n * 4096 - len(x))]).reshape(n, 64, 8, 8); y[:, :, 1::2] = y[:, :, 1::2, ::-1]; return y.transpose(0, 2, 1, 3).reshape(n * 8, 512)


def maschera_fini(s, H, W):
    """Punti delle carte dei mobili: piccole, calcolate con molti raggi e lasciate stare dall'antirumore."""
    f = np.zeros((H, W), np.uint8)
    for x, y, w, h, mobile in s['zone']:
        if mobile: f[y:y + h, x:x + w] = 1
    return f


def pulita(G, r, s, pulisci):
    """I quattro strati di una stanza senza rumore e coi margini riempiti: (H, W, 4, 3)."""
    from cottura import riempi
    v = np.load(os.path.join(G, r + '_val.npy')); tot = 0; fini = maschera_fini(s, *v.shape)[..., None] > 0
    for q in ('diretta', 'rimbalzata'):
        x = riempi(np.load(os.path.join(G, f'{r}_{q}.npy')), v)
        for k in range(4):
            if x[:, :, k].any(): x[:, :, k] = np.where(fini, x[:, :, k], pulisci(x[:, :, k]))
        tot = tot + x
    return riempi(np.maximum(tot, 0), v), v


def rifinisci(a):
    from PIL import Image
    from antirumore import Antirumore
    I = json.load(open(os.path.join(a.lavoro, 'indice.json'))); stanze = leggi(os.path.join(a.lavoro, 'stanze.pkl')); G = os.path.join(a.lavoro, 'grezzo'); os.makedirs(a.uscita, exist_ok=True); f = os.path.join(a.lavoro, 'scale.json'); scale = json.load(open(f)) if os.path.exists(f) else {}; pulisci = Antirumore(a.fili); t0 = time.time(); peso = 0
    for r in (a.stanze.split(',') if a.stanze else I['stanze']):
        if not os.path.exists(os.path.join(G, r + '_rimbalzata.npy')) or not stanze[r]['zone']: continue
        t = time.time(); x, v = pulita(G, r, stanze[r], pulisci); np.save(os.path.join(G, r + '_finita.npy'), x.astype(np.float16)); y = np.load(os.path.join(G, r + '_vertici.npy')).astype(np.float32); e = scale[r] = {}; L0, L1 = (x[:, :, 0], y[:, 0]), (x[:, :, 1:].sum(2), y[:, 1:].sum(1))
        def scrivi(nome, im, q): nonlocal peso; p = os.path.join(a.uscita, f'{r}_{nome}.webp'); Image.fromarray(im[::-1]).save(p, 'WEBP', quality=q, method=6, exact=True); peso += os.path.getsize(p)
        for n, (k, z) in (('l0', L0), ('l1', L1)):
            m = np.concatenate([k.max(2)[v == 1], z.max(1)]); e[n] = float(min(m.max(), np.percentile(m, 99.9) * 1.5)) if m.size else 0.
            if e[n] > 1e-5: scrivi(n, srgb8(stringi(k, e[n]), 7), a.qualita)
            else: e[n] = 0.
        def quote(l): tot = np.maximum(sum(l), 1e-7); return np.stack([l[1] / tot, l[2] / tot, 0 * tot], -1)
        meta = lambda q: q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2).sum((1, 3)); l = [np.maximum(x[:, :, k] @ LUM, 0) for k in (1, 2, 3)]; m = quote([meta(q) for q in l]); mv = quote([np.maximum(y[:, k] @ LUM, 0) for k in (1, 2, 3)]); e['m'] = bool(m.max() > .02); e['v'] = len(y)
        if e['m']: scrivi('m', (m * 255 + .5).astype(np.uint8), 90)
        if len(y): scrivi('v', np.concatenate(fogli_vertici(L0[1], e['l0']) + fogli_vertici(L1[1], e['l1']) + [quadretti((mv[:, k] * 255 + .5).astype(np.uint8)) for k in (0, 1)])[::-1], 92)
        print(f'{r}: scale {e["l0"]:.3f} {e["l1"]:.3f}, {len(y)} vertici, {time.time() - t:.1f} s', flush=True); json.dump(scale, open(f, 'w'))
    print(f'texture della luce pronte in {time.time() - t0:.0f} s, {peso / 1e6:.2f} MB')


# ------------------------------------------------------------------ 4. esporta
BANCHI = 7; PIASTRELLA = (202, 132); LIVELLI = ((0, 0), (130, 0), (130, 66), (164, 66), (182, 66))  # posto dei cinque livelli di ogni vista, ciascuno con un punto di margine
ASSI = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)  # da Blender al gioco


def rgb9e5(x):
    """Alta gamma in 32 bit: tre mantisse da 9 e un esponente in comune (il formato RGB9_E5 delle schede video)."""
    x = np.clip(x, 0, 65408.); m = x.max(-1); e = np.maximum(np.floor(np.log2(np.maximum(m, 1e-20))), -16) + 16; e += np.floor(m / 2. ** (e - 24) + .5) >= 512; q = np.floor(x / 2. ** (e - 24)[..., None] + .5).astype(np.uint32); return q[..., 0] | q[..., 1] << 9 | q[..., 2] << 18 | e.astype(np.uint32) << 27


def con_margine(x):
    """Un punto di margine attorno a una carta ottaedrica: oltre il bordo c'e' lo stesso bordo, rovesciato."""
    n = len(x); y = np.empty((n + 2, n + 2) + x.shape[2:], x.dtype); y[1:-1, 1:-1] = x; y[1:-1, 0], y[1:-1, -1], y[0, 1:-1], y[-1, 1:-1] = x[::-1, 0], x[::-1, -1], x[0, ::-1], x[-1, ::-1]; y[0, 0], y[0, -1], y[-1, 0], y[-1, -1] = x[-1, -1], x[-1, 0], x[0, -1], x[0, 0]; return y


def armoniche(sh):
    """(..., 9, 3) momenti per colore -> media RGB, direzione media (luminanza, assi del gioco, lunga 0..1), secondo ordine (xx, zz, xy, xz, yz del gioco)."""
    A = sh[..., 0, :]; B = sh[..., 1:, :] @ LUM / np.maximum(A @ LUM, 1e-9)[..., None]; return A, np.stack([B[..., 0], B[..., 2], -B[..., 1]], -1), np.stack([B[..., 3], B[..., 4], B[..., 6], -B[..., 5], -B[..., 7]], -1)


def aria(P, nomi):
    """Sonde in una texture 3D (mezza precisione): stanze affiancate, 7 banchi da 4 quote: media L0; direzione L0 e quota del gruppo 1; media L1 e quota del gruppo 2; direzione L1;
    secondo ordine di L0 (4 numeri su 5), di L1 (4 su 5), il quinto di tutti e due."""
    from scipy.ndimage import convolve
    ordine = sorted(nomi, key=lambda r: -P[r]['n'][1]); largo = max(48, max(P[r]['n'][0] for r in nomi)); x = y = riga = 0; posti = {}
    for r in ordine:
        nx, nz, _ = P[r]['n']
        if x + nx > largo: x, y, riga = 0, y + riga, 0
        posti[r] = (x, y, nx, nz); x += nx; riga = max(riga, nz)
    T = np.zeros((4 * BANCHI, y + riga, largo, 4), np.float32); K = np.ones((1, 3, 3)); K3 = np.zeros((3, 3, 3)); K3[1] = 1; K3[0, 1, 1] = K3[2, 1, 1] = .25
    for r in nomi:
        nx, nz, ny = P[r]['n']; sh = P[r]['sh'].reshape(ny, nz, nx, -1).astype(np.float64); ok = P[r]['buone'].reshape(ny, nz, nx); sh[~ok] = 0; w = ok.astype(float)
        while ok.any() and not (w > 0).all():  # sonde chiuse nei muri e nei mobili: prendono la luce delle vicine
            v = w > 0; n = convolve(v.astype(float), K3, mode='constant'); f = ~v & (n > 0); sh[f] = np.stack([convolve(sh[..., k], K3, mode='constant')[f] for k in range(sh.shape[-1])], -1) / n[f][:, None]; w[f] = 1
        sh = sh.reshape(ny, nz, nx, 4, 9, 3); u = sh[..., 1:, :, :].sum(3); A0, B0, C0 = armoniche(sh[..., 0, :, :]); A1, B1, C1 = armoniche(u); l = np.maximum(A1 @ LUM, 1e-9); x, y = posti[r][:2]
        for banco, (rgb, alfa) in enumerate(((A0, 0), (B0, sh[..., 2, 0, :] @ LUM / l), (A1, sh[..., 3, 0, :] @ LUM / l), (B1, 0), (C0[..., :3], C0[..., 3]), (C1[..., :3], C1[..., 3]), (np.stack([C0[..., 4], C1[..., 4], 0 * l], -1), 0))): T[banco * 4:banco * 4 + 4, y:y + nz, x:x + nx, :3] = rgb; T[banco * 4:banco * 4 + 4, y:y + nz, x:x + nx, 3] = alfa
    return T.astype(np.float16), posti


def viste(P, nomi):
    """Le viste a 360 gradi delle stanze (L0 e L1) in una texture sola."""
    pw, ph = PIASTRELLA; n = 2 * len(nomi); T = np.zeros((-(-n // 4) * ph, 4 * pw, 3))
    for i, r in enumerate(nomi):
        for (x, y), v in zip(LIVELLI, P[r]['viste']):
            for k, im in enumerate((v[:, :, 0], v[:, :, 1:].sum(2))): t = 2 * i + k; b = con_margine(im); X, Y = t % 4 * pw + x, t // 4 * ph + y; T[Y:Y + len(b), X:X + len(b)] = b
    return rgb9e5(T)


def famiglie(D):
    """I materiali con le stesse texture diventano uno solo: tinta e ruvidezza passano nei vertici e si disegnano in un colpo. Ritorna (materiali, nome -> indice, nome -> (tinta, ruvidezza))."""
    gruppi, M, im, tinte = {}, [], {}, {}
    for n, d in D.items(): gruppi.setdefault(tuple(str(d.get(k)) for k in ('colore', 'normale', 'normaleForza', 'orm', 'metallo', 'doppio', 'suono')) if d.get('alfa', 'no') == 'no' and not max(d.get('emissivo') or [0]) else n, []).append(n)
    for l in gruppi.values():
        for n in l: im[n] = len(M)
        d = {**D[l[0]], 'nome': l[0]}
        if len(l) > 1: tinte.update({n: (D[n].get('tinta') or [1, 1, 1], D[n].get('ruvido', 1.)) for n in l}); d.update(nome='+'.join(l), tinta=[1, 1, 1], ruvido=1.)
        M.append(d)
    return M, im, tinte


def media(d, base):
    """Colore medio (lineare) di un materiale: serve alla sagoma delle stanze che si specchia nel pavimento."""
    from PIL import Image
    if not d.get('colore'): return d.get('tinta') or [1, 1, 1]
    x = np.asarray(Image.open(os.path.normpath(os.path.join(base, d['colore']))).convert('RGB').resize((64, 64), Image.BOX), float) / 255; return [round(float(a * b), 4) for a, b in zip(np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).mean((0, 1)), d.get('tinta') or [1, 1, 1])]


MODI = dict(pos=1, nor=1, uv=1, uv1=1, col=1, vl=2, idx=2, idb=2, ids=2)


def scrivi_pacco(file, x):
    """Un JSON con la descrizione e tutti i numeri in un blocco solo compresso (`b`); lo apre leggiPacco() in luci.js. Al posto di ogni tabella c'e' {"$": [dove, righe, tipo, colonne, modo]}:
    byte divisi per posto; modo 1 = differenze fra una riga e la precedente, 2 = differenze fra numeri di fila col segno in fondo, 0 = com'e'."""
    pezzi, n = [], 0
    def tabella(x, modo):
        nonlocal n; x = np.ascontiguousarray(x); x = x.reshape(len(x), -1); y = x
        if modo == 1: y = np.diff(x, axis=0, prepend=x[:1] * 0)
        if modo == 2: k = x.itemsize * 8; d = np.diff(x.reshape(-1), prepend=x.dtype.type(0)).view(f'i{x.itemsize}'); y = ((d << 1) ^ (d >> k - 1)).view(x.dtype).reshape(x.shape)
        pezzi.append(np.ascontiguousarray(y).view(np.uint8).reshape(len(x), -1).T.tobytes()); n += len(pezzi[-1]); return {'$': [n - len(pezzi[-1]), len(x), x.dtype.str[1:], x.shape[1], modo]}
    def giro(v, k=''): return tabella(v, MODI.get(k, 0)) if isinstance(v, np.ndarray) else {q: giro(w, k if q == 'b' else q) for q, w in v.items()} if isinstance(v, dict) else [giro(w, k) for w in v] if isinstance(v, list) else v
    x = giro(x); x['b'] = base64.b64encode(zlib.compress(b''.join(pezzi), 9)).decode()
    with open(file, 'w') as f: json.dump(x, f, separators=(',', ':'))


def a_scacchi(x):
    """Posizioni a 16 bit su una griglia uguale per tutte le maglie delle stanze (2^-11 m, il doppio se non ci sta): i vertici in comune fra due materiali cadono nello stesso punto e fra un muro e l'altro non restano fessure."""
    lo, hi = x.min(0), x.max(0); k = 2. ** max(-11, np.ceil(np.log2(max((hi - lo).max(), 1e-3) / 65534))); o = np.floor(lo / k); return dict(b=(np.round(x / k) - o).astype(np.uint16), o=(o * k).tolist(), s=[k] * 3)


def stretti(x):
    """Numeri a 16 bit su tutto il loro intervallo."""
    from esporta import _quant16
    q, o, s = _quant16(x); return dict(b=q, o=[float(f'{y:.7g}') for y in o], s=[float(f'{y:.9g}') for y in s])


def pezzo(m, P, N, U, luce, C, extra, bordo=False):
    """Una maglia da triangoli sciolti (T, 3, …): posizioni e coordinate a 16 bit come in esporta.py. `uv1` = posto nella carta della luce e `vl` = vertice della luce piu' uno (0 = sta nella carta), da luce = (uv1, iv);
    `col` = colore dei vertici (tinta per sporco, mezza ruvidezza); gli indici di due versioni con meno triangoli: `idb` per le stanze lontane e le qualita' basse (muri e pavimenti, `bordo`, restano interi), `ids` per ombre e specchio."""
    from cottura import semplifica
    from esporta import in_gioco
    u1, iv = luce or (None, None); T = len(P); isole = np.concatenate([U, np.full((T, 3, 2), -1.) if u1 is None else np.where(np.isfinite(u1), u1, -1)], 2); A = [P.reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), None if u1 is None else np.nan_to_num(u1).reshape(-1, 2), None if iv is None else iv.reshape(-1, 1) + 1, None if C is None else np.round(np.clip(C.reshape(-1, 4), 0, 1) * 255).astype(np.uint8)]; indici = dict(idx=np.arange(T * 3))
    for k, quota, errore, largo in (('idb', .35, .005, .3), ('ids', .12, .015, .6)):
        if not luce or T <= 40 or (bordo and k == 'idb'): continue
        a, t, l = (x.reshape(-1) for x in semplifica(P, N, isole, quota, errore, largo, bordo)); indici[k] = len(A[0]) + np.arange(len(a)); A = [None if x is None else np.concatenate([x, x[q]]) for x, q in zip(A, (a, a, t, l, l, a))]
    K = np.concatenate([np.round(x * p).astype(np.int64) for x, p in zip(A, (1e5, 200, 65536, 256 if u1 is not None and u1.size and np.nanmax(u1, initial=0) > 2 else 65536 * 8, 1, 1)) if x is not None], 1); _, primo, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); o = np.argsort(primo); nuovo = np.empty(len(o), np.int64); nuovo[o] = np.arange(len(o)); inv = nuovo[inv.reshape(-1)]; sel = primo[o]; nv = len(sel)
    p = in_gioco(A[0][sel]).astype(float); n = np.clip(np.round(in_gioco(A[1][sel]) * 127), -127, 127).astype(np.int8); r = dict(m=m, v=nv, pos=a_scacchi(p) if bordo else stretti(p), nor=n, uv=stretti(A[2][sel].astype(float) * [1, -1] + [0, 1]))
    if u1 is not None and np.isfinite(u1).any(): r['uv1'] = stretti(A[3][sel].astype(float))
    if iv is not None and iv.max(initial=-1) >= 0: q = A[4][sel, 0]; r['vl'] = q.astype(np.uint32 if q.max() > 65535 else np.uint16)
    if C is not None: r['col'] = A[5][sel]
    for k, i in indici.items(): r[k] = inv[i].astype(np.uint32 if nv > 65535 else np.uint16)
    r.update(extra or {}); return r


def nel_gioco(M): return ASSI @ np.asarray(M, float) @ np.linalg.inv(ASSI)


def righe(M): return [float(f'{x:.6g}') for x in nel_gioco(M)[:3].reshape(-1)]


def esporta(a):
    """Geometria (una maglia per stanza e materiale; i modelli ripetuti una volta sola, con le loro copie), oggetti mobili, sonde, viste, indice."""
    import esporta as tdn
    from collections import Counter, defaultdict
    t0 = time.time(); I = json.load(open(os.path.join(a.lavoro, 'indice.json'))); pezzi = leggi(os.path.join(a.lavoro, 'pezzi.pkl')); stanze = leggi(os.path.join(a.lavoro, 'stanze.pkl')); P = leggi(os.path.join(a.lavoro, 'sonde.pkl')); scale = json.load(open(os.path.join(a.lavoro, 'scale.json'))); nomi, luci, D = I['stanze'], I['luci'], I['materiali']; U = a.uscita; os.makedirs(U, exist_ok=True)
    if a.stanze: nomi = [r for r in nomi if r in a.stanze.split(',') + [FUORI]]; pezzi = [p for p in pezzi if p['stanza'] in nomi]  # solo un pezzo di ospedale, per prova
    usati = sorted({p['mat'][k] for p in pezzi for k in np.unique(p['m'])}); mats, im, tinte = famiglie({n: D[n] for n in usati})
    for d in mats:
        for k in ('colore', 'normale', 'orm', 'emissiva'):
            f = d.get(k) and os.path.normpath(os.path.join(scena.GIOCO, 'assets', 'mondo', d[k]))
            for _ in range(60):  # un file vuoto lo sta riscrivendo qualcun altro: si aspetta
                if not f or not os.path.exists(f) or os.path.getsize(f): break
                time.sleep(2)
            if f and not os.path.exists(f): print(f'texture che manca, tolta dal materiale {d["nome"]}: {d[k]}'); d[k] = None
            elif f and os.path.isabs(d[k]): n = 'm_' + os.path.splitext(os.path.basename(f))[0] + '.webp'; tdn.texture(f, os.path.join(U, n), a.lato_texture); d[k] = n
        d['media'] = media(d, os.path.join(scena.GIOCO, 'assets', 'mondo'))
    gruppi_neon = np.array([l['gruppo'] for l in luci] + [-9]); stato = lambda p: gruppi_neon[np.where(p['acceso'] < 0, len(luci), p['acceso'])]  # di ogni triangolo: gruppo del neon, -9 se non e' il vetro di una lampada
    modelli, chiavi = [], {}
    def vero(p, s): e = p['acceso'][s] != -1; v = p.get('vero', p['acceso'] * 0. + 1)[s]; return dict(sp=round(float(v[e].mean()), 2)) if e.any() and v[e].mean() > 1.05 else {}  # quanto e' piu' forte la lampada vista nello specchio
    def vernice(p, s, m):  # colore dei vertici dei triangoli s: None se non serve
        t, r = tinte.get(p['mat'][m], (None, 1.)); c = None if p['C'] is None else p['C'][s]
        return None if (t is None and c is None) or D[p['mat'][m]].get('alfa', 'no') != 'no' else np.concatenate([(np.ones((s.sum(), 3, 3)) if c is None else c) * (t or [1, 1, 1]), np.full((s.sum(), 3, 1), r / 2)], -1)
    def modello(ch, p, luce=None):  # la prima volta che si incontra un modello lo mette in elenco; `luce`: carta e vertici come se la copia fosse la prima e stesse nell'angolo
        if ch in chiavi: return chiavi[ch]
        g = stato(p); L = []
        for m in np.unique(p['m']):
            for acc in (False, True):
                s = (p['m'] == m) & ((g != -9) == acc)
                if s.any(): L.append(pezzo(im[p['mat'][m]], p['P'][s], p['N'][s], p['U'][s], luce and (luce[0][s], luce[1][s]), vernice(p, s, m), dict(acc=1, **vero(p, s)) if acc else vero(p, s)))
        chiavi[ch] = len(modelli); modelli.append(L); return chiavi[ch]
    T, posti = aria(P, nomi); stanza, tri, peso = {}, Counter(), 0
    for i, r in enumerate(nomi):
        LW, LH = stanze[r]['lato']; gruppi, copie = defaultdict(list), []
        for p in pezzi:
            if p['stanza'] != r or p['tipo'] == 'mobile': continue
            g, c = stato(p), p.get('posto'); tri[r] += len(g)
            if c:
                ch, x, y, giro, base = c; u = p['uv1'] - [x, y]; copie.append([modello(ch, p, (u[..., ::-1] if giro else u, np.where(p['iv'] < 0, -1, p['iv'] - base))), righe(p['M']), int(x), int(y), int(giro), int(g[g != -9][0]) if (g != -9).any() else -9, base]); continue
            Q = scena.nel_mondo(p); dec = p['tipo'] == 'decalco'; iv = p.get('iv', np.full((len(g), 3), -1))
            for m in np.unique(p['m']):
                for k in np.unique(g[p['m'] == m]): s = (p['m'] == m) & (g == k); gruppi[(im[p['mat'][m]], int(k), dec)].append([q[s] for q in Q] + [p['uv1'][s] / [LW, -LH] + [0, 1], iv[s], vernice(p, s, m), vero(p, s)])
        L = []
        for (m, k, dec), v in sorted(gruppi.items()):
            q, n, u, u1, iv = (np.concatenate([x[k] for x in v]) for k in range(5)); c = None if all(x[5] is None for x in v) else np.concatenate([np.full((len(x[0]), 3, 4), [1, 1, 1, .5]) if x[5] is None else x[5] for x in v]); nt = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); giu = (nt[:, 2] > .99 * np.linalg.norm(nt, axis=1)) & (np.abs(q[..., 2]).max(1) < .02); e = {} if k == -9 else dict(g=k)
            for x in v: e.update(x[6])
            if dec: e['dec'] = 1
            if area(q[giu]).sum() > (.01 if dec else .3): e['pav'] = 1
            L.append(pezzo(m, q, n, u, (u1, iv), c, e, bordo=True))
        s = P[r]; (A0, B0, _), (A1, B1, _) = armoniche(s['shc'][0]), armoniche(s['shc'][1:].sum(0)); c = s['centro']; e = scale.get(r, dict(l0=0., l1=0., m=False, v=0)); sf = [max([l['sf'] for l in luci if l['stanza'] == r and l['gruppo'] == g and l['strato'] == 'L1'], default=0.) for g in range(3)]; num = lambda *v: [round(float(x), 5) for x in v]
        stanza[r] = dict(scatola=num(*s['scatola']), h=s['h'], lato=[LW, LH], l0=e['l0'], l1=e['l1'], m=e['m'], v=e['v'], autonoma=r in I['autonome'], centro=num(c[0], c[2], -c[1]), c0=num(*B0, A0 @ LUM), c1=num(*B1, A1 @ LUM), posto=list(posti[r]), sf=sf, geo=f'geo_{r}.json' if L else None, copie=copie)
        if L: scrivi_pacco(os.path.join(U, f'geo_{r}.json'), dict(pezzi=L))
    mobili = {}
    for p in pezzi:
        if p['tipo'] != 'mobile': continue
        nome, MR, e = p['radice']; R = MR.copy(); R[:3, :3] /= np.linalg.norm(R[:3, :3], axis=0); G = nel_gioco(R); o = mobili.setdefault(nome, dict(n=nome, s=p['stanza'], p=[round(float(x), 5) for x in G[:3, 3]], r=[round(float(x), 7) for x in tdn._quat(G[:3, :3])], e=e, parti=[])); o['parti'].append([modello(('mobile', p['chiave']), p), righe(np.linalg.inv(R) @ p['M'])]); tri['mobili'] += len(p['P'])
    V = viste(P, nomi); scrivi = lambda n, x: json.dump(x, open(os.path.join(U, n), 'w'), separators=(',', ':'), ensure_ascii=False); gen = next((x for x in scena.mappa()['luci'] if x['stanza'] == 'caldaia'), None)
    scrivi_pacco(os.path.join(U, 'luce.json'), dict(sonde=dict(n=[T.shape[2], T.shape[1]], y=[float(QUOTE[0]), float(QUOTE[1] - QUOTE[0])], v=T.view(np.uint16).reshape(-1, 4)), viste=dict(n=[V.shape[1], V.shape[0]], v=V.reshape(-1, 1)))); scrivi_pacco(os.path.join(U, 'modelli.json'), dict(modelli=modelli))
    scrivi('mondo.json', dict(formato='tdn-mondo', ordine=nomi, luce='luce.json', modelli='modelli.json', generatore=[gen['x'], gen['z']] if gen else [0, 0], passaggi=[dict(id=o['id'], tra=[t or FUORI for t in o['tra']], **{k: o[k] for k in ('asse', 'x', 'z', 'l', 'h', 'd')}) for o in scena.mappa()['aperture'] if all((t or FUORI) in nomi for t in o['tra'])], stanze=stanza, materiali=mats, mobili=list(mobili.values())))
    F = [x for x in os.listdir(U)]; peso = sum(os.path.getsize(os.path.join(U, x)) for x in F); print(f'esportati {sum(tri.values())} triangoli ({len(modelli)} modelli ripetuti o mobili, {sum(len(s["copie"]) for s in stanza.values())} copie, {len(mobili)} oggetti mobili) in {time.time() - t0:.1f} s; {len(F)} file, {peso / 1e6:.2f} MB')
    for x in sorted(F, key=lambda x: -os.path.getsize(os.path.join(U, x)))[:12]: print(f'   {os.path.getsize(os.path.join(U, x)) / 1e3:8.0f} KB  {x}')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = p.add_subparsers(dest='passo', required=True)
    q = sp.add_parser('prepara'); q.add_argument('scena'); q.add_argument('lavoro'); q.add_argument('--densita', type=float, default=40.)
    q = sp.add_parser('luce'); q.add_argument('lavoro'); q.add_argument('--stanze', default=''); q.add_argument('--fili', type=int, default=2)
    for n, v in dict(diretta=64, giri=6, raggi_blocchi=128, raggi=256, raggi_fini=512, raggi_vertici=384).items(): q.add_argument('--' + n, type=int, default=v)
    q = sp.add_parser('sonde'); q.add_argument('lavoro'); q.add_argument('--fili', type=int, default=2); q.add_argument('--raggi_sonde', type=int, default=2048); q.add_argument('--sonda', type=float, default=.5)
    q = sp.add_parser('rifinisci'); q.add_argument('lavoro'); q.add_argument('uscita'); q.add_argument('--stanze', default=''); q.add_argument('--fili', type=int, default=2); q.add_argument('--qualita', type=int, default=94)
    q = sp.add_parser('esporta'); q.add_argument('lavoro'); q.add_argument('uscita'); q.add_argument('--stanze', default=''); q.add_argument('--lato_texture', type=int, default=1024)
    a = p.parse_args(); globals()[a.passo](a)
