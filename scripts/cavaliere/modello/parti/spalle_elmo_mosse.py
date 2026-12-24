# la coppa buca l'elmo in qualche fotogramma delle mosse? (profondita' in mm, solo coppa contro pezzi dell'elmo): python parti/spalle_elmo_mosse.py
import sys; sys.path.insert(0, 'parti'); sys.path.insert(0, '.')
import numpy as np, parti_io as IO, spalle_spazio as SP, vedi as VE
co = [p for p in IO.leggi('spalle') if p.nome == 'spa_coppa_sx']; el = [p for p in IO.leggi('elmo') if p.nome in ('elm_coppo', 'elm_visiera', 'elm_cordone', 'elm_camaglio')]; S = VE.scheletro(); VE._carica_pose(); vecchio = 'vecchio' in sys.argv
if vecchio:
    import pickle; co = [p for p in pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')) if p.nome in ('spa_vassoio', 'spa_corona', 'spa_ventola')]
salta = [(a.nome, b.nome) for a in el for b in el] + [(a.nome, b.nome) for a in co for b in co]; o = {}
for n, fps, C in SP.mosse():
    T = len(next(iter(C['q'].values())))
    for t in range(0, T, max(1, int(fps / 10))):
        for x in VE.incastri(co + el, (dict(_quat={b: v[t] for b, v in C['q'].items()}),), .001, salta): k = (n, x[1] if x[1].startswith('elm') else x[2]); o[k] = max(o.get(k, (0, 0)), (x[4], round(t / fps, 2)))
for k, v in sorted(o.items(), key=lambda z: -z[1][0]): print(*k, 'mm', v[0], 'a t', v[1])
print('mosse senza contatti:', len({n for n, _, _ in SP.mosse()}) - len({k[0] for k in o}))
