"""Quello che sta su muri e soffitti: lampade, corrimano, termosifoni, prese, rivelatori, tubi, cartelli."""
import math
import numpy as np
from forme import V, Forma, posa, piano, poligono, scatola, estrudi, tubo, tornio, unisci
from edificio import Q, T
from cartelli import POSTI as CARTELLI

GIU = posa(alza=90)                                                # da «davanti +z» a «davanti in giu'»


# ---------------------------------------------------------------- lampade: centro a filo del soffitto, y = 0
def cornice_lampada(lx, lz, k, sp=.003):
    """Bordo bianco a filo del controsoffitto, un filo piu' basso, col gradino verso la parte luminosa."""
    return estrudi([(k, .012), (k, -sp + .001), (k - .001, -sp), (.001, -sp), (0, 0)][::-1], [(-lx / 2, 0, lz / 2), (lx / 2, 0, lz / 2), (lx / 2, 0, -lz / 2), (-lx / 2, 0, -lz / 2)], (0, 1, 0), chiuso=True)


def quadro_giu(lx, lz, y, uv=(0, 0, 1, 1)): u0, v0, u1, v1 = uv; return Forma([(-lx / 2, y, -lz / 2), (lx / 2, y, -lz / 2), (lx / 2, y, lz / 2), (-lx / 2, y, lz / 2)], [[0, 1, 2, 3]], [np.array([[u0, v0], [u1, v0], [u1, v1], [u0, v1]])], True)


def pannello_led(corpo, luce, lx, lz, neon='neon'): corpo.metti(cornice_lampada(lx, lz, .017), 'bianco'); luce.metti(quadro_giu(lx - .034, lz - .034, .004), neon)


def plafoniera(corpo, luce, lx, lz, neon='neon', tubi='neon'):
    """Due tubi in una vasca riflettente con le lamelle in alluminio."""
    k = .012; corpo.metti(cornice_lampada(lx, lz, k), 'bianco'); a, b = lx / 2 - k, lz / 2 - k; y = .085; A, B = a - .015, b - .03
    R = 'neon_vasca' if neon == 'neon' else 'bianco'
    luce.metti(unisci(quadro_giu(2 * A, 2 * B, y), *[Forma(p, [[0, 1, 2, 3]], [np.array([[.1, .1], [.9, .1], [.9, .9], [.1, .9]])], True) for p in ([(-a, .004, -b), (a, .004, -b), (A, y, -B), (-A, y, -B)], [(a, .004, b), (-a, .004, b), (-A, y, B), (A, y, B)], [(-a, .004, b), (-a, .004, -b), (-A, y, -B), (-A, y, B)], [(a, .004, -b), (a, .004, b), (A, y, B), (A, y, -B)])]), R)
    for z in (-b * .52, b * .52):
        t = tubo([(-a + .035, .056, z), (a - .035, .056, z)], .013, 10, 0); t = Forma(t.P, t.F, [np.full((len(q), 2), .5) + np.arange(len(q))[:, None] * .01 for q in t.F], True); luce.metti(t, tubi)
        for g in (-1, 1): corpo.metti(scatola(.03, .045, .034, .004).spostata(g * (a - .02), .058, z), 'plastica'); corpo.metti(tubo([(g * (a - .06), .056, z), (g * (a - .034), .056, z)], .0136, 8, 0), 'alluminio')
    n = 11
    for i in range(n): x = -a + 2 * a * (i + 1) / (n + 1); corpo.metti(scatola(.0022, .034, 2 * b - .004, 0, 'a').spostata(x, .020, 0), 'alluminio')
    for z in (-b * .98, 0, b * .98): corpo.metti(scatola(2 * a, .036, .0022, 0, 'a').spostata(0, .0205, z), 'alluminio')


def tubo_stagno(corpo, luce, L, neon='neon'):
    """Armatura stagna appesa: base grigia, coppa opalina, ganci in acciaio, due tiranti."""
    via = [(L / 2, 0, 0), (-L / 2, 0, 0)]; corpo.metti(estrudi([(.047, .008), (.052, .012), (.052, .030), (.046, .052), (-.046, .052), (-.052, .030), (-.052, .012), (-.047, .008)], via, (0, 1, 0), tappi=True, giro=True), 'plastica')
    c = [(.044 * math.cos(t), .008 - .046 * math.sin(t)) for t in np.linspace(0, math.pi, 9)]; f = estrudi(c[::-1], [(L / 2 - .012, 0, 0), (-L / 2 + .012, 0, 0)], (0, 1, 0), tappi=True); luce.metti(Forma(f.P, f.F, [np.full((len(q), 2), .45) + np.arange(len(q))[:, None] * .02 for q in f.F], True), neon)
    for i in range(6): x = -L / 2 + .10 + i * (L - .2) / 5; [corpo.metti(scatola(.022, .032, .006, .001).spostata(x, .010, g * .054), 'acciaio') for g in (-1, 1)]


