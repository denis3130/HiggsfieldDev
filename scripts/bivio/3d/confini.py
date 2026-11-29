# confini.py <voce.wav> <parole.json>: per ogni passaggio da una riga all'altra confronta i confini di Whisper con dove il suono finisce e ricomincia davvero
# (silenzio di almeno 0,15 s sotto -40 dB). Whisper a volte allunga l'ultima parola di una riga fino alla riga dopo: cuci_voce taglierebbe dentro la parola.
import json, sys, numpy as np, soundfile as sf
a, sr = sf.read(sys.argv[1], dtype='float32'); P = json.load(open(sys.argv[2]))
if a.ndim > 1: a = a.mean(1)
w = int(0.005 * sr); n = len(a) // w; liv = 20 * np.log10(np.sqrt((a[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12)); liv -= np.percentile(liv, 90)
son = liv > -40
def fine_vera(t):   # l'ultimo campione con suono prima del silenzio più lungo vicino a t (cerca tra t-0.6 e t+0.6)
    lo, hi = int((t - 0.7) / 0.005), int((t + 0.7) / 0.005); best = None; k = lo
    while k < hi:
        if not son[k]:
            j = k
            while j < len(son) and not son[j]: j += 1
            if (j - k) * 0.005 >= 0.15:
                d = abs(k * 0.005 - t)
                if best is None or d < best[0]: best = (d, k * 0.005, j * 0.005)
            k = j
        else: k += 1
    return best
for i in range(len(P) - 1):
    e, s = P[i][-1][1], P[i + 1][0][0]
    b = fine_vera((e + s) / 2)
    print(f"{i+1:2d}->{i+2:2d}  whisper fine {e:6.2f} inizio {s:6.2f}   suono: fine {b[1]:6.2f} inizio {b[2]:6.2f}   {'<-- da correggere' if abs(b[1]-e)>0.1 or abs(b[2]-s)>0.1 else ''}")
