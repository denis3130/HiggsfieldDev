# l'elenco dei file che servono davvero alla pagina del gioco nuovo (il resto e' della prima versione, atto1.html)
# uso: python3 strumenti/pagina.py            stampa quanti sono e quanto pesano
#      python3 strumenti/pagina.py json       elenco per la pubblicazione: [{"as": percorso, "path": file}]
import os, re, sys, json
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/gioco/'
def moduli(primo):
    visti, coda = set(), [primo]
    while coda:
        f = coda.pop()
        if f in visti or not os.path.exists(QUI + f): continue
        visti.add(f); s = open(QUI + f, encoding='utf8').read()
        for m in re.finditer(r"""(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]""", s): coda.append(os.path.normpath(os.path.join(os.path.dirname(f), m.group(1))))
    return visti
F = {'index.html', 'css/avvio.css', 'css/sistema.css', 'immagini/sistema/portatore.webp', 'suoni/indice.json', 'suoni/LICENZE.md'} | moduli('js/sistema/avvio.js')
for d, scelta in (('css', r'sistema-.*\.woff2'), ('immagini/hd', r'.*\.webp'), ('modelli', r'(eroe_vero|cripta_|fusto\d|masso\d|ceppo|tronco|pontile|rupe\d).*'), ('suoni', r'(a_.*|rumori|segnali|occhio|cripta|caccia|guardiano|ninna|notte|grande|titano|altopiano|campo|prato|bosco|lago|balze)\.mp3')):
    F |= {f'{d}/{n}' for n in os.listdir(QUI + d) if re.fullmatch(scelta, n)}
F = sorted(F); manca = [f for f in F if not os.path.exists(QUI + f)]
if len(sys.argv) > 1 and sys.argv[1] == 'json': print(json.dumps([{'as': f, 'path': QUI + f} for f in F]))
else: print(len(F), 'file', round(sum(os.path.getsize(QUI + f) for f in F) / 1048576, 1), 'MB', 'mancano', manca)
