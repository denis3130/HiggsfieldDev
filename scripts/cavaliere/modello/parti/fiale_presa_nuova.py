# fiale_presa_nuova.py: rifa' in memoria (senza salvare niente) Cura e Accendi di anim/mosse_fiale.py col cinturone nuovo e misura, all'istante della presa, quanto la fiala in mano sta fuori posto da Fiala2: com'e' adesso e con «M.armatura()» prima di «M.mondo()»
import sys, os, glob as _g; QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(os.path.dirname(QUI)); sys.path[:0] = [os.path.join(CAV, 'anim'), os.path.dirname(QUI), QUI]
if os.environ.get('NUOVA_CINTA'):
    _D = os.path.join(CAV, 'ws/parti_fiale_prova'); _gg = _g.glob; _g.glob = lambda q, *a, **k: [os.path.join(_D, os.path.basename(x)) if os.path.basename(x) in ('ossa_extra_armi.json', 'ossa_extra_fiale.json') else x for x in _gg(q, *a, **k)]
import numpy as np, mosse_fiale as MF, mosse as MO
vero = MF.Fiale._fiala; presa = {}
def con(corretto):
    def _fiala(s, M, x): presa['t'] = s.fiala[0]; M.armatura() if corretto else None; return vero(s, M, x)
    MF.Fiale._fiala = _fiala
for corretto in (False, True):
    con(corretto)
    for n in [a for a in sys.argv[1:]] or ['Cura', 'Accendi']:
        M = MF.FAI[n](); M.armatura(); R, P = M.mondo(); i = min(M.T - 1, int(round(presa['t'] * M.fps))); p = P['LeftHand'] + np.einsum('tij,tj->ti', R['LeftHand'], M.pos['FialaMano']); d = np.linalg.norm(p - P['Fiala2'], axis=1) * 1000; a = np.degrees(np.arccos(np.clip(np.einsum('ti,ti->t', R['FialaMano'][:, :, 1], R['Fiala2'][:, :, 1]), -1, 1)))
        print(n, 'corretto' if corretto else 'com\'e\' adesso', 'presa a', round(presa['t'], 3), 's: fuori posto', round(float(d[i]), 1), 'mm,', round(float(a[i]), 1), 'gradi; padre', MO.PAD['Fiala2'])
