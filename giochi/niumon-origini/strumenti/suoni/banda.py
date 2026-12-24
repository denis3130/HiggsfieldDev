"""La banda: una notazione corta per scrivere musica, il file MIDI, la resa con strumenti campionati e il missaggio misurato."""
import os, re, struct, subprocess, random, tempfile
from itertools import combinations
import numpy as np, soundfile as sf, pyloudnorm as pl
from scipy.signal import butter, sosfilt

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR = 44100; TPB = 480
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
pc = lambda s: (NOTE[s[0]] + s.count('#') - s[1:].count('b')) % 12
def nota(s): m = re.match(r'([A-G][#b]*)(-?\d)$', s); return NOTE[m[1][0]] + m[1].count('#') - m[1][1:].count('b') + 12 * (int(m[2]) + 1)
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], '9': [0, 4, 7, 10, 14], 'add9': [0, 4, 7, 14], 'madd9': [0, 3, 7, 14],
        'sus4': [0, 5, 7], 'sus2': [0, 2, 7], '7sus4': [0, 5, 7, 10], 'm6': [0, 3, 7, 9], '6': [0, 4, 7, 9], 'dim': [0, 3, 6], 'm7b5': [0, 3, 6, 10], 'dim7': [0, 3, 6, 9], '5': [0, 7], 'maj7#11': [0, 4, 11, 18], '7b9': [0, 4, 7, 10, 13]}
class Acc:
    def __init__(s, n): t = n.split('/'); m = re.match(r'([A-G][#b]?)(.*)$', t[0]); s.nome = n; s.f = pc(m[1]); s.q = QUAL[m[2]]; s.pc = [(s.f + i) % 12 for i in s.q]; s.b = pc(t[1]) if len(t) > 1 else s.f
    def voci(s, basso, n=None):   # le note dell'accordo dal basso indicato in su, in posizione stretta
        v = sorted(basso + (p - basso) % 12 for p in s.pc); k = 0
        while n and len(v) < n: v.append(v[k] + 12); k += 1
        return v[:n] if n else v
    def basso(s, giu): return giu + (s.b - giu) % 12
    def tappeto(s, basso, n, prec=None, melodia=()):   # voci per accordi tenuti: niente semitoni attaccati, la terza sempre, movimenti piccoli dall'accordo di prima
        c = [p for p in range(basso, basso + 17) if p % 12 in s.pc]; k = {q % 12: i for i, q in enumerate(s.q)}; n = min(n, len(c)); ter = [q for q in s.q if q in (2, 3, 4, 5)][:1]; best = None
        for v in combinations(c, n):
            g = {(p - s.f) % 12 for p in v}; x = sum(7 for a, b in zip(v, v[1:]) if b - a == 1) + sum(1.2 for a, b in zip(v, v[1:]) if b - a == 2) + (v[-1] - v[0] == 13) * 4 + (n - len(g)) * 1.5 + (v[0] - basso) * 0.12
            if ter and ter[0] not in g: x += 5
            x += sum(1.6 for q in s.q if q in (6, 9, 10, 11) and q not in g) + sum(0.7 for q in s.q if q > 12 and q % 12 not in g) + (0 not in g) * 0.4
            x += 2.6 * sum(1 for p in v for q in melodia if abs(p - q) in (1, 13))   # niente semitoni contro la melodia che suona sopra
            if prec: x += 0.28 * sum(abs(a - b) for a, b in zip(v, prec)) if len(prec) == n else 0
            if best is None or x < best[0]: best = (x, v)
        return list(best[1])
    def quinta(s, bb):   # la nota dell'accordo piu' vicina alla quinta del basso (con il basso diverso dalla fondamentale la quinta vera stona)
        return bb + min((d for d in range(3, 10) if (bb + d) % 12 in s.pc), key=lambda d: abs(d - 7))
def accordi(s, batt=4):   # "D A/C# G A,A7" : una battuta per parola, la virgola divide la battuta
    o, t = [], 0
    for w in s.split():
        p = w.split(',')
        for a in p: o.append((t, batt / len(p), Acc(a))); t += batt / len(p)
    return o
def mel(s, batt=4):   # "A4:1 D5:.5 r:.5 | C5+E5:2 ..." con controllo delle battute
    o, t, d, ini = [], 0.0, 1.0, 0.0
    for w in s.split():
        if w == '|':
            assert abs((t - ini) - batt) < 1e-6, f'battuta di {t - ini} invece di {batt} prima di t={t}: ...{s[max(0, len(" ".join([]))):60]}'
            ini = t; continue
        n, _, x = w.partition(':'); acc = n.endswith('!'); n = n.rstrip('!'); d = float(x) if x else d
        if n != 'r': o.append((t, d, [nota(k) for k in n.split('+')], acc))
        t += d
    assert abs((t - ini) - batt) < 1e-6 or abs(t - ini) < 1e-6, f'ultima battuta di {t - ini}'
    return o

