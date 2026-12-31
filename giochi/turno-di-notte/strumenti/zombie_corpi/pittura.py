"""Da persona viva a morto che cammina: pelle, occhi, bocca, vene, ferite, sangue, mani, polvere. Tutto si dipinge in tre dimensioni sul corpo in posa di riposo."""
import numpy as np
from scipy.spatial import cKDTree
from rumore import fbm, creste, celle, storto, rampa
from tela import Tela, Superficie, solidi, occlusione, vicino_a, lab, da_lab, rgb, in_lineare, in_srgb
from maglia import unita

ROVESCE = {('barelliere', 'head'), ('paziente4', 'head'), ('corpo_m', 'head')}   # mappe normali col verde all'ingiu'
K_FRESCO, K_SECCO, K_STOFFA = np.array([.9, 5.0, 5.4], np.float32), np.array([2.1, 4.0, 4.7], np.float32), np.array([2.3, 4.3, 4.7], np.float32); FRESCO, SECCO = rgb(80, 6, 7), rgb(46, 16, 12)   # assorbimento per strato e colore del sangue spesso


def mischia(a, b, k): k = np.clip(k, 0, 1); return a + (b - a) * (k[:, None] if np.ndim(a) == 2 and np.ndim(k) == 1 else k)


class Pittore:
    def __init__(s, sigla, m, L=2048, seme=1, solo=None):
        s.sigla, s.m, s.L, s.seme = sigla, m, L, seme; s.tele = {n: Tela(m, n, L) for n in m.materiali if n != 'capelli' and (not solo or n in solo)}; p = m.punti
        for t in s.tele.values():
            t.col = in_lineare(t.originale('color')); n = t.originale('normal', manca=(.5, .5, 1)) * 2 - 1; z = np.maximum(n[:, 2], .25); t.nx, t.ny = n[:, 0] / z, n[:, 1] / z
            for i, q in enumerate(m.sorgenti):
                if (sigla, q) in ROVESCE or q in getattr(m, 'rovesce', ()): t.ny[t.src == i] *= -1
            t.spec = t.originale('specular', 1)[:, 0]; s.spoglia(t); t.h = np.zeros(t.n, np.float32); t.met = np.zeros(t.n, np.float32); t.orig = lab(t.col); t.ruv = np.zeros(t.n, np.float32); t.sangue = np.zeros(t.n, np.float32)
        s.bocca_c = (p['LMouthCorner'] + p['RMouthCorner']) / 2; s.occhi_z = p['occhioL'][2]; s.raggio_occhio = np.median(np.linalg.norm(m.co[np.unique(m.tri[m.occhio == 2])] - p['LEye'], axis=1)); s.maschere()
        [s.incavi(t) for t in s.tele.values()]
        if 'camice' not in s.tele: s.prepara()

    def spoglia(s, t):
        """I lacci del costume del corpo di donna prendono il colore della pelle accanto."""
        if not getattr(s.m, 'costume', None): return
        p = t.src == s.m.sorgenti.index('pelle'); q = p & s.m.costume(t.U); k = np.flatnonzero(p & ~q)[::3]
        if q.any(): j = k[cKDTree(t.P[k]).query(t.P[q], k=12, workers=2)[1]]; t.col[q], t.spec[q] = t.col[j].mean(1), t.spec[j].mean(1); t.nx[q] = t.ny[q] = 0

    def prepara(s):
        """Ombre di contatto e nuvola di punti della superficie (per i degenti si fa dopo aver tagliato il camice)."""
        T = list(s.tele.values()); forme = solidi(s.m, T)
        for t, a in zip(T, occlusione(s.m, T, forme, min(1024, s.L))): t.ao = a
        s.sup = Superficie(s.m, T, forme, max(1, 6 * s.L * s.L // 2048 ** 2))

    def incavi(s, t):
        """Quanto un punto sta in una piega (dalla mappa normale): 0..1, a grana fine e a grana media."""
        x, y = np.clip(t.nx, -2, 2), np.clip(t.ny, -2, 2); R = []
        for g in (1.2, 5):
            a, b = t.immagine(t.sfoca(x, g), 4), t.immagine(t.sfoca(y, g), 4); c = -(np.roll(a, -1, 1) - np.roll(a, 1, 1)) + (np.roll(b, -1, 0) - np.roll(b, 1, 0)); c = c.reshape(-1)[t.ix]; R.append(np.clip(c / max(np.percentile(np.abs(c), 97), 1e-4), -1, 1.5))
        t.piega, t.solco = R

    def maschere(s):
        """pelle, capello, stoffa, dentro la bocca: dove si puo' fare cosa."""
        for t in s.tele.values():
            l, a, b = t.orig.T; q = t.src == (s.m.sorgenti.index('head') if 'head' in s.m.sorgenti else -1); u, v = t.U.T; t.testa = q; t.dentro = q & (t.occhio == 0) & (u < .215) & (v < .4) & ~((u > .19) & (v < .135)) & (np.linalg.norm(t.P - s.bocca_c, axis=1) < .07); g = q & ~t.dentro & (t.occhio == 0)
            c = (rampa(a, 5, 10) * rampa(l, 32, 46)).astype(np.float32); t.pelle = np.where(g, t.sfoca(c, 1.5), 0.).astype(np.float32); t.capello = np.where(g, 1 - t.sfoca(c, 3), 0.).astype(np.float32)
            r = t.P - s.bocca_c; barba = g * rampa(r[:, 2], -.010, -.016) * rampa(r[:, 1], .075, .055); t.pelle = np.maximum(t.pelle, .8 * barba).astype(np.float32); t.capello = np.minimum(t.capello, 1 - .8 * barba).astype(np.float32)      # la barba sotto la bocca e' pelle coi peli
            if t.nome == 'corpo': k = s.zona_pelle(t, l, a, b); t.pelle = np.where(q, t.pelle, k).astype(np.float32)
            for i, n in enumerate(s.m.sorgenti):
                k = t.src == i
                if n in ('pelle', 'collo'): t.pelle[k] = np.where((n == 'pelle') & (np.abs(t.P[k, 2] - .9) < .13) & (t.G['mano'][k] + t.G['avambraccio'][k] < .5), t.pelle[k], 1); t.capello[k] = 0
                if n == 'camice': t.pelle[k] = 0
            t.stoffa = np.where(q, 0, 1 - t.pelle) > .5; t.alfa = None

    def zona_pelle(s, t, l, a, b):
        """Pelle sull'atlante del corpo: tinta di carne sulle parti che possono essere scoperte."""
        c = (l > 42) & (a > 5.5) & (b > 7) & (a < 34); c = t.sfoca(c.astype(np.float32), 7); return rampa(c, .4, .6)

    # ---- mattoni ----
    def vela(s, t, colore, k): t.col = mischia(t.col, np.asarray(colore, np.float32), k)

    def sparge(s, t, spess, secco=0., rilievo=.00018, q=None):
        """Uno strato di sangue: spess 0..3 (1 = quasi coprente), secco 0..1 (scuro e opaco). `q`: solo questi punti (e i valori sono i loro)."""
        x = np.maximum(np.asarray(spess, np.float32), 0); k = np.flatnonzero(x > .004); e = np.broadcast_to(np.asarray(secco, np.float32), x.shape)[k]; x = x[k]; q = k if q is None else q[k]
        if not len(q): return
        e = np.clip(e, 0, 1); st = t.stoffa[q]; K = np.where(st[:, None], K_STOFFA, K_FRESCO + (K_SECCO - K_FRESCO) * e[:, None]); A = (FRESCO + (SECCO - FRESCO) * e[:, None]) * np.where(st, (.78 - .30 * np.clip(x - .7, 0, 1)) * np.clip(.42 + 2.2 * t.col[q].mean(1), .42, 1), 1)[:, None]; T = np.exp(-K * x[:, None]); o = 1 - np.exp(-1.7 * x)
        t.col[q] = mischia(t.col[q] * T, A, o); lucido = np.where(st, .82 + .14 * e - .22 * np.clip(x - 1.3, 0, 1), .24 + .40 * e); t.ruv[q] = mischia(t.ruv[q], np.minimum(lucido, .92), np.clip(o * 1.25, 0, 1)); t.sangue[q] = np.maximum(t.sangue[q], o); t.h[q] += rilievo * np.minimum(x, 2) * ~st

    # ---- pelle ----
    def pelle(s, L0=60, a0=5, b0=15, livido=1., verde=1., rete=1., sporco=1., capelli=(.8, .5, .6)):
        """Tono da morto: si tiene la grana della foto (pori, barba, rughe), cambia il colore di fondo; sopra chiazze, zone verdi, pelle a rete, sporco nelle pieghe."""
        for t in s.tele.values():
            q = lab(t.col); k = t.pelle; w = np.maximum(k, 1e-3); n = q; tutta = np.average(q[k > .5], axis=0) if (k > .5).any() else 0
            for i in np.unique(t.src[k > .5]):   # sorgenti diverse (testa e corpo di due persone) prima allo stesso tono
                g = t.src == i; q[g] += (tutta - np.average(q[g & (k > .5)], axis=0)) * k[g][:, None]
            if (k > .5).sum() > 100: m, f = t.sfoca(q, 55, w), t.sfoca(q, 5, w); media = np.average(q[k > .5], axis=0); n = np.array([L0, a0, b0]) + np.clip(m - media, -16, 14) * [.62, .30, .35] + (f - m) * [1.15, .55, .6] + (q - f) * [1.7, .8, .8]
            r = np.where(t.testa[:, None], q * np.array(capelli), q); t.col = da_lab((r * (1 - k[:, None]) + n * k[:, None]).astype(np.float32)); t.ruv = (.70 - .9 * np.clip(t.spec - .03, 0, .25)).astype(np.float32); t.ruv = np.where(t.stoffa, .9 - .5 * np.clip(t.spec - .06, 0, .6), t.ruv).astype(np.float32); t.ruv[t.dentro] = .32
            q = np.flatnonzero(k > .02)
            if not len(q): continue
            P = t.P[q]; W = storto(P, .006, 55, 2, 31 + s.seme); k = k[q]; c = t.col[q]; basso = np.clip(.5 + .5 * t.N[q, 1], 0, 1)   # nuca e schiena: il sangue fermo scende li'
            n1, n2, n3 = fbm(W, 17, 4, seme=s.seme), fbm(W, 46, 4, seme=s.seme + 1), fbm(P, 240, 4, seme=s.seme + 2)
            c = mischia(c, rgb(150, 132, 96), k * .30 * rampa(fbm(W, 22, 3, seme=s.seme + 4) + .3 * n2, .05, .35))      # cera giallastra
            v = np.clip(t.G['testa'][q] + t.G['collo'][q], 0, 1); c = mischia(c, rgb(104, 72, 84), livido * k * (.62 * v * rampa(n1 + .35 * n2 + .14 * basso, .02, .34) + (1 - v) * .44 * rampa(fbm(W, 7.5, 5, seme=s.seme + 9) + .16 * n2 + .30 * (basso - .5), -.08, .42)))      # chiazze livide: sul corpo larghe e sfumate, di piu' dietro
            c = mischia(c, rgb(112, 114, 82), verde * k * .42 * rampa(fbm(W, 13, 3, seme=s.seme + 5) + .35 * n2, .04, .36))    # zone verdastre
            a, b, _ = celle(storto(P, .007, 60, 3, 77 + s.seme), 42, s.seme); c = mischia(c, rgb(112, 70, 80), rete * k * (.22 + .12 * v) * rampa(b - a, .32, .02) * rampa(fbm(P, 15, 2, seme=s.seme + 8), -.1, .2))   # pelle a rete
            c = mischia(c, rgb(126, 62, 54), k * .36 * rampa(n3 + .5 * n2, .20, .5) * rampa(n1, .22, -.1))      # puntini arrossati
            c = mischia(c, rgb(66, 50, 40), sporco * k * np.clip(.50 * rampa(t.piega[q], .15, 1.1) + .42 * rampa(t.solco[q] + .5 * n2, .15, 1.1) + .30 * rampa(n2 + .6 * n3, .18, .5), 0, .8))      # sporco nelle pieghe e a macchie
            a, _, _ = celle(P, 820, s.seme + 6); g = fbm(P, 900, 2, seme=s.seme + 7); poro = rampa(a, .34, .08); t.col[q] = c * (1 + k * (.16 * n3 + .13 * g - .16 * poro))[:, None]; t.h[q] += k * (.00005 * g - .00007 * poro + .00006 * fbm(P, 480, 2, seme=s.seme + 3) + .00014 * n2); t.ruv[q] += k * (.14 * n2 + .06 * n3 + .08 * poro)

        s.raccorda()

    def raccorda(s, lontano=.06):
        """Testa, collo e corpo sono pezzi di persone e atlanti diversi: dove si toccano, il tono basso di uno scivola in quello dell'altro."""
        z = s.m.punti['Neck'][2]; G = []
        for t in s.tele.values():
            basso = t.sfoca(lab(t.col), 9, np.maximum(t.pelle, 1e-3)) if (t.pelle > .5).any() else None
            for i in np.unique(t.src): q = np.flatnonzero((t.src == i) & (t.pelle > .6) & (np.abs(t.P[:, 2] - z) < .16) & (np.abs(t.P[:, 0]) < .17)); G += [(t, q, basso[q])] if len(q) > 200 else []
        su = []
        for t, q, c in G:
            altri = [(o.P[k], b) for o, k, b in G if k is not q]
            if not altri: continue
            A, B = (np.concatenate(x) for x in zip(*altri)); d, j = cKDTree(A).query(t.P[q], distance_upper_bound=.004); k = np.isfinite(d)
            if k.sum() < 30: continue
            d, i = cKDTree(t.P[q][k]).query(t.P[q], k=min(48, int(k.sum())), distance_upper_bound=lontano); ok = np.isfinite(d); w = np.where(ok, np.exp(-(np.where(ok, d, 0) / .02) ** 2) + 1e-4, 0); D = (B[j[k]] - c[k])[np.where(ok, i, 0)]; su.append((t, q, .5 * (D * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-9)[:, None] * rampa(np.where(ok[:, 0], d[:, 0], 1), lontano, 0)[:, None]))
        for t, q, D in su: t.col[q] = da_lab((lab(t.col[q]) + D).astype(np.float32))

    def vene(s, forza=1., mani=True):
        p = s.m.punti; oz = s.occhi_z; y = p['LMouthCorner'][1]; R, D, l, r = [], [], [], []
        for x in (1, -1):
            for a, d, ll, rr in (((.066, y + .055, oz + .012), (0, -.35, 1), .065, .00105), ((.058, y + .03, oz + .03), (-.5, -.2, 1), .05, .0009), ((.014, y - .01, oz + .025), (.15, 0, 1), .045, .0010), ((.05, y + .095, p['Neck'][2] - .01), (.1, -.15, 1), .10, .0016), ((.03, y + .06, p['Neck'][2] - .025), (.3, 0, 1), .09, .0013), ((.055, y + .035, oz - .03), (-.6, -.4, -.5), .035, .0007), ((.045, y + .02, oz - .055), (-.1, -.2, -1), .03, .0007)):
                R.append((a[0] * x, a[1], a[2])); D.append((d[0] * x, d[1], d[2])); l.append(ll); r.append(rr)
            if mani:
                q = 'L' if x > 0 else 'R'; h, f = p[f'{q} Hand'], p[f'{q} Finger21']; d = f - h; dorso = s.dorso(q)
                for j in range(3): R.append(h + dorso * .03 + np.cross(unita(d), dorso) * .012 * (j - 1)); D.append(d); l.append(.075); r.append(.0014)
                g = p[f'{q} Forearm'] - h
                for j in range(3): R.append(h + dorso * .02 * (j - 1) + np.cross(unita(d), dorso) * .03 * (1 if j != 1 else -1)); D.append(g); l.append(.18); r.append(.0016)
        F = [s.sup.rami([a], [b], c, e, seme=s.seme * 100 + i, prob=.03 if c < .1 else .02, quanti=26) for i, (a, b, c, e) in enumerate(zip(R, D, l, r))]; F, N, G = (np.concatenate(x) for x in zip(*F))
        s.traccia(F, N, G, rgb(74, 78, 98), forza)

    def traccia(s, F, N, G, colore, forza, alone=.12):
        for t in s.tele.values():
            d, j, ok = vicino_a(t, F, N, .0055); q = np.flatnonzero(ok & (t.pelle > .3))
            if not len(q): continue
            x = d[q] / G[j[q]]; k = t.pelle[q] * forza * (.55 + .9 * fbm(t.P[q], 34, 2, seme=s.seme + 40)); t.col[q] = mischia(t.col[q], colore, np.clip(k * (.40 * np.exp(-x * x * .8) + alone * np.exp(-x * x * .12)), 0, .75)); t.h[q] += .00022 * np.exp(-x * x * .7) * np.clip(t.G['mano'][q] + t.G['avambraccio'][q], 0, 1)

    def infezione(s, c, lungo=.2):
        """Vene annerite che partono da una ferita e risalgono, pelle grigia attorno."""
        n = s.sup.N[s.sup.vicino(c)].astype(float); su = -s.giu_qui(c, n); w = np.cross(n, su); D = [su * np.cos(a) + w * np.sin(a) for a in np.linspace(-1.5, 1.5, 9)] + [-su + w * .4, -su - w * .5]; F, N, G = s.sup.rami([c + d * .012 for d in D], D, lungo, .0021, seme=s.seme + 45, prob=.03, quanti=120); s.traccia(F, N, G, rgb(44, 26, 44), 2.1, .26); s.livido(c, .055, .9)

    def livido(s, c, r, forza=1.):
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < r * 1.8).all(1) & (t.pelle > .3))
            if len(q): P = t.P[q]; e = np.linalg.norm(P - c, axis=1) / r + .9 * fbm(P, 1.3 / r, 4, seme=s.seme + 46) + .35 * fbm(P, 150, 3, seme=s.seme + 47); t.col[q] = mischia(t.col[q], rgb(118, 108, 66), .40 * forza * rampa(e, 1.25, .8) * t.pelle[q]); t.col[q] = mischia(t.col[q], rgb(76, 46, 72), .62 * forza * rampa(e, .98, .3) * t.pelle[q])

    def piedi(s):
        """Piedi e gambe di chi e' morto da ore: il sangue e' sceso li', sotto e' sporco di pavimento."""
        for t in s.tele.values():
            q = np.flatnonzero((t.P[:, 2] < .55) & (t.pelle > .3))
            if not len(q): continue
            P = t.P[q]; a, b, c = fbm(P, 26, 4, seme=s.seme + 48), fbm(P, 110, 4, seme=s.seme + 49), fbm(P, 420, 3, seme=s.seme + 50); z = rampa(P[:, 2], .52, .04); t.col[q] = mischia(t.col[q], rgb(88, 56, 78), z * .60 * rampa(a + .4 * b, -.25, .3)); t.col[q] = mischia(t.col[q], rgb(56, 45, 36), np.clip(.85 * rampa(P[:, 2] + .03 * a, .035, .006) + .45 * rampa(P[:, 2], .12, .02) * rampa(b + .5 * c, -.05, .3) + .35 * rampa(t.piega[q], .3, 1.2) * rampa(P[:, 2], .13, .05), 0, .9)); t.ruv[q] = np.maximum(t.ruv[q], .6)

    # ---- viso ----
    def viso(s, occhiaie=1., guance=1., labbra=1., naso=1.):
        if 'testa' not in s.tele: return
        t = s.tele['testa']; q = np.flatnonzero(t.pelle + (t.orig[:, 1] > 12) * (~t.dentro) * (t.occhio == 0) > .05); P, N = t.P[q], t.N[q]; p = s.m.punti; c = t.col[q]; M = s.bocca_c; W = storto(P, .0025, 130, 2, 11 + s.seme); n1, n2 = fbm(P, 70, 4, seme=s.seme + 60), fbm(P, 330, 3, seme=s.seme + 61); davanti = rampa(-N[:, 1], -.1, .35)
        for l in 'LR':
            e = p['occhio' + l]; x = 1 if l == 'L' else -1; d = np.linalg.norm((W - (e + [-.002 * x, 0, -.004])) / [1.12, 1.3, .95], axis=1); C = p[l + 'Eye']; orlo = np.linalg.norm(P - C, axis=1) - s.raggio_occhio
            c = mischia(c, rgb(88, 63, 66), davanti * occhiaie * .64 * rampa(d + .005 * n1, .035, .0165)); c = mischia(c, rgb(56, 37, 38), davanti * occhiaie * .52 * rampa(d + .004 * n1, .0225, .0135))   # occhiaie
            ru = creste(P * [.35, 1, 1], 620, 2, seme=s.seme + 63); vicino = rampa(d, .026, .015) * davanti; c = mischia(c, c * .55, .5 * vicino * rampa(ru, .45, .85)); t.h[q] -= .00016 * vicino * rampa(ru, .4, .9)      # grinze
            c = mischia(c, rgb(74, 52, 54), davanti * .62 * rampa(orlo, .0065, .0035) * (d < .024)); c = mischia(c, rgb(92, 44, 44), davanti * .22 * rampa(orlo + .002 * n1, .0055, .002) * (d < .03)); c = mischia(c, rgb(110, 28, 26), davanti * .75 * rampa(orlo, .0017, .0006) * (d < .03) * (.7 + n2))     # bordo delle palpebre arrossato
            z = np.linalg.norm((P - [(.052 * x), M[1] + .03, M[2] + .022]) / [.02, .035, .024], axis=1); c = mischia(c, rgb(84, 70, 62), guance * .40 * rampa(z + .3 * n1, 1.25, .3))       # guance scavate
            z = np.linalg.norm((P - [(.067 * x), e[1] + .045, e[2] + .018]) / [.02, .022, .024], axis=1); c = mischia(c, rgb(92, 74, 74), guance * .34 * rampa(z + .3 * n1, 1.2, .3))      # tempie
        z = np.linalg.norm((P - p['MNose']) / [.02, .022, .014], axis=1); c = mischia(c, rgb(104, 62, 72), naso * .42 * rampa(z + .4 * n1, 1.25, .3))    # punta del naso livida
        z = rampa(np.abs(P[:, 0]), .072, .082) * (P[:, 2] > M[2]) * (P[:, 2] < s.occhi_z + .03); c = mischia(c, rgb(98, 58, 72), .55 * z * (.7 + n1))   # orecchie
        # labbra: rosso dell'originale attorno alla bocca -> scure, secche, spaccate
        lb = (rampa(t.orig[q, 1] - np.average(t.orig[t.pelle > .5, 1]), 1.5, 6) * rampa(np.linalg.norm((P - M - [0, -.008, 0]) / [.034, .05, .017], axis=1), 1.05, .8)).astype(np.float32); t.labbra = np.zeros(t.n, np.float32); t.labbra[q] = lb; lb = t.labbra = t.sfoca(t.labbra, 2.2); lb = lb[q]
        crepe = creste(P, (430, 60, 120), 3, seme=s.seme + 70); c = mischia(c, rgb(88, 54, 56), labbra * lb * .82); c = mischia(c, rgb(38, 14, 14), labbra * lb * .85 * rampa(crepe, .55, .8)); c = mischia(c, rgb(150, 128, 116), labbra * lb * .4 * rampa(n2, .12, .4))
        t.col[q] = c; t.h[q] += lb * (-.00035 * rampa(crepe, .45, .85) + .0001 * n2); t.ruv[q] = mischia(t.ruv[q], .62, lb)

    def dentro_bocca(s, sangue=.8):
        if 'testa' not in s.tele: return
        t = s.tele['testa']; q = np.flatnonzero(t.dentro); l, a, b = t.orig[q].T; dente = rampa(l, 38, 58) * rampa(a, 22, 12); P = t.P[q]; n = fbm(P, 240, 3, seme=s.seme + 80); c = t.col[q]; m = mischia(c * [.62, .55, .55], rgb(62, 34, 40), np.full(len(q), .45)); d = c * np.array([.92, .76, .50]) * (1 + .4 * n[:, None]); t.col[q] = mischia(m, d, dente); t.nx[q] *= .4; t.ny[q] *= .4; n2 = fbm(P, 90, 3, seme=s.seme + 81)
        s.sparge(t, sangue * np.where(dente > .5, np.clip(.06 + 1.1 * n + 1.3 * n2 + .7 * rampa(l, 66, 46), 0, 1.2), np.clip(.75 + 1.2 * n, 0, 1.6)), .35, q=q); t.h[q] = 0; t.ruv[q] = .95 - .52 * dente; luce = s.luce_bocca(P); t.col[q] *= (dente * (.35 + .65 * luce) + (1 - dente) * (.10 + .45 * luce))[:, None]

    def luce_bocca(s, P): return rampa(P[:, 1] - s.bocca_c[1], .022, -.006)      # chiaro sui denti davanti, nero in fondo

    def occhi(s, velo=(.7, .5), rosso=(1., 1.), macchia=(0, 0), iride=None):
        """Cornea opaca, sclera ingiallita con venuzze; `macchia`: sangue sotto la congiuntiva. Primo valore: occhio destro."""
        if 'testa' not in s.tele: return
        t = s.tele['testa']; p = s.m.punti
        for k, l in ((1, 'R'), (2, 'L')):
            q = np.flatnonzero(t.occhio == k)
            if not len(q): continue
            C = p[l + 'Eye']; e = unita(t.P[q] - C); d0 = np.linalg.norm(t.U[q] - [.2635, .068], axis=1); asse = unita(e[d0 < .006].mean(0)); th = np.degrees(np.arccos(np.clip(e @ asse, -1, 1))); su = unita(np.array([0, 0, 1.]) - asse * asse[2]); de = np.cross(asse, su); x, y = e @ de, e @ su; fi = np.arctan2(y, x)
            r = th / 24.; e = e.astype(np.float32); A = np.stack([np.cos(fi), np.sin(fi), r * .35], 1).astype(np.float32); n, n2 = fbm(e, 9, 4, seme=s.seme + 90 + k), fbm(e, 34, 3, seme=s.seme + 92 + k); raggi = fbm(A * [1, 1, .4], 13, 3, seme=s.seme + 96 + k)
            sc = mischia(np.tile(rgb(150, 138, 112), (len(q), 1)), rgb(120, 78, 62), .7 * rampa(r + .3 * n, 1.5, 2.7)); sc *= (1 + .5 * n2)[:, None]; v = creste(storto(A, .07, 6, 3, 5 + k), (7.5, 7.5, 3.2), 4, .55, s.seme + 94 + k); v2 = creste(storto(A, .05, 9, 3, 15 + k), (17, 17, 6), 3, .55, s.seme + 98 + k)
            sc = mischia(sc, rgb(122, 50, 40), rosso[k - 1] * .5 * rampa(r + .5 * n, 1.5, 2.6)); sc = mischia(sc, rgb(118, 22, 20), rosso[k - 1] * np.clip(.9 * rampa(v, .66, .9) + .5 * rampa(v2, .7, .95), 0, 1) * rampa(r, 1.05, 1.7))
            if macchia[k - 1]: sc = mischia(sc, rgb(58, 6, 8), .90 * (.8 + .6 * n2) * rampa(x * macchia[k - 1] + .35 * n, .12, .3) * rampa(r, 1.0, 1.15))
            ir = np.tile(rgb(*(iride or (112, 116, 108))), (len(q), 1)) * (.62 + 1.1 * np.clip(raggi + .25, 0, 1) + .35 * rampa(r, .45, .8))[:, None]; pu = rampa(r + .05 * n, .54, .40); ir = mischia(ir, rgb(14, 15, 17), pu * .95); ir = mischia(ir, rgb(30, 32, 34), .75 * rampa(r, .78, 1.0))
            ir = mischia(ir, rgb(146, 154, 150), velo[k - 1] * np.clip(.62 + 1.1 * n + .35 * n2 + .2 * rampa(r, .2, .8), 0, 1)); c = mischia(ir, sc, rampa(r + .05 * n2, .94, 1.14)); t.col[q] = c * (1 - .55 * rampa(y, .10, .5))[:, None] * (1 - .25 * rampa(y, -.25, -.6))[:, None]; t.ruv[q] = .15 + .22 * velo[k - 1] * np.clip(.6 + n, 0, 1); t.nx[q] = t.ny[q] = 0; t.h[q] = .00002 * n2

    # ---- mani ----
    def dorso(s, l):
        p = s.m.punti; a, b, c = p[f'{l} Finger2'], p[f'{l} Finger21'], p[f'{l} Finger22']; u = unita(b - a); g = unita(c - b); d = u - g; d = d - u * (d @ u); m = unita(np.cross(p[f'{l} Finger1'] - p[f'{l} Hand'], p[f'{l} Finger4'] - p[f'{l} Hand'])); return m if m @ d > 0 else -m

    def punte(s, l):
        """Per ogni dito: (nocca dell'ultima falange, punta, dorso)."""
        p = s.m.punti; R = []
        for k in range(5): n = f'{l} Finger{k}2'; i = s.m.nomi.index('Bip01 ' + n); a = p[n]; b = np.asarray(s.m.code[i]); u = unita(a - p[f'{l} Finger{k}1']); b = a + u * .024 if np.linalg.norm(b - a) < .01 or np.linalg.norm(b - a) > .04 else b; q = [t.P[(t.G['mano'] > .5)] for t in s.tele.values() if (t.G['mano'] > .5).any()][0]; w = (q - a) @ u; f = np.linalg.norm(q - a - w[:, None] * u, axis=1); w = w[(f < .012) & (w > 0) & (w < .045)]; b = a + u * (w.max() if len(w) else .022); d = s.dorso(l); d = unita(d - u * (d @ u)) if k else unita(np.cross(u, np.cross(d, u)) + .9 * unita(p[f'{l} Finger1'] - p[f'{l} Finger0']) * 0); R.append((a, b, d))
        return R

    def mani(s, sporco=1., sangue=(1., 1.), secco=.55, unghie=1.):
        """sangue: (destra, sinistra)."""
        t = next((t for t in s.tele.values() if (t.G['mano'] > .5).any()), None)
        if t is None: return
        n1, n2 = fbm(t.P, 55, 4, seme=s.seme + 110), fbm(t.P, 230, 4, seme=s.seme + 111); m = t.G['mano'] * t.pelle; s.vela(t, rgb(96, 82, 78), m * .22 * sporco * rampa(n1 + n2 * .6, -.15, .35)); z = np.zeros(t.n, np.float32)
        for l, x, quanto in (('R', t.P[:, 0] < 0, sangue[0]), ('L', t.P[:, 0] > 0, sangue[1])):
            D = s.dorso(l); p = s.m.punti; polso, medio = p[f'{l} Hand'], p[f'{l} Finger21']; A = unita(medio - polso); lungo = (t.P - polso) @ A / np.linalg.norm(medio - polso); palmo = -(t.N @ D); W = t.P - A * ((t.P - polso) @ A)[:, None] * .8; strie = fbm(W, 260, 3, seme=s.seme + 115)
            k = x * m; z += k * quanto * 1.7 * rampa(.50 * lungo + .30 * palmo + 1.15 * n1 + .55 * n2 + .55 * strie, .34, 1.02) * np.clip(.8 + 1.5 * n2 + .9 * strie, .1, 1.5); z += k * quanto * .20 * rampa(lungo + .9 * n1, .1, .8)
        nocche = rampa(creste(t.P, 420, 2, seme=s.seme + 117), .4, .85) * m; s.vela(t, rgb(70, 48, 44), nocche * .35 * sporco); s.sparge(t, z, np.clip(secco + n2 * .6, 0, 1))
        for l, x in (('R', t.P[:, 0] < 0), ('L', t.P[:, 0] > 0)):
            for a, b, d in s.punte(l):
                u = unita(b - a); q = np.flatnonzero(x & (t.G['mano'] > .5)); r = t.P[q] - b; w = r @ u; la = np.cross(u, d); y = r @ la; su = t.N[q] @ d; k = rampa(w, -.0125, -.0105) * rampa(np.abs(y), .0062, .005) * rampa(su, .35, .6) * (w < .003); t.col[q] = mischia(t.col[q], rgb(104, 82, 78) * (1 + .5 * n2[q])[:, None], k * .72 * unghie); t.col[q] = mischia(t.col[q], rgb(30, 14, 12), unghie * .9 * np.clip(k * rampa(w, -.0035, -.0015) + rampa(su, .2, .45) * np.exp(-((np.abs(y) - .0056) / .0009) ** 2) * rampa(w, -.0125, -.0105) * (w < .001) * .7 + rampa(su, .3, .5) * np.exp(-((w + .0118) / .0009) ** 2) * (np.abs(y) < .0056) * .6, 0, 1)); t.ruv[q] = mischia(t.ruv[q], .42, k)

    # ---- ferite e sangue ----
    def tocca(s, p, verso):
        """Punto del corpo colpito da un raggio che parte da p + verso*0,3 e torna indietro. Ritorna (punto, normale)."""
        v = unita(np.asarray(verso, float)); o, k = s.sup.cade(np.asarray(p, float) + v * .3, -v, .6); c = o[0] if k[0] else np.asarray(p, float); i = s.sup.vicino(c); j = s.sup.albero.query_ball_point(s.sup.P[i], .012); return s.sup.P[i].astype(float), unita(s.sup.N[j].astype(float).mean(0))

    def morso(s, p, verso, asse, a=.025, b=.019, strappo=1., gocce=14, lungo=(.06, .30), quanto=1., secco=.15, denti=1.):
        """Un morso (o uno squarcio, con denti=0): due archi di denti, carne strappata al centro, bordo gonfio, livido attorno, sangue che scende."""
        c, n = s.tocca(p, verso); u = np.asarray(asse, float); u = unita(u - n * (u @ n)); w = np.cross(n, u); s.ferita = c
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < .085).all(1)); q = q[(t.N[q] @ n > .1) & (np.abs((t.P[q] - c) @ n) < .04)]
            if not len(q): continue
            P = t.P[q]; W = storto(P, .0035, 95, 3, s.seme + 130); r = W - c; x, y = r @ u / a, r @ w / b; e = np.hypot(x, y); g = np.degrees(np.arctan2(y, x)); n1, n2 = fbm(P, 110, 4, seme=s.seme + 131), fbm(P, 420, 3, seme=s.seme + 132); pe = np.where(t.stoffa[q], 0, 1.)
            n0 = fbm(P, 44, 3, seme=s.seme + 133); lv = pe * rampa(e + .55 * n1, 2.7, 1.0); col = t.col[q]; col = mischia(col, rgb(122, 104, 58), .38 * lv); col = mischia(col, rgb(76, 34, 52), .75 * rampa(e + .7 * n1 + .4 * n0, 2.0, .9) * pe); col = mischia(col, rgb(98, 26, 28), .75 * rampa(e + .3 * n1, 1.35, .95) * pe)
            f = e + .55 * n0 + .22 * n1 + .08 * n2; ca = rampa(f, .93, .84) * strappo * pe; R = np.stack([(P - c) @ u, (P - c) @ w, (P - c) @ n], 1).astype(np.float32); fibre = creste(storto(R, .004, 70, 3, 3), (55, 330, 330), 3, .45, s.seme + 135); grumi = fbm(R, 170, 4, seme=s.seme + 136)
            carne = mischia(np.tile(rgb(82, 14, 14), (len(q), 1)), rgb(128, 46, 38), rampa(fibre + .5 * grumi, .25, .9)); carne = mischia(carne, rgb(176, 132, 84), .75 * rampa(f, .68, .86) * rampa(grumi + .3 * n1, -.02, .16)); carne = mischia(carne, rgb(26, 4, 5), .9 * rampa(f + .8 * grumi, .60, .15)); col = mischia(col, carne, ca)
            bo = np.exp(-((f - .97) / .075) ** 2) * strappo * pe; col = mischia(col, rgb(142, 92, 78), .55 * bo * pe); hh = -.0036 * ca + ca * (.0016 * fbm(R, 130, 2, seme=s.seme + 138) + .00035 * fibre + .0003 * grumi) + .0011 * bo * (1 + n1); dn = np.zeros(len(q), np.float32)
            for v0 in (90, 270):
                for j in range(8):
                    ag = np.radians(v0 + (j - 3.5) * 17.5 + 3 * np.sin(j * 7.3 + s.seme)); ra = 1.30 + .07 * np.sin(j * 3.1 + s.seme); X, Y = ra * np.cos(ag) * a, ra * np.sin(ag) * b; ta = np.arctan2(np.cos(ag) * b, -np.sin(ag) * a); dx, dy = r @ u - X, r @ w - Y; k = .0025 * (1.15 if j in (2, 3, 4, 5) else .85); dn = np.maximum(dn, denti * np.exp(-(((dx * np.cos(ta) + dy * np.sin(ta)) / k) ** 2 + ((-dx * np.sin(ta) + dy * np.cos(ta)) / (k * .55)) ** 2)) * (.6 + .4 * np.sin(j * 5.7 + s.seme * 1.3) ** 2))
            col = mischia(col, rgb(38, 6, 8), .95 * np.clip(dn * 1.4, 0, 1) * (1 - ca) * pe); hh -= .0013 * dn * (1 - ca); t.col[q] = col; t.h[q] += hh * pe; t.ruv[q] = mischia(t.ruv[q], np.clip(.36 + .3 * grumi, .2, .6), np.clip(ca + dn * .8, 0, 1)); basso = rampa((P - c) @ s.giu_qui(c, n), -b * .6, b * .9)
            s.sparge(t, quanto * (1.25 * rampa(e + 1.0 * n0 + .8 * n1 + .5 * n2 - .45 * basso, 1.30, .75) * rampa(n1 + n2 * .5 + .3 * basso, -.18, .22) * (1 - .75 * ca) + .5 * ca * rampa(n1 + .5 * n0, .02, .3)), secco + .5 * rampa(fbm(P, 60, 2, seme=s.seme + 137), -.05, .3), q=q)
        g = np.random.default_rng(s.seme * 17 + 3); d = s.giu_qui(c, n); l = np.cross(n, d); f = g.uniform(0, 2 * np.pi, gocce); f += np.pi * (np.cos(f) / a * (u @ d) + np.sin(f) / b * (w @ d) < 0); S0 = c + .85 * ((np.cos(f) * a)[:, None] * u + (np.sin(f) * b)[:, None] * w); k = (S0 - c) @ l / max(a, b); s.colature(S0, g.uniform(*lungo, gocce) * (1 - .5 * np.abs(k)), np.exp(g.uniform(np.log(.0008), np.log(.0030), gocce)), secco=secco, quanto=quanto, seme=s.seme * 31 + 7); return c, n

    def giu_qui(s, c, n): d = s.sup.giu[s.sup.vicino(c)].astype(float); return unita(d - n * (d @ n))

    def colature(s, partenze, lunghezze, raggi, secco=.2, quanto=1., seme=0, onda=.35):
        """Rivoli che scendono da ogni partenza; sulla stoffa il sangue si allarga."""
        F, N, R, E, J = s.sup.scorri(partenze, lunghezze, raggi, seme=seme, onda=onda); g = np.random.default_rng(seme + 9); mio = g.uniform(-.12, .25, J.max() + 1)
        for t in s.tele.values():
            d, j, ok = vicino_a(t, F, N, .0125, .15); q = np.flatnonzero(ok)
            if not len(q): continue
            j = j[q]; P = t.P[q] + .0007 * np.stack([fbm(t.P[q], 150, 2, seme=seme + 140 + i) for i in range(3)], 1); d = np.linalg.norm(P - F[j], axis=1)
            for v in (-1, 1): k = np.clip(j + v, 0, len(F) - 1); k = np.where(J[k] == J[j], k, j); A = F[k] - F[j]; h = np.clip(((P - F[j]) * A).sum(1) / np.maximum((A * A).sum(1), 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(P - F[j] - A * h[:, None], axis=1))
            r = R[j]; eta = E[j]; fine = rampa(eta, .90, 1.0) * rampa(eta, 1.0, .985); n = fbm(t.P[q], 260, 3, seme=seme + 144); x = d / (r * (1 + .5 * fine)); pelle = rampa(x, 1.04, .84) * (.32 + .38 * rampa(x, .4, .95) + .55 * rampa(eta, .3, 0) + .6 * rampa(eta, .6, 1) * np.sqrt(np.clip(1 - x * x, 0, 1)) + .9 * fine) * (.8 + 1.0 * n) * (1 + .22 * np.clip(t.piega[q], -1, 1)); xs = d / (r * 2.4 + .0035 * n); st = rampa(xs, 1.05, .55) * (.7 + .7 * n)
            s.sparge(t, quanto * np.where(t.stoffa[q], st * 1.1, pelle * 1.5), secco + mio[J[j]] + .3 * eta + .5 * fbm(t.P[q], 40, 2, seme=seme + 146), .0003, q=q)
        return F, N, R

    def imbratta(s, tele, centro, raggi, quanto=1.2, secco=.3, soglia=(.30, .85), giu=1.6, seme=0, solo_pelle=False):
        """Sangue spalmato attorno a un punto: piu' in basso che in alto, a chiazze."""
        for t in tele:
            q = np.flatnonzero((np.abs(t.P - centro) < np.max(raggi) * 2.6).all(1))
            if not len(q): continue
            P = storto(t.P[q], .004, 80, 2, seme + 150); r = (P - centro) / raggi; r[:, 2] *= np.where(r[:, 2] < 0, 1 / giu, 1.25); d = np.linalg.norm(r, axis=1); a, b, c = fbm(t.P[q], 38, 4, seme=seme + 151), fbm(t.P[q], 150, 4, seme=seme + 152), fbm(t.P[q] * [1, 1, .35], 420, 3, seme=seme + 153); v = rampa(1.25 - d + .75 * a + .5 * b + .22 * c, *soglia); s.sparge(t, quanto * v * (.35 + .9 * np.clip(.5 + 1.2 * a + b, 0, 1.4)) * (1 - .8 * t.capello[q]) * ~(t.dentro[q] | (t.occhio[q] > 0) | (solo_pelle & t.stoffa[q])), secco + .9 * fbm(t.P[q], 65, 3, seme=seme + 154), q=q)

    def sangue_bocca(s, quanto=1., secco=.75, storta=.4, sbavo=.8, gocce=7, lungo=(.03, .17), sopra=.35):
        """Sangue attorno alla bocca: crosta secca a chiazze piu' da un lato (`storta` -1..1, + = sinistra del personaggio), una sbavatura sulla guancia, pochi rivoli diversi."""
        if 'testa' not in s.tele: return
        t = s.tele['testa']; M = s.bocca_c; q = np.flatnonzero((np.abs(t.P - M) < .11).all(1) & ~t.dentro & (t.occhio == 0)); P = t.P[q]; W = storto(P, .0045, 70, 3, s.seme + 200) - M; n1, n2, n3 = fbm(P, 42, 4, seme=s.seme + 201), fbm(P, 150, 4, seme=s.seme + 202), fbm(P * [1, 1, .28], 460, 3, seme=s.seme + 203); g = np.sign(storta) or 1; v = np.full(len(q), -1., np.float32)
        for c, r, f in (((.005 * storta * 2, -.004, -.013), (.022, .03, .011), 1.), ((.026 * g, .004, -.007), (.012, .03, .016), .95), ((-.026 * g, .004, -.008), (.008, .03, .011), .8), ((.013 * storta * 2, -.002, -.036), (.017, .03, .017), .9), ((.004 * g, -.006, .013), (.018, .03, .008), sopra)): v = np.maximum(v, f - np.linalg.norm((W - c) / r, axis=1) * .62)
        u = unita(np.array([.8 * g, .5, .25])); a = W - np.array([.030 * g, .006, -.004]); l = a @ u; f = np.linalg.norm(a - l[:, None] * u, axis=1); st = fbm(P - (P @ u)[:, None] * u * .9, 330, 3, seme=s.seme + 204); v = np.maximum(v, sbavo * (.75 * rampa(l, -.008, .004) * rampa(l, .062, .006) * rampa(f, .021, .004) + .85 * st - .22))
        k = rampa(v + .62 * n1 + .42 * n2 + .22 * n3, .18, .78); a, b, _ = celle(P, 640, s.seme + 9); k *= 1 - .55 * rampa(b - a, .16, .03) * rampa(n2, -.1, .25); s.sparge(t, quanto * k * (.30 + 1.25 * np.clip(.42 + n1 + .8 * n2 + .5 * np.maximum(v, 0), 0, 1.5)) * (1 - .8 * t.capello[q]), secco + .8 * fbm(P, 60, 3, seme=s.seme + 206), q=q)
        s.sparge(t, quanto * t.labbra[q] * rampa(fbm(P, 75, 3, seme=s.seme + 205) + 6 * (M[2] - .004 - P[:, 2]) + 5 * g * P[:, 0], -.02, .22) * np.clip(.35 + 1.5 * fbm(P, 230, 4, seme=s.seme + 207), 0, 1.2), .6, q=q); r = np.random.default_rng(s.seme * 7 + 1); k = np.clip(r.normal(.35 * storta, .55, gocce), -1, 1); S0 = M + np.stack([k * .025, np.full(gocce, -.012) + .009 * k * k, -.008 + .006 * k * k - .004 * r.random(gocce)], 1); s.colature(S0, r.uniform(0, 1, gocce) ** 1.6 * (lungo[1] - lungo[0]) + lungo[0], np.exp(r.uniform(np.log(.0007), np.log(.0024), gocce)), secco=.35, quanto=quanto, seme=s.seme * 13 + 5)

    def bagna(s, centro, quanti=40, sparso=.02, lungo=(.08, .35), largo=.011, quanto=1.4, secco=.45, seme=0, soglia=.40, cade=False, onda=.35, sfuma=.13):
        """Stoffa che si e' bevuta il sangue: tanti rivoli partono da `centro`, si uniscono in alto e si separano in basso; dove passano la stoffa s'inzuppa. `cade`: prima cadono dritti (dal mento al petto)."""
        g = np.random.default_rng(seme + 500); S0 = np.asarray(centro, float) + g.normal(0, 1, (quanti, 3)) * sparso
        if cade: o, k = s.sup.cade(S0); S0 = o[k]
        if not len(S0): return
        l = lungo[0] + (lungo[1] - lungo[0]) * g.random(len(S0)) ** 1.8; F, _, _, E, _ = s.sup.scorri(S0, l, .002, seme=seme + 501, onda=onda, passo=.003); w = .26 + 1.05 * np.clip(1 - E, 0, 1) ** .8; A = cKDTree(F); lo, hi = F.min(0) - .06, F.max(0) + .06
        for t in s.tele.values():
            q = np.flatnonzero(t.stoffa & ((t.P > lo) & (t.P < hi)).all(1))
            if not len(q): continue
            P = t.P[q]; W = storto(P, .006, 45, 3, seme + 502); d, j = A.query(W, k=min(14, len(F)), distance_upper_bound=largo * 3.2, workers=2); ok = np.isfinite(d); i = np.where(ok, j, 0); v = 1 - np.exp(-(np.exp(-.5 * (np.where(ok, d, 1) / (largo * (1.15 - .80 * E[i]))) ** 2) * np.where(ok, w[i], 0)).sum(1) / 2.4); k = v > .02; q, P, v = q[k], P[k], v[k]
            if not len(q): continue
            G = s.sup.giu[s.sup.vicino(P[::97].mean(0) if len(P) > 97 else P[0])]; Q = P - (P @ G)[:, None] * G * .82; a, b, c, e = fbm(P, 24, 4, seme=seme + 503), fbm(Q, 85, 4, seme=seme + 504), fbm(P, 190, 4, seme=seme + 505), fbm(P, 640, 3, seme=seme + 506); gia = 1 - np.clip(t.sangue[q] * 1.6, 0, 1); f = v + .30 * a + .26 * b + .16 * c + .10 * e; m = rampa(f, soglia, soglia + sfuma)
            t.col[q] *= np.exp(-K_SECCO * (.13 * gia * rampa(f, soglia - .17, soglia - .01) * (1 - m))[:, None]); grumi = rampa(f + .5 * a + .35 * c, .62, 1.15); orlo = np.exp(-((f - soglia - .07) / .045) ** 2) * gia      # alone di siero, grumi quasi neri dove ne e' passato tanto, orlo asciutto
            s.sparge(t, quanto * m * (.27 + .60 * rampa(f + .22 * t.solco[q] + .3 * c, soglia + .03, soglia + .46) + .8 * grumi + .20 * np.clip(b + .8 * c + .5 * e, -.5, .6) + .18 * orlo), np.clip(secco + .8 * a + .6 * c + .35 * orlo, 0, 1), q=q)

    def ditate(s, p, verso, giu, lungo=.12, dita=4, quanto=.8, secco=.55, passo_dita=.019, seme=0):
        """Dita insanguinate trascinate sulla stoffa: strisce quasi parallele che si scaricano."""
        c, n = s.tocca(p, verso); u = np.asarray(giu, float); u = unita(u - n * (u @ n)); w = np.cross(n, u); g = np.random.default_rng(seme + 520); x0 = (np.arange(dita) - (dita - 1) / 2) * passo_dita + g.normal(0, .0025, dita); y0 = g.uniform(-.018, .018, dita); lu = lungo * g.uniform(.55, 1.1, dita)
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < lungo + .05).all(1)); q = q[t.N[q] @ n > .1]
            if not len(q): continue
            r = storto(t.P[q], .004, 40, 2, seme + 521) - c; x, y = r @ w, r @ u; st = fbm(t.P[q] - (t.P[q] @ u)[:, None] * u * .93, 420, 3, seme=seme + 522); a = fbm(t.P[q], 90, 4, seme=seme + 523); z = np.zeros(len(q), np.float32)
            for i in range(dita): e = (y - y0[i]) / lu[i]; f = np.abs(x - x0[i] - .010 * e * (i - 1.5)) / (.0066 * (1 - .35 * np.clip(e, 0, 1))); z = np.maximum(z, rampa(f, 1.1, .6) * rampa(e, -.09, .0) * np.clip(1.15 - 1.0 * e + 1.1 * st + .8 * a - .5 * rampa(e, .1, .5), 0, 1.3) * rampa(e, 1.1, .8))
            s.sparge(t, quanto * z, secco, q=q)

    def strappo(s, p, verso, asse, a=.035, b=.012, seme=0, pelle=(112, 104, 94), sangue=.5, fili=34):
        """Stoffa lacerata: si vede la pelle sotto (scura ai bordi, in ombra), orlo rialzato e fili sfilacciati."""
        t = s.tele['corpo']; c, n = s.tocca(p, verso); u = np.asarray(asse, float); u = unita(u - n * (u @ n)); w = np.cross(n, u); q = np.flatnonzero((np.abs(t.P - c) < a * 2.2).all(1) & t.stoffa); q = q[t.N[q] @ n > .1]
        if not len(q): return
        P = t.P[q]; r = P - c; x, y = r @ u / a, r @ w / b; n1, n2, n3 = fbm(P, 60, 3, seme=seme + 540), fbm(P, 230, 4, seme=seme + 541), fbm(P, 520, 3, seme=seme + 542); e = np.hypot(x, y * (1 + .9 * x * x)) + .50 * n1 + .22 * n2; g = np.random.default_rng(seme + 543); buco = rampa(e, 1.0, .93); base = t.col[q].copy()
        pl = np.tile(rgb(*pelle), (len(q), 1)) * (1 + .5 * n2 + .35 * n3)[:, None]; pl = mischia(pl, rgb(84, 50, 58), .5 * rampa(n1 + .4 * n2, 0, .3)); pl *= (1 - .72 * rampa(e, .45, 1.0) - .25 * rampa(y, .0, -.9))[:, None]; t.col[q] = mischia(t.col[q], pl, buco); t.h[q] += -.0016 * buco + .0011 * np.exp(-((e - 1.06) / .07) ** 2); t.ruv[q] = mischia(t.ruv[q], .6, buco); t.nx[q] *= 1 - buco; t.ny[q] *= 1 - buco; t.pelle[q] = np.maximum(t.pelle[q], buco); t.stoffa[q] &= buco < .5
        t.col[q] = mischia(t.col[q], base * .45, .7 * np.exp(-((e - 1.08) / .05) ** 2)); X, Y = r @ u, r @ w; z = np.zeros(len(q), np.float32)
        for _ in range(fili): f = g.uniform(0, 2 * np.pi); p0 = np.array([np.cos(f) * a * .97, np.sin(f) * b * .97]); d = -p0 / np.linalg.norm(p0) + g.normal(0, .5, 2); d /= np.linalg.norm(d); l = g.uniform(.003, .011); h = (X - p0[0]) * d[0] + (Y - p0[1]) * d[1]; k = np.abs(-(X - p0[0]) * d[1] + (Y - p0[1]) * d[0] + .0009 * np.sin(h * 700 + f)); z = np.maximum(z, rampa(k, .00075, .0003) * (h > -.002) * rampa(h, l, l * .7))
        t.col[q] = mischia(t.col[q], base * 1.05, z * .85 * buco); t.h[q] += .0008 * z * buco
        if sangue: s.sparge(t, sangue * rampa(e + .8 * n1, 1.7, .7) * rampa(n2 + n1, -.1, .3), .6, q=q)

    def graffi(s, p, verso, asse, lungo=.09, seme=0, quanti=4, passo=.0115):
        """Unghiate quasi parallele."""
        c, n = s.tocca(p, verso); u = np.asarray(asse, float); u = unita(u - n * (u @ n)); w = np.cross(n, u); g = np.random.default_rng(seme + 560); G = [((i - (quanti - 1) / 2) * passo + g.normal(0, .0018), g.uniform(-.18, .18) * lungo, lungo * g.uniform(.55, 1.1), g.normal(0, .07), g.uniform(.0009, .0017)) for i in range(quanti)]
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < lungo).all(1) & (t.pelle > .3)); q = q[t.N[q] @ n > .05]
            if not len(q): continue
            P = t.P[q]; r = storto(P, .0022, 60, 3, seme + 561) - c; x, y = r @ w, r @ u; n1, n2 = fbm(P, 130, 4, seme=seme + 562), fbm(P, 480, 3, seme=seme + 563); f = np.full(len(q), 9., np.float32); k = np.zeros(len(q), np.float32)
            for x0, y0, l, a, h in G: e = np.abs(y - y0) / l; d = np.abs(x - x0 - a * (y - y0)) / (h * (1.15 - 1.4 * np.minimum(e, .5))); k = np.maximum(k, rampa(d, 1.15, .55) * rampa(e, .5, .42)); f = np.minimum(f, np.where(e < .55, d, 9))
            t.col[q] = mischia(t.col[q], rgb(118, 52, 50), .55 * np.exp(-(f / 3.6) ** 2) * (.7 + n1)); t.col[q] = mischia(t.col[q], rgb(70, 14, 14), k * .92); t.h[q] += -.0006 * k + .00025 * np.exp(-((f - 1.8) / .7) ** 2); s.sparge(t, k * (.35 + 1.1 * np.clip(.4 + n1 + n2, 0, 1)) + .5 * np.exp(-(f / 2.4) ** 2) * rampa(n1 + .6 * n2, .05, .3), .55, q=q)

    def abrasione(s, p, verso, raggi, seme=0):
        """Pelle grattata via dall'asfalto: strisce, carne viva a puntini, croste, sporco dentro."""
        c, n = s.tocca(p, verso); u = unita(s.giu_qui(c, n) + .4 * np.cross(n, s.giu_qui(c, n)))
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < np.max(raggi) * 1.7).all(1) & (t.pelle > .3)); q = q[t.N[q] @ n > -.1]
            if not len(q): continue
            P = t.P[q]; n1, n2, n3 = fbm(P, 40, 4, seme=seme + 570), fbm(P, 170, 4, seme=seme + 571), fbm(P, 560, 3, seme=seme + 572); S = P - (P @ u)[:, None] * u * .9; st = fbm(S, 300, 4, seme=seme + 573); e = np.linalg.norm((P - c) / np.asarray(raggi), axis=1) + .75 * n1 + .35 * n2; k = rampa(e, 1.1, .45); viva = k * rampa(st + .7 * n2 + .5 * k, .12, .45); crosta = k * rampa(n2 + .8 * n3 + .3 * st, .16, .42); t.col[q] = mischia(t.col[q], rgb(122, 70, 62), .55 * k); t.col[q] = mischia(t.col[q], rgb(104, 28, 24) * (1 + .8 * n3)[:, None], .85 * viva); t.col[q] = mischia(t.col[q], rgb(38, 15, 12), .85 * crosta); t.col[q] = mischia(t.col[q], rgb(30, 28, 27), .7 * k * rampa(fbm(P, 380, 2, seme=seme + 574), .26, .42)); t.h[q] += -.0004 * viva + .0005 * crosta + .00012 * n3 * k; t.ruv[q] = mischia(t.ruv[q], np.clip(.42 + .3 * crosta, .3, .75), viva)

    def segno(s, p, verso, su, largo, alto):
        """Dove c'era una piastra strappata via: rettangolo arrossato dal bordo netto."""
        c, n = s.tocca(p, verso); u = np.asarray(su, float); u = unita(u - n * (u @ n)); w = np.cross(u, n)
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < alto).all(1) & (t.pelle > .3)); q = q[t.N[q] @ n > .1]
            if len(q): r = t.P[q] - c; d = np.maximum(np.abs(r @ w) - largo / 2 + .02, 0); e = np.maximum(np.abs(r @ u) - alto / 2 + .02, 0); f = np.hypot(d, e) - .02; a = fbm(t.P[q], 60, 4, seme=s.seme + 580) + .5 * fbm(t.P[q], 260, 3, seme=s.seme + 581); t.col[q] = mischia(t.col[q], rgb(124, 62, 58), rampa(f, .0008, -.0015) * np.clip(.34 + .6 * a + .30 * np.exp(-(f / .004) ** 2), 0, .8))

    def buca(s, tela, c, raggi, seme=0):
        """Buco vero (trasparente) in un pezzo sottile, coi bordi sfilacciati: la mascherina lacerata."""
        t = s.tele.get(tela)
        if t is None: return
        P = t.P; e = np.linalg.norm((P - c) / np.asarray(raggi), axis=1); d = (e - 1) * np.mean(raggi) + .012 * fbm(P, 75, 3, seme=seme + 590) + .0022 * fbm(P * [1, .3, 1], 380, 2, seme=seme + 591); t.alfa = np.clip(.5 + d / (1.6 * np.maximum(t.su, t.sv)), 0, 1).astype(np.float32); t.col *= (1 - .5 * rampa(d, .003, .0))[:, None]
        for o in s.tele.values():
            if o is not t: k = np.exp(-(np.linalg.norm((o.P - c) / np.asarray(raggi), axis=1) / 1.15) ** 4); o.ao = np.maximum(o.ao, .8 * k)

    def tinta(s, zona, colore=None):
        """Copre una scritta o un disegno: con un colore, oppure con la stoffa attorno."""
        for t in s.tele.values():
            z = zona(t); q = np.flatnonzero(z)
            if len(q): t.col[q] = t.sfoca(t.col, 14, np.maximum(1. - z, 1e-3))[q] if colore is None else rgb(*colore) * (1 + .3 * fbm(t.P[q], 60, 4, seme=s.seme + 595))[:, None]

    def timbro(s, tela, u0, v0, u1, v1, img, forza=1., giro=0):
        """Incolla un disegno (H,W,3 o 4; sRGB 0..1) in un rettangolo della texture: scritte, targhette, cerotti."""
        t = s.tele[tela]; q = np.flatnonzero((t.U[:, 0] > u0) & (t.U[:, 0] < u1) & (t.U[:, 1] > v0) & (t.U[:, 1] < v1) & ~t.testa) if tela == 'corpo' else np.flatnonzero((t.U[:, 0] > u0) & (t.U[:, 0] < u1) & (t.U[:, 1] > v0) & (t.U[:, 1] < v1)); img = np.rot90(np.asarray(img, np.float32), giro).copy(); from tela import _campiona
        c = _campiona(np.ascontiguousarray(img), np.stack([(t.U[q, 0] - u0) / (u1 - u0), (t.U[q, 1] - v0) / (v1 - v0)], 1).astype(np.float32)); k = c[:, 3] if c.shape[1] > 3 else np.ones(len(q), np.float32); t.col[q] = mischia(t.col[q], in_lineare(c[:, :3]), k * forza); t.pelle[q] *= k < .5; t.stoffa[q] |= k > .5; return q

    def inzuppa(s, centro, largo, lungo, quanto=1.3, secco=.6, seme=0, verso=None, asse=None, soglia=.42):
        """Stoffa inzuppata sotto una ferita o sotto il mento: chiazza che si allarga scendendo, bordo mosso con lingue verticali e orlo piu' scuro."""
        t = s.tele['corpo']; r = t.P - np.asarray(centro, float); g = np.asarray([0, 0, -1.] if asse is None else unita(np.asarray(asse, float))); d = r @ g; f = r - d[:, None] * g; q = np.flatnonzero(t.stoffa & (d > -largo * 1.6) & (d < lungo * 1.5) & (np.linalg.norm(f, axis=1) < largo * 3.2) & ((t.N @ np.asarray(verso, float) > -.15) if verso is not None else True))
        if not len(q): return
        P, d, f = t.P[q], d[q], np.linalg.norm(f[q], axis=1); S = P - (P @ g)[:, None] * g * .86; a, b, c = fbm(P, 13, 4, seme=seme + 401), fbm(S, 62, 4, seme=seme + 402), fbm(P, 95, 4, seme=seme + 403); e = np.exp(-(f / (largo * (1 + .3 * np.clip(d / lungo, 0, 1)))) ** 2) * rampa(d, lungo * 1.15, lungo * .1) * rampa(d, -largo * .9, largo * .1); v = 1.1 * e + .55 * a + .48 * b * rampa(d, -.02, lungo * .5) + .16 * c; m = rampa(v, soglia, soglia + .11); s.sparge(t, quanto * (m * (.40 + 1.0 * rampa(v, soglia + .1, soglia + .75)) + .30 * np.exp(-((v - soglia - .07) / .045) ** 2) * m), secco + .7 * fbm(P, 22, 3, seme=seme + 404), q=q)

    def impronta(s, p, verso, su, quanto=.8, secco=.6, striscia=.0, destra=True, seme=0, scala=1.):
        """Una mano insanguinata che si e' appoggiata: palmo, dita, vuoti dove non toccava; `striscia` (m) la trascina in basso."""
        c, n = s.tocca(p, verso); u = np.asarray(su, float); u = unita(u - n * (u @ n)); w = np.cross(u, n) * (1 if destra else -1)
        for t in s.tele.values():
            q = np.flatnonzero((np.abs(t.P - c) < .17).all(1)); q = q[t.N[q] @ n > .15]
            if not len(q): continue
            r = (storto(t.P[q], .0025, 90, 2, seme + 420) - c) / scala; x, y = r @ w, r @ u; y = np.where(y < 0, np.minimum(y + striscia, 0) * 1.0, y); o = np.hypot(np.maximum(np.abs(x) - .026, 0), np.maximum(np.abs(y + .005) - .030, 0)) - .014
            for a0, a1, l in ((-.030, -.012, .078), (-.010, -.003, .088), (.011, .004, .083), (.030, .012, .064), (-.045, -.05, .035)):
                if l > .04: A, B = np.array([a0, .034]), np.array([a0 + a1, .034 + l * .9])
                else: A, B = np.array([-.032, -.02]), np.array([-.076, .018])
                e = np.stack([x, y], 1) - A; b = B - A; h = np.clip((e @ b) / (b @ b), 0, 1); o = np.minimum(o, np.linalg.norm(e - h[:, None] * b, axis=1) - .0082 - .0012 * np.cos(h * 9))
            a, b, e = fbm(t.P[q], 60, 3, seme=seme + 421), fbm(t.P[q], 260, 4, seme=seme + 422), fbm(t.P[q] - (t.P[q] @ u)[:, None] * u * .9, 300, 3, seme=seme + 423); s.sparge(t, quanto * rampa(o, .0018, -.0012) * np.clip(.55 + 1.3 * a + .9 * b + (1.2 * e if striscia else 0) + .5 * rampa(o, -.008, 0), 0, 1.4), secco, q=q)

    def polsini(s, quanto=(1., 1.), alto=.11, secco=.6):
        """Maniche sporcate dalle mani: (destra, sinistra)."""
        p = s.m.punti
        for t in s.tele.values():
            for l, f, x in (('R', quanto[0], t.P[:, 0] < 0), ('L', quanto[1], t.P[:, 0] > 0)):
                h, g = p[f'{l} Hand'], p[f'{l} Forearm']; u = unita(g - h); q = np.flatnonzero(t.stoffa & x & (np.linalg.norm(t.P - h, axis=1) < alto * 2.2) & (t.G['avambraccio'] + t.G['mano'] > .3))
                if not len(q) or not f: continue
                P = t.P[q]; y = (P - h) @ u; a, b, c = fbm(P, 30, 4, seme=s.seme + 440), fbm(P - (P @ u)[:, None] * u * .7, 120, 4, seme=s.seme + 441), fbm(P, 330, 3, seme=s.seme + 442); y0 = y + .05 * a; v = rampa(.80 * rampa(y0, alto * 1.35, -.02) + .95 * a + .75 * b + .35 * c, .50, 1.05); s.sparge(t, f * v * (.12 + .95 * np.clip(.35 + 1.1 * a + 1.0 * b + .6 * c, 0, 1.3)), secco + .7 * a, q=q)

    def logora(s, sporco=1., orli=1., ginocchia=1., colore=(92, 80, 64), tono=(1., 1., 1.), vivo=1.):
        """Stoffa vissuta: grigia nelle pieghe, aloni, polvere su ginocchia, gomiti e fondo; scarpe che hanno camminato nello sporco."""
        for t in s.tele.values():
            q = np.flatnonzero(t.stoffa & ~t.testa)
            if not len(q): continue
            P = t.P[q]; p = s.m.punti; a, b, c = fbm(P, 7, 4, seme=s.seme + 430), fbm(P, 31, 4, seme=s.seme + 431), fbm(P, 210, 4, seme=s.seme + 432); k = .30 * rampa(a + .5 * b, -.02, .45) + .22 * rampa(t.solco[q] + .4 * b, .15, 1.1) + .16 * rampa(t.piega[q], .3, 1.2) + .16 * rampa(b + .6 * c, .15, .5) + .38 * (1 - t.ao[q]) ** 1.4
            f = rampa(P[:, 2], .30, .02) * orli * (.45 + 1.1 * a + .8 * b + .5 * c); g = sum(np.exp(-(np.linalg.norm((P - (p[f'{l} Calf'] + [0, -.05, .0])) / [.055, .07, .075], axis=1)) ** 2) for l in 'LR') * ginocchia * (.55 + 1.2 * b + .9 * c); e = sum(np.exp(-(np.linalg.norm((P - p[f'{l} Forearm']) / .06, axis=1)) ** 2) for l in 'LR') * (.3 + .9 * b + .5 * c); sc = (t.G['piede'][q] > .5) * rampa(P[:, 2], .125, .105); k = np.clip(sporco * k + sc * np.clip(.34 + 1.1 * b + .9 * c + .45 * rampa(P[:, 2] + .012 * b, .045, .008), 0, .8) + np.maximum(f, 0) * .62 + np.maximum(g, 0) * .8 + np.maximum(e, 0) * .5, 0, .86); col = t.col[q] * np.array(tono, np.float32) if vivo == 1 else da_lab(lab(t.col[q] * np.array(tono, np.float32)) * np.array([1, vivo, vivo], np.float32)); su_scuro = np.clip(np.sqrt(t.sfoca(t.col, 12)[q].mean(1) / rgb(*colore).mean()), .38, 1); t.col[q] = mischia(col, rgb(*colore), k * .8 * su_scuro) * (1 - .10 * np.maximum(k, 0))[:, None]      # sulla stoffa scura la polvere si vede meno; t.ruv[q] = np.minimum(t.ruv[q] + .1 * k, .97)

    def schizzi(s, origine, verso, quanti=120, cono=.55, raggi=(.0005, .0022), secco=.4, seme=0):
        """Gocce sparate da un punto: macchioline tonde o allungate dove arrivano."""
        g = np.random.default_rng(seme + 300); v = unita(np.asarray(verso, float)); D = unita(v + g.normal(0, cono, (quanti, 3))); o = np.tile(np.asarray(origine, float), (quanti, 1)); h = s.sup.scena.run(o.astype(np.float32), D.astype(np.float32), output=True); k = np.asarray(h['primID']) >= 0; T = np.asarray(h['tfar']); p = (o + D * np.where(k, T, 0)[:, None])[k & (T < .8)]; D = D[k & (T < .8)]
        if not len(p): return
        i = s.sup.vicino(p); p, n = s.sup.P[i].astype(float), s.sup.N[i].astype(float); r = np.exp(g.uniform(np.log(raggi[0]), np.log(raggi[1]), len(p))); r = np.where(p[:, 2] > s.m.punti['Neck'][2] + .05, np.minimum(r, .0013), r); t1 = D - n * (D * n).sum(1)[:, None]; al = 1 + 1.6 * np.linalg.norm(t1, axis=1); t1 = unita(t1 + 1e-6)
        for t in s.tele.values():
            d, j, ok = vicino_a(t, p, n, raggi[1] * 2.8, .2); q = np.flatnonzero(ok)
            if not len(q): continue
            j = j[q]; e = t.P[q] - p[j]; x = (e * t1[j]).sum(1) / al[j]; y = np.linalg.norm(e - t1[j] * (e * t1[j]).sum(1)[:, None], axis=1); s.sparge(t, rampa(np.hypot(x, y) / r[j], 1.05, .7) * (1.3 if t.nome == 'testa' else 1.0) * ~((t.occhio[q] > 0) | t.dentro[q]), secco, q=q)

    # ---- fine ----
    def finisci(s, ombra=.3):
        """Colore, normale e _orm di ogni tela, come immagini."""
        R = {}
        for n, t in s.tele.items():
            t.ao = np.where(t.dentro, .06 + .74 * s.luce_bocca(t.P), t.ao * (1 - .45 * t.capello)); t.ruv = mischia(t.ruv, .84, t.capello * (1 - t.sangue)); c = in_srgb(t.col * (1 - ombra * (1 - t.ao))[:, None]); x, y = t.pendenza(t.h); nx, ny = t.nx + np.clip(x, -1.6, 1.6), t.ny + np.clip(y, -1.6, 1.6); z = 1 / np.sqrt(1 + nx * nx + ny * ny); N = np.stack([nx * z, ny * z, z], 1); R[n] = dict(c=t.immagine(c if t.alfa is None else np.c_[c, t.alfa]), n=t.immagine(N), orm=t.immagine(np.stack([t.ao, np.clip(t.ruv, .08, 1), t.met], 1)))
        return R
