# armi_guarda.py: anteprime in posa vera.  python parti/armi_banco.py armi_guarda.py uscita.png "mossa,t,az,el;..." [alto=.75] [w=520] [col=5] [via=sto_gon,arm_fod] [solo=bus,arm] [dz=.05]
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import armi_misure as AM, parti_io as IO, time
t0 = time.time(); a = sys.argv[1:]; op = dict(x.split('=', 1) for x in a[2:] if '=' in x); via = tuple(x for x in op.get('via', '').split(',') if x); solo = tuple(x for x in op.get('solo', '').split(',') if x)
P = [p for n in op.get('parti', 'busto,gambe,stoffe,armi').split(',') for p in IO.leggi(n)]; P = [p for p in P if not (via and p.nome.startswith(via)) and (not solo or p.nome.startswith(solo))]
E = [(m, float(t), float(az), float(el)) for m, t, az, el in (x.split(',') for x in a[1].split(';') if x)]
AM.viste(P, E, a[0], w=int(op.get('w', 520)), h=int(op.get('h', op.get('w', 520))), colonne=int(op.get('col', 5)), alto=float(op.get('alto', .75)), dz=float(op.get('dz', .05)), tinta=op.get('tinta')); print(round(time.time() - t0, 1), 's')
