# Mix dell'episodio 3 de «Il testimone» («Senza sirene», approvato il 28/11): la voce + suoni veri CC0 agganciati alle stesse parole delle
# inquadrature (assets/parole.json, gli stessi conti di film.js e di tempi.py).
# Uso: python3 mix.py [video_muto.mp4 uscita.mp4]     → audio/mix.wav (48 kHz, -14 LUFS) e, se indicato, il video con l'audio.
# I suoni stanno in scripts/bivio/sfx (licenze in licenze_suoni.json); LIB=<cartella> per prenderli altrove. Quelli nuovi dell'episodio 2: campanello, chiavi,
# serratura, chiavi_porta, catenella, passi_piastrelle, ringhiera, finestra, vento; per «Interno 11»: vetro, vetro_schegge, scricchiolio, maniglia,
# maniglia_finestra, corsa_scale, corsa_strada; per «Senza sirene»: accendino, accendino_apre, auto_arriva, auto_passa, sportello, neon, tastiera,
# ponte_pioggia, fiume (tutti CC0, scelti dal titolo e dalla forma d'onda: i volumi si misurano contro la voce).
# La musica di sottofondo la sceglie l'utente: musica.json = {"file": brano in scripts/bivio/musica (licenze in licenze_musica.json),
#   "da": secondo da cui parte, "coda": secondi finali da scartare, "incrocio": dissolvenza quando il brano ricomincia, "filtri": filtri di ffmpeg sul brano,
#   "lufs": livello prima del volume finale, misurato senza i bassi sotto 200 Hz, cioè come si sente da un telefono (lì la voce è a -22,9 e la pioggia intorno a -31,5)}.
#   Può essere anche una lista di brani da sovrapporre. Un brano che manca (quelli dell'utente stanno solo sulla macchina, in musica/utente) si salta con un avviso.
#   Per provarne un'altra senza toccare musica.json: MUSICA=<file> oppure MUSICA='{"file": ..., "lufs": ...}' (o una lista); MUSICA=no la toglie.
# MIX=<file.wav> scrive il mix altrove (per le prove); SENZA_VOCE=1 lascia fuori la voce, GREZZO=1 non normalizza (per misurare i livelli dei suoni contro la voce).
# ELENCO=1 stampa ogni suono (inizio, fine, volume) senza fare il mix: per sapere cosa suona in un punto (es. `ELENCO=1 python3 mix.py | awk '$1 < 74 && $2 > 73'`).
import json, math, os, re, subprocess, sys, unicodedata
D = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB') or os.path.normpath(os.path.join(D, '../../sfx'))
if not os.path.isdir(LIB): LIB = '/home/user/HiggsfieldDev/scripts/bivio/sfx'
MLIB = os.environ.get('MLIB') or os.path.normpath(os.path.join(D, '../../musica'))
if not os.path.isdir(MLIB): MLIB = '/home/user/HiggsfieldDev/scripts/bivio/musica'
MUS = json.load(open(f'{D}/musica.json')) if os.path.exists(f'{D}/musica.json') else {}
if os.environ.get('MUSICA'):
    e = os.environ['MUSICA']; MUS = [] if e == 'no' else json.loads(e) if e.lstrip()[:1] in '{[' else {'file': e}
MUS = [m for m in (MUS if isinstance(MUS, list) else [MUS]) if m.get('file')]
MIX = os.environ.get('MIX') or f'{D}/audio/mix.wav'
# film.json: "inizio_fotogramma" dice da dove parte il video nel tempo della voce (l'aggancio iniziale è stato tagliato: vedi film.js),
# "duration" quanto dura il video. Qui T0 è quell'inizio in secondi, FINE la durata del video, END la fine nel tempo della voce:
# i suoni restano agganciati alle parole (tempo della voce) e `suono` li sposta; la musica invece parte con il video.
CFG = json.load(open(f'{D}/film.json')); T0 = CFG.get('inizio_fotogramma', 0) / 30; FINE = CFG['duration']; END = FINE + T0
RIGHE = json.load(open(f'{D}/assets/parole.json'))
norm = lambda s: re.sub(r"[^a-z']", '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn'))
r = lambda n: RIGHE[n - 1][0][0]
rf = lambda n: RIGHE[n - 1][-1][1]
def w(n, parola, fine=0, quale=0):
    h = [x for x in RIGHE[n - 1] if norm(x[2]) == norm(parola)]
    return h[min(quale, len(h) - 1)][fine] if h else r(n)

