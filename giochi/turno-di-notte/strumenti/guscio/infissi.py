"""Porte, finestre, ingresso vetrato, arco e assi inchiodate. Ogni infisso si costruisce attorno al centro dell'apertura:
porte  x lungo il muro, z verso la seconda stanza di «tra»;   finestre  x a destra per chi guarda fuori da dentro, z verso dentro."""
import json, math, os, subprocess
import numpy as np
from forme import V, Forma, posa, piano, poligono, scatola, estrudi, tubo, tornio, forata, conchiglia, unisci

GIOCO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAMINATO, LAMIERA = (0, 0, 1117 / 2048, 1), (1117 / 2048, 0, 1, 1)      # le due facce nell'atlante «porte» (materiali.PORTE)
GIOCO_ANTA = .004                                                      # aria attorno alle ante
STIPITE = .04


def su_muro(a): return posa(a['x'], 0, a['z'], 0 if a['asse'] == 'x' else 90)


def telaio(l, h, s, battuta=0, k=.05, sp=.012):
    """Telaio in acciaio che abbraccia il muro. battuta: 0 = porta che va nei due versi; +1 / -1 = l'anta sta a filo di quella faccia."""
    f, r, c = s / 2 + sp, .003, -STIPITE; p = [(k, s / 2), (k, f - r), (k - r, f), (c + r, f), (c, f - r)]; q = [(c, -f + r), (c + r, -f), (k - r, -f), (k, -f + r), (k, -s / 2)]
    if battuta: z = f - .049; p += [(c, z), (c - .014, z), (c - .014, -f + r), (c - .014 + r, -f)]; q = q[2:]
    prof = p + q
    if battuta < 0: prof = [(a, -b) for a, b in prof][::-1]
    return estrudi(prof, [(-l / 2, 0, 0), (-l / 2, h, 0), (l / 2, h, 0), (l / 2, 0, 0)], (0, 0, 1))


def guscio_anta(w, h, sp, posto, facce, r=.002, specchio=False):
    """Le due facce (forme piane nel piano z = 0, davanti +z, coi loro buchi) e il bordo tutto attorno."""
    x0, y0, x1, y1 = posto; f = facce.spostata(0, 0, sp / 2).ritaglio(x0, y0, x1, y1, specchio=specchio); d = Forma(facce.P, [q[::-1] for q in facce.F], [u[::-1] for u in facce.U]).spostata(0, 0, -sp / 2).ritaglio(x0, y0, x1, y1, specchio=not specchio); bordo = estrudi([(r, sp / 2), (0, sp / 2 - r), (0, -sp / 2 + r), (r, -sp / 2)], [(0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0)], (0, 0, 1), chiuso=True); return f, d, bordo


def lamina(l, h, sp=.0014, r=.001): return scatola(l, h, sp, r, 'r').spostata(0, 0, sp / 2)      # piastra appoggiata al piano z = 0


def due_lati(m, mat, forma, x, y, sp):
    """La stessa cosa sulle due facce dell'anta."""
    m.metti(forma, mat, posa(x, y, sp / 2)); m.metti(forma, mat, posa(x, y, -sp / 2, 180))


def maniglia(verso=1):
    """Leva con la sua piastra, davanti +z; la leva va verso `verso`."""
    return unisci(lamina(.042, .22, .004, .0015), tornio([(.0125, 0), (.0125, .010), (.0105, .012), (0, .012)], 12, 'z').spostata(0, .03, .004), tubo([(0, .03, .006), (0, .03, .052), (.128 * verso, .03, .052)], .0095, 10, .022, 4, True), tornio([(.0085, 0), (.0085, .003), (.007, .004), (0, .004)], 10, 'z').spostata(0, -.055, .004), scatola(.0022, .009, .001, 0, 'r').spostata(0, -.057, .0085))


