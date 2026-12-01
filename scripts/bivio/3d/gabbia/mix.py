# Mix di «La gabbia» (1/12, video a sé da 1:15, tema scelto da me): la voce di Luc + suoni veri CC0 agganciati alle stesse parole delle inquadrature
# (assets/parole.json, gli stessi conti di film.js). Uso: python3 mix.py → audio/mix.wav (48 kHz, -14 LUFS).
# I suoni stanno in scripts/bivio/sfx (licenze in licenze_suoni.json); nuovi per questo video: guanti_snap, torcia_click, cancello_ascensore.
# La musica: la stessa scelta dall'utente per «Il testimone» (musica.json). MIX=<file.wav> scrive altrove; SENZA_VOCE=1 senza voce;
# GREZZO=1 non normalizza (per misurare i suoni contro la voce); ELENCO=1 stampa ogni suono (inizio, fine, volume) senza fare il mix.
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

# ---- gli stessi momenti del film (film.js, sequenza())
tFuori = w(1, 'è') - 0.4; tCh = r(2) - 0.3; premi = w(2, 'chiami') + 0.12; tSc = w(2, 'chiami') + 0.25; tAr = r(3) - 0.3; tTi = w(3, 'ti') - 0.15
tFe = w(3, 'ferma') - 0.6; premi1 = tFe + 0.15; premiAlt = w(3, 'ferma') + 0.02; tTel = r(4) - 0.3; tCo = r(5) - 0.3; tTo = w(5, "l'ho") - 0.3; tGo = rf(5) + 0.15
tVe = r(6) - 0.3; tPa = w(6, 'piano') - 0.1; tMe = r(7) - 0.3; tCa = r(8) - 0.3; tNo = w(8, 'e', 0, 1) - 0.2; tPo = r(9) - 0.3; tSu = w(9, 'gli') - 0.3; tGu = rf(9) + 0.25
tIm = r(11) - 0.3; tIm2 = w(11, 'e') - 0.25; tCarte = r(12) - 0.2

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
# i silenzi alla maniera dei Coen (sezione 5 di FORMATO_STORIA): il telefono che squilla di sopra; da «E la polizia… è lui» alla casa che si spegne e lui che
# scende; lo sguardo in macchina («Cominciamo da lei»). Lì la musica scende quasi a zero.
SILENZI = [(premiAlt - 0.05, premiAlt + 1.6), (tGu - 0.1, r(10) + 0.9), (tCarte - 0.3, tCarte + 0.6)]
def duck(da=0.0, giu=0.2, rampa=0.5):
    p = [(0, 1.0)]
    for a, b in SILENZI: p += [(a - rampa, 1.0), (a, giu), (b, giu), (b + rampa, 1.0)]
    return inviluppo(p, da)
for i, m in enumerate(MUS):
    r_ = musica(m, i)
    if r_: suono(r_[0], T0, r_[1], dur=FINE, dentro=float(m.get('entra', 1.0)), fuori=1.5, lib=False, filtri=duck(T0)); LETTI.append((m, r_[1], r_[2], r_[0]))