# ---- gli stessi momenti del film (film.js, sequenza(); elenco con tempi.py)
tC1 = r(2) - 0.35; tC2 = w(2, 'dice') - 0.12; tC3 = r(3) - 0.1; tC4 = w(3, 'adesso') - 0.1; tC5 = r(4) - 0.25
tG1 = rf(4) + 0.3; tG2 = tG1 + 3.4; tD1 = r(5) - 0.05; tD2 = w(5, 'è') - 0.3; tE1 = rf(5) + 0.45; tE2 = tE1 + 2.35
tF1 = r(6) - 0.1; tF2 = w(6, 'il', 0, 1) - 0.1; tGt = r(7) - 0.25; tH = r(8) - 0.3; tI = r(9) - 0.25; tJ1 = r(10) - 0.3; tJ2 = w(10, 'chiama') - 0.15
tK1 = r(11) - 0.2; tK2 = w(11, 'il') - 0.12; tL1 = r(12) - 0.2; tM1 = r(13) - 0.2; tM2 = w(13, 'con') - 0.25; tN = r(14) - 0.6; tO = rf(14) + 0.25; tCarte = r(15) - 0.2

ING, FIL = [], []          # ingressi di ffmpeg e catene di filtri
def lunghezza(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout or 0)
def suono(file, t, vol=1.0, ss=None, dur=None, filtri='', ciclo=False, dentro=0.0, fuori=0.0, lib=True):
    """mette un suono al tempo t (secondi della voce); quello che finisce prima dell'inizio del video (T0) si salta"""
    percorso = os.path.join(LIB, file) if lib else file
    if os.environ.get('ELENCO'): print(f"{t:7.2f} {t + (dur if dur is not None else lunghezza(percorso) - (ss or 0)):7.2f} {vol:6.2f} {os.path.basename(file)}")
    if t < T0 and not ciclo and t + (dur if dur is not None else lunghezza(percorso) - (ss or 0)) <= T0 + 0.02: return
    arg = []
    if ciclo: arg += ['-stream_loop', '-1']
    if ss is not None: arg += ['-ss', f'{ss:.3f}']
    if dur is not None: arg += ['-t', f'{dur:.3f}']
    ING.append(arg + ['-i', percorso])
    i = len(ING) - 1; c = ['aresample=48000', 'aformat=channel_layouts=stereo']
    if filtri: c.append(filtri)
    if dentro: c.append(f'afade=t=in:st=0:d={dentro}')
    if fuori and dur: c.append(f'afade=t=out:st={max(0, dur - fuori):.3f}:d={fuori}')
    c.append(f'volume={vol}')
    if t < T0:          # comincia prima dell'inizio del video: se ne tiene solo la parte che resta, con un attacco morbido
        c.append(f'atrim=start={T0 - t:.4f},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.08')
    else: c.append(f'adelay={int((t - T0) * 1000)}:all=1')
    FIL.append(f'[{i}:a]' + ','.join(c) + f'[s{i}]')

COLPO = 'aecho=0.8:0.6:120|260:0.3|0.18'
vo = f'{D}/audio/vo.wav'
if os.path.exists(vo) and not os.environ.get('SENZA_VOCE'):
    # la voce entra sempre allo stesso livello (-19,4 LUFS, quello su cui sono tarati i suoni), qualunque motore l'abbia fatta
    mv = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', vo, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lv = float(json.loads(mv[mv.rindex('{'):mv.rindex('}') + 1])['input_i'])
    suono(vo, 0, round(10 ** ((-19.4 - lv) / 20), 3), lib=False)
# --- la musica di sottofondo: un brano vero per tutto l'episodio, sempre allo stesso livello sotto la voce
TELEFONO = 'highpass=f=200,highpass=f=200'                     # l'altoparlante di un telefono non rende i bassi: i livelli della musica si misurano così
def volume_di(file, filtri='anull'):
    m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', file, '-af', f'{filtri},loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(json.loads(m[m.rindex('{'):m.rindex('}') + 1])['input_i'])