def anta_oblo(m, w, h, sp=.042):
    """Anta a vento dei reparti: oblo' con ghiera, zoccolo e fascia in acciaio, piastra per spingere. Cardine a x = 0."""
    r, R, cy = .19, .002, 1.55; f, d, b = guscio_anta(w, h, sp, LAMINATO, forata(w - 2 * R, h - 2 * R, w / 2 - R, cy - R, r).spostata(R, R)); m.metti(f, 'porte'); m.metti(d, 'porte'); m.metti(b, 'alluminio'); s = sp / 2
    m.metti(tornio([(r + .034, s), (r + .031, s + .006), (r + .004, s + .009), (r - .004, s + .003), (r - .004, -s - .003), (r + .004, -s - .009), (r + .031, -s - .006), (r + .034, -s)], 28, 'z').spostata(w / 2, cy), 'acciaio')
    t = np.arange(28) * 2 * math.pi / 28; m.metti(poligono([(w / 2 + (r - .003) * math.cos(a), cy + (r - .003) * math.sin(a), 0) for a in t]), 'vetro'); due_lati(m, 'acciaio', lamina(w - .05, .30), w / 2, .165, sp); due_lati(m, 'acciaio', lamina(w - .05, .16), w / 2, .87, sp); due_lati(m, 'acciaio', lamina(.09, .30), w - .085, 1.13, sp)
    m.metti(scatola(.010, h - .02, .016, .003).spostata(w - .001, h / 2), 'cavo')


def anta_singola(m, w, h, verso, sp=.045):
    """Porta delle stanze: laminato, vetro retinato alto e stretto, maniglia, zoccolo in acciaio. `verso` = faccia a filo del telaio (dove sono i cardini)."""
    R = .002; vx0, vx1, vy0, vy1 = w - .40, w - .17, 1.02, 1.92; f, d, b = guscio_anta(w, h, sp, LAMINATO, conchiglia(w - 2 * R, h - 2 * R, [(vx0 - R, vy0 - R, vx1 - R, vy1 - R)]).spostata(R, R), specchio=True); m.metti(f, 'porte'); m.metti(d, 'porte'); m.metti(b, 'alluminio'); s = sp / 2
    prof = [(.022, s), (.020, s + .007), (.004, s + .009), (-.012, s + .002), (-.012, -s - .002), (.004, -s - .009), (.020, -s - .007), (.022, -s)]                    # fermavetro: gira attorno al buco e copre lo spessore
    m.metti(estrudi(prof, [(vx0, vy0, 0), (vx0, vy1, 0), (vx1, vy1, 0), (vx1, vy0, 0)], (0, 0, 1), chiuso=True), 'alluminio'); m.metti(piano((vx0, vy0, 0), (1, 0, 0), (0, 1, 0), [0, vx1 - vx0], [0, vy1 - vy0]), 'vetro_rete'); due_lati(m, 'acciaio', lamina(w - .06, .30), w / 2, .165, sp)
    m.metti(maniglia(-1), 'acciaio', posa(w - .07, 1.0, s)); m.metti(maniglia(1), 'acciaio', posa(w - .07, 1.0, -s, 180)); cerniere(m, h, s * verso)


def anta_metallo(m, w, h, verso, sp=.055):
    """Porta tagliafuoco del locale tecnico: lamiera, bordo rientrato, maniglione antipanico da un lato e leva dall'altro, chiudiporta."""
    R = .003; f, d, b = guscio_anta(w, h, sp, LAMIERA, conchiglia(w - 2 * R, h - 2 * R, []).spostata(R, R), R); m.metti(f, 'porte'); m.metti(d, 'porte'); m.metti(b, 'grigio'); s = sp / 2; lato = lambda x, y, g: posa(x, y, s * g, 0 if g > 0 else 180)
    g = -verso; k = 1 if g > 0 else -1; m.metti(unisci(scatola(.045, .14, .05, .006, 'r').spostata(-(w - .20) / 2, 0, .025), scatola(.055, .18, .06, .006, 'r').spostata((w - .20) / 2, 0, .03)), 'grigio', lato(w / 2, 1.0, g) @ posa(scala=(k, 1, 1))); m.metti(tubo([(-(w - .20) / 2, 0, .055), ((w - .20) / 2, 0, .055)], .0165, 12, 0), 'rosso', lato(w / 2, 1.0, g))
    m.metti(maniglia(-verso), 'acciaio', lato(w - .08, 1.0, verso)); m.metti(chiudiporta(), 'grigio', lato(.20, h - .075, verso) @ posa(scala=(verso, 1, 1))); cerniere(m, h, s * verso)


def cerniere(m, h, z):
    g = 1 if z > 0 else -1
    for y in (.22, h / 2, h - .22): m.metti(tornio([(0, -.055), (.007, -.055), (.008, -.052), (.008, .052), (.007, .055), (0, .055)], 10).spostata(-.004, y, z + g * .008), 'acciaio')


