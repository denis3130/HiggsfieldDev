# ciocche_ren.py: the locks of Ren's hair (v2). Tips in metres (model: +x his left, +z front), read off his drawings:
# side spikes = the same in ren.png (front) and ren_retro.png (back), so they fan out around the ear plane;
# fringe and forward locks from the head panels; diagonals fill the mane for the 3/4 views.
# Locks are wide flat flames: they leave the scalp near the crown, run over the mass, curl at the tip
# (up on the upper half, down on the lower half).
import numpy as np
import capelli as cp

def linea(az):
    a = np.abs(az)
    return np.interp(a, [0, 35, 55, 75, 95, 120, 150, 180], [1.662, 1.655, 1.632, 1.618, 1.648, 1.605, 1.572, 1.568])

def spessore(az, Y):
    """the mass over the scalp: thick on top and at the back, thin at the forehead (the fringe hangs there)"""
    a = np.abs(az)
    t = np.interp(a, [0, 30, 60, 100, 180], [0.006, 0.012, 0.024, 0.030, 0.032])
    return t * np.clip((Y - 1.56) / 0.08, 0.35, 1.0)

def tutte(campo):
    L = []
    def c(tip, w=0.05, **kw): L.append(cp.ciocca(campo, tip, w=w, **kw))
    def k(pts, w, th=0.42, root=None, punta=1.2):
        r = cp.sullo_scalpo(campo, np.asarray(root, float)) if root is not None else pts[0]
        L.append(dict(curva=cp.catmull([r] + [np.asarray(p, float) for p in pts]), w=w, th=th, punta=punta))
    # side fan, his right (x < 0), bottom to top
    c((-0.064, 1.556, 0.030), 0.030, back=0.55)
    c((-0.084, 1.576, 0.034), 0.036, back=0.50)
    c((-0.122, 1.592, 0.045), 0.046)
    c((-0.144, 1.614, 0.058), 0.048)
    c((-0.165, 1.643, 0.060), 0.052, back=0.40)
    c((-0.134, 1.664, 0.082), 0.042, back=0.40)
    c((-0.140, 1.690, 0.056), 0.050)
    c((-0.152, 1.744, 0.050), 0.050, back=0.35)
    c((-0.116, 1.742, 0.078), 0.044, back=0.35)
    c((-0.085, 1.788, 0.052), 0.046, back=0.30)
    # side fan, his left (x > 0)
    c((0.064, 1.556, 0.030), 0.030, back=0.55)
    c((0.089, 1.580, 0.036), 0.036, back=0.50)
    c((0.105, 1.586, 0.054), 0.040)
    c((0.130, 1.603, 0.050), 0.046)
    c((0.157, 1.664, 0.058), 0.052, back=0.40)
    c((0.141, 1.704, 0.072), 0.048)
    c((0.143, 1.730, 0.040), 0.048, back=0.35)
    c((0.105, 1.719, 0.044), 0.042)
    c((0.090, 1.743, 0.082), 0.044, back=0.35)
    # the top: the tall tuft hooking over to his left, the one leaning to his right, one behind
    k([(-0.004, 1.752, 0.082), (0.010, 1.790, 0.078), (0.036, 1.806, 0.072), (0.058, 1.798, 0.066), (0.068, 1.782, 0.062)], 0.052, root=(0.0, 1.0, 0.25), punta=1.4)
    k([(-0.012, 1.765, 0.048), (-0.030, 1.800, 0.044), (-0.052, 1.806, 0.040), (-0.062, 1.796, 0.038)], 0.048, root=(-0.1, 1.0, -0.1), punta=1.4)
    c((0.077, 1.793, 0.030), 0.046, back=0.30)
    # fringe: the central lock down between the eyes, two over the brows, two down the temples
    k([(0.002, 1.690, 0.162), (0.002, 1.662, 0.176), (0.0, 1.632, 0.178), (-0.002, 1.606, 0.171)], 0.030, th=0.34, root=(0.0, 0.9, 0.6))
    k([(0.024, 1.690, 0.158), (0.030, 1.664, 0.172), (0.034, 1.640, 0.170), (0.028, 1.624, 0.166)], 0.032, th=0.34, root=(0.2, 0.9, 0.6))
    k([(-0.024, 1.690, 0.160), (-0.030, 1.664, 0.174), (-0.034, 1.642, 0.171), (-0.026, 1.626, 0.168)], 0.032, th=0.34, root=(-0.2, 0.9, 0.6))
    k([(0.048, 1.686, 0.148), (0.058, 1.660, 0.150), (0.066, 1.630, 0.140), (0.068, 1.600, 0.126)], 0.032, th=0.34, root=(0.45, 0.8, 0.5))
    k([(-0.048, 1.686, 0.148), (-0.058, 1.660, 0.150), (-0.066, 1.630, 0.140), (-0.070, 1.598, 0.124)], 0.032, th=0.34, root=(-0.45, 0.8, 0.5))
    # forward locks over the brows (the profile's visor) and the top-front locks
    c((0.036, 1.662, 0.205), 0.036, back=0.35, curl=(0, 0.010, -0.010))
    c((-0.038, 1.668, 0.206), 0.036, back=0.35, curl=(0, 0.010, -0.010))
    c((0.032, 1.736, 0.168), 0.042, back=0.35)
    c((-0.034, 1.740, 0.163), 0.042, back=0.35)
    c((0.0, 1.754, 0.135), 0.044, back=0.30)
    # back and nape
    c((0.0, 1.694, -0.055), 0.054, back=0.25)
    c((0.036, 1.650, -0.058), 0.050, back=0.25)
    c((-0.038, 1.646, -0.060), 0.050, back=0.25)
    c((0.0, 1.604, -0.046), 0.048, back=0.20)
    c((0.034, 1.560, 0.012), 0.028, back=0.15, curl=(0, 0.0, -0.012))
    c((-0.034, 1.560, 0.012), 0.028, back=0.15, curl=(0, 0.0, -0.012))
    c((0.0, 1.552, 0.016), 0.028, back=0.15, curl=(0, 0.0, -0.012))
    c((0.058, 1.568, 0.012), 0.028, back=0.15, curl=(0, 0.0, -0.012))
    c((-0.058, 1.568, 0.012), 0.028, back=0.15, curl=(0, 0.0, -0.012))
    # diagonals: front-sides, back-sides, upper
    c((0.108, 1.676, 0.150), 0.046, back=0.40)
    c((-0.109, 1.673, 0.148), 0.046, back=0.40)
    c((0.115, 1.650, -0.034), 0.050, back=0.25)
    c((-0.117, 1.648, -0.034), 0.050, back=0.25)
    c((0.092, 1.744, -0.026), 0.048, back=0.25)
    c((-0.094, 1.742, -0.026), 0.048, back=0.25)
    c((0.082, 1.754, 0.128), 0.044, back=0.35)
    c((-0.084, 1.752, 0.125), 0.044, back=0.35)
    c((0.090, 1.602, -0.026), 0.044, back=0.20)
    c((-0.092, 1.600, -0.026), 0.044, back=0.20)
    return L
