# pupazzi_gue.py [cartella] [nomi,...]: i pupazzetti del video «E se fossi nato come Guè Pequeno?», nello stile del video di
# riferimento di Senti Qua! (data/horror/vite/RIFERIMENTO_senti_qua.md): testa ovale color pelle con la faccia disegnata (la fa
# sets/pupazzo.js), proporzioni da pupazzetto più lunghe di quelle del taxi (la testa è un quarto dell'altezza), vestiti a tinta unita
# col contorno nero. Ogni pezzo è UNA superficie sola (regola dei modelli del 25/11): forme di distanza unite con raccordi morbidi,
# superficie estratta coi marching cubes e lisciata (le funzioni di base sono quelle del taxi e di Tesla).
# Guè a sei età (neonato, bambino, ragazzo, giovane del Club Dogo, adulto, oggi) e le persone vere che compaiono nel copione, più i
# compagni di scuola e la gente. Uscita: pezzi.json (pezzi + scheletri) e un .bin per pezzo, letti da sets/pupazzo.js.
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'vite-tesla', 'personaggi'))
OUT = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] not in ('-', 'teste') else os.path.join(QUI, 'dati')   # «teste»: solo le teste nuove
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
_argv = sys.argv; sys.argv = [sys.argv[0], OUT]                      # pupazzi_tesla legge sys.argv quando lo si importa
import pupazzi as PZ
import pupazzi_tesla as PT
sys.argv = _argv
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, regione, maglietta, pantaloni, pantaloni_seduti, scarpa, mano, uv_cilindro
import vestiti_gue as V                         # i vestiti nuovi del 4/12 («migliora i vestiti bro»): pantaloni, maglie, giacche e scarpe dettagliati
os.makedirs(OUT, exist_ok=True); PZ.OUT = OUT

OVALE = np.array([0.94, 1.14, 0.97])          # la testa ovale (la stessa scala la usa pupazzo.js sulla sfera)

def ovale(fn, c, lo, hi, S=OVALE):
    """una forma pensata per la testa tonda, stirata sulla testa ovale: la distanza si calcola nello spazio della sfera"""
    c = np.asarray(c, float); k = float(S.min())
    def f(P): return fn(c + (P - c) / S) * k
    return f, c + (np.asarray(lo, float) - c) * S - 0.01, c + (np.asarray(hi, float) - c) * S + 0.01

# ---------------------------------------------------------------- capelli e cappelli (sulla testa tonda di raggio R in c)
def corti(c, R, spess=0.010, su=0.012, av=0.50, la=0.02, di=-0.55):
    """capelli corti pettinati: un guscio che segue l'attaccatura, un po' più alto in cima"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        return smax(d - (R + spess + su * np.clip(n[:, 1], 0, 1) ** 2), regione(P, c, av, la, di), 0.006)
    return f, c - R - 0.05, c + R + 0.05

def rasati(c, R):
    """la testa rasata: un velo sottile scuro dove crescerebbero i capelli (si vede come l'ombra della rasatura)"""
    return corti(c, R, spess=0.0032, su=0.0, av=0.52, la=0.04, di=-0.5)

def mossi(c, R, seme=5, n=26):
    """capelli mossi e pieni: la calotta con qualche onda grossa sopra e ai lati"""
    rg = np.random.default_rng(seme); c = np.asarray(c, float)
    pts = []
    while len(pts) < n:
        d = rg.normal(size=3); d /= np.linalg.norm(d)
        w = np.clip((d[2] + 0.05) / 0.45, 0, 1); w = w * w * (3 - 2 * w); wd = np.clip((-d[2] - 0.2) / 0.5, 0, 1)
        if d[1] < 0.0 + (0.5 - 0.0) * w + (-0.45) * wd + 0.12: continue
        pts.append(d)
    pts = np.array(pts); rr = 0.03 + 0.012 * rg.random(len(pts))
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9)
        out = smax(d - (R + 0.016), regione(P, c, 0.48, 0.0, -0.5), 0.008)
        for p, r in zip(pts, rr): out = smin(out, sfera(P, c + p * (R + 0.004), r), 0.016)
        return smax(out, regione(P, c, 0.40, -0.12, -0.62) - 0.004, 0.01)     # la faccia resta libera
    return f, c - R - 0.08, c + R + 0.08

