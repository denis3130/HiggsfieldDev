# prova in memoria: la fondina sul cinturone che il collega sta rifacendo (parti/armi.py com'e' adesso), senza salvare ne' toccare niente di suo. Uscita: ws/parti_fiale_prova/{armi,fiale}.pkl (cartella mia)
import os, sys, pickle; QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(os.path.dirname(QUI)); D = os.path.join(CAV, 'ws/parti_fiale_prova'); os.environ['CINTURE_OSSA'] = os.environ['FIALE_OSSA'] = D; sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, armi
pz = armi.costruisci(); P = {p.nome: p for p in pz}; vero = IO.leggi; IO.leggi = lambda n: pz if n == 'armi' else vero(n)
import fiale as FI
f = FI.costruisci(); c = FI.cint(); pickle.dump(pz, open(os.path.join(D, 'armi.pkl'), 'wb')); pickle.dump(f, open(os.path.join(D, 'fiale.pkl'), 'wb'))
b = P['arm_arme']; print('cinturone nuovo: ossa', {k: round(float(np.mean(w)), 3) for k, w in b.W.items()}); print('pezzi armi', len(pz), [p.nome for p in pz if 'cera' in p.nome or 'stopp' in p.nome or 'spegni' in p.nome])
for q in FI.posti(): print('centro', q['C'].round(4), 'asse', q['a'].round(3), 'angolo', round(float(np.degrees(q['th'])), 1), 'pesi', {k: round(v, 3) for k, v in c.pesi(q['C']).items()})
for a in (20, 38, 47, 55, 70): print(a, [round(float(np.interp(a, c.g, v)), 4) for v in (c.z0, c.z1, c.r0, c.r1, c.ri)], 'scarto dal pezzo mm', [round(float(np.interp(a, c.g, v) - np.interp(a, c.g, c.crudo[:, i])) * 1000, 1) for i, v in enumerate((c.z0, c.z1, c.r0, c.r1, c.ri))])

import vedi as VE, fiale_vetro; fiale_vetro.metti(); V_ = [p for p in f if p.nome != 'fia_mano']; ce = np.mean([p.V.mean(0) for p in V_], 0); print('fondina su', {p.nome: list(p.W) for p in V_})
vic = [p for p in pz + vero('busto') + vero('gambe') if p.V[:, 2].max() > .85 and p.V[:, 2].min() < 1.2 and p.V[:, 0].max() > .02]
VE.vedi(V_ + vic, 'prove/fia_cinta.png', [dict(az=a, el=e, centro=tuple(ce), alto=al, nome=n) for a, e, al, n in ((45, 5, .16, 'fronte'), (10, 5, .16, 'da destra'), (85, 5, .16, 'da sinistra'), (45, 50, .16, 'alto'), (45, -45, .16, 'basso'), (135, 10, .16, 'da dietro'))], corpo=False, w=620, h=620, colonne=3, ss=1)
