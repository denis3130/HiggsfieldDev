# Cuoce i ciuffi di foglie: otto caselle da 512. R tono, G profondita' (quanto la foglia e' in fuori), B bordo che lascia passare la luce, A dove c'e' foglia.
# Uso: python foglie.py uscita.webp     0 quercia 1 betulla 2 pino 3 acero 4 siepe 5 felce 6 canna 7 foglia larga
import sys, numpy as np
from numba import njit
from PIL import Image
C = 512; SS = 2; M = C*SS
@njit(fastmath=True)
def foglia(t, z, b, a, x0, y0, an, L, W, tono, q, tipo, piega):
    N = a.shape[0]; m = int(L*1.15+W+2); ca = np.cos(an); sa = np.sin(an)
    for dy in range(-m, m+1):
        for dx in range(-m, m+1):
            X = int(x0+dx); Y = int(y0+dy)
            if X < 2 or Y < 2 or X >= N-2 or Y >= N-2: continue
            u = (dx*ca+dy*sa)/L; v = (-dx*sa+dy*ca)/W
            if u < -0.02 or u > 1.0: continue
            v -= piega*u*u*L/W
            if tipo == 0: l = np.sin(np.pi*min(1.0, max(0.0, u))**0.80)**0.85*(1-0.25*u)*(1+0.10*np.sin(u*26))          # quercia: bordo mosso
            elif tipo == 1: l = np.sin(np.pi*min(1.0, max(0.0, u))**0.70)**0.75*(1+0.05*np.sin(u*60))                     # betulla
            elif tipo == 2: l = min(1.0, u*9)*(1-u)**0.35                                                                # ago
            elif tipo == 3: l = (0.42+0.58*abs(np.cos(u*7.4+0.35)))*np.sin(np.pi*min(1.0, max(0.0, u))**0.72)**0.65          # acero
            else: l = np.sin(np.pi*min(1.0, max(0.0, u))**0.78)**0.7
            if abs(v) > l or l < 0.03: continue
            k = abs(v)/l; h = q+0.10*(1-k*k)
            if a[Y, X] > 0 and z[Y, X] > h: continue
            ve = np.exp(-(v*W/(1.1*3))**2)*0.13*(1 if tipo != 2 else 0); la = 0.10 if v > 0 else -0.07; rig = 0.05*np.sin((u*9-k*2.6)*6.28)*(1 if tipo in (0, 1, 3, 4) else 0)
            t[Y, X] = tono+la+rig+ve+0.14*(u-0.4); z[Y, X] = h; b[Y, X] = k**2.5; a[Y, X] = 1.0
