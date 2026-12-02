import json
from comune import *
P = carica('sfondo-rovine.png'); Hh, Ww = P.shape[:2]
h, s, v = hsv(P)
R_, G_, B_ = P[..., 0], P[..., 1], P[..., 2]
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
xs = np.arange(Ww, dtype=np.float32)
cielo = np.load('rov_cielo.npy'); sx = np.load('rov_sx.npy'); dx = np.load('rov_dx.npy')
yy0, xx0 = np.mgrid[0:941, 0:1672]
# tra gli archi, più in basso, non è cielo ma i monti azzurri lontani: vanno nel livello della montagna, non tra le nuvole
cielo[((xx0 < 270) & (yy0 > 335)) | ((xx0 > 1290) & (yy0 > 392))] = 0
bsx = np.load('rov_band_sx.npy'); bdx = np.load('rov_band_dx.npy')
Y_BORDO = 722.0
META = {}

def alfa_bordo(m, dil=1, sf=0.8):
    m = cv2.dilate(m.astype(np.float32), np.ones((2 * dil + 1, 2 * dil + 1), np.uint8)) if dil else m.astype(np.float32)
    return np.clip(cv2.GaussianBlur(m, (0, 0), sf), 0, 1)
def rgba8(rgb, a):
    return np.concatenate([np.clip(rgb, 0, 1), np.clip(a, 0, 1)[..., None]], -1)

sx[int(Y_BORDO) + 1:] = 0; dx[int(Y_BORDO) + 1:] = 0
# fiori e foglie attaccati ai gruppi vicini (entro 6 px) che GrabCut ha lasciato fuori: vanno nelle carte
vivo = ((h > 38) & (h < 95) & (s > 0.42) & (v > 0.5)) | (((h < 30) | (h > 330)) & (s > 0.35))
bande = np.maximum(bsx, bdx)
for m in (sx, dx):
    att = vivo & (cv2.dilate(m, np.ones((13, 13), np.uint8)) > 0.5) & (m < 0.5) & (bande < 0.5) & (yy < Y_BORDO)
    m[att] = 1
vicini = np.maximum(np.maximum(sx, dx), bande)
# il fondale esclude i gruppi vicini più 2 px (antialias); attorno agli stendardi, che ondeggiano, un po' di più
vicini_d = np.maximum(cv2.dilate(vicini, np.ones((5, 5), np.uint8)), cv2.dilate(bande, np.ones((9, 9), np.uint8)))

# ---------------- cielo sereno e nuvole ----------------
zona = (cielo > 0.5) & (vicini_d < 0.5)
zona_f = zona.astype(np.float32)
BIANCO = np.array([0.985, 0.985, 0.995], np.float32)
azzurro = ((h > 195) & (h < 232) & (s > 0.4) & (v > 0.55) & (B_ > R_ + 0.25)).astype(np.float32)   # solo cielo sereno vero
def stima(sig, soglie):
    peso = zona_f * azzurro
    for sg, so in zip(sig, soglie):
        S = cv2.GaussianBlur(push_pull(P, peso), (0, 0), sg)
        d = BIANCO[None, None] - S
        a = np.clip(((P - S) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-4), 0, 1)
        peso = zona_f * (a < so) * azzurro
    return S
S0 = stima([40, 32, 26, 20, 16, 12], [0.05, 0.04, 0.035, 0.03, 0.03, 0.03])
# il cielo sereno delle Rovine è una sfumatura pulita: polinomio robusto (niente macchie dai bordi delle cose)
d0 = BIANCO[None, None] - S0
a0_ = np.clip(((P - S0) * d0).sum(-1) / np.maximum((d0 * d0).sum(-1), 1e-4), 0, 1)
azz2 = (h > 190) & (h < 235) & (s > 0.22) & (v > 0.6) & (B_ > R_ + 0.15)
sel = (zona_f > 0.5) & azz2 & (a0_ < 0.05)
ys_, xs_ = np.nonzero(sel)
sub = np.random.default_rng(1).choice(len(ys_), min(60000, len(ys_)), replace=False)
ys_, xs_ = ys_[sub].astype(np.float32), xs_[sub].astype(np.float32)
def base_poli(X, Y):
    X = X / Ww * 2 - 1; Y = Y / Hh * 2 - 1
    return np.stack([np.ones_like(X), X, Y, X * X, X * Y, Y * Y, Y ** 3, X * X * Y, X * Y * Y, X ** 3], -1)