def lampada(S, l, posto, lungo, h, spenta=False):
    """Una lampada della mappa: corpo fermo, parte luminosa col suo strato, luce vera di Blender. posto: centro gia' allineato al controsoffitto."""
    x, z = posto; st = l['stanza']; tipo = l['tipo']; giro = 0 if lungo == 'x' else 90; M = posa(x, h, z, giro); neon = 'neon_spento' if spenta else 'neon'; k = (tipo, spenta); a, b = S.modello(('corpo', *k)), S.modello(('luce', *k)); lx, lz = 2 * Q - T, Q - T
    if tipo == 'pannello': a.n or pannello_led(a, b, lx, lz, neon); m, P = (1.12, .54), 34
    elif tipo == 'plafoniera': a.n or plafoniera(a, b, lx, .30, neon, neon); m, P = (1.12, .26), 26
    else: a.n or tubo_stagno(a, b, 1.27, neon); m, P = (1.2, .09), 20
    if tipo == 'tubo':
        M = posa(x, h - .42, z, giro)
        for g in (-.45, .45): S(st, 'cavo').metti(tubo([(g, .05, 0), (g, .42, 0)], .0022, 5, 0), 'cavo', M)
        S(st, 'cavo').metti(tubo([(.50, .05, 0), (.56, .16, .01), (.52, .42, 0)], .0045, 6, .05), 'cavo', M)
    n = l['id']; S.metti_modello(f'lampada_{n}', a, M, stanza=st)
    if spenta: S.metti_modello(f'vetro_{n}', b, M, stanza=st); return
    g = S.gruppo(l); S.metti_modello(f'vetro_{n}', b, M, stanza=st, strato='L1', gruppo=g, luce=n, acceso=1); S.luce(f'neon_{n}', 'AREA', M @ posa(0, -.016 if tipo != 'tubo' else -.050, 0) @ GIU, P, (.86, .97, 1.0), lati=m, strato='L1', gruppo=g, stanza=st, luce=n)
    if tipo == 'tubo': S.luce(f'neon_{n}_su', 'AREA', M @ posa(0, -.060, 0, alza=-90), P * .30, (.86, .97, 1.0), lati=(1.2, .34), strato='L1', gruppo=g, stanza=st, luce=n)          # la coppa opalina rischiara anche il soffitto


def bocchetta(S, st, x, z, h):
    """Diffusore dell'aria 60 x 60 a quattro vie."""
    m = S.modello('bocchetta'); L = Q - T
    if not m.n:
        m.metti(cornice_lampada(L, L, .022), 'bianco'); a = L / 2 - .022
        for i in range(4): r0, r1 = a - i * .058, a - i * .058 - .050; m.metti(estrudi([(0, .030), (r0 - r1, -.001), (r0 - r1, .0005), (.0015, .031)], [(-r0, 0, r0), (r0, 0, r0), (r0, 0, -r0), (-r0, 0, -r0)], (0, 1, 0), chiuso=True), 'bianco')
        m.metti(quadro_giu(2 * a, 2 * a, .034), 'cavo'); m.metti(quadro_giu(.09, .09, .001), 'bianco')
    S(st, 'bianco').unisci(m, posa(x, h, z))


def rivelatore(S, st, x, z, h): S(st, 'plastica').metti(tornio([(0, .044), (.020, .044), (.036, .040), (.043, .034), (.044, .028), (.038, .027), (.038, .021), (.052, .019), (.054, .012), (.054, 0)][::-1], 18), 'plastica', posa(x, h, z, alza=180))


# ---------------------------------------------------------------- sui muri
CORRIMANO = [(0, -.070), (.030, -.070), (.050, -.064), (.058, -.048), (.056, -.022), (.050, -.004), (.052, .010), (.068, .024), (.078, .040), (.077, .056), (.066, .068), (.048, .071), (.034, .064), (.026, .050), (0, .046)]
PARACOLPI = [(0, -.10), (.012, -.10), (.018, -.095), (.020, -.085), (.020, -.03), (.0185, -.025), (.0185, .025), (.020, .03), (.020, .085), (.018, .095), (.012, .10), (0, .10)]


