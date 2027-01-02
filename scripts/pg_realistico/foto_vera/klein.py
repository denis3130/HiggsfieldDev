# klein.py lavori.json : FLUX.2 klein 4B (Apache 2.0) con OpenVINO, un pezzo alla volta in memoria. Solo CPU, tutto in locale, 0 crediti.
# {"modello":"klein4-int4","lavori":[{"out":"a.png","w":832,"h":1248,"seme":1,"passi":4,"prompt":"...",
#    "rif":["scena.png"],            immagini di riferimento (la scena da rifare)
#    "da":"scena.png","forza":0.7,   facoltativi: parte da questa immagine invece che dal rumore puro (1 = rumore puro)
#    "masc":"m.png"}]}               facoltativa: bianco = si rifa', nero = resta "da"
import sys,json,time,os,gc,resource,numpy as np,openvino as ov
import openvino_tokenizers  # noqa: registra le operazioni del tokenizer
from PIL import Image
CASA=os.path.expanduser(os.environ.get('FOTO_VERA','~/foto_vera')); J=json.load(open(sys.argv[1])); M=os.path.join(CASA,'modelli',J.get('modello','klein4-int4'))+'/'; C=ov.Core(); T0=time.time()
def dico(*a): print(f'[{time.time()-T0:5.0f} s, {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6:4.1f} GB]',*a,flush=True)
def carica(p,**k): return C.compile_model(f'{M}{p}/openvino_model.xml','CPU',{'PERFORMANCE_HINT':'LATENCY','INFERENCE_NUM_THREADS':int(os.environ.get('TH',4)),**k})
B=json.load(open(M+'vae_decoder/config.json')); MED=np.asarray(B['bn_running_mean_data'],np.float32)[None,:,None,None]; DEV=np.sqrt(np.asarray(B['bn_running_var_data'],np.float32)+B['bn_eps'])[None,:,None,None]
def pezze(x): b,c,h,w=x.shape; return x.reshape(b,c,h//2,2,w//2,2).transpose(0,1,3,5,2,4).reshape(b,c*4,h//2,w//2)
def spezza(x): b,c,h,w=x.shape; return x.reshape(b,c//4,2,2,h,w).transpose(0,1,4,2,5,3).reshape(b,c//4,h*2,w*2)
fila=lambda x: x.reshape(x.shape[0],x.shape[1],-1).transpose(0,2,1)
def posti(t,h,w): g=np.stack(np.meshgrid([t],np.arange(h),np.arange(w),[0],indexing='ij'),-1).reshape(1,-1,4); return g.astype(np.float32)
def apri(p,w,h,rit=None):
    I=Image.open(p).convert('RGB'); I=I.crop(rit) if rit else I
    return I if I.size==(w,h) else I.resize((w,h),Image.LANCZOS)
def mu(n,passi):
    a,b=.00016927*n+.45666666,8.73809524e-05*n+1.89833333
    if n>4300: return a
    k=(a-b)/190; return k*passi+a-200*k
L=[j for j in J['lavori'] if not os.path.exists(j['out'])]
if not L: sys.exit('niente da fare')
# 1. testi
FT={}
def testo(s): return f'<|im_start|>user\n{s}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'
tok=C.compile_model(M+'tokenizer/openvino_tokenizer.xml','CPU'); te=carica('text_encoder')
for s in {j['prompt'] for j in L}:
    i=np.asarray(tok([testo(s)])[tok.output('input_ids')])[0].astype(np.int64)[:512]; n=len(i)
    ids=np.concatenate([i,np.full(512-n,151643,np.int64)])[None]; am=(np.arange(512)<n).astype(np.int64)[None]
    r=te.create_infer_request(); r.infer({'input_ids':ids,'attention_mask':am})
    FT[s]=np.concatenate([r.get_tensor(te.output(f'hidden_states.{k}')).data.astype(np.float32) for k in (9,18,27)],-1); dico('testo di',n,'pezzi')
    del r
del te,tok; gc.collect()
# 2. immagini -> latenti
FI={}
def chiave(p,j): return (p,j['w'],j['h'],tuple(j.get('ritaglio') or ()))
serve={chiave(p,j):(p,j) for j in L for p in j.get('rif',[])+([j['da']] if 'da' in j else [])}
if serve:
    en=carica('vae_encoder',INFERENCE_PRECISION_HINT='f32')
    for k,(p,j) in serve.items():
        x=np.asarray(apri(p,j['w'],j['h'],j.get('ritaglio')),np.float32).transpose(2,0,1)[None]/127.5-1
        FI[k]=(pezze(np.asarray(en(x)[0])[:,:32].astype(np.float32))-MED)/DEV
    del en; gc.collect(); dico('immagini lette')
# 3. trasformatore
tr=carica('transformer',**J.get('conf',{})); dico('trasformatore caricato'); LT=[]
for j in L:
    h,w=j['h']//16,j['w']//16; passi=j.get('passi',4); z=np.random.default_rng(j.get('seme',1)).standard_normal((1,128,h,w)).astype(np.float32)
    m=mu(h*w,passi); s=np.linspace(1,1/passi,passi); s=np.exp(m)/(np.exp(m)+(1/s-1)); s=np.append(s,0).astype(np.float32)
    if 'sigma' in j: s=np.asarray(j['sigma']+[0],np.float32)
    x0=FI[chiave(j['da'],j)] if 'da' in j else None
    if x0 is not None and j.get('forza',1)<1: f=j['forza']; s=s*f if j.get('scala',1) else s[s<=f]; x=(1-s[0])*x0+s[0]*z
    else: x=z.copy()
    mk=None
    if 'masc' in j: mk=np.asarray(apri(j['masc'],j['w'],j['h']).convert('L').resize((w,h),Image.BOX),np.float32)[None,None]/255
    R=[FI[chiave(p,j)] for p in j.get('rif',[])]; rif=[fila(r) for r in R]; idr=[posti(10+10*i,r.shape[2],r.shape[3]) for i,r in enumerate(R)]
    idi=np.concatenate([posti(0,h,w)]+idr,1); idt=np.zeros((1,512,4),np.float32); idt[0,:,3]=np.arange(512); n=h*w; rq=tr.create_infer_request(); t=time.time()
    for i in range(len(s)-1):
        v=np.asarray(rq.infer({'hidden_states':np.concatenate([fila(x)]+rif,1),'encoder_hidden_states':FT[j['prompt']],'timestep':np.array([s[i]],np.float32),'img_ids':idi,'txt_ids':idt})[0])[:,:n]
        x=x+(s[i+1]-s[i])*v.transpose(0,2,1).reshape(1,128,h,w)
        if mk is not None: x=mk*x+(1-mk)*((1-s[i+1])*x0+s[i+1]*z)
    dico(j['out'].split('/')[-1],'passi',len(s)-1,f'{time.time()-t:.0f} s'); LT.append(spezza(x*DEV+MED)); del rq
    np.save(j['out']+'.lat.npy',LT[-1].astype(np.float16))
del tr; gc.collect()
# 4. latenti -> immagine, a tessere con bordi sfumati (la memoria non basta per tutta insieme)
de=carica('vae_decoder',INFERENCE_PRECISION_HINT='f32')
def disegna(z,T=96,S=24):
    H,W=z.shape[2:]; Y=np.zeros((3,H*8,W*8),np.float64); P=np.zeros((1,H*8,W*8),np.float64)
    ini=lambda n: [0] if n<=T else sorted({*range(0,n-T,T-S),n-T})
    for a in ini(H):
        for b in ini(W):
            q=np.asarray(de(z[:,:,a:a+T,b:b+T])[0])[0]; h,w=q.shape[1:]
            def r(n,i,N): u=np.ones(n); e=S*8; g=(np.arange(e)+.5)/e; u[:e]*=g if i>0 else 1; u[-e:]*=g[::-1] if i+n//8<N else 1; return u
            p=(r(h,a,H)[:,None]*r(w,b,W)[None])[None]; Y[:,a*8:a*8+h,b*8:b*8+w]+=q*p; P[:,a*8:a*8+h,b*8:b*8+w]+=p
    return Y/P
for j,z in zip(L,LT):
    Y=disegna(z).transpose(1,2,0); Image.fromarray(((Y.clip(-1,1)+1)*127.5+.5).astype(np.uint8)).save(j['out']); os.remove(j['out']+'.lat.npy'); dico('fatta',j['out'].split('/')[-1])
