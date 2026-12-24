import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia_foto as Fo, parti_io as IO, vedi as VV
solo = sys.argv[1:]; mie = [p for p in IO.leggi('braccia') if not any(k in p.nome for k in ('cin_', 'cerniera', 'perno')) and (not solo or any(k in p.nome for k in solo))]; g = lambda n, l: n.endswith('_dx') == (l == 'Right')
ris = {}
for n in ('guardia', 'carica', 'pesante_alto', 'pesante_basso', 'corsa'):
    for l in ('Left', 'Right'):
        pz = [p for p in mie if g(p.nome, l) and 'scaglia' not in p.nome and 'nocca' not in p.nome]
        for r in VV.incastri(pz, (Fo.posa(n),)): k = tuple(sorted((r[1].replace('_dx', ''), r[2].replace('_dx', '')))); ris.setdefault(k, {}); ris[k][n + '/' + l[0]] = max(ris[k].get(n + '/' + l[0], 0), r[4])
for k, v in ris.items(): print(k, {a: float(round(b, 1)) for a, b in v.items()})