def lungo_muro(S, l, prof, tratti, y, mat, minimo=.5, sp=0., testa=.045):
    """Profilato lungo il muro, con le testate che rientrano."""
    for a, b in tratti:
        if b - a < minimo: continue
        p = np.array(prof); k = lambda f: [(q[0] * f, q[1] * (1 - (1 - f) * .25)) for q in p]; m = S(l.stanza['id'], mat); corpo = estrudi(p, [l.punto(b - testa, y, sp), l.punto(a + testa, y, sp)], (0, 1, 0), du=a); m.metti(corpo, mat)
        for c, g in ((b, 1), (a, -1)):                              # testata: il profilo si schiaccia sul muro seguendo un quarto di cerchio
            anelli = [(testa * math.sin(t), math.cos(t)) for t in (0, math.pi / 6, math.pi / 3, math.pi / 2.12)]; P = []
            for d, f in anelli: P += [l.punto(c - g * testa + g * d, y + q[1], sp + q[0]) for q in k(f)]
            n = len(p); F = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(anelli) - 1) for j in range(n - 1)]; F = [f[::-1] for f in F] if g > 0 else F; P = np.array(P); F.append([len(P) - n + j for j in range(n)] if g < 0 else [len(P) - n + j for j in range(n)][::-1]); m.metti(Forma(P, F, [np.stack([P[f] @ l.t, P[f][:, 1]], 1) for f in F]), mat)


def termosifone(m, elementi, H=.60):
    """Radiatore tubolare a due colonne. Centro in basso, dietro a z = 0."""
    p = .046; L = elementi * p
    for i in range(elementi):
        x = -L / 2 + (i + .5) * p
        for z in (.045, .100): m.metti(tubo([(x, .04, z), (x, H - .04, z)], .0125, 7, 0), 'bianco')
        for y in (.035, H - .035): m.metti(scatola(p - .004, .046, .088, .012).spostata(x, y, .0725), 'bianco')
    for x in (-L * .3, L * .3): m.metti(scatola(.02, .05, .03, .002).spostata(x, H * .8, .015), 'bianco')
    m.metti(tubo([(L / 2 - .01, .035, .0725), (L / 2 + .06, .035, .0725), (L / 2 + .06, .035, 0)], .009, 8, .02), 'bianco'); m.metti(tubo([(-L / 2 + .01, H - .035, .0725), (-L / 2 - .07, H - .035, .0725), (-L / 2 - .07, H - .035, 0)], .009, 8, .02), 'bianco'); m.metti(tornio([(.013, 0), (.017, .004), (.017, .034), (.014, .040), (0, .040)], 12).spostata(-L / 2 - .045, H - .024, .0725), 'plastica'); m.metti(tornio([(.02, 0), (.02, .004), (.012, .006)], 10, 'z').spostata(L / 2 + .06, .035), 'bianco')


def placca(m, moduli, tipo):
    """Placca da muro (12 x 8 cm) coi suoi frutti."""
    m.metti(scatola(.120, .080, .009, .003, 'r').spostata(0, 0, .0045), 'plastica')
    for i in range(moduli):
        x = (i - (moduli - 1) / 2) * .0235; m.metti(scatola(.022, .044, .0035, .0008, 'r').spostata(x, 0, .0105), 'plastica')
        if tipo == 'presa': [m.metti(poligono([(x + math.cos(t) * .0022, y + math.sin(t) * .0022, .0124) for t in np.arange(6) * math.pi / 3]), 'cavo') for y in (-.0095, 0, .0095)]
        else: m.metti(scatola(.019, .040, .003, .001, 'r').mossa(posa(x, 0, .0128, alza=(-4 if i % 2 else 4))), 'plastica')


def canalina(S, l, c, y0, y1, scatoletta=True):
    """Canalina che scende dal soffitto a una scatola."""
    m = S(l.stanza['id'], 'plastica'); m.metti(scatola(.030, y1 - y0, .018, .002, 'rab'), 'plastica', l.posa(c, (y0 + y1) / 2, .009))
    if scatoletta: m.metti(scatola(.10, .10, .045, .004, 'r'), 'plastica', l.posa(c, y0 - .05, .0225))


def cartello(S, l, nome, c, y, sp=.003, piega=0., muro=0., scala=1.):
    """Cartello dell'atlante su un muro. sp = 0: foglio di carta (decalcomania); altrimenti una lastra col suo spessore."""
    x0, y0, x1, y1, w, h = CARTELLI[nome]; w, h = w * scala, h * scala; uv = (x0 / 2048, 1 - y1 / 2048, x1 / 2048, 1 - y0 / 2048); st = l.stanza['id']
    if not sp: S.decalco(l, 'cartelli').metti(piano((-w / 2, -h / 2, 0), (1, 0, 0), (0, 1, 0), [0, w], [0, h]).ritaglio(*uv), 'cartelli', l.posa(c, y, muro + .0024, piega)); return
    lastra(S(st, 'cartelli'), w, h, sp, uv, l.posa(c, y, muro, piega))


