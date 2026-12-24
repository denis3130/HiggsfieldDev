# armi_banco.py: banco di prova di cinture e attacchi. Lavora in ws/parti_cinture (collegamenti alle parti degli altri + busto e armi di prova): ws/parti non si tocca finche' la versione non e' guardata.
#   python parti/armi_banco.py busto|armi          -> costruisce la parte di prova
#   python parti/armi_banco.py monta [opzioni di monta.py]   -> monta la bozza con le parti di prova
#   STOFFE=/via/stoffe.pkl  usa un'altra stoffa (per provare che la cintura si adatti)
import os, sys, glob as _g; QUI = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.dirname(QUI); CAV = os.path.dirname(MOD); sys.path[:0] = [MOD, QUI]
WS = os.path.join(CAV, 'ws', os.environ.get('CINTURE_WS', 'parti_cinture')); os.makedirs(WS, exist_ok=True)
def prepara():
    for f in _g.glob(os.path.join(CAV, 'ws/parti/*.pkl')):
        n = os.path.basename(f); d = os.path.join(WS, n)
        if n in ('busto.pkl', 'armi.pkl', 'fiale.pkl') and os.path.exists(d) and not os.path.islink(d): continue
        v = os.environ.get('STOFFE') if n == 'stoffe.pkl' and os.environ.get('STOFFE') else f
        if os.path.islink(d) or os.path.exists(d): os.remove(d)
        os.symlink(v, d)
def collega():
    """fa leggere e scrivere tutti i moduli nella cartella di prova"""
    prepara(); import parti_io as IO, glob; IO.QUI = WS; os.environ['CINTURE_OSSA'] = WS; vecchia = glob.glob
    def g(p, *a, **k):
        r = vecchia(p, *a, **k)
        if 'ossa_extra' not in str(p): return r
        o = {os.path.basename(x): x for x in r}; o.update({os.path.basename(x): x for x in vecchia(os.path.join(WS, 'ossa_extra*.json'))}); return sorted(o.values(), key=os.path.basename)
    glob.glob = g
if __name__ == '__main__':
    collega(); import runpy; che = sys.argv[1]
    if che in ('busto', 'armi'): sys.argv = [che + '.py', '--no']; f = os.path.join(WS, che + '.pkl'); (os.remove(f) if os.path.islink(f) else None); runpy.run_path(os.path.join(QUI, che + '.py'), run_name='__main__')
    elif che == 'monta': sys.argv = ['monta.py'] + sys.argv[2:]; runpy.run_path(os.path.join(MOD, 'monta.py'), run_name='__main__')
    else: sys.argv = sys.argv[1:]; runpy.run_path(os.path.join(QUI, che), run_name='__main__')
