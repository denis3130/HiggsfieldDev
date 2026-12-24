# confronto fra altezze e pendenze del colletto, nella vista peggiore (da dietro col busto girato): python parti/spalle_cime.py ciglio=.030,china=.55 ciglio=.040 ...
import sys; sys.path.insert(0, 'parti'); sys.path.insert(0, '.')
import numpy as np, cv2, time, parti_io as IO, spalle_occhio as SO, spalle_forma as SF, spalle as S; from vedi import vedi
t = time.time(); al = SO.intorno(); r = []; W = 300; base = dict(SF.VAR['campo'])
for n in sys.argv[1:]:
    SF.VAR['campo'] = dict(base, **{k: float(v) for k, v in (x.split('=') for x in n.split(','))}); pz = S.sinistra('campo'); V = [dict(az=a, el=9, centro=(.04, 0, 1.50), alto=.70, nome=f'{n} {a}' if a == 165 else f'{a}') for a in (165, 180, 195, 210)]
    a = np.hstack(vedi(pz + al, None, V, w=W, h=W, posa='in_piedi', ritorna=True)); b = np.hstack(vedi(pz + al, None, [dict(v, nome='') for v in V[1:4]], w=W, h=W, posa='in_piedi', nero=True, ritorna=True)); G = pz[0]; print(n, 'z massima', G.V[:, 2].max().round(4), 'triangoli', G.tri()); b2 = cv2.resize(b, None, fx=.667, fy=.667, interpolation=cv2.INTER_AREA); r.append(np.hstack([a, np.vstack([b2, np.full((W - b2.shape[0], b2.shape[1], 3), 90, np.uint8)])]))
m = min(x.shape[1] for x in r); cv2.imwrite('../prove/spl_cime.png', np.vstack([x[:, :m] for x in r])); print(round(time.time() - t, 1), 's')
