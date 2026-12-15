#!/usr/bin/env python3
# mix_gta.py [--prova a:b] [--stems] [--cue audio/cue.json] [--verifica]
# L'audio del video «Il lato oscuro di GTA» (454,0 s): la voce di MarcoTrox (voce_finale.wav, fatta da voce.py con le pause tra i capitoli),
# i suoni veri CC0 / CC BY di audio/cue.json e la musica (archi in tensione, accordi scuri, piano: CC0, ../../musica/).
# Uscita: audio/mix.wav (48 kHz, stereo, 16 bit, -14 LUFS integrati, picco vero a -1,5 dBTP: NON va nel repository) e audio/mix.m4a (AAC 256k).
#
# Come si regolano i livelli (come nel mix di Tesla, ma tutto in numpy): ogni suono ha «gain_db» = quanto sta sotto la voce.
#   ref «picco» (predefinito): il picco del suono (RMS su 50 ms) rispetto ai picchi della voce (95° percentile degli RMS di 50 ms della voce);
#   ref «medio»: la mediana dell'RMS del suono (per i letti d'ambiente) rispetto alla mediana dell'RMS della voce.
#   Così non conta quanto è forte la registrazione. Regola della regia: gli effetti stanno di norma 14–22 dB sotto la voce, i colpi forti al
#   massimo 10 dB sotto; i letti d'ambiente 22–30 dB sotto (ref medio). La musica: ogni segmento sta «db» LU sotto la voce (LUFS del segmento) e non più
#   di «db_p» LU sotto la voce nella banda del parlato (250 Hz–5 kHz: il piano e gli accordi, che stanno proprio lì, restano più bassi degli archi), con
#   +«pausa_db» dB nelle pause della voce. LA VOCE PRIMA DI TUTTO: parola per parola (banda del parlato) i suoni, gli ambienti e la musica si abbassano,
#   quel tanto che manca, dove resterebbero troppo vicini alla parola (cue.json, «protezione»; misura e controllo: audio/controllo.py).
#   Poi tutto va a -14 LUFS integrati (K-weighting BS.1770, soglie -70 e -10) e un limitatore tiene il picco vero.
# I tempi dei suoni (t) sono secondi del film e vengono dalle parole di assets/parole.json (li scrive audio/costruisci_cue.py).
import os, sys, json, math, subprocess, argparse, time, wave
import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR = 48000
B = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.join(B, 'audio')
MUS = os.path.join(B, '..', '..', 'musica')
LAV = '/home/user/lavoro3d/gta-audio'                       # cartella di lavoro (fuori dal repository)
VOCE = os.environ.get('VOCE', '/home/user/lavoro3d/voce_gta/voce_finale.wav')
DUR = round(float(json.load(open(os.path.join(B, 'film.json')))['duration']), 3)
N = int(round(DUR * SR))
TARGET_LUFS, TARGET_TP = -14.0, -1.5

ap = argparse.ArgumentParser()
ap.add_argument('--prova', help='a:b  solo un tratto (secondi), dallo stesso mix del film intero')
ap.add_argument('--stems', action='store_true', help='scrive voce, suoni e musica da soli in ' + LAV + '/work')
ap.add_argument('--cue', default=os.path.join(AUD, 'cue.json'))
ap.add_argument('--diag', action='store_true', help='stampa i suoni più forti rispetto ai picchi della voce')
ap.add_argument('--verifica', action='store_true', help='controlla i file e stampa la densità dei suoni, senza mixare')
ap.add_argument('--senza-musica', action='store_true')
ap.add_argument('--senza-suoni', action='store_true')
ap.add_argument('--senza-protezione', action='store_true', help='non abbassare suoni e musica sotto le parole (solo per confronto)')
ap.add_argument('--out', default=AUD)
args = ap.parse_args()
CUE = json.load(open(args.cue))
T0 = time.time()

# ------------------------------------------------------------------ strumenti
def leggi(fi, sr=SR):                                                # un file audio -> (n, 2) float32 a 48 kHz (i mono vanno al centro)
    a = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', fi, '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-'], capture_output=True)
    if a.returncode != 0 or not a.stdout: raise RuntimeError(f'non riesco a leggere {fi}: {a.stderr.decode()[:200]}')
    return np.frombuffer(a.stdout, np.float32).reshape(-1, 2).copy()
