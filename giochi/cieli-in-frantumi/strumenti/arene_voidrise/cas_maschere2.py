from comune import *
from cas_maschere import P, P8, grabcut, ORIZZ
Hh, Ww = P.shape[:2]
h, s, v = hsv(P)

# --- cielo: grabcut + labbro della cascata a mano ---
cielo = np.load('cas_cielo.npy')
LABBRO = [(842,256),(850,255),(900,253),(950,254),(1000,252),(1050,250),(1100,249),(1150,248),(1168,246),(1222,239),(1235,234),(1250,229)]
xs = np.arange(Ww)
lx = np.array([p[0] for p in LABBRO], float); ly = np.array([p[1] for p in LABBRO], float)
yl = np.interp(xs, lx, ly)
for x in range(842, 1236):
    col = cielo[:, x]
    # sopra il labbro: cielo (tranne il tempietto), sotto: acqua
    top = int(np.floor(yl[x]))
    col[top:] = 0
    if not (1160 <= x <= 1225):
        col[:top] = 1
    cielo[:, x] = col
# il tempietto resta com'era (grabcut lo ha già separato)
np.save('cas_cielo2.npy', cielo)

# --- foglie volanti (gialle-verdi, piccole, staccate) ---
gialla = ((h > 40) & (h < 80) & (s > 0.45) & (v > 0.55)).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(gialla)
foglie = np.zeros_like(gialla)
ZONE_ARIA = poligono(P.shape, [(330,470),(700,470),(1150,700),(1240,700),(1250,330),(1672,330),(1672,640),(1360,640),(1300,700),(1240,725),(330,725)])
for i in range(1, n):
    x, y, w, hh, a = st[i]
    cx, cy = cen[i]
    if 8 <= a <= 700 and max(w, hh) < 60 and ZONE_ARIA[int(cy), int(cx)] > 0.5:
        foglie[lab == i] = 1
foglie = cv2.dilate(foglie, np.ones((5, 5), np.uint8))
print('foglie trovate', cv2.connectedComponentsWithStats(foglie)[0] - 1)
np.save('cas_foglie.npy', foglie.astype(np.float32))

# --- gruppo di sinistra: colonna, asta, sassi, erba (grabcut) ---
FUORI_SX = [(0,20),(60,25),(110,35),(145,58),(185,75),(193,150),(210,190),(213,232),(160,237),(146,242),(146,580),(175,598),(242,608),(262,636),(342,636),(348,734),(0,734)]
rough = poligono(P.shape, FUORI_SX)
k = np.zeros(P.shape[:2], np.uint8)
m = np.full(P.shape[:2], cv2.GC_BGD, np.uint8)
m[rough > 0.5] = cv2.GC_PR_FGD
for (x0, y0, x1, y1) in [(28,75,112,690),(20,70,100,135),(100,102,160,140),(115,645,222,698),(0,680,150,730)]:
    m[y0:y1, x0:x1] = cv2.GC_FGD
bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
cv2.grabCut(cv2.cvtColor(P8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
sx = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)
# erba sottile: verde-gialla dentro il poligono, vicino al bordo
erba = ((h > 45) & (h < 110) & (s > 0.3) & (v > 0.35)).astype(np.float32) * poligono(P.shape, [(140,600),(350,620),(350,734),(0,734),(0,600)])
sx = np.maximum(sx, erba)
# stendardo rosso
R_, G_, B_ = P[..., 0], P[..., 1], P[..., 2]
rosso = (((h < 26) | (h > 330)) & (s > 0.3) & (v > 0.2) & (R_ > G_ + 0.1)).astype(np.float32)
BAND = [(80,155),(205,160),(235,260),(275,380),(335,470),(350,552),(300,552),(200,480),(130,430),(105,330),(82,230),(72,170)]
band = rosso * poligono(P.shape, BAND)
band = cv2.morphologyEx(band, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
n_, lab_, st_, _ = cv2.connectedComponentsWithStats((band > 0.5).astype(np.uint8))
for i in range(1, n_):
    if st_[i, cv2.CC_STAT_AREA] < 20: band[lab_ == i] = 0
np.save('cas_sx.npy', sx); np.save('cas_band.npy', band)

# --- gruppo di destra: lanterna, sassi, erba ---
FUORI_DX = [(1350,640),(1440,628),(1500,596),(1512,560),(1555,520),(1620,520),(1665,556),(1672,566),(1672,734),(1345,734)]
rough = poligono(P.shape, FUORI_DX)
m = np.full(P.shape[:2], cv2.GC_BGD, np.uint8)
m[rough > 0.5] = cv2.GC_PR_FGD
for (x0, y0, x1, y1) in [(1545,545,1640,700),(1575,528,1600,545),(1520,580,1660,595),(1500,700,1660,728)]:
    m[y0:y1, x0:x1] = cv2.GC_FGD
cv2.grabCut(cv2.cvtColor(P8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
dx = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)
erba = ((h > 45) & (h < 110) & (s > 0.3) & (v > 0.35)).astype(np.float32) * rough
dx = np.maximum(dx, erba)
np.save('cas_dx.npy', dx)

out = P8.copy()
for msk, col in [(cielo, (255,0,255)), (sx, (255,255,0)), (band, (0,255,0)), (dx, (255,255,0)), (foglie, (255,0,0))]:
    cnts, _ = cv2.findContours((msk > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(out, cnts, -1, col, 1)
salva_png(out, 'dbg_cas_masch.png')
