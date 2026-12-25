# una posa vista da 8 lati: python tondo.py out.jpg "mossa:t mossa:t" [da] [px]
import sys; ar=sys.argv; sys.argv=['x','x','fermo:0-1','2','0',(ar[4] if len(ar)>4 else '270x360'),'colore','1',(ar[3] if len(ar)>3 else 'gioco2')]
import strisce4 as s4; from strisce4 import *
def lato(a): s4.giro=a[2]; return uno(a[:2])
if __name__=='__main__':
    L=[]
    for z in ar[2].split():
        k,t=z.split(':'); L+=[(k,int(t),g) for g in(0,45,90,135,180,225,270,315)]
    with Pool(4) as p: I=p.map(lato,L,2)
    foglio([I[i:i+8] for i in range(0,len(I),8)],ar[1])
