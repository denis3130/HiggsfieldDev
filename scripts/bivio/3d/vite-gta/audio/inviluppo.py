# inviluppo.py file.mp3 [file2 ...] [--passo 0.25]
# Strumento per scegliere i tagli dei suoni senza ascoltarli: durata, attacco (primo istante sopra il picco -30 dB), picco e una riga con un carattere
# ogni «passo» secondi (livello RMS rispetto al picco: ' ' < -50 dB, '.' < -40, ':' < -30, '-' < -24, '=' < -18, '+' < -12, '*' < -6, '#' vicino al picco).
import sys, subprocess, numpy as np
passo = 0.25; fs = []
a = sys.argv[1:]; i = 0
while i < len(a):
    if a[i] == '--passo': passo = float(a[i + 1]); i += 2
    else: fs.append(a[i]); i += 1
SR = 16000
for f in fs:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32)
    if len(x) == 0: print(f, 'vuoto'); continue
    w = int(0.01 * SR); n = len(x) // w
    r = 10 * np.log10((x[:n * w].reshape(n, w) ** 2).mean(axis=1) + 1e-12)
    pk = r.max(); att = np.argmax(r > pk - 30) * 0.01; tpk = np.argmax(r) * 0.01
    k = int(passo / 0.01); m = n // k
    rr = r[:m * k].reshape(m, k).max(axis=1) - pk
    s = ''.join('#' if v > -3 else '*' if v > -6 else '+' if v > -12 else '=' if v > -18 else '-' if v > -24 else ':' if v > -30 else '.' if v > -40 else ' ' for v in rr)
    print(f'{f.split("/")[-1]}: {len(x) / SR:.2f} s, attacco {att:.2f} s, picco {tpk:.2f} s ({pk:.0f} dB), mediana {np.median(r[r > pk - 40]):.0f} dB')
    for j in range(0, len(s), 80): print(f'  {j * passo:6.1f} |{s[j:j + 80]}')
