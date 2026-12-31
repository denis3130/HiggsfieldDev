"""Gruppo elettrogeno diesel del locale tecnico (oggetto del gioco: si riaccende con la leva)."""
import math
import numpy as np
from forme import *
from componenti import *
from registro import arredo
from etichette import Foglio, triangolo, fulmine
from pittura import rgb, salto, misto


def lungo_x(L, x, y, z): return muovi(gira(L, 90, 'y'), x, y, z)


def fascetta(x, y, z, r, asse='x', mat='acciaio'):
    a = tornio([(r, -.005), (r + .0025, -.005), (r + .0025, .005), (r, .005)], 14, mat=mat, asse=asse, zona='fascetta', liscio=20); return muovi(a, x, y, z) + scatola(.010, .012, .008, (x, y - r - .006, z - .004), .001, mat, zona='fascetta')


def strumento(x, y, z, r, zona):
    """Quadrantino tondo col bordo cromato, sul fronte."""
    return davanti(tornio([(r, 0), (r, .008), (r * .94, .011), (r * .86, .010), (r * .84, .005)], 20, mat='cromo', zona='ghiera', liscio=50) + tornio([(r * .85, .0052), (0, .0052)], 20, mat='quadrante', zona=zona, peso=3), x, y, z)


@arredo('generatore', lato=2048, suono='metallo', ao_max=.22, qualita=88, solidi=[[-.92, -.38, 0, .92, .38, .30], [-.90, -.33, .30, .90, .33, 1.28]], punti=dict(perno_leva=(.735, -.372, .985), scarico=(-.30, .16, 1.62), luce_spia=(.60, -.40, 1.17)),
        note="Il davanti (quadro e leva) sta sul lato lungo. Pezzo «leva»: gira attorno all'asse x per punti.perno_leva; adesso e' giu' (spento), acceso = in su, passando dal davanti (rotation.x da 0 a -2,27). punti.scarico: fumo; punti.luce_spia: spia rossa.")