A_ = base_poli(xs_, ys_); val = P[ys_.astype(int), xs_.astype(int)]
ok = np.ones(len(ys_), bool)
for it in range(5):
    coef, *_ = np.linalg.lstsq(A_[ok], val[ok], rcond=None)
    res = np.abs(A_ @ coef - val).sum(-1)
    ok = res < max(0.04, 2.5 * np.median(res[ok]))
print('cielo: pixel usati', int(ok.sum()), 'residuo medio', float(np.median(res[ok])))
y_max = float(np.percentile(ys_[ok], 99.9)); y_min = 0.0
print('cielo: righe usate', y_min, y_max)
S = (base_poli(xx.ravel(), np.clip(yy.ravel(), y_min, y_max)) @ coef).reshape(Hh, Ww, 3).astype(np.float32)
# più in basso (visto solo tra gli archi e vicino all'orizzonte) il cielo schiarisce: profilo per riga dalle mediane
prof = np.full((Hh, 3), np.nan, np.float32)
chiaro_ok = (cielo > 0.5) & azz2
for y in range(Hh):
    m = chiaro_ok[y]
    if m.sum() >= 8: prof[y] = np.median(P[y][m], 0)
ok_r = ~np.isnan(prof[:, 0])
yr = np.arange(Hh)
for c in range(3): prof[:, c] = np.interp(yr, yr[ok_r], prof[ok_r, c])
prof = cv2.GaussianBlur(prof[:, None, :], (0, 0), sigmaX=0.1, sigmaY=45)[:, 0, :]
iy = int(y_max)
delta = prof - prof[iy]
S = S + (delta * (yr > iy)[:, None])[:, None, :]
S = np.clip(S, 0, 1).astype(np.float32)
d = BIANCO[None, None] - S
a = np.clip(((P - S) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-4), 0, 1)
al = np.clip((a - 0.035) / 0.965, 0, 1) * zona_f
al = cv2.GaussianBlur(al, (0, 0), 0.6)
C = np.clip((P - (1 - al[..., None]) * S) / np.maximum(al[..., None], 1e-3), 0, 1)
rec = al[..., None] * C + (1 - al[..., None]) * S
print('nuvole: errore medio', float(np.abs(rec - P).sum(-1)[zona].mean()))

E = 380
riga0 = S[:6].mean(0)
liscia = cv2.GaussianBlur(riga0[None], (0, 0), 90)[0]
Zc = np.array([0.04, 0.33, 0.80], np.float32)
ext = np.zeros((E, Ww, 3), np.float32)
for i in range(E):
    k = (E - i) / E
    base = riga0 * max(0.0, 1 - k * 8) + liscia * min(1.0, k * 8)
    ext[i] = base * (1 - 0.8 * k ** 0.9) + Zc * 0.8 * k ** 0.9
