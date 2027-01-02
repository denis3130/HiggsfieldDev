# pezzi.py : i pezzi piccoli dei modelli, ognuno in un processo suo che quando finisce restituisce tutta la memoria.
#   pezzi.py testi LAVORI.json CARTELLA      testo -> numeri (Qwen3-4B), tenuti in CARTELLA
#   pezzi.py latenti MODELLO TIPO IMG w h OUT.npy [x0 y0 x1 y1]
#   pezzi.py disegna MODELLO LATENTE.npy OUT.png
import sys,json,os,hashlib,numpy as np
import openvino as ov
if len(sys.argv)>1 and sys.argv[1]=='testi': import openvino_tokenizers  # noqa: va prima di Core(), registra le operazioni del tokenizer
from PIL import Image
CASA=os.path.expanduser(os.environ.get('FOTO_VERA','~/foto_vera')); mod=lambda n: n if os.path.isabs(n) else os.path.join(CASA,'modelli',n); C=ov.Core(); SC,SH=.3611,.1159
def carica(p,**k): return C.compile_model(p+'/openvino_model.xml','CPU',{'PERFORMANCE_HINT':'LATENCY',**k})
def nome(tipo,s): return tipo+'_'+hashlib.md5(s.encode()).hexdigest()[:12]+'.npy'
if __name__=='__main__':
    a=sys.argv[1]
    if a=='testi':
        J=json.load(open(sys.argv[2])); D=sys.argv[3]; os.makedirs(D,exist_ok=True); M=mod(J.get('testi','klein4-int4')); T=J.get('tipo','zimage')
        da=[s for s in sorted({j['prompt'] for j in J['lavori'] if not os.path.exists(j['out'])}) if not os.path.exists(f'{D}/{nome(T,s)}')]
        if da:
            tok=C.compile_model(M+'/tokenizer/openvino_tokenizer.xml','CPU'); te=carica(M+'/text_encoder')
            for s in da:
                t=f'<|im_start|>user\n{s}<|im_end|>\n<|im_start|>assistant\n'+('<think>\n\n</think>\n\n' if T=='klein' else '')
                i=np.asarray(tok([t])[tok.output('input_ids')])[0].astype(np.int64)[:512]; n=len(i); r=te.create_infer_request()
                if T=='klein':
                    r.infer({'input_ids':np.concatenate([i,np.full(512-n,151643,np.int64)])[None],'attention_mask':(np.arange(512)<n).astype(np.int64)[None]})
                    f=np.concatenate([r.get_tensor(te.output(f'hidden_states.{k}')).data.astype(np.float32) for k in (9,18,27)],-1)
                else:
                    r.infer({'input_ids':i[None],'attention_mask':np.ones((1,n),np.int64)}); f=r.get_tensor(te.output('hidden_states.35')).data.astype(np.float32)[0].copy()
                np.save(f'{D}/{nome(T,s)}',f); print('testo',n,'pezzi',flush=True); del r
    elif a=='latenti':
        M,T,p,w,h,o=sys.argv[2:8]; w,h=int(w),int(h); I=Image.open(p).convert('RGB')
        if len(sys.argv)>8: I=I.crop([int(float(x)) for x in sys.argv[8:12]])
        if I.size!=(w,h): I=I.resize((w,h),Image.LANCZOS)
        x=np.asarray(I,np.float32).transpose(2,0,1)[None]/127.5-1; y=np.asarray(carica(M+'/vae_encoder',INFERENCE_PRECISION_HINT='f32')(x)[0])
        if T=='klein':
            B=json.load(open(M+'/vae_decoder/config.json')); m=np.asarray(B['bn_running_mean_data'],np.float32)[None,:,None,None]; d=np.sqrt(np.asarray(B['bn_running_var_data'],np.float32)+B['bn_eps'])[None,:,None,None]
            y=y[:,:32].astype(np.float32); b,c,H,W=y.shape; y=(y.reshape(b,c,H//2,2,W//2,2).transpose(0,1,3,5,2,4).reshape(b,c*4,H//2,W//2)-m)/d
        else: y=(y[:,:16].astype(np.float32)-SH)*SC
        np.save(o,y)
    elif a=='disegna':
        M,p,o=sys.argv[2:5]; z=np.load(p).astype(np.float32); de=carica(M+'/vae_decoder',INFERENCE_PRECISION_HINT='f32'); T,S=64,16
        H,W=z.shape[2:]; Y=np.zeros((3,H*8,W*8)); P=np.zeros((1,H*8,W*8)); ini=lambda n: [0] if n<=T else sorted({*range(0,n-T,T-S),n-T})
        def r(n,i,N): u=np.ones(n); e=S*8; g=(np.arange(e)+.5)/e; u[:e]*=g if i>0 else 1; u[-e:]*=g[::-1] if i+n//8<N else 1; return u
        for i in ini(H):
            for j in ini(W):
                q=np.asarray(de(z[:,:,i:i+T,j:j+T])[0])[0]; h,w=q.shape[1:]; k=(r(h,i,H)[:,None]*r(w,j,W)[None])[None]
                Y[:,i*8:i*8+h,j*8:j*8+w]+=q*k; P[:,i*8:i*8+h,j*8:j*8+w]+=k
        Image.fromarray((((Y/P).transpose(1,2,0).clip(-1,1)+1)*127.5+.5).astype(np.uint8)).save(o)
