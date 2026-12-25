import json, heapq, math
from PIL import Image, ImageDraw
D=json.load(open('mappa.json')); N=D['N']; H=D['H']; O=D['O']; V=D['V']
def costo(a,b,d):
    s=abs(H[b]-H[a])/d; return d*(1+max(0,s-0.5)*3)
def strada(s,t):
    s=(round(s[0])+190,round(s[1])+190); t=(round(t[0])+190,round(t[1])+190); q=[(0,s)]; g={s:0}; da={}
    while q:
        f,c=heapq.heappop(q)
        if c==t: break
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                if not dx and not dy: continue
                n=(c[0]+dx,c[1]+dy)
                if not(0<=n[0]<N and 0<=n[1]<N): continue
                a=c[1]*N+c[0]; b=n[1]*N+n[0]
                if O[b] and n!=t: continue
                d=math.hypot(dx,dy); k=g[c]+costo(a,b,d)
                if k<g.get(n,1e9): g[n]=k; da[n]=c; heapq.heappush(q,(k+math.hypot(n[0]-t[0],n[1]-t[1]),n))
    if t not in da: return None
    L=[t]
    while L[-1]!=s: L.append(da[L[-1]])
    return L[::-1]
im=Image.new('RGB',(N,N)); px=im.load()
for j in range(N):
    for i in range(N):
        h=H[j*N+i]; v=max(0,min(1,h/30)); px[i,j]=(30,60,140) if h<0.3 else (int(60+150*v),int(110+100*v),int(60+90*v))
        if O[j*N+i]: px[i,j]=(40,30,20)
im=im.resize((N*3,N*3),Image.NEAREST); d=ImageDraw.Draw(im); P=(4,40)
for k,v in V.items():
    t=(v['x'],v['z']); L=strada(P,t); r=math.hypot(P[0]-t[0],P[1]-t[1])
    if L:
        l=sum(math.hypot(a[0]-b[0],a[1]-b[1]) for a,b in zip(L,L[1:])); m=max(abs(H[a[1]*N+a[0]]-H[b[1]*N+b[0]]) for a,b in zip(L,L[1:])); print(k,'dritto',round(r),'strada',round(l),'gradino',round(m,1)); d.line([(a[0]*3,a[1]*3) for a in L],fill=(255,255,80),width=3)
    else: print(k,'NON CI SI ARRIVA')
    x,y=(t[0]+190)*3,(t[1]+190)*3; d.ellipse([x-8,y-8,x+8,y+8],outline=(255,40,40),width=4); g=v['giro']; d.line([x,y,x+math.sin(g)*30,y+math.cos(g)*30],fill=(255,40,40),width=4); d.text((x+12,y-6),k,fill=(255,255,255))
im.save('mappa.png')
