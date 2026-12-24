# stoffe_guarda.py: anteprime veloci della bozza del sarto (creta, fili, dettagli) senza montare nulla
import sys, os, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parti_io as IO
from vedi import vedi
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G4 = [dict(az=180, el=4, centro=(0, 0, .95), alto=1.40, nome='dietro'), dict(az=215, el=4, centro=(0, 0, .95), alto=1.40, nome='3/4 destra'), dict(az=145, el=4, centro=(0, 0, .95), alto=1.40, nome='3/4 sinistra'), dict(az=270, el=4, centro=(0, 0, .95), alto=1.40, nome='destra')]
D4 = [dict(az=0, el=4, centro=(0, 0, .85), alto=1.10, nome='davanti'), dict(az=90, el=4, centro=(0, 0, .95), alto=1.40, nome='sinistra'), dict(az=45, el=4, centro=(0, 0, .85), alto=1.10, nome='3/4 davanti sx'), dict(az=315, el=4, centro=(0, 0, .85), alto=1.10, nome='3/4 davanti dx')]
def altri(): return [p for p in IO.altri('stoffe') if not p.nome.startswith(('arm_cordino', 'arm_spegni', 'arm_fodero', 'arm_tirante', 'arm_sosp', 'arm_arme'))]
if __name__ == '__main__':
    a = dict(x.split('=') for x in sys.argv[1:] if '=' in x); o = pickle.load(open(os.path.join(CAV, 'copie/sarto/stoffe_bozza.pkl'), 'rb'))
    if 'solo' in a: o = [p for p in o if any(p.nome.startswith(x) for x in a['solo'].split(','))]
    V = D4 if a.get('viste') == 'davanti' else G4
    if 'centro' in a: c = [float(x) for x in a['centro'].split(',')]; V = [dict(az=float(z), el=4, centro=c, alto=float(a.get('alto', .5)), nome=f'az {z}') for z in a.get('az', '180').split(',')]
    vedi(o + ([] if a.get('altri') == 'no' else altri()), a.get('via', 'prove/sarto_vedi.png'), V, w=int(a.get('w', 520)), h=int(a.get('h', 820)), tinta=None if a.get('tinta') == 'no' else 'creta', corpo=a.get('corpo') == 'si', fili=a.get('fili') == 'si', posa=a.get('posa'))
