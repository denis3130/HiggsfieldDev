"""Raccoglie le voci degli arredi medici in dati/arredi/arredi_medici.json e scrive i crediti in dati/crediti/arredi_medici.json. Si lancia dopo gli script degli oggetti: python3 strumenti/arredi_medici/indice.py"""
import glob, json, os, re

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI)); LAB = '/opt/lab/arredi_medici'
S = 'https://sketchfab.com/3d-models/'; RIFATTO = 'raddrizzato, in metri, alleggerito, marchi tolti, colori e usura rifatti, texture in un atlante solo'
MODELLI = {
    'barella': ('Barella: modello «Gourney - Hospital Bed»', 'meeww', 'aecf349e49864d8492cf320e5b8d063c', 'del modello restano materasso, cinghie e guscio della base, rimessi in metri e alleggeriti; telaio, sponde, colonne, ruote, pedali, materiali e texture rifatti da zero'),
    'sedia_rotelle': ('Sedia a rotelle: modello «WhellChair»', 'DutraBR98', '256ef6e691624a42a18a3946fa72a28c', RIFATTO),
    'carrello_medico': ('Carrello delle emergenze: modello «Pediatric Code Cart»', 'Mikpultro', 'e55eb8ea1d6c47f1a4880e5532983850', RIFATTO + ', etichette nuove in italiano'),
    'armadietto_medicinali': ('Armadietto dei medicinali: dal gruppo «Doctor\'s Office - Assets»', 'Evan Petrov', '3facd48dff0945f7b96f95ad31c4beb5', RIFATTO + ', medicinali e vetri rifatti'),
    'separe': ('Separè: dal gruppo «Autopsy Lab - Assets»', 'Evan Petrov', '5ceaaa4482a84774b9922366cfb228e7', RIFATTO),
    'negativoscopio': ('Lastre del negativoscopio: immagini dal modello «Medical X-ray Image Viewer - 200 Uploads!»', 're1monsen', '1caaa90f0e6b48d08109e517ddd8aab0', 'solo le immagini delle lastre, ripulite da scritte e adesivi; il mobile e\' rifatto da zero'),
    'bombola_ossigeno': ('Bombola dell\'ossigeno: modello «Oxygen Cylinder»', 'Alexander Troianovskyi', 'e7419671f8124cab870d7a1a4d68b180', RIFATTO + ', etichetta nuova'),
    'apparecchio_anestesia': ('Apparecchio per anestesia: modello «Anesthesia_SF Gamicon21»', 'DGLENN43', '7ae35c7d5b9b4872af390969292f7914', 'raddrizzato, in metri, alleggerito, materiali, texture e schermo rifatti da zero'),
    'carrello_strumenti': ('Ferri chirurgici del carrello: modello «SURGICAL INSTRUMENT»', 'ferofluid', '2971a44d334b45ff926792e92a6bcee7', 'separati, alleggeriti, materiale rifatto; il carrello e il resto sono fatti da zero')}

voci = [json.load(open(f)) for f in sorted(glob.glob(f'{LAB}/indice/*.json'))]
for v in voci: v.pop('min', None); v.pop('max', None)
voci = [v for v in voci if os.path.exists(f'{GIOCO}/assets/arredi/{v["file"]}')]
os.makedirs(f'{GIOCO}/dati/arredi', exist_ok=True); open(f'{GIOCO}/dati/arredi/arredi_medici.json', 'w').write('[\n' + ',\n'.join(' ' + json.dumps(v, ensure_ascii=False) for v in voci) + '\n]\n')

ids = {v['id'] for v in voci}; crediti = [dict(cosa=a, autore=b, licenza='CC BY 4.0', fonte=S + u, modifiche=m) for k, (a, b, u, m) in MODELLI.items() if k in ids]
testi = '\n'.join(open(f).read() for f in glob.glob(f'{QUI}/*.py')); foto = sorted(set(re.findall(r'\b(?:Fabric|Leather|Metal|Plastic|Porcelain|Rubber|Wood|Paper|Fingerprints|Scratches|Smear)\d{3}[A-Z]?\b', testi)))
crediti.append(dict(cosa='Foto di materiali (stoffe, pelle, metallo, legno, plastica, gomma, ceramica): ' + ', '.join(foto), autore='ambientCG (Lennart Demes)', licenza='CC0 1.0', fonte='https://ambientcg.com', modifiche='usate a pezzi dentro gli atlanti degli arredi'))
if 'sacco_corpo' in ids: crediti.append(dict(cosa='Sagoma per la simulazione del telo sul corpo: «Male_Adult_03» di Microsoft Rocketbox', autore='Microsoft', licenza='MIT', fonte='https://github.com/microsoft/Microsoft-Rocketbox', modifiche='messa supina; non compare nel modello'))
crediti.append(dict(cosa='Inter: carattere delle etichette disegnate sugli arredi', autore='The Inter Project Authors', licenza='SIL OFL 1.1', fonte='https://github.com/rsms/inter', modifiche='solo disegnato dentro le immagini'))
json.dump(crediti, open(f'{GIOCO}/dati/crediti/arredi_medici.json', 'w'), ensure_ascii=False, indent=1)

file, peso = set(), 0
for v in voci:
    j = f'{GIOCO}/assets/arredi/{v["file"]}'; file.add(j); [file.add(f'{GIOCO}/assets/arredi/{m[k]}') for m in json.load(open(j))['materiali'] for k in ('colore', 'normale', 'orm', 'emissiva') if m.get(k)]
for f in file: peso += os.path.getsize(f)
print(f'{len(voci)} arredi, {sum(v["tri"] for v in voci)} triangoli, {len(file)} file, {peso / 1e6:.1f} MB, {len(crediti)} crediti')
