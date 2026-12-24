# raccordi: fine di una mossa = inizio della successiva (gradi massimi tra le ossa, cm bacino e spada nel mondo)
from mosse_fuoco import *; import mosse_fuoco as F
m={n:F.FAI[n]() for n in ('Accendi','Cura','RestIn','Rest','RestOut','Dead')}; g=guardia(.5)
def cf(a,i,b,j):
    A,B=a.mondo(),b.mondo(); d=max((float(np.degrees(np.arccos(np.clip((np.trace(a.L[n][i].T@b.L[n][j])-1)/2,-1,1)))),n) for n in NOMI if not n.startswith(MOLLE) and n not in DV_NOMI); s=lambda M,R,P,k: P['PresaD'][k]+R['PresaD'][k]@(M.pos['Spada'][k] if hasattr(M,'pos') else OFF['Spada'])
    return round(d[0],2),d[1],'bacino cm',round(100*float(np.linalg.norm(a.p[i]-b.p[j])),2),'spada cm',round(100*float(np.linalg.norm(s(a,*A,i)-s(b,*B,j))),2)
for t,a,i,b,j in (('guardia>Accendi',g,0,m['Accendi'],0),('Accendi>guardia',m['Accendi'],-1,g,0),('guardia>Cura',g,0,m['Cura'],0),('Cura>guardia',m['Cura'],-1,g,0),('guardia>RestIn',g,0,m['RestIn'],0),('RestIn>Rest',m['RestIn'],-1,m['Rest'],0),('Rest ciclo',m['Rest'],-1,m['Rest'],0),('Rest>RestOut',m['Rest'],0,m['RestOut'],0),('RestOut>guardia',m['RestOut'],-1,g,0),('guardia>Dead',g,0,m['Dead'],0)): print(t,cf(a,i,b,j))
for n in ('Dead','Rest','RestIn','RestOut'):
    M=m[n]; v=np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(M.L['Hips'][:-1],-1,-2)@M.L['Hips'][1:],axis1=1,axis2=2)-1)/2,-1,1))); print(n,'bacino gradi/fot',round(float(v.max()),1))
