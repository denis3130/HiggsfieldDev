# profondita' vera (lungo la normale) degli incastri tra lastre visibili: vertici di A sul lato esterno sbagliato di B
import sys, collections; sys.path[:0]=['.','parti']
import parti_io as IO, vedi
r=vedi.incastri(IO.leggi('gambe'),(None,'cammina','affondo','accovacciato')); D=collections.defaultdict(list)
for po,a,b,n,mm,q in r:
    if any(k in x for x in(a,b) for k in('cern','cingh','perno')) or a.endswith('_dx') : continue
    D[(a[4:],b[4:])].append((mm,n,po))
K=('ginocchiello','lama_su','lama_giu','cosciale','brache','schiniere','polpaccio')
for k,v in D.items():
    if k[0] in K and k[1] in K: print(k,sorted(v,reverse=True)[:4])
