# fiale_cerca_presa.py (gesti): cerca come la mano sinistra arriva alla fiala di mezzo senza entrare in falda, scarsella e cosciale. python anim/fiale_cerca_presa.py Cura .36 [.26]
import mosse_fiale as F; from mosse_fiale import *; from fiale_attrezzi import *; from chiavi import _orient
def nubi_da(M, i):
    m = matrici(M, i, 0.); R, P = M.mondo(); sx = lambda pre: np.concatenate([v for n, v in nuvola(m, pre).items() if not n.endswith('_dx')]); return (sx(('bra_guanto', 'bra_scaglia', 'bra_nocca', 'bra_dorso', 'bra_polsino')) - P['LeftHand'][i]) @ R['LeftHand'][i], (sx(('bra_cannone_basso', 'bra_cin_basso', 'bra_coppa')) - P['LeftForeArm'][i]) @ R['LeftForeArm'][i], m
def rada(V, d=.006): _, i = np.unique(np.floor(V / d).astype(int), axis=0, return_index=True); return V[i]
def cerca(M, t, su=(.02, .036), stacco=(0, 0, 0), N=60000, quanti=500, seme=3, polso_max=48, verso=None, pend=20.):
    """stacco = dove sta il centro della presa rispetto alla fiala, nel bacino (assi glTF a riposo). verso = matrice mano da cui non allontanarsi troppo"""
    i = int(round(t * 60)); mn, av, m = nubi_da(M, i); mn, av = rada(mn), rada(av, .012); R, P = M.mondo(); RP, O = mondoP(M); RP, O = RP[i], O[i]; RH = R['Hips'][i] @ RB['Hips'].T; A = P['LeftArm'][i]; l1, l2 = np.linalg.norm(OFF['LeftForeArm']), np.linalg.norm(OFF['LeftHand'])
    V, Nn, nm = guscio(m, ('bus_', 'gam_cosciale', 'gam_fiancale', 'arm_vita', 'arm_arme', 'arm_fodero', 'fia_fondina', 'fia_1', 'fia_3'), ('bus_farsetto', 'bus_bretella', 'bus_scaglia'), (P['Hips'][i] - [0, .9, 0], P['Head'][i])); kd = cKDTree(V); FY = R['Fiala2'][i][:, 1]; F0 = P['Fiala2'][i] + RH @ np.array(stacco, float)
    g = np.random.default_rng(seme); u_ = lambda a, b: g.uniform(a, b, N); gi, p1, p2, h, sw = u_(-180, 180), u_(-pend, pend), u_(-pend, pend), u_(*su), u_(-60, 60); G_, a1, a2, s = (np.radians(v) for v in (gi, p1, p2, sw)); e1 = nz(np.cross(FY, [0, 0, 1.])); e2 = np.cross(FY, e1); Y = nz(FY + e1 * np.tan(a1)[:, None] + e2 * np.tan(a2)[:, None]); z0 = nz(e1 - Y * (Y @ e1)[:, None]); x0 = np.cross(Y, z0); Rp = np.stack([np.cross(Y, z0 * np.cos(G_)[:, None] + x0 * np.sin(G_)[:, None]), Y, z0 * np.cos(G_)[:, None] + x0 * np.sin(G_)[:, None]], -1); H = Rp @ LOC['PresaS'].T
    C = F0 + FY * h[:, None]; W = C - ap(H, np.broadcast_to(OP_, C.shape)); u = W - A; D = np.linalg.norm(u, axis=1); u = u / D[:, None]; ca = np.clip((l1 ** 2 + D ** 2 - l2 ** 2) / (2 * l1 * D), -1, 1); sa = np.sqrt(1 - ca * ca); p0 = RP @ (np.array([-.85, .1, -.55]) * FL); p0 = nz(p0 - u * (u @ p0)[:, None]); po = p0 * np.cos(s)[:, None] + np.cross(u, p0) * np.sin(s)[:, None]; E = A + u * (l1 * ca)[:, None] + po * (l1 * sa)[:, None]; fo = nz(W - E); fx = np.degrees(np.arccos(np.clip((fo * H[..., 1]).sum(1), -1, 1))); F_ = _orient(fo, nz(np.cross(nz(E - A), fo)), OFF['LeftHand']); rel = LOC['LeftHand'].T @ np.swapaxes(F_, -1, -2) @ H; qq = glb.quat(rel); qq = qq * np.where(qq[:, 3:] < 0, -1, 1); tw = np.degrees(2 * np.arctan2(qq[:, 1], qq[:, 3]))
    Hh = RH.T @ H; c = (fx / 30) ** 2 + (tw / 55) ** 2 - 6 * (E[:, 0] - A[0]) + (np.abs(sw) / 60) ** 2 + 1e3 * ((D > (l1 + l2) * .97) | (D < .2) | (fx > polso_max) | (np.abs(tw) > 85))
    if verso is not None: c = c + 3 * (np.arccos(np.clip((np.einsum('nij,ij->n', Hh, verso) - 1) / 2, -1, 1)) / .6) ** 2
    out = []
    for j in np.argsort(c)[:quanti]:
        if c[j] > 500: break
        T = np.r_[W[j] + mn @ H[j].T, E[j] + av @ F_[j].T]; d, k = kd.query(T, distance_upper_bound=.035); ok = d < .035; s_ = np.full(len(T), 9.); s_[ok] = ((T[ok] - V[k[ok]]) * Nn[k[ok]]).sum(1); w = s_.argmin(); de = 100 * max(0, -s_[w]); vol = np.clip(-s_, 0, None).sum() * 100
        out.append((c[j] + 2.2 * de + .10 * vol, c[j], de, nm[k[w]] if ok[w] else '-', fx[j], tw[j], h[j], Hh[j], (RP.T @ po[j]) * FL, E[j] - A, vol))
    out.sort(key=lambda b: b[0]); return out
def stampa(o, n=6):
    for b in o[:n]: print(f'costo {b[0]:.2f} ({b[1]:.2f}) entra {b[2]:.1f} cm in {b[3]} vol {b[10]:.0f} polso {b[4]:.0f} giro {b[5]:.0f} su {100*b[6]:.1f} | dita {(b[7][:,1]*FL).round(2).tolist()} palmo {(b[7][:,2]*FL).round(2).tolist()} pole {b[8].round(2).tolist()} gomito {b[9].round(2).tolist()}')
if __name__ == '__main__':
    M = F.FAI[sys.argv[1]](); t = float(sys.argv[2]); print('presa', t); o = cerca(M, t); stampa(o)
    if len(sys.argv) > 3: t2 = float(sys.argv[3]); print('arrivo', t2); stampa(cerca(M, t2, stacco=(.035, .03, .055), verso=o[0][7], pend=35))