_cache = {}
def sorgente(nome):
    if nome.startswith('@musica/'): fi = os.path.join(MUS, nome[8:])
    elif os.path.isabs(nome): fi = nome
    else: fi = os.path.join(AUD, nome)
    if fi not in _cache: _cache[fi] = leggi(fi)
    return _cache[fi]
_K = (([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]),
      ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]))
def lufs(x, sr=SR, soglia_rel=-10.0):                              # loudness integrato BS.1770-4 (x: (n, ch))
    y = x.astype(np.float64)
    for b, a in _K: y = signal.lfilter(b, a, y, axis=0)
    n, h = int(0.4 * sr), int(0.1 * sr)
    if len(y) < n: return -70.0
    c = np.vstack([np.zeros((1, y.shape[1])), np.cumsum(y ** 2, axis=0)])
    idx = np.arange(0, len(y) - n + 1, h); z = ((c[idx + n] - c[idx]) / n).sum(axis=1)
    l = -0.691 + 10 * np.log10(z + 1e-20); ok = l > -70.0
    if not ok.any(): return -70.0
    ok = l > (-0.691 + 10 * np.log10(z[ok].mean()) + soglia_rel)
    return float(-0.691 + 10 * np.log10(z[ok].mean() + 1e-20)) if ok.any() else -70.0
def picco_vero(x):                                                   # picco vero (4x) in dBFS
    return float(20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12))
def rms_finestre(x, win=0.05, hop=0.025, sr=SR):                  # RMS (dB) a finestre di 50 ms; i canali si mediano in potenza (come la voce doppiata)
    w, h = int(win * sr), int(hop * sr)
    if len(x) < w: p = (x.astype(np.float64) ** 2).mean(); return np.array([10 * np.log10(p + 1e-12)])
    c = np.vstack([np.zeros((1, x.shape[1])), np.cumsum(x.astype(np.float64) ** 2, axis=0)])
    idx = np.arange(0, len(x) - w + 1, h); p = ((c[idx + w] - c[idx]) / w).mean(axis=1)
    return 10 * np.log10(p + 1e-12)
def livello(x, ref):                                                 # il livello del pezzo usato: picco (RMS 50 ms) o mediana (sopra il rumore)
    r = rms_finestre(x)
    if ref == 'medio':
        s = r[r > r.max() - 40]; return float(np.median(s)) if len(s) else float(r.max())
    return float(r.max())
def fade(n, a, b):                                                   # inviluppo con dissolvenza in entrata (a s) e in uscita (b s), coseno
    g = np.ones(n, np.float32); na, nb = min(n, int(a * SR)), min(n, int(b * SR))
    if na > 1: g[:na] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, na))).astype(np.float32)
    if nb > 1: g[n - nb:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, nb))).astype(np.float32)
    return g
def filtra(x, lp=None, hp=None, ordine=4):
    if hp: x = signal.sosfilt(signal.butter(2, hp, 'highpass', fs=SR, output='sos'), x, axis=0)
    if lp: x = signal.sosfilt(signal.butter(ordine, lp, 'lowpass', fs=SR, output='sos'), x, axis=0)
    return x.astype(np.float32)
