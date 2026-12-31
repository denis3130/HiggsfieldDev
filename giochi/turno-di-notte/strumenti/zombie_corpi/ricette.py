"""Le undici ricette: forma del viso, tono della pelle, ferite, sangue. Ogni segno segue la storia del personaggio (dati/zombie.json).
In ogni ricetta: prima scritte e vestiti, poi pelle, viso, mani, infine ferite e sangue. Misure in metri, assi di Blender (il viso guarda verso -Y, la sinistra del personaggio e' +X)."""
import numpy as np
import corpi, degente as deg, disegni as dis
from maglia import Maglia, pezzi_staccati

VESTI = dict(   # camice dei degenti: altezza dell'orlo, fine della manica (0 spalla, 1 gomito), scollo come unione di ellissoidi (centro, raggi)
    paziente1=dict(orlo=.505, manica=.66, palle=[((0, .03, 1.555), (.112, .125, .095))]),
    paziente4=dict(orlo=.52, manica=.70, palle=[((0, .06, 1.475), (.095, .115, .085)), ((-.070, .05, 1.455), (.085, .12, .080)), ((-.130, .045, 1.425), (.080, .13, .080))]))


def corpo(sigla):
    if sigla in VESTI:
        v = VESTI[sigla]; m = corpi.nudo(sigla, lambda P, a: (P[:, 2] < v['orlo'] + .10) | (corpi.braccio(P, a.punti)[0] > v['manica'] - .30) | (deg.buchi(P, v['palle']) < 1.5)); corpi.camice(m, v['orlo'], v['manica'], femmina=sigla == 'paziente4'); corpi.sotto(m, ('pelle', 'collo'), 'camice', lambda P, N: deg.buchi(P, v['palle']) > .97, .007, .03, .04); return m
    if sigla == 'paziente2': m = corpi.nudo(sigla, lambda P, a: (P[:, 2] > .925) | (np.abs(P[:, 0]) > .35), calzoni); corpi.cintura(m); return m
    return Maglia(sigla)


def calzoni(m): u, v = m.uv0.mean(1).T; z = m.co[m.tri][..., 2]; return m.quali('body') & ((((u < .3) | (u > .7)) & (v > .54) & (z.max(1) < 1.1)) | (z.max(1) < .3))


def magro(m, orbite=1., guance=1., tempie=1., collo=1.):
    """Viso scavato: poche spinte morbide della superficie attorno a orbite, guance e tempie (metri)."""
    p = m.punti; M = (p['LMouthCorner'] + p['RMouthCorner']) / 2; z = p['occhioL'][2]; R = []
    for x in (1, -1):
        e = p['occhio' + ('L' if x > 0 else 'R')]
        R += [((e[0] + .002 * x, e[1] - .008, z - .021), (.015, .02, .0085), -.0024 * orbite), ((e[0] - .014 * x, e[1] - .012, z - .008), (.008, .014, .010), -.0016 * orbite), ((e[0] + .016 * x, e[1] + .004, z - .026), (.012, .018, .009), .0016 * guance),
              ((.050 * x, M[1] + .030, M[2] + .018), (.016, .032, .021), -.0062 * guance), ((.034 * x, M[1] + .012, M[2] + .012), (.010, .018, .014), -.0022 * guance), ((.069 * x, e[1] + .046, z + .020), (.016, .024, .022), -.0042 * tempie), ((.040 * x, M[1] + .062, M[2] - .085), (.014, .03, .03), -.0030 * collo)]
    return R


