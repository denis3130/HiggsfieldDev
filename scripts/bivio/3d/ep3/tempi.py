# i tempi delle inquadrature dell'episodio 3 (gli stessi conti di film.js, sequenza()): python3 tempi.py → nome, inizio, fine
import json, re, unicodedata, os
D = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(f'{D}/assets/parole.json')); END = json.load(open(f'{D}/film.json'))['duration']
norm = lambda s: re.sub(r"[^a-z']", '', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn'))
r = lambda n: R[n - 1][0][0]; rf = lambda n: R[n - 1][-1][1]
def w(n, p, fine=0, quale=0):
    h = [x for x in R[n - 1] if norm(x[2]) == norm(p)]; return h[min(quale, len(h) - 1)][fine] if h else r(n)
T = dict(scelta=0, targa=r(2) - 0.35, mar=w(2, 'dice') - 0.12, leggi=r(3) - 0.1, scheda=w(3, 'adesso') - 0.1, andiamo=r(4) - 0.25)
T['strada'] = rf(4) + 0.3; T['arriva'] = T['strada'] + 3.4; T['asciutto'] = r(5) - 0.05; T['mano'] = w(5, 'è') - 0.3; T['porta'] = rf(5) + 0.45; T['pendolo'] = T['porta'] + 2.35
T.update(stanza=r(6) - 0.1, ada=w(6, 'il', 0, 1) - 0.1, tavolino=r(7) - 0.25, polso=r(8) - 0.3, sola=r(9) - 0.25, vibra=r(10) - 0.3, chiama=w(10, 'chiama') - 0.15)
T.update(ponte=r(11) - 0.2, riva=w(11, 'il') - 0.12, ascolti=r(12) - 0.2, cammina=r(13) - 0.2, baule=w(13, 'con') - 0.25, decidi=r(14) - 0.6, accendino=rf(14) + 0.25, carte=r(15) - 0.2)
L = sorted(T.items(), key=lambda x: x[1])
if __name__ == '__main__':
    for i, (k, v) in enumerate(L): print(f'{k:10s} {v:7.2f} {(L[i + 1][1] if i + 1 < len(L) else END):7.2f}')
