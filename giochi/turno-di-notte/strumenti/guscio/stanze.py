"""Che cosa c'e' in ogni stanza: soffitti con le lampade, cartelli, corrimano, termosifoni, tubi, macchie, e il cortile attorno."""
import math
import numpy as np
from edificio import FINITURE, PIASTRELLE, Q, SPORGE, T, ZOCCOLO, Soffitto, battiscopa, lastra_pannello, muri, pannello_appeso, pavimento, vano
from forme import V, Forma, estrudi, piano, posa, scatola, tornio, tubo, unisci
import dettagli as D
import infissi as I
import segni as G

TRAVI = {'atrio': (-3.3, 3.3)}                                      # travi rivestite che attraversano il soffitto da nord a sud (x)
LUNGO = dict(corridoio='z')                                         # verso del lato lungo delle lampade (se non e' x)
SPENTE = dict(atrio=[(x + d, z) for x in (-6.6, 0, 6.6) for d in (-1.9, 1.9) for z in (3, 8)], operatoria=[(3.4, -28.2), (7.8, -28.2)])
MANCANTI = dict(atrio=[(-8.4, 5.4, 2, 1), (1.6, 1.0, 1, 1), (8.5, 9.6, 1, 1)], corridoio=[(-.9, -7.3, 1, 1), (.9, -14.0, 1, 2)], ambulatorio=[(3.2, -6.4, 1, 1)], radiologia=[(8.6, -9.2, 1, 1)], farmacia=[(-8.6, -8.8, 2, 1)], trasversale=[(-9.0, -17.0, 1, 1), (5.6, -18.7, 2, 1)], degenza=[(-12.0, -28.6, 1, 1), (-4.0, -24.9, 2, 1)])
APPESI = dict(corridoio=[0], trasversale=[1], degenza=[1])         # in quali buchi un pannello penzola ancora
BOCCHETTE = dict(atrio=[(-6.6, 5.5), (0, 5.5), (6.6, 5.5)], corridoio=[(0, -3.8), (0, -10.8)], ambulatorio=[(5.9, -3.7)], radiologia=[(5.9, -11.7)], farmacia=[(-5.9, -13.6)], trasversale=[(-5.5, -17.8), (5.7, -17.2)], degenza=[(-8, -25), (-2, -25.6)], operatoria=[(2.2, -25.4), (9.0, -25.4)])
RIVELATORI = dict(atrio=[(-4.6, 4.2), (4.6, 7.0), (0, 9.6)], corridoio=[(0, -7.3), (0, -14.4)], ambulatorio=[(5.0, -5.4)], radiologia=[(5.0, -9.6)], farmacia=[(-5.9, -10.2)], trasversale=[(-1.6, -17.8), (2.1, -17.8), (9, -17.8)], degenza=[(-8, -22.4), (-4, -27.4)], operatoria=[(5.5, -21)], caldaia=[(-5, -2.2)])
TERMOSIFONI = dict(e_atrio_so=30, e_atrio_se=30, e_atrio_o=26, e_atrio_e=26, e_ambulatorio=22, f_ambulatorio=16, e_radiologia=22, e_farmacia=22, e_nord_o=26, e_nord_e=26, e_degenza_1=26, e_degenza_2=26, e_degenza_o=26)      # le due finestre chiuse della degenza hanno i comodini davanti
LESENA, FONDA = .50, .10


def tutto(S):
    C = S.casa; ostacoli = {('atrio', k): [(-x - LESENA / 2, -x + LESENA / 2) if k == 's' else (x - LESENA / 2, x + LESENA / 2) for x in sorted(TRAVI['atrio'], reverse=k == 's')] for k in 'ns'}
    for st in C.stanze:
        if not S.vuole(st): continue
        metti = lambda mat, f, st=st: S(st, mat).metti(f, mat); muri(C, st, metti); pavimento(C, st, metti); battiscopa(C, st, metti, ostacoli); soffitto(S, st); globals()['s_' + st](S, {k: l for k, l in C.lati[st].items()}, ostacoli)
    tavole = I.disposizione([a for a in S.mappa['aperture'] if a['tipo'] == 'entrata'])
    for a in S.mappa['aperture']:
        s = next(m['s'] for m in S.mappa['muri'] if m.get('di') == a['id'])
        if a['tipo'] in ('porta', 'varco'):
            if not any(S.vuole(t) for t in a['tra']): continue
            I.soglia(a, s, S); I.arco(a, s, S) if a['tipo'] == 'varco' else I.porta(a, s, S); continue
        if not S.vuole(a['stanza']): continue
        if a['stile'] == 'ingresso_vetrato': I.ingresso(a, s, S)
        else: I.finestra(a, s, S)
        if a['tipo'] == 'entrata': I.assi(a, s, tavole, S)
        if a['id'] in TERMOSIFONI:
            H = min(.60, a['d'] - .16); m = S.modello(('termosifone', TERMOSIFONI[a['id']], round(H, 2))); m.n or D.termosifone(m, TERMOSIFONI[a['id']], H); S.metti_modello('termosifone_' + a['id'], m, I.su_finestra(a) @ posa(0, .09, s / 2), stanza=a['stanza'])
    fuori(S)


