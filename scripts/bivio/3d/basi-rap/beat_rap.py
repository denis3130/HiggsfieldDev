# beat_rap.py [nomi...]: le basi rap nuove, costruite nota per nota da campioni veri CC0 (campioni.json: batterie hip hop,
# 808, pianoforte verticale, sezione d'archi, glockenspiel, flauto, coro, basso elettrico, scratch e vinile da Freesound).
# Le ha chieste l'utente il 5/12 («rifai le basi e falle piu rap»), da ascoltare a parte: non vanno nel video.
# Ogni base è composta qui (accordi, giri di basso, batteria, scratch): non è la base di qualcun altro, quindi YouTube non la
# può ritrovare dentro canzoni registrate da altri (come «Forgiving Not Foolishness» con le basi di Freesound).
# Uscita: un WAV per base in /home/user/lavoro3d/basi_rap (poi finale.py: -14 LUFS, MP3 e MP4 con il nome della base).
import os, sys, json, subprocess
import numpy as np
from scipy.signal import lfilter, fftconvolve, stft, istft

B = os.path.dirname(os.path.abspath(__file__))
CAMP = '/home/user/lavoro3d/campioni_rap'
OUT = '/home/user/lavoro3d/basi_rap'
SR = 48000
AN = json.load(open(os.path.join(B, 'analisi.json')))
# la nota vera di ogni campione (misurata da analizza.py e ricontrollata sullo spettro: i titoli a volte sbagliano)
RADICE = {'piano_F#2': 43, 'piano_C3': 48, 'piano_F#3': 55, 'piano_C4': 60, 'piano_F#4': 67, 'piano_C5': 72, 'piano_F#5': 79, 'piano_C6': 84,
          'vln_F#3': 55, 'vln_A3': 57, 'vln_B3': 59, 'vln_D4': 62, 'vln_F4': 66, 'vln_A4': 69, 'vln_C5': 72, 'vln_E5': 76,
          'cello': 67, 'glock': 91, 'glock_b': 91, 'flute': 60, 'choir': 68, 'choir_b': 48, 'bass': 44, '808_a': 33, '808_b': 28, '808_c': 36}
STRUM = {'piano': [k for k in RADICE if k.startswith('piano')], 'archi': [k for k in RADICE if k.startswith('vln')] + ['cello'],
         'glock': ['glock_b'], 'flauto': ['flute'], 'coro': ['choir'], 'coro_pad': ['choir_b'], 'basso': ['bass']}

_cache = {}
def campione(nome):                                       # stereo float32, tagliato all'attacco, livellato (le note sullo stesso volume)
    if nome in _cache: return _cache[nome]
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(CAMP, nome + '.ogg'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(a, np.float32).reshape(-1, 2).copy()
    i0 = max(0, int((AN[nome]['attacco'] - 0.002) * SR)); x = x[i0:]
    n = min(len(x), int(0.6 * SR)); r = np.sqrt(np.mean(x[:n] ** 2) + 1e-12)
    x *= (0.12 / r) if nome in RADICE else (0.5 / (np.abs(x).max() + 1e-9))
    x[:48] *= np.linspace(0, 1, 48)[:, None]
    _cache[nome] = x
    return x

def ripitcha(x, semi, dur=None):                          # cambia nota ricampionando (come un campionatore)
    if abs(semi) < 1e-6 and dur is None: return x
    r = 2 ** (semi / 12)
    n = int(len(x) / r) if dur is None else min(int(len(x) / r), int(dur * SR))
    pos = np.arange(n) * r
    return np.stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype(np.float32)

def biquad(x, tipo, f, q=0.707, db=0.0):                  # filtri RBJ
    w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w); A = 10 ** (db / 40)
    if tipo == 'lp': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif tipo == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif tipo == 'pk': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    elif tipo == 'ls':
        sa = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) - (A - 1) * c + sa), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sa)]
        a = [(A + 1) + (A - 1) * c + sa, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sa]
    b = np.array(b) / a[0]; a = np.array(a) / a[0]
    return lfilter(b, a, x, axis=0).astype(np.float32)

def lp_var(x, fc):                                        # passa-basso che si apre nel tempo: fc(t) in Hz, per gli intro
    f, t, Z = stft(x.T, SR, nperseg=2048, noverlap=1536)
    m = 1 / (1 + (f[:, None] / np.maximum(fc(t)[None, :], 40)) ** 6)
    _, y = istft(Z * m[None], SR, nperseg=2048, noverlap=1536)
    y = y.T[:len(x)]
    return np.pad(y, ((0, len(x) - len(y)), (0, 0))).astype(np.float32)

