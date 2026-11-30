# Mix dell'episodio 5 de «Il testimone» («Sotto il pane», approvato il 30/11 con «ok vai»): la voce + suoni veri CC0 agganciati alle stesse parole
# delle inquadrature (assets/parole.json, gli stessi conti di film.js).
# Uso: python3 mix.py [video_muto.mp4 uscita.mp4]     → audio/mix.wav (48 kHz, -14 LUFS) e, se indicato, il video con l'audio.
# I suoni stanno in scripts/bivio/sfx (licenze in licenze_suoni.json); nuovo per questo episodio: telefono_squilla (il suo telefono, di sopra).
# La musica di sottofondo la sceglie l'utente (musica.json: la stessa degli episodi 1-4). MIX=<file.wav> scrive altrove; SENZA_VOCE=1 senza voce;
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
tSc = r(2) - 0.3; tMa = r(3) - 0.3; tSl = w(3, 'non') - 0.3; tGu = r(4) - 0.3; tFr = r(5) - 0.3; tNa = rf(5) + 0.15; tRi = tNa + 1.55
tEl = r(6) - 0.3; tTe = rf(6) + 0.3; tSe = r(7) - 0.3; tTo = w(7, 'è') - 0.25; tSq = r(8) - 0.3; tVo = r(9) - 0.3; tSi = r(10) - 0.3; tMd = r(11) - 0.3
tPo = r(12) - 0.3; tSp = r(13) - 0.3; tSpegne = w(13, 'spegne'); tBu = w(13, 'la', 0, 1) - 0.25; tTn = tBu + 1.9; tFo = r(14) - 0.3; tFi = w(14, 'una') - 0.25
tBa = r(15) - 0.3; tAc = w(15, 'apre') - 0.1; tCo = r(16) - 0.3; tGa = r(17) - 0.3; tAv = w(17, 'deve') - 0.25; tCarte = r(18) - 0.2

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
SILENZI = [(tSq - 0.1, tVo + 0.3), (tPo - 0.1, tFo + 0.2), (tCo - 0.1, tCo + 1.8)]
def duck(da=0.0, giu=0.2, rampa=0.5):
    p = [(0, 1.0)]
    for a, b in SILENZI: p += [(a - rampa, 1.0), (a, giu), (b, giu), (b + rampa, 1.0)]
    return inviluppo(p, da)
for i, m in enumerate(MUS):
    r_ = musica(m, i)
    if r_: suono(r_[0], T0, r_[1], dur=FINE, dentro=float(m.get('entra', 1.0)), fuori=1.5, lib=False, filtri=duck(T0)); LETTI.append((m, r_[1], r_[2], r_[0]))

