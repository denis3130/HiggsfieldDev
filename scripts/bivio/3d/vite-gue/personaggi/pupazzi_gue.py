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
OUT = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != '-' else os.path.join(QUI, 'dati')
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
PERSONAGGI = {
    # --- Guè (l'occhio sinistro socchiuso lo disegna la faccia in pupazzo.js)
    'gue_neonato': dict(neonato=True, R=0.085, testa=[0, 0.30, 0.0], pelle=P2, colori=dict(fagotto='#F4EEDD')),
    'gue_bimbo': dict(cammina=True, **corpo('bambino'), pelle=P2, capelli='corti', maglia='felpa_semplice',
                      colori=dict(maglia='#B8442F', sotto='#3F5E8C', scarpe='#F2F2EE', capelli='#2A1D17')),
    'gue_ragazzo': dict(cammina=True, **corpo('ragazzo', baggy=1.35), pelle=P2, capelli='corti_corti', maglia='felpa',
                        colori=dict(maglia='#2B3550', sotto='#3A5683', scarpe='#F2F2EE', capelli='#1F1612')),
    'gue_giovane': dict(cammina=True, **corpo('adulto', h=0.01, maniche='corte', baggy=1.3), pelle=P2, capelli='rasati', maglia='maglietta', catena='fine',
                        cappello='cappellino_curvo',                          # ai tempi del Club Dogo (4/12 sera; visiera curva il 5/12)
                        colori=dict(maglia='#EDEDEA', sotto='#1E1E22', scarpe='#F2F2EE', capelli='#6A5546', catena='#E3B43F', cappello='#18181C')),
    'gue_adulto': dict(cammina=True, **corpo('adulto', h=0.01), pelle=P2, capelli='rasati', maglia='giubbotto', catena='grossa',
                       colori=dict(maglia='#1B1B1F', sotto='#22262E', scarpe='#151518', capelli='#6A5546', catena='#E3B43F')),
    'gue_oggi': dict(cammina=True, **corpo('adulto', h=0.01, maniche='corte', hx=0.102), pelle=P2, capelli='rasati', maglia='maglietta', catena='grossa',
                     colori=dict(maglia='#151517', sotto='#151517', scarpe='#F2F2EE', capelli='#6A5546', catena='#E3B43F')),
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
                           colori=dict(maglia='#A8322D', sotto='#3A5683', scarpe='#2A2A2E', capelli='#3A2A20', camicia='#EDEBE4')),
    'dargen': dict(**corpo('adulto', h=0.01), pelle=P1, capelli='mossi', maglia='giacca',
                   colori=dict(maglia='#141418', sotto='#141418', scarpe='#151518', capelli='#3A2A20', camicia='#EDEBE4')),
    'jake_ragazzo': dict(cammina=True, **corpo('ragazzo', h=0.03, hx=0.1, hz=0.064, baggy=1.4), pelle=P1, capelli=None, cappello='cappellino_dietro', maglia='felpa',
                         colori=dict(maglia='#8B8F96', sotto='#3A5683', scarpe='#F2F2EE', cappello='#C23A30')),
    'jake': dict(cammina=True, **corpo('adulto', h=0.04, hx=0.118, hz=0.076, pancia=True, rm=0.042), pelle=P1, capelli=None, cappello='cappellino', maglia='felpa',
                 colori=dict(maglia='#1E1E22', sotto='#2A2E36', scarpe='#F2F2EE', cappello='#141416')),
    'donjoe': dict(**corpo('adulto', h=0.0), pelle=P1, capelli=None, cappello='berretto', maglia='giubbotto',
                   colori=dict(maglia='#3E4A3A', sotto='#2A2E36', scarpe='#1A1A1D', cappello='#2E2E33')),
    'harsh': dict(**corpo('adulto', h=0.01, maniche='corte'), pelle=P2, capelli=None, cappello='cappellino', cuffie='collo', maglia='maglietta',
                  colori=dict(maglia='#1E1E22', sotto='#2A2E36', scarpe='#F2F2EE', cappello='#2B3550', cuffie='#1A1A1D')),
    'marracash': dict(cammina=True, **corpo('adulto', h=0.02), pelle=P3, capelli='corti_corti', maglia='giubbotto',
                      colori=dict(maglia='#6E1F26', sotto='#1B1B1F', scarpe='#151518', capelli='#141210')),
    'fedez': dict(**corpo('adulto', h=0.02, hx=0.092), pelle=P1, capelli='corti_su', maglia='felpa',
                  colori=dict(maglia='#C9CDD4', sotto='#2A2E36', scarpe='#F2F2EE', capelli='#D9C27A')),
    'jax': dict(**corpo('adulto', h=0.0, maniche='corte'), pelle=P1, capelli=None, cappello='cappellino', maglia='maglietta',
                colori=dict(maglia='#2E2E33', sotto='#3A5683', scarpe='#F2F2EE', cappello='#E8E6E0')),
    'sfera': dict(cammina=True, **corpo('adulto', h=0.02, hx=0.09, maniche='corte'), pelle=P1, capelli='corti_su', maglia='maglietta', catena='fine',
                  colori=dict(maglia='#C8452D', sotto='#C8452D', scarpe='#F2F2EE', capelli='#E8A8C8', catena='#D8D8DC')),
    'elettra': dict(**corpo('adulto', h=-0.01, hx=0.086, hz=0.056), pelle=P1, capelli='lunghi', maglia='maglietta', gambe='gonna',
                    colori=dict(maglia='#E86FA0', sotto='#E86FA0', scarpe='#E86FA0', capelli='#F2C6D2')),
    'geolier': dict(**corpo('adulto', h=0.0), pelle=P3, capelli='mossi', maglia='giacca',
                    colori=dict(maglia='#EDEDEA', sotto='#EDEDEA', scarpe='#F2F2EE', capelli='#141210', camicia='#151517')),
    'luche': dict(**corpo('adulto', h=0.0), pelle=P3, capelli='rasati', maglia='giacca',
                  colori=dict(maglia='#151517', sotto='#151517', scarpe='#151518', capelli='#4E4038', camicia='#151517')),
    'gigi': dict(**corpo('adulto', h=-0.01, pancia=True, hx=0.102), pelle=P1, capelli='gigi', maglia='giacca',
                 colori=dict(maglia='#22304A', sotto='#22304A', scarpe='#151518', capelli='#3A3330', camicia='#EDEBE4')),
    'elodie': dict(**corpo('adulto', h=0.0, hx=0.086, hz=0.056), pelle=P4, capelli='lunghi', maglia='maglietta', gambe='gonna',
                   colori=dict(maglia='#151517', sotto='#151517', scarpe='#151517', capelli='#1C1612')),
    'lazza': dict(**corpo('adulto', h=0.01), pelle=P1, capelli='corti_corti', maglia='giubbotto',
                  colori=dict(maglia='#E8E6E0', sotto='#1B1B1F', scarpe='#F2F2EE', capelli='#141210')),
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
    'dargen': dict(sopra='giacca', taglio='eleganti', scarpe='elegante'),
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
STOFFA_SOPRA = dict(maglietta='cotone', felpa='felpa', felpa_semplice='felpa', bomber='nylon', pelle='pelle', piumino='nylon', tuta='nylon',
                    giacca_aperta='lana', giacca='lana')
