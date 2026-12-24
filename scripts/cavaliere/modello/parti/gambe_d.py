# sviluppo: ricostruisce solo i gruppi richiesti (gli altri dalla memoria) e fa le viste. uso: gambe_d.py scarpa,cosciale vista1 vista2...
import sys,time,os,pickle; B='../cav/'; sys.path[:0]=[B+'modello',B+'modello/parti']
os.environ.setdefault('NUMBA_NUM_THREADS','2'); t0=time.time(); import numpy as np, gambe as G, lamiera as L, parti_io as IO; from vedi import vedi, incastri
CA=B+'prove/gambe_cache.pkl'; ca=pickle.load(open(CA,'rb')) if os.path.exists(CA) else {}
for n in (sys.argv[1].split(',') if sys.argv[1]!='-' else []): ca[n]=G.GRUPPI[n]()
pickle.dump(ca,open(CA,'wb')); pz=G.monta(ca) if len(ca)==len(G.GRUPPI) else [q for k in ca for p in ca[k] for q in ([p] if k=='brache' else [p,L.specchia(p)])]
print({k:sum(p.tri() for p in v) for k,v in ca.items()},'TOT',sum(p.tri() for p in pz),round(time.time()-t0,1))
if len(ca)==len(G.GRUPPI): IO.salva('gambe',pz)
S=[p for p in pz if '_dx' not in p.nome and p.nome!='gam_ginocchiello_dx']; q=(.17,-.02,0); k=(.15,-.03,.55); f=(.19,-.09,.05)
g=lambda c,a,A,el=5,**kk:[dict(az=x,el=el,centro=c,alto=a,nome=str(x),**kk) for x in A]
VI=dict(giro=lambda:vedi(pz,'prove/gambe_giro.png',g((0,0,.48),1.05,(0,40,90,180,215,270)),corpo=False,w=330,h=620,colonne=6),
 creta=lambda:vedi(pz,'prove/gambe_creta.png',g((0,0,.48),1.05,(0,40,90,180,215,270)),corpo=False,w=330,h=620,colonne=6,tinta='creta'),
 nero=lambda:vedi(pz,'prove/gambe_nero.png',g((0,0,.48),1.05,(0,40,90,180,215,270)),corpo=False,w=160,h=300,colonne=6,nero=True),
 piede=lambda:vedi(S,'prove/gambe_piede.png',g(f,.30,(20,60,100,200,270))+g(f,.36,(0,),70)+g(f,.36,(90,),-40)+g(f,.3,(-40,),10),corpo=False,w=470,h=400,colonne=4),
 piedef=lambda:vedi(S,'prove/gambe_piedef.png',g(f,.30,(20,60,100,200)),corpo=False,w=470,h=400,colonne=4,fili=True),
 ginoc=lambda:vedi(S,'prove/gambe_ginoc.png',g(k,.36,(0,45,90,135,180,250,300)),corpo=False,w=440,h=440,colonne=4),
 ginocf=lambda:vedi(S,'prove/gambe_ginocf.png',g(k,.36,(0,45,90,135)),corpo=False,w=440,h=440,colonne=4,fili=True),
 coscia=lambda:vedi(S,'prove/gambe_coscia.png',g((.13,-.01,.75),.48,(0,45,90,135,180,270)),corpo=False,w=330,h=480,colonne=6),
 stinco=lambda:vedi(S,'prove/gambe_stinco.png',g((.17,-.01,.29),.50,(0,45,90,150,180,215,270)),corpo=False,w=280,h=480,colonne=7),
 pose=lambda:[vedi(pz,f'prove/gambe_pose{i}.png',g((0,0,.75),1.9,A),corpo=True,posa=p,w=330,h=440) for i,(p,A) in enumerate((('cammina',(40,150,270)),('corsa',(60,150,270)),('scatto',(60,150,270)),('affondo',(60,150,270)),('accovacciato',(30,150,270)),('capriola2',(60,150,270)),('morte',(60,150,270)),('a_terra',(60,150,270))))])
def vicino(osso,liste,nome,alto,w=360,h=360):
    from vedi import matrici_posa; import cv2; import misure as M; im=[]
    for posa,X,azs in liste:
        m=matrici_posa(posa); c=(m[X+osso]@np.r_[M.G(X+osso)+(np.array([0,-.06,-.02]) if osso=='Foot' else 0),1])[:3]
        im+=vedi(pz,None,[dict(az=a,el=e,centro=c,alto=alto,nome=f'{posa} {X[0]} {a}') for a,e in azs],corpo=False,posa=posa,w=w,h=h,ritorna=True)
    from vedi import foglio; foglio(im,f'prove/gambe_{nome}.png',5)
Z=[(60,10),(120,5),(180,5),(270,5),(0,20)]; Zd=[(300,10),(240,5),(180,5),(90,5),(0,20)]
def insieme(posa=None,n='insieme',V=None):
    al=[p for p in IO.altri('gambe') if not p.nome.startswith('vis')]; 
    for p in al: p.tele=None
    vedi(pz+al,f'prove/gambe_{n}.png',V or [dict(az=a,el=e,centro=c,alto=h,nome=str(a)) for a,e,c,h in ((180,12,(0,0,.95),2.15),(205,12,(0,0,.95),2.15),(35,6,(0,0,.95),2.15),(35,5,(0,0,.62),1.1),(180,8,(0,0,.6),1.1),(270,5,(0,0,.62),1.1))],corpo=False,posa=posa,w=420,h=560,colonne=6)
VI['insieme']=insieme
VI['kpose']=lambda:vicino('Ginocchio',[('accovacciato','Right',Zd),('affondo','Right',Zd),('accovacciato','Left',Z),('cammina','Right',Zd)],'kpose',.42)
VI['fpose']=lambda:vicino('Foot',[('affondo','Left',Z),('corsa','Left',Z),('accovacciato','Right',Zd)],'fpose',.42)
for a in sys.argv[2:]: VI[a]()
print(round(time.time()-t0,1))
