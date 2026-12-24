"""Gli effetti, i versi, i segnali e gli ambienti di Niumon Origini. Rumori e versi vengono da registrazioni vere CC0 (archivio FSD50K, da Freesound); i segnali da strumenti campionati.
   python effetti.py cartella_registrazioni/ uscita/"""
import sys, os, json, subprocess, tempfile, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample, stft, istft, fftconvolve
from banda import Brano, SR, maestro
CLIP, OUT = sys.argv[1], sys.argv[2]; USATI = {}
# --- attrezzi ---
_c = {}
def c(k, a=0.0, b=None):   # un pezzo di registrazione, dal secondo a al secondo b
    k = str(k); USATI[k] = 1
    if k not in _c: x, sr = sf.read(f'{CLIP}/{k}.wav', always_2d=True, dtype='float64'); x = x.mean(1); _c[k] = resample(x, int(len(x) * SR / sr)) if sr != SR else x
    x = _c[k]; return x[int(a * SR):int(b * SR) if b else None].copy()
def st(x, n): return resample(x, max(8, int(len(x) / 2 ** (n / 12)))) if n else x   # piu' acuto e piu' corto, o piu' grave e piu' lungo
def tempo(x, f):   # piu' svelto o piu' lento senza cambiare nota
    with tempfile.TemporaryDirectory() as T: sf.write(f'{T}/a.wav', x, SR, subtype='FLOAT'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{T}/a.wav', '-af', f'atempo={f}', f'{T}/b.wav'], check=True); return sf.read(f'{T}/b.wav')[0]
def hp(x, f): return sosfilt(butter(2, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, 'lp', fs=SR, output='sos'), x)
def bp(x, a, b): return sosfiltfilt(butter(3, [a, b], 'bp', fs=SR, output='sos'), x)
def sf_(x, a=0.003, r=0.04):   # attacco e coda sfumati
    x = x.copy(); a, r = min(int(a * SR), len(x) // 2), min(int(r * SR), len(x) // 2)
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r: x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x
def pulisci(x, q=20, su=2.2, giu=0.06):   # toglie il fruscio di fondo: ogni frequenza passa solo se supera il suo rumore abituale
    f, t, Z = stft(x, SR, nperseg=1024, noverlap=768); m = np.abs(Z); n = np.percentile(m, q, axis=1, keepdims=True) * su; g = np.clip((m - n) / (m + 1e-12), 0, 1) ** 0.8; k = np.ones((3, 5)) / 15; g = fftconvolve(g, k, 'same').clip(giu, 1); return istft(Z * g, SR, nperseg=1024, noverlap=768)[1][:len(x)]
def picco(x): return x / (np.abs(x).max() + 1e-9)
def mx(*v):   # (suono, quando, dB)
    v = [(q if isinstance(q, tuple) else (q, 0, 0)) for q in v]; v = [(p[0], p[1] if len(p) > 1 else 0, p[2] if len(p) > 2 else 0) for p in v]; n = max(int(t * SR) + len(x) for x, t, _ in v); o = np.zeros(n)
    for x, t, g in v: i = int(t * SR); o[i:i + len(x)] += sf_(picco(x), .0015, .014) * 10 ** (g / 20)   # mai tagli secchi
    return o
def eco(x, sec=1.4, quanto=0.35, tono=4200):   # riverbero di uno spazio aperto
    n = int(sec * SR); r = np.random.default_rng(5); h = r.standard_normal(n) * np.exp(-np.linspace(0, 6.5, n)); h = lp(hp(h, 180), tono); h[:int(.012 * SR)] = 0; h /= np.sqrt((h ** 2).sum()); y = np.concatenate([x, np.zeros(n - 1)]); return y + fftconvolve(x, h) * quanto
K = [butter(2, 60, 'hp', fs=SR, output='sos')]
def forza(x):   # quanto suona forte nel suo momento piu' forte (finestra di 100 ms, peso dell'orecchio)
    y = sosfilt(K[0], x); y = y + 0.6 * hp(y, 1800); n = int(.1 * SR); e = np.convolve(np.pad(y ** 2, (0, n)), np.ones(n) / n)[:len(y) + n]; return 10 * np.log10(e.max() + 1e-12)
def piatta(x): n = int(.1 * SR); e = np.convolve(np.pad(x ** 2, (0, n)), np.ones(n) / n)[:len(x) + n]; return 10 * np.log10(e.max() + 1e-12)
def a(x, dB):
    x = sosfilt(butter(4, 52, 'hp', fs=SR, output='sos'), x); x = x * 10 ** ((dB - max(forza(x), piatta(x) - 3.5)) / 20); m = np.abs(x).max(); return np.tanh(x / 0.93) * 0.93 if m > 0.93 else x
def suona(bpm, coda, *P):   # segnali con gli strumenti: (strumento, note, volume, ottava, pan)
    B = Brano('s', bpm, batt=1e9); 
    for i, p in enumerate(P):
        pr, note, lufs = p[:3]; o = p[3] if len(p) > 3 else 0; pan = p[4] if len(p) > 4 else 0; q = B.parte(f'{i}', pr, lufs, pan=pan, rev=p[5] if len(p) > 5 else 40, vel=p[6] if len(p) > 6 else 96, batteria=pr == 'dr', kit=48 if pr == 'dr' else 0); t = 0
        for w in note.split():
            n, _, d = w.partition(':'); d = float(d or .5)
            if n != 'r':
                for z in n.split('+'): q.suona(t, d * .95, int(z) if pr == 'dr' else __import__('banda').nota(z) + 12 * o, preciso=True)
            t += d
    return B.rendi(1, coda=coda)
def mono(x): return x.mean(1)
def corto(x, fine, r=.05): return sf_(x[:int(fine * SR)], .001, r)
def taglia_muto(x, db=-55):   # via il silenzio prima e dopo
    e = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); s = e.max() * 10 ** (db / 20); i = np.nonzero(e > s)[0]; return x[max(0, i[0] - 60):i[-1] + 200]

E = {}   # nome -> varianti
def ef(nome, dB, *v): E[nome] = [a(taglia_muto(sf_(x, .001, .02)), dB) for x in v]
# --- passi ---
ef('erba', -31, *[sf_(hp(c(48248, t - .015, t + .15), 160), .002, .08) for t in (.60, 1.05, 1.55, 3.62, 4.70)], *[sf_(hp(c(362249, t - .02, t + .14), 220), .002, .08) for t in (2.43, 3.98)])
ef('fruscio', -29, *[sf_(hp(c(411148, a_, b_), 250), .02, .07) for a_, b_ in ((.62, .80), (.83, 1.02), (1.10, 1.30), (1.33, 1.54), (1.65, 1.84), (1.86, 2.08))])
ef('terra', -30, *[sf_(hp(c(353799, t, t + .26), 90), .004, .12) for t in (.33, 1.33, 2.28, 3.25, 4.22, 5.20)])
ef('legno', -28, *[sf_(c(275252, t - .02, t + .24), .004, .12) for t in (.82, 1.39, 2.11, 2.76, 6.56)])
ef('pietra', -31, *[sf_(hp(c(431902, t - .015, t + .13), 120), .002, .07) for t in (1.715, 2.245, 2.80, 3.35)])
ef('acqua', -27, *[sf_(c(249911, t - .02, t + .24), .004, .12) for t in (1.41, 3.18, 4.62, 5.28, 5.94, 6.60)])
tz = (8.19, 9.02, 9.59, 11.36, 11.71, 12.50)
ef('zoccolo', -25, *[mx((sf_(lp(c(345656, t - .01, t + .10), 1500), .002, .04), 0, 0), (st(c(346695, .64, .80), 3), 0, -7), (hp(c(353799, 2.28, 2.44), 300), 0, -15)) for t in tz])
ef('zoccoloduro', -24, *[sf_(c(345656, t - .01, t + .105), .002, .05) for t in tz])
# --- corpo dell'eroe ---
panno = sf_(c(389170, .10, .46), .02, .12); erba1 = sf_(hp(c(411148, 1.10, 1.30), 250), .02, .08)
ef('salto', -27, mx((panno, 0, 0), (c(60030, .05, .28), .02, -9)))
ef('capriola', -23, mx((st(panno, -3), 0, 0), (st(c(60030, .03, .32), -5), .02, -4), (erba1, .16, -5), (lp(c(346694, .48, .70), 900), .22, -7)))
ef('atterra', -23, mx((c(346695, .62, .84), 0, 0), (sf_(c(353799, 2.28, 2.5), .003, .1), .01, -5)))
ef('ahi', -17, mx((st(c(71274, .08, .34), -3), 0, 0), (c(395361, .08, .32), 0, -7), (panno, .05, -9)))
ef('fruscio2', -26, sf_(hp(c(178615, .05, .52), 300), .03, .2))
E['fruscia'] = E.pop('fruscio2')   # accovacciarsi: 'fruscio' e' gia' il passo nell'erba alta
# --- lanci e gusci ---
ef('lancio', -24, mx((st(c(395368, .02, .22), -4), 0, 0), (st(c(60030, .05, .30), 2), .01, -4)))
ef('tonfo', -22, mx((c(399577, .62, 1.10), 0, 0), (st(c(168861, 7.27, 7.40), -9), .06, -3)))
ef('legnetto', -25, mx((c(406278, 0, .22), 0, 0), (sf_(hp(c(48248, .59, .75), 200), .002, .08), .01, -8)), mx((st(c(406275, 0, .25), 2), 0, 0), (sf_(hp(c(48248, 1.54, 1.70), 200), .002, .08), .01, -8)))
ef('rimbalza', -20, mx((st(c(406270, 0, .3), 4), 0, 0), (c(395361, .1, .3), 0, -8), (mono(suona(240, .3, (12, 'G4:.25 Eb4:.25 B3:.5', -20))), .03, -5)))
ef('chiude', -21, mx((st(c(369988, 2.72, 2.95), 6), 0, 0), (c(406275, 0, .2), .02, -3), (st(c(398513, .03, .17), -4), .03, -10)))
ef('scossone', -22, mx((st(c(406278, 0, .2), -4), 0, 0), (c(398513, .02, .2), .03, -7), (mono(suona(200, .3, (108, 'D4:.3', -20))), 0, -8)))
ef('rotto', -18, mx((c(183453, .05, .36), 0, 0), (hp(c(434143, 3.47, 3.70), 170), .03, -3), (st(c(354095, .05, .4), -2), .06, -8)))
gl = lambda note, pr=46, v=-20, b=60: mono(suona(b, .7, (pr, note, v)))
su = ' '.join(f'{n}:.032' for n in 'D4 F#4 A4 B4 D5 F#5 A5 B5 D6 F#6 A6 D7'.split()); giu = ' '.join(reversed(su.split()))
ef('presa', -20, mx((gl(su), 0, 0), (gl(su, 9), .03, -7), (st(c(60030, .03, .3), -3)[::-1], .05, -6)))
ef('apre', -20, mx((hp(c(434143, 2.09, 2.29), 170), 0, 0), (gl(su, 46), .02, -5), (corto(c(399234, 1.2, 2.6), 1.0, .7), .05, -14)))
ef('rientra', -21, mx((gl(giu, 46), 0, 0), (hp(c(434143, .68, .87), 170), .34, -3), (c(60030, .03, .3)[::-1], .06, -8)))
# --- mosse dei sette tipi ---
ef('tiroFuoco', -19, mx((sf_(c(244926, .22, 1.35), .03, .7), 0, 0), (sf_(c(424383, 4.64, 5.05), .01, .25), 0, -6)))
ef('tiroAcqua', -20, mx((sf_(c(404829, .03, .72), .004, .35), 0, 0), (sf_(c(395280, 2.76, 3.3), .02, .3), .08, -8), (st(c(60030, .05, .3), -4), 0, -9)))
ef('tiroErba', -21, mx((sf_(hp(c(411070, 6.31, 6.66), 300), .02, .18), 0, 0), (sf_(hp(c(411070, 1.92, 2.2), 300), .02, .14), .16, -3), (c(395368, .02, .2), .03, -6)))
ef('tiroTerra', -18, mx((sf_(c(132929, 5.18, 5.62), .005, .2), .05, -2), (sf_(st(c(94185, 0, .7), 2), .002, .4), 0, 0), (sf_(c(353799, 2.28, 2.6), .003, .15), .02, -7)))
ef('tiroVento', -21, mx((sf_(st(c(60028, .55, .95), -5), .04, .2), 0, 0), (sf_(hp(c(379468, .5, 1.4), 350), .15, .5), 0, -5)))
ef('tiroOmbra', -20, mx((sf_(st(c(10342, .17, 1.15), -4), .02, .6), 0, 0), (sf_(c(10343, 4.45, 5.05), .3, .1), 0, -6)))
ef('tiroLuce', -21, mx((sf_(st(c(349201, .11, 1.0), 6), .003, .5), 0, 0), (sf_(c(399234, .9, 2.0), .05, .7), .02, -5)))
ef('tiroNeutro', -20, sf_(c(395361, .07, .55), .003, .25))
ef('prepara', -23, mx((sf_(c(208824, 1.50, 2.25), .08, .12), 0, 0), (sf_(st(c(10343, 4.3, 5.0), 5), .3, .08), 0, -11)))
# --- colpi ---
pugno = c(71274, .085, .36); botta = sf_(c(94185, 0, .55), .001, .35)
ef('colpo', -16.5, mx((pugno, 0, 0), (c(395361, .08, .3), 0, -6)), mx((st(pugno, -2), 0, 0), (c(395361, .08, .3), 0, -7)), mx((st(pugno, 1.5), 0, 0), (c(395356, .03, .25), 0, -9)))
ef('debole', -21, mx((lp(c(187136, .355, .56), 1100), 0, 0), (lp(pugno, 700), 0, -4)))
ef('forte', -14.5, mx((pugno, 0, 0), (sf_(c(413219, .655, 1.35), .001, .3), 0, -2), (botta, 0, -5)))
ef('critico', -14, mx((pugno, 0, 0), (sf_(c(413219, .655, 1.35), .001, .3), 0, -3), (sf_(st(c(386114, 0, .45), 7), .001, .25), .01, -8), (corto(c(404477, .13, .5), .35, .2), .04, -10), (botta, 0, -5)))
ef('botto', -15, mx((sf_(c(94185, 0, 1.1), .001, .5), 0, 0), (pugno, 0, -5)))
ef('schianto', -14, mx((sf_(c(132929, 0, 1.2), .001, .5), 0, 0), (sf_(c(132929, 5.18, 5.7), .02, .3), .35, -7), (st(c(346692, .47, .8), -3), 0, -3)))
ef('schivata', -21, mx((c(60030, .04, .3), 0, 0), (st(panno, 2), .03, -7)))
ef('scatto', -21, mx((sf_(c(60028, .57, .95), .02, .15), 0, 0), (sf_(c(353799, 2.28, 2.55), .003, .12), 0, -5)))
ef('frusta', -18, mx((sf_(st(c(75542, .02, .4), 3), .02, .1), 0, -2), (c(400653, .37, .47), .20, 0), (st(c(395368, .02, .22), 2), .08, -4)))
ef('ruggito', -14.5, eco(mx((sf_(bp(st(c(320345, 2.98, 5.2), -3), 60, 5200), .04, .7), 0, 0), (sf_(pulisci(st(c(263488, 1.2, 3.4), -9)), .1, .8), .05, -4), (sf_(st(c(69571, 16.68, 17.6), -2), .05, .4), .1, -6)), 1.8, .3, 3000)[:int(3.6 * SR)])
# --- secondo atto: il corno, le ali grandi, la montagna che si sveglia ---
ef('corno', -13.5, sf_(mx((sf_(lp(c(328541, .02, 9.5), 5200), .03, 3.5), 0, 0), (sf_(lp(st(c(375063, .3, 3.4), -4), 2600), .25, 1.4), .02, -9)), .01, 2.5)[:int(8.0 * SR)])
ef('colpoala', -19, *[sf_(lp(st(c(k, q, .7), n), 3800), .012, .16) for k, q, n in ((244979, .075, -5), (244976, 0, -6), (244979, .075, -7))])
ef('terremoto', -15, mx((sf_(lp(c(234736, 1.2, 9.2), 900), 1.4, 3.2), 0, 0), (sf_(lp(st(c(431390, .1, 2.05), -5), 600), .8, .6), .3, -5), (sf_(lp(c(132929, 2.2, 6.6), 3400), .9, 1.6), 1.6, -9)))
# --- raccolta e lavoro ---
ef('mastica', -23, mx((c(405629, 2.65, 2.86), 0, 0), (c(405629, .56, .74), .24, -2), (c(405629, 2.78, 2.99), .50, -3), (c(405629, 4.27, 4.36), .74, -4)))
ef('cristallo', -20, mx((st(c(404477, .13, .55), 2), 0, 0), (sf_(st(c(386106, 0, .7), 9), .001, .5), 0, -8), (sf_(c(399234, 2.6, 3.4), .03, .6), .04, -10), (c(406278, 0, .1), 0, -9)))
ef('coglie', -23, mx((c(354095, .06, .34), 0, 0), (sf_(hp(c(411070, 2.24, 2.5), 400), .02, .14), .03, -5)))
ef('martello', -20, *[sf_(c(154465, t - .008, t + .26), .001, .16) for t in (.812, 1.462, 2.77, 4.67)])
ef('fabbrica', -19, mx((c(154465, .805, 1.0), 0, 0), (c(154465, 1.455, 1.65), .17, -1), (mono(suona(120, .8, (9, 'r:.72 D6:.16 A6:.6', -20), (108, 'r:.72 D5:.16 A5:.6', -23))), 0, -3)))
ef('scrive', -27, mx((c(46624, 8.2, 8.37), 0, 0), (c(46624, 8.52, 8.82), .19, -1), (c(46624, 9.10, 9.30), .52, 0), (c(46624, 3.76, 3.86), .76, -3)))
# --- uccelli e gufo: richiami staccati, sparsi a caso dal gioco (un giro lungo farebbe sentire sempre lo stesso trillo) ---
_u = {k: pulisci(hp(c(k), 1500), 25, 1.9, .03) for k in (391277, 379249, 379246, 427085)}; tr = lambda k, a_, b_, s=0: sf_(st(_u[k][int(a_ * SR):int(b_ * SR)], s), .02, .08)
ef('canto', -29, tr(391277, 6.42, 7.35), tr(391277, 4.44, 5.33), tr(391277, 2.0, 2.5), tr(391277, .92, 1.27), tr(379249, .18, .55), tr(379249, 1.58, 2.18), tr(379246, .35, 1.02), tr(427085, 20.36, 21.62), tr(427085, 12.85, 13.38), tr(391277, 7.3, 8.58, -2))
ef('gufo', -28, eco(bp(pulisci(c(398734, 1.05, 3.45), 25), 170, 1600), 1.2, .3)[:int(3.0 * SR)])
# --- versi delle sedici creature ---
V = {}
def verso(id, dB, *v): V[id] = [a(taglia_muto(sf_(x, .004, .06), -46), dB) for x in v]
volpe = c(194301, .10, .56); bol = lambda t, s=0: st(bp(c(239044, t, t + .35), 300, 4000), s)
verso('fiammino', -20, mx((st(volpe, 6), 0, 0), (st(volpe, 7.5), .24, -2)), mx((st(volpe, 7), 0, 0)))
verso('volpe', -18.5, mx((st(volpe, .5), 0, 0), (st(volpe, 1.5), .36, -3)), mx((st(volpe, 0), 0, 0)))
gu = c(118970, 1.64, 2.24); verso('foglia', -20, st(gu, 4), mx((st(c(118970, .22, .60), 5), 0, 0), (st(gu, 5), .22, -1)))
gab = c(75195, .13, .74); verso('gocciolo', -20.5, mx((st(gab, 5), 0, 0), (bol(16.44, 5), .22, -7)), mx((st(gab, 6.5)[:int(.28 * SR)], 0, 0), (bol(12.15, 6), .12, -6)))
mi = c(64005, .03, .50); verso('orecchiotto', -21.5, mx((st(mi, 11), 0, 0), (st(mi, 12.5), .17, -2)), st(mi, 11.5))
uc = lambda p, q: hp(c(266832, p, q), 1400); verso('piumotto', -21.5, st(uc(1.20, 1.74), -5), st(uc(1.95, 2.24), -4))
ra = c(361117, .04, .37); verso('fungolo', -20, mx((st(ra, -5), 0, 0), (st(c(251938, 0, .4), -1), .05, -7), (hp(c(178615, .1, .4), 1500), .28, -16)), st(ra, -3))
gufo = bp(pulisci(c(398734, 1.0, 3.6), 25), 180, 1500); verso('fumino', -20.5, mx((st(gufo[int(.14 * SR):int(.24 * SR)], 4), 0, -3), (st(gufo[int(.42 * SR):int(.84 * SR)], 4), .14, 0), (sf_(lp(c(431980, .6, 1.3), 1800), .1, .3), 0, -13)), mx((st(gufo[int(.42 * SR):int(.84 * SR)], 5), 0, 0), (sf_(lp(c(431980, .6, 1.2), 1800), .1, .3), 0, -13)))
fan = c(431980, .42, 2.2); verso('spettrino', -21, eco(mx((sf_(st(fan, 7), .08, .5), 0, 0), (sf_(st(c(10339, .03, 1.0), 6), .01, .5), 0, -9)), .8, .25)[:int(1.5 * SR)], eco(mx((sf_(st(fan, 9), .08, .4), 0, 0)), .8, .25)[:int(1.2 * SR)])
ga = c(64015, .05, .70); verso('gattombra', -19.5, eco(mx((st(ga, -5), 0, 0), (sf_(st(c(10342, .17, .8), 0), .05, .4), 0, -13)), .7, .2)[:int(1.4 * SR)], eco(st(c(64013, .06, .62), -4), .7, .2)[:int(1.2 * SR)])
ri = pulisci(c(261149, 2.30, 3.45), 15); verso('carbonchio', -19, mx((sf_(st(ri, 5), .03, .2), 0, 0), (c(398513, .02, .2), .06, -9), (st(c(406278, 0, .2), -5), .1, -8)), mx((sf_(st(ri[:int(.6 * SR)], 7), .03, .15), 0, 0), (c(398513, .02, .2), .02, -9)))
mu = c(233134, .80, 2.12); sb = c(397236, 1.95, 2.36); verso('zollacorno', -17.5, mx((tempo(st(mu, -6), 1.45), .18, 0), (st(sb, -4), 0, -5)), mx((st(sb, -5), 0, 0), (st(c(397236, .43, .86), -5), .42, -3)))
verso('pinnotto', -20.5, mx((st(gab, 1)[:int(.42 * SR)], 0, 0), (sf_(c(53265, 1.92, 2.34), .02, .1), .05, -8), (bol(16.95, 2), .16, -7)), mx((sf_(st(c(53265, 3.22, 3.56), -2), .02, .1), 0, -2), (bol(12.42, 3), .06, 0)))
ins = hp(c(390733, .78, .95), 900); cel = lambda n, b=120: mono(suona(b, .9, (8, n, -20), (10, n, -24))); verso('lanternino', -21.5, mx((cel('E6:.14 B6:.14 G6:.5'), 0, 0), (sf_(ins, .01, .05), 0, -11), (sf_(ins, .01, .05), .14, -12)), mx((cel('B5:.14 E6:.5'), 0, 0), (sf_(ins, .01, .05), 0, -12)))
al = pulisci(hp(c(263488, 1.0, 3.6), 500), 12, 2.6, .02); al2 = pulisci(hp(c(263487, .85, 3.0), 500), 12, 2.6, .02)
verso('cervento', -19, eco(mx((sf_(tempo(st(al, 1), 1.45), .08, .4), 0, 0), (sf_(hp(c(379468, .5, 1.6), 500), .3, .6), 0, -16)), 1.3, .3)[:int(2.3 * SR)], eco(sf_(tempo(st(al2, 2), 1.5), .08, .35), 1.2, .3)[:int(1.9 * SR)])
coro = mono(suona(60, 1.6, (52, 'D4+A4+D5+F#5:1.6', -20, 0, 0, 90), (14, 'D5:2', -27, 0, 0, 90)))
verso('bramaluce', -17, eco(mx((sf_(st(al, -5), .1, .6), 0, 0), (sf_(st(al, -4.8), .1, .6), .06, -5), (sf_(coro, .3, 1.0), .1, -8)), 2.2, .4)[:int(4.0 * SR)], eco(mx((sf_(st(al2, -5), .1, .6), 0, 0), (sf_(coro, .3, 1.0), .1, -9)), 2.0, .4)[:int(3.4 * SR)])

# --- le evoluzioni e i due grandi del secondo atto ---
leo = c(223978, 7.05, 8.75); verso('soffileone', -18, mx((st(leo, 4), 0, 0), (sf_(hp(c(431980, .6, 1.5), 700), .15, .5), .1, -17)), mx((st(c(223978, 10.5, 12.05), 4.5), 0, 0)))
nit = pulisci(hp(c(347036, 1.28, 3.30), 380), 18); verso('cavallone', -18.5, mx((st(nit, -1), 0, 0), (bol(16.44, -3), .1, -9), (bol(12.42, -5), .75, -8)), mx((st(nit[:int(1.1 * SR)], .5), 0, 0), (bol(12.15, -4), .1, -8)))
fa = pulisci(hp(c(319619, .42, .95), 700), 15); fb = pulisci(hp(c(319619, 1.32, 1.86), 700), 15); verso('aliseo', -18, eco(mx((sf_(st(fa, -7), .02, .25), 0, 0), (sf_(st(fb, -8), .02, .3), .62, -3)), 1.6, .35)[:int(2.6 * SR)], eco(sf_(st(fb, -6), .02, .25), 1.4, .35)[:int(1.8 * SR)])
ulu = pulisci(hp(c(155310, .32, 2.62), 300), 20); can = lambda n, f=1.0: sf_(lp(st(ulu, n), 2600), .5, 1.6); verso('niu', -15.5, eco(mx((can(-17), 0, 0), (can(-29)[:int(6 * SR)], .15, -5), (sf_(coro, .5, 1.0), .3, -13)), 2.8, .5, 2600)[:int(8.5 * SR)], eco(mx((can(-14), 0, 0), (can(-26)[:int(5 * SR)], .1, -6)), 2.6, .5, 2600)[:int(7.0 * SR)])

# --- segnali (stereo, con gli strumenti) ---
S = {}
def se(nome, lufs, x, fine=None, muto=-52):
    x = x if x.ndim == 2 else np.stack([x, x], 1); x = x[:int(fine * SR)] if fine else x; y = taglia_muto(x, muto); r = min(int(.12 * SR), len(y) // 3); y = y.copy(); y[-r:] *= np.cos(np.linspace(0, np.pi / 2, r))[:, None] ** 2; g = 10 ** ((lufs - forza(y.mean(1))) / 20); y = y * g; m = np.abs(y).max(); S[nome] = [np.tanh(y / .93) * .93 if m > .93 else y]
def st2(x, t, y, dB):   # aggiunge una registrazione (mono) dentro un segnale stereo
    y = picco(y) * 10 ** (dB / 20) * np.abs(x).max(); i = int(t * SR); n = max(len(x), i + len(y)); o = np.zeros((n, 2)); o[:len(x)] += x; o[i:i + len(y)] += y[:, None]; return o
KAL, MAR, GLO, CEL, CAR, ARP, FLA, OCA, TRO, COR, OTT, ARC, VIO, PIZ, TIM, XIL = 108, 12, 9, 8, 10, 46, 73, 79, 56, 60, 61, 49, 48, 45, 47, 13
se('tasto', -29, suona(120, .12, (KAL, 'G5:.1', -20)), .16); se('passa', -33, suona(120, .1, (115, 'C6:.06', -20)), .09); se('conferma', -25, suona(120, .35, (KAL, 'G5:.13 D6:.3', -20), (MAR, 'G4:.13 D5:.3', -26))); se('annulla', -26, suona(120, .3, (KAL, 'D5:.13 G4:.3', -20), (MAR, 'D4:.13 G3:.3', -26)))
se('no', -25, suona(120, .2, (MAR, 'C4+C#4:.16 r:.04 C4+C#4:.24', -20), (70, 'C3:.12 r:.08 C3:.18', -27)), .45); se('voce', -30, suona(120, .06, (OCA, 'A4:.09', -20, 0, 0, 5)), .075)
se('apriMenu', -24, st2(suona(120, .5, (KAL, 'D5:.12 A5:.12 D6:.4', -20), (ARP, 'D4:.12 A4:.12 D5:.4', -25)), 0, sf_(c(332112, 1.12, 1.34), .02, .1), -7))
se('turno', -26, suona(120, .5, (KAL, 'A5:.16 E6:.5', -20), (CEL, 'A5:.16 E6:.5', -26))); se('buona', -23, suona(120, .6, (GLO, 'D6:.14 A6:.5', -20), (KAL, 'D5:.14 A5:.5', -23)))
se('perfetta', -20, st2(suona(120, 1.0, (GLO, 'D6:.12 F#6:.12 A6:.12 D7:.8', -20), (CEL, 'D6:.12 F#6:.12 A6:.12 D7:.8', -24), (ARP, 'D5:.12 F#5:.12 A5:.12 D6:.8', -23)), .1, sf_(c(399234, 1.6, 2.6), .1, .7), -12), 1.3)
se('avviso', -23, suona(120, .4, (115, 'G5:.14 r:.06 G5:.14', -22), (XIL, 'E6:.14 r:.06 E6:.3', -21), (PIZ, 'E5:.14 r:.06 E5:.3', -23)), .7)
se('allerta', -18, suona(120, .6, (PIZ, 'B4+F5:.14 C5+F#5+B5:.5', -19), (XIL, 'B5:.14 F#6:.4', -21), (VIO, 'r:.14 C6+F#6:.35', -24), (55, 'r:.14 C4:.3', -28)), .9)
se('schiena', -20, st2(suona(120, .7, (GLO, 'B5:.12 E6:.12 B6:.6', -20), (PIZ, 'B4:.12 E5:.12 B5:.4', -22)), 0, c(406270, 0, .2), -8))
se('sale', -22, suona(120, .5, (80, 'D5:.09 F#5:.09 A5:.09 D6:.09 F#6:.3', -23), (GLO, 'D5:.09 F#5:.09 A5:.09 D6:.09 F#6:.4', -21))); se('scende', -23, suona(120, .4, (80, 'A5:.09 F5:.09 D5:.09 B4:.09 G#4:.3', -23), (MAR, 'A4:.09 F4:.09 D4:.09 B3:.09 G#3:.4', -20)))
se('stato', -22, st2(suona(120, .7, (11, 'E5:.11 Eb5:.11 D5:.11 C#5:.6', -20), (CEL, 'E6:.11 Eb6:.11 D6:.11 C#6:.5', -25)), 0, bol(12.15, -2), -9))
se('lumino', -21, st2(suona(120, 1.0, (CAR, 'A5:.8', -20), (GLO, 'A5:.06 A6:.7', -25), (CEL, 'E6:.7', -28)), 0, sf_(c(60030, .05, .3), .02, .1), -16), 1.1)
se('luce', -20, st2(suona(100, 2.0, (ARP, 'D4:.1 A4:.1 D5:.1 F#5:.1 A5:.1 D6:.1 F#6:1.4', -21), (CEL, 'r:.4 A6:.2 D7:1.2', -25)), 0, sf_(c(399234, .55, 3.0), .05, 1.4), -5), 2.8)
se('stordito', -23, suona(150, .8, (CEL, ' '.join('E6:.18 G#6:.18 A#6:.18 G#6:.18'.split() * 3), -20), (CAR, ' '.join('E5:.36 A#5:.36'.split() * 3), -24)), 1.6)
se('cura', -20, st2(suona(120, 1.2, (ARP, 'G4:.13 B4:.13 D5:.13 G5:.13 B5:.13 D6:1.0', -20), (GLO, 'r:.26 D6:.13 G6:.13 B6:1.0', -24), (VIO, 'G4+B4+D5:1.4', -28)), 0, sf_(st(c(349201, .11, 1.6), 3), .003, .8), -9), 2.0)
se('richiamo', -19, suona(100, 1.6, (OCA, 'D5:.34 A5:.26 D6:1.1', -19, 0, 0, 90), (COR, 'D4:.34 A4:.26 D5:1.1', -25, 0, 0, 90)), 2.4)
se('ko', -20, st2(suona(120, .8, (MAR, 'E5:.16 C5:.16 A4:.16 F4:.16 D4:.6', -20), (70, 'E4:.16 C4:.16 A3:.16 F3:.16 D3:.6', -22), (PIZ, 'r:.64 D3:.5', -22)), .42, st(c(346694, .47, .78), -2), -4))
# motivi brevi: riprendono tutti le prime note del tema (la re mi fa#)
se('preso', -17.5, suona(150, 1.5, (TRO, 'A4:.33 D5:.33 E5:.34 F#5:.5 E5:.25 F#5:.25 A5:1.6', -20), (GLO, 'A5:.33 D6:.33 E6:.34 F#6:.5 E6:.25 F#6:.25 A6:1.4', -24, 0, .3), (COR, 'F#4+A4:.33 r:.67 G4+B4:.5 r:.5 F#4+A4+D5:1.6', -23), (VIO, 'D4+F#4:1 G4+B4:1 D4+F#4+A4+D5:1.7', -25), (PIZ, 'D3:.5 r:.5 G3:.5 A3:.5 D3:1', -23), ('dr', '38:.33 38:.33 38:.34 38:.5 38:.25 38:.25 49:1', -29), (ARP, 'r:2 D5:.1 F#5:.1 A5:.1 D6:.1 F#6:.1 A6:1', -25, 0, -.3)), 3.0)
se('livello', -19, suona(140, 1.2, (TRO, 'G4:.25 B4:.25 D5:.25 G5:1', -21), (GLO, 'G5:.25 B5:.25 D6:.25 G6:1', -22, 0, .2), (VIO, 'r:.75 G4+B4+D5:1.1', -25), (ARP, 'G4:.12 B4:.13 D5:.12 G5:.13 B5:.12 D6:.13 G6:1', -23, 0, -.2)), 1.9)
se('vittoria', -17, suona(138, 2.2, (TRO, 'A4:.5 D5:.5 E5:.5 F#5:1 D5:.5 G5:.5 F#5:.5 E5:1 G5:.5 F#5:.5 A5:2.4', -20), (COR, 'F#4:1.5 A4:1.5 B4:1 C#5:1 C#5:1 D5:2.4', -22), (VIO, 'D4+F#4+A4:3 G4+B4+D5:1 E4+A4+C#5:2 F#4+A4+D5:2.4', -23), (PIZ, 'D3:.5 A3:.5 D3:.5 D3:.5 A3:.5 D3:.5 G3:.5 D3:.5 A3:.5 E3:.5 A3:.5 C#4:.5 D3:1', -23), (TIM, 'D3:1 r:2 G2:1 A2:.5 A2:.5 A2:.25 A2:.25 A2:.25 A2:.25 D3:1.5', -26), (GLO, 'r:6 A5:.12 D6:.13 F#6:.12 A6:1', -26, 0, .3), ('dr', '49:1 38:.5 38:.5 38:.5 38:.5 38:.5 38:.5 38:.25 38:.25 38:.25 38:.25 38:.25 38:.25 38:.25 38:.25 49:1', -29)), 5.4)
se('grado', -18, suona(132, 1.8, (OTT, 'D4+F#4+A4:.33 D4+F#4+A4:.33 D4+F#4+A4:.34 E4+G4+B4:.5 E4+A4+C#5:.5 F#4+A4+D5:2', -21), (TRO, 'A4:.33 A4:.33 A4:.34 B4:.5 C#5:.5 D5:2', -21), (GLO, 'r:2 D6:.12 F#6:.13 A6:.12 D7:1.4', -24, 0, .3), (TIM, 'D3:.33 D3:.33 D3:.34 G2:.5 A2:.5 D3:1.4', -25), ('dr', 'r:2 49:1.5', -29)), 3.0)
se('fanfara', -16.5, suona(112, 2.8, (TRO, 'A4:1 D5:.75 E5:.25 F#5:1 E5:.5 F#5:.5 G5:1 F#5:.5 G5:.5 A5:3', -20), (OTT, 'D4+F#4:1 F#4+A4:1 A4+D5:1 A4+C#5:1 B4+D5:1 C#5+E5:1 D5+F#5:3', -22), (COR, 'D4:1 D4:1 F#4:1 E4:1 G4:1 A4:1 A4:3', -23), (VIO, 'D5+F#5:1 D5+A5:1 F#5+A5:1 E5+A5:1 G5+B5:1 G5+C#6:1 F#5+A5+D6:3', -23), (43, 'D3:1 D3:1 B2:1 A2:1 G2:1 A2:1 D2:3', -23), (TIM, 'D3:1 r:.5 D3:.25 D3:.25 D3:1 A2:1 G2:1 A2:.25 A2:.25 A2:.25 A2:.25 D3:2', -25), (GLO, 'r:6 D6:.12 F#6:.13 A6:.12 D7:.13 F#7:1.5', -27, 0, .35), ('dr', '49:2 r:4 49:3', -29)), 7.0)
se('missione', -21, suona(116, 1.4, (FLA, 'A4:.25 D5:.25 E5:.25 A5:1.2', -20, 1), (ARP, 'D4:.25 A4:.25 D5:.25 F#5:.25 A5:1', -21, 0, -.2), (CEL, 'r:1 D6:.25 A6:.9', -26, 0, .3)), 2.3)
se('luogo', -20.5, st2(suona(84, 2.6, (FLA, 'r:.25 B4:.35 D5:.35 F#5:.35 A5:1.7', -21, 1), (VIO, 'G3+D4+B4:1.3 D4+F#4+A4:2.0', -22), (ARP, 'G3:.11 B3:.11 D4:.11 F#4:.11 B4:.11 D5:.11 F#5:.12 A5:.52 D4:.11 A4:.11 D5:.11 F#5:.11 A5:1.2', -22, 0, -.25), (CEL, 'r:1.6 D6:.2 A6:1.3', -27, 0, .3)), .2, sf_(c(399234, .6, 3.0), .4, 1.6), -15), 4.4)
se('riposo', -21, suona(72, 2.4, (CAR, 'F#5:.5 E5:.5 D5:1 A4:.5 B4:.5 D5:2', -20, 1), (ARP, 'D4:.25 A4:.25 D5:.25 F#5:.25 G4:.25 B4:.25 D5:.25 G5:.25 A4:.25 C#5:.25 E5:.25 G5:.25 D4:.25 A4:.25 D5:1.4', -24, 0, -.2), (ARC, 'F#4+A4:1 G4+B4:1 E4+G4:1 F#4+A4:2', -28)), 5.6)
se('evolve', -17, st2(suona(120, 2.6, (VIO, ' '.join(f'{n}:.125' for n in 'D4 F#4 D4 F#4 E4 G4 E4 G4 F#4 A4 F#4 A4 G4 B4 G4 B4 A4 C#5 A4 C#5 B4 D5 B4 D5 C#5 E5 C#5 E5 D5 F#5 D5 F#5'.split()) + ' F#5+A5+D6:2.6', -21), (CEL, ' '.join(f'{n}:.25' for n in 'D5 A5 E5 B5 F#5 C#6 G5 D6 A5 E6 B5 F#6 C#6 G6 D6 A6'.split()) + ' D7:2', -23), (COR, 'D4:1 E4:1 G4:1 A4:1 D5:2.6', -23), (TRO, 'r:4 A4:.16 D5:.17 F#5:.17 A5:2.2', -21), (OTT, 'r:4 D4+F#4+A4:2.6', -23), (TIM, 'r:2 ' + 'A2:.125 ' * 16 + 'D3:2', -25), ('dr', 'r:4 49:2', -27)), 1.95, sf_(c(399234, .55, 3.2), .05, 1.6), -9), 5.2)

# --- ambienti: giri senza cucitura ---
A = {}
def am(nome, dB, x, sf_giro=1.2, kb=64):
    F = int(sf_giro * SR); y = x[F:].copy(); k = np.linspace(0, np.pi / 2, F); y[-F:] = y[-F:] * np.cos(k) + x[:F] * np.sin(k); e = 10 * np.log10((sosfilt(K[0], y) ** 2).mean() + 1e-12); y = y * 10 ** ((dB - e) / 20); A[nome] = (np.concatenate([y, y[:int(.3 * SR)]]), len(y) / SR, kb)
am('bosco', -34, hp(c(427085, .3, 23.6), 900)); am('grilli', -37, bp(c(424871, .2, 11.3), 2200, 12000)); am('grilli2', -39, bp(c(403294, .3, 10.6), 2500, 12000), .4)
am('onde', -33, lp(hp(c(54514, .5, 21.0), 90), 7000), 2.0); am('vento', -33, lp(hp(c(380941, 9.6, 19.0), 60), 5000), 2.2); am('brezza', -34, hp(pulisci(c(337692, .3, 7.0), 5, .8, .3), 60), 1.8); am('pioggia', -30, hp(c(338372, .3, 10.5), 120), 1.5, 80); am('fuoco', -31, hp(c(370938, .5, 16.5), 90), 1.0); am('rane', -38, bp(c(414659, .5, 18.8), 700, 9000), 1.0)
am('cascata', -31, lp(hp(c(352903, .1, 11.8), 70), 8500), 1.8)

# --- uscita: due nastri (rumori e versi in mono, segnali in stereo) con un colpetto d'inizio per ritrovare i tempi esatti ---
os.makedirs(OUT, exist_ok=True); IND = {'rumori': {}, 'versi': {}, 'segnali': {}, 'ambienti': {}}
def nastro(nome, gruppi, canali, kb):
    t = .5; pz = []; cl = np.zeros(int(.004 * SR)); cl[:] = np.sin(np.linspace(0, np.pi * 8, len(cl))) * .9; pz.append((cl, .1))
    for g, D in gruppi:
        for n, vv in D.items():
            IND[g][n] = []
            for x in vv: IND[g][n].append([round(t, 4), round(len(x) / SR, 3)]); pz.append((x, t)); t += len(x) / SR + .09
    y = np.zeros((int((t + .3) * SR), canali))
    for x, u in pz: i = int(round(u * SR)); y[i:i + len(x)] += x if x.ndim == 2 else np.repeat(x[:, None], canali, 1)
    w = f'{OUT}/{nome}.wav'; sf.write(w, y, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', f'{kb}k', *(['-joint_stereo', '1'] if canali == 2 else ['-ac', '1']), f'{OUT}/{nome}.mp3'], check=True); print(nome, f'{t:.1f}s', os.path.getsize(f'{OUT}/{nome}.mp3') // 1024, 'KB'); return y
nastro('rumori', [('rumori', E), ('versi', V)], 1, 96); nastro('segnali', [('segnali', S)], 2, 112)
for n, (y, L, kb) in A.items():
    w = f'{OUT}/a_{n}.wav'; sf.write(w, y, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', f'{kb}k', '-ac', '1', f'{OUT}/a_{n}.mp3'], check=True); os.remove(w); IND['ambienti'][n] = {'da': .15, 'a': round(.15 + L, 5)}; print('ambiente', n, f'{L:.1f}s', os.path.getsize(f'{OUT}/a_{n}.mp3') // 1024, 'KB')
IND['usati'] = sorted(USATI, key=int); json.dump(IND, open(f'{OUT}/indice_effetti.json', 'w')); print(len(E), 'rumori', len(V), 'versi', len(S), 'segnali', len(USATI), 'registrazioni usate')
