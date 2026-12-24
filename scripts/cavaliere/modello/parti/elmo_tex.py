import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO; from integra import integra
m=sys.argv[1]; pz=IO.leggi('elmo'); 
if m=='tutti': pz=pz+[p for p in IO.altri('elmo',solo=('busto','spalle','stoffe','viso')) ]
integra(pz,'prove/elm_t_'+m,lato=int(sys.argv[2]))