def musica(m, i=0):
    """prepara il brano: parte da m['da'], copre tutto l'episodio (se è più corto ricomincia con una dissolvenza incrociata; se gli manca
    poco, o con "ripeti": false, finisce nel silenzio), passa dai filtri e torna con il volume che lo porta al livello m['lufs']"""
    src = m['file'] if os.path.isabs(m['file']) else os.path.join(MLIB, m['file']); da = float(m.get('da', 0)); serve = FINE + 0.5
    if not os.path.exists(src): print('ATTENZIONE: manca la musica', src, '(saltata)'); return None
    lungo = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout) - da - float(m.get('coda', 0))
    X = float(m.get('incrocio', 4.0)); n = 1 if (lungo >= FINE - 2 or m.get('ripeti') is False) else math.ceil((serve - X) / (lungo - X))
    ing = sum([['-ss', f'{da:.3f}', '-t', f'{lungo:.3f}', '-i', src] for _ in range(n)], [])
    g = ';'.join(f'[{k}:a]aresample=48000,aformat=channel_layouts=stereo[c{k}]' for k in range(n)); u = '[c0]'
    for k in range(1, n): g += f';{u}[c{k}]acrossfade=d={X}:c1=qsin:c2=qsin[x{k}]'; u = f'[x{k}]'
    g += f";{u}apad,atrim=0:{serve:.3f},{m.get('filtri', 'highpass=f=70')}[m]"; out = f'{D}/audio/_musica{i}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ing + ['-filter_complex', g, '-map', '[m]', '-c:a', 'pcm_s24le', out], check=True)
    return out, round(10 ** ((float(m.get('lufs', -34)) - volume_di(out, TELEFONO)) / 20), 4), n
LETTI = []
def inviluppo(punti, da):
    """volume a tratti lineari [(t, v), ...] nel tempo della voce, per un suono che parte al secondo `da` (dentro il filtro t è il tempo del suono)"""
    T = f'(t+{da:.3f})'; e = f'{punti[-1][1]}'
    for (t0, v0), (t1, v1) in reversed(list(zip(punti, punti[1:]))):
        e = f'if(lt({T},{t1:.3f}),{v0}+({v1}-{v0})*({T}-{t0:.3f})/{max(0.001, t1 - t0):.3f},{e})'
    return f"volume='if(lt({T},{punti[0][0]:.3f}),{punti[0][1]},{e})':eval=frame"
# i silenzi alla maniera dei Coen (sezione 5 di FORMATO_STORIA): la gazzella sotto la pioggia, le scale e il pendolo, l'accendino. Lì la musica scende quasi a zero.
SILENZI = [(tG1 - 0.1, tD1 - 0.2), (tE1 - 0.1, tF1 - 0.3), (tO - 0.1, tCarte - 0.25)]
def duck(da=0.0, giu=0.2, rampa=0.5):
    p = [(0, 1.0)]
    for a, b in SILENZI: p += [(a - rampa, 1.0), (a, giu), (b, giu), (b + rampa, 1.0)]
    return inviluppo(p, da)
for i, m in enumerate(MUS):
    r_ = musica(m, i)
    if r_: suono(r_[0], T0, r_[1], dur=FINE, dentro=float(m.get('entra', 1.0)), fuori=1.5, lib=False, filtri=duck(T0)); LETTI.append((m, r_[1], r_[2], r_[0]))

