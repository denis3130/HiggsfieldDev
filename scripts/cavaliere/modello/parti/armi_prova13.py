"""fodero: quanto gamba e braccio sinistri entrano nel fodero, per inclinazione indietro (gradi), uscita di lato (gradi) e giro sull'asse; e larghezza che si vede da dietro e di lato"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO, vedi as VE, armi as AR, misure as MI
from lamiera import nz, rad
T = {'Idle': [0, 2, 4, 6], 'Guardia': [0, 2, 4, 6], 'Walk': np.linspace(0, 1.15, 12), 'Run': np.linspace(0, .7, 12), 'Sprint': np.linspace(0, .68, 12), 'WalkBack': np.linspace(0, 1.1, 10), 'StrafeL': np.linspace(0, .95, 8), 'StrafeR': np.linspace(0, .95, 8), 'L1': np.linspace(0, .9, 7), 'L2': np.linspace(0, .85, 7), 'L3': np.linspace(0, 1.1, 8), 'H': np.linspace(0, 1.55, 12), 'Block': [0, 1.], 'Roll': np.linspace(0, .68, 9), 'Backstep': np.linspace(0, .5, 5), 'DodgeL': np.linspace(0, .5, 5), 'HitForte': np.linspace(0, .95, 6), 'RestIn': np.linspace(0, 1.4, 6), 'Rest': [2.], 'Dead': np.linspace(0, 3.4, 8), 'Cura': [.9]}
g = [p for p in IO.leggi('gambe')]; b = [p for p in IO.leggi('braccia') if any(n.startswith('Left') for n in p.W)]
def prendi(pp, k=1):
    r = []
    for p in pp:
        w = sum((np.asarray(v) for n, v in p.W.items() if n.startswith('Left')), np.zeros(len(p.V))); i = np.where(w > .3)[0][::k]
        if len(i): r.append((p.V[i], {n: np.asarray(v)[i] for n, v in p.W.items()}))
    return r
G, B = prendi(g, 2), prendi(b, 2); print(sum(len(v) for v, _ in G), sum(len(v) for v, _ in B)); cas = []
for m, tt in T.items():
    for t in tt:
        M = AM.matrici(m, float(t)); H = M['Hips']; loc = lambda gr: np.concatenate([(VE.deforma(v, w, M) - H[:3, 3]) @ H[:3, :3] for v, w in gr]); cas.append((m, t, H, loc(G), loc(B)))
def prova(al, fu, gi, y=-.020, z=1.050, stampa=False):
    AR.FD = nz(np.array([np.tan(rad(fu)) * np.cos(rad(al)), np.sin(rad(al)), -np.cos(rad(al))])); o = nz(np.array([1., 0, 0]) - AR.FD * AR.FD[0]); q = np.cross(AR.FD, o); q = q * np.sign(q[1]); AR.FN = o * np.cos(rad(gi)) + q * np.sin(rad(gi)); w = np.cross(AR.FD, AR.FN); AR.FW = w if w[1] < 0 else -w; AR.FB[:] = [.22, y, z]; AR.appoggia_fodero(); r = {}; mani = {}; te = {}
    for m, t, H, vg, vb in cas:
        for nome, v, ris in (('gamba', vg, r), ('braccio', vb, mani)):
            d = v - AR.FB; s = d @ AR.FD; k = (s > -.005) & (s < .925); ro = np.sqrt((d[k] @ AR.FW / AR.fr(np.clip(s[k], 0, .92))) ** 2 + (d[k] @ AR.FN / AR.fs(np.clip(s[k], 0, .92))) ** 2) if k.any() else np.array([9.]); de = max(0, (1 - ro.min())) * .010 * 1000; ris[m] = max(ris.get(m, 0), de)
        te[m] = min(te.get(m, 9), (H[:3, :3] @ (AR.FB + AR.FD * .94) + H[:3, 3])[2])
    def larga(v, t): n = nz(np.cross(v, AR.FD)); return 200 * np.hypot(AR.fr(t) * (AR.FW @ n), AR.fs(t) * (AR.FN @ n))
    print(f'indietro {al:3.0f} fuori {fu:4.0f} giro {gi:3.0f}  bocca x {AR.FB[0]:.3f} punta x {AR.FB[0] + AR.FD[0] * .92:.3f} z {AR.FB[2] + AR.FD[2] * .92:.2f}  larga dietro {larga(np.array([0, -1., -.12]), 0.):.1f}/{larga(np.array([0, -1., -.12]), .8):.1f} lato {larga(np.array([-1., 0, 0]), 0.):.1f}/{larga(np.array([-1., 0, 0]), .8):.1f}  gamba ' + ' '.join(f'{k}:{v:.0f}' for k, v in r.items() if v > .5) + '  | braccio ' + ' '.join(f'{k}:{v:.0f}' for k, v in mani.items() if v > .5) + '  | terra ' + ' '.join(f'{k}:{v * 100:.0f}' for k, v in te.items() if v < .06))
for al, fu, gi in ((45, 3, 68),): prova(al, fu, gi)
