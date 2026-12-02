# pupazzi_tesla.py [cartella]: i pupazzetti del video su Nikola Tesla, nello stile del taxi (taxi-scheda/personaggi/pupazzi.py: testa tonda
# bianca con la faccia disegnata, braccia e gambe a stecchino, capelli/vestiti/scarpe/mani ognuno una superficie sola).
# Tesla a tre età (giovane coi capelli neri e la riga in mezzo, adulto brizzolato, vecchio coi capelli bianchi), la madre e la levatrice
# (gonna lunga e fazzoletto), Edison, Westinghouse, la cameriera dell'albergo, l'agente del governo col cappello, il giudice con la toga.
# Uscita: pezzi.json (pezzi + scheletri, come pupazzi.py) e un .bin per pezzo, letti da sets/pupazzo.js.
import sys, os, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, '..', '..', 'taxi-scheda', 'personaggi'))
import pupazzi as PZ
from pupazzi import smin, smax, sfera, ellissoide, capsula, scatola, estrai, regione, maglietta, pantaloni, pantaloni_seduti, scarpa, mano, \
    capelli_lisci, capelli_vecchio, uv_cilindro
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(QUI, 'dati')
os.makedirs(OUT, exist_ok=True); PZ.OUT = OUT
SOLO = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None

# ---------------------------------------------------------------- capelli e cappelli nuovi
def capelli_riga(c, R, volume=1.0):
    """capelli pettinati all'indietro con la riga in mezzo (Tesla): calotta con due bande gonfie ai lati della riga"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        cal = smax(d - (R + 0.016 + 0.012 * volume * np.clip(n[:, 1], 0, 1)), regione(P, c, 0.52, -0.02, -0.5), 0.01)
        for s in (-1, 1):                                                    # le due bande pettinate indietro, gonfie davanti
            cal = smin(cal, ellissoide(P, c + [s * 0.065, 0.118 + 0.01 * volume, 0.035], [0.075, 0.05 * volume + 0.01, 0.12]), 0.03)
        riga = capsula(P, c + [0, R + 0.04, 0.16], c + [0, R + 0.045, -0.1], 0.0075)
        return smax(cal, -riga, 0.004)
    return f, c - R - 0.07, c + R + 0.09

def fazzoletto(c, R):
    """il fazzoletto da contadina: copre testa, lati e nuca, lascia libera la faccia; il nodo dietro"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9); n = q / d[:, None]
        g = smax(d - (R + 0.02), regione(P, c, 0.42, -0.62, -0.95), 0.012)
        g = smax(g, -(d - (R + 0.004)), 0.004)                               # un guscio, non una palla
        return smin(g, sfera(P, c + [0, -0.03, -R - 0.02], 0.035), 0.02)
    return f, c - R - 0.08, c + R + 0.06

