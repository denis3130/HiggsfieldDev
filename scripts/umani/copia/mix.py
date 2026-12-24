# mix.py <luc.mp3> <uscita.wav>: voce di Luc rimessa sui tempi di regia.py + suoni veri CC0 (scripts/bivio/sfx) + archi CC0. GREZZO=1 senza normalizzare, SENZA_VOCE=1
import json, os, subprocess, sys, tempfile
import regia as g
LUC, OUT = sys.argv[1:3]; L = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../bivio'); ING, FIL = [], []
def suono(f, t, vol, ss=0, dur=None, filtri='', ciclo=False, dentro=0.0, fuori=0.0):
    p = f if os.path.isabs(f) else os.path.join(L, f if '/' in f else 'sfx/' + f + '.mp3'); a = (['-stream_loop', '-1'] if ciclo else []) + ['-ss', f'{ss:.3f}'] + (['-t', f'{dur:.3f}'] if dur else []); ING.append(a + ['-i', p]); c = ['aresample=48000', 'aformat=channel_layouts=stereo'] + ([filtri] if filtri else [])
    if dentro: c.append(f'afade=t=in:d={dentro}')
    if fuori and dur: c.append(f'afade=t=out:st={dur - fuori:.3f}:d={fuori}')
    FIL.append(f'[{len(ING) - 1}:a]' + ','.join(c + [f'volume={vol}', f'adelay={int(t * 1000)}:all=1']) + f'[s{len(ING) - 1}]')
STANZA = 'aecho=0.8:0.5:35|70:0.18|0.10'; COLPO = 'aecho=0.8:0.6:120|260:0.3|0.18'
if not os.environ.get('SENZA_VOCE'):
    for k, (a, b, t) in enumerate(g.VOCE):
        if k == 8:                                                                                      # «Sono io» e «Fammi entrare» arrivano da dietro la porta; «dice qualcuno da fuori» no
            PORTA = 'lowpass=f=1500,lowpass=f=2600,highpass=f=140,aecho=0.8:0.6:28|61:0.35|0.2'
            for x, y, fl, v in ((a, 36.72, PORTA, 2.0), (36.72, 38.40, '', 1.0), (38.40, b, PORTA, 2.0)): suono(LUC, t + x - a, v, x, y - x, fl, dentro=0.03, fuori=0.05)
        else: suono(LUC, t, 1.0, a, b - a, dentro=0.02, fuori=0.05)
F = g.FINE; C = g.CARTE
suono('neon', 0, 0.16, 2, C, 'highpass=f=250,lowpass=f=6000', True, 0.05, 0.6); suono('amb_slow', 0, 0.14, 8, F, 'lowpass=f=2500', True, 0.2, 1)
suono('musica/archi_tensione.mp3', 0.2, 0.10, 0, 27.6, 'highpass=f=110,bass=g=-6:f=200:w=0.8', dentro=1.2, fuori=1.2); suono('musica/archi_tensione.mp3', 43.0, 0.13, 112, F - 43.0, 'highpass=f=110,bass=g=-6:f=200:w=0.8', dentro=1.5, fuori=1.0)
suono('colpo', 0.42, 0.55, filtri=COLPO); suono('colpo', 4.72, 0.35, filtri=COLPO); suono('interruttore', 5.5, 0.2, filtri=STANZA); suono('gocce', 6.2, 0.5, 0, 2.4, STANZA, fuori=0.4)
suono('stoffa', 9.3, 0.35); suono('stoffa', 10.7, 0.28, filtri='lowpass=f=2500'); suono('riser', 13.1, 0.30); suono('colpo', 15.5, 0.45, filtri=COLPO)
suono('stoffa', 17.8, 0.4); suono('tonfo', 18.62, 0.22, filtri='lowpass=f=1200'); suono('tonfo', 19.02, 0.26, filtri='lowpass=f=900'); suono('stoffa', 21.4, 0.4); suono('colpo', 22.85, 0.5, filtri=COLPO); suono('heart60', 20.5, 0.40, 0, 13.4, 'atempo=1.15', True, 1.0, 0.1)
suono('respiro', 27.7, 2.4, 0.2, 1.3, 'highpass=f=150', dentro=0.05, fuori=0.4)                          # il fiato sul vetro, poi il dito: solo quello, niente musica
for k in range(9): suono('stoffa', 28.75 + k * 0.335, 0.28 + 0.05 * (k % 3), 0.05, 0.30, 'highpass=f=1600,asetrate=48000*1.35,aresample=48000', dentro=0.03, fuori=0.1)
suono('colpo', 31.85, 0.4, filtri=COLPO)
suono('bussata', g.BUSSA[0] - 0.02, 6.0, 0.0, 1.25, STANZA, fuori=0.1); suono('bussata', g.BUSSA[3] - 0.02, 5.0, 0.0, 1.0, STANZA, fuori=0.1)
suono('passi_vicino', 36.0, 0.3, 0, 1.6, 'lowpass=f=700', dentro=0.1, fuori=0.3); suono('heart60', 35.0, 0.45, 0, 13.0, 'atempo=1.35', True, 0.5, 0.4)
suono('maniglia', 40.55, 1.5, 0.3, 1.45, STANZA, fuori=0.2); suono('maniglia', 42.2, 2.6, 1.95, 0.9, STANZA, fuori=0.15); suono('porta_cigola', 44.7, 1.3, 0, 3.3, STANZA, fuori=0.4); suono('rise_long', 43.6, 0.30, 20, 4.5, dentro=1.5, fuori=0.1)
suono('colpo', C, 0.8, filtri=COLPO); suono('colpo', 49.05, 0.35, filtri=COLPO); suono('colpo', 52.35, 0.35, filtri=COLPO); suono('vetro', 53.0, 0.35, filtri=STANZA)
n = len(ING); pre = tempfile.mktemp('.wav'); graf = ';'.join(FIL) + ';' + ''.join(f'[s{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest,atrim=0:{F},afade=t=out:st={F - 0.5}:d=0.5[a]'
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + sum(ING, []) + ['-filter_complex', graf, '-map', '[a]', '-c:a', 'pcm_f32le', '-ar', '48000', pre], check=True)
if os.environ.get('GREZZO'): os.replace(pre, OUT); sys.exit()
m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', pre, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
dB = -14 - float(j['input_i']); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pre, '-af', f'volume={dB:.2f}dB,alimiter=limit=0.70:level=disabled:attack=3:release=60', '-ar', '48000', OUT], check=True); print('misurato', j['input_i'], 'guadagno', round(dB, 1))
