# codificatore di testo di LTX-2.5 (Gemma 4 12B) letto dalla rete uno strato alla volta: 26 GB senza occupare disco
# uso: python testo.py DESCRIZIONI.json CARTELLA_USCITA
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,json,time,math,os
import torch,torch.nn.functional as F
from concurrent.futures import ThreadPoolExecutor
from rete import Pesi
torch.set_grad_enabled(False); torch.set_num_threads(4)
R='https://huggingface.co/unsloth/LTX-2.5-GGUF/resolve/main'
desc=json.load(open(sys.argv[1])); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
P=Pesi(R+'/text_encoders/gemma4-12b-with-proj-ltx-2.5-bf16.safetensors',V+'/info/gemma.json',10)
from transformers.models.gemma4_unified import modeling_gemma4_unified as M
from transformers.models.gemma4_unified.configuration_gemma4_unified import Gemma4UnifiedTextConfig
from tokenizers import Tokenizer
if not os.path.exists(V+'/info/tokenizer.json'):
    d=P.leggi(['tokenizer_json','hf_asset__tokenizer_config.json']); open(V+'/info/tokenizer.json','wb').write(d['tokenizer_json'].numpy().tobytes()); open(V+'/info/tokenizer_config.json','wb').write(d['hf_asset__tokenizer_config.json'].numpy().tobytes())
tok=Tokenizer.from_file(V+'/info/tokenizer.json')
cfg=Gemma4UnifiedTextConfig(**json.loads(P.meta['gemma_config'])['text_config']); cfg._attn_implementation='sdpa'
nomi=list(desc); ids=[]
for k in nomi:
    i=tok.encode(desc[k].strip(),add_special_tokens=True).ids
    if i[0]!=cfg.bos_token_id: i=[cfg.bos_token_id]+i
    ids.append(i); print(k,len(i),'token',i[:6],flush=True)
# righe della tabella delle parole: solo quelle che servono
uniche=sorted({t for i in ids for t in i}); a0=P.base+P.h['model.embed_tokens.weight']['data_offsets'][0]; D=cfg.hidden_size; t0=time.time()
with ThreadPoolExecutor(16) as ex: righe=list(ex.map(lambda t:P.r.byte(a0+t*D*2,a0+(t+1)*D*2),uniche))
E={t:torch.frombuffer(bytearray(r),dtype=torch.bfloat16) for t,r in zip(uniche,righe)}
sc=torch.tensor(D**.5,dtype=torch.bfloat16)
h=[torch.stack([E[t] for t in i])[None]*sc for i in ids]; print('parole',len(uniche),f'{time.time()-t0:.0f} s',flush=True)
rot=M.Gemma4UnifiedTextRotaryEmbedding(cfg); stati=[[x[0]] for x in h]
def strato(i): 
    p=f'model.layers.{i}.'; return {k[len(p):]:v for k,v in P.leggi([k for k in P.h if k.startswith(p)]).items()}
try: KV=M.KVSharingDict
except AttributeError: KV=dict
with ThreadPoolExecutor(2) as ex:
    cod=[ex.submit(strato,0),ex.submit(strato,1)]
    for i in range(cfg.num_hidden_layers):
        sd=cod.pop(0).result()
        if i+2<cfg.num_hidden_layers: cod.append(ex.submit(strato,i+2))
        with torch.device('meta'): L=M.Gemma4UnifiedTextDecoderLayer(cfg,i)
        m=L.load_state_dict(sd,strict=False,assign=True); assert not m.missing_keys and not m.unexpected_keys,m
        lt=cfg.layer_types[i]
        for j,x in enumerate(h):
            n=x.shape[1]; pos=torch.arange(n)[None]; ms=torch.full((n,n),float('-inf'),dtype=x.dtype).triu(1)[None,None]
            y=L(x.clone(),shared_kv_states=KV(None) if KV is not dict else {},position_embeddings=rot(x,pos,lt),attention_mask=ms,position_ids=pos)
            h[j]=y; stati[j].append(y[0])
        del L,sd
        if i%8==7: print('strato',i+1,f'{time.time()-t0:.0f} s','ampiezza',[round(float(x.float().pow(2).mean().sqrt()),2) for x in h][:4],flush=True)
fine=P.leggi(['model.norm.weight']); nr=M.Gemma4UnifiedRMSNorm(D,eps=cfg.rms_norm_eps); nr.weight.data=fine['model.norm.weight']
pr=P.leggi([k for k in P.h if k.startswith('text_embedding_projection.')]); print('proiezioni lette',f'{time.time()-t0:.0f} s',flush=True)
car={}
for k,s in zip(nomi,stati):
    s[-1]=nr(s[-1]); x=torch.stack(s,-1)                       # n, 3840, 49
    x=(x.float()*torch.rsqrt(x.float().pow(2).mean(1,keepdim=True)+1e-6)).flatten(1)
    f={}
    for m,d in (('video',4096),('audio',2048)):
        w=pr[f'text_embedding_projection.{m}_aggregate_embed.weight']; b=pr[f'text_embedding_projection.{m}_aggregate_embed.bias']
        f[m]=F.linear((x*math.sqrt(d/D)).to(torch.bfloat16),w,b)
    car[k]=f
del pr
# connettori (8 strati ciascuno, con i 128 registri imparati al posto del riempimento)
from diffusers.models.condition_embedders.condition_embedder_ltx2 import LTX2ConnectorTransformer1d
Q=Pesi(R+'/diffusion_models/ltx-2.5-22b-distilled-transformer-bf16.safetensors',V+'/info/ltx25_dist.json',10)
for m,dh in (('video',128),('audio',64)):
    p=f'model.diffusion_model.{m}_embeddings_connector.'; sd={k[len(p):].replace('transformer_1d_blocks','transformer_blocks').replace('q_norm','norm_q').replace('k_norm','norm_k'):v for k,v in Q.leggi([k for k in Q.h if k.startswith(p)]).items()}
    with torch.device('meta'): C=LTX2ConnectorTransformer1d(num_attention_heads=32,attention_head_dim=dh,num_layers=8,num_learnable_registers=128,rope_base_seq_len=4096,rope_double_precision=True,rope_type='split',gated_attention=True)
    r=C.load_state_dict(sd,strict=False,assign=True); assert not r.missing_keys and not r.unexpected_keys,r
    for k in nomi:
        x=car[k][m]; n=x.shape[0]; X=torch.zeros(1,1024,x.shape[1],dtype=x.dtype); X[0,1024-n:]=x       # riempimento a sinistra come nel programma originale
        am=torch.zeros(1,1,1,1024,dtype=x.dtype); am[...,:1024-n]=-torch.finfo(x.dtype).max
        y,_=C(X,am); car[k][m+'_fine']=y[0].to(torch.bfloat16).clone()
    del C,sd
for k in nomi:
    torch.save({'video':car[k]['video_fine'],'audio':car[k]['audio_fine'],'testo':desc[k]},f'{out}/{k}.pt'); v=car[k]['video_fine'].float(); print(k,tuple(v.shape),'ampiezza',round(float(v.pow(2).mean().sqrt()),3),'nan',bool(v.isnan().any()),flush=True)
print('FINITO',f'{time.time()-t0:.0f} s')
