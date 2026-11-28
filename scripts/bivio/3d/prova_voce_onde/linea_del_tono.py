# linea_del_tono.py: la prova del 28/11 (screen «Tonal / Great Rhythm» mandato dall'utente): le stesse righe lette in tre modi, con la linea del tono
# disegnata come nello screen (un'onda per frase, due puntini nelle pause vere, il cursore blu). Le registrazioni di Luc restano sulla macchina.
# prova della voce «a onde» (screen Tonal / Great Rhythm): tre versioni delle righe 2-3 dell'episodio 3, con la linea del tono disegnata
import json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B = os.environ.get('EP', 'ep3')      # la cartella del film (per i caratteri e le parole); l'audio della prova (luc_onde.mp3) sta nella cartella da cui si lancia
SR = 48000; W, Hh = 1080, 1920; FPS = 30
def carica(f, ss=None, t=None, sr=SR):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', f'{ss}'] if ss is not None else []) + (['-t', f'{t}'] if t is not None else []) + ['-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True).stdout, dtype=np.float32).copy()
R = json.load(open(f'{B}/assets/parole.json')); r2, r3 = R[1], R[2]
T0, T1 = r2[0][0] - 0.12, r3[-1][1] + 0.25
A = carica(f'{B}/audio/vo.wav', T0, T1 - T0)
Bv = None
C = carica('luc_onde.mp3', 0.05)
C = C * (10 ** ((20 * np.log10(np.sqrt(np.mean(A[np.abs(A) > 0.02] ** 2))) - 20 * np.log10(np.sqrt(np.mean(C[np.abs(C) > 0.02] ** 2)))) / 20))   # stesso volume della voce di adesso
VERS = [('1 · COM\'È ADESSO', '', A), ('2 · SOLO IL RITMO', 'gratis: stessa pausa dopo ogni frase', A), ('3 · LUC A ONDE', 'frasi brevi, 0,45 crediti', C)]
GAP = 0.9
# --- la linea del tono (YIN su finestre da 40 ms, passo 10 ms)
def f0(x, sr=SR):
    y = x[::3]; s = sr // 3; Wn = int(0.04 * s); Hp = int(0.01 * s); out = []
    for i in range(0, len(y) - Wn, Hp):
        w = y[i:i + Wn]
        if np.sqrt(np.mean(w ** 2)) < 0.012: out.append(np.nan); continue
        tmin, tmax = int(s / 300), int(s / 65)
        d = np.array([np.sum((w[:Wn - t] - w[t:]) ** 2) for t in range(tmax + 1)])
        cm = np.r_[1, d[1:] * np.arange(1, len(d)) / np.maximum(np.cumsum(d[1:]), 1e-9)]
        t = np.argmin(cm[tmin:tmax]) + tmin; out.append(s / t if cm[t] < 0.25 else np.nan)
    return np.array(out)
fD = ImageFont.truetype(f'{B}/fonts/display.ttf', 70); fU = ImageFont.truetype(f'{B}/fonts/ui.ttf', 40); fT = ImageFont.truetype(f'{B}/fonts/ui.ttf', 44)
TESTO = ['«Mezza targa basta», dice il maresciallo.', 'La macchina è intestata a un poliziotto.', 'Adesso ha un nome: Dario Riva.']
basi = []; stat = []
def regioni(x):
    # le pause vere: almeno 0,25 s sotto -46 dB (non le consonanti sorde)
    Hp = int(0.01 * SR); e = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + Hp] ** 2)) + 1e-9) for i in range(0, len(x) - Hp, Hp)])
    zitto = e < -46; reg = []; i = 0; n = len(zitto)
    while i < n:
        if zitto[i]: i += 1; continue
        j = i
        while j < n:
            if zitto[j]:
                k = j
                while k < n and zitto[k]: k += 1
                if k - j >= 25 or k == n: break
                j = k
            else: j += 1
        reg.append((i, j)); i = j
    return reg