# ---------------------------------------------------------------- soffitti
def soffitto(S, st):
    if st == 'caldaia': return
    x0, z0, x1, z1 = S.casa.stanze[st]['dentro']; h = S.casa.stanze[st]['h']; g = S.caso('soffitto ' + st); metti = lambda mat, f: S(st, mat).metti(f, mat); tagli = [x0] + [v for t in TRAVI.get(st, ()) for v in (t - LESENA / 2, t + LESENA / 2)] + [x1]; campi = [Soffitto(a, z0, b, z1, h) for a, b in zip(tagli[::2], tagli[1::2])]; campo = lambda x: min(campi, key=lambda c: max(c.x0 - x, x - c.x1)); lungo = LUNGO.get(st, 'x')
    tutte = [(l, False) for l in S.mappa['luci'] if l['stanza'] == st] + [(dict(id=f'spenta_{st}_{i}', stanza=st, tipo='pannello', x=x, z=z), True) for i, (x, z) in enumerate(SPENTE.get(st, ()))]
    for l, spenta in tutte:
        if l['tipo'] == 'scialitica': S.luce('neon_' + l['id'], 'AREA', posa(l['x'], 2.05, l['z'], alza=90), 45, (1, .95, .86), lati=(.8, .8), strato='L1', gruppo=0, stanza=st, luce=l['id']); continue
        c = campo(l['x']); n = (2, 1) if lungo == 'x' else (1, 2); i, j = c.cella(l['x'], l['z'], *n); posto = c.occupa(i, j, *n, 'lampada'); D.lampada(S, l, posto, lungo, h, spenta)
        if l['tipo'] == 'plafoniera':                               # la plafoniera e' larga meta' cella: due strisce di pannello ai lati
            for k in (-1, 1): a, b = .15 + T / 2, Q / 2 - T / 2; M = posa(*(posto[0], h, posto[1]), giro=0 if lungo == 'x' else 90) @ posa(0, 0, k * (a + b) / 2); f = D.quadro_giu(2 * Q - T, b - a, 0, (.01, .77, .24, .815)); S(st, 'controsoffitto').metti(f, 'controsoffitto', M); S(st, 'bianco').metti(D.quadro_giu(2 * Q - T, T / 2, 0), 'bianco', posa(posto[0], h, posto[1], giro=0 if lungo == 'x' else 90) @ posa(0, 0, k * (.15 + T / 4)))
    for x, z in BOCCHETTE.get(st, ()):
        c = campo(x); i, j = c.cella(x, z)
        if c.libera(i, j): D.bocchetta(S, st, *c.occupa(i, j, 1, 1, 'bocchetta'), h)
    for k, (x, z, nx, nz) in enumerate(MANCANTI.get(st, ())):
        c = campo(x); i, j = c.cella(x, z, nx, nz)
        if not c.libera(i, j, nx, nz): continue
        cx, cz = c.occupa(i, j, nx, nz, 'buco'); vano(c, metti, i, j, nx, nz, g)
        if k in APPESI.get(st, ()): pannello_appeso(c, metti, i, j, g)
        a = g.uniform(0, 360); S(st, 'controsoffitto').metti(lastra_pannello(int(g.choice([3, 6, 9]))), 'controsoffitto', posa(cx + g.uniform(-.3, .3), .0075 + .012, cz + g.uniform(-.3, .3), a, alza=float(g.uniform(-1.2, 1.2)))); briciole(S, st, cx, cz, g)
    for c in campi: c.fai(metti, g, lisci=st == 'operatoria', macchiati=dict(atrio=.03, degenza=.05, operatoria=0).get(st, .06))
    for x in TRAVI.get(st, ()): trave(S, st, x, z0, z1, h)
    for x, z in RIVELATORI.get(st, ()): D.rivelatore(S, st, x, z, h)


def briciole(S, st, x, z, g):
    """Pezzetti di pannello rotto attorno a quello caduto."""
    f = []
    for _ in range(16): r = g.uniform(.008, .05); m = int(g.integers(4, 6)); t = np.sort(g.uniform(0, 6.28, m)); p = [(math.cos(a) * r * g.uniform(.6, 1.2), -math.sin(a) * r * g.uniform(.6, 1.2)) for a in t]; o = V(x + g.normal(0, .34), 0, z + g.normal(0, .34)); f.append(estrudi_poligono(p, .012).spostata(*o))
    S(st, 'grezzo').metti(unisci(*f), 'grezzo')