def chiudiporta(): return unisci(scatola(.23, .062, .045, .006, 'r').spostata(0, 0, .0225), tornio([(.012, 0), (.012, .012), (0, .012)], 10).spostata(-.05, .031, .024), scatola(.018, .005, .20, .001).mossa(posa(.012, .046, .10, 34)), scatola(.018, .005, .17, .001).mossa(posa(.018, .050, .10, -34)))


def porta(a, s, S):
    """S: la scena (vedi costruisci.py). Il telaio e' fermo, le ante sono oggetti a parte con l'origine sul cardine, a terra."""
    l, h = a['l'], a['h']; G = su_muro(a); alta = h - STIPITE - GIOCO_ANTA - .007; m = S.modello(('telaio', a['stile'], l, h, s, a['id'] in APRE_INDIETRO)); verso = -1 if a['id'] in APRE_INDIETRO else 1
    if a['stile'] == 'doppia_oblo':
        w = l / 2 - STIPITE - GIOCO_ANTA - .001
        if not m.n: m.metti(telaio(l, h, s), 'telaio')
        S.metti_modello(f'telaio_{a["id"]}', m, G, stanza=a['tra'][1])
        for k, lato in ((0, -1), (1, 1)):
            q = S.modello(('anta_oblo', w, alta, lato))
            if not q.n:
                t = S.maglia(); anta_oblo(t, w, alta); q.unisci(t, posa(scala=(-lato, 1, 1)))
            S.metti_modello(f'porta_{a["id"]}_{"ab"[k]}', q, G @ posa(lato * (l / 2 - STIPITE - GIOCO_ANTA / 2), .007), stanza=a['tra'][1], mobile=1, apertura=a['id'], indice=k, apre=round(math.radians(98) * lato * verso, 4))
        return
    w = l - 2 * STIPITE - 2 * GIOCO_ANTA; sp = .055 if a['stile'] == 'metallo' else .045
    if not m.n: m.metti(telaio(l, h, s, verso), 'telaio' if a['stile'] == 'singola' else 'grigio')
    S.metti_modello(f'telaio_{a["id"]}', m, G, stanza=a['tra'][0 if verso < 0 else 1]); q = S.modello(('anta', a['stile'], w, alta, verso)); z = verso * (s / 2 + .012 - sp / 2 - .001)
    if not q.n: (anta_metallo if a['stile'] == 'metallo' else anta_singola)(q, w, alta, verso)
    S.metti_modello(f'porta_{a["id"]}_a', q, G @ posa(-l / 2 + STIPITE + GIOCO_ANTA, .007, z), stanza=a['tra'][0 if verso < 0 else 1], mobile=1, apertura=a['id'], indice=0, apre=round(math.radians(-100) * verso, 4))


APRE_INDIETRO = {'p_corridoio', 'p_ambulatorio', 'p_radiologia_s', 'p_farmacia_s', 'p_caldaia', 'p_degenza', 'p_operatoria'}      # si aprono verso la prima stanza di «tra»


def soglia(a, s, S, larga=.02):
    """Pavimento sotto la porta e la barretta che copre la giunta."""
    G = su_muro(a); l = a['l'] - (2 * STIPITE if a['tipo'] == 'porta' else 0); dentro = S.finitura(a['tra'][0]); m = S(a['tra'][0], dentro); m.metti(piano((-l / 2, 0, s / 2 + larga), (1, 0, 0), (0, 0, -1), [0, l], [0, s + 2 * larga]), dentro, G)
    if dentro != S.finitura(a['tra'][1]) or a['tipo'] == 'porta': S(a['tra'][0], 'alluminio').metti(estrudi([(-.022, .0004), (-.016, .0032), (.016, .0032), (.022, .0004)][::-1], [(-l / 2, 0, 0), (l / 2, 0, 0)], (0, 1, 0)), 'alluminio', G)


