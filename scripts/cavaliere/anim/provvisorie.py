# provvisorie.py: mosse grezze con i nomi definitivi, per scrivere il gioco mentre si rifiniscono quelle vere. Uscita: ws/mosse_provvisorie.glb + ws/mosse_provvisorie.json
import os, sys, json, glob, numpy as np
from ritara import *
import manichino as MA, glb
PR = json.load(open(os.path.join(CAV, 'ws/presa.json')))
def rgr(g): a = np.radians(g); cx, sx, cy, sy, cz, sz = np.cos(a[0]), np.sin(a[0]), np.cos(a[1]), np.sin(a[1]), np.cos(a[2]), np.sin(a[2]); return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
U = lambda n: Fonte('ual', f'{QUI}/ual.glb', n); CM = lambda n: Fonte('cmu', glob.glob(f'{SCR}/hf/cmu/skel/{n}-*')[0], None); ST = lambda n: Fonte('stile', f'{SCR}/hf/stile/skel/{n}_skeleton.glb', None)
V = [  # nome, fonte, da, a (s), velocità, loop, eventi
 ('Idle', U('Idle_Loop'), 0, None, 1, 1, {}), ('Guardia', U('Sword_Idle'), 0, None, 1, 1, {}), ('Walk', U('Walk_Loop'), 0, None, 1, 1, dict(vel=1.5)), ('Run', U('Jog_Fwd_Loop'), 0, None, 1, 1, dict(vel=4.2)), ('Sprint', U('Sprint_Loop'), 0, None, 1, 1, dict(vel=6.2)),
 ('WalkBack', ST('Neutral_BW'), 6, 7.1, 1, 1, dict(vel=-1.3)), ('StrafeL', ST('Neutral_SW'), 6, 7.2, 1, 1, dict(vel=1.2)), ('StrafeR', ST('Neutral_SW'), 14, 15.2, 1, 1, dict(vel=1.2)),
 ('Roll', U('Roll'), .05, 1.35, 1.75, 0, dict(inv=[.04, .40], cancel=.60, dist=3.3)), ('Backstep', ST('Neutral_BW'), 6, 6.6, 1.3, 0, dict(inv=[.03, .22], cancel=.36, dist=1.7)),
 ('L1', U('Sword_Attack'), .1, 1.25, 1.35, 0, dict(strike=[.30, .44], cancel=.62, dist=.7)), ('L2', U('Sword_Attack'), .2, 1.3, 1.45, 0, dict(strike=[.24, .38], cancel=.58, dist=.6)), ('L3', CM('02_07'), 2.0, 3.6, 1.5, 0, dict(strike=[.40, .56], cancel=.82, dist=.9)),
 ('H', CM('79_01'), 1.0, 2.8, 1.5, 0, dict(strike=[.62, .78], cancel=1.02, carica=.34, dist=.9)), ('RunAtk', U('Sword_Attack'), .1, 1.4, 1.35, 0, dict(strike=[.28, .46], cancel=.72, dist=1.8)), ('RollAtk', U('Sword_Attack'), .25, 1.3, 1.5, 0, dict(strike=[.20, .34], cancel=.56, dist=.8)),
 ('Parry', U('Punch_Jab'), 0, .55, 1, 0, dict(finestra=[.06, .30], cancel=.50)), ('Riposte', U('Sword_Attack'), 0, None, 1.0, 0, dict(strike=[.45, .60], cancel=1.1, dist=.6)), ('Kick', CM('74_03'), 0, .9, 1, 0, dict(strike=[.35, .5], cancel=.7)),
 ('Cura', U('Interact'), 0, None, 1.4, 0, dict(effetto=.62, cancel=.95)), ('Accendi', U('Spell_Simple_Enter'), 0, None, 1, 0, dict(effetto=.45, cancel=.80)), ('Hit', U('Hit_Chest'), 0, None, .9, 0, dict(cancel=.34)), ('Knockdown', U('Death01'), 0, 1.3, 1.2, 0, dict(cancel=1.0)), ('GetUp', CM('140_08'), 0, 1.6, 1.3, 0, dict(cancel=1.0)), ('Dead', U('Death01'), 0, None, 1, 0, {}), ('Rest', U('Crouch_Idle_Loop'), 0, None, 1, 1, {}),
 ('E_Idle', ST('Depressed_ID'), 2, 6, 1, 1, {}), ('E_Walk', ST('Zombie_FW'), 5, 7.2, 1, 1, dict(vel=.9)), ('E_Atk1', CM('02_07'), 4.0, 5.6, 1.1, 0, dict(strike=[.75, .92], cancel=1.4, dist=.9)), ('E_Atk2', U('Sword_Attack'), 0, None, .85, 0, dict(strike=[.60, .80], cancel=1.7, dist=.8)), ('E_Atk3', CM('79_01'), 1.0, 3.0, 1.0, 0, dict(strike=[1.0, 1.2], cancel=1.8, dist=1.1)), ('E_Hit', U('Hit_Head'), 0, None, .8, 0, dict(cancel=.5)), ('E_Dead', U('Death01'), 0, None, .8, 0, {})]
clip, meta = [], {}
for n, f, a, b, ve, lo, ev in V:
    i0, i1 = int(a * f.fps), min(int(b * f.fps), len(next(iter(f.R.values())))) if b else None
    try: R, p, fps = mondo(f, i0, i1); R, p = ricampiona(R, p, fps * ve); y = a_terra(dict(R), p)
    except Exception as e: print('SALTO', n, repr(e)[:120]); continue
    g = np.arctan2(R['Hips'][0][0, 2], R['Hips'][0][2, 2]); G = rot(np.array([0, 1., 0]), np.array(-g)); R = {k: G @ v for k, v in R.items()}; p = p @ G.T; t = np.linspace(0, 1, len(p))[:, None]; p[:, [0, 2]] -= p[0, [0, 2]] * (1 - t) + p[-1, [0, 2]] * t; p[:, 1] -= np.percentile(y, 10); cinematica(R, p); Q = locali(R); T = len(p)
    for o, gr in PR['dita'].items():
        if o.startswith('Right'): Q[o] = np.tile(glb.quat(SK_R[PAD[o]].T @ SK_R[o] @ rgr(gr)) if False else glb.quat(LOC[o] @ rgr(gr)), (T, 1))
    clip.append((n, 30, Q, {'Hips': p})); meta[n] = dict(durata=round((T - 1) / 30, 3), loop=bool(lo), **ev)
print(MA.scrivi(os.path.join(CAV, 'ws/mosse_provvisorie.glb'), clip)); json.dump(meta, open(os.path.join(CAV, 'ws/mosse_provvisorie.json'), 'w'), indent=1); print({k: v['durata'] for k, v in meta.items()})
