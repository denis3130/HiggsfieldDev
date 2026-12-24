# scheletro.py: scheletro del cavaliere. Gli stessi 22 nomi dell'eroe di Wild Souls, più dita e ossa dell'armatura.
# Spazio glTF: metri, Y in su, il personaggio guarda +Z, la sua SINISTRA è +X. Da Blender: (x, y, z) -> (x, z, -y).
# Ogni osso ha una matrice di riposo (bind) nel mondo. Assi: tronco = assi del mondo; arti = Y lungo l'osso; dita = X asse di flessione.
import os, json
import numpy as np
import corpo as C

def b2g(P): P = np.asarray(P, float); return np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
def g2b(P): P = np.asarray(P, float); return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
def nz(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def terna_y(y, z):
    """colonne X,Y,Z: Y esatta, Z vicino a z"""
    y = nz(y); x = nz(np.cross(y, z)); return np.stack([x, y, np.cross(x, y)], 1)
def terna_yx(y, x):
    y = nz(y); z = nz(np.cross(x, y)); return np.stack([np.cross(y, z), y, z], 1)

# ossa in più: (genitore, posizione in glTF, tipo). La posizione definitiva la ritocca chi modella il pezzo.
def costruisci(d=None):
    d = d or C.carica(); J = {k: b2g(v) for k, v in d['J'].items()}
    P, R, G = {}, {}, {}
    def osso(n, g, p, r): G[n] = g; P[n] = np.array(p, float); R[n] = np.array(r, float)
    I = np.eye(3)
    osso('Hips', None, [0, 1.040, 0.0], I)
    osso('Spine02', 'Hips', [0, 1.115, -.022], I)
    osso('Spine01', 'Spine02', [0, 1.205, -.020], I)
    osso('Spine', 'Spine01', [0, 1.370, -.030], I)
    osso('neck', 'Spine', J['neck01____head'], I)
    osso('Head', 'neck', J['head____head'], I)
    for L, l, s in (('Left', 'L', 1), ('Right', 'R', -1)):
        j = lambda n: J[f'{n}.{l}____head']; t = lambda n: J[f'{n}.{l}____tail']
        cl, sp, go, po = j('clavicle'), j('upperarm01'), j('lowerarm01'), j('wrist')
        nocca = j('finger3-1'); av = np.array([0, 0, 1.0])
        du, df = nz(go - sp), nz(po - go); H = nz(np.cross(du, df))     # asse del gomito: braccio x avambraccio
        osso(L + 'Shoulder', 'Spine', cl, terna_y(sp - cl, av))
        # braccio e avambraccio: X = asse del gomito (la flessione è una rotazione attorno a X, positiva = si piega)
        osso(L + 'Arm', L + 'Shoulder', sp, terna_yx(du, H))
        osso(L + 'ForeArm', L + 'Arm', go, terna_yx(df, H))
        # mano: Y verso la nocca del medio, X lungo la fila delle nocche dall'indice al mignolo, Z = X x Y
        fila = nz(j('finger5-1') - j('finger2-1')); osso(L + 'Hand', L + 'ForeArm', po, terna_yx(nocca - po, fila))
        palmo = -R[L + 'Hand'][:, 2] * 1.0
        for i, dn in enumerate(C.DITA):
            for k in (1, 2, 3):
                a, b = J[f'finger{i+1}-{k}.{l}____head'], J[f'finger{i+1}-{k}.{l}____tail']
                # asse di flessione: perpendicolare al piano del dito (le tre falangi non sono mai allineate)
                p1, p2, p3 = J[f'finger{i+1}-1.{l}____head'], J[f'finger{i+1}-3.{l}____head'], J[f'finger{i+1}-3.{l}____tail']
                f = np.cross(p2 - p1, p3 - p2); f = nz(f) if np.linalg.norm(f) > 1e-5 else fila
                osso(f'{L}Hand{dn}{k}', L + 'Hand' if k == 1 else f'{L}Hand{dn}{k-1}', a, terna_yx(b - a, f))
        an, gi, ca, pt = j('upperleg01'), j('lowerleg01'), j('foot'), j('toe2-1')
        osso(L + 'UpLeg', 'Hips', an, terna_yx(gi - an, [1, 0, 0])); osso(L + 'Leg', L + 'UpLeg', gi, terna_yx(ca - gi, [1, 0, 0]))
        osso(L + 'Foot', L + 'Leg', ca, terna_yx(pt - ca, [1, 0, 0])); osso(L + 'ToeBase', L + 'Foot', pt, terna_yx(t('toe2-3') - pt, [1, 0, 0]))
    # ossa dell'armatura: le calcola derivate.py dalle ossa vere (cotte nelle clip), mai a mano
    osso('Visiera', 'Head', J['head____head'] + [0, .085, .02], I); osso('Falda', 'Hips', [0, 1.10, 0], I)
    for L, s in (('Left', 1), ('Right', -1)):
        for n in ('Spallaccio', 'Lama1', 'Lama2', 'Lama3'): osso(L + n, L + 'Shoulder', P[L + 'Arm'], I)      # perno nel centro della spalla
        osso(L + 'Gomito', L + 'Arm', P[L + 'ForeArm'], R[L + 'ForeArm']); osso(L + 'Ginocchio', L + 'UpLeg', P[L + 'Leg'], R[L + 'Leg'])
        osso(L + 'Scarsella', 'Hips', [.115 * s, 1.00, .115], I)
    # prese delle armi (calcolate da presa.py) e ossa in più decise da chi modella (ws/ossa_extra.json: {nome: {padre, p:[x,y,z] glTF, y:[direzione], z:[direzione]}})
    ws = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ws'); f = os.path.join(ws, 'presa.json')
    if os.path.exists(f):
        for L, b in json.load(open(f))['presa'].items(): H = L + 'Hand'; osso('PresaD' if L == 'Right' else 'PresaS', H, P[H] + R[H] @ np.array(b['p']), R[H] @ np.array(b['R']))
    if 'PresaD' in P: osso('Spada', 'PresaD', P['PresaD'], R['PresaD'])                 # la spada: figlia della mano destra, ma le clip possono spostarla (passaggio di mano)
    import glob
    for f in sorted(glob.glob(os.path.join(ws, 'ossa_extra*.json'))):
        for n, e in json.load(open(f)).items(): osso(n, e['padre'], e['p'], terna_y(e['y'], e.get('z', [0, 0, 1])) if 'y' in e else I)
    return dict(nomi=list(G), genitore=G, P=P, R=R, J=J, dati=d)

def matrici(S):
    M = {}
    for n in S['nomi']: m = np.eye(4); m[:3, :3] = S['R'][n]; m[:3, 3] = S['P'][n]; M[n] = m
    return M

if __name__ == '__main__':
    S = costruisci(); np.set_printoptions(precision=3, suppress=True); print(len(S['nomi']), 'ossa')
    for n in S['nomi']:
        if 'Hand' in n and n[-1] in '23': continue
        print(f"{n:20s} <- {str(S['genitore'][n]):16s} {S['P'][n]}  X{S['R'][n][:,0]} Y{S['R'][n][:,1]} Z{S['R'][n][:,2]}")
