# Controlla i suoni finiti, riletti dagli mp3: durata, picco, attacco, forza, bassi, coda tagliata, giunta dei cicli; e ne fa un foglio da guardare.
# Uso: python controlla.py [--foglio foglio.jpg] [--colonne 5] [nome …]     (nome* = tutti quelli che cominciano così)
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import signal
import taglio as T
from prepara import INDICE, dati, nomi
CAR = ImageFont.load_default()

def misure(x, voce):
    p = np.abs(x).max(); e = T.inviluppo(x, T.HZ, 5); X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / T.HZ); X /= X.sum()
    m = {'dura': len(x) / T.HZ, 'picco': float(T.db(p)), 'attacco': int(np.argmax(np.abs(x) > p * .03)) / T.HZ * 1000, 'forza': float(T.forza(x, None if voce['ciclo'] else .2)) + float(T.db(voce['vol'])),
         'bassi': float(X[f < 150].sum()), 'centro': float((f * X).sum()), 'coda': float(T.db(e[-int(.03 * T.HZ):-10].mean()) - T.db(e.max()))}
    if voce['ciclo']:   # la giunta: quanto salta il segnale da fine a inizio giro, rispetto ai salti normali tra un campione e l'altro
        k = int(.15 * T.HZ) + 1200; n = round(voce['giro'][0] * T.HZ); d = np.abs(np.diff(x)); m['giunta'] = float(abs(x[k + n - 1] - x[k - 1]) / (d.max() + 1e-9))
        a, b = x[k:k + 4000], x[k + n:k + n + 4000]; m['uguali'] = float(np.corrcoef(a[:len(b)], b)[0, 1])
    return m

def spettro(x, w, h):
    n = 1024 if len(x) > .3 * T.HZ else 512; x = np.pad(x, (0, max(0, n - len(x)))); f, _, S = signal.stft(x, T.HZ, nperseg=n, noverlap=n - max(16, min(n // 4, len(x) // w or 1)), boundary=None, padded=False)
    S = T.db(S); S -= S.max(); r = np.clip(np.searchsorted(f, np.geomspace(60, 16000, h)[::-1]), 0, len(f) - 1); c = np.linspace(0, S.shape[1] - 1, w).astype(int); v = np.clip((S[r][:, c] + 75) / 75, 0, 1)
    return Image.fromarray((np.stack([np.clip(v * 2.2 - .5, 0, 1), np.clip(v * 2.2 - 1.1, 0, 1), np.clip(np.where(v < .5, v * 1.6, 1.4 - v), 0, 1)], 2) * 255).astype(np.uint8))

def quadro(x, righe, w=300, ho=46, h=96):
    im = Image.new('RGB', (w, 30 + ho + h), (18, 20, 24)); d = ImageDraw.Draw(im); n = max(1, len(x) // w); p = np.abs(x).max() + 1e-9
    for i, r in enumerate(righe): d.text((3, 2 + 13 * i), r, font=CAR, fill=(235, 235, 235) if not i else (165, 185, 205))
    for i in range(min(w, len(x) // n)): s = x[i * n:(i + 1) * n]; d.line((i, 30 + ho / 2 - s.max() / p * ho / 2, i, 30 + ho / 2 - s.min() / p * ho / 2), fill=(120, 220, 160))
    im.paste(spettro(x, w, h), (0, 30 + ho)); du = len(x) / T.HZ; passo = next((s for s in (.05, .1, .25, .5, 1, 2, 5, 10, 20, 60) if du / s <= 8), 60)
    for k in range(1, int(du / passo) + 1): X = int(k * passo / du * w); d.line((X, 30 + ho, X, 34 + ho), fill=(255, 255, 255)); d.text((X + 2, 30 + ho), f'{k * passo:g}', font=CAR, fill=(255, 255, 255))
    return im

if __name__ == '__main__':
    a = sys.argv[1:]; o = {'--foglio': None, '--colonne': '5'}
    while any(z in o for z in a): i = next(i for i, z in enumerate(a) if z in o); o[a[i]] = a[i + 1]; del a[i:i + 2]
    I = json.load(open(INDICE)); Q = []; peso = tutto = 0
    for n, voce in I.items():
        if a and not any(n == z or (z.endswith('*') and n.startswith(z[:-1])) for z in a): continue
        for f, d in zip(nomi(n, voce), map(dati, voce['file'])):
            x = T.riletto(d); x = x[0] if voce['tipo'] != 'eco' else x.mean(0); kb = len(d) / 1000; peso += kb; tutto += len(x) / T.HZ
            m = misure(x, {'ciclo': False, 'giro': [0], **voce}); guai = []
            if m['picco'] > -.05: guai.append('tosa')
            if m['attacco'] > 80 and not voce.get('ciclo') and voce['tipo'] != 'eco': guai.append('attacco tardi')
            if m['coda'] > -32 and not voce.get('ciclo'): guai.append('coda tagliata')
            if m.get('uguali', 1) < .97: guai.append('giunta')
            print(f"{f:32s} {m['dura']:6.2f}s {kb:5.0f}kB picco {m['picco']:5.1f} attacco {m['attacco']:4.0f}ms forza {m['forza']:6.1f} vol {voce['vol']:.3f} bassi {m['bassi']:.2f} centro {m['centro']:5.0f} coda {m['coda']:4.0f} {' '.join(guai)}" + (f" giunta {m['giunta']:.2f} uguali {m['uguali']:.3f}" if 'giunta' in m else ''))
            if o['--foglio']: Q.append(quadro(x, [f, f"{m['dura']:.2f}s F{m['forza']:.0f} c{m['centro']:.0f} b{m['bassi']:.2f} coda{m['coda']:.0f} {' '.join(guai)}"]))
    print(f'{peso / 1000:.2f} MB, {tutto:.0f} secondi')
    if Q:
        c = int(o['--colonne']); w, h = Q[0].size; im = Image.new('RGB', (c * (w + 5), -(-len(Q) // c) * (h + 5)))
        for k, q in enumerate(Q): im.paste(q, (k % c * (w + 5), k // c * (h + 5)))
        im.save(o['--foglio'], quality=90)
