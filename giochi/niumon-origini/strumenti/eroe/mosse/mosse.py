# tutte le mosse: sorgente, tagli, tempi, correzioni, eventi. python mosse.py nome1 nome2 ... | tutte
from disegna import *
MEZZO=[.42,.50,.55,.58,.60]
M={}
def mossa(f): M[f.__name__]=f; return f
def per3(c,v,f): return ciclo3(c,[0,0,v*len(c['R'])/30],f)
def loco(nome,c,v,app,spine=0,kp=.7,pend=-4,ky=.6,marg=.006,lm=.9935,morb=.95,ev=None,avanti=1,**kw): # ciclo sul posto -> cammina davvero a velocita' v, con gli appoggi dati (ciclici)
    T=len(c['R']); c=copia({k:v_ for k,v_ in c.items() if isinstance(v_,np.ndarray)}); vs=vstella(c,app); v=float(np.mean(vs)) if v is None else v; c['H'][:,2]+=v*np.arange(T)/30; c['H'][:,0]-=c['H'][:,0].mean()
    if spine: c=schiena(c,spine)
    if kp or ky: c=sguardo(c,kp,ky,pend,w=1.,liscio=0)
    c=apri(c,marg=marg,per=True); A3={s:[(a+k*T,b+k*T) for k in(-1,0,1,2,3) for a,b in app[s]] for s in LATI}; A3={s:sorted((max(a,0),min(b,3*T-1)) for a,b in A3[s] if b>=0 and a<3*T) for s in LATI}
    d=per3(c,v,lambda e:pianta(e,lm=lm,app=A3,morb=morb,**kw)); ap={s:[(a-T,b-T) for a,b in A3[s] if b>=T and a<2*T] for s in LATI}; d['app']=ap; d['H'][:,2]-=(d['H'][:,2]-v*np.arange(T)/30).mean(); print(f'  {nome}: vel dai piedi',np.round(vs,2),'usata',round(v,2),'piede spostato cm',{s[0]:int(v.max()) for s,v in d['mod'].items()},flush=True)
    ee=dict(ev or {}); ee['passi']={s:[int(a%T) for a,b in app[s]] for s in LATI}; salva(nome,d,np.stack([np.zeros(T),v*np.arange(T)/30,np.zeros(T)],1),True,v,ee,ap); return d
@mossa
def cammina(): # camminata vera (testo -> movimento), 35 fotogrammi resi 32, passo un po' piu' lungo, braccia piu' sciolte
    c=gira(prendi('t_passo1'),3.); c['H'][:,1]-=terreno('t_passo1')[1]; v=1.12; c['H'][:,2]-=v*np.arange(len(c['H']))/30; c=chiudi(c,55,90); c=ricampiona(c,32,.7); c=stendi(c,1.16); c=amplifica(c,['LeftArm','RightArm'],1.45); c=amplifica(c,['LeftForeArm','RightForeArm'],1.25); c=dentro(stringi(c,.25),10.,3.); c=amplifica(c,['Spine','Spine1','Spine2'],1.2); c=mano(c,[.25,.24,.30,.34,.38],[.25,.24,.30,.34,.38]); loco('cammina',c,None,dict(Left=[(7,23)],Right=[(-9,8)]),spine=4,kp=.8,pend=-3,alza=.004)
@mossa
def corri():
    c=prendi('Run_02'); c=chiudi(c,0,21); c=ricampiona(c,20,.5); c=mano(c,MEZZO,MEZZO); loco('corri',c,None,dict(Left=[(0,4)],Right=[(11,14)]))
@mossa
def scatta():
    c=prendi('RunFast'); c=chiudi(c,0,14); c=ricampiona(c,18,.6); c=mano(c,[.55,.7,.75,.78,.8],[.55,.7,.75,.78,.8]); loco('scatta',c,None,dict(Left=[(2,5)],Right=[(11,14)]),kp=.75,pend=-6)
if __name__=='__main__':
    import time; t=time.time(); nn=list(M) if sys.argv[1:]==['tutte'] else sys.argv[1:]
    def fa(n):
        try: M[n](); return scrivi(controlla(n))
        except Exception as e: import traceback; return n+' ERRORE '+traceback.format_exc()[-700:]
    if len(nn)==1: print(fa(nn[0]))
    else:
        with Pool(2) as p:
            for r in p.imap(fa,nn): print(r,flush=True)
    print(round(time.time()-t,1),'s')
