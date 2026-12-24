# rev_guardia.py (animatore revisore): banco per la posa di guardia: varianti, numeri e foto nel gioco vero
from chiavi import *
import chiavi as CH
def guardia_v(g, dur=1.2):
    K = Chiavi(dur); K.B = [(0, g['B'])]; K.P = [(0, g['P'])]; K.M = [(0, g['M'])]; K.L = [(0, g['L'])]; K.S = [(0, g['S'])]; K.piede('S', (0, dur, *g.get('piedeS', G['piedeS']))); K.piede('D', (0, dur, *g.get('piedeD', G['piedeD'])))
    if 'poloD' in g: K.polo['D'] = g['poloD']
    if 'poloS' in g: K.polo['S'] = g['poloS']
    if 'palmoS' in g: K.palmoS = [(0, g['palmoS'])]
    if 'manoS' in g: K.manoS = [(0, g['manoS'])]
    if 'testa' in g: K.testa = [(0, g['testa'])]
    if 'mira' in g: K.mira = g['mira']
    if 'anca' in g: K.anca = [(0, g['anca'])]
    if 'filo' in g: K.filo = [(0, g['filo'])]; K.costo_filo = 1.
    M = K.costruisci(); M.loop = True; return M
def numeri(M, nome=''):
    R, P = M.mondo(); an = lambda a, b: math.degrees(math.acos(np.clip(nz(a) @ nz(b), -1, 1))); o = {}
    for l, L_ in (('D', 'Right'), ('S', 'Left')):
        s, e, w = P[L_ + 'Arm'][0], P[L_ + 'ForeArm'][0], P[L_ + 'Hand'][0]; h = R[L_ + 'Hand'][0][:, 1]; RP = R['Spine'][0] @ RB['Spine'].T; br = RP.T @ nz(e - s); o['gomito_' + l] = round(an(e - s, w - e)); o['polso_' + l] = round(an(w - e, h)); o['omero_' + l] = [round(math.degrees(math.atan2(abs(br[0]), -br[1]))), round(math.degrees(math.atan2(br[2], -br[1])))]; hip = P[L_ + 'UpLeg'][0]; c = w + h * .08; o['mano_' + l] = np.round((c - np.array([0, 0, 0])) * FL, 2).tolist(); o['fuori_anca_' + l] = round(float(abs(c[0]) - abs(hip[0])), 2)
    y = R['PresaD'][0][:, 1]; o['lama'] = [round(math.degrees(math.atan2(-y[0], y[2]))), round(math.degrees(math.asin(y[1])))]; b, a, _ = M.lama(); o['punta_y'] = round(float(a[0, 1]), 2); print(nome, o); return o
