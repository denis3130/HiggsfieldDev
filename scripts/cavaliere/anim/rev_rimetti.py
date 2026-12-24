# rev_rimetti.py (animatore revisore): come pubblica/rimetti_mosse.py ma senza il gruppo «fiale» (che rifa' Cura e Accendi): serve a guardare le versioni di fuoco.npz. da cav/: rev_rimetti.py cavaliere bozza_animatore
import sys, os; sys.path.insert(0, '../cav/pubblica')
import rimetti_mosse as R, glob
_g = glob.glob; R.monta.glob.glob = lambda q, **k: [f for f in _g(q, **k) if not os.path.basename(f).startswith('fiale')]
if __name__ == '__main__': R.rimetti(*(sys.argv[1:3] or ['cavaliere', 'bozza_animatore']))