# --- gli ambienti: in caserma i neon e la pioggia sui vetri; fuori la pioggia vera, forte; sulle scale niente; dalla signora Ada il pendolo e la pioggia
#     dietro la finestra; sotto il ponte la pioggia che scroscia ai lati, le gocce e il fiume.
DENTRO_ADA = [(0, 0.0), (tE2 - 0.05, 0.0), (tE2 + 0.05, 1.0)]
VETRI = 'lowpass=f=2200'
suono('neon.mp3', 0, 0.55, dur=tG1 + 0.1, ciclo=True, dentro=0.3, fuori=0.3)
suono('pioggia_finestra.mp3', 0, 0.42, dur=tG1 + 0.1, ciclo=True, filtri=VETRI, dentro=0.4, fuori=0.2)
# fuori: la gazzella, il parcheggio (dal primo fotogramma della strada fino alla mano sull'asfalto)
suono('pioggia_notte.mp3', tG1 - 0.1, 1.0, ss=58, dur=tE1 - tG1 + 0.25, filtri='lowpass=f=6500,' + inviluppo([(tG1, 1.2), (tG2 - 0.05, 1.2), (tG2 + 0.05, 1.9), (tD1 - 0.05, 1.9), (tD1 + 0.05, 1.3), (tD2 - 0.05, 1.3), (tD2 + 0.05, 1.7)], tG1 - 0.1), dentro=0.12, fuori=0.15)
# la gazzella che sale per la strada, entra nel parcheggio e si ferma; poi gli sportelli; i passi sul bagnato
suono('auto_arriva.mp3', tG1 - 0.1, 3.4, ss=9.0, dur=tD1 - tG1 + 0.6, filtri='highpass=f=40,' + inviluppo([(tG1, 1.0), (tG2 - 0.05, 1.0), (tG2 + 0.05, 1.6), (tD1 - 0.6, 1.5), (tD1, 0.6)], tG1 - 0.1), dentro=0.15, fuori=0.5)
suono('auto_passa.mp3', tG1 + 0.4, 0.35, ss=0.8, dur=3.2, filtri='lowpass=f=5000', dentro=0.4, fuori=0.8)
suono('auto_passa.mp3', tG1 + 0.6, 0.08, ss=1.5, dur=2.2, filtri='lowpass=f=900,aecho=0.8:0.6:150:0.3', dentro=0.6, fuori=0.8)      # (in fondo, lontana: quella che gira l'angolo)
for t, v in ((tD1 - 0.2, 0.55), (tD1 + 0.15, 0.4)): suono('sportello.mp3', t - 0.55, v, filtri='lowpass=f=5000')
suono('passi_bagnati.mp3', tD1 + 0.2, 0.3, ss=0.0, dur=1.6, fuori=0.3)
suono('passi_bagnati.mp3', tD1 + 0.45, 0.22, ss=3.0, dur=1.3, fuori=0.3)
suono('stoffa.mp3', tD1 + 1.6, 0.25)
# --- in caserma: la tastiera prima della scheda; la sedia quando si alza; i suoi passi verso la porta
suono('tastiera.mp3', tC3 - 1.1, 0.16, ss=0.2, dur=1.25, filtri='lowpass=f=6000', fuori=0.15)
suono('legno.mp3', tC5 + 0.1, 0.18, ss=3.28, dur=0.6, filtri='lowpass=f=2500', fuori=0.2)
suono('stoffa.mp3', tC5 + 0.25, 0.2)
suono('passi_piastrelle.mp3', rf(4) - 0.25, 1.4, ss=7.6, dur=1.0, filtri='lowpass=f=3000', fuori=0.3)
# --- le scale: i passi sul pianerottolo, la porta che si apre spinta; dentro, il pendolo
suono('passi_piastrelle.mp3', tE1, 2.8, ss=1.4, dur=1.35, filtri='lowpass=f=3500', fuori=0.2)
suono('porta_cigola.mp3', tE1 + 1.5, 0.6, dur=1.4, filtri='lowpass=f=4000', fuori=0.4)
suono('pendolo_tic.mp3', tE1 + 1.6, 0.6, dur=tK1 - tE1 - 1.6, ciclo=True, dentro=0.6, fuori=0.15,
      filtri=inviluppo([(tE1, 0.25), (tE2 - 0.05, 0.45), (tE2 + 0.05, 1.0), (tF2, 1.0), (tGt, 0.6), (tH, 0.5), (tJ1, 0.45), (tK1, 0.45)], tE1 + 1.6))
suono('pioggia_finestra.mp3', tE2, 0.25, dur=tK1 - tE2, ciclo=True, filtri='lowpass=f=1600', dentro=0.3, fuori=0.15)
# --- il telefono vibra: in mano, fino al dito sul verde
suono('phone_table.mp3', tJ1 + 0.15, 0.55, dur=tK1 - 0.5 - tJ1 - 0.15, filtri='lowpass=f=1400', fuori=0.08)
# --- sotto il ponte (tre volte): la pioggia ai lati, le gocce dal ponte, il fiume
for a, b in ((tK1, tL1), (tM1, tN), (tO, END)):
    suono('ponte_pioggia.mp3', a - 0.05, 0.9, ss=2.0 + a * 0.3, dur=b - a + 0.1, dentro=0.08, fuori=0.12)
    suono('fiume.mp3', a - 0.05, 0.35, ss=a * 0.2, dur=b - a + 0.1, filtri='lowpass=f=3000', dentro=0.1, fuori=0.15)
