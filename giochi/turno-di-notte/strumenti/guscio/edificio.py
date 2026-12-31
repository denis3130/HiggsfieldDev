"""Muri, pavimenti e controsoffitti, ricavati da dati/mappa.json. Tutto in coordinate del gioco."""
import math
import numpy as np
from forme import V, Forma, posa, piano, poligono, scatola, estrudi, tubo, unisci

Q = .6                                        # pannelli del controsoffitto 60 x 60
T = .024                                      # ala della struttura a T
LATI = dict(n=('x', 'z0', 1, (0, 0, 1)), s=('x', 'z1', -1, (0, 0, -1)), o=('z', 'x0', 1, (1, 0, 0)), e=('z', 'x1', -1, (-1, 0, 0)))      # asse, coordinata, verso dentro, normale

# com'e' fatta ogni stanza. zoccolo: smalto lavabile fino a 1,30 (o piastrelle); lino: verso dei teli; b: variante della texture dello smalto
FINITURE = dict(
    atrio=dict(muro='smalto_verde', pavimento='graniglia', battiscopa='graniglia', b=0), corridoio=dict(muro='smalto_verde', pavimento='linoleum', lungo='z', battiscopa='sguscia', b=0),
    trasversale=dict(muro='smalto_verde', pavimento='linoleum', lungo='x', battiscopa='sguscia', b=.5), ambulatorio=dict(muro='smalto_verde', pavimento='linoleum', lungo='x', battiscopa='sguscia', b=.5),
    radiologia=dict(muro='smalto_crema', pavimento='linoleum', lungo='z', battiscopa='sguscia', b=0), farmacia=dict(muro='smalto_crema', pavimento='linoleum', lungo='z', battiscopa='sguscia', b=.5),
    degenza=dict(muro='smalto_crema', pavimento='linoleum', lungo='x', battiscopa='sguscia', b=0), operatoria=dict(muro='piastrelle', pavimento='linoleum_verde', lungo='z', battiscopa='sguscia', b=0), caldaia=dict(muro='blocchi', pavimento='cemento', battiscopa=None, b=0))
ZOCCOLO, SGUSCIA, PIASTRELLE, SPORGE = 1.30, .10, 2.10, .008


class Lato:
    """Un lato di una stanza: tratti di muro (a, b, y0, y1, faccia interna) lungo la coordinata c, che cresce verso destra per chi guarda il muro da dentro."""
    def __init__(s, stanza, nome, muri):
        s.stanza, s.nome = stanza, nome; s.asse, k, s.verso, n = LATI[nome]; s.n = V(*n); s.t = V(n[2], 0, -n[0]); s.seg = float(s.t[0] if s.asse == 'x' else s.t[2]); s.linea = stanza[k]; chi = 'dopo' if s.verso > 0 else 'prima'
        s.pezzi = sorted((dict(a=min(s.seg * m['a'], s.seg * m['b']), b=max(s.seg * m['a'], s.seg * m['b']), y0=m['y0'], y1=m['y1'], q=m['q'] + s.verso * m['s'] / 2, di=m.get('di')) for m in muri if m['asse'] == s.asse and abs(m['q'] - s.linea) < 1e-6 and m[chi] == stanza['id']), key=lambda p: (p['a'], p['y0']))

    def faccia(s, c, alto=False):
        """Coordinata della faccia interna a una certa c."""
        v = [p for p in s.pezzi if p['a'] - 1e-6 <= c <= p['b'] + 1e-6] or s.pezzi; return min(v, key=lambda p: max(p['a'] - c, c - p['b'], 0))['q']

    def punto(s, c, y=0., fuori=0.):
        """Punto a c, alto y, staccato di `fuori` dalla faccia del muro verso la stanza."""
        q = s.faccia(c); p = V(s.seg * c, y, q) if s.asse == 'x' else V(q, y, s.seg * c); return p + s.n * fuori

    @property
    def giro(s): return math.degrees(math.atan2(s.n[0], s.n[2]))      # per appoggiare al muro un oggetto che guarda +z

    def posa(s, c, y=0., fuori=0., piega=0., alza=0., scala=1): p = s.punto(c, y, fuori); return posa(*p, giro=s.giro, piega=piega, alza=alza, scala=scala)

    def buchi(s): return [(p['a'], p['b'], p['di']) for p in s.pezzi if p['di']]


