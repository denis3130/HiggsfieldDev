# mix_ep1.py <video.mp4> <uscita.mp4> <voce.wav> <musica>
# L'audio dell'episodio 1 del taxi: la voce montata da voce.py (Luc e le battute dei personaggi, entra già a 0,4 s), sotto i suoni veri
# CC0 (audio/licenze.json, ../gioco7-prova/audio/sfx, ../gioco7-ep1/audio_ep1, ../../sfx) e la musica scelta dall'utente («la musica che ti
# ho mandato io si deve sentire bene»: circa 7 dB sotto la voce, non 20 come nel gioco dei sette). Uscita a -14 LUFS.
# I tempi dei suoni vengono da assets/parole.json, come le inquadrature di film.js.
import sys, subprocess, os, json, unicodedata, re
VID, OUT, VOCE, MUS = sys.argv[1:5]
B = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(B, 'audio'); L7 = os.path.join(B, '..', 'gioco7-prova', 'audio', 'sfx')
G7 = os.path.join(B, '..', 'gioco7-ep1', 'audio_ep1'); SFX = os.path.join(B, '..', '..', 'sfx')
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
P = json.load(open(os.path.join(B, 'assets', 'parole.json')))
def norm(s): return re.sub(r"[^a-z0-9']", '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def w(p, r=None):
    for x in P:
        if norm(x[2]) == norm(p) and (r is None or x[3] in righe(r)): return x[0]
    raise KeyError(p)
MAPPA = json.load(open(os.path.join(B, 'assets', 'mappa_righe.json')))
def righe(n):
    if 2 <= n <= 6: raise KeyError(f'riga tolta {n}')
    return MAPPA.get(str(n), [n])
R = lambda n: next(x[0] for x in P if x[3] in righe(n))
RF = lambda n: [x for x in P if x[3] in righe(n)][-1][1]
f = lambda d, n: os.path.join(d, n)
# gli stessi tempi di film.js
f0 = RF(1) + 0.12; FM = [f0, f0 + 1.9, f0 + 3.5, f0 + 5.1, f0 + 6.8, R(7) - 0.25]       # le inquadrature larghe della fiera (film.js)
crash, pugno, sparo, lancio, atterra = FM[1] + 0.75, FM[3] + 0.4, FM[3] + 1.35, FM[4] + 0.3, FM[4] + 1.0
like, iscr = w('like', 7) - 0.05, w('iscriviti', 7) - 0.05
quattro, vi10, gratis = w('4', 9), w('vi', 10), w('gratis', 20)
colpi = [RF(26) + 0.18, RF(26) + 0.43, RF(26) + 0.68]
cinquanta, dietro, accanto = w('cinquanta', 28), w('dietro', 33), w('accanto', 33)
navScrivi, navRotta, navTempo = w('scrive', 38) + 0.25, w("un'ora", 38) - 0.15, w('quaranta', 38) - 0.25
passa, fregatura, cartaA = R(39) + 1.45, w('fregatura', 42), R(44)
# (file, inizio nel film, da dove nel file, quanto, volume dB, dissolvenza in, dissolvenza out, filtro)
pz = [
    # la casa vacanze di sera: la via, i grilli; il taxi del vecchio che arriva e riparte
    (f(A, 'strada_notte.mp3'), 0.0, 0.0, FM[0] + 0.02, -30, 0.8, 0.5, ''),
    (f(L7, 'grilli_notte.mp3'), 0.0, 0.0, FM[0] + 0.02, -33, 0.8, 0.5, ''),
    (f(A, 'motore_fermo.mp3'), w('un', 1) - 0.3, 9.0, FM[0] - w('un', 1) + 0.32, -26, 0.4, 0.5, ''),
    (f(L7, 'whoosh_profondo.mp3'), w('vi', 1) - 0.2, 0.0, 1.4, -18, 0.05, 0.6, ''),
    # la fiera senza parole: la folla e le giostre un po' più forti (si sentono loro che si divertono), la musica della giostra
    (f(A, 'fiera_notte.mp3'), FM[0] - 0.03, 2.0, quattro - FM[0] + 1.2, -17, 0.08, 1.6, ''),
    (f(A, 'giostra.mp3'), FM[0] - 0.03, 3.0, R(8) - FM[0], -28, 0.1, 1.0, ''),
    (f(L7, 'whoosh_profondo.mp3'), FM[0] - 0.2, 0.0, 1.3, -16, 0.05, 0.5, ''),
    (f(A, 'autoscontri.mp3'), FM[1] - 0.02, 0.0, FM[2] - FM[1] + 0.1, -12, 0.05, 0.3, ''),
    (f(A, 'esulta.mp3'), FM[2] + 0.2, 1.8, 1.2, -18, 0.1, 0.5, ''),
    (f(SFX, 'colpo.mp3'), crash - 0.01, 0.0, 0.6, -10, 0.005, 0.2, ''),
    (f(A, 'pugno2.mp3'), pugno - 0.02, 0.0, 0.3, -5, 0.002, 0.08, ''),
    (f(SFX, 'ascensore_ding.mp3'), pugno + 0.72, 0.0, 1.2, -13, 0.005, 0.5, ''),
    (f(A, 'esulta.mp3'), pugno + 0.2, 0.0, 1.2, -15, 0.02, 0.5, ''),
    (f(A, 'fucile.mp3'), sparo - 0.01, 0.0, 0.8, -7, 0.002, 0.3, ''),
    (f(A, 'bottiglia.mp3'), sparo + 0.05, 0.46, 1.6, -7, 0.003, 0.6, ''),
    (f(L7, 'whoosh_aria.mp3'), lancio - 0.05, 0.0, 0.5, -18, 0.02, 0.15, ''),
    (f(A, 'cerchietto2.mp3'), atterra - 0.1, 0.0, 0.6, -6, 0.003, 0.2, ''),
    (f(A, 'esulta.mp3'), atterra + 0.25, 0.0, 1.8, -13, 0.02, 0.6, ''),
    (f(A, 'pop.mp3'), like - 0.17, 0.0, 0.5, -9, 0.002, 0.1, ''), (f(A, 'pop.mp3'), like + 0.28, 0.0, 0.5, -15, 0.002, 0.1, ''),
    (f(A, 'pop.mp3'), iscr - 0.17, 0.0, 0.5, -9, 0.002, 0.1, ''), (f(A, 'pop.mp3'), iscr + 0.28, 0.0, 0.5, -15, 0.002, 0.1, ''),
    # il tempo vola: la salita, il colpo sulle 4, le luci che si spengono; poi la fiera che chiude (lontana) e i grilli
    (f(SFX, 'rise_long.mp3'), R(8) - 0.15, 0.0, quattro - R(8) + 0.1, -21, 0.6, 0.1, ''),
    (f(L7, 'whoosh_profondo.mp3'), quattro - 0.35, 0.2, 1.1, -12, 0.03, 0.4, ''),
    (f(SFX, 'colpo.mp3'), quattro - 0.02, 0.0, 0.65, -9, 0.005, 0.2, ''),
    (f(SFX, 'interruttore.mp3'), quattro + 0.55, 0.0, 0.4, -14, 0.005, 0.1, ''), (f(SFX, 'interruttore.mp3'), quattro + 0.85, 0.0, 0.4, -16, 0.005, 0.1, ''),
    (f(A, 'fiera_notte.mp3'), quattro + 1.0, 40.0, vi10 - quattro - 1.1, -30, 0.6, 0.4, 'lowpass=f=1400'),
    (f(L7, 'grilli_notte.mp3'), quattro + 0.8, 3.0, vi10 - quattro - 0.9, -31, 0.6, 0.4, ''),
    # il vecchio tassista che dorme: il respiro, l'orologio
    (f(SFX, 'respiro.mp3'), vi10 - 0.1, 0.0, R(11) - vi10, -20, 0.2, 0.3, ''),
    (f(SFX, 'pendolo_tic.mp3'), vi10 - 0.1, 0.0, R(11) - vi10, -27, 0.2, 0.3, ''),
    # il posteggio alle 4: la via di notte, la fiera lontana e ovattata, i grilli, il taxi acceso
    (f(A, 'strada_notte.mp3'), R(11) - 0.15, 8.0, R(37) - R(11), -26, 0.5, 0.6, ''),
    (f(A, 'fiera_notte.mp3'), R(11) - 0.15, 10.0, 55.0, -35, 0.5, 1.0, 'lowpass=f=900'),
    (f(L7, 'grilli_notte.mp3'), R(11) - 0.15, 6.0, R(37) - R(11), -33, 0.5, 0.6, ''),
    (f(A, 'motore_fermo.mp3'), R(12) - 0.15, 12.0, 20.0, -33, 1.0, 1.0, ''),
    (f(L7, 'whoosh_aria.mp3'), w('subito', 12) - 0.2, 0.0, 0.5, -15, 0.02, 0.1, ''),
    (f(SFX, 'riser.mp3'), R(16) - 0.4, 0.0, R(17) - R(16) + 0.2, -21, 0.4, 0.3, ''),
    (f(A, 'pop.mp3'), gratis - 0.2, 0.0, 0.5, -13, 0.002, 0.1, ''),
    (f(A, 'esulta.mp3'), gratis + 0.05, 1.8, 1.2, -17, 0.02, 0.4, ''),
    (f(A, 'portiera.mp3'), R(21) + 0.1, 0.45, 1.3, -11, 0.01, 0.3, ''),
    (f(A, 'portiera_chiude.mp3'), R(24) - 0.35, 0.15, 0.8, -10, 0.005, 0.3, ''), (f(A, 'portiera_chiude.mp3'), R(24) - 0.05, 0.15, 0.8, -13, 0.005, 0.3, ''),
    (f(SFX, 'riser.mp3'), R(25) - 0.15, 0.0, R(26) - R(25), -25, 0.5, 0.3, ''),
    # qualcuno bussa: tre colpi sul vetro; l'uomo enorme: il colpo e il cuore
    *[(f(A, 'finestrino.mp3'), c - 0.01, 0.26, 0.16, -3, 0.002, 0.06, '') for c in colpi],
    (f(SFX, 'colpo.mp3'), R(27) - 0.12, 0.0, 0.65, -8, 0.005, 0.2, ''),
    (f(SFX, 'heart60.mp3'), R(27), 0.0, R(29) - R(27), -15, 0.4, 0.8, ''),
    (f(A, 'banconota.mp3'), cinquanta + 0.05, 1.38, 0.9, -11, 0.02, 0.3, ''),
    # sale dietro: la portiera, il taxi che si abbassa (il sedile che scricchiola, il tonfo), la portiera che si chiude
    (f(A, 'portiera.mp3'), R(33) - 0.25, 0.45, 1.3, -11, 0.01, 0.3, ''),
    (f(SFX, 'tonfo.mp3'), dietro + 0.02, 0.0, 1.0, -9, 0.005, 0.4, ''),
    (f(A, 'sedile.mp3'), dietro + 0.05, 1.0, 1.6, -9, 0.02, 0.5, ''),
    (f(A, 'portiera_chiude.mp3'), accanto - 0.05, 0.15, 0.8, -9, 0.005, 0.3, ''),
    # la telecamera notturna (il fruscio), il cuore che batte fino a quando partono
    (f(G7, 'tv_statica.mp3'), R(34) - 0.12, 0.5, R(35) - R(34), -36, 0.05, 0.1, ''),
    (f(SFX, 'heart60.mp3'), R(34) - 0.12, 0.0, R(37) - R(34), -15, 0.4, 0.6, ''),
    (f(SFX, 'riser.mp3'), R(36) - 0.12, 0.0, R(37) - R(36), -21, 0.3, 0.2, ''),
    # partite: la messa in moto, il motore; dentro, la strada
    (f(A, 'avvio.mp3'), R(37) - 0.4, 6.1, 2.2, -10, 0.02, 0.6, ''),
    (f(A, 'motore_fermo.mp3'), R(37) + 0.3, 27.0, 1.8, -15, 0.2, 0.6, ''),
    (f(A, 'abitacolo.mp3'), R(38) - 0.15, 2.0, DUR - R(38) + 0.1, -21, 0.6, 2.0, ''),
    # il navigatore: i tasti, il suono quando arriva il percorso
    *[(f(A, 'tasto.mp3'), (k + 0.25) / 4.5 - 0.02, 0.0, 0.12, -20, 0.002, 0.04, '') for k in range(int(navScrivi * 4.5), int((navRotta - 0.05) * 4.5)) if navScrivi < (k + 0.25) / 4.5 < navRotta - 0.05],
    (f(SFX, 'notifica.mp3'), navRotta, 0.0, 1.2, -13, 0.005, 0.4, ''),
    (f(A, 'pop.mp3'), navTempo - 0.15, 0.0, 0.5, -15, 0.002, 0.1, ''),
    # davanti a casa: il taxi che passa (da fuori)
    (f(L7, 'whoosh_profondo.mp3'), passa - 0.5, 0.0, 1.4, -10, 0.05, 0.5, ''),
    (f(A, 'motore_fermo.mp3'), passa - 0.75, 27.0, 1.3, -11, 0.2, 0.5, ''),
    # è una fregatura: il colpo, il cuore; cosa fai: la salita; le carte
    (f(L7, 'whoosh_profondo.mp3'), fregatura - 0.3, 0.2, 1.1, -13, 0.03, 0.4, ''),
    (f(SFX, 'colpo.mp3'), fregatura - 0.02, 0.0, 0.65, -8, 0.005, 0.2, ''),
    (f(SFX, 'heart60.mp3'), fregatura, 0.0, cartaA - fregatura + 0.5, -14, 0.3, 0.8, ''),
    (f(SFX, 'riser.mp3'), R(43) - 0.3, 0.0, cartaA - R(43) + 0.1, -20, 0.3, 0.1, ''),
    *[(f(L7, 'whoosh_aria.mp3'), cartaA - 0.3 + 0.25 * i, 0.0, 0.5, -14, 0.02, 0.1, '') for i in range(3)],
]
pz = [p for p in pz if os.path.exists(p[0]) and os.path.getsize(p[0]) > 1000 and p[3] > 0.04]
mancanti = [p[0] for p in pz if not os.path.exists(p[0])]
SOTTO = -1                                                        # tutti i suoni rispetto alla voce (dopo la normalizzazione finale)
args = ['ffmpeg', '-v', 'error', '-y', '-i', VID, '-i', VOCE]
for p in pz: args += ['-i', p[0]]
args += ['-i', MUS]
fc = ['[1:a]aresample=48000,aformat=channel_layouts=stereo[voce]']
for i, (fi, t0, ss, dur, db, a, b, filtro) in enumerate(pz):
    fc.append(f'[{i + 2}:a]atrim={ss}:{ss + dur},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,{filtro + "," if filtro else ""}volume={db + SOTTO}dB,'
              f'afade=t=in:d={a},afade=t=out:st={max(0, dur - b)}:d={b},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[a{i}]')
im = len(pz) + 2                                                   # la musica dell'utente: si deve sentire bene, ma la voce resta davanti
fc.append(f'[{im}:a]atrim=0:{DUR},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=-12.5dB,afade=t=in:d=1.0,afade=t=out:st={DUR - 2.5}:d=2.5[mus]')
fc.append('[voce]' + ''.join(f'[a{i}]' for i in range(len(pz))) + f'[mus]amix=inputs={len(pz) + 2}:normalize=0,atrim=0:{DUR},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]')
args += ['-filter_complex', ';'.join(fc), '-map', '0:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT]
subprocess.run(args, check=True)
print('ok', OUT, len(pz), 'suoni')
