# fiale_sfoltisci.py: due rimedi al montaggio, da mettere in monta.py con una riga sola, subito prima di «if __name__ == '__main__':»
#     sys.path.insert(0, os.path.join(CAV, 'modello/parti')); import fiale_sfoltisci; fiale_sfoltisci.metti(sys.modules[__name__])
# 1. sul telefono gira il modello leggero (45% dei triangoli) e chi sfoltisce mangia per prime le cose piccole: fiale senza collo e dita di cartone. Qui le facce di fiale e dita del cavaliere
#    restano intere (sfoltisci.mjs sa gia' tenere fermi dei vertici: voce «blocca»), il resto si sfoltisce come prima. Lo spento resta com'era.
# 2. le mosse salvate si portano dietro la rotazione a riposo che le fiale avevano il giorno dell'esportazione: cambiato il cinturone, le storcono nelle tasche di 8-12 gradi. Le fiale nelle tasche
#    non hanno movimenti loro: quelle tracce si buttano (e spariscono anche gli avvisi «No target node found for track: Fiala1» sullo spento). FialaMano invece si tiene.
import os, sys, json, shutil, subprocess, tempfile, numpy as np
DITA = ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'); TASCHE = ('Fiala1', 'Fiala2', 'Fiala3')
def ferma(nome): return nome.startswith('Fiala') or 'Hand' in nome and any(d in nome for d in DITA)
def metti(m=None, quali=ferma):
    if m is None: import monta as m
    import glb; per, mos = m.per_gioco, m.mosse; ora = {}; sfo = m._sfoltisci
    def _sfoltisci(prim, rapporto, errore):
        if 'blocca' not in ora: return sfo(prim, rapporto, errore)
        d = tempfile.mkdtemp(dir=os.path.join(m.CAV, 'ws')); L = []
        for i, (n, P, N, U, F) in enumerate(prim):
            b = os.path.join(d, str(i)); bl = ora['blocca'][i]; T = len(F) // 3; Tl = int(bl[F.reshape(-1, 3)].all(1).sum()); P.astype('<f4').tofile(b + 'p'); np.c_[N, U * 6].astype('<f4').tofile(b + 'a'); F.astype('<u4').tofile(b + 'i'); bl.astype('u1').tofile(b + 'b')
            L.append(dict(nome=n, pos=b + 'p', att=b + 'a', indici=b + 'i', uscita=b + 'o', blocca=b + 'b', k=5, pesi=[.35, .35, .35, .6, .6], rapporto=(rapporto * (T - Tl) + Tl) / T, errore=errore)); print(f'  {n}: {Tl} triangoli interi su {T}')
        json.dump(L, open(os.path.join(d, 'l.json'), 'w')); print(subprocess.run(['node', 'sfoltisci.mjs', os.path.join(d, 'l.json')], cwd=os.path.join(m.CAV, 'banco/attrezzi'), capture_output=True, text=True, check=True).stdout.strip()); o = [np.fromfile(l['uscita'], '<u4') for l in L]; shutil.rmtree(d); return o
    def per_gioco(via_glb, uscita, clip=True, rapporto=None, errore=.02):
        ora.clear()
        if rapporto and 'spento' not in os.path.basename(uscita):
            j, acc = glb.leggi(via_glb); G = [k for k, n in enumerate(j['skins'][0]['joints']) if quali(j['nodes'][n]['name'])]; ora['blocca'] = [(np.isin(acc(p['attributes']['JOINTS_0']), G) * acc(p['attributes']['WEIGHTS_0'])).sum(1) > .5 for q in j['meshes'] for p in q['primitives']]
            IB = acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); PP = [acc(p['attributes']['POSITION']) for q in j['meshes'] for p in q['primitives']]              # le tasche attorno alle fiale: sfoltite, il vetro intero le buca
            for k, n in enumerate(j['skins'][0]['joints']):
                if j['nodes'][n]['name'] in TASCHE: M = np.linalg.inv(IB[k]); Dv = [P - M[:3, 3] for P in PP]; ora['blocca'] = [b | (np.abs(D @ M[:3, 1]) < .034) & (np.linalg.norm(D - (D @ M[:3, 1])[:, None] * M[:3, 1], axis=1) < .0185) for b, D in zip(ora['blocca'], Dv)]
        return per(via_glb, uscita, clip, rapporto, errore)
    def mosse(*x, **k):
        C, J = mos(*x, **k); [Q.pop(o, None) for _, Q, _p in C.values() for o in TASCHE]; return C, J
    m._sfoltisci, m.per_gioco, m.mosse = _sfoltisci, per_gioco, mosse
