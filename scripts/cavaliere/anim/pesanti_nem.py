# pesanti_nem.py mossa uscita tempi viste w h distanza: foglio con il nemico finto (capsula) alla distanza di gioco
from mosse_pesanti import *
import cv2
from vedi import vedi, foglio as F_, _inquadra
from parti_io import altri
n, out = sys.argv[1:3]; ts = [float(x) for x in sys.argv[3].split(',')]; vs = eval(sys.argv[4]); w, h = int(sys.argv[5]), int(sys.argv[6]); dist = float(sys.argv[7]); arm = len(sys.argv) > 8; M = TUTTE[n](); 
if arm: M.armatura()
pz = altri('_nessuno') if arm else spada_prova(); st = getattr(M, 'strada', np.zeros((M.T, 3))); st = st if M.ev.get('dist') else st * 0; M.p = M.p + st; ims = []; b, a, _ = M.lama()
for az in vs:
    az, el = (az, 8) if np.ndim(az) == 0 else az
    for x in ts:
        i = min(int(round(x * M.fps)), M.T - 1); v = dict(az=az, el=el, centro=(0, -.55, 1.0), alto=2.7, nome=f'{x:.2f}'); im = vedi(pz, None, [v], posa=pose_vedi(M, i), w=w, h=h, ritorna=True, tinta=None if arm else 'creta')[0]; o, de, su, av, foc, _ = _inquadra(v, w, h); pj = lambda q: (lambda q: (int(w / 2 + q @ de / (q @ av) * foc), int(h / 2 - q @ su / (q @ av) * foc), foc / (q @ av)))(np.asarray(q, float) - o); ov = im.copy()
        for p, q, r in (((0, .75), (0, 1.40), .17), ((0, 1.60), (0, 1.66), .11), ((-.10, .08), (-.10, .75), .08), ((.10, .08), (.10, .75), .08)): A, B = pj((p[0], -dist, p[1])), pj((q[0], -dist, q[1])); cv2.line(ov, A[:2], B[:2], (90, 90, 200), max(1, int(2 * r * A[2])), cv2.LINE_AA)
        im = cv2.addWeighted(im, .62, ov, .38, 0); q = [pj(SC.g2b(a[j]))[:2] for j in range(max(0, i - 11), i + 1)]; cv2.polylines(im, [np.array(q, np.int32).reshape(-1, 1, 2)], False, (60, 170, 255), 2, cv2.LINE_AA); ims.append(im)
F_(ims, f'prove/ani_pesanti_{out}.png', len(ts)); print('fatto')
