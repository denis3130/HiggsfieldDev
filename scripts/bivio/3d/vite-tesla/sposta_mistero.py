# sposta_mistero.py: il video su Tesla con la frase del mistero all'inizio (3/12, «Sì, spostala»), solo montaggio, gratis.
# La frase di Luc «Ma il vero mistero arrivò dopo la sua morte.» aveva la sua inquadratura (il corridoio del 1943, fotogrammi
# 1076-1179, da 35,87 a 39,33 s): ora apre il video e da lì è tolta, la durata resta 133 s.
# Ai due tagli il sottotitolo della frase vicina restava sullo schermo per qualche fotogramma («americano.» all'inizio del corridoio,
# «morte.» all'inizio della città) e la linea del tempo, nascosta nel corridoio, si riaccendeva piano: quei 18 fotogrammi sono rifatti
# senza sottotitolo e con la linea del tempo già accesa (rr/prova_cam.mjs coi campi nosub e tempoPieno, in out/tesla/aggancio/).
# Audio: voce e suoni (le tracce separate di mix_tesla.py con STEMS=1) tagliati negli stessi punti, la musica resta continua com'era,
# poi loudnorm in due passate a -14 LUFS e un limitatore finale a -1,5 dBFS: all'inizio, con la voce subito dopo 0,2 s, loudnorm
# lasciava passare un picco (il resto è uguale, guadagno quasi costante +0,5 dB). L'AAC a 192k gonfiava di 3 dB il «vero» di Luc
# a 0,72 s (+0,1 dBFS dopo la decodifica, il PCM era a -3 dBFS): a 256k il picco resta a -1,4 dBFS.
#   python3 sposta_mistero.py   (lavora in /home/user/lavoro3d/out/vite-tesla)
import json, os, subprocess, sys
import numpy as np

D = '/home/user/lavoro3d/out/vite-tesla'
AG = '/home/user/lavoro3d/out/tesla/aggancio'
VOCE = '/home/user/lavoro3d/voce_tesla/voce_tesla.wav'
QUI = os.path.dirname(os.path.abspath(__file__))
FPS, SR, N = 30, 48000, 3990
A, B = 1076, 1180                 # il corridoio del mistero: fotogrammi A..B-1
DUR = N / FPS
os.chdir(D)

def run(a): subprocess.run(a, check=True)

# 1) le tracce separate del mix di prima (voce, suoni col limitatore, musica)
if not all(os.path.exists(f'stems_{k}.wav') for k in ('voce', 'suoni', 'musica')):
    run(['env', 'STEMS=1', 'python3', os.path.join(QUI, 'mix_tesla.py'), 'video_intero.mp4', 'stems.mp4', VOCE])

def leggi(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    L = int(round(DUR * SR))
    return np.pad(x, ((0, max(0, L - len(x))), (0, 0)))[:L]

def scrivi(x, f):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', f],
                       input=x.astype(np.float32).tobytes(), check=True)

def rimonta(x):                    # [A, B) davanti, poi [0, A), poi [B, fine); 5 ms di dissolvenza a ogni taglio
    a, b = A * SR // FPS, B * SR // FPS
    pezzi = [x[a:b].copy(), x[:a].copy(), x[b:].copy()]
    f = int(0.005 * SR); r = np.linspace(0, 1, f, dtype=np.float32)[:, None]
    for i, p in enumerate(pezzi):
        if i > 0: p[:f] *= r                 # entrata
        if i < 2: p[-f:] *= r[::-1]          # uscita
    pezzi[0][:f] *= r
    return np.concatenate(pezzi)

voce, suoni = rimonta(leggi('stems_voce.wav')), rimonta(leggi('stems_suoni.wav'))
scrivi(voce, 'mistero_voce.wav'); scrivi(suoni, 'mistero_suoni.wav')

# 2) il video: i 5 fotogrammi rifatti + il corridoio, l'inizio fino al corridoio, i 13 fotogrammi rifatti + il resto
yuv = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
fr = 'settb=1/30,setpts=N,setsar=1'          # ogni pezzo coi suoi tempi esatti: fotogramma n = n/30 s
fc = (f'[0:v]split=3[x1][x2][x3];'
      f'[1:v]{yuv},{fr}[p1];[x1]trim=start_frame={A + 5}:end_frame={B},{fr}[h];'
      f'[x2]trim=start_frame=0:end_frame={A},{fr}[a];'
      f'[2:v]{yuv},{fr}[p2];[x3]trim=start_frame={B + 13},{fr}[b];'
      f'[p1][h][a][p2][b]concat=n=5:v=1:a=0[v]')
if not os.path.exists('mistero_video.mp4'):   # già fatto: per rifarlo si cancella
  run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', 'video_intero.mp4',
     '-framerate', str(FPS), '-start_number', str(A), '-i', f'{AG}/f%d.png',
     '-framerate', str(FPS), '-start_number', str(B), '-i', f'{AG}/f%d.png',
     '-filter_complex', fc, '-map', '[v]', '-r', str(FPS),
     '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
     '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', 'mistero_video.mp4'])

# 3) il mix: voce + suoni + musica, loudnorm in due passate (misura, poi lineare)
ins = ['-i', 'mistero_voce.wav', '-i', 'mistero_suoni.wav', '-i', 'stems_musica.wav']
mix = f'[0:a][1:a][2:a]amix=inputs=3:normalize=0,atrim=0:{DUR},'
mis = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-v', 'info'] + ins + ['-filter_complex', mix + 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[o]',
                      '-map', '[o]', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
m = json.loads(mis[mis.rindex('{'):mis.rindex('}') + 1])
print('misura del mix:', m['input_i'], 'LUFS, picco', m['input_tp'], 'dBTP')
ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
      f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', 'mistero_video.mp4'] + ins +
    ['-filter_complex', f'[1:a][2:a][3:a]amix=inputs=3:normalize=0,atrim=0:{DUR},{ln},aresample=48000,alimiter=limit=0.84:attack=1:release=50:level=0:latency=1[o]',
     '-map', '0:v', '-map', '[o]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', 'tesla_mistero.mp4'])
print('ok', os.path.join(D, 'tesla_mistero.mp4'))
