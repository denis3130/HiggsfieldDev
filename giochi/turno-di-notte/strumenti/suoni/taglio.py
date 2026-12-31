# Attrezzi per i suoni: legge le registrazioni scaricate, taglia sull'attacco, pulisce, filtra, sovrappone, chiude i cicli e misura la forza.
# Tutto parte da registrazioni vere: qui non si genera nessun suono, si lavora solo quello che il microfono ha preso.
import functools, json, subprocess, tempfile
import numpy as np
import soundfile, soxr
from scipy import ndimage, signal

HZ = 44100
ORIGINALI, SCHEDE = '/opt/asset/suoni/originali', '/opt/asset/suoni/schede'

db = lambda v: 20 * np.log10(np.maximum(np.abs(v), 1e-9))
lin = lambda d: 10 ** (d / 20)

@functools.lru_cache(maxsize=24)
def registrazione(i):
    """Registrazione intera alla sua frequenza: (canali × campioni, hz). «i» è il numero di Freesound o il percorso di un file."""
    f = i if '/' in str(i) else f'{ORIGINALI}/{i}.ogg'
    x, hz = soundfile.read(f, dtype='float32', always_2d=True)
    return x.T, hz

def canale(x, quale=None):
    """Un canale solo. I due microfoni si sommano se sentono la stessa cosa; se no la somma fa da filtro, e si tiene il più forte."""
    if len(x) == 1: return x[0]
    if quale in ('s', 'd'): return x[int(quale == 'd')]
    if quale == 'm' or np.corrcoef(x[0], x[1])[0, 1] > .8: return x.mean(0)
    return x[int(np.argmax((x ** 2).mean(1)))]

def filtra(x, hz, hp=0, lp=0, eq=()):
    """hp, lp: tagli a 12 dB per ottava; eq: [(tipo, frequenza, dB, q)] con tipo 'campana', 'bassi' o 'alti'."""
    if hp: x = signal.sosfilt(signal.butter(2, hp, 'high', fs=hz, output='sos'), x)
    if lp and lp < hz * .48: x = signal.sosfilt(signal.butter(2, lp, 'low', fs=hz, output='sos'), x)
    for tipo, f, g, q in eq:
        A, w = 10 ** (g / 40), 2 * np.pi * min(f, hz * .45) / hz; c, s = np.cos(w), np.sin(w) / (2 * q); r = 2 * np.sqrt(A) * s
        if tipo == 'campana': b, a = [1 + s * A, -2 * c, 1 - s * A], [1 + s / A, -2 * c, 1 - s / A]
        elif tipo == 'bassi': b, a = [A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)], [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]
        else: b, a = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)], [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
        x = signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x)
    return x

