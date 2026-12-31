"""Elenco degli arredi: ogni funzione segnata con @arredo ritorna (pezze, funzione che dipinge la Tela)."""
ARREDI = {}


def arredo(id, lato=1024, ss=2, suolo=True, muro=False, raggi=40, ao_max=.4, suono='metallo', solidi='auto', mobile=False, note='', crediti=(), qualita=86, margine=3, atlante=None, punti=None, **opz):
    """solidi: 'auto' (un blocco intorno), [] (ci si passa attraverso) o blocchi [x0,y0,z0,x1,y1,z1] negli assi di Blender.
    atlante: id di un altro arredo di cui si riusano le texture (stesse pezze condivise)."""
    def d(f): ARREDI[id] = dict(id=id, fn=f, lato=lato, ss=ss, suolo=suolo, muro=muro, raggi=raggi, ao_max=ao_max, suono=suono, solidi=solidi, mobile=mobile, note=note, crediti=list(crediti), qualita=qualita, margine=margine, atlante=atlante, punti=punti, **opz); return f
    return d
