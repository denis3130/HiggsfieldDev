# prepara la cartella per i giudici: clip + fogli numerati. uso: schede.py FOTOGRAMMI.npy CLIP.mp4 CARTELLA CONFIG.json
# CONFIG: {"viso":[[fot,x,y],...] centro del viso in frazioni, "lato_viso":0.3, "mani":[x0,y0,x1,y1], "capelli":[...], "sfondo":[...], "consecutivi":[[da,a,x0,y0,x1,y1],...]}
import sys,json,os,shutil,numpy as np; from PIL import Image,ImageDraw
x=np.load(sys.argv[1],mmap_mode='r'); N,h,w=x.shape[:3]; D=sys.argv[3]; os.makedirs(D,exist_ok=True); shutil.copy(sys.argv[2],D+'/clip.mp4'); c=json.load(open(sys.argv[4])); nomi=[]
def foglio(nome,idx,box,lato,col):
    b=[box(i) for i in idx]; a=(b[0][3]-b[0][1])/(b[0][2]-b[0][0]); W,H=lato,round(lato*a); r=-(-len(idx)//col); f=Image.new('RGB',(col*W,r*H)); d=ImageDraw.Draw(f)
    for j,(i,q) in enumerate(zip(idx,b)):
        q=[round(v) for v in q]; im=Image.fromarray(np.asarray(x[i])).crop(q).resize((W,H),Image.LANCZOS); f.paste(im,((j%col)*W,(j//col)*H)); d.text(((j%col)*W+5,(j//col)*H+4),str(i),fill=(255,50,50),font_size=max(14,lato//16))
    f.save(f'{D}/{nome}',quality=92); nomi.append(nome); print(nome,f.size)
L=lambda n,a=0,b=None: np.unique(np.linspace(a,N-1 if b is None else b,n).round().astype(int)).tolist()
foglio('0_come_scorre.jpg',L(16),lambda i:(0,0,w,h),300,8)
k=np.array(c['viso'],float); cx=lambda i:np.interp(i,k[:,0],k[:,1])*w; cy=lambda i:np.interp(i,k[:,0],k[:,2])*h; s=c['lato_viso']*w/2
foglio('1_viso_nel_tempo.jpg',L(24),lambda i:(cx(i)-s,cy(i)-s*1.15,cx(i)+s,cy(i)+s*1.15),330,8)
s2=s*.55; foglio('2_occhi_e_bocca.jpg',L(12),lambda i:(cx(i)-s2,cy(i)-s2,cx(i)+s2,cy(i)+s2),480,4)
for n,q in c.get('zone',{}).items(): foglio(n+'.jpg',L(8),lambda i,q=q:(q[0]*w,q[1]*h,q[2]*w,q[3]*h),480,4)
for j,q in enumerate(c.get('consecutivi',[])): foglio(f'7_fotogrammi_di_fila_{j+1}.jpg',list(range(q[0],q[1]+1)),lambda i,q=q:(q[2]*w,q[3]*h,q[4]*w,q[5]*h),400,6)
print(', '.join(nomi))