def medico1(s):
    """Ha provato a calmare il primo paziente: morso al lato sinistro del collo, il camice si e' bevuto il sangue."""
    p = s.m.punti; s.timbro('corpo', .531, .056, .594, .0875, dis.tessera('MEDICO')); s.logora(1.25, tono=(.88, .85, .78)); s.pelle(); s.vene(); s.viso(); s.dentro_bocca(); s.occhi(velo=(.62, .42), macchia=(0, 1)); s.mani(sangue=(.75, 1.15)); s.polsini((.6, 1.))
    c, n = s.morso((.05, -.02, p['Neck'][2] + .035), (1, -.35, .1), (.1, -.7, 1)); s.bagna(c + [.022, -.03, -.03], 60, .021, (.05, .42), .0125, 1.45, seme=11); s.bagna(c + [.03, .03, -.025], 22, .016, (.04, .20), .011, 1.3, seme=12); s.bagna((0, -.135, 1.585), 34, .019, (.03, .24), .0095, 1.0, .6, seme=13, cade=True); s.sangue_bocca()
    s.schizzi(c + n * .05, (.2, -.8, -.5), 170, .75, seme=1); s.ditate((-.085, -.2, 1.27), (0, -1, 0), (.35, 0, -1), .15, seme=2); s.strappo((.115, -.2, .50), (0, -1, 0), (1, 0, .25), .040, .013, seme=3)


def medico3(s):
    """Primario, morso all'avambraccio destro; si e' chiuso nello studio ed e' morto di febbre: cereo, occhi infossati, poco sangue in bocca."""
    s.timbro('corpo', .679, .006, .742, .038, dis.tessera('PRIMARIO', capelli=(120, 112, 104))); s.logora(1.1, tono=(.86, .84, .78)); s.pelle(63, 3.5, 20, livido=.55, verde=.6, rete=.6); s.vene(1.2); s.viso(occhiaie=1.15, guance=1.2, labbra=.8); s.dentro_bocca(.45); s.occhi(velo=(.85, .75), rosso=(1.3, 1.)); s.mani(sangue=(1.25, .5), secco=.75)
    a, v = (-.505, -.035, 1.14), (-.45, -.75, .35); s.strappo(a, v, (-.17, -.10, -.18), .062, .030, seme=5, sangue=1.2, fili=60); c, n = s.morso(a, v, (-.17, -.10, -.18), .024, .018, gocce=10, lungo=(.04, .14)); s.bagna(c, 60, .022, (.03, .20), .012, 1.5, .55, seme=21); s.bagna(c - np.array([-.17, -.10, -.18]) * .22, 26, .018, (.02, .08), .010, 1.2, .7, seme=22); s.polsini((1.2, .35))
    s.sangue_bocca(.8, .9, storta=-.8, sbavo=.15, gocce=3, lungo=(.05, .16), sopra=.1); s.bagna((-.02, -.135, 1.58), 14, .010, (.02, .13), .007, .9, .75, seme=23, cade=True); s.ditate((.10, -.2, 1.24), (.2, -1, 0), (-.5, 0, -1), .10, seme=4, secco=.8, quanto=.6); s.schizzi(c + n * .05, (.4, -.5, -.6), 90, .7, seme=5, secco=.7)


def chirurgo(s):
    """Il paziente si e' svegliato sotto i ferri: morso alla guancia attraverso la mascherina."""
    s.logora(1.1, orli=.8); s.pelle(58, 4, 11, livido=1.1); s.vene(); s.viso(occhiaie=1.1); s.dentro_bocca(1.2); s.occhi(velo=(.45, .7), macchia=(1, 0)); s.mani(sangue=(1.5, 1.4), secco=.45);
    c, n = s.morso((.045, -.075, 1.625), (.85, -.5, .05), (.2, -.3, 1), .026, .021, gocce=16, lungo=(.05, .22)); s.buca('accessori', c, (.026, .040, .029), seme=32); s.bagna(c + [-.005, -.01, -.02], 46, .016, (.03, .12), .010, 1.6, .35, seme=33); s.bagna((0, -.15, 1.60), 46, .018, (.02, .10), .010, 1.5, .45, seme=34, sfuma=.4)
    s.bagna((.02, -.14, 1.56), 60, .024, (.05, .40), .0125, 1.5, .4, seme=35, cade=True); s.schizzi((0, -.65, 1.15), (0, 1, .05), 420, .34, (.0006, .0042), .45, seme=6); s.schizzi((.1, -.5, 1.0), (0, 1, .3), 160, .25, (.0008, .0065), .5, seme=7); s.ditate((-.10, -.2, 1.16), (0, -1, 0), (.2, 0, -1), .16, seme=8, quanto=1.0); s.ditate((.12, -.2, 1.02), (0, -1, 0), (-.3, 0, -1), .13, seme=9, quanto=1.)


