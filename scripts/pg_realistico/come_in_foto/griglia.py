# ritaglio ingrandito con la griglia dei pixel: griglia.py img out x0 y0 x1 y1 zoom [passo] [schiarisci]
import sys; from PIL import Image, ImageDraw; import numpy as np
f,o,x0,y0,x1,y1,z=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:7]),float(sys.argv[7]); p=int(sys.argv[8]) if len(sys.argv)>8 else 20; g=float(sys.argv[9]) if len(sys.argv)>9 else 1.
I=Image.open(f).convert('RGB').crop((x0,y0,x1,y1)); a=np.asarray(I).astype(float)/255; a=a**(1/g); I=Image.fromarray((a*255).astype('u1')).resize((int((x1-x0)*z),int((y1-y0)*z)),Image.LANCZOS); d=ImageDraw.Draw(I)
for x in range((x0+p-1)//p*p,x1,p): X=(x-x0)*z; d.line([(X,0),(X,I.height)],fill=(255,255,0) if x%100==0 else (0,150,150),width=1); d.text((X+2,2),str(x),fill=(255,255,0))
for y in range((y0+p-1)//p*p,y1,p): Y=(y-y0)*z; d.line([(0,Y),(I.width,Y)],fill=(255,255,0) if y%100==0 else (0,150,150),width=1); d.text((2,Y+1),str(y),fill=(255,255,0))
I.save(o)
