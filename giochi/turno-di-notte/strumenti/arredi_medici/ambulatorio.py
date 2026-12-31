"""Ambulatorio e emergenza: negativoscopio con le lastre, defibrillatore, carrello degli strumenti."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, pezzi as p, superfici, disegni, stoffa as s, presi as q, esporta
import cv2
from PIL import Image, ImageDraw, ImageFilter

LAMIERA, ABS, SCURO, CROMO, INOX = 'vernice:#c9ccc7|ruggine=.3', 'abs:#c9cbc4', 'abs:#2c3034|giallo=0|r=.42', 'cromo|ruggine=.3', 'acciaio:#c6c8c9|r=.27'


def fascia(img, r, z0, z1, gradi, pos=(0, 0, 0), rot=(0, 0, 0), k=1.6, lati=12):
    """Etichetta curva attorno a un cilindro di raggio `r`, centrata verso -Y prima di `rot`."""
    o = c.tornio([(r, z0), (r, z1)], lati=lati, mat=f'img:{img}|r=.5', nome='fascia', arco=gradi, tappi=False); me = o.data; w, h = r * math.radians(gradi), z1 - z0; superfici.DISEGNI[img] = (superfici.DISEGNI[img][0], w * k, h * k); L = me.uv_layers[0]
    for l in me.loops: v = me.vertices[l.vertex_index].co; a = math.degrees(math.atan2(v.y, v.x)) % 360; L.data[l.index].uv = ((0 if a > 359.9 else a) / gradi * w * k, (v.z - z0) * k)
    me.transform(c.matrice(pos, rot) @ c.Matrix.Rotation(math.radians(-90 - gradi / 2), 4, 'Z')); return o


# ---------------------------------------------------------------- negativoscopio

def togli(G, riquadri):
    """Cancella dalle lastre i numeri e gli adesivi del modello d'origine."""
    M = np.zeros_like(G)
    for x0, y0, x1, y1 in riquadri: M[y0:y1, x0:x1] = 255
    R = cv2.inpaint(G, M, 9, cv2.INPAINT_TELEA); gr = np.random.default_rng(1).normal(0, 3.0, G.shape); return np.where(M > 0, np.clip(cv2.GaussianBlur(R, (0, 0), 2.2) + gr, 0, 255), G).astype(np.uint8)


def pellicole():
    c.pulisci(); R = q.carica('cand/negativoscopio.glb'); E = next(F['e'] for o in R.values() for m in o.data.materials for F in [q.mappe(m)] if 'e' in F); G = (np.clip(E.max(2), 0, 1) * 255).astype(np.uint8)
    G = togli(G, ((418, 418, 484, 432), (452, 431, 513, 514), (448, 516, 515, 560), (521, 495, 561, 551), (522, 303, 603, 372), (582, 270, 600, 288), (374, 652, 414, 748), (460, 688, 503, 831), (344, 796, 392, 813), (142, 812, 388, 833)))
    T = G[10:576, 424:836][:, ::-1].astype(np.float32) / 255; S = G[584:940, 30:510][:, ::-1].astype(np.float32) / 255; h, w = T.shape; X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); P3 = np.c_[X.ravel() * .35, Y.ravel() * .43, np.zeros(w * h)].astype(np.float32)
    polm = np.maximum(np.clip(1.25 - np.hypot((X - .27) / .22, (Y - .36) / .32), 0, .5) * 2, np.clip(1.25 - np.hypot((X - .74) / .22, (Y - .36) / .32), 0, .5) * 2); mac = superfici.sale(superfici.rumore(P3, 15, 5, 7).reshape(h, w), .42, .66); mac = np.maximum(mac, .55 * superfici.sale(superfici.rumore(P3, 60, 3, 9).reshape(h, w), .55, .8)); T2 = np.clip(T + polm * mac * (.72 - T).clip(0) * .95, 0, 1)
    def testo(I, righe):
        J = Image.fromarray((np.clip(I, 0, 1) * 255).astype(np.uint8)).resize((round(I.shape[1] * 1.6), round(I.shape[0] * 1.6)), Image.LANCZOS); d = ImageDraw.Draw(J); W = J.size[0]
        for i, t in enumerate(righe): d.text((14, 12 + i * 21), t, font=disegni.car(17, 'SemiBold'), fill=225)
        return np.asarray(J, np.float32) / 255
    return testo(T, ('RADIOLOGIA', 'M.R.  46 a.  TORACE PA', 'ORE 21:40')), testo(T2, ('RADIOLOGIA', 'M.R.  46 a.  TORACE PA', 'ORE 02:15')), testo(S, ('RADIOLOGIA', 'SPALLA DX', 'ORE 19:05'))


LUCE = (1.38, .445)  # misura del piano acceso; centro a z = 1.535
FILM = ((-.462, .012, .350, .432, -1.0), (-.045, .010, .350, .432, .8), (.435, .062, .310, .230, 2.4))  # centro x, centro z, larga, alta, storta


