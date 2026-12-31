"""Costruisce gli arredi:  /opt/asset/arredi_vari/venv/bin/python fai.py <id> [<id>...] | tutti  [--bozza]
Scrive assets/arredi/<id>.json e texture, e aggiorna dati/arredi/arredi_vari.json. Con --bozza va in fretta (meta' lato)
e scrive in /opt/lab/arredi_vari/bozze/."""
import sys, os, json, time, glob, importlib
QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI)); sys.path[:0] = [QUI, os.path.join(QUI, 'oggetti'), os.path.join(GIOCO, 'strumenti')]
import numpy as np, atlante, pittura, esporta
from registro import ARREDI
SPECIALI = dict(vetro=dict(alfa='sfuma'), foglia=dict(alfa='taglio', soglia=.42)); USO = '/opt/lab/arredi_vari/uso_foto.json'


def esporta_pezze(id, A, pezze, UV, base, voci, bozza, punti=None):
    """Riunisce le pezze per pezzo del gioco e materiale e scrive il .json."""
    ML, PZ = [], []; tipo = [next((k for k in SPECIALI if p.mat.startswith(k)), '') for p in pezze]
    for v in ('', *SPECIALI):
        q = [i for i, k in enumerate(tipo) if k == v]
        if not q: continue
        ML.append({**esporta.MATERIALE, **voci, 'nome': id + ('_' + v if v else ''), **SPECIALI.get(v, {})}); parti = list(dict.fromkeys(pezze[i].parte for i in q))
        for n in parti:
            P, N, U, T, b = [], [], [], [], 0
            for i in q:
                if pezze[i].parte != n: continue
                p = pezze[i]; P.append(p.P); N.append(p.N); U.append(UV[i]); T.append(p.T + b); b += len(p.P)
            PZ.append(esporta.pezzo(n + ('_' + v if v else ''), len(ML) - 1, np.concatenate(P), np.concatenate(N), [np.concatenate(U)], np.concatenate(T)))
    j = dict(formato='tdn1', nome=id, materiali=ML, pezzi=PZ)
    if punti: j['punti'] = {k: [round(float(x), 4) for x in esporta.in_gioco(np.array(v))] for k, v in punti.items()}
    json.dump(j, open(base + '.json', 'w'), separators=(',', ':'), ensure_ascii=False); return sum(p['t'] for p in PZ)


def fai(id, bozza=False):
    a = ARREDI[id]; t0 = time.time(); D = '/opt/lab/arredi_vari/bozze' if bozza else os.path.join(GIOCO, 'assets/arredi'); os.makedirs(D, exist_ok=True); base = f'{D}/{id}'; pezze, dipingi = a['fn'](); punti = a['punti']
    if a['atlante']:  # riusa le texture gia' cotte di un altro arredo: le pezze hanno la stessa chiave
        posto = np.load(f"/opt/lab/arredi_vari/posti/{a['atlante']}{'_b' if bozza else ''}.npz", allow_pickle=True)['posto'].item(); UV = [p.U @ posto[p.copia][0].T + posto[p.copia][1] for p in pezze]
        voci = json.load(open(f"{D}/{a['atlante']}.json"))['materiali'][0]; voci = {k: voci[k] for k in voci if k != 'nome'}; tri = esporta_pezze(id, None, pezze, UV, base, voci, bozza, punti)
    else:
        lato = a['lato'] // 2 if bozza else a['lato']; ss = 1 if bozza else a['ss']; A = atlante.Atlante(pezze, lato, ss, margine=2 if bozza else a['margine'], suolo=a['suolo'], muro=a['muro'], raggi=14 if bozza else a['raggi'], ao_max=a['ao_max'], senza_ombra=a.get('senza_ombra', ())); t1 = time.time(); T = pittura.Tela(A); dipingi(T); t2 = time.time(); voci = T.salva(base, qualita=a['qualita'], **a.get('salva', {})); tri = esporta_pezze(id, A, pezze, A.UV, base, voci, bozza, punti)
        os.makedirs('/opt/lab/arredi_vari/posti', exist_ok=True); posto = {}
        for i, p in enumerate(pezze):
            if p.copia is not None and p.copia not in posto and len(p.U) >= 3:
                X = np.c_[p.U, np.ones(len(p.U))]; M = np.linalg.lstsq(X, A.UV[i], rcond=None)[0]; posto[p.copia] = (M[:2].T, M[2])
        np.savez(f"/opt/lab/arredi_vari/posti/{id}{'_b' if bozza else ''}.npz", posto=np.array(posto, dtype=object)); uso = json.load(open(USO)) if os.path.exists(USO) else {}; uso[id] = sorted(T.crediti); json.dump(uso, open(USO, 'w')); print(f'   atlante {t1 - t0:.1f}s pittura {t2 - t1:.1f}s salva {time.time() - t2:.1f}s, {A.scala / 100:.1f} px/cm, pieno {A.n / A.L ** 2:.0%}')
    lo = np.min([p.P.min(0) for p in pezze], 0); hi = np.max([p.P.max(0) for p in pezze], 0); mie = {m[c] for m in json.load(open(base + '.json'))['materiali'] for c in ('colore', 'normale', 'orm', 'emissiva') if (m[c] or '').startswith(id + '_')}; peso = sum(os.path.getsize(os.path.join(os.path.dirname(base), f)) for f in mie | {id + '.json'}); print(f'{id}: {tri} tri, {" x ".join(f"{x:.2f}" for x in hi - lo)} m, {peso / 1e6:.2f} MB, {time.time() - t0:.0f}s', flush=True)
    if bozza: return
    sol = [[*lo, *hi]] if a['solidi'] == 'auto' else a['solidi']; g = lambda b: [round(float(x), 3) for x in (b[0], b[2], -b[4], b[3], b[5], -b[1])]
    voce = dict(id=id, file=id + '.json', misura=[round(float(x), 3) for x in (hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1])], solidi=[g(b) for b in sol], suono=a['suono'], tri=int(tri), mobile=a['mobile'], note=a['note'])
    F = os.path.join(GIOCO, 'dati/arredi/arredi_vari.json'); os.makedirs(os.path.dirname(F), exist_ok=True); L = json.load(open(F)) if os.path.exists(F) else []; L = [x for x in L if x['id'] != id] + [voce]; L.sort(key=lambda x: x['id']); open(F, 'w').write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in L) + '\n]\n')


if __name__ == '__main__':
    for m in sorted(glob.glob(QUI + '/oggetti/*.py')): importlib.import_module(os.path.basename(m)[:-3])
    B = '--bozza' in sys.argv; I = [x for x in sys.argv[1:] if not x.startswith('--')]
    for id in (list(ARREDI) if I == ['tutti'] else I): fai(id, B)
