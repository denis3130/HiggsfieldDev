from comune import *
P = carica('sfondo-rovine.png'); Hh, Ww = P.shape[:2]
P8 = (P * 255).astype(np.uint8)
h, s, v = hsv(P)
R_, G_, B_ = P[..., 0], P[..., 1], P[..., 2]
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
# contorno della montagna e dei ruderi alti (tracciato a mano), sopra è cielo
CIELO_LINEA = [(0,70),(22,72),(24,100),(40,98),(42,92),(86,92),(88,150),(150,150),(160,168),(250,180),(258,232),(262,262),(300,270),(320,252),(345,232),(370,200),(395,162),(430,128),(470,100),(500,100),(530,78),(560,85),(600,70),(650,58),(690,38),(720,35),(760,55),(800,70),(850,95),(880,118),(905,140),(940,138),(965,110),(1000,72),(1040,48),(1060,38),(1100,30),(1140,40),(1210,58),(1225,80),(1260,104),(1290,110),(1316,126),(1320,98),(1354,98),(1358,138),(1366,146),(1372,134),(1382,138),(1386,148),(1416,148),(1422,166),(1430,198),(1442,214),(1470,170),(1500,140),(1530,118),(1560,95),(1590,60),(1620,40),(1650,25),(1672,20)]
rough = poligono(P.shape, [(0, -5)] + CIELO_LINEA + [(Ww, -5)])
m = np.full((Hh, Ww), cv2.GC_PR_BGD, np.uint8)
m[rough > 0.5] = cv2.GC_PR_FGD
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
m[cv2.erode((rough > 0.5).astype(np.uint8), k) > 0] = cv2.GC_FGD
# aperture degli archi: cielo probabile dove è azzurro o bianco-azzurro
APERTURE = [
  [(48,236),(70,222),(95,218),(118,232),(120,330),(48,330)],            # arco sinistro, parte alta
  [(1405,300),(1425,268),(1450,256),(1445,420),(1405,420)],             # arco destro, a sinistra dello stendardo
  [(1505,250),(1540,262),(1548,420),(1505,420)],                        # arco destro, a destra dello stendardo
  [(1565,225),(1590,215),(1610,230),(1612,330),(1565,330)],             # secondo arco destro
]
cielo_col = ((B_ > R_ + 0.12) & (h > 190) & (h < 235) & (v > 0.6)) | ((s < 0.18) & (v > 0.88) & (B_ >= R_ - 0.01))
for ap in APERTURE:
    pm = poligono(P.shape, ap) > 0.5
    m[pm & cielo_col] = cv2.GC_PR_FGD
    m[pm & ~cielo_col] = cv2.GC_PR_BGD
m[(yy > 470)] = cv2.GC_BGD
bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
cv2.grabCut(cv2.cvtColor(P8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
cielo = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)
# pulizia: componenti piccole
n, lab, st, _ = cv2.connectedComponentsWithStats((cielo > 0.5).astype(np.uint8))
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 150: cielo[lab == i] = 0
inv = (cielo < 0.5).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 60: cielo[lab == i] = 1
np.save('rov_cielo.npy', cielo)
out = P8.copy()
cnts, _ = cv2.findContours((cielo > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(out, cnts, -1, (255, 0, 255), 1)
cv2.polylines(out, [np.array(CIELO_LINEA, np.int32)], False, (255, 255, 0), 1)
salva_png(out, 'dbg_rov_cielo.png')
