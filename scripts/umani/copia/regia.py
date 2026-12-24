# regia.py: «La copia», episodio 1. Tempi, camera, pose e luci come funzioni del tempo (secondi del video). Lui guarda -y, la camera (tu) sta oltre il vetro.
import math
FPS = 24; VETRO = -0.60; PORTA_X = 0.44; FIATO = (0.0, -0.11)
# dove comincia ogni riga della voce (secondi): la registrazione è una sola, qui si allargano o stringono solo le pause
VOCE = [(0.0, 4.50, 0.85), (5.62, 8.62, 5.65), (9.15, 13.75, 9.0), (14.28, 17.28, 13.95), (17.72, 20.80, 17.9), (21.23, 27.75, 21.2), (28.30, 30.50, 32.0),
        (31.09, 35.00, 35.0), (35.65, 39.65, 39.0), (40.14, 41.50, 43.4), (41.77, 42.75, 48.2), (43.35, 46.45, 49.05), (46.59, 50.95, 52.05), (51.19, 56.92, 56.35)]   # (da, a, nel video)
CARTE = 48.0; FINE = 62.6
STACCHI = [0, 5.5, 8.85, 17.65, 24.1, 27.7, 34.05, 38.85, 43.1, CARTE]
PIEGA_APERTA = {'21': -4, '22': -14, '23': -6, '31': -4, '32': -16, '33': -6, '41': -4, '42': -16, '43': -6, '51': -4, '52': -14, '53': -6, 'polso': 38}
PIEGA_PUNTA = {'21': 8, '22': 4, '23': 2, '31': 62, '32': 72, '33': 40, '41': 68, '42': 74, '43': 40, '51': 70, '52': 70, '53': 40, '11': (34, (0, -0.8, -0.6)), '12': (26, (0, -0.75, -0.65)), '13': (30, (0, -0.7, -0.7)), 'polso': 12}
def ls(a, b, t): x = min(1, max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x)
def fra(a, b, k): return tuple(x + (y - x) * k for x, y in zip(a, b))
def onda(t, *f): return sum(math.sin(t * w + p) for w, p in f) / len(f)
def battito(t, t0, giu=0.09, chiuso=0.05, su=0.16): return ls(t0, t0 + giu, t) * (1 - ls(t0 + giu + chiuso, t0 + giu + chiuso + su, t))
def scena(t): return max(i for i, s in enumerate(STACCHI) if t >= s)

