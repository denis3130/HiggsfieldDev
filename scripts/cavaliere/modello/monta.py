# monta.py: dalle parti e dalle mosse al personaggio pronto. python monta.py [cavaliere|spento] [lato=2048] [ss=1] [solo=maglia]
#   -> ws/<nome>.glb (tutto dentro: da consegnare) e gioco/assets/<nome>/{<nome>.json, mosse.json, A_colore.webp, ...} (per il gioco e l'artifact)
import os, sys, json, glob, time, base64
import numpy as np, cv2
import parti_io as IO, integra as I, scheletro as SC, glb
CAV = I.CAV
def _geo(a, b): return np.degrees(2 * np.arccos(np.clip(np.abs((a * b).sum(-1)), 0, 1)))
def _slerp(a, b, t): c = (a * b).sum(-1, keepdims=True); b = np.where(c < 0, -b, b); c = np.abs(c).clip(-1, 1); o = np.arccos(c); s = np.sin(o); k = s < 1e-5; t = np.asarray(t)[:, None]; r = np.where(k, a * (1 - t) + b * t, (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.where(k, 1, s)); return r / np.linalg.norm(r, axis=1, keepdims=True)
def _dirada(q, tol, posiz=False):
    """meno chiavi possibile con errore sotto tol (gradi, o metri per le posizioni). Ritorna gli indici da tenere"""
    T = len(q); err = (lambda a, b: np.linalg.norm(a - b, axis=-1)) if posiz else _geo; mix = (lambda a, b, t: a * (1 - t[:, None]) + b * t[:, None]) if posiz else _slerp
    if err(q, np.broadcast_to(q[0], q.shape)).max() < tol: return np.array([0])
    tieni = [0]; i = 0
    while i < T - 1:
        lo, j = i + 1, min(T - 1, i + 8)
        while j > lo:
            t = np.arange(1, j - i) / (j - i)
            if err(mix(np.broadcast_to(q[i], (len(t), q.shape[1])), np.broadcast_to(q[j], (len(t), q.shape[1])), t), q[i + 1:j]).max() < tol: break
            j -= 1
        tieni.append(j); i = j
    return np.array(tieni)
def mosse(S, tieni=lambda n: True):
    """legge ws/mosse/*.npz: ({nome: (fps, {osso: (indici, q)}, {osso: (indici, p)})}, metadati). Le tracce uguali al riposo si buttano"""
    LOC = {n: S['R'][n] if S['genitore'][n] is None else S['R'][S['genitore'][n]].T @ S['R'][n] for n in S['nomi']}; C, J = {}, {}; tot = 0
    # le mosse delle fiale per ultime: rifanno Cura e Accendi di fuoco.npz, e vince chi arriva dopo
    for f in sorted(glob.glob(os.path.join(CAV, 'ws/mosse/*.npz')), key=lambda f: (os.path.basename(f).startswith('fiale'), f)):
        g = os.path.basename(f)[:-4]
        if g.startswith(('_', '.')): continue
        j = json.load(open(f[:-4] + '.json')); Z = np.load(f)
        for n, m in j.items():
            if not tieni(n): continue
            if n in C: print(f'  {n}: ora da {g}')
            Q, Po = {}, {}
            for k in Z.files:
                a, tipo, o = k.split('|')
                if a != n or o not in LOC: continue
                v = Z[k].astype(float)
                if tipo == 'q':
                    v = glb.continui(v); r = glb.quat(LOC[o])
                    if _geo(v, np.broadcast_to(r, v.shape)).max() < .03: continue
                    dita = any(x in o for x in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')); i = _dirada(v, .5 if dita else .10); Q[o] = (i, v[i]); tot += len(i)
                else: i = _dirada(v, .0004, True); Po[o] = (i, v[i])
            C[n] = (m['fps'], Q, Po); J[n] = {k: v for k, v in m.items() if k != 'fps'}
    print(f'  {len(C)} mosse, {tot} chiavi'); return C, J
def metti_clip(G, C):
    tempi = {}
    def t(idx, fps):
        k = (tuple(idx), fps)
        if k not in tempi: tempi[k] = G.acc((np.asarray(idx) / fps).astype(np.float32), 'SCALAR', minmax=True)
        return tempi[k]
    G.j.setdefault('animations', [])
    for n, (fps, Q, Po) in C.items():
        an = dict(name=n, channels=[], samplers=[])
        def canale(o, via, A, tipo, norm, i): an['samplers'].append(dict(input=t(i, fps), output=G.acc(A, tipo, norm=norm), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=G.ossa[o], path=via)))
        for o, (i, q) in Q.items(): canale(o, 'rotation', np.round(q * 32767).astype(np.int16), 'VEC4', True, i)
        for o, (i, p) in Po.items(): canale(o, 'translation', p.astype(np.float32), 'VEC3', False, i)
        G.j['animations'].append(an)
def _sfoltisci(prim, rapporto, errore):
    """prim: [(nome, P, N, U, F)] -> nuovi indici con circa rapporto*triangoli (meshoptimizer via node)"""
    import tempfile, subprocess; d = tempfile.mkdtemp(dir=os.path.join(CAV, 'ws')); L = []
    for i, (n, P, N, U, F) in enumerate(prim): b = os.path.join(d, str(i)); P.astype('<f4').tofile(b + 'p'); np.c_[N, U * 6].astype('<f4').tofile(b + 'a'); F.astype('<u4').tofile(b + 'i'); L.append(dict(nome=n, pos=b + 'p', att=b + 'a', indici=b + 'i', uscita=b + 'o', k=5, pesi=[.35, .35, .35, .6, .6], rapporto=rapporto, errore=errore))
    json.dump(L, open(os.path.join(d, 'l.json'), 'w')); print(subprocess.run(['node', 'sfoltisci.mjs', os.path.join(d, 'l.json')], cwd=os.path.join(CAV, 'banco/attrezzi'), capture_output=True, text=True, check=True).stdout.strip()); o = [np.fromfile(l['uscita'], '<u4') for l in L]; import shutil; shutil.rmtree(d); return o
def per_gioco(via_glb, uscita, clip=True, rapporto=None, errore=.02):
    """dal GLB completo al json per il gioco: niente immagini, normali a 16 bit, UV a 16 bit, indici corti. rapporto: versione leggera (0..1 dei triangoli)"""
    j, acc = glb.leggi(via_glb); G = glb.GLB('Cavaliere'); G.j['nodes'] = j['nodes']; G.j['scenes'] = j['scenes']; G.j['extensionsUsed'] = G.j['extensionsRequired'] = ['KHR_mesh_quantization']; vecchi = {}
    def copia(i, **k):
        if i not in vecchi: a = j['accessors'][i]; A = acc(i); A = np.round(A * 32767).astype(np.int16) if a.get('normalized') and a['componentType'] == 5122 else A; vecchi[i] = G.acc(np.ascontiguousarray(A), a['type'], norm=a.get('normalized', False), minmax='min' in a, **k)
        return vecchi[i]
    def passo(A, tipo, b):
        i = G.acc(A, tipo, 34962, norm=True); 
        if b: G.j['bufferViews'][-1]['byteStride'] = b
        return i
    if rapporto: tutte = [(m['name'], acc(p['attributes']['POSITION']), acc(p['attributes']['NORMAL']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1)) for m in j['meshes'] for p in m['primitives']]; nuovi = iter(_sfoltisci(tutte, rapporto, errore))
    for m in j['meshes']:
        pr = []
        for p in m['primitives']:
            if rapporto:
                a = p['attributes']; F = next(nuovi); u, F = np.unique(F, return_inverse=True); g = lambda k: acc(a[k])[u]; N4 = np.zeros((len(u), 4), np.int16); N4[:, :3] = np.round(g('NORMAL') * 32767); k = G.vista(N4.tobytes(), 34962); G.j['bufferViews'][k]['byteStride'] = 8; G.j['accessors'].append(dict(bufferView=k, componentType=5122, count=len(u), type='VEC3', normalized=True)); iN = len(G.j['accessors']) - 1
                pr.append(dict(attributes=dict(POSITION=G.acc(g('POSITION').astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=iN, TEXCOORD_0=G.acc(np.round(np.clip(g('TEXCOORD_0'), 0, 1) * 65535).astype(np.uint16), 'VEC2', 34962, norm=True), JOINTS_0=G.acc(g('JOINTS_0').astype(np.uint8), 'VEC4', 34962), WEIGHTS_0=G.acc(np.round(g('WEIGHTS_0') * 255).astype(np.uint8), 'VEC4', 34962, norm=True)), indices=G.acc(F.reshape(-1).astype(np.uint16 if F.max() < 65535 else np.uint32), 'SCALAR', 34963), material=p['material'])); continue
            a = p['attributes']; U = acc(a['TEXCOORD_0']); N = acc(a['NORMAL']); N4 = np.zeros((len(N), 4), np.int16); N4[:, :3] = np.round(N * 32767); k = G.vista(N4.tobytes(), 34962); G.j['bufferViews'][k]['byteStride'] = 8; G.j['accessors'].append(dict(bufferView=k, componentType=5122, count=len(N), type='VEC3', normalized=True)); iN = len(G.j['accessors']) - 1
            W = np.round(acc(a['WEIGHTS_0']) * 255).astype(np.uint8); F = acc(p['indices']).reshape(-1)
            pr.append(dict(attributes=dict(POSITION=copia(a['POSITION'], target=34962), NORMAL=iN, TEXCOORD_0=passo(np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16), 'VEC2', 0), JOINTS_0=copia(a['JOINTS_0'], target=34962), WEIGHTS_0=G.acc(W, 'VEC4', 34962, norm=True)), indices=G.acc(F.astype(np.uint16 if F.max() < 65535 else np.uint32), 'SCALAR', 34963), material=p['material']))
        G.j['meshes'].append(dict(name=m['name'], primitives=pr))
    for m in j['materials']: G.j['materials'].append(dict(name=m['name'], pbrMetallicRoughness=dict(metallicFactor=1., roughnessFactor=1.), **({'emissiveFactor': [1, 1, 1]} if 'emissiveTexture' in m else {})))
    G.j['skins'] = [dict(j['skins'][0], inverseBindMatrices=copia(j['skins'][0]['inverseBindMatrices']))]
    if clip and j.get('animations'): G.j['animations'] = [dict(name=a['name'], channels=a['channels'], samplers=[dict(input=copia(s['input']), output=copia(s['output']), interpolation='LINEAR') for s in a['samplers']]) for a in j['animations']]
    os.makedirs(os.path.dirname(uscita), exist_ok=True); G.salva_json(uscita + '.tmp'); os.replace(uscita + '.tmp', uscita); print(f'  {uscita}: {os.path.getsize(uscita) / 1e6:.1f} MB'); return uscita
def _dimezza(im, tipo, normale=None):
    """metà lato: la normale si fa media e si rimette lunga uno; dove la media l'accorcia (dettagli che spariscono) la ruvidità sale, così il metallo da lontano non diventa plastica lucida"""
    lato = im.shape[0] // 2; a = cv2.resize(im, (lato, lato), interpolation=cv2.INTER_AREA)
    if tipo != 'normale' and normale is None: return a
    n = cv2.resize((im if tipo == 'normale' else normale).astype(np.float32) / 127.5 - 1, (lato, lato), interpolation=cv2.INTER_AREA); l = np.linalg.norm(n, axis=2, keepdims=True)
    if tipo == 'normale': return ((n / np.maximum(l, 1e-6) * .5 + .5) * 255 + .5).clip(0, 255).astype(np.uint8)
    r = a[..., 1].astype(np.float32) / 255; a = a.copy(); a[..., 1] = (np.sqrt(np.clip(r * r + .9 * np.clip(1 - l[..., 0] ** 2, 0, .5), 0, 1)) * 255 + .5).astype(np.uint8); return a                                   # BGR: il verde è la ruvidità
def immagini(nome, lato_a=None, q=dict(colore=88, orm=86, normale=90, luce=86), fogli='[A-Z]'):
    d = os.path.join(CAV, 'gioco/assets', nome); os.makedirs(d, exist_ok=True); tot = 0
    def una(f):
        fo, tipo = os.path.basename(f)[len(nome) + 1:-4].split('_'); im = cv2.imread(f); fn = f.replace('_orm.png', '_normale.png'); nn = cv2.imread(fn) if tipo == 'orm' and os.path.exists(fn) else None; k = 0
        for a, suff in ((im, ''), (_dimezza(im, tipo, nn), '_m')):                                                                   # _m: metà risoluzione, per il telefono e il nemico
            u = os.path.join(d, f'{fo}_{tipo}{suff}.webp'); cv2.imwrite(u + '.webp', a, [cv2.IMWRITE_WEBP_QUALITY, q[tipo]]); os.replace(u + '.webp', u); k += 0 if suff else os.path.getsize(u)
        return k
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as po: tot = sum(po.map(una, sorted(glob.glob(os.path.join(CAV, f'ws/{nome}_{fogli}_*.png')))))
    for u in glob.glob(os.path.join(d, '[A-Z]_luce*.webp')):                                                                                   # mappa dei ceri di un montaggio vecchio
        if not os.path.exists(os.path.join(CAV, f'ws/{nome}_{os.path.basename(u)[0]}_luce.png')): os.remove(u)
    print(f'  immagini {tot / 1e6:.1f} MB')
def cavaliere(lato=2048, ss=1, solo_maglia=False, pezzi=None, nome='cavaliere', tieni=lambda n: not n.startswith('E_')):
    t0 = time.time(); S = SC.costruisci(); P = pezzi if pezzi is not None else IO.altri(()); print(len(P), 'pezzi'); C, J = mosse(S, tieni); via = os.path.join(CAV, 'ws', nome); vero = I.glb.GLB.salva
    def salva(G, v): metti_clip(G, C); return vero(G, v)                                                                               # le clip entrano nel GLB appena prima di scriverlo
    I.glb.GLB.salva = salva
    try: rap = I.integra(P, via, lato=lato, ss=ss, S=S, solo_maglia=solo_maglia)
    finally: I.glb.GLB.salva = vero
    per_gioco(via + '.glb', os.path.join(CAV, 'gioco/assets', nome, nome + '.json')); per_gioco(via + '.glb', os.path.join(CAV, 'gioco/assets', nome, nome + '_leggero.json'), clip=False, rapporto=.45); json.dump(J, open(os.path.join(CAV, 'gioco/assets', nome, 'mosse.json'), 'w'), separators=(',', ':'))
    if not solo_maglia:
        import ombra_manto; f = os.path.join(CAV, f'ws/{nome}_B_colore.png'); im = cv2.imread(f); k = ombra_manto.fattore(nome, im.shape[0]) ** (1 / 2.2); cv2.imwrite(f, (im * k[..., None] + .5).clip(0, 255).astype(np.uint8)); immagini(nome)
    print(f'montato in {time.time() - t0:.0f} s'); return rap
if __name__ == '__main__':                                                                                                               # le aggiunte si agganciano a mosse() e per_gioco(): chiavi delle fiale, scarselle che si fermano da sdraiato, fondina che segue la cintura, polsini
    sys.path.insert(0, os.path.join(CAV, 'modello/parti')); import fiale_sfoltisci, scarselle, fondina, polsi, spallacci
    for x in (fiale_sfoltisci, scarselle, fondina, polsi, spallacci): x.metti(sys.modules[__name__])
    a = dict(x.split('=') for x in sys.argv[1:] if '=' in x); cavaliere(int(a.get('lato', 2048)), int(a.get('ss', 1)), a.get('solo') == 'maglia', nome=a.get('nome', 'cavaliere'))
