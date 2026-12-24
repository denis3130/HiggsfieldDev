import sys; sys.path[:0]=['../cav/modello']
import parti_io as IO, integra
g=IO.leggi('gambe'); x=IO.altri('gambe') if 'tutti' in sys.argv else []
integra.integra(g+x,'prove/gambe_tutti' if x else 'prove/gambe_tex',lato=2048)
