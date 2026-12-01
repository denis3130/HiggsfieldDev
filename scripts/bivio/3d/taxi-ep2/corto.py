# corto.py <video_episodio.mp4> <uscita.mp4> <voce_ep2.wav> <musica> [frase.mp3 pezza.mp4]: la versione corta dell'episodio 2
# (30/11, «di più»: 1:34; dal 1/12 1:36 con «Il biondo, per sdrammatizzare, dice:», chiesta dall'utente al posto della riga 12 vecchia).
# frase.mp3: la frase nuova di Luc (entra a FRASE_T); pezza.mp4: i fotogrammi rifatti coi sottotitoli nuovi (dal fotogramma PEZZA_F0).
# Si tolgono frasi intere con le loro inquadrature (tagli sui confini delle inquadrature o 0,2 s prima della frase dopo), niente rendering
# nuovo: il video si taglia a fotogrammi, voce e suoni si tagliano negli stessi punti (stem di mix_ep2.py senza musica), la musica
# dell'utente resta continua sotto, poi -14 LUFS.
import sys, os, subprocess, json, wave
import numpy as np
VID, OUT, VOCE, MUS = sys.argv[1:5]
FRASE, PEZZA = (sys.argv[5:7] + [None, None])[:2]
FRASE_T, PEZZA_F0 = 49.6, 1485
B = os.path.dirname(os.path.abspath(__file__)); FPS = 30
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
# i pezzi che restano (secondi del film intero). Tolte le righe del copione 2, 3, 5, 6, 7, 10, 12, 15, 17, 19, 20, 22, 25, 26 e 37
TIENI = [(0, 7.42), (19.2, 25.59), (34.52, 43.64), (46.46, 57.2) if FRASE else (46.46, 49.85), (52.245, 57.2), (60.32, 65.35), (68.72, 73.005), (77.925, 82.58),
         (84.70, 93.47), (101.88, 136.687), (143.17, DUR)]
if FRASE: TIENI.remove((52.245, 57.2))
F = [(round(a * FPS), round(b * FPS)) for a, b in TIENI]
nuova = sum(b - a for a, b in F) / FPS
tmp = OUT + '.vs.wav'
if FRASE:                                                          # la voce con la frase nuova al posto di «Il biondo prova a sdrammatizzare.»
    w = wave.open(VOCE); sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; w.close()
    g = np.ones_like(v); t = np.arange(len(v)) / sr
    g[(t > 49.45) & (t < 52.40)] = 0
    for a, b in ((49.44, 49.45), (52.40, 52.41)):                 # rampe di 10 ms, niente clic
        m = (t >= a) & (t <= b); g[m] = np.abs(t[m] - (b if a < 50 else a)) / 0.01
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', FRASE, '-f', 's16le', '-ac', '1', '-ar', str(sr), '-'], check=True, capture_output=True).stdout
    c = np.frombuffer(raw, np.int16).astype(np.float32) / 32768; tc = np.arange(len(c)) / sr
    c *= np.clip((2.72 - tc) / 0.06, 0, 1)                           # la coda dopo «dice» sfuma prima di «Ehi!»
    v = v * g; i0 = int(FRASE_T * sr); v[i0:i0 + len(c)] += c[:len(v) - i0]
    VOCE = OUT + '.voce.wav'; w = wave.open(VOCE, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((np.clip(v, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
subprocess.run(['python3', os.path.join(B, 'mix_ep2.py'), VID, tmp, VOCE, MUS], check=True, env={**os.environ, 'SOLO_VS': '1'})
fc = []
for i, (a, b) in enumerate(F):
    d = (b - a) / FPS
    fc.append(f'[1:a]atrim=start={a / FPS}:end={b / FPS},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={d - 0.012}:d=0.012[s{i}]')
# il video con un solo select (tanti trim dello stesso ingresso tengono in memoria migliaia di fotogrammi: il kernel ha ucciso ffmpeg)
sel = '+'.join(f'between(n,{a},{b - 1})' for a, b in F)
if PEZZA:                                                          # i fotogrammi rifatti (sottotitoli nuovi) sopra quelli vecchi
    fc.append(f'[3:v]setpts=PTS-STARTPTS+{PEZZA_F0}/({FPS}*TB)[pz]')
    fc.append('[0:v][pz]overlay=eof_action=pass[vv]')
fc.append(f"[{'vv' if PEZZA else '0:v'}]select='{sel}',setpts=N/({FPS}*TB),scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]")
fc.append(''.join(f'[s{i}]' for i in range(len(F))) + f'concat=n={len(F)}:v=0:a=1[vs]')
fc.append(f'[2:a]atrim=0:{nuova},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=-12.5dB,afade=t=in:d=1.0,afade=t=out:st={nuova - 2.5}:d=2.5[mus]')
fc.append(f'[vs][mus]amix=inputs=2:normalize=0,atrim=0:{nuova},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', VID, '-i', tmp, '-i', MUS, *(['-i', PEZZA] if PEZZA else []), '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]',
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-r', str(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709',
                '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], check=True)
os.remove(tmp)
if FRASE: os.remove(VOCE)
print('ok', OUT, f'{nuova:.2f} s', len(F), 'pezzi')