def chignon(c, R):
    """capelli raccolti: calotta liscia e la crocchia dietro, fuse"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; d = np.linalg.norm(q, axis=1).clip(1e-9)
        cal = smax(d - (R + 0.014), regione(P, c, 0.55, -0.1, -0.55), 0.01)
        return smin(cal, ellissoide(P, c + [0, 0.02, -R - 0.03], [0.07, 0.06, 0.05]), 0.03)
    return f, c - R - 0.1, c + R + 0.08

def cuffietta(c, R):
    """la cuffietta bianca della cameriera: una fascia ondulata sopra la fronte"""
    c = np.asarray(c, float)
    def f(P):
        q = P - c; ang = np.arctan2(q[:, 0], q[:, 2]); e = P - (c + [0, 0.13, 0.03]); ry = 0.035 + 0.01 * np.cos(ang * 8)
        g = (np.sqrt((e[:, 0] / 0.12) ** 2 + (e[:, 1] / ry) ** 2 + (e[:, 2] / 0.07) ** 2) - 1.0) * 0.03
        return smax(g, -(np.linalg.norm(q, axis=1) - (R + 0.006)), 0.004)
    return f, c - R - 0.05, c + R + 0.08

def fedora(c, R):
    """il cappello degli agenti: cupola con la piega in cima e la tesa tutto intorno"""
    c = np.asarray(c, float)
    def f(P):
        cup = ellissoide(P, c + [0, 0.135, -0.005], [R * 0.92, 0.085, R * 0.98])
        cup = smax(cup, c[1] + 0.085 - P[:, 1], 0.01)
        cup = smax(cup, -capsula(P, c + [0, 0.225, 0.08], c + [0, 0.215, -0.08], 0.022), 0.012)   # la piega
        tesa = ellissoide(P, c + [0, 0.092, 0.0], [R * 1.45, 0.012, R * 1.5])
        return smin(cup, tesa, 0.02)
    return f, c - R - 0.12, c + R + 0.14

# ---------------------------------------------------------------- vestiti nuovi
def pettorina(sp, papillon=True):
    """la camicia bianca nello scollo della giacca, col colletto e il papillon nero (un pezzo solo, davanti al petto)"""
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']
    def f(P):
        top = cy + hy; z = hz + 0.004
        v = np.maximum(np.abs(P[:, 0]) - 0.012 - 0.05 * np.clip((P[:, 1] - (cy + 0.01)) / (hy * 0.95), 0, 1), np.maximum(cy - 0.0 - P[:, 1], P[:, 1] - top))
        v = np.maximum(v, np.abs(P[:, 2] - z) - 0.006)
        col = capsula(P, [-0.035, top - 0.002, hz * 0.55], [0.035, top - 0.002, hz * 0.55], 0.016)
        return smin(v, col, 0.008)
    return f, [-hx, cy - 0.03, 0], [hx, cy + hy + 0.05, hz + 0.05]
def papillon(sp):
    cy, hy, hz = sp['cy'], sp['hy'], sp['hz']
    def f(P):
        top = cy + hy - 0.01; out = sfera(P, [0, top, hz + 0.018], 0.01)
        for s in (-1, 1): out = smin(out, ellissoide(P, [s * 0.022, top, hz + 0.016], [0.02, 0.013, 0.008]), 0.006)
        return out
    return f, [-0.06, cy + hy - 0.05, hz - 0.02], [0.06, cy + hy + 0.03, hz + 0.05]

def gonna(sp):
    """gonna lunga a campana, dalla vita alle caviglie"""
    cy, hx, hz, fondo = sp['cy'], sp['hx'], sp['hz'], sp['caviglia']
    def f(P):
        t = np.clip((cy - P[:, 1]) / (cy - fondo), 0, 1)
        rx = hx * (1.0 + 0.55 * t); rz = hz * (1.0 + 0.75 * t)
        e = np.sqrt((P[:, 0] / rx) ** 2 + (P[:, 2] / rz) ** 2) - 1.0
        g = e * np.minimum(rx, rz)
        g = smax(g, P[:, 1] - (cy + 0.04), 0.02)
        return smax(g, fondo - P[:, 1], 0.01)
    return f, [-hx * 1.7, fondo - 0.02, -hz * 1.9], [hx * 1.7, cy + 0.08, hz * 1.9]
def gonna_seduta(sp, coscia):
    """la gonna da seduta: un blocco morbido sopra le cosce e giù fino alle caviglie davanti"""
    cy, hx, hz, fondo = sp['cy'], sp['hx'], sp['hz'], sp['caviglia']
    def f(P):
        a = scatola(P, [0, cy - 0.02, coscia * 0.45], [hx * 1.15, 0.05, coscia * 0.62], 0.04)
        b = scatola(P, [0, (cy + fondo) / 2 - 0.03, coscia + 0.01], [hx * 1.2, (cy - fondo) / 2, 0.045], 0.035)
        return smin(a, b, 0.03)
    return f, [-hx * 1.5, fondo - 0.02, -hz - 0.05], [hx * 1.5, cy + 0.08, coscia + 0.12]

def grembiule(sp, alto=True):
    """il grembiule bianco davanti: dal petto (o dalla vita) fin sotto le ginocchia, appena staccato dal vestito"""
    cy, hx, hz = sp['cy'], sp['hx'], sp['hz']; y1 = sp['petto'] if alto else cy; y0 = sp['gin']
    def f(P):
        t = np.clip((y1 - P[:, 1]) / (y1 - y0), 0, 1)
        z = hz * (1.0 + 0.62 * t) + 0.012
        g = np.maximum(np.abs(P[:, 0]) - hx * (0.75 + 0.45 * t), np.maximum(P[:, 1] - y1, y0 - P[:, 1]))
        return smax(g, np.abs(P[:, 2] - z) - 0.006, 0.004)
    return f, [-hx * 1.4, y0 - 0.02, 0], [hx * 1.4, y1 + 0.03, hz * 1.9]

def cappotto(sp):
    """la parte di sotto del trench: si apre a campana dalla vita al ginocchio (aperto davanti)"""
    cy, hx, hz, y0 = sp['cy'], sp['hx'], sp['hz'], sp['gin']
    def f(P):
        t = np.clip((cy - P[:, 1]) / (cy - y0), 0, 1)
        rx = hx * (1.05 + 0.3 * t); rz = hz * (1.1 + 0.4 * t)
        e = (np.sqrt((P[:, 0] / rx) ** 2 + (P[:, 2] / rz) ** 2) - 1.0) * np.minimum(rx, rz)
        g = smax(e, -(e + 0.01), 0.002)                                       # guscio di 1 cm
        g = smax(g, np.maximum(P[:, 1] - (cy + 0.02), y0 - P[:, 1]), 0.006)
        apertura = np.maximum(np.abs(P[:, 0]) - 0.015 - 0.04 * t, -P[:, 2])
        return smax(g, -apertura, 0.004)
    return f, [-hx * 1.5, y0 - 0.02, -hz * 1.6], [hx * 1.5, cy + 0.05, hz * 1.6]

def pantaloni_passo(sp, fase):
    """i pantaloni mentre si cammina: una gamba avanti e l'altra indietro (fase +1: la sinistra avanti, -1: la destra), un pezzo solo"""
    cy, hx, hz, r = sp['cy'], sp['hx'], sp['hz'], sp['r']
    def f(P):
        b = scatola(P, [0, cy, 0], [hx, 0.045, hz], 0.035)
        for s in (-1, 1):
            dz = -s * fase * 0.075; g = [s * hx * 0.52, (cy + sp['caviglia']) / 2, dz * 0.45]
            k = smin(capsula(P, [s * hx * 0.5, cy - 0.01, 0.0], g, r * 1.15, r * 1.07), capsula(P, g, [s * hx * 0.55, sp['caviglia'], dz], r * 1.07, r), r * 0.4)
            b = smin(b, k, 0.025)
        return smax(b, sp['caviglia'] - P[:, 1], 0.004)
    return f, [-hx - 0.1, sp['caviglia'] - 0.02, -hz - 0.15], [hx + 0.1, cy + 0.08, hz + 0.15]

