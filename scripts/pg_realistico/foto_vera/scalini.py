# scalini.py PRIMA.png DOPO.png [soglia] : cerca bordi dritti lasciati da una maschera (salti netti, per lungo, nella differenza tra le due immagini)
import sys,numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter1d as U, label, find_objects, maximum_filter
a,b=[np.asarray(Image.open(f).convert('RGB'),np.float32) for f in sys.argv[1:3]]; s=float(sys.argv[3]) if len(sys.argv)>3 else 1.5; D=b-a
for nome,asse in (('orizzontale',0),('verticale',1)):
    g=np.diff(D,axis=asse); v=U(g,41,axis=1-asse); d=np.abs(v).max(-1) # salto medio, con segno, lungo 41 pixel
    r=U(np.abs(g).max(-1),41,axis=1-asse); k=(d>s)&(d>.6*r) # coerente: non e' trama
    L,n=label(maximum_filter(k,9)); o=sorted(((float(d[z].max()),z) for z in find_objects(L)),key=lambda e:-e[0])
    for q,z in o[:14]: print(f'{nome}: salto {q:.1f} livelli, x {z[1].start}-{z[1].stop} y {z[0].start}-{z[0].stop}')