def lunghi(c, R, giu=0.20, frangia=False):
    """capelli lunghi: calotta e una tenda che scende dietro fino alle spalle, con due ciocche che incorniciano la faccia"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        cal = smax(d - (R + 0.016 + 0.01 * np.clip(n[:, 1], 0, 1)), regione(P, c, 0.5, -0.05, -0.9), 0.008)
        tenda = scatola(P, c + [0, -giu * 0.5, -R * 0.42], [R * 1.02, giu * 0.5 + R * 0.4, R * 0.55], 0.05)
        tenda = smax(tenda, -(d - (R + 0.004)), 0.006)                       # non entra nella testa
        out = smin(cal, tenda, 0.04)
        for s in (-1, 1):                                                     # le ciocche davanti alle orecchie
            out = smin(out, capsula(P, c + [s * R * 0.86, R * 0.25, R * 0.25], c + [s * R * 0.9, -giu * 0.8, R * 0.05], 0.03, 0.026), 0.03)
        if frangia: out = smin(out, smax(ellissoide(P, c + [0, R * 0.62, R * 0.62], [R * 0.8, R * 0.28, R * 0.35]), sfera(P, c, R + 0.03), 0.01), 0.02)
        return smax(out, -(capsula(P, c + [0, -R * 0.1, R * 1.6], c + [0, -giu - R, R * 1.6], R * 0.78)), 0.02)   # la faccia resta libera
    return f, c - [R + 0.07, giu + R + 0.06, R + 0.07], c + R + 0.07

def caschetto(c, R):
    """il caschetto: capelli lisci fino alla mandibola, la frangia dritta"""
    return lunghi(c, R, giu=0.035, frangia=True)

def cappellino(c, R, dietro=False, curva=False):
    """il cappellino con la visiera (all'indietro se dietro=True). curva=True (5/12, il cappellino di Guè ai tempi del Club Dogo):
    la visiera è più sottile, scende ai lati e un po' in avanti (così si vede anche di fronte e da lontano, non sembra un berretto)
    e il bottone in cima è piatto; restituisce anche dove sta il sotto della visiera"""
    c = np.asarray(c, float); s = -1 if dietro else 1
    if not curva:                                                             # il cappellino di prima (Jake, J-Ax, Harsh: già approvati)
        def f(P):
            cor = ellissoide(P, c + [0, 0.035, -0.004], [R * 1.07, R * 0.86, R * 1.1])
            cor = smax(cor, c[1] + R * 0.17 + 0.21 * s * (P[:, 2] - c[2]) - P[:, 1], 0.012)   # il bordo: sopra le sopracciglia davanti, più giù dietro
            vis = ellissoide(P, c + [0, R * 0.32, s * R * 1.12], [R * 0.72, 0.010, R * 0.55])
            vis = smax(vis, s * (c[2] + s * R * 0.55 - P[:, 2]) * 1.0, 0.01)
            bott = sfera(P, c + [0, R * 0.9 + 0.035, 0], 0.012)
            return smin(smin(cor, vis, 0.015), bott, 0.008)
        return f, c - [R + 0.04, R * 0.2, R + 0.12], c + [R + 0.04, R + 0.08, R + 0.12]
    def mezzo(q):                                                             # l'altezza del piano di mezzo della visiera
        u = q[:, 0] / (R * 0.82); zf = s * q[:, 2]
        return R * 0.35 - R * 0.15 * u * u - 0.10 * np.maximum(zf - R * 0.95, 0), zf
    def visiera(P):
        q = P - c; ym, zf = mezzo(q)
        pianta = (np.sqrt((q[:, 0] / (R * 0.82)) ** 2 + ((zf - R * 1.0) / (R * 0.70)) ** 2) - 1) * R * 0.70   # l'ovale visto da sopra
        d = smax(pianta, np.abs(q[:, 1] - ym) - 0.0050, 0.004)
        return smax(d, R * 0.5 - zf, 0.01)                                    # solo davanti
    def f(P):
        cor = ellissoide(P, c + [0, 0.035, -0.004], [R * 1.07, R * 0.86, R * 1.1])
        cor = smax(cor, c[1] + R * 0.17 + 0.21 * s * (P[:, 2] - c[2]) - P[:, 1], 0.012)
        bott = ellissoide(P, c + [0, R * 0.86 + 0.035, -0.004], [0.009, 0.0045, 0.009])
        return smin(smin(cor, visiera(P), 0.012), bott, 0.003)
    def sotto(P):                                                             # il sotto della visiera
        q = P - c; ym, zf = mezzo(q)
        return (visiera(P) < 0.003) & (q[:, 1] < ym) & (zf > R * 0.98)
    return f, c - [R + 0.04, R * 0.35, R + 0.12], c + [R + 0.04, R + 0.08, R + 0.12], sotto

def sfumati(c, R, su=0.0072, alto=0.42, ciuffo=0.0, frangia=0.0, ciocche=0, seme=7):
    """(5/12, «voglio che i personaggi assomiglino di piu ai veri personaggi») corti sopra e sfumati ai lati (la rasatura sale fin
    sopra le tempie), come Guè oggi e i rapper di adesso. Un guscio solo, più spesso sopra; sopra e lati sono due regioni di colore
    diverso (sui lati si vede la pelle sotto). su: quanto sono lunghi sopra; alto: dove finisce la rasatura (più alto = lati più
    rasati); ciuffo: il volume davanti in alto (Fedez); frangia: la frangia che scende sulla fronte (Lazza); ciocche: le punte
    spettinate sopra (Sfera, Lazza). Restituisce anche la regione di sopra"""
    c = np.asarray(c, float); rg = np.random.default_rng(seme); dirs = []
    while len(dirs) < ciocche:
        d = rg.normal(size=3); d /= np.linalg.norm(d)
        if d[1] > 0.55 and d[2] > -0.45: dirs.append(d)
    dirs = np.array(dirs).reshape(-1, 3); alt = (0.45 + 0.55 * rg.random(len(dirs))) * su * 0.85
    def liscio(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
    def spess(n):
        t = 0.0032 + su * liscio((n[:, 1] - alto) / 0.36)
        if ciuffo: t = t + ciuffo * liscio((n[:, 2] - 0.05) / 0.55) * liscio((n[:, 1] - 0.4) / 0.3)
        if frangia: t = t + frangia * liscio((n[:, 2] - 0.45) / 0.35) * liscio((n[:, 1] - 0.3) / 0.2)
        for d0, a in zip(dirs, alt): t = t + a * np.exp(-np.sum((n - d0) ** 2, axis=1) / 0.025)
        return t
    av = 0.52 - (0.16 if frangia else 0.0)                                    # con la frangia i capelli scendono sulla fronte
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        reg = regione(P, c, av, 0.04, -0.5)
        if frangia: reg = reg + 0.009 * np.sin(n[:, 0] * 26 + 1.3) * liscio((n[:, 2] - 0.45) / 0.3)   # il bordo della frangia a ciocche, non dritto
        return smax(d - (R + spess(n)), reg, 0.006)
    soglia = 0.0032 + su * 0.45
    def sopra(Q, S):
        q = (Q - c) / S; n = q / np.linalg.norm(q, axis=1, keepdims=True).clip(1e-9); return spess(n) > soglia
    return f, c - R - 0.05, c + R + 0.05, sopra

def fedora(c, R):
    """(5/12) il cappello a tesa (il trilby nero col nastro di J-Ax, dalle foto del 2017): la cupola che si stringe un po' salendo,
    con la piega lungo il centro e i due pizzichi davanti, la tesa tutta intorno, rialzata ai lati e dietro e appena giù davanti.
    Una superficie sola; restituisce anche il nastro (la fascia in fondo alla cupola) come regione"""
    c = np.asarray(c, float); y0 = R * 0.3
    def cupola(P):
        q = P - c; h = q[:, 1] - y0
        k = 1 - 0.14 * np.clip(h / (R * 0.9), 0, 1)
        e = (np.sqrt((q[:, 0] / (R * 1.03 * k)) ** 2 + ((q[:, 2] + R * 0.02) / (R * 1.08 * k)) ** 2) - 1) * R
        d = smax(smax(e, h - R * 0.9, R * 0.12), -h - R * 0.02, 0.004)
        piega = capsula(P, c + [0, y0 + R * 0.98, -R * 0.55], c + [0, y0 + R * 0.98, R * 0.42], R * 0.15)
        d = smax(d, -piega, R * 0.08)
        for s in (-1, 1): d = smax(d, -sfera(P, c + [s * R * 0.64, y0 + R * 0.82, R * 0.6], R * 0.2), R * 0.06)   # i pizzichi davanti
        return d
    def tesa(P):
        q = P - c
        rho = np.sqrt((q[:, 0] / (R * 1.36)) ** 2 + ((q[:, 2] + R * 0.02) / (R * 1.44)) ** 2)
        lato = q[:, 0] ** 2 / np.maximum(q[:, 0] ** 2 + q[:, 2] ** 2, 1e-12)
        dietro = np.clip(-q[:, 2] / R, 0, 1); avanti = np.clip(q[:, 2] / R, 0, 1)
        t = np.clip((rho - 0.74) / 0.26, 0, 1)
        yb = y0 + R * (0.1 * t * t * (0.3 + 0.7 * lato + 0.6 * dietro) - 0.06 * t * avanti * (1 - lato))
        return smax(np.abs(q[:, 1] - yb) - R * 0.032, (rho - 1) * R * 1.4, R * 0.02)
    def f(P): return smin(cupola(P), tesa(P), R * 0.06)
    def nastro(Q, S):
        q = (Q - c) / S; h = q[:, 1] - y0
        return (h > R * 0.05) & (h < R * 0.26) & (np.sqrt((q[:, 0] / (R * 1.03)) ** 2 + ((q[:, 2] + R * 0.02) / (R * 1.08)) ** 2) < 1.12)
    return f, c - [R * 1.5, R * 0.1, R * 1.6], c + [R * 1.5, R * 1.35, R * 1.6], nastro

def berretto(c, R):
    """il berretto di lana col risvolto"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        cor = smax(d - (R + 0.02 + 0.035 * np.clip(n[:, 1], 0, 1) ** 2), regione(P, c, 0.40, 0.02, -0.3), 0.008)
        ris = smax(d - (R + 0.028), np.abs(regione(P, c, 0.40, 0.02, -0.3) + 0.012) - 0.012, 0.006)   # il risvolto in fondo
        return smin(cor, ris, 0.008)
    return f, c - [R + 0.06, R * 0.2, R + 0.06], c + R + 0.08

def cuffie(c, R, al_collo=False):
    """le cuffie da DJ: l'archetto e i due padiglioni, un pezzo solo (sulle orecchie o appoggiate al collo)"""
    c = np.asarray(c, float)
    if al_collo:                                                              # appoggiate sul collo: l'archetto gira dietro la nuca, i padiglioni ai lati
        cc = c + [0, -R * 1.32, -0.004]; rr = 0.056
        def f(P):
            q = P - cc; d = np.sqrt((np.linalg.norm(q[:, [0, 2]], axis=1) - rr) ** 2 + q[:, 1] ** 2) - 0.0075
            out = smax(d, q[:, 2] - 0.012, 0.004)
            for s in (-1, 1): out = smin(out, ellissoide(P, cc + [s * (rr + 0.006), 0.012, 0.018], [0.03, 0.016, 0.03]), 0.008)
            return out
        return f, cc - 0.11, cc + 0.11
    def f(P):
        q = P - c; d = np.linalg.norm(q[:, [0, 1]], axis=1)
        arco = smax(np.abs(d - (R + 0.016)) - 0.008, np.abs(q[:, 2]) - 0.014, 0.004)
        arco = smax(arco, -q[:, 1] - R * 0.15, 0.004)
        out = arco
        for s in (-1, 1): out = smin(out, ellissoide(P, c + [s * (R + 0.012), 0.0, 0.0], [0.016, 0.034, 0.034]), 0.01)
        return out
    return f, c - R - 0.08, c + R + 0.08

# ---------------------------------------------------------------- vestiti nuovi
def felpa(sp, cappuccio=True, tasca=True):
    """la felpa: busto e maniche come la maglietta, il cappuccio abbassato dietro il collo, la tasca davanti e i lacci"""
    f0, lo, hi = maglietta(sp, sp.get('maniche', 'tubo'))
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']
    def f(P):
        d = f0(P)
        if cappuccio:
            d = smin(d, ellissoide(P, [0, cy + hy - 0.004, -hz * 0.55], [hx * 0.72, 0.034, hz * 0.62]), 0.02)
            d = smin(d, capsula(P, [-hx * 0.45, cy + hy - 0.006, hz * 0.55], [hx * 0.45, cy + hy - 0.006, hz * 0.55], 0.012), 0.012)
        if tasca:
            d = smin(d, scatola(P, [0, cy - hy * 0.55, hz + 0.002], [hx * 0.62, hy * 0.26, 0.006], 0.005), 0.006)
            for s in (-1, 1): d = smin(d, capsula(P, [s * 0.016, cy + hy - 0.012, hz + 0.004], [s * 0.019, cy + hy * 0.35, hz + 0.006], 0.0032), 0.003)
        return d
    return f, lo, [hi[0], hi[1] + 0.03, hi[2]]

def giubbotto(sp):
    """il giubbotto: busto e maniche, il colletto alzato, la cerniera davanti e l'elastico in fondo"""
    f0, lo, hi = maglietta(sp, sp.get('maniche', 'tubo'))
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']
    def f(P):
        d = f0(P)
        col = smax(sfera(P, [0, cy + hy + 0.004, 0], hx * 0.62), -(sfera(P, [0, cy + hy + 0.004, 0], hx * 0.62 - 0.01)), 0.002)
        col = smax(col, np.abs(P[:, 1] - (cy + hy + 0.012)) - 0.016, 0.004)
        d = smin(d, col, 0.01)
        d = smin(d, capsula(P, [0, cy + hy - 0.01, hz + 0.002], [0, sp['fondo'] + 0.01, hz + 0.002], 0.003), 0.003)
        d = smin(d, smax(scatola(P, [0, sp['fondo'] + 0.012, 0], [hx + 0.006, 0.012, hz + 0.006], 0.01), -scatola(P, [0, sp['fondo'] + 0.012, 0], [hx - 0.006, 0.02, hz - 0.006], 0.008), 0.003), 0.006)
        return d
    return f, lo, [hi[0], hi[1] + 0.03, hi[2]]

def catena(sp, grossa=False):
    """la catena d'oro: maglie ovali una dopo l'altra lungo una U che scende sul petto (un pezzo solo)"""
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']
    top = cy + hy - 0.004; giu = 0.075 if grossa else 0.06; r = 0.0058 if grossa else 0.0036
    n = 30 if grossa else 36
    pts = []
    for k in range(n + 1):
        t = -1 + 2 * k / n
        x = t * hx * 0.58; y = top - giu * (1 - t * t) ** 0.8; z = hz + 0.008 + 0.012 * (1 - t * t) - 0.03 * t * t
        pts.append([x, y, z])
    pts = np.array(pts)
    def f(P):
        out = None
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]; m = (a + b) / 2
            e = capsula(P, a + (m - a) * 0.15, b - (b - m) * 0.15, r)
            out = e if out is None else smin(out, e, r * 0.35)
        if grossa: out = smin(out, ellissoide(P, pts[n // 2] + [0, -0.012, 0.004], [0.012, 0.016, 0.005]), 0.004)   # il ciondolo
        return out
    lo = pts.min(0) - 0.03; hi = pts.max(0) + 0.03
    return f, lo, hi

def percorso_collana(fv, top, drop, n=240, dietro=0.006, stacco=0.004):
    """la linea su cui sta una collana: gira dietro il collo appoggiata sulle spalle e davanti scende a U sul petto. Ogni punto
    sta sulla superficie del vestito (fv = la sua funzione di distanza): si cerca lungo il raggio che parte dall'asse del collo
    dove comincia la stoffa, poi ci si stacca lungo la normale di quanto è spessa la catena (stacco)"""
    phi = np.linspace(-np.pi, np.pi, n, endpoint=False)
    y0 = top - 0.010
    y = y0 - drop * np.clip(np.cos(phi), 0, 1) ** 1.6 - dietro * np.clip(-np.cos(phi), 0, 1)
    d = np.stack([np.sin(phi), np.zeros(n), np.cos(phi)], 1)
    a = np.zeros(n); b = np.full(n, 0.3)
    for _ in range(40):                                                      # dove il raggio esce dalla stoffa
        mm = (a + b) / 2; P = d * mm[:, None]; P[:, 1] = y
        dentro = fv(P) < 0; a = np.where(dentro, mm, a); b = np.where(dentro, b, mm)
    rho = (a + b) / 2
    for _ in range(3):                                                       # liscia il raggio lungo la collana (niente scalini su cerniere e revers)
        rs = (np.roll(rho, 1) + 2 * rho + np.roll(rho, -1)) / 4; rho = np.maximum(rs, rho - 0.0015)
    S = d * rho[:, None]; S[:, 1] = y
    e = 0.0007; N = np.zeros_like(S)
    for j in range(3):
        dd = np.zeros(3); dd[j] = e; N[:, j] = (fv(S + dd) - fv(S - dd)) / (2 * e)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    for _ in range(4): N = (np.roll(N, 1, 0) + 2 * N + np.roll(N, -1, 0)) / 4; N /= np.linalg.norm(N, axis=1, keepdims=True)
    return S + N * stacco, N

def collana(fv, top, stile='cubana', drop=0.065, ciondolo=False, seme=0):
    """la collana d'oro vera (4/12 sera, «si deve vede bene»): maglie ovali che si vedono una per una, appoggiate sulla stoffa.
    cubana: maglie grosse coricate e girate a turno di qua e di là, che si accavallano (la catena cubana dei rapper); fine: le
    stesse più piccole. Le maglie si toccano dove si incrociano, quindi la catena resta una superficie sola. Col ciondolo: una
    medaglia tonda col bordo e la cupola in mezzo, appesa all'anello sotto la maglia più bassa."""
    rw, R0, a, passo, beta = (0.0021, 0.0042, 0.0028, 0.0078, 0.45) if stile == 'cubana' else (0.0013, 0.0026, 0.0018, 0.0049, 0.45)
    spess = rw + R0 * np.sin(beta)
    S, N = percorso_collana(fv, top, drop, stacco=spess + 0.0009)
    L = np.linalg.norm(np.roll(S, -1, 0) - S, axis=1); s = np.r_[0, np.cumsum(L)]; tot = s[-1]
    k = int(tot / passo); sk = np.arange(k) * tot / k
    SS = np.vstack([S, S[:1]]); NN = np.vstack([N, N[:1]])
    C = np.stack([np.interp(sk, s, SS[:, j]) for j in range(3)], 1)
    Nn = np.stack([np.interp(sk, s, NN[:, j]) for j in range(3)], 1); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    T = np.roll(C, -1, 0) - np.roll(C, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    B = np.cross(Nn, T); B /= np.linalg.norm(B, axis=1, keepdims=True); Nn = np.cross(T, B)
    segno = np.where(np.arange(k) % 2 == 0, 1.0, -1.0)[:, None]
    B2 = np.cos(beta) * B + segno * np.sin(beta) * Nn; N2 = -segno * np.sin(beta) * B + np.cos(beta) * Nn
    med = None
    if ciondolo:                                                              # la medaglia, sotto la maglia più bassa
        i0 = int(np.argmin(C[:, 1])); nm = Nn[i0]; um = np.array([0, 1.0, 0]) - nm * nm[1]; um /= np.linalg.norm(um)
        Rm, th = 0.0165, 0.0022
        cm = C[i0] - um * (Rm + 0.0052) + nm * 0.0012
        ex = np.cross(um, nm)
        med = (cm, nm, um, ex, Rm, th)
    def maglie(P):
        out = np.full(len(P), 1e9)
        for j0 in range(0, len(P), 40000):
            q = P[j0:j0 + 40000, None, :] - C[None, :, :]
            u = np.einsum('mkj,kj->mk', q, T); v = np.einsum('mkj,kj->mk', q, B2); w = np.einsum('mkj,kj->mk', q, N2)
            d2 = np.sqrt(np.maximum(np.abs(u) - a, 0) ** 2 + v ** 2) - R0
            d = np.sqrt(d2 ** 2 + w ** 2) - rw
            out[j0:j0 + 40000] = -0.00045 * np.log(np.exp(-(d - d.min(1, keepdims=True)) / 0.00045).sum(1)) + d.min(1)   # unione appena smussata
        return out
    def f(P):
        d = maglie(P)
        if med is not None:
            cm, nm, um, ex, Rm, th = med
            q = P - cm; h = q @ nm; r2 = np.sqrt(np.maximum((q @ um) ** 2 + (q @ ex) ** 2, 0))
            dx_, dh = r2 - Rm, np.abs(h) - th
            disco = np.sqrt(np.maximum(dx_, 0) ** 2 + np.maximum(dh, 0) ** 2) + np.minimum(np.maximum(dx_, dh), 0) - 0.0005
            bordo = np.sqrt((r2 - Rm + 0.0012) ** 2 + (h - th * 0.7) ** 2) - 0.0015
            cupola = ellissoide(P, cm + nm * th * 0.6, [Rm * 0.52, Rm * 0.52, 0.0032])
            m_ = smin(smin(disco, bordo, 0.0008), cupola, 0.0012)
            qb = P - (cm + um * (Rm + 0.0034)); hb = qb @ ex                 # l'anello che la tiene (gira attorno all'asse di lato)
            rb = np.sqrt((qb @ um) ** 2 + (qb @ nm) ** 2)
            anello = np.sqrt((rb - 0.0034) ** 2 + hb ** 2) - 0.0013
            d = smin(d, smin(m_, anello, 0.0008), 0.0008)
        return d
    lo = C.min(0) - 0.012; hi = C.max(0) + 0.012
    if med is not None: lo = np.minimum(lo, med[0] - 0.025); hi = np.maximum(hi, med[0] + 0.025)
    regioni = None
    return f, lo, hi

def anelli_mano(s, forma):
    """gli anelli (4/12 sera, «orologio e anelli»): una fascia sull'anulare e un anello con la testa piatta sull'indice, sulla
    prima falange di ogni forma della mano. Rende la funzione degli anelli (per farne una regione d'oro della mano)"""
    out = []
    for i, dx in ((1, -0.21), (3, 0.62)):
        lung = [0.95, 1.12, 1.08, 0.88][i] * s
        a = np.array([dx * s, -1.65 * s, 0.05 * s])
        if forma == 'aperta' or (forma == 'indice' and i == 3): b = np.array([dx * s * 1.05, -1.65 * s - lung * (1.15 if forma == 'indice' else 1), 0.28 * s]); t_ = 0.3
        elif forma in ('pugno', 'indice'): b = a + [0, -0.55 * s, 0.42 * s]; t_ = 0.5
        elif forma == 'artiglio': b = a + [dx * s * 0.06, -lung * 0.62, 0.3 * s]; t_ = 0.45
        else: b = a + [0, -0.7 * s, 0.32 * s]; t_ = 0.45
        ax = (b - a) / np.linalg.norm(b - a); c = a + (b - a) * t_
        out.append((i, c, ax))
    def f(P):
        d = None
        for i, c, ax in out:
            q = P - c; h = q @ ax; rr = np.linalg.norm(q - h[:, None] * ax, axis=1)
            e = np.sqrt((rr - s * 0.27) ** 2 + h ** 2) - s * 0.075                   # la fascia attorno al dito
            if i == 3:                                                                # la testa piatta, sul dorso del dito
                dorso = np.cross(ax, [1.0, 0, 0]); dorso /= np.linalg.norm(dorso)
                if dorso[2] > 0: dorso = -dorso
                e = smin(e, ellissoide(P, c + dorso * s * 0.3, [s * 0.2, s * 0.2, s * 0.2]), s * 0.05)
            d = e if d is None else np.minimum(d, e)
        return d
    return f

def gonna_lunga(sp, fondo=None):
    """il vestito lungo (le cantanti): la gonna a campana fino alle caviglie"""
    s = dict(sp);
    if fondo is not None: s['caviglia'] = fondo
    return PT.gonna(s)

def fagotto(c, R):
    """il neonato avvolto nella copertina: un fagotto morbido sotto la testa, con la piega della coperta davanti"""
    c = np.asarray(c, float)
    def f(P):
        b = ellissoide(P, c + [0, -R * 2.0, 0.0], [R * 1.25, R * 1.7, R * 1.05])
        b = smin(b, ellissoide(P, c + [0, -R * 0.75, -R * 0.35], [R * 1.25, R * 0.75, R * 0.9]), R * 0.5)   # il bordo alzato dietro la testa
        b = smax(b, -(sfera(P, c + [0, 0, R * 0.25], R * 1.08)), R * 0.12)                               # lo spazio per la faccia
        b = smin(b, capsula(P, c + [-R * 1.0, -R * 1.2, R * 0.85], c + [R * 0.9, -R * 2.4, R * 0.95], R * 0.16), R * 0.2)   # la piega
        return b
    return f, c - [R * 1.6, R * 3.9, R * 1.5], c + [R * 1.6, R * 0.6, R * 1.5]

# ---------------------------------------------------------------- (5/12 notte, «falli meglio brow») la testa vera, come una caricatura
# Al posto dell'uovo liscio: il cranio resta la stessa sfera (capelli e cappelli calzano come prima), sotto gli zigomi c'è la faccia della
# persona: mascella (mx larga, my lunga, mz profonda), mento, guance piene o incavate, zigomi, la fronte sopra gli occhi, la bocca appena
# in fuori, il naso (naso grandezza, nasoL lungo, nasoW largo, nasoF in fuori, gobba sul dorso) e le orecchie. Misure in raggi della testa;
# la faccia disegnata (occhi, sopracciglia, bocca, barba, occhiali) ci va sopra con le coordinate di prima (gli angoli dal centro).
VISO0 = dict(mx=0.9, my=1.0, mz=0.95, mento=1.0, doppio=0.0, guance=0.0, incavate=0.0, zigomi=0.6, fronte=0.6,
             naso=1.0, nasoL=1.0, nasoW=1.0, nasoF=0.0, gobba=0.0, orecchie=1.0)

def testa_vera(c, R, viso=None):
    c = np.asarray(c, float); V = dict(VISO0, **(viso or {})); g = V.get
    def bolla(Q, p, s):                                                       # un rigonfiamento morbido (gaussiana) attorno a p
        return np.exp(-np.sum(((Q - np.asarray(p, float)) / np.asarray(s, float)) ** 2, axis=1))
    def f(P):
        Q = (P - c) / R; x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]
        # la sfera di prima, deformata solo sotto gli zigomi: mascella più larga o più stretta, faccia più lunga, più profonda
        k = np.clip((-0.05 - y) / 0.75, 0, 1); k = k * k * (3 - 2 * k)
        wx, wy, wz = 1 + (g('mx') - 1) * k, 1 + (g('my') - 1) * k, 1 + (g('mz') - 1) * k
        d = (np.sqrt((x / wx) ** 2 + (y / wy) ** 2 + (z / wz) ** 2) - 1) * np.minimum(np.minimum(wx, wy), np.minimum(wz, 1.0))
        my = g('my')
        d = d - 0.05 * g('mento') * bolla(Q, [0, -0.86 * my, 0.48], [0.22, 0.14, 0.2])            # il mento
        if g('doppio'): d = d - 0.07 * g('doppio') * bolla(Q, [0, -0.93 * my, 0.22], [0.38, 0.13, 0.3])   # il doppio mento
        d = d - 0.035 * bolla(Q, [0, -0.45 * my, 0.86], [0.3, 0.15, 0.2])                           # la bocca un po' in fuori
        for s_ in (-1, 1):
            d = d - 0.075 * g('guance') * bolla(Q, [s_ * 0.55, -0.42 * my, 0.58], [0.3, 0.26, 0.3])   # le guance piene
            d = d + 0.032 * g('incavate') * bolla(Q, [s_ * 0.6, -0.36 * my, 0.6], [0.16, 0.14, 0.2])  # le guance scavate
            d = d - 0.026 * g('zigomi') * bolla(Q, [s_ * 0.55, -0.1, 0.76], [0.18, 0.1, 0.18])       # gli zigomi
        d = d - 0.025 * g('fronte') * bolla(Q, [0, 0.2, 0.93], [0.45, 0.08, 0.25])                   # l'arcata sopra gli occhi
        # il naso: dorso, punta, ali
        n, L, W, F = g('naso'), g('nasoL'), g('nasoW'), g('nasoF')
        top = np.array([0, 0.04, 0.93]); tip = np.array([0, -0.2 * L, 1.0 + 0.1 * n + F])
        ab = tip - top; t = np.clip(((Q - top) @ ab) / (ab @ ab), 0, 1); dd = np.linalg.norm(Q - (top + t[:, None] * ab), axis=1)
        nas = dd - (0.045 + 0.035 * t) * n
        nas = smin(nas, np.linalg.norm(Q - tip, axis=1) - 0.082 * n, 0.04)
        for s_ in (-1, 1): nas = smin(nas, np.linalg.norm(Q - (tip + [s_ * 0.08 * W, -0.035, -0.07]), axis=1) - 0.058 * n * W ** 0.5, 0.04)
        if g('gobba'): nas = nas - g('gobba') * 0.03 * bolla(Q, top + ab * 0.45 + [0, 0, 0.03], [0.06, 0.06, 0.06])
        d = smin(d, nas, 0.05)
        # le orecchie: una conchiglia sottile ai lati, il bordo dietro staccato dalla testa (si vedono anche di fronte)
        o = g('orecchie')
        if o:
            for s_ in (-1, 1):
                ce = np.array([s_ * 1.0, -0.08, -0.08]); qq = Q - ce
                ang = 0.45                                                    # girata: il bordo dietro esce dalla testa
                xx = qq[:, 0] * np.cos(ang) + s_ * qq[:, 2] * np.sin(ang); zz = -s_ * qq[:, 0] * np.sin(ang) + qq[:, 2] * np.cos(ang)
                yy = qq[:, 1] * np.cos(0.22) - zz * np.sin(0.22); zz2 = qq[:, 1] * np.sin(0.22) + zz * np.cos(0.22)
                ore = (np.sqrt((xx / (0.06 * o)) ** 2 + (yy / (0.24 * o)) ** 2 + (zz2 / (0.15 * o)) ** 2) - 1) * 0.06 * o
                conca = (np.sqrt(((xx - s_ * 0.06 * o) / (0.045 * o)) ** 2 + ((yy + 0.02) / (0.15 * o)) ** 2 + (zz2 / (0.09 * o)) ** 2) - 1) * 0.045 * o
                d = smin(d, smax(ore, -conca, 0.015), 0.035)
        return d * R
    return f, c - R * 1.35, c + R * 1.35

def uv_faccia(v, c, OV):
    """le coordinate della tela della faccia (le stesse della calotta di prima): angoli dal centro nello spazio della sfera"""
    q = (v - np.asarray(c, float)) / np.asarray(OV, float); r = np.linalg.norm(q, axis=1).clip(1e-9)
    a = np.arctan2(q[:, 0], q[:, 2]); b = -np.arcsin(np.clip(q[:, 1] / r, -1, 1))
    return np.stack([(a + 1.2) / 2.4, 1 - (b + 1.15) / 2.3], 1).astype('<f4')

# (5/12 notte, «falli meglio brow») la barba vera in rilievo: le stesse forme del disegno sulla faccia (pupazzo.js), in angoli della tela
BARBE = {
    'curata': [[-0.9, -0.16], [-0.86, 0.18], [-0.7, 0.58], [-0.44, 0.88], [-0.2, 1.0], [0, 1.03], [0.2, 1.0], [0.44, 0.88], [0.7, 0.58], [0.86, 0.18], [0.9, -0.16],
               [0.8, -0.14], [0.72, 0.2], [0.52, 0.34], [0.32, 0.33], [0.14, 0.29], [0, 0.3], [-0.14, 0.29], [-0.32, 0.33], [-0.52, 0.34], [-0.72, 0.2], [-0.8, -0.14]],
    'piena': [[-0.78, 0.06], [-0.74, 0.42], [-0.55, 0.78], [-0.25, 1.0], [0, 1.06], [0.25, 1.0], [0.55, 0.78], [0.74, 0.42], [0.78, 0.06],
              [0.6, 0.2], [0.42, 0.3], [0.2, 0.33], [0, 0.32], [-0.2, 0.33], [-0.42, 0.3], [-0.6, 0.2]],
}
def maschera_barba(forma, bocca=0.45, N=512, sfoca=5):
    """la forma della barba sulla tela (1 = barba piena), sfumata ai bordi; la bocca resta libera (si vedono le labbra disegnate)"""
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(im)
    tela = lambda a, b: ((a + 1.2) / 2.4 * N, (b + 1.15) / 2.3 * N)
    dr.polygon([tela(a, b) for a, b in BARBE[forma]], fill=255)
    cx, cy = tela(0, bocca + 0.012); rx, ry = 0.19 / 2.4 * N, 0.058 / 2.3 * N
    dr.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=0)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(sfoca)), float) / 255

