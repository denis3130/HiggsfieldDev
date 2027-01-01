# Trova cx, cy, alt, rollio che mettono occhi, bocca e mento negli stessi punti della foto. inquadra.py viso.npz
import sys,json,math; from foto import *; from scipy.optimize import least_squares
def proietta(P,c):
    a=c['ang']; f=np.array(verso(a,(c['cx'],0,60.)))+[0,c['cy'],0]; ru=math.radians(c['su']); cam=f+verso(a,(0,math.sin(ru),math.cos(ru)))*c['dist']; w=norm(np.array([f-cam]))[0]; up=np.array([0,1.,0]); r=np.cross(w,up); r/=np.linalg.norm(r); u=np.cross(r,w); g=math.radians(c['rollio']); d=np.linalg.norm(f-cam)
    q=P-cam; z=q@w; x,y=(q@r)*d/z,(q@u)*d/z; X=x*math.cos(g)-y*math.sin(g)*c.get('sr',-1); Y=y*math.cos(g)+x*math.sin(g)*c.get('sr',-1); k=1995/c['alt']; return np.stack([645+X*k,997.5-Y*k],-1)
if __name__=='__main__':
    P=np.load(sys.argv[1] if len(sys.argv)>1 else FOTO['viso'])['P'].astype(float); L=P[LM]; occ=lambda i: L[list(i)].mean(0); pt=np.array([occ(range(36,42)),occ(range(42,48)),(L[48]+L[54])/2,L[8]]); print('punti',np.round(pt,1).tolist())
    c=dict(FOTO); print('adesso',np.round(proietta(pt,c)).astype(int).tolist())
    rif=np.array([[485,425],[722,445],[590,712],[575,840.]])
    def e(v): c.update(cx=v[0],cy=v[1],alt=v[2],rollio=v[3]); d=(proietta(pt,c)-rif)*np.array([[1,1],[1,1],[.6,1],[.3,1]]); return d.ravel()
    for sr in (-1,1):
        c.update(FOTO); c['sr']=sr; s=least_squares(e,[FOTO['cx'],FOTO['cy'],FOTO['alt'],FOTO['rollio']],x_scale=[5,5,20,2]); print('segno',sr,'cx,cy,alt,rollio',np.round(s.x,2).tolist(),'errore',round(float(np.sqrt((s.fun**2).mean())),1),'px ->',np.round(proietta(pt,c)).astype(int).tolist())
