# fiale_monta.py: come monta.py cavaliere, ma col materiale «vetro» gia' dentro (finche' non e' in dipingi.py). python parti/fiale_monta.py [lato=1024] [nome=bozza_fiale] [solo=armi,busto,...]
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(QUI), QUI]
if os.environ.get('NUOVA_CINTA'):                                              # prova col cinturone ancora in lavorazione (ws/parti_fiale_prova, scritto da fiale_nuova_cinta.py): pezzi e ossa da li'
    import pickle, glob as _g, parti_io as IO; _D = os.path.join(os.path.dirname(os.path.dirname(QUI)), 'ws/parti_fiale_prova'); _v, _gg = IO.leggi, _g.glob; _p = {n: pickle.load(open(os.path.join(_D, n + '.pkl'), 'rb')) for n in ('armi', 'fiale')}; IO.leggi = lambda n: _p[n] if n in _p else _v(n)
    _g.glob = lambda q, *a, **k: [os.path.join(_D, os.path.basename(x)) if os.path.basename(x) in ('ossa_extra_armi.json', 'ossa_extra_fiale.json') else x for x in _gg(q, *a, **k)]
import fiale_vetro; fiale_vetro.metti(); import monta, parti_io as IO
a = dict(x.split('=') for x in sys.argv[1:] if '=' in x); pz = None
if a.get('vecchi'):                                                        # vecchi=elmo,braccia: quelle parti dalle copie di sicurezza (com'erano prima), per il confronto a parita' di tutto il resto
    import pickle; _w = IO.leggi; IO.leggi = lambda n: pickle.load(open(os.path.join(os.path.dirname(os.path.dirname(QUI)), 'copie/fiale', n + '.pkl'), 'rb')) if n in a['vecchi'].split(',') else _w(n)
if a.get('intere', '1') == '1': import fiale_sfoltisci; fiale_sfoltisci.metti()              # versione da telefono: fiale e dita non si sfoltiscono (intere=0 per com'e' adesso in monta.py)
if a.get('solo'): pz = [p for n in a['solo'].split(',') for p in IO.leggi(n)]
monta.cavaliere(int(a.get('lato', 1024)), nome=a.get('nome', 'bozza_fiale'), pezzi=pz)