def barba3d(c, R, viso):
    """il guscio della barba sopra la testa vera: spesso dove il disegno ha la barba, che si assottiglia ai bordi e finisce con un
    bordo netto (come una barba curata); restituisce la funzione e il box (solo davanti e sotto)"""
    c = np.asarray(c, float); B3 = viso['barba3d']; f0, lo, hi = testa_vera(c, R, viso)
    M = maschera_barba(B3.get('forma', 'curata'), B3.get('bocca', 0.45)); N = M.shape[0]; sp = B3.get('spess', 0.06) * R
    def m_at(P):
        q = P - c; r = np.linalg.norm(q, axis=1).clip(1e-9)
        u = (np.arctan2(q[:, 0], q[:, 2]) + 1.2) / 2.4 * N - 0.5; v = (-np.arcsin(np.clip(q[:, 1] / r, -1, 1)) + 1.15) / 2.3 * N - 0.5
        i0 = np.floor(u).astype(int); j0 = np.floor(v).astype(int); fu = u - i0; fv = v - j0
        def px(i, j):
            ok = (i >= 0) & (i < N) & (j >= 0) & (j < N); out = np.zeros(len(i)); out[ok] = M[j[ok], i[ok]]; return out
        return (px(i0, j0) * (1 - fu) * (1 - fv) + px(i0 + 1, j0) * fu * (1 - fv) + px(i0, j0 + 1) * (1 - fu) * fv + px(i0 + 1, j0 + 1) * fu * fv)
    def f(P):
        m = m_at(P)
        return np.maximum(f0(P) - sp * m, (0.3 - m) * sp)
    return f, c + [-1.15 * R, -1.5 * R, -0.25 * R], c + [1.15 * R, 0.35 * R, 1.45 * R]

