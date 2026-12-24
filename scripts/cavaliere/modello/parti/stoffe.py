# stoffe.py: mantello corto da cavaliere (panno alto tirato dalle due borchie, rotolo dell'orlo, coda corta a sinistra e lunga a destra) col ricamo a finestra gotica, e gonnella (due lingue davanti, un telo per fianco).
#   python parti/stoffe.py                          -> ws/parti/stoffe.pkl + ws/ossa_extra_stoffe.json (25 s; 40 s se manca la memoria delle simulazioni)
#   poi, in quest'ordine: python parti/armi.py (cinturone, cintura d'arme e fodero si appoggiano sulla stoffa che trovano)  e  python monta.py cavaliere
# Per provare senza toccare i definitivi:  python parti/stoffe_nuove.py  ->  python parti/stoffe_monta.py lato=1024  ->  bash parti/stoffe_banco.sh <prefisso> bozza_sarto
# Come è fatto: stoffe_fisica (simulazione), stoffe_forme2 (i teli e le loro pieghe), stoffe_maglia (ritaglio, maglia leggera, pieghe fini cotte nel rilievo), stoffe_pittura (lana, fango, filo, ricamo),
# stoffe_nuove (pezzi, ossa a molla, pesi), stoffe_moto (le molle del gioco rifatte in Python: conta quante volte le gambe bucano la stoffa).
import os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import stoffe_nuove as SN
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def costruisci(dettagli=True): return SN.costruisci(dettagli)[0]
def salva(pezzi):
    """pezzi e ossa cambiano insieme, uno subito dopo l'altro: chi sta montando non deve trovare pesi per ossa che non ci sono"""
    import parti_io as IO; f = os.path.join(CAV, 'ws', 'ossa_extra_stoffe.json'); usate = {n for p in pezzi for n in p.W if n.startswith(('Manto', 'Gonna'))}; assert usate <= set(SN.OSSA), f'pesi senza osso: {sorted(usate - set(SN.OSSA))}'
    json.dump(SN.OSSA, open(f + '.tmp', 'w'), indent=1); IO.salva('stoffe', pezzi); os.replace(f + '.tmp', f)
if __name__ == '__main__':
    t0 = time.time(); pz = costruisci('grezzo' not in sys.argv); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', len(SN.OSSA), 'ossa', round(time.time() - t0, 1), 's'); salva(pz); print('salvato', round(time.time() - t0, 1), 's')
