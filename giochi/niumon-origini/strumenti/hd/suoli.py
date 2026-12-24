# Cuoce i terreni: sei quadretti che si ripetono senza giunte. Una sola immagine in grigio: colonne = tono, altezza; righe = prato, terra, roccia, sabbia, sottobosco, lastre.
# Uso: python suoli.py uscita.webp
import sys, numpy as np
from numba import njit
from PIL import Image
N = 512; R = np.random.default_rng(5)
def rum(p, s):  # rumore a griglia che si ripete ogni quadretto
    g = np.random.default_rng(s).random((p, p)); u = np.arange(N)/N*p; i = u.astype(int); f = u-i; f = f*f*f*(f*(f*6-15)+10); j = (i+1) % p; a = g[np.ix_(i, i)]*(1-f)+g[np.ix_(i, j)]*f; b = g[np.ix_(j, i)]*(1-f)+g[np.ix_(j, j)]*f; return a*(1-f)[:, None]+b*f[:, None]
def fbm(p, s, n=5, g=0.5):
    o = 0; a = 1; t = 0
    for k in range(n): o = o+a*rum(min(N//2, p*2**k), s+k); t += a; a *= g
    return o/t
def norma(a, lo=1, hi=99): x, y = np.percentile(a, [lo, hi]); return np.clip((a-x)/(y-x), 0, 1)
@njit
def celle(N, p, P):  # distanza dal primo e dal secondo centro, e quale
    a = np.zeros((N, N), np.float32); b = np.zeros((N, N), np.float32); q = np.zeros((N, N), np.int64); vx = np.zeros((N, N), np.float32); vy = np.zeros((N, N), np.float32)
    for y in range(N):
        for x in range(N):
            u = x/N*p; v = y/N*p; i = int(u); j = int(v); d1 = d2 = 99.0; k = 0
            for dj in range(-2, 3):
                for di in range(-2, 3):
                    I = (i+di) % p; J = (j+dj) % p; X = i+di+P[J, I, 0]-u; Y = j+dj+P[J, I, 1]-v; d = X*X+Y*Y
                    if d < d1: d2 = d1; d1 = d; k = J*p+I; vx[y, x] = -X; vy[y, x] = -Y
                    elif d < d2: d2 = d
            a[y, x] = np.sqrt(d1); b[y, x] = np.sqrt(d2); q[y, x] = k
    return a, b, q, vx, vy
def cel(p, s, stringi=0.8): r = np.random.default_rng(s); P = 0.5+(r.random((p, p, 2))-0.5)*stringi; return celle(N, p, P)
@njit
def tratti(N, T, tono, alt, mas):  # fili e foglie: x y angolo lungo largo tono quota piega tipo
    for n in range(T.shape[0]):
        x0, y0, a, L, w, t, z, pi, ti = T[n]; m = int(L*1.2+w+3)
        for dy in range(-m, m+1):
            for dx in range(-m, m+1):
                u = dx*np.cos(a)+dy*np.sin(a); v = -dx*np.sin(a)+dy*np.cos(a); k = u/L
                if k < 0 or k > 1: continue
                v -= pi*L*k*k
                if ti < 0.5: l = w*(1-k)**0.7*min(1.0, k*6+0.35)
                else: l = w*(np.sin(np.pi*min(1.0, k**0.75))**0.8)
                if abs(v) > l: continue
                q = v/max(l, 0.01); X = int(x0+dx) % N; Y = int(y0+dy) % N; h = z+0.22*(1-q*q)+(0.18*k if ti < 0.5 else 0.05*np.sin(k*3.1))
                if h > alt[Y, X]: alt[Y, X] = h; tono[Y, X] = t+0.26*k*(1 if ti < 0.5 else 0)-0.16*(abs(q) if ti < 0.5 else 0)+(0.0 if ti < 0.5 else (-0.22 if abs(v) < 0.75 else 0.10*q)); mas[Y, X] = ti
def lisc(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
righe = []
# prato: fili corti in ogni verso
t = np.full((N, N), 0.12); h = np.zeros((N, N)); m = np.zeros((N, N)); base = fbm(4, 1); n = 15000; x, y = R.random(n)*N, R.random(n)*N; an = -np.pi/2+R.normal(0, 0.85, n); zq = np.sort(R.random(n))*0.7; T = np.stack([x, y, an, R.uniform(13, 30, n), R.uniform(1.1, 2.4, n), 0.10+zq*0.62+(base[y.astype(int), x.astype(int)]-0.5)*0.5+R.normal(0, 0.06, n), zq, R.normal(0, 0.28, n), np.zeros(n)], 1); tratti(N, T, t, h, m); righe.append((norma(t), norma(h), fbm(8, 40)))
# terra battuta: morbida, con sassolini tondi
f = fbm(4, 60, 6); g = fbm(16, 70, 4); a, b, q, vx, vy = cel(22, 3, 0.9); rz = np.random.default_rng(81); an = rz.random(22*22)[q]*6.28; sq = rz.uniform(0.62, 1.0, 22*22)[q]; a = np.hypot((vx*np.cos(an)+vy*np.sin(an)), (-vx*np.sin(an)+vy*np.cos(an))/sq)*(0.86+0.28*rum(64, 82)); rq = np.random.default_rng(8).random(22*22); ra = np.where(rq[q] > 0.84, 0.16+rq[q]*0.22, 0)*(0.9+0.4*g); s = np.clip(1-(a/np.maximum(ra, 0.01))**2, 0, 1)**0.55*(ra > 0); a2, b2, q2, *_ = cel(48, 4, 0.9); r2 = np.random.default_rng(9).random(48*48); ra2 = np.where(r2[q2] > 0.84, 0.16+r2[q2]*0.16, 0); s2 = np.clip(1-(a2/np.maximum(ra2, 0.01))**2, 0, 1)**0.6*(ra2 > 0); hh = f*0.42+g*0.16+s*0.62+s2*0.26*(s < 0.05); to = np.random.default_rng(83).uniform(-0.14, 0.30, 22*22)[q]; tt = 0.30+f*0.36+g*0.24+(fbm(48, 75, 3)-0.5)*0.26+s*to+s2*0.10-lisc(0.0, 0.10, (ra > 0)*(a-ra)+1e-3)*0; tt -= 0.22*np.exp(-np.clip(a-ra, 0, 9)*22)*(ra > 0)*(s < 0.02); righe.append((norma(tt), norma(hh), np.clip(s*1.6+s2, 0, 1)))
# roccia: scaglie alte e strette tagliate a scalpello, a tre scale; niente fughe da pavimento, solo qualche crepa che nasce e muore
@njit
def celle2(N, px, py, P, W, V):
    a = np.zeros((N, N), np.float32); b = np.zeros((N, N), np.float32); q = np.zeros((N, N), np.int64); vx = np.zeros((N, N), np.float32); vy = np.zeros((N, N), np.float32)
    for y in range(N):
        for x in range(N):
            u = x/N*px+W[y, x]; v = y/N*py+V[y, x]; i = int(np.floor(u)); j = int(np.floor(v)); d1 = d2 = 99.0; k = 0
            for dj in range(-2, 3):
                for di in range(-2, 3):
                    I = (i+di) % px; J = (j+dj) % py; X = i+di+P[J, I, 0]-u; Y = j+dj+P[J, I, 1]-v; d = max(abs(X), abs(Y))*0.55+np.sqrt(X*X+Y*Y)*0.45
                    if d < d1: d2 = d1; d1 = d; k = J*px+I; vx[y, x] = -X; vy[y, x] = -Y
                    elif d < d2: d2 = d
            a[y, x] = d1; b[y, x] = d2; q[y, x] = k
    return a, b, q, vx, vy
def scaglie(px, py, s, w): r = np.random.default_rng(s); P = 0.5+(r.random((py, px, 2))-0.5)*0.92; a, b, q, vx, vy = celle2(N, px, py, P, (fbm(5, s+500, 4)-0.5)*w, (fbm(5, s+600, 4)-0.5)*w); n = px*py; gx = r.normal(0, 0.62, n); gy = r.uniform(-0.25, 0.85, n); return r.random(n)[q]*0.55+vx*gx[q]+vy*gy[q], b-a, r.random(n)[q]
A, e1, t1 = scaglie(5, 3, 211, 0.42); B, e2, t2 = scaglie(12, 7, 212, 0.55); C, e3, t3 = scaglie(27, 17, 213, 0.7); gra = fbm(32, 95, 4); hh = A*1.0+B*0.42+C*0.17+gra*0.08+(fbm(4, 90, 3)-0.5)*0.5; viva = lisc(0.50, 0.66, fbm(4, 98, 4)); cr = (1-lisc(0.0, 0.035, e1))*viva; hh = norma(hh)-cr*0.16; gy = np.roll(hh, -1, 0)-np.roll(hh, 1, 0); gx = np.roll(hh, -1, 1)-np.roll(hh, 1, 1); gs = lambda k: (np.roll(hh, -k, 0)-np.roll(hh, k, 0))/k; sotto = np.clip(sum(np.roll(hh, k, 0)-hh for k in (4, 8, 14, 20))/4, 0, 1); tt = 0.50+(t1-0.5)*0.24+(t2-0.5)*0.18+(t3-0.5)*0.10+(fbm(5, 97, 5)-0.5)*0.36+(gra-0.5)*0.22+np.clip(gs(3)*2.2, -0.16, 0.20)-np.clip(sotto*0.75, 0, 0.30)-cr*0.26; righe.append((norma(tt, 0.5, 99.5), norma(hh), np.clip(1-sotto*2.2-cr*0.6, 0, 1)))
# sabbia: onde del vento e granelli
Y, X = np.mgrid[0:N, 0:N]/N; w1 = fbm(3, 120, 4); on = np.sin((Y*13+w1*2.6+np.sin(X*2*np.pi)*0.4)*2*np.pi)*0.5+0.5; on = on**0.7; gr = R.random((N, N)); gr = (gr+np.roll(gr, 1, 0)+np.roll(gr, 1, 1))/3; hh = on*0.62+w1*0.3+gr*0.12; tt = 0.42+on*0.26+(w1-0.5)*0.4+(gr-0.5)*0.55; a, b, q, vx, vy = cel(14, 21, 0.9); rq = np.random.default_rng(22).random(14*14); co = (rq[q] > 0.90)*np.clip(1-(a/0.24)**2, 0, 1)**0.6; righe.append((norma(tt+co*0.5), norma(hh+co*0.6), np.clip(co*2, 0, 1)))
# sottobosco: foglie cadute e rametti
t = 0.10+0.18*fbm(8, 140, 5); h = np.zeros((N, N)); m = np.zeros((N, N)); n = 1500; zq = np.sort(R.random(n)); T = np.stack([R.random(n)*N, R.random(n)*N, R.random(n)*6.28, R.uniform(20, 44, n), R.uniform(6, 13, n), 0.18+R.random(n)*0.62*(0.5+0.5*zq), zq, R.normal(0, 0.18, n), np.ones(n)], 1); tratti(N, T, t, h, m); n = 260; T = np.stack([R.random(n)*N, R.random(n)*N, R.random(n)*6.28, R.uniform(24, 60, n), R.uniform(0.8, 1.9, n), 0.16+R.random(n)*0.2, 0.9+R.random(n)*0.2, R.normal(0, 0.2, n), np.zeros(n)], 1); tratti(N, T, t, h, m); mu = lisc(0.50, 0.62, fbm(5, 150, 5)); righe.append((norma(t+(fbm(30, 160, 3)-0.5)*0.12), norma(h), mu))
# lastre antiche: pietre squadrate a mano, giunti con muschio, archi incisi
a, b, q, vx, vy = cel(5, 31, 0.62); ww = (fbm(10, 170, 4)-0.5)*0.10; e = b-a+ww; gi = 1-lisc(0.05, 0.12, e); rq = np.random.default_rng(33).random(25); f = fbm(8, 172, 5); r = np.hypot(vx, vy); inc = np.exp(-((np.sin((r*3.1+np.arctan2(vy, vx)/6.283)*2*np.pi)-0.96)/0.05)**2)*(rq[q] > 0.66)*(r < 0.42); hh = lisc(0.03, 0.16, e)*0.75+f*0.18+rq[q]*0.10-inc*0.14; cr = 1-lisc(0.0, 0.035, cel(9, 36, 0.95)[1]+(f-0.5)*0.08); cr *= (rq[q] > 0.4); tt = 0.42+rq[q]*0.26+(f-0.5)*0.75-gi*0.40-inc*0.26-cr*0.30+lisc(0.12, 0.17, e)*(1-lisc(0.17, 0.26, e))*0.12; righe.append((norma(tt), norma(hh-cr*0.12), np.clip(gi+lisc(0.60, 0.74, fbm(6, 176, 5))*0.8, 0, 1)))
im = np.concatenate([np.concatenate(r[:2], 1) for r in righe], 0); I = Image.fromarray((np.clip(im, 0, 1)*255+0.5).astype(np.uint8), 'L'); I.convert('RGB').save(sys.argv[1], quality=84, method=6); I.resize((512, 1536), Image.LANCZOS).save(sys.argv[1].replace('.webp', '_vista.png'))
