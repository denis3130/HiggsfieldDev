# Mix dell'episodio 4 de «Il testimone» («Ospite», approvato il 29/11): la voce + suoni veri CC0 agganciati alle stesse parole delle
# inquadrature (assets/parole.json, gli stessi conti di film.js e di tempi.py).
# Uso: python3 mix.py [video_muto.mp4 uscita.mp4]     → audio/mix.wav (48 kHz, -14 LUFS) e, se indicato, il video con l'audio.
# I suoni stanno in scripts/bivio/sfx (licenze in licenze_suoni.json); LIB=<cartella> per prenderli altrove. Quelli nuovi dell'episodio 2: campanello, chiavi,
# serratura, chiavi_porta, catenella, passi_piastrelle, ringhiera, finestra, vento; per «Interno 11»: vetro, vetro_schegge, scricchiolio, maniglia,
# maniglia_finestra, corsa_scale, corsa_strada; per «Senza sirene»: accendino, accendino_apre, auto_arriva, auto_passa, sportello, neon, tastiera,
# ponte_pioggia, fiume; per «Ospite»: taser, manette, catena, cantina_amb, caldaia, scala_legno, passi_sopra, passi_vicino, passi_bimba, cartone,
# taccuino, penna, cassetta, passi_ghiaia, auto_parte, tazzine, tazzine_tremano, anello_tubo (tutti CC0, scelti dal titolo e dalla forma d'onda: i volumi si misurano contro la voce).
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

# ---- gli stessi momenti del film (film.js, sequenza())
tB1 = rf(1) + 0.55; tB2 = tB1 + 2.45; tAp = tB2 + 2.3; tVu = tAp + 1.45; tZ = tVu + 1.65; NERO = tZ + 0.74; ZAP = tZ + 0.32; CLIC = tVu + 0.95
tS = r(2) - 0.15; tM = w(2, 'le') - 0.1; tP = r(3) - 0.2; tCart = w(3, 'senti') - 0.08; tCasa = w(3, 'sei') - 0.3; tC = r(4) - 0.25; tViva = w(4, 'elena') - 0.25
tSu = r(5) - 0.2; tSo = w(5, 'e') - 0.2; tPo = rf(5) + 0.35; tCas = tPo + 2.6; tSt = w(6, 'torno') - 0.25; tCo = r(7) - 0.2; tFi = w(7, 'finché') - 0.2
tIn = r(8) - 0.2; tSp = w(8, 'le') - 0.2; tTe = r(9) - 0.2; tTr = w(9, 'la') - 0.15; tBi = rf(9) + 0.3; tPa = w(10, 'papà') - 0.3
tDi = r(11) - 0.2; tNe = w(11, 'nessuno') - 0.25; tGu = rf(11) + 0.1; tEs = r(12) - 0.2; tFin = w(12, 'va') - 0.3
tMo = r(13) - 0.25; tSa = w(13, 'sa') - 0.2; tNo = w(13, 'e') - 0.15; tOr = r(14) - 0.2; tAd = w(14, 'adesso') - 0.2; tCarte = r(15) - 0.2
BIMBA = (w(10, 'papà') - 0.1, rf(10) + 0.15)        # la battuta della bambina (detta da Luc): attutita, come da dietro la porta in cima alla scala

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
    suono(vo, 0, round(10 ** ((-19.4 - lv) / 20), 3), lib=False, filtri=f"lowpass=f=1500:enable='between(t,{BIMBA[0]:.2f},{BIMBA[1]:.2f})',volume=0.8:enable='between(t,{BIMBA[0]:.2f},{BIMBA[1]:.2f})'")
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
# i silenzi alla maniera dei Coen (sezione 5 di FORMATO_STORIA): sotto il ponte prima del taser, il buio, la porta che si apre e la cassetta,
# il dito sulle labbra, la finestrella (le scarpe e la macchina). Lì la musica scende quasi a zero.
SILENZI = [(tB1 - 0.1, tS + 0.6), (tPo - 0.1, tSt - 0.3), (tDi - 0.1, tNe + 0.2), (tFin - 0.1, tMo + 0.3)]
def duck(da=0.0, giu=0.2, rampa=0.5):
    p = [(0, 1.0)]
    for a, b in SILENZI: p += [(a - rampa, 1.0), (a, giu), (b, giu), (b + rampa, 1.0)]
    return inviluppo(p, da)
