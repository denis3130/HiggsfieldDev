# audio.py <scena> <uscita.wav>: mescola i suoni registrati dal gioco (prove/video/<scena>/suoni.json) con le stesse regole di js/suoni.js
import sys, os, json, subprocess, numpy as np
Q = os.path.dirname(os.path.abspath(__file__)); scena, out = sys.argv[1:3]; D = os.path.join(Q, '../gioco/assets/suoni'); J = json.load(open(os.path.join(D, 'suoni.json'))); E = json.load(open(os.path.join(Q, '../prove/video', scena, 'suoni.json'))); SR = 44100; n = int((E['dura'] + 1.5) * SR); g = np.random.default_rng(7); mem = {}
def leggi(f, tono=1.):
    k = (f, round(tono, 3))
    if k not in mem: mem[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(D, f), '-ac', '1', '-af', f'asetrate={int(SR * tono)},aresample={SR}' if abs(tono - 1) > .002 else 'anull', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    return mem[k]
secco, umido = np.zeros((n, 2), np.float32), np.zeros((n, 2), np.float32); ultimo, quando = {}, {}
def spazio(e, dist):
    d = e.get('dove')
    if not d or not dist: return 1., 0., 0.
    o = max(0, d['d'] - 4.5); q = o / dist; return 1 / (1 + q * q * .9 + q * .3), (d['lato'] / d['d'] if d['d'] > .01 else 0) * min(1, d['d'] / 5) * .75, min(1, o / 16)
def metti(a, t, k, lato, lontano):
    i = int(t * SR); a = a[:max(0, n - i)]
    if not len(a): return
    if lontano > .02: c = 20000 * .12 ** lontano; al = 1 - np.exp(-2 * np.pi * c / SR); from scipy.signal import lfilter; a = lfilter([al], [1, al - 1], a).astype(np.float32)
    x = (lato + 1) / 2 * np.pi / 2; st = np.c_[a * np.cos(x), a * np.sin(x)] * k * 1.414 * .8; secco[i:i + len(a)] += st; umido[i:i + len(a)] += st * (.16 + .5 * lontano)
def ciclo(nome, da, a, livelli):
    s = J[nome]; b = leggi(s['file'][0]); z = b[int(s['da'] * SR):int((s['da'] + s['ciclo']) * SR)]; m = int((a - da) * SR); 
    if m <= 0: return
    x = np.resize(np.roll(z, -int(g.random() * len(z))) if s['ciclo'] > 5 else z, m).copy(); t = da + np.arange(m) / SR; env = np.interp(t, [p[0] for p in livelli], [p[1] for p in livelli]) * np.clip((t - da) / .3, 0, 1) * np.clip((a - t) / .4, 0, 1); metti(x * env, da, 1., 0., 0.)
aperti = {}
for e in E['eventi']:
    s = J.get(e['nome'])
    if not s: print('manca', e['nome']); continue
    if 'ciclo' in s:
        if e.get('ferma'):
            if e['nome'] in aperti: c = aperti.pop(e['nome']); ciclo(e['nome'], c[0], e['t'] + .4, c[1])
        elif 'livello' in e:
            if e['nome'] in aperti: aperti[e['nome']][1].append((e['t'], e['livello']))
        elif e['nome'] not in aperti: aperti[e['nome']] = (e['t'], [(e['t'], e['vol'])])
        continue
    t = e['t'] + e['ritardo']
    if abs(t - quando.get(e['nome'], -9)) < .028: continue
    k, lato, lo = spazio(e, s['dist']); k *= e['vol'] * g.uniform(.88, 1.06)
    if k < .012: continue
    i = int(g.integers(len(s['file']))); i = (i + 1) % len(s['file']) if i == ultimo.get(e['nome']) and len(s['file']) > 1 else i; ultimo[e['nome']], quando[e['nome']] = i, t; metti(leggi(s['file'][i], round(e['tono'] * (1 + g.uniform(-s['tono'], s['tono'])), 2)), t, k, lato, lo)
for nome, c in aperti.items(): ciclo(nome, c[0], E['dura'] + 1.2, c[1])
if '--ambiente' in sys.argv: ciclo('ambiente', 0, E['dura'] + 1.4, [(0, 1.), (E['dura'], 1.)])
m = int(SR * 1.7); t = np.arange(m) / m; ir = np.stack([np.convolve(g.uniform(-1, 1, m), np.ones(6) / 6, 'same') * (1 - t) ** 3.2 for _ in range(2)], 1).astype(np.float32); ir[:int(SR * .012)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
from scipy.signal import fftconvolve
mix = secco + .55 * np.stack([fftconvolve(umido[:, c], ir[:, c])[:n] for c in (0, 1)], 1); mix = np.tanh(mix * 1.1); mix /= max(1e-6, np.abs(mix).max()) / .9
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-15:TP=-1.2:LRA=11', '-ar', '44100', out], input=mix.astype(np.float32).tobytes(), check=True); print('audio', out, round(E['dura'], 1), 's', len(E['eventi']), 'eventi')
