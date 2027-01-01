import numpy as np; from PIL import Image; import flusso as FL; from scipy.ndimage import gaussian_filter as G, median_filter as mf
L=np.asarray(Image.open(FL.FOTO_).convert('L')).astype(float)/255; L=G(L,1.2); print('y  sinistro destro')
for y in range(0,1001,40):
    r=L[y]; m=r<.52; 
    d=[x for x in range(1285,700,-1) if m[x-5:x+1].all()]; s=[x for x in range(5,560) if m[x:x+6].all()]; print(y,s[0] if s else None,d[0] if d else None, r[max(0,(s[0] if s else 0)-12)].round(2))