def estrudi_poligono(p, alto):
    """Lastrina di forma qualunque appoggiata a terra: p in senso antiorario visto dall'alto (x, z)."""
    n = len(p); P = np.array([[a, 0, b] for a, b in p] + [[a, alto, b] for a, b in p]); s = sum(p[i][0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * p[i][1] for i in range(n)); alti = list(range(n, 2 * n)); F = [alti if s < 0 else alti[::-1]] + [([i, (i + 1) % n, n + (i + 1) % n, n + i] if s < 0 else [n + i, n + (i + 1) % n, (i + 1) % n, i]) for i in range(n)]; return Forma(P, F, [np.stack([P[f][:, 0] + P[f][:, 1], P[f][:, 2]], 1) for f in F])


def trave(S, st, x, z0, z1, h, bassa=.34):
    """Trave rivestita con le due lesene su cui appoggia."""
    y = h - bassa; m = lambda f, mat='intonaco': S(st, mat).metti(f, mat); a, b = x - LESENA / 2, x + LESENA / 2; zs = np.linspace(z0, z1, 9)
    m(piano((a, 0, 0), (1, 0, 0), (0, 0, 1), [0, LESENA], zs).spostata(0, y, 0)); m(piano((a, y, 0), (0, 0, 1), (0, 1, 0), zs, [0, bassa + .02])); m(piano((b, y, 0), (0, 0, -1), (0, 1, 0), -zs[::-1], [0, bassa + .02]))
    f = FINITURE[st]
    for l, d in ((S.casa.lato(st, 'n'), 1), (S.casa.lato(st, 's'), -1)):
        M = l.posa(l.seg * x); w = LESENA / 2
        for y0, y1, mat, dv in ((0, ZOCCOLO, f['muro'], f['b'] * 2 * ZOCCOLO), (ZOCCOLO, ZOCCOLO + .016, 'filetto', 0), (ZOCCOLO + .016, y, 'intonaco', 0)):
            ys = [y0, .35, y1] if y0 == 0 else [y0, y1]
            for o, u, L in (((-w, 0, FONDA), (1, 0, 0), LESENA), ((-w, 0, 0), (0, 0, 1), FONDA), ((w, 0, FONDA), (0, 0, -1), FONDA)): S(st, mat).metti(piano(o, u, (0, 1, 0), [0, L], ys, .3, dv), mat, M)
        S(st, f['battiscopa']).metti(estrudi([(.013, 0), (.013, .089), (.010, .092), (0, .092)], [(w, 0, 0), (w, 0, FONDA), (-w, 0, FONDA), (-w, 0, 0)], (0, 1, 0)), f['battiscopa'], M)
        for k in (-1, 1): S(st, 'acciaio').metti(estrudi([(.0006, -.035), (.0006, .0006), (-.035, .0006)], [(0, .095, 0), (0, 1.50, 0)], (0, 0, 1)), 'acciaio', M @ posa(k * w, 0, FONDA, scala=(-k, 1, 1)))


# ---------------------------------------------------------------- stanze
def protezioni(S, L, tipo, y, lati, ostacoli={}, mat='gomma', bordo=.075, sp=0.):
    for k in lati: l = L[k]; h = max(abs(p[1]) for p in tipo); D.lungo_muro(S, l, tipo, S.casa.liberi(l, y - h, y + h, bordo, ostacoli.get((l.stanza['id'], k), ())), y, mat, sp=sp)


def prese(S, l, elenco):
    """elenco: (c, y, 'presa' | 'luce', moduli)"""
    for c, y, t, n in elenco: m = S.modello(('placca', t, n)); m.n or D.placca(m, n, t); S(l.stanza['id'], 'plastica').unisci(m, l.posa(c, y, SPORGE if FINITURE[l.stanza['id']]['muro'] == 'piastrelle' and y < PIASTRELLE else 0))


def s_atrio(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); extra = {('atrio', 'o'): [(-3.15, -2.05)], **ost}; protezioni(S, L, D.CORRIMANO, .90, 'nsoe', extra); c = lambda *a, **k: D.cartello(S, *a, **k)
    c(n, 't_tecnico', -6.4, 2.43, .012); c(n, 't_corridoio', 0, 2.46, .012); c(n, 't_ambulatorio', 6.4, 2.43, .012); c(n, 'direzioni', 2.08, 1.76, .008); c(n, 'n_106', -5.38, 1.62, .004); c(n, 'n_101', 5.38, 1.62, .004)
    c(n, 'pianta', -1.85, 1.62, .010); c(n, 'fumare', -2.62, 1.80, .003); c(n, 'visite', 2.78, 1.70, .004); c(n, 'vietato', -7.35, 1.70, .003); c(n, 'avviso_b', 4.55, 1.63, 0, 1.6); c(n, 'avviso_a', 4.28, 1.58, 0, -2.2); c(n, 'donare', -4.35, 1.72, 0, .6); c(n, 'allarme', 1.24, 1.42, .035); c(o, 'mani', -1.2, 1.70, 0, -.8); c(e, 'avviso_c', 1.35, 1.62, 0, 1.2); c(e, 'estintore', 9.2, 1.95, .003); c(s, 'fumare', 2.45, 1.75, .003)
    a = S.casa.aperture['e_ingresso']; D.uscita(S, I.su_finestra(a) @ posa(.9, 2.66, .15), 'atrio', -1); D.emergenza(S, n.posa(-3.3, 2.75, FONDA), 'atrio', 10); D.emergenza(S, n.posa(3.3, 2.75, FONDA), 'atrio', 10)
    prese(S, n, [(-1.32, 1.12, 'luce', 3), (7.36, 1.12, 'luce', 2), (4.9, .32, 'presa', 2), (-8.4, .32, 'presa', 3)]); prese(S, o, [(-4.4, .32, 'presa', 3)]); prese(S, e, [(4.6, .32, 'presa', 2)]); D.canalina(S, o, -4.4, .44, 3.62, False)
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'atrio', *a, **k)
    # sangue: qualcuno e' entrato ferito dall'ingresso, e' caduto davanti al banco ed e' stato trascinato verso i reparti
    t('sangue', 'suole', -.55, 8.9, 172, 1.0); t('sangue', 'pozza', .95, 4.6, 40); t('sangue', 'trascinata', .74, 3.42, 97, 1.0, su=-.0003); t('sangue', 'trascinata_b', .28, 1.42, 95, .80, su=-.0003); t('sangue', 'schizzo', 2.0, 5.6, 20, .8); t('sangue', 'suole', -1.0, 3.2, 8, .9)
    m(n, 'sangue', 'mano_mossa', 1.36, 1.10, 1.0, -12); m(n, 'sangue', 'schizzo_b', -1.50, .98, .75); m(s, 'sangue', 'mano_giu', -2.15, 1.35, .9, 4); m(e, 'sangue', 'schizzo', 7.95, 1.5, .8)
    t('sporco', 'ruota', -1.6, 7.6, 84, 1.1); t('sporco', 'ruota', 1.9, 8.8, 70, 1.0, su=.0002); t('sporco', 'umido', -.6, 9.95, 4, 1.15); t('sporco', 'strisci', -5.2, 3.6, 24, 1.1); t('sporco', 'alone', 7.6, 8.7, 0, 1.1); t('sporco', 'strisci', 5.6, 5.2, -60, 1.2); t('sporco', 'ruota', 4.0, 2.2, 12, 1.0)
    m(o, 'sporco', 'colatura', -8.2, 2.85, 1.0, taglio=(1.35, 3.6)); m(n, 'sporco', 'goccia_a', -8.9, 2.95, 1.1, taglio=(1.35, 3.6)); m(s, 'sporco', 'colature', 8.75, 2.6, .9, taglio=(1.35, 3.6)); m(e, 'sporco', 'alone', 9.7, 3.1, .8, taglio=(1.35, 3.6)); m(n, 'sporco', 'goccia_b', 8.6, 3.0, 1.0, taglio=(1.35, 3.6))
    m(e, 'danni', 'crepa', 4.9, 2.2, .95, 2, taglio=(1.33, 3.58)); m(s, 'danni', 'scrostato', -4.35, 2.55, .8); m(o, 'danni', 'scrostato_b', -9.6, 1.75, .9); m(n, 'danni', 'crepa_b', 8.2, 2.9, .9, -4, taglio=(1.35, 3.58)); m(s, 'danni', 'risalita', 4.4, .55, .8, taglio=(.10, 1.29))
    for k, x in ((3, -.15), (0, -.05), (1, .05), (2, .15)): G.striscia(S, 'atrio', k, [(x, 9.4), (x, .02)])