def pulisci(x, hz, rumore, forza):
    """Toglie il fruscio di fondo: abbassa di «forza» dB al massimo le frequenze che non escono dal profilo del rumore (preso nel tratto indicato)."""
    n = 2048; f, t, S = signal.stft(x, hz, nperseg=n, noverlap=n * 3 // 4); _, _, R = signal.stft(rumore, hz, nperseg=n, noverlap=n * 3 // 4)
    P = np.sqrt((np.abs(R) ** 2).mean(1, keepdims=True)) * 2.2; M = np.abs(S)
    g = np.clip((M - P) / (M + 1e-12), lin(-forza), 1)
    g = signal.convolve2d(g, np.ones((5, 3)) / 15, mode='same', boundary='symm')
    return signal.istft(S * g, hz, nperseg=n, noverlap=n * 3 // 4)[1][:len(x)]

def inviluppo(x, hz, ms):
    n = max(1, int(hz * ms / 1000)); return np.sqrt(signal.lfilter(np.ones(n) / n, 1, x ** 2) + 1e-20)

def sfuma(x, hz, entra, esce):
    x = x.copy(); n = min(len(x), int(hz * entra / 1000)); m = min(len(x), int(hz * esce / 1000))
    if n: x[:n] *= .5 - .5 * np.cos(np.pi * np.arange(n) / n)
    if m: x[-m:] *= (.5 + .5 * np.cos(np.pi * np.arange(m) / m)) ** 1.5
    return x

def pezzo(i, da, a, db=0, dopo=0, tono=1, hp=0, lp=0, eq=(), entra=1.2, esce=30, attacco=True, soglia=-30, prima=1.5, toglie=0, quiete=None, can=None):
    """Un tratto di registrazione, portato a picco 1 e poi a «db».
    attacco: comincia «prima» ms avanti al primo campione che supera «soglia» dB sotto il picco;  tono: velocità del nastro (più di 1 = più acuto e corto);
    toglie: quanti dB di fruscio togliere, col profilo preso in «quiete» (da, a) della stessa registrazione;  can: 's', 'd' o 'm' (somma);  dopo: secondi di ritardo nel suono finito."""
    X, hz = registrazione(i); assert da < a and da * hz < X.shape[1], f'{i}: il tratto {da}-{a} è fuori (dura {X.shape[1] / hz:.2f} s)'
    p0 = max(0, da - .06); s = slice(int(p0 * hz), int((a + .06) * hz)); x = canale(X[:, s], can).astype(np.float64)
    if toglie: q = canale(X[:, int(quiete[0] * hz):int(quiete[1] * hz)], can); x = pulisci(x, hz, q, toglie)
    x = filtra(x, hz, hp, lp, eq); n0, n1 = int((da - p0) * hz), int((a - p0) * hz); u = x[n0:n1]
    if attacco:
        e = np.abs(u); k = int(np.argmax(e > e.max() * lin(soglia))); n0 = max(0, n0 + k - int(prima * hz / 1000))
    x = sfuma(x[n0:n1], hz, entra, esce)
    x = soxr.resample(x, hz * tono, HZ, 'VHQ')
    return x / (np.abs(x).max() + 1e-12) * lin(db), dopo

def somma(pezzi):
    n = max(int(d * HZ) + len(x) for x, d in pezzi); y = np.zeros(n)
    for x, d in pezzi: k = int(d * HZ); y[k:k + len(x)] += x
    return y

def satura(x, quanto):
    """Schiaccia i picchi come un nastro: sotto metà scala non tocca niente, sopra si piega fino a 1. A frequenza quadrupla, per non sporcare gli acuti."""
    x = soxr.resample(x / np.abs(x).max() * lin(quanto), HZ, HZ * 4, 'VHQ'); m = np.abs(x)
    y = np.where(m < .5, x, np.sign(x) * (.5 + .5 * np.tanh((m - .5) / .5)))
    return soxr.resample(y, HZ * 4, HZ, 'VHQ')

def smussa(x, quanto=6, cresta=14):
    """Abbassa le punte più alte, di «quanto» dB al massimo e mai a meno di «cresta» dB dalla forza del suono: lo scatto di un carrello resta netto, ma non arriva alto come uno sparo."""
    tetto = max(np.abs(x).max() * lin(-quanto), lin(forza(x) + cresta)); n = int(.004 * HZ); w = signal.windows.hann(2 * n + 1)
    g = np.minimum(1, tetto / (ndimage.maximum_filter1d(np.abs(x), 2 * n + 1) + 1e-12)); return x * signal.fftconvolve(np.pad(g, n, 'edge'), w / w.sum(), 'valid')

def eco(x, risposta, quanto, coda=None):
    """Aggiunge la coda di una stanza vera (risposta all'impulso registrata) a «quanto» dB dal suono asciutto."""
    r = signal.fftconvolve(x, risposta); liv = lambda v: inviluppo(v, HZ, 20).max(); r *= liv(x) / liv(r) * lin(quanto); r[:len(x)] += x
    return r if coda is None else sfuma(r[:int(coda * HZ)], HZ, 0, coda * 450)

def ciclo(i, da, giro, incrocio=.6, margine=.15, hp=0, lp=0, eq=(), toglie=0, quiete=None, can=None, tono=1):
    """Un tratto che gira senza scalino: la fine sfuma nell'inizio, poi il giro si prolunga di «margine» da tutte e due le parti
    (così l'aggancio tiene anche col ritardo che ogni browser aggiunge agli mp3). «giro» è la durata del ciclo in secondi, multipla di 0,02."""
    X, hz = registrazione(i); s = slice(int((da - .1) * hz) if da > .1 else 0, int((da + (giro + incrocio) * tono + .2) * hz)); x = canale(X[:, s], can).astype(np.float64); salto = da - s.start / hz
    if toglie: q = canale(X[:, int(quiete[0] * hz):int(quiete[1] * hz)], can); x = pulisci(x, hz, q, toglie)
    x = soxr.resample(filtra(x, hz, hp, lp, eq), hz * tono, HZ, 'VHQ')[int(salto / tono * HZ):]
    n, m = round(giro * HZ), int(incrocio * HZ); a, b = x[:m], x[n:n + m]; t = np.linspace(0, np.pi / 2, m); ga, gb = np.sin(t), np.cos(t)
    r = max(0, float(np.corrcoef(a, b)[0, 1])); y = x[:n].copy(); y[:m] = (a * ga + b * gb) / np.sqrt(1 + 2 * r * ga * gb)
    k = int(margine * HZ); return np.concatenate([y[-k:], y, y[:k]])

def _pesi():
    f, G, Q = 1681.9744509555319, 3.99984385397, .7071752369554193; K = np.tan(np.pi * f / HZ); V = 10 ** (G / 20); W = V ** .499666774155; d = 1 + K / Q + K * K
    b1, a1 = [(V + W * K / Q + K * K) / d, 2 * (K * K - V) / d, (V - W * K / Q + K * K) / d], [1, 2 * (K * K - 1) / d, (1 - K / Q + K * K) / d]
    f, Q = 38.13547087613982, .5003270373253953; K = np.tan(np.pi * f / HZ); d = 1 + K / Q + K * K
    return [b1 + a1, [1, -2, 1, 1, 2 * (K * K - 1) / d, (1 - K / Q + K * K) / d]]

def forza(x, finestra=.2):
    """Quanto suona forte (LUFS): pesi dell'orecchio di BS.1770, il punto più forte su «finestra» secondi; finestra=None = media di tutto (cicli)."""
    y = signal.sosfilt(np.array(_pesi()), x) ** 2
    if finestra: n = int(finestra * HZ); y = np.pad(y, (n, n)); c = np.cumsum(y); m = (c[n:] - c[:-n]).max() / n
    else: m = y.mean()
    return -0.691 + 10 * np.log10(m + 1e-14)

def mp3(x, kbps):
    """I byte dell'mp3 di un suono (canali × campioni)."""
    x = np.atleast_2d(x); b = np.clip(x, -1, 1).T.astype('<f4').tobytes()
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(HZ), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f.name], input=b, check=True); return f.read()

def riletto(dati):
    """Il suono com'è dopo l'mp3: dai byte a canali × campioni a 44,1 kHz."""
    c = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels', '-of', 'json', '-'], input=dati, capture_output=True, check=True).stdout)['streams'][0]['channels']
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ar', str(HZ), '-f', 'f32le', '-'], input=dati, capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, int(c)).T
