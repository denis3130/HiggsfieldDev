import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import armi_misure as AM, parti_io as IO
P = [p for p in IO.leggi('busto') + IO.leggi('gambe') + IO.leggi('stoffe') + IO.leggi('armi') if not p.nome.startswith(('sto_manto', 'sto_coda', 'arm_lama', 'arm_borsa', 'bus_farsetto'))]
AM.foglio([AM.sezione(P, m, t, 0, x) for x in (.0945, -.0945) for m, t in (('Idle', 1.), ('Run', .0), ('H', .8), ('RestIn', 1.4), ('Roll', .25))], 5, 'prove/cin_sez_prima.png')
