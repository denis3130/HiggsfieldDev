"""Quello che la barella del soccorso ha in piu' di quella dell'ospedale (assets/arredi/barella.json, stesso riferimento): maniglie alte ai due capi, asta con la flebo,
ponte per il defibrillatore, cavi del cuore, cinghie, cuscino e la coperta caduta davvero sulle gambe del paziente (corpo_steso.py).
   /opt/blender/venv/bin/python strumenti/arredi_medici/soccorso.py          Testa della barella verso +Y (nel gioco -z)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, stoffa as s, flebo, corpo_steso as corpo
from mathutils.bvhtree import BVHTree   # dopo comune: prima serve bpy
from letti import COPERTA, LENZ

CROMO, NERO, GOMMA, CINGHIA = 'cromo|ruggine=.25', 'lucida:#2a2c2f|r=.34', 'gomma:#232426|r=.72', 'tela:#b5402a|foto=Fabric060|passo=.05|sporco=.5'
PAZIENTI = ('paziente1', 'paziente2', 'paziente3', 'paziente4'); Z = lambda y: float(corpo.schienale(np.array(-y)))
blender = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)


def maglia(nome, V, F):
    me = c.bpy.data.meshes.new(nome); me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.update(); o = c.bpy.data.objects.new(nome, me); c.bpy.context.scene.collection.objects.link(o); me.materials.append(c.materiale('x')); return o


def materasso(largo=.285, sotto=.10):
    Y = [-.80, -.60, -.30, 0, .25, .33, .37, .45, .65, .85, .99]; V, F = [], []
    for y in Y: z = Z(y); V += [(-largo, y, z), (largo, y, z), (largo, y, z - sotto), (-largo, y, z - sotto)]
    for i in range(len(Y) - 1):
        for k in range(4): a, b = i * 4 + k, i * 4 + (k + 1) % 4; F.append((a, b, b + 4, a + 4))
    n = (len(Y) - 1) * 4; return maglia('materasso', V, F + [(3, 2, 1, 0), (n, n + 1, n + 2, n + 3)])


def corpi(braccia=False, quali=PAZIENTI, lod=1):
    L = []
    for q in quali:
        V, T, O = corpo.posa(q, lod=lod); V = V + [0, corpo.PIANO, corpo.BACINO]; V[:, 1] = np.maximum(V[:, 1], corpo.schienale(V[:, 2]) + .001); via = np.array([any(k in o for k in ('UpperArm', 'Forearm', 'Hand', 'Finger')) for o in O['osso']])
        if not braccia: T = T[~via[T].any(1)]
        L.append(maglia(f'corpo_{q}', blender(V), T)); L[-1]['osso'] = 1
    return L


def stoffe():
    """La coperta cade dall'alto sulle gambe e si ferma tra materasso e sponde; il cuscino si gonfia tra schienale e testa."""
    O = [s.ostacolo(materasso(), .003, 55)] + [s.ostacolo(o, .004, 40) for o in corpi()] + [s.ostacolo(c.scatola((.018, 1.02, .40), (x * .378, -.14, .68), .006, 1, 'x', nome='sponda'), .003, 5) for x in (-1, 1)]; rng = np.random.default_rng(4); f = rng.random(9) * 6.28; L, Y0 = 1.27, .455   # lunga, bordo alto (verso la testa)
    cus = s.federa(.50, .36, .0185, .024, mat=LENZ, nome='cuscino'); c.sposta(cus, (0, .850, Z(.850) + .052), (32, 0, 0)); s.stoffa(cus, .26, 24, .30, 9, pressione=17, restringi=-.03, distanza=.003, distanza_se=.004, aria=2, attrito=50)
    def piega(x, y):
        y = Y0 - L / 2 + y; onda = .012 * math.sin(x * 9 + f[0]) * math.sin(y * 7 + f[1]) + .008 * math.sin(x * 19 + y * 12 + f[2]) + .005 * math.sin(y * 27 + f[3]); g = max(0, abs(x) - .305); top = 1.005 + max(0, y - .02) * .48 + onda; return (math.copysign(min(abs(x), .305) + .010 * math.sin(y * 16 + f[4]) * min(1, g * 20), x), y, top - g)
    cop = s.telo(.98, L, .0185, mat=COPERTA, nome='coperta', piega=piega); s.stoffa(cop, .40, 18, .75, 6, restringi=-.02, distanza=.004, distanza_se=.005, aria=1.2, attrito=30); s.simula([cop, cus], 85); A = s.ferma(cop), s.ferma(cus); [c.bpy.data.objects.remove(o) for o in (cop, cus, *O)]; return [[*A]]


