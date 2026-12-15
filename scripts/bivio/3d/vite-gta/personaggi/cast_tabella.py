# cast_tabella.py: scrive in personaggi/CAST.md la tabella dei personaggi (altezza, colori ricolorabili) leggendo dati/pezzi.json,
# fra i segnaposto <!--TABELLA--> e <!--/TABELLA-->. Le descrizioni e gli usi stanno qui sotto (DESCR).
import json, os, re
QUI = os.path.dirname(os.path.abspath(__file__))
J = json.load(open(os.path.join(QUI, 'dati', 'pezzi.json')))
S = J['scheletri']
SG = json.load(open(os.path.join(QUI, '..', '..', 'vite-gue', 'personaggi', 'dati', 'pezzi.json')))['scheletri']
# nome: (chi è, a cosa serve)
DESCR = {
    'hacker': ('ragazzo ~17, felpa grigia col cappuccio, jeans, capelli scuri spettinati', 'l\'hacker del cap. 9 (hotel), in camera o in tribunale'),
    'modder': ('giovane con cuffie sulle orecchie, felpa verde, capelli rossi, occhiali spessi', 'chi trova e mostra i file (cap. 9) o un fan al computer'),
    'poliziotto': ('divisa blu scuro, berretto con visiera e stemma, cravatta nera, distintivo d\'oro, baffi', 'arresti, perquisizioni, guardia in tribunale e all\'hotel'),
    'poliziotta': ('divisa blu scuro, berretto, cravatta nera, distintivo, capelli lunghi scuri', 'arresti, scorta, guardia'),
    'pr': ('uomo ~55, completo grigio, cravatta blu, occhiali, capelli grigi all\'indietro', 'il PR del 1997 (cap. 1), il consulente dello scandalo'),
    'dirigente': ('uomo ~50, completo blu, cravatta rossa, capelli castani, tra i più alti (con l\'autore)', 'i dirigenti della casa di giochi (licenziamenti, causa, debutto)'),
    'dirigente2': ('donna ~45, tailleur bordeaux, caschetto scuro', 'la portavoce / dirigente (cap. 10, 11, stampa)'),
    'avvocato': ('uomo ~40, completo nero, cravatta bordeaux, barba corta', 'avvocato dell\'accusa o della difesa (cap. 3, 4, 8)'),
    'avvocata': ('donna ~38, tailleur grigio, capelli rossi raccolti, occhiali sottili', 'avvocata (cap. 4, 8, 10)'),
    'giudice': ('uomo ~60, toga nera, capelli bianchi, occhiali', 'giudice di tribunale e Corte Suprema'),
    'giudice2': ('donna, toga nera, caschetto grigio, occhiali sottili', 'giudice / Corte Suprema'),
    'giudice3': ('uomo calvo, pelle scura, toga nera, barba corta', 'giudice / Corte Suprema'),
    'giudice4': ('donna, toga nera, capelli neri raccolti, pelle scura', 'giudice / Corte Suprema'),
    'senatrice': ('donna ~55, tailleur blu, capelli corti castani, filo di perle', 'senatrice nelle audizioni (cap. 3, 4)'),
    'produttore': ('uomo ~45, giacca scura su camicia bianca (niente cravatta), jeans, barba corta', 'produttore / uomo dei media (cap. 7, 11)'),
    'autore': ('uomo ~48, maglietta scura, occhiali spessi, barba grigia, alto e un po\' tondo', 'l\'autore dei giochi (cap. 7 «cento ore», interviste)'),
    'dev1': ('uomo ~30, maglietta verde acqua, capelli lunghi castani, barba, cordino arancione col cartellino', 'sviluppatore Rockstar (cap. 6, 7, 10)'),
    'dev2': ('donna ~30, maglione senape, capelli ricci rossi, occhiali tondi, cordino blu', 'sviluppatrice (cap. 6, 7, 10)'),
    'dev3': ('uomo ~25, felpa blu scuro, capelli neri corti, pelle scura, cordino viola', 'sviluppatore giovane (cap. 7, 10)'),
    'moglie': ('donna ~35, maglione verde, capelli lunghi castani, jeans', 'le mogli (cap. 6), la moglie dello sviluppatore'),
    'commesso': ('uomo ~25, maglietta rossa da negozio, cartellino, pantaloni cargo kaki, capelli castani in su', 'il commesso del negozio (cap. 3, 5, 11)'),
    'donna_a': ('donna ~38, capelli biondi lunghi, maglione verde acqua, jeans', 'le donne dell\'Australia (cap. 5)'),
    'donna_b': ('donna ~45, capelli neri ricci, maglione senape, gonna lunga prugna', 'le donne dell\'Australia (cap. 5)'),
    'donna_c': ('donna ~55, capelli grigi, blazer viola, occhiali', 'le donne dell\'Australia (cap. 5)'),
    'lord': ('uomo ~70, capelli bianchi, baffi bianchi, completo scuro, cravatta viola, occhiali, un po\' più basso', 'il Lord del 1997 (cap. 1)'),
    'sindacalista': ('donna ~40, giubbotto giallo, caschetto nero, pelle scura', 'il sindacato (cap. 10, licenziamenti)'),
    'testimone': ('uomo ~35, camicia azzurra, pantaloni beige, occhiali sottili, sopracciglia preoccupate', 'testimone (cap. 4, 8, 10)'),
    'gente_d': ('adulto, felpa rossa, cappellino nero, pelle scura', 'comparsa colorata (folla, coda)'),
    'gente_e': ('donna, maglione arancione, capelli lunghi neri, pelle scura', 'comparsa colorata'),
    'gente_f': ('uomo ~60, piumino verde oliva, capelli grigi, baffi, un po\' tondo', 'comparsa colorata'),
    'ragazza_fila': ('adolescente, felpa rosa, capelli lunghi castani', 'coda al lancio (cap. 11)'),
    'ragazzo_fila': ('adolescente, maglietta blu, cappellino rosso all\'indietro', 'coda al lancio (cap. 11)'),
    'tassista': ('uomo ~45, camicia bianca a maniche corte, cappellino giallo, baffi grigi, pelle scura, un po\' tondo', 'tassista (cap. 9)'),
}
# generici del film su Guè (letti da ../../vite-gue/personaggi/dati/): nome: (chi è, a cosa serve)
GUE = {
    'gente_a': ('ragazzo, felpa blu-grigia col cappuccio, capelli neri', 'comparsa'),
    'gente_b': ('donna, capelli lunghi castani, maglione viola, gonna lunga scura', 'comparsa'),
    'gente_c': ('persona abbronzata, capelli neri ricci, maglietta senape, jeans', 'comparsa'),
    'intervistatrice': ('donna, caschetto nero, tutto nero', 'giornalista, intervistatrice'),
    'papa': ('uomo anziano, capelli grigi, occhiali, baffi, cardigan marrone', 'nonno, anziano, testimone'),
    'bullo1': ('bambino biondo, maglione verde (alto 0,75 come un bambino)', 'bambino'),
    'bullo2': ('bambino coi capelli castani ricci, maglietta senape', 'bambino'),
    'bullo3': ('bambino coi capelli rossi, maglione blu', 'bambino'),
    'bimba1': ('bambina col caschetto nero, maglione fucsia, gonna viola', 'bambina'),
    'bimba2': ('bambina coi capelli lunghi neri, maglione giallo, jeans', 'bambina'),
}
CHIAVI = ['maglia', 'pettorina', 'sotto', 'capelli', 'cappello', 'stemma', 'cravatta', 'cordino', 'catena', 'cuffie', 'scarpaS', 'scarpaD']

