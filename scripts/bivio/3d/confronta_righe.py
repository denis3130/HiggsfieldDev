# confronta_righe.py <vo.wav> <parole.json> [righe...]: per ogni riga del copione tono (F0 mediano e escursione), volume dei tratti parlati,
# brillantezza (centroide spettrale) e velocità (parole al secondo senza le pause), per sentire "a numeri" se una riga suona diversa dalle altre
import sys, json, numpy as np, soundfile as sf
a, sr = sf.read(sys.argv[1], dtype='float32'); a = a if a.ndim == 1 else a.mean(1)
P = json.load(open(sys.argv[2])); righe = [int(x) for x in sys.argv[3:]] or list(range(1, len(P) + 1))
def f0_frame(x):
    x = x - x.mean(); 
    if np.sqrt((x ** 2).mean()) < 0.01: return None
    lo, hi = int(sr / 320), int(sr / 70); n = len(x); X = np.fft.rfft(x, 2 * n); ac = np.fft.irfft(X * np.conj(X))[:n]; ac /= ac[0] + 1e-9
    k = lo + int(np.argmax(ac[lo:hi])); return sr / k if ac[k] > 0.55 else None
W, H = int(0.04 * sr), int(0.01 * sr)
print('riga   F0 med  F0 10-90%     dB parlato  centroide  parole/s  testo')
for i in righe:
    r = P[i - 1]; t0, t1 = r[0][0], r[-1][1]; x = a[int(t0 * sr):int(t1 * sr)]
    f0 = []; cen = []; db = []
    for s in range(0, len(x) - W, H):
        fr = x[s:s + W]; e = np.sqrt((fr ** 2).mean())
        if e < 0.01: continue
        db.append(20 * np.log10(e)); v = f0_frame(fr)
        if v: f0.append(v)
        sp = np.abs(np.fft.rfft(fr * np.hanning(W))); fq = np.fft.rfftfreq(W, 1 / sr); cen.append((sp * fq).sum() / (sp.sum() + 1e-9))
    parl = sum(w[1] - w[0] for w in r)
    f0 = np.array(f0); txt = ' '.join(w[2] for w in r)
    print(f'{i:4d}  {np.median(f0):6.0f} Hz  {np.percentile(f0,10):4.0f}-{np.percentile(f0,90):4.0f} Hz  {np.mean(db):7.1f} dB  {np.mean(cen):7.0f} Hz  {len(r)/parl:6.2f}    {txt[:60]}')
