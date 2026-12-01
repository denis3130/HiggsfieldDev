# mix_ep2.py <video.mp4> <uscita.mp4> <voce.wav> <musica>
# L'audio dell'episodio 2 del taxi: la voce montata da voce.py (Luc, il like del biondo e la C dell'episodio 1; entra a 0,4 s), sotto i suoni
# veri CC0 (audio/licenze.json di questo episodio e dell'episodio 1, ../gioco7-prova/audio/sfx, ../gioco7-ep1/audio_ep1, ../../sfx) e la musica
# scelta dall'utente (il suo audio di Dexter: circa 7 dB sotto la voce, come nell'episodio 1). Uscita a -14 LUFS.
# I tempi dei suoni vengono da assets/parole.json, come le inquadrature di film.js.
import sys, subprocess, os, json, unicodedata, re
VID, OUT, VOCE, MUS = sys.argv[1:5]
B = os.path.dirname(os.path.abspath(__file__)); A2 = os.path.join(B, 'audio'); A = os.path.join(B, '..', 'taxi-ep1', 'audio')
L7 = os.path.join(B, '..', 'gioco7-prova', 'audio', 'sfx'); G7 = os.path.join(B, '..', 'gioco7-ep1', 'audio_ep1'); SFX = os.path.join(B, '..', '..', 'sfx')
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
P = json.load(open(os.path.join(B, 'assets', 'parole.json')))
def norm(s): return re.sub(r"[^a-z0-9']", '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def w(p, r=None):
    for x in P:
        if norm(x[2]) == norm(p) and (r is None or x[3] == r): return x[0]
    raise KeyError(p)
R = lambda n: next(x[0] for x in P if x[3] == n)
RF = lambda n: [x for x in P if x[3] == n][-1][1]
f = lambda d, n: os.path.join(d, n)
# gli stessi tempi di film.js
hook, intro, ignari, autostrada, guanti = R(1), R(2), w('ignari', 2), R(3), R(4)
guanto1, guanto2 = w('prima', 4) + 0.35, w('poi', 4) + 0.35
specchio, gira, sorride, peggiore, biondo = R(5), w('gira', 9), w('sorride', 9), R(10), R(12)
like, iscr, nessuno, cade, chini, fascette = w('like', 13) - 0.05, w('iscriviti', 13) - 0.05, R(14), w('cade', 15), w('chini', 15), R(16)
chiama, mano, prende, amici, polso, dita, battiti = R(17), R(18), w('prende', 18), R(19), R(20), R(21), w('battiti', 21)
cenno, radio, sala, primi, esce, sterrata, capannone = R(22), R(23), w('sala', 23), R(24), R(25), R(26), R(27)
serranda, valigie, barella, camice, indica, primo, cosaFai, cartaA = R(28), R(29), R(30), R(31), R(32), R(33), R(34), R(35)
fermo = (capannone - 0.2) + (255.0 - 238.0) / 6.0                 # il taxi si ferma davanti al capannone (sulloSterrato in film.js)
# (file, inizio nel film, da dove nel file, quanto, volume dB, dissolvenza in, dissolvenza out, filtro)
pz = [
    # «Avete scelto la A»: l'autostrada di notte; la carta che arriva, la spunta
    (f(G7, 'auto_notte.mp3'), 0.0, 2.0, hook - 0.1, -27, 0.6, 0.4, ''),
    (f(L7, 'whoosh_aria.mp3'), 0.05, 0.0, 0.5, -15, 0.02, 0.1, ''), (f(A, 'pop.mp3'), 0.5, 0.0, 0.5, -12, 0.002, 0.1, ''),
    # l'hook: il capannone da lontano, i grilli, il ronzio della lampada, la salita fino a «corpo», il colpo
    (f(L7, 'grilli_notte.mp3'), hook - 0.2, 0.0, intro - hook, -30, 0.4, 0.4, ''),
    (f(G7, 'neon.mp3'), hook - 0.2, 0.0, intro - hook, -32, 0.4, 0.4, ''),
    (f(SFX, 'rise_long.mp3'), hook - 0.2, 0.0, w('corpo', 1) - hook + 0.2, -20, 0.6, 0.1, ''),
    (f(SFX, 'colpo.mp3'), w('corpo', 1) - 0.02, 0.0, 0.65, -9, 0.005, 0.2, ''),
    # l'introduzione: il posteggio della fiera alle 4 (ovattata), il taxi che parte; la città buia
    (f(A, 'strada_notte.mp3'), intro - 0.2, 8.0, ignari - intro + 0.3, -27, 0.3, 0.4, ''),
    (f(A, 'fiera_notte.mp3'), intro - 0.2, 10.0, ignari - intro + 0.2, -34, 0.3, 0.4, 'lowpass=f=900'),
    (f(A, 'motore_fermo.mp3'), intro - 0.1, 27.0, ignari - intro + 0.1, -18, 0.2, 0.4, ''),
    (f(L7, 'whoosh_profondo.mp3'), ignari - 0.35, 0.0, 1.4, -16, 0.05, 0.6, ''),
    (f(A, 'strada_notte.mp3'), ignari - 0.15, 30.0, autostrada - ignari, -28, 0.3, 0.4, ''),
    # l'autostrada da fuori: il vento, il motore che passa
    (f(G7, 'auto_notte.mp3'), autostrada - 0.2, 6.0, guanti - autostrada + 0.2, -22, 0.3, 0.4, ''),
    (f(L7, 'whoosh_profondo.mp3'), autostrada + 1.2, 0.0, 1.4, -18, 0.1, 0.6, ''),
    # dentro il taxi in autostrada: l'abitacolo sempre sotto
    (f(A, 'abitacolo.mp3'), guanti - 0.25, 2.0, primi - guanti + 0.15, -21, 0.4, 0.5, ''),
    # i guanti: due schiocchi di lattice
    (f(A2, 'guanti_lattice.mp3'), guanto1 - 0.55, 0.55, 1.0, -8, 0.05, 0.2, ''),
    (f(A2, 'guanto_schiocco.mp3'), guanto2 - 0.18, 0.0, 0.6, -6, 0.005, 0.2, ''),
    (f(SFX, 'stoffa.mp3'), guanto1 - 0.4, 0.0, 0.5, -20, 0.05, 0.2, ''),
    # il tesserino girato; il sorriso; il loop sotto il sedile (la salita bassa)
    (f(G7, 'carta_gira.mp3'), gira + 0.05, 0.0, 0.6, -12, 0.01, 0.2, ''),
    (f(SFX, 'riser.mp3'), sorride - 0.1, 0.0, peggiore - sorride + 0.1, -24, 0.3, 0.2, ''),
    (f(SFX, 'rise_long.mp3'), peggiore - 0.2, 0.0, biondo - peggiore + 0.1, -21, 0.4, 0.2, 'lowpass=f=1800'),
    # il like
    (f(A, 'pop.mp3'), like - 0.17, 0.0, 0.5, -9, 0.002, 0.1, ''), (f(A, 'pop.mp3'), like + 0.28, 0.0, 0.5, -15, 0.002, 0.1, ''),
    (f(A, 'pop.mp3'), iscr - 0.17, 0.0, 0.5, -9, 0.002, 0.1, ''), (f(A, 'pop.mp3'), iscr + 0.28, 0.0, 0.5, -15, 0.002, 0.1, ''),
    # nessuno ride: il fruscio della telecamera
    (f(G7, 'tv_statica.mp3'), nessuno - 0.15, 0.5, cade - nessuno, -36, 0.05, 0.1, ''),
    # il telefono che cade; le fascette (il colpo, il cuore)
    (f(SFX, 'phone_table.mp3'), cade + 0.3, 0.0, 0.8, -11, 0.005, 0.3, ''),
    (f(SFX, 'colpo.mp3'), w('fascette', 16) - 0.05, 0.0, 0.65, -12, 0.005, 0.2, 'lowpass=f=2500'),
    (f(SFX, 'heart60.mp3'), w('fascette', 16), 0.0, mano - w('fascette', 16), -19, 0.4, 0.5, ''),
    # il 112: tre toni del tastierino
    *[(f(A2, 'dtmf.mp3'), chiama + 0.3 + 0.45 * i, [0.0, 0.0, 0.2][i], 0.11, -22, 0.005, 0.03, '') for i in range(3)],
    # la mano che ti prende il polso e il telefono; i telefoni degli amici
    (f(SFX, 'stoffa.mp3'), mano - 0.08, 0.0, 0.5, -12, 0.01, 0.2, ''), (f(SFX, 'colpo.mp3'), mano - 0.02, 0.0, 0.6, -13, 0.005, 0.2, ''),
    (f(SFX, 'stoffa.mp3'), amici + 0.6, 0.0, 0.5, -16, 0.01, 0.2, ''),
    # il polso: il cuore che batte forte (soprattutto nella pausa dopo «battiti»)
    (f(SFX, 'heart60.mp3'), polso - 0.2, 0.0, cenno - polso + 0.2, -13, 0.3, 0.4, ''),
    # la radio: lo squelch, la radio che gracchia sotto la frase, lo squelch alla fine
    (f(A2, 'radio_squelch.mp3'), radio - 0.12, 0.0, 0.3, -12, 0.003, 0.1, ''),
    (f(A2, 'radio_statica.mp3'), radio - 0.05, 1.0, RF(23) - radio + 0.4, -25, 0.05, 0.2, 'highpass=f=500,lowpass=f=3200'),
    (f(A2, 'radio_squelch.mp3'), RF(23) + 0.25, 0.0, 0.3, -13, 0.003, 0.1, ''),
    # il loop «non siete i primi»: il taxi solo nel buio (il vento), il colpo basso
    (f(G7, 'auto_notte.mp3'), primi - 0.25, 12.0, esce - primi + 0.1, -22, 0.4, 0.3, ''),
    (f(L7, 'whoosh_profondo.mp3'), RF(24) - 0.3, 0.2, 1.1, -14, 0.03, 0.4, ''),
    # l'uscita alle 5 e 47: la freccia, il motore che rallenta
    (f(A2, 'freccia.mp3'), esce - 0.1, 0.0, 3.3, -15, 0.05, 0.3, ''),
    (f(G7, 'auto_notte.mp3'), esce - 0.2, 20.0, sterrata - esce + 0.1, -24, 0.2, 0.3, ''),
    # lo sterrato: la ghiaia, i grilli; la frenata sulla ghiaia davanti al capannone
    (f(A2, 'ghiaia.mp3'), sterrata - 0.25, 0.5, fermo - sterrata + 0.25, -17, 0.3, 0.4, ''),
    (f(L7, 'grilli_notte.mp3'), sterrata - 0.2, 8.0, DUR - sterrata, -31, 0.6, 1.5, ''),
    (f(A2, 'frenata_ghiaia.mp3'), fermo - 0.45, 0.0, 1.1, -11, 0.01, 0.3, ''),
    (f(A, 'motore_fermo.mp3'), fermo + 0.4, 12.0, serranda - fermo, -27, 0.5, 0.5, ''),
    (f(G7, 'neon.mp3'), capannone - 0.2, 0.0, serranda - capannone, -30, 0.4, 0.3, ''),
    # la serranda che si alza fino al colpo in cima; dentro: il ronzio della lampada bianca, il cuore
    (f(A2, 'serranda.mp3'), serranda - 0.15, 6.4, 2.2, -8, 0.05, 0.3, ''),
    (f(G7, 'neon.mp3'), serranda + 1.2, 2.0, cosaFai - serranda, -24, 0.6, 0.5, ''),
    (f(SFX, 'heart60.mp3'), valigie, 0.0, cartaA - valigie + 1.0, -17, 0.8, 0.8, ''),
    (f(SFX, 'riser.mp3'), camice - 0.2, 0.0, primo - camice + 0.1, -21, 0.4, 0.1, ''),
    # «Lui per primo.»: il colpo
    (f(L7, 'whoosh_profondo.mp3'), primo - 0.35, 0.2, 1.1, -12, 0.03, 0.4, ''),
    (f(SFX, 'colpo.mp3'), primo - 0.02, 0.0, 0.65, -7, 0.005, 0.2, ''),
    # cosa fai: la salita; le carte
    (f(SFX, 'riser.mp3'), cosaFai - 0.3, 0.0, cartaA - cosaFai + 0.1, -20, 0.3, 0.1, ''),
    *[(f(L7, 'whoosh_aria.mp3'), cartaA - 0.3 + 0.25 * i, 0.0, 0.5, -14, 0.02, 0.1, '') for i in range(3)],
]
mancanti = [p[0] for p in pz if not os.path.exists(p[0])]
if mancanti: print('mancano:', mancanti)
pz = [p for p in pz if os.path.exists(p[0]) and os.path.getsize(p[0]) > 1000 and p[3] > 0.04]
SOTTO = -1                                                        # tutti i suoni rispetto alla voce (dopo la normalizzazione finale)
args = ['ffmpeg', '-v', 'error', '-y', '-i', VID, '-i', VOCE]
for p in pz: args += ['-i', p[0]]
SOLO_VS = os.environ.get('SOLO_VS') == '1'                       # SOLO_VS=1: solo voce e suoni, senza musica né normalizzazione (per corto.py)
if not SOLO_VS: args += ['-i', MUS]
fc = ['[1:a]aresample=48000,aformat=channel_layouts=stereo[voce]']
for i, (fi, t0, ss, dur, db, a, b, filtro) in enumerate(pz):
    fc.append(f'[{i + 2}:a]atrim={ss}:{ss + dur},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,{filtro + "," if filtro else ""}volume={db + SOTTO}dB,'
              f'afade=t=in:d={a},afade=t=out:st={max(0, dur - b)}:d={b},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[a{i}]')
im = len(pz) + 2                                                   # la musica dell'utente: si deve sentire bene, ma la voce resta davanti
if SOLO_VS:
    fc.append('[voce]' + ''.join(f'[a{i}]' for i in range(len(pz))) + f'amix=inputs={len(pz) + 1}:normalize=0,atrim=0:{DUR}[out]')
    args += ['-filter_complex', ';'.join(fc), '-map', '[out]', '-c:a', 'pcm_s24le', OUT]
else:
    fc.append(f'[{im}:a]atrim=0:{DUR},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=-12.5dB,afade=t=in:d=1.0,afade=t=out:st={DUR - 2.5}:d=2.5[mus]')
    fc.append('[voce]' + ''.join(f'[a{i}]' for i in range(len(pz))) + f'[mus]amix=inputs={len(pz) + 2}:normalize=0,atrim=0:{DUR},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]')
    args += ['-filter_complex', ';'.join(fc), '-map', '0:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT]
subprocess.run(args, check=True)
print('ok', OUT, len(pz), 'suoni')