def riga(n, descr=None, scheletri=None):
    s = (scheletri or S)[n]; top = s['testa'][1] + s['R'] * s['ovale'][1]
    pezzi = [p[len(n) + 1:] for p in s['pezzi']]
    chiavi = [c for c in CHIAVI if c in pezzi]
    d, uso = descr or ('', '')
    return f"| `{n}` | {d} | {top:.2f} | {s['testa'][1]:.2f} | {', '.join(chiavi)} | {uso} |"

testa = '| nome | chi è | alto (cima della testa) | occhi a | colori ricolorabili (`colori`) | a cosa serve |\n|---|---|---|---|---|---|'
righe = [riga(n, DESCR[n]) for n in DESCR if n in S]
mancano = [n for n in DESCR if n not in S]
guerighe = [riga(n, GUE[n], SG) for n in GUE if n in SG]
t = testa + '\n' + '\n'.join(righe)
g = testa + '\n' + '\n'.join(guerighe) if guerighe else ''
p = os.path.join(QUI, 'CAST.md'); md = open(p).read()
md = re.sub(r'<!--TABELLA-->.*?<!--/TABELLA-->', lambda m: '<!--TABELLA-->\n' + t + '\n<!--/TABELLA-->', md, flags=re.S)
md = re.sub(r'<!--GUE-->.*?<!--/GUE-->', lambda m: '<!--GUE-->\n' + g + '\n<!--/GUE-->', md, flags=re.S)
open(p, 'w').write(md)
print('tabella scritta:', len(righe), 'righe; mancano', mancano)