# ---------------------------------------------------------------- arco del varco
def arco(a, s, S, R=.38, n=8):
    """Varco aperto con gli angoli alti arrotondati: intradosso intonacato e paraspigoli in acciaio."""
    l, h = a['l'], a['h']; G = su_muro(a); st = a['tra'][1]; via = [(-l / 2, 0)] + [(-l / 2, 1.30)] + [(-l / 2 + R - R * math.cos(t), h - R + R * math.sin(t)) for t in np.linspace(0, math.pi / 2, n + 1)]; via = via + [(-x, y) for x, y in via[::-1]]
    P = np.array([[x, y, z] for x, y in via for z in (s / 2, -s / 2)]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(via), axis=0), axis=1))]); k = len(via)
    F = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(k - 1)]; U = [np.array([[0, L[i]], [s, L[i]], [s, L[i + 1]], [0, L[i + 1]]]) for i in range(k - 1)]
    for i, (f, u) in enumerate(zip(F, U)): basso = i in (0, k - 2); mat = 'smalto_verde' if basso else 'intonaco'; S(st, mat).metti(Forma(P, [f], [u if i == 0 else (u * [1, -1] + [0, L[-1]] if basso else u)]), mat, G)
    for z, g in ((s / 2, 1), (-s / 2, -1)):                        # i due angoli di muro sopra, sulle due facce
        for lato in (-1, 1):
            q = [(lato * l / 2, h)] + [(lato * (l / 2 - R + R * math.cos(t)), h - R + R * math.sin(t)) for t in np.linspace(0, math.pi / 2, n + 1)]; f = [[0, i, i + 1] for i in range(1, n + 1)]; p = np.array([[x, y, z] for x, y in q]); f = f if lato * g < 0 else [v[::-1] for v in f]; S(a['tra'][1 if g > 0 else 0], 'intonaco').metti(Forma(p, f, [p[v][:, :2] * [g, 1] for v in f]), 'intonaco', G)
    for lato in (-1, 1):
        for g in (1, -1): S(st, 'acciaio').metti(estrudi([(.0015, -.045), (.0015, -.001), (0, .0005), (-.045, .0005), (-.045, -.0012)], [(0, .11, 0), (0, 1.55, 0)], (0, 0, 1)), 'acciaio', G @ posa(lato * l / 2, 0, g * (s / 2 + .0008), scala=(lato, 1, g)))


# ---------------------------------------------------------------- finestre
def su_finestra(a): return posa(a['x'], 0, a['z'], math.degrees(math.atan2(a['dentro'][0], a['dentro'][1])))


def spallette(a, s, metti):
    """Spessore del muro attorno alla finestra: da filo esterno a filo interno."""
    l, d, h = a['l'], a['d'], a['h']; y = [0, h / 2, h]; metti('intonaco', piano((-l / 2, d, s / 2), (0, 0, -1), (0, 1, 0), [0, s * .5, s], y)); metti('intonaco', piano((l / 2, d, -s / 2), (0, 0, 1), (0, 1, 0), [0, s * .5, s], y)); metti('intonaco', piano((-l / 2, d + h, -s / 2), (1, 0, 0), (0, 0, 1), [0, l / 2, l], [0, s])); metti('cemento', piano((-l / 2, d + .004, -.07), (1, 0, 0), (0, 0, -1), [0, l], [0, s / 2 - .07 + .04]))


def davanzale(a, s, metti):
    l, d = a['l'], a['d']; metti('graniglia', scatola(l + .10, .03, s / 2 + .038, .004, '').spostata(0, d - .008, (s / 2 + .038) / 2))


def cornice(l, h, k=.055, z0=-.07, z1=0., r=.003, intera=False):
    """Quattro lati di un telaio. `intera`: si vede anche il bordo di fuori (ante)."""
    return estrudi([(0, z0), (k - r, z0), (k, z0 + r), (k, z1 - r), (k - r, z1), (0, z1)], [(-l / 2, 0, 0), (l / 2, 0, 0), (l / 2, h, 0), (-l / 2, h, 0)], (0, 0, 1), chiuso=True, giro=intera)