# --- la tromba delle scale di notte: l'aria ferma e fonda di un palazzo vecchio (lontanissima la città)
suono('amb_slow.mp3', 0, 0.12, ss=8.0, dur=END + 0.5, ciclo=True, filtri='lowpass=f=3500', dentro=0.4, fuori=0.8)
suono('vento.mp3', 0, 0.12, dur=END + 0.5, ciclo=True, filtri='lowpass=f=900,highpass=f=120', dentro=1.0, fuori=1.0)
# 1. HOOK: il respiro corto del ferito, la lampada rossa che ronza, un colpo sordo su «È stato lui»
suono('respiro.mp3', 0, 0.38, dur=tCh + 0.1, filtri='atempo=1.35,highpass=f=120', dentro=0.3, fuori=0.3)
suono('neon.mp3', 0, 0.14, ss=2.0, dur=tCh + 0.1, filtri='highpass=f=300,lowpass=f=5000', dentro=0.3, fuori=0.3)
suono('colpo.mp3', w(1, 'è') - 0.03, 0.42, filtri=COLPO)
# 2. INTRODUZIONE: il clic del pulsante d'ottone; la cabina che scende (motore e funi), il colpo dell'arrivo; il cancello del pianterreno e quello della cabina
suono('interruttore.mp3', premi - 0.02, 0.45, filtri='highpass=f=600,aecho=0.8:0.5:90:0.25')
suono('ascensore.mp3', tSc - 0.4, 0.85, ss=3.0, dur=tAr + 0.45 - (tSc - 0.4), filtri='aecho=0.8:0.6:140:0.25', dentro=0.4, fuori=0.25)
suono('ascensore.mp3', tAr + 0.3, 0.8, ss=26.7, dur=1.2, filtri='aecho=0.8:0.6:140:0.25', fuori=0.3)
suono('cancello_ascensore.mp3', tAr + 0.88, 0.5, ss=0.0, dur=1.0, filtri='aecho=0.8:0.6:120:0.25', fuori=0.2)
suono('cancello_ascensore.mp3', tAr + 1.48, 0.38, ss=0.2, dur=0.9, filtri='highpass=f=300', fuori=0.2)
suono('respiro.mp3', tAr + 1.2, 0.5, ss=3.0, dur=tFe - tAr - 1.0, filtri='atempo=1.4,highpass=f=120', dentro=0.2, fuori=0.2)
suono('stoffa.mp3', tTi + 0.12, 0.5)
suono('cancello_ascensore.mp3', tTi + 0.8, 0.8, filtri='aecho=0.8:0.6:120:0.3')
# («e lo ferma tra due piani»: il bottone, la partenza, ALT: il colpo, le funi che vibrano, la lampadina che sfrigola e muore, la luce rossa; poi la luce delle scale scatta e si spegne)
suono('interruttore.mp3', premi1 - 0.02, 0.4, filtri='highpass=f=700')
suono('ascensore.mp3', premi1 + 0.05, 0.9, ss=0.55, dur=premiAlt - premi1 + 0.1, filtri='aecho=0.8:0.6:140:0.25', fuori=0.06)
suono('interruttore.mp3', premiAlt - 0.02, 0.5, filtri='highpass=f=500')
suono('ascensore.mp3', premiAlt + 0.04, 0.7, ss=26.75, dur=1.1, filtri='aecho=0.8:0.6:140:0.3', fuori=0.3)
suono('tonfo.mp3', premiAlt + 0.05, 0.38, filtri='lowpass=f=900')
suono('catena.mp3', premiAlt + 0.1, 0.28, dur=1.4, filtri='highpass=f=400,aecho=0.8:0.6:160:0.3', fuori=0.5)
suono('neon.mp3', premiAlt + 0.1, 0.55, ss=10.0, dur=0.5, filtri='highpass=f=200', fuori=0.05)
suono('interruttore.mp3', premiAlt + 1.25, 0.45, filtri='lowpass=f=3000,aecho=0.8:0.6:200:0.35')
# il ronzio della lampada d'emergenza da qui alla fine (sottile), il respiro del ferito
suono('neon.mp3', premiAlt + 0.65, 0.16, ss=4.0, dur=END - premiAlt, ciclo=True, filtri='highpass=f=350,lowpass=f=6000', dentro=0.3, fuori=1.0)
suono('respiro.mp3', tTel, 0.42, ss=1.0, dur=tVe - tTel + 0.3, ciclo=True, filtri='atempo=1.3,highpass=f=120', dentro=0.3, fuori=0.5)
# 3. CORPO: la goccia che cade nel vano e schiocca sui quadri del pianterreno
suono('gocce.mp3', tGo + 0.6, 0.7, ss=0.0, dur=1.0, filtri='aecho=0.8:0.7:180|360:0.35|0.2', fuori=0.3)
# 4. LOOP APERTO: il clic della torcia in alto; le pantofole che scendono (l'eco della tromba), sempre più vicine
suono('torcia_click.mp3', tVe + 0.05, 0.4, filtri='aecho=0.8:0.7:220|440:0.35|0.2,lowpass=f=4000')
suono('passi_piastrelle.mp3', tVe + 0.3, 1.0, ss=2.0, dur=tMe - tVe + 0.2, filtri="lowpass=f=2800,aecho=0.8:0.6:160|320:0.3|0.15," + inviluppo([(tVe, 0.25), (tPa, 0.55), (tMe, 0.95)], tVe + 0.3), dentro=0.4, fuori=0.4)
suono('colpo.mp3', w(6, 'piano') - 0.02, 0.28, filtri=COLPO)
# 5. CORPO: il cuore che sale da quando lui parla fino alle carte
suono('heart60.mp3', tMe - 0.2, 1.0, dur=tCarte - tMe + 0.6, ciclo=True, dentro=0.8, fuori=0.5, filtri="atempo=1.35,volume='0.42':eval=frame")
# 6/7. lo schiocco del guanto (nel silenzio), un colpo su «impronte»
suono('guanti_snap.mp3', tGu + 0.55, 0.85, filtri='aecho=0.8:0.5:90:0.2')
suono('colpo.mp3', w(11, 'impronte') - 0.02, 0.35, filtri=COLPO)
# 8. le carte
suono('rise_long.mp3', r(13) - 0.5, 0.22, ss=20, dur=END - r(13) + 0.5, dentro=1.0, fuori=1.2)
suono('colpo.mp3', r(12) - 0.12, 0.5, filtri=COLPO)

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