for t in (tK1 + 0.8, tK1 + 2.2, tM1 + 1.3, tM2 + 0.7, tO + 0.9, tO + 2.6): suono('gocce.mp3', t, 0.3, dur=1.0, fuori=0.3)
# di nuovo dalla signora Ada, mentre lui parla: il pendolo piano, la pioggia ai vetri
for a, b in ((tL1, tM1), (tN, tO)):
    suono('pendolo_tic.mp3', a, 0.25, dur=b - a, ciclo=True, dentro=0.08, fuori=0.1)
    suono('pioggia_finestra.mp3', a, 0.2, dur=b - a, ciclo=True, filtri='lowpass=f=1600', dentro=0.1, fuori=0.1)
# --- «la macchina brucia»: due colpi col palmo sul tetto; il palmo sul baule
tb = w(13, 'brucia')
for t in (tb - 0.05, tb + 0.28): suono('bussata.mp3', t, 0.35, ss=0.0, dur=0.18, filtri='lowpass=f=1800,aecho=0.8:0.4:40:0.2', fuori=0.05)
suono('tonfo.mp3', tM2 + 0.95, 0.12, filtri='lowpass=f=900')
# --- l'accendino: lo sportellino, la rotella, la fiamma; poi il sorriso in macchina
suono('accendino_apre.mp3', tO + 1.0, 0.8)
suono('accendino.mp3', tO + 1.35 - 0.25, 1.1, ss=1.55, dur=0.9, fuori=0.3)      # (la rotella è a 1,8 s del file: con ss = 1,55 cade 0,25 s dopo l'inizio, quando si accende la fiamma)
suono('fuoco.mp3', tO + 1.4, 0.06, dur=tCarte - tO - 1.0, filtri='lowpass=f=2500', dentro=0.3, fuori=1.0)
suono('colpo.mp3', tO + 2.3, 0.45, filtri=COLPO)
# --- il cuore: quando vedi la signora Ada, e durante la telefonata
suono('heart60.mp3', tF2 - 0.2, 1.0, dur=tGt - tF2 + 0.6, ciclo=True, dentro=0.8, fuori=0.8, filtri="atempo=1.15,volume='0.35':eval=frame")
suono('heart60.mp3', tK2, 1.0, dur=tO - tK2, ciclo=True, dentro=1.0, fuori=1.0, filtri="atempo=1.3,volume='0.3':eval=frame")
# --- le carte
suono('rise_long.mp3', r(16) - 0.5, 0.22, ss=20, dur=END - r(16) + 0.5, dentro=1.0, fuori=1.2)
suono('colpo.mp3', r(19) - 0.12, 0.5, filtri=COLPO)

if os.environ.get('ELENCO'): sys.exit(0)
n = len(ING); pre = f'{D}/audio/_premix.wav'
graf = ';'.join(FIL) + ';' + ''.join(f'[s{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest,atrim=0:{FINE},afade=t=out:st={FINE - 0.8:.2f}:d=0.8[a]'
cmd = ['ffmpeg', '-v', 'error', '-y'] + sum(ING, []) + ['-filter_complex', graf, '-map', '[a]', '-c:a', 'pcm_f32le', '-ar', '48000', pre]
subprocess.run(cmd, check=True)
if os.environ.get('GREZZO'):          # per misurare i livelli: il mix com'è, senza portarlo a -14 LUFS
    os.replace(pre, MIX); print('mix grezzo (senza normalizzare) in', MIX); sys.exit(0)
# volume a -14 LUFS in due passate (misura, poi correzione lineare: niente pompaggio)
m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', pre, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
af += ',alimiter=limit=0.68:level=disabled:attack=3:release=60'          # picchi a -3,3 dB: la codifica AAC li rialza anche di 2,5 dB (episodio 2, col tuono: +0,6 dB con 0,79)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pre, '-af', af, '-ar', '48000', '-c:a', 'pcm_s16le', MIX], check=True); os.remove(pre)
print(f"mix: {n} tracce, durata {FINE} s (dal secondo {T0:.2f} della voce), misurato {j['input_i']} LUFS / picco {j['input_tp']} dB -> -14 LUFS" + (''.join(f"; musica {os.path.basename(m['file'])} da {m.get('da', 0)} s a {m.get('lufs', -34)} LUFS da telefono (volume {v}, {g} giro/i)" for m, v, g, _ in LETTI) if LETTI else '; senza musica'))
for _, _, _, f in LETTI:
    if os.path.exists(f): os.remove(f)
if len(sys.argv) > 2:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', sys.argv[1], '-i', MIX, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', sys.argv[2]], check=True)
    print('scritto', sys.argv[2])