def schegge(l, h, g, z, sp=.005):
    """Vetro rotto rimasto nel telaio: punte irregolari tutto attorno, piu' lunghe negli angoli. Ritorna (lastre, tagli)."""
    P, F, T = [], [], []; angoli = [V(0, 0), V(l, 0), V(l, h), V(0, h)]
    for k in range(4):
        a, b = angoli[k], angoli[(k + 1) % 4]; L = np.linalg.norm(b - a); u = (b - a) / L; n = V(-u[1], u[0]); x, q = 0., []
        while x < L: q.append(x); x += g.uniform(.03, .16)
        q = q if L - q[-1] > .02 else q[:-1]; q.append(L); alte = []
        for v in q: e = min(v, L - v); alte.append((g.uniform(.10, .34) if g.random() < .22 else g.uniform(.004, .06)) * (.55 + .9 * math.exp(-e / .22)) * (.7 if k == 0 else 1))
        alte[0] = alte[-1] = 0; punte = [a + u * (v + (g.uniform(-.05, .05) if 0 < i < len(q) - 1 else 0)) + n * t for i, (v, t) in enumerate(zip(q, alte))]
        for i in range(len(q) - 1):
            if g.random() < .16: continue                         # qui il vetro e' saltato via del tutto
            c = [a + u * q[i], a + u * q[i + 1], punte[i + 1], punte[i]]; c = [p for j, p in enumerate(c) if np.linalg.norm(p - c[j - 1]) > 1e-4]
            if len(c) < 3: continue
            o = len(P); P += [[*p, 0] for p in c]; F.append([o + j for j in range(len(c))]); T.append((punte[i + 1], punte[i]))
    P = np.array(P); vetri = Forma(P, F, [P[f][:, :2] for f in F]).spostata(-l / 2, 0, z); q = [np.array([[*a, -sp / 2], [*b, -sp / 2], [*b, sp / 2], [*a, sp / 2]]) for a, b in T]; tagli = unisci(*[Forma(p, [[0, 1, 2, 3]], [np.zeros((4, 2))]) for p in q]).spostata(-l / 2, 0, z); return vetri, tagli


def vetri_a_terra(g, n, dove, raggio):
    """Pezzi di vetro sparsi: poligoni bassi, alcuni inclinati. dove(x, z) -> posto locale."""
    r = []
    for _ in range(n):
        x, z = dove(g); m = int(g.integers(3, 6)); d = g.uniform(.008, .05) * raggio; t = np.sort(g.uniform(0, 2 * math.pi, m)); p = np.array([[math.cos(v) * d * g.uniform(.6, 1.2), 0, -math.sin(v) * d * g.uniform(.6, 1.2)] for v in t])
        if np.linalg.norm(np.cross(p[1] - p[0], p[2] - p[0])) < 2e-5: continue
        a, b = g.uniform(-.10, .10, 2); p[:, 1] = p[:, 0] * a + p[:, 2] * b; p[:, 1] += .0012 - p[:, 1].min(); f = [list(range(len(p)))]; f = f if sum(np.cross(p[i], p[(i + 1) % len(p)])[1] for i in range(len(p))) > 0 else [f[0][::-1]]; r.append(Forma(p + V(x, 0, z), f, [p[f[0]][:, [0, 2]]]))
    return unisci(*r)


def veneziana(l, h, g, z, modo, quanto=.78, gira=.55):
    """modo 'calata': veneziana giu' ma storta, che copre una parte `quanto` della finestra con le stecche inclinate di `gira`; 'crollata': pacco in alto e stecche che pendono da un lato. Ritorna (stecche, metallo, cordini)."""
    S, w = [], .025; cassone = scatola(l - .02, .042, .045, .003).spostata(0, h - .023, z); C = []
    def stecca(xa, ya, xb, yb, piega=0., gira=.5):                 # due falde lungo la larghezza, piegata a meta' se serve
        xs = [0, .5, 1] if piega else [0, 1]; a, b = V(xa, ya, 0), V(xb, yb, 0); P = []
        for t in xs:
            c = a + (b - a) * t + V(0, -piega if t == .5 else 0, 0)
            for q, f in ((-1, 0), (0, .0025), (1, 0)): P.append(c + V(0, math.sin(gira) * q * w / 2 + math.cos(gira) * f, z + math.cos(gira) * q * w / 2 - math.sin(gira) * f))
        F = [[3 * i + j + 3, 3 * i + j + 4, 3 * i + j + 1, 3 * i + j] for i in range(len(xs) - 1) for j in range(2)]; P = np.array(P); S.append(Forma(P, F, [P[f][:, [0, 2]] for f in F]))
    m = l / 2 - .02; cima = h - .05
    if modo == 'calata':
        n = int(h * quanto / .021); sb = g.uniform(.72, .9); p0, p1 = (.021, .021 * sb) if g.random() < .5 else (.021 * sb, .021); molla = int(n * g.uniform(.5, .7))
        for i in range(n):
            ya, yb = cima - i * p0, cima - i * p1
            if i > molla: ya -= (i - molla) * .004
            stecca(-m, ya, m, yb, g.uniform(.01, .05) if g.random() < .10 else 0, gira + g.normal(0, .06))
        C = [tubo([(x, h - .04, z), (x, cima - n * (p0 + (p1 - p0) * (x + m) / (2 * m)), z)], .0009, 4, 0) for x in (-m * .72, m * .72)]
    else:
        lato = 1 if g.random() < .5 else -1; n = int(h * .5 / .021)
        for i in range(n): stecca(-m, cima - i * .0055, m, cima - i * .0055 - (max(0, i - n * .55) ** 1.5 * .0042 if lato < 0 else 0), 0, .15 + g.normal(0, .05))
        for i in range(int(g.integers(5, 8))): a = math.radians(g.uniform(8, 58)); L = l * g.uniform(.45, .8); x = lato * m; y = cima - n * .0055 - i * .012; stecca(*((x, y, x - lato * L * math.cos(a), y - L * math.sin(a)) if lato < 0 else (x - lato * L * math.cos(a), y - L * math.sin(a), x, y)), g.uniform(0, .07), g.uniform(.2, 1.2))
        C = [tubo([(-lato * m * .7, h - .04, z), (-lato * m * .7 + .03, h - .45, z + .01), (-lato * m * .72, h * .28, z + .012)], .0011, 4, 0)]
    return unisci(*S), cassone, unisci(*C)


