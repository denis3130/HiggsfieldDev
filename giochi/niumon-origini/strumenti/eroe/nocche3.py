# articolazioni alle proporzioni vere lungo la linea di mezzo: dischi rossi sul modello per controllo
import sys,json; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from posa2 import *; from dita2 import AX
A=np.load('assi_dita.npy',allow_pickle=True).item()
WEB={'LeftIndex':.080,'LeftMiddle':.084,'LeftRing':.076,'LeftPinky':.060,'RightIndex':.066,'RightMiddle':.072,'RightRing':.064,'RightPinky':.052}
def linea(n):   # punta + centri buoni, lisciata; ascissa vera dalla punta
    tip,c,r=A[n]; g=np.arange(.012,.115,.002); w=WEB.get(n,.056); k=g<w; r0=np.median(r[k]); k&=r<r0*1.22 if n!='RightMiddle' else r<.0165; p=c[k]; gg=g[k]; 
    # curva dolce di terzo grado in funzione della distanza sulla pelle
    f=[np.polyfit(gg,p[:,j],3) for j in range(3)]; q=np.stack([np.polyval(f[j],np.linspace(gg[0],gg[-1],40)) for j in range(3)],1); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; e=u(q[0]-q[4]); s0=(tip-q[0])@e; return q,a+s0,r0
if __name__=='__main__':
    P={}
    for n in A:
        q,a,r0=linea(n); s=n.replace('Thumb','').replace('Index','').replace('Middle','').replace('Ring','').replace('Pinky',''); d=n[len(s):]; H=np.array(Pd[s+'Hand']); print(n,'dalla punta al fondo libero mm',round(a[-1]*1000,1),'raggio',round(r0*1000,1),'nocca del montaggio a mm',round(np.linalg.norm(np.array(Pd[f'{s}Hand{d}1'])-A[n][0])*1000,1),'polso-nocca',round(np.linalg.norm(np.array(Pd[f'{s}Hand{d}1'])-H)*1000,1),'polso-punta',round(np.linalg.norm(A[n][0]-H)*1000,1))
        def al(x,q=q,a=a):   # punto a distanza x dalla punta (oltre il fondo: prosegue dritto)
            if x<=a[-1]: return np.array([np.interp(x,a,q[:,j]) for j in range(3)])
            return q[-1]+u(q[-1]-q[-6])*(x-a[-1])
        P[n]=(al,a[-1],r0)
    d=dati(); 
    def disco(c,e,r):
        e=u(e); x=u(np.cross(e,[.3,.2,1])); y=np.cross(e,x); t=np.linspace(0,2*np.pi,25)[:-1]; return np.r_[[c],c+r*(np.cos(t)[:,None]*x+np.sin(t)[:,None]*y)],np.array([[0,i+1,(i+1)%24+1] for i in range(24)]+[[0,(i+1)%24+1,i+1] for i in range(24)])
    V=[d['P']];F=[d['I']];n0=len(d['P'])
    for n,(al,L,r0) in P.items():
        if 'Thumb' in n: xs=(.027,.060,.103)
        else: T=L/.78; xs=(T*.265,T*.545,T)
        for x in xs: c=al(x); v,f=disco(c,al(x-.002)-al(x+.002),r0*1.22); V.append(v); F.append(f+n0); n0+=len(v)
    V=np.concatenate(V).astype(np.float32); I=np.concatenate(F); m=len(V)-len(d['P']); N=np.r_[d['N'],np.tile([[0,0,1.]],(m,1))].astype(np.float32); U=np.r_[d['U'],np.tile([[.0,.0]],(m,1))].astype(np.float32); Tx=d['T'].copy(); Tx[:12,:12]=(255,30,30); v=Vedi(V,I,N,U,Tx); R=[]
    for s in('Left','Right'):
        o=np.array(Pd[s+'HandMiddle1'])+[0,-.02,0]; sg=1 if s=='Left' else -1; R.append([v.foto(sg*g_,al_,tuple(o),.21,(560,560),'colore') for g_,al_ in((90,0),(20,0),(-60,-10),(180,0))])
    foglio(R,'nocche.jpg')