def riverbero(x, sec=1.8, pre=0.02, scuro=6000, seed=1):  # una stanza: rumore che si spegne (decorrelato a destra e sinistra)
    rng = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)).astype(np.float32) * np.exp(-6.9 * t / sec)[:, None]
    ir = biquad(ir, 'lp', scuro); ir = np.pad(ir, ((int(pre * SR), 0), (0, 0))); ir /= np.sqrt((ir ** 2).sum(0))
    return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1).astype(np.float32)

def rms_db(x):
    e = np.sqrt(np.mean(x.reshape(-1) ** 2) + 1e-12); return 20 * np.log10(e)
def livello(x):                                           # il volume dove la traccia suona (blocchi da 100 ms sopra -50 dB)
    n = SR // 10; m = len(x) // n
    if m == 0: return -120.0
    r = np.sqrt(np.mean(x[:m * n].reshape(m, n, 2) ** 2, axis=(1, 2)) + 1e-12); db = 20 * np.log10(r)
    v = db[db > db.max() - 30]
    return float(10 * np.log10(np.mean(10 ** (v / 10)))) if len(v) else -120.0

class Base:
    def __init__(s, nome, bpm, battute, swing=0.5, seed=7, coda=3.0):
        s.nome, s.bpm, s.sw = nome, bpm, swing
        s.q = 60 / bpm / 4                                # un sedicesimo
        s.dur = battute * 16 * s.q + coda
        s.n = int(s.dur * SR)
        s.bus = {}; s.rng = np.random.default_rng(seed); s.cassa = []
    def t(s, bar, st):                                    # tempo in secondi della battuta bar (da 0), sedicesimo st (anche frazionario)
        x = (bar * 16 + st) * s.q
        if abs(st - round(st)) < 1e-6 and int(round(st)) % 2 == 1: x += (2 * s.sw - 1) * s.q
        return x
    def metti(s, bus, y, t, gain=1.0, pan=0.0):
        if bus not in s.bus: s.bus[bus] = np.zeros((s.n, 2), np.float32)
        i = int(round(t * SR))
        if i >= s.n or i + len(y) <= 0: return
        if i < 0: y = y[-i:]; i = 0
        m = min(len(y), s.n - i)
        g = np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32) * gain
        s.bus[bus][i:i + m] += y[:m] * g
    def colpo(s, bus, nome, t, vel=1.0, semi=0.0, pan=0.0, taglio=None, umano=0.004):
        y = ripitcha(campione(nome), semi)
        if taglio: k = int(taglio * SR); y = y[:k].copy(); f = min(len(y), int(0.01 * SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]
        t += float(s.rng.uniform(-umano, umano)); vel *= float(s.rng.uniform(0.93, 1.0))
        s.metti(bus, y, t, vel ** 1.4, pan)
        if bus == 'cassa': s.cassa.append(t)
    def nota(s, bus, strum, midi, t, dur, vel=0.8, att=0.004, rel=0.25, pan=0.0):
        cand = STRUM[strum]; nome = min(cand, key=lambda k: (abs(RADICE[k] - midi), RADICE[k] < midi))
        y = ripitcha(campione(nome), midi - RADICE[nome], dur + rel).copy()
        n = len(y); a = max(1, int(att * SR)); y[:a] *= np.linspace(0, 1, a)[:, None]
        k = int(dur * SR)
        if k < n: r = n - k; y[k:] *= np.linspace(1, 0, r)[:, None] ** 2
        s.metti(bus, y, t + float(s.rng.uniform(-0.003, 0.003)), vel ** 1.3, pan)
    def accordo(s, bus, strum, note, t, dur, vel=0.75, **k):
        for j, m in enumerate(note):
            s.nota(bus, strum, m, t + j * 0.004, dur, vel * (0.85 if j else 1.0), **k)
    def b808(s, midi, t, dur, vel=1.0, da=None, scivola=0.09, nome='808_a', bus='808'):
        x = campione(nome); R = RADICE[nome]; n = min(int((dur + 0.08) * SR), int(len(x) * 0.95))
        tt = np.arange(n) / SR
        m = np.full(n, float(midi))
        if da is not None: k = np.clip(tt / scivola, 0, 1); m = da + (midi - da) * (k * k * (3 - 2 * k))
        pos = np.cumsum(2 ** ((m - R) / 12)); pos = np.clip(pos, 0, len(x) - 1)
        y = np.stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in range(2)], 1).astype(np.float32)
        f = int(0.06 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None]
        s.metti(bus, y, t, vel)
    def scratch(s, nome, t, durata=None, vel=0.8, da=0.0, semi=0.0, pan=0.0):
        x = campione(nome); y = x[int(da * SR):]
        if durata: y = y[:int(durata * SR)].copy(); f = min(len(y) // 4, int(0.02 * SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]
        s.metti('scratch', ripitcha(y, semi), t, vel, pan)
    def vinile(s, a, b, vel=1.0):
        x = campione('vinyl'); n = int((b - a) * SR); reps = int(np.ceil(n / len(x))) + 1
        y = np.concatenate([x] * reps)[:n].copy(); f = int(0.5 * SR); y[:f] *= np.linspace(0, 1, f)[:, None]; y[-f:] *= np.linspace(1, 0, f)[:, None]
        s.metti('vinile', y, a, vel)
    def pompa(s, x, prof=0.6, tau=0.12):                  # il sidechain: la traccia si abbassa a ogni colpo di cassa e risale
        g = np.ones(s.n, np.float32); t = np.arange(s.n) / SR
        for tk in s.cassa:
            i = int(tk * SR); m = min(s.n - i, int(tau * 6 * SR))
            if m <= 0: continue
            e = 1 - prof * np.exp(-np.arange(m) / (tau * SR)); g[i:i + m] = np.minimum(g[i:i + m], e)
        return x * g[:, None]
    def mixa(s, livelli, tratta=None):
        out = np.zeros((s.n, 2), np.float32); info = []
        for b, x in s.bus.items():
            if tratta and b in tratta: x = tratta[b](x)
            if b == 'vinile': x = biquad(x, 'hp', 250)
            if b == 'scratch': x = biquad(x, 'hp', 150)
            if b in ('piano', 'lead', 'melodia'): x = biquad(biquad(x, 'hp', 150), 'pk', 320, 1.0, -3.0)
            L = livello(x); g = 10 ** ((livelli.get(b, -20) - L) / 20)
            out += x * g; info.append(f'{b} {L:.0f}→{livelli.get(b, -20)}')
        print(s.nome, '|', ', '.join(info))
        out = biquad(out, 'hp', 28)
        pk = np.abs(out).max(); out = np.tanh(out / pk * 1.6) / np.tanh(1.6) * 0.9   # una saturazione morbida sul totale
        return out
    def nastro(s, x, t_fine, d=0.9):                      # lo stop del nastro: rallenta fino a fermarsi in d secondi
        i1 = int(t_fine * SR); i0 = i1 - int(d * SR); tau = np.arange(i1 - i0) / SR
        pos = i0 + (tau - tau ** 2 / (2 * d)) * SR
        y = x.copy()
        for c in range(2): y[i0:i1, c] = np.interp(pos, np.arange(len(x)), x[:, c])
        y[i1:] = 0; f = int(0.02 * SR); y[i1 - f:i1] *= np.linspace(1, 0, f)[:, None]
        return y
    def scrivi(s, x):
        os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, s.nome + '.wav')
        import wave
        with wave.open(p, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        print('scritto', p, f'{len(x) / SR:.1f} s')

# ------------------------------------------------------------------ i pezzi di batteria che tornano
def boombap(s, bar, kit, var=0, piena=True, ghost=True):
    k, sn, h, oh = kit
    kp = [(0, 1.0), (10, 0.9)] + ([(7, 0.75)] if var % 2 == 0 else [(3, 0.6), (8, 0.8)])
    if var == 3: kp = [(0, 1.0), (7, 0.8), (10, 0.9), (13, 0.7)]
    if piena:
        for st, v in kp: s.colpo('cassa', k, s.t(bar, st), v)
        for st in (4, 12): s.colpo('rullante', sn, s.t(bar, st), 1.0)
        if ghost and var in (1, 3): s.colpo('rullante', sn, s.t(bar, 15), 0.28, umano=0.006)
    for st in range(0, 16, 2): s.colpo('charleston', h, s.t(bar, st), 0.85 if st % 4 == 0 else 0.6, pan=0.15)
    if ghost:
        for st in (3, 11) if var % 2 else (7, 15): s.colpo('charleston', h, s.t(bar, st), 0.3, pan=0.15)
    if var == 3: s.colpo('charleston', oh, s.t(bar, 14), 0.7, pan=-0.1, taglio=0.3)

def trap_hats(s, bar, h, oh, rullo=0):
    for st in range(0, 16, 2): s.colpo('charleston', h, s.t(bar, st), 0.8 if st % 4 == 0 else 0.6, pan=0.12, umano=0.002)
    if rullo == 1:                                        # i sedicesimi alla fine della battuta
        for st in (13, 14, 15): s.colpo('charleston', h, s.t(bar, st), 0.55, pan=0.12, umano=0.001)
    elif rullo == 2:                                      # le terzine di sedicesimi (il rullo trap)
        for j in range(6): s.colpo('charleston', h, s.t(bar, 12) + j * s.q * 4 / 6, 0.45 + 0.08 * j, pan=0.12, umano=0.001)
    elif rullo == 3:                                      # i trentaduesimi che salgono
        for j in range(8): s.colpo('charleston', h, s.t(bar, 12) + j * s.q / 2, 0.35 + 0.07 * j, semi=j * 0.5, pan=0.12, umano=0.001)
    if bar % 2 == 1: s.colpo('charleston', oh, s.t(bar, 6), 0.55, pan=-0.12, taglio=0.25)

# ------------------------------------------------------------------ 1. anni '90: boom bap con pianoforte jazz, basso, archi e scratch
def anni90():
    s = Base('01_boom_bap_anni_90', 90, 34, swing=0.58, seed=11)
    giro = [[50, 57, 60, 64, 65], [55, 58, 62, 65, 69], [46, 58, 62, 65, 69], [45, 57, 61, 64, 67, 70]]   # Rem9 Solm9 Sib7+ La7b9
    rad = [38, 43, 46, 45]
    kit = ('kick_a', 'snare_a', 'hat_b', 'ohat_a')
    for bar in range(34):
        c = bar % 4; sez = 'intro' if bar < 4 else 'A' if bar < 12 else 'B' if bar < 20 else 'stacco' if bar < 24 else 'A2' if bar < 32 else 'fine'
        for st, ln, v in ((0, 5, 0.85), (6, 2, 0.6), (10, 3, 0.75), (14, 2, 0.5)):
            s.accordo('piano', 'piano', giro[c], s.t(bar, st), ln * s.q * 0.95, v, rel=0.12)
        if sez in ('A', 'B', 'A2'):
            boombap(s, bar, kit, var=(bar % 4))
            for st, ln, v in ((0, 3, 1.0), (7, 2, 0.75), (10, 3, 0.9), (14, 2, 0.6)):
                m = rad[c] + (7 if st == 14 and c % 2 else 0)
                s.nota('basso', 'basso', m, s.t(bar, st), ln * s.q, v, rel=0.06)
        if sez == 'stacco': boombap(s, bar, kit, var=0, piena=False, ghost=False)
        if sez == 'B':
            top = [74, 72, 74, 73][c]; s.nota('archi', 'archi', top, s.t(bar, 0), 16 * s.q, 0.7, att=0.25, rel=0.5, pan=0.2)
            s.nota('archi', 'archi', top - 5 if c != 3 else top - 6, s.t(bar, 0), 16 * s.q, 0.55, att=0.3, rel=0.5, pan=-0.2)
        if sez in ('A', 'B', 'A2') and bar % 4 == 3: s.scratch('scratch_c', s.t(bar, 12), vel=0.9, pan=0.1); s.scratch('scratch_c', s.t(bar, 14), vel=0.8, semi=2, pan=-0.1)
        if sez == 'stacco' and bar % 2 == 1: s.scratch('scratch_d', s.t(bar, 8), durata=8 * s.q, da=1.0, vel=0.9)
    s.scratch('scratch_a', s.t(3, 8), durata=8 * s.q, vel=1.0)          # lo scratch che porta dentro la batteria
    s.colpo('fx', 'crash_b', s.t(4, 0), 0.6); s.colpo('fx', 'crash_b', s.t(24, 0), 0.6)
    s.vinile(0, s.dur)
    lv = {'cassa': -12, 'rullante': -16, 'charleston': -25, 'basso': -16, 'piano': -17, 'archi': -22, 'scratch': -20, 'vinile': -36, 'fx': -27}
    tr = {'piano': lambda x: lp_var(biquad(x, 'hp', 120), lambda t: np.where(t < s.t(4, 0), 900 + 3200 * (t / s.t(4, 0)) ** 2, 5200)),
          'rullante': lambda x: x + 0.18 * riverbero(x, 1.1, scuro=5000), 'archi': lambda x: x + 0.4 * riverbero(x, 2.2),
          'basso': lambda x: biquad(x, 'lp', 900), 'charleston': lambda x: biquad(x, 'hp', 400)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(33, 8), 1.0)
    s.scrivi(x)

# ------------------------------------------------------------------ 2. Club Dogo: boom bap duro e scuro, riff di piano in Do minore
def dogo():
    s = Base('02_boom_bap_duro_milano', 93, 34, swing=0.54, seed=22)
    r1 = [60, 55, 56, 55, 60, 55, 63, 62]; r2 = [60, 55, 56, 55, 65, 63, 62, 59]
    kit = ('kick_b', 'snare_c', 'hat_a', 'ohat_a')
    sub = [36, 36, 32, 31]
    for bar in range(34):
        sez = 'intro' if bar < 4 else 'A' if bar < 12 else 'B' if bar < 20 else 'stacco' if bar < 24 else 'A2' if bar < 32 else 'fine'
        riff = r1 if bar % 2 == 0 else r2
        for j, m in enumerate(riff):
            s.nota('piano', 'piano', m, s.t(bar, 2 * j), 1.6 * s.q, 0.8 if j % 2 == 0 else 0.62, rel=0.06)
            if sez in ('B', 'A2'): s.nota('piano', 'piano', m - 12, s.t(bar, 2 * j), 1.6 * s.q, 0.5, rel=0.06)
        if sez in ('A', 'B', 'A2'):
            k, sn, h, oh = kit
            for st, v in ((0, 1.0), (3, 0.7), (8, 0.9), (11, 0.85)): s.colpo('cassa', k, s.t(bar, st), v); s.colpo('cassa', 'kick_a', s.t(bar, st), v * 0.6)
            for st in (4, 12): s.colpo('rullante', sn, s.t(bar, st), 1.0); s.colpo('rullante', 'clap_b', s.t(bar, st), 0.7)
            for st in range(16): s.colpo('charleston', h, s.t(bar, st), 0.8 if st % 4 == 0 else 0.55 if st % 2 == 0 else 0.3, pan=0.15)
            if bar % 4 == 3: s.colpo('charleston', oh, s.t(bar, 14), 0.7, taglio=0.3)
            m = sub[(bar // 2) % 4] if bar % 2 == 0 else sub[(bar // 2) % 4]
            for st in (0, 3, 8, 11): s.b808(m, s.t(bar, st), 2.5 * s.q, 0.9, nome='808_c')
            if bar % 8 == 0: s.colpo('fx', 'crash', s.t(bar, 0), 0.7)
        if sez in ('B', 'stacco') and bar % 2 == 0:
            s.nota('archi', 'archi', [68, 67][(bar // 2) % 2], s.t(bar, 0), 32 * s.q, 0.75, att=0.08, rel=0.6, pan=0.25)
            s.nota('archi', 'archi', [63, 62][(bar // 2) % 2], s.t(bar, 0), 32 * s.q, 0.6, att=0.08, rel=0.6, pan=-0.25)
        if sez == 'stacco' and bar % 2 == 0: s.nota('coro', 'coro_pad', 48, s.t(bar, 0), 32 * s.q, 0.7, att=0.3, rel=0.8)
        if sez in ('A', 'B', 'A2') and bar % 8 == 7: s.scratch('scratch_b', s.t(bar, 12), durata=4 * s.q, vel=0.9)
    s.colpo('fx', 'rev', s.t(4, 0) - 2.08, 0.9)
    s.colpo('fx', 'rev', s.t(24, 0) - 2.08, 0.9)
    s.vinile(0, s.dur, 0.6)
    lv = {'cassa': -13, 'rullante': -15, 'charleston': -26, '808': -16, 'piano': -17, 'archi': -21, 'coro': -24, 'scratch': -21, 'vinile': -38, 'fx': -25}
    tr = {'piano': lambda x: lp_var(biquad(x, 'hp', 90), lambda t: np.where(t < s.t(4, 0), 700 + 3500 * (t / s.t(4, 0)) ** 2, 6000)),
          'rullante': lambda x: x + 0.22 * riverbero(x, 1.3), 'archi': lambda x: x + 0.45 * riverbero(x, 2.5), 'coro': lambda x: x + 0.5 * riverbero(x, 3.0),
          '808': lambda x: np.tanh(biquad(x, 'lp', 2500) * 2.5) * 0.5, 'charleston': lambda x: biquad(x, 'hp', 500)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(33, 8), 1.0)
    s.scrivi(x)

# ------------------------------------------------------------------ 3. trap scura (Santeria): campane, flauto, 808 che scivola
def trap_scura():
    s = Base('03_trap_scura', 140, 50, seed=33)
    mot = [(0, 79, 3), (3, 82, 3), (6, 86, 2), (8, 87, 4), (12, 86, 2), (14, 82, 2), (16, 81, 3), (19, 78, 3), (22, 81, 2), (24, 79, 8)]   # Sol min. armonico
    giro = [31, 31, 39, 38]                                # Sol min, Sol min, Mib, Re (gli 808): il motivo in Sol minore armonico ci sta sopra
    pad = [[62, 67, 70], [62, 67, 70], [63, 67, 70], [62, 66, 69]]
    for bar in range(50):
        sez = 'intro' if bar < 4 else 'A' if bar < 20 else 'B' if bar < 36 else 'stacco' if bar < 40 else 'A2' if bar < 48 else 'fine'
        if bar % 2 == 0:
            for st, m, ln in mot:
                tt = s.t(bar, 0) + st * s.q
                s.nota('lead', 'piano', m, tt, ln * s.q * 0.9, 0.7, rel=0.3)
                s.nota('campane', 'glock', m + 12, tt, ln * s.q, 0.55, rel=0.4)
        c = (bar // 2) % 4
        if sez in ('A', 'B', 'A2'):
            prev = giro[(c - 1) % 4]
            s.b808(giro[c], s.t(bar, 0), 6 * s.q if bar % 2 == 0 else 3 * s.q, 1.0, da=prev if (bar % 2 == 0 and bar % 8 == 0) else None)
            s.colpo('cassa', 'kick_d', s.t(bar, 0), 1.0)
            if bar % 2 == 1: s.b808(giro[c], s.t(bar, 10), 5 * s.q, 0.85); s.colpo('cassa', 'kick_d', s.t(bar, 10), 0.85)
            else: s.b808(giro[c] + 12, s.t(bar, 7), 2 * s.q, 0.7, da=giro[c]); s.colpo('cassa', 'kick_d', s.t(bar, 7), 0.7)
            s.colpo('rullante', 'clap_a', s.t(bar, 8), 1.0); s.colpo('rullante', 'snare_b', s.t(bar, 8), 0.7)
            trap_hats(s, bar, 'hat_c', 'ohat_a', rullo=[0, 1, 0, 2, 0, 1, 0, 3][bar % 8])
            if bar % 8 == 0: s.colpo('fx', 'crash', s.t(bar, 0), 0.6)
        if sez == 'B' and bar % 2 == 0:
            s.accordo('pad', 'archi', pad[c], s.t(bar, 0), 32 * s.q, 0.6, att=0.4, rel=0.8)
            for j, m in enumerate([67, 65, 63, 62]):
                s.nota('flauto', 'flauto', m, s.t(bar, 4 * j), 3.6 * s.q, 0.8, att=0.03, rel=0.2)
        if sez == 'stacco': s.accordo('pad', 'archi', pad[c], s.t(bar, 0), 16 * s.q, 0.5, att=0.4, rel=0.8) if bar % 2 == 0 else None
    for b0 in (4, 40): s.colpo('fx', 'rev', s.t(b0, 0) - 2.08, 1.0)
    lv = {'cassa': -15, 'rullante': -15, 'charleston': -24, '808': -13, 'lead': -18, 'campane': -23, 'pad': -24, 'flauto': -20, 'fx': -25}
    tr = {'lead': lambda x: lp_var(x + 0.35 * riverbero(x, 2.2), lambda t: np.where(t < s.t(4, 0), 600 + 4000 * (t / s.t(4, 0)) ** 2, np.where((t > s.t(36, 0)) & (t < s.t(40, 0)), 1500, 9000))),
          'campane': lambda x: x + 0.5 * riverbero(x, 2.8, seed=3), 'pad': lambda x: x + 0.5 * riverbero(x, 3.0), 'flauto': lambda x: x + 0.45 * riverbero(x, 2.4, seed=5),
          'rullante': lambda x: x + 0.2 * riverbero(x, 1.0), '808': lambda x: np.tanh(biquad(x, 'lp', 3000) * 2.2) * 0.5, 'charleston': lambda x: biquad(x, 'hp', 600)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(49, 8), 1.1)
    s.scrivi(x)

# ------------------------------------------------------------------ 4. trap da stadio (Lamborghini): arpeggio di piano luminoso, campane, archi
def trap_stadio():
    s = Base('04_trap_da_stadio', 150, 50, seed=44)
    acc = [[69, 72, 76], [65, 69, 72], [67, 72, 76], [67, 71, 74]]   # La min, Fa, Do, Sol
    giro = [33, 29, 36, 31]
    arp = [0, 1, 2, 1, 0, 2, 1, 2]
    for bar in range(50):
        sez = 'intro' if bar < 4 else 'A' if bar < 20 else 'B' if bar < 36 else 'stacco' if bar < 40 else 'A2' if bar < 48 else 'fine'
        c = bar % 4
        for j, k in enumerate(arp):
            m = acc[c][k] + (12 if j == 7 else 0)
            s.nota('piano', 'piano', m, s.t(bar, 2 * j), 1.8 * s.q, 0.75 if j % 2 == 0 else 0.6, rel=0.25)
        s.nota('campane', 'glock', acc[c][2] + 12, s.t(bar, 0), 6 * s.q, 0.6, rel=0.5); s.nota('campane', 'glock', acc[c][1] + 12, s.t(bar, 8), 6 * s.q, 0.5, rel=0.5)
        if sez in ('A', 'B', 'A2'):
            s.b808(giro[c], s.t(bar, 0), 7 * s.q, 1.0, da=giro[(c - 1) % 4] if c == 0 and bar % 8 == 4 else None)
            s.colpo('cassa', 'kick_a', s.t(bar, 0), 1.0)
            s.b808(giro[c], s.t(bar, 10), 5 * s.q, 0.85); s.colpo('cassa', 'kick_a', s.t(bar, 10), 0.8)
            s.colpo('rullante', 'clap_c', s.t(bar, 8), 1.0); s.colpo('rullante', 'snare_a', s.t(bar, 8), 0.8)
            trap_hats(s, bar, 'hat_a', 'ohat_a', rullo=[0, 2, 0, 1, 0, 3, 0, 2][bar % 8])
            if bar % 8 == 0: s.colpo('fx', 'crash_b', s.t(bar, 0), 0.8)
        if sez in ('B', 'stacco'): s.accordo('archi', 'archi', [m - 12 for m in acc[c]] + [acc[c][0]], s.t(bar, 0), 16 * s.q, 0.6, att=0.2, rel=0.6)
    for b0 in (4, 40): s.colpo('fx', 'rev', s.t(b0, 0) - 2.08, 1.0)
    lv = {'cassa': -15, 'rullante': -14, 'charleston': -24, '808': -13, 'piano': -17, 'campane': -24, 'archi': -23, 'fx': -24}
    tr = {'piano': lambda x: lp_var(x + 0.3 * riverbero(x, 2.0), lambda t: np.where(t < s.t(4, 0), 800 + 5000 * (t / s.t(4, 0)) ** 2, np.where((t > s.t(36, 0)) & (t < s.t(40, 0)), 2000, 12000))),
          'campane': lambda x: x + 0.5 * riverbero(x, 2.6, seed=4), 'archi': lambda x: x + 0.5 * riverbero(x, 2.6, seed=6),
          'rullante': lambda x: x + 0.15 * riverbero(x, 0.9), '808': lambda x: np.tanh(biquad(x, 'lp', 3500) * 2.5) * 0.5, 'charleston': lambda x: biquad(x, 'hp', 600)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(49, 8), 1.0)
    s.scrivi(x)

# ------------------------------------------------------------------ 5. ricordi: boom bap lo-fi morbido (il bambino timido), accordi jazz e vinile
def ricordi():
    s = Base('05_lofi_ricordi', 82, 32, swing=0.6, seed=55)
    acc = [[53, 57, 60, 64, 67], [52, 55, 59, 62], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]]   # Fa7+9, Mim7, Rem9, Do7+9
    rad = [41, 40, 38, 36]
    mel = [(0, 76, 3), (4, 74, 2), (6, 72, 2), (8, 69, 6)]
    kit = ('kick_d', 'snare_d', 'hat_c', 'ohat_a')
    for bar in range(32):
        c = bar % 4; sez = 'intro' if bar < 4 else 'A' if bar < 12 else 'B' if bar < 20 else 'stacco' if bar < 22 else 'A2' if bar < 30 else 'fine'
        s.accordo('piano', 'piano', acc[c], s.t(bar, 0), 9 * s.q, 0.6, rel=0.4)
        s.accordo('piano', 'piano', acc[c][1:], s.t(bar, 10), 5 * s.q, 0.42, rel=0.4)
        if sez in ('A', 'B', 'A2'):
            boombap(s, bar, kit, var=bar % 4, ghost=True)
            s.colpo('rullante', 'clap_b', s.t(bar, 12), 0.5)
            for st, ln, v in ((0, 6, 0.9), (10, 4, 0.7)): s.nota('basso', 'basso', rad[c], s.t(bar, st), ln * s.q, v, rel=0.1)
        if sez == 'B':
            for st, m, ln in mel: s.nota('melodia', 'piano', m, s.t(bar, st), ln * s.q, 0.55, rel=0.5)
    s.vinile(0, s.dur, 1.0)
    lv = {'cassa': -13, 'rullante': -17, 'charleston': -27, 'basso': -17, 'piano': -17, 'melodia': -22, 'vinile': -31}
    tr = {'piano': lambda x: lp_var(biquad(x, 'hp', 110), lambda t: np.where(t < s.t(4, 0), 700 + 2000 * (t / s.t(4, 0)) ** 2, 2900)),
          'melodia': lambda x: biquad(x + 0.45 * riverbero(x, 2.0), 'lp', 3500), 'rullante': lambda x: biquad(x, 'lp', 7000),
          'basso': lambda x: biquad(x, 'lp', 700), 'charleston': lambda x: biquad(biquad(x, 'hp', 500), 'lp', 9000)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(31, 8), 1.2)
    s.scrivi(x)

# ------------------------------------------------------------------ 6. il Guercio: cinematica, coro e archi, poi la batteria dura
def guercio():
    s = Base('06_cinematica_il_guercio', 85, 38, seed=66)
    acc = [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]]   # Re min, Sib, Sol min, La
    bas = [38, 34, 31, 33]
    for bar in range(38):
        c = bar % 4; sez = 'intro' if bar < 8 else 'A' if bar < 16 else 'B' if bar < 24 else 'stacco' if bar < 28 else 'A2' if bar < 36 else 'fine'
        s.accordo('archi', 'archi', acc[c] + [acc[c][0] + 12], s.t(bar, 0), 16 * s.q, 0.7 if sez != 'intro' else 0.55 + 0.03 * bar, att=0.35, rel=0.7)
        s.nota('coro', 'coro_pad', acc[c][0] - 12, s.t(bar, 0), 16 * s.q, 0.65, att=0.4, rel=0.9)
        s.nota('piano', 'piano', bas[c], s.t(bar, 0), 8 * s.q, 0.9, rel=0.6); s.nota('piano', 'piano', bas[c] + 12, s.t(bar, 0), 8 * s.q, 0.75, rel=0.6)
        if sez in ('B', 'A2'):
            for j in range(8): s.nota('piano', 'piano', bas[c] + 24 + (12 if j % 2 else 0), s.t(bar, 2 * j), 1.5 * s.q, 0.55, rel=0.1)
        if sez in ('A', 'B', 'A2'):
            for st, v in ((0, 1.0), (7, 0.7), (10, 0.9)): s.colpo('cassa', 'kick_b', s.t(bar, st), v); s.b808(bas[c], s.t(bar, st), 3 * s.q, v * 0.9, nome='808_c')
            for st in (4, 12): s.colpo('rullante', 'snare_c', s.t(bar, st), 1.0); s.colpo('rullante', 'clap_a', s.t(bar, st), 0.8)
            for st in range(16): s.colpo('charleston', 'hat_b', s.t(bar, st), 0.75 if st % 4 == 0 else 0.5 if st % 2 == 0 else 0.28, pan=0.12)
            if c == 0: s.colpo('fx', 'crash', s.t(bar, 0), 0.7)
            s.nota('coro_hit', 'coro', acc[c][2], s.t(bar, 0), 6 * s.q, 0.8, rel=0.4)
        if sez in ('A', 'B', 'A2') and bar % 8 == 7: s.scratch('scratch_a', s.t(bar, 12), durata=4 * s.q, vel=0.9)
        if sez == 'stacco' and bar == 27:
            for j in range(16): s.colpo('rullante', 'snare_c', s.t(bar, j), 0.3 + 0.045 * j)    # il rullo che riporta dentro
    for b0 in (8, 28): s.colpo('fx', 'rev', s.t(b0, 0) - 2.08, 1.0)
    lv = {'cassa': -13, 'rullante': -14, 'charleston': -26, '808': -16, 'archi': -18, 'coro': -21, 'coro_hit': -24, 'piano': -18, 'scratch': -21, 'fx': -24}
    tr = {'archi': lambda x: lp_var(x + 0.5 * riverbero(x, 3.0), lambda t: np.where(t < s.t(8, 0), 900 + 6000 * (t / s.t(8, 0)) ** 2, 9000)),
          'coro': lambda x: x + 0.6 * riverbero(x, 3.5, seed=2), 'coro_hit': lambda x: x + 0.5 * riverbero(x, 2.5, seed=8),
          'piano': lambda x: x + 0.3 * riverbero(x, 2.5, seed=9), 'rullante': lambda x: x + 0.3 * riverbero(x, 1.6),
          '808': lambda x: np.tanh(biquad(x, 'lp', 2500) * 2.5) * 0.5, 'charleston': lambda x: biquad(x, 'hp', 500)}
    x = s.mixa(lv, tr); x = s.nastro(x, s.t(37, 8), 1.2)
    s.scrivi(x)

BASI = {'anni90': anni90, 'dogo': dogo, 'trap_scura': trap_scura, 'trap_stadio': trap_stadio, 'ricordi': ricordi, 'guercio': guercio}
if __name__ == '__main__':
    for k in (sys.argv[1:] or BASI):
        BASI[k]()
