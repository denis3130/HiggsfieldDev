import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import armi_misure as AM, armi_prova6 as P6, time
t0 = time.time(); q = P6.prepara((-.09, 1.075), (0, .12, .4, .75, 1.), 0.); q = [p for p in q if not p.nome.startswith(('sto_gon', 'arm_fod', 'arm_sosp', 'arm_tir', 'arm_cord', 'arm_spe', 'arm_chi'))]
AM.viste(q, [(m, t, az, 8) for az in (35, 90, 150) for m, t in (('Idle', 1.), ('Walk', .0), ('Run', .0), ('H', .8), ('RestIn', 1.4))], 'prove/cin_v1.png', w=520, h=520, colonne=5); print(time.time() - t0)
