# fiale_segni.py: rilancia elmo.py o braccia.py e salva SOLO se le forme sono identiche alla copia di sicurezza. python parti/fiale_segni.py elmo|braccia
import sys, os, json, pickle, time, importlib; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO
nome = sys.argv[1]; CP = os.path.join(os.path.dirname(os.path.dirname(QUI)), 'copie/fiale'); t0 = time.time(); ex = os.path.join(os.path.dirname(IO.QUI), f'ossa_extra_{nome}.json'); exp = open(ex).read() if os.path.exists(ex) else None
pz = importlib.import_module(nome).costruisci(); prima = {p.nome: p for p in pickle.load(open(os.path.join(CP, nome + '.pkl'), 'rb'))}; ora = {p.nome: p for p in pz}; print(nome, len(ora), 'pezzi,', sum(p.tri() for p in pz), 'triangoli (prima', sum(p.tri() for p in prima.values()), ')', round(time.time() - t0, 1), 's'); ok = list(prima) == list(ora); m = 0
for n in prima:
    a, b = prima[n], ora.get(n)
    if b is None or a.V.shape != b.V.shape or a.tri() != b.tri() or a.UV.shape != b.UV.shape: print('DIVERSO', n); ok = False; continue
    m = max(m, float(np.abs(a.V - b.V).max()), float(np.abs(a.UV - b.UV).max())); ok &= all(np.allclose(a.W[k], b.W[k]) for k in a.W) and set(a.W) == set(b.W)
print('scarto massimo tra le forme (m):', m, 'ossa extra uguali:', exp == (open(ex).read() if exp else None)); ok &= m < 1e-6
if ok: IO.salva(nome, pz); print('salvato', nome)
else: print('NON salvato')