class Parte:   # uno strumento
    def __init__(s, B, nome, prog, lufs, pan=0, rev=45, cho=0, batteria=False, vel=92, corto=0.94, kit=0):
        s.B = B; s.nome = nome; s.prog = kit if batteria else prog; s.lufs = lufs; s.pan = pan; s.rev = rev; s.cho = cho; s.dr = batteria; s.vel = vel; s.corto = corto; s.n = []; s.r = random.Random(nome + str(prog)); s.canta = False
    def suona(s, t, d, p, v=None, preciso=False):
        j = 0 if preciso else (s.r.random() - 0.5) * (0.010 if s.dr else 0.016) * s.B.bpm / 60; s.n.append((max(0, t + j), max(0.03, d), int(p), int(max(12, min(127, (v or s.vel) + s.r.randint(-4, 4))))))
    def melodia(s, t0, testo, ott=0, v=None, batt=None, corto=None, forza=1.0):
        b = batt or s.B.batt; s.canta = s.canta or s.prog not in (47, 116, 34, 38, 33, 32)
        for t, d, ps, a in mel(testo, b):
            k = (t % b); vv = (v or s.vel) * forza + (6 if k < 0.01 else 2 if abs(k - b / 2) < 0.01 else 0) + (12 if a else 0)
            for p in ps: s.suona(t0 + t, d * (corto or s.corto), p + 12 * ott, vv)
        return s
    def sopra(s, a, d): return [q for p in s.B.P if p.canta and p is not s for t, e, q, _ in p.n if min(t + e, a + d) - max(t, a) >= 0.8]
    def tappeto(s, t0, acc, basso, n=None, v=None, corto=0.98):
        V = None
        for t, d, a in accordi(acc, s.B.batt):
            V = a.tappeto(basso, n or 3, V, s.sopra(t0 + t, d))
            for p in V: s.suona(t0 + t, d * corto, p, v)
        return s
    def arpeggio(s, t0, acc, basso, disegno, passo=0.5, dura=None, v=None, accento=8):   # disegno: indici nelle voci ("0 1 2 3 2 1"), '.' = pausa
        ds = disegno.split()
        for t, d, a in accordi(acc, s.B.batt):
            V = a.voci(basso, 8); n = int(round(d / passo))
            for i in range(n):
                k = ds[int(round((t % s.B.batt) / passo) + i) % len(ds)]
                if k != '.': s.suona(t0 + t + i * passo, (dura or passo) * 0.98, V[int(k)], (v or s.vel) + (accento if i == 0 else 0))
        return s
    def basso(s, t0, acc, giu, ritmo, v=None):   # ritmo: "0:1 .:.5 7:.5 12:1" gradi in semitoni sopra la nota di basso (f = fondamentale, q = quinta)
        for t, d, a in accordi(acc, s.B.batt):
            u = 0; bb = a.basso(giu)
            for w in ritmo.split() * 8:
                k, _, x = w.partition(':'); x = float(x)
                if u >= d - 1e-6: break
                if k != '.': p = a.quinta(bb) - 12 * (k == 'Q') if k in 'qQ' else bb + int(k); s.suona(t0 + t + u, min(x, d - u) * 0.9, p, (v or s.vel) + (8 if u == 0 else 0))
                u += x
        return s
    def accordata(s, t0, acc, basso, ritmo, n=4, v=None, strappo=0.0, corto=0.9):   # accordi ritmici: "1 .5 -.5 1" (negativo = pausa)
        V = None
        for t, d, a in accordi(acc, s.B.batt):
            u = 0; V = a.tappeto(basso, n, V, s.sopra(t0 + t, d)); su = False
            for w in ritmo.split() * 8:
                x = float(w)
                if u >= d - 1e-6: break
                if x > 0:
                    for i, p in enumerate(reversed(V) if su else V): s.suona(t0 + t + u + i * strappo, min(x, d - u) * corto, p, (v or s.vel) - (8 if su else 0) + (6 if u == 0 else 0))
                    su = not su
                u += abs(x)
        return s
    def tamburi(s, t0, battute, disegni, passi=16):   # {36: "X...x...", 42: "x.x."}
        L = s.B.batt / passi
        for b in range(battute):
            for k, d in disegni.items():
                d = d.replace(' ', ''); D = d[(b * passi) % len(d):][:passi] if len(d) > passi else d
                for i in range(passi):
                    c = D[i % len(D)]
                    if c != '.': s.suona(t0 + b * s.B.batt + i * L, L * 0.9, k, {'X': 118, 'x': 92, 'o': 62, '-': 40}[c])
        return s