def finestra(a, s, S):
    l, d, h = a['l'], a['d'], a['h']; st = a['stanza']; G = su_finestra(a); g = S.caso(a['id']); metti = lambda mat, f, M=None: S(st, mat).metti(f, mat, G if M is None else G @ M); spallette(a, s, metti); davanzale(a, s, metti); su = posa(0, d, 0); vz = -.035
    if a['stile'] == 'grata': return grata(a, s, S, metti, g)
    metti('alluminio', cornice(l, h), su)
    if a['tipo'] == 'finestra':                                     # chiusa: due ante coi vetri sporchi
        for k in (-1, 1): w = l / 2 - .05; metti('alluminio', cornice(w, h - .10, .045, -.052, .012, intera=True), posa(k * (w / 2 + .001), d + .05)); metti('vetro', piano((k * (w / 2 + .001) - w / 2 + .04, d + .09, vz + .01), (1, 0, 0), (0, 1, 0), [0, w - .08], [0, h - .18], g.random(), g.random()))
        metti('alluminio', scatola(.022, .11, .018, .003).spostata(-.028, d + h * .47, .022)); metti('alluminio', scatola(.018, .018, .034, .003).spostata(-.028, d + h * .47, .034)); come = ('calata', .42) if sum(map(ord, a['id'])) % 2 else ('calata', .80, -.62)        # una mezza alzata, quella dopo giu' con le stecche aperte verso la luna
    else:
        v, t = schegge(l - .10, h - .10, g, vz); metti('vetro', v, posa(0, d + .05)); metti('taglio_vetro', t, posa(0, d + .05)); come = ('crollata',)
        metti('taglio_vetro', vetri_a_terra(g, 34, lambda g: (g.normal(0, l * .30), s / 2 + .05 + abs(g.normal(0, .42))), 1.)); metti('taglio_vetro', vetri_a_terra(g, 9, lambda g: (g.uniform(-l / 2 + .1, l / 2 - .1), g.uniform(.02, s / 2 + .02)), .7), posa(0, d + .0075))
    if S.finitura(st) != 'linoleum_verde' or a['tipo'] == 'finestra': x, y, c = veneziana(l - .02, h - .01, g, .055, *come); metti('veneziana', x, su); metti('veneziana', y, su); metti('plastica', c, su)


def grata(a, s, S, metti, g):
    """Finestra del locale tecnico: niente vetro, sbarre di ferro segate e piegate al centro."""
    l, d, h = a['l'], a['d'], a['h']; metti('ferro', cornice(l, h, .035, -.03, .01), posa(0, d)); n = 13; xs = np.linspace(-l / 2 + .10, l / 2 - .10, n)
    for y in (.30, h - .30): [metti('ferro', scatola(x1 - x0, .035, .008, .001).spostata((x0 + x1) / 2, d + y, -.012)) for x0, x1 in ((-l / 2 + .03, xs[3] + .02), (xs[-4] - .02, l / 2 - .03))]
    for i, x in enumerate(xs):
        if i < 3 or i >= n - 3: metti('ferro', tubo([(x, d + .03, 0), (x, d + h - .03, 0)], .008, 8, 0)); continue
        for y0, k in ((d + .03, 1), (d + h - .03, -1)): e = g.uniform(.05, .26); p = g.uniform(-.10, .10); metti('ferro', tubo([(x, y0, 0), (x, y0 + k * e * .5, 0), (x + p, y0 + k * e, -g.uniform(.03, .13))], .008, 8, .04, 3, True))


