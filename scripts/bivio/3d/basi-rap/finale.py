# finale.py: le basi di beat_rap.py pronte da ascoltare: tolto il silenzio in fondo, -14 LUFS (due passate di loudnorm,
# picco vero sotto -1 dB), MP3 320k con titolo e nome. Uso: python3 finale.py <cartella di uscita>.
import os, sys, json, glob, subprocess, wave
import numpy as np
IN = '/home/user/lavoro3d/basi_rap'
OUT = sys.argv[1]
NOMI = {'01_boom_bap_anni_90': ("Base 1 - Boom bap anni 90", 90), '02_boom_bap_duro_milano': ("Base 2 - Boom bap duro Milano", 93),
        '03_trap_scura': ("Base 3 - Trap scura", 140), '04_trap_da_stadio': ("Base 4 - Trap da stadio", 150),
        '05_lofi_ricordi': ("Base 5 - Lo-fi ricordi", 82), '06_cinematica_il_guercio': ("Base 6 - Cinematica il Guercio", 85)}
os.makedirs(OUT, exist_ok=True)
for k, (tit, bpm) in NOMI.items():
    p = os.path.join(IN, k + '.wav')
    w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2)
    nz = np.nonzero(np.abs(x).max(1) > 30)[0]; fine = (nz[-1] + 1) / 48000 + 0.3
    m = subprocess.run(['ffmpeg', '-v', 'info', '-i', p, '-t', f'{fine:.3f}', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    af = (f"loudnorm=I=-14:TP=-1.2:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:"
          f"measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample=48000")
    dst = os.path.join(OUT, f'{tit} ({bpm} BPM).mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-t', f'{fine:.3f}', '-af', af, '-c:a', 'libmp3lame', '-b:a', '320k',
                    '-metadata', f'title={tit} ({bpm} BPM)', '-metadata', 'comment=Base originale fatta con suoni veri CC0 (Freesound)', dst], check=True)
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', dst, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = [l for l in r.splitlines() if l.strip().startswith('I:')][-1].split()[1]; P = [l for l in r.splitlines() if l.strip().startswith('Peak:')][-1].split()[1]
    print(f'{os.path.basename(dst)}: {fine:.1f} s, {I} LUFS, picco {P} dBFS, {os.path.getsize(dst) / 1e6:.1f} MB')
