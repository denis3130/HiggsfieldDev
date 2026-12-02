from comune import *
P = carica('sfondo-cascata.png')
Hh, Ww = P.shape[:2]
P8 = (P * 255).astype(np.uint8)

ORIZZ = [(0,190),(60,186),(120,182),(150,178),(175,160),(200,150),(225,135),(250,122),(275,113),(300,107),(330,99),(350,88),(375,78),(400,69),(420,62),(440,57),(460,57),(480,64),(500,76),(520,90),(545,103),(570,110),(590,116),(610,122),(630,129),(650,140),(665,152),(680,170),(700,178),(735,188),(750,198),(770,213),(790,223),(810,230),(840,252),(870,261),(900,263),(950,262),(1000,261),(1050,257),(1100,252),(1150,247),(1165,246),(1168,228),(1180,214),(1195,212),(1210,216),(1220,228),(1222,240),(1240,236),(1250,224),(1262,210),(1275,197),(1290,189),(1310,179),(1330,171),(1350,159),(1365,149),(1385,128),(1400,116),(1420,108),(1440,99),(1455,96),(1470,101),(1490,111),(1510,120),(1530,130),(1555,137),(1575,141),(1600,151),(1625,163),(1650,170),(1672,176)]

def maschera_sopra(linea, shape):
    pts = [(0,-5)] + [(x, y) for x, y in linea] + [(shape[1], -5)]
    return poligono(shape, pts)

def grabcut(img8, rough, banda, iters=6):
    """rough: 1 = primo piano (dentro). banda: px di incertezza attorno al bordo."""
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*banda+1, 2*banda+1))
    r = (rough > 0.5).astype(np.uint8)
    dentro = cv2.erode(r, k); fuori = 1 - cv2.dilate(r, k)
    m = np.full(r.shape, cv2.GC_PR_BGD, np.uint8)
    m[r == 1] = cv2.GC_PR_FGD
    m[dentro == 1] = cv2.GC_FGD
    m[fuori == 1] = cv2.GC_BGD
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(img8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    return ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)

if __name__ == '__main__':
    rough = maschera_sopra(ORIZZ, P.shape)
    cielo = grabcut(P8, rough, 14)
    # pulizia: tieni la componente connessa al bordo alto, chiudi i buchi piccoli
    n, lab = cv2.connectedComponents((cielo > 0.5).astype(np.uint8))
    top = set(np.unique(lab[0][lab[0] > 0]))
    cielo = np.isin(lab, list(top)).astype(np.float32)
    inv = (1 - cielo).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 400: cielo[lab == i] = 1
    np.save('cas_cielo.npy', cielo)
    out = P8.copy()
    cnts, _ = cv2.findContours((cielo > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(out, cnts, -1, (255, 0, 255), 1)
    cv2.polylines(out, [np.array(ORIZZ, np.int32)], False, (255, 255, 0), 1)
    salva_png(out, 'dbg_cas_cielo.png')
