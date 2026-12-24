# parti_io.py: scambio dei pezzi tra modellatori. salva('spalle', pezzi) dopo ogni versione buona; altri('spalle') dà i pezzi di tutti gli altri (la sagoma provvisoria dove la parte vera non c'è ancora).
import os, sys, pickle, glob
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'parti'))  # i pezzi possono usare classi definite nei file delle parti
QUI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ws', 'parti'); os.makedirs(QUI, exist_ok=True)
def salva(nome, pezzi):
    n = [p.nome for p in pezzi]; assert len(set(n)) == len(n), f'nomi ripetuti: {sorted(x for x in set(n) if n.count(x) > 1)}'; assert all(p.W for p in pezzi), f"senza pesi: {[p.nome for p in pezzi if not p.W]}"
    f = os.path.join(QUI, nome + '.pkl'); pickle.dump(pezzi, open(f + '.tmp', 'wb'), protocol=5); os.replace(f + '.tmp', f); return pezzi
def leggi(nome): return pickle.load(open(os.path.join(QUI, nome + '.pkl'), 'rb'))
# quali pezzi della sagoma sostituisce ogni parte vera
SOSTITUISCE = dict(elmo='_sagoma_testa', busto='_sagoma_busto', braccia='_sagoma_braccia', gambe='_sagoma_gambe', spalle='_sagoma_spalle', stoffe='_sagoma_stoffe', armi='_sagoma_armi', viso=None, fiale=None)
def altri(escludi=(), sagome=True, solo=None):
    escludi = [escludi] if isinstance(escludi, str) else list(escludi); o = []
    for n, s in SOSTITUISCE.items():
        if n in escludi or (solo and n not in solo): continue
        if os.path.exists(os.path.join(QUI, n + '.pkl')): o += leggi(n)
        elif s and sagome and os.path.exists(os.path.join(QUI, s + '.pkl')): o += leggi(s)
    return o
