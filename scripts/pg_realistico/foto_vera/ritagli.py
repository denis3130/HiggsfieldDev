# ritagli.py FOTO OUT x y w h [lato] : un ritaglio ingrandito da guardare
import sys; from PIL import Image
I=Image.open(sys.argv[1]).convert('RGB'); x,y,w,h=map(float,sys.argv[3:7]); W,H=I.size
if max(x,y,w,h)<=1: x,y,w,h=x*W,y*H,w*W,h*H
I=I.crop((int(x),int(y),int(x+w),int(y+h))); L=int(sys.argv[7]) if len(sys.argv)>7 else 1000; k=L/max(I.size); I.resize((round(I.width*k),round(I.height*k)),Image.LANCZOS).save(sys.argv[2])
