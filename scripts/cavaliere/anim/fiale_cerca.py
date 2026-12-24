# fiale_cerca.py (gesti): cerca come sta il pugno sinistro davanti alla bocca (nel riferimento della testa): collo della fiala alle labbra, fondo alzato, polso comodo, gomito alto, niente dentro l'elmo aperto
from mosse_fiale import *; from fiale_attrezzi import *
def nubi_mano(chiusura=1.05):
    """vertici della manopola (osso mano) e dell'avambraccio (osso avambraccio, senza torsione) nei loro riferimenti"""
    g = Mossa.ferma(.1); g.dita('S', chiusura); g.armatura(); m = matrici(g, 0); R, P = g.mondo(); mn = np.concatenate([v for n, v in nuvola(m, ('bra_guanto', 'bra_scaglia', 'bra_nocca', 'bra_dorso', 'bra_polsino')).items() if not n.endswith('_dx')]); av = np.concatenate([v for n, v in nuvola(m, ('bra_cannone_basso', 'bra_cin_basso', 'bra_cerniera')).items() if not n.endswith('_dx')])
    return (mn - P['LeftHand'][0]) @ R['LeftHand'][0], (av - P['LeftForeArm'][0]) @ R['LeftForeArm'][0]
def rada(V, d=.007):
    """un punto per cubetto di lato d"""
    _, i = np.unique(np.floor(V / d).astype(int), axis=0, return_index=True); return V[i]