# sotto la linea del cielo il cielo continua liscio (lo si vede solo dietro i bordi)
cielo_t = np.concatenate([ext, S], 0)
cielo_t = cv2.GaussianBlur(cielo_t, (0, 0), 2)
cielo_s = cv2.resize(cielo_t, (Ww // 4, (Hh + E) // 4), interpolation=cv2.INTER_AREA)
META['cielo'] = dict(file='rovine_cielo.webp', rett=[0, -E, Ww, Hh], size=salva_webp(cielo_s, 'rovine_cielo.webp', q=90))

a0 = al * zona
# dove la nuvola è coperta (dalle rupi o dalle cose vicine) continua sfumando dentro la parte coperta: con la camera
# di riferimento non si vede, quando la camera si sposta compare una nuvola che svanisce, mai un taglio netto
pmz = push_pull(np.concatenate([C * a0[..., None], a0[..., None]], -1), zona.astype(np.float32))
dist_in = cv2.distanceTransform((~zona).astype(np.uint8), cv2.DIST_L2, 5)
dec = np.clip(1 - dist_in / 70, 0, 1) ** 1.5
a_ext = np.clip(pmz[..., 3], 0, 1) * dec
c_ext = np.clip(pmz[..., :3] / np.maximum(pmz[..., 3:4], 1e-3), 0, 1)
a_f = np.where(zona, a0, a_ext)
c_f = np.where(zona[..., None], C, c_ext)
Yb = 480
ET = 160
nv = np.concatenate([c_f[:Yb], a_f[:Yb, :, None]], -1)
# sopra il quadro (si vede solo con la camera bassa): le nuvole continuano a specchio (nessuna linea sul bordo del
# quadro), sempre più sfocate (niente forme a freccia) e svaniscono verso lo zenit
pm_ = np.concatenate([nv[..., :3] * nv[..., 3:4], nv[..., 3:4]], -1)
spec = pm_[1:ET + 1][::-1].copy()                                   # riga 0 = la più lontana dal quadro
b1 = cv2.GaussianBlur(spec, (0, 0), 3); b2 = cv2.GaussianBlur(spec, (0, 0), 9)
dist = (ET - np.arange(ET, dtype=np.float32))[:, None, None]         # righe sopra il bordo del quadro
w1 = np.clip(dist / 12, 0, 1); w2 = np.clip((dist - 12) / 30, 0, 1)
sopra = spec * (1 - w1) + b1 * w1
sopra = sopra * (1 - w2) + b2 * w2
fade = np.clip(1 - dist[..., 0] / 110, 0, 1) ** 1.6
sopra[..., 3] *= fade
sopra[..., :3] *= fade[..., None]
pm_ = np.concatenate([sopra, pm_], 0)
nv = np.concatenate([np.clip(pm_[..., :3] / np.maximum(pm_[..., 3:4], 1e-3), 0, 1), pm_[..., 3:4]], -1)
nv[-30:, :, 3] *= np.linspace(1, 0, 30, dtype=np.float32)[:, None]
nv[..., :3] = sbava(nv[..., :3], nv[..., 3], 0.01)
META['nuvole'] = dict(file='rovine_nuvole.webp', rett=[0, -ET, Ww, Yb], size=salva_webp(nv, 'rovine_nuvole.webp', q=88))

# ---------------- montagna (con la valle, le cascate e i colonnati lontani) ----------------
# linea del cielo dietro i gruppi vicini: dove il gruppo copre la cresta si continua la cresta vista ai lati
sky_y = np.array([np.argmin(cielo[:, x] > 0.5) if cielo[0, x] > 0.5 else 0 for x in range(Ww)], np.float32)
linea = sky_y.copy()
nasc_sx = xs < 265
nasc_dx = xs > 1290
pts_sx = [(0, 318), (60, 330), (100, 336), (150, 318), (200, 300), (262, 268)]
pts_dx = [(1290, 152), (1320, 170), (1345, 200), (1365, 236), (1400, 268), (1440, 300), (1480, 312), (1520, 300), (1560, 290), (1600, 280), (1640, 268), (1672, 262)]
linea[nasc_sx] = np.interp(xs[nasc_sx], [p[0] for p in pts_sx], [p[1] for p in pts_sx])
linea[nasc_dx] = np.interp(xs[nasc_dx], [p[0] for p in pts_dx], [p[1] for p in pts_dx])
reg_m = (cielo < 0.5) & ~((vicini_d > 0.5) & (yy < linea[None, :]))
reg_m = reg_m | ((yy >= linea[None, :]) & (nasc_sx | nasc_dx)[None, :])
reg_m = reg_m & ~((cielo > 0.5) & (yy < linea[None, :] - 2))
# via i frammenti staccati (pezzetti di ruderi o d'edera rimasti nel cielo)
n_, lab_, st_, _ = cv2.connectedComponentsWithStats(reg_m.astype(np.uint8))
for i in range(1, n_):
    x_, y_, w_, h_, a_ = st_[i]
    if a_ < 2500 and (y_ + h_ < 330 or a_ < 150): reg_m[lab_ == i] = False
vis_m = (cielo < 0.5) & (vicini_d < 0.5) & (yy < Y_BORDO - 1)
Ht = 1000
EXT = Ht - Hh
rgb_full = np.concatenate([P, np.zeros((EXT, Ww, 3), np.float32)], 0)
w_full = np.concatenate([vis_m.astype(np.float32), np.zeros((EXT, Ww), np.float32)], 0)
yyt, xxt = np.mgrid[0:Ht, 0:Ww].astype(np.float32)
don_sx = (xxt < 620).astype(np.float32)
don_mz = ((xxt >= 620) & (xxt < 1215)).astype(np.float32)
don_dx = (xxt >= 1215).astype(np.float32)
rgb_d = riempi_copia(rgb_full, w_full, [(don_sx, lambda Y, X: (Y, 1040 - X)), (don_mz, lambda Y, X: (Y, X - 260)), (don_dx, lambda Y, X: (Y, 2430 - X))])
rgb_l = push_pull(rgb_full, w_full)
k_d = np.clip((Y_BORDO - 8 - yyt) / 14, 0, 1)[..., None]
rgb_m = rgb_d * k_d + rgb_l * (1 - k_d)
# sotto il bordo della piazza (con la camera di riferimento non si vede: compare nei salti, quando la camera sale e si
# avvicina) la valle continua: la fascia di ruderi e cespugli appena sopra il bordo, ripetuta verso il basso (non a
# specchio, che sembrerebbe un riflesso), sempre più sfocata e nella foschia della valle
Yb_i = int(Y_BORDO) - 2
Lf, Cf = 64, 14
banda = rgb_m[Yb_i - Lf - Cf:Yb_i].copy()                       # Lf + Cf righe
sotto = []
rng = np.random.default_rng(3)
while sum(len(x) for x in sotto) < Ht - Yb_i + Cf:
    pezzo = np.roll(banda, int(rng.integers(150, 600)), axis=1)  # ogni fila spostata di lato: niente colonne ripetute
    if sotto:
        w = np.linspace(0, 1, Cf, dtype=np.float32)[:, None, None]
        prec = sotto[-1]
        sotto[-1] = prec[:-Cf]
        pezzo = np.concatenate([prec[-Cf:] * (1 - w) + pezzo[:Cf] * w, pezzo[Cf:]], 0)
    sotto.append(pezzo)
sotto = np.concatenate(sotto, 0)[:Ht - Yb_i]
# il primo pezzo deve continuare la riga Yb_i: dissolvenza dalla riga vera
w0 = np.clip(np.arange(Ht - Yb_i, dtype=np.float32) / Cf, 0, 1)[:, None, None]
sotto = rgb_m[Yb_i - 1:Yb_i] * (1 - w0) + sotto * w0
dy = np.arange(Ht - Yb_i, dtype=np.float32)[:, None, None]
sfoc = cv2.GaussianBlur(sotto, (0, 0), 6)
k1 = np.clip(dy / 60, 0, 1)
sotto = sotto * (1 - k1) + sfoc * k1
nebbia_col = P[650:715, 600:1100].reshape(-1, 3).mean(0)
k2 = np.clip(dy / 150, 0, 1) ** 1.2 * 0.85
sotto = sotto * (1 - k2) + nebbia_col[None, None] * k2
rgb_m[Yb_i:Ht] = sotto
a_m = np.concatenate([alfa_bordo(reg_m, 1, 0.8), np.ones((EXT, Ww), np.float32)], 0)
a_m[int(Y_BORDO) - 5:] = 1
Ym0 = 10
mt = rgba8(sbava(rgb_m, a_m)[Ym0:Ht], a_m[Ym0:Ht])
META['montagna'] = dict(file='rovine_montagna.webp', rett=[0, Ym0, Ww, Ht], size=salva_webp(mt, 'rovine_montagna.webp', q=92))

# maschere per l'animazione: r acqua che scorre, g schiuma/spruzzi alla base delle cascate, b nebbia che respira
lum = P.mean(-1)
fredda = (B_ >= R_ + 0.02) & (G_ >= R_ - 0.02)
gx = cv2.GaussianBlur(np.abs(cv2.Sobel(lum, cv2.CV_32F, 1, 0, ksize=3)), (0, 0), 3)
gy = cv2.GaussianBlur(np.abs(cv2.Sobel(lum, cv2.CV_32F, 0, 1, ksize=3)), (0, 0), 3)
colore = (fredda & (lum > 0.6) & (gx > gy * 1.3)).astype(np.float32)
CASCATE = [
  [(505,268),(690,268),(690,505),(505,505)], [(545,198),(680,198),(680,276),(545,276)],
  [(915,360),(992,360),(992,500),(915,500)], [(1255,140),(1322,140),(1322,240),(1255,240)],
  [(1100,160),(1212,160),(1212,252),(1100,252)], [(815,510),(892,510),(892,600),(815,600)],
  [(580,495),(632,495),(632,568),(580,568)], [(664,535),(696,535),(696,605),(664,605)],
  [(1086,480),(1226,480),(1226,540),(1086,540)], [(880,255),(925,255),(925,320),(880,320)],
]
zonaC = np.zeros((Hh, Ww), np.float32)
for pc in CASCATE: zonaC = np.maximum(zonaC, poligono(P.shape, pc))
acqua = cv2.GaussianBlur(cv2.morphologyEx(colore * zonaC, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 15))), (0, 0), 1.5)
acqua = np.clip(acqua * 1.3, 0, 1) * (vicini_d < 0.5)
# schiuma: in fondo a ogni cascata
fondo = np.zeros((Hh, Ww), np.float32)
for pc in CASCATE:
    xa = min(p[0] for p in pc); xb = max(p[0] for p in pc); yb_ = max(p[1] for p in pc)
    fondo = np.maximum(fondo, poligono(P.shape, [(xa - 10, yb_ - 40), (xb + 10, yb_ - 40), (xb + 10, yb_ + 30), (xa - 10, yb_ + 30)], sfuma=10))