# ---------------------------------------------------------------- ingresso del pronto soccorso
def ingresso(a, s, S):
    """Vetrata in alluminio: due specchiature fisse, ante scorrevoli rimaste aperte dietro le fisse, cassonetto dell'automatismo con la scritta."""
    l, h = a['l'], a['h']; st = a['stanza']; G = su_finestra(a); g = S.caso(a['id']); metti = lambda mat, f, M=None: S(st, mat).metti(f, mat, G if M is None else G @ M); F = .80; y = [0, 1.3, h]; ht = 2.16
    metti('intonaco', piano((-l / 2, 0, s / 2), (0, 0, -1), (0, 1, 0), [0, s], y)); metti('intonaco', piano((l / 2, 0, -s / 2), (0, 0, 1), (0, 1, 0), [0, s], y)); metti('intonaco', piano((-l / 2, h, -s / 2), (1, 0, 0), (0, 0, 1), [0, l], [0, s])); metti('graniglia', piano((-l / 2, 0, s / 2 + .02), (1, 0, 0), (0, 0, -1), [0, l / 2, l], [0, s + .04], .3))
    asta = lambda x0, y0, x1, y1, z, p=.07: metti('alluminio', scatola(x1 - x0, y1 - y0, p, .003).spostata((x0 + x1) / 2, (y0 + y1) / 2, z)); z = -.03; b = l / 2
    for k in (-1, 1):
        asta(*sorted((k * b, k * (b - .06)))[:1], 0, sorted((k * b, k * (b - .06)))[1], h, z); x0, x1 = sorted((k * (b - F), k * (b - F + .06))); asta(x0, 0, x1, ht, z); u0, u1 = sorted((k * (b - .06), k * (b - F + .06))); asta(u0, 0, u1, .12, z); asta(u0, ht - .06, u1, ht, z); metti('gomma', scatola(.012, ht - .2, .02, .002).spostata(k * (b - F - .004), ht / 2, z))
        if k < 0: metti('vetro', piano((u0, .12, z), (1, 0, 0), (0, 1, 0), [0, u1 - u0], [0, ht - .18], .3, .1))
        else: v, t = schegge(u1 - u0, ht - .18, g, z); metti('vetro', v, posa((u0 + u1) / 2, .12)); metti('taglio_vetro', t, posa((u0 + u1) / 2, .12))
        w = .74; x = k * (b - w / 2 - .02); zs = .045; metti('alluminio', cornice(w, ht - .02, .05, -.02, .02, intera=True), posa(x, .012, zs)); metti('vetro', piano((x - w / 2 + .05, .06, zs), (1, 0, 0), (0, 1, 0), [0, w - .10], [0, ht - .12], g.random(), .4))
    asta(-b, h - .07, b, h, z); metti('vetro', piano((-b + .06, ht + .16, z), (1, 0, 0), (0, 1, 0), [0, l - .12], [0, h - ht - .23], .1, .8))
    metti('alluminio', scatola(l - .02, .19, .16, .006).spostata(0, ht + .075, .055)); metti('alluminio', scatola(l - .02, .012, .10, .002).spostata(0, .004, .05)); metti('cavo', scatola(.11, .05, .03, .006, 'r').spostata(0, ht + .03, .15))
    metti('taglio_vetro', vetri_a_terra(g, 60, lambda g: (g.normal(.3, .8), s / 2 + abs(g.normal(0, .5))), 1.1)); return ht


# ---------------------------------------------------------------- assi
def disposizione(aperture):
    """Le assi come le vuole la logica del gioco (src/logica/spazio.js, assiDi): stessa posizione e stesso legno per i colpi."""
    f = os.path.join(GIOCO, 'src', 'logica', 'spazio.js'); js = f"import {{ assiDi }} from {json.dumps('file://' + f)}; const a = {json.dumps(aperture)}; console.log(JSON.stringify(Object.fromEntries(a.map(x => [x.id, assiDi(x)]))));"
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, check=True).stdout)