def barelliere(s):
    """Ha portato il paziente zero in ambulanza: morso alla spalla sinistra attraverso la giacca."""
    s.timbro('corpo', .398, .669, .595, .716, dis.fascia('SOCCORSO'), giro=2); s.timbro('corpo', .553, .455, .594, .515, dis.toppa('SOCCORSO')); s.timbro('corpo', .831, .429, .875, .486, dis.toppa('SOCCORSO')); s.logora(1.3, tono=(.60, .60, .60), vivo=.60, colore=(80, 74, 66)); s.pelle(57, 6, 14); s.vene(); s.viso(); s.dentro_bocca(); s.occhi(velo=(.5, .8), rosso=(1.4, 1.)); s.mani(sangue=(1.1, .8)); s.polsini((1., .7))
    a, v = (.135, .01, 1.485), (.15, -.55, .8); s.strappo(a, v, (1, 0, -.25), .060, .034, seme=6, sangue=1.3, fili=60); c, n = s.morso(a, v, (1, .1, -.2), .027, .021, gocce=12, lungo=(.03, .1)); s.bagna(c + [0, -.02, -.01], 70, .024, (.05, .40), .0125, 1.6, .45, seme=41); s.bagna(c + [.02, .03, 0], 26, .018, (.04, .25), .011, 1.4, .5, seme=42)
    s.sangue_bocca(1.1, storta=.7, gocce=9); s.bagna((.01, -.135, 1.585), 30, .017, (.03, .20), .009, 1.2, .55, seme=43, cade=True); s.schizzi(c + n * .06, (-.5, -.7, .1), 200, .7, seme=10); s.ditate((-.09, -.2, 1.30), (0, -1, 0), (.3, 0, -1), .14, seme=11, quanto=1.)


def infermiera(s):
    """Stava cambiando la flebo al letto 4: morso all'avambraccio sinistro, graffi sulle braccia per difendersi."""
    s.logora(1.15, tono=(.88, .86, .80)); s.pelle(63, 5, 11, livido=.9, verde=.8); s.vene(1.1); s.viso(occhiaie=1.1, guance=.8, naso=.8); s.dentro_bocca(.9); s.occhi(velo=(.7, .35), macchia=(-1, 0)); s.mani(sangue=(.9, 1.3))
    c, n = s.morso((.445, .012, 1.135), (.40, -.75, .35), (.165, -.09, -.147), .024, .0185, gocce=16, lungo=(.05, .19)); s.graffi((.30, .06, 1.27), (.35, -.7, .5), (.19, 0, -.17), .11, seme=1); s.graffi((-.42, .02, 1.16), (-.4, -.75, .4), (-.165, -.09, -.147), .12, seme=2, quanti=4); s.graffi((-.045, .0, 1.565), (-.6, -.8, 0), (.1, 0, -1), .055, seme=3, quanti=3)
    s.sangue_bocca(1., storta=-.5, gocce=8); s.bagna((0, -.07, 1.51), 40, .018, (.04, .30), .0105, 1.3, .5, seme=51, cade=True); s.bagna((.10, -.17, 1.06), 34, .030, (.04, .22), .012, 1.3, .5, seme=52); s.schizzi((.30, -.5, 1.15), (-.45, 1, .1), 260, .42, (.0005, .0032), seme=12); s.ditate((-.07, -.2, 1.10), (0, -1, 0), (.3, 0, -1), .13, seme=13); s.ditate((.09, -.2, .82), (.1, -1, 0), (-.2, 0, -1), .15, seme=14)


