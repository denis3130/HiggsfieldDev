# rimetti_mosse.py: rimette le mosse nuove (ws/mosse/*.npz) dentro un modello gia' montato, senza rifare le texture (~20 s).
#   da cav/:  ../umano/v/bin/python pubblica/rimetti_mosse.py [cavaliere|spento] [nome d'uscita, es. bozza_animatore]
#   -> gioco/assets/<uscita>/<uscita>.json e mosse.json (il resto della cartella, se manca, viene collegato al modello di partenza)
import sys, os, json, time, pickle, hashlib, numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(QUI); sys.path.insert(0, os.path.join(CAV, 'modello')); os.chdir(os.path.join(CAV, 'modello'))
import glb, monta
MEMO = os.path.join(CAV, 'ws/_dirada.pkl'); _vero = monta._dirada
def memoria():
    """le tracce gia' sfoltite si ricordano: si rifanno solo quelle cambiate"""
    try: M = pickle.load(open(MEMO, 'rb'))
    except Exception: M = {}
    def d(q, tol, posiz=False):
        k = hashlib.blake2b(np.ascontiguousarray(q).tobytes() + repr((q.shape, tol, posiz)).encode(), digest_size=16).digest()
        if k not in M: M[k] = _vero(q, tol, posiz)
        return M[k]
    monta._dirada = d; return M
def scheletro_da_glb(j):
    nd = j['nodes']; padre = {c: i for i, n in enumerate(nd) for c in n.get('children', [])}; R, nomi, gen = {}, [], {}
    def rot(i):
        if i in R: return R[i]
        q = np.array(nd[i].get('rotation', [0, 0, 0, 1]), float); m = glb.mat(q) if q.ndim == 1 else glb.mat(q)[0]; R[i] = (rot(padre[i]) if i in padre else np.eye(3)) @ m; return R[i]
    for i, n in enumerate(nd): rot(i); nomi.append(n['name']); gen[n['name']] = nd[padre[i]]['name'] if i in padre else None
    return dict(nomi=nomi, genitore=gen, R={nd[i]['name']: R[i] for i in R})
def rimetti(nome, uscita):
    t0 = time.time(); M = memoria(); via = os.path.join(CAV, 'ws', nome + '.glb'); j, _ = glb.leggi(via); S = scheletro_da_glb(j); nemico = nome == 'spento'
    C, J = monta.mosse(S, (lambda n: n.startswith('E_')) if nemico else (lambda n: not n.startswith('E_'))); vero = glb.GLB.salva_json
    def salva_json(G, v): G.ossa = {n['name']: i for i, n in enumerate(G.j['nodes'])}; monta.metti_clip(G, C); return vero(G, v)
    glb.GLB.salva_json = salva_json; d = os.path.join(CAV, 'gioco/assets', uscita); os.makedirs(d, exist_ok=True)
    try: monta.per_gioco(via, os.path.join(d, uscita + '.json'), clip=False)
    finally: glb.GLB.salva_json = vero
    tmp = f'{MEMO}.{os.getpid()}'; pickle.dump(M, open(tmp, 'wb')); os.replace(tmp, MEMO); json.dump(J, open(os.path.join(d, 'mosse.json'), 'w'), separators=(',', ':')); da = os.path.join(CAV, 'gioco/assets', nome)
    if uscita != nome:
        for f in os.listdir(da):
            g = f.replace(nome, uscita) if f.endswith('.json') else f
            if not os.path.exists(os.path.join(d, g)): os.symlink(os.path.join(da, f), os.path.join(d, g))
    print(f'{uscita}: {len(C)} mosse rimesse in {time.time() - t0:.0f} s')
if __name__ == '__main__': a = sys.argv[1:]; rimetti(a[0] if a else 'cavaliere', a[1] if len(a) > 1 else (a[0] if a else 'cavaliere'))