def s_corridoio(S, L, ost):
    o, e = L['o'], L['e']; protezioni(S, L, D.CORRIMANO, .90, 'oe'); protezioni(S, L, D.PARACOLPI, .32, 'oe'); c = lambda *a, **k: D.cartello(S, *a, **k)
    D.insegna_appesa(S, 'corridoio', 0, -1.35, 2.52, 0, 't_corridoio', 't_uscita'); D.uscita(S, L['s'].posa(0, 2.42), 'corridoio'); D.emergenza(S, o.posa(3.75, 2.42), 'corridoio', 10); D.emergenza(S, e.posa(-10.75, 2.42), 'corridoio', 10)
    c(o, 'pianta', 2.2, 1.62, .010); c(e, 'mani', -3.0, 1.66, 0, 1.0); c(e, 'turni', -4.6, 1.68, 0, -1.4); c(e, 'avviso_c', -4.98, 1.60, 0, 2.0); c(o, 'quadro', 6.0, 1.72, .018); c(e, 'quadro', -7.4, 1.72, .018, 3.5); c(o, 'silenzio', 11.2, 1.85, .004); c(e, 'estintore', -13.2, 1.95, .003); c(o, 'allarme', 14.4, 1.42, .035); c(e, 'fumare', -13.72, 1.8, .003)
    prese(S, o, [(1.0, 1.12, 'luce', 3), (7.4, .60, 'presa', 2), (12.9, .60, 'presa', 2)]); prese(S, e, [(-6.0, .60, 'presa', 2), (-11.6, .60, 'presa', 3)]); D.canalina(S, e, -11.6, .72, 2.82, False)
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'corridoio', *a, **k)
    t('sangue', 'trascinata', -.25, -2.3, 95, 1.0); t('sangue', 'trascinata_b', -.45, -4.7, 88, .95); t('sangue', 'pozza', -.80, -6.5, 200, .85); t('sangue', 'suole', .45, -8.4, 4, 1.0); m(o, 'sangue', 'mano_giu', 6.55, 1.62, 1.0, 3); m(o, 'sangue', 'schizzo', 7.1, 1.45, .95); m(e, 'sangue', 'mano', -8.6, 1.52, 1.0, 14); m(e, 'sangue', 'mano_mossa', -9.2, 1.44, 1.0, -6)
    t('sporco', 'ruota', .55, -3.6, 91, 1.2); t('sporco', 'ruota', .35, -11.4, 88, 1.2); t('sporco', 'strisci', -.8, -13.3, 70, 1.0); t('sporco', 'alone', .9, -14.6, 0, .9)
    m(o, 'sporco', 'colatura', 13.5, 2.05, .95, taglio=(1.33, 2.8)); m(e, 'sporco', 'goccia_a', -1.6, 2.3, 1.0, taglio=(1.33, 2.8)); m(e, 'sporco', 'colature', -14.9, 2.0, .7, taglio=(1.33, 2.8)); m(o, 'danni', 'crepa_b', 9.9, 2.05, 1.0, 5, taglio=(1.33, 2.79)); m(e, 'danni', 'scrostato_b', -12.3, 1.9, 1.0); m(o, 'danni', 'scrostato_c', 3.1, 1.95, 1.0); m(e, 'danni', 'crepa_c', -5.6, 2.1, 1.0, -3, taglio=(1.33, 2.79))
    for k, x in ((3, -.15), (0, -.05), (1, .05), (2, .15)): G.striscia(S, 'corridoio', k, [(x, -.02), (x, -15.98)])