def taglia(a, b, fissi, passo, orli=(.18,)):
    """Tagli fra a e b: quelli fissi, uno vicino a ogni capo e gli altri a distanza al massimo `passo`."""
    v = sorted({round(x, 5) for x in [a, b, *[f for f in fissi if a < f < b], *[a + o for o in orli if a + o < b - .1], *[b - o for o in orli if b - o > a + .1]]}); v = [v[0]] + [y for x, y in zip(v, v[1:]) if y - x > 1e-4]; r = []
    for x, y in zip(v, v[1:]): n = max(1, math.ceil((y - x) / passo - 1e-6)); r += [x + (y - x) * k / n for k in range(n)]
    return r + [v[-1]]


class Casa:
    def __init__(s, mappa):
        s.mappa = mappa; s.stanze = {q['id']: q for q in mappa['stanze']}; s.aperture = {a['id']: a for a in mappa['aperture']}; s.lati = {}
        for q in mappa['stanze']:
            L = {k: Lato(q, k, mappa['muri']) for k in LATI}; s.lati[q['id']] = L
            for k, (p, d) in dict(n='oe', s='eo', o='sn', e='ns').items():          # capi: la faccia interna dei muri vicini, per chi guarda: a sinistra p, a destra d
                l = L[k]; capo = lambda v: s._capo(L[v], l); l.c0, l.c1 = sorted((l.seg * capo(p), l.seg * capo(d)))
            q['dentro'] = (L['o'].faccia(L['o'].c0), L['n'].faccia(L['n'].c1), L['e'].faccia(L['e'].c0), L['s'].faccia(L['s'].c0))      # x0, z0, x1, z1 delle facce interne

    @staticmethod
    def _capo(vicino, l):
        """Faccia interna del muro vicino, misurata dove tocca l."""
        c = vicino.seg * l.linea; return vicino.faccia(c)

    def lato(s, stanza, nome): return s.lati[stanza][nome]

    def liberi(s, l, y0, y1, bordo=.0, ostacoli=()):
        """Tratti (a, b) del lato senza aperture fra le quote y0 e y1; `bordo` = aria da lasciare ai lati; ostacoli: altri tratti (a, b) da evitare."""
        no = []
        for a in s.aperture.values():
            if a['asse'] != l.asse or abs((a['z'] if a['asse'] == 'x' else a['x']) - l.linea) > 1e-6 or l.stanza['id'] not in a['tra'] or a['d'] >= y1 or a['d'] + a['h'] <= y0: continue
            c = l.seg * (a['x'] if a['asse'] == 'x' else a['z']); no.append((c - a['l'] / 2 - bordo, c + a['l'] / 2 + bordo))
        r, x = [], l.c0
        for a, b in sorted([*no, *ostacoli]):
            if a > x: r.append((x, min(a, l.c1)))
            x = max(x, b)
        return r + ([(x, l.c1)] if x < l.c1 else [])


# ---------------------------------------------------------------- muri
def fasce(f, h):
    """Righe del muro dal basso: (y0, y1, materiale, quota che sta a v = 0, spostamento v, sporgenza)."""
    if f['muro'] == 'piastrelle': return [(0, PIASTRELLE, 'piastrelle', 0, 0, SPORGE), (PIASTRELLE, h + .02, 'intonaco', 0, 0, 0)]
    if f['muro'] == 'blocchi': return [(0, ZOCCOLO, 'blocchi_scuri', 0, 0, 0), (ZOCCOLO, h + .02, 'blocchi', 0, 0, 0)]
    return [(0, ZOCCOLO, f['muro'], 0, f['b'] * 2 * ZOCCOLO, 0), (ZOCCOLO, ZOCCOLO + .016, 'filetto', 0, 0, 0), (ZOCCOLO + .016, h + .02, 'intonaco', 0, 0, 0)]


