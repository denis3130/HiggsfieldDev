# Cuoce il cielo di nuvole a cumulo: un panorama a 360 gradi. R luce da destra, G luce da sinistra, B luce dall'alto, A quanto copre.
# Uso: python nuvole.py uscita.webp [larghezza]
import sys, numpy as np
from numba import njit, prange
from PIL import Image
W = int(sys.argv[2]) if len(sys.argv) > 2 else 4096; H = W * 3 // 16; VX = 40.0 if W > 3000 else 26.0
@njit(fastmath=True, inline='always')
def h3(i, j, k):
    n = (i * 374761393 + j * 668265263 + k * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1103515245) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 16777216.0
@njit(fastmath=True)
def vn(x, y, z):
    i = int(np.floor(x)); j = int(np.floor(y)); k = int(np.floor(z)); u = x - i; v = y - j; w = z - k; u = u*u*(3-2*u); v = v*v*(3-2*v); w = w*w*(3-2*w)
    a = h3(i,j,k)*(1-u)+h3(i+1,j,k)*u; b = h3(i,j+1,k)*(1-u)+h3(i+1,j+1,k)*u; c = h3(i,j,k+1)*(1-u)+h3(i+1,j,k+1)*u; d = h3(i,j+1,k+1)*(1-u)+h3(i+1,j+1,k+1)*u
    return (a*(1-v)+b*v)*(1-w)+(c*(1-v)+d*v)*w