def vlq(n):
    o = [n & 127]; n >>= 7
    while n: o.append((n & 127) | 128); n >>= 7
    return bytes(reversed(o))
class Brano:
    def __init__(s, nome, bpm, batt=4, giro=None, intro=0, lufs=-17.5, respiro=0): s.nome = nome; s.bpm = bpm; s.batt = batt; s.giro = giro; s.intro = intro; s.P = []; s.lufs = lufs; s.respiro = respiro
    def parte(s, *a, **k): p = Parte(s, *a, **k); s.P.append(p); return p
    def _midi(s, p, giri, f):
        ev = []; ch = 9 if p.dr else 0; q = lambda t: int(round(t * TPB))
        for g in range(giri):
            for t, d, n, v in p.n:
                if g and t < s.intro - 0.05: continue
                a = t + g * (s.giro or 0); ev.append((q(a), 1, bytes([0x90 | ch, n, v]))); ev.append((q(a + d), 0, bytes([0x80 | ch, n, 0])))
        ev.sort(key=lambda e: (e[0], e[1])); us = int(60e6 / s.bpm); tr = b'\x00\xff\x51\x03' + us.to_bytes(3, 'big')
        for c, v in [(7, 100), (10, max(0, min(127, int(64 + p.pan * 63)))), (91, p.rev), (93, p.cho)]: tr += bytes([0, 0xB0 | ch, c, v])
        tr += bytes([0, 0xC0 | ch, p.prog]); u = 0
        for t, _, m in ev: tr += vlq(t - u) + m; u = t
        tr += vlq(TPB * 4) + b'\xff\x2f\x00'; open(f, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, TPB) + b'MTrk' + struct.pack('>I', len(tr)) + tr)
    def rendi(s, giri=1, coda=2.5):
        tot = None; met = pl.Meter(SR); sec = lambda b: b * 60 / s.bpm; L = sec(s.intro + (s.giro or max(t + d for p in s.P for t, d, *_ in p.n) - s.intro) * giri) + coda; N = int(L * SR)
        with tempfile.TemporaryDirectory() as T:
            pr = []
            for i, p in enumerate(s.P): s._midi(p, giri, f'{T}/{i}.mid'); pr.append(subprocess.Popen(['fluidsynth', '-ni', '-q', '-r', str(SR), '-g', '0.5', '-O', 'float', '-T', 'wav', '-o', 'synth.reverb.room-size=0.62', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.reverb.level=0.75', '-o', 'synth.polyphony=256', '-F', f'{T}/{i}.wav', SF2, f'{T}/{i}.mid'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            for x in pr: x.wait()
            for i, p in enumerate(s.P):
                x, sr = sf.read(f'{T}/{i}.wav', dtype='float32'); x = np.pad(x, ((0, max(0, N - len(x))), (0, 0)))[:N]
                att = x[np.abs(x).max(1) > 1e-4]; l = met.integrated_loudness(att if len(att) > SR else np.pad(x, ((0, SR), (0, 0)))); g = 10 ** ((p.lufs - l) / 20) if np.isfinite(l) else 0; tot = x * g if tot is None else tot + x * g
        return tot
def maestro(x, lufs, lp=15500, tetto=-1.2, comp=True):
    x = sosfilt(butter(2, 32, 'hp', fs=SR, output='sos'), x, axis=0); x = sosfilt(butter(2, lp, 'lp', fs=SR, output='sos'), x, axis=0)
    if comp:   # compressione dolce sul livello medio
        e = np.sqrt(sosfilt(butter(1, 6, 'lp', fs=SR, output='sos'), (x ** 2).mean(1)).clip(1e-9)); so = np.percentile(e, 60); g = np.where(e > so, (e / so) ** -0.35, 1.0); x = x * g[:, None]
    l = pl.Meter(SR).integrated_loudness(x) if len(x) > SR * 0.5 else -20; x = x * 10 ** ((lufs - l) / 20); T = 10 ** (tetto / 20)
    pk = np.abs(x).max(1); h = int(SR * 0.004); w = np.lib.stride_tricks.sliding_window_view(np.pad(pk, (h, h)), 2 * h + 1)[::1].max(1) if len(pk) < 4e6 else pk; g = np.minimum(1, T / np.maximum(w, 1e-9)); k = np.hanning(2 * h + 1); k /= k.sum(); g = np.minimum(g, np.convolve(np.pad(g, (h, h), mode='edge'), k, 'valid')); return x * g[:, None]