def s_trasversale(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); protezioni(S, L, D.CORRIMANO, .90, 'ns'); protezioni(S, L, D.PARACOLPI, .32, 'ns'); c = lambda *a, **k: D.cartello(S, *a, **k)
    c(n, 't_degenza', -5, 2.44, .012); c(n, 't_operatoria', 6, 2.44, .012); c(s, 't_radiologia', -6, 2.44, .012); c(s, 't_farmacia', 6, 2.44, .012); c(s, 't_uscita', 0, 2.60, .012, scala=.95); D.uscita(S, s.posa(-1.75, 2.50), 'trasversale')
    c(n, 'n_104', -3.68, 1.62, .004); c(n, 'n_105', 7.32, 1.62, .004); c(s, 'n_102', -4.98, 1.62, .004); c(s, 'n_103', 7.02, 1.62, .004); c(n, 'vietato', 4.5, 1.72, .003); c(n, 'biologico', 4.12, 1.70, .003); c(s, 'raggi', -7.2, 1.70, .003); c(n, 'visite', -6.55, 1.72, .004); c(n, 'silenzio', -7.2, 1.85, .004); c(n, 'pianta', -1.5, 1.62, .010); c(s, 'fumare', 2.6, 1.8, .003); c(n, 'allarme', 2.9, 1.42, .035); c(n, 'estintore', 2.45, 1.95, .003); c(s, 'quadro', -3.4, 1.72, .018, -2.0); c(s, 'avviso_a', 3.6, 1.6, 0, 1.4); c(n, 'mani', -2.5, 1.68, 0, -1.2)
    D.emergenza(S, s.posa(3.1, 2.42), 'trasversale', 16); D.emergenza(S, n.posa(1.95, 2.42), 'trasversale', 16); prese(S, s, [(1.75, 1.12, 'luce', 3), (8.6, .60, 'presa', 2), (-8.9, .60, 'presa', 2)]); prese(S, n, [(-3.1, .60, 'presa', 2), (3.6, .60, 'presa', 2)])
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'trasversale', *a, **k)
    t('sangue', 'trascinata', 1.9, -18.3, 172, 1.0); t('sangue', 'trascinata_b', 4.3, -18.5, 168, 1.0); t('sangue', 'suole', -2.6, -17.3, 96, 1.0); t('sangue', 'schizzo', -8.3, -18.3, 30, .8); m(n, 'sangue', 'schizzo_b', 3.42, 1.62, .85); m(s, 'sangue', 'mano', -4.62, 1.40, 1.0, -20); m(n, 'sangue', 'mano_mossa', -3.35, 1.42, 1.0, 8)
    t('sporco', 'ruota', -5.6, -18.3, 3, 1.2); t('sporco', 'ruota', 7.6, -17.1, -4, 1.1); t('sporco', 'alone', -9.0, -17.0, 0, 1.0); t('sporco', 'strisci', 3.1, -17.0, 12, 1.1); t('sporco', 'umido', 9.0, -18.1, 80, .8)
    m(o, 'sporco', 'goccia_b', 19.1, 2.3, 1.0, taglio=(1.33, 2.8)); m(n, 'sporco', 'colatura', -9.0, 2.05, .9, taglio=(1.33, 2.8)); m(s, 'sporco', 'colature', -8.8, 2.05, .75, taglio=(1.33, 2.8)); m(n, 'danni', 'crepa', 8.7, 2.05, .52, 3, taglio=(1.33, 2.79)); m(s, 'danni', 'scrostato_b', 4.4, 2.0, 1.0); m(n, 'danni', 'scrostato_c', .9, 2.1, 1.0); m(n, 'danni', 'risalita', -8.4, .52, .8, taglio=(.10, 1.29))
    for k, p in ((3, [(-.15, -16.02), (-.15, -16.62), (-6.0, -16.62), (-6.0, -16.12)]), (0, [(-.05, -16.02), (-.05, -17.30), (-5.0, -17.30), (-5.0, -19.48)]), (1, [(.05, -16.02), (.05, -17.30), (6.0, -17.30), (6.0, -19.48)]), (2, [(.15, -16.02), (.15, -16.62), (6.0, -16.62), (6.0, -16.12)])): G.striscia(S, 'trasversale', k, p)


def s_ambulatorio(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); protezioni(S, L, D.PARACOLPI, .84, 'nso'); c = lambda *a, **k: D.cartello(S, *a, **k); D.uscita(S, s.posa(-6.4, 2.42), 'ambulatorio'); D.emergenza(S, o.posa(3.7, 2.40), 'ambulatorio', 18)
    c(n, 't_radiologia', 6.0, 2.43, .012); c(o, 'mani', 1.6, 1.62, 0, 1.0); c(n, 'biologico', 4.6, 1.65, .003); c(s, 'pianta', -4.9, 1.62, .010); c(n, 'raggi', 7.1, 1.70, .003); prese(S, s, [(-5.42, 1.12, 'luce', 2), (-3.0, .32, 'presa', 3), (-8.8, .32, 'presa', 3)]); prese(S, o, [(5.6, .32, 'presa', 3)]); prese(S, n, [(3.0, .32, 'presa', 2)]); D.canalina(S, o, 5.6, .44, 2.82, False)
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'ambulatorio', *a, **k); t('sangue', 'pozza', 7.7, -4.9, 120, .7); t('sangue', 'suole', 6.6, -2.4, 176, .95); m(e, 'sangue', 'mano_mossa', -2.62, 1.12, 1.0, -8); t('sporco', 'strisci', 5.0, -3.0, 40, 1.1); t('sporco', 'ruota', 6.5, -5.6, 86, 1.0)
    m(n, 'sporco', 'colatura', 2.7, 2.05, .9, taglio=(1.33, 2.8)); m(e, 'sporco', 'goccia_a', -6.6, 2.3, 1.0, taglio=(1.33, 2.8)); m(o, 'danni', 'crepa_c', 6.6, 2.05, 1.0, 4, taglio=(1.33, 2.79)); m(s, 'danni', 'scrostato_c', -8.6, 1.95, 1.1)


