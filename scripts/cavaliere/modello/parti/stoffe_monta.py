# stoffe_monta.py: monta il cavaliere con le stoffe del sarto SENZA toccare ws/parti né ws/ossa_extra_stoffe.json. python parti/stoffe_monta.py [lato=1024] [nome=bozza_sarto]
# Il cinturone della bozza viene solo avvicinato alla stoffa nuova (quello vero lo rifa parti/armi.py). I fogli A e V, che non cambiano, restano in memoria.
import sys, os, pickle, glob, hashlib, time, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import parti_io as IO, integra as I, monta as MO, scheletro as SC, stoffe_fisica as F
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); PRIV = os.path.join(CAV, 'copie/sarto'); _vero = glob.glob
def _glob(p, *a, **k): return [os.path.join(PRIV, 'ossa_bozza.json') if x.endswith('ossa_extra_stoffe.json') else x for x in _vero(p, *a, **k)]
def cintura(P, mie):
    """solo per la bozza: il cinturone segue la stoffa nuova, 2,4 mm fuori dal punto più alto (come fa armi.py)"""
    sotto = [p for p in P if p.nome.startswith('bus') and p.V[:, 2].min() < 1.14 and p.V[:, 2].max() > 1.10] + [p for p in mie if p.nome in ('sto_manto_alto', 'sto_coda_lunga', 'sto_coda_corta')]; v = [p for p in P if p.nome.startswith('arm_vita')]; b = [p for p in v if p.nome == 'arm_vita']
    if not b: return
    iz = slice(int(round((1.103 - F.ZA) / F.DZ)), int(round((1.141 - F.ZA) / F.DZ)) + 1); R = F.raggi_da(sotto); R = np.where(np.isfinite(R), R, 0)[iz].max(0); th, r = F.polare(b[0].V); an = np.arange(F.NT) * 360 / F.NT; din = np.array([r[np.abs((th - a + 180) % 360 - 180) < 5].min() if (np.abs((th - a + 180) % 360 - 180) < 5).any() else np.nan for a in an]); ok = np.isfinite(din); din = np.interp(an, an[ok], din[ok], period=360); d = R + .0026 - din; k = np.hanning(9); k /= k.sum(); d = np.convolve(np.r_[d[-4:], d, d[:4]], k, 'valid'); print('cinturone spostato di', np.round(d[::12] * 1000).astype(int), 'mm')
    # la cinghia bassa della spada passa sotto le code: qui la si spinge dentro
    cod = [p for p in mie if p.nome.startswith('sto_coda')]; Q = np.nan_to_num(F.raggi_da(cod), nan=9.)
    for p in P:
        if p.nome.startswith('arm_arme'): th, r = F.polare(p.V); li = F.leggi_tutti(Q, p.V) - .012; k = r > li; p.V[k] = F.cartesiano(th[k], li[k], p.V[k, 2])
    for p in v: th, r = F.polare(p.V); q = np.interp(th, np.r_[an, 360], np.r_[d, d[0]]); w = np.clip((p.V[:, 2] - 1.03) / .05, 0, 1); p.V = F.cartesiano(th, r + q * w, p.V[:, 2])
def con_memoria(lato):
    """fogli senza stoffe: UV e immagini si riusano tra una bozza e l'altra"""
    d = os.path.join(PRIV, 'memo'); os.makedirs(d, exist_ok=True); imp, dip = I.impacchetta, I.dipingi_foglio; stato = {}
    def chiave(gr): h = hashlib.md5(); [h.update(f'{g[0].nome}|{len(g[1])}|{np.abs(g[4]).sum():.4f}'.encode()) for g in gr]; return h.hexdigest()[:12]
    def impacchetta(gr, l):
        B = any(getattr(g[0], 'foglio', 'A') == 'B' for g in gr); f = os.path.join(d, f'foglio_{l}_{chiave(gr)}.pkl'); stato['f'] = None if B else f
        if not B and os.path.exists(f): stato['m'] = pickle.load(open(f, 'rb')); return stato['m']['uv']
        stato['m'] = None; r = imp(gr, l); stato['uv'] = r; return r
    def dipingi(gr, UV, *a, **k):
        if stato['f'] and stato['m']: return stato['m']['im']
        im = dip(gr, UV, *a, **k)
        if stato['f']: pickle.dump(dict(uv=stato['uv'], im=im), open(stato['f'], 'wb'), protocol=5)
        return im
    I.impacchetta, I.dipingi_foglio = impacchetta, dipingi
if __name__ == '__main__':
    a = dict(x.split('=') for x in sys.argv[1:] if '=' in x); lato = int(a.get('lato', 1024)); nome = a.get('nome', 'bozza_sarto'); assert nome.startswith('bozza_sarto'); t0 = time.time(); mie = pickle.load(open(os.path.join(PRIV, 'stoffe_bozza.pkl'), 'rb')); P = [p for p in IO.altri(('stoffe',)) if not p.nome.startswith(('arm_cordino', 'arm_spegni'))]; cintura(P, mie); glob.glob = _glob; con_memoria(lato); MO.cavaliere(lato, 1, False, pezzi=P + mie, nome=nome); r = json.load(open(os.path.join(CAV, 'ws', nome + '_rapporto.json'))); print({k: v for k, v in r['B']['pezzi'].items()}, 'B', r['B']['tri'], round(r['B']['px_cm'], 1), 'px/cm', round(time.time() - t0), 's')
