# maschera_alto.py CAPELLI_MASC.png OUT.png [y0 y1] : il pezzo della cima si incolla solo sopra la frangia (sfuma a zero tra y0 e y1); la frangia, gli occhi e i lati restano quelli di prima.
import sys,numpy as np
from PIL import Image
M=np.asarray(Image.open(sys.argv[1]).convert('L'),np.float32); y0,y1=(float(v) for v in (sys.argv[3:5] or (350,420))); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); y=np.arange(M.shape[0],dtype=np.float32)[:,None]; x=np.arange(M.shape[1],dtype=np.float32)[None,:]
piega=26*((x-1600)/120)**2 # ai lati finisce piu' in basso: segue la forma della testa
Image.fromarray((M*(1-st(y-np.clip(piega,0,84),y0,y1))+.5).clip(0,255).astype(np.uint8)).save(sys.argv[2])
