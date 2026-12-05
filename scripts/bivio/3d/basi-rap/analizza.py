# analizza.py [cartella]: per ogni campione la durata, il silenzio iniziale, il picco e (per le note) la frequenza vera,
# stimata con l'autocorrelazione sulla parte ferma del suono: i titoli delle note a volte sono sbagliati di un semitono.
import os, sys, glob, json, subprocess
import numpy as np
SR = 48000
DIR = sys.argv[1] if len(sys.argv) > 1 else '/home/user/lavoro3d/campioni_rap'
NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def leggi(p):
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(a, np.float32)
def f0(x):                                                # YIN: la differenza normalizzata, il primo minimo sotto la soglia
    W, maxlag, minlag = 2048, int(SR / 28), int(SR / 2500)
    stime = []
    for st in np.linspace(0.06, 0.45, 7):
        i = int(st * len(x))
        if i + W + maxlag > len(x): break
        fr = x[i:i + W + maxlag].astype(np.float64)
        e = np.concatenate([[0], np.cumsum(fr ** 2)])
        F = np.fft.rfft(fr, 2 * len(fr)); r = np.fft.irfft(F * np.conj(np.fft.rfft(fr[:W], 2 * len(fr))))[:maxlag + 1]
        tau = np.arange(maxlag + 1)
        d = e[W] + (e[tau + W] - e[tau]) - 2 * r
        d[0] = 0; c = np.cumsum(d[1:]); dn = np.ones_like(d); dn[1:] = d[1:] * np.arange(1, maxlag + 1) / (c + 1e-12)
        k = None
        for t2 in range(minlag, maxlag - 1):
            if dn[t2] < 0.2 and dn[t2] <= dn[t2 + 1]:
                k = t2; break
        if k is None: continue
        a2, b2, c2 = dn[k - 1], dn[k], dn[k + 1]; den = a2 - 2 * b2 + c2
        dd = 0.5 * (a2 - c2) / den if abs(den) > 1e-9 else 0.0
        stime.append(SR / (k + max(-0.5, min(0.5, dd))))
    return float(np.median(stime)) if stime else None
def nome(f):
    m = 69 + 12 * np.log2(f / 440.0); k = int(round(m)); return f'{NOTE[k % 12]}{k // 12 - 1} ({m - k:+.2f})', m
res = {}
for p in sorted(glob.glob(os.path.join(DIR, '*.ogg'))):
    x = leggi(p); n = os.path.basename(p)[:-4]
    pk = float(np.abs(x).max()); th = pk * 0.05
    on = int(np.argmax(np.abs(x) > th)); dur = len(x) / SR
    env = np.abs(x[on:]); fine = on + (len(env) - int(np.argmax(env[::-1] > pk * 0.003)))
    cen = None
    seg = x[on:on + SR // 4]
    if len(seg) > 256:
        S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))); fr = np.fft.rfftfreq(len(seg), 1 / SR); cen = float((S * fr).sum() / (S.sum() + 1e-9))
    f = None if n.split('_')[0] in ('kick', 'snare', 'hat', 'ohat', 'clap', 'crash', 'rev', 'scratch', 'vinyl') else f0(x[on:])
    nm = nome(f) if f else ('', None)
    res[n] = {'durata': round(dur, 2), 'attacco': round(on / SR, 3), 'coda': round(fine / SR, 2), 'picco_db': round(20 * np.log10(pk + 1e-9), 1), 'centroide': round(cen or 0), 'f0': round(f, 2) if f else None, 'midi': round(nm[1], 2) if nm[1] else None}
    print(f'{n:10} {dur:6.2f}s attacco {on / SR:5.3f} coda {fine / SR:6.2f} picco {20 * np.log10(pk + 1e-9):6.1f} dB centroide {cen or 0:6.0f} Hz  {("f0 %.1f Hz = %s" % (f, nm[0])) if f else ""}')
json.dump(res, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'analisi.json'), 'w'), indent=1)
