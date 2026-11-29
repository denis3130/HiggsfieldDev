# cerca_freesound.py "parole" ["altre parole" ...]: cerca suoni CC0 su Freesound dalla pagina di ricerca del sito (senza chiave) e stampa
# id, titolo, autore, durata, scaricamenti e l'anteprima mp3 (la versione -hq si scarica da cdn.freesound.org). Serve quando l'API di
# Openverse ha finito la quota del giorno. Solo licenza CC0: il filtro è nell'indirizzo e la licenza si ricontrolla su ogni risultato.
import sys, re, html, urllib.parse, subprocess

def cerca(q, pagina=1):
    url = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': 'license:"Creative Commons 0"', 'page': pagina})
    h = subprocess.run(['curl', '-s', '--max-time', '30', url], capture_output=True, text=True).stdout
    out = []
    for blocco in h.split('class="bw-search__result"')[1:]:
        g = lambda k: (re.search(r'data-' + k + r'="([^"]*)"', blocco) or [None, ''])[1]
        lic = re.search(r'title="License: ([^"]+)"', blocco)
        if not lic or lic[1] != 'Creative Commons 0': continue
        out.append({'id': g('sound-id'), 'titolo': html.unescape(g('title')), 'autore': g('username'), 'durata': float(g('duration') or 0),
                    'scaricati': int(g('num-downloads') or 0), 'mp3': g('mp3').replace('-lq.mp3', '-hq.mp3'), 'licenza': 'CC0 1.0'})
    return out

if __name__ == '__main__':
    for q in sys.argv[1:]:
        print(f'== {q}')
        for r in sorted(cerca(q), key=lambda r: -r['scaricati'])[:12]:
            print(f"  {r['id']:>7}  {r['durata']:6.1f}s  {r['scaricati']:>6}  {r['autore'][:16]:16}  {r['titolo'][:60]}  {r['mp3']}")
