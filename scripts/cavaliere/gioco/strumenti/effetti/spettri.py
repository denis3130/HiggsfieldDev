"""Foglio di controllo dei suoni: per ogni file onda, spettrogramma, durata, picco, fondo.
uso: python -I spettri.py uscita.png [--colonne 4] file...      (accetta wav e mp3)"""
import sys, os, subprocess, numpy as np, cv2
from scipy.signal import spectrogram
SR = 44100
def leggi(f):
    d = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(d, np.float32)
def casella(f, w=460, h=230, tmax=0):
    x = leggi(f); im = np.zeros((h, w, 3), np.uint8)
    if tmax: x = x[:int(tmax * SR)]
    if len(x) < 600: return im
    fr, t, S = spectrogram(x, SR, nperseg=1024 if len(x) > 8000 else 256, noverlap=768 if len(x) > 8000 else 200)
    S = 10 * np.log10(S + 1e-12); y = np.geomspace(40, 20000, 150); ri = np.clip(np.searchsorted(fr, y), 0, len(fr) - 1)
    P = np.clip((S[ri][::-1] + 105) / 75, 0, 1); P = cv2.resize((P * 255).astype(np.uint8), (w, 150), interpolation=cv2.INTER_AREA)
    im[20:170] = cv2.applyColorMap(P, cv2.COLORMAP_INFERNO)
    n = np.linspace(0, len(x), w + 1).astype(int)
    for i in range(w):
        p = x[n[i]:max(n[i] + 1, n[i + 1])]; a, b = int(200 - 28 * p.max()), int(200 - 28 * p.min()); im[max(171, a):min(h, b + 1), i] = (180, 220, 140)
    r = np.sqrt(np.convolve(x * x, np.ones(441) / 441, 'same'))[::441] + 1e-7; fondo = 20 * np.log10(np.percentile(r, 5)); m = 20 * np.log10(r.max())
    s = f"{os.path.splitext(os.path.basename(f))[0]} {len(x)/SR:.2f}s pk{20*np.log10(abs(x).max()+1e-6):.0f} rms{m:.0f} fondo{fondo:.0f}"
    cv2.putText(im, s, (4, 14), cv2.FONT_HERSHEY_SIMPLEX, .42, (255, 255, 255), 1, cv2.LINE_AA)
    passo = 10 ** np.floor(np.log10(len(x) / SR)); passo = passo / 2 if len(x) / SR / passo < 3 else passo
    for k in np.arange(0, len(x) / SR, passo): cv2.line(im, (int(k * SR / len(x) * w), 165), (int(k * SR / len(x) * w), 175), (255, 255, 0), 1)
    cv2.putText(im, f"tacca {passo:g}s", (w - 90, h - 4), cv2.FONT_HERSHEY_SIMPLEX, .35, (255, 255, 0), 1); im[:, -2:] = 90; im[-2:] = 90
    return im
if __name__ == '__main__':
    a = sys.argv[1:]; out = a.pop(0); c = 4
    if a[0] == '--colonne': c = int(a[1]); a = a[2:]
    C = [casella(f) for f in a]
    while len(C) % c: C.append(np.zeros_like(C[0]))
    cv2.imwrite(out, np.vstack([np.hstack(C[i:i + c]) for i in range(0, len(C), c)])); print(out)
