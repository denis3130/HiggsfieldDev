# corto.py <video_episodio.mp4> <uscita.mp4> <voce_ep2.wav> <musica>: la versione corta dell'episodio 2 (30/11, «di più»: circa 1:34).
# Si tolgono frasi intere con le loro inquadrature (tagli sui confini delle inquadrature o 0,2 s prima della frase dopo), niente rendering
# nuovo: il video si taglia a fotogrammi, voce e suoni si tagliano negli stessi punti (stem di mix_ep2.py senza musica), la musica
# dell'utente resta continua sotto, poi -14 LUFS.
import sys, os, subprocess, json
VID, OUT, VOCE, MUS = sys.argv[1:5]
B = os.path.dirname(os.path.abspath(__file__)); FPS = 30
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
# i pezzi che restano (secondi del film intero). Tolte le righe del copione 2, 3, 5, 6, 7, 10, 12, 15, 17, 19, 20, 22, 25, 26 e 37
TIENI = [(0, 7.42), (19.2, 25.59), (34.52, 43.64), (46.46, 49.85), (52.245, 57.2), (60.32, 65.35), (68.72, 73.005), (77.925, 82.58),
         (84.70, 93.47), (101.88, 136.687), (143.17, DUR)]
F = [(round(a * FPS), round(b * FPS)) for a, b in TIENI]
nuova = sum(b - a for a, b in F) / FPS
tmp = OUT + '.vs.wav'
subprocess.run(['python3', os.path.join(B, 'mix_ep2.py'), VID, tmp, VOCE, MUS], check=True, env={**os.environ, 'SOLO_VS': '1'})
fc = []
for i, (a, b) in enumerate(F):
    d = (b - a) / FPS
    fc.append(f'[1:a]atrim=start={a / FPS}:end={b / FPS},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={d - 0.012}:d=0.012[s{i}]')
# il video con un solo select (tanti trim dello stesso ingresso tengono in memoria migliaia di fotogrammi: il kernel ha ucciso ffmpeg)
sel = '+'.join(f'between(n,{a},{b - 1})' for a, b in F)
fc.append(f"[0:v]select='{sel}',setpts=N/({FPS}*TB),scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]")
fc.append(''.join(f'[s{i}]' for i in range(len(F))) + f'concat=n={len(F)}:v=0:a=1[vs]')
fc.append(f'[2:a]atrim=0:{nuova},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=-12.5dB,afade=t=in:d=1.0,afade=t=out:st={nuova - 2.5}:d=2.5[mus]')
fc.append(f'[vs][mus]amix=inputs=2:normalize=0,atrim=0:{nuova},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', VID, '-i', tmp, '-i', MUS, '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]',
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-r', str(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709',
                '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT], check=True)
os.remove(tmp)
print('ok', OUT, f'{nuova:.2f} s', len(F), 'pezzi')