# ---------------------------------------------------------------- la giacca (v2, «personaggi più dettagliati»): i revers a V, tre bottoni, le tasche
def giacca(sp, maniche):
    f0, lo, hi = PZ.maglietta(sp, maniche)
    cy, hx, hy, hz = sp['cy'], sp['hx'], sp['hy'], sp['hz']
    def davanti(y):                                                           # dov'è il davanti della giacca a quell'altezza (la pancia sporge)
        z = np.full_like(np.asarray(y, float), hz)
        if sp.get('pancia'):
            k = np.clip(1 - ((np.asarray(y, float) - (cy - hy * 0.25)) / (hy * 0.75)) ** 2, 0, 1); z = np.maximum(z, hz * 0.3 + hz * 1.05 * np.sqrt(k))
        return z
    def f(P):
        d = f0(P)
        for s in (-1, 1):                                                     # i revers: due creste dal collo al primo bottone
            y0, y1 = cy + hy - 0.008, cy - 0.03
            d = smin(d, capsula(P, [s * hx * 0.42, y0, float(davanti(y0)) - 0.004], [s * 0.007, y1, float(davanti(y1)) + 0.001], 0.0065, 0.0042), 0.006)
        for k in range(3):                                                    # i bottoni
            y = cy - 0.045 - k * 0.034; d = smin(d, sfera(P, [0.011, y, float(davanti(y)) + 0.0012], 0.0058), 0.0018)
        for s in (-1, 1):                                                     # le tasche
            y = cy - 0.085; z = float(davanti(y)); d = smin(d, capsula(P, [s * hx * 0.32, y, z - 0.001], [s * hx * 0.74, y, z - 0.006], 0.0036), 0.003)
        return d
    return f, lo, hi

