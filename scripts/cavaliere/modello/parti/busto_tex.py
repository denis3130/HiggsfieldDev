import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO, integra, time; t=time.time(); al=[] if 'soli' in sys.argv else [p for p in IO.altri('busto') if 'viso' not in p.nome and not p.nome.startswith('vis_')]
if 'nudo' in sys.argv: al=[p for p in al if not p.nome.startswith(('sto_','arm_'))]
integra.integra(IO.leggi('busto')+al,'prove/busto_t',lato=2048); print(time.time()-t)
