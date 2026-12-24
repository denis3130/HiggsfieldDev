# texture vere e three.js: python parti/stoffe_gioco.py [solo] [lato]
import sys, os, subprocess, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import parti_io as IO, integra as IN, stoffe_guarda as SG
if __name__ == '__main__':
    pz = IO.leggi('stoffe'); solo = 'solo' in sys.argv; al = SG.altri() if not solo else []; IN.integra(pz + [p for p in al if getattr(p, 'foglio', 'A') != 'V' and not getattr(p, 'pronto', None)], 'prove/sto_gioco', lato=next((int(a) for a in sys.argv if a.isdigit()), 1024))