def s_radiologia(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); protezioni(S, L, D.PARACOLPI, .84, 'nso'); c = lambda *a, **k: D.cartello(S, *a, **k); D.uscita(S, n.posa(6.0, 2.42), 'radiologia'); D.emergenza(S, n.posa(3.2, 2.40), 'radiologia', 18); c(n, 'raggi', 7.2, 1.70, .003); c(o, 'avviso_b', 9.6, 1.62, 0, -1.0); c(s, 'pianta', -7.4, 1.62, .010)
    prese(S, n, [(4.98, 1.12, 'luce', 2)]); prese(S, s, [(-4.98, 1.12, 'luce', 2), (-8.8, .32, 'presa', 3)]); prese(S, o, [(11.8, .32, 'presa', 3), (13.8, .32, 'presa', 3)]); D.canalina(S, o, 11.8, .44, 2.82, False)
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'radiologia', *a, **k); t('sangue', 'schizzo', 7.9, -10.6, 60, 1.0); t('sangue', 'trascinata_b', 6.3, -14.2, 80, .9); m(n, 'sangue', 'mano_giu', 5.05, 1.62, .9, -5); t('sporco', 'ruota', 5.6, -13.0, 80, 1.1); t('sporco', 'strisci', 3.6, -9.6, 130, 1.0)
    m(s, 'sporco', 'colature', -9.0, 2.05, .7, taglio=(1.33, 2.8)); m(o, 'sporco', 'goccia_b', 14.9, 2.3, 1.0, taglio=(1.33, 2.8)); m(e, 'danni', 'crepa_b', -14.4, 2.05, 1.0, -4, taglio=(1.33, 2.79)); m(s, 'danni', 'scrostato_b', -3.0, 1.9, .9)


def s_farmacia(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); protezioni(S, L, D.PARACOLPI, .84, 'e'); c = lambda *a, **k: D.cartello(S, *a, **k); D.uscita(S, n.posa(-6.0, 2.42), 'farmacia'); D.emergenza(S, e.posa(-11.5, 2.40), 'farmacia', 16); c(e, 'avviso_b', -9.6, 1.62, 0, 1.3); c(s, 'tensione', 7.1, 1.70, .003); prese(S, n, [(-4.98, 1.12, 'luce', 2)]); prese(S, s, [(4.98, 1.12, 'luce', 2)]); prese(S, e, [(-13.2, .32, 'presa', 3)])
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'farmacia', *a, **k); t('sangue', 'schizzo', -5.4, -9.4, 0, .9); t('sangue', 'suole', -6.0, -14.4, 182, .95); m(n, 'sangue', 'mano', -5.12, 1.42, 1.0, 10); t('sporco', 'alone', -8.6, -8.9, 0, 1.0); t('sporco', 'strisci', -4.6, -12.9, 20, 1.1); t('sporco', 'ruota', -6.2, -11.6, 88, 1.1); m(o, 'sporco', 'colatura', 8.6, 2.05, .95, taglio=(1.33, 2.8)); m(e, 'sporco', 'goccia_a', -14.8, 2.3, 1.0, taglio=(1.33, 2.8)); m(s, 'danni', 'crepa_b', 3.0, 2.05, 1.0, 3, taglio=(1.33, 2.79)); m(o, 'danni', 'risalita', 14.6, .52, .8, taglio=(.10, 1.29))


def s_degenza(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); protezioni(S, L, D.PARACOLPI, .84, 'nsoe'); c = lambda *a, **k: D.cartello(S, *a, **k); D.uscita(S, s.posa(5, 2.46), 'degenza'); D.emergenza(S, s.posa(8.6, 2.60), 'degenza', 24); D.emergenza(S, e.posa(-28.2, 2.60), 'degenza', 24); D.uscita(S, e.posa(-25, 2.46), 'degenza', -1)
    c(s, 'visite', 3.6, 1.66, .004); c(s, 'pianta', 6.6, 1.62, .010); c(s, 'mani', 3.1, 1.62, 0, .8); c(s, 'silenzio', 1.6, 1.85, .004); c(o, 'quadro', 22.4, 1.72, .018, 2.0); c(e, 'n_105', -23.75, 1.62, .004); c(e, 'fumare', -22.75, 1.95, .003); c(o, 'quadro', 28.0, 1.72, .018)
    prese(S, s, [(3.85, 1.12, 'luce', 3), (9.6, .32, 'presa', 2)]); prese(S, n, [(-9.0, .55, 'presa', 3), (-6.0, .55, 'presa', 3), (-3.05, .55, 'presa', 3)]); prese(S, e, [(-23.9, 1.12, 'luce', 2)])
    m = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, 'degenza', *a, **k)
    t('sangue', 'trascinata', -4.6, -21.4, 92, 1.1); t('sangue', 'pozza', -4.2, -23.6, 10, 1.1); t('sangue', 'schizzo', -9.1, -26.2, 45, 1.0); t('sangue', 'suole', -1.6, -24.4, 260, 1.0); m(e, 'sangue', 'schizzo_b', -27.2, 1.55, .9); m(s, 'sangue', 'mano_giu', 3.55, 1.05, .8, 4); m(o, 'sangue', 'colata', 27.0, 1.75, .9)
    t('sporco', 'ruota', -7.6, -24.9, 4, 1.25); t('sporco', 'ruota', -2.4, -26.9, 82, 1.1); t('sporco', 'umido', -11.6, -28.4, 0, 1.0); t('sporco', 'strisci', -10.6, -22.8, 30, 1.1); t('sporco', 'alone', -4.0, -25.0, 0, 1.2, su=.0002)
    m(n, 'sporco', 'colature', -9.0, 2.45, .5, taglio=(1.33, 3.2)); m(o, 'sporco', 'colatura', 29.0, 2.3, 1.05, taglio=(1.33, 3.2)); m(e, 'sporco', 'goccia_a', -21.0, 2.6, 1.1, taglio=(1.33, 3.2)); m(s, 'danni', 'crepa', .3, 2.25, .66, -3, taglio=(1.33, 3.18)); m(o, 'danni', 'scrostato', 21.3, 2.3, .85); m(n, 'danni', 'crepa_b', -5.98, 2.3, .85, 2, taglio=(1.33, 3.18)); m(e, 'danni', 'scrostato_b', -28.9, 2.0, 1.0); m(n, 'danni', 'risalita', -12.18, .50, .70, taglio=(.10, 1.29))