STOFFA_SOTTO = dict(jeans='jeans', larghi='jeans', cargo='tela', tuta='nylon', eleganti='lana', gonna='cotone')

def capelli_di(nome, p, c, R):
    k = p.get('capelli')
    if k is None: return None
    if k == 'corti': return ovale(*corti(c, R)[:1], c, *corti(c, R)[1:])
    if k == 'corti_corti': f, lo, hi = corti(c, R, spess=0.0065, su=0.004); return ovale(f, c, lo, hi)
    if k == 'corti_su': f, lo, hi = corti(c, R, spess=0.012, su=0.03); return ovale(f, c, lo, hi)
    if k == 'rasati': f, lo, hi = rasati(c, R); return ovale(f, c, lo, hi)
    if k == 'mossi': f, lo, hi = mossi(c, R, seme=sum(map(ord, nome))); return ovale(f, c, lo, hi)
    if k == 'lunghi': f, lo, hi = lunghi(c, R, giu=0.2); return ovale(f, c, lo, hi)
    if k == 'lunghi_corti': f, lo, hi = lunghi(c, R, giu=0.11); return ovale(f, c, lo, hi)
    if k == 'caschetto': f, lo, hi = caschetto(c, R); return ovale(f, c, lo, hi)
    if k == 'gigi': f, lo, hi = corti(c, R, spess=0.016, su=0.026, av=0.46); return ovale(f, c, lo, hi)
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
        fh = capelli_di(nome, p, c, R)
        if fh is not None: v, t = PZ.estrai(*fh, 0.0018, 8, 14000); PZ.salva(f'{nome}_capelli', v, t, col['capelli'])
        cap = p.get('cappello')
        if cap:
            if cap == 'cappellino_curvo':                                     # (5/12) la visiera curva col sotto di un altro colore
                f, lo, hi, sotto = cappellino(c, R, curva=True)
                f, lo, hi = ovale(f, c, lo, hi); v, t = PZ.estrai(f, lo, hi, 0.0016, 6, 12000)
                PZ.salva(f'{nome}_cappello', v, t, col['cappello'])           # tutto di un colore: il sotto verde aveva il bordo a dentini
            else:
                f, lo, hi = {'cappellino': lambda: cappellino(c, R), 'cappellino_dietro': lambda: cappellino(c, R, dietro=True), 'berretto': lambda: berretto(c, R)}[cap]()
                f, lo, hi = ovale(f, c, lo, hi); v, t = PZ.estrai(f, lo, hi, 0.0018, 6, 9000); PZ.salva(f'{nome}_cappello', v, t, col['cappello'])
        if p.get('cuffie'):
            f, lo, hi = cuffie(c, R, al_collo=p['cuffie'] == 'collo'); v, t = PZ.estrai(f, lo, hi, 0.0018, 4, 6000); PZ.salva(f'{nome}_cuffie', v, t, col['cuffie'])
        b = p['busto']; coscia = 0.18 if R > 0.106 else 0.13
        L = LOOK.get(nome, {}); LC = dict(col, **L.get('colori', {})); seme = sum(map(ord, nome))
        maniche = L.get('maniche', b.get('maniche', 'tubo')); b = dict(b, maniche=maniche)
        tipo = L.get('sopra', p.get('maglia', 'maglietta')); larga = L.get('larga', 1.0)
        if tipo == 'giacca':                                                  # il completo (giacca di Tesla), ora più fine e di lana
            f, lo, hi = PT.giacca(b, maniche); fv = f; v, t = V.estrai(f, lo, hi, 0.0016, 6, 26000)
            V.salva(PZ, f'{nome}_maglia', v, t, LC['maglia'], 'lana')
            f, lo, hi = PT.pettorina(b); v, t = PZ.estrai(f, lo, hi, 0.0016, 4, 4000); PZ.salva(f'{nome}_pettorina', v, t, col['camicia'], extra=dict(stoffa='cotone'))
            manica = dict(larga=1.0, stoffa='lana')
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
                V.salva(PZ, f'{nome}_{nomeP}', v, t, LC['sotto'], STOFFA_SOTTO[taglio], parti, regS)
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
        SCHELETRI[nome] = dict(R=R, testa=p['testa'], pelle=p['pelle'], ovale=[float(x) for x in OVALE], collo=[float(b['cy'] + b['hy'] - 0.03), float(c[1] - R * OVALE[1] * 0.55)],
                               gambe='tubo', braccio=[float(x) for x in spalla], maniche=maniche, manica=manica,
                               anca=[float(xp), float(s.get('caviglia', 0.05)), 0.0], caviglia=float(misura[2] * 1.05), mano=float(p['mano']), rm=float(b['rm']),
                               riposo=riposo, seduto=dict(coscia=coscia, ginocchio=float(s['cy'] - 0.036), fondo=float(s['cy'] - 0.06), corti=False),
                               **(dict(anelli=True, orologio=dict(lato='D', colore=LC['catena'])) if L.get('gioielli') else {}),
                               pezzi=[k for k in PZ.PEZZI if k.startswith(nome + '_') and not k.endswith('_seduto') and '_passo' not in k and not any(k.startswith(o + '_') for o in PERSONAGGI if o != nome and o.startswith(nome + '_'))], cammina=bool(p.get('cammina')))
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
    costruisci()