# B: lo stesso audio di adesso, con la stessa pausa (0,5 s) dopo ogni frase, misurata sul silenzio vero
PAUSA = 0.5; rg = regioni(A); pezzi = []
for k, (a0, b0) in enumerate(rg):
    pezzi.append(A[max(0, int((a0 * 0.01 - 0.03) * SR)):int((b0 * 0.01 + 0.03) * SR)])
    if k + 1 < len(rg): pezzi.append(np.zeros(int((PAUSA - 0.06) * SR), np.float32))
VERS[1] = (VERS[1][0], VERS[1][1], np.concatenate(pezzi))
for nome, nota, x in VERS:
    f = f0(x); dur = len(x) / SR; n = len(f)
    st = 12 * np.log2(f / np.nanmedian(f))
    g = Image.new('RGB', (W, Hh)); gd = ImageDraw.Draw(g)
    for y in range(Hh): gd.line([(0, y), (W, y)], fill=(20 + y * 14 // Hh, 22 + y * 12 // Hh, 30 + y * 16 // Hh))
    im = g; d = ImageDraw.Draw(im)
    d.text((W / 2, 230), nome, font=fD, fill='#FFFFFF', anchor='mm')
    if nota: d.text((W / 2, 310), nota, font=fU, fill='#AEB6C6', anchor='mm')
    X = lambda i: 60 + (W - 120) * (i * 0.01) / dur
    Y = lambda v: 760 - 30 * v
    reg = regioni(x); pause = []; ampiezze = []
    for a, b in reg:
        v = st[a:min(b, n)].copy()
        if np.sum(~np.isnan(v)) < 5: continue
        med = np.nanmedian(v); v[np.abs(v - med) > 6] = np.nan            # i salti d'ottava
        idx = np.arange(len(v)); ok = ~np.isnan(v)
        v = np.interp(idx, idx[ok], v[ok])                                  # attraverso le consonanti
        k = 25; ker = np.exp(-0.5 * ((np.arange(-2 * k, 2 * k + 1)) / k) ** 2); ker /= ker.sum()
        vs = np.convolve(np.pad(v, 2 * k, mode='edge'), ker, mode='same')[2 * k:-2 * k]
        pts = [(X(a + i), Y(vs[i])) for i in range(0, len(vs), 2)]
        d.line(pts, fill='#FFFFFF', width=9, joint='curve')
        for p in (pts[0], pts[-1]): d.ellipse([p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14], fill='#FFFFFF')
        ampiezze.append(float(vs.max() - vs.min()))
    for k2, riga in enumerate(TESTO): d.text((W / 2, 1290 + k2 * 62), riga, font=fT, fill='#C9CFDB', anchor='mm')
    pz = [round((reg[i + 1][0] - reg[i][1]) * 0.01, 2) for i in range(len(reg) - 1)]
    stat.append((nome, round(dur, 1), 'onde', len(reg), 'pause', pz, 'salita e discesa media (semitoni)', round(float(np.mean(ampiezze)), 1)))
    basi.append((im, dur))
for s in stat: print(s)
# audio: le tre versioni una dopo l'altra, con un respiro di silenzio
aud = []
for (_, _, x) in VERS: aud += [x, np.zeros(int(GAP * SR), np.float32)]
aud = np.concatenate(aud); aud = aud / max(1e-6, np.abs(aud).max()) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', 'prova_audio.wav'], input=aud.tobytes(), check=True)
# video: il cursore blu che scorre sulla linea (come nello screen)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{Hh}', '-r', str(FPS), '-i', '-', '-i', 'prova_audio.wav', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', 'prova_voce_a_onde.mp4'], stdin=subprocess.PIPE)
for im, dur in basi:
    nf = int((dur + GAP) * FPS)
    for k in range(nf):
        t = k / FPS; fr = im.copy(); d = ImageDraw.Draw(fr)
        x = 60 + (W - 120) * min(1, t / dur)
        d.rounded_rectangle([x - 9, 560, x + 9, 960], radius=9, fill='#8CC8F5')
        p.stdin.write(fr.tobytes())
p.stdin.close(); p.wait(); print('fatto')
