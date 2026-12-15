#!/usr/bin/env python3
"""gta_controlla_pezzo.py <pezzo.mp4> [attesi=900]
Controlla un pezzo del film «Il lato oscuro di GTA»: numero di fotogrammi, misure, e fotogrammi neri o a sbalzo (un solo fotogramma molto
più scuro dei vicini = baco di rendering). Usa ffmpeg signalstats su una versione piccola (160x90), a bassa priorità.
Uscita: righe «ATTENZIONE ...» se qualcosa non va, «OK» alla fine se tutto torna."""
import subprocess, sys, re, statistics

f = sys.argv[1]
attesi = int(sys.argv[2]) if len(sys.argv) > 2 else 900
info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
                       'stream=width,height,r_frame_rate,nb_read_frames,codec_name,pix_fmt', '-of', 'default=nw=1', f],
                      capture_output=True, text=True).stdout
d = dict(l.split('=') for l in info.split() if '=' in l)
print(f, d)
ok = True
if int(d.get('nb_read_frames', 0)) != attesi:
    print(f"ATTENZIONE fotogrammi {d.get('nb_read_frames')} invece di {attesi}"); ok = False
if (d.get('width'), d.get('height')) != ('1920', '1080'):
    print('ATTENZIONE misure', d.get('width'), d.get('height')); ok = False
out = subprocess.run(['nice', '-n', '15', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', f, '-vf',
                      'scale=160:90,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'],
                     capture_output=True, text=True).stdout
y = [float(m) for m in re.findall(r'YAVG=([0-9.]+)', out)]
print('fotogrammi letti', len(y), 'luminanza min %.1f mediana %.1f max %.1f' % (min(y), statistics.median(y), max(y)))
n = len(y)
for i in range(n):
    vic = [y[j] for j in range(max(0, i - 3), min(n, i + 4)) if j != i]
    med = statistics.median(vic)
    if y[i] < 9 and not (n - i < 22 and 'fine' in f):
        print(f'ATTENZIONE fotogramma {i} ({i / 30:.2f} s nel pezzo) quasi nero: {y[i]:.1f} (vicini {med:.1f})'); ok = False
    elif med - y[i] > 22 and (n - i) > 2:
        # un solo fotogramma molto più scuro di tutti i vicini (non una dissolvenza: quella scende piano)
        pr, po = y[i - 1] if i > 0 else y[i], y[i + 1] if i < n - 1 else y[i]
        if pr - y[i] > 15 and po - y[i] > 15:
            print(f'ATTENZIONE fotogramma {i} ({i / 30:.2f} s) sbalzo: {y[i]:.1f} contro {pr:.1f} e {po:.1f}'); ok = False
print('OK' if ok else 'CONTROLLARE')