# ---------------------------------------------------------------- i personaggi
def adulto(h=0.0, hx=0.1, hz=0.064, pancia=False, rm=0.044):
    """le misure di un adulto alto (h = quanto più alto del liscio)"""
    sp = 0.585 + h
    return dict(R=0.16, testa=[0, 0.762 + h, 0.0], spalle=sp, anca=0.37 + h,
                busto=dict(cy=0.49 + h, hx=hx, hy=0.122, hz=hz, spalla=sp, fondo=0.36 + h * 0.6, rm=rm, maniche='tubo', pancia=pancia,
                           gomito=np.array([hx + 0.045, 0.47 + h * 0.8, 0.02]), polso=np.array([hx + 0.065, 0.37 + h * 0.6, 0.04]),
                           petto=0.56 + h, gin=0.2 + h * 0.4),
                sotto=dict(tipo='lunghi', cy=0.35 + h * 0.6, hx=hx * 0.95, hz=hz * 1.0, r=0.021, caviglia=0.05))
T = 0.1                                                                       # Tesla era altissimo
PERSONAGGI = {
    'tesla_giovane': dict(cammina=True, **adulto(T, hx=0.094, hz=0.06), gambe='tubo', pelle='#F4EEE2', capelli='riga', camicia=True,
                          colori=dict(maglia='#2A2B33', sotto='#2A2B33', scarpe='#151417', capelli='#18171B', camicia='#F6F4EE')),
    'tesla_adulto': dict(cammina=True, **adulto(T, hx=0.094, hz=0.06), gambe='tubo', pelle='#F2EBDF', capelli='riga', camicia=True,
                         colori=dict(maglia='#33343C', sotto='#33343C', scarpe='#151417', capelli='#55545C', camicia='#F2F0EA')),
    'tesla_vecchio': dict(cammina=True, **adulto(T - 0.02, hx=0.09, hz=0.058), gambe='tubo', pelle='#F1E8DA', capelli='riga_bianca', camicia=True,
                          colori=dict(maglia='#3B3A40', sotto='#3B3A40', scarpe='#1A191C', capelli='#EEECE6', camicia='#EDEBE4')),
    'madre': dict(**adulto(-0.02, hx=0.098, hz=0.064), gambe='gonna', pelle='#F4EEE2', capelli='fazzoletto',
                  colori=dict(maglia='#4A3B36', sotto='#3C302C', scarpe='#2A221E', capelli='#8C2F2C')),
    'levatrice': dict(**adulto(-0.03, hx=0.105, hz=0.07, pancia=True), gambe='gonna', pelle='#F0E6D6', capelli='fazzoletto', grembiule=True,
                      colori=dict(maglia='#5B4A3A', sotto='#4D3F33', scarpe='#2A221E', capelli='#3E4A3C', grembiule='#ECE7DA')),
    'edison': dict(**adulto(0.0, hx=0.112, hz=0.074, pancia=True), gambe='tubo', pelle='#F4EEE2', capelli='lisci_edison', camicia=True,
                   colori=dict(maglia='#4E4A44', sotto='#55524D', scarpe='#1D1B19', capelli='#4A3B2E', camicia='#F3F1EA')),
    'westinghouse': dict(**adulto(0.04, hx=0.122, hz=0.08, pancia=True), gambe='tubo', pelle='#F2EADC', capelli='vecchio', camicia=True,
                         colori=dict(maglia='#2B2C35', sotto='#2B2C35', scarpe='#151417', capelli='#C9C5BC', camicia='#F2F0EA')),
    'cameriera': dict(**adulto(-0.04, hx=0.095, hz=0.062), gambe='gonna', pelle='#F4EEE2', capelli='chignon', cuffietta=True, grembiule=True,
                      colori=dict(maglia='#1E1D22', sotto='#1E1D22', scarpe='#151417', capelli='#3A2A22', cappello='#F4F2EC', grembiule='#F4F2EC')),
    'agente': dict(cammina=True, **adulto(0.03, hx=0.105, hz=0.068), gambe='tubo', pelle='#F2EADC', capelli=None, fedora=True, cappotto=True,
                   colori=dict(maglia='#8E7A5E', sotto='#2B2C33', scarpe='#151417', cappello='#3A3A40', cappotto='#8E7A5E')),
    'giudice': dict(**adulto(0.0, hx=0.11, hz=0.07), gambe='gonna', pelle='#F2EADC', capelli='vecchio',
                    colori=dict(maglia='#141317', sotto='#141317', scarpe='#151417', capelli='#D6D3CB')),
}

