# foglio.py OUT.png H img... : foglio di prove affiancate, tutte alte H
import sys; from PIL import Image, ImageDraw
o,H,*F=sys.argv[1:]; H=int(H); I=[Image.open(f).convert('RGB') for f in F]; I=[i.resize((round(i.width*H/i.height),H),Image.LANCZOS) for i in I]
W=sum(i.width+8 for i in I)-8; G=Image.new('RGB',(W,H),'white'); x=0
for i,f in zip(I,F): G.paste(i,(x,0)); ImageDraw.Draw(G).text((x+6,6),f.split('/')[-1],fill='white',stroke_width=2,stroke_fill='black'); x+=i.width+8
G.save(o)
