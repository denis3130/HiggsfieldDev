# Le maschere: un viso vero (quello modellato per il protagonista) reso simmetrico, liscio come porcellana, chiuso in un ovale, poi cambiato d'espressione.
# Esce: altezze (npy), i fogli col rilievo e le crepe d'oro, le maglie leggere per le copie.
import sys; from utili import *; import cv2; from PIL import Image
W, H = 640, 960; X0, X1, Y0, Y1 = -.090, .090, 1.462, 1.732; PX = .18 / W   # riquadro della maschera in metri veri (0.18 x 0.27)
XX, YY = np.meshgrid(np.linspace(X0, X1, W), np.linspace(Y1, Y0, H)); OCX, OCY = .0335, 1.5900
def viso():
    a = np.load(S + '/viso_z.npy'); h, w = a.shape; ex = 0.0032
    def legge(s): u, v = (s * XX + ex + .10) / .20 * (w - 1), (1.66 - YY) / .26 * (h - 1); ok = np.isfinite(a).astype(float); z = map_coordinates(np.nan_to_num(a, nan=0), [v, u], order=1, mode='constant'); return z, map_coordinates(ok, [v, u], order=1, mode='constant') > .999
    z1, k1 = legge(1); z2, k2 = legge(-1); return np.where(k1 & k2, (z1 + z2) / 2, np.where(k1, z1, z2)), k1 | k2
def riempi(z, f, giri=240):
    g = None
    for q in (32, 16, 8, 4, 2, 1):
        ww, hh = W // q, H // q; kk = cv2.resize(f.astype(np.float64), (ww, hh), interpolation=cv2.INTER_AREA); zz = cv2.resize(np.where(f, z, 0), (ww, hh), interpolation=cv2.INTER_AREA); b = kk > (.6 if q > 1 else .5); zz = np.where(b, zz / np.maximum(kk, 1e-6), 0); g = np.zeros((hh, ww)) if g is None else cv2.resize(g, (ww, hh), interpolation=cv2.INTER_LINEAR)
        for i in range(giri): c = cv2.blur(g, (3, 3)); c = 2 * c - cv2.blur(c, (3, 3)); g = np.where(b, zz, c)
    return g
