"""Le persone vive di «Codice rosso»: gli stessi corpi degli zombie, prima del contagio.
Soccorritori: pelle sana, guanti di nitrile azzurri, pettorina arancione ad alta visibilità. Pazienti: camice pulito, viso sofferente, flebo al braccio.

    venv/bin/python -I vive.py <sigla …|tutti> [--in cartella] [--lato 1024]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import base, corpi, degente as deg, disegni as dis, fai, ricette
from pittura import *
from pittura import Pittore, mischia
from tela import _campiona, in_lineare, rgb, lab, da_lab

USCITA = os.path.join(base.PROGETTO, 'assets', 'vivi')
ARANCIO, BORDO, BANDA, GUANTO = (238, 84, 18), (24, 25, 28), (206, 210, 208), (64, 104, 176)


class Vivo(Pittore):
    def pelle_viva(s, tono=(0, 0, 0), rossore=1., sudore=.5):
        """Il colore della foto: si portano solo allo stesso tono i pezzi venuti da persone diverse, poi rossori leggeri e un velo di sudore."""
        testa = [lab(t.col)[(t.pelle > .5) & t.testa] for t in s.tele.values()]; testa = np.concatenate([q for q in testa if len(q)]).mean(0) if any(len(q) for q in testa) else None
        for t in s.tele.values():
            q = lab(t.col); k = t.pelle; meta = testa if testa is not None else np.average(q[k > .5], axis=0)
            for i in np.unique(t.src[k > .5]):
                g = t.src == i; w = g & (k > .5)
                if w.sum() > 50: q[g] += (meta - q[w].mean(0)) * k[g][:, None]
            q += np.asarray(tono, np.float32) * k[:, None]; t.col = da_lab(q.astype(np.float32))
            t.ruv = np.where(t.stoffa, .9 - .5 * np.clip(t.spec - .06, 0, .6), .62 - .9 * np.clip(t.spec - .03, 0, .25)).astype(np.float32); t.ruv[t.dentro] = .32; z = np.flatnonzero(k > .05)
            if not len(z): continue
            P = t.P[z]; n1, n2 = fbm(P, 30, 4, seme=s.seme), fbm(P, 190, 4, seme=s.seme + 2); v = np.clip(t.G['testa'][z] + t.G['collo'][z], 0, 1); c = t.col[z]
            c = mischia(c, c * [1.10, .84, .80], rossore * k[z] * (.35 * rampa(n1, .05, .4) + .30 * v * rampa(np.abs(P[:, 2] - s.occhi_z + .035), .035, .008) * rampa(-t.N[z, 1], .1, .7)))   # guance e naso
            a, _, _ = celle(P, 820, s.seme + 6); poro = rampa(a, .34, .08); t.col[z] = c * (1 + k[z] * (.05 * n2 - .07 * poro))[:, None]; t.h[z] += k[z] * (-.00005 * poro + .00004 * n2); t.ruv[z] -= k[z] * sudore * v * .16 * rampa(n1 + .6 * n2, -.15, .35)
        s.raccorda()

    def occhi_vivi(s, iride=(104, 84, 60), stanchi=.25):
        """Occhi lucidi e puliti: si riusa la pittura degli occhi con sclera chiara e senza velo."""
        s.occhi(velo=(.02, .02), rosso=(stanchi, stanchi), iride=iride); t = s.tele.get('testa')
        if t is None: return
        q = np.flatnonzero(t.occhio > 0); c = lab(t.col[q]); bianco = rampa(c[:, 0], 40, 54) * rampa(np.abs(c[:, 1]), 16, 6); c[:, 0] += 13 * bianco; c[:, 2] -= 6 * bianco; t.col[q] = da_lab(c.astype(np.float32)); t.ruv[q] = .10

    def guanti(s, colore=GUANTO):
        """Guanti di nitrile: coprono mano e polso, con l'orlo arrotolato e le pieghe alle nocche."""
        for t in s.tele.values():
            m = t.G['mano'] + t.G['avambraccio']
            if not (t.G['mano'] > .5).any(): continue
            p = s.m.punti; d = np.full(t.n, -1.)
            for l, x in (('L', t.P[:, 0] > 0), ('R', t.P[:, 0] < 0)): A = p[f'{l} Forearm'] - p[f'{l} Hand']; A /= np.linalg.norm(A); q = x & (m > .5); d[q] = .062 - (t.P[q] - p[f'{l} Hand']) @ A      # metri dentro l'orlo
            q = np.flatnonzero((d > 0) & ((t.G['mano'] > .05) | (t.pelle > .4)))
            if not len(q): continue
            P = t.P[q]; n1, n2 = fbm(P, 60, 4, seme=s.seme + 300), fbm(P, 260, 3, seme=s.seme + 301); g = creste(storto(P, .008, 40, 2, s.seme + 302), 120, 3, seme=s.seme + 303); luce = np.clip(t.ao[q], .3, 1); t.col[q] = rgb(*colore) * (1 + .22 * n1 + .16 * n2)[:, None] * (.72 + .28 * luce)[:, None]
            t.nx[q] *= .45; t.ny[q] *= .45; t.h[q] += .00035 * rampa(g, .5, .9) + .00018 * n1 + .0009 * np.exp(-((d[q] - .003) / .0022) ** 2); t.ruv[q] = .42 + .18 * n1; t.pelle[q] = 0; t.stoffa[q] = True

    def pettorina(s, scritta='SOCCORSO', largo=1., z0=None):
        """Gilet ad alta visibilità dipinto nello spazio: orlo in vita, giri manica, scollo a V, lampo davanti, bande riflettenti orizzontali e bretelle."""
        p = s.m.punti; collo = p['Neck'][2]; spalla = (p['L UpperArm'][2] + p['R UpperArm'][2]) / 2; z0 = z0 or p['Pelvis'][2] + .055; z1, z2 = z0 + .085, z0 + .205
        for t in s.tele.values():
            if t.nome == 'testa': continue
            P, N = t.P, t.N; x = np.abs(P[:, 0]); tb, _ = corpi.braccio(P, p); su = t.G['braccio'] + t.G['avambraccio'] + t.G['mano']; gamba = sum(t.G[g] for g in ('coscia', 'stinco', 'piede') if g in t.G)
            larga = np.linalg.norm(p['L UpperArm'] - p['R UpperArm']) / 2; n1 = fbm(P, 22, 3, seme=s.seme + 320); davanti = rampa(-N[:, 1], -.2, .2)
            giro = (larga + .012 * largo + .05 * rampa(P[:, 2], spalla - .17, spalla + .03) * 0) - x - .035 * rampa(P[:, 2], spalla + .02, spalla - .07) * rampa(P[:, 2], spalla - .20, spalla - .09)      # giro manica, scavato sotto l'ascella
            v = np.where(P[:, 1] < p['Neck'][1], (collo - .012 - P[:, 2]) * 1.0 + np.maximum(0, x - .018) * 1.45 - .155, (collo + .022 - P[:, 2]) + np.maximum(0, x - .05) * .6)      # scollo: a V davanti, tondo dietro
            d = np.minimum.reduce([P[:, 2] - z0 - .004 * n1, giro, v, np.where(su > .5, (.10 - tb) * .28, 1), np.where(gamba > .9, -1, 1)])
            q = np.flatnonzero((d > 0) & (t.pelle < .9) | (d > .004))
            if not len(q): continue
            P, N, x, d, D = P[q], N[q], x[q], d[q], davanti[q]; a, b, c = fbm(P, 9, 4, seme=s.seme + 321), fbm(P, 90, 4, seme=s.seme + 322), fbm(P, 620, 2, seme=s.seme + 323); pieghe = creste(storto(P, .025, 8, 2, s.seme + 324), (11, 11, 6), 3, .5, s.seme + 325)
            maglia = .5 + .5 * np.sin(P[:, 2] * 2600) * np.sin((P[:, 0] + P[:, 1]) * 2600); luce = .74 + .26 * np.clip(t.ao[q], .2, 1)
            col = rgb(*ARANCIO) * (1 + .20 * a + .14 * b + .08 * c - .10 * maglia)[:, None] * luce[:, None]; r = .86 + .06 * b; h = .0011 * pieghe + .0016 * rampa(d, 0, .004) + .00006 * maglia
            banda = np.maximum(rampa(np.abs(P[:, 2] - z1), .0265, .0250), rampa(np.abs(P[:, 2] - z2), .0265, .0250)); bretella = rampa(np.abs(x - .098), .0265, .0250) * rampa(P[:, 2], z2, z2 + .001); banda = np.maximum(banda, bretella); filo = np.maximum(rampa(np.abs(np.abs(P[:, 2] - z1) - .0235), .0011, .0005), rampa(np.abs(np.abs(P[:, 2] - z2) - .0235), .0011, .0005)) * banda
            rete = .5 + .5 * np.sign(np.sin((P[:, 2] + P[:, 0]) * 1500) * np.sin((P[:, 2] - P[:, 0]) * 1500)); col = mischia(col, rgb(*BANDA) * (.86 + .14 * rete + .10 * a + .10 * b)[:, None] * luce[:, None], banda); col = mischia(col, col * .55, .6 * filo); r = mischia(r, .40 + .10 * rete, banda); met = .25 * banda; h = h + .0007 * banda
            orlo = rampa(d, .0115, .0105); lampo = rampa(np.abs(P[:, 0]), .0085, .0075) * D; col = mischia(col, rgb(*BORDO) * (1 + .4 * b)[:, None], np.maximum(orlo, lampo)); r = mischia(r, .8, np.maximum(orlo, lampo)); met = met * (1 - np.maximum(orlo, lampo)); denti = rampa(np.abs(P[:, 0]), .0035, .0025) * D * (np.modf(P[:, 2] * 260)[0] > .45); col = mischia(col, rgb(120, 122, 124), .8 * denti); h = h + .0009 * denti
            sporco = .30 * rampa(a + .4 * b, .05, .5) + .22 * rampa(pieghe, .6, 1.) * .5; col = mischia(col, rgb(84, 66, 48), sporco * .55)
            t.col[q] = col; t.ruv[q] = r; t.met[q] = met; t.nx[q] *= .30; t.ny[q] *= .30; t.h[q] += h; t.pelle[q] = 0; t.stoffa[q] = True; t.sangue[q] = 0
        y = z2 + .125 if collo - z2 > .30 else z2 + .105; w = .285
        s.stampa((0, .2, y), (0, 1, .05), w, w * .235, scritta_riflettente(scritta)); s.stampa((.098, -.2, y + .012), (.15, -1, .1), .094, .024, scritta_riflettente(scritta))

    def stampa(s, p, verso, largo, alto, img, su=(0, 0, 1)):
        """Scritta stampata sulla stoffa, riflettente come le bande."""
        c, n = s.tocca(p, verso); u = np.asarray(su, float); u = unita(u - n * (u @ n)); w = unita(np.cross(u, n)); img = np.ascontiguousarray(img)
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < max(largo, alto)).all(1) & (t.pelle < .3)); q = q[t.N[q] @ n > .25]
            if not len(q): continue
            r = t.P[q] - c; x, y = r @ w / largo + .5, r @ u / alto + .5; k = (x > 0) & (x < 1) & (y > 0) & (y < 1); q, x, y = q[k], x[k], y[k]
            if not len(q): continue
            a = _campiona(img, np.stack([x, y], 1).astype(np.float32)); k = a[:, 3]; t.col[q] = mischia(t.col[q], in_lineare(a[:, :3]) * (1 + .2 * fbm(t.P[q], 300, 3, seme=s.seme + 620))[:, None], k); t.h[q] += .0002 * k; t.ruv[q] = mischia(t.ruv[q], .42, k); t.met[q] = mischia(t.met[q], .25, k)


