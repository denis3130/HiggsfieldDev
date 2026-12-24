# texture.py: le texture dell'arena, dipinte in numpy e ripetibili (rumore filtrato in frequenza, celle su toro).
# uso: python texture.py [pietra lastre terra ferro nuvole]     -> assets/arena/*.webp
import sys, os, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
QUI = os.path.dirname(os.path.abspath(__file__)); USCITA = os.path.join(QUI, '..', '..', 'assets', 'arena')

def liscio(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def esa(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]
def spettro(n, beta, seme, f0=1, f1=1e9, stira=(1, 1)):
    """rumore ripetibile: ampiezza 1/f^beta tra f0 e f1 (cicli per piastrella); media 0, scarto 1"""
    r = np.random.default_rng(seme).standard_normal((n, n)); fy = np.fft.fftfreq(n)[:, None] * n * stira[1]; fx = np.fft.rfftfreq(n)[None] * n * stira[0]
    f = np.hypot(fx, fy); f[0, 0] = 1; a = f ** -beta * (1 - np.exp(-(f / f0) ** 4)) * np.exp(-(f / f1) ** 2); a[0, 0] = 0
    o = np.fft.irfft2(np.fft.rfft2(r) * a, s=(n, n)); return (o / o.std()).astype(np.float32)
def storta(n, amp, seme, f=6): return np.stack([spettro(n, 1.6, seme, 2, f * 4), spettro(n, 1.6, seme + 1, 2, f * 4)], -1) * amp
def celle(n, k, seme, sposta=None, vicini=3):
    """k punti a caso sul toro; restituisce distanze (in frazione di piastrella) e indici dei più vicini"""
    p = np.random.default_rng(seme).random((k, 2)); g = (np.arange(n) + .5) / n; q = np.stack(np.meshgrid(g, g), -1)
    if sposta is not None: q = q + sposta
    d, i = cKDTree(p, boxsize=1).query(np.mod(q, 1).reshape(-1, 2), k=vicini, workers=2); return d.reshape(n, n, vicini).astype(np.float32), i.reshape(n, n, vicini)
def sfoca(a, s): return gf(a, s, mode='wrap')
def normale(h, passo, forza=1.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * passo) * forza; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * passo) * forza
    l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, dy / l], -1) * .5 + .5      # v verso l'alto: la y della figura è girata
