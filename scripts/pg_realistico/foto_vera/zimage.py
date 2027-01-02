# zimage.py lavori.json : Z-Image-Turbo (Apache 2.0) con OpenVINO. Solo CPU, in locale, 0 crediti. I pezzi piccoli (testo, immagini) girano in processi a parte (pezzi.py).
# {"modello":"zimage-int8","testi":"klein4-int4","lavori":[{"out":"a.png","w":832,"h":1248,"seme":1,"passi":8,"prompt":"...",
#    "da":"scena.png","ritaglio":[x0,y0,x1,y1],"forza":0.6,   parte da questa immagine (forza = quanto rumore: 1 tutto, 0 niente)
#    "masc":"m.png"}]}                                       bianco = si rifa', nero = resta "da"
import sys,json,time,os,gc,subprocess,hashlib,numpy as np
from PIL import Image
QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); T0=time.time()
CASA=os.path.expanduser(os.environ.get('FOTO_VERA','~/foto_vera'))  # dove prepara.sh ha messo i modelli
mod=lambda n: n if os.path.isabs(n) else os.path.join(CASA,'modelli',n)
J=json.load(open(sys.argv[1])); M=mod(J.get('modello','zimage-int8')); D=os.path.join(CASA,'tenuti'); os.makedirs(D,exist_ok=True)
def mem(): return ' '.join(f"{float(l.split()[1])/1e6:.1f}" for l in open('/proc/self/status') if l.startswith(('RssAnon','VmHWM')))
def dico(*a): print(f'[{time.time()-T0:5.0f} s, {mem()} GB]',*a,flush=True)
def figlio(*a): subprocess.run([sys.executable,'-I',os.path.join(QUI,'pezzi.py'),*map(str,a)],check=True)
L=[j for j in J['lavori'] if not os.path.exists(j['out'])]
if not L: sys.exit('niente da fare')
figlio('testi',sys.argv[1],D); dico('testi')
def latente(j):
    k=hashlib.md5(repr((M,os.path.getmtime(j['da']),j['da'],j['w'],j['h'],j.get('ritaglio'))).encode()).hexdigest()[:12]; f=f'{D}/lat_{k}.npy'
    if not os.path.exists(f): figlio('latenti',M,'zimage',j['da'],j['w'],j['h'],f,*(j.get('ritaglio') or []))
    return np.load(f)
X0={id(j):latente(j) for j in L if 'da' in j}; dico('immagini')
import openvino as ov
import grafo; K=ov.Core(); tr=rq=None; mis=None
def prepara(h,w,N): # misure fisse: cosi' OpenVINO riusa la memoria da uno strato all'altro (con misure libere la tiene tutta)
    global tr,rq,mis
    if mis==(h,w,N): return
    rq=tr=None; gc.collect(); gr=K.read_model(M+'/transformer/openvino_model.xml'); n=su(h//2*(w//2))
    if J.get('fisse',1): gr.reshape({'hidden_states':[1,16,h,w],'timestep':[1],'encoder_hidden_states':[1,N,2560],'encoder_attention_mask':[1,N],'txt_ids':[1,N,3],'img_ids':[1,n,3]})
    assert n==h//2*(w//2),'misura non multipla di 32 pezzi'
    if J.get('gruppi',8)>1: grafo.snello(gr,J.get('gruppi',8))
    tr=K.compile_model(gr,'CPU',{'PERFORMANCE_HINT':'LATENCY','INFERENCE_NUM_THREADS':int(os.environ.get('TH',4)),**J.get('conf',{})}); rq=tr.create_infer_request(); mis=(h,w,N); dico('trasformatore',w*8,h*8)
su=lambda n:n+(-n)%32
def nome(s): return 'zimage_'+hashlib.md5(s.encode()).hexdigest()[:12]+'.npy'
for j in L:
    h,w=j['h']//8,j['w']//8; passi=j.get('passi',8); z=np.random.default_rng(j.get('seme',1)).standard_normal((1,16,h,w)).astype(np.float32); k=j.get('spinta',3.)
    f0=j.get('forza',1) if 'da' in j else 1; s=np.linspace(1,0,passi+1)*f0; s=(k*s/(1+(k-1)*s)).astype(np.float32); x0=X0.get(id(j)); x=z.copy() if x0 is None else (1-s[0])*x0+s[0]*z
    mk=None
    if 'masc' in j: mk=np.asarray(Image.open(j['masc']).convert('L').resize((w,h),Image.BOX),np.float32)[None,None]/255
    f=np.load(f"{D}/{nome(j['prompt'])}"); n=len(f); N=su(n); eh=np.zeros((1,N,2560),np.float32); eh[0,:n]=f; em=np.full((1,N),np.finfo(np.float32).min,np.float32); em[0,:n]=0
    ti=np.zeros((1,N,3),np.int32); ti[0,:,0]=np.arange(1,N+1); ht,wt=h//2,w//2; ii=np.zeros((1,su(ht*wt),3),np.int32); g=np.stack(np.meshgrid([N+1],np.arange(ht),np.arange(wt),indexing='ij'),-1).reshape(-1,3); ii[0,:len(g)]=g; prepara(h,w,N); t=time.time()
    for i in range(passi):
        v=-np.asarray(rq.infer({'hidden_states':x.astype(np.float32),'timestep':np.array([1-s[i]],np.float32),'encoder_hidden_states':eh,'encoder_attention_mask':em,'txt_ids':ti,'img_ids':ii})[0]).reshape(x.shape)
        x=x+(s[i+1]-s[i])*v
        if mk is not None: x=mk*x+(1-mk)*((1-s[i+1])*x0+s[i+1]*z)
        if i==0: dico(os.path.basename(j['out']),'primo passo',f'{time.time()-t:.0f} s')
    np.save(j['out']+'.lat.npy',(x/.3611+.1159).astype(np.float16))
    if j is L[-1]: rq=tr=mis=None; gc.collect()
    figlio('disegna',M,j['out']+'.lat.npy',j['out']); os.remove(j['out']+'.lat.npy'); dico('FATTA',os.path.basename(j['out']),f'{time.time()-t:.0f} s')
