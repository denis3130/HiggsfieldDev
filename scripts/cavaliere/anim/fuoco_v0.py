import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'prova_tre.py')).read().split('\nfor n,f,t in')[0]; exec(src)
def tutte():
    A=accendi(); A.ev.update(strike=[.73,.86],cancel=.92,effetto=.72,dist=.28,fuoco=[[.36,0],[.54,.05],[.63,.45],[.72,1]])
    C=cura(); C.ev.update(effetto=1.08,cancel=1.24,dist=0)
    M=Mossa.da('ual:Crouch_Idle_Loop'); M.sul_posto(); M.dita('D').cicla(.2); g=guardia(.5).istante(0)
    I=Mossa.da('ual:Crouch_Idle_Loop',0,1.2); I.sul_posto(); q=M.istante(0); 
    for m,a,b in ((I,1,0),):
        w=m.curva([(0,1),(1.0,0),(1.2,0)]); [m.L.__setitem__(n,slerpR(np.broadcast_to(q.L[n][0],m.L[n].shape),np.broadcast_to(g.L[n][0],m.L[n].shape),w)) for n in NOMI]; m.p=q.p[0]*(1-w)[:,None]+g.p[0]*w[:,None]
    O=I.copia(); O.L={n:v[::-1].copy() for n,v in O.L.items()}; O.p=O.p[::-1].copy()
    D=Mossa.da('ual:Death01'); D.sul_posto(medio=False); D.dita('D'); D.ev.update(spegni=[.55,1.45,2.0])
    return dict(Accendi=A,Cura=C,Rest=M,RestIn=I,RestOut=O,Dead=D)
if __name__=='__main__': salva('fuoco',tutte())
