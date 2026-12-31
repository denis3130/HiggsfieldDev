"""Scrive dati/zombie.json (chi sono, quanto sono alti, com'e' morto ognuno) e dati/crediti/zombie_corpi.json:  venv/bin/python -I schede.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base
from maglia import Maglia

STORIE = dict(
    medico1="Medico di guardia: ha provato a calmare il paziente del letto 7 ed è stato morso al collo.",
    medico3="Primario: morso all'avambraccio, si è chiuso nello studio ed è morto di febbre prima dell'alba.",
    chirurgo="Chirurgo: il paziente si è svegliato sotto i ferri e gli ha strappato la guancia attraverso la mascherina.",
    barelliere="Soccorritore: ha portato qui il paziente zero in ambulanza, morso alla spalla durante il viaggio.",
    infermiera="Infermiera: stava cambiando la flebo al letto 4; si è difesa con le braccia, e lì l'hanno morsa.",
    dottoressa="Dottoressa: era al telefono a chiedere aiuto e li dava di spalle; morsa tra il collo e la spalla.",
    guardia="Vigilante: ha tenuto chiusa la porta d'ingresso finché ha potuto; morso al viso e alla mano.",
    paziente1="Paziente zero, letto 7: morto di polmonite alle 2:40, alle 2:55 si è rialzato.",
    paziente2="Motociclista: morto durante il massaggio cardiaco, ha ancora addosso gli elettrodi e una piastra.",
    paziente3="Sala d'attesa: nascondeva sotto la felpa un morso all'avambraccio, e l'infezione è salita dalle vene.",
    paziente4="In osservazione dopo un'operazione: morsa alla spalla nel sonno, non si è mai svegliata.")

ORA = 'https://github.com/microsoft/Microsoft-Rocketbox'
CREDITI = [dict(cosa='Undici persone (corpi, volti, scheletro, pesi, texture di partenza): ' + ', '.join(os.path.basename(v) for v in base.SIGLE.values()), autore='Microsoft (Microsoft Rocketbox Avatar Library)', licenza='MIT', fonte=ORA,
                modifiche='Espressioni e volti scavati, scheletro ridotto a 43 ossa, tre livelli di dettaglio, texture ridipinte (pelle, occhi, ferite, sangue, sporco), marchi e nomi tolti'),
           dict(cosa='Corpi scalzi e tunica da cui sono ricavati i camici dei degenti: ' + ', '.join(os.path.basename(v) for v in base.CORPI.values()), autore='Microsoft (Microsoft Rocketbox Avatar Library)', licenza='MIT', fonte=ORA, modifiche='Uniti alle teste dei pazienti; tunica accorciata, ritagliata, stampata e strappata')]


def scrivi(f, j):
    f = os.path.join(base.PROGETTO, 'dati', f); os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, 'w') as o: json.dump(j, o, ensure_ascii=False, indent=1); o.write('\n')


Z = {}
for s, storia in STORIE.items(): m = Maglia(s); Z[s] = dict(sesso='f' if 'Female' in base.SIGLE[s] else 'm', altezza=round(float(m.co[:, 2].max()), 3), storia=storia, file=f'{s}.json')
scrivi('zombie.json', Z); scrivi('crediti/zombie_corpi.json', CREDITI); print(len(Z), 'schede', {k: v['altezza'] for k, v in Z.items()})