def s_operatoria(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); c = lambda *a, **k: D.cartello(S, *a, **{'muro': SPORGE, **k}); D.uscita(S, s.posa(-6.0, 2.46), 'operatoria'); D.emergenza(S, s.posa(-3.2, 2.60), 'operatoria', 20); D.emergenza(S, n.posa(6.6, 2.62), 'operatoria', 20); c(s, 'mani', -4.6, 1.62, 0, -.8); c(o, 'ossigeno', 27.6, 1.62, .004); c(s, 'biologico', -7.4, 1.62, .003); c(o, 'pianta', 22.6, 1.62, .010)
    prese(S, s, [(-4.85, 1.12, 'luce', 3)]); prese(S, o, [(28.2, .5, 'presa', 3), (23.8, 1.12, 'luce', 2)]); prese(S, n, [(4.0, .5, 'presa', 3), (7.2, .5, 'presa', 3)]); prese(S, e, [(-23.0, .5, 'presa', 3)])
    m = lambda *a, **k: G.macchia(S, *a, **{'muro': SPORGE, **k}); t = lambda *a, **k: G.a_terra(S, 'operatoria', *a, **k)
    t('sangue', 'pozza', 6.35, -25.0, 60, 1.15); t('sangue', 'schizzo', 4.6, -24.3, 0, 1.1); t('sangue', 'trascinata', 6.6, -23.1, 100, 1.05); t('sangue', 'suole', 4.1, -26.8, 210, 1.0); m(n, 'sangue', 'schizzo', 5.9, 1.45, 1.25); m(n, 'sangue', 'mano_giu', 8.1, 1.30, 1.0, 3); m(e, 'sangue', 'colata', -27.9, 1.6, .9); t('sporco', 'strisci', 3.2, -22.0, 60, 1.1); t('sporco', 'ruota', 7.4, -21.4, 95, 1.1)
    m(e, 'sporco', 'colature', -21.6, 2.62, .55, muro=0, taglio=(2.12, 3.2)); m(n, 'danni', 'crepa_c', 2.3, 2.6, .8, 3, muro=0, taglio=(2.12, 3.18))
    # tubazione dei gas medicali e scarico a pavimento
    for k, mat in enumerate(('bianco', 'tubo_giallo', 'grigio')): D.tubazione(S, 'operatoria', [n.punto(1.2, 2.32 + k * .055, .03), n.punto(9.8, 2.32 + k * .055, .03)], .0095, mat, 7, 1.2)
    S('operatoria', 'acciaio').metti(unisci(tornio([(.085, 0), (.085, .002), (.075, .004), (0, .004)], 20)), 'acciaio', posa(5.5, .0005, -23.9)); [S('operatoria', 'cavo').metti(scatola(.008, .0006, .10 * math.cos(k * .32), 0, 'b'), 'cavo', posa(5.5 + k * .018, .0052, -23.9)) for k in range(-3, 4)]


