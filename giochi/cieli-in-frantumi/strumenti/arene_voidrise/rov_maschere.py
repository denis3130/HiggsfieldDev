from comune import *
P = carica('sfondo-rovine.png'); Hh, Ww = P.shape[:2]
P8 = (P * 255).astype(np.uint8)
h, s, v = hsv(P)
R_, G_, B_ = P[..., 0], P[..., 1], P[..., 2]
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
cielo = np.load('rov_cielo.npy')
Y_BORDO = 722.0

def gc(env, fg_boxes, bg_polys=(), fg_polys=(), iters=8, prob_bg_col=None, aperture=()):
    m = np.full((Hh, Ww), cv2.GC_BGD, np.uint8)
    m[env > 0.5] = cv2.GC_PR_FGD
    if prob_bg_col is not None:
        m[(env > 0.5) & prob_bg_col] = cv2.GC_PR_BGD
    for (x0, y0, x1, y1) in fg_boxes:
        m[y0:y1, x0:x1] = cv2.GC_FGD
    for fp in fg_polys:
        m[poligono(P.shape, fp) > 0.5] = cv2.GC_FGD
    for bp in bg_polys:
        pm = poligono(P.shape, bp) > 0.5
        m[pm] = cv2.GC_PR_BGD
        if prob_bg_col is not None: m[pm & prob_bg_col] = cv2.GC_BGD
    for ap in aperture:                       # aperture degli archi tracciate a mano: di sicuro fondale
        m[poligono(P.shape, ap) > 0.5] = cv2.GC_BGD
    m[(cielo > 0.5) & (env > 0.5)] = cv2.GC_BGD
    bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
    cv2.grabCut(cv2.cvtColor(P8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    return ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)

blu = (h > 185) & (h < 240) & (s > 0.28) & (B_ > R_ + 0.1)      # cielo, monti lontani, bosco in ombra azzurra
# ---------------- gruppo di sinistra ----------------
ENV_SX = [(0,52),(30,58),(32,86),(96,80),(100,138),(166,138),(178,158),(270,166),(278,228),(282,262),(274,300),(268,330),(266,386),(298,386),(300,492),(332,502),(356,515),(356,446),(434,446),(436,518),(460,524),(462,512),(500,512),(503,640),(512,700),(520,726),(0,726)]
env = poligono(P.shape, ENV_SX)
FG_SX = [(0,100,24,700),(30,95,85,140),(100,150,160,230),(150,230,240,470),(160,170,262,215),(0,240,48,470),(0,470,128,720),(0,690,520,722),(255,392,290,490),(362,456,425,690),(464,524,492,620),(128,500,300,520),(300,520,356,535)]
APERTURE_SX = [
  [(140,560),(160,540),(184,536),(200,548),(208,580),(208,650),(140,650)],      # archi del colonnato (solo dove è azzurro)
  [(232,565),(250,548),(272,548),(286,570),(286,660),(232,660)],
  [(316,580),(330,566),(346,570),(352,600),(352,660),(316,660)],
  [(430,575),(446,560),(460,566),(462,620),(430,620)],
]
O1 = [(53,472),(53,330),(52,300),(55,285),(60,266),(68,252),(77,247),(90,247),(99,252),(107,263),(113,282),(116,300),(114,312),(112,324),(120,332),(121,472)]
FG_SX += [(36,220,152,340)]
sx = gc(env, FG_SX, bg_polys=APERTURE_SX, prob_bg_col=blu, aperture=[O1])
# ---------------- gruppo di destra ----------------
ENV_DX = [(1672,14),(1640,22),(1600,50),(1560,88),(1520,112),(1480,140),(1458,170),(1440,210),(1430,240),(1380,248),(1342,262),(1330,300),(1332,330),(1340,345),(1338,400),(1342,440),(1300,432),(1284,436),(1280,470),(1260,520),(1250,560),(1250,640),(1196,664),(1180,700),(1176,726),(1672,726)]
env = poligono(P.shape, ENV_DX)
FG_DX = [(1350,260,1440,300),(1355,300,1400,450),(1540,140,1610,260),(1548,260,1600,720),(1625,70,1672,720),(1610,90,1625,720),(1290,440,1335,560),(1350,520,1550,720),(1256,560,1350,700),(1200,670,1350,720),(1440,250,1500,470)]
APERTURE_DX = [
  [(1560,226),(1590,214),(1612,230),(1612,340),(1560,340)],                    # secondo arco
  [(1318,560),(1340,532),(1380,530),(1410,560),(1416,640),(1318,640)],         # arco del muro basso
]
O2 = [(1410,472),(1408,380),(1408,345),(1412,328),(1422,316),(1432,308),(1444,302),(1444,472)]
FG_DX += [(1384,236,1444,304),(1500,238,1553,470)]
dx = gc(env, FG_DX, bg_polys=APERTURE_DX, prob_bg_col=blu, aperture=[O2])
for m in (sx, dx):
    n, lab, st, _ = cv2.connectedComponentsWithStats((m > 0.5).astype(np.uint8))
    big = np.argmax(st[1:, cv2.CC_STAT_AREA]) + 1 if n > 1 else 0
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 300: m[lab == i] = 0
    inv = (m < 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 40: m[lab == i] = 1
np.save('rov_sx.npy', sx); np.save('rov_dx.npy', dx)
# ---------------- stendardi ----------------
rosso = ((((h < 22) | (h > 335)) & (s > 0.35) & (v > 0.25)) | ((R_ > G_ + 0.18) & (R_ > B_ + 0.12))).astype(np.float32)
crema = ((s < 0.45) & (v > 0.7) & (R_ > B_ + 0.05)).astype(np.float32)
B_SX = [(168,232),(236,232),(240,262),(232,420),(214,490),(196,480),(176,430),(170,262)]
B_DX = [(1440,262),(1500,250),(1510,280),(1500,470),(1486,505),(1470,480),(1456,440),(1444,300)]
bands = []
for poly in (B_SX, B_DX):
    pm = poligono(P.shape, poly)
    b = (rosso * pm)
    b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    # il disegno chiaro dentro lo stendardo: chiudi i buchi interni
    inv = ((b < 0.5) & (pm > 0.5)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        comp = lab == i
        ys, xs_ = np.where(comp)
        tocca = (cv2.dilate(comp.astype(np.uint8), np.ones((3, 3), np.uint8)) * (pm < 0.5)).any()
        if not tocca or st[i, cv2.CC_STAT_AREA] < 600: b[comp] = 1
    bands.append(b)
np.save('rov_band_sx.npy', bands[0]); np.save('rov_band_dx.npy', bands[1])
out = P8.copy()
for msk, col in [(sx, (255, 0, 255)), (dx, (255, 0, 255)), (bands[0], (0, 255, 0)), (bands[1], (0, 255, 0))]:
    cnts, _ = cv2.findContours((msk > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(out, cnts, -1, col, 1)
salva_png(out, 'dbg_rov_vicino.png')
