from mosse_schivate import *
import mosse_schivate as Z
from schivate_statica import tw
src=open(Z.__file__).read(); dr=lambda W:np.degrees(np.arccos(np.clip((np.einsum('tij,tij->t',W[1:],W[:-1])-1)/2,-1,1)))
m="(.18, (.66, .075, -.32)), (.42, (.49, .075, -.12))"; p="K.polo['D'] = [(0, (.90, -.15, .60)), (.25, (.95, -.25, .2))"; assert m in src and p in src
for e,mm,pp in (('ora',m,p),('a',"(.18, (.70, .075, -.38)), (.42, (.50, .075, -.12))",p),('b',"(.20, (.68, .075, -.42)), (.42, (.50, .075, -.14))",p),('c',m,"K.polo['D'] = [(0, (.90, -.15, .60)), (.25, (.95, .3, -.6))"),('d',"(.20, (.68, .075, -.42)), (.42, (.50, .075, -.14))","K.polo['D'] = [(0, (.90, -.15, .60)), (.25, (.95, .3, -.6))"),('e',"(.20, (.72, .075, -.44)), (.42, (.53, .075, -.16))",p),('f',"(.12, (.73, .075, -.40)), (.24, (.66, .075, -.38)), (.42, (.50, .075, -.14))",p)):
    s=src.replace(m,mm).replace(p,pp); ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); U=ns['mosse']()['GetUp']; t,f=tw(U); R,P=U.mondo(); d=difetti(U)
    print(e,'braccio max',round(dr(U.L['RightArm'][:50]).max()),round(dr(U.L['RightArm'][:50]).argmax()/60,2),'giro',np.round(t[:40:4]).astype(int).tolist(),'gomito alto',np.round(100*P['RightForeArm'][:40:4,1]).astype(int).tolist(),d['polso_D_max'],d['gomito_D'],d['lama_corpo_cm'][0])