def dottoressa(s):
    """Era al telefono a chiedere aiuto: presa alle spalle, morso tra collo e spalla destra, il sangue e' sceso sulla schiena."""
    s.timbro('corpo', .566, .955, .628, .987, dis.tessera('MEDICO', uomo=False)); s.tinta(lambda t: (t.U[:, 0] > .545) & (t.U[:, 0] < .575) & (t.U[:, 1] > .895) & (t.U[:, 1] < .91) & (t.nome == 'corpo')); s.logora(1.15, tono=(.88, .86, .80)); s.pelle(61, 3.5, 12, verde=1.4, livido=.9); s.vene(1.1); s.viso(guance=.9, naso=.8); s.dentro_bocca(.8); s.occhi(velo=(.4, .75), rosso=(1., 1.3)); s.mani(sangue=(1.3, .6)); s.polsini((1., .5))
    a, v = (-.080, .085, 1.435), (-.35, .75, .8); s.strappo(a + np.array([-.02, 0, -.01]), v, (1, .2, .35), .055, .030, seme=7, sangue=1.3, fili=60); c, n = s.morso(a, v, (1, .1, .4), .026, .020, gocce=12, lungo=(.03, .12)); s.bagna(c + [0, .02, -.01], 80, .026, (.06, .52), .0125, 1.6, .4, seme=61); s.bagna(c + [-.01, -.05, .01], 50, .020, (.04, .32), .0115, 1.4, .45, seme=62)
    s.sangue_bocca(.9, storta=.5, gocce=6); s.bagna((0, -.07, 1.51), 26, .015, (.03, .20), .009, 1.1, .55, seme=63, cade=True); s.schizzi(c + n * .06, (-.2, -.5, .5), 150, .8, seme=15); s.ditate((.085, .3, 1.20), (0, 1, 0), (-.3, 0, -1), .15, seme=16); s.ditate((-.10, -.2, 1.02), (0, -1, 0), (.2, 0, -1), .13, seme=17)


def guardia(s):
    """Teneva chiusa la porta d'ingresso: morso alla guancia destra e alla mano, graffi sul viso."""
    for u in (.1535, .8580): s.timbro('corpo', u - .027, .450, u + .027, .505, dis.toppa('VIGILANZA', 'NOTTE'))
    s.timbro('corpo', .5385, .5335, .5785, .5470, dis.etichetta('VIGILANZA')); s.logora(1.4, tono=(.92, .90, .88), colore=(104, 94, 80)); s.pelle(55, 6, 15, sporco=1.4); s.vene(.9); s.viso(guance=1.); s.dentro_bocca(); s.occhi(velo=(.8, .5), rosso=(1.5, 1.)); s.mani(sangue=(1.4, .9), sporco=1.6); s.polsini((1.1, .6))
    c, n = s.morso((-.048, -.075, 1.622), (-.85, -.5, .0), (-.2, -.3, 1), .025, .020, gocce=16, lungo=(.05, .25)); s.morso((-.62, -.10, 1.01), (-.6, -.4, .6), (-.10, -.05, -.15), .017, .013, gocce=6, lungo=(.03, .09)); s.graffi((.035, -.12, 1.70), (.4, -1, .1), (.35, 0, -1), .075, seme=4, quanti=3); s.sangue_bocca(1.1, storta=-.8, gocce=8)
    s.bagna((-.055, -.10, 1.545), 70, .020, (.05, .42), .012, 1.6, .45, seme=71, cade=True); s.bagna((-.01, -.135, 1.585), 26, .015, (.03, .22), .009, 1.2, .55, seme=72, cade=True); s.schizzi(c + n * .06, (0, -.6, -.4), 160, .8, seme=18); s.ditate((.09, -.2, 1.22), (.1, -1, 0), (-.3, 0, -1), .15, seme=19, quanto=1.)


