"""Fa uno zombie dall'inizio alla fine:  venv/bin/python -I fai.py <sigla> [cartella] [lato 2048] [solo queste tele: testa,corpo]
Prima serve la geometria (bl estrai.py). Nelle ricette c'e' tutto quello che cambia da un personaggio all'altro."""
import copy, sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import base, esporta, maglia, ricette
from scipy.ndimage import binary_dilation
from scipy.signal import fftconvolve
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from skimage.morphology import remove_small_holes, remove_small_objects
from atlante import riempi, stendi
from maglia import saldati
from pittura import Pittore
from tela import leggi, in_lineare, in_srgb, lab, da_lab

NOMI = dict(head='testa', collo='testa', body='corpo', pelle='corpo', camice='camice', opacity='capelli', stetoskop='testa', protection='accessori', equipment='accessori')
OCCHI_NUOVI = dict(medico1=((.89, .108), (.67, .108), 1.8), chirurgo=((.89, .108), (.67, .108), 1.8), barelliere=((.89, .108), (.67, .108), 1.8), paziente1=((.89, .108), (.67, .108), 1.8), paziente2=((.89, .108), (.67, .108), 1.8), paziente3=((.89, .108), (.67, .108), 1.8), medico3=((.92, .24), (.79, .24), 1.0))
CENTRO = np.array([.2635, .068])
LIVELLI = [dict(tutti=7560, testa=.48, camice=1500, accessori=1000, capelli=900), dict(tutti=3050, testa=.40, camice=680, accessori=300, capelli=240), dict(tutti=1120, testa=.36, camice=230, accessori=110, capelli=90)]   # triangoli nei tre livelli: in tutto, quota della testa su testa + corpo, massimo degli altri pezzi


def impacca(m, sigla):
    """Tre atlanti: testa, corpo, capelli (o accessori). I due occhi, sovrapposti nell'originale, vanno in posti diversi e piu' grandi."""
    nomi = dict(NOMI, **ricette.RICETTE[sigla].get('atlanti', {})); nuovi = list(dict.fromkeys(nomi[x] for x in m.materiali)); nuovi.sort(key=['testa', 'corpo', 'camice', 'accessori', 'capelli'].index)
    for i, x in enumerate(m.sorgenti):
        k = m.src == i; m.mat[k] = nuovi.index(nomi[x])
        if x == 'stetoskop': m.uv[k] = m.uv0[k] * ([.655, .164] if nomi[x] == 'testa' else [1, .25]) + ([.34, .0] if nomi[x] == 'testa' else [0, 0])
        if x == 'opacity' and 'stetoskop' in m.sorgenti: m.uv[k] = m.uv0[k] * [1, .5] + [0, .5]
    m.materiali = nuovi
    if sigla in OCCHI_NUOVI:
        for k, c in ((1, OCCHI_NUOVI[sigla][0]), (2, OCCHI_NUOVI[sigla][1])): q = m.occhio == k; m.uv[q] = (m.uv0[q] - CENTRO) * OCCHI_NUOVI[sigla][2] + c
    elif 'testa' in nuovi: sposta(m, m.sorgenti.index('head'), m.occhio == 2)
    u, v = m.uv0.mean(1).T; S = m.sorgenti; [sposta(m, S.index(n), k) for n, k in (('collo', True), ('pelle', (v > .8) & ((u < .32) | (u > .68)) & ('body' in S and (m.src == S.index('body')).any()))) if n in S]