def asse(m, L, H, variante, g, sp=.025):
    """Tavola da cantiere lunga L: bordi smussati, teste tagliate storte, un po' svergolata, chiodi battuti ai due capi. Tutto dalla texture «legno»."""
    r, n = .0025, 5; xs = np.linspace(-L / 2, L / 2, n + 1); st = g.normal(0, .010, 4); arco, torce = g.normal(0, .0035), g.normal(0, .02); prof = [(-H / 2, -sp / 2 + r), (-H / 2 + r, -sp / 2), (H / 2 - r, -sp / 2), (H / 2, -sp / 2 + r), (H / 2, sp / 2 - r), (H / 2 - r, sp / 2), (-H / 2 + r, sp / 2), (-H / 2, sp / 2 - r)]; k = len(prof); P = []
    for i, x in enumerate(xs):
        t = 2 * x / L; onda = g.normal(0, .0012); ang = torce * t
        for y, z in prof: e = (y / H + .5); fuori = (st[0] * (1 - e) + st[1] * e if i == 0 else st[2] * (1 - e) + st[3] * e if i == n else 0); P.append([x + fuori, y * math.cos(ang) - z * math.sin(ang) + arco * (1 - t * t) + onda, y * math.sin(ang) + z * math.cos(ang)])
    v0 = lambda f: 1 - (f + 1) * 160 / 1024; F, U = [], []
    for j in range(k):
        q = (j + 1) % k; davanti = j in (4, 5, 6, 7); f = variante if davanti else (variante + 3) % 6; a, b = [(prof[c][0] / H + .5) * .84 + .08 for c in (j, q)]
        if j == 7: a = b = .06
        if j == 3: a = b = .94
        for i in range(n):
            u0, u1 = (i / n, (i + 1) / n) if davanti else (1 - i / n, 1 - (i + 1) / n); h = 160 / 1024; F.append([i * k + q, (i + 1) * k + q, (i + 1) * k + j, i * k + j]); U.append(np.array([[u0, v0(f) + b * h], [u1, v0(f) + b * h], [u1, v0(f) + a * h], [u0, v0(f) + a * h]]) * [.985, 1] + [.0075, 0])
    for i, giro in ((0, False), (n, True)): c = [i * k + j for j in range(k)]; F.append(c if giro else c[::-1]); x0 = g.uniform(0, .7); u = np.array([[x0 + (prof[j][0] / H + .5) * .07, .008 + (prof[j][1] / sp + .5) * .045] for j in range(k)]); U.append(u if giro else u[::-1])
    m.metti(Forma(np.array(P), F, U, True), 'legno')
    for lato in (-1, 1):                                            # chiodi: teste schiacciate, qualcuno piegato
        for _ in range(int(g.integers(2, 4))):
            x, y = lato * (L / 2 - g.uniform(.035, .10)), g.uniform(-.36, .36) * H; R = g.uniform(.0042, .0054); t = tornio([(R * .55, -.002), (R * .55, .0005), (R, .0008), (R, .0022), (R * .7, .0030), (0, .0032)], 8, 'z'); c = np.array([.96, .03]); t = Forma(t.P, t.F, [np.tile(c, (len(f), 1)) + np.arange(len(f))[:, None] * .002 for f in t.F], True); m.metti(t, 'legno', posa(x, y, sp / 2, giro=g.normal(0, 9), alza=g.normal(0, 9)))


def assi(a, s, tavole, S):
    G = su_finestra(a); st = a['stanza']; tav = tavole[a['id']]; strati = []; sp = .025
    def tocca(p, q):                                                # due assi si incrociano?
        xs = np.linspace(-min(p['lunga'], q['lunga']), min(p['lunga'], q['lunga']), 9); y = lambda t: t['y'] + math.tan(t['giro']) * (xs - t['u']); return np.any(np.abs(y(p) - y(q)) < p['alta'] + q['alta'] + .004)
    for i, t in enumerate(tav): strati.append(max([strati[j] + 1 for j in range(i) if tocca(t, tav[j])], default=0))
    for i, t in enumerate(tav):
        v = (i * 5 + len(a['id'])) % 3; L, H = 2 * t['lunga'], 2 * t['alta']; m = S.modello(('asse', round(L, 3), v))
        if not m.n: asse(m, L, H, (v * 2 + int(L * 10)) % 6, S.caso(f'asse {L:.2f} {v}'))
        S.metti_modello(f'asse_{a["id"]}_{i}', m, G @ posa(t['u'], t['y'], s / 2 + sp / 2 + .001 + strati[i] * (sp + .001), piega=math.degrees(t['giro'])), stanza=st, mobile=1, apertura=a['id'], indice=i)
