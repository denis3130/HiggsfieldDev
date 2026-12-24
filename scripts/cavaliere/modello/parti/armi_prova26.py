"""lo stesso conto di armi_prova25 sul fodero ORIGINALE (copie/cinture/armi.pkl): quanto andava sotto il pavimento prima"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import json, numpy as np, armi_prova25 as P, parti_io as IO, lamiera as L
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../copie/cinture'); IO.QUI = C
F = [p for p in IO.leggi('armi') if p.nome == 'arm_fodero'][0]; e = json.load(open(os.path.join(C, 'ossa_extra_armi.json')))['Fodero']; g = lambda v: np.array([v[0], -v[2], v[1]], float); FD = g(e['y']); FD = FD / np.linalg.norm(FD); FB = g(e['p']) - FD * .03; s = (F.V - FB) @ FD
print('originale: verso', np.round(FD, 3), 'indietro gradi', round(float(np.degrees(np.arccos(-FD[2]))), 1), 'lungo cm', round(float(s.max()) * 100, 1), 'pesi', {k: round(float(np.mean(v)), 2) for k, v in F.W.items()})
P.V, P.FB, P.FD, P.FN = F.V[::2], FB, FD, g(e['z']); P.giudica(1., .03, 0, stampa=False)