def pannello_acceso():
    w, h = 1380, 445; X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); L = np.ones((h, w), np.float32)
    for i, (forza, tinta) in enumerate(((1.0, 0), (.95, 0), (.80, 1))):
        a, b = i * w // 3, (i + 1) * w // 3; u = X[:, a:b] * 3 - i; tubi = np.exp(-((u - .28) / .17) ** 2) + (np.exp(-((u - .72) / .17) ** 2) if i < 2 else .45 * np.exp(-((u - .72) / .17) ** 2)); L[:, a:b] = forza * (.62 + .38 * tubi) * (1 - .30 * np.abs(2 * Y[:, a:b] - 1) ** 3)
    I = L[..., None] * np.array([.93, .985, 1.0], np.float32); I[:, 2 * w // 3:] *= np.array([1.0, .97, .90], np.float32); F = pellicole()
    for f, (cx, cz, fw, fh, g) in zip(F, FILM):
        T = np.clip(.018 + .74 * f ** 1.25, 0, 1); col = np.stack([T ** 1.06 * .93, T * .985, T ** .93], -1); pw, ph = round(fw * 1000), round(fh * 1000); col = cv2.resize(col, (pw, ph), interpolation=cv2.INTER_AREA); al = np.zeros((ph, pw), np.uint8); al[:] = 255; M = cv2.getRotationMatrix2D((pw / 2, ph / 2), g, 1); M[:, 2] += (w / 2 + cx * 1000 - pw / 2, h / 2 - cz * 1000 - ph / 2)
        A = cv2.warpAffine(al, M, (w, h), flags=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; C = cv2.warpAffine(col.astype(np.float32), M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); I = I * (1 - A) + I * C * A
    I[:, [w // 3 - 1, w // 3, 2 * w // 3 - 1, 2 * w // 3]] *= .35; return np.clip(I, 0, 1)


def interruttori():
    I, d = disegni.aperta(620, 70, (196, 199, 194)); d.text((20, 35), 'NEGATIVOSCOPIO', font=disegni.car(26, 'SemiBold'), fill=(60, 66, 70), anchor='lm')
    for i in range(3): d.text((330 + i * 100, 35), str(i + 1), font=disegni.car(28, 'Bold'), fill=(60, 66, 70), anchor='mm')
    return disegni.pronta(I)


def negativoscopio():
    I = pannello_acceso(); c.pulisci(); superfici.DISEGNI['interruttori'] = (interruttori(), 1, 1); W, H, ZC = 1.46, .56, 1.53; P = [c.scatola((W, .078, H), (0, -.039, ZC), .006, 2, LAMIERA, nome='cassa')]; zl = .005
    P.append(c.lastra(c.rettangolo(W, H, .010, 2), .016, (0, -.086, ZC), (90, 0, 0), .003, 2, LAMIERA, 'cornice', fori=[c.rettangolo(*LUCE, .002, 1, (0, zl))])); P += [c.scatola((.012, .010, LUCE[1]), (x, -.089, ZC + zl), .002, 1, LAMIERA, nome='divisorio') for x in (-.232, .232)]
    z1 = ZC + zl + LUCE[1] / 2  # fermalastre: barra con i rullini
    P.append(c.scatola((LUCE[0] + .02, .013, .020), (0, -.0985, z1 - .004), .003, 2, INOX, (8, 0, 0), 'fermo')); P += [c.tornio([(.0045, -.010), (.0045, .010), (0, .0102)], (x, -.0965, z1 - .0165), (0, 90, 0), 8, 'gomma:#3a3d40|r=.5', 'rullo') for x in np.linspace(-.66, .66, 16)]
    P.append(c.targa('interruttori', .31, .035, (.545, -.0945, ZC - .2535), (90, 0, 0), k=1.8, spesso=.001)); P += [c.scatola((.014, .010, .020), (.572 + i * .05 + .0, -.0965, ZC - .2535), .002, 2, SCURO, (12 if i < 3 else -12, 0, 0), 'tasto') for i in range(3)]
    P.append(p.cavo([(.60, -.03, ZC - H / 2 + .004), (.602, -.028, ZC - H / 2 - .05), (.59, -.016, ZC - H / 2 - .11), (.585, -.012, ZC - H / 2 - .16)], .0042, 'gomma:#c9cbc6|r=.5', 6, 3)); P.append(c.scatola((.082, .014, .120), (.585, -.007, ZC - H / 2 - .215), .004, 2, ABS, nome='scatola_presa')); P.append(c.scatola((.030, .022, .052), (.585, -.022, ZC - H / 2 - .185), .006, 2, 'abs:#d2d3cc', nome='spina')); P += [p.vite((.585, -.0142, ZC - H / 2 - .215 + dz), (90, 0, 0), .0035, .0012) for dz in (-.050, .050)]
    for x in np.linspace(-.60, .60, 7): P.append(c.scatola((.09, .040, .003), (x, -.040, ZC + H / 2 + .0002), .001, 1, SCURO, nome='sfiato'))
    ob = c.unisci(P, 'negativoscopio'); m = c.atlante(ob, 'negativoscopio', 1024, seme=51)
    # piano acceso e pellicole appese (con il bordo in basso che si arriccia): stessa immagine, vista di fronte
    V, F = [], []; U = lambda x, z: (x / LUCE[0] + .5, (z - ZC - zl) / LUCE[1] + .5); V += [(-LUCE[0] / 2, -.0830, ZC + zl - LUCE[1] / 2), (LUCE[0] / 2, -.0830, ZC + zl - LUCE[1] / 2), (LUCE[0] / 2, -.0830, z1), (-LUCE[0] / 2, -.0830, z1)]; F.append((0, 1, 2, 3)); uv = [U(v[0], v[2]) for v in V]
    for (cx, cz, fw, fh, g), arr in zip(FILM, (.016, .007, .022)):
        n0 = len(V); a = math.radians(g); nx, nz = 5, 7
        for j in range(nz + 1):
            for i in range(nx + 1): x, z = (i / nx - .5) * fw, (j / nz - .5) * fh; X, Z = cx + x * math.cos(a) - z * math.sin(a), ZC + zl + cz + x * math.sin(a) + z * math.cos(a); b = max(0, 1 - j / nz * 1.6); V.append((X, -.0862 - arr * b * b * (1 + .5 * (i / nx - .5) * (1 if arr > .01 else -1)), Z)); uv.append(U(X, Z))
        F += [(n0 + j * (nx + 1) + i, n0 + j * (nx + 1) + i + 1, n0 + (j + 1) * (nx + 1) + i + 1, n0 + (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    me = c.bpy.data.meshes.new('l'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([uv[k] for f in F for k in f], np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.update(); l = c._oggetto('lastre', me, 'x'); l['mat'] = 'lastre'
    esporta.texture(cv2.resize(I, (1024, 512), interpolation=cv2.INTER_AREA), f'{c.ARREDI}/negativoscopio_e.webp', 1024, 90)
    c.scrivi('negativoscopio', [ob, l], {'negativoscopio': m, 'lastre': dict(tinta=[.05, .055, .06], ruvido=.22, emissiva='negativoscopio_e.webp', emissivo=[1.5, 1.5, 1.5], doppio=True)}, [c.solido(-W / 2, -.10, ZC - H / 2, W / 2, 0, ZC + H / 2)], 'metallo', 'DA PARETE: il muro e\' il piano z = 0 (dietro), origine a terra; pannello acceso tra 1,31 e 1,76 m', punti=dict(luce=[0, ZC, .12]))


# ---------------------------------------------------------------- defibrillatore

def frontale():
    """Pannello del defibrillatore, 335 x 200 mm (4 punti per mm)."""
    I, d = disegni.aperta(1340, 800, (44, 49, 54)); B = (222, 226, 228); f = disegni.car
    d.rounded_rectangle((36, 36, 716, 556), 18, fill=(20, 23, 26)); d.text((40, 590), 'DEFIBRILLATORE  MONITOR', font=f(30, 'SemiBold'), fill=B)
    for i, t in enumerate(('DERIV.', 'AMPIEZZA', 'ALLARMI', 'STAMPA', 'EVENTO')): d.text((104 + i * 136, 742), t, font=f(21, 'SemiBold'), fill=B, anchor='mm')
    d.rounded_rectangle((760, 36, 1304, 372), 18, fill=(196, 200, 198)); d.text((786, 52), '1', font=f(64, 'Bold'), fill=(30, 34, 38)); d.text((846, 70), 'ENERGIA', font=f(36, 'Bold'), fill=(30, 34, 38)); d.text((846, 108), 'joule', font=f(24), fill=(30, 34, 38)); cx, cy, r = 1090, 222, 122
    for i, t in enumerate(('0', '10', '20', '50', '100', '150', '200', '300', '360')): a = math.radians(-225 + i * 270 / 8); d.text((cx + r * math.cos(a), cy + r * math.sin(a)), t, font=f(25, 'Bold'), fill=(150, 34, 26) if i > 5 else (30, 34, 38), anchor='mm'); d.line((cx + 88 * math.cos(a), cy + 88 * math.sin(a), cx + 101 * math.cos(a), cy + 101 * math.sin(a)), fill=(30, 34, 38), width=5)
    d.rounded_rectangle((760, 392, 1304, 562), 18, fill=(214, 172, 40)); d.text((786, 428), '2', font=f(64, 'Bold'), fill=(30, 30, 26)); d.text((846, 446), 'CARICA', font=f(36, 'Bold'), fill=(30, 30, 26)); d.rounded_rectangle((760, 582, 1304, 764), 18, fill=(196, 74, 34)); d.text((786, 624), '3', font=f(64, 'Bold'), fill=(250, 240, 232)); d.text((846, 642), 'SCOSSA', font=f(36, 'Bold'), fill=(250, 240, 232)); return disegni.pronta(I)


def striscia():
    I, d = disegni.aperta(700, 170, (228, 214, 206))
    for i in range(0, 700, 14): d.line((i, 0, i, 170), fill=(214, 160, 150) if i % 70 else (196, 116, 106))
    for i in range(0, 170, 14): d.line((0, i, 700, i), fill=(214, 160, 150) if i % 70 else (196, 116, 106))
    X = np.arange(0, 700); t = (X % 150).astype(float) * (X < 430); g = lambda m, w, a: a * np.exp(-((t - m) / w) ** 2); y = 96 - (g(40, 7, 7) - g(60, 3, 9) + g(66, 3.4, 58) - g(73, 3.4, 16) + g(104, 11, 12)) * (X < 430) + np.random.default_rng(3).normal(0, .8, 700); d.line(list(zip(X.tolist(), y.tolist())), fill=(28, 28, 34), width=3); d.text((8, 6), '25 mm/s   10 mm/mV   ORE 03:41', font=disegni.car(16, 'SemiBold'), fill=(40, 40, 46)); return disegni.pronta(I)


def cartellino(t, fondo, col, w=360, h=90, g=44):
    I, d = disegni.aperta(w, h, fondo); d.text((w / 2, h / 2), t, font=disegni.car(g, 'Bold'), fill=col, anchor='mm'); return disegni.pronta(I)


def spirale(punti, giri, R=.0085, r=.0024, passi=9, mat='gomma:#23262a|r=.5'):
    """Cavo a molla lungo una curva."""
    Q = [c.Vector(x) for x in punti]; Q = [Q[0] * 2 - Q[1]] + Q + [Q[-1] * 2 - Q[-2]]; C = []
    for i in range(1, len(Q) - 2):
        for k in range(12): t = k / 12; a, b, d, e = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]; C.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3))
    C.append(Q[-2]); L = np.r_[0, np.cumsum([(y - x).length for x, y in zip(C, C[1:])])]; n = giri * passi; out = []; u = None
    for i in range(n + 1):
        q_ = np.interp(i / n * L[-1], L, np.arange(len(C))); j = min(int(q_), len(C) - 2); P0 = C[j].lerp(C[j + 1], q_ - j); T = (C[j + 1] - C[j]).normalized(); u = (T.orthogonal() if u is None else (u - T * u.dot(T))).normalized(); w = T.cross(u); a = 2 * math.pi * i / passi; k = min(1, i / passi, (n - i) / passi); out.append(P0 + (u * math.cos(a) + w * math.sin(a)) * R * k)
    return c.tubo(out, r, 4, mat=mat, nome='spirale', pezzo=9)


def piastra(testo):
    """Piastra del defibrillatore appoggiata a z = 0, impugnatura lungo x, cavo verso -x."""
    P = [c.scatola((.100, .080, .004), (0, 0, .002), .0015, 1, 'acciaio:#cfd1d2|r=.18', nome='elettrodo'), c.scatola((.110, .090, .020), (0, 0, .0135), .006, 2, 'abs:#d0d2cb', nome='base', taper=lambda v: (v.x * (1 - .10 * (v.z > 0)), v.y * (1 - .12 * (v.z > 0)), v.z))]
    P += [c.scatola((.022, .026, .036), (x, 0, .038), .006, 2, 'abs:#d0d2cb', nome='colonnina') for x in (-.040, .040)]; P.append(c.loft([[(x, y, .064 + z) for y, z in c.rettangolo(.030 * k, .027 * k, .012 * k, 3)] for x, k in ((-.066, .55), (-.063, .85), (-.052, 1.0), (0, 1.04), (.052, 1.0), (.063, .85), (.066, .55))], SCURO, nome='impugnatura')); P.append(c.scatola((.018, .014, .008), (.046, 0, .079), .003, 2, 'lucida:#c2451f|r=.3', nome='pulsante')); P.append(c.targa(testo, .044, .011, (0, -.0415, .0135), (84, 0, 0), k=2.2, spesso=.001)); return P


def defibrillatore():
    c.pulisci(); superfici.DISEGNI.update(frontale=(frontale(), 1, 1), striscia=(striscia(), 1, 1), sterno=(cartellino('STERNO', (208, 210, 203), (36, 40, 44)), 1, 1), apice=(cartellino('APICE', (208, 210, 203), (36, 40, 44)), 1, 1)); P = []; W, D, H, Z0 = .362, .218, .222, .010
    sez = [[(x * a, y, Z0 + H / 2 + dz + z * b) for x, z in c.rettangolo(W, H, r, 4)] for y, a, b, dz, r in ((-D / 2 - .004, .955, .945, 0, .014), (-D / 2 - .0085, .975, .968, 0, .016), (-D / 2, 1.0, 1.0, 0, .018), (-.040, 1.0, 1.0, 0, .018), (-.036, .992, .990, 0, .018), (-.032, 1.0, 1.0, 0, .018), (.070, 1.0, 1.0, 0, .020), (D / 2 - .010, .985, .97, 0, .024), (D / 2, .95, .92, 0, .026))]; P.append(c.loft(sez, ABS, nome='cassa'))
    zc = Z0 + H / 2; yf = -D / 2 - .0045; P.append(c.targa('frontale', .335, .200, (0, yf, zc), (90, 0, 0), k=1.55, spesso=.003)); U = lambda px, py: ((px / 4 - 167.5) / 1000, zc + (100 - py / 4) / 1000); yp = yf - .0015
    x, z = U(1090, 222); P.append(c.tornio([(.0190, 0), (.0190, .004), (.0165, .005), (.0158, .019), (.0135, .022), (0, .0225)], (x, yp, z), (90, 0, 0), 20, 'abs:#26292d|giallo=0|r=.36', 'manopola')); a = math.radians(-225 + 6 * 270 / 8); P.append(c.scatola((.0028, .003, .014), (x + .0085 * math.cos(a), yp - .0225, z - .0085 * math.sin(a)), .0006, 1, 'lucida:#e0e2df', (0, math.degrees(math.atan2(math.cos(a), -math.sin(a))), 0), 'tacca'))
    for (px, py), m in (((1200, 477), 'lucida:#c79a1c|r=.3'), ((1200, 673), 'lucida:#a93a1c|r=.3')): x, z = U(px, py); P.append(c.lastra(c.rettangolo(.036, .026, .006, 3), .010, (x, yp - .002, z), (90, 0, 0), .003, 2, m, 'pulsante'))
    for i in range(5): x, z = U(104 + i * 136, 694); P.append(c.lastra(c.rettangolo(.022, .010, .003, 2), .006, (x, yp - .001, z), (90, 0, 0), .0018, 1, 'gomma:#8b9194|r=.5', 'tasto'))
    x0, z0 = U(36, 556); x1, z1 = U(716, 36); P.append(c.lastra(c.rettangolo(x1 - x0, z1 - z0, .005, 3, ((x0 + x1) / 2, 0)), .005, (0, yp - .001, (z0 + z1) / 2), (90, 0, 0), .0018, 2, SCURO, 'mascherina', fori=[c.rettangolo(.150, .1125, .002, 1, ((x0 + x1) / 2, 0))]))
    # maniglia, sedi e piastre sopra, piedini
    zt = Z0 + H; P.append(c.tubo([(-.135, .074, zt - .010), (-.135, .080, zt + .062), (.135, .080, zt + .062), (.135, .074, zt - .010)], .0115, 10, .026, 4, SCURO, nome='maniglia', schiaccia=.8)); P.append(c.tubo([(-.075, .080, zt + .062), (.075, .080, zt + .062)], .0135, 10, mat='gomma:#2a2d30|r=.6', nome='gomma', schiaccia=.85))
    for sx, t in ((-1, 'sterno'), (1, 'apice')): P.append(c.lastra(c.rettangolo(.132, .112, .012, 3), .012, (sx * .083, -.044, zt + .003), (0, 0, 0), .003, 2, SCURO, 'sede')); P += [o for o in c.sposta(piastra(t), (sx * .083, -.044, zt + .009), (0, 0, 0 if sx < 0 else 180))]
    P += [c.tornio([(.013, 0), (.014, .002), (.012, .012)], (x, y, 0), lati=10, mat='gomma:#24262a|r=.7', nome='piedino') for x in (-.15, .15) for y in (-.085, .085)]
    # cavi a molla delle piastre, stampante di lato con la striscia, cavo del paziente
    for sx, giri in ((-1, 15), (1, 17)): P.append(spirale([(sx * .150, -.044, zt + .073), (sx * .186, -.040, zt + .066), (sx * .212, -.010, zt - .010), (sx * .214, .030, zt - .100), (sx * .200, .060, zc - .050), (sx * .184, .066, zc - .055)], giri)); P.append(c.tornio([(.0125, 0), (.0125, .008), (.0085, .014), (.006, .022)], (sx * W / 2, .066, zc - .055), (0, 90 * sx, 0), 10, SCURO, 'presa'))
    xs = W / 2; P.append(c.scatola((.008, .066, .050), (xs + .002, -.050, zc - .030), .003, 2, SCURO, nome='stampante')); P.append(c.scatola((.004, .052, .004), (xs + .006, -.050, zc - .020), .001, 1, 'gomma:#0f1011|r=.8', nome='fessura')); arco = [(xs + .006 + .042 * math.sin(a), zc - .018 - .050 * (1 - math.cos(a)) + .010 * math.sin(a)) for a in np.linspace(0, 2.0, 10)]; V = [(x, -.050 + y, z) for x, z in arco for y in (-.025, .025)]; g = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(arco, arco[1:])])]; w, h = g[-1], .05; k = 1.7; superfici.DISEGNI['striscia'] = (superfici.DISEGNI['striscia'][0], w * k, h * k)
    F = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(9)]; me = c.bpy.data.meshes.new('t'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([((w - g[v // 2]) * k, (h if v % 2 else 0) * k) for f in F for v in f], np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * 9); me.update(); me.flip_normals() if me.polygons[2].normal.z < 0 else None; P.append(c._oggetto('striscia', me, 'img:striscia|r=.5'))
    P.append(c.tornio([(.010, 0), (.0105, .012), (.007, .018), (.0045, .030)], (-xs, -.060, zc - .058), (0, -90, 0), 10, 'lucida:#3b7a4c|r=.3', 'spina')); P.append(p.cavo([(-xs - .028, -.060, zc - .058), (-xs - .055, -.062, zc - .070), (-xs - .070, -.075, .020), (-xs - .100, -.120, .0035), (-xs - .050, -.185, .0035), (-xs + .050, -.190, .0035), (-xs + .110, -.170, .0035)], .0032, 'gomma:#8a9598|r=.45', 5, 3))
    for i in range(3): a = -.5 + i * .5; P.append(p.cavo([(-xs + .110, -.170, .0035), (-xs + .140, -.168 + i * .010, .0035), (-xs + .185, -.175 + math.sin(a) * .04, .003), (-xs + .235, -.178 + a * .060, .003)], .0017, ('gomma:#a63a30|r=.4', 'gomma:#b8a13a|r=.4', 'gomma:#3f7a4a|r=.4')[i], 4, 3)); P.append(c.scatola((.022, .010, .007), (-xs + .243, -.178 + a * .062, .0038), .002, 1, ('lucida:#a63a30', 'lucida:#b8a13a', 'lucida:#3f7a4a')[i], (0, 0, 25 * a), 'pinza'))
    ob = c.unisci(P, 'defibrillatore'); m = c.atlante(ob, 'defibrillatore', 1024, seme=53); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; y = yp - .0012; me = c.bpy.data.meshes.new('s'); me.from_pydata([(cx - .0755, y, cz - .0568), (cx + .0755, y, cz - .0568), (cx + .0755, y, cz + .0568), (cx - .0755, y, cz + .0568)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); me.update(); sc = c._oggetto('schermo', me, 'x'); sc['mat'] = 'schermo'
    c.scrivi('defibrillatore', [ob, sc], {'defibrillatore': m, 'schermo': dict(tinta=[.012, .013, .015], ruvido=.16, emissiva='monitor_schermo_piatto_e.webp', emissivo=[1.5, 1.5, 1.5])}, [c.solido(-.19, -.12, 0, .19, .11, .32)], 'plastica', 'da appoggiare su un piano; schermo acceso con la linea piatta', mobile=True)


# ---------------------------------------------------------------- carrello con gli strumenti chirurgici

VERDE = 'tela:#3f6f62|foto=Fabric045|passo=.10|trama=1'


SPINTA = [(-.350, -.17, .80), (-.418, -.17, .80), (-.418, .17, .80), (-.350, .17, .80)]  # maniglia del carrello strumenti


def telo_carrello():
    """Telo verde sterile steso sul ripiano alto: ricade dai bordi, fuori dai montanti e sopra la maniglia."""
    O = [s.ostacolo(c.scatola((.730, .450, .24), (0, 0, .765), .010, 3, 'x', nome='urto'), .002, 20), s.ostacolo(c.tubo(SPINTA, .0100, 9, .03, 4, 'x', nome='urto'), .002, 20)]; rng = np.random.default_rng(4); f = rng.random(6) * 6.28
    def piega(x, y): a = math.radians(4); return (x * math.cos(a) - y * math.sin(a) + .012, x * math.sin(a) + y * math.cos(a) - .020, .912 + .010 * math.sin(x * 14 + f[0]) * math.sin(y * 17 + f[1]) + .006 * math.sin(x * 31 + y * 11 + f[2]))
    t = s.telo(1.04, .80, .020, mat=VERDE, nome='telo', piega=piega); s.stoffa(t, .22, 16, .22, 5, distanza=.002, distanza_se=.003, aria=1.2, attrito=25); s.simula([t], 80); a = s.ferma(t); [c.bpy.data.objects.remove(o) for o in (t, *O)]; return [[a]]


def strumenti():
    """Pinze, forbici e bisturi del modello scaricato, uno per oggetto, distesi (punta verso +Y), appoggiati a z = 0 e centrati."""
    R = q.carica('cand/strumenti_chirurgici.glb'); o = next(iter(R.values())); q.pulito(o); tagli = [-.1488, -.0562, -.031, .0484, .126, .166]; X = np.array([f.center.x for f in o.data.polygons]); n = np.searchsorted(tagli, X); fuori = []
    for i in range(7):
        bm = c.bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); c.bmesh.ops.delete(bm, geom=[bm.faces[k] for k in np.flatnonzero(n != i)], context='FACES'); me = c.bpy.data.meshes.new(f'ferro{i}'); bm.to_mesh(me); bm.free(); me.transform(c.Matrix.Rotation(math.radians(-90), 4, 'X')); P = np.array([v.co for v in me.vertices]); lo, hi = P.min(0), P.max(0); me.transform(c.Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))); f = c._oggetto(f'ferro{i}', me, 'x'); q.snellisci(f, (330, 330, 110, 260, 260, 180, 120)[i], piani=.8, salda=1e-5); q.vesti(f, 'acciaio:#cfd1d3|r=.20|graffi=.8', 'scatola'); fuori.append(f)
    c.bpy.data.objects.remove(o); return fuori


def fagiolo(k, z, n=22): return [(.118 * k * math.cos(a), .052 * k * math.sin(a) + .034 * math.cos(a) ** 2 - .012, z) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]]


def siringa(ml=10):
    """Siringa distesa lungo x, appoggiata a z = 0."""
    P = [c.tornio([(.0022, -.012), (.0024, 0), (.0088, .003), (.0088, .078), (.0145, .078), (.0145, .080), (0, .080)], lati=10, mat='lucida:#c4ced1|r=.14', nome='siringa'), c.tornio([(.0050, .080), (.0050, .105), (.0110, .105), (.0110, .107), (0, .107)], lati=8, mat='lucida:#d8dad6|r=.25', nome='stantuffo'), c.tornio([(.0030, -.012), (.0030, -.044), (0, -.046)][::-1], lati=7, mat='lucida:#b8622a|r=.35', nome='cappuccio')]; return c.sposta(P, (0, 0, .0146), (0, 90, 0))


def carrello_strumenti():
    c.pulisci(); superfici.DISEGNI.update(iodio=(cartellino('IODOPOVIDONE\n10%', (222, 220, 210), (120, 58, 22), 420, 200, 46), 1, 1), guanti=(cartellino('GUANTI  in lattice  M', (150, 176, 190), (28, 56, 80), 700, 160, 52), 1, 1), garze=(cartellino('GARZE STERILI 10 x 10', (206, 216, 220), (30, 84, 120), 620, 140, 44), 1, 1)); P = []; (a,), = s.conserva('telo_carrello', telo_carrello)
    for x in (-.350, .350):
        for y in (-.205, .205): P.append(c.tubo([(x, y, .118), (x, y, .879)], .0125, 10, mat=INOX, nome='montante')); P.append(c.sposta(p.ruota_doppia(.0475, gambo=.026, lati=14, giro=int(700 * x + 1500 * y) % 360, freno=y < 0), (x, y, 0)))
    for z in (.300, .872):  # vassoi con il bordo rialzato
        R = lambda e, r: c.rettangolo(.70 + 2 * e, .42 + 2 * e, r, 3); P.append(c.loft([[(x, y, z + dz) for x, y in con] for dz, con in ((-.018, R(-.004, .012)), (-.017, R(0, .014)), (.012, R(.002, .015)), (.014, R(.0005, .014)), (.012, R(-.002, .013)), (-.001, R(-.004, .012)), (-.004, R(-.010, .010)))], INOX, nome='vassoio'))
    P.append(c.tubo(SPINTA, .0095, 9, .03, 4, INOX, nome='spinta')); telo = s.orlo(s.alleggerisci(a, 1500, 'telo'), .002); P.append(telo); c.bpy.context.view_layer.update(); H = lambda x, y: next((r[1].z for r in [a.ray_cast(c.Vector((x, y, 1.2)), c.Vector((0, 0, -1)))] if r[0]), .888); poggia = lambda obs, x, y, g=0, r=.03: c.sposta(obs, (x, y, max(H(x + i * r, y + j * r) for i in (-1, 0, 1) for j in (-1, 0, 1)) - .001), (0, 0, g))
    # vassoio dei ferri, ferri in fila, uno fuori posto
    P += poggia([c.loft([[(x, y, z) for x, y in con] for z, con in ((0, c.rettangolo(.300, .220, .018, 3)), (.001, c.rettangolo(.308, .228, .020, 3)), (.020, c.rettangolo(.322, .242, .024, 3)), (.0215, c.rettangolo(.332, .252, .028, 3)), (.0205, c.rettangolo(.320, .240, .023, 3)), (.004, c.rettangolo(.306, .226, .019, 3)), (.002, c.rettangolo(.298, .218, .017, 3)))], INOX, nome='bacinella_ferri')], .155, -.030, -2, .12); zt = max(v.co.z for v in P[-1].data.vertices) - .0193
    Fe = strumenti(); posti = ((0, -.112, 0, 0, 0), (1, -.052, .002, 180, 0), (3, .012, -.002, 2, 0), (4, .066, .006, -3, 0), (5, .108, 0, 1, 0), (2, .134, .010, 178, 0))
    for i, x, y, g, _ in posti: P.append(c.sposta(Fe[i], (.155 + x, -.030 + y, zt + .0005), (0, 0, g)))
    P += poggia([Fe[6]], -.055, -.145, 62, .02)
    # bacinella a fagiolo con le garze, ciotola, flacone di iodio, siringhe
    fa = c.loft([fagiolo(k, z) for k, z in ((.74, 0), (.78, .0012), (.97, .038), (1.03, .0400), (1.02, .0412), (.95, .0385), (.76, .0040), (.70, .0022))], INOX, nome='fagiolo'); G = [c.scatola((.075, .062, .008), (.004 * i, .012 + .003 * i, .010 + i * .0085), .0035, 2, 'tela:#dcdcd4|foto=Fabric045|passo=.05|trama=1.2|sporco=1', (4 * i - 5, 3, 17 * i), 'garza') for i in range(3)]; P += poggia([fa, *G], -.215, .075, 12, .07)
    P += poggia([c.tornio([(.026, 0), (.030, .001), (.046, .016), (.0545, .040), (.0570, .0412), (.0560, .0425), (.0530, .0405), (.044, .018), (.027, .0035), (0, .003)], lati=24, mat=INOX, nome='ciotola')], -.235, -.115, 0, .04); P += poggia([c.tornio([(.029, 0), (.0315, .003), (.0315, .098), (.028, .110), (.0135, .118), (.0135, .126)], lati=18, mat='lucida:#5c2f16|r=.15', nome='flacone'), c.tornio([(.0165, .122), (.0165, .143), (.0150, .145), (0, .145)], lati=14, mat='lucida:#d3d4cd|r=.35', nome='tappo'), fascia('iodio', .0318, .030, .082, 190)], -.090, .125, -14, .03)
    P += poggia(siringa(), -.137, -.030, 30, .03); P += poggia(siringa(), -.127, -.078, 15, .03)
    # sotto: cassetta di sterilizzazione, scatola di guanti, teli piegati
    b = .3005; P.append(c.scatola((.290, .210, .105), (-.165, .015, b + .0525), .010, 3, INOX, nome='cassetta')); P.append(c.scatola((.298, .218, .026), (-.165, .015, b + .115), .009, 3, INOX, nome='coperchio')); P += [c.tubo([(-.165 + sx * .145, -.030, b + .070), (-.165 + sx * .166, -.030, b + .066), (-.165 + sx * .166, .060, b + .066), (-.165 + sx * .145, .060, b + .070)], .0035, 6, .008, 2, CROMO, nome='manico') for sx in (-1, 1)]; P += [c.scatola((.030, .006, .034), (-.165 + sx * .085, -.0965, b + .106), .002, 1, CROMO, nome='fermo') for sx in (-1, 1)]
    g = c.scatola((.235, .120, .070), s=.0015, seg=1, mat='carta:#96b0be|r=.5', nome='guanti'); lat = c.targa('guanti', .232, .053, (0, -.0603, -.004), (90, 0, 0), k=1.2, spesso=.0008, s=0); P += c.sposta([g, lat, c.scatola((.115, .035, .002), (0, 0, .0350), .0005, 1, 'gomma:#5b6a72|r=.8', nome='bocca')], (.165, -.085, b + .035), (0, 0, 6)); P.append(c.scatola((.055, .030, .034), (.170, -.088, b + .074), .012, 3, 'gomma:#d8cfae|r=.5', (10, 14, 30), 'guanto'))
    P += [c.scatola((.250 - i * .010, .165, .030), (.160 + i * .006, .095, b + .016 + i * .031), .011, 3, VERDE, (0, 0, 3 - 5 * i), 'telino') for i in range(3)]; P += c.sposta([c.scatola((.115, .105, .040), s=.001, seg=1, mat='carta:#cdd5d8|r=.45', nome='garze'), c.targa('garze', .113, .0255, (0, -.0528, 0), (90, 0, 0), k=1.4, spesso=.0006, s=0)], (-.170, .010, b + .1485), (0, 0, -8))
    ob = c.unisci(P, 'carrello_strumenti'); m = c.atlante(ob, 'carrello_strumenti', 1024, seme=55); m['doppio'] = True; c.scrivi('carrello_strumenti', [ob], {'carrello_strumenti': m}, [c.solido(-.37, -.23, 0, .37, .23, .92)], 'metallo', 'ripiano alto a 0,89 m col telo verde e i ferri; mobile su ruote', mobile=False)


FAI = dict(negativoscopio=negativoscopio, defibrillatore=defibrillatore, carrello_strumenti=carrello_strumenti)
if __name__ == '__main__':
    import traceback
    for n in sys.argv[1:] or FAI:
        try: FAI[n](); print('fatto', n, flush=True)
        except Exception: traceback.print_exc()
