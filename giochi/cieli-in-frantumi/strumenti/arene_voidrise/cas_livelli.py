import json
from comune import *
from cas_maschere import ORIZZ
P = carica('sfondo-cascata.png'); Hh, Ww = P.shape[:2]
cielo = np.load('cas_cielo2.npy'); sx = np.load('cas_sx.npy'); band = np.load('cas_band.npy')
dx = np.load('cas_dx.npy'); fo = np.load('cas_foglie.npy')
S = np.load('cas_S.npy'); al = np.load('cas_nuv_al.npy'); C = np.load('cas_nuv_C.npy')
top_strato = np.load('strato_top.npy').astype(np.float32)
META = {}
xs = np.arange(Ww, dtype=np.float32)
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
Y_BORDO = 725.5                       # bordo del pavimento nel dipinto

# linea del cielo liscia (per x) dalla maschera del cielo; dietro la colonna si prolunga
sky_y = np.array([np.argmin(cielo[:, x] > 0.5) for x in range(Ww)], np.float32)
orz = np.interp(xs, [p[0] for p in ORIZZ], [p[1] for p in ORIZZ]).astype(np.float32)
sky_y[:150] = np.interp(xs[:150], [0, 150], [188, orz[150]])
# confine monti / rupi
B = top_strato.copy()
B[xs >= 625] = sky_y[xs >= 625]
t = np.clip((xs - 625) / 60, 0, 1)
B = np.where((xs >= 625) & (xs < 685), top_strato * (1 - t) + np.minimum(sky_y, top_strato) * t, B)
B[xs >= 685] = sky_y[xs >= 685]
B = cv2.GaussianBlur(B[None], (0, 0), 3)[0]
np.save('cas_B.npy', B); np.save('cas_skyy.npy', sky_y)

sx[int(Y_BORDO) + 1:] = 0; dx[int(Y_BORDO) + 1:] = 0
hh_, ss_, vv_ = hsv(P)
# fili d'erba e foglie attaccati alle cose vicine (entro 6 px) che le maschere hanno lasciato fuori: vanno nelle carte
vivo = (((hh_ > 38) & (hh_ < 95) & (ss_ > 0.42) & (vv_ > 0.5)) | (((hh_ < 30) | (hh_ > 330)) & (ss_ > 0.35)))
for m in (sx, dx):
    att = vivo & (cv2.dilate(m, np.ones((13, 13), np.uint8)) > 0.5) & (m < 0.5) & (band < 0.5) & (yy > 380) & (yy < Y_BORDO)
    m[att] = 1
props = np.maximum(np.maximum(sx, band), dx)
# il fondale esclude le cose vicine più 2 px (antialias); attorno allo stendardo, che ondeggia, un po' di più
props_d = np.maximum(cv2.dilate(props, np.ones((5, 5), np.uint8)), cv2.dilate(band, np.ones((9, 9), np.uint8)))
foglie_d = cv2.dilate(fo, np.ones((5, 5), np.uint8))
nonsky = 1 - cielo

def premol(rgb, a):  # sbava il colore sotto l'alfa
    return sbava(rgb, a)

def alfa_bordo(m, dil=1, sf=0.8):
    m = cv2.dilate(m.astype(np.float32), np.ones((2 * dil + 1, 2 * dil + 1), np.uint8)) if dil else m.astype(np.float32)
    return np.clip(cv2.GaussianBlur(m, (0, 0), sf), 0, 1)

def rgba8(rgb, a):
    return np.concatenate([np.clip(rgb, 0, 1), np.clip(a, 0, 1)[..., None]], -1)

# ---------------- 1) cielo fermo (liscio, piccolo) ----------------
E = 420
riga0 = S[:6].mean(0)
liscia = cv2.GaussianBlur(riga0[None], (0, 0), 90)[0]
Z = np.array([0.05, 0.40, 0.88], np.float32)
ext = np.zeros((E, Ww, 3), np.float32)
for i in range(E):
    k = (E - i) / E                     # 1 in cima all'estensione, 0 al bordo del dipinto
    base = riga0 * max(0.0, 1 - k * 8) + liscia * min(1.0, k * 8)
    ext[i] = base * (1 - 0.8 * k ** 0.9) + Z * 0.8 * k ** 0.9
