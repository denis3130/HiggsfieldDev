# monta.py <cartella fotogrammi> <parole.json> <mix.wav> <uscita.mp4> [anteprima]: fotogrammi mancanti interpolati (flusso ottico), sottotitoli parola per parola, carte A/B, grana, 1080x1920
import json, os, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import regia as g
D, PAR, MIX, OUT = sys.argv[1:5]; SALTA = int(sys.argv[5]) if len(sys.argv) > 5 else 1
W, H = 1080, 1920; FT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../bivio/fonts/Roboto-Black.ttf'); font = lambda s: ImageFont.truetype(FT, s)
ci = sorted(int(f[:5]) for f in os.listdir(D) if f.endswith('.png')); setc = set(ci); ST = [int(np.ceil(s * g.FPS - 1e-6)) for s in g.STACCHI]; mem = {}
def leggi(i):
    if i not in mem:
        if len(mem) > 6: mem.pop(next(iter(mem)))
        mem[i] = cv2.resize(cv2.imread(f'{D}/{i:05d}.png'), (W, H), interpolation=cv2.INTER_LANCZOS4)
    return mem[i]
DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); GX, GY = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); flussi = {}
def flusso(a, b):
    if (a, b) not in flussi:
        if len(flussi) > 4: flussi.clear()
        p, q = (cv2.cvtColor(cv2.resize(leggi(x), (W // 2, H // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for x in (a, b)); flussi[a, b] = [cv2.resize(cv2.GaussianBlur(DIS.calc(x, y, None), (0, 0), 3), (W, H)) * 2 for x, y in ((p, q), (q, p))]
    return flussi[a, b]
def quadro(i):
    if i in setc: return leggi(i)
    s = max(k for k in ST if k <= i); f = min([k for k in ST if k > i]); a = max([c for c in ci if s <= c < i], default=None); b = min([c for c in ci if i < c < f], default=None)
    if a is None or b is None: return leggi(b if a is None else a)
    k = (i - a) / (b - a); fa, fb = flusso(a, b); A = cv2.remap(leggi(a), GX - fa[..., 0] * k, GY - fa[..., 1] * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); B = cv2.remap(leggi(b), GX - fb[..., 0] * (1 - k), GY - fb[..., 1] * (1 - k), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return cv2.addWeighted(A, 1 - k, B, k, 0)
# sottotitoli: gruppi di 2-3 parole, quella detta è gialla
GR = []
for (a, b, t), riga in zip(g.VOCE, json.load(open(PAR))):
    ws = [(w[0] - a + t, w[1] - a + t, w[2]) for w in riga]; q = []
    for w in ws:
        q.append(w)
        if len(q) == 3 or len(' '.join(x[2] for x in q)) > 13 or w[2][-1] in '.,:?…»': GR.append(q); q = []
    if q: GR.append(q)
TESTI = {}
def sottotitolo(im, t):
    for k, q in enumerate(GR):
        fine = min(q[-1][1] + 0.35, GR[k + 1][0][0] if k + 1 < len(GR) else 1e9)
        if q[0][0] - 0.04 <= t < fine:
            j = max([i for i, w in enumerate(q) if t >= w[0] - 0.04], default=0); ch = (k, j)
            if ch not in TESTI:
                L = Image.new('RGBA', (W, 260), (0, 0, 0, 0)); d = ImageDraw.Draw(L); pr = [w[2].upper() for w in q]; s = 92
                while d.textlength(' '.join(pr), font(s)) > W - 130: s -= 4
                f = font(s); x = (W - d.textlength(' '.join(pr), f)) / 2
                for i, w in enumerate(pr): d.text((x, 130), w, font=f, anchor='lm', fill='#FFD23C' if i == j else 'white', stroke_width=8, stroke_fill='black'); x += d.textlength(w + ' ', f)
                om = Image.new('RGBA', L.size, (0, 0, 0, 0)); om.putalpha(L.getchannel('A').filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.6))); TESTI[ch] = Image.alpha_composite(om, L)
            im.paste(TESTI[ch], (0, 170), TESTI[ch]); return
def carta(lettera, colore, righe, foto):
    w, h = 940, 420; C = Image.new('RGBA', (w, h), (0, 0, 0, 0)); m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), 44, fill=255); B = Image.new('RGB', (w, h), '#12161A'); f = foto.resize((420, 420), Image.LANCZOS); B.paste(f, (0, 0)); d = ImageDraw.Draw(B)
    d.ellipse((470, 42, 594, 166), fill=colore); d.text((532, 105), lettera, font=font(92), anchor='mm', fill='#101214'); [d.text((470, 238 + 84 * i), r, font=font(76), anchor='lm', fill='white') for i, r in enumerate(righe)]
    C.paste(B, (0, 0), m); ImageDraw.Draw(C).rounded_rectangle((3, 3, w - 4, h - 4), 42, outline=colore, width=7); return C
def crepe(im):
    r = np.random.default_rng(8); S = Image.new('L', (im.width * 2, im.height * 2), 0); d = ImageDraw.Draw(S); cx, cy = S.width * 0.60, S.height * 0.36; an = np.sort(r.uniform(0, 6.283, 15)); R = []
    for a in an:
        p = (cx, cy); q = [p]; b = a
        for k in range(9): b += r.normal(0, 0.12); l = S.width * r.uniform(0.05, 0.12); p = (p[0] + np.cos(b) * l, p[1] + np.sin(b) * l); q.append(p)
        R.append(q); d.line(q, fill=255, width=4)
    for k in (1, 2, 4):
        for u, v in zip(R, R[1:] + R[:1]):
            if r.random() < 0.8: d.line([u[k], v[k]], fill=210, width=3)
    d.ellipse((cx - 16, cy - 16, cx + 16, cy + 16), fill=255); S = S.resize(im.size, Image.LANCZOS); n = np.asarray(im, float); s = np.asarray(S, float)[..., None] / 255; om = np.roll(s, (2, 2), (0, 1)); return Image.fromarray(np.clip(n * (1 - 0.6 * om) + 235 * s, 0, 255).astype(np.uint8))
def prendi(i, box): i = min(ci, key=lambda c: abs(c - i)); return Image.fromarray(cv2.cvtColor(leggi(i), cv2.COLOR_BGR2RGB)).crop(box)
CA = carta('A', '#F2B632', ['Apri', 'la porta'], prendi(1008, (330, 420, 1050, 1140)).point(lambda v: min(255, int(v * 1.5)))); CB = carta('B', '#4FB4F0', ['Rompi', 'il vetro'], crepe(prendi(640, (180, 420, 900, 1140))))
SF = cv2.GaussianBlur(leggi(min(ci, key=lambda c: abs(c - (ST[-1] - 1)))), (0, 0), 16); TA, TB, TC = g.VOCE[11][2], g.VOCE[12][2], g.VOCE[13][2]
def carte(t):
    z = 1.04 + 0.05 * (t - g.CARTE) / (g.FINE - g.CARTE); M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, z); f = cv2.warpAffine(SF, M, (W, H)); im = Image.fromarray((cv2.cvtColor(f, cv2.COLOR_BGR2RGB) * 0.45).astype(np.uint8))
    for C, y0, t0, attiva in ((CA, 520, g.CARTE + 0.10, TA <= t < TB or t >= TC), (CB, 990, g.CARTE + 0.25, TB <= t < TC or t >= TC)):
        e = g.ls(0, 0.35, t - t0)
        if e <= 0: continue
        s = (1.0 + 0.012 * np.sin((t - t0) * 2.4)) * (1.03 if attiva else 0.97); c = C.resize((int(C.width * s), int(C.height * s)), Image.LANCZOS)
        if not attiva and t >= TA: c = Image.eval(c, lambda v: v); r, g_, b, a = c.split(); c = Image.merge('RGBA', [x.point(lambda v: int(v * 0.45)) for x in (r, g_, b)] + [a])
        im.paste(c, (int((W - c.width) / 2 + (1 - e) * 900 * (-1 if y0 < 600 else 1)), int(y0 + (C.height - c.height) / 2)), c)
    if t >= TC:
        e = g.ls(0, 0.3, t - TC); d = ImageDraw.Draw(im); p = 1 + 0.03 * np.sin((t - TC) * 5); d.text((W / 2, 1545), 'SCRIVI A O B', font=font(int(88 * p * max(0.05, e))), anchor='mm', fill='white', stroke_width=6, stroke_fill='black'); d.text((W / 2, 1640), 'NEI COMMENTI', font=font(int(62 * max(0.05, e))), anchor='mm', fill='#FFD23C', stroke_width=5, stroke_fill='black')
    return im
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = (1 - 0.38 * np.clip(np.hypot((xx / W - 0.5) * 1.25, (yy / H - 0.48) * 1.05) * 1.35 - 0.25, 0, 1) ** 1.6)[..., None].astype(np.float32); R = np.random.default_rng(1); GRANA = [cv2.GaussianBlur(R.normal(0, 1, (H + 64, W + 64)).astype(np.float32), (0, 0), 0.9) * 7.5 for _ in range(4)]
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(g.FPS / SALTA), '-i', '-', '-i', MIX, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
for i in range(0, int(g.FINE * g.FPS), SALTA):
    t = i / g.FPS
    if t < g.CARTE:
        f = quadro(i); n = cv2.addWeighted(f, 1.35, cv2.GaussianBlur(f, (0, 0), 1.6), -0.35, 0); n = cv2.cvtColor(n, cv2.COLOR_BGR2RGB).astype(np.float32)
        l = 24.1 <= t < 34.05 or 43.1 <= t; n *= VIG if not l else 0.5 + 0.5 * VIG
        dx, dy = R.integers(0, 64, 2); n += GRANA[i % 4][dy:dy + H, dx:dx + W, None] * (0.45 + 0.55 * (1 - n.mean(2, keepdims=True) / 255)); im = Image.fromarray(np.clip(n, 0, 255).astype(np.uint8))
    else: im = carte(t)
    sottotitolo(im, t); enc.stdin.write(im.tobytes())
enc.stdin.close(); enc.wait(); print('scritto', OUT)
