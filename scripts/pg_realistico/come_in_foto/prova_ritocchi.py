# prova veloce dei ritocchi sulla luce lineare salvata da salva_luce.py: prova_ritocchi.py uscita.png ritocchi.json
import sys,json,numpy as np,ritocca as RT,figura_intera as FI; from sviluppa import sviluppa; from base import scena; from tramonto import PRESET; c=dict(FI.FIG)
scena(); b=np.load('_lin.npy'); al=np.load('_alb.npy'); b=RT.fai(json.load(open(sys.argv[2])))(b,al); np.save('_lin2.npy',b.astype('f4')); sviluppa(b,sys.argv[1],PRESET['campo_dorato']['wb'],c['esp'],grana=.006,nitido=.30,quota=.014); print('fatta')
