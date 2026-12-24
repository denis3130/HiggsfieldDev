"""PROVA: fondina e fiale sull'osso LeftScarsella invece che su Falda. Scrive solo in ws/parti_cinture_fiale"""
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(QUI), QUI]
WS = os.path.join(QUI, '../../ws/parti_cinture_fiale'); os.environ['FIALE_OSSA'] = WS
import parti_io as IO, fiale as F
F.portante = lambda: 'LeftScarsella'; pz = F.costruisci(); IO.QUI = WS; IO.salva('fiale', pz); F.ossa(); print({p.nome: list(p.W) for p in pz})