def pizzetto3d(c, R, viso):
    """(5/12) il pizzetto lungo che pende sotto il mento (J-Ax): una ciocca sola che si assottiglia, appena piegata in avanti in fondo;
    il disegno sulla faccia fa la parte tra bocca e mento, questo la parte che pende"""
    c = np.asarray(c, float); V = dict(VISO0, **(viso or {})); my = V['my']; P3 = viso.get('pizzetto3d', {}); L = P3.get('L', 0.42)
    A = np.array([0, -0.8 * my, 0.6]); B = np.array([0, -0.8 * my - L, 0.62]); M = (A + B) / 2 + [0, 0, 0.04]
    def f(P):
        Q = (P - c) / R; d = np.full(len(Q), 9.0)
        for i in range(16):                                                   # la ciocca: una catena di sfere che si stringono, fuse morbide
            u = i / 15; p = (1 - u) ** 2 * A + 2 * u * (1 - u) * M + u * u * B; r = (0.13 * (1 - u) + 0.03 * u) * (1 + 0.16 * np.cos(u * np.pi * 7))   # a nodi, come una treccina
            d = smin(d, np.linalg.norm((Q - p) * [1.0, 1.0, 1.35], axis=1) - r, 0.05)
        return d * R
    return f, c + (np.minimum(A, B) - 0.3) * R, c + (np.maximum(A, B) + 0.3) * R

