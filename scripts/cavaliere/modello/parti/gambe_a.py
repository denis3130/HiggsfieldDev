import sys; sys.path[:0]=['.','parti']
import parti_io as IO, vedi
pz=IO.leggi('gambe'); al=[p for p in IO.altri('gambe') if not p.nome.startswith('vis')]
for p in pz+al: p.tele=None
for po,c in (('cammina',(0,0,.8)),('affondo',(0,0,.55)),('corsa',(0,0,.75))):
    vedi.vedi(pz+al,f'prove/gambe_a_{po}.png',[dict(az=a,el=e,centro=c,alto=1.3,nome=f'{po} {a}') for a,e in ((30,5),(320,5),(180,10),(250,5))],corpo=False,posa=po,w=480,h=520,colonne=4)
r=vedi.incastri(pz+al,(None,'cammina','affondo','corsa','accovacciato')); import collections; D=collections.defaultdict(list)
for po,a,b,n,mm,q in r:
    if a.startswith('gam_')==b.startswith('gam_'): continue
    D[tuple(sorted((a,b)))].append((mm,n,po))
for k,v in sorted(D.items(),key=lambda x:-sum(t[1] for t in x[1]))[:45]: print(k,sorted(v,reverse=True)[:5])
