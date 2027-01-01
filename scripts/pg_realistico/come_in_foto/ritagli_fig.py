# ritagli_fig.py intera.png cartella prefisso : ritagli ingranditi della figura intera per guardarla da vicino
import sys,os; from PIL import Image
a=Image.open(sys.argv[1]).convert('RGB'); d=sys.argv[2]; p=sys.argv[3]; os.makedirs(d,exist_ok=True); W,H=a.size
R=dict(viso=(560,90,890,430),capelli=(440,90,920,620),busto=(300,380,980,960),ascella_sx=(330,430,640,760),ascella_dx=(780,430,1010,860),mano_sx=(330,960,540,1270),mano_dx=(820,1010,1010,1330),orlo=(480,880,980,1160),jeans=(460,1040,960,1660),piedi=(440,1700,980,2060),fondo_sx=(0,700,480,2100),fondo_dx=(920,700,1400,2100),cielo=(0,0,1400,760))
for n,b in R.items():
    q=a.crop(b); k=min(1500/q.width,1500/q.height); q.resize((round(q.width*k),round(q.height*k)),3).save(f'{d}/{p}_{n}.png')
a.resize((700,1050),1).save(f'{d}/{p}_telefono.png'); a.save(f'{d}/{p}_intera.png'); print('ritagli',len(R)+2)