def sposta(m, i, k, L=256):
    """Mette i triangoli k della sorgente i in un posto libero del loro atlante (pezzi venuti da un'altra persona, che cadrebbero sopra quelli che ci sono gia')."""
    q = np.flatnonzero((m.src == i) & k)
    if not len(q): return
    area = lambda uv: stendi(uv, np.zeros((len(uv), 3, 1)), L)[1] >= 0; altri = m.mat == m.mat[q[0]]; altri[q] = False; pieno = binary_dilation(area(m.uv[altri]), iterations=2); e = saldati(np.c_[m.uv0[q].reshape(-1, 2), np.zeros(3 * len(q))], 1e-4).reshape(-1, 3); g = connected_components(coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), shape=(e.max() + 1,) * 2), directed=False)[1][e[:, 0]]
    for c in np.argsort(-np.bincount(g)):
        w = q[g == c]; uv = m.uv0[w] - m.uv0[w].min((0, 1))
        for s in (1, .9, .8, .7, .6, .5, .42, .35, .28, .2):
            h = area(uv * s + 1.5 / L); y, x = np.nonzero(h); h = h[y.min():, :x.max() + 1]; f = fftconvolve(pieno.astype(float), h[::-1, ::-1].astype(float), 'valid') < .5
            if f.any(): break
        y, x = np.argwhere(f)[-1]; m.uv[w] = uv * s + [(x + 1.5) / L, 1 - (y + h.shape[0] - 1.5) / L]; pieno |= binary_dilation(area(m.uv[w]), iterations=2); print('isola spostata:', m.sorgenti[i], len(w), 'triangoli, scala', s)


def tondo(m):
    """Triangoli da arrotondare: cranio, nuca e cappelli, non il viso."""
    c = m.co[m.tri].mean(1); T = m.punti['Head']; return np.isin(m.src, [m.sorgenti.index(n) for n in ('head', 'protection') if n in m.sorgenti]) & (m.occhio == 0) & ((c[:, 2] > m.punti['occhioL'][2] + .045) | ((c[:, 1] > T[1]) & (c[:, 2] > T[2] - .03)))


def quanti(m, i, tetti={}):
    """Triangoli voluti per ogni atlante al livello i."""
    L = LIVELLI[i]; q = {n: min(int(m.quali(n).sum()), tetti[n][i] if n in tetti else L[n]) for n in m.materiali if n not in ('testa', 'corpo')}; resto = L['tutti'] - sum(q.values()); t = int(m.quali('testa').sum()), int(m.quali('corpo').sum()); q['testa'] = min(t[0], max(int(resto * tetti.get('testa', [l['testa'] for l in LIVELLI])[i]), resto - t[1])); q['corpo'] = resto - q['testa']; return [([n], v) for n, v in q.items()]


def livelli(m, tetti={}):
    """I tre livelli di dettaglio; nell'ultimo spariscono lacci, fibbie e altri accessori minuti."""
    l = []
    for i in range(3):
        a = copy.copy(m); a.tieni(~m.minuti([0, .0008, .0098][i])); l.append(a.riduci(quanti(a, i, tetti)) if len(a.tri) > LIVELLI[i]['tutti'] else a)
    return l