def muri(casa, stanza, metti):
    """`metti(materiale, forma)`. Una maglia unica per lato: colonne e righe comuni, cosi' non restano fessure."""
    q = casa.stanze[stanza]; f = FINITURE[stanza]; h = q['h']; B = fasce(f, h)
    for k, l in casa.lati[stanza].items():
        salti = [p[e] for p in l.pezzi for e in 'ab']; xs = taglia(l.c0 - .02, l.c1 + .02, salti, .75); quote = [p[e] for p in l.pezzi for e in ('y0', 'y1')]; ys = taglia(0, h + .02, [*quote, .35, h - .35, *[b[0] for b in B]], .7, ()); du = {'n': 0, 's': 1.37, 'o': .71, 'e': 2.03}[k]
        for y0, y1, mat, z, dv, sp in B:
            R = [y for y in ys if y0 - 1e-6 <= y <= y1 + 1e-6]; X, Y = np.meshgrid(xs, R); n = len(xs); F, U = [], []; extra = []
            for j in range(len(R) - 1):
                for i in range(n - 1):
                    c, y = (xs[i] + xs[i + 1]) / 2, (R[j] + R[j + 1]) / 2; p = next((p for p in l.pezzi if p['a'] - 1e-6 <= c <= p['b'] + 1e-6 and p['y0'] <= y <= p['y1']), None)
                    if p is None and not (c < l.pezzi[0]['a'] or c > max(p['b'] for p in l.pezzi) or l.c0 - .021 < c < l.c0 or l.c1 < c < l.c1 + .021): continue
                    i4 = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; quota = (p or min(l.pezzi, key=lambda p: max(p['a'] - c, c - p['b'])))['q']; v = []
                    for a, b in i4: extra.append(quota); v.append((xs[a], R[b], quota))
                    F.append(v); U.append(np.array([[xs[a] + du, R[b] - z + dv] for a, b in i4]))
            if not F: continue
            ix, V3 = {}, []
            for q4 in F:
                for v in q4: ix.setdefault(v, len(ix)) == len(V3) and V3.append(v)
            pos = lambda c, y, quo: (V(l.seg * c, y, quo) if l.asse == 'x' else V(quo, y, l.seg * c)) + l.n * sp
            metti(mat, Forma(np.array([pos(*v) for v in V3]), [[ix[v] for v in q4] for q4 in F], U))
            for a, b in zip(l.pezzi, l.pezzi[1:]):          # dove il muro cambia spessore: un gradino
                if abs(a['q'] - b['q']) > 1e-4 and abs(a['b'] - b['a']) < 1e-4 and a['y0'] <= y0 and b['y0'] <= y0:
                    p0, p1 = pos(a['b'], 0, a['q']), pos(a['b'], 0, b['q']); d = p1 - p0; L = float(np.linalg.norm(d)); metti(mat, piano(p0, d / L, (0, 1, 0), [0, L], [y0, y1], a['b'] + du, dv - z))
        if f['muro'] == 'piastrelle':                               # bordo alto delle piastrelle
            for a, b in casa.liberi(l, PIASTRELLE - .01, PIASTRELLE, 0): metti('piastrelle', piano(l.punto((a + b) / 2, PIASTRELLE, SPORGE) - l.t * (b - a) / 2, l.t, -l.n, [0, b - a], [0, SPORGE]))


def battiscopa(casa, stanza, metti, ostacoli):
    f = FINITURE[stanza]
    if not f['battiscopa']: return
    prof = [(0, SGUSCIA), (.0035, SGUSCIA - .002), (.0035, .034), (.007, .017), (.016, .006), (.030, .0008)][::-1] if f['battiscopa'] == 'sguscia' else [(.013, 0), (.013, .089), (.010, .092), (0, .092)]
    for l in casa.lati[stanza].values():
        for a, b in casa.liberi(l, 0, .1, .052, ostacoli.get((stanza, l.nome), ())):
            sp = SPORGE if f['muro'] == 'piastrelle' else 0; metti(f['battiscopa'], estrudi(prof, [l.punto(b - 1e-4, 0, sp), l.punto(a + 1e-4, 0, sp)], (0, 1, 0), du=a))


# ---------------------------------------------------------------- pavimenti
def pavimento(casa, stanza, metti):
    x0, z0, x1, z1 = casa.stanze[stanza]['dentro']; f = FINITURE[stanza]; m = .02 if stanza != 'degenza' else .06; xs, zs = taglia(x0 - m, x1 + m, (), 1., (.12, .5)), taglia(z0 - m, z1 + m, (), 1., (.12, .5))
    if f.get('lungo') == 'x': g = piano((0, 0, 0), (0, 0, 1), (1, 0, 0), zs, xs, .43, .9)                  # teli lungo x: v della texture = est
    else: g = piano((0, 0, 0), (1, 0, 0), (0, 0, -1), xs, [-z for z in zs[::-1]], .2 if stanza == 'atrio' else 1.0, 0)
    metti(f['pavimento'], g)


# ---------------------------------------------------------------- controsoffitti
def riquadro(k): return k % 4, 3 - k // 4                        # colonna e riga (dal basso) del pannello k nella texture del controsoffitto


