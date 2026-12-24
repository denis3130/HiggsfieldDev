# guarda le riprese stile candidate per lo Spento
import sys
from chiavi import *
for v in sys.argv[1:]:
    n,a,b=v.split(':'); M=Mossa.da('stile:'+n,float(a),float(b)).dita('D'); f=fonte('stile:'+n)
    A=M.appoggi(); print(n,'durata fonte',round(f.T/f.fps,1),{l:[(round(i/60+float(a),2),round(j/60+float(a),2)) for i,j in t] for l,t in A.items()},'strada',np.round(M.p[-1]-M.p[0],2))
    foglio(M,f'prove/ani_spento_src_{n}.png',10,viste=(20,90),w=150,h=210,scia=False)
