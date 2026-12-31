# Cerca nel catalogo locale di Freesound (555 mila suoni fino a meta' 2022, con licenza): nessuna richiesta al sito.
# Uso: python cerca.py "parola1 parola2|altra -esclusa t:nel_titolo" [quanti] [lunghezza descrizione]
#   spazio = tutte, | = una qualunque, - = esclusa, t: = solo nel titolo, u: = autore. Mostra solo CC0 e CC BY («?» = licenza da controllare).
# Il catalogo si costruisce con catalogo.py.
import sys, re, html
import duckdb
CATALOGO = '/opt/asset/suoni/catalogo/fs.duckdb'

def cerca(domanda, quanti=30):
    dove, val = [], []
    for w in domanda.split():
        no = w.startswith('-'); w = w[1:] if no else w
        campo = "lower(titolo||' '||tag||' '||descr)"
        if w.startswith('t:'): campo, w = 'lower(titolo)', w[2:]
        elif w.startswith('u:'): campo, w = 'lower(utente)', w[2:]
        pezzi = [p if 'utente' in campo else p.replace('_', ' ') for p in w.lower().split('|')]      # nel testo «_» sta per uno spazio, nei nomi degli autori no
        dove.append(('not ' if no else '') + '(' + ' or '.join(f'contains({campo}, ?)' for _ in pezzi) + ')'); val += pezzi
    lic = "(lic is null or lic='unknown' or lic like '%zero%' or lic like '%licenses/by/%')"
    c = duckdb.connect(CATALOGO, read_only=True)
    n = c.execute(f"select count(distinct id) from fs where {lic} and {' and '.join(dove)}", val).fetchone()[0]
    r = c.execute(f"select id,any_value(titolo),any_value(utente),any_value(lic),any_value(tag),any_value(descr) from fs where {lic} and {' and '.join(dove)} group by id order by id limit {int(quanti)}", val).fetchall()
    return n, r

def breve(l): return 'CC0' if l and 'zero' in l else 'BY' if l and '/by/' in l else '?'
def pulisci(d): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', d))).strip()

if __name__ == '__main__':
    q, n = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 30
    lung = int(sys.argv[3]) if len(sys.argv) > 3 else 150
    tot, R = cerca(q, n); print(f'== {q}: {tot}')
    for i, t, u, l, tag, d in R: print(f'{i} [{breve(l)}] {t} | {u} | {pulisci(d)[:lung]}')