class Soffitto:
    """Controsoffitto di un campo rettangolare: righe della struttura, celle occupate (lampade, bocchette, pannelli mancanti)."""
    def __init__(s, x0, z0, x1, z1, h): s.x0, s.z0, s.x1, s.z1, s.h = x0, z0, x1, z1, h; s.xs, s.zs = s._righe(x0, x1), s._righe(z0, z1); s.occupate = {}

    @staticmethod
    def _righe(a, b):
        n = int((b - a) / Q + 1e-6); m = (b - a - n * Q) / 2
        if 1e-6 < m < .15: n -= 1; m += Q / 2
        r = [a + m + i * Q for i in range(n + 1)]; return ([a] if m > 1e-6 else []) + r + ([b] if m > 1e-6 else [])

    def cella(s, x, z, nx=1, nz=1):
        """Prima cella (i, j) di un gruppo nx x nz di celle intere col centro il piu' vicino possibile a (x, z)."""
        def meglio(r, v, n): return min((i for i in range(len(r) - n) if abs(r[i + n] - r[i] - n * Q) < 1e-4), key=lambda i: abs((r[i] + r[i + n]) / 2 - v))
        return meglio(s.xs, x, nx), meglio(s.zs, z, nz)

    def occupa(s, i, j, nx, nz, cosa):
        for a in range(nx):
            for b in range(nz): s.occupate[i + a, j + b] = (cosa, i, j)
        return (s.xs[i] + s.xs[i + nx]) / 2, (s.zs[j] + s.zs[j + nz]) / 2

    def libera(s, i, j, nx=1, nz=1): return all((i + a, j + b) not in s.occupate for a in range(nx) for b in range(nz))

    def fai(s, metti, g, lisci=False, macchiati=.05):
        """Pannelli e struttura. Le celle occupate restano vuote (ci pensa chi le ha prese)."""
        t = T / 2; h = s.h; nx, nz = len(s.xs) - 1, len(s.zs) - 1; P, F, U = [], [], []; bordo = lambda r, i: T if i in (0, len(r) - 1) else t
        for i in range(nx):
            for j in range(nz):
                if (i, j) in s.occupate: continue
                a, b, c, d = s.xs[i] + bordo(s.xs, i), s.xs[i + 1] - bordo(s.xs, i + 1), s.zs[j] + bordo(s.zs, j), s.zs[j + 1] - bordo(s.zs, j + 1); k = int(g.choice([12, 13, 14, 15]) if lisci else (g.choice([3, 6, 9]) if g.random() < macchiati else g.choice([0, 1, 2, 4, 5, 7, 8, 10, 11]))); r = int(g.integers(4)); w, l = min((b - a) / (Q - T), 1), min((d - c) / (Q - T), 1); q = np.array([[0, 0], [w, 0], [w, l], [0, l]]) - .5; ang = r * math.pi / 2; q = q @ np.array([[round(math.cos(ang)), -round(math.sin(ang))], [round(math.sin(ang)), round(math.cos(ang))]]) + .5
                n = len(P); P += [(a, h, c), (b, h, c), (b, h, d), (a, h, d)]; F.append([n, n + 1, n + 2, n + 3]); U.append((q + riquadro(k)) / 4)
        metti('controsoffitto', Forma(P, F, U, True)); B = []
        presa = lambda i, j: s.occupate.get((i, j))
        def striscia(a, b, c, d): B.append(poligono([(a, h, c), (b, h, c), (b, h, d), (a, h, d)]))
        # correnti principali lungo il lato lungo, traversini fra uno e l'altro; dentro una lampada grande la struttura non passa
        for i in range(nx + 1):
            for j in range(nz + 1):
                x0, x1 = (s.xs[i] - (0 if i == 0 else t), s.xs[i] + (0 if i == nx else t)) if i not in (0, nx) else ((s.x0, s.x0 + T) if i == 0 else (s.x1 - T, s.x1)); z0, z1 = (s.zs[j] - t, s.zs[j] + t) if j not in (0, nz) else ((s.z0, s.z0 + T) if j == 0 else (s.z1 - T, s.z1))
                if j < nz:                                          # tratto lungo z sulla riga i
                    q = s.zs[j + 1] - (t if j + 1 < nz else T); A, C = presa(i - 1, j), presa(i, j)
                    if not (A and A == C and A[0] != 'buco'): striscia(x0, x1, z1, q)
                if i < nx:                                          # tratto lungo x sulla riga j
                    q = s.xs[i + 1] - (t if i + 1 < nx else T); A, C = presa(i, j - 1), presa(i, j)
                    if not (A and A == C and A[0] != 'buco'): striscia(x1, q, z0, z1)
                A = {presa(i - a, j - b) for a in (0, 1) for b in (0, 1)}
                if len(A) > 1 or None in A or next(iter(A))[0] == 'buco': striscia(x0, x1, z0, z1)
        for cosa, i, j in sorted(set(s.occupate.values())):         # sopra lampade e bocchette un coperchio appoggiato alle T: dalle fessure non entra luce
            if cosa == 'buco': continue
            I, J = zip(*[k for k, v in s.occupate.items() if v == (cosa, i, j)]); m = T / 4; B.append(scodella(s.xs[min(I)] - m, s.xs[max(I) + 1] + m, s.zs[min(J)] - m, s.zs[max(J) + 1] + m, h, .12))
        metti('bianco', unisci(*B))


