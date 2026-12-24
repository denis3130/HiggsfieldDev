from mosse_schivate import *
import mosse_schivate as Z
from schivate_statica import tw,statica
Lw=(.17,-.02,.985);Fw=(.985,0,-.17)
for p in ((.9,-.15,.6),(.9,0,1.2),(.4,0,1.4),(0,0,1.4),(-.4,.1,1.2),(.9,.5,.6),(.5,.5,1.2),(0,.6,1.2)): statica('polo '+str(p),Lw=Lw,Fw=Fw,polo=p)
for m in ((.66,.075,-.36),(.61,.075,-.20),(.56,.075,-.40),(.52,.075,-.30)): statica('Mw '+str(m),Lw=Lw,Fw=Fw,Mw=m,polo=(.5,.5,1.2))
src=open(Z.__file__).read(); k="(.5, (.25, .01, .97)), (.85"; assert k in src; m="(.42, (.43, .075, -.10)), (.55, (.42, .075, -.02))"; assert m in src; fw="[(0, (.985, 0, -.17)), (1.4, (.985, 0, -.17))]"
for e,l,mm in (('ora',None,m),('largo .5',"(.32, (.55,.01,.83)), (.5, (.55, .01, .83)), (.85",m),('largo .5 mano fuori',"(.32, (.55,.01,.83)), (.5, (.55, .01, .83)), (.85","(.42, (.52, .075, -.12)), (.55, (.50, .075, -.02))"),('mano fuori',None,"(.42, (.52, .075, -.12)), (.55, (.50, .075, -.02))"),('largo .8',"(.32, (.8,.01,.6)), (.5, (.8, .01, .6)), (.85","(.42, (.48, .075, -.12)), (.55, (.46, .075, -.02))")):
    s=src.replace(k,l or k).replace(m,mm); 
    if l: s=s.replace(fw,"[(0, (.985, 0, -.17)), (.3, (.83,0,-.55)), (1.4, (.83, 0, -.55))]")
    ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); U=ns['mosse']()['GetUp']; t,f=tw(U); d=difetti(U); print(e,d['lama_corpo_cm'],d['polso_D_max'],d['gomito_D'],'giro',np.round(t[::6]).astype(int).tolist(),round(U.comodo,1) if hasattr(U,'comodo') else '')
