# viso_pelle.py: dipinge il foglio V (2048): pelle da foto CC0 (MakeHuman) + zone di colore, rughe, pori, barba e sopracciglia pelo per pelo, scottature, fuliggine; occhi.
import sys, os, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, cv2, corpo, vedi as VV, viso_occhi as OC, dipingi as DI
from lamiera import rad
N = 2048; FOTO = os.path.join(corpo.SCR, 'npmp/ara3d-data/package/assets/textures'); WS = os.path.join(corpo.SCR, 'cav/ws/viso'); os.makedirs(WS, exist_ok=True)
def liscio(x, a, b): t = np.clip((np.asarray(x, np.float32) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
esa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
bl = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
R = np.random.default_rng(12)
def rumore(passo, ottave=3, seme=0, n=N, pers=.55):
    """rumore morbido 0..1 su tutto il foglio; passo in pixel"""
    g = np.random.default_rng(seme); o = np.zeros((n, n), np.float32); a = 1.; t = 0
    for k in range(ottave): m = max(int(np.ceil(n / passo)) + 3, 4); o += a * cv2.resize(g.random((m, m), np.float32), (n, n), interpolation=cv2.INTER_CUBIC); t += a; a *= pers; passo /= 2
    o /= t; return np.clip((o - .5) * 1.9 + .5, 0, 1)
def campiona(a, u, v, modo=cv2.INTER_LINEAR):
    """cv2.remap su una lista lunga di punti (in pixel)"""
    n = len(u); w = 8192; k = -(-n // w) * w; U, V_ = np.zeros(k, np.float32), np.zeros(k, np.float32); U[:n], V_[:n] = u, v; o = cv2.remap(a, U.reshape(-1, w), V_.reshape(-1, w), modo, borderMode=cv2.BORDER_REPLICATE); return o.reshape((k,) + o.shape[2:])[:n]
class Carta:
    """foglio davanti al viso: s = arco orizzontale (m, positivo = la sua sinistra), z = quota. Rughe e macchie si disegnano qui e poi si portano sulla pelle"""
    PX = 8000; S0, S1, Z0, Z1 = -.125, .125, 1.55, 1.80
    def __init__(s): s.w, s.h = int((s.S1 - s.S0) * s.PX), int((s.Z1 - s.Z0) * s.PX)
    def vuota(s): return np.zeros((s.h, s.w), np.float32)
    def xy(s, P): P = np.asarray(P, float); return np.stack([(P[..., 0] - s.S0) * s.PX, (s.Z1 - P[..., 1]) * s.PX], -1)
    def curva(s, pt, largo, a=None, fino=60):
        """linea morbida per i punti, che si assottiglia ai capi. Ritorna profilo 0..1 largo circa 2*largo (m)"""
        P = np.asarray(pt, float); t = np.linspace(0, 1, len(P)); q = np.linspace(0, 1, fino); from_ = __import__('scipy.interpolate', fromlist=['x']).PchipInterpolator(t, P)(q); X = s.xy(from_); im = s.vuota(); env = np.sin(np.pi * np.clip(q, .02, .98)) ** .6 if a is None else np.interp(q, np.linspace(0, 1, len(a)), a)
        for i in range(fino - 1): cv2.line(im, tuple(np.round(X[i] * 16).astype(int).tolist()), tuple(np.round(X[i + 1] * 16).astype(int).tolist()), float(env[i]), 2, cv2.LINE_AA, 4)
        sg = largo * s.PX / 1.6; im = bl(im, sg); return im / max(im.max(), 1e-6)
    def macchia(s, c, r, giro=0.): y, x = np.mgrid[0:s.h, 0:s.w].astype(np.float32); X = s.S0 + x / s.PX - c[0]; Z = s.Z1 - y / s.PX - c[1]; co, si = np.cos(giro), np.sin(giro); return np.exp(-(((X * co + Z * si) / r[0]) ** 2 + ((-X * si + Z * co) / r[1]) ** 2))
    def leggi(s, im, S, Z): return campiona(im, (S - s.S0) * s.PX, (s.Z1 - Z) * s.PX)
def arco(P): return np.arctan2(P[:, 0], -(P[:, 1] + .055)) * .092
class Peli:
    """peli dipinti a 4096: colore e copertura"""
    def __init__(s): s.C = np.zeros((N * 2, N * 2, 3), np.uint8); s.A = np.zeros((N * 2, N * 2), np.uint8)
    def tira(s, X, col, sp=1):
        for q, c, k in zip(np.round(X * 2 * 16).astype(np.int32), col, sp if np.ndim(sp) else [sp] * len(X)): cv2.polylines(s.C, [q.reshape(-1, 1, 2)], False, tuple(int(v) for v in c), int(k), cv2.LINE_AA, 4); cv2.polylines(s.A, [q.reshape(-1, 1, 2)], False, 255, int(k), cv2.LINE_AA, 4)
    def fuori(s): f = lambda a: cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return f(s.C), f(s.A)

def tessera_occhio(n, q, rosso=0., seme=3):
    """occhio dipinto: colore, ruvidità, altezza. Polare: metà del raggio per l'iride"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); x = ((x + .5) / n * 2 - 1) / .96; y = (1 - (y + .5) / n * 2) / .96; r = np.hypot(x, y); a = np.arctan2(y, x); th = OC.uv_inv(np.minimum(r, 1.)); ir = th / OC.IRIDE; g = np.random.default_rng(seme); ang = (a + np.pi) / (2 * np.pi); f = np.zeros((n, n), np.float32)
    for oc, w in ((70, .5), (150, .35), (300, .25)): t = np.concatenate([bl(g.normal(size=(24, oc)).astype(np.float32), .9)] * 2, 1); t = t / t.std(); f += w * cv2.remap(t, (ang * oc).astype(np.float32), (np.clip(ir, 0, 1) * 20 + 1).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    f = np.clip(.5 + .28 * f, 0, 1)[..., None]; scuro, chiaro, ambra = esa('#262D32'), esa('#7F8B8F'), esa('#6B5B45'); C = scuro * (1 - f) + chiaro * f; co = np.exp(-((ir - .44) / .10) ** 2)[..., None]; C = C * (1 - .55 * co) + ambra * (.55 + .7 * f) * .55 * co; C = C * (1 - .28 * liscio(ir, .55, .0)[..., None] * 0)
    C = C * (1 - .80 * liscio(ir, .80, 1.0)[..., None]); C = C * (.62 + .50 * np.clip(.5 - .5 * y / .5, 0, 1))[..., None]                     # anello scuro; l'iride si illumina dal lato opposto alla luce (la cornea fa da lente): sotto più chiara
    pup = liscio(ir, .335, .375)[..., None]; C = C * pup + .008 * (1 - pup)
    B = esa('#A99D91') * np.ones_like(C); v1 = rumore(n / 9, 4, seme + 5, n); v2 = rumore(n / 14, 4, seme + 6, n); ven = np.maximum(np.clip(1 - np.abs(v1 - .5) / .022, 0, 1), .8 * np.clip(1 - np.abs(v2 - .5) / .016, 0, 1)) * liscio(ir, 1.25, 2.3) * liscio(np.abs(x), .25, .75); B = B * (1 - ven[..., None] * .75) + esa('#96382F') * ven[..., None] * .75
    k = (liscio(ir, 1.35, 3.0) * (.50 + rosso))[..., None]; B = B * (1 - k) + esa('#B67F70') * k; nasale = liscio(-x * q, .55, .72)[..., None]; B = B * (1 - .75 * nasale) + esa('#A5594E') * .75 * nasale                                             # verso il naso: la caruncola rosa
    li = liscio(ir, .93, 1.10)[..., None]; C = C * (1 - li) + B * li; C = C * (1 - .55 * np.exp(-((ir - 1.02) / .09) ** 2))[..., None]
    el = th * np.sin(a) * liscio(r, .02, .12); omb = 1 - .66 * liscio(el, rad(-2), rad(15)) - .30 * liscio(el, rad(-13), rad(-20)); C = C * np.clip(omb, .2, 1)[..., None] ** np.array([.92, 1., 1.04], np.float32)        # ombra della palpebra dipinta sul bulbo
    ru = np.where(ir < 1.05, .055, .16 + .10 * v1); return np.clip(C, 0, 1), ru, np.clip(omb, .3, 1)

def dipingi(m, UVq, Fq, tess, via, log=print, extra=None):
    """m = forma; Fq quads tenuti, UVq (nq,4,2) nel foglio 0..1. Scrive <via>_{colore,orm,normale}.png. Ritorna anche i dati per far crescere i peli veri"""
    t0 = time.time(); T = np.concatenate([Fq[:, [0, 1, 2]], Fq[:, [0, 2, 3]]]); U = np.concatenate([UVq[:, [0, 1, 2]], UVq[:, [0, 2, 3]]]); O = np.concatenate([m['UVo'][:, [0, 1, 2]], m['UVo'][:, [0, 2, 3]]]); V = m['V']; Nv = VV.normali_angolo(V, T, 180)
    S = U.copy() * N; S[..., 1] = N - S[..., 1]; zb = np.zeros((N, N)); ti = np.full((N, N), -1, np.int32); b0, b1 = np.zeros((N, N)), np.zeros((N, N)); VV._raster(S, np.ones((len(T), 3)), N, N, zb, ti, b0, b1); jj, ii = np.where(ti >= 0); t = ti[jj, ii]; B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1); inte = lambda A: np.einsum('ij,ijk->ik', B, A[t]).astype(np.float32)
    P, Nn, Q = inte(V[T]), inte(Nv), inte(O); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); pieno = ti >= 0
    e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; d1, d2 = S[:, 1] - S[:, 0], S[:, 2] - S[:, 0]; ar3 = np.linalg.norm(np.cross(e1, e2), axis=1); ar2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]); ppm = np.sqrt(ar2 / np.maximum(ar3, 1e-12)); ppm = np.clip(ppm, 1500, 14000); sc = np.zeros((N, N), np.float32); sc[jj, ii] = ppm[t]; log(f'  pixel per cm: mediana {np.median(ppm[t]) / 100:.0f}, coperto {pieno.mean():.0%}')
    from scipy.ndimage import distance_transform_edt; idx = distance_transform_edt(~pieno, return_distances=False, return_indices=True); riem = lambda a: a[idx[0], idx[1]]; sc = bl(riem(sc), 12)
    # jacobiana per triangolo: da direzione 3D a pixel
    G_ = np.stack([e1, e2], 2); D_ = np.stack([d1, d2], 2); J = np.einsum('nij,njk->nik', D_, np.linalg.pinv(G_))
    def im(v): a = np.zeros((N, N) + np.shape(v)[1:], np.float32); a[jj, ii] = v; return riem(a)
    foto = lambda n_: campiona(cv2.imread(os.path.join(FOTO, f'skin_{n_}.jpg')).astype(np.float32)[..., ::-1] / 255, Q[:, 0] * 2048 - .5, (1 - Q[:, 1]) * 2048 - .5, cv2.INTER_CUBIC)
    mezza, vecchia, giovane = (im(foto(k)) for k in ('middleage_caucasian_male_bare', 'old_caucasian_male_bare', 'young_caucasian_male2_bare'))
    K = Carta(); s_, z_, y_, x_ = arco(P), P[:, 2], P[:, 1], P[:, 0]; ca = lambda a: im(K.leggi(a, s_, z_)); X, Y, Z, SS = im(x_), im(y_), im(z_), im(s_); log(f'  mappe {time.time() - t0:.1f} s')
    # ------------------------------------------------ punti di riferimento
    collo = im((Q[:, 0] < .5).astype(np.float32)) > .5; la = np.clip((giovane[..., 0] - giovane[..., 1] - .215) * 9, 0, 1) * (np.abs(X) < .034) * (Y < -.12) * (Z < 1.671) * (Z > 1.640) * ~collo; la = bl(la, 3); zb_ = m['bocca_z']; la = liscio(la, .15, .75); la_l = bl(la, 5)
    EL = {S_: i['E'] for S_, i in m['info'].items()}; dl = np.full((N, N), 9., np.float32)
    for S_, i in m['info'].items():                                                                # distanza dall'orlo delle palpebre
        V_ = V[np.r_[i['orlo'][0], i['orlo'][1]]]; o_ = V_[np.argsort(np.arctan2(V_[:, 2] - i['E'][2], V_[:, 0] - i['E'][0]))]; o_ = np.concatenate([o_ + (np.roll(o_, -1, 0) - o_) * f for f in np.linspace(0, 1, 8, endpoint=False)]); from_ = __import__('scipy.spatial', fromlist=['x']).cKDTree(o_); vic = np.where(np.linalg.norm(P - i['E'], axis=1) < .040)[0]; d_, _ = from_.query(P[vic]); a = np.full(len(P), 9., np.float32); a[vic] = d_; dl = np.minimum(dl, im(a))
    naso_z, nasoY = m['naso'][2], m['naso'][1]; g3 = lambda c, r: np.exp(-((X - c[0]) / r[0]) ** 2 - ((Z - c[2]) / r[2]) ** 2 - ((Y - c[1]) / r[1]) ** 2)
    ru3 = lambda f, o, sm, k=1.9: im(np.clip((DI.rumore(P, f, o, sm) - .5) * k + .5, 0, 1)); n1, n2, n3, n4 = ru3(52, 4, 1), ru3(155, 4, 2), ru3(480, 3, 3), ru3(1450, 2, 4); fine = ru3(3300, 1, 5)      # rumore nello spazio vero: nel foglio si stirerebbe su naso e palpebre
    # ------------------------------------------------ scottature: metà sinistra, dalla tempia alla mascella, a chiazze
    sc1 = K.macchia((.073, 1.708), (.020, .030), -.3); sc1 = np.maximum(sc1, .95 * K.macchia((.057, 1.690), (.015, .012), .5)); sc1 = np.maximum(sc1, .95 * K.macchia((.078, 1.668), (.018, .022), .2)); sc1 = np.maximum(sc1, .8 * K.macchia((.062, 1.748), (.014, .016), 0)); sc1 = np.maximum(sc1, .75 * K.macchia((.047, 1.655), (.010, .009), 0)); scot = ca(sc1) * ~collo; scot = liscio(scot + (n2 - .5) * .75 + (n3 - .5) * .22, .40, .66)
    bordo_s = np.clip(bl(scot, 7) * (1 - bl(scot, 7)) * 4, 0, 1); corde = ru3(270, 3, 21); corde = np.clip(1 - np.abs(corde - .5) / .10, 0, 1)
    # ------------------------------------------------ altezze in metri
    lum = lambda a: a @ np.array([.3, .59, .11], np.float32); Lv = lum(vecchia); sano = (1 - .8 * scot) * liscio(dl, .0012, .0040) * (1 - la_l); H = np.zeros((N, N), np.float32)
    d_f = bl(Lv, 3.2) - bl(Lv, 14); H += np.clip(d_f, -.08, .08) * .0038 * sano * (1 - .5 * liscio(Z, 1.664, 1.650) * liscio(Y, -.10, -.08))
    rug = K.vuota(); segna = lambda pt, l, p, a=None: np.maximum.at if 0 else rug.__iadd__(-p * K.curva(pt, l, a))
    for k_, (z0, p, dx) in enumerate(((1.7600, .00030, .004), (1.7672, .00036, -.004), (1.7750, .00032, .003), (1.7825, .00024, 0))):
        g_ = np.random.default_rng(40 + k_); xs_ = np.linspace(-.050, .052, 9) + dx; on = g_.normal(0, .00075, 9); segna(np.stack([xs_, z0 + on + .0018 * np.cos((xs_ / .05) * 2.4) - .0012], 1), .00080, p, np.r_[0, g_.uniform(.35, 1, 7), 0]); a_ = g_.uniform(-.045, .02); segna([(a_, z0 - .0034 + g_.normal(0, .0006)), (a_ + .014, z0 - .0030), (a_ + .030, z0 - .0042)], .0006, p * .55)
    segna([(-.0088, 1.7580), (-.0074, 1.7520), (-.0066, 1.7450), (-.0082, 1.7385)], .00080, .00046, [0, .7, 1, 0]); segna([(.0060, 1.7610), (.0074, 1.7540), (.0086, 1.7465), (.0076, 1.7375)], .00090, .00062, [0, .8, 1, 0]); segna([(.0122, 1.7530), (.0128, 1.7480)], .0006, .00018); segna([(-.0085, 1.7300), (-.002, 1.7318), (.0065, 1.7292)], .0008, .00030)      # tra le sopracciglia (una più lunga dell'altra) e radice del naso
    for q in (1, -1):
        f = 1. if q < 0 else .8
        g_ = np.random.default_rng(60 + q)
        for a, b, c, p in (((.0450, 1.7330), (.0535, 1.7372), (.0635, 1.7440), .00030), ((.0455, 1.7298), (.0550, 1.7300), (.0665, 1.7325), .00040), ((.0450, 1.7272), (.0540, 1.7236), (.0630, 1.7165), .00034), ((.0430, 1.7236), (.0490, 1.7180), (.0560, 1.7100), .00020)): dz = g_.normal(0, .0007, 3); segna([(q * a[0], a[1] + dz[0]), (q * b[0], b[1] + dz[1]), (q * c[0], c[1] + dz[2])], .00068, p * f * g_.uniform(.7, 1.1), [.5, 1, 0])                    # zampe di gallina
        segna([(q * .0125, 1.7225), (q * .0200, 1.7168), (q * .0300, 1.7148), (q * .0400, 1.7178)], .00085, .00040, [.4, 1, .8, 0]); segna([(q * .0165, 1.7130), (q * .0245, 1.7082), (q * .0340, 1.7070)], .0011, .00030, [.3, 1, 0])                                                       # solco della lacrima e fondo della borsa
        for k in range(5): a_ = g_.uniform(.016, .034); segna([(q * a_, 1.7170 - .0016 * k + g_.normal(0, .0005)), (q * (a_ + .006), 1.7162 - .0016 * k), (q * (a_ + .012), 1.7172 - .0016 * k)], .00045, .00012)      # pelle sottile, crespa
        segna([(q * .0175, 1.6860), (q * .0238, 1.6755), (q * .0300, 1.6640), (q * .0335, 1.6540), (q * .0335, 1.6460)], .0009, .00085 * (1.1 if q > 0 else .9), [0, .8, 1, .9, .6, 0]); segna([(q * .0268, 1.6560), (q * .0300, 1.6500), (q * .0305, 1.6420)], .0008, .0005)                       # naso-bocca, angoli della bocca
        segna([(q * .040, 1.689), (q * .046, 1.676), (q * .047, 1.660)], .0010, .00032); segna([(q * .052, 1.688), (q * .057, 1.672), (q * .056, 1.655)], .0011, .00026)                                                                                                                             # guance scavate
    segna([(-.016, 1.6432), (0, 1.6450), (.016, 1.6430)], .0011, .00035); segna([(-.0325, 1.7600), (-.0310, 1.7510), (-.0325, 1.7430), (-.0300, 1.7380)], .00045, .00030)                                                                                                                     # sotto il labbro; cicatrice sul sopracciglio destro
    ru_ = ca(rug); ru_ = (.55 * ru_ + .75 * bl(ru_, 6)) * (.40 + 1.0 * n2) * (1 - .55 * scot) * liscio(dl, .0006, .0025); H += ru_ * 1.15
    # pori: puntini a distanza irregolare, più grossi su naso e guance
    ce = DI.celle(P, 1500, 3); po = im(liscio(ce[:, 0], .42, .05) * (.35 + .65 * ce[:, 2])); ce = DI.celle(P, 820, 4); po2 = im(liscio(ce[:, 0], .36, .06) * (.3 + .7 * ce[:, 2]) * (ce[:, 2] > .25)); zona_p = np.clip(1.0 * np.exp(-(X / .020) ** 2 - ((Z - naso_z - .004) / .020) ** 2) * (Y < -.12) + .75 * g3((.030, nasoY + .03, naso_z + .005), (.020, .05, .022)) + .75 * g3((-.030, nasoY + .03, naso_z + .005), (.020, .05, .022)) + .4 * liscio(Z, 1.745, 1.76), 0, 1); H -= (po * .00006 + po2 * .00016 * zona_p) * sano * (1 - la); H += (n3 - .5) * .00006 * sano + (n4 - .5) * .00006 * (1 - la) * (1 - .7 * scot)
    corde = bl(corde, 3.5); H += scot * (.00010 + .00016 * (corde - .3) + .00022 * (bl(n3, 3) - .5)) + bordo_s * .00010                                                                                              # pelle ricresciuta: liscia, tirata, con cordoncini
    lab_v = np.sin((SS * 5200 + 6 * n2) ) * .5 + .5; H += la * (-(lab_v ** 3) * .00016 * (.4 + n3) + (n4 - .5) * .00008); H += .00025 * np.clip(bl(la, 2.2) * (1 - bl(la, 2.2)) * 4, 0, 1)
    # ------------------------------------------------ colore
    basso = lambda a, s: cv2.resize(bl(cv2.resize(a, (512, 512), interpolation=cv2.INTER_AREA), s / 4), (N, N), interpolation=cv2.INTER_CUBIC)
    mb = basso(mezza, 26); var = np.clip(mb / np.median(mb[pieno], 0), .72, 1.25); tono = esa('#A98672'); C = tono * var ** .55; det = bl(vecchia, 2.6) - basso(vecchia, 40); C = C + det * .62 * (1 - .75 * scot[..., None]) * (liscio(dl, .0015, .0045) * (1 - la_l))[..., None]; C *= (1 + .10 * (n1 - .5) + .10 * (n2 - .5) + .05 * (n3 - .5))[..., None]
    def tinta(C, c, a): a = np.clip(a, 0, 1)[..., None]; return C * (1 - a) + (np.asarray(c, np.float32) * (.55 + .45 * lum(C) / .60)[..., None]) * a
    ros = np.clip(.85 * g3((.001, nasoY, naso_z + .001), (.016, .03, .014)) + .55 * np.exp(-((np.abs(X) - .036) / .017) ** 2 - ((Z - naso_z - .010) / .015) ** 2) + .25 * n2 * liscio(Z, 1.745, 1.76), 0, 1); C = tinta(C, esa('#B25F4C'), ros * (.28 + .50 * n2)); cap = np.clip(1 - np.abs(ru3(360, 4, 9) - .5) / .025, 0, 1) * np.clip(ros * 1.2, 0, 1); C = tinta(C, esa('#983B33'), cap * .32)
    C = tinta(C, esa('#C29E72'), .35 * liscio(Z, 1.742, 1.765)); sott = np.zeros((N, N), np.float32)
    for S_, i in m['info'].items(): E = i['E']; sott = np.maximum(sott, np.exp(-((X - E[0] + .004 * i['q']) / .017) ** 2 - ((Z - E[2] + .0135) / .0075) ** 2)); sott = np.maximum(sott, .38 * np.exp(-((X - E[0]) / .018) ** 2 - ((Z - E[2] - .009) / .0065) ** 2))
    for S_, i in m['info'].items(): rp = np.linalg.norm(P - i['E'], axis=-1).reshape(-1); lp = liscio(rp, .0190, .0172) * liscio(P.reshape(-1, 3)[:, 2] - i['E'][2], -.001, .004); lp = bl(im(lp), 3); C = C * (1 - .85 * lp[..., None]) + cv2.GaussianBlur(C, (0, 0), 9) * .85 * lp[..., None]; C = tinta(C, esa('#6E4A42'), lp * .55)            # pelle della palpebra: più scura e rossa, si vede a occhi chiusi
    C = tinta(C, esa('#7E5550'), sott * .62 * (1 - collo)); C = tinta(C, esa('#7E463E'), .55 * liscio(dl, .0022, .0003)); C = tinta(C, esa('#6B4B3C'), .22 * liscio(n2, .60, .82) * (1 - scot))                                         # occhiaie, bordo arrossato delle palpebre, macchie
    lab = esa('#7B5449') * (.72 + .45 * n3 - .22 * lab_v ** 3)[..., None]; ls = bl(la, 3); C = C * (1 - .70 * ls[..., None]) + lab * .70 * ls[..., None]
    sm = bl(scot, 3); C = C * (1 - .55 * sm[..., None]) + (esa('#B47A69') * (.84 + .30 * n2)[..., None]) * .55 * sm[..., None]; C = tinta(C, esa('#8A4B40'), bordo_s * .16 + sm * .30 * liscio(n3, .5, .85)); C = tinta(C, esa('#CDA795'), sm * .30 * liscio(corde, .3, .9))
    # ------------------------------------------------ barba e sopracciglia
    ax = np.abs(X); guancia = zb_ + .003 + .050 * liscio(ax, .026, .072); dens = 1 - liscio(Z, guancia - .015, guancia + .013); baffi = np.exp(-((ax - .012) / .021) ** 4) * liscio(Z, zb_ + .003, zb_ + .007) * (1 - liscio(Z + (n1 - .5) * .003, naso_z - .0165 - .42 * np.clip(ax - .006, 0, 1), naso_z - .0060 - .42 * np.clip(ax - .006, 0, 1))) * (Y < -.12); dens = np.maximum(dens, np.clip(1.35 * baffi * (.55 + .9 * n2), 0, 1.2)); dens *= (1 - np.clip(la_l * 1.5, 0, 1)) * (1 - .6 * np.exp(-((ax - .021) / .0065) ** 2 - ((Z - zb_ + .014) / .006) ** 2)); dens *= (1 - .82 * scot) * (.55 + .75 * n2); dens *= np.where(Y > -.115, liscio(Z, 1.585, 1.612), 1.); dens = np.clip(dens, 0, 1.3) * liscio(dl, .008, .012); dens[collo] = 0
    C = tinta(C, esa('#564A44'), bl(np.where(collo, liscio(Z + (n1 - .5) * .02, 1.578, 1.632) * (.75 + .5 * n4), dens), 5) * .56)                                                                                                    # ombra dei peli sotto la pelle
    pl = Peli(); prob = (dens[jj, ii] ** 1.2) / ppm[t] ** 2; prob = prob / prob.sum(); semi = {}
    def fila(idx, D, lung, curv, n=5):
        """idx texel di partenza; D direzione 3D; punti in pixel"""
        d = np.einsum('nij,nj->ni', J[t[idx]], D); p0 = np.stack([ii[idx], jj[idx]], 1) + .5; k = np.linspace(0, 1, n); pr = np.stack([-d[:, 1], d[:, 0]], 1); return p0[:, None] + d[:, None] * (lung[:, None] * k)[..., None] + pr[:, None] * (curv[:, None] * lung[:, None] * k ** 2)[..., None]
    nz_ = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); tang = lambda D, n_: nz_(D - n_ * (D * n_).sum(1, keepdims=True))
    nb = 21000; k = R.choice(len(prob), nb, p=prob); q = P[k]; me = np.exp(-(q[:, 0] / .030) ** 2) * (q[:, 2] < zb_); ba = (q[:, 2] > zb_ + .002) & (np.abs(q[:, 0]) < .034) & (q[:, 1] < -.12); D = np.stack([np.sign(q[:, 0]) * (.25 + 1.1 * ba) * liscio(np.abs(q[:, 0]), 0, .010) + R.normal(0, .28, nb), .15 + 0 * q[:, 0], -1 + R.normal(0, .22, nb)], 1); D = tang(D, Nn[k]); L_ = (.0034 + .0018 * me + .0012 * ba) * R.uniform(.45, 1.3, nb); gr = R.random(nb) < .035 + .36 * np.exp(-((q[:, 2] - 1.625) / .020) ** 2) * (np.abs(q[:, 0]) < .035)
    col = np.where(gr[:, None], esa('#928A7E') * R.uniform(.70, 1.05, (nb, 1)), np.where(R.random((nb, 1)) < .25, esa('#54392A'), esa('#2C211A')) * R.uniform(.7, 1.35, (nb, 1))) * 255; pl.tira(fila(k, D, L_, R.normal(0, .25, nb)), col, np.where(R.random(nb) < .22, 2, 1)); semi['barba'] = (k, D, L_, gr)
    for q_ in (1, -1):
        ns = 620; u = R.beta(1.05, 1.1, ns); v = np.clip(R.normal(0, 1, ns), -1.8, 1.8) * .0021 * (1 - .50 * u) * (.60 + .50 * liscio(u, 0, .25)); xs = .0118 + .0415 * u + R.normal(0, .0012, ns) * (1 - liscio(u, 0, .2)); zs = 1.7415 + (.0012 if q_ < 0 else 0) + .0070 * np.sin(np.clip(u * 1.35, 0, 1) * np.pi / 2) - .0070 * liscio(u, .58, 1.0) + v; tiene = np.ones(ns, bool)
        if q_ > 0: tiene = R.random(ns) > .93 * liscio(u, .62, .74)                                                                                   # il terzo esterno del sopracciglio sinistro è bruciato
        else: tiene = np.abs(xs - (.0318 - .3 * (zs - 1.748))) > .0011                                                                              # la cicatrice taglia il destro
        u, v, xs, zs = u[tiene], v[tiene], xs[tiene] * q_, zs[tiene]; ns = len(u); an = np.arctan2(xs, .075); tr = cKD(np.c_[x_[::7], z_[::7]][y_[::7] < -.10]); sel = np.where(y_[::7] < -.10)[0] * 7; _, kk = tr.query(np.c_[xs, zs]); k = sel[kk]; su = np.clip(.80 * (1 - u * 2.6) - 190 * v, -1.1, 1.4) + R.normal(0, .20, ns); D = tang(np.stack([q_ * (.40 + u), 0 * u, su], 1), Nn[k]); L_ = R.uniform(.0040, .0078, ns) * (1 - .3 * u); gr = R.random(ns) < .12; col = np.where(gr[:, None], esa('#8E877C'), esa('#3A2C22') * R.uniform(.7, 1.4, (ns, 1))) * 255; pl.tira(fila(k, D, L_, R.normal(0, .2, ns) - .25 * q_), col, np.where(R.random(ns) < .30, 2, 1)); semi[f'ciglio{q_}'] = (k, D, L_, gr)
    Cp, Ap = pl.fuori(); om = np.clip(bl(Ap, 2.0) * 1.1, 0, 1); C *= (1 - .40 * np.roll(om, (2, 1), (0, 1)) * (1 - Ap))[..., None]; C = C * (1 - Ap[..., None] * .94) + Cp * .94; H += bl(Ap, .7) * .00012; log(f'  peli {time.time() - t0:.1f} s')
    # ------------------------------------------------ sporco: nelle rughe, fuliggine su zigomo e fronte
    ln = np.minimum(np.abs(Z - 1.598 + .004 * np.cos(X * 60) + (n1 - .5) * .004), np.abs(Z - 1.615 + .003 * np.cos(X * 45) + (n1 - .5) * .005)); C = tinta(C, esa('#4A3A31'), collo * (.30 + .34 * liscio(Z, 1.590, 1.630) + .55 * (.6 * n1 + .4 * n3 - .5) + .20 * np.exp(-(ln / .0013) ** 2) * (.3 + 1.2 * n1))); spo = ~collo * liscio(.6 * n1 + .25 * n2 + .15 * n3, .42, .80) * (1 - .6 * la) * (.35 + .65 * liscio(ax, .012, .055)); C = tinta(C, esa('#4E3E34'), .36 * spo); C = C * (1 - .10 * (n3 - .5)[..., None])      # sporco di giorni, più ai lati e sul collo
    cav = np.clip((bl(H, 5) - H) / .00028, 0, 1) * (1 - .6 * la); C *= (1 - .26 * cav[..., None] * np.array([.80, 1., 1.05], np.float32)); fu = K.macchia((-.056, 1.703), (.020, .008), .45); fu = np.maximum(fu, .8 * K.macchia((-.050, 1.692), (.018, .004), .5)); fu = np.maximum(fu, .75 * K.macchia((.030, 1.768), (.024, .007), -.2)); fu = np.maximum(fu, .7 * K.macchia((.085, 1.715), (.018, .035), 0)); fu = np.maximum(fu, .5 * K.macchia((-.012, 1.703), (.004, .012), .2)); fu = ca(fu) * ~collo; strisce = cv2.resize(np.random.default_rng(8).random((N // 60, N // 6), np.float32), (N, N), interpolation=cv2.INTER_CUBIC); fu = liscio(fu + (n3 - .5) * .5 + (n2 - .5) * .7 + (strisce - .5) * .25, .35, 1.05); fu = np.clip(bl(fu, 3) * (.55 + .45 * cav + .35 * po), 0, 1) * liscio(dl, .001, .004) * (1 - la); C = C * (1 - .40 * fu[..., None]) + esa('#2E2622') * .40 * fu[..., None]; gen = liscio(n1, .45, .85) * .13; C = C * (1 - gen[..., None]) + esa('#4A3A2E') * gen[..., None]
    C *= (1 - .10 * np.clip(po * sano, 0, 1))[..., None]
    # ------------------------------------------------ contatto: raggi verso viso, occhi e bordo dell'elmo; nelle pieghe l'ombra è rossa (la luce passa nella pelle)
    AO = im_ao(P, Nn, jj, ii, t, m, extra); AO = bl(im(AO), 2.0); C *= np.clip(AO, .03, 1)[..., None] ** np.array([.34, .62, .72], np.float32); narice = im((m['dentro'][Fq].mean(1)[t % len(Fq)] > .5).astype(np.float32)); C *= 1 - .75 * bl(narice, 2)[..., None]
    # ------------------------------------------------ ruvidità
    ru = .56 + .08 * (n2 - .5) + .10 * (fine - .5); ru -= .15 * np.clip(g3((0, nasoY, naso_z + .008), (.013, .03, .024)), 0, 1) + .12 * np.exp(-(X / .034) ** 2 - ((Z - 1.763) / .015) ** 2) + .07 * np.exp(-((ax - .050) / .014) ** 2 - ((Z - 1.708) / .010) ** 2); ru = ru * (1 - scot) + (.37 + .10 * (n3 - .5)) * scot; ru = ru * (1 - la) + (.40 + .16 * n3) * la; ru += .10 * np.clip(po * .7, 0, 1) * sano; ru = ru * (1 - .7 * fu) + .84 * .7 * fu; ru = ru * (1 - bl(dens, 4) * .35) + .72 * bl(dens, 4) * .35; ru = ru * (1 - .5 * Ap) + .58 * .5 * Ap; um = liscio(dl, .0017, .0004); ru = ru * (1 - um) + .20 * um; ru = np.clip(ru, .06, .95)
    # ------------------------------------------------ normale (tangente, verde in su)
    Hs = bl(H, .6); gx = cv2.Scharr(Hs, cv2.CV_32F, 1, 0) / 32 * sc; gy = cv2.Scharr(Hs, cv2.CV_32F, 0, 1) / 32 * sc; nn = np.dstack([-gx, gy, np.ones_like(gx)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); orm = np.dstack([np.clip(.25 + .75 * AO, 0, 1), ru, np.zeros_like(ru)])
    for S_, (u0, v0, l) in tess['occhi'].items():
        n = int(round(l * N)); c, r_, o_ = tessera_occhio(n, m['info'][S_]['q'], .12 if S_ == 'S' else 0., 3 if S_ == 'S' else 4); x0, y0 = int(round(u0 * N)), int(round((1 - v0 - l) * N)); C[y0:y0 + n, x0:x0 + n] = c; orm[y0:y0 + n, x0:x0 + n] = np.dstack([o_, r_, 0 * r_]); nn[y0:y0 + n, x0:x0 + n] = [0, 0, 1]
    for (u0, v0, l), (c, r_) in tess['tinte'].items(): n = int(round(l * N)); x0, y0 = int(round(u0 * N)), int(round((1 - v0 - l) * N)); C[y0:y0 + n, x0:x0 + n] = esa(c); orm[y0:y0 + n, x0:x0 + n] = [1, r_, 0]; nn[y0:y0 + n, x0:x0 + n] = [0, 0, 1]
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); fuori = dict(colore=u8(C), orm=u8(orm), normale=u8(nn * .5 + .5)); o = {}
    for k_, a in fuori.items(): o[k_] = f'{via}_{k_}.png'; cv2.imwrite(o[k_], a[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1])
    log(f'  foglio V dipinto in {time.time() - t0:.1f} s'); return o, dict(P=P, N=Nn, semi=semi)
from scipy.spatial import cKDTree as cKD
def im_ao(P, Nn, jj, ii, t, m, extra, passo=5, raggi=48, dmax=.06):
    """quanto cielo vede ogni punto (viso, bulbi e orlo dell'elmo), a risoluzione ridotta e poi sfumato"""
    import integra as IG; from raggi import Raggi; ce = (jj // passo).astype(np.int64) * 10000 + ii // passo; _, pr = np.unique(ce, return_index=True); VVv, FF, o = [], [], 0
    for V_, F_ in [(m['V'], np.concatenate([m['F'][m['tieni']][:, [0, 1, 2]], m['F'][m['tieni']][:, [0, 2, 3]]]))] + list(extra or []): VVv.append(V_); FF.append(F_ + o); o += len(V_)
    R_ = Raggi(np.concatenate(VVv), np.concatenate(FF)); a = IG._ao(P[pr], Nn[pr], R_, raggi=raggi, dmax=dmax); kt = cKD(P[pr]); d, q = kt.query(P, k=5, workers=3); w = np.clip((Nn[pr][q] * Nn[:, None]).sum(-1), 0, 1) ** 2 / (d + 3e-4) ** 2 + 1e-9; return (a[q] * w).sum(1) / w.sum(1)