def teste(nomi):
    """solo le teste nuove di alcuni personaggi (la prova): le aggiunge a pezzi.json senza rifare il resto"""
    nome_j = os.path.join(OUT, 'pezzi.json'); D = json.load(open(nome_j))
    for nome in nomi:
        p = PERSONAGGI[nome]; c = np.array(p['testa'], float); R = p['R']; OV = np.array(p.get('ovale', OVALE), float)
        f, lo, hi = testa_vera(c, R, p.get('viso')); f, lo, hi = ovale(f, c, lo, hi, OV)
        v, t = PZ.estrai(f, lo, hi, 0.0014, 6, 26000); PZ.salva(f'{nome}_testa', v, t, p['pelle'], uv=uv_faccia(v, c, OV))
        S = D['scheletri'][nome]; S['testaMesh'] = f'{nome}_testa'
        if (p.get('viso') or {}).get('barba3d'):
            f, lo, hi = barba3d(c, R, p['viso']); f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0012, 6, 16000)
            PZ.salva(f'{nome}_barba', v, t, p['viso']['barba3d'].get('colore', '#231A15'))
            if f'{nome}_barba' not in S['pezzi']: S['pezzi'].append(f'{nome}_barba')
        if (p.get('viso') or {}).get('pizzetto3d'):
            f, lo, hi = pizzetto3d(c, R, p['viso']); f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0011, 6, 8000)
            Q = (v - c) / OV / R; V0 = dict(VISO0, **p['viso']); A = np.array([0, -0.8 * V0['my'], 0.6]); AB = np.array([0, -p['viso']['pizzetto3d'].get('L', 0.42), 0.02])
            lung = np.clip(((Q - A) @ AB) / (AB @ AB), -0.2, 1.2); giro = np.arctan2(Q[:, 0], Q[:, 2] - 0.6) / (2 * np.pi)
            uv = np.stack([lung * 1.6, giro * 1.5 + 0.5], 1)                  # i peli (le righe della trama) lungo il pizzetto, non di traverso
            PZ.salva(f'{nome}_pizzetto', v, t, p['viso']['pizzetto3d'].get('colore', '#ABA79F'), uv=uv)
            if f'{nome}_pizzetto' not in S['pezzi']: S['pezzi'].append(f'{nome}_pizzetto')
    D['pezzi'].update(PZ.PEZZI); json.dump(D, open(nome_j, 'w'), indent=1); print('teste:', nomi)

# ---------------------------------------------------------------- le misure (origine a terra tra i piedi, y in alto, la faccia guarda +z)
def corpo(tipo='adulto', h=0.0, hx=None, hz=None, pancia=False, rm=None, R=None, maniche='tubo', baggy=1.0):
    """le misure di un pupazzetto: tipo adulto | ragazzo | bambino; h = quanto più alto"""
    if tipo == 'adulto': B = dict(R=0.112, ct=0.865, cy=0.585, hy=0.122, hx=0.098, hz=0.062, sp=0.69, pc=0.455, rm=0.036, gx=0.04, gy=0.565, wy=0.44, r=0.023, mano=0.024)
    elif tipo == 'ragazzo': B = dict(R=0.108, ct=0.83, cy=0.56, hy=0.115, hx=0.088, hz=0.056, sp=0.66, pc=0.44, rm=0.033, gx=0.036, gy=0.545, wy=0.425, r=0.021, mano=0.023)
    else: B = dict(R=0.104, ct=0.63, cy=0.415, hy=0.09, hx=0.074, hz=0.05, sp=0.495, pc=0.32, rm=0.028, gx=0.03, gy=0.405, wy=0.31, r=0.019, mano=0.02)
    R = R or B['R']; hx = hx or B['hx']; hz = hz or B['hz']; rm = rm or B['rm']
    sp = B['sp'] + h
    return dict(R=R, testa=[0, B['ct'] + h, 0.0], spalle=sp, mano=B['mano'],
                busto=dict(cy=B['cy'] + h, hx=hx, hy=B['hy'], hz=hz, spalla=sp, fondo=B['pc'] + h + 0.005, rm=rm, maniche=maniche, pancia=pancia,
                           gomito=np.array([hx + B['gx'], B['gy'] + h, 0.02]), polso=np.array([hx + B['gx'] + 0.02, B['wy'] + h, 0.04]),
                           petto=B['cy'] + h + 0.06, gin=(B['pc'] + h) * 0.55),
                sotto=dict(tipo='lunghi', cy=B['pc'] + h, hx=hx * 0.95, hz=hz, r=B['r'] * baggy, caviglia=0.05))