for i, m in enumerate(MUS):
    r_ = musica(m, i)
    if r_: suono(r_[0], T0, r_[1], dur=FINE, dentro=float(m.get('entra', 1.0)), fuori=1.5, lib=False, filtri=duck(T0)); LETTI.append((m, r_[1], r_[2], r_[0]))

# --- sotto il ponte (l'inizio più pauroso, 29/11 sera): la pioggia ai lati, il fiume, il ronzio del neon; i tuoi passi sul bagnato; lo scatto
#     della serratura del bagagliaio; il cuore quando lo trovi vuoto; poi tutto si abbassa (il silenzio alla Coen), una goccia, e nel silenzio
#     lo scatto a vuoto del taser. Il cuore riparte, la scarica, il tonfo. Poi il buio. Lui era già lì: niente passi suoi.
PIOGGIA = inviluppo([(0, 0.35), (tB1 - 0.2, 0.35), (tB1 + 0.2, 1.0), (tVu + 0.35, 1.0), (tVu + 0.8, 0.3), (ZAP - 0.05, 0.3), (ZAP + 0.05, 0.6)], 0)
suono('ponte_pioggia.mp3', 0, 2.0, ss=3.0, dur=NERO + 0.02, filtri=PIOGGIA, dentro=0.4, fuori=0.02)
suono('fiume.mp3', 0, 0.3, ss=4.0, dur=NERO + 0.02, filtri='lowpass=f=3000,' + PIOGGIA, dentro=0.6, fuori=0.02)
suono('neon.mp3', 0, 0.22, ss=2.0, dur=NERO + 0.02, filtri='highpass=f=120,' + inviluppo([(0, 1.0), (tVu + 0.35, 1.0), (tVu + 0.8, 0.45)], 0), dentro=0.5, fuori=0.02)
suono('passi_bagnati.mp3', tB1 - 0.3, 0.14, ss=0.0, dur=tB2 - tB1 + 0.7, fuori=0.3)
suono('stoffa.mp3', tB2 + 0.15, 0.3)
suono('maniglia.mp3', tB2 + 0.2, 0.45, ss=0.3, dur=0.5, filtri='lowpass=f=5000', fuori=0.15)            # (lo scatto della serratura: nel file il colpo è a 0,45 s)
suono('gocce.mp3', tB2 + 0.9, 0.28, dur=1.0, fuori=0.3)
suono('heart60.mp3', tAp - 0.1, 1.0, dur=tVu + 0.75 - tAp, ciclo=True, dentro=0.3, fuori=0.12, filtri="atempo=1.6,volume='0.36':eval=frame")
suono('gocce.mp3', tVu + 0.5, 0.3, dur=0.45, filtri='aecho=0.8:0.5:90:0.3', fuori=0.2)
suono('taser.mp3', CLIC, 0.75, ss=0.2, dur=0.22, fuori=0.03)                                           # lo scatto a vuoto
suono('heart60.mp3', CLIC + 0.3, 1.0, dur=tZ - CLIC - 0.3, ciclo=True, dentro=0.05, fuori=0.03, filtri="atempo=1.9,volume='0.42':eval=frame")
suono('taser.mp3', tZ, 0.55, ss=0.2, dur=ZAP - tZ + 0.02, fuori=0.02)                                    # l'arco già acceso che arriva al collo
suono('taser.mp3', ZAP, 1.8, ss=1.3, dur=NERO - ZAP, fuori=0.03)                                         # il contatto (più forte della voce: è il colpo)
suono('colpo.mp3', ZAP, 0.9, filtri=COLPO, dur=NERO - ZAP, fuori=0.05)
# --- la cantina: l'aria ferma, la caldaia che ronza, le gocce; il fiato quando ti svegli
suono('cantina_amb.mp3', tS, 0.9, ss=5.0, dur=tCarte - tS + 0.5, ciclo=True, filtri='lowpass=f=5000', dentro=1.2, fuori=0.6)
suono('caldaia.mp3', tS, 0.55, ss=2.0, dur=tCarte - tS + 0.5, ciclo=True, filtri='lowpass=f=2500', dentro=1.5, fuori=0.6)
for t in (tS + 2.2, tP + 1.0, tSu + 3.5, tCo + 1.1, tTe + 0.4, tOr + 2.6, tAd + 1.4): suono('gocce.mp3', t, 0.22, dur=1.0, filtri='aecho=0.8:0.5:90:0.3', fuori=0.3)
suono('respiro.mp3', tS + 0.2, 0.55, dur=2.4, dentro=0.2, fuori=0.5)
# le manette: tiri, la catena si tende e sbatte sul tubo
suono('manette.mp3', tM + 0.5, 0.8, ss=1.45, dur=0.8, filtri='aecho=0.8:0.4:60:0.25', fuori=0.2)
suono('catena.mp3', tM + 1.2, 8.0, dur=0.9, filtri='aecho=0.8:0.4:60:0.25', fuori=0.3)
# sopra: i passi piccoli della bambina sul pavimento, attutiti dal solaio; poi il cartone animato (una musichetta allegra, da lontano)
SOPRA = 'lowpass=f=700,aecho=0.8:0.5:40:0.3'
suono('passi_bimba.mp3', tP - 0.1, 2.2, ss=3.2, dur=tCasa - tP + 0.4, filtri=SOPRA + ',atempo=1.25', dentro=0.3, fuori=0.5)
suono('cartone.mp3', tCart - 0.3, 0.26, ss=0.0, dur=tFin - tCart + 0.2, ciclo=True, filtri='lowpass=f=1300,highpass=f=180,aecho=0.8:0.5:50:0.3,' + inviluppo([(tCart, 1.0), (tCasa + 0.5, 0.75), (tC, 0.55), (tPo, 0.5), (tSt, 0.35), (tBi, 0.6), (tPa + 0.2, 0.25), (tEs, 0.45)], tCart - 0.1), dentro=0.4, fuori=1.0)
# Elena: il respiro sotto il cappotto, poi la stoffa quando alza la testa
suono('respiro.mp3', tC + 0.2, 0.3, ss=0.5, dur=3.0, filtri='lowpass=f=3000', dentro=0.4, fuori=0.6)
suono('stoffa.mp3', tViva + 0.15, 0.35)
# --- lui scende: il chiavistello, la porta che cigola, i passi sulla scala di legno
suono('serratura.mp3', tPo + 0.05, 0.6, filtri='lowpass=f=4000,aecho=0.8:0.5:70:0.3')
suono('porta_cigola.mp3', tPo + 0.2, 0.6, dur=1.5, filtri='lowpass=f=4500', fuori=0.4)
suono('passi_vicino.mp3', tPo + 1.0, 0.3, ss=9.5, dur=0.9, filtri='lowpass=f=2500,aecho=0.8:0.4:60:0.2', fuori=0.2)
suono('scala_legno.mp3', tPo + 1.85, 1.2, ss=0.6, dur=tCas - tPo - 0.1, filtri='lowpass=f=5000', fuori=0.5)
suono('cassetta.mp3', tCas + 0.6, 0.35, ss=1.8, dur=1.2, filtri='lowpass=f=6000', fuori=0.4)
# il taccuino che cade per terra, la penna che rimbalza e rotola
suono('taccuino.mp3', tIn + 0.62 - 0.06, 1.6, filtri='aecho=0.8:0.4:50:0.2')
suono('penna.mp3', tIn + 0.62 - 0.28, 1.4, filtri='aecho=0.8:0.4:40:0.2')
# il cuore: dal telefono con «Mamma» fino a quando lui se ne va
suono('heart60.mp3', tTe, 1.0, dur=tEs - tTe, ciclo=True, dentro=1.0, fuori=1.0, filtri="atempo=1.25,volume='0.32':eval=frame")
# sopra, di nuovo: la bambina che corre verso la porta della cantina
suono('passi_bimba.mp3', tBi + 0.1, 3.2, ss=12.0, dur=tPa - tBi + 0.4, filtri=SOPRA + ',atempo=1.6', dentro=0.2, fuori=0.3)
# il dito sulle labbra: un colpo sordo quando guarda in macchina
suono('colpo.mp3', tDi + 0.45, 0.3, filtri=COLPO)
# --- esce: i passi su per la scala, la porta, il chiavistello
suono('scala_legno.mp3', tEs + 0.05, 1.0, ss=8.6, dur=tFin - tEs + 0.15, filtri='lowpass=f=4500', fuori=0.3)
suono('serratura.mp3', tFin - 0.25, 0.55, filtri='lowpass=f=3500,aecho=0.8:0.5:70:0.3')
# fuori dalla finestrella: le sue scarpe sulla ghiaia, lo sportello, il motore, la macchina che se ne va (tutto da dietro il vetro)
VETRO = 'lowpass=f=2600'
suono('passi_ghiaia.mp3', tFin - 0.2, 1.3, ss=10.2, dur=2.6, filtri=VETRO, dentro=0.2, fuori=0.4)
suono('auto_parte.mp3', tFin + 2.2, 1.6, ss=2.2, dur=2.4, filtri=VETRO, fuori=0.4)
suono('auto_parte.mp3', tFin + 2.9, 2.2, ss=8.0, dur=tMo - tFin - 2.6, filtri=VETRO, dentro=0.3, fuori=1.0)
# --- la moglie: la porta, le pantofole sulla scala, le tazzine che tremano sul vassoio; il vassoio per terra; se ne va
suono('porta_cigola.mp3', tMo + 0.05, 0.5, dur=1.5, filtri='lowpass=f=4500', fuori=0.4)
suono('passi_vicino.mp3', tMo + 0.7, 0.22, ss=12.0, dur=0.85, filtri='lowpass=f=2200,aecho=0.8:0.4:60:0.2', fuori=0.2)
suono('scala_legno.mp3', tMo + 1.55, 0.45, ss=4.4, dur=tSa - tMo - 1.45, filtri='lowpass=f=2500', fuori=0.3)
suono('tazzine_tremano.mp3', tMo + 0.8, 0.55, ss=8.3, dur=tNo - tMo + 0.6, filtri='lowpass=f=6000', dentro=0.3, fuori=0.3)
suono('tazzine.mp3', tNo + 1.65 + 0.115 - 0.16, 0.9, ss=2.7, dur=1.0, fuori=0.3)        # (il vassoio tocca terra 0,115 s dopo che lo lascia; nel file il colpo è a 2,86 s)
suono('passi_vicino.mp3', tNo + 3.3, 0.35, ss=4.3, dur=2.2, filtri='lowpass=f=3000', fuori=0.5)
# --- Elena scivola lungo il tubo: l'anello che striscia; la stoffa
suono('anello_tubo.mp3', tOr + 0.05, 0.4, ss=0.15, dur=1.4, filtri='lowpass=f=5000', fuori=0.3)
suono('stoffa.mp3', tOr + 0.3, 0.3)
suono('heart60.mp3', tAd - 0.5, 1.0, dur=tCarte - tAd + 0.6, ciclo=True, dentro=0.8, fuori=0.6, filtri="atempo=1.35,volume='0.36':eval=frame")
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