def costruisci():
    SCHELETRI = {}
    for nome, p in PERSONAGGI.items():
        if SOLO and nome not in SOLO: continue
        c = np.array(p['testa'], float); R = p['R']; col = p['colori']; passo = 0.0028
        f = None
        if p['capelli'] == 'riga': f, lo, hi = capelli_riga(c, R)
        elif p['capelli'] == 'riga_bianca': f, lo, hi = capelli_riga(c, R, volume=0.8)
        elif p['capelli'] == 'fazzoletto': f, lo, hi = fazzoletto(c, R)
        elif p['capelli'] == 'chignon': f, lo, hi = chignon(c, R)
        elif p['capelli'] == 'lisci_edison': f, lo, hi = capelli_lisci(c, R, lato=-1)
        elif p['capelli'] == 'vecchio': f, lo, hi = capelli_vecchio(c, R)
        if f is not None: v, t = PZ.estrai(f, lo, hi, 0.0024, 8); PZ.salva(f'{nome}_capelli', v, t, col['capelli'])
        if p.get('cuffietta'): f, lo, hi = cuffietta(c, R); v, t = PZ.estrai(f, lo, hi, 0.002, 4); PZ.salva(f'{nome}_cappello', v, t, col['cappello'])
        if p.get('fedora'): f, lo, hi = fedora(c, R); v, t = PZ.estrai(f, lo, hi, 0.0024, 6); PZ.salva(f'{nome}_cappello', v, t, col['cappello'])
        b = p['busto']; maniche = b.get('maniche', 'tubo'); coscia = 0.17
        f, lo, hi = (giacca(b, maniche) if p.get('camicia') else maglietta(b, maniche)); v, t = PZ.estrai(f, lo, hi, passo * 0.85, 8, 16000)
        PZ.salva(f'{nome}_maglia', v, t, col['maglia'], uv_cilindro(v, [0, 0, 0], b['fondo'], b['cy'] + b['hy']), dict(fantasia=None))
        if p.get('camicia'):
            f, lo, hi = pettorina(b); v, t = PZ.estrai(f, lo, hi, 0.0016, 4, 4000); PZ.salva(f'{nome}_pettorina', v, t, col['camicia'])
            f, lo, hi = papillon(b); v, t = PZ.estrai(f, lo, hi, 0.0012, 4, 2000); PZ.salva(f'{nome}_papillon', v, t, '#141317')
        s = p['sotto']
        if p['gambe'] == 'gonna':
            f, lo, hi = gonna(s); v, t = PZ.estrai(f, lo, hi, passo, 6); PZ.salva(f'{nome}_sotto', v, t, col['sotto'])
            f, lo, hi = gonna_seduta(s, coscia); v, t = PZ.estrai(f, lo, hi, passo, 6); PZ.salva(f'{nome}_seduto', v, t, col['sotto'])
        else:
            f, lo, hi = pantaloni(s); v, t = PZ.estrai(f, lo, hi, passo, 8); PZ.salva(f'{nome}_sotto', v, t, col['sotto'])
            f, lo, hi = pantaloni_seduti(s, coscia); v, t = PZ.estrai(f, lo, hi, passo, 8); PZ.salva(f'{nome}_seduto', v, t, col['sotto'])
            if p.get('cammina'):
                for nomeP, fase in (('passoA', 1), ('passoB', -1)): f, lo, hi = pantaloni_passo(s, fase); v, t = PZ.estrai(f, lo, hi, passo, 8); PZ.salva(f'{nome}_{nomeP}', v, t, col['sotto'])
        if p.get('grembiule'): f, lo, hi = grembiule(b, alto=True); v, t = PZ.estrai(f, lo, hi, 0.002, 4, 5000); PZ.salva(f'{nome}_grembiule', v, t, col['grembiule'])
        if p.get('cappotto'): f, lo, hi = cappotto(b); v, t = PZ.estrai(f, lo, hi, 0.0026, 4, 8000); PZ.salva(f'{nome}_cappotto', v, t, col['cappotto'])
        misura = (0.062, 0.036, 0.042); xp = 0.05
        for lato, x in (('S', -xp), ('D', xp)):
            f, lo, hi = scarpa(x, misura); v, t = PZ.estrai(f, lo, hi, 0.0024, 6, 3000); PZ.salva(f'{nome}_scarpa{lato}', v, t, col['scarpe'])
        spalla = [b['hx'] * 0.86, b['spalla'] - 0.03, 0.0]
        riposo = dict(gomito=[float(x) for x in b['gomito'] - np.array(spalla)], mano=[float(x) for x in b['polso'] - np.array(spalla) + np.array([0, -0.015, 0])])
        SCHELETRI[nome] = dict(R=R, testa=p['testa'], pelle=p['pelle'], gambe='tubo', braccio=[float(x) for x in spalla], maniche=maniche,
                               anca=[float(xp), float(s.get('caviglia', 0.05)), 0.0], caviglia=float(misura[2] * 1.05), mano=0.026, rm=float(b['rm']),
                               riposo=riposo, seduto=dict(coscia=coscia, ginocchio=float(s['cy'] - 0.036), fondo=float(s['cy'] - 0.06), corti=False),
                               pezzi=[k for k in PZ.PEZZI if k.startswith(nome + '_') and not k.endswith('_seduto') and '_passo' not in k], cammina=bool(p.get('cammina')))
    if not SOLO or 'mani' in SOLO:
        for forma in ('aperta', 'pugno', 'indice', 'artiglio', 'presa'):
            f, lo, hi = mano(0.026, False, forma); v, t = PZ.estrai(f, lo, hi, 0.026 * 0.06, 6, 4500); PZ.salva('mano' if forma == 'aperta' else f'mano_{forma}', v, t, '#F4EEE2')
    nome_j = os.path.join(OUT, 'pezzi.json')
    vecchio = json.load(open(nome_j)) if SOLO and os.path.exists(nome_j) else dict(pezzi={}, scheletri={})
    vecchio['pezzi'].update(PZ.PEZZI); vecchio['scheletri'].update(SCHELETRI)
    vecchio['nota'] = 'pezzi dei pupazzetti del video su Tesla (stile del taxi): ogni pezzo una superficie sola'
    json.dump(vecchio, open(nome_j, 'w'), indent=1)
    print('fatto:', len(PZ.PEZZI), 'pezzi in', OUT)

if __name__ == '__main__':
    costruisci()
