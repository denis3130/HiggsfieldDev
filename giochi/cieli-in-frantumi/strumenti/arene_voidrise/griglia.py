import sys
from PIL import Image, ImageDraw
A='/home/user/HiggsfieldDev/giochi/cieli-in-frantumi/assets/arene_voidrise/'
def crop(nome, box, sc, out, step=25, extra=None):
    im=Image.open(A+nome).convert('RGB') if isinstance(nome,str) else nome
    x0,y0,x1,y1=box
    c=im.crop(box).resize((int((x1-x0)*sc),int((y1-y0)*sc)),Image.LANCZOS)
    d=ImageDraw.Draw(c)
    for y in range(((y0+step-1)//step)*step,y1,step):
        col=(255,0,0) if y%100==0 else (255,120,120)
        d.line([(0,(y-y0)*sc),(c.size[0],(y-y0)*sc)],fill=col,width=1); d.text((2,(y-y0)*sc+1),str(y),fill=(255,255,0))
    for x in range(((x0+step-1)//step)*step,x1,step):
        col=(255,0,0) if x%100==0 else (255,120,120)
        d.line([((x-x0)*sc,0),((x-x0)*sc,c.size[1])],fill=col,width=1); d.text(((x-x0)*sc+2,1),str(x),fill=(255,255,0))
    if extra:
        for pts,colr in extra:
            d.line([((px-x0)*sc,(py-y0)*sc) for px,py in pts],fill=colr,width=2)
    c.save(out)
if __name__=='__main__':
    crop(sys.argv[1], tuple(map(int,sys.argv[2:6])), float(sys.argv[6]), sys.argv[7])