def guscio(): return .0 - .066 * (1 - np.sqrt(np.clip(1 - (XX / .0835) ** 2 * .97 - ((YY - 1.603) / .150) ** 2 * .80, .015, 1)))
def liscio():
    z, k = viso(); B = guscio(); m = k & (np.abs(XX) < .012) & (np.abs(YY - 1.555) < .01); 
    B = B + np.median(z[k & (np.abs(np.abs(XX) - .045) < .004) & (np.abs(YY - 1.555) < .008)] - B[k & (np.abs(np.abs(XX) - .045) < .004) & (np.abs(YY - 1.555) < .008)]) - .002
    oc = (((np.abs(XX) - .0335) / .0255) ** 2 + ((YY - 1.5905) / .0125) ** 2) < 1; buono = k & ~oc & (YY < 1.5975 - .9 * np.maximum(np.abs(XX) - .052, 0)) & (np.abs(XX) < .0585) & (YY > 1.4900 + 9.0 * XX ** 2 + .004)
    buono = cv2.erode(buono.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    zero = (YY > 1.662) | (((XX / .0800) ** 2 + ((YY - 1.6) / .130) ** 2) > 1); d = np.where(buono, z - B, 0.); D = riempi(d, buono | zero); D = np.where(buono, d, D); D1 = gaussian_filter(D, 2.0); D2 = gaussian_filter(D, 9.); q = ss(1.606, 1.618, YY); D = D1 * (1 - q) + D2 * q + .0030 * np.exp(-((YY - 1.6065 + 1.6 * np.maximum(AX - .022, 0) ** 1.3 * .8) / .0052) ** 2) * ss(.004, .016, AX) * ss(.060, .040, AX); return B, D
def ovale(p=0):   # >0 dentro; distanza in metri circa
    y = (YY - 1.600) / np.where(YY > 1.6, .118, .121); w = .0755 * (1 - .30 * ss(.05, -1.0, y) - .02 * ss(0., 1., y)); r = np.sqrt((XX / w) ** 2 + y ** 2 * 1.0); return (1 - r) * .075
def campo(D, dx, dy): return map_coordinates(D, [np.clip((Y1 - (YY + dy)) / PX * (H - 1) / (.27 / PX), 0, H - 1), np.clip(((XX + dx) - X0) / PX * (W - 1) / (.18 / PX), 0, W - 1)], order=1)
AX = np.abs(XX)
g2 = lambda x, y, sx, sy: np.exp(-(x / sx) ** 2 - (y / sy) ** 2)
def espressione(D, bocca=0., piega=0., soprac=0., aperta=0., mento=0.):
    # bocca: angoli in su (+) o in giu'; soprac: centro in su (pianto) o in giu' (rabbia); aperta: metri di bocca spalancata
    dy = -bocca * g2(AX - .026, YY - 1.527, .016, .016) + bocca * .35 * g2(XX, YY - 1.527, .010, .012) - soprac * g2(AX - .012, YY - 1.606, .016, .016) + soprac * .7 * g2(AX - .045, YY - 1.604, .018, .016)
    if aperta: t = YY - 1.5285; dy = dy + np.where(t < 0, np.minimum(aperta, -t) * g2(XX * .8, 0, .05, 1) * (1 - ss(-.052, -.075, t)), np.where(t < .02, -np.minimum(.18 * aperta, t) * g2(XX, 0, .03, 1), 0))
    return campo(D, 0, dy)
def occhio(z, tipo, incl=0., alto=1.):   # palpebre chiuse o fori a mandorla; torna altezza e maschera del buio
    x, y = AX - OCX, YY - OCY; y = y - incl * x; bulbo = np.sqrt(np.clip(1 - (x / .0235) ** 2 - (y / .0165) ** 2, 0, 1)); z = z + .0058 * bulbo ** 1.1; buio = np.zeros_like(z)
    if tipo == 'chiusi': c = -.0045 + .0042 * (x / .019) ** 2; l = np.abs(y - c); m = ss(.0225, .0185, np.abs(x)); z = z - .0014 * np.exp(-(l / .0011) ** 2) * m + .0006 * np.exp(-((y - c - .0022) / .0014) ** 2) * m - .0009 * np.exp(-((y - .0105 + .010 * (x / .024) ** 2 * 1.0) / .0012) ** 2) * m
    else:
        if tipo == 'vuoti': su, gi = .0092 * alto, -.0068 * alto; f = np.minimum(su * (1 - (x / .0205) ** 2) + .0016 * x / .02 - y, y - gi * (1 - (np.abs(x) / .0205) ** 2.4))
        elif tipo == 'riso': c = .0052 - .0105 * (x / .0205) ** 2; f = np.minimum(c + .0030 - y, y - c + .0032) * .95; f = np.minimum(f, (.0215 - np.abs(x)) * .8)
        else: f = (1 - np.sqrt((x / .0165) ** 2 + ((y) / (.0135 * alto)) ** 2)) * .0135
        orlo = np.exp(-(f / .0016) ** 2); z = z + .0011 * orlo * (f < .0004) - .016 * ss(-.0002, .0016, f); buio = ss(.0001, .0010, f)
    return z, buio
def crepe(seme, n=26, colpo=(.02, 1.60), quante=.62, largo=.0011):   # fratture vere: celle spezzate attorno al punto del colpo, non tutte arrivano in fondo
    r = np.random.default_rng(seme); a = r.uniform(0, 6.283, n); d = .010 + .15 * r.random(n) ** 1.25; q = np.c_[colpo[0] + np.cos(a) * d * .8, colpo[1] + np.sin(a) * d * 1.1]; o1, o2 = Onde(seme + 1, 30, (.012, .06), 2), Onde(seme + 2, 30, (.012, .06), 2); p = np.dstack([XX, YY]); fine = nuvola(512, seme + 3, 1.2)[:, :]; f2 = cv2.resize(fine, (W, W))[:, :]; f2 = np.vstack([f2, f2])[:H, :W]
    p = p + np.dstack([o1(p) * .0019 + f2 * .00022, o2(p) * .0019 - f2 * .00022]); t = cKDTree(q); dd, ii = t.query(p.reshape(-1, 2), 2); A = q[ii[:, 0]]; B = q[ii[:, 1]]; e = ((p.reshape(-1, 2) - (A + B) / 2) * (A - B)).sum(1) / np.linalg.norm(A - B, axis=1); lo, hi = ii.min(1), ii.max(1); vis = np.random.default_rng(seme + 5).random((n, n))[lo, hi] < quante; lar = largo * (.55 + .9 * np.random.default_rng(seme + 6).random((n, n))[lo, hi]); lar = lar * (1.25 - 3.2 * np.hypot(p[..., 0].ravel() - colpo[0], p[..., 1].ravel() - colpo[1])).clip(.3, 1.2); m = np.where(vis, ss(1.0, .55, e / lar), 0); return m.reshape(H, W), ii[:, 0].reshape(H, W)
def luce(z, L=(.45, .5, .74)): gy, gx = np.gradient(z, PX); n = np.dstack([-gx, gy, np.ones_like(z)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return np.clip(n @ np.array(L), 0, 1)
TIPI = ['serena', 'vuota', 'riso', 'pianto', 'urlo', 'regina']
def fai(nome, B, D):
    or_ = None
    if nome == 'serena': E = espressione(D, .0012); z, b = occhio(B + E, 'chiusi'); cr, c = crepe(11, colpo=(.034, 1.625))
    if nome == 'vuota': z, b = occhio(B + D, 'vuoti', .10); cr, c = crepe(23, colpo=(-.030, 1.57), quante=.55)
    if nome == 'riso': E = espressione(D, .0085, soprac=.002); z, b = occhio(B + E, 'riso', -.05); cr, c = crepe(35, colpo=(.012, 1.655), quante=.5)
    if nome == 'pianto': E = espressione(D, -.0060, soprac=.0065); z, b = occhio(B + E, 'vuoti', -.26, .92); cr, c = crepe(47, colpo=(.045, 1.585), quante=.6)
    if nome == 'urlo': E = espressione(D, 0, soprac=.0045); q = g2(XX, YY - 1.522, .030, .021) ; E = E * (1 - ss(.25, .75, q)) + gaussian_filter(E, 26) * ss(.25, .75, q); z, b = occhio(B + E, 'tondi', -.1, 1.0); x, y = XX, YY - 1.5205; f = (1 - np.sqrt((x / (.0125 - .10 * y)) ** 2 + (y / .0175) ** 2)) * .0145; z = z + .0042 * np.exp(-((f + .0020) / .0030) ** 2) - .020 * ss(.0004, .0026, f); b = np.maximum(b, ss(.0003, .0014, f)); cr, c = crepe(59, colpo=(-.02, 1.64), quante=.7)
    if nome == 'regina':   # fronte incisa a raggi, una perla e una fascia
        z, b = occhio(B + espressione(D, .0008), 'chiusi'); x, y = XX, YY - 1.628; a = np.arctan2(x, y + .012); rr = np.hypot(x, y + .012); rag = ss(.018, .024, rr) * ss(.105, .085, rr) * (YY > 1.632) * ss(1.628, 1.640, YY); z = z + .0013 * rag * np.cos(a * 22) ; g = np.hypot(x, y - .010); z = z + .0045 * np.sqrt(np.clip(1 - (g / .0068) ** 2, 0, 1)) - .0012 * np.exp(-((g - .0085) / .0012) ** 2); fa = np.abs(YY - 1.6235 - 2.2 * XX ** 2); z = z + .0016 * ss(.0030, .0020, fa) * ss(0, .01, ovale()); cr, c = crepe(71, colpo=(-.038, 1.62), quante=.45); or_ = np.maximum(ss(.0070, .0060, g), ss(.0030, .0022, fa) * .9)
    return z, b, cr, c, or_
if __name__ == '__main__':
    B, D = liscio(); np.savez(S + '/viso_base.npz', B=B, D=D); righe = []
    for t in TIPI:
        z, b, cr, c, or_ = fai(t, B, D); ov = ovale(); l = luce(z); im = np.dstack([l] * 3) * (1 - b[..., None] * .92); im = im * (1 - cr[..., None]) + cr[..., None] * np.array([.25, .65, .95]); 
        if or_ is not None: im = im * (1 - or_[..., None]) + or_[..., None] * np.array([.25, .65, .95]) * (l[..., None] + .2)
        righe.append(im * (ov > 0)[..., None]); np.savez(S + f'/m_{t}.npz', z=z, b=b, cr=cr, c=c, o=or_ if or_ is not None else np.zeros_like(z))
    f = np.vstack([np.hstack(righe[:3]), np.hstack(righe[3:])]); cv2.imwrite(S + '/maschere.jpg', (cv2.resize(f, None, fx=.55, fy=.55, interpolation=cv2.INTER_AREA) * 255))
    # il foglio: 3 x 2 caselle; rilievo nello spazio della maschera (nx, ny), quanto e' incavata; poi oro, buio, numero del coccio
    CW, CH = 682, 1023; A = np.zeros((2048, 2048, 3)); A[..., :2] = 128; A[..., 2] = 255; C = np.zeros((2048, 2048, 3)); MM = {}
    for i, t in enumerate(TIPI):
        m = np.load(S + f'/m_{t}.npz'); r = lambda a, q=cv2.INTER_CUBIC: cv2.resize(a.astype(np.float32), (CW, CH), interpolation=q); fine = r(nuvola(640, 900 + i, 1.1, 6)[:, :], cv2.INTER_LINEAR); z = r(m['z']) + r(m['cr']) * .00055 + r(m['o']) * .0004 + r(nuvola(640, 300 + i, 2.2, 3)) * .00005; nx, ny = normale_da_altezza(z, .18 / CW); inc = np.clip(.5 + (z - gaussian_filter(z, 9)) / .0016, 0, 1) * .55 + np.clip(.5 + (z - gaussian_filter(z, 30)) / .008, 0, 1) * .45; ao = np.clip(.38 + .95 * inc, 0, 1) * (1 - r(m['b'])).clip(0, 1); x0, y0 = (i % 3) * 683, (i // 3) * 1024
        A[y0:y0 + CH, x0:x0 + CW] = np.dstack([nx * 127 + 128, -ny * 127 + 128, ao * 255]); n = int(m['c'].max()) + 1; ids = (np.random.default_rng(i + 5).permutation(n) + .5) / n; c = m['c']; q = Image.fromarray((ids[c] * 255).astype(np.uint8)).resize((CW, CH), Image.NEAREST); C[y0:y0 + CH, x0:x0 + CW] = np.dstack([np.maximum(r(m['cr']), r(m['o'])) * 255, r(m['b']) * 255, np.asarray(q)])
        for nome, anelli, sp in (('alta', [0, .22, .40, .56, .70, .82, .92, 1.0], 28), ('bassa', [0, .38, .70, 1.0], 16), ('viso', [0, .13, .25, .36, .46, .56, .65, .73, .81, .88, .94, 1.0], 44)):   # maglia: anelli dal centro del viso al bordo, piu' lo spessore
            zz = np.where(m['b'] > .02, np.nan, m['z']); zz = gaussian_filter(riempi(np.nan_to_num(zz, nan=0), np.isfinite(zz), 60), dict(alta=1.5, bassa=4, viso=1.)[nome]); an = np.linspace(0, 2 * np.pi, sp, endpoint=False); P, U = [], []; cx, cy = 0., 1.580
            for rr in anelli:
                for a in (an if rr > 0 else [0]):
                    dx, dy = np.sin(a), np.cos(a); lo, hi = 0., .16; 
                    for _ in range(26): mm = (lo + hi) / 2; xx, yy = cx + dx * mm, cy + dy * mm; y_ = (yy - 1.6) / (.118 if yy > 1.6 else .121); w = .0755 * (1 - .30 * ss(.05, -1., y_) - .02 * ss(0, 1, y_)); den = (xx / w) ** 2 + y_ ** 2; lo, hi = (mm, hi) if den < .985 else (lo, mm)
                    x, y = cx + dx * lo * rr, cy + dy * lo * rr; px, py = (x - X0) / (X1 - X0) * (W - 1), (Y1 - y) / (Y1 - Y0) * (H - 1); P.append([x, y - 1.597, map_coordinates(zz, [[py], [px]], order=1)[0]]); U.append([(x0 + (x - X0) / .18 * CW) / 2048, (y0 + (Y1 - y) / .27 * CH) / 2048])
            na = len(anelli); idx = lambda j, k: 0 if j == 0 else 1 + (j - 1) * sp + k % sp; T = [[0, idx(1, k + 1), idx(1, k)] for k in range(sp)] + [q for j in range(1, na - 1) for k in range(sp) for q in ([idx(j, k), idx(j, k + 1), idx(j + 1, k)], [idx(j, k + 1), idx(j + 1, k + 1), idx(j + 1, k)])]
            b0 = len(P); P += [[p[0] * .97, p[1] * .97, p[2] - .012] for p in P[idx(na - 1, 0):]]; U += U[idx(na - 1, 0):b0]; T += [q for k in range(sp) for q in ([idx(na - 1, k), idx(na - 1, k + 1), b0 + k], [idx(na - 1, k + 1), b0 + (k + 1) % sp, b0 + k])]
            P = np.array(P); P[:, 2] -= P[:, 2].max() - .045; P /= .18; T = np.array(T)[:, ::-1]; f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if f[:, 2].sum() > 0 else T[:, ::-1]; MM[f'{t}_{nome}'] = (P, np.array(U), T)   # larga circa 0.84, alta 1.33
    salva('cripta_maschere.webp', A, 90); salva('cripta_maschere_o.webp', C, 90); np.savez(S + '/maglie_nuove.npz', **{k + '_' + q: v for k, m in MM.items() for q, v in zip('PUT', m)}); os.replace(S + '/maglie_nuove.npz', S + '/maglie_maschere.npz'); print({k: len(v[2]) for k, v in MM.items()}, MM['serena_alta'][0].min(0), MM['serena_alta'][0].max(0))