def cerca(M, t, N=80000, quanti=2500, seme=1, su=(.0, .024), elev=(-25, 40), peso_su=60., gomito_su=.13, fondo_ok=(24, 40), occhi=1.712):
    i = int(round(t * 60)); M.armatura(); m = matrici(M, i, SU); R, P = M.mondo(); RT_ = R['Head'][i] @ RB['Head'].T; PT = P['Head'][i] - RT_ @ PB['Head']; RP, O = mondoP(M); RP, O = RP[i], O[i]
    kT = cKDTree(np.concatenate(list(nuvola(m, ('elm_', 'vis_pelle', 'vis_peli')).values()))); kP = cKDTree(np.concatenate(list(nuvola(m, ('bus_', 'spa_')).values()))); mn, av = nubi_mano(); mn, av = rada(mn), rada(av, .012)
    bw = RT_ @ BOCCA + PT; A = P['LeftArm'][i]; l1, l2 = np.linalg.norm(OFF['LeftForeArm']), np.linalg.norm(OFF['LeftHand']); print('bocca nel mondo', bw.round(3), 'spalla', A.round(3), 'inclinazione testa', round(float(np.degrees(np.arcsin(-RT_[1, 2])))), 'punti', len(mn), len(av))
    g = np.random.default_rng(seme); r_ = lambda a, b: g.uniform(a, b, N); az, el, ro, sw, sc = r_(-80, 30), r_(*elev), r_(-180, 180), r_(-70, 70), r_(*su); a, e, q, s = (np.radians(v) for v in (az, el, ro, sw)); d = np.stack([np.sin(a) * np.cos(e), -np.sin(e), -np.cos(a) * np.cos(e)], 1)
    y = d @ RT_.T; z0 = nz(np.cross(y, [0, 1., .1])); x0 = np.cross(y, z0); Rp = terna(y, z0 * np.cos(q)[:, None] + x0 * np.sin(q)[:, None]); H = Rp @ LOC['PresaS'].T; ce = bw - y * (COLLO + .004 + sc)[:, None]; W = ce - ap(H, np.broadcast_to(OFF[FM], ce.shape)); u = W - A; D = np.linalg.norm(u, axis=1); u = u / D[:, None]; ca = np.clip((l1 ** 2 + D ** 2 - l2 ** 2) / (2 * l1 * D), -1, 1); sa = np.sqrt(1 - ca * ca); p0 = RP @ (np.array([-.85, .35, .15]) * FL); p0 = nz(p0 - u * (u @ p0)[:, None]); po = p0 * np.cos(s)[:, None] + np.cross(u, p0) * np.sin(s)[:, None]; E = A + u * (l1 * ca)[:, None] + po * (l1 * sa)[:, None]; fo = nz(W - E); fx = np.degrees(np.arccos(np.clip((fo * H[..., 1]).sum(1), -1, 1))); F_ = MF._orient(fo, nz(np.cross(nz(E - A), fo)), OFF['LeftHand']) if hasattr(MF, '_orient') else None
    rel = LOC['LeftHand'].T @ np.swapaxes(F_, -1, -2) @ H; qq = glb.quat(rel); qq = qq * np.where(qq[:, 3:] < 0, -1, 1); tw = np.degrees(2 * np.arctan2(qq[:, 1], qq[:, 3])); fondo = np.degrees(np.arcsin(np.clip(-y[:, 1], -1, 1)))
    c = (fx / 30) ** 2 + (tw / 55) ** 2 + ((E[:, 1] - A[1] - gomito_su) / .035) ** 2 - 14 * (E[:, 0] - A[0]) + (np.maximum(0, fondo_ok[0] - fondo) / 6) ** 2 + (np.maximum(0, fondo - fondo_ok[1]) / 6) ** 2 + sc * peso_su + 1e3 * ((D > (l1 + l2) * .97) | (D < .2) | (fx > 55) | (np.abs(tw) > 90)); ordine = np.argsort(c)[:quanti]; out = []; perche = np.zeros(4, int)
    for j in ordine:
        if c[j] > 500: break
        V = W[j] + mn @ H[j].T; h = (V - PT) @ RT_; dentro = ((np.abs(h[:, 0]) < .080) & (h[:, 2] < .140) & (h[:, 1] > 1.62) & (h[:, 1] < 1.80)).sum() + ((h[:, 1] > 1.60) & (h[:, 1] < 1.69) & (np.abs(h[:, 0]) < .03) & (h[:, 2] < .155)).sum(); dt = kT.query(V)[0].min(); cop = h[np.abs(h[:, 0]) < .075, 1].max(initial=0)
        if cop > occhi: perche[0] += 1; continue
        if dentro: perche[0] += 1; continue
        if dt < .003: perche[1] += 1; continue
        Va = E[j] + av @ F_[j].T; da = kT.query(Va)[0].min(); dp = kP.query(np.r_[V, Va])[0].min()
        if da < .004: perche[2] += 1; continue
        if dp < .004: perche[3] += 1; continue
        out.append(dict(costo=c[j], az=az[j], el=el[j], ro=ro[j], su=sc[j], polso=fx[j], giro=tw[j], alta=cop, testa=100 * dt, avambr=100 * da, petto=100 * dp, gomito=E[j] - A, mano=RT_.T @ H[j], pole=(RP.T @ po[j]) * FL, fondo=fondo[j]))
        if len(out) > 60: break
    print('buoni', len(out), 'scartati (dentro, testa, avambraccio, petto)', perche); return out
def stampa(o, n=10):
    for b in o[:n]: H = b['mano']; print(f"costo {b['costo']:.2f} az {b['az']:.0f} el {b['el']:.0f} ro {b['ro']:.0f} scorre {100*b['su']:.1f} polso {b['polso']:.0f} giro {b['giro']:.0f} | mano fino a {b['alta']:.3f} testa {b['testa']:.1f} avambr {b['avambr']:.1f} petto {b['petto']:.1f} | gomito-spalla {b['gomito'].round(3)} pole {b['pole'].round(2)} | dita {(H[:,1]*FL).round(3).tolist()} palmo {(H[:,2]*FL).round(3).tolist()} fondo {b['fondo']:.0f}")
if __name__ == '__main__':
    K = Fiale(1.85); corpo_cura(K); M = K.costruisci(); stampa(cerca(M, float(sys.argv[1]) if len(sys.argv) > 1 else 1.08, su=(0., .008), N=150000, elev=(-30, 6), fondo_ok=(14, 26), occhi=1.692, gomito_su=.155), 14)
