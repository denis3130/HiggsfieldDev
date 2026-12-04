# adatta.py: the MakeHuman body (forma.py) moved onto the game's skeleton (Ren's package, Meshy rig, its rest pose).
# Each MakeHuman bone gets an affine map; the skin is their sum weighted with MakeHuman's own weights.
#  - arms and legs: the joint on the game's joint, the direction on the game's, stretched along it to the game's length
#    (his drawing's short upper arms), the thickness kept (x SPESSORE);
#  - hands and feet: rigid on the game's wrist / ankle, turned with the forearm / toward the game's toe base;
#  - trunk: heights remapped (hip joints, shoulder joints to the game's), widths kept;
#  - head: scaled (x, y, z) about the chin, the chin at CHIN (his drawing: a small head under a big mane).
import sys, os, json, numpy as np
import forma
sys.path.insert(0, '/home/user/HiggsfieldDev/scripts/bivio/3d/cast/sets/corpi'); import mh
PKG = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad/ren/pc/fighters/ren.json'
CFG = dict(SPESSORE=1.0, MANO=1.05, PIEDE=1.1, TESTA=(0.88, 0.74, 0.82), CHIN=1.54, CHIN_Z=None)

def qm(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])

def gioco():
    bones = json.load(open(PKG))['a']['ren/ren.json']['bones']; W, G = [], {}
    for b in bones:
        M = np.eye(4); M[:3, :3] = qm(b['q']); M[:3, 3] = b['t']
        if b['p'] >= 0: M = W[b['p']] @ M
        W.append(M); G[b['n']] = M
    return bones, G

def rot_tra(u0, u1):
    u0 = u0 / np.linalg.norm(u0); u1 = u1 / np.linalg.norm(u1); v = np.cross(u0, u1); c = float(u0 @ u1)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx / (1 + c)

def segmento(A0, B0, A1, B1, g, s_fisso=None):
    u0 = (B0 - A0) / np.linalg.norm(B0 - A0); s = np.linalg.norm(B1 - A1) / np.linalg.norm(B0 - A0) if s_fisso is None else s_fisso
    S = g * np.eye(3) + (s - g) * np.outer(u0, u0); R = rot_tra(B0 - A0, B1 - A1); M = np.eye(4); M[:3, :3] = R @ S; M[:3, 3] = A1 - R @ S @ A0
    return M

def rigido(R, k, A0, A1):
    M = np.eye(4); M[:3, :3] = R * k; M[:3, 3] = A1 - M[:3, :3] @ A0; return M

def adatta(extra=None, cfg=None, verbose=False):
    c = dict(CFG); c.update(cfg or {})
    P, F, fb, J, Jt = forma.corpo(extra=extra)
    V0, F0, FT0, UV0, G0, NOMI, GR, RIG = forma.base()
    PES = mh.pesi(os.path.join(forma.MP, 'rigs', 'standard', 'weights.default.json'), len(P))
    bones, GG = gioco(); gp = {k: v[:3, 3] for k, v in GG.items()}
    T = {}; g = c['SPESSORE']
    for s, S in (('.L', 'Left'), ('.R', 'Right')):
        hip, knee, ank, toe = J['upperleg01' + s], J['lowerleg01' + s], J['foot' + s], J['toe1-1' + s]
        Th = segmento(hip, knee, gp[S + 'UpLeg'], gp[S + 'Leg'], g); Tk = segmento(knee, ank, gp[S + 'Leg'], gp[S + 'Foot'], g)
        Tf = rigido(rot_tra(toe - ank, gp[S + 'ToeBase'] - gp[S + 'Foot']), c['PIEDE'], ank, gp[S + 'Foot'])
        for b in ('upperleg01', 'upperleg02'): T[b + s] = Th
        for b in ('lowerleg01', 'lowerleg02'): T[b + s] = Tk
        for b in RIG:
            if b.endswith(s) and b.startswith(('foot', 'toe')): T[b] = Tf
        sh, el, wr = J['upperarm01' + s], J['lowerarm01' + s], J['wrist' + s]
        Ta = segmento(sh, el, gp[S + 'Arm'], gp[S + 'ForeArm'], g); Tl = segmento(el, wr, gp[S + 'ForeArm'], gp[S + 'Hand'], g)
        Th_ = rigido(rot_tra(wr - el, gp[S + 'Hand'] - gp[S + 'ForeArm']), c['MANO'], wr, gp[S + 'Hand'])
        for b in ('upperarm01', 'upperarm02'): T[b + s] = Ta
        for b in ('lowerarm01', 'lowerarm02'): T[b + s] = Tl
        for b in RIG:
            if b.endswith(s) and b.startswith(('wrist', 'metacarpal', 'finger')): T[b] = Th_
        # clavicle and shoulder: halfway between the trunk and the arm (the shoulder joint moved by half)
        d = gp[S + 'Arm'] - sh; M = np.eye(4); M[:3, 3] = 0.5 * d; T['shoulder01' + s] = M
    # the trunk: hip joints and shoulder joints to the game's heights
    yk0 = [-1.0, J['upperleg01.L'][1], J['upperarm01.L'][1], 3.0]; yk1 = [-1.0 + (gp['LeftUpLeg'][1] - J['upperleg01.L'][1]), gp['LeftUpLeg'][1], gp['LeftArm'][1], 3.0 + (gp['LeftArm'][1] - J['upperarm01.L'][1])]
    def tronco(y):
        k = int(np.clip(np.searchsorted(yk0, y) - 1, 0, len(yk0) - 2)); a0, b0, a1, b1 = yk0[k], yk0[k + 1], yk1[k], yk1[k + 1]
        sy = (b1 - a1) / (b0 - a0); M = np.eye(4); M[1, 1] = sy; M[1, 3] = a1 - sy * a0; return M
    # the head: scaled about the chin, the chin at CHIN
    V0b = P; hw = PES['head']; used = np.unique(F[fb].ravel()); mid = np.zeros(len(P), bool); mid[used] = True
    m = mid & (hw > 0.5) & (np.abs(P[:, 0]) < 0.006) & (P[:, 2] > J['head'][2] + 0.06); chin = P[m][P[m][:, 1].argmin()]
    Mh = np.eye(4); Mh[:3, :3] = np.diag(c['TESTA']); tgt = np.array([0.0, c['CHIN'], chin[2] if c['CHIN_Z'] is None else c['CHIN_Z']])
    Mn = tronco(chin[1]); tgt[1] = c['CHIN']; Mh[:3, 3] = tgt - Mh[:3, :3] @ chin
    for b in RIG:
        if b in T: continue
        if b in ('head', 'jaw') or b.startswith(('eye', 'levator', 'oris', 'orbicularis', 'temporalis', 'special', 'tongue', 'risorius')): T[b] = Mh; continue
        T[b] = tronco(J[b][1] if b in J else 1.2)
    names = list(PES.keys()); Wt = np.stack([PES[n] for n in names], 1); s_ = Wt.sum(1, keepdims=True); s_[s_ == 0] = 1; Wt = Wt / s_
    Ms = np.stack([T[n] for n in names]); A = np.einsum('vb,bij->vij', Wt, Ms); P2 = np.einsum('vij,vj->vi', A[:, :3, :3], P) + A[:, :3, 3]
    if verbose: print('chin MH', chin.round(3), '-> game', (Mh[:3, :3] @ chin + Mh[:3, 3]).round(3))
    return P2, F, fb, Wt, names, T, J, gp