def cavo(h, s, q): return np.clip((h - sfoca(h, s)) / q, -1, 1)                                 # + sporge, - rientra
def salva(nome, a, q=88):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); cv2.imwrite(os.path.join(USCITA, nome + '.webp'), a[..., [2, 1, 0] + ([3] if a.shape[-1] == 4 else [])], [cv2.IMWRITE_WEBP_QUALITY, q]); print(nome, a.shape, os.path.getsize(os.path.join(USCITA, nome + '.webp')) // 1024, 'KB')

def pietra(n=1024, lato=1.6):
    """superficie di un concio consumato (i giunti li fa la geometria): calcare sfaldato, buchi, segni di scalpello, licheni"""
    px = lato / n; u = .001
    onda = spettro(n, 2.0, 1, 1, 14); m = spettro(n, 1.3, 2, 3, 120); f = spettro(n, .5, 3, 40, 400)
    h = 2.2 * u * onda + .8 * u * m + .22 * u * f
    # sfaldature: gradini morbidi seguendo il rumore largo
    t = (onda * .8 + m * .28) * 1.9; g = t - np.floor(t); h += 1.7 * u * (np.floor(t) + liscio(g, .0, .16)) * .8
    # scalpello: colpi obliqui, a chiazze
    chi = spettro(n, .2, 5, 30, 110, (1, .16)); chi = np.roll(chi, 0); chz = liscio(spettro(n, 2, 6, 1, 5), -.2, .9); h += .55 * u * np.clip(chi, -1.6, 1.2) * chz
    # buchi del calcare
    d, i = celle(n, 520, 7, storta(n, .008, 8, 30)); r = np.random.default_rng(9).random(520) ** 5; b = 1 - liscio(d[..., 0], .15 * .012 * (1 + 0 * r[i[..., 0]]), .003 + .009 * r[i[..., 0]]); b *= r[i[..., 0]] > .06; h -= b * (1.0 + 4.5 * r[i[..., 0]]) * u
    # crepe rade
    d2, _ = celle(n, 7, 12, storta(n, .035, 13, 8)); cr = 1 - liscio(d2[..., 1] - d2[..., 0], .0006, .0045); cr *= liscio(spettro(n, 1.6, 14, 1, 6), .25, .8); h -= 4.5 * u * cr
    cav = cavo(h, 7, 1.6 * u); cavl = cavo(h, 26, 3.5 * u); k = spettro(n, 1.7, 20, 1, 40); k2 = spettro(n, 1.2, 21, 4, 200)
    c = mix(esa('#5C5A56'), esa('#8E8A81'), liscio(.5 + .24 * k + .16 * k2 + .25 * cav, .05, .95)); c = mix(c, esa('#7B6F5C'), liscio(spettro(n, 1.9, 22, 1, 20), .35, 1.7) * .55)
    c = mix(c, esa('#2C2B2A'), np.clip(liscio(-cavl * .8 - cav * .32, .1, 1.1) + b * .06 + cr * .8, 0, 1) * .85)
    # licheni: croste chiare a bordi netti
    dl, il = celle(n, 60, 30, storta(n, .02, 31, 40)); rl = np.random.default_rng(32).random(60); li = 1 - liscio(dl[..., 0] + .012 * k2 * .5, .02 + .035 * rl[il[..., 0]] - .008, .02 + .035 * rl[il[..., 0]]); li *= (rl[il[..., 0]] > .45) * liscio(k2, -1.1, .4)
    c = mix(c, mix(esa('#8C9188'), esa('#A5A493'), liscio(f, -1, 1)), li * .55); h += li * .35 * u
    c *= (1 + .05 * f)[..., None]
    ruv = np.clip(.84 + .07 * k2 - .08 * cav + .1 * li + .08 * b, .55, 1)
    salva('pietra_colore', c, 86); salva('pietra_nr', np.dstack([normale(h, px, 1.25), ruv]), 90)

def _lastre(n, lato, seme=4):
    """disposizione a corsi irregolari, ripetibile: per ogni punto la distanza dal bordo (m), numero di lastra e coordinate nella lastra"""
    G = np.random.default_rng(seme); yy = [0, .58, 1.06, 1.80, 2.32, 3.02, 3.44, 4.0]; xs = []
    for r in range(len(yy) - 1):
        a = G.uniform(0, .9); v = []; x = a
        while x < a + lato - .42: v.append(x); x += G.uniform(.55, 1.25)
        if a + lato - v[-1] < .5: v.pop()
        xs.append(np.array(v))
    sp = storta(n, .0022, seme + 50, 10) * lato + storta(n, .0006, seme + 52, 60) * lato; g = (np.arange(n) + .5) / n * lato; X, Y = np.meshgrid(g, g); X = np.mod(X + sp[..., 0], lato); Y = np.mod(Y + sp[..., 1], lato)
    D = np.zeros((n, n), np.float32); I = np.zeros((n, n), int); U = np.zeros((n, n, 2), np.float32); num = 0
    for r in range(len(yy) - 1):
        m = (Y >= yy[r]) & (Y < yy[r + 1]); dy = np.minimum(Y - yy[r], yy[r + 1] - Y); v = xs[r]; w = np.r_[v, v[0] + lato]
        for j in range(len(v)):
            xx = np.where(X < v[0], X + lato, X); q = m & (xx >= w[j]) & (xx < w[j + 1]); dx = np.minimum(xx - w[j], w[j + 1] - xx)
            # angoli tondi e consumati: distanza dal rettangolo con raggio
            R = .05; a, b = np.maximum(R - dx, 0), np.maximum(R - dy, 0); d = np.where((a > 0) & (b > 0), R - np.hypot(a, b), np.minimum(dx, dy)); D[q] = d[q]; I[q] = num; U[q] = np.stack([(xx - (w[j] + w[j + 1]) / 2), Y - (yy[r] + yy[r + 1]) / 2], -1)[q]; num += 1
    return D, I, U, num

def lastre(n=2048, lato=4.0):
    px = lato / n; u = .001; D, I, U, num = _lastre(n, lato); G = np.random.default_rng(77); a = G.normal(0, 1, (num, 4))
    onda = spettro(n, 1.9, 1, 3, 40); m = spettro(n, 1.25, 2, 8, 300); f = spettro(n, .4, 3, 120, 900)
    liv = 5.0 * u * a[I, 0] + (U * a[I, 1:3]).sum(-1) * .014                                  # ogni lastra ha la sua quota e pendenza
    top = liv + 2.4 * u * onda + .7 * u * m + .2 * u * f - 5 * u * liscio(-(U ** 2).sum(-1), -.10, 0) * (a[I, 3] > .1)     # conca al centro di quelle più calpestate
    t = onda * 1.6 + m * .3 + a[I, 0] * 3; top += 1.4 * u * (np.floor(t) + liscio(t - np.floor(t), 0, .12)) * (a[I, 1] > .3)
    # scheggiature sul bordo e spigolo tondo
    sche = np.clip(spettro(n, 1.3, 9, 20, 160), -.2, 2.2); bordo = .007 + .009 * np.clip(sche, 0, 2); sp = liscio(D, .003, bordo + .018); top -= 9 * u * (1 - sp) ** 1.6
    # crepe: alcune lastre spaccate
    d2, i2 = celle(n, 46, 12, storta(n, .009, 13, 24)); rot = np.isin(I, np.flatnonzero(G.random(num) < .42)); cr = (1 - liscio((d2[..., 1] - d2[..., 0]) * lato, .002, .012)) * rot * liscio(spettro(n, 1.6, 14, 2, 10), -.5, .3); top -= 9 * u * cr
    d, i = celle(n, 5200, 7, storta(n, .001, 8, 60), 1); r = G.random(5200) ** 4; b = (1 - liscio(d[..., 0] if d.ndim == 3 else d, .0, .0009 + .0036 * r[i[..., 0]])) * (r[i[..., 0]] > .03); top -= b * (.8 + 3 * r[i[..., 0]]) * u
    giu = -15 * u + 2.6 * u * spettro(n, .9, 15, 30, 420) + 2 * u * onda; k = liscio(D, .001, .0065); h = np.where(top * k + giu * (1 - k) > giu, top * k + giu * (1 - k), giu)
    giunto = 1 - liscio(D, .002, .009); cav = cavo(h, 5, 1.4 * u); cavl = cavo(h, 30, 5 * u); k1 = spettro(n, 1.7, 20, 3, 60); k2 = spettro(n, 1.1, 21, 12, 500)
    c = mix(esa('#4F4E4C'), esa('#7F7B74'), liscio(.5 + .2 * k1 + .16 * k2 + .3 * cav + .16 * a[I, 3], .0, 1.0)); c = mix(c, esa('#6E6350'), liscio(k1 * .6 + a[I, 2], .7, 1.9) * .55); c = mix(c, esa('#565E64'), liscio(a[I, 0] - .3 * k1, .7, 1.7) * .3)
    c = mix(c, esa('#262422'), np.clip(liscio(-cavl * .8 - cav * .5, .12, 1.1) * .8 + cr * .8 + b * .4, 0, .92)); c = mix(c, mix(esa('#191612'), esa('#39322A'), liscio(spettro(n, .8, 25, 40, 500), -1, 1.2)), giunto * .94); c *= (1 + .045 * f)[..., None]
    H = np.clip((h + .030) / .048, 0, 1)                                                          # quota per far salire acqua, terra e muschio dai giunti
    nr = np.dstack([normale(h, px, 1.0), H]); salva('lastre_colore', c, 84); salva('lastre_nh', nr, 88)
    p = lambda z: cv2.resize(z, (n // 2, n // 2), interpolation=cv2.INTER_AREA); salva('lastre_colore_1k', p(c.astype(np.float32)), 84); salva('lastre_nh_1k', p(nr.astype(np.float32)), 88)
    np.savez_compressed(os.path.join(QUI, 'lastre_indici.npz'), I=I[::8, ::8].astype(np.uint8), D=D[::8, ::8])

def terra(n=1024, lato=2.0):
    """terra bagnata, ghiaia, foglie marce e cuscini di muschio"""
    px = lato / n; u = .001; on = spettro(n, 1.8, 1, 2, 30); m = spettro(n, 1.1, 2, 10, 300); f = spettro(n, .3, 3, 100, 500); h = 7 * u * on + 1.8 * u * m + .5 * u * f; k2 = spettro(n, 1.2, 21, 8, 300)
    c = mix(esa('#1E1914'), esa('#463B2E'), liscio(.45 + .2 * on + .25 * m + .08 * f, 0, 1))
    for k, rr, s in ((1700, .010, 4), (260, .021, 6)):                                             # sassi
        d, i = celle(n, k, s, storta(n, .0016, s + 40, 40)); G = np.random.default_rng(s); R = (.35 + .65 * G.random(k)) * rr; ok = G.random(k) < .55; q = np.clip(1 - (d[..., 0] / R[i[..., 0]]) ** 2, 0, 1) * ok[i[..., 0]]; pz = np.sqrt(q) * R[i[..., 0]] * lato * .42; w = liscio(q, .02, .22); h = np.maximum(h, h * .4 + pz) * w + h * (1 - w); tn = G.random(k)[i[..., 0]]; c = mix(c, mix(esa('#3F3D3A'), esa('#77726A'), np.clip(tn * .8 + .12 * k2, 0, 1)), w)
    mu = liscio(spettro(n, 1.7, 30, 2, 30) + .35 * m, .1, .75); d, i = celle(n, 5200, 33, storta(n, .001, 34, 80)); ciu = np.clip(1 - d[..., 0] / .011, 0, 1); h = h + mu * (6 * u + 7 * u * ciu + 1.2 * u * f)
    c = mix(c, mix(esa('#1B1F14'), esa('#4A5030'), liscio(ciu * .8 + .12 * f + .14 * k2, .1, .9)), mu * .93)
    G = np.random.default_rng(50); can = np.zeros((n, n), np.float32); col = np.zeros((n, n), np.float32)      # foglie: ellissi appuntite con nervatura, disegnate anche oltre il bordo
    for _ in range(150):
        x, y, a, l = G.uniform(0, n), G.uniform(0, n), G.uniform(0, 7), G.uniform(14, 30); s = np.linspace(-1, 1, 15); w = (1 - s ** 2) ** .8 * l * G.uniform(.26, .42) * (1 - .25 * s); P = np.r_[np.c_[s * l, w], np.c_[s[::-1] * l, -w[::-1]]]; R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); P = P @ R.T; v = G.uniform(.3, 1)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                Q = (P + [x + ox, y + oy]).astype(np.int32)
                if Q.max() < 0 or Q.min() > n: continue
                cv2.fillPoly(can, [Q], 1.); cv2.fillPoly(col, [Q], v); cv2.line(col, tuple(int(z) for z in Q[0]), tuple(int(z) for z in Q[14]), v * .55, 1, cv2.LINE_AA)
    c = mix(c, mix(esa('#2A1C12'), esa('#5E4326'), np.clip(col + .1 * k2, 0, 1)), can * .9); h = h + sfoca(can, 1.2) * 3.5 * u + can * sfoca(col, 1) * 2 * u
    cav = cavo(h, 6, 3 * u); c = mix(c, esa('#0C0A08'), liscio(-cav, .1, 1.1) * .75); H = np.clip((h + .012) / .05, 0, 1)
    salva('terra_colore', c, 84); salva('terra_nh', np.dstack([normale(h, px, .9), H]), 86)

def ferro(n=512, lato=.5):
    px = lato / n; u = .0004; on = spettro(n, 1.6, 1, 3, 30); m = spettro(n, 1.0, 2, 10, 200); f = spettro(n, .3, 3, 60, 256); d, i = celle(n, 420, 4); bo = liscio(d[..., 0], .0, .035); h = u * (1.2 * on + .8 * bo + .5 * m + .15 * f); k = liscio(.55 * on + .5 * m, .1, 1.0); h += k * u * (.8 + .5 * f)
    c = mix(esa('#26262A'), esa('#56555A'), liscio(.4 + .2 * m + .5 * cavo(h, 5, u), 0, 1)); c = mix(c, mix(esa('#2B1810'), esa('#69422A'), liscio(m + f * .5, -1.2, 1.3)), k * .9); salva('ferro_colore', c, 84); salva('ferro_nr', np.dstack([normale(h, px, 1.3), np.clip(.46 + .10 * m + .38 * k, .25, 1)]), 88)

def nuvole(n=512):
    a = spettro(n, 1.75, 5, 1, 120); b = spettro(n, 1.5, 9, 2, 160); c = np.dstack([liscio(a, -1.8, 2.2), liscio(b, -2, 2.2), liscio(spettro(n, 1.35, 12, 3, 200), -1.8, 2)]); salva('nuvole', c, 88)

def _tratto(im, P, r0, r1, col):
    P = np.asarray(P, float); n = len(P)
    for i in range(n - 1): cv2.line(im, tuple((P[i] * 16).astype(int)), tuple((P[i + 1] * 16).astype(int)), col, max(1, int(round(r0 + (r1 - r0) * i / n))), cv2.LINE_AA, 4)
def piante():
    """foglio 2048 x 1024: a sinistra tre ciuffi d'erba secca, a destra due edere mezze morte"""
    W, H = 2048, 1024; G = np.random.default_rng(3); A = np.zeros((H, W), np.float32); C = np.full((H, W, 3), esa('#3A3A28'), np.float32); D = lambda: (np.zeros((H, W), np.uint8))
    def posa(m, col): nonlocal A, C; m = m.astype(np.float32) / 255; C = mix(C, np.asarray(col, np.float32) * np.ones((H, W, 3), np.float32), m); A = np.maximum(A, m)
    for k in range(3):
        x0 = 2048 / 6 * k; w = 2048 / 6
        for l in range(9):
            m = D()
            for _ in range(9 + k * 2):
                b = x0 + w * G.normal(.5, .055); t = np.linspace(0, 1, 12); pie = G.normal(0, .46) * w; h = H * G.uniform(.22, .93) ** 1.15 * (1 - .12 * abs(pie) / w); P = np.c_[np.clip(b + pie * t ** 1.8 + 6 * np.sin(t * 5 + b), x0 + 8, x0 + w - 8), H - 4 - h * (t - .22 * abs(pie) / w * 2 * t ** 3)]; r = G.uniform(2.4, 5)
                for i in range(11): cv2.line(m, tuple((P[i] * 16).astype(int)), tuple((P[i + 1] * 16).astype(int)), 255, max(1, int(r * (1 - i / 11.5) ** .7)), cv2.LINE_AA, 4)
                if k == 2 and G.random() < .5: cv2.ellipse(m, tuple(P[-1].astype(int)), (4, 15), G.uniform(-30, 30), 0, 360, 255, -1, cv2.LINE_AA)
            posa(m, mix(esa('#16180F'), mix(esa('#5C5A3E'), esa('#8A7A55'), np.array(G.random())), np.array((l / 8) ** 1.5)))
    for k in range(2):
        x0 = 1024 + 512 * k; nodi = []; m = D()
        for s in range(7 + 3 * k):
            p = np.array([x0 + 512 * G.uniform(.25, .75), H - 2.]); a = -np.pi / 2 + G.normal(0, .25); P = [p]
            for i in range(int(G.uniform(26, 52))): a += G.normal(0, .22) + (-np.pi / 2 - a) * .06 + .9 * liscio(x0 + 150 - p[0], 0, 110) - .9 * liscio(p[0] - x0 - 362, 0, 110); p = p + 19 * np.array([np.cos(a), np.sin(a)]); p[0] = np.clip(p[0], x0 + 26, x0 + 486); P.append(p.copy()); nodi.append((p.copy(), i))
            _tratto(m, P, 8, 2, 255)
            for j in range(4, len(P) - 2, 3):
                q = P[j]; b = a + G.choice([-1, 1]) * G.uniform(.6, 1.4) - .3; R = [q]
                for i in range(int(G.uniform(4, 11))): b += G.normal(0, .3); q = q + 13 * np.array([np.cos(b), np.sin(b)]); q[0] = np.clip(q[0], x0 + 22, x0 + 490); R.append(q.copy()); nodi.append((q.copy(), i))
                _tratto(m, R, 3, 1, 255)
        posa(m, esa('#2A231C'))
        nodi = [z for z in nodi if G.random() < liscio(min(z[0][0] - x0, x0 + 512 - z[0][0]), 24, 95) and z[0][1] > 40]; G.shuffle(nodi); fo = [(esa('#1C2216'), .0), (esa('#2C3420'), .3), (esa('#454A2C'), .7), (esa('#5C4930'), .9)]; nn = nodi[:(330 if k == 0 else 210)] * 2
        for gr in range(8):
            m = D(); ve = D()
            for p, _ in nn[gr::8]:
                c = p + G.normal(0, 11, 2); l = G.uniform(11, 21); a = G.uniform(.9, 2.2); t = np.linspace(0, 2 * np.pi, 21); r = l * (.62 + .38 * np.abs(np.cos(t * 1.5)) ** 1.6) * np.where(np.abs(t - np.pi) < .5, .75, 1); Q = np.c_[r * np.cos(t), r * np.sin(t)] @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]) + c; cv2.fillPoly(m, [(np.clip(Q, [x0 + 4, 4], [x0 + 508, H - 2]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); cv2.line(ve, tuple(c.astype(int)), tuple((c + l * .8 * np.array([np.cos(a), np.sin(a)])).astype(int)), 255, 1, cv2.LINE_AA)
            om = cv2.GaussianBlur(np.roll(m, (5, 3), (0, 1)), (0, 0), 3); C *= (1 - .55 * om.astype(np.float32) / 255)[..., None]; i = int(np.clip(gr / 7 * 2.4 + G.normal(0, .5), 0, 3)); posa(m, fo[i][0]); C = mix(C, fo[i][0] * 1.7, ve / 255. * (m > 0) * .5)
    salva('piante', np.dstack([C, A]), 84)
def fondale():
    """quattro sagome da 512: due alberi morti, abbazia lontana con guglia, muro di rovine. Solo trasparenza"""
    S = 1024; m = np.zeros((S, S * 4), np.uint8); G = np.random.default_rng(21)
    def ramo(p, a, l, r, x0):
        P = [p]; n = 6
        for i in range(n): a += G.normal(0, .17); p = p + l / n * np.array([np.cos(a), np.sin(a)]); P.append(p)
        if min(q[0] for q in P) < x0 + 12 or max(q[0] for q in P) > x0 + S - 12 or min(q[1] for q in P) < 12: return
        _tratto(m, P, r, r * .62, 255)
        if r > 1.4:
            for k in range(2 if G.random() < .62 else 3): ramo(P[-1 - (k == 2) * 2], a + G.choice([-1, 1]) * G.uniform(.25, .8) * (1 if k else .5), l * G.uniform(.66, .86), r * G.uniform(.55, .72), x0)
    for k in range(2):
        x0 = S * k; ramo(np.array([x0 + S * .5, S - 1.]), -np.pi / 2 + (.10 if k else -.06), 250 - 30 * k, 44 - 8 * k, x0)
        for s in (-1, 1): cv2.line(m, (int(x0 + S * .5), S - 60), (int(x0 + S * .5 + s * 46), S), 255, 22, cv2.LINE_AA)
    F = lambda P, x0, c=255: cv2.fillPoly(m, [((np.array(P, float) * [S, -S] + [x0, S]) * 16).astype(np.int32)], c, cv2.LINE_AA, 4)
    def finestra(x, y, w, h, x0): t = np.linspace(0, 1, 7); F([(x - w, y), (x + w, y)] + [(x + w * (1 - u ** 2), y + h * (.55 + .45 * u)) for u in t] + [(x - w * (1 - u ** 2), y + h * (.55 + .45 * u)) for u in t[::-1]], x0, 0)
    x0 = 2 * S; F([(.02, 0), (.02, .20), (.05, .23), (.09, .20), (.12, .30), (.40, .33), (.42, .30), (.62, .30), (.62, 0)], x0); F([(.60, 0), (.60, .56), (.615, .60), (.63, .57), (.645, .57), (.70, .97), (.755, .57), (.77, .57), (.785, .60), (.80, .55), (.80, .30), (.84, .27), (.86, .14), (.93, .10), (.97, 0)], x0)
    for x in (.17, .24, .31, .38): F([(x - .008, .30), (x, .41), (x + .008, .30)], x0); finestra(x + .035, .06, .015, .17, x0)
    finestra(.70, .34, .030, .17, x0); finestra(.665, .08, .012, .14, x0); finestra(.735, .08, .012, .14, x0)
    for y in (.65, .73, .81): [F([(.70 + s * (.97 - y) * .137, y - .012), (.70 + s * ((.97 - y) * .137 + .017), y + .012), (.70 + s * (.97 - y) * .120, y + .014)], x0) for s in (-1, 1)]
    x0 = 3 * S; x = np.linspace(0, 1, 60); cim = np.interp(x, [0, .1, .18, .3, .36, .5, .56, .7, .78, .9, 1], [.10, .30, .62, .66, .48, .52, .74, .70, .36, .30, .05]) + G.normal(0, .012, 60); F([(0, 0)] + [(a, b) for a, b in zip(np.repeat(x, 2)[1:], np.repeat(cim, 2)[:-1])] + [(1, 0)], x0); [finestra(a, .06, .052, .42, x0) for a in (.24, .44, .63)]; finestra(.82, .05, .035, .2, x0); cv2.circle(m, (int(x0 + S * .635), int(S * (1 - .60))), 38, 0, -1, cv2.LINE_AA)
    m = cv2.resize(m, (2048, 512), interpolation=cv2.INTER_AREA); salva('fondale', np.dstack([m / 255.] * 3), 80)

if __name__ == '__main__':
    os.makedirs(USCITA, exist_ok=True)
    for w in (sys.argv[1:] or ['pietra', 'lastre', 'terra', 'ferro', 'nuvole', 'piante', 'fondale']): globals()[w]()
