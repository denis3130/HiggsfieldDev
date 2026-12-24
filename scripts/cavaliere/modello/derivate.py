# derivate.py: le ossa dell'armatura, calcolate dalle ossa vere. Entrano ed escono rotazioni LOCALI (T,3,3) in glTF. Usato da vedi.py (pose) e mosse.py (clip).
import numpy as np
SPALLA = dict(LeftSpallaccio=(.25, 18), LeftLama1=(.45, 60), LeftLama2=(.72, 110), LeftLama3=(1.0, 180), RightSpallaccio=(.45, 35), RightLama1=(.62, 75), RightLama2=(.82, 120), RightLama3=(1.0, 180))   # quota dell'alzata del braccio, massimo in gradi
SCARSELLA = dict(gioco=10, massimo=95, lato=.55); FALDA = .5
def _asse(a, t):
    a = a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12); K = np.zeros(a.shape[:-1] + (3, 3)); K[..., 0, 1], K[..., 0, 2], K[..., 1, 0], K[..., 1, 2], K[..., 2, 0], K[..., 2, 1] = -a[..., 2], a[..., 1], a[..., 2], -a[..., 0], -a[..., 1], a[..., 0]; t = np.asarray(t, float)[..., None, None]; return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def _parte(D, k):
    """k della rotazione D (T,3,3)"""
    c = np.clip((np.trace(D, axis1=-2, axis2=-1) - 1) / 2, -1, 1); a = np.stack([D[..., 2, 1] - D[..., 1, 2], D[..., 0, 2] - D[..., 2, 0], D[..., 1, 0] - D[..., 0, 1]], -1); return _asse(a, np.arccos(c) * k)
def calcola(L, S):
    P, R, G = S['P'], S['R'], S['genitore']; loc = lambda n: R[G[n]].T @ R[n]; o = {}
    for s_, X in ((1, 'Left'), (-1, 'Right')):
        # spalla: solo il movimento del braccio su e giù e avanti e indietro (mai la sua torsione), nel riferimento della clavicola
        d0 = loc(X + 'Arm')[:, 1]; d = L[X + 'Arm'][..., 1]; ax = np.cross(np.broadcast_to(d0, d.shape), d); an = np.arctan2(np.linalg.norm(ax, axis=-1), d @ d0)
        for n in ('Spallaccio', 'Lama1', 'Lama2', 'Lama3'):
            k, m = SPALLA[X + n]; m = np.radians(m); t = k * an; t = m * np.tanh(t / m) if m < 1.6 else np.minimum(t, m); o[X + n] = _asse(ax, t) @ loc(X + n)
        for a, b in (('Gomito', 'ForeArm'), ('Ginocchio', 'Leg')): y0 = loc(X + b)[:, 1]; y = L[X + b][..., 1]; ax = np.cross(np.broadcast_to(y0, y.shape), y); o[X + a] = _asse(ax, np.arctan2(np.linalg.norm(ax, axis=-1), y @ y0) * .5) @ loc(X + a)      # solo la piega: la torsione dell'avambraccio non gira la cubitiera
        y0 = loc(X + 'UpLeg')[:, 1]; y = L[X + 'UpLeg'][..., 1]; fl = np.degrees(np.arctan2(y[..., 2], -y[..., 1]) - np.arctan2(y0[2], -y0[1])); fl = (fl + 180) % 360 - 180; fl = np.where(fl < -120, fl + 360, fl); g = fl - SCARSELLA['gioco']; g = np.where(g > 0, g, 0) + 4 * np.log1p(np.exp(-np.abs(g) / 4)) * (g > -30); g = np.minimum(g, SCARSELLA['massimo']); ab = np.degrees(np.arcsin(np.clip(y[..., 0] * s_, -1, 1)) - np.arcsin(np.clip(y0[0] * s_, -1, 1))) * SCARSELLA['lato']; ab = np.clip(ab, -12, 40)
        o[X + 'Scarsella'] = _asse(np.broadcast_to(np.array([0, 0, 1.]), y.shape), np.radians(ab) * s_) @ _asse(np.broadcast_to(np.array([-1., 0, 0]), y.shape), np.radians(g)); o['_' + X] = fl
    D = L['Spine02']; F = _parte(D, FALDA); su = np.clip((np.maximum(o.pop('_Left'), o.pop('_Right')) - 85) / 35, 0, 1) * np.radians(9); o['Falda'] = F @ _asse(np.broadcast_to(np.array([-1., 0, 0]), su.shape + (3,)), su); return o