# colori di pelle (il riferimento ha pupazzetti di tutti i colori)
P1, P2, P3, P4, P5 = '#F2D3B8', '#E9BE97', '#DDA57A', '#C98D63', '#A86D46'
NERI = '#1C1612'
# (5/12, «voglio che i personaggi assomiglino di piu ai veri personaggi») la forma della testa di ognuno, dalle foto: un po' più piena
# per Guè, tonda per Jake e Gigi, lunga e stretta per Marracash, J-Ax e Don Joe (la testa resta grande da cartone)
OV_GUE, OV_TONDO, OV_LUNGO, OV_LUNGO2 = [0.97, 1.11, 0.98], [0.98, 1.09, 0.99], [0.9, 1.18, 0.95], [0.92, 1.16, 0.96]
PERSONAGGI = {
    # --- Guè (l'occhio sinistro socchiuso lo disegna la faccia in pupazzo.js)
    'gue_neonato': dict(neonato=True, R=0.085, testa=[0, 0.30, 0.0], pelle=P2, colori=dict(fagotto='#F4EEDD')),
    'gue_bimbo': dict(cammina=True, **corpo('bambino'), ovale=OV_GUE, pelle=P2, capelli='corti', maglia='felpa_semplice',
                      colori=dict(maglia='#B8442F', sotto='#3F5E8C', scarpe='#F2F2EE', capelli='#2A1D17')),
    'gue_ragazzo': dict(cammina=True, **corpo('ragazzo', baggy=1.35), ovale=OV_GUE, pelle=P2, capelli='corti_corti', maglia='felpa',
                        colori=dict(maglia='#2B3550', sotto='#3A5683', scarpe='#F2F2EE', capelli='#1F1612')),
    'gue_giovane': dict(cammina=True, **corpo('adulto', h=0.01, maniche='corte', baggy=1.3), ovale=OV_GUE, pelle=P2, capelli='rasati', maglia='maglietta', catena='fine',
                        cappello='cappellino_curvo',                          # ai tempi del Club Dogo (4/12 sera; visiera curva il 5/12)
                        colori=dict(maglia='#EDEDEA', sotto='#1E1E22', scarpe='#F2F2EE', capelli='#6A5546', catena='#E3B43F', cappello='#18181C')),
    'gue_adulto': dict(cammina=True, **corpo('adulto', h=0.01), ovale=OV_GUE, pelle=P2, capelli='sfumati', sfumati=dict(su=0.009, alto=0.46, ciuffo=0.003),
                       maglia='giubbotto', catena='grossa',                   # (5/12) 2016: rasato ai lati, più lunghi sopra
                       colori=dict(maglia='#1B1B1F', sotto='#22262E', scarpe='#151518', capelli='#231C18', lati='#6A5A50', catena='#E3B43F')),
    'gue_oggi': dict(cammina=True, **corpo('adulto', h=0.01, maniche='corte', hx=0.102), ovale=OV_GUE, pelle=P2, capelli='sfumati', maglia='maglietta', catena='grossa',
                     colori=dict(maglia='#151517', sotto='#151517', scarpe='#F2F2EE', capelli='#231C18', lati='#6A5A50', catena='#E3B43F')),   # (5/12) sfumati ai lati come oggi
    # --- la famiglia e la scuola
    'papa': dict(cammina=True, **corpo('adulto', h=0.02, pancia=True, hx=0.104, hz=0.068), pelle=P1, capelli='corti', maglia='giacca',
                 colori=dict(maglia='#6B5440', sotto='#55524D', scarpe='#2A221E', capelli='#8A8580', camicia='#EDEBE4')),
    'bullo1': dict(cammina=True, **corpo('bambino', h=0.03), pelle=P1, capelli='corti_su', maglia='felpa_semplice',
                   colori=dict(maglia='#3E8E57', sotto='#2B3448', scarpe='#E9E6DE', capelli='#D9B26A')),
    'bullo2': dict(cammina=True, **corpo('bambino', h=0.02, maniche='corte'), pelle=P2, capelli='mossi', maglia='maglietta',
                   colori=dict(maglia='#E0A23A', sotto='#4A4A52', scarpe='#F0EFEA', capelli='#5A3222')),
    'bullo3': dict(cammina=True, **corpo('bambino', h=0.0), pelle=P3, capelli='corti', maglia='felpa_semplice',
                   colori=dict(maglia='#2F6FB3', sotto='#3A3A40', scarpe='#E9E6DE', capelli='#B5532E')),
    'bimba1': dict(**corpo('bambino', h=0.0), pelle=P1, capelli='caschetto', maglia='felpa_semplice', gambe='gonna',
                   colori=dict(maglia='#D04E7A', sotto='#5A3A6E', scarpe='#E9E6DE', capelli='#4A2E22')),
    'bimba2': dict(**corpo('bambino', h=0.01), pelle=P4, capelli='lunghi_corti', maglia='felpa_semplice',
                   colori=dict(maglia='#F2C94C', sotto='#3F5E8C', scarpe='#F0EFEA', capelli='#1C1612')),
    # --- le persone vere (il nome compare sopra quando la voce le nomina)
    'dargen_ragazzo': dict(cammina=True, **corpo('ragazzo', h=0.01), pelle=P1, capelli='mossi', maglia='felpa_semplice',
                           colori=dict(maglia='#A8322D', sotto='#3A5683', scarpe='#2A2A2E', capelli='#4A3020', camicia='#EDEBE4')),
    'dargen': dict(**corpo('adulto', h=0.01), pelle=P1, capelli='mossi', maglia='giacca',      # (5/12) il completo blu e bianco a fantasia con la camicia verde (Sanremo 2022)
                   colori=dict(maglia='#2C4A8E', sotto='#2C4A8E', scarpe='#151518', capelli='#5A3C24', camicia='#3E8A4A')),
    'jake_ragazzo': dict(cammina=True, **corpo('ragazzo', h=0.03, hx=0.1, hz=0.064, baggy=1.4), ovale=OV_TONDO, pelle=P1, capelli=None, cappello='cappellino_dietro', maglia='felpa',
                         colori=dict(maglia='#8B8F96', sotto='#3A5683', scarpe='#F2F2EE', cappello='#C23A30')),
    'jake': dict(cammina=True, **corpo('adulto', h=0.04, hx=0.118, hz=0.076, pancia=True, rm=0.042), ovale=OV_TONDO, pelle=P1, capelli=None, cappello='cappellino_curvo', maglia='felpa',
                 colori=dict(maglia='#1E1E22', sotto='#2A2E36', scarpe='#F2F2EE', cappello='#141416')),
    'donjoe': dict(**corpo('adulto', h=0.0, hx=0.092), ovale=OV_LUNGO, pelle=P1, capelli=None, maglia='giubbotto',   # (5/12) magro, calvo, coi baffi (come nelle foto)
                   colori=dict(maglia='#3E4A3A', sotto='#2A2E36', scarpe='#1A1A1D', cappello='#1C1C20')),
    'harsh': dict(**corpo('adulto', h=0.01, maniche='corte'), pelle=P2, capelli=None, cappello='cappellino_curvo', cuffie='collo', maglia='maglietta',
                  colori=dict(maglia='#1E1E22', sotto='#2A2E36', scarpe='#F2F2EE', cappello='#141416', cuffie='#1A1A1D')),
    'marracash': dict(cammina=True, **corpo('adulto', h=0.02, hx=0.09), ovale=OV_LUNGO, pelle=P3, capelli='sfumati', sfumati=dict(su=0.0045, alto=0.4), maglia='giubbotto',
                      colori=dict(maglia='#6E1F26', sotto='#1B1B1F', scarpe='#151518', capelli='#141210', lati='#5A4636')),
    'fedez': dict(**corpo('adulto', h=0.02, hx=0.092), ovale=OV_LUNGO2, pelle=P1, capelli='sfumati', sfumati=dict(su=0.011, alto=0.46, ciuffo=0.017, ciocche=4, seme=3), maglia='felpa',   # (5/12) castano scuro col ciuffo, non biondo
                  colori=dict(maglia='#C9CDD4', sotto='#2A2E36', scarpe='#F2F2EE', capelli='#2A1F19', lati='#5E4E44')),
    'jax': dict(**corpo('adulto', h=0.0, maniche='corte'), ovale=OV_LUNGO, pelle=P1, capelli=None, cappello='fedora', maglia='maglietta',   # (5/12) il cappello a tesa nero col nastro
                colori=dict(maglia='#2E2E33', sotto='#3A5683', scarpe='#F2F2EE', cappello='#141416', nastro='#7A1F24')),
    'sfera': dict(cammina=True, **corpo('adulto', h=0.02, hx=0.09, maniche='corte'), pelle=P1, capelli='sfumati', sfumati=dict(su=0.012, alto=0.44, ciuffo=0.005, ciocche=9, seme=11), maglia='maglietta', catena='fine',
                  colori=dict(maglia='#C8452D', sotto='#C8452D', scarpe='#F2F2EE', capelli='#C4302C', lati='#3A2C26', catena='#D8D8DC')),   # (5/12) rossi sopra, scuri e rasati ai lati (2017)
    'elettra': dict(**corpo('adulto', h=-0.01, hx=0.086, hz=0.056), pelle=P1, capelli='lunghi', maglia='maglietta', gambe='gonna',
                    colori=dict(maglia='#E86FA0', sotto='#E86FA0', scarpe='#E86FA0', capelli='#2A1A12')),   # (5/12) castano scuro, lunghi
    'geolier': dict(**corpo('adulto', h=0.0), ovale=[0.96, 1.12, 0.98], pelle=P3, capelli='rasati', cappello='cappellino_curvo', maglia='giacca',   # (5/12) sempre col cappellino; completo nero a Sanremo 2024
                    colori=dict(maglia='#151517', sotto='#151517', scarpe='#151518', capelli='#2A221E', camicia='#151517', cappello='#1E2433')),
    'luche': dict(**corpo('adulto', h=0.0), ovale=OV_LUNGO2, pelle=P3, capelli='rasati', maglia='giacca',   # (5/12) rasato ossigenato
                  colori=dict(maglia='#151517', sotto='#151517', scarpe='#151518', capelli='#DCCFB0', camicia='#151517')),
    'gigi': dict(**corpo('adulto', h=-0.01, pancia=True, hx=0.102), ovale=OV_TONDO, pelle=P1, capelli='sfumati', sfumati=dict(su=0.006, alto=0.3), maglia='giacca',   # (5/12) capelli corti scuri, completo e camicia neri
                 colori=dict(maglia='#141418', sotto='#141418', scarpe='#151518', capelli='#2E2824', lati='#5A4E46', camicia='#141418')),
    'elodie': dict(**corpo('adulto', h=0.0, hx=0.086, hz=0.056), pelle='#D49A70', capelli='lunghi', maglia='maglietta', gambe='gonna',
                   colori=dict(maglia='#151517', sotto='#151517', scarpe='#151517', capelli='#141010')),
    'lazza': dict(**corpo('adulto', h=0.01), pelle=P1, capelli='sfumati', sfumati=dict(su=0.011, alto=0.4, frangia=0.012, ciocche=14, seme=5), maglia='giubbotto', catena='fine',
                  colori=dict(maglia='#E8E6E0', sotto='#1B1B1F', scarpe='#F2F2EE', capelli='#F3EEDF', lati='#B8A888', catena='#D8D8DC')),   # (5/12) biondo platino con la frangia, catenina d'argento
    'intervistatrice': dict(**corpo('adulto', h=-0.01, hx=0.088, hz=0.058), pelle=P1, capelli='caschetto', maglia='giacca',
                            colori=dict(maglia='#141418', sotto='#141418', scarpe='#151518', capelli='#141210', camicia='#141418')),
    # --- la gente (pubblico, ufficio, magazzino): pochi tipi che il film colora e ripete
    'gente_a': dict(cammina=True, **corpo('adulto', h=0.0), pelle=P2, capelli='corti', maglia='felpa',
                    colori=dict(maglia='#5A6E8A', sotto='#2A2E36', scarpe='#E9E6DE', capelli='#3A2A20')),
    'gente_b': dict(**corpo('adulto', h=-0.01, hx=0.088, hz=0.058), pelle=P1, capelli='lunghi', maglia='maglietta', gambe='gonna',
                    colori=dict(maglia='#8A5A9A', sotto='#3A3A44', scarpe='#2A2A2E', capelli='#7A4A2A')),
    'gente_c': dict(cammina=True, **corpo('adulto', h=0.02, maniche='corte'), pelle=P4, capelli='mossi', maglia='maglietta',
                    colori=dict(maglia='#E0A23A', sotto='#3F5E8C', scarpe='#F2F2EE', capelli='#141210')),
}