def paziente1(s):
    """Il paziente zero: polmonite, morto nel letto 7 e rialzato. Nessun morso: e' lui che ha morso; flebo strappata, pelle bluastra."""
    v = VESTI['paziente1']; deg.camice(s, **v, fondo=(168, 186, 194), segno=(70, 98, 136)); s.logora(1.2, orli=.7, ginocchia=0); s.pelle(57, 3, 8.5, livido=1.3, verde=.7, rete=1.5); s.vene(1.5); s.viso(occhiaie=1.3, guance=1.3, labbra=1.1, naso=1.4); s.dentro_bocca(1.4); s.occhi(velo=(.9, .7)); s.mani(sangue=(1.0, .8)); s.piedi()
    deg.braccialetto(s, 'R'); c, n = deg.adesivo(s, (.565, -.065, 1.075), (.45, -.55, .7), (.17, .10, .184), .044, .060, dis.cerotto_flebo()); s.colature(c + np.array([[.0, -.004, -.012], [.004, -.002, -.012], [-.004, -.006, -.010]]), (.13, .08, .05), (.0024, .0016, .0012), secco=.4, seme=81); s.livido(c, .035)
    s.sangue_bocca(1.5, .55, storta=.3, sbavo=1.1, gocce=16, lungo=(.04, .20), sopra=.7); s.bagna((0, -.135, 1.585), 80, .024, (.05, .38), .0125, 1.5, .5, seme=82, cade=True); s.ditate((.10, -.2, 1.08), (0, -1, 0), (-.25, 0, -1), .15, seme=20); s.ditate((-.09, -.2, .86), (0, -1, 0), (.2, 0, -1), .13, seme=21); s.schizzi((0, -.45, 1.45), (0, 1, -.25), 200, .3, (.0005, .0030), .5, seme=22)


def paziente2(s):
    """Incidente in moto, morto durante il massaggio cardiaco: fronte aperta, abrasioni d'asfalto, elettrodi e una piastra ancora sul petto."""
    s.tinta(lambda t: (t.src == s.m.sorgenti.index('pelle')) & (t.pelle < .5), (34, 36, 42)); s.logora(1.6, tono=(.50, .50, .54), colore=(84, 76, 66)); s.pelle(59, 6, 13, livido=1.1); s.vene(1.2); s.viso(); s.dentro_bocca(1.2); s.occhi(velo=(.32, .55), macchia=(1, 0), rosso=(1.6, 1.2)); s.mani(sangue=(.9, .9), sporco=1.5); s.livido(s.tocca((0, -.1, 1.27), (0, -1, 0))[0], .085, 1.2)
    e, m = dis.elettrodo(); deg.adesivo(s, (-.095, -.1, 1.385), (-.1, -1, .15), (.1, 0, 1), .098, .136, dis.piastra(), .0022, .75); s.segno((.150, -.05, 1.225), (.75, -.75, 0), (0, 0, 1), .098, .136)
    for x, y in ((.115, 1.415), (.02, 1.300), (.062, 1.262), (-.125, 1.165), (.135, 1.085)): deg.adesivo(s, (x, -.1, y), (x * 2.2, -1, .05), (.1 * x, 0, 1), .044, .044, e, .0016, .7, m)
    deg.braccialetto(s, 'R'); s.morso((.030, -.11, 1.750), (.25, -1, .5), (1, 0, -.55), .027, .0075, .85, 9, (.05, .20), denti=0); s.abrasione((-.205, .0, 1.40), (-.8, -.5, .5), (.075, .09, .075), seme=1); s.abrasione((-.43, .0, 1.22), (-.6, -.7, .4), (.07, .07, .085), seme=2); s.abrasione((.045, -.09, 1.655), (.7, -.7, .1), (.026, .03, .030), seme=3); s.abrasione((-.10, -.13, 1.02), (-.4, -.9, 0), (.05, .05, .07), seme=4)
    s.sangue_bocca(1., .55, storta=.7, gocce=10, lungo=(.04, .36)); s.schizzi((.1, -.5, 1.5), (-.15, 1, -.2), 160, .35, (.0005, .0028), .55, seme=23); s.strappo((.115, -.2, .53), (0, -1, 0), (1, 0, .15), .045, .022, seme=9, sangue=1.1, fili=60); s.bagna((.115, -.09, .51), 24, .016, (.04, .22), .009, 1.2, .6, seme=92); s.bagna((-.09, -.13, .80), 26, .022, (.04, .20), .011, 1.1, .65, seme=93)


