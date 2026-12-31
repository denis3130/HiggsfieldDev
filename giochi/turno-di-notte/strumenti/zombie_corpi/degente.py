"""Cose da ricoverati: camice stampato con orli e strappi veri (trasparenza), braccialetto, cerotti, elettrodi. `s` e' sempre il Pittore."""
import numpy as np
from rumore import fbm, creste, celle, storto, rampa
from tela import lab, rgb, in_lineare, _campiona
from maglia import pezzi_staccati, unita
from corpi import braccio
from pittura import mischia


def buchi(P, palle):
    """Quanto un punto sta fuori dall'unione morbida di ellissoidi (centro, raggi) che sopra il centro si aprono a imbuto: <1 dentro."""
    d = np.stack([np.sqrt(((q[:, :2] / (1 + 1.6 * np.maximum(q[:, 2:], 0))) ** 2).sum(1) + np.minimum(q[:, 2], 0) ** 2) for q in ((P - np.asarray(c)) / np.asarray(r) for c, r in palle)]); k = 9.; return -np.log(np.exp(-k * d).sum(0)) / k


def camice(s, orlo, manica, palle, fondo=(166, 186, 196), segno=(70, 98, 132), disegno='rombi', strappi=(), liso=1.):
    """Colora e taglia il camice. orlo: altezza del fondo (m); manica: fine manica lungo il braccio (0 spalla, 1 gomito); palle: scollo; strappi: [(punto, raggi, seme)]."""
    t = s.tele.get('camice')
    if t is None: return
    P = t.P; n1, n2, n3 = fbm(P, 28, 4, seme=s.seme + 600), fbm(P, 130, 4, seme=s.seme + 601), fbm(P, 520, 3, seme=s.seme + 602); l = t.col @ np.array([.2126, .7152, .0722], np.float32); vuoto = l < .4 * np.median(l); l = np.where(vuoto, 1, l / t.sfoca(l, 60, np.where(vuoto, .001, 1))); t.nx[vuoto] = t.ny[vuoto] = 0; piu = np.clip(l, .25, 1.35)[:, None] ** 1.25; col = rgb(*fondo) * piu
    x, y = t.U[:, 0] * 1.7 / .024, t.U[:, 1] * 1.7 / .024; riga = np.floor(y); a, b = (x + .5 * (riga % 2)) % 1 - .5, y % 1 - .5
    f = rampa(np.abs(a) * 1.25 + np.abs(b), .235, .185) - .8 * rampa(np.abs(a) * 1.25 + np.abs(b), .12, .07) if disegno == 'rombi' else rampa(np.abs((x * .5) % 1 - .5), .10, .06); t.col = mischia(col, rgb(*segno) * piu, f * (.55 + .5 * n2) * .8); t.ruv[:] = .93
    pieghe = creste(storto(P, .02, 9, 2, s.seme + 603), (15, 15, 9), 3, .45, s.seme + 604); t.h += .0011 * pieghe + .00025 * creste(P, (60, 60, 45), 2, seme=s.seme + 605)
    tb, _ = braccio(P, s.m.punti); lb = np.linalg.norm(s.m.punti['L Forearm'] - s.m.punti['L UpperArm']); su = t.G['braccio'] + t.G['avambraccio']; e = buchi(P, palle); r = np.mean([np.mean(q) for _, q in palle]); d = np.minimum(P[:, 2] - orlo - .010 * n1 - .0012 * n3, np.where(su > .35, (manica - tb) * lb + .003 * n1, 1)); d = np.minimum(d, (e - 1) * r + .003 * n1)
    bordo = rampa(d, .0105, .0095); t.col = mischia(t.col, rgb(*segno) * piu, .45 * bordo); t.h += .0005 * bordo - .0007 * np.exp(-((d - .0115) / .0011) ** 2); punti = (np.abs(d - .0075) < .0008) & (np.modf((P[:, 0] + P[:, 1] + P[:, 2]) * 260)[0] > .4); t.col[punti] *= .72      # fettuccia cucita agli orli
    sfila = np.zeros(t.n, np.float32)
    for c, q, seme in strappi:
        v = np.linalg.norm((P - np.asarray(c, float)) / np.asarray(q), axis=1); w = (v - 1) * np.mean(q) + .010 * fbm(P, 45, 4, seme=seme + 610) + .006 * fbm(P, 170, 4, seme=seme + 611); fili = fbm(P * [1, 1, .06], 900, 2, seme=seme + 612); w = w + .0065 * rampa(fili, .10, .30) * (w > -.012); d = np.minimum(d, w); sfila = np.maximum(sfila, rampa(w, .014, .0))
    if liso: k = fbm(P, 34, 4, seme=s.seme + 613) + .4 * fbm(P, 160, 3, seme=s.seme + 614); d = np.minimum(d, np.where(P[:, 2] < orlo + .07, .022 + (P[:, 2] - orlo) * .75 - .085 * liso * rampa(k, .24, .55), 1))      # fondo sbrindellato
    t.col = mischia(t.col, t.col * [.62, .58, .54], sfila * .8 + .5 * rampa(d, .004, .0)); passo = np.maximum(t.su, t.sv); t.alfa = np.clip(.5 + d / (1.6 * passo), 0, 1).astype(np.float32)
    ix = np.flatnonzero(s.m.quali('camice')); vivi = np.bincount(t.t, t.alfa > .5, len(ix)) > 0; k = np.ones(len(s.m.tri), bool); k[ix[~vivi]] = False; ix = ix[vivi]; g = pezzi_staccati(s.m.co, s.m.tri[ix]); k[ix[np.bincount(g)[g] < 40]] = False; s.m.tieni(k); s.prepara()      # via i triangoli rimasti fuori dal taglio e i brandelli per aria


