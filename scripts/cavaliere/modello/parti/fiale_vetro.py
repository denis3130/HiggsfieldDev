# fiale_vetro.py: il materiale «vetro» per dipingi.py (finche' non e' li' dentro lo aggiunge in esecuzione). Uso: import fiale_vetro; fiale_vetro.metti()
# Il gioco non ha trasparenza: il liquido, il livello e l'aria sono dipinti nella Tela delle fiale; qui stanno il fondo bruno, la lucidita' e un filo di riflesso colorato.
import dipingi as D, numpy as np
from dipingi import esa, rumore, liscio, mix
TINTA = ('#1A0E06', '#5A2E10', '#B4682A')
def vetro(p):
    """vetro soffiato spesso, opaco: lucido, con ditate e polvere negli angoli"""
    sc, me, ch = (np.broadcast_to(esa(c), (len(p.P), 3)) for c in D.TINTE['vetro']); g = rumore(p.P, 70, 3, 101); f = rumore(p.P, 420, 2, 102); cav = np.clip(1 - p.AO, 0, 1); c = mix(mix(sc, me, liscio(g - .5 * cav, .25, .75)), ch, .35 * p.CU); s = liscio(g + .35 * (f - .5) + .45 * cav, .56, .92); return c, np.clip(.10 + .26 * s, .06, 1), np.full(len(c), .30) * (1 - .7 * s), .00003 * (g - .5)
def metti(): D.TINTE.setdefault('vetro', TINTA); D.MATERIALI.setdefault('vetro', vetro); import vedi as V; V._CREMA.setdefault('vetro', TINTA[1]); V.METALLI.setdefault('vetro', .16)