# ---------------------------------------------------------------- i look (4/12): più dettagli sugli stessi vestiti e il look da rapper di ogni epoca
# sopra: maglietta | felpa | felpa_semplice | bomber | pelle | piumino | tuta | giacca_aperta | giacca (il completo, quello di Tesla)
# taglio: jeans | larghi | cargo | tuta | eleganti | gonna; scarpe: sneaker | alta | elegante; corta: fin dove arriva la manica corta
# (frazione del braccio); maniche: per cambiare quelle del corpo (la giacca di oggi e la tuta di Sfera hanno le maniche lunghe)
BIANCO_SUOLA = '#F2F1EC'
# (5/12) Guè a Sanremo 2024 (il medley «Strade» con Geolier, Luchè e Gigi D'Alessio): il cappello nero a tesa delle foto
PERSONAGGI['gue_sanremo'] = dict(PERSONAGGI['gue_oggi'], cappello='fedora', colori=dict(PERSONAGGI['gue_oggi']['colori'], cappello='#141416', nastro='#0C0C0E'))

LOOK = {
    'gue_bimbo': dict(sopra='felpa_semplice', taglio='jeans'),
    'gue_ragazzo': dict(sopra='felpa', larga=1.12, taglio='larghi'),
    # le collane (4/12 sera, «si deve vede bene»): (stile, quanto scende sul petto, col ciondolo); gioielli: anelli e orologio
    'gue_giovane': dict(sopra='maglietta', larga=1.22, lungo=0.05, corta=1.0, taglio='larghi', scarpe='alta', gioielli=True,
                        collane=[('cubana', 0.058, False), ('fine', 0.115, True)],
                        colori=dict(sotto='#2C3A55', scarpe='#C9974E', suola='#6A4A2E', lacci='#8A6538')),
    'gue_adulto': dict(sopra='bomber', larga=1.04, taglio='jeans', gioielli=True, collane=[('cubana', 0.075, True)],
                       colori=dict(suola=BIANCO_SUOLA, lacci='#151518')),
    'gue_oggi': dict(sopra='giacca_aperta', lungo=0.04, taglio='eleganti', maniche='tubo', gioielli=True,
                     collane=[('cubana', 0.052, False), ('fine', 0.105, True)],
                     colori=dict(maglia='#34343B', sotto='#151517', interno='#0E0E10')),
    'papa': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
    'bullo1': dict(sopra='felpa_semplice', taglio='tuta'),
    'bullo2': dict(sopra='maglietta', corta=0.5, taglio='jeans'),
    'bullo3': dict(sopra='felpa_semplice', taglio='cargo'),
    'bimba1': dict(sopra='felpa_semplice', taglio='gonna'),
    'bimba2': dict(sopra='felpa_semplice', taglio='jeans'),
    'dargen_ragazzo': dict(sopra='felpa_semplice', taglio='jeans'),
    'dargen': dict(sopra='giacca', taglio='eleganti', scarpe='elegante', stoffa='fantasia', stoffa_sotto='fantasia'),
    'jake_ragazzo': dict(sopra='felpa', larga=1.12, taglio='larghi'),
    'jake': dict(sopra='felpa', taglio='cargo'),
    'donjoe': dict(sopra='bomber', taglio='cargo', scarpe='alta', colori=dict(scarpe='#3A3024', suola='#1E1A16', lacci='#2A241C')),
    'harsh': dict(sopra='maglietta', larga=1.16, lungo=0.03, corta=0.7, taglio='cargo'),
    'marracash': dict(sopra='bomber', taglio='jeans', colori=dict(suola=BIANCO_SUOLA)),
    'fedez': dict(sopra='felpa', taglio='jeans'),
    'jax': dict(sopra='maglietta', corta=0.55, taglio='jeans'),
    'sfera': dict(sopra='tuta', taglio='tuta', maniche='tubo', colori=dict(banda='#F2F1EC')),
    'elettra': dict(sopra='maglietta', taglio='gonna', scarpe='elegante'),
    'geolier': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
    'luche': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
    'gigi': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
    'elodie': dict(sopra='maglietta', taglio='gonna', scarpe='elegante'),
    'lazza': dict(sopra='piumino', taglio='jeans'),
    'intervistatrice': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
    'gente_a': dict(sopra='felpa', taglio='jeans'),
    'gente_b': dict(sopra='maglietta', taglio='gonna', scarpe='elegante'),
    'gente_c': dict(sopra='maglietta', corta=0.55, taglio='jeans'),
}
LOOK['gue_sanremo'] = LOOK['gue_oggi']
STOFFA_SOPRA = dict(maglietta='cotone', felpa='felpa', felpa_semplice='felpa', bomber='nylon', pelle='pelle', piumino='nylon', tuta='nylon',
                    giacca_aperta='lana', giacca='lana')
STOFFA_SOTTO = dict(jeans='jeans', larghi='jeans', cargo='tela', tuta='nylon', eleganti='lana', gonna='cotone')

def capelli_di(nome, p, c, R, OV=OVALE):
    k = p.get('capelli')
    if k is None: return None
    if k == 'corti': f, lo, hi = corti(c, R); return ovale(f, c, lo, hi, OV)
    if k == 'corti_corti': f, lo, hi = corti(c, R, spess=0.0065, su=0.004); return ovale(f, c, lo, hi, OV)
    if k == 'corti_su': f, lo, hi = corti(c, R, spess=0.012, su=0.03); return ovale(f, c, lo, hi, OV)
    if k == 'rasati': f, lo, hi = rasati(c, R); return ovale(f, c, lo, hi, OV)
    if k == 'mossi': f, lo, hi = mossi(c, R, seme=sum(map(ord, nome))); return ovale(f, c, lo, hi, OV)
    if k == 'lunghi': f, lo, hi = lunghi(c, R, giu=0.2); return ovale(f, c, lo, hi, OV)
    if k == 'lunghi_corti': f, lo, hi = lunghi(c, R, giu=0.11); return ovale(f, c, lo, hi, OV)
    if k == 'caschetto': f, lo, hi = caschetto(c, R); return ovale(f, c, lo, hi, OV)
    if k == 'gigi': f, lo, hi = corti(c, R, spess=0.016, su=0.026, av=0.46); return ovale(f, c, lo, hi, OV)
    raise ValueError(k)