def ripeti(x, n, cross=0.6):                                         # il pezzo ripetuto con dissolvenza incrociata fino a n campioni
    if len(x) >= n: return x[:n]
    c = min(int(cross * SR), len(x) // 3); up = np.linspace(0, 1, c, dtype=np.float32)[:, None]
    out = x.copy()
    while len(out) < n:
        nuovo = x.copy(); out[-c:] = out[-c:] * (1 - up) + nuovo[:c] * up; out = np.vstack([out, nuovo[c:]])
    return out[:n]
def scrivi_wav(fi, x, sr=SR):
    with wave.open(fi, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def limitatore(x, soffitto, avanti=0.008):                           # limitatore di picco con anticipo: il guadagno scende prima del picco e risale piano
    w = max(1, int(avanti * SR)); p = np.abs(x).max(axis=1)
    serve = np.minimum(1.0, soffitto / np.maximum(p, 1e-9))
    g = uniform_filter1d(minimum_filter1d(serve, size=2 * w + 1, mode='nearest'), size=2 * w + 1, mode='nearest')
    return (x * g[:, None]).astype(np.float32), float(g.min())
# la banda del parlato (250 Hz – 5 kHz): è lì che un suono o la musica coprono le consonanti; il sub-basso dei colpi e i bassi degli archi no
SOS_P = signal.butter(4, [250, 5000], 'bandpass', fs=SR, output='sos')
def banda_p(x): return np.stack([signal.sosfilt(SOS_P, x[:, k].astype(np.float64)) for k in range(x.shape[1])], axis=1).astype(np.float32)
def cum_p(x):                                                        # somma cumulata della potenza nella banda del parlato (media dei canali)
    c = np.zeros(len(x) + 1)
    for k in range(x.shape[1]):
        y = signal.sosfilt(SOS_P, x[:, k].astype(np.float64)); c[1:] += np.cumsum(y * y) / x.shape[1]
    return c
PAROLE = json.load(open(os.path.join(B, 'assets', 'parole.json')))     # [inizio, fine, parola, riga]
def margini(cv, cx):                                                 # per ogni parola (>= 80 ms): voce meno X, in dB, nella banda del parlato (None se non c'è)
    out = []
    for st, en, w, r in PAROLE:
        i, j = int(st * SR), min(int(en * SR), N)
        if j - i < int(0.08 * SR): out.append(None); continue
        pv, px = (cv[j] - cv[i]) / (j - i), (cx[j] - cx[i]) / (j - i)
        out.append(None if pv < 1e-8 else 10 * math.log10(pv + 1e-12) - 10 * math.log10(px + 1e-12))
    return out
FS_E = 200                                                           # gli inviluppi di abbassamento stanno a 5 ms
def duck_env(lista, pre, post, liscia):                              # lista di (inizio, fine, dB da togliere) -> inviluppo in dB (un valore per campione)
    ne = int(DUR * FS_E) + 4; d = np.zeros(ne)
    for st, en, need in lista:
        a = max(0, int((st - pre) * FS_E)); b = min(ne, int((en + post) * FS_E) + 1); d[a:b] = np.maximum(d[a:b], need)
    d = uniform_filter1d(d, size=max(1, int(liscia * FS_E)), mode='nearest')
    return np.interp(np.arange(N) / SR, np.arange(ne) / FS_E, d)

# ------------------------------------------------------------------ la voce e i suoi riferimenti
voce = leggi(VOCE)[:N]
if len(voce) < N: voce = np.vstack([voce, np.zeros((N - len(voce), 2), np.float32)])
rv = rms_finestre(voce); rv_parla = rv[rv > -45]
VREF_PK = float(np.percentile(rv_parla, 95)); VREF_MED = float(np.median(rv_parla))
VPK_DB = 20 * math.log10(float(np.percentile(np.abs(voce[:, 0]), 99.9)))               # i picchi della voce (ampiezza)
LUFS_VOCE = lufs(voce); LUFS_VOCE_P = lufs(banda_p(voce)); CUM_VOCE = cum_p(voce)
print(f'voce: {len(voce) / SR:.2f} s, {LUFS_VOCE:.1f} LUFS (doppiata su due canali; {LUFS_VOCE_P:.1f} nella banda del parlato), picchi RMS {VREF_PK:.1f} dB, mediana {VREF_MED:.1f} dB, picco vero {picco_vero(voce):.1f} dBTP')

# ------------------------------------------------------------------ i suoni
suoni = [c for c in CUE['suoni'] if not str(c.get('nota', '')).startswith('#')]
mancanti = []
for c in suoni:
    fi = c['file']; fp = os.path.join(MUS, fi[8:]) if fi.startswith('@musica/') else (fi if os.path.isabs(fi) else os.path.join(AUD, fi))
    if not os.path.exists(fp): mancanti.append(fi)
if mancanti: print('MANCANO:', sorted(set(mancanti))); sys.exit(1)
if args.verifica:
    ts = sorted(c['t'] for c in suoni); print(f'{len(suoni)} suoni; durata {DUR} s')
    for a in range(0, int(DUR), 30): print(f'  {a:3d}-{a + 30:3d} s: ' + '#' * sum(a <= t < a + 30 for t in ts))
    fuori = [c for c in suoni if not (0 <= c['t'] < DUR)]; print('fuori dal film:', [(c['t'], c['file']) for c in fuori]); sys.exit(0)

sfx = np.zeros((N + SR * 4, 2), np.float32); sfx_letti = np.zeros((N + SR * 4, 2), np.float32)     # sfx: i colpi e gli effetti; sfx_letti: gli ambienti (non si abbassano parola per parola)
report = []
if not args.senza_suoni:
    for c in suoni:
        x = sorgente(c['file']); ss = int(c.get('ss', 0) * SR)
        dur = c.get('dur'); nd = int(dur * SR) if dur else len(x) - ss
        if ss >= len(x): print('ss oltre la fine:', c); continue
        if c.get('loop') or nd > len(x) - ss + 1:
            if not c.get('loop') and dur: print(f"  avviso: «{c['file']}» dura {len(x) / SR:.1f} s ma ne servono {dur} s dal secondo {c.get('ss', 0)}: si ripete")
            seg = ripeti(x[ss:], nd, c.get('cross', 0.6))
        else: seg = x[ss:ss + nd]
        seg = filtra(seg, c.get('lp'), c.get('hp'))
        ref = c.get('ref', 'picco'); L = livello(seg, ref)
        g = (VREF_MED if ref == 'medio' else VREF_PK) + c['gain_db'] - L
        if ref == 'medio':                                                    # un ambiente non deve avere picchi più forti di «max_db» dB sotto i picchi della voce
            Lpk = float(rms_finestre(seg).max()); g = min(g, VREF_PK + c.get('max_db', -15) - Lpk)
        seg = seg * np.float32(10 ** (g / 20))
        pk = float(np.abs(seg).max())
        pk_max = c.get('pk_max', -7.0 if c['gain_db'] >= -14 else -10.0)                              # il picco di un suono non supera quello della voce di più di «pk_max» dB (i clic, i fogli e i colpi hanno RMS bassa e picchi alti)
        lim = 10 ** ((VPK_DB + pk_max) / 20)
        if pk > lim: seg = seg * np.float32(lim / pk); g += 20 * math.log10(lim / pk); pk = lim
        if pk > 0.7: seg = seg * np.float32(0.7 / pk); g += 20 * math.log10(0.7 / pk)                 # nessun suono da solo arriva vicino a 0 dBFS
        seg = seg * fade(len(seg), c.get('fade_in', 0.01), c.get('fade_out', min(0.15, len(seg) / SR / 3)))[:, None]
        pan = c.get('pan', 0.0)
        if pan: seg = seg * np.array([min(1.0, 1 - pan), min(1.0, 1 + pan)], np.float32)
        a = int(round(c['t'] * SR))
        if a < 0: seg = seg[-a:]; a = 0
        n = min(len(seg), len(sfx) - a); (sfx_letti if ref == 'medio' and not c.get('abbassa') else sfx)[a:a + n] += seg[:n]
        report.append((c['t'], c['file'], round(g, 1), round(L, 1), 20 * math.log10(float(np.abs(seg).max()) + 1e-9) - VPK_DB))
    print(f'{len(suoni)} suoni mixati ({time.time() - T0:.0f} s)')
    if args.diag:
        print('suoni con il picco più vicino a quello della voce (dB rispetto ai picchi della voce):')
        for r in sorted(report, key=lambda r: -r[4])[:25]: print(f'  {r[0]:7.2f} s  {r[1]:28s} picco {r[4]:+5.1f} dB   guadagno {r[2]:+6.1f}')
    anomali = [r for r in report if abs(r[2]) > 30]
    if anomali: print('guadagni anomali (>30 dB):', anomali[:12])
sfx, sfx_letti = sfx[:N], sfx_letti[:N]

# ------------------------------------------------------------------ la musica
musica = np.zeros((N, 2), np.float32)
M = CUE.get('musica', {})
if M.get('segmenti') and not args.senza_musica:
    bed = np.zeros((N + SR * 4, 2), np.float32); attivo = np.zeros(N + SR * 4, bool)
    for s in M['segmenti']:
        x = sorgente(s['file']); ss = int(s.get('ss', 0) * SR); nd = int(s['dur'] * SR)
        seg = ripeti(x[ss:], nd, s.get('cross', 2.0)) if (len(x) - ss) < nd else x[ss:ss + nd]
        seg = filtra(seg, s.get('lp'), s.get('hp', 65))
        # livella piano il segmento (la musica ha tratti molto più forti di altri): guadagno lento verso la mediana, in parte (liv da 0 a 1)
        liv = s.get('liv', 0.6)
        if liv > 0:
            env = uniform_filter1d((seg.astype(np.float64) ** 2).mean(axis=1), size=int(3.0 * SR), mode='nearest')
            ed = 10 * np.log10(env + 1e-12); med = np.median(ed[ed > ed.max() - 35])
            gr = np.clip((med - ed) * liv, -9, 6); gr = uniform_filter1d(gr, size=int(2.0 * SR), mode='nearest')
            seg = (seg * (10 ** (gr / 20))[:, None]).astype(np.float32)
        seg = seg * fade(len(seg), s.get('fade_in', 2.0), s.get('fade_out', 3.0))[:, None]
        # ogni segmento sta «db» LU sotto la voce (LUFS di tutto il segmento) e non più di «db_p» LU sotto la voce NELLA BANDA DEL PARLATO (250 Hz–5 kHz):
        # gli archi hanno quasi tutta l'energia nei bassi e coprono poco la voce; il piano e gli accordi stanno proprio nella banda della voce e vanno tenuti più bassi
        g_pieno = LUFS_VOCE + s.get('db', M.get('db', -16)) - lufs(seg)
        g_parl = LUFS_VOCE_P + s.get('db_p', M.get('db_p', -21)) - lufs(banda_p(seg))
        g = min(g_pieno, g_parl); seg = seg * np.float32(10 ** (g / 20))
        print(f"  musica {os.path.basename(s['file'])} da {s['t']:.1f} s: guadagno {g:+.1f} dB ({'banda del parlato' if g_parl < g_pieno else 'livello pieno'}; pieno {g_pieno:+.1f}, parlato {g_parl:+.1f})")
        a = int(round(s['t'] * SR)); n = min(len(seg), len(bed) - a)
        bed[a:a + n] += seg[:n]; attivo[a:a + n] = True
    bed = bed[:N]; attivo = attivo[:N]
    # nelle pause della voce la musica sale di «pausa_db»
    att = (np.interp(np.arange(N) / SR, np.arange(len(rv)) * 0.025 + 0.025, (rv > VREF_MED - 18).astype(float))) if len(rv) else np.ones(N)
    lisc = np.copy(att); a_r, a_f = 1 - math.exp(-1 / (0.12 * SR)), 1 - math.exp(-1 / (0.7 * SR))
    lisc = signal.lfilter([a_r], [1, -(1 - a_r)], att)                            # sale in fretta quando la voce parla...
    lento = signal.lfilter([a_f], [1, -(1 - a_f)], att)                           # ...e scende piano quando smette (si prende il più alto dei due)
    parla = np.maximum(lisc, lento)
    musica = bed * (10 ** (M.get('pausa_db', 3.0) * (1 - np.clip(parla, 0, 1)) / 20))[:, None].astype(np.float32)
    print(f'musica: {len(M["segmenti"])} segmenti, {lufs(musica[attivo]):.1f} LUFS (voce {LUFS_VOCE:.1f})')

# ------------------------------------------------------------------ la voce prima di tutto
# Parola per parola (banda del parlato, 250 Hz–5 kHz) si misura quanto stanno sotto la voce i suoni e la musica. Dove una parola resterebbe troppo vicina
# (suoni: meno di «protezione.suoni» dB, musica: meno di «protezione.musica» dB) il fondo si abbassa quel tanto che manca, con una discesa morbida:
# i colpi un attimo intorno alla parola (6 ms prima, 8 dopo, discesa di 40 ms), la musica e gli ambienti piano (0,4–0,5 s prima e dopo, discesa di mezzo secondo).
P = CUE.get('protezione', {})
MARG_SFX, MARG_MUS = P.get('suoni', 9.5), P.get('musica', 13.0)
MAXD_SFX, MAXD_MUS = P.get('max_suoni', 12.0), P.get('max_musica', 9.0)
MARG_LET, MAXD_LET = P.get('letti', 14.0), P.get('max_letti', 8.0)               # gli ambienti si abbassano come la musica (piano, mezzo secondo prima e dopo)
if not args.senza_protezione:
    sfx0, musica0, letti0 = sfx, musica, sfx_letti; ds_tot = np.zeros(N); dm_tot = np.zeros(N); dl_tot = np.zeros(N); parole_duck = {}
    for giro in range(3):
        ms = margini(CUM_VOCE, cum_p(sfx + sfx_letti)); mm = margini(CUM_VOCE, cum_p(musica))
        ls = [(p[0], p[1], min(MAXD_SFX, MARG_SFX - m)) for p, m in zip(PAROLE, ms) if m is not None and m < MARG_SFX - 0.2]
        lm_ = [(p[0], p[1], min(MAXD_MUS, MARG_MUS - m)) for p, m in zip(PAROLE, mm) if m is not None and m < MARG_MUS - 0.2]
        ml = margini(CUM_VOCE, cum_p(sfx_letti))
        ll = [(p[0], p[1], min(MAXD_LET, MARG_LET - m)) for p, m in zip(PAROLE, ml) if m is not None and m < MARG_LET - 0.2]
        if giro == 0:
            for p, m in zip(PAROLE, ms):
                if m is not None and m < MARG_SFX: parole_duck[(round(p[0], 2), p[2])] = [round(MARG_SFX - m, 1), 0.0]
            for p, m in zip(PAROLE, mm):
                if m is not None and m < MARG_MUS: parole_duck.setdefault((round(p[0], 2), p[2]), [0.0, 0.0])[1] = round(MARG_MUS - m, 1)
        if not ls and not lm_ and not ll: break
        if ls: ds_tot += duck_env(ls, 0.06, 0.08, 0.04); sfx = (sfx0 * (10 ** (-ds_tot / 20))[:, None]).astype(np.float32)
        if lm_: dm_tot += duck_env(lm_, 0.5, 0.5, 0.5); musica = (musica0 * (10 ** (-dm_tot / 20))[:, None]).astype(np.float32)
        if ll: dl_tot += duck_env(ll, 0.4, 0.4, 0.4); sfx_letti = (letti0 * (10 ** (-dl_tot / 20))[:, None]).astype(np.float32)
    ms = margini(CUM_VOCE, cum_p(sfx + sfx_letti)); mm = margini(CUM_VOCE, cum_p(musica)); ml = margini(CUM_VOCE, cum_p(sfx_letti))
    def stat(m): m = np.array([q for q in m if q is not None]); return f'mediana {np.median(m):.1f}, 5° percentile {np.percentile(m, 5):.1f}, minimo {m.min():.1f} dB'
    print(f'protezione della voce: suoni abbassati su {sum(1 for v in parole_duck.values() if v[0] > 0)} parole (al massimo {ds_tot.max():.1f} dB, per {np.count_nonzero(ds_tot > 0.5) / SR:.1f} s), '
          f'musica su {sum(1 for v in parole_duck.values() if v[1] > 0)} parole (al massimo {dm_tot.max():.1f} dB, media {dm_tot.mean():.2f} dB, per {np.count_nonzero(dm_tot > 0.5) / SR:.0f} s)')
    print(f'  abbassamento della musica: oltre 3 dB per {np.count_nonzero(dm_tot > 3) / SR:.0f} s, oltre 6 dB per {np.count_nonzero(dm_tot > 6) / SR:.0f} s; dei suoni: oltre 3 dB per {np.count_nonzero(ds_tot > 3) / SR:.1f} s')
    print(f'  ambienti abbassati al massimo di {dl_tot.max():.1f} dB, oltre 3 dB per {np.count_nonzero(dl_tot > 3) / SR:.1f} s')
    print(f'  voce - suoni e ambienti (banda del parlato): {stat(ms)}\n  voce - ambienti da soli: {stat(ml)}\n  voce - musica (banda del parlato): {stat(mm)}')
    os.makedirs(os.path.join(LAV, 'work'), exist_ok=True)
    json.dump({f'{k[0]} {k[1]}': v for k, v in sorted(parole_duck.items())}, open(os.path.join(LAV, 'work', 'protezione.json'), 'w'), ensure_ascii=False, indent=0)
    if args.diag:
        voci = sorted([(v[0], k) for k, v in parole_duck.items() if v[0] > 0], reverse=True)[:25]
        print('parole con più abbassamento dei suoni (dB, parola, suoni vicini):')
        for need, (t, w) in voci:
            vic = [c for c in suoni if c['t'] - 0.3 <= t + 0.4 and c['t'] + (c.get('dur') or 3) + 0.5 >= t and c.get('ref') != 'medio' and not c.get('loop')]
            print(f'  {need:5.1f} dB  {t:7.2f} s  {w:14s} ' + '; '.join(f"{c['t']:.2f} {os.path.basename(c['file'])} ({c['gain_db']})" for c in sorted(vic, key=lambda c: abs(c['t'] - t))[:3]))
sfx_lim, gmin = limitatore(sfx + sfx_letti, 0.63)
print(f'bus dei suoni: picco {20 * np.log10(np.abs(sfx + sfx_letti).max() + 1e-9):.1f} dBFS prima del limitatore, riduzione massima {-20 * math.log10(gmin):.1f} dB')

# ------------------------------------------------------------------ il mix e il livello finale (-14 LUFS, picco vero a -1,5 dBTP)
mix = voce + sfx_lim + musica
lm0 = lufs(mix)
if args.stems:
    os.makedirs(os.path.join(LAV, 'work'), exist_ok=True)
    for nome, st in (('voce', voce), ('suoni', sfx_lim), ('musica', musica)): scrivi_wav(os.path.join(LAV, 'work', f'stem_{nome}.wav'), st)
    print('stem scritti in', os.path.join(LAV, 'work'))
g = TARGET_LUFS - lm0; soff = 10 ** (TARGET_TP / 20)
for giro in range(6):
    y, gm = limitatore(mix * np.float32(10 ** (g / 20)), soff)
    tp = picco_vero(y)
    if tp > TARGET_TP + 0.05:                                                # il picco vero è ancora sopra: soffitto più basso
        soff *= 10 ** (-(tp - TARGET_TP) / 20); continue
    l = lufs(y)
    if abs(l - TARGET_LUFS) < 0.05: break
    g += TARGET_LUFS - l
y = np.clip(y, -1, 1)
print(f'mix: {lm0:.1f} LUFS prima del livello finale, guadagno {g:+.2f} dB; dopo: {lufs(y):.2f} LUFS, picco vero {picco_vero(y):.2f} dBTP, riduzione massima del limitatore {-20 * math.log10(gm):.1f} dB')
y = y.astype(np.float32)
os.makedirs(args.out, exist_ok=True)
if args.prova:
    a, b = [float(v) for v in args.prova.split(':')]; ya = y[int(a * SR):int(b * SR)].copy()
    ya *= fade(len(ya), 0.02, 0.4)[:, None]
    out = os.path.join(args.out, f'prova_{int(a)}-{int(b)}.wav'); scrivi_wav(out, ya)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '1', '-i', out, '-c:a', 'aac', '-b:a', '256k', out[:-4] + '.m4a'], check=True)
    print(f'prova {a}-{b} s: {lufs(ya):.2f} LUFS, picco vero {picco_vero(ya):.2f} dBTP -> {out}')
else:
    out = os.path.join(args.out, 'mix.wav'); scrivi_wav(out, y)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '1', '-i', out, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', os.path.join(args.out, 'mix.m4a')], check=True)
    print(f'ok {out} ({len(y) / SR:.3f} s)')
print(f'fatto in {time.time() - T0:.0f} s')