def scodella(x0, x1, z0, z1, h, alto):
    """Una scatola capovolta senza fondo, vista da sotto."""
    return unisci(poligono([(x0, h + alto, z0), (x1, h + alto, z0), (x1, h + alto, z1), (x0, h + alto, z1)]), *[piano(p, u, (0, 1, 0), [0, l], [0, alto]) for p, u, l in (((x0, h, z1), (0, 0, -1), z1 - z0), ((x1, h, z0), (0, 0, 1), z1 - z0), ((x0, h, z0), (1, 0, 0), x1 - x0), ((x1, h, z1), (-1, 0, 0), x1 - x0))])


def vano(s, metti, i, j, nx, nz, g, largo=.9, alto=.46):
    """Quello che si vede dove manca un pannello: anima delle T, soletta, un condotto, tiranti e cavi. Il vano e' chiuso, la luce non scappa."""
    a, b, c, d = s.xs[i], s.xs[i + nx], s.zs[j], s.zs[j + nz]; h = s.h; x0, x1, z0, z1 = max(a - largo, s.x0), min(b + largo, s.x1), max(c - largo, s.z0), min(d + largo, s.z1); H = h + alto
    metti('grezzo', scodella(x0, x1, z0, z1, h, alto))
    W = []                                                          # anima delle T attorno e in mezzo al buco
    for x in s.xs[i:i + nx + 1]: W += [scatola(.0016, .036, d - c, 0, 'ab').spostata(x, h + .018, (c + d) / 2)]
    for z in s.zs[j:j + nz + 1]: W += [scatola(b - a, .036, .0016, 0, 'ab').spostata((a + b) / 2, h + .018, z)]
    metti('bianco', unisci(*W)); lungo = (x1 - x0) > (z1 - z0); m = V((a + b) / 2, 0, (c + d) / 2)
    if g.random() < .7: k = float(g.uniform(-.25, .25)); r = .11; p = ([(x0, h + .30, m[2] + k), (x1, h + .30, m[2] + k)] if lungo else [(m[0] + k, h + .30, z0), (m[0] + k, h + .30, z1)]); metti('alluminio', tubo(p, r, 14))
    for q in range(3):                                              # cavi: corrono sopra e uno scende dal buco
        y, k = h + g.uniform(.06, .16), g.uniform(-.2, .2); e = g.uniform(-.12, .12); p = [(x0, y, m[2] + k), (m[0] - .3, y - .03, m[2] + k + e), (m[0] + .3, y + .01, m[2] + k - e), (x1, y, m[2] + k)] if lungo else [(m[0] + k, y, z0), (m[0] + k + e, y - .03, m[2] - .3), (m[0] + k - e, y + .01, m[2] + .3), (m[0] + k, y, z1)]; metti('cavo', tubo(p, g.choice([.005, .007, .0045]), 6, .3, 3))
    if g.random() < .75: x, z = m[0] + g.uniform(-.14, .14), m[2] + g.uniform(-.14, .14); l = g.uniform(.10, .42); metti('cavo', tubo([(x - .22, h + .12, z), (x - .02, h + .10, z + .02), (x, h - l * .5, z), (x + g.uniform(-.05, .05), h - l, z + g.uniform(-.05, .05))], .0048, 6, .08, 4, True))
    for x in (a, b): metti('acciaio', tubo([(x, h + .03, c + .05), (x, H, c + .05)], .002, 5))


def pannello_appeso(s, metti, i, j, g):
    """Un pannello rimasto attaccato da un lato solo."""
    x, z = s.xs[i], s.zs[j]; M = posa(x + .012, s.h + .004, z + Q / 2, giro=0, piega=-float(g.uniform(48, 68))); metti('controsoffitto', lastra_pannello(int(g.choice([1, 3, 6]))).mossa(M @ posa(Q / 2 - .01, 0, 0)))


def lastra_pannello(k, lato=Q - .008, sp=.014):
    """Pannello di fibra intero, centrato: sotto la faccia bucherellata, sopra il retro grezzo."""
    f = scatola(lato, sp, lato, 0); U = []
    for q in f.F: p = f.P[q]; U.append((np.stack([p[:, 0] / lato + .5, p[:, 2] / lato + .5], 1) * .96 + .02 + riquadro(k)) / 4)
    return Forma(f.P, f.F, U, True)
