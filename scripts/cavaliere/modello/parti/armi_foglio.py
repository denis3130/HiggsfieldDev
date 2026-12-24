# armi_foglio.py uscita colonne[xritaglio] file...: mette insieme le immagini per guardarle. ritaglio opzionale x0,y0,x1,y1 (0..1) con r=
import sys; from PIL import Image, ImageDraw
a=[x for x in sys.argv[1:] if '=' not in x]; o=dict(x.split('=') for x in sys.argv[1:] if '=' in x)
im=[]
for f in a[2:]:
    i=Image.open(f'../cav/prove/{f}').convert('RGB')
    if 'r' in o: x0,y0,x1,y1=map(float,o['r'].split(',')); i=i.crop((int(x0*i.width),int(y0*i.height),int(x1*i.width),int(y1*i.height)))
    k=float(o.get('k',1)); i=i.resize((int(i.width*k),int(i.height*k)),Image.LANCZOS) if k!=1 else i
    d=ImageDraw.Draw(i); d.text((6,4),f,fill=(255,210,120)); im.append(i)
c=int(a[1]); w=max(i.width for i in im); h=max(i.height for i in im); n=-(-len(im)//c); F=Image.new('RGB',(w*c,h*n))
for k,i in enumerate(im): F.paste(i,((k%c)*w,(k//c)*h))
F.save(f'../cav/prove/{a[0]}'); print(F.size)