def ciocche(m, sigla, dove, s, scuro=1., L=1024):
    """Texture delle ciocche: stesso tono dei capelli dipinti sul cranio, taglio che regge da lontano, niente aloni."""
    t = s.tele['testa']; k = (t.capello > .8) & (t.P[:, 2] > m.punti['Head'][2] + .06); a = leggi(m.texture['opacity_color'], 4096); al = a[..., 3]; q = lab(in_lineare(a[..., :3].reshape(-1, 3))); w = al.reshape(-1) > .6; cranio, qui = lab(t.col[k]), q[w]
    q = (q - qui.mean(0)) * [min(1.1, cranio[:, 0].std() / qui[:, 0].std() + .25), .6, .6] + cranio.mean(0) if k.sum() > 500 else q * [.8, .5, .6]; q = da_lab(q.astype(np.float32)).reshape(a.shape[:2] + (3,)) * scuro; c = in_srgb(riempi(q, al > .35)); al = np.clip(al * 1.3, 0, 1)
    if 'stetoskop' in m.sorgenti and m.materiali.index('capelli') in m.mat[m.src == m.sorgenti.index('stetoskop')]: st = leggi(m.texture['stetoskop_color'], 4096)[..., :3]; w = a.shape[1]; c = np.concatenate([c, np.zeros((w // 4, w, 3), np.float32), cv2.resize(st, (w, w // 4), interpolation=cv2.INTER_AREA)]); al = np.concatenate([al, np.zeros((w // 4, w), np.float32), np.ones((w // 4, w), np.float32)])
    d = (L, L * c.shape[0] // c.shape[1]); al = cv2.resize(al, d, interpolation=cv2.INTER_AREA); al = np.where(remove_small_objects(al > .5, max_size=90), np.maximum(al, .52), np.minimum(al, .4)); al = np.where(remove_small_holes(al > .5, max_size=90), np.maximum(al, .62), al); esporta.texture(np.dstack([cv2.resize(c, d, interpolation=cv2.INTER_AREA), al.astype(np.float32)]), dove + f'{sigla}_capelli_c.webp', None, 82); esporta.orm(.5, .92, 0., dove + f'{sigla}_capelli_orm.webp', 4, 90)      # colore e trasparenza ridotti ognuno per conto suo: niente punti chiari ai bordi


def fai(sigla, dove, L=2048, solo=None):
    t0 = time.time(); R = ricette.RICETTE[sigla]; m = ricette.corpo(sigla); m.espressione(R['viso']); m.ritocca(ricette.magro(m, **R.get('magro', {}))); R.get('forma', lambda m: None)(m); m.capelli(); m.arrotonda(tondo(m), .0012); impacca(m, sigla)
    s = Pittore(sigla, m, L, R['seme'], solo); print(sigla, 'tele pronte', round(time.time() - t0, 1), 's; doppi', {n: t.doppi for n, t in s.tele.items()}, flush=True); R['pittura'](s); I = s.finisci(R.get('ombra', .3)); print('dipinto', round(time.time() - t0, 1), 's', flush=True); os.makedirs(dove, exist_ok=True); M = {}
    for n in m.materiali:
        f = f'{sigla}_{n}'
        if n == 'capelli':
            if 'testa' in s.tele: ciocche(m, sigla, dove, s, **R.get('ciocche', {}))
            M[n] = dict(colore=f + '_c.webp', orm=f + '_orm.webp', alfa='taglio', soglia=.5, doppio=True); continue
        if n not in I: M[n] = dict(colore=f + '_c.webp', normale=f + '_n.webp', orm=f + '_orm.webp'); continue
        i = I[n]; esporta.texture(i['c'], dove + f + '_c.webp', min(L, R.get('lati', {}).get(n, L)), 82); k = cv2.resize(i['n'], (L // 2, L // 2), interpolation=cv2.INTER_AREA); k /= np.linalg.norm(k, axis=2, keepdims=True); esporta.texture(k * .5 + .5, dove + f + '_n.webp', L // 2, 86); esporta.texture(cv2.resize(i['orm'], (L // 2, L // 2), interpolation=cv2.INTER_AREA), dove + f + '_orm.webp', L // 2, 84); M[n] = dict(colore=f + '_c.webp', normale=f + '_n.webp', orm=f + '_orm.webp', **(dict(alfa='taglio', soglia=.5, doppio=True) if i['c'].shape[2] > 3 else {}))
    maglia.scrivi(dove + sigla + '.json', sigla, livelli(m, R.get('tetti', {})), M)
    print('peso', round(sum(os.path.getsize(dove + f) for f in os.listdir(dove) if f.startswith(sigla) and (f[len(sigla)] in '_.')) / 1e6, 2), 'MB; totale', round(time.time() - t0, 1), 's'); return s


if __name__ == '__main__':
    d = (sys.argv[2] if len(sys.argv) > 2 else base.USCITA).rstrip('/') + '/'; fai(sys.argv[1], d, int(sys.argv[3]) if len(sys.argv) > 3 else 2048, sys.argv[4].split(',') if len(sys.argv) > 4 else None)
