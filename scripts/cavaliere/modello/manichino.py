# manichino.py: il corpo nudo con lo scheletro del cavaliere, in GLB: serve a provare mosse e gioco mentre si modellano i pezzi
import sys, os, numpy as np
import scheletro as SK, corpo as C, glb
VIA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ws', 'manichino.glb')
def dati():
    S = SK.costruisci(); d = S['dati']; F = d['F'][d['G'] == d['nid']['body']]; usa = np.unique(F); m = -np.ones(len(d['V']), int); m[usa] = np.arange(len(usa)); F = m[F]
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = SK.b2g(d['V'][usa]); idx = {n: i for i, n in enumerate(S['nomi'])}
    J, W = glb.quattro({k: d['W'][k][usa] for k in C.OSSA}, list(C.OSSA), idx); return S, V, T, J, W
def scrivi(via=VIA, clip=None):
    S, V, T, J, W = dati(); g = glb.GLB(); g.scheletro(S['nomi'], S['genitore'], S['R'], S['P']); m = g.materiale(name='creta', pbrMetallicRoughness=dict(baseColorFactor=[.62, .58, .54, 1], metallicFactor=0, roughnessFactor=.75), doubleSided=True)
    g.maglia('Corpo', [g.primitiva(V, glb.normali(V, T), T, J=J, W=W, mat=m)])
    # spada di prova nella mano destra: aggiunta come nodo figlio, la presa vera la decide ritara.presa()
    for n, fps, Q, pos in clip or []: g.clip(n, fps, Q, pos)
    return g.salva(via)
if __name__ == '__main__': print(scrivi(), os.path.getsize(VIA))
