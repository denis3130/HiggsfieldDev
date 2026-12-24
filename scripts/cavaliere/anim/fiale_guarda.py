# fiale_guarda.py (gesti): python anim/fiale_guarda.py Cura "(180,137,29)" 0,.12,.24 [num] [s=nome] [alto=2.3] [cy=1.05] [cx=0] [w=230] [h=300]: foglio con l'armatura vera e numeri
import sys, time; t0 = time.time(); from mosse_fiale import *; import mosse_fiale as F; from fiale_attrezzi import *
arg = lambda k, d: next((type(d)(a[len(k) + 1:]) for a in sys.argv if a.startswith(k + '=')), d)
def polsi(M, passo=.05):
    R, P = M.mondo(); o = {}
    for l, L_ in LATO.items(): f = nz(P[L_ + 'Hand'] - P[L_ + 'ForeArm']); H = R[L_ + 'Hand']; o[l] = np.degrees(np.arccos(np.clip((f * H[..., 1]).sum(1), -1, 1)))
    q = {}
    for l, L_ in LATO.items(): f = nz(P[L_ + 'Hand'] - P[L_ + 'ForeArm']); H = R[L_ + 'Hand']; q[l] = (np.degrees(np.arcsin(np.clip((f * H[..., 2]).sum(1), -1, 1))), np.degrees(np.arcsin(np.clip((f * H[..., 0]).sum(1), -1, 1))))
    for l in 'SD': print('polso', l, 'max', round(float(o[l].max())), 'a', round(float(o[l].argmax() / M.fps), 2), '|', ' '.join(f'{i / M.fps:.2f}:{o[l][i]:.0f}({q[l][0][i]:.0f},{q[l][1][i]:.0f})' for i in range(0, M.T, int(passo * M.fps))))
def numeri(M):
    polsi(M)
    d = difetti(M); print({k: (v if not isinstance(v, np.floating) else round(float(v), 1)) for k, v in d.items()}); print('picchi', profilo(M)['picchi'], 'polso S', round(float(M.polso_S.max())), 'a', round(float(M.polso_S.argmax() / 60), 2), 'giro S', M.giro_S.min().round(), M.giro_S.max().round(), 'comodo', round(float(getattr(M, 'comodo', 0)), 2)); R, P = M.mondo()
    for k in ('Hips', 'Spine', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'):
        g = np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(R[k][:-1], -1, -2) @ R[k][1:], axis1=1, axis2=2) - 1) / 2, -1, 1)))
        if g.max() > 14: print('  scatto', k, [(round(j / 60, 2), round(float(g[j]))) for j in np.where(g > 14)[0]][:12])
    c, y = collo_w(M); b = bocca_w(M)
    if 'visiera' in M.ev: print('collo-bocca cm', [(round(i / 60, 2), round(100 * float(np.linalg.norm(c[i] - b[i])), 1), 'fondo', round(float(np.degrees(np.arcsin(-y[i, 1]))))) for i in range(int(.84 * 60), int(1.30 * 60), 3)])
if __name__ == '__main__':
    n = sys.argv[1]; vi = eval(sys.argv[2]); q = sys.argv[3]; M = F.FAI[n]()
    if 'num' in sys.argv: numeri(M)
    if 'entra' in sys.argv: entra(M, np.arange(0, M.dur, .05))
    t = [float(x) for x in q.split(',')] if ',' in q else np.linspace(0, M.dur, int(q))
    if 'niente' in sys.argv: sys.exit()
    foglio2(M, f"prove/gesti_{n}{arg('s', '')}.jpg", t, vi, w=arg('w', 230), h=arg('h', 300), alto=arg('alto', 2.3), cy=arg('cy', 1.05), cx=arg('cx', 0.), ss=arg('ss', 2)); print(round(time.time() - t0, 1), 's')