cielo_t = np.concatenate([ext, S], 0)
cielo_t = cv2.GaussianBlur(cielo_t, (0, 0), 2)
cielo_s = cv2.resize(cielo_t, (Ww // 4, (Hh + E) // 4), interpolation=cv2.INTER_AREA)
META['cielo'] = dict(file='cascata_cielo.webp', px0=0, px1=Ww, py0=-E, py1=Hh, size=salva_webp(cielo_s, 'cascata_cielo.webp', q=90))

# ---------------- 2) nuvole (rgba, scorrono) ----------------
zona = (cielo > 0.5) & (props_d < 0.5) & (foglie_d < 0.5)
a0 = al * zona
dist = cv2.distanceTransform(zona.astype(np.uint8), cv2.DIST_L2, 5)     # distanza dal bordo coperto (dentro il cielo)
# dove la nuvola è coperta (dalle rupi o dalle cose vicine) continua sfumando dentro la parte coperta: con la camera
# di riferimento non si vede, quando la camera si sposta compare una nuvola che svanisce, mai un taglio netto
pmz = push_pull(np.concatenate([C * a0[..., None], a0[..., None]], -1), zona.astype(np.float32))
dist_in = cv2.distanceTransform((~zona).astype(np.uint8), cv2.DIST_L2, 5)
dec = np.clip(1 - dist_in / 70, 0, 1) ** 1.5
a_ext = np.clip(pmz[..., 3], 0, 1) * dec
c_ext = np.clip(pmz[..., :3] / np.maximum(pmz[..., 3:4], 1e-3), 0, 1)
a_f = np.where(zona, a0, a_ext)
c_f = np.where(zona[..., None], C, c_ext)
Yb = 440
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
META['nuvole'] = dict(file='cascata_nuvole.webp', px0=0, px1=Ww, py0=-ET, py1=Yb, size=salva_webp(nv, 'cascata_nuvole.webp', q=88))

# ---------------- 3) monti (a sinistra, dietro la rupe) ----------------
X1m = 800
vis = (nonsky > 0.5) & (yy < B[None, :]) & (xx < 700) & (props_d < 0.5) & (foglie_d < 0.5)
reg = (yy >= sky_y[None, :] - 0.5) & (yy < B[None, :] + 110) & (xx < 760)
reg = reg | ((xx < 160) & (yy >= 185) & (yy < 640))
DON_SX = np.clip((xx - 110) / 70, 0, 1) * (xx < 352)
specchio_sx = lambda Y, X: (Y, 704 - X)
rgb_m = riempi_dettaglio(P, vis, [(DON_SX, specchio_sx)])
a_m = alfa_bordo(reg & (nonsky > 0.5), 1, 0.8)
# dietro la colonna (x < 150, mai visto nel dipinto) la cresta scende piano e sfuma nella foschia del sole
cresta = np.interp(xs, [0, 60, 120, 175], [250, 226, 206, 186]).astype(np.float32)
foschia = np.clip((yy - cresta[None, :] + 30) / 110, 0, 1) ** 1.4
w_soft = np.clip((175 - xx) / 40, 0, 1)
a_m = a_m * (1 - w_soft) + np.minimum(a_m, foschia) * w_soft
a_m[yy > 640] = 0
a_m[:, 700:760] *= np.clip((760 - xs[700:760]) / 60, 0, 1)[None]
Ym0, Ym1 = 40, 660
mt = rgba8(sbava(rgb_m, a_m)[Ym0:Ym1, :X1m], a_m[Ym0:Ym1, :X1m])
META['monti'] = dict(file='cascata_monti.webp', px0=0, px1=X1m, py0=Ym0, py1=Ym1, size=salva_webp(mt, 'cascata_monti.webp', q=90))

# ---------------- 4) rupi e cascata ----------------
Yr0, Yr1 = 80, 1200
EXT = Yr1 - Hh
reg_r = (nonsky > 0.5) & (yy >= B[None, :] - 0.5)
pav = yy >= Y_BORDO - 0.5
buchi = (props_d > 0.5) | (foglie_d > 0.5) | pav
vis_r = reg_r & ~buchi
rgb_full = np.concatenate([P, np.zeros((EXT, Ww, 3), np.float32)], 0)
w_full = np.concatenate([vis_r.astype(np.float32), np.zeros((EXT, Ww), np.float32)], 0)
w_full[:Hh][(xx < 200) & (yy > 500) & ~vis_r] = 0
Ht = Hh + EXT
yyt, xxt = np.mgrid[0:Ht, 0:Ww].astype(np.float32)
DON_DX = (xxt > 1338).astype(np.float32)
rgb_d = riempi_dettaglio(rgb_full, w_full, [(np.clip((xxt - 80) / 70, 0, 1) * (xxt < 352), lambda Y, X: (Y, 704 - X)), (DON_DX, lambda Y, X: (Y, 2676 - X))], forza=0.9)
rgb_r = push_pull(rgb_full, w_full)
k_d = np.clip((Y_BORDO - 8 - yyt) / 14, 0, 1)[..., None]        # il dettaglio solo sopra il bordo del pavimento
rgb_r = rgb_d * k_d + rgb_r * (1 - k_d)
# la nebbia sotto il bordo: sfuma verso il colore medio della nebbia (niente macchie)
nebbia_col = P[690:722].reshape(-1, 3).mean(0)
yyf = np.arange(Hh + EXT, dtype=np.float32)[:, None, None]
kk = np.clip((yyf - Y_BORDO) / 220, 0, 1)
rgb_r = rgb_r * (1 - 0.55 * kk) + nebbia_col[None, None] * 0.55 * kk
a_r0 = alfa_bordo(reg_r, 1, 0.8)
sin_basso = np.clip((yy - 520) / 70, 0, 1) * np.clip((200 - xx) / 60, 0, 1)
a_r0 = np.maximum(a_r0, sin_basso)
a_r = np.concatenate([a_r0, np.ones((EXT, Ww), np.float32)], 0)
a_r[int(Y_BORDO) - 5:] = 1
rp = rgba8(sbava(rgb_r, a_r)[Yr0:Yr1], a_r[Yr0:Yr1])
META['rupi'] = dict(file='cascata_rupi.webp', px0=0, px1=Ww, py0=Yr0, py1=Yr1, size=salva_webp(rp, 'cascata_rupi.webp', q=92))
np.save('cas_rupi_rgba.npy', rp)

# ---------------- 5) maschere per l'animazione (metà risoluzione dello strato rupi) ----------------
mk = cv2.resize(np.asarray(Image.open(A + 'cascata_mask.png').convert('L'), np.float32) / 255, (Ww, Hh), interpolation=cv2.INTER_LINEAR)
labbro = np.interp(xs, [672, 850, 1000, 1150, 1222, 1250], [256, 255, 252, 248, 239, 229])
entra = np.clip((yy - labbro[None, :] - 4) / 26, 0, 1)
acqua = mk * entra * (yy < Y_BORDO)
# schiuma: parte bassa della cascata e nebbia sotto
schiuma = np.clip((yy - 520) / 120, 0, 1) * np.clip((700 - yy) / 60, 0, 1) * cv2.GaussianBlur(mk, (0, 0), 25)
schiuma = np.clip(schiuma * 1.6, 0, 1)
# nebbia dipinta che respira: zona bassa e chiara
lum = P.mean(-1)
neb = np.clip((yy - 430) / 120, 0, 1) * np.clip((lum - 0.55) / 0.25, 0, 1) * vis_r * (yy < Y_BORDO - 2)
neb = cv2.GaussianBlur(neb.astype(np.float32), (0, 0), 6)
mm = np.stack([acqua, schiuma, neb], -1)
mm = np.concatenate([mm, np.zeros((EXT, Ww, 3), np.float32)], 0)[Yr0:Yr1]
mm[Hh - Yr0 - 40:, :, 2] = np.maximum(mm[Hh - Yr0 - 40:, :, 2], 0)
mm_s = cv2.resize(mm, (Ww // 2, (Yr1 - Yr0) // 2), interpolation=cv2.INTER_AREA)
META['maschere'] = dict(file='cascata_maschere.webp', size=salva_webp(mm_s, 'cascata_maschere.webp', q=90))

# ---------------- 6) atlante delle cose vicine ----------------
band_d = cv2.dilate(band, np.ones((5, 5), np.uint8)) > 0.5
col_sotto = band_d & (xx < 145) & (yy < 470) & (yy > 150)
sx_g = (sx > 0.5) & ~band_d | col_sotto
a_sx = alfa_bordo(sx_g, 0, 0.7)
rgb_sx = P.copy()
rossi = ((hh_ < 30) | (hh_ > 330)) & (ss_ > 0.3)
vis_c = (sx > 0.5) & ~band_d & ~rossi
rgb_sx = np.where(col_sotto[..., None], push_pull(P, vis_c.astype(np.float32)), rgb_sx)
a_b = alfa_bordo(band > 0.5, 0, 0.7)
a_dx = alfa_bordo(dx > 0.5, 0, 0.7)
# foglia dipinta (per le foglie che volano)
fx0, fy0, fx1, fy1 = 1500, 450, 1545, 482
# la colonna esce dal quadro a sinistra: si completa a specchio (fino a 22 px fuori), la lanterna e l'erba a destra
EL, ER = 40, 64
def estendi(rgb, a, x0, x1, sinistra):
    rng = np.random.default_rng(5)
    rum = cv2.GaussianBlur(rng.standard_normal((Hh, 1)).astype(np.float32), (0, 0), 4)[:, 0] * 14
    yv = np.arange(Hh, dtype=np.float32)
    if sinistra:
        r2 = np.concatenate([rgb[:, EL:0:-1], rgb], 1); a2 = np.concatenate([a[:, EL:0:-1], a], 1)
        xv = np.arange(-EL, Ww, dtype=np.float32)
        # fusto e capitello: spigolo dritto 16 px fuori dal quadro; il piede con l'erba arriva fino a 38 px, a scivolo
        lim = -16 - 22 * np.clip((yv - 600) / 110, 0, 1) + np.where(yv > 600, rum, 0) * np.clip((yv - 600) / 60, 0, 1)
        taglio = np.clip((xv[None, :] - lim[:, None]) / 1.5, 0, 1)
        return r2, a2 * taglio
    r2 = np.concatenate([rgb, rgb[:, -2:-ER - 2:-1]], 1); a2 = np.concatenate([a, a[:, -2:-ER - 2:-1]], 1)
    xv = np.arange(0, Ww + ER, dtype=np.float32)
    # erba e sassi a destra della lanterna: il ciuffo si abbassa verso l'esterno fino al bordo del pavimento
    alto = Y_BORDO - (60 + rum[None, :1] * 0) * np.clip((Ww + ER - 10 - xv) / (ER + 20), 0, 1) ** 1.4
    alto = alto + (np.abs(rum[(np.arange(Ww + ER) % Hh)]) * 0.6)[None, :]
    taglio = np.clip((yv[:, None] - alto) / 5, 0, 1)
    taglio = np.where(xv[None, :] < Ww - 20, 1.0, taglio)
    return r2, a2 * taglio
rgb_sxe, a_sxe = estendi(rgb_sx, a_sx, 0, 352, True)
rgb_dxe, a_dxe = estendi(P, a_dx, 1338, 1672, False)
pezzi = {
    'colonna': (-EL, 26, 352, 738, rgb_sxe, a_sxe, EL),
    'stendardo': (76, 150, 352, 554, P, a_b, 0),
    'lanterna': (1338, 512, 1672 + ER, 738, rgb_dxe, a_dxe, 0),
}
AW, AH = 1024, 740
atl = np.zeros((AH, AW, 4), np.float32)
pos = {'colonna': (0, 0), 'stendardo': (400, 0), 'lanterna': (400, 412)}
for nome, (x0, y0, x1, y1, rgb, a, off) in pezzi.items():
    ox, oy = pos[nome]
    sub = rgba8(sbava(rgb[y0:y1, x0 + off:x1 + off], a[y0:y1, x0 + off:x1 + off]), a[y0:y1, x0 + off:x1 + off])
    atl[oy:oy + (y1 - y0), ox:ox + (x1 - x0)] = sub
    META.setdefault('atlante', {})[nome] = dict(px0=x0, py0=y0, px1=x1, py1=y1, ax=ox, ay=oy)
# foglia
fa = ((hsv(P)[0] > 40) & (hsv(P)[0] < 80) & (hsv(P)[1] > 0.4))[fy0:fy1, fx0:fx1].astype(np.float32)
fa = cv2.GaussianBlur(fa, (0, 0), 0.6)
ox, oy = 820, 412
atl[oy:oy + (fy1 - fy0), ox:ox + (fx1 - fx0)] = rgba8(sbava(P[fy0:fy1, fx0:fx1], fa), fa)
META['atlante']['foglia'] = dict(px0=fx0, py0=fy0, px1=fx1, py1=fy1, ax=ox, ay=oy)
META['atlante']['W'] = AW; META['atlante']['H'] = AH
META['atlante']['file'] = 'cascata_vicino.webp'
META['atlante']['size'] = salva_webp(atl, 'cascata_vicino.webp', q=92)
json.dump(META, open('cas_meta.json', 'w'), indent=1, default=float)
print(json.dumps(META, indent=1, default=float))
