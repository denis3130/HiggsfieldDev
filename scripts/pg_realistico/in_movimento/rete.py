# lettura a pezzi di file remoti (Hugging Face): un solo passaggio dal "resolver", poi intervalli di byte dal CDN
import urllib.request,urllib.error,struct,json,os,threading,time
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'curl/8'}
class _No(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k): return None
class Remoto:
    def __init__(s,url,fili=8):
        s.url=url; s.fili=fili; s.cdn=None; s.nato=0; s.lk=threading.Lock()
    def _risolvi(s):
        with s.lk:
            if s.cdn and time.time()-s.nato<2400: return s.cdn
            op=urllib.request.build_opener(urllib.request.ProxyHandler(),_No)
            try: op.open(urllib.request.Request(s.url,headers=UA,method='HEAD'),timeout=60); s.cdn=s.url
            except urllib.error.HTTPError as e:
                if e.code in (301,302,303,307,308):
                    l=e.headers['Location']; s.cdn=l if l.startswith('http') else 'https://huggingface.co'+l
                else: raise
            s.nato=time.time(); return s.cdn
    def byte(s,a,b):
        "byte da a (compreso) a b (escluso)"
        for t in range(6):
            try:
                r=urllib.request.Request(s._risolvi(),headers={**UA,'Range':f'bytes={a}-{b-1}'})
                with urllib.request.urlopen(r,timeout=90) as f: d=f.read()
                if len(d)==b-a: return d
            except Exception as e:
                err=e; 
                if getattr(e,'code',0) in (401,403): s.cdn=None
            time.sleep(1.5*(t+1))
        raise RuntimeError(f'lettura fallita {a}-{b}: {err}')
    def grande(s,a,b,pezzo=24<<20):
        buf=bytearray(b-a); mv=memoryview(buf)
        def f(x):
            y=min(b,x+pezzo); mv[x-a:y-a]=s.byte(x,y)
        with ThreadPoolExecutor(s.fili) as ex: list(ex.map(f,range(a,b,pezzo)))
        return buf
    def scarica(s,dest,tot,pezzo=48<<20):
        seg=dest+'.fatti'; fatti=set(json.load(open(seg))) if os.path.exists(seg) else set()
        fd=os.open(dest,os.O_RDWR|os.O_CREAT,0o644); os.ftruncate(fd,tot); t0=time.time(); lk=threading.Lock(); n=[0]
        def f(x):
            if x in fatti: return
            y=min(tot,x+pezzo); d=s.byte(x,y); os.pwrite(fd,d,x)
            with lk:
                fatti.add(x); n[0]+=len(d)
                if len(fatti)%20==0:
                    json.dump(sorted(fatti),open(seg,'w')); print(f'{len(fatti)*pezzo/1e9:.1f} GB, {n[0]/1e6/(time.time()-t0):.0f} MB/s',flush=True)
        with ThreadPoolExecutor(s.fili) as ex: list(ex.map(f,range(0,tot,pezzo)))
        os.close(fd); json.dump(sorted(fatti),open(seg,'w')); print('COMPLETO',dest,tot,f'{time.time()-t0:.0f} s',flush=True)
class Pesi:
    "safetensors remoto: legge i tensori che servono, a gruppi vicini"
    def __init__(s,url,info=None,fili=8):
        s.r=Remoto(url,fili)
        if info and os.path.exists(info): h=json.load(open(info)); s.base=h.pop('__base__')
        else:
            n=struct.unpack('<Q',s.r.byte(0,8))[0]; h=json.loads(s.r.byte(8,8+n)); s.base=8+n
        s.meta=h.pop('__metadata__',{}); s.h=h
    def leggi(s,nomi):
        import torch
        T={'BF16':torch.bfloat16,'F32':torch.float32,'F16':torch.float16,'U8':torch.uint8,'I64':torch.int64}
        nomi=sorted(nomi,key=lambda k:s.h[k]['data_offsets'][0]); out={}; i=0
        while i<len(nomi):
            a,b=s.h[nomi[i]]['data_offsets']; j=i+1
            while j<len(nomi) and s.h[nomi[j]]['data_offsets'][0]-b<(1<<20): b=max(b,s.h[nomi[j]]['data_offsets'][1]); j+=1
            buf=s.r.grande(s.base+a,s.base+b)
            for k in nomi[i:j]:
                x,y=s.h[k]['data_offsets']; d=T[s.h[k]['dtype']]
                out[k]=torch.frombuffer(memoryview(buf)[x-a:y-a],dtype=d).reshape(s.h[k]['shape']).clone() if y>x else torch.empty(s.h[k]['shape'],dtype=d)
            del buf; i=j
        return out
