# LTX-2.5 distillato su processore: i 48 strati si leggono dal disco uno alla volta (Q8_0 -> bf16)
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import os,sys,json,time,math,ctypes,re; import numpy as np, torch, torch.nn.functional as F
torch.set_grad_enabled(False); torch.set_num_threads(4)
_L=ctypes.CDLL(V+'/libq8.so'); _L.q8_bf16.argtypes=[ctypes.c_int,ctypes.c_int64,ctypes.c_int64,ctypes.c_void_p,ctypes.c_int]; _L.leggi.argtypes=[ctypes.c_int,ctypes.c_int64,ctypes.c_int64,ctypes.c_void_p]; _L.avanti.argtypes=[ctypes.c_int,ctypes.c_int64,ctypes.c_int64]
_P=ctypes.c_void_p; _I=ctypes.c_int64
_L.norm_mod.argtypes=[_P,_I,_I,_P,_P,_I,_P]; _L.agg.argtypes=[_P,_P,_I,_I,_P,_I]; _L.qk.argtypes=[_P,_I,_I,_I,_P,_P,_P,_P]; _L.trasp.argtypes=[_P,_I,_I,_I,_P]; _L.unisci.argtypes=[_P,_P,_I,_I,_I,_P]
for _f in ('norm_mod','agg','qk','trasp','unisci'): getattr(_L,_f).restype=None
from diffusers import LTX2VideoTransformer3DModel
from diffusers.loaders.single_file_utils import convert_ltx2_transformer_to_diffusers
BF=torch.bfloat16
CFG=dict(gated_attn=True,cross_attn_mod=True,audio_gated_attn=True,audio_cross_attn_mod=True,use_prompt_embeddings=False,rope_type='split',ff_bias=False,audio_ff_bias=True,use_prompt_adaln_single=True,use_keyframes_abs_pos_embedding=True,rope_double_precision=True)
class Pesi:
    def __init__(s,f):
        from gguf import GGUFReader
        ind=f+'.indice.json'
        if not os.path.exists(ind):
            r=GGUFReader(f); json.dump({t.name:[int(t.data_offset),int(t.n_bytes),t.tensor_type.name,[int(x) for x in t.shape][::-1]] for t in r.tensors},open(ind,'w'))
        s.i=json.load(open(ind)); s.fd=os.open(f,os.O_RDONLY)
        s.per={}
        for k in s.i:
            m=re.match(r'transformer_blocks\.(\d+)\.(.*)',k); s.per.setdefault(int(m[1]) if m else -1,[]).append(k)
    def uno(s,k,dt=None):
        o,n,t,sh=s.i[k]
        if t=='Q8_0':
            x=torch.empty(sh,dtype=BF); assert _L.q8_bf16(s.fd,o,n//34,x.data_ptr(),4)==0,k
        else:
            x=torch.empty(sh,dtype={'F32':torch.float32,'BF16':BF,'F16':torch.float16}[t]); assert _L.leggi(s.fd,o,n,x.data_ptr())==0,k
        return x if dt is None else x.to(dt)
    def strato(s,i,dt=None):
        p=f'transformer_blocks.{i}.'; return {k[len(p):]:s.uno(k,dt) for k in s.per[i]}
    def avanti(s,i):
        for k in s.per.get(i,[]): _L.avanti(s.fd,s.i[k][0],s.i[k][1])
def rms(x,w=None,eps=1e-6):
    x=x.float(); x=x*torch.rsqrt(x.pow(2).mean(-1,keepdim=True)+eps); return x if w is None else x*w.float()
def ruota(x,r):           # x [H,T,D] float32, r=(cos,sin) [H,T,D/2]
    if r is None: return x
    c,s=r; n=x.shape[-1]//2; a,b=x[...,:n],x[...,n:]; return torch.cat([a*c-b*s,b*c+a*s],-1)
class Motore:
    def __init__(s,f=V+'/pesi/ltx25-dist-q8.gguf',dt=BF):
        s.P=Pesi(f); s.dt=dt; s.N=48
        with torch.device('meta'): m=LTX2VideoTransformer3DModel(num_layers=0,**CFG)
        sd={k:s.P.uno(k) for k in s.P.per[-1] if 'embeddings_connector' not in k}
        sd={('model.diffusion_model.'+k):v for k,v in sd.items()}; sd=convert_ltx2_transformer_to_diffusers(sd)
        sd={k.replace('prompt_adaln_single','prompt_adaln'):v.to(dt if v.ndim==2 and v.shape[0]>4 else v.dtype) for k,v in sd.items()}
        r=m.load_state_dict(sd,strict=False,assign=True); assert not r.missing_keys and not r.unexpected_keys,(r.missing_keys[:9],r.unexpected_keys[:9])
        for q in m.parameters(): q.data=q.data.to(dt)
        s.m=m.eval()
    # --- pezzi dello strato
    def att(s,W,p,x,ctx,rq,rk,H=32):
        if s.dt==BF: return s.att_c(W,p,x,ctx,rq,rk,H)
        T=x.shape[0]; L=lambda n,y: F.linear(y,W[p+n+'.weight'].to(s.dt),W[p+n+'.bias'].to(s.dt))
        g=2*torch.sigmoid(L('to_gate_logits',x).float())
        q=rms(L('to_q',x),W[p+'q_norm.weight']).view(T,H,-1).transpose(0,1); q=ruota(q,rq).to(s.dt)[None]
        k=rms(L('to_k',ctx),W[p+'k_norm.weight']).view(ctx.shape[0],H,-1).transpose(0,1); k=ruota(k,rk).to(s.dt)[None]
        v=L('to_v',ctx).view(ctx.shape[0],H,-1).transpose(0,1)[None]
        o=F.scaled_dot_product_attention(q.contiguous(),k.contiguous(),v.contiguous())[0].transpose(0,1); del q,k,v
        o=(o*g[...,None].to(o.dtype)).reshape(T,-1)
        return L('to_out.0',o)
    def att_c(s,W,p,x,ctx,rq,rk,H=32):
        T,n=x.shape[0],ctx.shape[0]; L=lambda nn,y: F.linear(y,W[p+nn+'.weight'],W[p+nn+'.bias'].to(BF)); D=W[p+'q_norm.weight'].shape[0]; d=D//H
        g=(2*torch.sigmoid(L('to_gate_logits',x).float())).contiguous()
        def nr(y,w,r,N):
            o=torch.empty(1,H,N,d,dtype=BF); w=w.float().contiguous(); _L.qk(y.data_ptr(),N,H,d,w.data_ptr(),r[0].data_ptr() if r else None,r[1].data_ptr() if r else None,o.data_ptr()); return o
        q=nr(L('to_q',x),W[p+'q_norm.weight'],rq,T); k=nr(L('to_k',ctx),W[p+'k_norm.weight'],rk,n); v=torch.empty(1,H,n,d,dtype=BF); y=L('to_v',ctx); _L.trasp(y.data_ptr(),n,H,d,v.data_ptr()); del y
        o=F.scaled_dot_product_attention(q,k,v).contiguous(); del q,k,v; u=torch.empty(T,D,dtype=BF); _L.unisci(o.data_ptr(),g.data_ptr(),T,H,d,u.data_ptr()); del o
        return L('to_out.0',u)
    def ff(s,W,p,x,pezzo=8192):
        out=[]; w0,w2=W[p+'net.0.proj.weight'].to(s.dt),W[p+'net.2.weight'].to(s.dt); b0=W.get(p+'net.0.proj.bias'); b2=W.get(p+'net.2.bias'); b0=None if b0 is None else b0.to(s.dt); b2=None if b2 is None else b2.to(s.dt)
        for y in x.split(pezzo): h=F.linear(y,w0,b0); h=F.gelu(h,approximate='tanh'); out.append(F.linear(h,w2,b2))
        return torch.cat(out)
    def strato(s,i,x,a,E,A,T,W=None):
        "x video [T,4096] f32, a audio [T,2048] f32; T = modulazioni"
        W=W or s.P.strato(i); n0=T['n0']
        # modulazione: i gettoni del primo fotogramma (gia' pulito) hanno tempo 0, gli altri t
        M=(W['scale_shift_table'][None].float()+T['v'].view(-1,9,4096).float())          # [2,9,4096]
        M=M.contiguous(); due=lambda w: w if w.ndim==2 else w[None].expand(2,-1).contiguous()
        def nm(z,sh,sc):                                   # rms(z)*(1+sc)+sh in un giro solo
            o=torch.empty(z.shape,dtype=BF); sh,sc=due(sh),due(sc); _L.norm_mod(z.data_ptr(),z.shape[0],z.shape[1],sh.data_ptr(),sc.data_ptr(),n0 if z.shape[1]==4096 else 0,o.data_ptr()); return o
        def ag(z,o,g): g=due(g); _L.agg(z.data_ptr(),o.data_ptr(),z.shape[0],z.shape[1],g.data_ptr(),n0 if z.shape[1]==4096 else 0); return z
        if s.dt==BF: return s.strato_c(W,x,a,E,A,T,M,nm,ag)
        def mod(z,sh,sc):
            z=z.float(); u=torch.empty_like(z); u[:n0]=z[:n0]*(1+M[0,sc])+M[0,sh]; u[n0:]=z[n0:]*(1+M[-1,sc])+M[-1,sh]; return u.to(s.dt)
        def agg(z,o,gt): z[:n0]+=o[:n0].float()*M[0,gt]; z[n0:]+=o[n0:].float()*M[-1,gt]; return z
        MA=(W['audio_scale_shift_table'].float()+T['a'].view(9,2048).float())
        x=agg(x,s.att(W,'attn1.',y:=mod(rms(x),0,1),y,T['rv'],T['rv']),2)
        y=(rms(a)*(1+MA[1])+MA[0]).to(s.dt); a=a+s.att(W,'audio_attn1.',y,y,T['ra'],T['ra']).float()*MA[2]
        p=W['prompt_scale_shift_table'].float()+T['pv'].view(2,4096).float(); e=(E.float()*(1+p[1])+p[0]).to(s.dt)
        x=agg(x,s.att(W,'attn2.',mod(rms(x),6,7),e,None,None),8)
        p=W['audio_prompt_scale_shift_table'].float()+T['pa'].view(2,2048).float(); e=(A.float()*(1+p[1])+p[0]).to(s.dt)
        a=a+s.att(W,'audio_attn2.',(rms(a)*(1+MA[7])+MA[6]).to(s.dt),e,None,None).float()*MA[8]
        cv=W['scale_shift_table_a2v_ca_video'].float(); ca=W['scale_shift_table_a2v_ca_audio'].float()
        sv=cv[:4]+T['cv'].view(4,4096).float(); gv=cv[4]+T['gv'].view(4096).float(); sa=ca[:4]+T['ca'].view(4,2048).float(); ga=ca[4]+T['ga'].view(2048).float()
        nx,na=rms(x),rms(a)
        o=s.att(W,'audio_to_video_attn.',(nx*(1+sv[0])+sv[1]).to(s.dt),(na*(1+sa[0])+sa[1]).to(s.dt),T['rcv'],T['rca'])
        o2=s.att(W,'video_to_audio_attn.',(na*(1+sa[2])+sa[3]).to(s.dt),(nx*(1+sv[2])+sv[3]).to(s.dt),T['rca'],T['rcv']); del nx
        x+=o.float()*gv; a=a+o2.float()*ga; del o
        x=agg(x,s.ff(W,'ff.',mod(rms(x),3,4)),5)
        a=a+s.ff(W,'audio_ff.',(rms(a)*(1+MA[4])+MA[3]).to(s.dt)).float()*MA[5]
        return x,a
    def strato_c(s,W,x,a,E,A,T,M,nm,ag):
        MA=(W['audio_scale_shift_table'].float()+T['a'].view(9,2048).float()); v=lambda i: M[:,i].contiguous()
        y=nm(x,v(0),v(1)); x=ag(x,s.att(W,'attn1.',y,y,T['rv'],T['rv']),v(2))
        y=nm(a,MA[0],MA[1]); a=ag(a,s.att(W,'audio_attn1.',y,y,T['ra'],T['ra']),MA[2])
        p=W['prompt_scale_shift_table'].float()+T['pv'].view(2,4096).float(); e=(E.float()*(1+p[1])+p[0]).to(BF); x=ag(x,s.att(W,'attn2.',nm(x,v(6),v(7)),e,None,None),v(8))
        p=W['audio_prompt_scale_shift_table'].float()+T['pa'].view(2,2048).float(); e=(A.float()*(1+p[1])+p[0]).to(BF); a=ag(a,s.att(W,'audio_attn2.',nm(a,MA[6],MA[7]),e,None,None),MA[8])
        cv=W['scale_shift_table_a2v_ca_video'].float(); ca=W['scale_shift_table_a2v_ca_audio'].float()
        sv=cv[:4]+T['cv'].view(4,4096).float(); gv=cv[4]+T['gv'].view(4096).float(); sa=ca[:4]+T['ca'].view(4,2048).float(); ga=ca[4]+T['ga'].view(2048).float()
        o=s.att(W,'audio_to_video_attn.',nm(x,sv[1],sv[0]),nm(a,sa[1],sa[0]),T['rcv'],T['rca']); o2=s.att(W,'video_to_audio_attn.',nm(a,sa[3],sa[2]),nm(x,sv[3],sv[2]),T['rca'],T['rcv'])
        x=ag(x,o,gv); a=ag(a,o2,ga); x=ag(x,s.ff(W,'ff.',nm(x,v(3),v(4))),v(5)); a=ag(a,s.ff(W,'audio_ff.',nm(a,MA[3],MA[4])),MA[5]); return x,a
    def passo(s,lat,aud,E,A,sigma,F_,H_,W_,fps=24.,strati=None,n_pulito=1,voce=None,sigma0=0.):
        "lat [T,128] impacchettato, aud [Ta,128]; rende le velocita'"
        m=s.m; dt=s.dt; n0=n_pulito*H_*W_; t=torch.tensor([sigma*1000.]); tv=torch.tensor([sigma0*1000.,sigma*1000.])
        if not hasattr(s,'_r') or s._r[0]!=(F_,H_,W_,fps,aud.shape[0]):
            vc=m.rope.prepare_video_coords(1,F_,H_,W_,'cpu',fps=fps); ac=m.audio_rope.prepare_audio_coords(1,aud.shape[0],'cpu')
            z=lambda r:(r[0][0].float().contiguous(),r[1][0].float().contiguous())
            s._r=((F_,H_,W_,fps,aud.shape[0]),z(m.rope(vc)),z(m.audio_rope(ac)),z(m.cross_attn_rope(vc[:,0:1])),z(m.cross_attn_audio_rope(ac[:,0:1])))
        _,rv,ra,rcv,rca=s._r; kw=dict(hidden_dtype=dt)
        v,ev=m.time_embed(tv,batch_size=2,**kw); au,ea=m.audio_time_embed(t,batch_size=1,**kw); pv,_=m.prompt_adaln(t,batch_size=1,**kw); pa,_=m.audio_prompt_adaln(t,batch_size=1,**kw)
        cv,_=m.av_cross_attn_video_scale_shift(t,batch_size=1,**kw); gv,_=m.av_cross_attn_video_a2v_gate(t,batch_size=1,**kw); ca,_=m.av_cross_attn_audio_scale_shift(t,batch_size=1,**kw); ga,_=m.av_cross_attn_audio_v2a_gate(t,batch_size=1,**kw)
        T=dict(n0=n0,v=v,a=au,pv=pv,pa=pa,cv=cv,gv=gv,ca=ca,ga=ga,rv=rv,ra=ra,rcv=rcv,rca=rca)
        x=m.proj_in(lat.to(dt)).float(); x[:n0]+=m.keyframes_abs_pos_embedding.float(); a=m.audio_proj_in(aud.to(dt)).float(); t0=time.time(); tl=0
        for i in range(strati or s.N):
            q=time.time(); W=s.P.strato(i,None if dt==BF else dt); s.P.avanti(i+1 if i+1<s.N else 0); tl+=time.time()-q
            x,a=s.strato(i,x,a,E,A,T,W); del W
            if voce and i%12==11: print(f'   {voce} strato {i+1}/48 {time.time()-t0:.0f} s (lettura {tl:.0f})',flush=True)
        tab=m.scale_shift_table.float()+ev.float()[:,None]; x=F.layer_norm(x,(4096,),eps=1e-6)
        x[:n0]=x[:n0]*(1+tab[0,1])+tab[0,0]; x[n0:]=x[n0:]*(1+tab[1,1])+tab[1,0]; out=m.proj_out(x.to(dt)).float()
        tab=m.audio_scale_shift_table.float()+ea.float(); a=F.layer_norm(a,(2048,),eps=1e-6)*(1+tab[1])+tab[0]
        return out,m.audio_proj_out(a.to(dt)).float()