def s_caldaia(S, L, ost):
    n, s, o, e = (L[k] for k in 'nsoe'); st = 'caldaia'; h = 3.2; x0, z0, x1, z1 = S.casa.stanze[st]['dentro']; m = lambda f, mat: S(st, mat).metti(f, mat); xs, zs = np.linspace(x0 - .02, x1 + .02, 9), np.linspace(z0 - .02, z1 + .02, 8)
    m(piano((0, h, 0), (1, 0, 0), (0, 0, 1), xs, zs), 'grezzo')
    for x in (-5.8,): f = scatola(.34, .32, z1 - z0, .006, 'fra').spostata(x, h - .16, (z0 + z1) / 2); m(f, 'grezzo')
    for l in S.mappa['luci']:
        if l['stanza'] == st: D.lampada(S, l, (l['x'], l['z']), 'x', h)
    D.uscita(S, s.posa(6.4, 2.44), st); D.emergenza(S, s.posa(4.85, 2.45), st, 18); c = lambda *a, **k: D.cartello(S, *a, **k); c(s, 'tensione', 5.02, 1.70, .003); c(s, 'fumare', 7.5, 1.85, .003); prese(S, s, [(5.42, 1.12, 'luce', 2), (8.6, 1.12, 'presa', 3)]); D.canalina(S, s, 5.42, 1.24, 2.95, False); D.canalina(S, s, 8.6, 1.24, 2.95, False)
    T_ = lambda p, r, mat, **k: D.tubazione(S, st, p, r, mat, **k)
    T_([(-9.72, 2.92, -.42), (-2.02, 2.92, -.42)], .038, 'tubo_rosso'); D.valvola(S, st, posa(-7.9, 2.92, -.42), .038); T_([(-3.0, 2.92, -.42), (-3.0, 2.66, -.42)], .02, 'tubo_rosso', staffe=9)
    for z in (-6.72, -6.52): T_([(-9.84, 2.50, z), (-1.92, 2.50, z)], .075, 'alluminio', n=14)
    T_([(-2.05, 2.96, -6.9), (-2.05, 2.96, -.75), (-2.05, .35, -.75), (-2.05, .35, -.12)], .03, 'tubo_verde'); T_([(-2.16, 2.88, -6.9), (-2.16, 2.88, -.95), (-2.16, .35, -.95), (-2.16, .35, -.12)], .03, 'tubo_verde'); D.valvola(S, st, posa(-2.05, 1.3, -.75, piega=90), .03, 'tubo_verde'); D.valvola(S, st, posa(-2.16, 1.55, -.95, piega=90), .03, 'tubo_verde')
    T_([(-9.78, 2.75, -.12), (-9.78, 2.75, -1.35), (-9.78, 1.0, -1.35), (-9.78, 1.0, -.75)], .017, 'tubo_giallo', n=8)
    p = [(-.10, .05), (-.10, 0), (.10, 0), (.10, .05), (.097, .05), (.097, .003), (-.097, .003), (-.097, .05)]; m(estrudi(p, [(x0, 2.80, -5.55), (x1, 2.80, -5.55)], (0, 1, 0), giro=True), 'acciaio'); g = S.caso('cavi')
    for k in range(6): m(tubo([(x, 2.812 + g.uniform(0, .02), -5.55 + (k - 2.5) * .028 + g.normal(0, .006)) for x in np.linspace(x0, x1, 9)], g.choice([.006, .009, .011]), 6, .3, 2), 'cavo')
    for x in np.arange(x0 + .7, x1, 1.5): m(unisci(tubo([(x, 2.80, -5.67), (x, h, -5.67)], .004, 5, 0), tubo([(x, 2.80, -5.43), (x, h, -5.43)], .004, 5, 0), scatola(.03, .02, .28, .001).spostata(x, 2.79, -5.55)), 'acciaio')
    q = lambda *a, **k: G.macchia(S, *a, **k); t = lambda *a, **k: G.a_terra(S, st, *a, **k); t('sporco', 'umido', -7.4, -5.4, 10, 1.3); t('sporco', 'alone', -3.0, -1.4, 0, 1.2); t('sangue', 'trascinata_b', -6.3, -1.5, 88, .8); q(s, 'sangue', 'mano_mossa', 5.46, 1.45, 1.0, 10); q(o, 'sporco', 'colatura', 5.6, 2.3, 1.1, taglio=(1.33, 3.2)); q(n, 'sporco', 'colature', -3.6, 1.9, .9, taglio=(1.0, 2.38)); q(e, 'sporco', 'goccia_a', -3.4, 2.4, 1.2, taglio=(1.33, 3.2)); q(e, 'danni', 'crepa', -4.6, 1.9, .9, 2, taglio=(.1, 3.18)); q(s, 'danni', 'risalita', 3.2, .5, .9, taglio=(0, 1.29))


# ---------------------------------------------------------------- fuori
def fuori(S):
    """Cortile: asfalto bagnato, marciapiede, muro di cinta e il paese lontano nel buio. Luna da nord-ovest e un lampione davanti all'ingresso."""
    m = lambda f, mat, M=None: S('fuori', mat).metti(f, mat, M); x0, x1, z0, z1 = -34, 32, -50, 34; y = -.10; m(piano((0, y, 0), (1, 0, 0), (0, 0, -1), np.linspace(x0, x1, 12), np.linspace(-z1, -z0, 14)), 'asfalto')
    casa = [(-10.15, 11.15), (10.15, 11.15), (10.15, -30.15), (-13.15, -30.15), (-13.15, -19.45), (-10.15, -19.45)]; m(estrudi([(0, -.012), (-1.33, -.02), (-1.35, -.035), (-1.35, y)], [(a, 0, b) for a, b in casa], (0, 1, 0), chiuso=True), 'cemento')
    for a, b in (((-10.15, -16.0), (-10.15, -19.45)), ((-10.15, -19.45), (-13.15, -19.45))): a, b = V(a[0], 0, a[1]), V(b[0], 0, b[1]); L = float(np.linalg.norm(b - a)); m(piano(a, (b - a) / L, (0, 1, 0), [0, L], [-.05, 3.6]), 'intonaco')
    for a, b in (((-25, 25), (-25, -43)), ((-25, -43), (23, -43)), ((23, -43), (23, 25)), ((23, 25), (-25, 25))):
        a, b = V(a[0], 0, a[1]), V(b[0], 0, b[1]); L = float(np.linalg.norm(b - a)); u = (b - a) / L; m(piano(a, u, (0, 1, 0), np.linspace(0, L, 9), [y, 2.5]), 'blocchi'); m(estrudi([(.10, 2.5), (.10, 2.57), (-.2, 2.60)], [b, a], (0, 1, 0)), 'cemento')
    n, R, H, c = 24, 44., 18., V(-1.5, 0, -9.5); t = np.linspace(0, 2 * math.pi, n + 1); P = [[c[0] + R * math.sin(a), v, c[2] + R * math.cos(a)] for v in (-.5, H) for a in t]; F = [[i + 1, i, n + 1 + i, n + 2 + i] for i in range(n)]; u = [(i / n, v) for v in (0, H / 38) for i in range(n + 1)]; m(Forma(P, F, [np.array([u[k] for k in f]) for f in F], True), 'notte')
    # il fondale resta sotto i 37 gradi della luna: se no nella degenza non entrerebbe
    d = V(.62, -.60, .50); d /= np.linalg.norm(d); S.luce('luna', 'SUN', posa(-20, 20, -40, math.degrees(math.atan2(d[0], d[2])), alza=math.degrees(math.asin(-d[1]))), 1.2, (.55, .70, 1.0), lati=math.radians(.9), strato='L0', gruppo=0, stanza='fuori')
    S.luce('lampione', 'SPOT', posa(4.2, 5.2, 19.5, math.degrees(math.atan2(-3.6, -9.5)), alza=24), 900, (1.0, .62, .30), lati=(.12, math.radians(95), .6), strato='L0', gruppo=0, stanza='fuori')
