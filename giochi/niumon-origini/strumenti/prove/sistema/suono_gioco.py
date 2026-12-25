# python suono_gioco.py suoni.json inizio durata uscita.wav [musica] [da] : ricostruisce l'audio di un pezzo di gioco dai suoni che il gioco ha chiesto
import json,sys,subprocess,numpy as np
G='/home/user/HiggsfieldDev/giochi/niumon-origini/gioco/suoni/'; SR=48000; E=json.load(open(sys.argv[1])); T0=float(sys.argv[2]); D=float(sys.argv[3]); I=json.load(open(G+'indice.json')); MU=sys.argv[5] if len(sys.argv)>5 else 'lotta'; DA=float(sys.argv[6]) if len(sys.argv)>6 else None
def leggi(f): r=subprocess.run(['ffmpeg','-v','error','-i',G+f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).reshape(-1,2).astype(np.float64)
R=leggi('rumori.mp3'); SG=leggi('segnali.mp3'); X=np.zeros((int(D*SR)+SR*4,2)); rng=np.random.default_rng(3)
LIV={'colpo':.15,'forte':.17,'critico':.17,'botto':.13,'schianto':.15,'schivata':.09,'scatto':.10,'frusta':.08,'lancio':.075,'martello':.13,'cristallo':.075,'prepara':.07,'ahi':.10,'atterra':.09,'tonfo':.13,'stordito':.06,'rotto':.11,'perfetta':.07,'capriola':.08,'salto':.08}
def pezzo(nome):
    s,L=(R,I['rumori'][nome]) if nome in I['rumori'] else (SG,I['segnali'].get(nome)); 
    if L is None: return None
    if not isinstance(L[0],(list,tuple)): L=[L]
    a,d=L[rng.integers(len(L))][:2]; p=s[int(a*SR):int((a+d)*SR)].copy(); f=min(200,len(p)//4); p[:f]*=np.linspace(0,1,f)[:,None]; p[-f:]*=np.linspace(1,0,f)[:,None]; return p
def norm(p,l): return p*(l/(np.sqrt((p**2).mean())+1e-9))
manca=set()
for t,q,v,k in E:
    t-=T0
    if t<-.05 or t>D: continue
    p=pezzo(q)
    if p is None: manca.add(q); continue
    if k!=1: n=int(len(p)/k); x=np.linspace(0,len(p)-1,n); p=np.stack([np.interp(x,np.arange(len(p)),p[:,c]) for c in (0,1)],1)
    p=norm(p,LIV.get(q,.08))*v; i=max(0,int(t*SR)); j=min(len(X),i+len(p)); X[i:j]+=p[:j-i]
if manca: print('mancano',manca)
m=leggi(MU+'.mp3'); da=DA if DA is not None else (I['musiche'][MU] or {}).get('da',0); m=m[int(da*SR):][:int(D*SR)]; X[:len(m)]+=norm(m,.055)
b=leggi('a_brezza.mp3'); n=len(X); b=np.concatenate([b[int(.15*SR):int(5.05*SR)]]*10)[:n]; X[:len(b)]+=norm(b,.010)
X=X[:int(D*SR)]; a=int(.25*SR); X[:a]*=np.linspace(0,1,a)[:,None]; X[-int(.8*SR):]*=np.linspace(1,0,int(.8*SR))[:,None]; X=np.tanh(X*1.5)/1.5; X/=max(1,np.abs(X).max()/.93)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af','loudnorm=I=-15:TP=-1.5:LRA=11','-ar','48000',sys.argv[4]],input=X.astype(np.float32).tobytes())
