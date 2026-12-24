# fiale_prova_monta.py: esegue monta.py com'e' su disco con in piu' la riga proposta (fiale_sfoltisci), come se fosse gia' dentro. python parti/fiale_prova_monta.py lato=1536 nome=bozza_fiale   (NUOVA_CINTA=1: cinturone ancora in lavorazione)
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.dirname(QUI); sys.path[:0] = [MOD, QUI]
if os.environ.get('NUOVA_CINTA'):
    import pickle, glob as _g, parti_io as IO; _D = os.path.join(os.path.dirname(MOD), 'ws/parti_fiale_prova'); _v, _gg = IO.leggi, _g.glob; _p = {n: pickle.load(open(os.path.join(_D, n + '.pkl'), 'rb')) for n in ('armi', 'fiale')}; IO.leggi = lambda n: _p[n] if n in _p else _v(n)
    _g.glob = lambda q, *a, **k: [os.path.join(_D, os.path.basename(x)) if os.path.basename(x) in ('ossa_extra_armi.json', 'ossa_extra_fiale.json') else x for x in _gg(q, *a, **k)]
RIGA = "sys.path.insert(0, os.path.join(CAV, 'modello/parti')); import fiale_sfoltisci; fiale_sfoltisci.metti(sys.modules[__name__])\n"; FINE = "if __name__ == '__main__':"
f = os.path.join(MOD, 'monta.py'); s = open(f).read(); assert s.count(FINE) == 1; s = s if 'fiale_sfoltisci' in s else s.replace(FINE, RIGA + FINE); assert 'nome=' in ' '.join(sys.argv) and 'nome=cavaliere' not in sys.argv
g = sys.modules['__main__'].__dict__; g['__file__'] = f; exec(compile(s, f, 'exec'), g)
