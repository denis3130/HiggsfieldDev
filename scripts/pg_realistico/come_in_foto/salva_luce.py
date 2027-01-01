# salva la luce lineare della figura (dopo il filtro, prima dei ritocchi) in _lin.npy e _alb.npy, per provare i ritocchi su un pezzetto: salva_luce.py figura.png [testa.png]
import sys,json,numpy as np,ritocca as RT,figura_intera as FI,assieme as AS_; from tramonto import PRESET; c=dict(FI.FIG)
lt=[dict(tipo='innesto',file=sys.argv[2],bordo=[.39,.635,.655,.935])] if len(sys.argv)>2 and sys.argv[2]!='-' else []; AS_.leggi_passate=RT.innesta(AS_.leggi_passate,sys.argv[1],lt)
def salva(b,al=None): np.save('_lin.npy',b.astype('f4')); np.save('_alb.npy',al.astype('f4')); print('salvata',b.shape,al.shape,b.mean()); return b
AS_.sviluppa_passate('_luce.png',dict(wb=PRESET['campo_dorato']['wb']),c['esp'],.15,riduci=2,capelli_=.15,nitido=.30,quota=.014,puntino=FI.puntini(None,2.8),capelli_neutri=(.5,(1.03,1.,.96),25,.345),ritocchi=salva)
