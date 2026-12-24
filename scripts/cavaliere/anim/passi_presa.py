# quanto è comodo tenere la spada: python passi_presa.py  (prova direzioni e posizioni della mano con busto di corsa)
from passi_base import *
B=Mossa.ferma(.05); r=[]
for My in (-.20,-.30,-.38,-.44):
  for Mz in (-.22,-.10,0,.12):
    for Mx in (.28,.36,.46):
      for L in ((.55,-.42,-.70),(.75,-.45,-.45),(.90,-.40,0),(.30,-.60,-.72),(.40,-.75,-.50),(.45,-.60,.65),(.2,-.62,.76),(.6,.2,-.75)):
        K=Chiavi(B.dur); K.M=[(0,(Mx,My,Mz))]; K.L=[(0,L)]
        try: M=K.costruisci(B)
        except Exception as e: print(e); continue
        d=difetti(M); r.append((M.comodo,L,(Mx,My,Mz),d['polso_D_max'],d['gomito_D'][0],d['torsione_D'][0]))
for L in sorted({x[1] for x in r}):
    print(L); [print('   %.1f'%x[0],x[2:]) for x in sorted([x for x in r if x[1]==L])[:4]]