def generatore():
    L = []
    # telaio con serbatoio, tasche per il muletto e antivibranti
    for s in (-1, 1): L += estruso([(-.92, 0), (.92, 0), (.92, .10), (.90, .12), (-.90, .12), (-.92, .10)], .05, (0, s * .34 + .025, .03), .003, mat='giallo', verso='f', senza='', zona='longherone', peso=.9) + scatola(1.84, .075, .012, (0, s * .345, .148), .002, 'giallo', .7, zona='longherone')
    for x in (-.89, .89): L += scatola(.05, .66, .12, (x, 0, .03), .004, 'giallo', .6, senza='fr', zona='testata')
    L += scatola(1.50, .60, .125, (0, 0, .035), .012, 'grigio_scuro', .5, senza='b', zona='serbatoio') + cilindro(.035, .035, (-.60, -.24, .158), 14, .003, mat='nero') + cilindro(.045, .014, (-.60, -.24, .192), 14, .003, mat='rosso', zona='tappo_gasolio')
    for x, py in ((-.80, .25), (-.50, .25), (-.05, .25), (.32, .19)):
        for y in (-py, py): L += cilindro(.034, .045, (x, y, .158), 12, .004, mat='gomma') + scatola(.12, .09, .012, (x, y, .203), .002, 'giallo', .7) + bulloni([(x, y, .215)], .011, .010, 'z')
    for x in (-.70, .70):
        for s in (-1, 1): L += scatola(.07, .012, .07, (x, s * .372, .055), .010, 'giallo', 1) + davanti(cilindro(.020, .016, n=12, s=.002, senza='b', mat='buio'), x, s * .372 - (.006 if s < 0 else -.022), .09)
    for x in (-.50, -.05):
        for s in (-1, 1): L += scatola(.075, .11, .018, (x, s * .215, .300), .003, 'motore', .8) + scatola(.018, .10, .075, (x, s * .215, .226), .003, 'motore', .8) + cilindro(.014, .085, (x, s * .25, .215), 10, .002, mat='acciaio')
    # radiatore, ventola e griglia
    rx = -.80; L += scatola(.10, .62, .70, (rx, 0, .235), .006, 'nero', .7, zona='radiatore', zone=dict(s='alette', d='alette')) + scatola(.13, .56, .07, (rx, 0, .925), .012, 'nero', .8, zona='vaschetta') + cilindro(.026, .022, (rx, -.17, .993), 12, .003, mat='acciaio')
    L += lungo_x(tornio([(.285, 0), (.27, .09)], 28, mat='nero', zona='convogliatore'), rx + .05, 0, .57); vent = []
    for k in range(7): vent += gira(muovi(gira(scatola(.075, .012, .19, (0, 0, .05), .002, 'giallo', .6, zona='pala'), 32, 'z'), 0, 0, 0), k * 360 / 7, 'y')
    L += muovi(gira(vent, 90, 'z'), rx + .095, 0, .57) + lungo_x(cilindro(.055, .05, n=14, mat='grigio_scuro'), rx + .07, 0, .57)
    for r in (.10, .16, .22, .275): L += tubo(np.c_[np.full(20, rx + .145), r * np.cos(np.arange(20) * math.pi / 10), .57 + r * np.sin(np.arange(20) * math.pi / 10)], .0028, 4, mat='acciaio', chiuso=True, zona='griglia')
    for k in range(4): a = math.radians(45 + 90 * k); L += tondo((rx + .147, .07 * math.cos(a), .57 + .07 * math.sin(a)), (rx + .12, .29 * math.cos(a), .57 + .29 * math.sin(a)), .003, 4, mat='acciaio', zona='griglia', tappi=False)
    # motore: coppa, basamento, testata, coperchio valvole
    L += scatola(.62, .24, .10, (-.27, 0, .235), .02, 'nero', .7, zona='coppa') + scatola(.66, .33, .30, (-.27, 0, .33), .014, 'motore', 1.05, senza='b', zona='basamento') + scatola(.64, .25, .125, (-.27, .01, .632), .008, 'motore', 1.05, senza='b', zona='testata') + scatola(.60, .16, .075, (-.27, .02, .757), .022, 'coperchio', 1.1, senza='b', zona='coperchio')
    for k in range(4): L += cilindro(.013, .014, (-.50 + k * .153, .02, .828), 10, .002, mat='acciaio') + scatola(.022, .012, .22, (-.50 + k * .153, -.171, .36), .004, 'motore', .8, senza='r', zona='nervatura')
    L += bulloni([(-.55 + k * .07, -.118, .757) for k in range(9)], .009, .010, 'z') + bulloni([(-.56 + k * .083, -.166, .345) for k in range(8)], .009, .008) + scatola(.66, .014, .035, (-.27, -.17, .318), .003, 'motore', .8, senza='r')
    # cinghie e pulegge davanti al motore
    for y, z, r in ((0, .43, .085), (-.115, .60, .045), (.06, .66, .055)): L += lungo_x(tornio([(0, 0), (r * .5, 0), (r, .004), (r * .88, .013), (r, .022), (r * .6, .026), (0, .026)], 18, mat='acciaio', zona='puleggia', liscio=30), -.648, y, z)
    c = [(0, .43, .080), (-.115, .60, .041), (.06, .66, .051)]; q = []
    from scipy.spatial import ConvexHull
    nube = np.concatenate([np.stack([y + r * np.cos(np.linspace(0, 6.283, 25)), z + r * np.sin(np.linspace(0, 6.283, 25))], 1) for y, z, r in c]); q = nube[ConvexHull(nube).vertices]; q = q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > .004]]; L += tubo(np.c_[np.full(len(q), -.635), q], .0065, 5, mat='gomma', chiuso=True, zona='cinghia')
    # manicotti del radiatore
    L += tubo(raccorda([(-.77, -.14, .95), (-.66, -.14, .99), (-.57, -.06, .80), (-.52, -.04, .76)], .06, 4), .023, 10, mat='gomma', zona='manicotto') + tubo(raccorda([(-.76, .16, .30), (-.60, .19, .30), (-.52, .17, .42)], .05, 4), .023, 10, mat='gomma', zona='manicotto') + fascetta(-.735, -.14, .962, .0235)
    # aspirazione: filtro dell'aria grosso, collettore, tubazione
    L += muovi(tornio([(0, 0), (.080, 0), (.088, .006), (.088, .030), (.082, .036), (.082, .235), (.088, .241), (.088, .262), (.070, .275), (0, .275)], 20, mat='filtro', zona='filtro', liscio=30, asse='x'), -.42, -.215, .92) + tubo(raccorda([(-.145, -.215, .92), (-.08, -.215, .92), (-.05, -.16, .80), (-.05, -.135, .70)], .06, 4), .032, 10, mat='gomma', zona='manicotto') + fascetta(-.12, -.215, .92, .034) + scatola(.52, .05, .055, (-.27, -.145, .665), .012, 'grigio_scuro', .9, zona='collettore')
    for x in (-.40, -.16): L += scatola(.05, .02, .16, (x, -.19, .76), .003, 'nero', .8)
    # filtri olio e gasolio, pompa, tubicini
    for k, (x, m) in enumerate(((-.42, 'bianco'), (-.30, 'arancio'))): L += scatola(.075, .06, .035, (x, -.195, .56), .008, 'motore', .9) + tornio([(0, 0), (.030, 0), (.038, .008), (.038, .115), (.034, .120)], 16, (x, -.205, .440), m, zona=f'cartuccia{k}', peso=1.4)
    L += morbida(.20, .10, .13, .02, (-.10, -.205, .42), 2, 1, mat='grigio_scuro', zona='pompa', peso=.9) + bulloni([(-.17, -.257, .52), (-.03, -.257, .52), (-.17, -.257, .45), (-.03, -.257, .45)], .008, .007)
    for k in range(4): L += tubo(raccorda([(-.155 + k * .036, -.205, .55), (-.155 + k * .036, -.215, .615), (-.48 + k * .153, -.150, .63), (-.48 + k * .153, -.115, .70)], .02, 2), .0038, 5, mat='acciaio', zona='tubicino', taglio=.5)
    L += tubo(raccorda([(-.42, -.24, .575), (-.42, -.275, .60), (-.58, -.29, .50), (-.60, -.27, .20)], .04, 3), .006, 6, mat='gomma', zona='tubicino') + tubo(raccorda([(-.30, -.24, .575), (-.30, -.27, .59), (-.20, -.27, .57), (-.20, -.235, .52)], .02, 2), .006, 6, mat='gomma', zona='tubicino')
    # scarico: collettore dietro, turbina, tubo e marmitta
    L += scatola(.54, .055, .07, (-.27, .165, .655), .016, 'ruggine', .9, zona='collettore_scarico') + lungo_x(tornio([(0, 0), (.045, 0), (.075, .02), (.078, .045), (.06, .06), (.03, .066)], 18, mat='ghisa', zona='turbina'), -.10, .235, .80) + tubo(raccorda([(-.15, .19, .70), (-.15, .235, .74), (-.08, .235, .80)], .03, 3), .032, 10, mat='ruggine', zona='tubo_scarico')
    L += tubo(raccorda([(-.02, .235, .80), (.03, .235, .82), (.03, .20, 1.08), (-.06, .16, 1.13)], .05, 4), .030, 12, mat='ruggine', zona='tubo_scarico') + muovi(tornio([(0, 0), (.035, 0), (.10, .035), (.104, .045), (.104, .43), (.10, .44), (.035, .475), (0, .475)], 24, mat='ruggine', zona='marmitta', asse='x', liscio=30, peso=1.1), -.545, .16, 1.13)
    L += tubo([(-.30, .16, 1.22), (-.30, .16, 1.58)], .034, 12, mat='ruggine', zona='tubo_scarico', tappi=False) + muovi(gira(cilindro(.042, .004, (0, -.036, 0), 14, .001, mat='ruggine', zona='fungo'), -38, 'x'), -.30, .198, 1.585) + scatola(.018, .008, .05, (-.30, .199, 1.545), .002, 'ruggine')
    for x in (-.44, -.16): L += muovi(tornio([(.106, -.012), (.110, -.012), (.110, .012), (.106, .012)], 20, mat='giallo', asse='x', zona='collare', liscio=20), x, .16, 1.13) + scatola(.030, .03, .26, (x, .16, .775), .004, 'giallo', .8)
    # alternatore
    L += lungo_x(tornio([(.17, 0), (.20, .01), (.20, .07), (.232, .08), (.238, .09), (.238, .43), (.232, .44), (.215, .445), (.215, .52), (.19, .55), (0, .555)], 32, mat='alternatore', zona='alternatore', liscio=30), .06, 0, .475)
    for k in range(12): a = 2 * math.pi * k / 12; L += muovi(gira(scatola(.32, .010, .014, (0, 0, .234), .002, 'alternatore', .5, senza='b', zona='costola'), math.degrees(a), 'x'), .32, 0, .475)
    for s in (-1, 1): L += scatola(.30, .06, .05, (.32, s * .17, .215), .006, 'alternatore', .8)
    L += lungo_x(tornio([(.150, .556), (.156, .556), (.156, .564), (.15, .564)], 24, mat='nero', liscio=20), .06, 0, .475)
    # quadro su montanti, con strumenti, spie, chiave, fungo d'emergenza
    for y in (-.24, .10): L += scatola(.035, .035, .60, (.62, y, .16), .003, 'giallo', .7) + scatola(.035, .035, .62, (.40, y, .16), .003, 'giallo', .7)
    q0 = -.36; L += scatola(.50, .34, .50, (.51, -.19, .745), .006, 'quadro', 1., pesi=dict(f=1.9, r=.5, b=.3), zona='quadro', zone=dict(f='fronte')) + scatola(.52, .37, .008, (.51, -.195, 1.245), .002, 'quadro', .6, zona='tettuccio')
    for k, (x, r) in enumerate(((.335, .036), (.425, .036), (.515, .036))): L += strumento(x, q0, 1.165, r, f'strumento{k}')
    L += scatola(.13, .008, .055, (.365, q0 - .002, 1.035), .003, 'nero', 1.6, senza='r', zona='cornice') + lastra(.108, .036, (.365, q0 - .0066, 1.063), 'display', 3., 'display')
    for k, m in enumerate(('spia_rossa', 'spia_gialla', 'spia_verde')): L += davanti(tornio([(.011, 0), (.011, .006), (.0085, .010), (0, .012)], 12, mat=m, zona=m, peso=2.2, liscio=60), .462 + k * .034, q0, 1.075)
    L += davanti(cilindro(.017, .010, n=16, s=.002, senza='b', mat='cromo') + scatola(.006, .022, .020, (0, 0, .010), .001, 'cromo'), .335, q0, .955) + davanti(cilindro(.026, .004, n=18, senza='b', mat='giallo_vivo', zona='collarino', peso=1.8) + cilindro(.010, .016, (0, 0, .004), 10, mat='rosso') + tornio([(.0165, .018), (.021, .021), (.021, .029), (.016, .034), (0, .036)], 18, mat='rosso', zona='fungo_rosso', liscio=60), .445, q0, .955)
    L += serratura(.30, q0, .78, .010) + serratura(.30, q0, 1.215, .010)
    # interruttore generale con la leva
    lx, ly, lz = .690, q0 - .012, .985; L += scatola(.105, .030, .235, (lx, q0 - .009, .875), .006, 'nero', 1.6, senza='r', zona='scatola_leva') + estruso(rettangolo(.022, .165, .008, 3), .003, (lx, q0 - .024, .990), .0008, mat='giallo_vivo', verso='f', senza='b', zona='guida', peso=1.8) + lastra(.012, .150, (lx, q0 - .0275, .990), 'buio', 1.2, 'fessura')
    lv = []; a = math.radians(-52); d = np.array([0, -math.cos(a), math.sin(a)]); o = np.array([lx, ly + .012, lz]); b = o + d * .165; lv += tubo([o + d * .012, b], .0075, 10, mat='cromo', zona='asta', parte='leva', peso=1.4) + con(trasforma(tornio([(.008, -.02), (.014, -.018), (.0175, 0), (.0175, .055), (.013, .074), (0, .080)], 14, mat='rosso', zona='pomello', liscio=60, peso=1.8), np.r_[np.c_[np.array([1, 0, 0]), np.cross(d, [1, 0, 0]), d, b - d * .02], [[0, 0, 0, 1]]]), parte='leva') + con(muovi(gira(cilindro(.017, .040, (0, 0, -.020), 14, .002, mat='acciaio', zona='perno'), 90, 'y'), lx, ly + .010, lz), parte='leva'); L += lv
    # cavi grossi dal quadro, batteria
    for k in range(3): L += cavo([(.40 + k * .05, -.10, .75), (.40 + k * .05, -.10, .70), (.37 + k * .05, -.02, .70), (.30 + k * .03, .0, .69)], .012, raggio=.03, mat='gomma')
    L += scatola(.27, .175, .185, (.70, -.13, .172), .008, 'nero', 1., zona='batteria') + scatola(.285, .19, .02, (.70, -.13, .20), .003, 'giallo', .7)
    for x, m in ((.62, 'rosso'), (.78, 'nero')): L += cilindro(.011, .016, (x, -.13, .357), 10, .002, mat='acciaio') + cilindro(.017, .013, (x, -.13, .372), 10, .003, mat=m)
    L += cavo([(.62, -.13, .385), (.60, -.14, .41), (.30, -.27, .36), (.02, -.26, .40), (-.02, -.22, .47)], .0085, 'cavo_rosso', raggio=.06) + cavo([(.78, -.13, .385), (.80, -.10, .40), (.84, .10, .32), (.84, .16, .165)], .0085, 'gomma', raggio=.05)

    def dipingi(t):
        g = rgb(196, 146, 34); t.vernice(t.dove('giallo'), g, .46, .7, ruggine=.8, macchie=.08, largo=.006); t.vernice(t.dove('quadro'), rgb(168, 172, 170), .44, .5, ruggine=.4); t.vernice(t.dove('grigio_scuro'), rgb(62, 66, 70), .5, .5, ruggine=.5); t.vernice(t.dove('nero'), rgb(27, 28, 30), .5, .45, sotto=(100, 98, 95), ruggine=.4); t.vernice(t.dove('motore'), rgb(52, 84, 78), .52, .45, sotto=(98, 92, 84), ruggine=.6, macchie=.10); t.vernice(t.dove('coperchio'), rgb(36, 60, 56), .42, .4); t.vernice(t.dove('alternatore'), rgb(74, 80, 84), .5, .4, ruggine=.35); t.vernice(t.dove('filtro'), rgb(34, 35, 36), .42, .4); t.vernice(t.dove('bianco'), rgb(214, 214, 208), .38, .2); t.vernice(t.dove('arancio'), rgb(206, 92, 24), .38, .2); t.vernice(t.dove(('rosso', 'cavo_rosso')), rgb(178, 28, 24), .38, .1); t.vernice(t.dove('giallo_vivo'), rgb(240, 190, 20), .42, .1)
        t.gomma(t.dove('gomma'), (30, 30, 31)); t.metallo(t.dove('acciaio'), (158, 156, 150), .42); t.metallo(t.dove('cromo'), (206, 206, 204), .2); i = t.dove('buio'); t.C[i] = rgb(8, 8, 9); t.R[i] = .9; t.metallo(t.dove('ghisa'), (96, 90, 84), .6)
        i = t.dove('ruggine'); t.da_foto(i, 'Rust003', .7, lum=.72, met=.25, ruv=.86); a = t.rum(i, 5, 4, 2); t.velo(i, salto(a, .45, .75) * .65, rgb(74, 68, 64), .7, .6)
        # alette del radiatore: lamelle fitte e tubi
        i = t.dove(zona='alette'); u, v = t.U[i][:, 0], t.U[i][:, 1]; f = np.abs((v / .0042) % 1 - .5); p = np.abs((u / .022) % 1 - .5); d = t.rett(i, 0, 0, .56, .64); m = salto(d, 0, .003); t.velo(i, m, misto(np.tile(rgb(12, 12, 13), (len(i), 1)), np.tile(rgb(74, 74, 72), (len(i), 1)), salto(f, .12, .34)), .6, .3); t.velo(i, m * (p < .12), rgb(34, 34, 34), .5); t.H[i] -= m * .006; q = salto(t.rum(i, 9, 4, 6), .5, .72) * m; t.velo(i, q * .5, rgb(92, 84, 72), .95)
        i = t.dove(zona='alternatore'); x = t.P[i][:, 0]; m = (x > .535) & (np.abs(t.N[i][:, 0]) < .5); q = m * (np.sin(np.arctan2(t.P[i][:, 2] - .475, t.P[i][:, 1]) * 26) > .1); t.C[i] *= np.where(q, .14, 1)[:, None]; t.oc[i] *= np.where(q, .3, 1); e = t.N[i][:, 0] > .8; r = np.hypot(t.P[i][:, 1], t.P[i][:, 2] - .475); q = e & (r > .06) & (r < .165) & (np.abs((r / .022) % 1 - .5) < .27) & (np.abs(np.sin(np.arctan2(t.P[i][:, 2] - .475, t.P[i][:, 1]) * 3)) > .12); t.C[i] *= np.where(q, .12, 1)[:, None]; t.oc[i] *= np.where(q, .3, 1); t.H[i] -= q * .002
        i = t.dove(zona='coperchio'); q = (np.abs((t.U[i][:, 1] / .018) % 1 - .5) < .22) & (t.N[i][:, 2] > .8); t.H[i] += q * .0016; i = t.dove(zona='filtro'); q = np.abs((t.P[i][:, 0] / .012) % 1 - .5); t.H[i] += q * .0012 * (np.hypot(t.P[i][:, 1] + .215, t.P[i][:, 2] - .92) < .085)
        # strumenti
        for k, (n, u, vmax, val) in enumerate((('VOLT', 'V', 500, .0), ('AMPERE', 'A', 150, .0), ('GASOLIO', '', 0, .30))):
            i = t.dove(zona=f'strumento{k}'); F = Foglio(400, 400, (236, 234, 224)); c = 200
            for j in range(11 if vmax else 9): a = math.radians(215 - j * (250 / (10 if vmax else 8))); r0, r1 = 168, 140 if j % 2 == 0 else 152; F.d.line((c + r0 * math.cos(a), c - r0 * math.sin(a), c + r1 * math.cos(a), c - r1 * math.sin(a)), fill=(20, 20, 20), width=7); (F.t(c + 116 * math.cos(a), c - 116 * math.sin(a), str(int(vmax * j / 10)) if vmax else {0: 'E', 8: 'F'}.get(j, ''), 'Inter-Bold', 30, (20, 20, 20)) if j % 2 == 0 else None)
            F.t(c, 276, n, 'Inter-Bold', 32, (20, 20, 20)); a = math.radians(215 - 250 * val); F.d.line((c - 30 * math.cos(a), c + 30 * math.sin(a), c + 146 * math.cos(a), c - 146 * math.sin(a)), fill=(196, 30, 24), width=9); F.d.ellipse((c - 20, c - 20, c + 20, c + 20), fill=(24, 24, 24)); t.C[i] = rgb(236, 234, 224); t.stampa(i, F.im); t.R[i] = .16; y = salto(t.rum(i, 30, 3, k), .4, .8); t.velo(i, y * .22, rgb(150, 130, 84))
        i = t.dove(zona='display'); F = Foglio(540, 180, (18, 24, 18)); F.t(270, 92, '04417,6', 'DSEG', 124, (206, 220, 180)); t.stampa(i, F.im, ruv=.15)
        for n, c, k in (('spia_rossa', (255, 46, 30), 1.), ('spia_gialla', (150, 110, 20), 0), ('spia_verde', (24, 96, 44), 0)): i = t.dove(zona=n); t.C[i] = rgb(c); t.R[i] = .14; t.luce(i, rgb(c), k)
        # scritte
        i = t.dove(zona='fronte'); F = Foglio(1500, 1500); X = lambda x: (x - .26) / .50 * 1500; Y = lambda z: (1.245 - z) / .50 * 1500; T = lambda x, z, s, p=34, c=(24, 26, 28), f='Inter-SemiBold', **k: F.t(X(x), Y(z), s, f, p, c, **k)
        for x, s in ((.335, 'TENSIONE'), (.425, 'CORRENTE'), (.515, 'LIVELLO')): T(x, 1.114, s, 30)
        T(.365, 1.020, 'ORE DI MOTO', 26); T(.462, 1.054, 'GUASTO', 22); T(.497, 1.096, 'RISERVA', 22); T(.530, 1.054, 'RETE', 22); T(.335, .918, 'AVVIAMENTO', 28); T(.445, .908, 'EMERGENZA', 28, (176, 24, 20))
        F.r(X(.615), Y(1.225), X(.752), Y(1.118), (250, 200, 10), (20, 20, 20), 6); F.incolla(triangolo(230, fulmine()), X(.622), Y(1.214)); T(.717, 1.188, 'PERICOLO', 34, (20, 20, 20), 'Inter-Black', largo=200); T(.717, 1.160, '400 volt', 32, (20, 20, 20))
        F.r(X(.30), Y(.880), X(.60), Y(.765), (24, 60, 104), None, 0, 14); F.t(X(.45), Y(.845), 'VALSERA', 'Montserrat', 108, (255, 255, 255), peso=900); F.t(X(.45), Y(.800), 'GRUPPO ELETTROGENO  60 kVA', 'Inter-Bold', 44, (240, 190, 30)); t.stampa(i, F.im, 0, 0, .50, .50, usura=.35)
        i = t.dove(zona='scatola_leva'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(630, 1410); F.t(315, 90, 'ACCESO', 'Inter-Bold', 84, (70, 210, 100)); F.t(315, 1310, 'SPENTO', 'Inter-Bold', 84, (236, 60, 46)); t.stampa(f, F.im, 0, 0, .105, .235, usura=.2)
        i = t.dove(zona='longherone'); f = i[(t.N[i][:, 1] < -.7) & (t.P[i][:, 1] < 0)]; F = Foglio(3600, 240); F.t(1800, 120, 'ATTENZIONE: ORGANI IN MOVIMENTO  -  AVVIAMENTO AUTOMATICO', 'Inter-Black', 92, (22, 22, 22)); u = t.U[f]
        if len(f): t.stampa(f, F.im, 0, .06, 1.44, .096, usura=.5)
        i = t.dove(zona='serbatoio'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(700, 220); F.t(350, 110, 'GASOLIO', 'Stencil', 150, (232, 226, 206)); t.stampa(f, F.im, -.45, 0, .26, .08, usura=.6)
        i = t.dove(zona='batteria'); f = i[t.N[i][:, 1] < -.7]; F = Foglio(700, 440); F.r(60, 90, 640, 350, (190, 30, 26)); F.t(350, 180, 'AVVIO', 'Montserrat', 120, (255, 255, 255), peso=900); F.t(350, 290, '12V  100Ah', 'Inter-Bold', 64, (255, 255, 255)); t.stampa(f, F.im, 0, 0, .25, .157, usura=.4)
        for k, s in ((0, 'OLIO'), (1, 'GASOLIO')): i = t.dove(zona=f'cartuccia{k}'); F = Foglio(900, 400); [F.t(x, 200, s, 'Montserrat', 100, (30, 60, 120) if k == 0 else (255, 255, 255), peso=800) for x in (225, 675)]; u = t.U[i]; m = i[np.abs(t.N[i][:, 2]) < .5]; t.stampa(m, F.im, float(t.U[m][:, 0].mean()), .065, .238, .10) if len(m) else None
        # olio colato, sporco, polvere
        i = t.dove(('motore', 'nero', 'grigio_scuro', 'giallo', 'coperchio')); x = t.P[i]; o = np.exp(-((x[:, 0] + .28) / .34) ** 2) * salto(t.rum(i, 9, 4, 14), .42, .66) * salto(.62 - x[:, 2], 0, .35); t.velo(i, o * .85, rgb(22, 17, 11), .22, .0); o = np.exp(-((x[:, 0] + .6) / .12) ** 2 - ((x[:, 1] + .3) / .2) ** 2) * salto(t.rum(i, 26, 3, 15), .4, .6); t.velo(i, o * .7, rgb(40, 26, 12), .2)
        z = t.dove(('giallo', 'quadro', 'grigio_scuro', 'nero', 'motore', 'coperchio', 'alternatore', 'filtro', 'gomma', 'acciaio', 'bianco', 'arancio', 'ruggine', 'ghisa')); t.sporco(z, .8, (36, 30, 24), basso=.10); t.colature(t.dove(('giallo', 'quadro', 'alternatore')), .45); t.polvere(z, .95, (126, 116, 100)); t.ditate(t.dove(('quadro', 'rosso', 'cromo')), .6, .3)
    return L, dipingi
