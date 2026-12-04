# rimonta_tesla.py: il video su Tesla rimontato dal video intero già renderizzato, solo montaggio (gratis). Sostituisce sposta_mistero.py.
#   3/12 «Sì, spostala»: la frase del mistero (il corridoio, fotogrammi 1076-1179, «Ma il vero mistero arrivò dopo la sua morte.»)
#        apre il video e da lì è tolta.
#   4/12 «toglierei le frase della mamma e laltra tizia quando nasce … toglierei propio quel pezzo del video anche»: via la stanza
#        del parto (fotogrammi 133-371, «La levatrice disse: “Figlio della tempesta”. Sua madre: “No. Della luce”.»).
# PEZZI sono i pezzi del film (fotogrammi, 30 al secondo) nell'ordine nuovo. Ai tagli il sottotitolo della frase di prima resta sullo
# schermo fino alla parola dopo e la linea del tempo, dopo il corridoio che la nasconde, si riaccende piano: quei fotogrammi sono rifatti
# con rr/prova_cam.mjs (campi nosub e tempoPieno) in out/tesla/aggancio/f<n>.png e qui prendono il posto degli originali.
# Voce: tagliata negli stessi punti (i tagli cadono nei silenzi). Suoni, passi e musica: mix_tesla.py con MAPPA (ogni suono va col suo
# pezzo, la musica resta continua e finisce dove finiva), poi -14 LUFS.
#   python3 rimonta_tesla.py
import json, os, subprocess
import numpy as np

D = '/home/user/lavoro3d/out/vite-tesla'
AG = '/home/user/lavoro3d/out/tesla/aggancio'
VOCE = '/home/user/lavoro3d/voce_tesla/voce_tesla.wav'
QUI = os.path.dirname(os.path.abspath(__file__))
FPS, SR = 30, 48000
PEZZI = [(1076, 1180), (0, 133), (372, 1076), (1180, 3990)]
RIFATTI = set(range(1076, 1081)) | {372} | set(range(1180, 1193))
USCITA = 'tesla_rimontato.mp4'
os.chdir(D)
def run(a, env=None): subprocess.run(a, check=True, env=env)

# 1) il video: per ogni pezzo, i tratti di fotogrammi originali e quelli rifatti, tutti coi tempi esatti n/30
tratti = []                                      # (sorgente, da, a): 'v' il video intero, 'p' i png rifatti
for a, b in PEZZI:
    n = a
    while n < b:
        rif = n in RIFATTI; m = n
        while m < b and (m in RIFATTI) == rif: m += 1
        tratti.append(('p' if rif else 'v', n, m)); n = m
ins, fc, nomi = ['-i', 'video_intero.mp4'], [], []
nv = sum(1 for t in tratti if t[0] == 'v')
fc.append(f'[0:v]split={nv}' + ''.join(f'[s{i}]' for i in range(nv)))
iv = 0
yuv = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
fr = 'settb=1/30,setpts=N,setsar=1'
for k, (src, a, b) in enumerate(tratti):
    if src == 'v':
        fc.append(f'[s{iv}]trim=start_frame={a}:end_frame={b},{fr}[t{k}]'); iv += 1
    else:
        for n in range(a, b): assert os.path.exists(f'{AG}/f{n}.png'), f'manca f{n}.png'
        ins += ['-framerate', str(FPS), '-start_number', str(a), '-i', f'{AG}/f%d.png']
        fc.append(f'[{ins.count("-i") - 1}:v]trim=end_frame={b - a},{yuv},{fr}[t{k}]')
    nomi.append(f'[t{k}]')
fc.append(''.join(nomi) + f'concat=n={len(nomi)}:v=1:a=0[v]')
print('tratti:', tratti)
run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + ins + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-r', str(FPS),
     '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
     '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', 'rimontato_video.mp4'])

# 2) la voce tagliata negli stessi punti
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', VOCE, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
x = np.pad(x, ((0, max(0, 3990 * SR // FPS - len(x))), (0, 0)))
fd = int(0.005 * SR); r = np.linspace(0, 1, fd, dtype=np.float32)[:, None]
parti = []
for a, b in PEZZI:
    y = x[a * SR // FPS:b * SR // FPS].copy(); y[:fd] *= r; y[-fd:] *= r[::-1]; parti.append(y)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', 'rimontato_voce.wav'],
               input=np.concatenate(parti).astype(np.float32).tobytes(), check=True)

# 3) il mix coi suoni che seguono i loro pezzi
json.dump([[a / FPS, b / FPS] for a, b in PEZZI], open('rimontato_pezzi.json', 'w'))
run(['python3', os.path.join(QUI, 'mix_tesla.py'), 'rimontato_video.mp4', USCITA, 'rimontato_voce.wav'],
    env={**os.environ, 'MAPPA': os.path.join(D, 'rimontato_pezzi.json')})
print('ok', os.path.join(D, USCITA))