def quota(*obs):
    """z(x, y) della cosa piu' alta tra gli oggetti dati."""
    alberi = []
    for o in obs: me = o.data; me.calc_loop_triangles(); alberi.append(BVHTree.FromPolygons([v.co[:] for v in me.vertices], [t.vertices[:] for t in me.loop_triangles]))
    def z(x, y, alt=.5):
        h = [q[0].z for q in (a.ray_cast((x, y, 2.), (0, 0, -1)) for a in alberi) if q[0] is not None]; return max(h) if h else alt
    return z


def cinghia(z, y, largo=.046, fibbia=.05):
    """Fascia tesa sopra la coperta da una sponda all'altra, con la fibbia: sale tra materasso e sponda, e dove il corpo scende resta tirata."""
    X = np.linspace(-.315, .315, 43); H = np.array([max(z(x, y + d) for d in (-largo / 2, 0, largo / 2)) for x in X]) + .0045; Q = [(x, h) for x, h in zip(X, H)]; Q = [(-.335, .50), (-.333, .60)] + Q + [(.333, .60), (.335, .50)]
    tesa = []   # inviluppo di sopra: la fascia non entra negli avvallamenti
    for q in Q[2:-2]:
        while len(tesa) > 1 and (tesa[-1][0] - tesa[-2][0]) * (q[1] - tesa[-2][1]) - (tesa[-1][1] - tesa[-2][1]) * (q[0] - tesa[-2][0]) >= 0: tesa.pop()
        tesa.append(q)
    xs, hs = zip(*tesa); H2 = np.maximum(np.interp(X, xs, hs) * .55 + H * .45, H); Q = Q[:2] + list(zip(X, H2)) + Q[-2:]; V, F, U, l = [], [], [], 0; Q = np.array(Q); S = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
    N = np.gradient(Q, axis=0); N = np.stack([-N[:, 1], N[:, 0]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); N[:2] = [-1, 0]; N[-2:] = [1, 0]
    for i, (q, n) in enumerate(zip(Q, N)):
        for d, k in ((-1, .0), (-1, .0018), (1, .0018), (1, .0)): V.append((q[0] + n[0] * k, y + d * largo / 2, q[1] + n[1] * k))
    for i in range(len(Q) - 1):
        for k in range(4): a, b = i * 4 + k, i * 4 + (k + 1) % 4; F.append((a, a + 4, b + 4, b)); u = [0, .0018, largo, largo + .0018][k]; w = [.0018, largo, largo + .0018, largo + .0036][k]; U += [(S[i], u), (S[i + 1], u), (S[i + 1], w), (S[i], w)]
    me = c.bpy.data.meshes.new('cinghia'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(U, np.float32).ravel()); me.update(); P = [c._oggetto('cinghia', me, CINGHIA)]; i = int(np.argmin(np.abs(Q[:, 0] - fibbia))); a = math.degrees(math.atan2(Q[i + 1][1] - Q[i - 1][1], Q[i + 1][0] - Q[i - 1][0])); q = (Q[i][0], y, Q[i][1] + .005)
    K = [c.scatola((.060, .058, .011), (0, 0, 0), .004, 2, NERO, nome='fibbia'), c.scatola((.024, .030, .004), (.004, 0, .0068), .0016, 2, 'lucida:#b3261c|r=.3', nome='tasto'), c.scatola((.030, .034, .005), (.040, 0, -.001), .0015, 1, 'acciaio', nome='linguetta')]; [c.sposta(o, q, (0, -a, 0)) for o in K]; return P + K


def maniglie():
    P = []; U = c.Vector
    for capo in (1, -1):   # 1 testa (chi spinge), -1 piedi (chi tira)
        q = [(.335, .600, .545), (.357, .725, .600), (.357, .990, .915), (.315, 1.065, .985)] if capo > 0 else [(.300, .955, .545), (.300, 1.010, .700), (.300, 1.060, .930), (.262, 1.065, .985)]; T = [(x, capo * y, z) for x, y, z in q] + [(-x, capo * y, z) for x, y, z in reversed(q)]
        P.append(c.tubo(T, .0120, 12, [0, .05, .07, .045, .045, .07, .05, 0], 5, CROMO, nome='maniglia'))
        for d in (-1, 1):
            a, b = (.100, .292) if capo > 0 else (.095, .245); P.append(c.tornio([(.0122, 0), (.0172, .002), (.0172, .010), (.0160, .013)] + [v for i in range(9) for v in ((.0160, .016 + i * (b - a - .032) / 9), (.0153, .016 + (i + .5) * (b - a - .032) / 9))] + [(.0160, b - a - .013), (.0172, b - a - .010), (.0172, b - a - .002), (.0122, b - a)], (d * a, capo * 1.065, .985), (0, 90 * d, 0), 14, GOMMA, 'impugnatura'))
            x, y, z = q[0]; P.append(c.scatola((.040, .060, .050), (d * (x - .004), capo * (y + .006), z), .006, 2, NERO, nome='morsetto')); P.append(p.manopola((d * (x + .016), capo * (y + .006), z), (0, 90 * d, 0), .015, .020, NERO, 8))
    return P


def asta(polso):
    """Palo sul lato sinistro del paziente, sacca di fisiologica rivolta a chi spinge, tubicino fino alla cannula nel polso."""
    x, y, alta = .352, .470, 1.70; P = [c.tubo([(x, y, .52), (x, y, 1.14)], .0115, 12, mat=CROMO, nome='palo'), c.tubo([(x, y, 1.10), (x, y, alta - .03)], .0085, 10, mat='cromo|r=.09|ruggine=.1', nome='palo'), c.tornio([(.0115, 0), (.0175, .002), (.0185, .010), (.0185, .044), (.0155, .052), (.0088, .054)], (x, y, 1.10), lati=14, mat=NERO, nome='collare'), p.manopola((x + .016, y, 1.125), (0, 90, 0), .013, .018, NERO, 7), c.scatola((.046, .050, .060), (x - .004, y, .56), .006, 2, NERO, nome='morsetto')]
    for a in (0, 180): u = c.Vector((0, math.cos(math.radians(a)), 0)); z = c.Vector((0, 0, 1)); o = c.Vector((x, y, 0)); P.append(c.tubo([o + u * .004 + z * (alta - .034), o + u * .045 + z * (alta - .026), o + u * .070 + z * (alta - .044), o + u * .088 + z * (alta - .044), o + u * .096 + z * (alta - .012)], .0031, 7, [0, .025, .012, .012, 0], 4, CROMO, nome='gancio')); P.append(c.sfera(.005, tuple(o + u * .096 + z * (alta - .012)), CROMO, 8, 5))
    g = c.Vector((x, y + .079, alta - .048)); S = [flebo.sacca(.112, .205, .040, 'fisio')]; K = flebo.corredo(.112, .205, [(-.018, .004, -.42)], 5); K.pop(); [c.sposta(o, tuple(g), (0, 4, 166)) for o in S + K]; M = c.matrice(tuple(g), (0, 4, 166)); cam = M @ c.Vector((-.018, 0, -.321)); q = c.Vector(polso)
    P.append(p.cavo([tuple(cam), tuple(cam + c.Vector((.004, .002, -.10))), (x - .004, y + .050, 1.20), (x - .020, y + .020, 1.06), (x - .060, y - .035, 1.02), tuple(q + c.Vector((.055, .045, .030))), tuple(q + c.Vector((.018, .020, .012))), tuple(q)], .0021, 'lucida:#cfd8d8|r=.18|sporco=.2|polvere=.2', 6, 6)); P.append(c.scatola((.020, .034, .009), tuple(q + c.Vector((.004, .006, .003))), .003, 2, 'lucida:#e9ebe6|r=.4', (0, 18, 24), nome='cerotto')); return P + S + K


def ponte():
    """Ripiano sopra i piedi: ci sta il defibrillatore, rivolto a chi spinge."""
    P = [c.scatola((.735, .215, .009), (0, -.680, .9585), .003, 2, 'vernice:#cfd2ce|ruggine=.2', nome='ripiano'), c.tubo([(-.362, -.580, .972), (.362, -.580, .972), (.362, -.780, .972), (-.362, -.780, .972)], .0060, 8, .022, 4, CROMO, chiuso=True, nome='bordo')]
    for d in (-1, 1):
        for y in (-.625, -.735): P.append(c.tubo([(d * .362, y, .545), (d * .372, y, .62), (d * .366, y, .955)], .0095, 10, [0, .03, 0], 3, CROMO, nome='gamba'))
        P.append(c.scatola((.030, .160, .040), (d * .364, -.680, .556), .005, 2, NERO, nome='morsetto'))
    return P


def cavi(z):
    """I tre cavi del cuore, dallo strumento agli elettrodi sul petto di quel paziente."""
    P = []
    for k, (col, xa, xb, yb) in enumerate((('#b3261c', -.085, -.085, .600), ('#d9b21a', -.070, -.030, .560), ('#2f8f4c', -.055, .060, .610))):
        Y = np.linspace(-.560, yb, 26); q = [(xa, -.600, .985)] + [(xa + (xb - xa) * ((y + .56) / (yb + .56)) ** 2.2 + .020 * math.sin(y * 6 + k * .5) + .006 * math.sin(y * 17 + k * 2), y, 0) for y in Y]; q = [q[0]] + [(x, y, z(x, y, 1.) + .0050 + (.014 * max(0, 1 - (y + .56) / .07) if y < -.49 else 0)) for x, y, _ in q[1:]]
        P.append(p.cavo(q, .0021, f'lucida:{col}|r=.35|sporco=.3', 5, 2)); x, y, h = q[-1]; P.append(c.tornio([(.0165, 0), (.0165, .0012), (.0075, .0018), (.0070, .0052), (.0045, .0062), (0, .0064)], (x, y, h - .0052), (-36, 0, 0), 14, 'lucida:#dfe2dd|r=.5', 'elettrodo'))
    return P


def principale():
    c.pulisci(); (Ac, Ak), = s.conserva('soccorso', stoffe); zc = quota(Ac); g = lambda O, n: blender((O[n] + [0, corpo.PIANO, corpo.BACINO])[None])[0]; C = []
    for i, q in enumerate(PAZIENTI):
        B = corpi(True, (q,), 0); z = quota(Ac, *B); K = c.unisci(cavi(z), f'cavi_{q}'); c.marca(K, i + 1); C.append(K)
        if i == 0: _, _, O = corpo.posa(q); polso = g(O, 'L Hand') * .72 + g(O, 'L Forearm') * .28; polso[2] = z(*polso[:2]) + .003
        [c.bpy.data.objects.remove(o) for o in B]
    bassa, cus = s.orlo(s.alleggerisci(Ac, 2900, 'coperta'), .007), s.alleggerisci(Ak, 900, 'cuscino'); P = maniglie() + asta(polso) + ponte() + cinghia(zc, .03, fibbia=.06) + cinghia(zc, -.37, fibbia=-.03); [c.marca(o, 0) for o in P + [bassa, cus]]
    for i, o in enumerate(C): c.sposta(o, (4 * i + 4, 0, 0))     # lontane una dall'altra mentre si calcolano le ombre: nel gioco se ne vede una
    tutto = c.unisci(P + [bassa, cus] + C, 'barella_soccorso'); print('triangoli', c.conta(tutto), flush=True)
    m = c.atlante(tutto, 'barella_soccorso', 2048, seme=23, alte=[Ac, Ak], solo_alte='passo=.1', campioni=22, spigolo=40); m['doppio'] = True; d = c.separa(tutto, {0: 'soccorso', **{i + 1: f'cavi_{q}' for i, q in enumerate(PAZIENTI)}})
    for i, q in enumerate(PAZIENTI): c.sposta(d[f'cavi_{q}'], (-4 * i - 4, 0, 0))
    for o in d.values(): o['mat'] = 'barella_soccorso'
    c.scrivi('barella_soccorso', list(d.values()), {'barella_soccorso': m}, [], 'metallo', 'va sopra «barella» (stesso riferimento): maniglie a 0,985 m, flebo, ponte per il defibrillatore, coperta; «cavi_<paziente>»: si vede solo quello del paziente che c\'e\'. Testa verso -z', mobile=True)


if __name__ == '__main__': principale()