# la scritta: tratti dei caratteri in una cella 1 x 1 (x, z)
G = {'N': [[(0, 0), (0, 1), (1, 0), (1, 1)]], 'O': [[(0.5 + 0.5 * math.sin(a * math.pi / 8), 0.5 + 0.5 * math.cos(a * math.pi / 8)) for a in range(0, -17, -1)]], 'A': [[(0, 0), (0.5, 1), (1, 0)], [(0.2, 0.36), (0.8, 0.36)]],
     'P': [[(0, 0), (0, 1), (0.65, 0.98), (0.95, 0.76), (0.65, 0.52), (0, 0.48)]], 'R': [[(0, 0), (0, 1), (0.65, 0.98), (0.95, 0.76), (0.65, 0.52), (0, 0.48)], [(0.35, 0.48), (1, 0)]], 'I': [[(0.5, 1), (0.5, 0)]], 'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, 0.5), (0.8, 0.5)]]}
def scritta():
    out = []; tr = 0.0
    for riga, x0, z0, h in (('NON', -0.082, 0.004, 0.056), ('APRIRE', -0.142, -0.080, 0.056)):
        x = x0
        for j, c in enumerate(riga):
            la = 0.012 if c == 'I' else 0.034
            for s in G[c]: out.append([(x + px * la, z0 + 0.0035 * math.sin(j * 2.1 + x0 * 40) + pz * h) for px, pz in s])
            x += la + 0.0185
    return out
SCRITTA = scritta(); T_SCR = (28.75, 31.75)
def _percorso():
    ev, tot = [], 0.0; prima = None
    for s in SCRITTA:
        if prima: d = math.dist(prima, s[0]) * 0.55; ev.append((tot, tot + d, prima, s[0], False)); tot += d
        for a, b in zip(s, s[1:]): d = math.dist(a, b); ev.append((tot, tot + d, a, b, True)); tot += d
        prima = s[-1]
    return ev, tot
EV, TOT = _percorso()
def dito(t):
    """posizione della punta e tratti già fatti al tempo t"""
    u = min(1, max(0, (t - T_SCR[0]) / (T_SCR[1] - T_SCR[0]))) * TOT; tratti, cur = [], None; p, giu = EV[0][2], False
    for a, b, A, B, segna in EV:
        if u <= a and a > 0: break
        k = min(1, (u - a) / max(1e-6, b - a)); q = (A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k); p, giu = q, segna
        if segna:
            if cur is None: cur = [A]; tratti.append(cur)
            cur.append(q)
        else: cur = None
    return p, giu, tratti
def vetro(t):
    al = []; f = 0; tr = []; col = []
    if t >= STACCHI[3] and t < STACCHI[5]:                                                               # l'alone caldo attorno alla mano
        al.append((-0.13, 0.035, 0.085, 0.12, 0.55 * ls(19.2, 21.0, t)))
    if t >= STACCHI[5] and (t < STACCHI[6] or t >= STACCHI[8]):
        f = max(0.75 * ls(27.95, 28.5, t), 0) + 0.25 * ls(28.5, 28.9, t); f *= 1 - 0.30 * ls(43, 48, t); al.append((0.0, -0.022, 0.205, 0.135, f)); al.append((0.03, -0.01, 0.15, 0.15, f * 0.95))
        _, _, tr = dito(t); k = ls(31.9, 34.5, t) * 0.4 + 0.6 * ls(43, 47, t); col = [(x, z, z - l * k) for x, z, l in ((-0.082, 0.004, 0.03), (0.004, 0.006, 0.02), (-0.108, -0.08, 0.05), (0.030, -0.078, 0.065), (0.108, -0.08, 0.04))] if k > 0.02 else []
    return dict(aloni=[a for a in al if a[4] > 0.002], tratti=tr, colature=col)

def uomo(t, M):
    EZ = M['EZ']; s = scena(t); mira = [0.0, -1.35, EZ]
    p = dict(chiuso=0, aperto=0.32, sorriso=-0.16, ritratta=0, socchiusa=0, su=0, giu=0, ombra=0, testa=[0, 0, 0], corpo=[0.0025 * onda(t, (0.9, 0), (1.37, 1)), 0, 0.0016 * math.sin(t * 1.5)], dondola=[0.25 * math.sin(t * 1.5 + 0.6), 0.35 * onda(t, (0.7, 2), (1.1, 0)), 0])
    te = [0.7 * onda(t, (0.8, 1), (1.9, 0)), 0.6 * onda(t, (0.66, 0), (1.5, 2)), 0.5 * onda(t, (0.5, 0.4), (1.2, 1))]
    if s == 0:
        p['chiuso'] = battito(t, 0.42, 0.10, 0.07, 0.20); te[1] += 3 * ls(1.5, 5.4, t); p['ombra'] = 0.1 * ls(2, 5, t)
    elif s == 1: te[1] += 1.5
    elif s == 2:
        g = ls(10.65, 11.7, t) - ls(13.2, 14.4, t); te[0] += -27 * g; te[2] += 3 * g; mira = [0.0 - 0.55 * (ls(10.45, 10.8, t) - ls(12.4, 12.7, t)), -1.35, EZ]
        r = ls(15.35, 17.3, t); p['sorriso'] = -0.16 + 0.80 * r; p['aperto'] = 0.32 + 0.1 * r; te[1] += 7.5 * r; te[2] += 2.5 * r; p['giu'] = 0.2 * r; p['chiuso'] = battito(t, 10.45)
    elif s == 3: p['corpo'][1] = -0.05; mira = fra((0, -1.35, EZ), (-0.13, VETRO, EZ - 0.08), 0.7 * (ls(18.0, 18.4, t) - ls(20.4, 20.7, t))); p['chiuso'] = battito(t, 20.35)
    elif s == 4: p['corpo'][1] = -0.05 - 0.21 * ls(24.1, 26.8, t); p['aperto'] = 0.32 + 0.15 * ls(25, 27, t); p['su'] = 0.3 * ls(25.5, 27, t); p['chiuso'] = battito(t, 25.1); te[1] += 2
    elif s == 5:
        p['corpo'][1] = -0.26; b = ls(27.75, 28.0, t) - ls(28.6, 28.9, t); p['socchiusa'] = 0.28 * b; te[1] += -2.5 * b; (dx, dz), _, _ = dito(t); q = ls(28.6, 28.8, t) - ls(31.8, 32.0, t); mira = fra((0, -1.35, EZ), (dx, VETRO, EZ - 0.11 + dz), 0.38 * q)
        te[0] += 3.5 * q * dx / 0.14; te[1] += 3 * q; p['su'] = 0.5; p['aperto'] = 0.3 + 0.35 * ls(32, 33, t); p['chiuso'] = max(battito(t, 28.45), battito(t, 31.85))
    elif s == 8:
        p['corpo'][1] = -0.26; e = ls(43.1, 44.2, t); p['aperto'] = 0.55 + 0.35 * e; p['su'] = 0.75; p['ritratta'] = 0.15; te[1] += 2; no = ls(44.3, 44.8, t) * (1 - ls(47.0, 47.6, t)); te[0] += 8.5 * no * math.sin((t - 44.3) * 2 * math.pi / 1.25)
    p['testa'] = te; p['sguardo'] = mira; return p

def quadro(t, M):
    EZ, YF, PAV = M['EZ'], M['YF'], M['PAV']; s = scena(t); u = (t - STACCHI[s]) / ((STACCHI + [FINE])[s + 1] - STACCHI[s]); m = (0.004 * onda(t, (1.1, 0), (2.3, 1)), 0, 0.004 * onda(t, (0.9, 2), (1.9, 0)))   # la camera è una testa: non sta mai ferma
    q = dict(uomo=uomo(t, M), mani={}, porta=0.0, maniglia=0.0, parete=False, piedi=False, luci={}, espo=0.25); ny = -0.17 + q['uomo']['corpo'][1]; fu = (0, ny + 0.03, EZ)
    tr = 1.0 - (0.45 if (int(t * 24) * 7919 % 97) < 5 else 0) if s in (0, 1, 8) else 1.0                      # il neon che ogni tanto cede
    q['luci']['tutte'] = tr
    if s == 0: c = dict(da=(0, -1.42 + 0.14 * u, EZ + 0.005), a=(0, 0, EZ - 0.03 + 0.012 * u), lente=108, fuoco=fu, f=5.6)
    elif s == 1: c = dict(da=(0.16 - 0.05 * u, -2.30 + 0.10 * u, EZ + 0.04), a=(0.0, VETRO, EZ - 0.17), lente=33, fuoco=(0, -0.2, EZ), f=5.6); q['parete'] = True
    elif s == 2:
        g = ls(9.2, 10.0, t) - ls(12.9, 14.0, t); r = ls(15.2, 17.6, t); c = dict(da=(0.05 * g, -1.36 + 0.18 * r, EZ + 0.005), a=(-0.028 * g, 0, EZ - 0.03 - 0.008 * r), lente=88, fuoco=fu, f=5.6, storta=-3.0 * g)
    elif s == 3:
        c = dict(da=(-0.02, -1.42, EZ - 0.02), a=(-0.065, VETRO, EZ - 0.075), lente=52, fuoco=(-0.13, VETRO, EZ), f=8)
        a = ls(17.75, 18.75, t); b = ls(18.15, 19.1, t); via = ls(21.35, 22.35, t)
        q['mani']['tua'] = ((-0.13 - 0.05 * (1 - a) - 0.10 * via, 0.22 * (1 - a) + 0.30 * via, EZ - 0.085 - 0.30 * (1 - a) - 0.36 * via), (0, 0, 0)) if via < 1 else None
        q['alza'] = ls(0, 0.7, b)
        q['mani']['sua'] = ((-0.13 - 0.03 * (1 - b), 0.16 * (1 - b) + 0.0, EZ - 0.085 - 0.30 * (1 - b)), (0, 0, 0))
    elif s == 4:
        c = dict(da=fra((-0.02, -1.42, EZ - 0.02), (0, -1.40, EZ), ls(24.1, 26.5, t)), a=fra((-0.045, VETRO, EZ - 0.055), (-0.02, VETRO, EZ - 0.045), ls(24.1, 26.5, t)), lente=52 + 8 * u, fuoco=fu, f=8); q['mani']['sua'] = ((-0.13, 0, EZ - 0.085), (0, 0, 0))
    elif s == 5:
        c = dict(da=(0, -1.42, EZ - 0.01), a=(0, VETRO, EZ - 0.055), lente=52 + 3 * u, fuoco=(0, VETRO - 0.01 + 0.10 * (1 - ls(27.9, 28.6, t)), EZ), f=8); (dx, dz), giu, _ = dito(t); a = ls(28.35, 28.75, t); via = ls(31.75, 32.12, t)
        q['alza'] = min(ls(0, 0.6, a), 1 - ls(0.4, 1, via))
        if 0 < a and via < 1: q['mani']['dito'] = ((dx - 0.05 * (1 - a) - 0.06 * via, (0 if giu else 0.006) + 0.12 * (1 - a) + 0.16 * via, EZ + FIATO[1] + dz - 0.22 * (1 - a) - 0.46 * via), (30, 0, 24))
    elif s == 6:
        c = dict(da=(0.18, -0.42 + 0.30 * u, EZ - 0.10), a=(PORTA_X - 0.03, YF, EZ - 0.42 - 0.08 * u), lente=29, fuoco=(PORTA_X, YF, EZ), f=5.6); q['uomo'] = None; q['piedi'] = True
        q['scossa'] = sum(0.007 * math.exp(-(t - b) * 26) * math.cos((t - b) * 95) for b in BUSSA if t >= b); q['espo'] = 0.7; q['luci'] = {'soffitto_l': 0.7, 'lato': 0.25, 'dietro': 0.25, 'sua': 0.5, 'corridoio': 3}
    elif s == 7:
        c = dict(da=(PORTA_X + 0.08, YF - 0.86 + 0.10 * u, PAV + 1.17), a=(PORTA_X + 0.255, YF, PAV + 1.01), lente=48, fuoco=(PORTA_X + 0.3, YF - 0.05, PAV + 1.03), f=4); q['uomo'] = None; q['maniglia'] = 24 * ls(40.6, 41.6, t) - 20 * ls(41.75, 41.95, t) + 26 * ls(42.25, 42.9, t); q['espo'] = 0.6; q['luci'] = {'soffitto_l': 0.7, 'lato': 0.25, 'dietro': 0.35, 'sua': 0.5}
    else:
        c = dict(da=(-0.03, -1.40 + 0.06 * u, EZ), a=(0.014, VETRO, EZ - 0.045), lente=47, fuoco=(0, ny + 0.03 + 0.7 * ls(45.6, 46.6, t) * 0, EZ), f=8); q['porta'] = 74 * ls(44.7, 46.9, t); q['terzo'] = t > 44.6; q['terzo_x'] = 0.05; q['terzo_y'] = 0.75 - 0.30 * ls(46.4, 48.0, t); q['luci'].update(soffitto_l=0.4, corridoio=1.5)
    c['da'] = tuple(x + y for x, y in zip(c['da'], m)); q['camera'] = c; return q
BUSSA = (34.12, 34.42, 34.72, 37.98, 38.22, 38.46)
