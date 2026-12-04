# ciocche3.py: the locks of Ren's hair (third version), read off his drawings (metres; +x his left, +z front).
# Side flames: the tips of ren.png (front) and ren_retro.png (back) are the same, so they stand around the ear plane
# with their flat face to the front. Fringe and the forward 'visor': the head panels (front and profile).
import numpy as np
import capelli3 as c3

C0 = c3.C0

def linea(az):
    """the hairline (y) around the head, by azimuth (0 front, 90 his left, 180 back)"""
    a = np.abs(az)
    return np.interp(a, [0, 35, 55, 75, 95, 120, 150, 180], [1.664, 1.656, 1.634, 1.622, 1.650, 1.605, 1.572, 1.566])

def massa(az, el):
    """the thickness of the hair mass over the skull: thin at the forehead, full on top and at the back"""
    a = np.abs(az)
    t = np.interp(a, [0, 25, 50, 90, 130, 180], [0.006, 0.012, 0.022, 0.026, 0.030, 0.030])
    f = np.interp(el, [-40, -10, 20, 50, 90], [0.6, 0.85, 1.0, 1.25, 1.35])
    return t * f

def tutte(sc):
    L = []
    def fl(tip, w=0.046, **kw):                       # a side flame (flat face to the front)
        kw.setdefault('faccia', (0, 0, 1)); kw.setdefault('back', 0.55); kw.setdefault('off', 0.016)
        kw.setdefault('s1', 0.55); kw.setdefault('th', 0.55)
        y = tip[1]; kw.setdefault('curl', (0, -0.012, 0) if y > 1.665 else ((0, 0.010, 0) if y < 1.61 else (0, -0.004, 0)))
        L.append(c3.ciocca(sc, tip, w=w, **kw))
    def lay(tip, w=0.05, **kw):                       # a layer lock lying over the head (flat against it)
        kw.setdefault('back', 0.6); kw.setdefault('off', 0.014); kw.setdefault('s1', 0.62); kw.setdefault('th', 0.38)
        L.append(c3.ciocca(sc, tip, w=w, **kw))
    def pts(P, w, root, th=0.38, faccia=None, punta=1.15, base=0.55):   # a lock through given points
        r = C0 + c3.unit(root) * (sc.r(root) - 0.004)
        L.append(c3.ciocca(sc, P[-1], pts=np.vstack([r, np.asarray(P, float)]), w=w, th=th, faccia=faccia, punta=punta, base=base))

    # --- fringe: each lock from its own root on the top-front, forward (the visor of the profile), down over the forehead
    for tip, root, bul, mid, w in (((0.000, 1.606, 0.174), (0.00, 0.95, 0.30), (0.000, 1.700, 0.196), (0.000, 1.655, 0.193), 0.028),
                                   ((-0.026, 1.628, 0.171), (-0.12, 0.95, 0.35), (-0.020, 1.712, 0.188), (-0.027, 1.668, 0.190), 0.032),
                                   ((0.026, 1.622, 0.171), (0.12, 0.95, 0.35), (0.022, 1.692, 0.194), (0.028, 1.655, 0.190), 0.030),
                                   ((-0.052, 1.633, 0.160), (-0.30, 0.90, 0.30), (-0.045, 1.705, 0.178), (-0.053, 1.668, 0.180), 0.034),
                                   ((0.050, 1.640, 0.160), (0.30, 0.90, 0.30), (0.046, 1.716, 0.176), (0.052, 1.676, 0.178), 0.034),
                                   ((-0.074, 1.604, 0.130), (-0.50, 0.80, 0.25), (-0.066, 1.690, 0.160), (-0.076, 1.650, 0.155), 0.034),
                                   ((0.074, 1.610, 0.130), (0.50, 0.80, 0.25), (0.066, 1.684, 0.160), (0.077, 1.650, 0.155), 0.034)):
        pts([bul, mid, tip], w, root=root, th=0.34)
    # two forward spikes over the brows (the profile)
    pts([(-0.030, 1.728, 0.150), (-0.036, 1.700, 0.190), (-0.040, 1.664, 0.212)], 0.034, root=(-0.2, 0.95, 0.2), th=0.38)
    pts([(0.030, 1.736, 0.145), (0.034, 1.708, 0.188), (0.036, 1.674, 0.210)], 0.034, root=(0.2, 0.95, 0.2), th=0.38)
    # --- top flames rising from the crown: the tall tuft hooking to his left, the highest one, one to each side
    pts([(0.000, 1.755, 0.082), (0.012, 1.790, 0.078), (0.036, 1.806, 0.072), (0.058, 1.798, 0.066), (0.068, 1.782, 0.062)],
        0.050, root=(0.0, 1.0, 0.25), faccia=(0, 0, 1), th=0.40, punta=1.3)
    pts([(0.006, 1.760, 0.040), (-0.004, 1.792, 0.036), (-0.018, 1.807, 0.032)], 0.048, root=(0.05, 1.0, -0.15),
        faccia=(0, 0, 1), th=0.40, punta=1.2)
    pts([(-0.030, 1.765, 0.058), (-0.062, 1.788, 0.052), (-0.084, 1.787, 0.050)], 0.046, root=(-0.15, 1.0, -0.1),
        faccia=(0, 0, 1), th=0.40)
    pts([(0.040, 1.765, 0.004), (0.066, 1.786, -0.004), (0.080, 1.782, -0.010)], 0.044, root=(0.12, 1.0, -0.35),
        faccia=(0, 0, 1), th=0.40)
    # --- side flames, his right (x < 0), from the front and back silhouettes
    for tip, w in (((-0.1074, 1.7501, 0.070), 0.040), ((-0.1190, 1.7385, 0.030), 0.040), ((-0.1507, 1.7434, 0.045), 0.048),
                   ((-0.1385, 1.6897, 0.070), 0.046), ((-0.1641, 1.6433, 0.050), 0.052), ((-0.1324, 1.6629, 0.020), 0.044),
                   ((-0.1434, 1.6153, 0.060), 0.046), ((-0.1202, 1.6055, 0.030), 0.040), ((-0.1190, 1.5897, 0.070), 0.040),
                   ((-0.0799, 1.5787, 0.035), 0.034), ((-0.0598, 1.5549, 0.030), 0.030), ((-0.1421, 1.7275, 0.010), 0.046),
                   ((-0.1312, 1.6726, -0.005), 0.044), ((-0.0921, 1.5836, 0.010), 0.034)):
        fl(tip, w)
    # his left
    for tip, w in (((0.0891, 1.7403, 0.075), 0.042), ((0.1397, 1.7019, 0.060), 0.048), ((0.1495, 1.6604, 0.050), 0.052),
                   ((0.1275, 1.6055, 0.060), 0.044), ((0.1007, 1.5848, 0.070), 0.038), ((0.0848, 1.5823, 0.040), 0.034),
                   ((0.0634, 1.5549, 0.030), 0.030), ((0.1458, 1.7409, 0.020), 0.046), ((0.1013, 1.7477, 0.010), 0.042),
                   ((0.1568, 1.6421, 0.010), 0.048), ((0.1385, 1.6067, 0.000), 0.042), ((0.1141, 1.5994, 0.020), 0.038)):
        fl(tip, w)
    # --- the back: layers over the back of the head, pointing back and down
    for tip, w in (((0.000, 1.705, -0.048), 0.056), ((0.046, 1.665, -0.044), 0.052), ((-0.046, 1.665, -0.044), 0.052),
                   ((0.000, 1.625, -0.040), 0.052), ((0.082, 1.712, -0.028), 0.050), ((-0.082, 1.712, -0.028), 0.050),
                   ((0.094, 1.632, -0.022), 0.048), ((-0.094, 1.632, -0.022), 0.048), ((0.040, 1.745, -0.030), 0.050),
                   ((-0.040, 1.745, -0.030), 0.050)):
        lay(tip, w, back=0.45)
    # the nape: short locks down over the back of the neck
    for x in (-0.046, -0.022, 0.0, 0.022, 0.046):
        lay((x, 1.552 + abs(x) * 0.25, 0.012 + abs(x) * 0.25), 0.034, back=0.25, off=0.010, s1=0.75, punta=1.0)
    # --- fill in the diagonals (the 3/4 views): front-sides and back-sides
    for sx in (-1, 1):
        lay((sx * 0.100, 1.690, 0.128), 0.046, back=0.5)
        lay((sx * 0.092, 1.735, 0.104), 0.044, back=0.5)
        lay((sx * 0.110, 1.660, -0.018), 0.048, back=0.5)
        lay((sx * 0.100, 1.735, -0.008), 0.048, back=0.5)
    return L