schiuma = np.clip(fondo * (lum > 0.55) * 1.2, 0, 1) * (vicini_d < 0.5)
neb = np.clip((lum - 0.62) / 0.2, 0, 1) * (s < 0.3) * np.clip((yy - 380) / 80, 0, 1) * (yy < Y_BORDO - 4) * (cielo < 0.5) * (vicini_d < 0.5) * (1 - zonaC)
neb = cv2.GaussianBlur(neb.astype(np.float32), (0, 0), 5)
mm = np.stack([acqua, schiuma, neb], -1)
mm = np.concatenate([mm, np.zeros((EXT, Ww, 3), np.float32)], 0)[Ym0:Ht]
mm_s = cv2.resize(mm, (Ww // 2, (Ht - Ym0) // 2), interpolation=cv2.INTER_AREA)
META['maschere'] = dict(file='rovine_maschere.webp', size=salva_webp(mm_s, 'rovine_maschere.webp', q=90))

# ---------------- cose vicine: i due gruppi di archi, gli stendardi a parte ----------------
band = np.maximum(bsx, bdx)
band_d = cv2.dilate(band, np.ones((5, 5), np.uint8)) > 0.5
rossi = ((h < 30) | (h > 330)) & (s > 0.3)
def gruppo(m, ext_lato):
    sotto = band_d & (cv2.dilate(m, np.ones((15, 15), np.uint8)) > 0.5)        # dietro lo stendardo: pilastro ricostruito
    g = ((m > 0.5) & ~band_d) | sotto
    a = alfa_bordo(g, 0, 0.7)
    vis = (m > 0.5) & ~band_d & ~rossi
    rgb = np.where(sotto[..., None], push_pull(P, vis.astype(np.float32)), P)
    return rgb, a
rgb_sx, a_sx = gruppo(sx, 'sx')
rgb_dx, a_dx = gruppo(dx, 'dx')
EL, ER = 48, 64
rng = np.random.default_rng(5)
rum = cv2.GaussianBlur(rng.standard_normal((Hh, 1)).astype(np.float32), (0, 0), 4)[:, 0] * 10
yv = np.arange(Hh, dtype=np.float32)
# a sinistra: i pezzi del gruppo escono dal quadro; si completano a specchio con un taglio dritto (pilastro) e a scivolo in basso
r2 = np.concatenate([rgb_sx[:, EL:0:-1], rgb_sx], 1); a2 = np.concatenate([a_sx[:, EL:0:-1], a_sx], 1)
xv = np.arange(-EL, Ww, dtype=np.float32)
lim = -20 - 24 * np.clip((yv - 560) / 140, 0, 1) + np.where(yv > 560, rum, 0) * np.clip((yv - 560) / 60, 0, 1)
a2 = a2 * np.clip((xv[None, :] - lim[:, None]) / 1.5, 0, 1)
rgb_sxe, a_sxe = r2, a2
r3 = np.concatenate([rgb_dx, rgb_dx[:, -2:-ER - 2:-1]], 1); a3 = np.concatenate([a_dx, a_dx[:, -2:-ER - 2:-1]], 1)
xv = np.arange(0, Ww + ER, dtype=np.float32)
lim = Ww + 26 + 26 * np.clip((yv - 560) / 140, 0, 1) - np.where(yv > 560, rum, 0) * np.clip((yv - 560) / 60, 0, 1)
a3 = a3 * np.clip((lim[:, None] - xv[None, :]) / 1.5, 0, 1)
rgb_dxe, a_dxe = r3, a3
yb_i = int(Y_BORDO) + 1
pezzi = {
    'sinistra': (-EL, 48, 524, yb_i, rgb_sxe, a_sxe, EL),
    'destra': (1168, 12, Ww + ER, yb_i, rgb_dxe, a_dxe, 0),
    'stendardo_sx': (164, 228, 244, 496, P, alfa_bordo(bsx > 0.5, 0, 0.7), 0),
    'stendardo_dx': (1436, 246, 1514, 510, P, alfa_bordo(bdx > 0.5, 0, 0.7), 0),
}
AW, AH = 1152, 1000
atl = np.zeros((AH, AW, 4), np.float32)
pos = {'sinistra': (0, 0), 'destra': (580, 0), 'stendardo_sx': (0, 720), 'stendardo_dx': (90, 720)}
for nome, (x0, y0, x1, y1, rgb, a, off) in pezzi.items():
    ox, oy = pos[nome]
    sub = rgba8(sbava(rgb[y0:y1, x0 + off:x1 + off], a[y0:y1, x0 + off:x1 + off]), a[y0:y1, x0 + off:x1 + off])
    assert oy + sub.shape[0] <= AH and ox + sub.shape[1] <= AW, nome
    atl[oy:oy + sub.shape[0], ox:ox + sub.shape[1]] = sub
    META.setdefault('atlante', {})[nome] = [x0, y0, x1, y1, ox, oy]
# erba sfocata in primo piano negli angoli bassi (tolta dal pavimento): due carte davanti a tutto
ANGOLI = {'erba_sx': ([(0, 772), (120, 760), (250, 800), (335, 860), (345, 941), (0, 941)], (0, 755, 350, 941), (340, 720)),
          'erba_dx': ([(1455, 941), (1470, 860), (1560, 800), (1672, 790), (1672, 941)], (1450, 785, 1672, 941), (700, 720))}
for nome, (poly, (x0, y0, x1, y1), (ox, oy)) in ANGOLI.items():
    pm = poligono(P.shape, poly)
    verde = np.clip((s - 0.22) / 0.2, 0, 1) * ((h > 55) & (h < 175)).astype(np.float32)
    grandi = cv2.morphologyEx((verde * pm > 0.5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n_, lab_, st_, _ = cv2.connectedComponentsWithStats(grandi)
    tieni = np.zeros(n_, bool); tieni[1:] = st_[1:, cv2.CC_STAT_AREA] >= 350      # solo i fili grandi, non i ciuffetti nelle fughe
    zona_e = cv2.dilate(tieni[lab_].astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
    al_e = cv2.GaussianBlur(cv2.morphologyEx(verde * pm * zona_e, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), (0, 0), 1.2)
    al_e = np.clip(al_e * 1.3, 0, 1)
    sub = rgba8(sbava(P[y0:y1, x0:x1], al_e[y0:y1, x0:x1]), al_e[y0:y1, x0:x1])
    assert oy + sub.shape[0] <= AH and ox + sub.shape[1] <= AW, nome
    atl[oy:oy + sub.shape[0], ox:ox + sub.shape[1]] = sub
    META['atlante'][nome] = [x0, y0, x1, y1, ox, oy]
# petalo e granello di polvere disegnati (per le cose che volano)
pet = np.zeros((40, 64), np.float32)
cv2.ellipse(pet, (32, 20), (26, 12), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
pet = cv2.GaussianBlur(pet, (0, 0), 1.2)
petc = np.zeros((40, 64, 3), np.float32) + np.array([1.0, 0.95, 0.72], np.float32)
petc *= (0.82 + 0.18 * np.linspace(0, 1, 64, dtype=np.float32))[None, :, None]
atl[930:970, 200:264] = rgba8(petc, pet)
META['atlante']['petalo'] = [0, 0, 64, 40, 200, 930]
dot = np.zeros((32, 32), np.float32); cv2.circle(dot, (16, 16), 9, 1.0, -1, cv2.LINE_AA); dot = cv2.GaussianBlur(dot, (0, 0), 3.0)
atl[930:962, 280:312] = rgba8(np.ones((32, 32, 3), np.float32), dot / dot.max())
META['atlante']['polvere'] = [0, 0, 32, 32, 280, 930]
META['atlante'].update(W=AW, H=AH, file='rovine_vicino.webp')
META['atlante']['size'] = salva_webp(atl, 'rovine_vicino.webp', q=92)

# erba e fiori che si piegano: maschera dei ciuffi bassi nei gruppi vicini
erba = (((h > 42) & (h < 115) & (s > 0.3) & (v > 0.35)) | ((h > 40) & (h < 70) & (s > 0.5) & (v > 0.6))).astype(np.float32)
zona_e = np.maximum(poligono(P.shape, [(0, 560), (520, 600), (520, 722), (0, 722)]), poligono(P.shape, [(1168, 590), (1672, 560), (1672, 722), (1168, 722)]))
erba = cv2.dilate(erba * zona_e * np.maximum(sx, dx), np.ones((5, 5), np.uint8))
alt = np.clip((Y_BORDO - yy) / 90, 0, 1) ** 1.1
we = cv2.GaussianBlur(erba * alt, (0, 0), 2.0)
we = np.concatenate([we[:, EL:0:-1], we, we[:, -2:-ER - 2:-1]], 1)
oute = np.zeros((AH, AW), np.float32)
for nome in ['sinistra', 'destra']:
    x0, y0, x1, y1, ox, oy = META['atlante'][nome]
    oute[oy:oy + y1 - y0, ox:ox + x1 - x0] = we[y0:y1, x0 + EL:x1 + EL]
oute = cv2.resize(oute, (AW // 2, AH // 2), interpolation=cv2.INTER_AREA)
oute = np.clip(oute / max(oute.max(), 1e-3), 0, 1)
META['atlante']['erba'] = 'rovine_vicino_erba.webp'
salva_webp(np.repeat(oute[..., None], 3, -1), 'rovine_vicino_erba.webp', q=90)
json.dump(META, open('rov_meta.json', 'w'), indent=1, default=float)
print(json.dumps({k: (v if k != 'atlante' else {kk: vv for kk, vv in v.items()}) for k, v in META.items()}, default=float))
