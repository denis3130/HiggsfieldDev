"""Braccia in prima persona: forma (forma.py) piu' texture, scritte in assets/braccia/.
Sorgenti: mano e guanto di DJMaesen (CC BY 4.0), pelle dell'avambraccio da Microsoft Rocketbox (MIT), grana della pelle conciata da Poly Haven (CC0).
Uso: python strumenti/mani/braccia.py <dj_firstperson.glb> <mpfb2> <cartella lavoro con dita2k.png, pelle4x.png, dj_firstperson_Image_*.png> <cartella pelli Poly Haven> [solo-texture|solo-forma]"""
import sys, os, math; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.join(QUI, '..')]
import numpy as np, cv2, bpy, esporta, forma
GLB, MP, LAV, PELLI = sys.argv[1:5]; COSA = sys.argv[5] if len(sys.argv) > 5 else ''; OUT = os.path.join(QUI, '..', '..', 'assets', 'braccia'); os.makedirs(OUT, exist_ok=True); L = 2048
def leggi(f, lato=None): a = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; return a if not lato or a.shape[0] == lato else cv2.resize(a, (lato, lato), interpolation=cv2.INTER_CUBIC)
def sf(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def rumore(L, scala, oct=4, seme=0, per=False):
    r = np.random.default_rng(seme); a = np.zeros((L, L), np.float32); k = 1.
    for i in range(oct):
        n = min(L, max(2, int(L / scala * 2 ** i))); q = r.random((n, n), np.float32); q = np.pad(q, 2, mode='wrap') if per else q
        z = cv2.resize(q, (int(L * q.shape[1] / n), int(L * q.shape[0] / n)), interpolation=cv2.INTER_CUBIC); o = (z.shape[0] - L) // 2; a += k * z[o:o + L, o:o + L]; k *= .5
    a -= a.min(); return a / a.max()
def normale(h, forza): gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; return np.stack([-gx * forza, gy * forza], -1)  # y in su (OpenGL): la riga cresce verso il basso
def unisci(n, *d):  # somma delle pendenze
    x = (n[..., :2] * 2 - 1) / np.maximum(n[..., 2:] * 2 - 1, .2)
    for k in d: x = x + k
    z = 1 / np.sqrt(1 + (x ** 2).sum(-1, keepdims=True)); return np.concatenate([x * z, z], -1) * .5 + .5
srgb = lambda *c: np.array(c, np.float32) / 255
def piastra(f, periodo, ruota=False): a = leggi(f); a = cv2.resize(a, (periodo, periodo), interpolation=cv2.INTER_AREA if periodo < a.shape[0] else cv2.INTER_CUBIC); a = np.rot90(a) if ruota else a; return np.tile(a, (L // periodo + 1, L // periodo + 1, 1))[:L, :L]


def guanto():
    col = leggi(f'{LAV}/dj_firstperson_Image_0.png', L); nor = leggi(f'{LAV}/dj_firstperson_Image_2.png', L); orm = leggi(f'{LAV}/dj_firstperson_Image_1.png', L); d = leggi(f'{LAV}/dita2k.png'); col[:d.shape[0], :d.shape[1]] = d
    piccolo = leggi(f'{LAV}/dj_firstperson_Image_0.png'); sat = piccolo.max(-1) - piccolo.min(-1); p = ((sat > .10) & (piccolo[..., 0] > .22)).astype(np.uint8); p[:, 735:] = 0; p[440:] = 0; p = cv2.morphologyEx(p, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)); p = cv2.morphologyEx(p, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)); PEL = sf(cv2.resize(p.astype(np.float32), (L, L), interpolation=cv2.INTER_LINEAR), 1.5)
    n1, n2, n3 = rumore(L, 420, 5, 1), rumore(L, 60, 4, 2), rumore(L, 5, 2, 3)
    # ---- pelle conciata: disegno dell'originale (molto scuro) piu' grana vera
    g_c = piastra(f'{PELLI}/brown_leather_albedo_1k.jpg', 1024).mean(-1); g_n = piastra(f'{PELLI}/brown_leather_nor_gl_1k.jpg', 1024); gr_n = piastra(f'{PELLI}/fabric_leather_02_nor_gl_1k.jpg', 1024); gr_c = piastra(f'{PELLI}/fabric_leather_02_diff_1k.jpg', 1024).mean(-1)
    lum = np.clip(col.mean(-1) / .17, 0, 1.4); nx, ny = nor[..., 0] * 2 - 1, nor[..., 1] * 2 - 1; curva = cv2.Sobel(sf(nx, 1.6), cv2.CV_32F, 1, 0) - cv2.Sobel(sf(ny, 1.6), cv2.CV_32F, 0, 1); cresta = np.clip(curva * .9, 0, 1); valle = np.clip(-curva * .9, 0, 1)
    grana = np.clip((g_c - sf(g_c, 12)) * 7, -.35, .35); vena = np.clip((gr_c - sf(gr_c, 18)) * 3.2, -.3, .45)
    usura = np.clip(cresta * (.5 + .9 * n2) + np.clip(lum - .55, 0, 1) * .55 * (.4 + n1) + np.clip(vena, 0, 1) * .55 * n1, 0, 1)
    c = srgb(50, 48, 47) * (.70 + .22 * lum + .30 * (n1 - .5) + .55 * grana + .25 * vena)[..., None]; c = c * (1 - usura[..., None] * .75) + srgb(118, 110, 102) * usura[..., None] * .75; c *= (1 - .55 * valle)[..., None]
    c += srgb(26, 17, 8) * np.clip(n1 - .55, 0, 1)[..., None] * .5  # polvere bruna
    rc = np.clip(.60 + .10 * (n1 - .5) - .30 * grana - .17 * usura + .16 * valle, .3, .9); ao = orm[..., 0].copy(); dett = [(g_n[..., :2] * 2 - 1) * .85, (gr_n[..., :2] * 2 - 1) * .55]
    # ---- polsino e cinturino: zona libera in basso a sinistra (la vecchia manica)
    x0, y0, x1, y1 = [int(round(v * L)) for v in (.012, .012, .540, .560)]; H = y1 - y0; R0 = lambda v: L - y0 - v * H  # riga della texture per la quota v della zona
    Z = np.zeros((L, L), bool); Z[int(R0(1.02)) - 6:L, 0:x1 + 14] = True; nor[Z] = [.5, .5, 1]; ao[Z] = 1; lum[Z] = .45
    c[Z] = (srgb(52, 50, 48) * (.80 + .40 * (n1 - .5) + .55 * grana + .35 * vena)[..., None])[Z]; us = np.clip(vena * 1.1 * (.3 + n1), 0, 1); c[Z] = (c * (1 - us[..., None] * .6) + srgb(116, 108, 99) * us[..., None] * .6)[Z]; rc[Z] = np.clip(.60 + .10 * (n1 - .5) - .3 * grana - .12 * us, .3, .9)[Z]
    h = np.zeros((L, L), np.float32); X, Y = np.meshgrid(np.arange(L, dtype=np.float32), np.arange(L, dtype=np.float32)); filo = np.zeros((L, L), np.float32); solco = np.zeros((L, L), np.float32)
    def cucitura(v, passo=15., largo=3.2, amp=0., u0=0., u1=1.):  # punti in rilievo lungo la riga v, dentro un solco
        y = R0(v) + amp * np.sin(X / 90.); dy = Y - y; s = (X % passo) / passo; t = np.clip(1 - (np.abs(s - .5) / .36) ** 4, 0, 1) * np.exp(-(dy / largo) ** 2); m = ((X > x0 - 8 + (x1 - x0) * u0) & (X < x0 + (x1 - x0) * u1 + 8)).astype(np.float32); filo[:] = np.maximum(filo, t * m); solco[:] = np.maximum(solco, np.exp(-(dy / (largo * 2.6)) ** 2) * m)
    cucitura(.085 * .40 / .40 * .40); cucitura(.115 * .40); cucitura(.760 * .40); cucitura(.44 + .30 * .115, u1=.955); cucitura(.44 + .30 * .885, u1=.955)
    bordo = np.exp(-((Y - R0(.815 * .40)) / 9.) ** 2) * Z  # orlo ripiegato, consumato
    # increspature del polsino, piu' forti dove il cinturino lo stringe
    pieghe = (rumore(L, 210, 3, 9) - .5) * Z; q = cv2.resize(rumore(L, 260, 3, 11), (L // 3, L)); q = np.tile(q, (1, 4))[:, :L]; pieghe = pieghe + (q - .5) * .8 * Z
    h += filo * 1.2 - solco * .9 + pieghe * 9.; h = sf(h, .8); dett.append(normale(h, 1.5) * Z[..., None]); c = c * (1 - solco[..., None] * .35) ; c = c * (1 - filo[..., None] * .8) + srgb(108, 101, 92) * filo[..., None] * .8; b = np.clip(bordo * (.35 + .8 * n2), 0, 1)[..., None]; c = c * (1 - b * .7) + srgb(128, 119, 108) * b * .7; ao = ao * (1 - solco * .35)
    # interno del polsino e rovescio del cinturino: camoscio piu' chiaro e opaco
    I = np.zeros((L, L), np.float32); I[int(R0(.40)):int(R0(.86 * .40)), :x1 + 14] = 1; I[int(R0(1.0)):int(R0(.775)), :x1 + 14] = 1; I = (sf(I, 2) * Z)[..., None]; c = c * (1 - I) + srgb(74, 66, 58) * (.8 + .4 * n3[..., None]) * I; rc = rc * (1 - I[..., 0]) + .92 * I[..., 0]
    # ---- dita: stessa pelle dell'avambraccio, un po' piu' chiara sui polpastrelli
    med = col[PEL > .9].reshape(-1, 3).mean(0); t = np.clip(col / med, .2, 2.2); w = np.clip((t.mean(-1, keepdims=True) - 1) * .8, -.6, .6); s = srgb(132, 86, 64) * t ** 1.08 * (1 + .06 * (n1[..., None] - .5)); s = s * (1 + np.array([.03, -.02, -.04], np.float32) * (-w))
    ungh = np.clip((col[..., 0] - .74) * 6, 0, 1) * np.clip((col[..., 2] - .42) * 8, 0, 1); s = s * (1 - ungh[..., None] * .5) + srgb(172, 124, 104) * ungh[..., None] * .5; P = PEL[..., None]; pori = (n3 - .5); c = c * (1 - P) + s * P; rs = .50 + .07 * (n2 - .5) + .05 * pori - .20 * ungh; rc = rc * (1 - PEL) + rs * PEL
    dett = [k * (1 - P) for k in dett] + [normale(sf(rumore(L, 4.2, 2, 21), .7), .55) * P * (1 - .8 * ungh[..., None])]; nor = unisci(nor, *dett)
    esporta.texture(np.clip(c, 0, 1), f'{OUT}/guanto_c.webp', L, 90); esporta.texture(np.clip(nor, 0, 1), f'{OUT}/guanto_n.webp', L, 90); esporta.texture(np.clip(np.stack([ao, rc, np.zeros_like(rc)], -1), 0, 1), f'{OUT}/guanto_orm.webp', L, 86)


def pelle():
    """foto vera dell'avambraccio stesa su un rettangolo (u = giro, v = dal polso in alto... al gomito in basso), senza le ombre larghe; tinta e vene dipinte"""
    f = leggi(f'{LAV}/pelle4x.png'); H, W = f.shape[:2]; Y, X = np.meshgrid(np.linspace(0, 1, L, dtype=np.float32), np.linspace(0, 1, L, dtype=np.float32), indexing='ij')
    # la foto ha il gomito in alto e il polso in basso, e si stringe verso il polso
    def stendi(u, v): xs, xd = (.075 + .105 * v), (.90 - .15 * v); return cv2.remap(f, (xs + (xd - xs) * u) * W, (.06 + .90 * v) * H, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    a = stendi(X, Y); b = stendi((X + .5) % 1, Y); k = np.clip((np.abs(X - .5) - .36) / .10, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
    def alto(q, s): return q - sf(q, s)
    d = alto(a, 70) * (1 - k) + alto(b, 70) * k; lum = d.mean(-1); lum = np.clip(lum / (lum.std() * 3.2), -1.2, 1.2); macro = sf(lum, 14); fine = lum - sf(lum, 5); n1, n2, n3 = rumore(L, 520, 5, 31, True), rumore(L, 90, 4, 32, True), rumore(L, 4.5, 2, 33, True)
    # u: cucitura a 215 gradi dal dorso -> dorso a u = (360-215)/360; interno a u ~ dorso + .5
    ud = (360 - 215) / 360; giro = np.cos((X - ud) * 2 * math.pi)  # 1 dorso, -1 interno
    tono = .5 + .5 * giro; base = srgb(128, 84, 62) * tono[..., None] + srgb(158, 110, 86) * (1 - tono[..., None]); go = np.exp(-((Y - .72) / .055) ** 2) * np.clip(np.cos((X - ud + .16) * 2 * math.pi), 0, 1); base = base * (1 - .16 * go[..., None])
    c = base * (1 + .13 * lum + .02 * macro + .11 * (n1 - .5) + .05 * (n3 - .5))[..., None]; ros = np.clip(n2 - .5, -.5, .5)[..., None]; c = c * (1 + ros * np.array([.05, -.05, -.07], np.float32))
    # vene: strade morbide che salgono dal polso, sul dorso e sul lato del pollice
    vene = np.zeros((L, L), np.float32); rng = np.random.default_rng(8)
    def vena(u0, u1, v0, v1, g, seme):
        r = np.random.default_rng(seme); n = 60; t = np.linspace(0, 1, n); u = u0 + (u1 - u0) * t + .010 * np.sin(t * 9 + r.uniform(0, 6)) + .006 * np.sin(t * 23 + r.uniform(0, 6)); v = v0 + (v1 - v0) * t
        im = np.zeros((L, L), np.uint8); cv2.polylines(im, [np.stack([(u % 1) * L, v * L], -1).astype(np.int32).reshape(-1, 1, 2)], False, 255, int(g), cv2.LINE_AA); q = sf(im.astype(np.float32) / 255, g * .55); return q / max(q.max(), 1e-6) * (.6 + .4 * (.5 + .5 * np.sin(Y * 31 + seme)))
    for i, (u0, u1, v0, v1, g) in enumerate(((ud + .03, ud + .12, .02, .60, 15), (ud - .07, ud + .02, .04, .42, 12), (ud + .02, ud - .09, .22, .66, 12), (ud + .14, ud + .20, .03, .55, 14), (ud + .16, ud + .09, .30, .50, 10), (ud + .44, ud + .40, .0, .5, 11), (ud + .52, ud + .47, .02, .34, 9))): vene = np.maximum(vene, vena(u0, u1, v0, v1, g, i) * (1. if i < 5 else .55))
    c = c * (1 - .055 * vene[..., None]) + srgb(70, 78, 80) * .035 * vene[..., None]; nei = np.zeros((L, L), np.float32)
    for _ in range(26): x, y, g = rng.integers(0, L), rng.integers(0, L), rng.uniform(1.5, 4.5); cv2.circle(nei, (int(x), int(y)), int(g), float(rng.uniform(.25, .7)), -1, cv2.LINE_AA)
    c = c * (1 - .55 * sf(nei, 1.6)[..., None]); r = np.clip(.52 + .10 * (n1 - .5) - .07 * fine + .05 * go + .05 * (n3 - .5), .3, .8)
    alt = fine * .55 + macro * .9 + (n3 - .5) * .35; n = unisci(np.stack([np.full((L, L), .5, np.float32), np.full((L, L), .5, np.float32), np.ones((L, L), np.float32)], -1), normale(sf(alt, .8), .75), normale(vene * 5.5, 1.0), normale(sf(go * rumore(L, 34, 3, 44), 1.5) * 8, 1.0))
    esporta.texture(np.clip(c, 0, 1), f'{OUT}/pelle_c.webp', L, 90); esporta.texture(np.clip(n, 0, 1), f'{OUT}/pelle_n.webp', L, 88); esporta.texture(np.clip(np.stack([np.ones_like(r) - .25 * go, r, np.zeros_like(r)], -1), 0, 1), f'{OUT}/pelle_orm.webp', L, 82)


if COSA != 'solo-forma': guanto(); pelle()
if COSA != 'solo-texture':
    r = forma.costruisci(GLB, MP); g, p = bpy.data.materials.new('guanto'), bpy.data.materials.new('pelle'); m = r['mano']; m.data.materials.clear(); m.data.materials.append(g); pz = forma.vesti(r, g, p)
    with bpy.context.temp_override(active_object=m, object=m, selected_objects=[m] + pz[1:], selected_editable_objects=[m] + pz[1:]): bpy.ops.object.join()
    MAT = {n: dict(colore=f'{n}_c.webp', normale=f'{n}_n.webp', orm=f'{n}_orm.webp', ruvido=1, metallo=0) for n in ('guanto', 'pelle')}; esporta.modello(f'{OUT}/braccio.json', [m, pz[0]], ossa=r['ossa'], materiali=MAT, nome='braccio')
