# maschera_tempia.py CAPELLI_MASC.png OUT.png : il pezzo della tempia sinistra si incolla solo a sinistra della frangia (la frangia, l'occhio e la guancia restano quelli di prima).
import sys,numpy as np
from PIL import Image
M=np.asarray(Image.open(sys.argv[1]).convert('L'),np.float32); x=np.arange(M.shape[1],dtype=np.float32)[None,:]; y=np.arange(M.shape[0],dtype=np.float32)[:,None]; lim=1392+np.clip((y-470)/120,0,1)*18; t=np.clip((x-lim)/46,0,1); t=t*t*(3-2*t); Image.fromarray((M*(1-t)+.5).astype(np.uint8)).save(sys.argv[2])