def paziente3(s):
    """Sala d'attesa: nascondeva sotto la felpa un morso all'avambraccio sinistro; l'infezione e' salita dalle vene."""
    s.logora(1.3, tono=(.95, .92, .88), colore=(96, 86, 72)); s.pelle(56, 5, 15, verde=1.5, livido=1.1); s.vene(1.); s.viso(occhiaie=1.2); s.dentro_bocca(1.1); s.occhi(velo=(.55, .9), rosso=(1.2, 1.4)); s.mani(sangue=(1.2, 1.)); s.polsini((.8, 1.2))
    a, v = (.525, -.045, 1.115), (.45, -.75, .35); s.infezione(s.tocca(a, v)[0], .22); c, n = s.morso(a, v, (.17, -.10, -.18), .025, .019, 1.15, 14, (.04, .15), secco=.45); s.sangue_bocca(1.3, .5, storta=.9, sbavo=1.2, gocce=12, lungo=(.04, .22), sopra=.6); s.bagna((.01, -.135, 1.585), 70, .022, (.05, .36), .0125, 1.6, .45, seme=101, cade=True)
    s.schizzi((0, -.5, 1.45), (0, 1, -.2), 220, .35, (.0005, .0032), .45, seme=24); s.ditate((-.10, -.2, 1.15), (0, -1, 0), (.3, 0, -1), .15, seme=25, quanto=1.1); deg.braccialetto(s, 'R'); s.strappo((-.13, -.2, .53), (0, -1, 0), (1, 0, .2), .042, .015, seme=8)


def paziente4(s):
    """In osservazione dopo l'operazione, morsa alla spalla destra nel sonno: il camice le e' scivolato, il braccio ha ancora la flebo."""
    v = VESTI['paziente4']; deg.camice(s, **v, fondo=(178, 192, 178), segno=(88, 116, 100), disegno='righe'); s.logora(1.1, orli=.7, ginocchia=0); s.pelle(63, 4, 11, livido=1., rete=1.3); s.vene(1.4); s.viso(occhiaie=1.2, guance=.9, naso=.8); s.dentro_bocca(.9); s.occhi(velo=(.6, .42), rosso=(1., 1.4)); s.mani(sangue=(.6, 1.1)); s.piedi()
    deg.braccialetto(s, 'L'); c, n = deg.adesivo(s, (-.50, -.015, 1.087), (-.45, -.55, .7), (-.165, .094, .147), .040, .055, dis.cerotto_flebo(False)); s.livido(c, .03)
    c, n = s.morso((-.115, .035, 1.43), (-.25, -.55, .9), (1, 0, .2), .027, .021, 1.1, 20, (.06, .34)); s.bagna(c + [.03, -.05, -.06], 70, .026, (.06, .45), .0125, 1.5, .4, seme=111); s.bagna(c + [-.03, -.02, -.07], 40, .020, (.04, .22), .011, 1.3, .45, seme=112); s.bagna(c + [.03, .06, -.04], 40, .022, (.05, .30), .012, 1.4, .45, seme=113)
    s.sangue_bocca(.9, storta=-.6, gocce=6); s.schizzi(c + n * .05, (.4, -.6, .3), 170, .75, seme=26); s.ditate((.08, -.2, 1.02), (0, -1, 0), (-.25, 0, -1), .14, seme=27)


def mascherato(m): corpi.una_faccia(m, 'protection'); corpi.sotto(m, ('head',), 'protection', lambda P, N: (P[:, 1] < -.03) & (P[:, 2] < 1.70) & (((P - (m.punti['Head'] + [0, 0, .06])) * N).sum(1) > 0)); corpi.scopri(m, m.quali('head'), m.quali('protection'), [((.045, -.075, 1.625), (.045, .06, .048))])