def adesivo(s, p, verso, su, largo, alto, img, rilievo=.0005, ruvido=.6, metallo=None, giro=0):
    """Incolla un disegno (H,W,4 sRGB, trasparente fuori) sulla superficie, centrato dove il raggio la tocca. Ritorna (punto, normale)."""
    c, n = s.tocca(p, verso); u = np.asarray(su, float); u = unita(u - n * (u @ n)); w = unita(np.cross(u, n)); img = np.ascontiguousarray(np.rot90(np.asarray(img, np.float32), giro))
    for t in s.tele.values():
        q = np.flatnonzero((np.abs(t.P - c) < max(largo, alto)).all(1) & (t.pelle > .3)); q = q[t.N[q] @ n > .25]
        if not len(q): continue
        r = t.P[q] - c; x, y = r @ w / largo + .5, r @ u / alto + .5; k = (x > 0) & (x < 1) & (y > 0) & (y < 1); q, x, y = q[k], x[k], y[k]
        if not len(q): continue
        a = _campiona(img, np.stack([x, y], 1).astype(np.float32)); k = a[:, 3]; t.col[q] = mischia(t.col[q], in_lineare(a[:, :3]) * (1 + .35 * fbm(t.P[q], 300, 3, seme=s.seme + 620))[:, None], k); t.h[q] += rilievo * np.minimum(k * 1.5, 1); t.ruv[q] = mischia(t.ruv[q], ruvido, k)
        if metallo is not None: m = _campiona(np.ascontiguousarray(np.asarray(metallo, np.float32)[..., None]), np.stack([x, y], 1).astype(np.float32))[:, 0]; t.met[q] = np.maximum(t.met[q], m); t.ruv[q] = mischia(t.ruv[q], .32, m)
    return c, n


def braccialetto(s, lato='L', dove=.030, largo=.021, colore=(206, 208, 200), sporco=.5):
    """Fascetta di plastica al polso col riquadro del nome."""
    p = s.m.punti; h, g = p[f'{lato} Hand'], p[f'{lato} Forearm']; u = unita(g - h); D = s.dorso(lato); D = unita(D - u * (D @ u)); W = np.cross(u, D); segno = 1 if lato == 'L' else -1
    for t in s.tele.values():
        q = np.flatnonzero((np.linalg.norm(t.P - h, axis=1) < .09) & (t.P[:, 0] * segno > 0) & (t.pelle > .3))
        if not len(q): continue
        r = t.P[q] - h; y = r @ u - dove + .004 * np.sin(np.arctan2(r @ W, r @ D) + .8); fi = np.arctan2(r @ W, r @ D); k = rampa(np.abs(y), largo * .5, largo * .5 - .0008); n = fbm(t.P[q], 160, 3, seme=s.seme + 630); c = np.tile(rgb(*colore), (len(q), 1)) * (1 + .25 * n)[:, None]
        x = fi * .029; carta = (np.abs(x) < .030) & (np.abs(y) < largo * .34); c[carta] = rgb(222, 222, 214); testo = carta & (np.abs(x + .004) < .022) & (((np.abs(y - .0036) < .0011) & (np.modf(np.abs(x) * 520 + 9)[0] < .72)) | ((np.abs(y) < .0007) & (np.modf(np.abs(x) * 700 + 3)[0] < .6)) | ((np.abs(y + .0040) < .0016) & (np.modf(np.abs(x) * 900 + np.sin(x * 4000))[0] < .5))); c[testo] = rgb(34, 36, 44); t.col[q] = mischia(t.col[q], c, k); t.col[q] = mischia(t.col[q], rgb(74, 50, 40), k * sporco * rampa(n, -.05, .3) * .6); om = np.exp(-((np.abs(y) - largo * .5 - .0006) / .0011) ** 2) * (1 - k); t.col[q] *= (1 - .55 * om)[:, None]; t.h[q] += .0011 * k; t.ruv[q] = mischia(t.ruv[q], .36, k); t.nx[q] *= 1 - k; t.ny[q] *= 1 - k
