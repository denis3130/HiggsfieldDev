# Sviluppo da foto: velo dell'obiettivo in lineare -> AgX (Blender) -> saturazione, vignetta, aberrazione, grana.  sviluppa.py in.npy out.png [preset] [esp] [sat]
from base import *
from PIL import Image
def velo(a,quota=.06,taglio=12.):
    h=a.shape[0]; c=np.minimum(a,taglio); f=lambda s: G(c,(h*s,h*s,0)); return a*(1-quota)+(.55*f(.010)+.30*f(.04)+.15*f(.15))*quota
def dopo(im,sat=1.10,grana=.010,seme=1,vign=.10,ca=.35):
    h,w,_=im.shape; y=im@np.array([.2126,.7152,.0722]); o=y[...,None]+(im-y[...,None])*sat; yy,xx=np.mgrid[0:h,0:w].astype('f4'); cx,cy=(w-1)/2,(h-1)/2; r=np.hypot(xx-cx,yy-cy)/np.hypot(cx,cy)
    for c,k in ((0,1),(2,-1)) if ca else (): e=1+k*ca*(w/1080)/np.hypot(cx,cy); o[...,c]=map_coordinates(o[...,c],[(yy-cy)/e+cy,(xx-cx)/e+cx],order=1,mode='nearest')
    o=o*(1-vign*r**2.5)[...,None]; g=np.random.default_rng(seme).normal(0,1,(h,w)); g=G(g,.55*max(1,w/1400)); g/=g.std(); return np.clip(o+(g*grana*(.4+.6*np.sqrt(np.clip(1-abs(2*y-.9),0,1))))[...,None],0,1)
def sviluppa(b,out,wb=6200,esp=.10,sat=1.10,look='AgX - Medium High Contrast',quota=.06,grana=.010,tinta=10,velo_=(0,0,0),velo_giu=None,nitido=0.,raggio=1.1,fetta=(0.,1.),pelle_=0.):
    """b (h,w,3) lineare, riga 0 in alto"""
    S=bpy.context.scene; v=S.view_settings; v.view_transform='AgX'; v.look=look; v.use_white_balance=True; v.white_balance_temperature=float(wb); v.white_balance_tint=tinta; v.exposure=float(esp); h,w,_=b.shape
    a=np.ones((h,w,4),'f4'); a[...,:3]=velo(b,quota)[::-1]; im=bpy.data.images.new('m',w,h,alpha=True,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(a.ravel()); q=S.render.image_settings; q.media_type='IMAGE'; q.file_format='PNG'; q.color_mode='RGB'; q.color_depth='16'; t=out+'.tmp.png'; im.save_render(t,scene=S)
    j=bpy.data.images.load(t,check_existing=False); j.colorspace_settings.name='Non-Color'; z=np.empty(w*h*j.channels,'f4'); j.pixels.foreach_get(z); z=z.reshape(h,w,-1)[::-1,:,:3].astype(float); bpy.data.images.remove(j); bpy.data.images.remove(im); os.remove(t)
    if pelle_:                                                              # nelle foto la pelle in ombra tiene la stessa tinta di quella al sole; qui le ombre venivano arancioni
        l=z@np.array([.2126,.7152,.0722])*255; r=np.maximum(z[...,0],1e-3); gr=z[...,1]/r; pw=ss(.76,.67,gr)*ss(.93,.80,z[...,2]/r)*ss(12,34,l)*pelle_; X=[40,60,80,100,120,140,160,180,200,230]; kg=np.interp(l,X,[1.05,1.12,1.14,1.12,1.07,1.01,.975,.98,1.,1.]); kb=np.interp(l,X,[1.10,1.26,1.33,1.22,1.08,.97,.955,.97,1.,1.]); o=np.stack([z[...,0],z[...,1]*(1+(kg-1)*pw),z[...,2]*(1+(kb-1)*pw)],-1); z=o*(l/255/np.maximum(o@np.array([.2126,.7152,.0722]),1e-4))[...,None]
    g_=ss(.02,.26,np.linspace(fetta[0],fetta[1],h))[:,None,None]; vl=np.array(velo_)*(1-g_)+np.array(velo_ if velo_giu is None else velo_giu)*g_; z=z+vl*np.clip(1-z.mean(-1,keepdims=True),0,1)**3
    if nitido: l=z@np.array([.2126,.7152,.0722]); e=l-G(l,raggio*w/1290); z=z+nitido*np.clip(e,-.09,.12)[...,None]                         # nitidezza da telefono
    o=dopo(z,sat,grana); Image.fromarray((o*255+.5).astype('u1')).save(out); return o
if __name__=='__main__':
    from tramonto import PRESET
    scena(); a=sys.argv[1:]; p=PRESET[a[2] if len(a)>2 else 'campo_dorato']; sviluppa(np.load(a[0]),a[1],p['wb'],float(a[3]) if len(a)>3 else p['esp'],float(a[4]) if len(a)>4 else 1.10)