def scritta_riflettente(testo):
    """Lettere argento su una fascia nera cucita (RGBA 0..1)."""
    f = ImageFont.truetype(dis.F, 150); w = int(f.getlength(testo)) + 60; im = Image.new('RGBA', (w, 190), (214, 218, 216, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((4, 4, w - 5, 185), 18, fill=(22, 23, 26, 255))
    d.text((30, 8), testo, font=f, fill=(222, 226, 224, 255)); return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255


# ---- chi sono ----
def soccorritore(tono=(0, 0, 0), iride=(104, 84, 60), prima=None, sporco=.45, **petto):
    def f(s):
        if prima: prima(s)
        s.logora(sporco, orli=.5, ginocchia=.6, tono=(.97, .96, .94)); s.pelle_viva(tono); s.dentro_bocca(0); s.occhi_vivi(iride); s.guanti(); s.pettorina(**petto)
    return f


def paziente(tono=(0, -2, 0), iride=(98, 90, 70), prima=None, flebo=None):
    def f(s):
        if prima: prima(s)
        s.logora(.25, orli=.2, ginocchia=0); s.pelle_viva(tono, .6, .9); s.dentro_bocca(0); s.occhi_vivi(iride, .8)
        if flebo: l, (c, v, su) = flebo; deg.braccialetto(s, 'L' if l == 'R' else 'R', sporco=.05); deg.adesivo(s, c, v, su, .044, .060, dis.cerotto_flebo(False))
    return f


def camice(sigla, **k): return lambda s: deg.camice(s, **dict(ricette.VESTI[sigla], liso=0), **k)


TESO, MALE = {ricette.CRUCCIO: .30, ricette.PALPEBRE: .08, ricette.BOCCA: .03}, {ricette.CRUCCIO: .45, ricette.PALPEBRE: .85, ricette.BOCCA: .10, 'SR_32_Mouth_Sad_Left': .3, 'SR_33_Mouth_Sad_Right': .3}
ricette.VESTI['paziente4'] = dict(orlo=.52, manica=.70, palle=[((0, .04, 1.50), (.098, .12, .085))])     # il camice chiuso sulle spalle
SANO = dict(orbite=0, guance=0, tempie=0, collo=0); INT = ((.565, -.065, 1.075), (.45, -.55, .7), (.17, .10, .184))
# La pelle sotto il camice, lontano da scollo, maniche e orlo, non serve: con le braccia alzate lo bucherebbe (e li' non e' dipinta).
_intero = ricette.corpo
def _corpo(sigla):
    m = _intero(sigla)
    if sigla in ricette.VESTI: print(sigla, 'pelle sotto il camice tolta:', corpi.scopri(m, m.quali('pelle') | m.quali('collo'), m.quali('camice'), margine=.016, profondo=.07))
    return m
ricette.corpo = _corpo

RICETTE = dict(
    medico1=dict(seme=3, viso=TESO, magro=SANO, pittura=soccorritore((1, 1, 0), (92, 110, 124))),
    barelliere=dict(seme=9, viso=TESO, magro=SANO, pittura=soccorritore((0, 1, 0), (110, 84, 56))),
    dottoressa=dict(seme=13, viso={ricette.CRUCCIO: .15, ricette.PALPEBRE: .05}, magro=SANO, pittura=soccorritore((1, 1, 0), (86, 98, 76)), atlanti={'stetoskop': 'capelli'}),
    infermiera=dict(seme=11, viso={ricette.CRUCCIO: .15, ricette.PALPEBRE: .05}, magro=SANO, pittura=soccorritore((1, 1, 0), (100, 74, 52))),
    paziente1=dict(seme=17, viso=MALE, magro=dict(orbite=.3, guance=.3, tempie=.3, collo=.3), pittura=paziente(prima=camice('paziente1', fondo=(168, 186, 194), segno=(70, 98, 136)), flebo=('L', INT))),
    paziente2=dict(seme=19, viso=MALE, magro=SANO, pittura=paziente(flebo=('L', INT))),
    paziente3=dict(seme=21, viso=MALE, magro=SANO, pittura=paziente()),
    paziente4=dict(seme=23, viso={k: v * .8 for k, v in MALE.items()}, magro=SANO, pittura=paziente(prima=camice('paziente4', fondo=(178, 192, 178), segno=(88, 116, 100), disegno='righe'))),
)

if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(); a.add_argument('sigle', nargs='+'); a.add_argument('--in', dest='dove', default=USCITA); a.add_argument('--lato', type=int, default=1024); a = a.parse_args()
    os.makedirs(a.dove, exist_ok=True); ricette.RICETTE = RICETTE; fai.ricette.RICETTE = RICETTE; fai.Pittore = Vivo
    for s in (RICETTE if a.sigle == ['tutti'] else a.sigle): fai.fai(s, a.dove.rstrip('/') + '/', a.lato)
