import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO, vedi; from integra import integra
m = sys.argv[1]; pz = IO.leggi('elmo')
if m != 'solo': pz = pz + [p for p in IO.altri('elmo', solo=('busto', 'spalle', 'stoffe', 'viso'))]
if m == 'aperto':      # visiera alzata, cotta nei vertici
    M = vedi.matrici_posa({'Visiera': (-104, 0, 0)})
    for p in pz:
        if 'Visiera' in p.W: p.V = vedi._prepara(p, M)[0]
integra(pz, 'prove/elm_t_' + m, lato=int(sys.argv[2]))