# --- la cantina: l'aria ferma, la caldaia che ronza; sopra, fino a sera, il cartone animato della bambina (attutito dal solaio)
suono('cantina_amb.mp3', 0, 0.9, ss=5.0, dur=END + 0.5, ciclo=True, filtri='lowpass=f=5000', dentro=0.6, fuori=0.6)
suono('caldaia.mp3', 0, 0.55, ss=2.0, dur=END + 0.5, ciclo=True, filtri='lowpass=f=2500', dentro=0.8, fuori=0.6)
SOPRA = 'lowpass=f=700,aecho=0.8:0.5:40:0.3'
suono('cartone.mp3', 0, 0.2, ss=6.0, dur=tSe + 0.6, ciclo=True, filtri='lowpass=f=1300,highpass=f=180,aecho=0.8:0.5:50:0.3,' + inviluppo([(0, 0.7), (tMa, 0.5), (tGu, 0.6), (tTe, 0.9), (tSe - 0.4, 0.5)], 0), dentro=0.6, fuori=0.8)
# 1. il coltello sotto il pane: un colpo sordo sulla parola
suono('colpo.mp3', w(1, 'coltello') - 0.05, 0.32, filtri=COLPO)
# 2. il ricordo della mattina: le tazzine sul vassoio che si alza, i suoi passi che se ne vanno, la scala, la porta, il chiavistello (tutto un po' lontano)
RICORDO = 'lowpass=f=3200,aecho=0.8:0.4:40:0.2'
suono('tazzine_tremano.mp3', tMa + 0.5, 0.45, ss=8.3, dur=tSl - tMa - 0.3, filtri=RICORDO, dentro=0.2, fuori=0.3)
suono('passi_vicino.mp3', tMa + 2.0, 0.28, ss=4.3, dur=tSl - tMa - 1.8, filtri='lowpass=f=2600', dentro=0.2, fuori=0.3)
suono('scala_legno.mp3', tSl - 0.05, 0.6, ss=8.6, dur=tGu - tSl - 0.55, filtri='lowpass=f=3500', fuori=0.3)
suono('serratura.mp3', tGu - 0.55, 0.45, filtri='lowpass=f=3000,aecho=0.8:0.5:70:0.3')
# 3. il coltello che scivola sotto la gamba (stoffa, un graffio di metallo piano); lei che risale e chiude
suono('stoffa.mp3', tNa + 0.65, 0.32)                 # (30/11: la mano ora arriva al coltello dopo 0,7 s, non 0,25)
suono('anello_tubo.mp3', tNa + 0.8, 0.12, ss=0.3, dur=0.8, filtri='highpass=f=900,lowpass=f=6000', fuori=0.2)
suono('scala_legno.mp3', tRi - 0.25, 0.55, ss=4.4, dur=tEl - tRi + 0.25, filtri='lowpass=f=3500', fuori=0.2)
suono('serratura.mp3', tEl - 0.35, 0.45, filtri='lowpass=f=3000,aecho=0.8:0.5:70:0.3')
# il tempo che passa: i passi piccoli della bambina sopra
suono('passi_bimba.mp3', tTe + 0.1, 1.8, ss=3.2, dur=tSe - tTe, filtri=SOPRA + ',atempo=1.25', dentro=0.3, fuori=0.4)
# 4. la sera: la porta di casa che si chiude di sopra, i suoi passi pesanti sul soffitto
suono('porta_cigola.mp3', tSe + 0.25, 0.35, dur=1.2, filtri=SOPRA, fuori=0.3)
suono('colpo.mp3', w(7, 'porta') + 0.35, 0.22, filtri='lowpass=f=500')
suono('passi_sopra.mp3', w(7, 'casa') + 0.2, 0.9, ss=2.0, dur=tSq - w(7, 'casa') + 0.2, filtri='lowpass=f=900', dentro=0.2, fuori=0.5)
# il telefono che squilla di sopra (due squilli), poi lui che risponde
suono('telefono_squilla.mp3', r(8) + 0.05, 0.55, dur=tVo - r(8) + 0.05, filtri='lowpass=f=1800,highpass=f=300,aecho=0.8:0.5:40:0.3', fuori=0.08)      # (due squilli; il secondo si interrompe: ha risposto)
# 5. mentre parla a tua madre cammina avanti e indietro nel corridoio (l'ombra dei piedi sotto la porta); su «è lui» si ferma
suono('passi_sopra.mp3', tSi + 0.2, 0.7, ss=8.0, dur=tPo - tSi + 0.4, filtri='lowpass=f=800', dentro=0.3, fuori=0.4)
# 6. la casa si spegne: l'interruttore di là dalla porta; il silenzio; poi la luce di nuovo, i passi, il chiavistello, la porta, la scala
suono('passi_sopra.mp3', tSp + 0.3, 0.9, ss=8.05, dur=0.95, filtri='lowpass=f=800', dentro=0.1, fuori=0.5)      # i piedi che se ne vanno dalla porta (30/11)
suono('interruttore.mp3', tSpegne - 0.02, 0.5, filtri='lowpass=f=2500,aecho=0.8:0.5:60:0.3')
suono('interruttore.mp3', tTn + 0.18, 0.55, filtri='lowpass=f=2500,aecho=0.8:0.5:60:0.3')
suono('passi_vicino.mp3', tTn + 0.25, 0.25, ss=12.0, dur=0.8, filtri='lowpass=f=1800', fuori=0.2)
suono('serratura.mp3', tTn + 0.95, 0.6, filtri='lowpass=f=4000,aecho=0.8:0.5:70:0.3')
suono('porta_cigola.mp3', tTn + 1.1, 0.6, dur=1.5, filtri='lowpass=f=4500', fuori=0.4)
suono('passi_vicino.mp3', tTn + 1.8, 0.3, ss=9.5, dur=0.9, filtri='lowpass=f=2500,aecho=0.8:0.4:60:0.2', fuori=0.2)
suono('scala_legno.mp3', tTn + 2.65, 1.1, ss=0.6, dur=tFo - tTn - 2.4, filtri='lowpass=f=5000', fuori=0.4)
# 7. la cassetta che si apre; lo sguardo in macchina (un colpo sordo); il cuore; i suoi passi sul cemento che vengono avanti
suono('cassetta.mp3', tAc, 0.4, ss=1.8, dur=1.3, filtri='lowpass=f=6000', fuori=0.4)
suono('colpo.mp3', tCo + 0.5, 0.3, filtri=COLPO)
suono('heart60.mp3', tGa - 0.2, 1.0, dur=tCarte - tGa + 0.6, ciclo=True, dentro=0.6, fuori=0.5, filtri="atempo=1.45,volume='0.38':eval=frame")
suono('passi_vicino.mp3', tAv + 0.2, 0.35, ss=4.3, dur=tCarte - tAv, filtri='lowpass=f=3000', fuori=0.4)
# 8. le carte
suono('rise_long.mp3', r(19) - 0.5, 0.22, ss=20, dur=END - r(19) + 0.5, dentro=1.0, fuori=1.2)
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