def col_cappello(m): t = m.quali('head') & (m.occhio == 0); g = pezzi_staccati(m.co, m.tri); n = np.bincount(g[t]); a, b = np.argsort(-n)[:2]; corpi.scopri(m, g == a, g == b, margine=.006, profondo=.09)      # il cranio sotto il cappello non serve


BOCCA, PALPEBRE, CRUCCIO, SU, GIU = 'SR_21_Jaw_Open', 'AU_41_LidDroop', 'AU_04_BrowLowerer', 'AU_10_UpperLipRaiser', 'AU_16_LowerLipDepressor'
RICETTE = dict(
    medico1=dict(seme=3, viso={'SR_03_Cheek_Suck': .7, PALPEBRE: .8, BOCCA: .22, CRUCCIO: .25, 'AK_48_MouthUpperUpLeft': .35, SU: .3, GIU: .45}, pittura=medico1),
    medico3=dict(seme=5, viso={'SR_03_Cheek_Suck': .9, PALPEBRE: 1., BOCCA: .16, 'SR_32_Mouth_Sad_Left': .5, 'SR_33_Mouth_Sad_Right': .4}, magro=dict(orbite=1.5, guance=1.2, tempie=1.3), pittura=medico3),
    chirurgo=dict(seme=7, forma=mascherato, tetti={'accessori': (1000, 420, 230)}, viso={'SR_03_Cheek_Suck': .3, PALPEBRE: .5, CRUCCIO: .6}, magro=dict(guance=.3), pittura=chirurgo),
    barelliere=dict(seme=9, viso={'SR_03_Cheek_Suck': .6, PALPEBRE: .7, BOCCA: .30, 'AU_09_NoseWrinkler': .35, 'AK_49_MouthUpperUpRight': .4, SU: .45, GIU: .5}, pittura=barelliere),
    infermiera=dict(seme=11, viso={'SR_03_Cheek_Suck': .7, PALPEBRE: .8, BOCCA: .26, 'AK_49_MouthUpperUpRight': .3, SU: .25, GIU: .5}, magro=dict(guance=.8), pittura=infermiera),
    dottoressa=dict(seme=13, viso={'SR_03_Cheek_Suck': .6, PALPEBRE: .9, BOCCA: .18, CRUCCIO: .3, SU: .2, GIU: .35}, magro=dict(guance=.8), pittura=dottoressa, atlanti={'stetoskop': 'capelli'}),
    guardia=dict(seme=15, forma=col_cappello, tetti={'testa': (.50, .46, .47)}, lati={'accessori': 1024}, viso={'SR_03_Cheek_Suck': .5, PALPEBRE: .7, BOCCA: .28, CRUCCIO: .5, 'AU_09_NoseWrinkler': .3, SU: .55, GIU: .6}, pittura=guardia),
    paziente1=dict(seme=17, viso={'SR_03_Cheek_Suck': 1., PALPEBRE: .9, BOCCA: .34, SU: .3, GIU: .5}, magro=dict(orbite=1.5, guance=1.4, tempie=1.4, collo=1.5), pittura=paziente1),
    paziente2=dict(seme=19, viso={'SR_03_Cheek_Suck': .6, PALPEBRE: .75, BOCCA: .24, 'AK_48_MouthUpperUpLeft': .4, SU: .2, GIU: .45}, pittura=paziente2),
    paziente3=dict(seme=21, viso={'SR_03_Cheek_Suck': .6, PALPEBRE: .6, BOCCA: .32, CRUCCIO: .4, SU: .5, GIU: .5}, pittura=paziente3),
    paziente4=dict(seme=23, viso={'SR_03_Cheek_Suck': .7, PALPEBRE: .95, BOCCA: .20, SU: .15, GIU: .3}, magro=dict(guance=.8), pittura=paziente4),
)
