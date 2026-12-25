import sys; from PIL import Image
# fogliofoto.py uscita colonne largo img...
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); I=[Image.open(f).convert('RGB') for f in sys.argv[4:]]; I=[i.resize((w,round(i.height*w/i.width)),3) for i in I]; H=max(i.height for i in I); r=-(-len(I)//c); F=Image.new('RGB',(c*(w+6),r*(H+6)))
for k,i in enumerate(I): F.paste(i,((k%c)*(w+6),(k//c)*(H+6)))
F.save(o)
