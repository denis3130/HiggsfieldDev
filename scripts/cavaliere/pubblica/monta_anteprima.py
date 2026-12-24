# monta_anteprima.py: versione da provare subito, coi pezzi com'erano in questo momento. Cavaliere e mosse del nemico in un file solo.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../modello')); os.chdir(sys.path[0])
import monta; monta.cavaliere(2048, 1, nome='anteprima', tieni=lambda n: True)
