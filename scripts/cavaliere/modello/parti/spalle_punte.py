# confronto della punta del colletto nelle pose vere del gioco, da dietro: python parti/spalle_punte.py [nome uscita]
import sys; sys.path.insert(0, 'parti'); sys.path.insert(0, '.')
import numpy as np, cv2, time, spalle_occhio as SO, spalle_forma as SF, spalle as S, spalle_spazio as SP; from vedi import vedi
t = time.time(); al = SO.intorno(); r = []; W = 300; base = dict(SF.VAR['campo']); C0, O0 = SF.CIGLIO.copy(), SF.ONDA; M = {n: C for n, f, C in SP.mosse()}
posa = lambda n, k=0: dict(_quat={b: v[k] for b, v in M[n]['q'].items()})
misto = np.array([(.1460, -.0940), (.1610, -.0770), (.1700, -.0535), (.1742, -.0290), (.1735, -.0070), (.1680, .0115), (.1585, .0265), (.1470, .0390), (.1360, .0500), (.1270, .0610), (.1215, .0708)])
piano = ([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [None, -.52, -.10, .36, .74, .95, 1.0, 1.0, .96, .78, .40, None])
VA = [('ora', C0, O0, {}), ('misto .021', misto, piano, {}), ('misto .026', misto, piano, dict(ciglio=.026)), ('misto .017', misto, piano, dict(ciglio=.017))]
for n, ci, on, k in VA:
    SF.CIGLIO, SF.ONDA = ci, on; SF.VAR['campo'] = dict(base, **k); pz = S.sinistra('campo'); a = []; b = []
    for q, az in (('Idle', 180), ('Idle', 150), ('Guardia', 180), ('Run', 180)):
        P = posa(q); V = [dict(az=az, el=6, centro=(.08, 0, 1.52), alto=.62, nome=f'{n} {q} {az}')]; a += vedi(pz + al, None, V, w=W, h=W, posa=P, ritorna=True); b += vedi(pz + al, None, [dict(V[0], nome='')], w=W, h=W, posa=P, nero=True, ritorna=True)
    r.append(np.hstack(a + b[:1] + b[2:3])); print(n, pz[0].V[:, 2].max().round(4), pz[0].tri())
cv2.imwrite(f"../prove/{sys.argv[1] if len(sys.argv) > 1 else 'spl_punte'}.png", np.vstack(r)); print(round(time.time() - t, 1), 's')
