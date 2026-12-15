#!/usr/bin/env python3
# controllo.py [a:b] [soglia_dB]   — dopo «mix_gta.py --stems»: quanto sta sotto la voce tutto il resto, PAROLA per parola.
# Per ogni parola di assets/parole.json confronta il livello della voce (RMS sulla parola, banda 250 Hz-5 kHz) con quello dei suoni e della musica sotto la stessa parola.
# Stampa i percentili e le parole in cui il fondo (suoni + musica) sta a meno di <soglia> dB sotto la voce (default 12): lì la voce potrebbe non capirsi.
# Senza intervallo e con audio/mix.wav presente controlla anche i buchi di silenzio assoluto e il livello minuto per minuto.
import sys, os, json, wave, numpy as np
from scipy.signal import butter, sosfiltfilt
LAV = '/home/user/lavoro3d/gta-audio/work'; B = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(B)
def leggi(fi):
    w = wave.open(fi); n = w.getnframes(); x = np.frombuffer(w.readframes(n), '<i2').reshape(-1, w.getnchannels()).astype(np.float32) / 32768; return x, w.getframerate()
v, sr = leggi(os.path.join(LAV, 'stem_voce.wav')); s, _ = leggi(os.path.join(LAV, 'stem_suoni.wav')); m, _ = leggi(os.path.join(LAV, 'stem_musica.wav'))
a, b = 0.0, len(v) / sr; soglia = 12.0; solo_mix = True
for arg in sys.argv[1:]:
    if ':' in arg: a, b = [float(q) for q in arg.split(':')]; solo_mix = False
    else: soglia = float(arg)
par = json.load(open(os.path.join(R, 'assets', 'parole.json')))
def db(x): return 10 * np.log10((x ** 2).mean() + 1e-12)
# banda del parlato (250 Hz - 5 kHz): il sub-basso dei colpi non copre le consonanti, i fruscii e i mormorii sì
sos = butter(4, [250, 5000], 'bandpass', fs=sr, output='sos')
def banda(x, i, j):
    k = int(0.15 * sr); i0 = max(0, i - k); j0 = min(len(x), j + k)
    y = sosfiltfilt(sos, x[i0:j0], axis=0); return y[i - i0:y.shape[0] - (j0 - j)]
righe = []
for st, en, parola, riga in par:
    if st < a or en > b: continue
    i, j = int(st * sr), int(en * sr)
    if j - i < 0.08 * sr: continue
    dv, ds, dm = db(banda(v, i, j)), db(banda(s, i, j)), db(banda(m, i, j))
    dbg = 10 * np.log10(10 ** (ds / 10) + 10 ** (dm / 10))
    righe.append((st, parola, dv, ds, dm, dv - dbg, dv - ds, dv - dm))
sn = np.array([r[5] for r in righe]); ss = np.array([r[6] for r in righe]); sm = np.array([r[7] for r in righe])
print(f'tratto {a:.0f}-{b:.0f} s, {len(righe)} parole')
for nome, d in (('voce - suoni', ss), ('voce - musica', sm), ('voce - (suoni+musica)', sn)):
    print(f'  {nome:24s} min {d.min():5.1f}  5° {np.percentile(d, 5):5.1f}  25° {np.percentile(d, 25):5.1f}  mediana {np.median(d):5.1f}  95° {np.percentile(d, 95):5.1f} dB')
cattive = [r for r in righe if r[5] < soglia]
print(f'parole con il fondo a meno di {soglia:.0f} dB dalla voce: {len(cattive)} su {len(righe)}')
for r in sorted(cattive, key=lambda r: r[0])[:80]:
    print(f'  {r[0]:7.2f} s  {r[1]:14s} voce {r[2]:6.1f} dB  suoni {r[3]:6.1f}  musica {r[4]:6.1f}   voce-fondo {r[5]:5.1f}  (voce-suoni {r[6]:5.1f}, voce-musica {r[7]:5.1f})')
fi = os.path.join(B, 'mix.wav')
if solo_mix and os.path.exists(fi):
    y, _ = leggi(fi); W = int(0.5 * sr); n = len(y) // W
    r = 10 * np.log10((y[:n * W].reshape(n, W, -1) ** 2).mean(axis=(1, 2)) + 1e-12); buchi = [i * 0.5 for i in range(len(r)) if r[i] < -60]
    print(f'mix.wav: {len(y) / sr:.3f} s, picco {20 * np.log10(np.abs(y).max()):.2f} dBFS, finestre sotto -60 dB: {len(buchi)} {buchi[:10]}; minimo {r.min():.1f} dB; massimo {r.max():.1f} dB')
    print('  livello per minuto (RMS dB):', ' '.join(f'{r[i:i + 120].mean():.1f}' for i in range(0, len(r), 120)))
