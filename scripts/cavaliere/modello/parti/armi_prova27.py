"""rilancia parti/fiale.py sulla cintura nuova, ma scrivendo SOLO in ws/parti_cinture_fiale (mai nei file di chi fa le fiale)"""
import sys, os, runpy; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(QUI), QUI]
import parti_io as IO
WS = os.path.join(QUI, '../../ws/parti_cinture_fiale'); os.makedirs(WS, exist_ok=True); VERI = IO.QUI
for n in ('busto', 'armi', 'gambe', 'stoffe', 'braccia', 'elmo', 'spalle', 'viso'):
    d = os.path.join(WS, n + '.pkl'); (os.remove(d) if os.path.islink(d) or os.path.exists(d) else None); os.symlink(os.path.join(VERI, n + '.pkl'), d)
f = os.path.join(WS, 'fiale.pkl'); (os.remove(f) if os.path.islink(f) else None)
os.environ['FIALE_OSSA'] = WS; IO.QUI = WS; sys.argv = ['fiale.py']; runpy.run_path(os.path.join(QUI, 'fiale.py'), run_name='__main__')