@njit(fastmath=True, parallel=True)
def riempi(n, mn, p, S, s):  # densita' del gruppo: palle fuse, base piatta, bordi mossi
    g = np.zeros((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        x = mn[0]+(i+0.5)*p
        for j in range(n[1]):
            y = mn[1]+(j+0.5)*p
            for k in range(n[2]):
                z = mn[2]+(k+0.5)*p; m = 0.0; f = 1.6/s
                wx = x+(vn(x*f, y*f, z*f)-0.5)*0.30*s+(vn(x*f*2.7+3, y*f*2.7, z*f*2.7)-0.5)*0.12*s; wy = y+(vn(x*f+31, y*f, z*f)-0.5)*0.26*s+(vn(x*f*2.7, y*f*2.7+9, z*f*2.7)-0.5)*0.12*s; wz = z+(vn(x*f, y*f+17, z*f)-0.5)*0.30*s
                for q in range(S.shape[0]):
                    dx = wx-S[q,0]; dy = wy-S[q,1]; dz = wz-S[q,2]; r = S[q,3]; d2 = dx*dx+dy*dy+dz*dz
                    if d2 < r*r*1.7: e = 1.0-d2/(r*r*1.7); m += e*e*e*1.9
                m -= 0.42; m += (vn(x*f*6, y*f*6, z*f*6)-0.5)*0.24+(vn(x*f*13, y*f*13, z*f*13)-0.5)*0.12
                b = min(1.0, max(0.0, (y+0.02*s+(vn(x*f*2, 5.0, z*f*2)-0.5)*0.10*s)/(0.10*s))); g[i,j,k] = min(1.0, max(0.0, m*3.2))*b
    return g
@njit(fastmath=True, inline='always')
def tri(g, x, y, z):
    a, b, c = g.shape
    if x < 0 or y < 0 or z < 0 or x >= a-1 or y >= b-1 or z >= c-1: return 0.0
    i = int(x); j = int(y); k = int(z); u = x-i; v = y-j; w = z-k
    return ((g[i,j,k]*(1-u)+g[i+1,j,k]*u)*(1-v)+(g[i,j+1,k]*(1-u)+g[i+1,j+1,k]*u)*v)*(1-w)+((g[i,j,k+1]*(1-u)+g[i+1,j,k+1]*u)*(1-v)+(g[i,j+1,k+1]*(1-u)+g[i+1,j+1,k+1]*u)*v)*w
@njit(fastmath=True, parallel=True)
def luce(g, L, ass):
    a, b, c = g.shape; o = np.zeros((a, b, c), np.float32)
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                s = 0.0; t = 1.2; q = 1.0
                for _ in range(16):
                    s += tri(g, i+L[0]*t, j+L[1]*t, k+L[2]*t)*q; q *= 1.18; t += q
                    if s > 60: break
                o[i,j,k] = 0.62*np.exp(-s*ass)+0.38*np.exp(-s*ass*0.18)
    return o
@njit(fastmath=True, parallel=True)
def marcia(o, W, H, c, si, co, mn, p, n, g, l0, l1, l2, ass, base):
    cx, cy, cz = c; rr = 0.5*p*np.sqrt(n[0]**2+n[1]**2+n[2]**2)*1.02; mx = cx+0.0; dd = np.sqrt(cx*cx+cy*cy+cz*cz)
    for px in prange(W):
        a = (px+0.5)/W*2*np.pi; sx = np.sin(a); zc = np.cos(a)
        for py in range(H):
            el = (1-(py+0.5)/H)**1.25*0.92; dy = np.sin(el); ch = np.cos(el); rx = sx*ch; rz = zc*ch
            qx = mn[0]+p*n[0]*0.5; qz = mn[2]+p*n[2]*0.5; hx = cx+qx*co+qz*si; hy = cy+mn[1]+p*n[1]*0.5; hz = cz-qx*si+qz*co; b = rx*hx+dy*hy+rz*hz; q = b*b-(hx*hx+hy*hy+hz*hz-rr*rr)
            if q <= 0 or b < 0: continue
            q = np.sqrt(q); t = max(0.0, b-q); t1 = b+q; T = 1.0; a0 = a1 = a2 = 0.0; t += p*h3(px, py, 1)*1.1
            while t < t1 and T > 0.01:
                wx = rx*t-cx; wy = dy*t-cy; wz = rz*t-cz; lx = wx*co-wz*si; lz = wx*si+wz*co; ix = (lx-mn[0])/p-0.5; iy = (wy-mn[1])/p-0.5; iz = (lz-mn[2])/p-0.5; d = tri(g, ix, iy, iz)
                if d > 0.003:
                    k = np.exp(-d*ass*1.5); w = T*(1-k); T *= k; pol = 0.70+0.30*(1-np.exp(-d*3)); a0 += w*tri(l0, ix, iy, iz)*pol; a1 += w*tri(l1, ix, iy, iz)*pol; a2 += w*tri(l2, ix, iy, iz)*pol; t += p*0.8
                else: t += p*1.3
            A = 1-T
            if A > 0.002:
                v = 1-o[py,px,3]; o[py,px,0] += v*a0; o[py,px,1] += v*a1; o[py,px,2] += v*a2; o[py,px,3] += v*A
R = np.random.default_rng(23); o = np.zeros((H, W, 4), np.float32); grup = []
for n, dist, alto, gr, tipo in [(8, 17, 0.35, 3.1, 0), (9, 14, 2.6, 1.5, 1), (10, 10, 3.4, 0.62, 2)]:
    off = R.random()*6.28
    for k in range(n):
        a = off+(k+R.uniform(-0.34, 0.34))/n*2*np.pi; D = dist*R.uniform(0.85, 1.2); grup.append((D, a, alto*R.uniform(0.7, 1.25), gr*R.uniform(0.65, 1.2), tipo))
grup.sort()
for D, a, base, s, tipo in grup:
    S = []; m = [6, 5, 4][tipo]
    for i in range(m):
        u = (i-(m-1)/2)*(0.60 if tipo == 0 else 0.62)+R.normal(0, 0.10)
        if tipo == 0:   # cumulo vero: mucchi che si stringono salendo, ognuno un po' spostato, mai una colonna dritta
            su = max(0.35, (1.75-abs(u)*1.05)*R.uniform(0.55, 1.05)); y = 0.26; r = R.uniform(0.50, 0.64)*(1-0.10*abs(i-(m-1)/2)); x = u
            while y < su and r > 0.16: S.append((x, y, R.normal(0, 0.14), r)); x += R.normal(-u*0.10, 0.13); y += r*R.uniform(0.62, 0.85); r *= R.uniform(0.76, 0.90)
        else:
            r = R.uniform(0.42, 0.62)*(1-0.13*abs(i-(m-1)/2)); y = r*0.55+R.uniform(0, 0.25)*max(0, 1-abs(u)); S.append((u, y, R.normal(0, 0.16), r)); S.append((u*1.04, 0.14, R.normal(0, 0.10), r*0.8))
    for liv, (q, kr) in enumerate([(9, 0.50), (6, 0.46)]):
        for c in list(S if liv == 0 else S[-len(S)*2//3:]):
            for _ in range(q):
                v = R.normal(size=3); v[1] = abs(v[1])*0.9+0.1; v /= np.linalg.norm(v); r = c[3]*kr*R.uniform(0.7, 1.2); S.append((c[0]+v[0]*c[3]*0.92, c[1]+v[1]*c[3]*0.92, c[2]+v[2]*c[3]*0.92, r))
    P = np.array(S)*s; mn = (P[:, :3]-P[:, 3:]*1.25).min(0); mx = (P[:, :3]+P[:, 3:]*1.25).max(0); mn[0] -= 0.24*s; mn[2] -= 0.24*s; mx += 0.24*s; mn[1] = -0.08*s; p = (mx-mn).max()/(VX*5.2 if tipo == 0 else VX*3.6 if tipo == 1 else VX*2.4); n = np.ceil((mx-mn)/p).astype(np.int64); g = riempi(n, mn, p, P, s); ass = 0.20*(p*30/s)*3.0
    # assi: x = lungo l'orizzonte (verso destra), z = lontano da chi guarda
    l0 = luce(g, np.array([0.88, 0.30, -0.34]), ass); l1 = luce(g, np.array([-0.88, 0.30, -0.34]), ass); l2 = luce(g, np.array([0.0, 0.97, -0.22]), ass)
    marcia(o, W, H, (np.sin(a)*D, base, np.cos(a)*D), np.sin(-a)*-1, np.cos(a), mn, p, n, g, l0, l1, l2, ass*1.7, base)
A = o[..., 3:4]; o[..., :3] = np.where(A > 0.003, o[..., :3]/np.maximum(A, 0.003), 0.5)
print('coperto', (o[..., 3] > 0.5).mean(), [np.percentile(o[..., i][o[..., 3] > 0.5], [1, 50, 99]).round(2) for i in range(3)])
for i in range(3): m = o[..., 3] > 0.5; lo, hi = np.percentile(o[..., i][m], [1, 99.3]); o[..., i] = np.where(o[..., 3] > 0.003, np.clip((o[..., i]-lo)/(hi-lo), 0, 1), 0.5)
im = (np.clip(o, 0, 1)*255+0.5).astype(np.uint8); Image.fromarray(im, 'RGBA').save(sys.argv[1], quality=80, alpha_quality=86, method=6, exact=True)
f = o[..., 3:4]; v = np.array([0.36, 0.60, 0.93])*(1-f)+f*(np.array([0.60, 0.68, 0.88])+np.array([0.42, 0.34, 0.16])*(o[..., 0:1]*0.55+o[..., 2:3]*0.55)); Image.fromarray((np.clip(v, 0, 1)*255).astype(np.uint8)).resize((min(W, 1600), min(W, 1600)*3//16), Image.LANCZOS).save(sys.argv[1].replace('.webp', '_vista.png'))
