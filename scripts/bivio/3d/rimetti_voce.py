# rimetti_voce.py: sostituisce la voce di un episodio già reso con una lettura nuova (stesse parole), senza rifare il video.
# Ogni frase nuova parte dove partiva la vecchia (sottotitoli, bocche e stacchi sono dentro il video); se c'è spazio resta alla sua
# velocità naturale (può allungarsi fino a 0,8 s oltre la vecchia e spingere la frase dopo al massimo di 0,35 s), se no si accorcia con
# rubberband (motore R3, mai sotto 0,62). Le righe non rifatte (TENUTE, nell'episodio 3 la 1, 15, 18, 19) restano quelle di prima, ai loro tempi.
import json, subprocess, numpy as np, os, sys, tempfile
SR = 48000
B = os.environ.get('EP') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ep3'); V = os.environ.get('VOCE') or os.getcwd()      # EP = la cartella del film, VOCE = la cartella con episodio.json e parole.json della voce nuova
NUOVA = sys.argv[1]; USCITA = os.environ.get('USCITA', 'vo_onde.wav')      # uso: EP=<cartella del film> VOCE=<cartella della voce nuova> python3 rimetti_voce.py <audio nuovo>  ->  <VOCE>/vo_onde.wav
def carica(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32).copy()
O = json.load(open(f'{B}/assets/parole.json')); N = json.load(open(f'{V}/parole.json')); ids = [r['id'] for r in json.load(open(f'{V}/episodio.json'))['righe']]
vecchia = carica(f'{B}/audio/vo.wav'); nuova = carica(NUOVA); L = len(vecchia); out = np.zeros(L, np.float32)
fine = lambda w: w.rstrip('»«').endswith(('.', '?', '!'))
def sfuma(x, ms=6):
    n = min(len(x) // 2, int(SR * ms / 1000)); r = np.linspace(0, 1, n, dtype=np.float32); x = x.copy(); x[:n] *= r; x[-n:] *= r[::-1]; return x
def metti(x, t):
    a = int(round(t * SR)); b = min(L, a + len(x)); out[a:b] += x[:b - a]
def voce(x, a, b, soglia=-40):
    """inizio e fine veri del parlato tra a e b (secondi): finestre da 10 ms sopra la soglia"""
    H = SR // 100; i0, i1 = int(a * SR), int(b * SR); e = [20 * np.log10(np.sqrt(np.mean(x[i:i + H] ** 2)) + 1e-9) for i in range(i0, i1 - H, H)]
    on = [k for k, v in enumerate(e) if v > soglia]
    return (a + on[0] * 0.01, a + (on[-1] + 1) * 0.01) if on else (a, b)
# le righe tenute
# (TENUTE="1,15,18,19" sono quelle dell'episodio 3; per l'episodio 5 rifatto tutto a frasi intere: TENUTE="")
tenute = {int(x): None for x in os.environ.get('TENUTE', '1,15,18,19').split(',') if x.strip()}
for n in tenute:
    a, b = max(0, O[n - 1][0][0] - 0.06), O[n - 1][-1][1] + 0.3; metti(sfuma(vecchia[int(a * SR):int(b * SR)]), a); tenute[n] = O[n - 1][0][0]
# le frasi nuove
unita = []
for k, rid in enumerate(ids):
    n = int(rid[1:]); ow, nw = O[n - 1], N[k]; i0 = 0
    for i, w in enumerate(ow):
        if fine(w[2]) or i == len(ow) - 1: unita.append(dict(riga=rid, os=ow[i0][0], oe=ow[i][1], ns=nw[i0][0], ne=nw[i][1], testo=' '.join(x[2] for x in ow[i0:i + 1]))); i0 = i + 1
# i confini nel nuovo audio: tra la fine della frase prima e l'inizio della dopo
for j, u in enumerate(unita):
    a = (unita[j - 1]['ne'] + u['ns']) / 2 if j else max(0, u['ns'] - 0.6)
    b = (u['ne'] + unita[j + 1]['ns']) / 2 if j + 1 < len(unita) else min(len(nuova) / SR, u['ne'] + 0.6)
    u['vs'], u['ve'] = voce(nuova, max(a, u['ns'] - 1.2), min(b, u['ne'] + 1.2))
fine_prima = 0.0; righe = []
for j, u in enumerate(unita):
    prossima = min([s for s in [x['os'] for x in unita[j + 1:j + 2]] + list(tenute.values()) if s > u['os'] + 1e-6], default=L / SR)
    tenuta_dopo = prossima in tenute.values()
    seg = nuova[max(0, int((u['vs'] - 0.03) * SR)):int((u['ve'] + 0.07) * SR)]; nl = len(seg) / SR      # (max: la prima frase comincia a 0 s, e un indice negativo dava un pezzo vuoto)
    start = max(u['os'] - 0.03, fine_prima + 0.18)
    limite = (prossima - 0.15) if tenuta_dopo else min(prossima + 0.35, u['oe'] + 0.8)
    rapp = 1.0
    if start + nl > limite:
        rapp = max(0.62, (limite - start) / nl)
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', f'{d}/a.wav'], input=seg.tobytes(), check=True)
            subprocess.run(['rubberband', '-q', '-3', '-t', f'{rapp:.4f}', f'{d}/a.wav', f'{d}/b.wav'], check=True, capture_output=True)
            seg = carica(f'{d}/b.wav')
    metti(sfuma(seg), start); fine_prima = start + len(seg) / SR - 0.07
    righe.append(f"{u['riga']:4s} vecchia {u['os']:6.2f}-{u['oe']:6.2f}  nuova {start + 0.03:6.2f}-{fine_prima:6.2f}  ritardo {start + 0.03 - u['os']:+.2f}  coda {fine_prima - u['oe']:+.2f}  velocità x{1 / rapp:.2f}  {u['testo'][:44]}")
print('\n'.join(righe))
picco = np.abs(out).max(); print('picco %.2f' % picco)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', f'{V}/' + USCITA], input=out.tobytes(), check=True)
print('scritto', f'{V}/' + USCITA, len(out) / SR, 's')
