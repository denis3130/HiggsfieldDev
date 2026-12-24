from mosse_pesanti import *
MM=mosse(); salva('pesanti',MM); G_=guardia()
def seg(a,b,p): d=b-a; h=np.clip(((p-a)*d).sum(1)/(d*d).sum(1),0,1); return np.linalg.norm(p-a-d*h[:,None],axis=1)
for n,M in MM.items():
    b,a,_=M.lama(); b=b-(a-b)*.25; r=[seg(b,a,stoppino(M,k)) for k in (1,2,3)]; r=np.min(r,0); c=[seg(b,a,stoppino(M,k)-np.array([0,.06,0])) for k in (1,2,3)]; c=np.min(c,0); R,P=M.mondo(); s_=seg(b,a,P['LeftArm']+ap(R['Spine']@RB['Spine'].T,np.array([.08,.03,0]))); print(n,'stoppini cm',round(100*r.min(),1),r.argmin()/60,'cera',round(100*c.min(),1),'spallaccio',round(100*s_.min(),1),s_.argmin()/60, 'testa', round(100*seg(b,a,P['Head']+np.array([0,.08,.03])).min(),1), 'inizio=guardia', round(max(np.abs(M.L[k][0]-G_.L[k][0]).max() for k in NOMI if not k.startswith(('Manto','Gonna'))),3), 'fine', round(max(np.abs(M.L[k][-1]-G_.L[k][0]).max() for k in NOMI),3))
B=MM['Block']; print('ciclo',max(np.abs(B.L[k][0]-B.L[k][-1]).max() for k in NOMI)); b,a,_=B.lama(); v=np.linalg.norm(np.diff(a,axis=0),axis=1)*60; print('vel punta blocco',v[:4].round(3),v[-4:].round(3)); H_=MM['BlockHit']; print('hit=blocco',max(np.abs(B.L[k][0]-H_.L[k][0]).max() for k in NOMI),max(np.abs(B.L[k][0]-H_.L[k][-1]).max() for k in NOMI))
R_=MM['Riposte']; print(profilo(R_)['picchi'],[v for t,v in profilo(R_)['curva'] if 1<t<1.4], difetti(R_)['polso_D_max'],difetti(R_)['lama_corpo_cm'])
C=lambda m,t0: m.copia().taglia(t0,None)
X=catena((MM['Parry'],.25),(MM['Riposte'],None)); print('parry>riposte',difetti(X)['giro_max_per_fotogramma'],difetti(X)['lama_corpo_cm'],difetti(X)['lama_suolo_cm']); foglio(X,'prove/ani_pesanti_cat1.png',t=[.2,.25,.28,.30,.33,.36,.42,.5,.57,.63,.70],viste=(180,-90),w=170,h=230)
Y=catena((MM['Parry'],.085),(MM['Block'],.5),(MM['BlockHit'],.28),(MM['Block'],.4),(G_,.5),sfuma=.08); print('parry>block>hit>guardia',difetti(Y)['giro_max_per_fotogramma'],difetti(Y)['lama_corpo_cm']); 
import mosse as _m
Z=catena((leggi('_prova','L1'),.5),(MM['H'],None)) if os.path.exists('ws/mosse/_prova.json') and 'L1' in json.load(open('ws/mosse/_prova.json')) else catena((leggera1(),.50),(MM['H'],None)); print('L1>H',difetti(Z)['giro_max_per_fotogramma'],difetti(Z)['lama_corpo_cm']); foglio(Z,'prove/ani_pesanti_cat2.png',t=[.45,.5,.54,.58,.62,.68,.75,.84,.92],viste=(180,-90),w=170,h=230)