def lastra(m, w, h, sp, uv, M):
    """Lastra stampata: davanti l'immagine, i bordi prendono il colore dell'orlo."""
    r = min(.0012, sp / 3); f = scatola(w, h, sp, r, 'r').spostata(0, 0, sp / 2); a, b, c, d = uv; e = .006; U = [np.stack([np.clip(a + (c - a) * (f.P[q][:, 0] / w + .5), a + e * (c - a), c - e * (c - a)), np.clip(b + (d - b) * (f.P[q][:, 1] / h + .5), b + e * (d - b), d - e * (d - b))], 1) for q in f.F]; m.metti(Forma(f.P, f.F, U, True), 'cartelli', M)


def insegna_appesa(S, st, x, z, y, giro, davanti, dietro):
    """Insegna su due tiranti, stampata sui due lati."""
    x0, y0, x1, y1, w, h = CARTELLI[davanti]; m = S(st, 'cartelli'); M = posa(x, y, z, giro); H = S.casa.stanze[st]['h']
    for n, g in ((davanti, 0), (dietro, 180)): a, b, c, d, w, h = CARTELLI[n]; lastra(m, w, h, .012, (a / 2048, 1 - d / 2048, c / 2048, 1 - b / 2048), M @ posa(giro=g))
    S(st, 'alluminio').metti(unisci(scatola(w + .012, .014, .030, .002).spostata(0, h / 2 + .006), scatola(w + .012, .014, .030, .002).spostata(0, -h / 2 - .006), *[tubo([(k, h / 2, 0), (k, H - y, 0)], .004, 6, 0) for k in (-w * .4, w * .4)]), 'alluminio', M)


def uscita(S, M, st, freccia=1):
    """Cartello di uscita acceso (sempre: ha la sua batteria). freccia -1: girato dall'altra parte."""
    w, h = .42, .21; S(st, 'plastica').metti(scatola(w + .022, h + .022, .05, .006, 'r').spostata(0, 0, .025), 'plastica', M); f = piano((-w / 2, -h / 2, .0506), (1, 0, 0), (0, 1, 0), [0, w], [0, h]).ritaglio(0, 0, 1, 1, specchio=freccia < 0); S.acceso(st, 'uscita').metti(f, 'uscita', M)


def emergenza(S, M, st, forza=11.):
    """Plafoniera di emergenza a muro, con la sua luce fioca."""
    w, h = .30, .115; S(st, 'plastica').metti(scatola(w + .02, h + .02, .022, .004, 'r').spostata(0, 0, .011), 'plastica', M); f = scatola(w, h, .030, .010, 'r').spostata(0, 0, .036); S.acceso(st, 'neon_emergenza').metti(f.ritaglio(.1, .1, .9, .9), 'neon_emergenza', M); S.luce(S.nome('emergenza_' + st), 'AREA', M @ posa(0, 0, .055, alza=34), forza, (.93, 1.0, .90), lati=(.28, .10), strato='L0', gruppo=0, stanza=st)


def valvola(S, st, M, r, mat='tubo_rosso'):
    """Valvola a volantino su un tubo (asse x)."""
    S(st, mat).metti(unisci(tornio([(r, -.09), (r * 1.7, -.085), (r * 1.7, -.065), (r * 1.25, -.055), (r * 1.45, 0), (r * 1.25, .055), (r * 1.7, .065), (r * 1.7, .085), (r, .09)], 14, 'x'), tornio([(r * .55, 0), (r * .55, r * 2.6), (r * .3, r * 2.7), (0, r * 2.7)], 10)), mat, M); R = r * 2.1; t = np.linspace(0, 2 * math.pi, 15)
    S(st, 'rosso').metti(unisci(tubo([(R * math.cos(a), r * 3.1, R * math.sin(a)) for a in t], .008, 7, 0), *[tubo([(R * math.cos(a), r * 3.1, R * math.sin(a)), (0, r * 2.9, 0)], .006, 6, 0) for a in (0, 2.09, 4.19)]), 'rosso', M)


def tubazione(S, st, punti, r, mat, n=12, staffe=1.6, curva=None):
    """Tubo lungo i muri con le fascette."""
    S(st, mat).metti(tubo(punti, r, n, curva or r * 2.2, 5), mat); p = [V(*q) for q in punti]
    for a, b in zip(p, p[1:]):
        L = np.linalg.norm(b - a); u = (b - a) / L
        for t in np.arange(staffe * .4, L - .2, staffe): c = a + u * t; e = tubo([c - u * .012, c + u * .012], r * 1.10, n, 0, tappi=True); S(st, 'grigio').metti(e, 'grigio')
