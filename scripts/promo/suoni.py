# suoni.py: mette i suoni registrati (CC0, già nel progetto) sui battiti di HITS -> pizzeria/audio/sfx.wav
import json, re, subprocess, sys
from pathlib import Path
Q = Path(__file__).resolve().parent; F = Q / 'pizzeria'; S = Q.parent / 'bivio/sfx'; W = Q.parent / 'suoni_cc0/whoosh.mp3'
g = json.load(open(F / 'beats.json')); D = json.load(open(F / 'film.json'))['duration']
hits = re.findall(r"\[([\d.]+), '[^']*', '(\w+)'\]", (F / 'film.js').read_text())
# nome: (file, inizio, durata, dB, anticipo in s)
SU = {'tonfo': (S/'tonfo.mp3', 0, .9, -1, .15), 'colpo': (S/'colpo.mp3', 0, .6, -9, .02), 'whoosh': (W, 0, .8, -9, .22), 'stoffa': (S/'stoffa.mp3', .1, .5, -6, .22),
      'fuoco': (S/'fuoco.mp3', 2, 3.2, 2, .6), 'ding': (S/'ascensore_ding.mp3', 0, .7, -7, .0), 'crosta': (S/'foglie.mp3', None, .38, 9, .1), 'morso': (S/'foglie.mp3', None, .3, 9, .01)}
ins, fl, n = [], [], 0
passi = iter([float(x) for x in sys.argv[1].split(',')])   # attacchi dei passi sulle foglie secche: fanno la crosta
for u, k in hits:
    f, a, d, db, ant = SU[k]
    if a is None: a = next(passi)
    t = max(0, g['offset'] + float(u) * g['period'] - ant)
    ins += ['-ss', str(a), '-t', str(d), '-i', str(f)]
    fl.append(f'[{n}]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.01,afade=t=out:st={d*.6}:d={d*.4},volume={db}dB,adelay={int(t*1000)}:all=1[a{n}]'); n += 1
fl.append(''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad,atrim=0:{D},alimiter=limit=0.9[o]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fl), '-map', '[o]', str(F / 'audio/sfx.wav')], check=True)