def costruisci():
    SCHELETRI = {}
    for nome, p in PERSONAGGI.items():
        if SOLO and nome not in SOLO: continue
        c = np.array(p['testa'], float); R = p['R']; col = p['colori']; passo = 0.0024
        if p.get('neonato'):
            f, lo, hi = ovale(*fagotto(c, R)[:1], c, *fagotto(c, R)[1:], S=np.array([1.0, 1.0, 1.0]))
            v, t = PZ.estrai(f, lo, hi, 0.0022, 8, 9000); PZ.salva(f'{nome}_fagotto', v, t, col['fagotto'])
            SCHELETRI[nome] = dict(neonato=True, R=R, testa=p['testa'], pelle=p['pelle'], ovale=[1.0, 1.02, 0.98], pezzi=[f'{nome}_fagotto'])
            continue
        OV = np.array(p.get('ovale', OVALE), float)
        if p.get('capelli') == 'sfumati':                                     # (5/12) i lati più chiari, il sopra coi capelli
            f, lo, hi, sopra = sfumati(c, R, **p.get('sfumati', {})); f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0016, 8, 16000)
            V.salva(PZ, f'{nome}_capelli', v, t, col['lati'], 'rasato', [(1, lambda Q, s_=sopra, o_=OV: s_(Q, o_))], {1: dict(colore=col['capelli'], stoffa='capelli_corti')})
            fh = None
        else: fh = capelli_di(nome, p, c, R, OV)
        if fh is not None: v, t = PZ.estrai(*fh, 0.0018, 8, 14000); PZ.salva(f'{nome}_capelli', v, t, col['capelli'])
        cap = p.get('cappello')
        if cap:
            if cap == 'fedora':                                               # (5/12) il cappello a tesa col nastro
                f, lo, hi, nastro = fedora(c, R); f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0012, 6, 60000)   # fitto: il bordo del nastro dritto
                V.salva(PZ, f'{nome}_cappello', v, t, col['cappello'], 'feltro', [(1, lambda Q, n_=nastro, o_=OV: n_(Q, o_))], {1: dict(colore=col['nastro'], stoffa='raso')})
            elif cap == 'cappellino_curvo':                                   # (5/12) la visiera curva col sotto di un altro colore
                f, lo, hi, sotto = cappellino(c, R, curva=True)
                f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0016, 6, 12000)
                PZ.salva(f'{nome}_cappello', v, t, col['cappello'])           # tutto di un colore: il sotto verde aveva il bordo a dentini
            else:
                f, lo, hi = {'cappellino': lambda: cappellino(c, R), 'cappellino_dietro': lambda: cappellino(c, R, dietro=True), 'berretto': lambda: berretto(c, R)}[cap]()
                f, lo, hi = ovale(f, c, lo, hi, OV); v, t = PZ.estrai(f, lo, hi, 0.0018, 6, 9000); PZ.salva(f'{nome}_cappello', v, t, col['cappello'])
        if p.get('cuffie'):
            f, lo, hi = cuffie(c, R, al_collo=p['cuffie'] == 'collo'); v, t = PZ.estrai(f, lo, hi, 0.0018, 4, 6000); PZ.salva(f'{nome}_cuffie', v, t, col['cuffie'])
        b = p['busto']; coscia = 0.18 if R > 0.106 else 0.13
        L = LOOK.get(nome, {}); LC = dict(col, **L.get('colori', {})); seme = sum(map(ord, nome))
        maniche = L.get('maniche', b.get('maniche', 'tubo')); b = dict(b, maniche=maniche)
        tipo = L.get('sopra', p.get('maglia', 'maglietta')); larga = L.get('larga', 1.0)
        if tipo == 'giacca':                                                  # il completo (giacca di Tesla), ora più fine e di lana
            f, lo, hi = PT.giacca(b, maniche); fv = f; v, t = V.estrai(f, lo, hi, 0.0016, 6, 26000)
            V.salva(PZ, f'{nome}_maglia', v, t, LC['maglia'], L.get('stoffa', 'lana'))
            f, lo, hi = PT.pettorina(b); v, t = PZ.estrai(f, lo, hi, 0.0016, 4, 4000); PZ.salva(f'{nome}_pettorina', v, t, col['camicia'], extra=dict(stoffa='cotone'))
            manica = dict(larga=1.0, stoffa=L.get('stoffa', 'lana'))
        else:
            f, lo, hi, parti, m = V.maglia2(b, tipo, larga=larga, lungo=L.get('lungo', 0.0), seme=seme); fv = f
            v, t = V.estrai(f, lo, hi, 0.0015, 6, 30000)
            chiaro = (0.2126 * int(LC['maglia'][1:3], 16) + 0.7152 * int(LC['maglia'][3:5], 16) + 0.0722 * int(LC['maglia'][5:7], 16)) / 255 > 0.45
            reg = {1: dict(colore=LC.get('lacci_felpa', '#ECEAE4'), stoffa='lacci'),     # cerniera e puntali: canna di fucile sui capi scuri (l'argento era una riga bianca)
                   2: dict(colore=LC.get('zip', '#B9B9BE' if chiaro else '#45454B'), stoffa='metallo')}
            if tipo == 'tuta': reg[1] = dict(colore=LC.get('banda', BIANCO_SUOLA), stoffa='nylon')
            if tipo == 'giacca_aperta': reg[1] = dict(colore=LC.get('interno', '#101012'), stoffa='cotone')
            V.salva(PZ, f'{nome}_maglia', v, t, LC['maglia'], STOFFA_SOPRA[tipo], parti, reg)
            if maniche == 'corte': manica = dict(corta=L.get('corta', 0.55), larga=larga, stoffa=STOFFA_SOPRA[tipo])
            else:
                manica = dict(larga=max(larga, 1.14) if tipo == 'piumino' else larga * (1.04 if tipo in ('bomber', 'felpa') else 1.0),
                              polsino=tipo in ('felpa', 'felpa_semplice', 'bomber', 'tuta', 'piumino'), trapunta=7 if tipo == 'piumino' else 0, stoffa=STOFFA_SOPRA[tipo])
                if tipo == 'tuta': manica['strisce'] = dict(colore=LC.get('banda', BIANCO_SUOLA), stoffa='nylon')
        if L.get('collane'):                                                  # le collane nuove, appoggiate sul vestito
            for ic, (stile, drop, cio) in enumerate(L['collane']):
                f, lo, hi = collana(fv, b['cy'] + b['hy'], stile, drop, cio, seme)
                v, t = V.estrai(f, lo, hi, 0.0008 if stile == 'cubana' else 0.0006, 2, 26000 if stile == 'cubana' else 16000)
                PZ.salva(f'{nome}_catena' if ic == 0 else f'{nome}_lunga_catena', v, t, LC['catena'])
        elif p.get('catena'):
            f, lo, hi = catena(b, grossa=p['catena'] == 'grossa'); v, t = PZ.estrai(f, lo, hi, 0.0011, 3, 7000); PZ.salva(f'{nome}_catena', v, t, col['catena'])
        s = p['sotto']; taglio = L.get('taglio', 'gonna' if p.get('gambe') == 'gonna' else 'jeans')
        if taglio == 'gonna':
            f, lo, hi = PT.gonna(s); v, t = V.estrai(f, lo, hi, 0.0018, 6, 24000); V.salva(PZ, f'{nome}_sotto', v, t, LC['sotto'], 'cotone')
            f, lo, hi = PT.gonna_seduta(s, coscia); v, t = V.estrai(f, lo, hi, 0.0018, 6, 24000); V.salva(PZ, f'{nome}_seduto', v, t, LC['sotto'], 'cotone')
        else:
            regS = {1: dict(colore=LC.get('banda', BIANCO_SUOLA), stoffa='nylon')}
            pose = [('sotto', 'piedi', 0), ('seduto', 'seduto', 0)] + ([('passoA', 'passo', 1), ('passoB', 'passo', -1)] if p.get('cammina') else [])
            for nomeP, posa, fase in pose:
                f, lo, hi, parti = V.pantaloni2(s, taglio, posa, fase, coscia, seme); v, t = V.estrai(f, lo, hi, 0.0016, 6, 30000)
                V.salva(PZ, f'{nome}_{nomeP}', v, t, LC['sotto'], L.get('stoffa_sotto', STOFFA_SOTTO[taglio]), parti, regS)
        bimbo = R < 0.106 and p['testa'][1] < 0.7
        misura = (0.05, 0.03, 0.034) if bimbo else (0.06, 0.034, 0.038); xp = 0.042 if bimbo else 0.05
        stile = L.get('scarpe', 'sneaker')
        nuda = taglio == 'gonna' and stile == 'elegante'                       # col vestito lungo e le scarpe eleganti si vede la caviglia
        regC = {1: dict(colore=LC.get('suola', '#2A201A' if stile == 'elegante' else BIANCO_SUOLA), stoffa='gomma'),
                2: dict(colore=LC.get('lacci', LC['scarpe']), stoffa='lacci'),
                3: dict(colore=p['pelle'] if nuda else ('#1A1A1E' if stile == 'elegante' else '#ECEBE6'), stoffa='pelle_viva' if nuda else 'calza')}
        for lato, x in (('S', -xp), ('D', xp)):
            f, lo, hi, parti = V.scarpa2(x, misura, stile); v, t = V.estrai(f, lo, hi, 0.0011, 6, 9000)
            V.salva(PZ, f'{nome}_scarpa{lato}', v, t, LC['scarpe'], 'camoscio' if stile == 'alta' else 'scarpa', parti, regC)
        spalla = [b['hx'] * 0.86, b['spalla'] - 0.03, 0.0]
        riposo = dict(gomito=[float(x) for x in b['gomito'] - np.array(spalla)], mano=[float(x) for x in b['polso'] - np.array(spalla) + np.array([0, -0.015, 0])])
        SCHELETRI[nome] = dict(R=R, testa=p['testa'], pelle=p['pelle'], ovale=[float(x) for x in OV], collo=[float(b['cy'] + b['hy'] - 0.03), float(c[1] - R * OV[1] * 0.55)],
                               gambe='tubo', braccio=[float(x) for x in spalla], maniche=maniche, manica=manica,
                               anca=[float(xp), float(s.get('caviglia', 0.05)), 0.0], caviglia=float(misura[2] * 1.05), mano=float(p['mano']), rm=float(b['rm']),
                               riposo=riposo, seduto=dict(coscia=coscia, ginocchio=float(s['cy'] - 0.036), fondo=float(s['cy'] - 0.06), corti=False),
                               **(dict(anelli=True, orologio=dict(lato='D', colore=LC['catena'])) if L.get('gioielli') else {}),
                               pezzi=[k for k in PZ.PEZZI if k.startswith(nome + '_') and not k.endswith('_seduto') and not k.endswith('_testa') and '_passo' not in k and not any(k.startswith(o + '_') for o in PERSONAGGI if o != nome and o.startswith(nome + '_'))], cammina=bool(p.get('cammina')))
    if not SOLO or 'mani' in SOLO:
        for forma in ('aperta', 'pugno', 'indice', 'artiglio', 'presa'):
            f, lo, hi = mano(0.024, False, forma); v, t = PZ.estrai(f, lo, hi, 0.024 * 0.06, 6, 4500); PZ.salva('mano' if forma == 'aperta' else f'mano_{forma}', v, t, '#E9BE97')
    if not SOLO or 'mani' in SOLO or 'anelli' in SOLO:                        # le mani con gli anelli d'oro (Guè da grande)
        for forma in ('aperta', 'pugno', 'indice', 'artiglio', 'presa'):
            f0, lo, hi = mano(0.024, False, forma); fa = anelli_mano(0.024, forma)
            fu = lambda P, f0=f0, fa=fa: smin(f0(P), fa(P), 0.0005)
            v, t = V.estrai(fu, lo, hi, 0.0008, 4, 9000)
            V.salva(PZ, 'mano_anelli' + ('' if forma == 'aperta' else '_' + forma), v, t, '#E9BE97', 'pelle_viva', [(1, V.dentro(fa, 0.0006))],
                    {1: dict(colore='#E3B43F', stoffa='oro')})
    nome_j = os.path.join(OUT, 'pezzi.json')
    vecchio = json.load(open(nome_j)) if SOLO and os.path.exists(nome_j) else dict(pezzi={}, scheletri={})
    vecchio['pezzi'].update(PZ.PEZZI); vecchio['scheletri'].update(SCHELETRI)
    vecchio['nota'] = 'pezzi dei pupazzetti del video su Guè (stile Senti Qua!): ogni pezzo una superficie sola'
    json.dump(vecchio, open(nome_j, 'w'), indent=1)
    print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)

if __name__ == '__main__':
    if sys.argv[1:2] == ['teste']: teste(sys.argv[2].split(','))
    else: costruisci()