R = np.random.default_rng(3)
def casella(k):
    t = np.zeros((M, M)); z = np.zeros((M, M)); b = np.zeros((M, M)); a = np.zeros((M, M)); c = M/2
    if k in (0, 1, 3, 4, 7):
        n, L, W = {0: (230, 0.112, 0.036), 1: (280, 0.080, 0.032), 3: (210, 0.112, 0.046), 4: (210, 0.092, 0.031), 7: (17, 0.36, 0.115)}[k]; ra = [(R.uniform(0.02, 0.055) if q < 1 else 0.30*np.sqrt((q+0.3)/11), q*2.39996+R.normal(0, 0.25)) for q in range(11)]
        for i in range(n):  # da dentro in fuori: le ultime sono davanti
            f = (i+0.5)/n; r = (1-f)**0.62*0.36*M*(1 if k != 7 else 0.35); an = i*2.39996+R.normal(0, 0.2); 
            if k != 7: qr, qa = ra[10-int(f*10.99)] if i % 3 else ra[i % 11]; rr = 0.145*M*np.sqrt(R.random()); x, y = c+np.cos(qa)*qr*M+np.cos(an)*rr, c+np.sin(qa)*qr*M*0.95+np.sin(an)*rr
            else: x, y = c+np.cos(an)*r, c+np.sin(an)*r*0.94
            ver = an+R.normal(0, 0.55) if f < 0.72 else R.uniform(0, 6.28); l = M*L*R.uniform(0.8, 1.15); foglia(t, z, b, a, x-np.cos(ver)*l*0.4, y-np.sin(ver)*l*0.4, ver, l, M*W*R.uniform(0.85, 1.15), 0.24+0.40*f+R.normal(0, 0.085), f, {0: 0, 1: 1, 3: 3, 4: 1, 7: 4}[k], R.normal(0, 0.10))
    elif k == 2:   # rami di pino: aghi lungo tre rametti
        for i, (an, lu) in enumerate([(-0.95, 0.40), (0.95, 0.40), (-0.45, 0.46), (0.45, 0.46), (0.0, 0.50)]):
            d = np.array([np.sin(an), np.cos(an)*0.9]); 
            for j in range(84): f = j/84; p = np.array([c, M*0.06])+d*M*lu*2*f*0.90; s = 1 if j % 2 else -1; foglia(t, z, b, a, p[0], p[1], np.arctan2(d[1], d[0])+s*R.uniform(0.45, 0.80)*(1-f*0.5), M*R.uniform(0.105, 0.145)*(1-f*0.45), M*0.0068, 0.22+0.34*f+R.normal(0, 0.07)+i*0.035, i*0.15+f*0.1, 2, s*0.10)
    elif k == 5:   # felce
        d0 = np.array([0.0, 1.0])
        for j in range(27):
            f = j/27; p = np.array([c+np.sin(f*1.5)*M*0.05, M*0.03+f*M*0.93]); w = np.sin(np.pi*min(1, f*0.88+0.12))**0.8*0.31
            for s in (-1, 1): foglia(t, z, b, a, p[0], p[1], np.pi/2-s*(1.18-0.45*f), M*w*R.uniform(0.95, 1.05)+3, M*0.0235*(1.15-0.6*f), 0.34+0.30*f+R.normal(0, 0.04)+(0.05 if s > 0 else 0), 0.3+f*0.3, 3 if False else 4, -s*0.12)
        foglia(t, z, b, a, c, M*0.01, np.pi/2-0.05, M*0.95, M*0.008, 0.62, 0.95, 2, 0.0)
    elif k == 6:   # canne
        for i in range(13): x = c+R.normal(0, 0.12)*M; foglia(t, z, b, a, x, M*0.01, np.pi/2+R.normal(0, 0.16), M*R.uniform(0.62, 0.97), M*R.uniform(0.012, 0.022), 0.28+R.random()*0.4, R.random()*0.6, 2, R.normal(0, 0.10))
        for i in range(3): x = c+(i-1)*M*0.15+R.normal(0, 0.02)*M; an = np.pi/2+(1-i)*0.05; l = M*R.uniform(0.66, 0.86); foglia(t, z, b, a, x, M*0.01, an, l, M*0.006, 0.45, 0.8, 2, 0.0); foglia(t, z, b, a, x+np.cos(an)*l*0.82, M*0.01+l*0.80, an, M*0.16, M*0.021, 0.02, 0.95, 4, 0.0)
    return np.stack([np.clip(t, 0, 1), z, b, a], -1)
def riduci(q):
    q = q.reshape(C, SS, C, SS, 4); a = q[..., 3:4]; s = (q[..., :3]*a).sum((1, 3)); n = a.sum((1, 3)); o = np.zeros((C, C, 4)); o[..., 3] = n[..., 0]/(SS*SS); o[..., :3] = np.where(n > 0, s/np.maximum(n, 1), 0)
    m = o[..., 3] > 0.02   # il colore si allarga oltre il bordo, cosi' da lontano non si sporca
    for _ in range(24):
        w = m.astype(float); acc = np.zeros((C, C, 3)); cnt = np.zeros((C, C))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): acc += np.roll(o[..., :3]*w[..., None], (dy, dx), (0, 1)); cnt += np.roll(w, (dy, dx), (0, 1))
        n2 = (~m) & (cnt > 0); o[n2, :3] = acc[n2]/cnt[n2][:, None]; m = m | n2
    o[~m, :3] = o[m][:, :3].mean(0); return o
im = np.zeros((C*2, C*4, 4))
for k in range(8): im[(k//4)*C:(k//4+1)*C, (k % 4)*C:(k % 4+1)*C] = riduci(casella(k))
for k in range(8):
    q = im[(k//4)*C:(k//4+1)*C, (k % 4)*C:(k % 4+1)*C]; m = q[..., 3] > 0.5
    for i in (0,): lo, hi = np.percentile(q[..., i][m], [1, 99]); q[..., i] = np.clip((q[..., i]-lo)/(hi-lo), 0, 1)
I = Image.fromarray((np.clip(im, 0, 1)*255+0.5).astype(np.uint8), 'RGBA'); I.save(sys.argv[1], quality=86, alpha_quality=95, method=6, exact=True); v = im[..., 0:1]*np.array([0.55, 0.75, 0.25])+np.array([0.1, 0.25, 0.08]); v = v*im[..., 3:]+(1-im[..., 3:])*np.array([0.75, 0.85, 0.95]); Image.fromarray((np.clip(v, 0, 1)*255).astype(np.uint8)).save(sys.argv[1].replace('.webp', '_vista.png'))
