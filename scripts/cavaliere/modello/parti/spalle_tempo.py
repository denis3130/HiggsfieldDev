import sys; sys.path.insert(0,'.')
import parti_io as IO
for p in IO.leggi('spalle'):
    for k,t in (getattr(p,'tele',None) or {}).items(): print(p.nome,k,t.w,t.h,round(t.w*t.h/1e6,2),list(t.M),t.C is not None)
